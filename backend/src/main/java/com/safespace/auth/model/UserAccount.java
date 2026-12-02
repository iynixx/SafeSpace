package com.safespace.auth.model;

import java.time.Instant;

public class UserAccount {
    private String userId;
    private String email;
    private String password;
    private String fullName;
    private String phoneNumber;
    private UserRole role;
    private Instant createdAt;

    public UserAccount() {}

    public UserAccount(String userId, String email, String password, String fullName, UserRole role) {
        this(userId, email, password, fullName, "", role, Instant.now());
    }

    public UserAccount(String userId, String email, String password, String fullName, String phoneNumber, UserRole role, Instant createdAt) {
        this.userId = userId;
        this.email = email;
        this.password = password;
        this.fullName = fullName;
        this.phoneNumber = phoneNumber;
        this.role = role;
        this.createdAt = createdAt != null ? createdAt : Instant.now();
    }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getPhoneNumber() { return phoneNumber; }
    public void setPhoneNumber(String phoneNumber) { this.phoneNumber = phoneNumber; }

    public UserRole getRole() { return role; }
    public void setRole(UserRole role) { this.role = role; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
