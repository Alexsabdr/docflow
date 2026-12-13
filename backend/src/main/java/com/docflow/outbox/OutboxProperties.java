package com.docflow.outbox;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("docflow.outbox")
public record OutboxProperties(boolean enabled, Duration pollInterval, int batchSize, int maxAttempts, String exchange) {}
