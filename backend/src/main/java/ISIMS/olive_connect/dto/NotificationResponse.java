package ISIMS.olive_connect.dto;

import ISIMS.olive_connect.entity.Notification;
import ISIMS.olive_connect.entity.NotificationReferenceType;
import ISIMS.olive_connect.entity.NotificationType;

import java.time.Instant;

public class NotificationResponse {

    private String id;
    private NotificationType type;
    private String title;
    private String message;
    private String referenceId;
    private NotificationReferenceType referenceType;
    private boolean read;
    private Instant readAt;
    private Instant createdAt;

    public static NotificationResponse fromEntity(Notification notification) {
        NotificationResponse res = new NotificationResponse();
        res.setId(notification.getId());
        res.setType(notification.getType());
        res.setTitle(notification.getTitle());
        res.setMessage(notification.getMessage());
        res.setReferenceId(notification.getReferenceId());
        res.setReferenceType(notification.getReferenceType());
        res.setRead(notification.isRead());
        res.setReadAt(notification.getReadAt());
        res.setCreatedAt(notification.getCreatedAt());
        return res;
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public NotificationType getType() { return type; }
    public void setType(NotificationType type) { this.type = type; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getReferenceId() { return referenceId; }
    public void setReferenceId(String referenceId) { this.referenceId = referenceId; }

    public NotificationReferenceType getReferenceType() { return referenceType; }
    public void setReferenceType(NotificationReferenceType referenceType) { this.referenceType = referenceType; }

    public boolean isRead() { return read; }
    public void setRead(boolean read) { this.read = read; }

    public Instant getReadAt() { return readAt; }
    public void setReadAt(Instant readAt) { this.readAt = readAt; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
