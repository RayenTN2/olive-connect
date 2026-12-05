package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.entity.ImportRun;
import ISIMS.olive_connect.repository.UserRepository;
import ISIMS.olive_connect.repository.WeatherForecastRepository;
import ISIMS.olive_connect.security.AuthEntryPointJwt;
import ISIMS.olive_connect.security.JwtUtils;
import ISIMS.olive_connect.security.SecurityConfig;
import ISIMS.olive_connect.service.imports.ImportService;
import ISIMS.olive_connect.service.imports.SensorImportService;
import ISIMS.olive_connect.service.imports.WeatherImportService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest({AdminImportController.class, WeatherController.class})
@Import({SecurityConfig.class, AuthEntryPointJwt.class})
class AdminImportControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ImportService importService;

    @MockitoBean
    private WeatherImportService weatherImportService;

    @MockitoBean
    private WeatherForecastRepository forecasts;

    @MockitoBean
    private SensorImportService sensorImportService;

    // Required by SecurityConfig
    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private JwtUtils jwtUtils;

    @Test
    @WithMockUser(roles = "COLLECTION_MANAGER")
    void onlyTheAdmin_seesAndStartsImports() throws Exception {
        mockMvc.perform(get("/api/admin/imports")).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/imports/weather/run")).andExpect(status().isForbidden());
        verifyNoInteractions(importService, weatherImportService);
    }

    @Test
    @WithMockUser(username = "admin@olive.tn", roles = "ADMIN")
    void admin_startsAWeatherImport_andGetsThePendingRun() throws Exception {
        ImportRun run = new ImportRun();
        run.setId("r1");
        when(weatherImportService.start("admin@olive.tn")).thenReturn(run);

        mockMvc.perform(post("/api/admin/imports/weather/run"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.id").value("r1"))
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    @WithMockUser(username = "admin@olive.tn", roles = "ADMIN")
    void aRunningImport_isRefusedWithItsReason() throws Exception {
        when(weatherImportService.start(any())).thenThrow(new IllegalStateException("Un import de ce type est déjà en cours."));

        mockMvc.perform(post("/api/admin/imports/weather/run"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Un import de ce type est déjà en cours."));
    }

    @Test
    @WithMockUser(username = "admin@olive.tn", roles = "ADMIN")
    void admin_uploadsAWeatherFile() throws Exception {
        when(weatherImportService.importFile(eq("meteo.json"), anyList(), eq("admin@olive.tn"))).thenReturn(new ImportRun());

        mockMvc.perform(post("/api/admin/imports/weather/file").param("name", "meteo.json").contentType(MediaType.APPLICATION_JSON)
                        .content("[{\"orchardId\":\"o1\",\"day\":\"2026-12-05\",\"temperatureMaxC\":17,\"temperatureMinC\":8,\"precipitationMm\":3.5,\"windMaxKmh\":30,\"weatherCode\":61}]"))
                .andExpect(status().isOk());

        verify(weatherImportService).importFile("meteo.json",
                List.of(new WeatherImportService.FileRow("o1", "2026-12-05", 17.0, 8.0, 3.5, 30.0, 61)), "admin@olive.tn");
    }

    @Test
    @WithMockUser(roles = "TEAM_LEADER")
    void weather_isForPlannersOnly() throws Exception {
        mockMvc.perform(get("/api/weather")).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "COLLECTION_MANAGER")
    void weather_readsTheAskedDays() throws Exception {
        when(forecasts.findDays("2026-12-04", "2026-12-10")).thenReturn(List.of());

        mockMvc.perform(get("/api/weather").param("from", "2026-12-04")).andExpect(status().isOk());

        verify(forecasts).findDays("2026-12-04", "2026-12-10");
    }

    @Test
    @WithMockUser(roles = "COLLECTION_MANAGER")
    void weather_refusesAPeriodTooLong() throws Exception {
        mockMvc.perform(get("/api/weather").param("from", "2026-12-01").param("to", "2027-02-01")).andExpect(status().isBadRequest());
        verifyNoInteractions(forecasts);
    }

    @Test
    @WithMockUser(username = "admin@olive.tn", roles = "ADMIN")
    void admin_readsTheSensorInbox_andUploadsASensorFile() throws Exception {
        when(sensorImportService.scanInbox("admin@olive.tn")).thenReturn(List.of());
        when(sensorImportService.importFile("c.csv", "sensorId,orchardId", "admin@olive.tn")).thenReturn(new ImportRun());

        mockMvc.perform(post("/api/admin/imports/maturity/run")).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(post("/api/admin/imports/maturity/file").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"c.csv\",\"content\":\"sensorId,orchardId\"}")).andExpect(status().isOk());

        verify(sensorImportService).importFile("c.csv", "sensorId,orchardId", "admin@olive.tn");
    }

    @Test
    @WithMockUser(roles = "FARMER")
    void farmers_cannotImportSensorData() throws Exception {
        mockMvc.perform(post("/api/admin/imports/maturity/run")).andExpect(status().isForbidden());
        verifyNoInteractions(sensorImportService);
    }
}
