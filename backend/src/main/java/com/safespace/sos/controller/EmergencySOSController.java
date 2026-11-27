package com.safespace.sos.controller;

import com.safespace.sos.dto.*;
import com.safespace.sos.model.SOSIncident;
import com.safespace.sos.service.SOSIncidentService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/sos")
public class EmergencySOSController {

    private final SOSIncidentService sosIncidentService;

    public EmergencySOSController(SOSIncidentService sosIncidentService) {
        this.sosIncidentService = sosIncidentService;
    }

    @GetMapping("/health")
    public ResponseEntity<SOSHealthResponse> checkHealth() {
        return ResponseEntity.ok(
            new SOSHealthResponse(
                "UP",
                "SafeSpace Emergency SOS Subsystem",
                Instant.now(),
                "SOS backend service is active and responsive."
            )
        );
    }

    @PostMapping("/activate")
    public ResponseEntity<SOSResponse> activateSOS(@Valid @RequestBody SOSActivateRequest request) {
        SOSResponse response = sosIncidentService.activateSOS(request);
        return ResponseEntity.ok(response);
    }

    @PatchMapping("/{incidentId}/location")
    public ResponseEntity<SOSResponse> updateLocation(
            @PathVariable String incidentId,
            @Valid @RequestBody SOSLocationUpdateRequest request) {
        SOSResponse response = sosIncidentService.updateLocation(incidentId, request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{incidentId}/acknowledge")
    public ResponseEntity<SOSResponse> acknowledgeSOS(
            @PathVariable String incidentId,
            @RequestBody(required = false) AcknowledgeRequest request) {
        String officer = request != null ? request.getOfficerName() : "USM Campus Security Patrol";
        String notes = request != null ? request.getDispatchNotes() : "Patrol unit dispatched";
        SOSResponse response = sosIncidentService.acknowledgeSOS(incidentId, officer, notes);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/active")
    public ResponseEntity<List<SOSIncident>> getActiveIncidents() {
        return ResponseEntity.ok(sosIncidentService.getActiveIncidents());
    }

    @PostMapping("/{incidentId}/terminate")
    public ResponseEntity<SOSResponse> terminateSOS(@PathVariable String incidentId) {
        SOSResponse response = sosIncidentService.terminateSOS(incidentId);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/{incidentId}")
    public ResponseEntity<SOSIncident> getIncident(@PathVariable String incidentId) {
        return sosIncidentService.getIncident(incidentId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
}
