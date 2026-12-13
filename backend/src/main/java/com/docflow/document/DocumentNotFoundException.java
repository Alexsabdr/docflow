package com.docflow.document;

/** Also thrown for documents the user may not see, so ids of others' documents do not leak. */
public class DocumentNotFoundException extends RuntimeException {
    public DocumentNotFoundException(long id) {
        super("Документ " + id + " не найден");
    }
}
