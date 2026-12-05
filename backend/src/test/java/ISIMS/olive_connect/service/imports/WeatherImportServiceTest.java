package ISIMS.olive_connect.service.imports;

import ISIMS.olive_connect.entity.ImportDataType;
import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.entity.ImportStatus;
import ISIMS.olive_connect.entity.Orchard;
import ISIMS.olive_connect.entity.WeatherForecast;
import ISIMS.olive_connect.repository.ImportRunRepository;
import ISIMS.olive_connect.repository.OrchardRepository;
import ISIMS.olive_connect.repository.WeatherForecastRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.mongodb.core.geo.GeoJsonPoint;
import org.springframework.web.client.ResourceAccessException;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class WeatherImportServiceTest {

    private final ImportRunRepository runs = mock(ImportRunRepository.class);
    private final OpenMeteoClient client = mock(OpenMeteoClient.class);
    private final OrchardRepository orchards = mock(OrchardRepository.class);
    private final WeatherForecastRepository forecasts = mock(WeatherForecastRepository.class);
    private final WeatherImportService service = new WeatherImportService(new ImportService(runs), client, orchards, forecasts, Runnable::run);

    @BeforeEach
    void setUp() {
        when(runs.save(any())).thenAnswer(call -> {
            ImportRun run = call.getArgument(0);
            if (run.getId() == null) run.setId("run1");
            return run;
        });
        when(forecasts.findByOrchardIdAndDay(any(), any())).thenReturn(Optional.empty());
    }

    private static Orchard orchard(String id, boolean placed) {
        Orchard orchard = new Orchard();
        orchard.setId(id);
        orchard.setName("Verger " + id);
        if (placed) orchard.setLocation(new GeoJsonPoint(10.76, 34.74));
        return orchard;
    }

    private static List<OpenMeteoClient.Day> week() {
        List<OpenMeteoClient.Day> days = new ArrayList<>();
        for (int i = 4; i <= 10; i++) days.add(new OpenMeteoClient.Day("2026-12-" + String.format("%02d", i), 18.0, 9.0, 0.0, 20.0, 1));
        return days;
    }

    @Test
    void goodDays_areSaved_andBadOnesRejectedWithAReason() {
        when(orchards.findAll()).thenReturn(List.of(orchard("o1", true), orchard("o2", false)));
        List<OpenMeteoClient.Day> days = week();
        days.set(6, new OpenMeteoClient.Day("2026-12-10", 18.0, 9.0, -2.0, 20.0, 1));
        when(client.forecast(anyList(), eq(7))).thenReturn(List.of(days));

        ImportRun run = service.start("admin@olive.tn");

        assertEquals(ImportStatus.COMPLETED, run.getStatus());
        assertEquals(ImportDataType.WEATHER, run.getDataType());
        assertEquals(6, run.getImportedCount());
        assertEquals(2, run.getRejectedCount());
        assertEquals("Ce verger n’a pas de position sur la carte.", run.getRejections().get(0).reason());
        assertEquals("Verger o1 · 2026-12-10", run.getRejections().get(1).item());
        ArgumentCaptor<WeatherForecast> saved = ArgumentCaptor.forClass(WeatherForecast.class);
        verify(forecasts, times(6)).save(saved.capture());
        assertEquals("o1", saved.getValue().getOrchardId());
        assertEquals("run1", saved.getValue().getImportRunId());
        // Open-Meteo takes latitude first; GeoJSON keeps longitude first
        verify(client).forecast(List.of(new OpenMeteoClient.Place(34.74, 10.76)), 7);
    }

    @Test
    void openMeteoDown_failsTheRun_andKeepsThePreviousForecasts() {
        when(orchards.findAll()).thenReturn(List.of(orchard("o1", true)));
        when(client.forecast(anyList(), anyInt())).thenThrow(new ResourceAccessException("timeout"));

        ImportRun run = service.start(ImportRun.AUTOMATIC);

        assertEquals(ImportStatus.FAILED, run.getStatus());
        assertTrue(run.getErrorMessage().startsWith("Open-Meteo ne répond pas"));
        verify(forecasts, never()).save(any());
    }

    @Test
    void orchardsAreAskedFiftyAtATime() {
        List<Orchard> many = new ArrayList<>();
        for (int i = 0; i < 51; i++) many.add(orchard("o" + i, true));
        when(orchards.findAll()).thenReturn(many);
        when(client.forecast(anyList(), anyInt())).thenAnswer(call -> {
            List<?> places = call.getArgument(0);
            return places.stream().map(place -> week()).toList();
        });

        ImportRun run = service.start(ImportRun.AUTOMATIC);

        assertEquals(51 * 7, run.getImportedCount());
        verify(client, times(2)).forecast(anyList(), eq(7));
    }

    @Test
    void aSecondRun_isRefusedWhileOneIsGoing() {
        when(runs.existsByDataTypeAndStatusIn(eq(ImportDataType.WEATHER), any())).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> service.start("admin@olive.tn"));
        verifyNoInteractions(client);
    }

    @Test
    void aFile_isCheckedLineByLine() {
        when(orchards.findAll()).thenReturn(List.of(orchard("o1", true)));
        List<WeatherImportService.FileRow> rows = List.of(
                new WeatherImportService.FileRow("o1", "2026-12-05", 17.0, 8.0, 3.5, 30.0, 61),
                new WeatherImportService.FileRow("o9", "2026-12-05", 17.0, 8.0, 3.5, 30.0, 61),
                new WeatherImportService.FileRow("o1", "2026-13-05", 17.0, 8.0, 3.5, 30.0, 61));

        ImportRun run = service.importFile("meteo.json", rows, "admin@olive.tn");

        assertEquals(ImportStatus.COMPLETED, run.getStatus());
        assertEquals("meteo.json", run.getSource());
        assertEquals(1, run.getImportedCount());
        assertEquals("Verger inconnu : o9.", run.getRejections().get(0).reason());
        assertEquals("Date illisible : 2026-13-05.", run.getRejections().get(1).reason());
    }

    @Test
    void eachRuleHasItsReason() {
        assertNull(WeatherImportService.problem(new OpenMeteoClient.Day("2026-12-05", 18.0, 9.0, 0.0, 20.0, 0)));
        assertEquals("Valeur manquante.", WeatherImportService.problem(new OpenMeteoClient.Day("2026-12-05", null, 9.0, 0.0, 20.0, 0)));
        assertTrue(WeatherImportService.problem(new OpenMeteoClient.Day("2026-12-05", 80.0, 9.0, 0.0, 20.0, 0)).startsWith("Température"));
        assertEquals("La température minimale dépasse la maximale.", WeatherImportService.problem(new OpenMeteoClient.Day("2026-12-05", 8.0, 9.0, 0.0, 20.0, 0)));
        assertTrue(WeatherImportService.problem(new OpenMeteoClient.Day("2026-12-05", 18.0, 9.0, 0.0, 400.0, 0)).startsWith("Vent"));
        assertEquals("Code météo inconnu : 4.", WeatherImportService.problem(new OpenMeteoClient.Day("2026-12-05", 18.0, 9.0, 0.0, 20.0, 4)));
    }

    @Test
    void onlyTheFirstHundredRejectionsAreKept_butAllAreCounted() {
        ImportRun run = new ImportRun();
        for (int i = 0; i < 120; i++) ImportService.reject(run, "x", "y");
        assertEquals(120, run.getRejectedCount());
        assertEquals(100, run.getRejections().size());
    }

    @Test
    void runsLeftOpenAtStartup_areClosedAsFailed() {
        ImportRun stuck = new ImportRun();
        stuck.setStatus(ImportStatus.PROCESSING);
        when(runs.findByStatusIn(any())).thenReturn(List.of(stuck));

        new ImportService(runs).closeInterrupted();

        assertEquals(ImportStatus.FAILED, stuck.getStatus());
        assertNotNull(stuck.getFinishedAt());
    }
}
