package com.docflow.workflow;

import com.docflow.api.DocumentViews;
import com.docflow.api.Views;
import com.docflow.api.Views.Details;
import com.docflow.api.Views.HistoryEntry;
import com.docflow.api.Views.PageOf;
import com.docflow.api.Views.Summary;
import com.docflow.attachment.AttachmentRepository;
import com.docflow.audit.AuditRepository;
import com.docflow.document.Document;
import com.docflow.document.DocumentNotFoundException;
import com.docflow.document.DocumentRepository;
import com.docflow.document.DocumentStatus;
import com.docflow.employee.Employee;
import com.docflow.employee.EmployeeRepository;
import java.time.Clock;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DocumentQueries {

    public enum Box { MINE, INBOX, INVOLVED }

    private static final int PAGE_SIZE = 20;

    private final DocumentRepository documents;
    private final EmployeeRepository employees;
    private final AttachmentRepository attachments;
    private final AuditRepository audit;
    private final DocumentViews views;
    private final Clock clock;

    public DocumentQueries(DocumentRepository documents, EmployeeRepository employees, AttachmentRepository attachments,
                           AuditRepository audit, DocumentViews views, Clock clock) {
        this.documents = documents;
        this.employees = employees;
        this.attachments = attachments;
        this.audit = audit;
        this.views = views;
        this.clock = clock;
    }

    public PageOf<Summary> list(long userId, Box box, String query, int page) {
        var pageable = PageRequest.of(Math.max(page, 0), PAGE_SIZE);
        String q = like(query);
        Page<Document> found = switch (box) {
            case MINE -> documents.findAuthored(userId, q, pageable);
            case INBOX -> documents.findInbox(userId, pageable);
            case INVOLVED -> documents.findInvolving(userId, q, pageable);
        };
        return PageOf.of(found, views::summary);
    }

    public PageOf<Summary> registry(DocumentStatus status, String query, int page) {
        return PageOf.of(documents.findForRegistry(status, like(query), PageRequest.of(Math.max(page, 0), PAGE_SIZE)),
                views::summary);
    }

    public long inboxCount(long userId) {
        return documents.findInbox(userId, PageRequest.of(0, 1)).getTotalElements();
    }

    public Details details(long userId, long id) {
        Employee viewer = employees.findById(userId).orElseThrow();
        Document doc = visible(userId, id, viewer);
        return views.details(doc, attachments.findByDocumentIdOrderById(id), viewer);
    }

    public List<HistoryEntry> history(long userId, long id) {
        visible(userId, id, employees.findById(userId).orElseThrow());
        return audit.findByDocumentIdOrderById(id).stream().map(HistoryEntry::of).toList();
    }

    /** Body of a revision (or the working copy), for the personal data scan. */
    public String text(long userId, long id, Integer revision) {
        Document doc = visible(userId, id, employees.findById(userId).orElseThrow());
        if (revision == null) return doc.getBody();
        return doc.getRevisions().stream().filter(r -> r.getNumber() == revision).findFirst()
                .orElseThrow(() -> new DocumentNotFoundException(id)).getBody();
    }

    public Views.RegistryStats stats() {
        return new Views.RegistryStats(
                documents.countByStatus(DocumentStatus.IN_REVIEW),
                documents.findWithOverdueStagesCount(clock.instant()),
                documents.countByStatus(DocumentStatus.APPROVED),
                documents.countByStatus(DocumentStatus.REGISTERED));
    }

    private Document visible(long userId, long id, Employee viewer) {
        return documents.findById(id).filter(d -> d.isVisibleTo(viewer)).orElseThrow(() -> new DocumentNotFoundException(id));
    }

    private static String like(String query) {
        if (query == null || query.isBlank()) return null;
        String escaped = query.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return "%" + escaped + "%";
    }
}
