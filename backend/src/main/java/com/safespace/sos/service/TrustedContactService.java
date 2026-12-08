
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

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ExecutionException;

@Service
public class TrustedContactService {

    private static final String CONTACTS_COLLECTION = "trusted_contacts";

    private static final Set<String> ALLOWED_RELATIONSHIPS = Set.of(
            "Family", "Roommate", "Friend",
            "Lecturer", "Guardian", "Other"
    );

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private static final long INVITATION_VALIDITY_HOURS = 24;

    private static final String MALAYSIAN_PHONE_REGEX =
            "^(\\+?6?01)[0-46-9][0-9]{7,8}$";

    private final FirebaseConfig firebaseConfig;

    public TrustedContactService(FirebaseConfig firebaseConfig) {
        this.firebaseConfig = firebaseConfig;
    }

    // --------------------------------------------------
    // ADD CONTACT AND GENERATE INVITATION
    // --------------------------------------------------

    public TrustedContactResponse addContact(
            String authenticatedUserId,
            AddContactRequest request) {

        if (authenticatedUserId == null
                || authenticatedUserId.isBlank()) {
            throw new AccessDeniedException(
                    "Authentication is required."
            );
        }

        if (request == null) {
            throw new IllegalArgumentException(
                    "Contact request is required."
            );
        }

        if (request.getStudentId() != null
                && !request.getStudentId().isBlank()
                && !request.getStudentId().trim().equals(authenticatedUserId)) {

            throw new AccessDeniedException(
                    "Cannot enrol contacts on behalf of another user."
            );
        }

        if (!request.isConsentGranted()) {
            throw new IllegalArgumentException(
                    "Recipient consent is required before enrolling a trusted contact."
            );
        }

        // Validate contact name.
        if (request.getName() == null
                || request.getName().isBlank()) {
            throw new IllegalArgumentException(
                    "Contact name is required."
            );
        }

        String cleanName = request.getName().trim();

        // Validate and normalize Malaysian phone number.
        String rawPhone = request.getPhoneNumber();

        if (rawPhone == null || rawPhone.isBlank()) {
            throw new IllegalArgumentException(
                    "Phone number is required."
            );
        }

        String cleanPhone = rawPhone.replaceAll("[\\s-]+", "");

        if (!cleanPhone.matches(MALAYSIAN_PHONE_REGEX)) {
            throw new IllegalArgumentException(
                    "Must be a valid Malaysian phone number."
            );
        }

        String relationship =
                normalizeRelationship(request.getRelationship());

        // Generate a secure one-time invitation code.
        String invitationCode = generateInvitationCode();

        // Only the SHA-256 hash is stored in Firestore.
        String invitationCodeHash =
                hashInvitationCode(invitationCode);

        Instant now = Instant.now();

        Instant expiresAt = now.plusSeconds(
                INVITATION_VALIDITY_HOURS * 60 * 60
        );

        String contactId = "CTC-" + UUID.randomUUID();

        TrustedContact contact = new TrustedContact(
                contactId,
                authenticatedUserId,
                cleanName,
                cleanPhone,
                relationship,
                true
        );

        contact.setInvitationStatus("PENDING");
        contact.setInvitationCodeHash(invitationCodeHash);
        contact.setInvitationExpiresAt(expiresAt);
        contact.setCreatedAt(now);

        Map<String, Object> docData = new HashMap<>();

        docData.put("contactId", contactId);
        docData.put("studentId", authenticatedUserId);
        docData.put("recipientUserId", null);

        docData.put("invitationStatus", "PENDING");
        docData.put("invitationCodeHash", invitationCodeHash);
        docData.put("invitationExpiresAt", toTimestamp(expiresAt));

        docData.put("name", cleanName);
        docData.put("phoneNumber", cleanPhone);
        docData.put("relationship", relationship);
        docData.put("consentGranted", true);
        docData.put("createdAt", toTimestamp(now));

        Firestore db = firebaseConfig.requireFirestore();

        try {
            db.collection(CONTACTS_COLLECTION)
                    .document(contactId)
                    .set(docData)
                    .get();

            // Plaintext invitation code is returned only once.
            // Firestore stores only its SHA-256 hash.
            return new TrustedContactResponse(
                    contact.getContactId(),
                    contact.getStudentId(),
                    contact.getName(),
                    contact.getPhoneNumber(),
                    contact.getRelationship(),
                    contact.isConsentGranted(),
                    "PENDING",
                    contact.getCreatedAt(),
                    invitationCode,
                    expiresAt
            );

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();

            throw new RuntimeException(
                    "Interrupted while saving trusted contact to Firestore.",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to save trusted contact to Firestore.",
                    ex
            );
        }
    }

    // --------------------------------------------------
    // ACCEPT INVITATION
    // --------------------------------------------------

    public TrustedContactResponse acceptInvitation(
            String authenticatedUserId,
            String invitationCode) {

        if (authenticatedUserId == null
                || authenticatedUserId.isBlank()) {
            throw new AccessDeniedException(
                    "Authentication is required."
            );
        }

        if (invitationCode == null
                || invitationCode.isBlank()) {
            throw new IllegalArgumentException(
                    "Invitation code is required."
            );
        }

        String codeHash =
                hashInvitationCode(invitationCode.trim());

        Firestore db = firebaseConfig.requireFirestore();

        try {
            TrustedContact acceptedContact =
                    db.runTransaction(transaction -> {

                var query = db.collection(CONTACTS_COLLECTION)
                        .whereEqualTo("invitationCodeHash", codeHash);

                QuerySnapshot results =
                        transaction.get(query).get();

                if (results.isEmpty()) {
                    throw new IllegalArgumentException(
                            "Invalid or expired invitation code."
                    );
                }

                if (results.size() != 1) {
                    throw new IllegalStateException(
                            "Invitation code is not unique."
                    );
                }

                QueryDocumentSnapshot document =
                        results.getDocuments().get(0);

                DocumentReference contactRef =
                        document.getReference();

                String status =
                        document.getString("invitationStatus");

                String studentId =
                        document.getString("studentId");

                String recipientUserId =
                        document.getString("recipientUserId");

                if (!"PENDING".equals(status)) {
                    throw new IllegalArgumentException(
                            "This invitation has already been accepted or is no longer valid."
                    );
                }

                if (studentId == null
                        || studentId.equals(authenticatedUserId)) {
                    throw new AccessDeniedException(
                            "You cannot accept your own trusted contact invitation."
                    );
                }

                if (recipientUserId != null
                        && !recipientUserId.isBlank()) {
                    throw new IllegalArgumentException(
                            "This invitation has already been linked to an account."
                    );
                }

                Timestamp expiryTimestamp =
                        document.getTimestamp("invitationExpiresAt");

                if (expiryTimestamp == null) {
                    throw new IllegalArgumentException(
                            "This invitation has no valid expiry."
                    );
                }

                Instant expiresAt = Instant.ofEpochSecond(
                        expiryTimestamp.getSeconds(),
                        expiryTimestamp.getNanos()
                );

                if (!expiresAt.isAfter(Instant.now())) {
                    throw new IllegalArgumentException(
                            "This invitation has expired. Ask the student to create a new invitation."
                    );
                }

                transaction.update(
                        contactRef,
                        "recipientUserId", authenticatedUserId,
                        "invitationStatus", "ACCEPTED",
                        "acceptedAt", Timestamp.now()
                );

                TrustedContact contact =
                        fromDocument(document);

                contact.setRecipientUserId(authenticatedUserId);
                contact.setInvitationStatus("ACCEPTED");

                return contact;

            }).get();

            return toResponse(acceptedContact);

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();

            throw new RuntimeException(
                    "Interrupted while accepting trusted contact invitation.",
                    ex
            );

        } catch (ExecutionException ex) {
            Throwable cause = ex.getCause();

            if (cause instanceof RuntimeException runtimeException) {
                throw runtimeException;
            }

            throw new RuntimeException(
                    "Failed to accept trusted contact invitation.",
                    cause
            );
        }
    }

    // --------------------------------------------------
    // GET CONTACTS
    // --------------------------------------------------

    public List<TrustedContactResponse> getContactResponsesForStudent(
            String studentId) {

        return getContactsForStudent(studentId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public List<TrustedContact> getContactsForStudent(
            String studentId) {

        Firestore db = firebaseConfig.requireFirestore();

        try {
            QuerySnapshot snapshot =
                    db.collection(CONTACTS_COLLECTION)
                            .whereEqualTo("studentId", studentId)
                            .get()
                            .get();

            List<TrustedContact> contacts =
                    new ArrayList<>();

            for (QueryDocumentSnapshot doc :
                    snapshot.getDocuments()) {
                contacts.add(fromDocument(doc));
            }

            contacts.sort(Comparator.comparing(
                    TrustedContact::getCreatedAt,
                    Comparator.nullsLast(Comparator.naturalOrder())
            ));

            return contacts;

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();

            throw new RuntimeException(
                    "Interrupted while loading trusted contacts from Firestore.",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to load trusted contacts from Firestore.",
                    ex
            );
        }
    }

    // --------------------------------------------------
    // DELETE CONTACT
    // --------------------------------------------------

    public void deleteContact(
            String contactId,
            String authenticatedUserId) {

        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentReference docRef =
                    db.collection(CONTACTS_COLLECTION)
                            .document(contactId);

            DocumentSnapshot snapshot =
                    docRef.get().get();

            if (!snapshot.exists()) {
                throw new NoSuchElementException(
                        "Trusted contact not found: " + contactId
                );
            }

            TrustedContact contact =
                    fromDocument(snapshot);

            if (!authenticatedUserId.equals(
                    contact.getStudentId())) {
                throw new AccessDeniedException(
                        "You do not have permission to delete this contact."
                );
            }

            docRef.delete().get();

        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();

            throw new RuntimeException(
                    "Interrupted while deleting trusted contact from Firestore.",
                    ex
            );

        } catch (ExecutionException ex) {
            throw new RuntimeException(
                    "Failed to delete trusted contact from Firestore.",
                    ex
            );
        }
    }

    // --------------------------------------------------
    // RESPONSE MAPPING
    // --------------------------------------------------

    public TrustedContactResponse toResponse(
            TrustedContact contact) {

        return new TrustedContactResponse(
                contact.getContactId(),
                contact.getStudentId(),
                contact.getName(),
                contact.getPhoneNumber(),
                contact.getRelationship(),
                contact.isConsentGranted(),
                contact.getInvitationStatus(),
                contact.getCreatedAt()
        );
    }

    // --------------------------------------------------
    // INVITATION SECURITY HELPERS
    // --------------------------------------------------

    private String generateInvitationCode() {

        byte[] randomBytes = new byte[32];

        SECURE_RANDOM.nextBytes(randomBytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(randomBytes);
    }

    private String hashInvitationCode(
            String invitationCode) {

        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    invitationCode.getBytes(StandardCharsets.UTF_8)
            );

            return HexFormat.of().formatHex(hash);

        } catch (Exception ex) {
            throw new IllegalStateException(
                    "Unable to securely process invitation code.",
                    ex
            );
        }
    }

    private Timestamp toTimestamp(Instant instant) {

        return Timestamp.ofTimeSecondsAndNanos(
                instant.getEpochSecond(),
                instant.getNano()
        );
    }

    // --------------------------------------------------
    // FIRESTORE DOCUMENT MAPPING
    // --------------------------------------------------

    private TrustedContact fromDocument(
            DocumentSnapshot doc) {

        TrustedContact contact = new TrustedContact(
                doc.getString("contactId") != null
                        ? doc.getString("contactId")
                        : doc.getId(),

                doc.getString("studentId"),
                doc.getString("name"),
                doc.getString("phoneNumber"),

                doc.getString("relationship") != null
                        ? doc.getString("relationship")
                        : "Friend",

                Boolean.TRUE.equals(
                        doc.getBoolean("consentGranted")
                )
        );

        contact.setRecipientUserId(
                doc.getString("recipientUserId")
        );

        String invitationStatus =
                doc.getString("invitationStatus");

        contact.setInvitationStatus(
                invitationStatus != null
                        ? invitationStatus
                        : "PENDING"
        );

        contact.setInvitationCodeHash(
                doc.getString("invitationCodeHash")
        );

        Timestamp expiry =
                doc.getTimestamp("invitationExpiresAt");

        if (expiry != null) {
            contact.setInvitationExpiresAt(
                    Instant.ofEpochSecond(
                            expiry.getSeconds(),
                            expiry.getNanos()
                    )
            );
        }

        Timestamp createdAt =
                doc.getTimestamp("createdAt");

        if (createdAt != null) {
            contact.setCreatedAt(
                    Instant.ofEpochSecond(
                            createdAt.getSeconds(),
                            createdAt.getNanos()
                    )
            );
        }

        return contact;
    }

    // --------------------------------------------------
    // VALIDATION HELPERS
    // --------------------------------------------------

    private String normalizeRelationship(
            String relationship) {

        if (relationship == null
                || relationship.isBlank()) {
            return "Friend";
        }

        String trimmed = relationship.trim();

        for (String allowed : ALLOWED_RELATIONSHIPS) {
            if (allowed.equalsIgnoreCase(trimmed)) {
                return allowed;
            }
        }

        throw new IllegalArgumentException(
                "Relationship must be one of: Family, Roommate, Friend, Lecturer, Guardian, Other."
        );
    }

    /**
     * Checks whether {@code recipientUserId} is an accepted trusted contact with granted consent
     * for {@code studentId}.
     */
    public boolean isAcceptedTrustedContact(String studentId, String recipientUserId) {
        if (studentId == null || studentId.isBlank()
                || recipientUserId == null || recipientUserId.isBlank()) {
            return false;
        }

        return getContactsForStudent(studentId).stream()
                .anyMatch(c ->
                        recipientUserId.equals(c.getRecipientUserId())
                                && "ACCEPTED".equalsIgnoreCase(c.getInvitationStatus())
                                && c.isConsentGranted()
                );
    }
}
