
package com.safespace.sos.service;

import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QuerySnapshot;
import com.safespace.config.AuthenticatedUser;
import com.safespace.config.FirebaseConfig;
import com.safespace.sos.dto.SOSActivateRequest;
import com.safespace.sos.dto.SOSLocationUpdateRequest;
import com.safespace.sos.dto.SOSResponse;
import com.safespace.sos.model.EmergencyMode;
import com.safespace.sos.model.NotificationAttempt;
import com.safespace.sos.model.SOSIncident;
import com.safespace.sos.model.SOSIncidentStatus;
import com.safespace.sos.model.TrustedContact;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ExecutionException;
import java.util.stream.Collectors;

@Service
public class SOSIncidentService {

    private static final Logger log = LoggerFactory.getLogger(SOSIncidentService.class);
    private static final String INCIDENTS_COLLECTION = "sos_incidents";
    private static final String LOCKS_COLLECTION = "sos_active_locks";
    private static final String USERS_COLLECTION = "users";

    private final FirebaseConfig firebaseConfig;
    private final TrustedContactService contactService;
    private final FcmNotificationGateway notificationGateway;

    public SOSIncidentService(
            FirebaseConfig firebaseConfig,
            TrustedContactService contactService,
            FcmNotificationGateway notificationGateway) {
        this.firebaseConfig = firebaseConfig;
        this.contactService = contactService;
        this.notificationGateway = notificationGateway;
    }

    private static final class ActivationCreationResult {
        final SOSIncident incident;
        final boolean createdNew;

        ActivationCreationResult(SOSIncident incident, boolean createdNew) {
            this.incident = incident;
            this.createdNew = createdNew;
        }
    }

    public SOSResponse activateSOS(
            AuthenticatedUser authUser,
            SOSActivateRequest request) {

        if (request != null
                && request.getStudentId() != null
                && !request.getStudentId().isBlank()
                && !request.getStudentId().trim().equals(authUser.getUserId())) {
            throw new AccessDeniedException(
                    "Cannot activate SOS on behalf of another user."
            );
        }

        String studentId = authUser.getUserId();
        Firestore db = firebaseConfig.requireFirestore();

        try {
            ActivationCreationResult txResult = db.runTransaction(transaction -> {
                DocumentReference lockRef =
                        db.collection(LOCKS_COLLECTION).document(studentId);

                DocumentSnapshot lockSnap = transaction.get(lockRef).get();

                if (lockSnap.exists()) {
                    String existingId = lockSnap.getString("incidentId");

                    if (existingId != null && !existingId.isBlank()) {
                        DocumentReference existingRef =
                                db.collection(INCIDENTS_COLLECTION).document(existingId);

                        DocumentSnapshot existingSnap =
                                transaction.get(existingRef).get();

                        if (existingSnap.exists()) {
                            SOSIncident existing = fromDocument(existingSnap);

                            if (isActive(existing.getStatus())) {
                                return new ActivationCreationResult(existing, false);
                            }
                        }
                    }
                }

                String incidentId =
                        "SOS-" + UUID.randomUUID().toString()
                                .substring(0, 8).toUpperCase();

                Instant locTime =
                        request != null && request.getLocationTimestamp() != null
                                ? Instant.ofEpochMilli(request.getLocationTimestamp())
                                : null;

                SOSIncident newIncident = new SOSIncident(
                        incidentId,
                        studentId,
                        request != null ? request.getMode() : EmergencyMode.NONE,
                        request != null ? request.getLatitude() : null,
                        request != null ? request.getLongitude() : null,
                        request != null ? request.getAccuracy() : null,
                        locTime
                );

                newIncident.setStatus(SOSIncidentStatus.INITIATING);

                DocumentReference incidentRef =
                        db.collection(INCIDENTS_COLLECTION).document(incidentId);

                transaction.set(incidentRef, toDocumentMap(newIncident));

                Map<String, Object> lockData = new HashMap<>();
                lockData.put("studentId", studentId);
                lockData.put("incidentId", incidentId);
                lockData.put("updatedAt", Timestamp.now());

                transaction.set(lockRef, lockData);

                return new ActivationCreationResult(newIncident, true);
            }).get();

            SOSIncident incident = txResult.incident;

            if (!txResult.createdNew) {
                return new SOSResponse(
                        incident.getIncidentId(),
                        incident.getStudentId(),
                        incident.getStatus(),
                        incident.getMode(),
                        incident.getLatitude() != null,
                        incident.getCreatedAt(),
                        "Active SOS session already exists. Re-attached to current session.",
                        incident.getAcknowledgedBy(),
                        incident.getFcmAcceptedCount(),
                        incident.getFcmFailedCount(),
                        resolveDeliveryGuarantee(incident.getStatus())
                );
            }

            List<TrustedContact> contacts =
                    contactService.getContactsForStudent(studentId);

            NotificationSummary summary =
                    dispatchNotifications(incident, contacts);

            SOSIncidentStatus updatedStatus =
                    resolvePostDispatchStatus(summary);

            String message =
                    buildDispatchMessage(contacts, summary);

            incident.setStatus(updatedStatus);
            incident.setFcmAcceptedCount(summary.acceptedCount);
            incident.setFcmFailedCount(summary.failedCount);
            incident.setNotificationAttempts(summary.attempts);

            try {
                Map<String, Object> updates = new HashMap<>();
                updates.put("status", updatedStatus.name());
                updates.put("fcmAcceptedCount", summary.acceptedCount);
                updates.put("fcmFailedCount", summary.failedCount);
                updates.put("notificationAttempts", attemptsToMaps(summary.attempts));
                updates.put("updatedAt", Timestamp.now());

                db.collection(INCIDENTS_COLLECTION)
                        .document(incident.getIncidentId())
                        .update(updates)
                        .get();

            } catch (Exception updateEx) {
                log.error(
                        "SOS incident {} saved, but failed to update dispatch outcome in Firestore",
                        incident.getIncidentId(),
                        updateEx
                );
            }

            return new SOSResponse(
                    incident.getIncidentId(),
                    incident.getStudentId(),
                    updatedStatus,
                    incident.getMode(),
                    incident.getLatitude() != null,
                    incident.getCreatedAt(),
                    message,
                    null,
                    summary.acceptedCount,
                    summary.failedCount,
                    resolveDeliveryGuarantee(updatedStatus)
            );

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Interrupted while activating SOS in Firestore",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to activate SOS in Firestore",
                    ex
            );
        }
    }

    public SOSResponse updateLocation(
            String incidentId,
            AuthenticatedUser authUser,
            SOSLocationUpdateRequest request) {

        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentReference docRef =
                    db.collection(INCIDENTS_COLLECTION).document(incidentId);

            DocumentSnapshot doc = docRef.get().get();

            if (!doc.exists()) {
                throw new NoSuchElementException(
                        "Incident not found: " + incidentId
                );
            }

            SOSIncident incident = fromDocument(doc);

            if (!authUser.getUserId().equals(incident.getStudentId())) {
                throw new AccessDeniedException(
                        "You do not have permission to update this SOS incident."
                );
            }

            if (!isActive(incident.getStatus())) {
                throw new IllegalStateException(
                        "Cannot update location on a closed SOS incident ("
                                + incident.getStatus() + ")."
                );
            }

            Instant locTime =
                    request.getTimestamp() != null
                            ? Instant.ofEpochMilli(request.getTimestamp())
                            : Instant.now();

            Instant now = Instant.now();

            Map<String, Object> updates = new HashMap<>();
            updates.put("latitude", request.getLatitude());
            updates.put("longitude", request.getLongitude());
            updates.put("accuracy", request.getAccuracy());
            updates.put("locationTimestamp", toTimestamp(locTime));
            updates.put("updatedAt", toTimestamp(now));

            docRef.update(updates).get();

            return new SOSResponse(
                    incident.getIncidentId(),
                    incident.getStudentId(),
                    incident.getStatus(),
                    incident.getMode(),
                    true,
                    incident.getCreatedAt(),
                    "Location updated successfully.",
                    incident.getAcknowledgedBy(),
                    incident.getFcmAcceptedCount(),
                    incident.getFcmFailedCount(),
                    resolveDeliveryGuarantee(incident.getStatus())
            );

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Interrupted while updating SOS location in Firestore",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to update SOS location in Firestore",
                    ex
            );
        }
    }

    public SOSResponse acknowledgeSOS(
            String incidentId,
            AuthenticatedUser authAdmin,
            String dispatchNotes) {

        if (!authAdmin.isAdmin()) {
            throw new AccessDeniedException(
                    "Only authorized admin users can acknowledge SOS incidents."
            );
        }

        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentReference docRef =
                    db.collection(INCIDENTS_COLLECTION).document(incidentId);

            DocumentSnapshot doc = docRef.get().get();

            if (!doc.exists()) {
                throw new NoSuchElementException(
                        "Incident not found: " + incidentId
                );
            }

            SOSIncident incident = fromDocument(doc);

            validateTransition(
                    incident.getStatus(),
                    SOSIncidentStatus.ACKNOWLEDGED
            );

            String officerIdentity =
                    authAdmin.getFullName() + " (" + authAdmin.getUserId() + ")";

            Instant now = Instant.now();

            Map<String, Object> updates = new HashMap<>();
            updates.put("status", SOSIncidentStatus.ACKNOWLEDGED.name());
            updates.put("acknowledgedBy", officerIdentity);
            updates.put("acknowledgedAt", toTimestamp(now));
            updates.put("dispatchNotes", dispatchNotes);
            updates.put("updatedAt", toTimestamp(now));

            docRef.update(updates).get();

            String message =
                    "Incident acknowledged in SafeSpace admin console by "
                            + officerIdentity
                            + (dispatchNotes != null && !dispatchNotes.isBlank()
                            ? " (" + dispatchNotes + ")" : "");

            return new SOSResponse(
                    incident.getIncidentId(),
                    incident.getStudentId(),
                    SOSIncidentStatus.ACKNOWLEDGED,
                    incident.getMode(),
                    incident.getLatitude() != null,
                    incident.getCreatedAt(),
                    message,
                    officerIdentity,
                    incident.getFcmAcceptedCount(),
                    incident.getFcmFailedCount(),
                    "ADMIN_ACKNOWLEDGED"
            );

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Interrupted while acknowledging SOS in Firestore",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to acknowledge SOS in Firestore",
                    ex
            );
        }
    }

    public List<SOSIncident> getActiveIncidents(AuthenticatedUser authUser) {

        if (!authUser.isAdmin()) {
            throw new AccessDeniedException(
                    "Only authorized admin users can view active SOS incidents."
            );
        }

        Firestore db = firebaseConfig.requireFirestore();

        try {
            List<String> activeStatuses = Arrays.asList(
                    SOSIncidentStatus.INITIATING.name(),
                    SOSIncidentStatus.DISPATCH_ATTEMPTED.name(),
                    SOSIncidentStatus.DISPATCHED.name(),
                    SOSIncidentStatus.ACKNOWLEDGED.name()
            );

            QuerySnapshot snapshot =
                    db.collection(INCIDENTS_COLLECTION)
                            .whereIn("status", activeStatuses)
                            .get()
                            .get();

            return snapshot.getDocuments().stream()
                    .map(this::fromDocument)
                    .sorted(Comparator.comparing(
                            SOSIncident::getCreatedAt,
                            Comparator.nullsLast(Comparator.reverseOrder())
                    ))
                    .collect(Collectors.toList());

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Interrupted while fetching active SOS incidents from Firestore",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to fetch active SOS incidents from Firestore",
                    ex
            );
        }
    }

    public SOSResponse terminateSOS(
            String incidentId,
            AuthenticatedUser authUser) {

        Firestore db = firebaseConfig.requireFirestore();

        try {
            SOSIncident resolvedIncident =
                    db.runTransaction(transaction -> {

                        DocumentReference docRef =
                                db.collection(INCIDENTS_COLLECTION).document(incidentId);

                        DocumentSnapshot doc = transaction.get(docRef).get();

                        if (!doc.exists()) {
                            throw new NoSuchElementException(
                                    "Incident not found: " + incidentId
                            );
                        }

                        SOSIncident incident = fromDocument(doc);

                        if (!authUser.getUserId().equals(incident.getStudentId())) {
                            throw new AccessDeniedException(
                                    "You do not have permission to terminate this SOS incident."
                            );
                        }

                        validateTransition(
                                incident.getStatus(),
                                SOSIncidentStatus.RESOLVED
                        );

                        DocumentReference lockRef =
                                db.collection(LOCKS_COLLECTION)
                                        .document(incident.getStudentId());

                        DocumentSnapshot lockSnap =
                                transaction.get(lockRef).get();

                        Instant now = Instant.now();

                        Map<String, Object> updates = new HashMap<>();
                        updates.put("status", SOSIncidentStatus.RESOLVED.name());
                        updates.put("resolvedAt", toTimestamp(now));
                        updates.put("updatedAt", toTimestamp(now));

                        transaction.update(docRef, updates);

                        if (lockSnap.exists()
                                && incidentId.equals(lockSnap.getString("incidentId"))) {
                            transaction.delete(lockRef);
                        }

                        incident.setStatus(SOSIncidentStatus.RESOLVED);
                        incident.setResolvedAt(now);

                        return incident;

                    }).get();

            return new SOSResponse(
                    resolvedIncident.getIncidentId(),
                    resolvedIncident.getStudentId(),
                    SOSIncidentStatus.RESOLVED,
                    resolvedIncident.getMode(),
                    resolvedIncident.getLatitude() != null,
                    resolvedIncident.getCreatedAt(),
                    "SOS emergency session resolved safely.",
                    resolvedIncident.getAcknowledgedBy(),
                    resolvedIncident.getFcmAcceptedCount(),
                    resolvedIncident.getFcmFailedCount(),
                    resolveDeliveryGuarantee(SOSIncidentStatus.RESOLVED)
            );

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Interrupted while terminating SOS in Firestore",
                    ex
            );

        } catch (ExecutionException ex) {
            rethrowWrappedCause(ex);
            throw new RuntimeException(
                    "Failed to terminate SOS in Firestore",
                    ex
            );
        }
    }

    public Optional<SOSIncident> getIncident(
            String incidentId,
            AuthenticatedUser authUser) {

        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentSnapshot doc =
                    db.collection(INCIDENTS_COLLECTION)
                            .document(incidentId)
                            .get()
                            .get();

            if (!doc.exists()) {
                return Optional.empty();
            }

            SOSIncident incident = fromDocument(doc);

            boolean isOwner = authUser.getUserId().equals(incident.getStudentId());
            boolean isAcceptedContact = !authUser.isAdmin() && !isOwner
                    && contactService.isAcceptedTrustedContact(
                            incident.getStudentId(),
                            authUser.getUserId()
                    );

            if (!authUser.isAdmin() && !isOwner && !isAcceptedContact) {
                throw new AccessDeniedException(
                        "You do not have permission to view this SOS incident."
                );
            }

            if (isAcceptedContact) {
                incident.setNotificationAttempts(new ArrayList<>());
                incident.setDispatchNotes(null);
            }

            return Optional.of(incident);

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException(
                    "Interrupted while fetching incident from Firestore",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to fetch incident from Firestore",
                    ex
            );
        }
    }

    /**
     * Associates an emergency evidence record ID with an SOS incident owned by the caller.
     */
    public SOSResponse attachEvidence(
            String incidentId,
            AuthenticatedUser authUser,
            String evidenceId) {

        if (evidenceId == null || evidenceId.isBlank()) {
            throw new IllegalArgumentException("Evidence ID is required.");
        }

        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentReference docRef = db.collection(INCIDENTS_COLLECTION).document(incidentId);
            DocumentSnapshot doc = docRef.get().get();

            if (!doc.exists()) {
                throw new NoSuchElementException("SOS incident not found: " + incidentId);
            }

            SOSIncident incident = fromDocument(doc);
            if (!authUser.isAdmin() && !authUser.getUserId().equals(incident.getStudentId())) {
                throw new AccessDeniedException(
                        "You do not have permission to attach evidence to this SOS incident."
                );
            }

            String cleanEvidenceId = evidenceId.trim();
            Map<String, Object> updates = new HashMap<>();
            updates.put("evidenceIds", FieldValue.arrayUnion(cleanEvidenceId));
            updates.put("updatedAt", Timestamp.now());
            docRef.update(updates).get();

            return new SOSResponse(
                    incident.getIncidentId(),
                    incident.getStudentId(),
                    incident.getStatus(),
                    incident.getMode(),
                    incident.getLatitude() != null && incident.getLongitude() != null,
                    incident.getCreatedAt(),
                    "Emergency evidence linked to SOS incident."
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while attaching evidence to SOS incident.", ex);
        } catch (ExecutionException ex) {
            rethrowWrappedCause(ex);
            throw new RuntimeException("Failed to attach evidence to SOS incident.", ex);
        }
    }

    private void rethrowWrappedCause(ExecutionException ex) {
        Throwable cause = ex.getCause();

        if (cause instanceof RuntimeException runtimeEx) {
            throw runtimeEx;
        }
    }

    private void validateTransition(
            SOSIncidentStatus current,
            SOSIncidentStatus target) {

        if (!isActive(current)) {
            throw new IllegalStateException(
                    "Invalid status transition from terminal state "
                            + current + " to " + target + "."
            );
        }

        if (current == SOSIncidentStatus.ACKNOWLEDGED
                && target == SOSIncidentStatus.ACKNOWLEDGED) {
            return;
        }

        boolean allowed = switch (current) {
            case INITIATING, DISPATCH_ATTEMPTED, DISPATCHED ->
                    target == SOSIncidentStatus.ACKNOWLEDGED
                            || target == SOSIncidentStatus.RESOLVED
                            || target == SOSIncidentStatus.CANCELLED;

            case ACKNOWLEDGED ->
                    target == SOSIncidentStatus.RESOLVED;

            case RESOLVED, CANCELLED -> false;
        };

        if (!allowed) {
            throw new IllegalStateException(
                    "Invalid status transition from " + current + " to " + target + "."
            );
        }
    }

    private static final class NotificationSummary {
        int attemptedCount = 0;
        int acceptedCount = 0;
        int failedCount = 0;
        final List<NotificationAttempt> attempts = new ArrayList<>();
    }

    /**
     * Sends SOS alerts only to contacts who accepted their invitations.
     * The recipient's FCM token is retrieved from their own user document.
     */
    private NotificationSummary dispatchNotifications(
            SOSIncident incident,
            List<TrustedContact> contacts) {

        NotificationSummary summary = new NotificationSummary();
        Firestore db = firebaseConfig.requireFirestore();

        for (TrustedContact contact : contacts) {

            // 1. Invitation must be accepted and linked to a recipient account.
            if (!"ACCEPTED".equals(contact.getInvitationStatus())
                    || contact.getRecipientUserId() == null
                    || contact.getRecipientUserId().isBlank()) {

                summary.attempts.add(new NotificationAttempt(
                        contact.getContactId(),
                        contact.getName(),
                        "SKIPPED_INVITATION_PENDING",
                        "NOT_SENT",
                        null,
                        "Trusted contact has not accepted the invitation.",
                        Instant.now()
                ));

                continue;
            }

            // 2. Consent is still required.
            if (!contact.isConsentGranted()) {
                summary.attempts.add(new NotificationAttempt(
                        contact.getContactId(),
                        contact.getName(),
                        "SKIPPED_NO_CONSENT",
                        "NOT_SENT",
                        null,
                        "Contact has not granted notification consent.",
                        Instant.now()
                ));

                continue;
            }

            // 3. Retrieve the recipient's own FCM token.
            String recipientFcmToken;

            try {
                DocumentSnapshot userSnapshot =
                        db.collection(USERS_COLLECTION)
                                .document(contact.getRecipientUserId())
                                .get()
                                .get();

                if (!userSnapshot.exists()) {
                    summary.attempts.add(new NotificationAttempt(
                            contact.getContactId(),
                            contact.getName(),
                            "SKIPPED_NO_TOKEN",
                            "NOT_SENT",
                            null,
                            "Recipient user account was not found.",
                            Instant.now()
                    ));

                    continue;
                }

                recipientFcmToken = userSnapshot.getString("fcmToken");

            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();

                summary.attemptedCount++;
                summary.failedCount++;

                summary.attempts.add(new NotificationAttempt(
                        contact.getContactId(),
                        contact.getName(),
                        "TOKEN_LOOKUP_FAILED",
                        "FAILED",
                        null,
                        "Interrupted while retrieving recipient FCM token.",
                        Instant.now()
                ));

                log.error(
                        "Interrupted while retrieving FCM token for contact {}",
                        contact.getContactId()
                );

                break;

            } catch (ExecutionException ex) {
                summary.attemptedCount++;
                summary.failedCount++;

                summary.attempts.add(new NotificationAttempt(
                        contact.getContactId(),
                        contact.getName(),
                        "TOKEN_LOOKUP_FAILED",
                        "FAILED",
                        null,
                        "Unable to retrieve recipient FCM token.",
                        Instant.now()
                ));

                log.error(
                        "Failed to retrieve FCM token for contact {}",
                        contact.getContactId(),
                        ex
                );

                continue;
            }

            // 4. Do not send if the recipient has not registered a device token.
            if (recipientFcmToken == null || recipientFcmToken.isBlank()) {
                summary.attempts.add(new NotificationAttempt(
                        contact.getContactId(),
                        contact.getName(),
                        "SKIPPED_NO_TOKEN",
                        "NOT_SENT",
                        null,
                        "Recipient has not registered an FCM device token.",
                        Instant.now()
                ));

                continue;
            }

            // 5. Send using the recipient's own token.
            summary.attemptedCount++;

            try {
                String messageId =
                        notificationGateway.sendEmergencyAlert(
                                incident,
                                contact,
                                recipientFcmToken
                        );

                summary.acceptedCount++;

                summary.attempts.add(new NotificationAttempt(
                        contact.getContactId(),
                        contact.getName(),
                        "FCM_ACCEPTED",
                        "FCM_GATEWAY_ACCEPTED",
                        messageId,
                        null,
                        Instant.now()
                ));

            } catch (Exception ex) {
                summary.failedCount++;

                log.warn(
                        "FCM push failed for contact {}: {}",
                        contact.getContactId(),
                        ex.getMessage()
                );

                summary.attempts.add(new NotificationAttempt(
                        contact.getContactId(),
                        contact.getName(),
                        "FCM_FAILED",
                        "FAILED",
                        null,
                        ex.getMessage(),
                        Instant.now()
                ));
            }
        }

        return summary;
    }

    private SOSIncidentStatus resolvePostDispatchStatus(
            NotificationSummary summary) {

        if (summary.acceptedCount > 0) {
            return SOSIncidentStatus.DISPATCHED;
        }

        if (summary.attemptedCount > 0) {
            return SOSIncidentStatus.DISPATCH_ATTEMPTED;
        }

        return SOSIncidentStatus.INITIATING;
    }

    private String buildDispatchMessage(
            List<TrustedContact> contacts,
            NotificationSummary summary) {

        long acceptedContactCount = contacts.stream()
                .filter(contact ->
                        "ACCEPTED".equals(contact.getInvitationStatus())
                                && contact.getRecipientUserId() != null
                                && !contact.getRecipientUserId().isBlank()
                )
                .count();

        if (acceptedContactCount == 0) {
            return "SOS incident recorded. No trusted contacts have accepted their invitations yet; please use Emergency Call (999) if needed.";
        }

        if (summary.acceptedCount > 0) {
            return "SOS incident recorded. FCM gateway accepted alert for "
                    + summary.acceptedCount
                    + " device(s) (recipient delivery/acknowledgement pending).";
        }

        if (summary.attemptedCount > 0) {
            return "SOS incident recorded, but FCM dispatch or recipient token lookup failed. Please use Emergency Call (999) directly.";
        }

        return "SOS incident recorded (" + acceptedContactCount
                + " accepted trusted contact(s) without registered FCM device tokens; no push alerts sent).";
    }

    private String resolveDeliveryGuarantee(SOSIncidentStatus status) {
        return switch (status) {
            case DISPATCHED -> "FCM_GATEWAY_ACCEPTED_ONLY";
            case DISPATCH_ATTEMPTED -> "FCM_SEND_FAILED";
            case ACKNOWLEDGED -> "ADMIN_ACKNOWLEDGED";
            case RESOLVED -> "SESSION_RESOLVED";
            case INITIATING, CANCELLED -> "NO_FCM_ACCEPTED";
        };
    }

    private Map<String, Object> toDocumentMap(SOSIncident incident) {
        Map<String, Object> map = new HashMap<>();

        map.put("incidentId", incident.getIncidentId());
        map.put("studentId", incident.getStudentId());
        map.put("status", incident.getStatus().name());
        map.put("mode", incident.getMode().name());
        map.put("latitude", incident.getLatitude());
        map.put("longitude", incident.getLongitude());
        map.put("accuracy", incident.getAccuracy());
        map.put("locationTimestamp", toTimestamp(incident.getLocationTimestamp()));
        map.put("acknowledgedBy", incident.getAcknowledgedBy());
        map.put("acknowledgedAt", toTimestamp(incident.getAcknowledgedAt()));
        map.put("dispatchNotes", incident.getDispatchNotes());
        map.put("fcmAcceptedCount", incident.getFcmAcceptedCount());
        map.put("fcmFailedCount", incident.getFcmFailedCount());
        map.put("notificationAttempts", attemptsToMaps(incident.getNotificationAttempts()));
        map.put("createdAt", toTimestamp(incident.getCreatedAt()));
        map.put("updatedAt", toTimestamp(incident.getUpdatedAt()));
        map.put("resolvedAt", toTimestamp(incident.getResolvedAt()));

        return map;
    }

    private List<Map<String, Object>> attemptsToMaps(
            List<NotificationAttempt> attempts) {

        List<Map<String, Object>> result = new ArrayList<>();

        if (attempts == null) {
            return result;
        }

        for (NotificationAttempt a : attempts) {
            Map<String, Object> m = new HashMap<>();

            m.put("contactId", a.getContactId());
            m.put("contactName", a.getContactName());
            m.put("status", a.getStatus());
            m.put("deliveryStage", a.getDeliveryStage());
            m.put("fcmMessageId", a.getFcmMessageId());
            m.put("errorMessage", a.getErrorMessage());
            m.put("attemptedAt", toTimestamp(a.getAttemptedAt()));

            result.add(m);
        }

        return result;
    }

    private SOSIncident fromDocument(DocumentSnapshot doc) {
        String incidentId =
                doc.getString("incidentId") != null
                        ? doc.getString("incidentId")
                        : doc.getId();

        String studentId = doc.getString("studentId");
        String statusStr = doc.getString("status");
        String modeStr = doc.getString("mode");

        EmergencyMode mode =
                modeStr != null
                        ? EmergencyMode.valueOf(modeStr)
                        : EmergencyMode.NONE;

        SOSIncidentStatus status =
                statusStr != null
                        ? SOSIncidentStatus.valueOf(statusStr)
                        : SOSIncidentStatus.INITIATING;

        SOSIncident incident = new SOSIncident(
                incidentId,
                studentId,
                mode,
                doc.getDouble("latitude"),
                doc.getDouble("longitude"),
                doc.getDouble("accuracy"),
                fromTimestamp(doc.getTimestamp("locationTimestamp"))
        );

        incident.setStatus(status);
        incident.setAcknowledgedBy(doc.getString("acknowledgedBy"));
        incident.setAcknowledgedAt(
                fromTimestamp(doc.getTimestamp("acknowledgedAt"))
        );
        incident.setDispatchNotes(doc.getString("dispatchNotes"));

        Long accepted = doc.getLong("fcmAcceptedCount");
        Long failed = doc.getLong("fcmFailedCount");

        incident.setFcmAcceptedCount(
                accepted != null ? accepted.intValue() : 0
        );

        incident.setFcmFailedCount(
                failed != null ? failed.intValue() : 0
        );

        incident.setResolvedAt(
                fromTimestamp(doc.getTimestamp("resolvedAt"))
        );

        Object evidenceRaw = doc.get("evidenceIds");
        if (evidenceRaw instanceof List<?> evidenceList) {
            List<String> parsedEvidenceIds = new ArrayList<>();
            for (Object item : evidenceList) {
                if (item instanceof String str && !str.isBlank()) {
                    parsedEvidenceIds.add(str);
                }
            }
            incident.setEvidenceIds(parsedEvidenceIds);
        }

        Object attemptsRaw = doc.get("notificationAttempts");

        if (attemptsRaw instanceof List<?> list) {
            List<NotificationAttempt> parsed = new ArrayList<>();

            for (Object item : list) {
                if (item instanceof Map<?, ?> m) {
                    parsed.add(new NotificationAttempt(
                            asStr(m.get("contactId")),
                            asStr(m.get("contactName")),
                            asStr(m.get("status")),
                            asStr(m.get("deliveryStage")),
                            asStr(m.get("fcmMessageId")),
                            asStr(m.get("errorMessage")),
                            m.get("attemptedAt") instanceof Timestamp ts
                                    ? fromTimestamp(ts)
                                    : null
                    ));
                }
            }

            incident.setNotificationAttempts(parsed);
        }

        Instant createdAt =
                fromTimestamp(doc.getTimestamp("createdAt"));

        if (createdAt != null) {
            incident.setCreatedAt(createdAt);
        }

        Instant updatedAt =
                fromTimestamp(doc.getTimestamp("updatedAt"));

        if (updatedAt != null) {
            incident.setUpdatedAt(updatedAt);
        }

        return incident;
    }

    private String asStr(Object obj) {
        return obj instanceof String ? (String) obj : null;
    }

    private Timestamp toTimestamp(Instant instant) {
        if (instant == null) {
            return null;
        }

        return Timestamp.ofTimeSecondsAndNanos(
                instant.getEpochSecond(),
                instant.getNano()
        );
    }

    private Instant fromTimestamp(Timestamp ts) {
        if (ts == null) {
            return null;
        }

        return Instant.ofEpochSecond(
                ts.getSeconds(),
                ts.getNanos()
        );
    }

    private boolean isActive(SOSIncidentStatus status) {
        return status != SOSIncidentStatus.RESOLVED
                && status != SOSIncidentStatus.CANCELLED;
    }
}
