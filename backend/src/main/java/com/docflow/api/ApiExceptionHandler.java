package com.docflow.api;

import com.docflow.document.DocumentNotFoundException;
import com.docflow.document.ForbiddenActionException;
import com.docflow.document.InvalidRouteException;
import com.docflow.document.WorkflowException;
import com.docflow.redaction.RedactorUnavailableException;
import jakarta.persistence.OptimisticLockException;
import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/** RFC 9457 problem details with a stable "type" per error, so the client can branch on it. */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler(DocumentNotFoundException.class)
    ProblemDetail notFound(DocumentNotFoundException e) {
        return problem(HttpStatus.NOT_FOUND, "not-found", e.getMessage());
    }

    @ExceptionHandler(ForbiddenActionException.class)
    ProblemDetail forbidden(ForbiddenActionException e) {
        return problem(HttpStatus.FORBIDDEN, "forbidden", e.getMessage());
    }

    @ExceptionHandler(WorkflowException.class)
    ProblemDetail workflow(WorkflowException e) {
        return problem(HttpStatus.CONFLICT, "workflow", e.getMessage());
    }

    @ExceptionHandler(InvalidRouteException.class)
    ProblemDetail invalidRoute(InvalidRouteException e) {
        return problem(HttpStatus.UNPROCESSABLE_ENTITY, "invalid-route", e.getMessage());
    }

    @ExceptionHandler({ObjectOptimisticLockingFailureException.class, OptimisticLockException.class})
    ProblemDetail concurrentChange(RuntimeException e) {
        return problem(HttpStatus.CONFLICT, "concurrent-change", "Документ изменили, пока вы его редактировали. Обновите страницу");
    }

    @ExceptionHandler(RedactorUnavailableException.class)
    ProblemDetail redactorUnavailable(RedactorUnavailableException e) {
        return problem(HttpStatus.SERVICE_UNAVAILABLE, "redactor-unavailable", e.getMessage());
    }

    @ExceptionHandler(BadCredentialsException.class)
    ProblemDetail badCredentials(BadCredentialsException e) {
        return problem(HttpStatus.UNAUTHORIZED, "bad-credentials", e.getMessage());
    }

    private static ProblemDetail problem(HttpStatus status, String type, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("https://docflow.local/problems/" + type));
        return problem;
    }
}
