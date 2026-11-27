package com.safespace.auth.service;

import com.safespace.auth.dto.AuthResponse;
import com.safespace.auth.dto.LoginRequest;
import com.safespace.auth.model.UserAccount;
import com.safespace.auth.model.UserRole;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {

    private final Map<String, UserAccount> usersByEmail = new ConcurrentHashMap<>();

    public AuthService() {
        // Predefined accounts for CAT304 evaluation and demonstration
        UserAccount user = new UserAccount(
            "USR-01",
            "user@usm.my",
            "user123",
            "User",
            UserRole.ROLE_STUDENT
        );

        UserAccount student = new UserAccount(
            "USR-01",
            "student@usm.my",
            "student123",
            "User",
            UserRole.ROLE_STUDENT
        );

        UserAccount admin = new UserAccount(
            "ADMIN-01",
            "admin@usm.my",
            "admin123",
            "Admin",
            UserRole.ROLE_ADMIN
        );

        UserAccount securityAdmin = new UserAccount(
            "ADMIN-01",
            "security@usm.my",
            "admin123",
            "Admin",
            UserRole.ROLE_ADMIN
        );

        usersByEmail.put(user.getEmail().toLowerCase(), user);
        usersByEmail.put(student.getEmail().toLowerCase(), student);
        usersByEmail.put(admin.getEmail().toLowerCase(), admin);
        usersByEmail.put(securityAdmin.getEmail().toLowerCase(), securityAdmin);
    }

    public Optional<AuthResponse> login(LoginRequest request) {
        UserAccount user = usersByEmail.get(request.getEmail().toLowerCase().trim());
        if (user == null || !user.getPassword().equals(request.getPassword())) {
            return Optional.empty();
        }

        String simulatedToken = "JWT-" + UUID.randomUUID().toString();

        return Optional.of(new AuthResponse(
            user.getUserId(),
            user.getEmail(),
            user.getFullName(),
            user.getRole(),
            simulatedToken,
            "Authentication successful as " + user.getRole().name()
        ));
    }
}
