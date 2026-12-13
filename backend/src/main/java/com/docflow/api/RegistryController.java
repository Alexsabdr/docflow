package com.docflow.api;

import com.docflow.api.Views.PageOf;
import com.docflow.api.Views.RegistryStats;
import com.docflow.api.Views.Summary;
import com.docflow.document.DocumentStatus;
import com.docflow.security.CurrentUser;
import com.docflow.workflow.DocumentQueries;
import com.docflow.workflow.DocumentService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The registry office. Closed to everyone but clerks in SecurityConfig. */
@RestController
@RequestMapping("/api/registry")
public class RegistryController {

    private final DocumentService service;
    private final DocumentQueries queries;

    public RegistryController(DocumentService service, DocumentQueries queries) {
        this.service = service;
        this.queries = queries;
    }

    @GetMapping("/documents")
    public PageOf<Summary> documents(@RequestParam(required = false) DocumentStatus status,
                                     @RequestParam(required = false) String q,
                                     @RequestParam(defaultValue = "0") int page) {
        return queries.registry(status, q, page);
    }

    @PostMapping("/documents/{id}/register")
    public Views.Details register(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        service.register(CurrentUser.id(jwt), id);
        return queries.details(CurrentUser.id(jwt), id);
    }

    @GetMapping("/stats")
    public RegistryStats stats() {
        return queries.stats();
    }
}
