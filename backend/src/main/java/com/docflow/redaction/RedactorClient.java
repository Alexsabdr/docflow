package com.docflow.redaction;

import java.util.List;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** Client of the Python redactor service, which finds personal data and masks it in PDFs. */
public class RedactorClient {

    public record Finding(String kind, String label, int start, int end, String masked) {}

    public record ScanResult(List<Finding> findings) {}

    public record RedactedPdf(byte[] content, int redactions) {}

    private record ScanRequest(String text) {}

    private final RestClient http;

    public RedactorClient(RestClient http) {
        this.http = http;
    }

    public ScanResult scan(String text) {
        try {
            return http.post().uri("/api/v1/scan").contentType(MediaType.APPLICATION_JSON)
                    .body(new ScanRequest(text)).retrieve().body(ScanResult.class);
        } catch (RestClientException e) {
            throw new RedactorUnavailableException(e);
        }
    }

    public RedactedPdf redactPdf(String fileName, byte[] pdf) {
        var parts = new LinkedMultiValueMap<String, Object>();
        parts.add("file", new ByteArrayResource(pdf) {
            @Override
            public String getFilename() {
                return fileName;
            }
        });
        try {
            ResponseEntity<byte[]> response = http.post().uri("/api/v1/redact")
                    .contentType(MediaType.MULTIPART_FORM_DATA).body(parts).retrieve().toEntity(byte[].class);
            String count = response.getHeaders().getFirst("X-Redactions");
            return new RedactedPdf(response.getBody(), count == null ? 0 : Integer.parseInt(count));
        } catch (RestClientException e) {
            throw new RedactorUnavailableException(e);
        }
    }
}
