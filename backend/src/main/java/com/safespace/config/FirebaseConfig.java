package com.safespace.config;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.cloud.firestore.Firestore;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.cloud.FirestoreClient;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

@Component
public class FirebaseConfig {

    private static final Logger log = LoggerFactory.getLogger(FirebaseConfig.class);

    @Value("${safespace.firebase.credentials-path:serviceAccountKey.json}")
    private String credentialsPath;

    private Firestore firestore;
    private String statusMessage = "Not initialized";

    @PostConstruct
    public void initialize() {
        try {
            if (FirebaseApp.getApps().isEmpty()) {
                GoogleCredentials credentials = resolveCredentials();
                if (credentials == null) {
                    statusMessage = "Firebase NOT configured: set GOOGLE_APPLICATION_CREDENTIALS or place serviceAccountKey.json in backend/.";
                    log.warn("=================================================================");
                    log.warn(statusMessage);
                    log.warn("=================================================================");
                    return;
                }

                FirebaseOptions options = FirebaseOptions.builder()
                        .setCredentials(credentials)
                        .build();
                FirebaseApp.initializeApp(options);
            }

            this.firestore = FirestoreClient.getFirestore();
            this.statusMessage = "Connected to Firebase Cloud Firestore";
            log.info("Firebase Cloud Firestore initialized successfully.");
        } catch (Exception ex) {
            this.firestore = null;
            this.statusMessage = "Firebase initialization failed. Verify service account configuration.";
            log.error("Failed to initialize Firebase Firestore", ex);
        }
    }

    private GoogleCredentials resolveCredentials() throws IOException {
        // 1. Standard Google Cloud / Firebase Admin environment variable
        String googleCredsPath = System.getenv("GOOGLE_APPLICATION_CREDENTIALS");
        if (googleCredsPath != null && !googleCredsPath.isBlank()) {
            File envFile = new File(googleCredsPath);
            if (envFile.exists() && envFile.isFile()) {
                log.info("Loading Firebase credentials from GOOGLE_APPLICATION_CREDENTIALS.");
                try (InputStream stream = new FileInputStream(envFile)) {
                    return GoogleCredentials.fromStream(stream);
                }
            }
            log.warn("GOOGLE_APPLICATION_CREDENTIALS is set, but file does not exist.");
        }

        // 2. Fallback custom env var
        String firebaseEnvPath = System.getenv("FIREBASE_CREDENTIALS");
        if (firebaseEnvPath != null && !firebaseEnvPath.isBlank()) {
            File envFile = new File(firebaseEnvPath);
            if (envFile.exists() && envFile.isFile()) {
                log.info("Loading Firebase credentials from FIREBASE_CREDENTIALS.");
                try (InputStream stream = new FileInputStream(envFile)) {
                    return GoogleCredentials.fromStream(stream);
                }
            }
        }

        // 3. Local configured path (kept out of Git via .gitignore)
        File localFile = new File(credentialsPath);
        if (localFile.exists() && localFile.isFile()) {
            log.info("Loading Firebase credentials from configured path.");
            try (InputStream stream = new FileInputStream(localFile)) {
                return GoogleCredentials.fromStream(stream);
            }
        }

        File nestedFile = new File("backend", credentialsPath);
        if (nestedFile.exists() && nestedFile.isFile()) {
            log.info("Loading Firebase credentials from backend directory.");
            try (InputStream stream = new FileInputStream(nestedFile)) {
                return GoogleCredentials.fromStream(stream);
            }
        }

        // 4. Classpath fallback
        ClassPathResource classpathResource = new ClassPathResource(credentialsPath);
        if (classpathResource.exists()) {
            log.info("Loading Firebase credentials from classpath resource.");
            try (InputStream stream = classpathResource.getInputStream()) {
                return GoogleCredentials.fromStream(stream);
            }
        }

        return null;
    }

    public boolean isConnected() {
        return firestore != null;
    }

    public String getStatusMessage() {
        return statusMessage;
    }

    public Firestore requireFirestore() {
        if (firestore == null) {
            throw new DatabaseUnavailableException(
                "Firebase Firestore is not connected. Set GOOGLE_APPLICATION_CREDENTIALS or place serviceAccountKey.json in backend/serviceAccountKey.json."
            );
        }
        return firestore;
    }
}
