package com.safespace.sos.controller;

import com.safespace.sos.dto.AddContactRequest;
import com.safespace.sos.model.TrustedContact;
import com.safespace.sos.service.TrustedContactService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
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
    public ResponseEntity<TrustedContact> addContact(@Valid @RequestBody AddContactRequest request) {
        TrustedContact contact = contactService.addContact(request);
        return ResponseEntity.ok(contact);
    }

    @GetMapping("/{studentId}")
    public ResponseEntity<List<TrustedContact>> getContacts(@PathVariable String studentId) {
        List<TrustedContact> contacts = contactService.getContactsForStudent(studentId);
        return ResponseEntity.ok(contacts);
    }

    @DeleteMapping("/{contactId}")
    public ResponseEntity<Void> deleteContact(@PathVariable String contactId) {
        boolean removed = contactService.deleteContact(contactId);
        return removed ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}