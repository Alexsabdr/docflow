package com.docflow.redaction;

public class RedactorUnavailableException extends RuntimeException {
    public RedactorUnavailableException(Throwable cause) {
        super("Сервис поиска персональных данных недоступен, попробуйте позже", cause);
    }
}
