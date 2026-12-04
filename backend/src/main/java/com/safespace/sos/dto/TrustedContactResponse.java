
package com.safespace.sos.dto;

import java.time.Instant;

public class TrustedContactResponse {

    private String contactId;
    private String studentId;
    private String name;
    private String phoneNumber;
    private String relationship;
    private boolean consentGranted;
    private String invitationStatus;
    private String invitationCode;
    private Instant invitationExpiresAt;
    private Instant createdAt;

    public TrustedContactResponse() {
    }

    // Constructor for normal contact responses.
    public TrustedContactResponse(
            String contactId,
            String studentId,
            String name,
            String phoneNumber,
            String relationship,
            boolean consentGranted,
            String invitationStatus,
            Instant createdAt) {

        this.contactId = contactId;
        this.studentId = studentId;
        this.name = name;
        this.phoneNumber = phoneNumber;
        this.relationship = relationship;
        this.consentGranted = consentGranted;
        this.invitationStatus = invitationStatus;
        this.createdAt = createdAt;
    }

    // Constructor for the one-time invitation response.
    public TrustedContactResponse(
            String contactId,
            String studentId,
            String name,
            String phoneNumber,
            String relationship,
            boolean consentGranted,
            String invitationStatus,
            Instant createdAt,
            String invitationCode,
            Instant invitationExpiresAt) {

        this(
                contactId,
                studentId,
                name,
                phoneNumber,
                relationship,
                consentGranted,
                invitationStatus,
                createdAt
        );

        this.invitationCode = invitationCode;
        this.invitationExpiresAt = invitationExpiresAt;
    }

    public String getContactId() {
        return contactId;
    }

    public String getStudentId() {
        return studentId;
    }

    public String getName() {
        return name;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public String getRelationship() {
        return relationship;
    }

    public boolean isConsentGranted() {
        return consentGranted;
    }

    public String getInvitationStatus() {
        return invitationStatus;
    }

    public String getInvitationCode() {
        return invitationCode;
    }

    public Instant getInvitationExpiresAt() {
        return invitationExpiresAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
