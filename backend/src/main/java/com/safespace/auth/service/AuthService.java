package com.safespace.auth.service;

import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.QuerySnapshot;
import com.safespace.auth.dto.AuthResponse;
import com.safespace.auth.dto.LoginRequest;
import com.safespace.auth.dto.RegisterRequest;
import com.safespace.auth.dto.UserContactResponse;
import com.safespace.auth.model.UserAccount;
import com.safespace.auth.model.UserRole;
import com.safespace.config.FirebaseConfig;
import com.safespace.config.JwtService;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ExecutionException;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final String USERS_COLLECTION = "users";

    private final FirebaseConfig firebaseConfig;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Value("${safespace.admin.seed-enabled:false}")
    private boolean adminSeedEnabled;

    @Value("${safespace.admin.email:}")
    private String adminSeedEmail;

    @Value("${safespace.admin.password:}")
    private String adminSeedPassword;

    @Value("${safespace.admin.full-name:Security Admin}")
    private String adminSeedFullName;

    public AuthService(FirebaseConfig firebaseConfig, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.firebaseConfig = firebaseConfig;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    /**
     * Seeds an initial admin account ONLY when explicitly enabled and provided via environment variables/config.
     * No hardcoded passwords exist in source code.
     */
    @PostConstruct
    public void seedConfiguredAdmin() {
        if (!adminSeedEnabled) {
            log.info("Admin auto-seeding disabled (SAFESPACE_ADMIN_SEED_ENABLED=false).");
            return;
        }
        if (!firebaseConfig.isConnected()) {
            log.warn("Admin auto-seeding skipped: Firebase Firestore is not connected.");
            return;
        }
        if (adminSeedEmail == null || adminSeedEmail.isBlank() || adminSeedPassword == null || adminSeedPassword.length() < 8) {
            log.warn("Admin auto-seeding skipped: set SAFESPACE_ADMIN_EMAIL and a strong SAFESPACE_ADMIN_PASSWORD (>= 8 chars).");
            return;
        }

        try {
            Firestore db = firebaseConfig.requireFirestore();
            String cleanEmail = adminSeedEmail.toLowerCase().trim();
            QuerySnapshot existing = db.collection(USERS_COLLECTION)
                    .whereEqualTo("email", cleanEmail)
                    .limit(1)
                    .get()
                    .get();

            if (existing.isEmpty()) {
                String adminId = "ADMIN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
                Map<String, Object> docData = new HashMap<>();
                docData.put("userId", adminId);
                docData.put("email", cleanEmail);
                docData.put("passwordHash", passwordEncoder.encode(adminSeedPassword));
                docData.put("fullName", adminSeedFullName);
                docData.put("phoneNumber", "");
                docData.put("role", UserRole.ROLE_ADMIN.name());
                docData.put("createdAt", Timestamp.now());

                db.collection(USERS_COLLECTION).document(adminId).set(docData).get();
                log.info("Seeded configured admin account in Firestore for email: {}", cleanEmail);
            }
        } catch (Exception ex) {
            log.error("Failed to seed configured admin account in Firestore", ex);
        }
    }

    public Optional<AuthResponse> login(LoginRequest request) {
        Firestore db = firebaseConfig.requireFirestore();
        String cleanEmail = request.getEmail().toLowerCase().trim();

        try {
            QuerySnapshot snapshot = db.collection(USERS_COLLECTION)
                    .whereEqualTo("email", cleanEmail)
                    .limit(1)
                    .get()
                    .get();

            if (snapshot.isEmpty()) {
                return Optional.empty();
            }

            QueryDocumentSnapshot doc = snapshot.getDocuments().get(0);
            UserAccount user = fromDocument(doc);

            if (!passwordMatches(request.getPassword(), user.getPassword())) {
                return Optional.empty();
            }

            String displayName = user.getFullName() != null && !user.getFullName().isBlank()
                    ? user.getFullName()
                    : (user.getRole() == UserRole.ROLE_ADMIN ? "Admin" : "User");

            String signedJwt = jwtService.generateToken(
                user.getUserId(),
                user.getEmail(),
                displayName,
                user.getRole()
            );

            return Optional.of(new AuthResponse(
                user.getUserId(),
                user.getEmail(),
                displayName,
                user.getRole(),
                signedJwt,
                "Authentication successful as " + user.getRole().name()
            ));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Login interrupted while querying Firestore", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to query Firestore during login", ex);
        }
    }

    public Optional<AuthResponse> register(RegisterRequest request) {
        if (!Boolean.TRUE.equals(request.getPrivacyConsentAccepted())) {
            throw new IllegalArgumentException(
                    "You must accept the SafeSpace Privacy Notice before registering."
            );
        }

        Firestore db = firebaseConfig.requireFirestore();
        String cleanEmail = request.getEmail().toLowerCase().trim();

        try {
            QuerySnapshot existing = db.collection(USERS_COLLECTION)
                    .whereEqualTo("email", cleanEmail)
                    .limit(1)
                    .get()
                    .get();

            if (!existing.isEmpty()) {
                return Optional.empty(); // Email already exists in Firestore
            }

            String userId = "USR-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            String fullName = (request.getFullName() != null && !request.getFullName().trim().isEmpty())
                    ? request.getFullName().trim() : "User";
            String phoneNumber = request.getPhoneNumber() != null ? request.getPhoneNumber().trim() : "";

            String policyVersion = request.getPrivacyPolicyVersion() != null
                    && !request.getPrivacyPolicyVersion().trim().isEmpty()
                    ? request.getPrivacyPolicyVersion().trim()
                    : "MY-PDPA-2026-v1";

            Map<String, Object> docData = new HashMap<>();
            docData.put("userId", userId);
            docData.put("email", cleanEmail);
            docData.put("passwordHash", passwordEncoder.encode(request.getPassword()));
            docData.put("fullName", fullName);
            docData.put("phoneNumber", phoneNumber);
            docData.put("role", UserRole.ROLE_STUDENT.name());
            docData.put("privacyConsentAccepted", true);
            docData.put("privacyPolicyVersion", policyVersion);
            docData.put("privacyConsentAcceptedAt", Timestamp.now());
            docData.put("createdAt", Timestamp.now());

            db.collection(USERS_COLLECTION).document(userId).set(docData).get();
            log.info("Registered new user in Firestore: {}", userId);

            String signedJwt = jwtService.generateToken(
                userId,
                cleanEmail,
                fullName,
                UserRole.ROLE_STUDENT
            );

            return Optional.of(new AuthResponse(
                userId,
                cleanEmail,
                fullName,
                UserRole.ROLE_STUDENT,
                signedJwt,
                "Registration successful as ROLE_STUDENT"
            ));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Registration interrupted while writing to Firestore", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to persist user in Firestore", ex);
        }
    }

    public void updateDeviceFcmToken(String userId, String fcmToken) {
        String cleanToken = validateFcmToken(fcmToken);
        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentReference userRef = db.collection(USERS_COLLECTION).document(userId);
            DocumentSnapshot snapshot = userRef.get().get();
            if (!snapshot.exists()) {
                throw new NoSuchElementException("User account not found: " + userId);
            }

            Map<String, Object> updates = new HashMap<>();
            updates.put("fcmToken", cleanToken);
            updates.put("fcmTokenUpdatedAt", Timestamp.now());
            userRef.update(updates).get();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while updating device FCM token", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to update device FCM token", ex);
        }
    }

    public UserContactResponse getUserContactById(String userId) {
        Firestore db = firebaseConfig.requireFirestore();

        try {
            DocumentSnapshot doc = db.collection(USERS_COLLECTION).document(userId).get().get();
            if (!doc.exists()) {
                QuerySnapshot querySnap = db.collection(USERS_COLLECTION)
                        .whereEqualTo("userId", userId)
                        .limit(1)
                        .get()
                        .get();
                if (querySnap.isEmpty()) {
                    throw new NoSuchElementException("User account not found: " + userId);
                }
                doc = querySnap.getDocuments().get(0);
            }

            String email = doc.getString("email");
            String phone = doc.getString("phoneNumber");
            String fullName = doc.getString("fullName");

            return new UserContactResponse(
                doc.getString("userId") != null ? doc.getString("userId") : doc.getId(),
                (email != null && !email.isBlank()) ? email : "Not provided",
                (phone != null && !phone.isBlank()) ? phone : "Not provided",
                (fullName != null && !fullName.isBlank()) ? fullName : "User"
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new RuntimeException("Interrupted while fetching user contact", ex);
        } catch (ExecutionException ex) {
            throw new RuntimeException("Failed to fetch user contact from Firestore", ex);
        }
    }

    private String validateFcmToken(String fcmToken) {
        if (fcmToken == null || fcmToken.isBlank()) {
            throw new IllegalArgumentException("FCM token cannot be blank.");
        }
        String trimmed = fcmToken.trim();
        if (trimmed.startsWith("sample-token-") || trimmed.length() < 20) {
            throw new IllegalArgumentException("A valid device FCM registration token is required (sample placeholders are rejected).");
        }
        return trimmed;
    }

    private boolean passwordMatches(String rawPassword, String storedHash) {
        if (storedHash == null || rawPassword == null) {
            return false;
        }
        if (!(storedHash.startsWith("$2a$") || storedHash.startsWith("$2b$") || storedHash.startsWith("$2y$"))) {
            log.warn("Rejected login against non-BCrypt stored credential.");
            return false;
        }
        return passwordEncoder.matches(rawPassword, storedHash);
    }

    private UserAccount fromDocument(DocumentSnapshot doc) {
        String userId = doc.getString("userId");
        String email = doc.getString("email");
        String passwordHash = doc.getString("passwordHash");
        String fullName = doc.getString("fullName");
        String phoneNumber = doc.getString("phoneNumber");
        String roleStr = doc.getString("role");
        UserRole role = roleStr != null ? UserRole.valueOf(roleStr) : UserRole.ROLE_STUDENT;
        Timestamp ts = doc.getTimestamp("createdAt");
        Instant createdAt = ts != null ? Instant.ofEpochSecond(ts.getSeconds(), ts.getNanos()) : Instant.now();

        return new UserAccount(
            userId != null ? userId : doc.getId(),
            email,
            passwordHash,
            fullName != null ? fullName : "User",
            phoneNumber != null ? phoneNumber : "",
            role,
            createdAt
        );
    }
}
