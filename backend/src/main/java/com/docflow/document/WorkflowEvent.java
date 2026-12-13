package com.docflow.document;

import java.util.Set;

/**
 * What a workflow step changed, returned by the document so the service can log it and notify people.
 * The domain model decides who must hear about it; the service only delivers.
 */
public record WorkflowEvent(Type type, Set<Long> recipients, String comment) {

    public enum Type {
        SUBMITTED,
        VISA_GIVEN,
        STAGE_STARTED,
        APPROVED,
        REJECTED,
        RECALLED,
        REGISTERED,
        OVERDUE
    }

    public static WorkflowEvent of(Type type, Set<Long> recipients) {
        return new WorkflowEvent(type, recipients, null);
    }
}
