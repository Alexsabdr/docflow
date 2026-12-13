package com.docflow.api;

import com.docflow.api.Views.Details;
import com.docflow.api.Views.HistoryEntry;
import com.docflow.api.Views.PageOf;
import com.docflow.api.Views.Summary;
import com.docflow.document.DocumentType;
import com.docflow.redaction.RedactorClient;
import com.docflow.security.CurrentUser;
import com.docflow.workflow.DocumentQueries;
import com.docflow.workflow.DocumentService;
import com.docflow.workflow.RouteRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.net.URI;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/documents")
public class DocumentController {

    public record DocumentRequest(
            @NotNull DocumentType type, @NotBlank @Size(max = 200) String title, @NotNull @Size(max = 50_000) String body) {}

    public record EditRequest(
            @NotNull Long version, @NotNull DocumentType type, @NotBlank @Size(max = 200) String title,
            @NotNull @Size(max = 50_000) String body) {}

    public record DecisionRequest(@Size(max = 1000) String comment) {}

    private final DocumentService service;
    private final DocumentQueries queries;
    private final RedactorClient redactor;

    public DocumentController(DocumentService service, DocumentQueries queries, RedactorClient redactor) {
        this.service = service;
        this.queries = queries;
        this.redactor = redactor;
    }

    @GetMapping
    public PageOf<Summary> list(@AuthenticationPrincipal Jwt jwt,
                                @RequestParam(defaultValue = "MINE") DocumentQueries.Box box,
                                @RequestParam(required = false) String q,
                                @RequestParam(defaultValue = "0") int page) {
        return queries.list(CurrentUser.id(jwt), box, q, page);
    }

    @GetMapping("/inbox-count")
    public Map<String, Long> inboxCount(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("count", queries.inboxCount(CurrentUser.id(jwt)));
    }

    @PostMapping
    public ResponseEntity<Details> create(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DocumentRequest request) {
        long userId = CurrentUser.id(jwt);
        long id = service.create(userId, request.type(), request.title(), request.body());
        return ResponseEntity.created(URI.create("/api/documents/" + id)).body(queries.details(userId, id));
    }

    @GetMapping("/{id}")
    public Details get(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return queries.details(CurrentUser.id(jwt), id);
    }

    @PutMapping("/{id}")
    public Details edit(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody EditRequest request) {
        long userId = CurrentUser.id(jwt);
        service.edit(userId, id, request.version(), request.type(), request.title(), request.body());
        return queries.details(userId, id);
    }

    @PostMapping("/{id}/submit")
    public Details submit(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody RouteRequest route) {
        service.submit(CurrentUser.id(jwt), id, route);
        return queries.details(CurrentUser.id(jwt), id);
    }

    @PostMapping("/{id}/approve")
    public Details approve(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody DecisionRequest request) {
        service.approve(CurrentUser.id(jwt), id, request.comment());
        return queries.details(CurrentUser.id(jwt), id);
    }

    @PostMapping("/{id}/reject")
    public Details reject(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody DecisionRequest request) {
        service.reject(CurrentUser.id(jwt), id, request.comment());
        return queries.details(CurrentUser.id(jwt), id);
    }

    @PostMapping("/{id}/recall")
    public Details recall(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        service.recall(CurrentUser.id(jwt), id);
        return queries.details(CurrentUser.id(jwt), id);
    }

    @GetMapping("/{id}/history")
    public List<HistoryEntry> history(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        return queries.history(CurrentUser.id(jwt), id);
    }

    /** Personal data in the text: shown to the author before sending, and to approvers as a warning. */
    @GetMapping("/{id}/personal-data")
    public RedactorClient.ScanResult personalData(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                                  @RequestParam(required = false) Integer revision) {
        // Read in a short transaction, then call the scanner without holding a connection.
        return redactor.scan(queries.text(CurrentUser.id(jwt), id, revision));
    }
}
