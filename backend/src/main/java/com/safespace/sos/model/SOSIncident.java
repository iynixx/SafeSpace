package com.safespace.sos.model;

import java.time.Instant;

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

    // Security dispatch acknowledgment
    private String acknowledgedBy;
    private Instant acknowledgedAt;

    private Instant createdAt;
    private Instant updatedAt;
    private Instant resolvedAt;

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

    // Getters and Setters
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

    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Instant getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(Instant resolvedAt) { this.resolvedAt = resolvedAt; }
}
