
package com.safespace.config;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.safespace.auth.model.UserRole;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);
    private static final String HMAC_ALGORITHM = "HmacSHA256";

    private static final Base64.Encoder URL_ENCODER =
            Base64.getUrlEncoder().withoutPadding();

    private static final Base64.Decoder URL_DECODER =
            Base64.getUrlDecoder();

    private final ObjectMapper objectMapper;

    @Value("${safespace.jwt.secret:}")
    private String configuredSecret;

    @Value("${safespace.jwt.expiration-ms:86400000}")
    private long expirationMs;

    private byte[] signingKey;

    public JwtService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void init() {
        if (configuredSecret == null || configuredSecret.trim().length() < 32) {
            throw new IllegalStateException(
                    "SAFESPACE_JWT_SECRET is missing or too short. "
                    + "Configure a secure secret with at least 32 characters."
            );
        }

        this.signingKey = configuredSecret.trim()
                .getBytes(StandardCharsets.UTF_8);

        log.info("JWT signing key initialized successfully.");
    }

    public String generateToken(
            String userId,
            String email,
            String fullName,
            UserRole role) {

        try {
            long nowSec = Instant.now().getEpochSecond();
            long expSec = nowSec + Math.max(60, expirationMs / 1000);

            Map<String, Object> header = new LinkedHashMap<>();
            header.put("alg", "HS256");
            header.put("typ", "JWT");

            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sub", userId);
            payload.put("email", email);
            payload.put("name", fullName);
            payload.put("role", role.name());
            payload.put("iat", nowSec);
            payload.put("exp", expSec);

            String encodedHeader = URL_ENCODER.encodeToString(
                    objectMapper.writeValueAsBytes(header));

            String encodedPayload = URL_ENCODER.encodeToString(
                    objectMapper.writeValueAsBytes(payload));

            String signingInput = encodedHeader + "." + encodedPayload;
            String signature = sign(signingInput);

            return signingInput + "." + signature;

        } catch (Exception ex) {
            throw new IllegalStateException(
                    "Failed to generate JWT token", ex);
        }
    }

    public Optional<AuthenticatedUser> validateAndParse(String token) {

        if (token == null || token.isBlank()) {
            return Optional.empty();
        }

        try {
            String[] parts = token.split("\\.");

            if (parts.length != 3) {
                return Optional.empty();
            }

            String signingInput = parts[0] + "." + parts[1];

            byte[] expectedSig = signRaw(signingInput);
            byte[] actualSig = URL_DECODER.decode(parts[2]);

            if (!MessageDigest.isEqual(expectedSig, actualSig)) {
                return Optional.empty();
            }

            Map<String, Object> header = objectMapper.readValue(
                    URL_DECODER.decode(parts[0]),
                    new TypeReference<>() {}
            );

            if (!"HS256".equals(header.get("alg"))) {
                return Optional.empty();
            }

            Map<String, Object> claims = objectMapper.readValue(
                    URL_DECODER.decode(parts[1]),
                    new TypeReference<>() {}
            );

            Object expObj = claims.get("exp");

            if (!(expObj instanceof Number)) {
                return Optional.empty();
            }

            long expSec = ((Number) expObj).longValue();

            if (Instant.now().getEpochSecond() >= expSec) {
                return Optional.empty();
            }

            String userId = asString(claims.get("sub"));
            String email = asString(claims.get("email"));
            String fullName = asString(claims.get("name"));
            String roleStr = asString(claims.get("role"));

            if (userId == null || userId.isBlank()
                    || roleStr == null || roleStr.isBlank()) {
                return Optional.empty();
            }

            UserRole role = UserRole.valueOf(roleStr);

            return Optional.of(new AuthenticatedUser(
                    userId,
                    email != null ? email : "",
                    fullName != null ? fullName
                            : (role == UserRole.ROLE_ADMIN ? "Admin" : "User"),
                    role
            ));

        } catch (Exception ex) {
            log.debug("JWT validation failed: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    private String sign(String input) throws Exception {
        return URL_ENCODER.encodeToString(signRaw(input));
    }

    private byte[] signRaw(String input) throws Exception {
        Mac mac = Mac.getInstance(HMAC_ALGORITHM);

        mac.init(new SecretKeySpec(signingKey, HMAC_ALGORITHM));

        return mac.doFinal(input.getBytes(StandardCharsets.UTF_8));
    }

    private String asString(Object value) {
        return value instanceof String ? (String) value : null;
    }
}
