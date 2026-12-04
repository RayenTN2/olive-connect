package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.repository.UserRepository;
import ISIMS.olive_connect.security.AuthEntryPointJwt;
import ISIMS.olive_connect.security.JwtUtils;
import ISIMS.olive_connect.security.SecurityConfig;
import ISIMS.olive_connect.service.MillManagerService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(PressroomController.class)
@Import({SecurityConfig.class, AuthEntryPointJwt.class})
class PressroomControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private MillManagerService millManagerService;

    // Required by SecurityConfig
    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private JwtUtils jwtUtils;

    @Test
    @WithMockUser(roles = "COLLECTION_MANAGER")
    void otherStaff_cannotUseTheMillSpace() throws Exception {
        mockMvc.perform(get("/api/pressroom/deliveries")).andExpect(status().isForbidden());
        verifyNoInteractions(millManagerService);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void admin_hasNoMillOfItsOwn() throws Exception {
        mockMvc.perform(get("/api/pressroom/mill")).andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(username = "pressoir@olive.tn", roles = "MILL_MANAGER")
    void deliveries_defaultToTheNext14Days() throws Exception {
        when(millManagerService.getMyDeliveries(eq("pressoir@olive.tn"), any(), any(), eq(null))).thenReturn(List.of());

        mockMvc.perform(get("/api/pressroom/deliveries").param("from", "2026-12-04")).andExpect(status().isOk());

        verify(millManagerService).getMyDeliveries("pressoir@olive.tn", LocalDate.parse("2026-12-04"), LocalDate.parse("2026-12-17"), null);
    }

    @Test
    @WithMockUser(roles = "MILL_MANAGER")
    void receive_withoutQuality_isBadRequest() throws Exception {
        mockMvc.perform(patch("/api/pressroom/deliveries/t1/2/receive").contentType(MediaType.APPLICATION_JSON).content("{\"receivedQuantityKg\":700}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("quality: Quality is required"));
        verifyNoInteractions(millManagerService);
    }

    @Test
    @WithMockUser(roles = "MILL_MANAGER")
    void reject_withoutReason_isBadRequest() throws Exception {
        mockMvc.perform(patch("/api/pressroom/deliveries/t1/2/reject").contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\" \"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(millManagerService);
    }

    @Test
    @WithMockUser(roles = "MILL_MANAGER")
    void capacity_negative_isBadRequest() throws Exception {
        mockMvc.perform(put("/api/pressroom/capacity/2026-12-10").contentType(MediaType.APPLICATION_JSON).content("{\"availableKg\":-1}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(millManagerService);
    }
}
