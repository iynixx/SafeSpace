package com.safespace.config;

import com.safespace.auth.model.UserRole;

public class AuthenticatedUser {
    private final String userId;
    private final String email;
    private final String fullName;
    private final UserRole role;

    public AuthenticatedUser(String userId, String email, String fullName, UserRole role) {
        this.userId = userId;
        this.email = email;
        this.fullName = fullName;
        this.role = role;
    }

    public String getUserId() { return userId; }
    public String getEmail() { return email; }
    public String getFullName() { return fullName; }
    public UserRole getRole() { return role; }

    public boolean isAdmin() {
        return role == UserRole.ROLE_ADMIN;
    }
}
