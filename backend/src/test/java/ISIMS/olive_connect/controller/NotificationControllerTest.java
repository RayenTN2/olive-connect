package ISIMS.olive_connect.controller;

import ISIMS.olive_connect.dto.ApiResponse;
import ISIMS.olive_connect.dto.NotificationResponse;
import ISIMS.olive_connect.dto.UnreadCountResponse;
import ISIMS.olive_connect.entity.NotificationReferenceType;
import ISIMS.olive_connect.entity.NotificationType;
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.UserRepository;
import ISIMS.olive_connect.security.AuthEntryPointJwt;
import ISIMS.olive_connect.security.JwtUtils;
import ISIMS.olive_connect.security.SecurityConfig;
import ISIMS.olive_connect.service.NotificationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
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

@WebMvcTest(NotificationController.class)
@Import({SecurityConfig.class, AuthEntryPointJwt.class})
class NotificationControllerTest {

    private static final String BASE_URL = "/api/notifications";
    private static final String USER_EMAIL = "farmer@olive.tn";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private NotificationService notificationService;

    @MockitoBean
    private UserRepository userRepository;

    @MockitoBean
    private JwtUtils jwtUtils;

    private static NotificationResponse sampleNotification(boolean read) {
        NotificationResponse res = new NotificationResponse();
        res.setId("n-1");
        res.setType(NotificationType.HARVEST_REQUEST_APPROVED);
        res.setTitle("Harvest Request Accepted");
        res.setMessage("Your harvest request has been accepted.");
        res.setReferenceId("hr-1");
        res.setReferenceType(NotificationReferenceType.HARVEST_REQUEST);
        res.setRead(read);
        res.setCreatedAt(Instant.parse("2026-11-30T10:00:00Z"));
        return res;
    }

    @Test
    void anonymous_isUnauthorized() throws Exception {
        mockMvc.perform(get(BASE_URL)).andExpect(status().isUnauthorized());
        mockMvc.perform(get(BASE_URL + "/unread-count")).andExpect(status().isUnauthorized());
        mockMvc.perform(patch(BASE_URL + "/n-1/read")).andExpect(status().isUnauthorized());
        mockMvc.perform(patch(BASE_URL + "/read-all")).andExpect(status().isUnauthorized());
        verifyNoInteractions(notificationService);
    }

    @Test
    @WithMockUser(username = USER_EMAIL, roles = "FARMER")
    void getMyNotifications_returnsList() throws Exception {
        when(notificationService.getMyNotifications(USER_EMAIL, false))
                .thenReturn(List.of(sampleNotification(false)));

        mockMvc.perform(get(BASE_URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("n-1"))
                .andExpect(jsonPath("$[0].read").value(false));
    }

    @Test
    @WithMockUser(username = USER_EMAIL, roles = "TEAM_LEADER")
    void getMyNotifications_unreadOnly_passesFlag() throws Exception {
        when(notificationService.getMyNotifications(USER_EMAIL, true)).thenReturn(List.of());

        mockMvc.perform(get(BASE_URL).param("unreadOnly", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        verify(notificationService).getMyNotifications(USER_EMAIL, true);
    }

    @Test
    @WithMockUser(username = USER_EMAIL, roles = "FARMER")
    void getUnreadCount_returnsCount() throws Exception {
        when(notificationService.getUnreadCount(USER_EMAIL)).thenReturn(new UnreadCountResponse(4));

        mockMvc.perform(get(BASE_URL + "/unread-count"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(4));
    }

    @Test
    @WithMockUser(username = USER_EMAIL, roles = "FARMER")
    void markAsRead_returns200() throws Exception {
        NotificationResponse read = sampleNotification(true);
        read.setReadAt(Instant.parse("2026-11-30T10:05:00Z"));
        when(notificationService.markAsRead("n-1", USER_EMAIL)).thenReturn(read);

        mockMvc.perform(patch(BASE_URL + "/n-1/read"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.read").value(true));
    }

    @Test
    @WithMockUser(username = USER_EMAIL, roles = "FARMER")
    void markAsRead_otherUsersNotification_returns403() throws Exception {
        when(notificationService.markAsRead("n-other", USER_EMAIL))
                .thenThrow(new SecurityException("Access denied: You cannot access another user's notification."));

        mockMvc.perform(patch(BASE_URL + "/n-other/read"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @WithMockUser(username = USER_EMAIL, roles = "FARMER")
    void markAsRead_missing_returns404() throws Exception {
        when(notificationService.markAsRead("n-missing", USER_EMAIL))
                .thenThrow(new ResourceNotFoundException("Notification not found"));

        mockMvc.perform(patch(BASE_URL + "/n-missing/read"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @WithMockUser(username = USER_EMAIL, roles = "COLLECTION_MANAGER")
    void markAllAsRead_returns200() throws Exception {
        when(notificationService.markAllAsRead(USER_EMAIL))
                .thenReturn(new ApiResponse(true, "2 notification(s) marked as read."));

        mockMvc.perform(patch(BASE_URL + "/read-all"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }
}
