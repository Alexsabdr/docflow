package com.docflow.redaction;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("docflow.redactor")
public record RedactorProperties(String url, Duration timeout) {}
