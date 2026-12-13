package com.docflow.document;

/** The user sees the document but this action belongs to someone else. */
public class ForbiddenActionException extends RuntimeException {
    public ForbiddenActionException(String message) {
        super(message);
    }
}
