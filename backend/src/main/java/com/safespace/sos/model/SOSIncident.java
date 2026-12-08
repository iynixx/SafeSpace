package com.safespace.sos.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

public class SOSIncident {
    private String incidentId;
    private String studentId;
    private SOSIncidentStatus status;
    private EmergencyMode mode;

    // GPS never blocks alert creation
    private Double latitude;
    private Double longitude;
    private Double accuracy;
    private Instant locationTimestamp;

    // Admin dispatch acknowledgment
    private String acknowledgedBy;
    private Instant acknowledgedAt;
    private String dispatchNotes;

    // FCM notification telemetry (acceptance vs failures; does not assert device delivery)
    private int fcmAcceptedCount;
    private int fcmFailedCount;
    private List<NotificationAttempt> notificationAttempts = new ArrayList<>();

    private Instant createdAt;
    private Instant updatedAt;
    private Instant resolvedAt;
    private List<String> evidenceIds = new ArrayList<>();

    public SOSIncident() {}

    public SOSIncident(String incidentId, String studentId, EmergencyMode mode,
                       Double latitude, Double longitude, Double accuracy, Instant locationTimestamp) {
        this.incidentId = incidentId;
        this.studentId = studentId;
        this.status = SOSIncidentStatus.INITIATING;
        this.mode = mode != null ? mode : EmergencyMode.NONE;
        this.latitude = latitude;
        this.longitude = longitude;
        this.accuracy = accuracy;
        this.locationTimestamp = locationTimestamp;
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    public String getIncidentId() { return incidentId; }
    public void setIncidentId(String incidentId) { this.incidentId = incidentId; }

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public SOSIncidentStatus getStatus() { return status; }
    public void setStatus(SOSIncidentStatus status) {
        this.status = status;
        this.updatedAt = Instant.now();
    }

    public EmergencyMode getMode() { return mode; }
    public void setMode(EmergencyMode mode) {
        this.mode = mode;
        this.updatedAt = Instant.now();
    }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public Double getAccuracy() { return accuracy; }
    public void setAccuracy(Double accuracy) { this.accuracy = accuracy; }

    public Instant getLocationTimestamp() { return locationTimestamp; }
    public void setLocationTimestamp(Instant locationTimestamp) { this.locationTimestamp = locationTimestamp; }

    public String getAcknowledgedBy() { return acknowledgedBy; }
    public void setAcknowledgedBy(String acknowledgedBy) {
        this.acknowledgedBy = acknowledgedBy;
        this.updatedAt = Instant.now();
    }

    public Instant getAcknowledgedAt() { return acknowledgedAt; }
    public void setAcknowledgedAt(Instant acknowledgedAt) { this.acknowledgedAt = acknowledgedAt; }

    public String getDispatchNotes() { return dispatchNotes; }
    public void setDispatchNotes(String dispatchNotes) { this.dispatchNotes = dispatchNotes; }

    public int getFcmAcceptedCount() { return fcmAcceptedCount; }
    public void setFcmAcceptedCount(int fcmAcceptedCount) { this.fcmAcceptedCount = fcmAcceptedCount; }

    public int getFcmFailedCount() { return fcmFailedCount; }
    public void setFcmFailedCount(int fcmFailedCount) { this.fcmFailedCount = fcmFailedCount; }

    public List<NotificationAttempt> getNotificationAttempts() { return notificationAttempts; }
    public void setNotificationAttempts(List<NotificationAttempt> notificationAttempts) {
        this.notificationAttempts = notificationAttempts != null ? notificationAttempts : new ArrayList<>();
    }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }

    public List<String> getEvidenceIds() { return evidenceIds; }
    public void setEvidenceIds(List<String> evidenceIds) {
        this.evidenceIds = evidenceIds != null ? evidenceIds : new ArrayList<>();
    }
}
