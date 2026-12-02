package com.safespace.sos.dto;

import java.time.Instant;

/**
 * Safe response DTO for TrustedContact that hides raw device FCM push tokens.
 */
public class TrustedContactResponse {
    private String contactId;
    private String studentId;
    private String name;
    private String phoneNumber;
    private String relationship;
    private boolean consentGranted;
    private boolean fcmTokenRegistered;
    private Instant createdAt;

    public TrustedContactResponse() {}

    public TrustedContactResponse(String contactId, String studentId, String name, String phoneNumber,
                                  String relationship, boolean consentGranted, boolean fcmTokenRegistered, Instant createdAt) {
        this.contactId = contactId;
        this.studentId = studentId;
        this.name = name;
        this.phoneNumber = phoneNumber;
        this.relationship = relationship;
        this.consentGranted = consentGranted;
        this.fcmTokenRegistered = fcmTokenRegistered;
        this.createdAt = createdAt;
    }

    public String getContactId() { return contactId; }
    public String getStudentId() { return studentId; }
    public String getName() { return name; }
    public String getPhoneNumber() { return phoneNumber; }
    public String getRelationship() { return relationship; }
    public boolean isConsentGranted() { return consentGranted; }
    public boolean isFcmTokenRegistered() { return fcmTokenRegistered; }
    public Instant getCreatedAt() { return createdAt; }
}
