
package com.safespace.sos.model;

import java.time.Instant;

public class TrustedContact {

    private String contactId;
    private String studentId;
    private String recipientUserId;

    private String invitationStatus;
    private String invitationCodeHash;
    private Instant invitationExpiresAt;

    private String name;
    private String phoneNumber;
    private String relationship;

    private boolean consentGranted;
    private Instant createdAt;

    public TrustedContact() {
    }

    public TrustedContact(
            String contactId,
            String studentId,
            String name,
            String phoneNumber,
            String relationship,
            boolean consentGranted) {

        this.contactId = contactId;
        this.studentId = studentId;
        this.name = name;
        this.phoneNumber = phoneNumber;
        this.relationship = relationship;
        this.consentGranted = consentGranted;
        this.invitationStatus = "PENDING";
        this.createdAt = Instant.now();
    }

    public String getContactId() {
        return contactId;
    }

    public void setContactId(String contactId) {
        this.contactId = contactId;
    }

    public String getStudentId() {
        return studentId;
    }

    public void setStudentId(String studentId) {
        this.studentId = studentId;
    }

    public String getRecipientUserId() {
        return recipientUserId;
    }

    public void setRecipientUserId(String recipientUserId) {
        this.recipientUserId = recipientUserId;
    }

    public String getInvitationStatus() {
        return invitationStatus;
    }

    public void setInvitationStatus(String invitationStatus) {
        this.invitationStatus = invitationStatus;
    }

    public String getInvitationCodeHash() {
        return invitationCodeHash;
    }

    public void setInvitationCodeHash(String invitationCodeHash) {
        this.invitationCodeHash = invitationCodeHash;
    }

    public Instant getInvitationExpiresAt() {
        return invitationExpiresAt;
    }

    public void setInvitationExpiresAt(Instant invitationExpiresAt) {
        this.invitationExpiresAt = invitationExpiresAt;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = phoneNumber;
    }

    public String getRelationship() {
        return relationship;
    }

    public void setRelationship(String relationship) {
        this.relationship = relationship;
    }

    public boolean isConsentGranted() {
        return consentGranted;
    }

    public void setConsentGranted(boolean consentGranted) {
        this.consentGranted = consentGranted;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
