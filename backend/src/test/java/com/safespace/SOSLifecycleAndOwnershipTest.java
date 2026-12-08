
package com.safespace;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.api.core.ApiFutures;
import com.google.cloud.firestore.*;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.safespace.auth.dto.LoginRequest;
import com.safespace.auth.dto.RegisterRequest;
import com.safespace.auth.model.UserRole;
import com.safespace.auth.service.AuthService;
import com.safespace.config.AuthenticatedUser;
import com.safespace.config.FirebaseConfig;
import com.safespace.config.JwtService;
import com.safespace.sos.dto.AddContactRequest;
import com.safespace.sos.dto.SOSActivateRequest;
import com.safespace.sos.dto.SOSLocationUpdateRequest;
import com.safespace.sos.dto.SOSResponse;
import com.safespace.sos.model.EmergencyMode;
import com.safespace.sos.model.SOSIncident;
import com.safespace.sos.model.SOSIncidentStatus;
import com.safespace.sos.model.TrustedContact;
import com.safespace.sos.service.FcmNotificationGateway;
import com.safespace.sos.service.SOSIncidentService;
import com.safespace.sos.service.TrustedContactService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class SOSLifecycleAndOwnershipTest {

    private FirebaseConfig firebaseConfig;
    private Firestore firestore;
    private TrustedContactService contactService;
    private FcmNotificationGateway notificationGateway;
    private SOSIncidentService sosIncidentService;
    private JwtService jwtService;
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setup() {
        firebaseConfig = mock(FirebaseConfig.class);
        firestore = mock(Firestore.class);

        when(firebaseConfig.requireFirestore()).thenReturn(firestore);

        contactService = mock(TrustedContactService.class);
        notificationGateway = mock(FcmNotificationGateway.class);

        sosIncidentService = new SOSIncidentService(
            firebaseConfig,
            contactService,
            notificationGateway
        );

        jwtService = new JwtService(new ObjectMapper());

        ReflectionTestUtils.setField(
            jwtService,
            "configuredSecret",
            "SafeSpace-Test-Secret-Key-At-Least-32-Bytes-Long!"
        );

        ReflectionTestUtils.setField(
            jwtService,
            "expirationMs",
            3600000L
        );

        jwtService.init();

        passwordEncoder = new BCryptPasswordEncoder();
    }

    @Test
    void jwtService_generatesAndVerifiesRealSignedToken() {
        String token = jwtService.generateToken(
            "USR-100",
            "u100@usm.my",
            "User",
            UserRole.ROLE_STUDENT
        );

        assertEquals(3, token.split("\\.").length);

        Optional<AuthenticatedUser> parsed =
            jwtService.validateAndParse(token);

        assertTrue(parsed.isPresent());
        assertEquals("USR-100", parsed.get().getUserId());
        assertEquals(
            UserRole.ROLE_STUDENT,
            parsed.get().getRole()
        );
    }

    @Test
    void authService_rejectsPlaintextStoredPasswords_allowsBcryptOnly()
            throws Exception {

        AuthService authService = new AuthService(
            firebaseConfig,
            passwordEncoder,
            jwtService
        );

        CollectionReference usersCol =
            mock(CollectionReference.class);

        Query emailQuery = mock(Query.class);
        Query limitedQuery = mock(Query.class);

        QuerySnapshot querySnapshot =
            mock(QuerySnapshot.class);

        QueryDocumentSnapshot doc =
            mock(QueryDocumentSnapshot.class);

        when(firestore.collection("users"))
            .thenReturn(usersCol);

        when(usersCol.whereEqualTo("email", "plain@usm.my"))
            .thenReturn(emailQuery);

        when(emailQuery.limit(1))
            .thenReturn(limitedQuery);

        when(limitedQuery.get())
            .thenReturn(ApiFutures.immediateFuture(querySnapshot));

        when(querySnapshot.isEmpty()).thenReturn(false);
        when(querySnapshot.getDocuments())
            .thenReturn(List.of(doc));

        when(doc.getString("userId")).thenReturn("USR-PLAIN");
        when(doc.getString("email")).thenReturn("plain@usm.my");
        when(doc.getString("passwordHash"))
            .thenReturn("plaintext123");
        when(doc.getString("role"))
            .thenReturn("ROLE_STUDENT");

        LoginRequest badLogin = new LoginRequest();
        badLogin.setEmail("plain@usm.my");
        badLogin.setPassword("plaintext123");

        assertTrue(authService.login(badLogin).isEmpty());

        when(doc.getString("passwordHash"))
            .thenReturn(passwordEncoder.encode("secret123"));

        LoginRequest goodLogin = new LoginRequest();
        goodLogin.setEmail("plain@usm.my");
        goodLogin.setPassword("secret123");

        var authRes = authService.login(goodLogin);

        assertTrue(authRes.isPresent());

        assertTrue(
            jwtService.validateAndParse(
                authRes.get().getToken()
            ).isPresent()
        );
    }

    @Test
    void trustedContactService_rejectsInvalidPhoneAndCrossUserOperations()
            throws Exception {

        TrustedContactService realContactService =
            new TrustedContactService(firebaseConfig);

        AddContactRequest badReq = new AddContactRequest();
        badReq.setName("Ali");
        badReq.setPhoneNumber("123");
        badReq.setConsentGranted(true);

        assertThrows(
            IllegalArgumentException.class,
            () -> realContactService.addContact("USR-1", badReq)
        );

        AddContactRequest crossUserReq = new AddContactRequest();
        crossUserReq.setStudentId("USR-OTHER");
        crossUserReq.setName("Ali");
        crossUserReq.setPhoneNumber("0123456789");
        crossUserReq.setConsentGranted(true);

        assertThrows(
            AccessDeniedException.class,
            () -> realContactService.addContact(
                "USR-1",
                crossUserReq
            )
        );

        // Cross-user delete must be rejected.
        CollectionReference col =
            mock(CollectionReference.class);

        DocumentReference docRef =
            mock(DocumentReference.class);

        DocumentSnapshot snap =
            mock(DocumentSnapshot.class);

        when(firestore.collection("trusted_contacts"))
            .thenReturn(col);

        when(col.document("CTC-99"))
            .thenReturn(docRef);

        when(docRef.get())
            .thenReturn(ApiFutures.immediateFuture(snap));

        when(snap.exists()).thenReturn(true);

        when(snap.getString("studentId"))
            .thenReturn("USR-OWNER");

        assertThrows(
            AccessDeniedException.class,
            () -> realContactService.deleteContact(
                "CTC-99",
                "USR-ATTACKER"
            )
        );
    }

    @Test
    @SuppressWarnings("unchecked")
    void activateSOS_doesNotDispatchWhenRecipientHasNoFcmToken()
            throws Exception {

        mockActivationTransactionSuccess();

        TrustedContact contactWithoutToken =
            createAcceptedContact(
                "CTC-1",
                "USR-RECIPIENT-1"
            );

        mockRecipientFcmToken(
            "USR-RECIPIENT-1",
            null
        );

        when(contactService.getContactsForStudent("USR-1"))
            .thenReturn(List.of(contactWithoutToken));

        AuthenticatedUser student = new AuthenticatedUser(
            "USR-1",
            "u1@usm.my",
            "User",
            UserRole.ROLE_STUDENT
        );

        SOSActivateRequest req = new SOSActivateRequest();
        req.setMode(EmergencyMode.HIDE_AND_RESCUE);

        SOSResponse res =
            sosIncidentService.activateSOS(student, req);

        assertEquals(
            SOSIncidentStatus.INITIATING,
            res.getStatus()
        );

        assertEquals(0, res.getFcmAcceptedCount());

        assertEquals(
            "NO_FCM_ACCEPTED",
            res.getDeliveryGuarantee()
        );

        verifyNoInteractions(notificationGateway);
    }

    @Test
    @SuppressWarnings("unchecked")
    void activateSOS_marksDispatchedWhenFcmGatewayAccepts()
            throws Exception {

        mockActivationTransactionSuccess();

        String recipientToken =
            "dRealDeviceToken_1234567890_abcdef";

        TrustedContact validContact =
            createAcceptedContact(
                "CTC-2",
                "USR-RECIPIENT-2"
            );

        mockRecipientFcmToken(
            "USR-RECIPIENT-2",
            recipientToken
        );

        when(contactService.getContactsForStudent("USR-1"))
            .thenReturn(List.of(validContact));

        when(notificationGateway.sendEmergencyAlert(
            any(SOSIncident.class),
            eq(validContact),
            eq(recipientToken)
        )).thenReturn("projects/safespace/messages/msg-1");

        AuthenticatedUser student = new AuthenticatedUser(
            "USR-1",
            "u1@usm.my",
            "User",
            UserRole.ROLE_STUDENT
        );

        SOSResponse res = sosIncidentService.activateSOS(
            student,
            new SOSActivateRequest()
        );

        assertEquals(
            SOSIncidentStatus.DISPATCHED,
            res.getStatus()
        );

        assertEquals(1, res.getFcmAcceptedCount());
        assertEquals(0, res.getFcmFailedCount());

        assertEquals(
            "FCM_GATEWAY_ACCEPTED_ONLY",
            res.getDeliveryGuarantee()
        );

        verify(notificationGateway).sendEmergencyAlert(
            any(SOSIncident.class),
            eq(validContact),
            eq(recipientToken)
        );
    }

    @Test
    @SuppressWarnings("unchecked")
    void activateSOS_marksDispatchAttemptedWhenFcmFails_andIncidentRemainsSaved()
            throws Exception {

        mockActivationTransactionSuccess();

        String recipientToken =
            "dRealDeviceToken_1234567890_abcdef";

        TrustedContact validContact =
            createAcceptedContact(
                "CTC-3",
                "USR-RECIPIENT-3"
            );

        mockRecipientFcmToken(
            "USR-RECIPIENT-3",
            recipientToken
        );

        when(contactService.getContactsForStudent("USR-1"))
            .thenReturn(List.of(validContact));

        FirebaseMessagingException fcmEx =
            mock(FirebaseMessagingException.class);

        when(fcmEx.getMessage())
            .thenReturn("Requested entity was not found");

        when(notificationGateway.sendEmergencyAlert(
            any(SOSIncident.class),
            eq(validContact),
            eq(recipientToken)
        )).thenThrow(fcmEx);

        AuthenticatedUser student = new AuthenticatedUser(
            "USR-1",
            "u1@usm.my",
            "User",
            UserRole.ROLE_STUDENT
        );

        SOSResponse res = sosIncidentService.activateSOS(
            student,
            new SOSActivateRequest()
        );

        assertEquals(
            SOSIncidentStatus.DISPATCH_ATTEMPTED,
            res.getStatus()
        );

        assertEquals(0, res.getFcmAcceptedCount());
        assertEquals(1, res.getFcmFailedCount());

        assertEquals(
            "FCM_SEND_FAILED",
            res.getDeliveryGuarantee()
        );

        verify(notificationGateway).sendEmergencyAlert(
            any(SOSIncident.class),
            eq(validContact),
            eq(recipientToken)
        );
    }

    @Test
    @SuppressWarnings("unchecked")
    void authService_registerRequiresPrivacyConsent_andPersistsPdpaMetadata()
            throws Exception {

        AuthService authService = new AuthService(
            firebaseConfig,
            passwordEncoder,
            jwtService
        );

        RegisterRequest rejected = new RegisterRequest(
            "newstudent@usm.my",
            "secret123",
            "New Student",
            "0123456789"
        );
        rejected.setPrivacyConsentAccepted(false);

        assertThrows(
            IllegalArgumentException.class,
            () -> authService.register(rejected)
        );

        CollectionReference usersCol = mock(CollectionReference.class);
        Query emailQuery = mock(Query.class);
        Query limitedQuery = mock(Query.class);
        QuerySnapshot emptyQuerySnap = mock(QuerySnapshot.class);
        DocumentReference newUserDoc = mock(DocumentReference.class);

        when(firestore.collection("users")).thenReturn(usersCol);
        when(usersCol.whereEqualTo("email", "newstudent@usm.my")).thenReturn(emailQuery);
        when(emailQuery.limit(1)).thenReturn(limitedQuery);
        when(limitedQuery.get()).thenReturn(ApiFutures.immediateFuture(emptyQuerySnap));
        when(emptyQuerySnap.isEmpty()).thenReturn(true);
        when(usersCol.document(anyString())).thenReturn(newUserDoc);
        when(newUserDoc.set(anyMap())).thenReturn(
            ApiFutures.immediateFuture(mock(WriteResult.class))
        );

        RegisterRequest accepted = new RegisterRequest(
            "newstudent@usm.my",
            "secret123",
            "New Student",
            "0123456789"
        );
        accepted.setPrivacyConsentAccepted(true);
        accepted.setPrivacyPolicyVersion("MY-PDPA-2026-v1");

        var authRes = authService.register(accepted);

        assertTrue(authRes.isPresent());
        assertNotNull(authRes.get().getToken());
        verify(newUserDoc).set(argThat((Map<String, Object> doc) ->
            Boolean.TRUE.equals(doc.get("privacyConsentAccepted"))
                && "MY-PDPA-2026-v1".equals(doc.get("privacyPolicyVersion"))
                && doc.get("privacyConsentAcceptedAt") != null
        ));
    }

    @Test
    void getIncident_allowsAcceptedTrustedContact_andScrubsDispatchMetadata()
            throws Exception {

        CollectionReference col = mock(CollectionReference.class);
        DocumentReference docRef = mock(DocumentReference.class);
        DocumentSnapshot snap = mock(DocumentSnapshot.class);

        when(firestore.collection("sos_incidents")).thenReturn(col);
        when(col.document("SOS-TC-1")).thenReturn(docRef);
        when(docRef.get()).thenReturn(ApiFutures.immediateFuture(snap));

        when(snap.exists()).thenReturn(true);
        when(snap.getString("incidentId")).thenReturn("SOS-TC-1");
        when(snap.getString("studentId")).thenReturn("USR-OWNER");
        when(snap.getString("status")).thenReturn("DISPATCHED");
        when(snap.getString("mode")).thenReturn("ESCAPE");
        when(snap.getDouble("latitude")).thenReturn(5.355);
        when(snap.getDouble("longitude")).thenReturn(100.302);
        when(snap.getString("dispatchNotes")).thenReturn("Internal officer note");

        when(contactService.isAcceptedTrustedContact("USR-OWNER", "USR-CONTACT"))
            .thenReturn(true);

        AuthenticatedUser trustedContactUser = new AuthenticatedUser(
            "USR-CONTACT",
            "contact@usm.my",
            "Trusted Friend",
            UserRole.ROLE_STUDENT
        );

        Optional<SOSIncident> result =
            sosIncidentService.getIncident("SOS-TC-1", trustedContactUser);

        assertTrue(result.isPresent());
        assertEquals(5.355, result.get().getLatitude());
        assertEquals(100.302, result.get().getLongitude());
        assertNull(result.get().getDispatchNotes());
        assertTrue(result.get().getNotificationAttempts().isEmpty());
    }

    @Test
    void trustedContactService_isAcceptedTrustedContact_requiresAcceptedAndConsent()
            throws Exception {

        TrustedContactService realContactService =
            new TrustedContactService(firebaseConfig);

        CollectionReference col = mock(CollectionReference.class);
        Query studentQuery = mock(Query.class);
        QuerySnapshot querySnap = mock(QuerySnapshot.class);
        QueryDocumentSnapshot pendingDoc = mock(QueryDocumentSnapshot.class);
        QueryDocumentSnapshot acceptedDoc = mock(QueryDocumentSnapshot.class);

        when(firestore.collection("trusted_contacts")).thenReturn(col);
        when(col.whereEqualTo("studentId", "USR-OWNER")).thenReturn(studentQuery);
        when(studentQuery.get()).thenReturn(ApiFutures.immediateFuture(querySnap));

        when(pendingDoc.getString("contactId")).thenReturn("CTC-P");
        when(pendingDoc.getString("studentId")).thenReturn("USR-OWNER");
        when(pendingDoc.getString("name")).thenReturn("Pending");
        when(pendingDoc.getString("phoneNumber")).thenReturn("0123456789");
        when(pendingDoc.getBoolean("consentGranted")).thenReturn(true);
        when(pendingDoc.getString("recipientUserId")).thenReturn("USR-PENDING");
        when(pendingDoc.getString("invitationStatus")).thenReturn("PENDING");

        when(acceptedDoc.getString("contactId")).thenReturn("CTC-A");
        when(acceptedDoc.getString("studentId")).thenReturn("USR-OWNER");
        when(acceptedDoc.getString("name")).thenReturn("Accepted");
        when(acceptedDoc.getString("phoneNumber")).thenReturn("0198765432");
        when(acceptedDoc.getBoolean("consentGranted")).thenReturn(true);
        when(acceptedDoc.getString("recipientUserId")).thenReturn("USR-ACCEPTED");
        when(acceptedDoc.getString("invitationStatus")).thenReturn("ACCEPTED");

        when(querySnap.getDocuments()).thenReturn(List.of(pendingDoc, acceptedDoc));

        assertTrue(realContactService.isAcceptedTrustedContact("USR-OWNER", "USR-ACCEPTED"));
        assertFalse(realContactService.isAcceptedTrustedContact("USR-OWNER", "USR-PENDING"));
        assertFalse(realContactService.isAcceptedTrustedContact("USR-OWNER", "USR-RANDOM"));
    }

    @Test
    void incidentOwnershipAndTerminalTransitions_areEnforced()
            throws Exception {

        CollectionReference col =
            mock(CollectionReference.class);

        DocumentReference docRef =
            mock(DocumentReference.class);

        DocumentSnapshot snap =
            mock(DocumentSnapshot.class);

        when(firestore.collection("sos_incidents"))
            .thenReturn(col);

        when(col.document("SOS-1"))
            .thenReturn(docRef);

        when(docRef.get())
            .thenReturn(ApiFutures.immediateFuture(snap));

        when(snap.exists()).thenReturn(true);

        when(snap.getString("incidentId"))
            .thenReturn("SOS-1");

        when(snap.getString("studentId"))
            .thenReturn("USR-OWNER");

        when(snap.getString("status"))
            .thenReturn("RESOLVED");

        when(snap.getString("mode"))
            .thenReturn("NONE");

        AuthenticatedUser attacker = new AuthenticatedUser(
            "USR-OTHER",
            "o@usm.my",
            "Other",
            UserRole.ROLE_STUDENT
        );

        AuthenticatedUser owner = new AuthenticatedUser(
            "USR-OWNER",
            "owner@usm.my",
            "Owner",
            UserRole.ROLE_STUDENT
        );

        AuthenticatedUser admin = new AuthenticatedUser(
            "ADMIN-1",
            "a@usm.my",
            "Admin",
            UserRole.ROLE_ADMIN
        );

        SOSLocationUpdateRequest locReq =
            new SOSLocationUpdateRequest();

        locReq.setLatitude(5.35);
        locReq.setLongitude(100.30);

        assertThrows(
            AccessDeniedException.class,
            () -> sosIncidentService.updateLocation(
                "SOS-1",
                attacker,
                locReq
            )
        );

        assertThrows(
            AccessDeniedException.class,
            () -> sosIncidentService.getIncident(
                "SOS-1",
                attacker
            )
        );

        assertThrows(
            IllegalStateException.class,
            () -> sosIncidentService.updateLocation(
                "SOS-1",
                owner,
                locReq
            )
        );

        assertThrows(
            IllegalStateException.class,
            () -> sosIncidentService.acknowledgeSOS(
                "SOS-1",
                admin,
                "Notes"
            )
        );
    }

    @Test
    void acknowledgeSOS_derivesOfficerFromAuthenticatedAdmin()
            throws Exception {

        CollectionReference col =
            mock(CollectionReference.class);

        DocumentReference docRef =
            mock(DocumentReference.class);

        DocumentSnapshot snap =
            mock(DocumentSnapshot.class);

        when(firestore.collection("sos_incidents"))
            .thenReturn(col);

        when(col.document("SOS-2"))
            .thenReturn(docRef);

        when(docRef.get())
            .thenReturn(ApiFutures.immediateFuture(snap));

        when(docRef.update(anyMap()))
            .thenReturn(
                ApiFutures.immediateFuture(mock(WriteResult.class))
            );

        when(snap.exists()).thenReturn(true);

        when(snap.getString("incidentId"))
            .thenReturn("SOS-2");

        when(snap.getString("studentId"))
            .thenReturn("USR-OWNER");

        when(snap.getString("status"))
            .thenReturn("DISPATCHED");

        when(snap.getString("mode"))
            .thenReturn("NONE");

        AuthenticatedUser admin = new AuthenticatedUser(
            "ADMIN-99",
            "admin@usm.my",
            "Duty Admin",
            UserRole.ROLE_ADMIN
        );

        SOSResponse res = sosIncidentService.acknowledgeSOS(
            "SOS-2",
            admin,
            "Checked console"
        );

        assertEquals(
            SOSIncidentStatus.ACKNOWLEDGED,
            res.getStatus()
        );

        assertEquals(
            "Duty Admin (ADMIN-99)",
            res.getAcknowledgedBy()
        );
    }

    private TrustedContact createAcceptedContact(
            String contactId,
            String recipientUserId) {

        TrustedContact contact = new TrustedContact(
            contactId,
            "USR-1",
            "Friend",
            "0198765432",
            "Friend",
            true
        );

        contact.setRecipientUserId(recipientUserId);
        contact.setInvitationStatus("ACCEPTED");

        return contact;
    }

    private void mockRecipientFcmToken(
            String recipientUserId,
            String fcmToken) throws Exception {

        CollectionReference usersCol =
            mock(CollectionReference.class);

        DocumentReference userDocRef =
            mock(DocumentReference.class);

        DocumentSnapshot userDoc =
            mock(DocumentSnapshot.class);

        when(firestore.collection("users"))
            .thenReturn(usersCol);

        when(usersCol.document(recipientUserId))
            .thenReturn(userDocRef);

        when(userDocRef.get())
            .thenReturn(ApiFutures.immediateFuture(userDoc));

        // Important: the recipient account must exist.
        when(userDoc.exists()).thenReturn(true);

        when(userDoc.getString("fcmToken"))
            .thenReturn(fcmToken);
    }

    @SuppressWarnings("unchecked")
    private void mockActivationTransactionSuccess()
            throws Exception {

        CollectionReference incidentsCol =
            mock(CollectionReference.class);

        CollectionReference locksCol =
            mock(CollectionReference.class);

        DocumentReference incidentDocRef =
            mock(DocumentReference.class);

        DocumentReference lockDocRef =
            mock(DocumentReference.class);

        DocumentSnapshot lockSnap =
            mock(DocumentSnapshot.class);

        when(firestore.collection("sos_incidents"))
            .thenReturn(incidentsCol);

        when(firestore.collection("sos_active_locks"))
            .thenReturn(locksCol);

        when(incidentsCol.document(anyString()))
            .thenReturn(incidentDocRef);

        when(locksCol.document(anyString()))
            .thenReturn(lockDocRef);

        when(incidentDocRef.update(anyMap()))
            .thenReturn(
                ApiFutures.immediateFuture(mock(WriteResult.class))
            );

        when(firestore.runTransaction(
            any(Transaction.Function.class)
        )).thenAnswer(invocation -> {

            Transaction.Function<?> fn =
                invocation.getArgument(0);

            Transaction tx = mock(Transaction.class);

            when(tx.get(lockDocRef))
                .thenReturn(
                    ApiFutures.immediateFuture(lockSnap)
                );

            when(lockSnap.exists()).thenReturn(false);

            Object result = fn.updateCallback(tx);

            return ApiFutures.immediateFuture(result);
        });
    }
}
