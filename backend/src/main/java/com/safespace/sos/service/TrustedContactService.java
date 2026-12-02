package com.safespace.sos.service;

import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.QuerySnapshot;
import com.safespace.config.FirebaseConfig;
import com.safespace.sos.dto.AddContactRequest;
import com.safespace.sos.dto.TrustedContactResponse;
import com.safespace.sos.model.TrustedContact;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ExecutionException;

@Service
public class TrustedContactService {

    private static final String CONTACTS_COLLECTION = "trusted_contacts";
    private static final Set<String> ALLOWED_RELATIONSHIPS = Set.of(
        "Family", "Roommate", "Friend", "Lecturer", "Guardian", "Other"
    );

    private final FirebaseConfig firebaseConfig;

    public TrustedContactService(FirebaseConfig firebaseConfig) {
        this.firebaseConfig = firebaseConfig;
    }

    public TrustedContactResponse addContact(String authenticatedUserId, AddContactRequest request) {
        if (request.getStudentId() != null && !request.getStudentId().isBlank()
                && !request.getStudentId().trim().equals(authenticatedUserId)) {
            throw new AccessDeniedException("Cannot enrol contacts on behalf of another user.");
        }
        if (!request.isConsentGranted()) {
            throw new IllegalArgumentException("Recipient consent is required before enrolling a trusted contact.");
        }

        String validatedToken = sanitizeAndValidateOptionalFcmToken(request.getFcmToken());
        String relationship = normalizeRelationship(request.getRelationship());
        String cleanPhone = request.getPhoneNumber().replaceAll("[\\s-]+", "");
        String cleanName = request.getName().trim();

        Firestore db = firebaseConfig.requireFirestore();
        String contactId = "CTC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Timestamp now = Timestamp.now();

        TrustedContact contact = new TrustedContact(
            contactId,
            authenticatedUserId,
            cleanName,
            cleanPhone,
            relationship,
            true,
            validatedToken
        );
        contact.setCreatedAt(Instant.ofEpochSecond(now.getSeconds(), now.getNanos()));

        Map<String, Object> docData = new HashMap<>();
        docData.put("contactId", contact.getContactId());
        docData.put("studentId", contact.getStudentId());
        docData.put("name", contact.getName());
        docData.put("phoneNumber", contact.getPhoneNumber());
        docData.put("relationship", contact.getRelationship());
        docData.put("consentGranted", contact.isConsentGranted());
        docData.put("fcmToken", contact.getFcmToken());
        docData.put("createdAt", now);

        try {
            db.collection(CONTACTS_COLLECTION).document(contactId).set(docData).get();
            return toResponse(contact);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while saving trusted contact to Firestore", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to save trusted contact to Firestore", ex);
        }
    }

    public List<TrustedContactResponse> getContactResponsesForStudent(String studentId) {
        return getContactsForStudent(studentId).stream()
                .map(this::toResponse)
                .toList();
    }

    public List<TrustedContact> getContactsForStudent(String studentId) {
        Firestore db = firebaseConfig.requireFirestore();
        try {
            QuerySnapshot snapshot = db.collection(CONTACTS_COLLECTION)
                    .whereEqualTo("studentId", studentId)
                    .get()
                    .get();

            List<TrustedContact> contacts = new ArrayList<>();
            for (QueryDocumentSnapshot doc : snapshot.getDocuments()) {
                contacts.add(fromDocument(doc));
            }
            contacts.sort(Comparator.comparing(
                    TrustedContact::getCreatedAt,
                    Comparator.nullsLast(Comparator.naturalOrder())
            ));
            return contacts;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while loading trusted contacts from Firestore", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to load trusted contacts from Firestore", ex);
        }
    }

    public TrustedContactResponse updateContactFcmToken(String contactId, String authenticatedUserId, String fcmToken) {
        String validToken = requireRealFcmToken(fcmToken);
        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentReference docRef = db.collection(CONTACTS_COLLECTION).document(contactId);
            DocumentSnapshot snapshot = docRef.get().get();
            if (!snapshot.exists()) {
                throw new NoSuchElementException("Trusted contact not found: " + contactId);
            }

            TrustedContact contact = fromDocument(snapshot);
            if (!authenticatedUserId.equals(contact.getStudentId())) {
                throw new AccessDeniedException("You do not have permission to update this contact.");
            }

            docRef.update("fcmToken", validToken).get();
            contact.setFcmToken(validToken);
            return toResponse(contact);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while updating contact FCM token", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to update contact FCM token", ex);
        }
    }

    public void deleteContact(String contactId, String authenticatedUserId) {
        Firestore db = firebaseConfig.requireFirestore();
        try {
            DocumentReference docRef = db.collection(CONTACTS_COLLECTION).document(contactId);
            DocumentSnapshot snapshot = docRef.get().get();
            if (!snapshot.exists()) {
                throw new NoSuchElementException("Trusted contact not found: " + contactId);
            }

            TrustedContact contact = fromDocument(snapshot);
            if (!authenticatedUserId.equals(contact.getStudentId())) {
                throw new AccessDeniedException("You do not have permission to delete this contact.");
            }

            docRef.delete().get();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while deleting trusted contact from Firestore", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to delete trusted contact from Firestore", ex);
        }
    }

    public TrustedContactResponse toResponse(TrustedContact contact) {
        return new TrustedContactResponse(
            contact.getContactId(),
            contact.getStudentId(),
            contact.getName(),
            contact.getPhoneNumber(),
            contact.getRelationship(),
            contact.isConsentGranted(),
            contact.isFcmTokenRegistered(),
            contact.getCreatedAt()
        );
    }

    private String sanitizeAndValidateOptionalFcmToken(String fcmToken) {
        if (fcmToken == null || fcmToken.isBlank()) {
            return null;
        }
        return requireRealFcmToken(fcmToken);
    }

    private String requireRealFcmToken(String fcmToken) {
        if (fcmToken == null || fcmToken.isBlank()) {
            throw new IllegalArgumentException("FCM device token cannot be blank.");
        }
        String trimmed = fcmToken.trim();
        if (trimmed.startsWith("sample-token-") || trimmed.length() < 20) {
            throw new IllegalArgumentException("Sample or invalid FCM tokens are not accepted. Supply a real device FCM token or omit fcmToken.");
        }
        return trimmed;
    }

    private String normalizeRelationship(String relationship) {
        if (relationship == null || relationship.isBlank()) {
            return "Friend";
        }
        String trimmed = relationship.trim();
        for (String allowed : ALLOWED_RELATIONSHIPS) {
            if (allowed.equalsIgnoreCase(trimmed)) {
                return allowed;
            }
        }
        throw new IllegalArgumentException("Relationship must be one of: Family, Roommate, Friend, Lecturer, Guardian, Other.");
    }

    private TrustedContact fromDocument(DocumentSnapshot doc) {
        TrustedContact contact = new TrustedContact(
            doc.getString("contactId") != null ? doc.getString("contactId") : doc.getId(),
            doc.getString("studentId"),
            doc.getString("name"),
            doc.getString("phoneNumber"),
            doc.getString("relationship") != null ? doc.getString("relationship") : "Friend",
            Boolean.TRUE.equals(doc.getBoolean("consentGranted")),
            doc.getString("fcmToken")
        );
        Timestamp ts = doc.getTimestamp("createdAt");
        if (ts != null) {
            contact.setCreatedAt(Instant.ofEpochSecond(ts.getSeconds(), ts.getNanos()));
        }
        return contact;
    }
}
