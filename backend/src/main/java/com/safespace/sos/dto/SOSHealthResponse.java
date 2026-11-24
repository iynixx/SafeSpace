package com.safespace.sos.dto;

import java.time.Instant;

public class SOSHealthResponse {
    private String status;
    private String service;
    private Instant timestamp;
    private String message;

    public SOSHealthResponse() {}

    public SOSHealthResponse(String status, String service, Instant timestamp, String message) {
        this.status = status;
        this.service = service;
        this.timestamp = timestamp;
        this.message = message;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getService() {
        return service;
    }

    public void setService(String service) {
        this.service = service;
    }

    public Instant getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(Instant timestamp) {
        this.timestamp = timestamp;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }
}
