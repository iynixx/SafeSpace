
package com.safespace.sos.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class AddContactRequest {

    // Optional in body; always derived from authenticated JWT.
    // Mismatches are rejected with 403.
    private String studentId;

    @NotBlank(message = "Contact name is required")
    private String name;

    @NotBlank(message = "Phone number is required")
    @Pattern(
            regexp = "^(\\+?6?01)[0-46-9]-*[0-9]{7,8}$",
            message = "Must be a valid Malaysian phone number (e.g., 0123456789 or +60123456789)"
    )
    private String phoneNumber;

    private String relationship;

    @AssertTrue(message = "Recipient must consent to receiving emergency notifications")
    private boolean consentGranted;

    public AddContactRequest() {
    }

    public String getStudentId() {
        return studentId;
    }

    public void setStudentId(String studentId) {
        this.studentId = studentId;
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
}
