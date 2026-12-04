package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.dto.OilMillResponse;
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.UserRepository;
import ISIMS.olive_connect.security.AuthEntryPointJwt;
import ISIMS.olive_connect.security.JwtUtils;
import ISIMS.olive_connect.security.SecurityConfig;
import ISIMS.olive_connect.service.MillManagerService;
import ISIMS.olive_connect.service.OilMillService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(OilMillController.class)
@Import({SecurityConfig.class, AuthEntryPointJwt.class})
class OilMillControllerTest {

    private static final String URL = "/api/oil-mills";
    private static final String VALID_BODY = "{\"name\":\"Huilerie Centrale\",\"address\":\"Route de Tunis\",\"latitude\":34.74,\"longitude\":10.76,\"dailyCapacityKg\":5000}";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private OilMillService oilMillService;

    @MockitoBean
    private MillManagerService millManagerService;

    // Required by SecurityConfig
    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private JwtUtils jwtUtils;

    private OilMillResponse mill(boolean active) {
        OilMillResponse response = new OilMillResponse();
        response.setId("m1");
        response.setName("Huilerie Centrale");
        response.setDailyCapacityKg(5000);
        response.setActive(active);
        return response;
    }

    @Test
    void anonymous_isUnauthorized() throws Exception {
        mockMvc.perform(get(URL)).andExpect(status().isUnauthorized());
        verifyNoInteractions(oilMillService);
    }

    @Test
    @WithMockUser(roles = "COLLECTION_MANAGER")
    void collectionManager_readsButCannotChangeMills() throws Exception {
        when(oilMillService.getOilMills(null)).thenReturn(List.of(mill(true)));
        mockMvc.perform(get(URL)).andExpect(status().isOk()).andExpect(jsonPath("$[0].id").value("m1"));

        mockMvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(VALID_BODY)).andExpect(status().isForbidden());
        mockMvc.perform(put(URL + "/m1").contentType(MediaType.APPLICATION_JSON).content(VALID_BODY)).andExpect(status().isForbidden());
        mockMvc.perform(patch(URL + "/m1/status").param("active", "false")).andExpect(status().isForbidden());
        verify(oilMillService, never()).createOilMill(any());
        verify(oilMillService, never()).updateOilMill(any(), any());
        verify(oilMillService, never()).updateOilMillStatus(any(), anyBoolean());
    }

    @Test
    @WithMockUser(roles = "TEAM_LEADER")
    void otherRoles_cannotReadMills() throws Exception {
        mockMvc.perform(get(URL)).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "LOGISTICS_MANAGER")
    void logisticsManager_createsEditsAndSwitchesMills() throws Exception {
        when(oilMillService.createOilMill(any())).thenReturn(mill(true));
        when(oilMillService.updateOilMill(eq("m1"), any())).thenReturn(mill(true));
        when(oilMillService.updateOilMillStatus("m1", false)).thenReturn(mill(false));

        mockMvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(VALID_BODY)).andExpect(status().isCreated());
        mockMvc.perform(put(URL + "/m1").contentType(MediaType.APPLICATION_JSON).content(VALID_BODY)).andExpect(status().isOk());
        mockMvc.perform(patch(URL + "/m1/status").param("active", "false"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void admin_readsMillsButCannotChangeThem() throws Exception {
        when(oilMillService.getOilMills(null)).thenReturn(List.of(mill(true)));
        mockMvc.perform(get(URL)).andExpect(status().isOk());
        mockMvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(VALID_BODY)).andExpect(status().isForbidden());
        verify(oilMillService, never()).createOilMill(any());
    }

    @Test
    @WithMockUser(roles = "COLLECTION_MANAGER")
    void capacityOfADay_isOneAnswerForEveryMill() throws Exception {
        when(oilMillService.availableOn(java.time.LocalDate.parse("2026-12-04"))).thenReturn(java.util.Map.of("m1", 1500.0));
        mockMvc.perform(get(URL + "/capacity").param("day", "2026-12-04"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.m1").value(1500.0));
    }

    @Test
    @WithMockUser(roles = "LOGISTICS_MANAGER")
    void create_withoutCapacity_isBadRequest() throws Exception {
        mockMvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Huilerie\",\"latitude\":34.7,\"longitude\":10.7}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("dailyCapacityKg: Daily capacity must be greater than 0"));
        verifyNoInteractions(oilMillService);
    }

    @Test
    @WithMockUser(roles = "LOGISTICS_MANAGER")
    void unknownMill_isNotFound() throws Exception {
        when(oilMillService.getOilMillById("nope")).thenThrow(new ResourceNotFoundException("Oil mill not found with id: nope"));
        mockMvc.perform(get(URL + "/nope")).andExpect(status().isNotFound());
    }

    // Gap S1: a valid token no longer outlives a suspension
    @Test
    void tokenOfASuspendedAccount_isRefusedAtOnce() throws Exception {
        ISIMS.olive_connect.entity.User user = new ISIMS.olive_connect.entity.User();
        user.setEmail("chef@olive.tn");
        user.setRole(ISIMS.olive_connect.entity.Role.COLLECTION_MANAGER);
        user.setEmailVerified(true);
        user.setStatus(ISIMS.olive_connect.entity.AccountStatus.ACTIVE);
        when(jwtUtils.validateJwtToken("t")).thenReturn(true);
        when(jwtUtils.getUserNameFromJwtToken("t")).thenReturn("chef@olive.tn");
        when(userRepository.findByEmail("chef@olive.tn")).thenReturn(java.util.Optional.of(user));
        when(oilMillService.getOilMills(null)).thenReturn(List.of());

        mockMvc.perform(get(URL).header("Authorization", "Bearer t")).andExpect(status().isOk());

        user.setStatus(ISIMS.olive_connect.entity.AccountStatus.SUSPENDED);
        mockMvc.perform(get(URL).header("Authorization", "Bearer t")).andExpect(status().isUnauthorized());
    }
}

