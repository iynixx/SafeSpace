package com.safespace.sos.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AcceptTrustedContactRequest {

    @NotBlank(message = "Invitation code is required.")
    @Size(min = 20, max = 100, message = "Invalid invitation code.")
    private String invitationCode;

    public AcceptTrustedContactRequest() {}

    public String getInvitationCode() {
        return invitationCode;
    }

    public void setInvitationCode(String invitationCode) {
        this.invitationCode = invitationCode;
    }
}