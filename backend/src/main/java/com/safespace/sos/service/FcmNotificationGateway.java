
package com.safespace.sos.service;

import com.google.firebase.messaging.AndroidConfig;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.Message;
import com.google.firebase.messaging.Notification;
import com.safespace.sos.model.SOSIncident;
import com.safespace.sos.model.TrustedContact;
import org.springframework.stereotype.Service;

/**
 * Gateway for dispatching high-priority SOS notifications via Firebase Cloud Messaging.
 *
 * The FCM token must belong to the authenticated recipient's own SafeSpace account.
 * Returning a message ID indicates FCM gateway acceptance only,
 * not confirmed device delivery.
 */
@Service
public class FcmNotificationGateway {

    public String sendEmergencyAlert(
            SOSIncident incident,
            TrustedContact contact,
            String recipientFcmToken)
            throws FirebaseMessagingException {

        if (recipientFcmToken == null || recipientFcmToken.isBlank()) {
            throw new IllegalArgumentException(
                    "Recipient FCM token is missing."
            );
        }

        Message.Builder builder = Message.builder()
                .setToken(recipientFcmToken)
                .setNotification(Notification.builder()
                        .setTitle("SafeSpace Emergency SOS Alert")
                        .setBody(
                                "Emergency alert triggered by user "
                                        + incident.getStudentId()
                        )
                        .build())
                .setAndroidConfig(AndroidConfig.builder()
                        .setPriority(AndroidConfig.Priority.HIGH)
                        .build())
                .putData("type", "SOS_ALERT")
                .putData("incidentId", incident.getIncidentId())
                .putData("studentId", incident.getStudentId())
                .putData(
                        "mode",
                        incident.getMode() != null
                                ? incident.getMode().name()
                                : "NONE"
                )
                .putData("contactId", contact.getContactId());

        if (incident.getLatitude() != null
                && incident.getLongitude() != null) {

            builder.putData(
                    "latitude",
                    String.valueOf(incident.getLatitude())
            );

            builder.putData(
                    "longitude",
                    String.valueOf(incident.getLongitude())
            );
        }

        return FirebaseMessaging.getInstance().send(builder.build());
    }
}
