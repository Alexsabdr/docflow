package com.docflow.document;

public enum DocumentStatus {
    DRAFT,
    IN_REVIEW,
    /** Sent back with a reason; the author may edit it and send a new revision. */
    REJECTED,
    APPROVED,
    REGISTERED;

    public boolean isEditable() {
        return this == DRAFT || this == REJECTED;
    }
}
