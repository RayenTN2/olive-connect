package ISIMS.olive_connect.service.imports;

import ISIMS.olive_connect.entity.ImportDataType;
import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.entity.ImportStatus;
import ISIMS.olive_connect.entity.MaturityLevel;
import ISIMS.olive_connect.entity.MaturityReport;
import ISIMS.olive_connect.entity.Orchard;
import ISIMS.olive_connect.entity.ReportSource;
import ISIMS.olive_connect.repository.ImportRunRepository;
import ISIMS.olive_connect.repository.MaturityReportRepository;
import ISIMS.olive_connect.repository.OrchardRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.ArgumentCaptor;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SensorImportServiceTest {

    @TempDir
    Path folder;

    private final ImportRunRepository runs = mock(ImportRunRepository.class);
    private final OrchardRepository orchards = mock(OrchardRepository.class);
    private final MaturityReportRepository reports = mock(MaturityReportRepository.class);
    private final Orchard north = orchard();
    private SensorImportService service;

    private static Orchard orchard() {
        Orchard orchard = new Orchard();
        orchard.setId("o1");
        orchard.setName("Oliveraie Nord");
        orchard.setFarmerId("f1");
        orchard.setCurrentMaturity(MaturityLevel.GREEN);
        return orchard;
    }

    @BeforeEach
    void setUp() {
        service = new SensorImportService(new ImportService(runs), orchards, reports,
                folder.resolve("inbox").toString(), folder.resolve("done").toString(), folder.resolve("failed").toString());
        when(runs.save(any())).thenAnswer(call -> call.getArgument(0));
        when(orchards.findAll()).thenReturn(List.of(north));
        when(reports.save(any())).thenAnswer(call -> call.getArgument(0));
    }

    private void newestIs(MaturityLevel level, String at) {
        MaturityReport newest = new MaturityReport();
        newest.setMaturityLevel(level);
        newest.setReportedAt(Instant.parse(at));
        when(reports.findFirstByOrchardIdOrderByReportedAtDesc("o1")).thenReturn(Optional.of(newest));
    }

    @Test
    void aCsvReading_becomesASensorReport_andTheOrchardTakesItsLevel() {
        newestIs(MaturityLevel.VERAISON, "2026-12-04T08:00:00Z");

        ImportRun run = service.importFile("capteurs.csv", "sensorId;orchardId;measuredAt;maturityLevel\nS-1;o1;2026-12-04T08:00:00Z;veraison\n", "admin@olive.tn");

        assertEquals(ImportStatus.COMPLETED, run.getStatus());
        assertEquals(ImportDataType.MATURITY_SENSORS, run.getDataType());
        assertEquals(1, run.getImportedCount());
        ArgumentCaptor<MaturityReport> saved = ArgumentCaptor.forClass(MaturityReport.class);
        verify(reports).save(saved.capture());
        assertEquals(ReportSource.SENSOR, saved.getValue().getSource());
        assertEquals("S-1", saved.getValue().getSensorId());
        assertEquals("f1", saved.getValue().getFarmerId());
        assertEquals(Instant.parse("2026-12-04T08:00:00Z"), saved.getValue().getReportedAt());
        assertEquals(MaturityLevel.VERAISON, north.getCurrentMaturity());
        verify(orchards).save(north);
    }

    @Test
    void anOldReadingLoadedLate_doesNotOverwriteANewerReport() {
        newestIs(MaturityLevel.GREEN, "2026-12-04T09:00:00Z"); // the farmer's report, newer than the reading

        service.importFile("old.json", "[{\"sensorId\":\"S-1\",\"orchardId\":\"o1\",\"measuredAt\":\"2026-12-01T08:00:00Z\",\"maturityLevel\":\"OPTIMAL\"}]", "admin@olive.tn");

        assertEquals(MaturityLevel.GREEN, north.getCurrentMaturity());
        verify(orchards, never()).save(any());
    }

    @Test
    void eachBadLine_isRejectedWithItsReason() {
        when(reports.existsBySensorIdAndOrchardIdAndReportedAt("S-1", "o1", Instant.parse("2026-12-02T08:00:00Z"))).thenReturn(true);
        newestIs(MaturityLevel.OPTIMAL, "2026-12-03T08:00:00Z");
        String csv = """
                sensorId,orchardId,measuredAt,maturityLevel
                ,o1,2026-12-03T08:00:00Z,OPTIMAL
                S-1,o9,2026-12-03T08:00:00Z,OPTIMAL
                S-1,o1,hier,OPTIMAL
                S-1,o1,2099-01-01T08:00:00Z,OPTIMAL
                S-1,o1,2026-12-03T08:00:00Z,MURE
                S-1,o1,2026-12-02T08:00:00Z,OPTIMAL
                S-1,o1,2026-12-03T10:00,OPTIMAL
                S-1,o1,2026-12-03T08:00:00Z,OPTIMAL
                """;

        ImportRun run = service.importFile("capteurs.csv", csv, "admin@olive.tn");

        assertEquals(2, run.getImportedCount());
        assertEquals(List.of("Identifiant du capteur manquant.", "Verger inconnu : o9.",
                        "Date de mesure illisible : hier (exemple attendu : 2026-12-04T08:00:00Z).", "La date de mesure est dans le futur.",
                        "Niveau de maturité inconnu : MURE (GREEN, VERAISON, OPTIMAL ou OVERRIPE attendu).", "Mesure déjà importée."),
                run.getRejections().stream().map(r -> r.reason()).toList());
        assertEquals("Ligne 2 · Oliveraie Nord", run.getRejections().get(0).item());
        assertEquals("Ligne 3", run.getRejections().get(1).item());
        assertEquals("Ligne 4 · Oliveraie Nord", run.getRejections().get(2).item());
    }

    @Test
    void theSameReadingTwiceInOneFile_isKeptOnce() {
        newestIs(MaturityLevel.OPTIMAL, "2026-12-03T08:00:00Z");
        ImportRun run = service.importFile("x.csv", "sensorId,orchardId,measuredAt,maturityLevel\nS-1,o1,2026-12-03T08:00:00Z,OPTIMAL\nS-1,o1,2026-12-03T08:00:00Z,OPTIMAL\n", "a");
        assertEquals(1, run.getImportedCount());
        assertEquals("Mesure déjà importée.", run.getRejections().get(0).reason());
    }

    @Test
    void anUnreadableFile_failsWithAClearReason() {
        assertEquals("Ce fichier n’est pas un JSON lisible.", service.importFile("x.json", "[{", "a").getErrorMessage());
        assertTrue(service.importFile("x.csv", "capteur,verger\nS-1,o1", "a").getErrorMessage().startsWith("Colonne « sensorId » absente"));
        assertEquals(ImportStatus.FAILED, service.importFile("x.json", "{\"a\":1}", "a").getStatus());
        verify(reports, never()).save(any());
    }

    @Test
    void theInbox_isReadThenEmptied() throws Exception {
        newestIs(MaturityLevel.OPTIMAL, "2026-12-03T08:00:00Z");
        Path inbox = Files.createDirectories(folder.resolve("inbox"));
        Files.writeString(inbox.resolve("a.csv"), "sensorId,orchardId,measuredAt,maturityLevel\nS-1,o1,2026-12-03T08:00:00Z,OPTIMAL\n");
        Files.writeString(inbox.resolve("b.json"), "pas du json");
        Files.writeString(inbox.resolve("notes.txt"), "ignored");

        List<ImportRun> done = service.scanInbox(ImportRun.AUTOMATIC);

        assertEquals(List.of("a.csv", "b.json"), done.stream().map(ImportRun::getSource).toList());
        assertEquals(List.of(ImportStatus.COMPLETED, ImportStatus.FAILED), done.stream().map(ImportRun::getStatus).toList());
        try (Stream<Path> left = Files.list(inbox)) {
            assertEquals(List.of("notes.txt"), left.map(p -> p.getFileName().toString()).toList());
        }
        try (Stream<Path> moved = Files.list(folder.resolve("done"))) {
            assertTrue(moved.anyMatch(p -> p.getFileName().toString().endsWith("_a.csv")));
        }
        try (Stream<Path> moved = Files.list(folder.resolve("failed"))) {
            assertTrue(moved.anyMatch(p -> p.getFileName().toString().endsWith("_b.json")));
        }
    }

    @Test
    void anEmptyInbox_doesNothing() {
        assertEquals(List.of(), service.scanInbox(ImportRun.AUTOMATIC));
        verifyNoInteractions(runs);
    }
}
