package com.safespace.auth.dto;

public class UserContactResponse {
    private String userId;
    private String email;
    private String phoneNumber;
    private String fullName;

    public UserContactResponse() {}

    public UserContactResponse(String userId, String email, String phoneNumber, String fullName) {
        this.userId = userId;
        this.email = email;
        this.phoneNumber = phoneNumber;
        this.fullName = fullName;
    }

    public String getUserId() { return userId; }
    public String getEmail() { return email; }
    public String getPhoneNumber() { return phoneNumber; }
    public String getFullName() { return fullName; }
}