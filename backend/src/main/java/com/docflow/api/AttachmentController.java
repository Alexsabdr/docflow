package com.docflow.api;

import com.docflow.security.CurrentUser;
import com.docflow.workflow.AttachmentService;
import com.docflow.workflow.DocumentQueries;
import java.io.IOException;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api")
public class AttachmentController {

    private final AttachmentService attachments;
    private final DocumentQueries queries;

    public AttachmentController(AttachmentService attachments, DocumentQueries queries) {
        this.attachments = attachments;
        this.queries = queries;
    }

    @PostMapping(path = "/documents/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Views.Details upload(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                @RequestParam("file") MultipartFile file) throws IOException {
        long userId = CurrentUser.id(jwt);
        attachments.upload(userId, id, file.getOriginalFilename(), file.getBytes());
        return queries.details(userId, id);
    }

    @PostMapping("/attachments/{id}/redact")
    public ResponseEntity<Void> redact(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        attachments.retryRedaction(CurrentUser.id(jwt), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/attachments/{id}/{variant}")
    public ResponseEntity<byte[]> download(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                           @PathVariable AttachmentService.Variant variant) {
        AttachmentService.FileContent file = attachments.read(CurrentUser.id(jwt), id, variant);
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(file.fileName(), StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(file.content());
    }
}
