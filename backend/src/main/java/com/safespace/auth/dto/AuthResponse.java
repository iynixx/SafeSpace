package com.safespace.auth.dto;

import com.safespace.auth.model.UserRole;

public class AuthResponse {
    private String userId;
    private String email;
    private String fullName;
    private UserRole role;
    private String token;
    private String message;

    public AuthResponse() {}

    public AuthResponse(String userId, String email, String fullName, UserRole role, String token, String message) {
        this.userId = userId;
        this.email = email;
        this.fullName = fullName;
        this.role = role;
        this.token = token;
        this.message = message;
    }

    public String getUserId() { return userId; }
    public String getEmail() { return email; }
    public String getFullName() { return fullName; }
    public UserRole getRole() { return role; }
    public String getToken() { return token; }
    public String getMessage() { return message; }
}
