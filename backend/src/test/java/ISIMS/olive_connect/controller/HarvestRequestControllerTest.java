package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.repository.UserRepository;
import ISIMS.olive_connect.security.AuthEntryPointJwt;
import ISIMS.olive_connect.security.JwtUtils;
import ISIMS.olive_connect.security.SecurityConfig;
import ISIMS.olive_connect.service.HarvestRequestService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(HarvestRequestController.class)
@Import({SecurityConfig.class, AuthEntryPointJwt.class})
class HarvestRequestControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private HarvestRequestService harvestRequestService;

    // Required by SecurityConfig
    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private JwtUtils jwtUtils;

    // A tour plans its bins, workers and mill loads from this quantity
    @Test
    @WithMockUser(roles = "FARMER")
    void request_withoutEstimatedQuantity_isBadRequest() throws Exception {
        mockMvc.perform(post("/api/harvest-requests").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orchardId\":\"o1\",\"requestType\":\"URGENT\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("estimatedQuantityKg: Estimated quantity is required"));
        verifyNoInteractions(harvestRequestService);
    }
}
