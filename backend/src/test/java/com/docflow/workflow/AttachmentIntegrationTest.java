package com.docflow.workflow;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.docflow.IntegrationTest;
import com.docflow.document.DocumentType;
import com.docflow.employee.Employee;
import com.docflow.redaction.RedactorClient;
import com.docflow.redaction.RedactorUnavailableException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

class AttachmentIntegrationTest extends IntegrationTest {

    private static final byte[] PDF = "%PDF-1.7 original".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] MASKED = "%PDF-1.7 masked".getBytes(StandardCharsets.US_ASCII);

    @MockitoBean RedactorClient redactor;
    @Autowired DocumentService service;

    @Test
    void uploadKeepsOriginalAndMaskedCopy() throws Exception {
        when(redactor.redactPdf(anyString(), any())).thenReturn(new RedactorClient.RedactedPdf(MASKED, 3));
        Employee author = person("Автор Файлов Ильич");
        long id = service.create(author.getId(), DocumentType.CONTRACT, "С файлом", "Текст");

        mvc.perform(multipart("/api/documents/{id}/attachments", id)
                        .file(new MockMultipartFile("file", "договор.pdf", "application/pdf", PDF))
                        .header("Authorization", bearer(author)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attachments[0].redactionStatus").value("DONE"))
                .andExpect(jsonPath("$.attachments[0].redactions").value(3));

        long attachmentId = json.readTree(mvc.perform(get("/api/documents/{id}", id).header("Authorization", bearer(author)))
                .andReturn().getResponse().getContentAsString()).at("/attachments/0/id").asLong();
        mvc.perform(get("/api/attachments/{id}/REDACTED", attachmentId).header("Authorization", bearer(author)))
                .andExpect(status().isOk()).andExpect(content().bytes(MASKED));
        mvc.perform(get("/api/attachments/{id}/ORIGINAL", attachmentId).header("Authorization", bearer(person("Чужой Ч. Ч."))))
                .andExpect(status().isNotFound());
    }

    @Test
    void fileIsKeptWhenRedactorIsDownAndCopyCanBeRetried() throws Exception {
        when(redactor.redactPdf(anyString(), any())).thenThrow(new RedactorUnavailableException(new RuntimeException("down")));
        Employee author = person("Автор Повторов Ильич");
        long id = service.create(author.getId(), DocumentType.MEMO, "С файлом", "Текст");

        String json = mvc.perform(multipart("/api/documents/{id}/attachments", id)
                        .file(new MockMultipartFile("file", "a.pdf", "application/pdf", PDF))
                        .header("Authorization", bearer(author)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.attachments[0].redactionStatus").value("FAILED"))
                .andReturn().getResponse().getContentAsString();
        long attachmentId = this.json.readTree(json).at("/attachments/0/id").asLong();

        // doReturn: re-stubbing with when() would call the mock that still throws
        doReturn(new RedactorClient.RedactedPdf(MASKED, 1)).when(redactor).redactPdf(anyString(), any());
        mvc.perform(post("/api/attachments/{id}/redact", attachmentId).header("Authorization", bearer(author)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/attachments/{id}/REDACTED", attachmentId).header("Authorization", bearer(author)))
                .andExpect(content().bytes(MASKED));
    }

    @Test
    void onlyPdfIsAccepted() throws Exception {
        Employee author = person("Автор Форматов Ильич");
        long id = service.create(author.getId(), DocumentType.MEMO, "Без файла", "Текст");
        mvc.perform(multipart("/api/documents/{id}/attachments", id)
                        .file(new MockMultipartFile("file", "x.pdf", "application/pdf", "MZ not a pdf".getBytes()))
                        .header("Authorization", bearer(author)))
                .andExpect(status().isConflict());
    }

    @Test
    void personalDataScanIsProxiedAndReportsAnOutage() throws Exception {
        Employee author = person("Автор Сканов Ильич");
        long id = service.create(author.getId(), DocumentType.MEMO, "С телефоном", "Звоните +7 912 345-67-89");
        when(redactor.scan("Звоните +7 912 345-67-89")).thenReturn(new RedactorClient.ScanResult(
                List.of(new RedactorClient.Finding("phone", "Телефон", 8, 24, "+7 912 ***-**-89"))));

        mvc.perform(get("/api/documents/{id}/personal-data", id).header("Authorization", bearer(author)))
                .andExpect(jsonPath("$.findings[0].kind").value("phone"));

        doThrow(new RedactorUnavailableException(new RuntimeException("down"))).when(redactor).scan(anyString());
        mvc.perform(get("/api/documents/{id}/personal-data", id).header("Authorization", bearer(author)))
                .andExpect(status().isServiceUnavailable());
    }
}
