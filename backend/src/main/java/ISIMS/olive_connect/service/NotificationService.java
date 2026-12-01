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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

@Service
public class NotificationService {

    private static final Logger logger = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    public NotificationService(NotificationRepository notificationRepository,
                               UserRepository userRepository) {
        this.notificationRepository = notificationRepository;
        this.userRepository = userRepository;
    }

    public void notifyUser(String recipientUserId,
                           NotificationType type,
                           String title,
                           String message,
                           String referenceId,
                           NotificationReferenceType referenceType,
                           String deduplicationKey) {
        if (recipientUserId == null || recipientUserId.isBlank()
                || "system".equalsIgnoreCase(recipientUserId.trim())) {
            logger.debug("Skipping notification {} due to missing or system recipient: {}", type, recipientUserId);
            return;
        }

        Optional<User> recipientOpt = userRepository.findById(recipientUserId.trim());
        if (recipientOpt.isEmpty() || recipientOpt.get().getStatus() != AccountStatus.ACTIVE) {
            logger.warn("Skipping notification {} for missing or inactive recipient id: {}", type, recipientUserId);
            return;
        }

        if (deduplicationKey != null && notificationRepository.existsByDeduplicationKey(deduplicationKey)) {
            return;
        }

        Notification notification = new Notification();
        notification.setRecipientUserId(recipientOpt.get().getId());
        notification.setType(type);
        notification.setTitle(title);
        notification.setMessage(message);
        notification.setReferenceId(referenceId);
        notification.setReferenceType(referenceType);
        notification.setRead(false);
        notification.setCreatedAt(Instant.now());
        notification.setDeduplicationKey(deduplicationKey);

        notificationRepository.save(notification);
    }

    public void notifyUserByEmail(String recipientEmail,
                                  NotificationType type,
                                  String title,
                                  String message,
                                  String referenceId,
                                  NotificationReferenceType referenceType,
                                  String deduplicationKey) {
        if (recipientEmail == null || recipientEmail.isBlank()
                || "system".equalsIgnoreCase(recipientEmail.trim())) {
            logger.debug("Skipping email-resolved notification {} for invalid/system actor: {}", type, recipientEmail);
            return;
        }

        Optional<User> recipientOpt = userRepository.findByEmail(recipientEmail.trim());
        if (recipientOpt.isEmpty()) {
            logger.warn("Skipping notification {}: no user found with email {}", type, recipientEmail);
            return;
        }

        User recipient = recipientOpt.get();
        String perUserKey = deduplicationKey != null ? deduplicationKey + ":" + recipient.getId() : null;
        notifyUser(recipient.getId(), type, title, message, referenceId, referenceType, perUserKey);
    }

    public void notifyActiveUsersByRole(Role role,
                                        NotificationType type,
                                        String title,
                                        String message,
                                        String referenceId,
                                        NotificationReferenceType referenceType,
                                        String baseDeduplicationKey) {
        List<User> recipients = userRepository.findByRoleAndStatus(role, AccountStatus.ACTIVE);
        for (User recipient : recipients) {
            String perUserKey = baseDeduplicationKey != null ? baseDeduplicationKey + ":" + recipient.getId() : null;
            notifyUser(recipient.getId(), type, title, message, referenceId, referenceType, perUserKey);
        }
    }

    public List<NotificationResponse> getMyNotifications(String userEmail, boolean unreadOnly) {
        User currentUser = resolveUserByEmail(userEmail);
        List<Notification> notifications = unreadOnly
                ? notificationRepository.findByRecipientUserIdAndReadFalseOrderByCreatedAtDesc(currentUser.getId())
                : notificationRepository.findByRecipientUserIdOrderByCreatedAtDesc(currentUser.getId());
        return notifications.stream()
                .map(NotificationResponse::fromEntity)
                .toList();
    }

    public UnreadCountResponse getUnreadCount(String userEmail) {
        User currentUser = resolveUserByEmail(userEmail);
        return new UnreadCountResponse(
                notificationRepository.countByRecipientUserIdAndReadFalse(currentUser.getId())
        );
    }

    public NotificationResponse markAsRead(String notificationId, String userEmail) {
        User currentUser = resolveUserByEmail(userEmail);
        Notification notification = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found with id: " + notificationId));

        if (!currentUser.getId().equals(notification.getRecipientUserId())) {
            throw new SecurityException("Access denied: You cannot access another user's notification.");
        }

        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(Instant.now());
            notification = notificationRepository.save(notification);
        }
        return NotificationResponse.fromEntity(notification);
    }

    public ApiResponse markAllAsRead(String userEmail) {
        User currentUser = resolveUserByEmail(userEmail);
        List<Notification> unread = notificationRepository
                .findByRecipientUserIdAndReadFalseOrderByCreatedAtDesc(currentUser.getId());

        if (!unread.isEmpty()) {
            Instant now = Instant.now();
            for (Notification notification : unread) {
                notification.setRead(true);
                notification.setReadAt(now);
            }
            notificationRepository.saveAll(unread);
        }
        return new ApiResponse(true, unread.size() + " notification(s) marked as read.");
    }

    private User resolveUserByEmail(String userEmail) {
        return userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + userEmail));
    }
}
