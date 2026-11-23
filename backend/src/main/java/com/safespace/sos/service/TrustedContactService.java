package com.safespace.sos.service;

import com.safespace.sos.dto.AddContactRequest;
import com.safespace.sos.model.TrustedContact;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class TrustedContactService {

    // In-memory thread-safe store for pre-enrolled contacts (will link to Firestore)
    private final Map<String, TrustedContact> contactStore = new ConcurrentHashMap<>();

    public TrustedContact addContact(AddContactRequest request) {
        String contactId = "CTC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        
        TrustedContact contact = new TrustedContact(
            contactId,
            request.getStudentId(),
            request.getName(),
            request.getPhoneNumber(),
            request.getRelationship() != null ? request.getRelationship() : "Friend",
            request.isConsentGranted(),
            request.getFcmToken()
        );

        contactStore.put(contactId, contact);
        return contact;
    }

    public List<TrustedContact> getContactsForStudent(String studentId) {
        return contactStore.values().stream()
                .filter(c -> c.getStudentId().equals(studentId))
                .collect(Collectors.toList());
    }

    public boolean deleteContact(String contactId) {
        return contactStore.remove(contactId) != null;
    }
}