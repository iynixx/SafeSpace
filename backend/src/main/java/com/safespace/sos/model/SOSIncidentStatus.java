package com.safespace.sos.model;

public enum SOSIncidentStatus {
    INITIATING,          // Alert request received by backend, processing
    DISPATCH_ATTEMPTED,  // Backend attempted to push to FCM/contacts
    DISPATCHED,          // Push successfully accepted by FCM gateway
    ACKNOWLEDGED,        // At least one trusted contact or security responded
    RESOLVED,            // User safely confirmed end of emergency
    CANCELLED            // Cancelled within buffer period (if applicable)
}