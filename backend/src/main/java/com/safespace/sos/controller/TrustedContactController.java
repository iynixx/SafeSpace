package com.safespace.sos.controller;

import com.safespace.auth.dto.FcmTokenRequest;
import com.safespace.config.AuthenticatedUser;
import com.safespace.sos.dto.AddContactRequest;
import com.safespace.sos.dto.TrustedContactResponse;
import com.safespace.sos.service.TrustedContactService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/contacts")
public class TrustedContactController {

    private final TrustedContactService contactService;

    public TrustedContactController(TrustedContactService contactService) {
        this.contactService = contactService;
    }

    @PostMapping
    public ResponseEntity<TrustedContactResponse> addContact(
            @Valid @RequestBody AddContactRequest request,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        TrustedContactResponse contact = contactService.addContact(authUser.getUserId(), request);
        return ResponseEntity.ok(contact);
    }

    @GetMapping
    public ResponseEntity<List<TrustedContactResponse>> getMyContacts(Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        return ResponseEntity.ok(contactService.getContactResponsesForStudent(authUser.getUserId()));
    }

    @GetMapping("/{studentId}")
    public ResponseEntity<List<TrustedContactResponse>> getContacts(
            @PathVariable String studentId,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        if (!authUser.isAdmin() && !authUser.getUserId().equals(studentId)) {
            throw new AccessDeniedException("You can only view your own trusted contacts.");
        }
        return ResponseEntity.ok(contactService.getContactResponsesForStudent(studentId));
    }

    @PatchMapping("/{contactId}/fcm-token")
    public ResponseEntity<TrustedContactResponse> updateContactFcmToken(
            @PathVariable String contactId,
            @Valid @RequestBody FcmTokenRequest request,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        TrustedContactResponse updated = contactService.updateContactFcmToken(
            contactId, authUser.getUserId(), request.getFcmToken()
        );
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/{contactId}")
    public ResponseEntity<Void> deleteContact(
            @PathVariable String contactId,
            Authentication authentication) {
        AuthenticatedUser authUser = (AuthenticatedUser) authentication.getPrincipal();
        contactService.deleteContact(contactId, authUser.getUserId());
        return ResponseEntity.noContent().build();
    }
}
