package com.safespace.sos.dto;

import com.safespace.sos.model.EmergencyMode;
import jakarta.validation.constraints.NotBlank;

public class SOSActivateRequest {
    @NotBlank(message = "studentId cannot be blank")
    private String studentId;

    private EmergencyMode mode;
    private Double latitude;
    private Double longitude;
    private Double accuracy;
    private Long locationTimestamp;

    public SOSActivateRequest() {}

    public String getStudentId() { return studentId; }
    public void setStudentId(String studentId) { this.studentId = studentId; }

    public EmergencyMode getMode() { return mode; }
    public void setMode(EmergencyMode mode) { this.mode = mode; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public Double getAccuracy() { return accuracy; }
    public void setAccuracy(Double accuracy) { this.accuracy = accuracy; }

    public Long getLocationTimestamp() { return locationTimestamp; }
    public void setLocationTimestamp(Long locationTimestamp) { this.locationTimestamp = locationTimestamp; }
}