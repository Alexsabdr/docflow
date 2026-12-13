package com.docflow.workflow;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("docflow.workflow")
public record WorkflowProperties(Duration stageSla, Duration overdueCheckInterval) {}
