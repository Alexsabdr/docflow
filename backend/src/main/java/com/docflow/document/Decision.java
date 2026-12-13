package com.docflow.document;

public enum Decision {
    PENDING,
    APPROVED,
    REJECTED,
    /** Not needed any more: another approver of an ANY stage decided, or the route was stopped. */
    SKIPPED
}
