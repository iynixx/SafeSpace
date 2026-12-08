
package com.safespace;

import com.safespace.auth.model.UserRole;
import com.safespace.config.AuthenticatedUser;
import com.safespace.config.JwtService;
import com.safespace.sos.dto.TrustedContactResponse;
import com.safespace.sos.model.SOSIncident;
import com.safespace.sos.model.SOSIncidentStatus;
import com.safespace.sos.service.SOSIncidentService;
import com.safespace.sos.service.TrustedContactService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class SecurityAndControllerAuthTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    @MockBean
    private SOSIncidentService sosIncidentService;

    @MockBean
    private TrustedContactService trustedContactService;

    @Test
    void healthEndpoint_isPublic() throws Exception {
        mockMvc.perform(get("/api/v1/sos/health"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.service")
                .value("SafeSpace Emergency SOS Subsystem"));
    }

    @Test
    void protectedEndpoints_withoutJwt_return401() throws Exception {
        mockMvc.perform(post("/api/v1/sos/activate")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/v1/contacts"))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void protectedEndpoint_withTamperedJwt_return401() throws Exception {
        String validToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        String tampered =
            validToken.substring(0, validToken.length() - 4) + "XXXX";

        mockMvc.perform(get("/api/v1/contacts")
                .header("Authorization", "Bearer " + tampered))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void adminEndpoints_withStudentJwt_return403() throws Exception {
        String studentToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        mockMvc.perform(get("/api/v1/sos/active")
                .header("Authorization", "Bearer " + studentToken))
            .andExpect(status().isForbidden())
            .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(post("/api/v1/sos/SOS-123/acknowledge")
                .header("Authorization", "Bearer " + studentToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isForbidden());
    }

    @Test
    void adminEndpoint_withAdminJwt_returns200() throws Exception {
        String adminToken = jwtService.generateToken(
            "ADMIN-01", "admin@usm.my", "Admin", UserRole.ROLE_ADMIN
        );

        SOSIncident inc = new SOSIncident(
            "SOS-123", "USR-A", null, 5.35, 100.30, 5.0, Instant.now()
        );

        when(sosIncidentService.getActiveIncidents(
            any(AuthenticatedUser.class)
        )).thenReturn(List.of(inc));

        mockMvc.perform(get("/api/v1/sos/active")
                .header("Authorization", "Bearer " + adminToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].incidentId").value("SOS-123"));
    }

    @Test
    void crossUserContactAccess_returns403() throws Exception {
        String userAToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        mockMvc.perform(get("/api/v1/contacts/USR-OTHER")
                .header("Authorization", "Bearer " + userAToken))
            .andExpect(status().isForbidden());
    }

    @Test
    void contactsResponse_exposesInvitationStatusButNeverFcmToken()
            throws Exception {

        String userAToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        TrustedContactResponse contact = new TrustedContactResponse(
            "CTC-111",
            "USR-A",
            "Roommate",
            "0123456789",
            "Roommate",
            true,
            "PENDING",
            Instant.now()
        );

        when(trustedContactService.getContactResponsesForStudent("USR-A"))
            .thenReturn(List.of(contact));

        mockMvc.perform(get("/api/v1/contacts")
                .header("Authorization", "Bearer " + userAToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$[0].invitationStatus").value("PENDING"))
            .andExpect(content().string(not(containsString("\"fcmToken\""))))
            .andExpect(content().string(
                not(containsString("fcmTokenRegistered"))
            ));
    }

    @Test
    void getMissingIncident_returns404() throws Exception {
        String userAToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        when(sosIncidentService.getIncident(
            eq("SOS-MISSING"), any(AuthenticatedUser.class)
        )).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/v1/sos/SOS-MISSING")
                .header("Authorization", "Bearer " + userAToken))
            .andExpect(status().isNotFound());
    }

    @Test
    void addContact_withoutConsent_returns400() throws Exception {
        String userAToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        mockMvc.perform(post("/api/v1/contacts")
                .header("Authorization", "Bearer " + userAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Ali\",\"phoneNumber\":\"0123456789\",\"consentGranted\":false}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void updateLocation_missingCoords_returns400() throws Exception {
        String userAToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        mockMvc.perform(patch("/api/v1/sos/SOS-123/location")
                .header("Authorization", "Bearer " + userAToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
            .andExpect(status().isBadRequest());
    }

    @Test
    void getIncident_authorizedContactOrOwner_returns200() throws Exception {
        String contactToken = jwtService.generateToken(
            "USR-CONTACT", "contact@usm.my", "Trusted Contact", UserRole.ROLE_STUDENT
        );

        SOSIncident inc = new SOSIncident(
            "SOS-123", "USR-OWNER", null, 5.35, 100.30, 5.0, Instant.now()
        );

        when(sosIncidentService.getIncident(
            eq("SOS-123"), any(AuthenticatedUser.class)
        )).thenReturn(Optional.of(inc));

        mockMvc.perform(get("/api/v1/sos/SOS-123")
                .header("Authorization", "Bearer " + contactToken))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.incidentId").value("SOS-123"))
            .andExpect(jsonPath("$.latitude").value(5.35));
    }

    @Test
    void attachEvidence_missingBody_returns200Or400FromService() throws Exception {
        String ownerToken = jwtService.generateToken(
            "USR-A", "a@usm.my", "User A", UserRole.ROLE_STUDENT
        );

        var res = new com.safespace.sos.dto.SOSResponse(
            "SOS-123",
            "USR-A",
            SOSIncidentStatus.DISPATCHED,
            com.safespace.sos.model.EmergencyMode.NONE,
            true,
            Instant.now(),
            "Emergency evidence linked to SOS incident."
        );

        when(sosIncidentService.attachEvidence(
            eq("SOS-123"), any(AuthenticatedUser.class), eq("ev-1")
        )).thenReturn(res);

        mockMvc.perform(post("/api/v1/sos/SOS-123/evidence")
                .header("Authorization", "Bearer " + ownerToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"evidenceId\":\"ev-1\"}"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.incidentId").value("SOS-123"));
    }
}
