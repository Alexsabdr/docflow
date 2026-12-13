package com.docflow.security;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("docflow.security")
public record SecurityProperties(String jwtSecret, Duration tokenTtl, List<String> allowedOrigins) {

    public SecurityProperties {
        if (jwtSecret == null || jwtSecret.length() < 32) {
            throw new IllegalArgumentException("docflow.security.jwt-secret must be at least 32 characters for HS256");
        }
    }
}
