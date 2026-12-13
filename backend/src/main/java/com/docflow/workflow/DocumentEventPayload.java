package com.docflow.workflow;

import java.time.Instant;
import java.util.Set;

/**
 * Message for other services. Recipients are resolved here, by the owner of the workflow rules,
 * so the notifier does not need to know how routes work.
 */
public record DocumentEventPayload(
        String type, long documentId, String documentType, String title, String regNumber,
        String actor, Set<Long> recipients, String comment, Instant occurredAt) {}
