package com.safespace.sos.model;

import java.time.Instant;

public class NotificationAttempt {
    private String contactId;
    private String contactName;
    private String status; // FCM_ACCEPTED, FCM_FAILED, SKIPPED_NO_TOKEN, SKIPPED_NO_CONSENT
    private String deliveryStage; // FCM_GATEWAY_ACCEPTED, FAILED, NOT_SENT
    private String fcmMessageId;
    private String errorMessage;
    private Instant attemptedAt;

    public NotificationAttempt() {}

    public NotificationAttempt(String contactId, String contactName, String status, String deliveryStage,
                               String fcmMessageId, String errorMessage, Instant attemptedAt) {
        this.contactId = contactId;
        this.contactName = contactName;
        this.status = status;
        this.deliveryStage = deliveryStage;
        this.fcmMessageId = fcmMessageId;
        this.errorMessage = errorMessage;
        this.attemptedAt = attemptedAt;
    }

    public String getContactId() { return contactId; }
    public void setContactId(String contactId) { this.contactId = contactId; }

    public String getContactName() { return contactName; }
    public void setContactName(String contactName) { this.contactName = contactName; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getDeliveryStage() { return deliveryStage; }
    public void setDeliveryStage(String deliveryStage) { this.deliveryStage = deliveryStage; }

    public String getFcmMessageId() { return fcmMessageId; }
    public void setFcmMessageId(String fcmMessageId) { this.fcmMessageId = fcmMessageId; }

    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }

    public Instant getAttemptedAt() { return attemptedAt; }
    public void setAttemptedAt(Instant attemptedAt) { this.attemptedAt = attemptedAt; }
}
