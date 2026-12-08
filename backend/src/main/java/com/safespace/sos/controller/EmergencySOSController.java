package com.safespace.sos.controller;

import com.safespace.config.AuthenticatedUser;
import com.safespace.config.FirebaseConfig;
import com.safespace.sos.dto.*;
import com.safespace.sos.model.SOSIncident;
import com.safespace.sos.service.SOSIncidentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/sos")
public class EmergencySOSController {

    private final SOSIncidentService sosIncidentService;
    private final FirebaseConfig firebaseConfig;

    public EmergencySOSController(SOSIncidentService sosIncidentService, FirebaseConfig firebaseConfig) {
        this.sosIncidentService = sosIncidentService;
        this.firebaseConfig = firebaseConfig;
    }

    @GetMapping("/health")
    public ResponseEntity<SOSHealthResponse> checkHealth() {
        boolean dbConnected = firebaseConfig.isConnected();
        return ResponseEntity.ok(
            new SOSHealthResponse(
                dbConnected ? "UP" : "DEGRADED",
                "SafeSpace Emergency SOS Subsystem",
                Instant.now(),
                dbConnected
                    ? "SOS backend active & connected to Firebase Firestore."
                    : firebaseConfig.getStatusMessage()
            )
        );
    }

    @PostMapping("/activate")
    public ResponseEntity<SOSResponse> activateSOS(
            @RequestBody(required = false) SOSActivateRequest request,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        SOSResponse response = sosIncidentService.activateSOS(authUser, request);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{incidentId}/location")
    public ResponseEntity<SOSResponse> updateLocation(
            @PathVariable String incidentId,
            @Valid @RequestBody SOSLocationUpdateRequest request,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        SOSResponse response = sosIncidentService.updateLocation(incidentId, authUser, request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{incidentId}/acknowledge")
    public ResponseEntity<SOSResponse> acknowledgeSOS(
            @PathVariable String incidentId,
            @RequestBody(required = false) AcknowledgeRequest request,
            Authentication authentication) {
        AuthenticatedUser authAdmin = (AuthenticatedUser) authentication.getPrincipal();
        String notes = request != null && request.getDispatchNotes() != null
                ? request.getDispatchNotes()
                : "Acknowledged in SafeSpace admin console";
        SOSResponse response = sosIncidentService.acknowledgeSOS(incidentId, authAdmin, notes);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/active")
    public ResponseEntity<List<SOSIncident>> getActiveIncidents(Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        return ResponseEntity.ok(sosIncidentService.getActiveIncidents(authUser));
    }

    @PostMapping("/{incidentId}/terminate")
    public ResponseEntity<SOSResponse> terminateSOS(
            @PathVariable String incidentId,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        SOSResponse response = sosIncidentService.terminateSOS(incidentId, authUser);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{incidentId}")
    public ResponseEntity<SOSIncident> getIncident(
            @PathVariable String incidentId,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        return sosIncidentService.getIncident(incidentId, authUser)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{incidentId}/evidence")
    public ResponseEntity<SOSResponse> attachEvidence(
            @PathVariable String incidentId,
            @RequestBody Map<String, String> payload,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        String evidenceId = payload != null ? payload.get("evidenceId") : null;
        SOSResponse response = sosIncidentService.attachEvidence(incidentId, authUser, evidenceId);
        return ResponseEntity.ok(response);
    }
}
