package ISIMS.olive_connect.service;

import ISIMS.olive_connect.dto.ApiResponse;
import ISIMS.olive_connect.dto.NotificationResponse;
import ISIMS.olive_connect.dto.UnreadCountResponse;
import ISIMS.olive_connect.entity.AccountStatus;
import ISIMS.olive_connect.entity.Notification;
import ISIMS.olive_connect.entity.NotificationReferenceType;
import ISIMS.olive_connect.entity.NotificationType;
import ISIMS.olive_connect.entity.Role;
import ISIMS.olive_connect.entity.User;
import ISIMS.olive_connect.exception.ResourceNotFoundException;
import ISIMS.olive_connect.repository.NotificationRepository;
import ISIMS.olive_connect.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private NotificationRepository notificationRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private NotificationService service;

    private static User activeUser(String id, String email, Role role) {
        User u = new User();
        u.setId(id);
        u.setEmail(email);
        u.setRole(role);
        u.setStatus(AccountStatus.ACTIVE);
        return u;
    }

    private static Notification notification(String id, String recipientId, boolean read) {
        Notification n = new Notification();
        n.setId(id);
        n.setRecipientUserId(recipientId);
        n.setType(NotificationType.COLLECTION_SCHEDULED);
        n.setTitle("Collection Scheduled");
        n.setMessage("Tour scheduled.");
        n.setReferenceId("tour-1");
        n.setReferenceType(NotificationReferenceType.COLLECTION_TOUR);
        n.setRead(read);
        n.setCreatedAt(Instant.parse("2026-11-30T10:00:00Z"));
        return n;
    }

    @Test
    void notifyUser_activeUser_savesNotification() {
        User farmer = activeUser("u-1", "farmer@olive.tn", Role.FARMER);
        when(userRepository.findById("u-1")).thenReturn(Optional.of(farmer));
        when(notificationRepository.existsByDeduplicationKey("KEY-1")).thenReturn(false);

        service.notifyUser("u-1", NotificationType.COLLECTION_SCHEDULED, "Title", "Body",
                "tour-1", NotificationReferenceType.COLLECTION_TOUR, "KEY-1");

        ArgumentCaptor<Notification> captor = ArgumentCaptor.forClass(Notification.class);
        verify(notificationRepository).save(captor.capture());
        Notification saved = captor.getValue();
        assertEquals("u-1", saved.getRecipientUserId());
        assertEquals(NotificationType.COLLECTION_SCHEDULED, saved.getType());
        assertFalse(saved.isRead());
        assertEquals("KEY-1", saved.getDeduplicationKey());
        assertNotNull(saved.getCreatedAt());
    }

    @Test
    void notifyUser_duplicateKey_doesNotSaveSecondNotification() {
        User farmer = activeUser("u-1", "farmer@olive.tn", Role.FARMER);
        when(userRepository.findById("u-1")).thenReturn(Optional.of(farmer));
        when(notificationRepository.existsByDeduplicationKey("KEY-1")).thenReturn(true);

        service.notifyUser("u-1", NotificationType.COLLECTION_SCHEDULED, "Title", "Body",
                "tour-1", NotificationReferenceType.COLLECTION_TOUR, "KEY-1");

        verify(notificationRepository, never()).save(any());
    }

    @Test
    void notifyUser_missingOrInactiveOrSystemRecipient_skipsSafely() {
        service.notifyUser(null, NotificationType.TOUR_STARTED, "T", "M", "t1",
                NotificationReferenceType.COLLECTION_TOUR, null);
        service.notifyUser("system", NotificationType.TOUR_STARTED, "T", "M", "t1",
                NotificationReferenceType.COLLECTION_TOUR, null);

        User pending = activeUser("u-2", "pending@olive.tn", Role.FARMER);
        pending.setStatus(AccountStatus.PENDING_APPROVAL);
        when(userRepository.findById("u-2")).thenReturn(Optional.of(pending));
        when(userRepository.findById("u-missing")).thenReturn(Optional.empty());

        service.notifyUser("u-2", NotificationType.TOUR_STARTED, "T", "M", "t1",
                NotificationReferenceType.COLLECTION_TOUR, null);
        service.notifyUser("u-missing", NotificationType.TOUR_STARTED, "T", "M", "t1",
                NotificationReferenceType.COLLECTION_TOUR, null);

        verify(notificationRepository, never()).save(any());
    }

    @Test
    void notifyUserByEmail_skipsSystemAndResolvesManager() {
        service.notifyUserByEmail("system", NotificationType.TOUR_STARTED, "T", "M", "t1",
                NotificationReferenceType.COLLECTION_TOUR, "TOUR_STARTED:t1");
        verifyNoInteractions(userRepository);

        User manager = activeUser("cm-1", "cm@olive.tn", Role.COLLECTION_MANAGER);
        when(userRepository.findByEmail("cm@olive.tn")).thenReturn(Optional.of(manager));
        when(userRepository.findById("cm-1")).thenReturn(Optional.of(manager));
        when(notificationRepository.existsByDeduplicationKey("TOUR_STARTED:t1:cm-1")).thenReturn(false);

        service.notifyUserByEmail("cm@olive.tn", NotificationType.TOUR_STARTED, "T", "M", "t1",
                NotificationReferenceType.COLLECTION_TOUR, "TOUR_STARTED:t1");

        verify(notificationRepository).save(any(Notification.class));
    }

    @Test
    void getMyNotifications_andUnreadCount_filterByAuthenticatedUser() {
        User farmer = activeUser("u-1", "farmer@olive.tn", Role.FARMER);
        when(userRepository.findByEmail("farmer@olive.tn")).thenReturn(Optional.of(farmer));
        when(notificationRepository.findByRecipientUserIdOrderByCreatedAtDesc("u-1"))
                .thenReturn(List.of(notification("n-1", "u-1", false)));
        when(notificationRepository.findByRecipientUserIdAndReadFalseOrderByCreatedAtDesc("u-1"))
                .thenReturn(List.of(notification("n-1", "u-1", false)));
        when(notificationRepository.countByRecipientUserIdAndReadFalse("u-1")).thenReturn(1L);

        List<NotificationResponse> all = service.getMyNotifications("farmer@olive.tn", false);
        List<NotificationResponse> unread = service.getMyNotifications("farmer@olive.tn", true);
        UnreadCountResponse count = service.getUnreadCount("farmer@olive.tn");

        assertEquals(1, all.size());
        assertEquals(1, unread.size());
        assertEquals(1L, count.getUnreadCount());
    }

    @Test
    void markAsRead_enforcesOwnershipAndNotFound() {
        User farmer = activeUser("u-1", "farmer@olive.tn", Role.FARMER);
        Notification own = notification("n-1", "u-1", false);
        Notification other = notification("n-2", "u-2", false);

        when(userRepository.findByEmail("farmer@olive.tn")).thenReturn(Optional.of(farmer));
        when(notificationRepository.findById("n-1")).thenReturn(Optional.of(own));
        when(notificationRepository.findById("n-2")).thenReturn(Optional.of(other));
        when(notificationRepository.findById("n-missing")).thenReturn(Optional.empty());
        when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> inv.getArgument(0));

        NotificationResponse read = service.markAsRead("n-1", "farmer@olive.tn");
        assertTrue(read.isRead());
        assertNotNull(read.getReadAt());

        assertThrows(SecurityException.class, () -> service.markAsRead("n-2", "farmer@olive.tn"));
        assertThrows(ResourceNotFoundException.class, () -> service.markAsRead("n-missing", "farmer@olive.tn"));
    }

    @Test
    void markAllAsRead_updatesAllUnreadNotifications() {
        User farmer = activeUser("u-1", "farmer@olive.tn", Role.FARMER);
        Notification n1 = notification("n-1", "u-1", false);
        Notification n2 = notification("n-2", "u-1", false);

        when(userRepository.findByEmail("farmer@olive.tn")).thenReturn(Optional.of(farmer));
        when(notificationRepository.findByRecipientUserIdAndReadFalseOrderByCreatedAtDesc("u-1"))
                .thenReturn(List.of(n1, n2));

        ApiResponse res = service.markAllAsRead("farmer@olive.tn");

        assertTrue(res.isSuccess());
        assertTrue(n1.isRead());
        assertTrue(n2.isRead());
        verify(notificationRepository).saveAll(List.of(n1, n2));
    }
}
