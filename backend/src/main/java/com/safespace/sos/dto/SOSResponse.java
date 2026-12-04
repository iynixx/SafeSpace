package com.safespace.sos.dto;

import com.safespace.sos.model.EmergencyMode;
import com.safespace.sos.model.SOSIncidentStatus;

import java.time.Instant;

public class SOSResponse {
    private String incidentId;
    private String studentId;
    private SOSIncidentStatus status;
    private EmergencyMode mode;
    private boolean locationAttached;
    private Instant createdAt;
    private String message;
    private String acknowledgedBy;
    private int fcmAcceptedCount;
    private int fcmFailedCount;
    private String deliveryGuarantee;

    public SOSResponse() {}

    public SOSResponse(String incidentId, String studentId, SOSIncidentStatus status,
                       EmergencyMode mode, boolean locationAttached, Instant createdAt, String message) {
        this(incidentId, studentId, status, mode, locationAttached, createdAt, message, null, 0, 0, null);
    }

    public SOSResponse(String incidentId, String studentId, SOSIncidentStatus status,
                       EmergencyMode mode, boolean locationAttached, Instant createdAt, String message, String acknowledgedBy) {
        this(incidentId, studentId, status, mode, locationAttached, createdAt, message, acknowledgedBy, 0, 0, null);
    }

    public SOSResponse(String incidentId, String studentId, SOSIncidentStatus status,
                       EmergencyMode mode, boolean locationAttached, Instant createdAt, String message,
                       String acknowledgedBy, int fcmAcceptedCount, int fcmFailedCount, String deliveryGuarantee) {
        this.incidentId = incidentId;
        this.studentId = studentId;
        this.status = status;
        this.mode = mode;
        this.locationAttached = locationAttached;
        this.createdAt = createdAt;
        this.message = message;
        this.acknowledgedBy = acknowledgedBy;
        this.fcmAcceptedCount = fcmAcceptedCount;
        this.fcmFailedCount = fcmFailedCount;
        this.deliveryGuarantee = deliveryGuarantee;
    }

    public String getIncidentId() { return incidentId; }
    public String getStudentId() { return studentId; }
    public SOSIncidentStatus getStatus() { return status; }
    public EmergencyMode getMode() { return mode; }
    public boolean isLocationAttached() { return locationAttached; }
    public Instant getCreatedAt() { return createdAt; }
    public String getMessage() { return message; }
    public String getAcknowledgedBy() { return acknowledgedBy; }
    public int getFcmAcceptedCount() { return fcmAcceptedCount; }
    public int getFcmFailedCount() { return fcmFailedCount; }
    public String getDeliveryGuarantee() { return deliveryGuarantee; }
}
