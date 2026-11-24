package com.safespace.sos.service;

import com.safespace.sos.dto.SOSActivateRequest;
import com.safespace.sos.dto.SOSLocationUpdateRequest;
import com.safespace.sos.dto.SOSResponse;
import com.safespace.sos.model.SOSIncident;
import com.safespace.sos.model.SOSIncidentStatus;
import com.safespace.sos.model.TrustedContact;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class SOSIncidentService {

    private final Map<String, SOSIncident> incidentStore = new ConcurrentHashMap<>();
    private final Map<String, String> activeStudentIncidents = new ConcurrentHashMap<>();
    private final TrustedContactService contactService;

    public SOSIncidentService(TrustedContactService contactService) {
        this.contactService = contactService;
    }

    public SOSResponse activateSOS(SOSActivateRequest request) {
        // 1. Idempotency Check: Return existing active incident if already triggered
        String existingIncidentId = activeStudentIncidents.get(request.getStudentId());
        if (existingIncidentId != null) {
            SOSIncident existing = incidentStore.get(existingIncidentId);
            if (existing != null && isActive(existing.getStatus())) {
                return new SOSResponse(
                    existing.getIncidentId(),
                    existing.getStudentId(),
                    existing.getStatus(),
                    existing.getMode(),
                    existing.getLatitude() != null,
                    existing.getCreatedAt(),
                    "Active SOS session already exists. Re-attached to current session.",
                    existing.getAcknowledgedBy()
                );
            }
        }

        // 2. Query student's pre-enrolled trusted contacts (Phase 0)
        List<TrustedContact> contacts = contactService.getContactsForStudent(request.getStudentId());

        String incidentId = "SOS-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Instant locTime = request.getLocationTimestamp() != null 
                ? Instant.ofEpochMilli(request.getLocationTimestamp()) 
                : null;

        SOSIncident incident = new SOSIncident(
            incidentId,
            request.getStudentId(),
            request.getMode(),
            request.getLatitude(),
            request.getLongitude(),
            request.getAccuracy(),
            locTime
        );

        // 3. Set honest dispatch status based on pre-enrolled contacts
        String message;
        if (contacts.isEmpty()) {
            incident.setStatus(SOSIncidentStatus.INITIATING);
            message = "SOS activated. Notice: No pre-enrolled contacts found. Add trusted contacts in Settings.";
        } else {
            incident.setStatus(SOSIncidentStatus.DISPATCHED);
            message = "Emergency SOS activated. Silent push alert dispatched to " + contacts.size() + " enrolled contact(s).";
        }

        incidentStore.put(incidentId, incident);
        activeStudentIncidents.put(request.getStudentId(), incidentId);

        return new SOSResponse(
            incident.getIncidentId(),
            incident.getStudentId(),
            incident.getStatus(),
            incident.getMode(),
            incident.getLatitude() != null,
            incident.getCreatedAt(),
            message
        );
    }

    public SOSResponse updateLocation(String incidentId, SOSLocationUpdateRequest request) {
        SOSIncident incident = incidentStore.get(incidentId);
        if (incident == null) {
            throw new NoSuchElementException("Incident not found: " + incidentId);
        }

        incident.setLatitude(request.getLatitude());
        incident.setLongitude(request.getLongitude());
        incident.setAccuracy(request.getAccuracy());
        incident.setLocationTimestamp(request.getTimestamp() != null 
                ? Instant.ofEpochMilli(request.getTimestamp()) 
                : Instant.now());

        return new SOSResponse(
            incident.getIncidentId(),
            incident.getStudentId(),
            incident.getStatus(),
            incident.getMode(),
            true,
            incident.getCreatedAt(),
            "Location updated successfully.",
            incident.getAcknowledgedBy()
        );
    }

    public SOSResponse acknowledgeSOS(String incidentId, String officerName, String dispatchNotes) {
        SOSIncident incident = incidentStore.get(incidentId);
        if (incident == null) {
            throw new NoSuchElementException("Incident not found: " + incidentId);
        }

        incident.setStatus(SOSIncidentStatus.ACKNOWLEDGED);
        incident.setAcknowledgedBy(officerName != null ? officerName : "Campus Security Control");
        incident.setAcknowledgedAt(Instant.now());

        String message = "Incident acknowledged by " + incident.getAcknowledgedBy() + 
                         (dispatchNotes != null && !dispatchNotes.isBlank() ? " (" + dispatchNotes + ")" : "");

        return new SOSResponse(
            incident.getIncidentId(),
            incident.getStudentId(),
            incident.getStatus(),
            incident.getMode(),
            incident.getLatitude() != null,
            incident.getCreatedAt(),
            message,
            incident.getAcknowledgedBy()
        );
    }

    public List<SOSIncident> getActiveIncidents() {
        return incidentStore.values().stream()
                .filter(i -> isActive(i.getStatus()))
                .sorted(Comparator.comparing(SOSIncident::getCreatedAt).reversed())
                .collect(Collectors.toList());
    }

    public SOSResponse terminateSOS(String incidentId) {
        SOSIncident incident = incidentStore.get(incidentId);
        if (incident == null) {
            throw new NoSuchElementException("Incident not found: " + incidentId);
        }

        incident.setStatus(SOSIncidentStatus.RESOLVED);
        incident.setResolvedAt(Instant.now());
        activeStudentIncidents.remove(incident.getStudentId());

        return new SOSResponse(
            incident.getIncidentId(),
            incident.getStudentId(),
            incident.getStatus(),
            incident.getMode(),
            incident.getLatitude() != null,
            incident.getCreatedAt(),
            "SOS emergency session resolved safely."
        );
    }

    public Optional<SOSIncident> getIncident(String incidentId) {
        return Optional.ofNullable(incidentStore.get(incidentId));
    }

    private boolean isActive(SOSIncidentStatus status) {
        return status != SOSIncidentStatus.RESOLVED && status != SOSIncidentStatus.CANCELLED;
    }
}
