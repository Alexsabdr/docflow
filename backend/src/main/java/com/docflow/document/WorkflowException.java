package com.docflow.document;

/** The action is not allowed in the document's current state. */
public class WorkflowException extends RuntimeException {
    public WorkflowException(String message) {
        super(message);
    }
}
