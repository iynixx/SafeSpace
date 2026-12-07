package com.safespace.auth.controller;

import com.safespace.auth.dto.AuthResponse;
import com.safespace.auth.dto.FcmTokenRequest;
import com.safespace.auth.dto.LoginRequest;
import com.safespace.auth.dto.RegisterRequest;
import com.safespace.auth.dto.UserContactResponse;
import com.safespace.auth.service.AuthService;
import com.safespace.config.AuthenticatedUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(new AuthResponse(null, null, null, null, null, "Invalid email or password.")));
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(new AuthResponse(null, null, null, null, null, "Email is already registered.")));
    }

    @PutMapping("/fcm-token")
    public ResponseEntity<Map<String, Object>> updateFcmToken(
            @Valid @RequestBody FcmTokenRequest request,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        authService.updateDeviceFcmToken(authUser.getUserId(), request.getFcmToken());
        return ResponseEntity.ok(Map.of(
            "userId", authUser.getUserId(),
            "fcmTokenRegistered", true,
            "message", "Device FCM token registered successfully."
        ));
    }

    @GetMapping("/users/{userId}/contact")
    public ResponseEntity<UserContactResponse> getUserContact(@PathVariable String userId) {
        return ResponseEntity.ok(authService.getUserContactById(userId));
    }    
}