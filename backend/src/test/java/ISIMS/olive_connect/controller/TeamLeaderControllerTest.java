package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.dto.CollectionTourResponse;
import ISIMS.olive_connect.entity.CollectionTourStatus;
import ISIMS.olive_connect.entity.TourStop;
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.UserRepository;
import ISIMS.olive_connect.security.AuthEntryPointJwt;
import ISIMS.olive_connect.security.JwtUtils;
import ISIMS.olive_connect.security.SecurityConfig;
import ISIMS.olive_connect.service.CollectionTourService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(TeamLeaderController.class)
@Import({SecurityConfig.class, AuthEntryPointJwt.class})
class TeamLeaderControllerTest {

    private static final String BASE_URL = "/api/team-leader/tours";
    private static final String LEADER_EMAIL = "leader@olive.tn";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CollectionTourService tourService;

    // Required by SecurityConfig
    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private JwtUtils jwtUtils;

    private CollectionTourResponse sampleTour(String id, CollectionTourStatus status) {
        CollectionTourResponse res = new CollectionTourResponse();
        res.setId(id);
        res.setTitle("Morning Sfax Tour");
        res.setTeamLeaderId("tl-1");
        res.setTeamLeaderName("Ali Ben Salah");
        res.setStatus(status);
        res.setPlannedStartTime(Instant.parse("2026-11-28T07:30:00Z"));
        res.setTotalQuantityKg(1200.0);
        return res;
    }

    // --- security ---

    @Test
    void anonymous_isUnauthorized() throws Exception {
        mockMvc.perform(get(BASE_URL)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(BASE_URL + "/tour-1")).andExpect(status().isUnauthorized());
        verifyNoInteractions(tourService);
    }

    @Test
    @WithMockUser(username = "farmer@olive.tn", roles = "FARMER")
    void farmer_isForbidden() throws Exception {
        mockMvc.perform(get(BASE_URL)).andExpect(status().isForbidden());
        mockMvc.perform(get(BASE_URL + "/tour-1")).andExpect(status().isForbidden());
        verifyNoInteractions(tourService);
    }

    @Test
    @WithMockUser(username = "manager@olive.tn", roles = "COLLECTION_MANAGER")
    void collectionManager_isForbidden() throws Exception {
        mockMvc.perform(get(BASE_URL)).andExpect(status().isForbidden());
        verifyNoInteractions(tourService);
    }

    // --- list assigned tours ---

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void getAssignedTours_returnsList() throws Exception {
        when(tourService.getToursForTeamLeader(LEADER_EMAIL, null))
                .thenReturn(List.of(sampleTour("tour-1", CollectionTourStatus.CONFIRMED)));

        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value("tour-1"))
                .andExpect(jsonPath("$[0].teamLeaderId").value("tl-1"))
                .andExpect(jsonPath("$[0].status").value("CONFIRMED"));

        verify(tourService).getToursForTeamLeader(LEADER_EMAIL, null);
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void getAssignedTours_whenEmpty_returnsEmptyArray() throws Exception {
        when(tourService.getToursForTeamLeader(LEADER_EMAIL, null)).thenReturn(List.of());

        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void getAssignedTours_withStatusFilter_passesStatus() throws Exception {
        when(tourService.getToursForTeamLeader(LEADER_EMAIL, CollectionTourStatus.IN_PROGRESS))
                .thenReturn(List.of(sampleTour("tour-2", CollectionTourStatus.IN_PROGRESS)));

        mockMvc.perform(get(BASE_URL).param("status", "IN_PROGRESS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("tour-2"))
                .andExpect(jsonPath("$[0].status").value("IN_PROGRESS"));

        verify(tourService).getToursForTeamLeader(LEADER_EMAIL, CollectionTourStatus.IN_PROGRESS);
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void getAssignedTours_withInvalidStatus_isBadRequest() throws Exception {
        mockMvc.perform(get(BASE_URL).param("status", "UNKNOWN_STATUS"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
        verifyNoInteractions(tourService);
    }

    // --- get specific assigned tour ---

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void getAssignedTourById_returns200() throws Exception {
        when(tourService.getTourByIdForTeamLeader("tour-1", LEADER_EMAIL))
                .thenReturn(sampleTour("tour-1", CollectionTourStatus.CONFIRMED));

        mockMvc.perform(get(BASE_URL + "/tour-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("tour-1"))
                .andExpect(jsonPath("$.title").value("Morning Sfax Tour"));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void getAssignedTourById_notAssigned_returns403() throws Exception {
        when(tourService.getTourByIdForTeamLeader("tour-other", LEADER_EMAIL))
                .thenThrow(new SecurityException("Access denied: You are not assigned to this collection tour."));

        mockMvc.perform(get(BASE_URL + "/tour-other"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void getAssignedTourById_notFound_returns404() throws Exception {
        when(tourService.getTourByIdForTeamLeader("missing-id", LEADER_EMAIL))
                .thenThrow(new ResourceNotFoundException("Collection tour not found with id: missing-id"));

        mockMvc.perform(get(BASE_URL + "/missing-id"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }

    // --- Ticket #46: progress updates ---

    @Test
    @WithMockUser(username = "farmer@olive.tn", roles = "FARMER")
    void progressEndpoints_farmerIsForbidden() throws Exception {
        mockMvc.perform(patch(BASE_URL + "/tour-1/start")).andExpect(status().isForbidden());
        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/start")).andExpect(status().isForbidden());
        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/complete")).andExpect(status().isForbidden());
        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/skip")).andExpect(status().isForbidden());
        mockMvc.perform(patch(BASE_URL + "/tour-1/complete")).andExpect(status().isForbidden());
        verifyNoInteractions(tourService);
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void startTour_returns200() throws Exception {
        CollectionTourResponse res = sampleTour("tour-1", CollectionTourStatus.IN_PROGRESS);
        res.setActualStartTime(Instant.parse("2026-11-28T07:35:00Z"));
        when(tourService.startTourForTeamLeader("tour-1", LEADER_EMAIL)).thenReturn(res);

        mockMvc.perform(patch(BASE_URL + "/tour-1/start"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.actualStartTime").value("2026-11-28T07:35:00Z"));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void startTour_invalidStatus_returns400() throws Exception {
        when(tourService.startTourForTeamLeader("tour-1", LEADER_EMAIL))
                .thenThrow(new IllegalStateException("Only CONFIRMED tours can be started."));

        mockMvc.perform(patch(BASE_URL + "/tour-1/start"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void startStop_returns200() throws Exception {
        when(tourService.startStopForTeamLeader("tour-1", "stop-1", LEADER_EMAIL))
                .thenReturn(sampleTour("tour-1", CollectionTourStatus.IN_PROGRESS));

        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/start"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("tour-1"));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void completeStop_returns200() throws Exception {
        when(tourService.completeStopForTeamLeader("tour-1", "stop-1", LEADER_EMAIL))
                .thenReturn(sampleTour("tour-1", CollectionTourStatus.IN_PROGRESS));

        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/complete"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("tour-1"));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void skipStop_returns200() throws Exception {
        when(tourService.skipStopForTeamLeader("tour-1", "stop-1", LEADER_EMAIL))
                .thenReturn(sampleTour("tour-1", CollectionTourStatus.IN_PROGRESS));

        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/skip"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("tour-1"));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void stopAction_notAssigned_returns403() throws Exception {
        when(tourService.startStopForTeamLeader("tour-other", "stop-1", LEADER_EMAIL))
                .thenThrow(new SecurityException("Access denied: You are not assigned to this collection tour."));

        mockMvc.perform(patch(BASE_URL + "/tour-other/stops/stop-1/start"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void stopAction_stopNotFound_returns404() throws Exception {
        when(tourService.completeStopForTeamLeader("tour-1", "missing-stop", LEADER_EMAIL))
                .thenThrow(new ResourceNotFoundException("Stop not found with id: missing-stop"));

        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/missing-stop/complete"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void completeTour_returns200() throws Exception {
        CollectionTourResponse res = sampleTour("tour-1", CollectionTourStatus.COMPLETED);
        res.setCompletedAt(Instant.parse("2026-11-28T15:10:00Z"));
        when(tourService.completeTourForTeamLeader("tour-1", LEADER_EMAIL)).thenReturn(res);

        mockMvc.perform(patch(BASE_URL + "/tour-1/complete"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.completedAt").value("2026-11-28T15:10:00Z"));
    }

    // --- Ticket #47: record actual harvested quantity ---

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void recordStopActualQuantity_returns200WithStopAndTotals() throws Exception {
        CollectionTourResponse res = sampleTour("tour-1", CollectionTourStatus.IN_PROGRESS);
        TourStop stop = new TourStop();
        stop.setId("stop-1");
        stop.setOrchardId("orchard-1");
        stop.setEstimatedQuantityKg(500.0);
        stop.setActualQuantityKg(460.0);
        stop.setQuantityRecordedAt(Instant.parse("2026-11-29T14:00:00Z"));
        res.setStops(List.of(stop));
        res.setTotalQuantityKg(500.0);
        res.setTotalActualQuantityKg(460.0);

        when(tourService.recordStopActualQuantityForTeamLeader(
                org.mockito.ArgumentMatchers.eq("tour-1"),
                org.mockito.ArgumentMatchers.eq("stop-1"),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.eq(LEADER_EMAIL)))
                .thenReturn(res);

        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/quantity")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actualQuantityKg\":460}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalQuantityKg").value(500.0))
                .andExpect(jsonPath("$.totalActualQuantityKg").value(460.0))
                .andExpect(jsonPath("$.stops[0].id").value("stop-1"))
                .andExpect(jsonPath("$.stops[0].orchardId").value("orchard-1"))
                .andExpect(jsonPath("$.stops[0].estimatedQuantityKg").value(500.0))
                .andExpect(jsonPath("$.stops[0].actualQuantityKg").value(460.0))
                .andExpect(jsonPath("$.stops[0].quantityRecordedAt").value("2026-11-29T14:00:00Z"));
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void recordStopActualQuantity_negative_returns400() throws Exception {
        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/quantity")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actualQuantityKg\":-5}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
        verifyNoInteractions(tourService);
    }

    @Test
    @WithMockUser(username = LEADER_EMAIL, roles = "TEAM_LEADER")
    void recordStopActualQuantity_missingOrMalformed_returns400() throws Exception {
        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/quantity")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/quantity")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{invalid"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        verifyNoInteractions(tourService);
    }

    @Test
    @WithMockUser(username = "farmer@olive.tn", roles = "FARMER")
    void recordStopActualQuantity_farmerIsForbidden() throws Exception {
        mockMvc.perform(patch(BASE_URL + "/tour-1/stops/stop-1/quantity")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actualQuantityKg\":460}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(tourService);
    }
}
