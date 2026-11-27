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

    public SOSResponse() {}

    public SOSResponse(String incidentId, String studentId, SOSIncidentStatus status, 
                       EmergencyMode mode, boolean locationAttached, Instant createdAt, String message) {
        this(incidentId, studentId, status, mode, locationAttached, createdAt, message, null);
    }

    public SOSResponse(String incidentId, String studentId, SOSIncidentStatus status, 
                       EmergencyMode mode, boolean locationAttached, Instant createdAt, String message, String acknowledgedBy) {
        this.incidentId = incidentId;
        this.studentId = studentId;
        this.status = status;
        this.mode = mode;
        this.locationAttached = locationAttached;
        this.createdAt = createdAt;
        this.message = message;
        this.acknowledgedBy = acknowledgedBy;
    }

    public String getIncidentId() { return incidentId; }
    public String getStudentId() { return studentId; }
    public SOSIncidentStatus getStatus() { return status; }
    public EmergencyMode getMode() { return mode; }
    public boolean isLocationAttached() { return locationAttached; }
    public Instant getCreatedAt() { return createdAt; }
    public String getMessage() { return message; }
    public String getAcknowledgedBy() { return acknowledgedBy; }
}
