package com.docflow.workflow;

import com.docflow.attachment.Attachment;
import com.docflow.attachment.AttachmentRepository;
import com.docflow.audit.AuditAction;
import com.docflow.document.Document;
import com.docflow.document.DocumentNotFoundException;
import com.docflow.document.DocumentRepository;
import com.docflow.document.ForbiddenActionException;
import com.docflow.document.WorkflowException;
import com.docflow.employee.Employee;
import com.docflow.employee.EmployeeRepository;
import com.docflow.redaction.RedactorClient;
import com.docflow.redaction.RedactorUnavailableException;
import java.time.Clock;
import java.util.Arrays;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * The upload is saved first; the masked copy is made after the commit, outside the transaction,
 * because the redactor is a slow HTTP call. If it is down, the file is kept and the copy can be retried.
 */
@Service
public class AttachmentService {

    public enum Variant { ORIGINAL, REDACTED }

    public record FileContent(String fileName, byte[] content) {}

    private static final Logger log = LoggerFactory.getLogger(AttachmentService.class);
    private static final byte[] PDF_MAGIC = {'%', 'P', 'D', 'F', '-'};

    private final AttachmentRepository attachments;
    private final DocumentRepository documents;
    private final EmployeeRepository employees;
    private final WorkflowEvents events;
    private final RedactorClient redactor;
    private final AttachmentRedactions redactions;
    private final TransactionTemplate tx;
    private final Clock clock;

    public AttachmentService(AttachmentRepository attachments, DocumentRepository documents, EmployeeRepository employees,
                             WorkflowEvents events, RedactorClient redactor, AttachmentRedactions redactions,
                             TransactionTemplate tx, Clock clock) {
        this.attachments = attachments;
        this.documents = documents;
        this.employees = employees;
        this.events = events;
        this.redactor = redactor;
        this.redactions = redactions;
        this.tx = tx;
        this.clock = clock;
    }

    public long upload(long actorId, long documentId, String fileName, byte[] content) {
        if (content.length < PDF_MAGIC.length || !Arrays.equals(Arrays.copyOf(content, PDF_MAGIC.length), PDF_MAGIC)) {
            throw new WorkflowException("Прикрепить можно только PDF");
        }
        long id = tx.execute(s -> {
            Employee actor = employees.findById(actorId).orElseThrow();
            Document doc = documents.findById(documentId).filter(d -> d.isVisibleTo(actor))
                    .orElseThrow(() -> new DocumentNotFoundException(documentId));
            if (!doc.isAuthor(actor)) throw new ForbiddenActionException("Файлы прикрепляет автор документа");
            if (!doc.getStatus().isEditable()) throw new WorkflowException("Файлы можно менять только в черновике");
            Attachment saved = attachments.save(new Attachment(documentId, safeName(fileName), content, actor, clock.instant()));
            events.note(doc, actor, AuditAction.ATTACHED, saved.getFileName());
            return saved.getId();
        });
        redact(id, safeName(fileName), content);
        return id;
    }

    public void retryRedaction(long actorId, long attachmentId) {
        FileContent original = read(actorId, attachmentId, Variant.ORIGINAL);
        redact(attachmentId, original.fileName(), original.content());
    }

    public FileContent read(long actorId, long attachmentId, Variant variant) {
        return tx.execute(s -> {
            Employee actor = employees.findById(actorId).orElseThrow();
            Attachment a = attachments.findById(attachmentId).orElseThrow(() -> new DocumentNotFoundException(attachmentId));
            documents.findById(a.getDocumentId()).filter(d -> d.isVisibleTo(actor))
                    .orElseThrow(() -> new DocumentNotFoundException(a.getDocumentId()));
            byte[] content = variant == Variant.ORIGINAL ? a.getData() : a.getRedacted();
            if (content == null) throw new WorkflowException("Обезличенная копия ещё не готова");
            String name = variant == Variant.ORIGINAL ? a.getFileName() : "обезличено-" + a.getFileName();
            return new FileContent(name, content);
        });
    }

    private void redact(long id, String fileName, byte[] content) {
        try {
            RedactorClient.RedactedPdf result = redactor.redactPdf(fileName, content);
            redactions.store(id, result.content(), result.redactions());
        } catch (RedactorUnavailableException e) {
            log.warn("Attachment {} kept without a masked copy: {}", id, e.getCause().getMessage());
        }
    }

    private static String safeName(String name) {
        String base = name == null ? "file.pdf" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        return base.isEmpty() ? "file.pdf" : base.length() > 200 ? base.substring(base.length() - 200) : base;
    }
}
