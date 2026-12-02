package com.safespace.auth.dto;

import jakarta.validation.constraints.NotBlank;

public class FcmTokenRequest {
    @NotBlank(message = "FCM device token is required")
    private String fcmToken;

    public FcmTokenRequest() {}

    public FcmTokenRequest(String fcmToken) {
        this.fcmToken = fcmToken;
    }

    public String getFcmToken() { return fcmToken; }
    public void setFcmToken(String fcmToken) { this.fcmToken = fcmToken; }
}
