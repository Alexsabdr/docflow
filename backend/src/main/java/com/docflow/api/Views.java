package com.docflow.api;

import com.docflow.attachment.Attachment;
import com.docflow.attachment.RedactionStatus;
import com.docflow.audit.AuditAction;
import com.docflow.audit.AuditEntry;
import com.docflow.document.Approval;
import com.docflow.document.Decision;
import com.docflow.document.DocumentStatus;
import com.docflow.document.DocumentType;
import com.docflow.document.Revision;
import com.docflow.document.StageMode;
import com.docflow.document.StageStatus;
import com.docflow.employee.Employee;
import com.docflow.employee.Role;
import java.time.Instant;
import java.util.List;
import java.util.function.Function;
import org.springframework.data.domain.Page;

/** Everything the API returns. Entities never leave the service layer. */
public final class Views {

    private Views() {}

    public record Person(long id, String name, String fullName, String position, String department) {
        public static Person of(Employee e) {
            return e == null ? null : new Person(e.getId(), e.shortName(), e.getFullName(), e.getPosition(), e.getDepartment());
        }
    }

    public record Me(long id, String login, String name, String fullName, String position, Role role) {
        public static Me of(Employee e) {
            return new Me(e.getId(), e.getLogin(), e.shortName(), e.getFullName(), e.getPosition(), e.getRole());
        }
    }

    public record ActiveStage(int position, int total, Instant dueAt, boolean overdue, List<Person> waitingFor) {}

    public record Summary(
            long id, DocumentType type, String typeLabel, String title, DocumentStatus status, int revision,
            String regNumber, Person author, Instant updatedAt, ActiveStage activeStage) {}

    public record ApprovalView(Person approver, Decision decision, String comment, Instant decidedAt) {
        static ApprovalView of(Approval a) {
            return new ApprovalView(Person.of(a.getApprover()), a.getDecision(), a.getComment(), a.getDecidedAt());
        }
    }

    public record Stage(
            int position, StageMode mode, StageStatus status, Instant startedAt, Instant dueAt, Instant completedAt,
            boolean overdue, List<ApprovalView> approvals) {}

    /** One trip of the document along its route; a resubmission after rejection starts a new round. */
    public record Round(int revision, List<Stage> stages) {}

    public record RevisionView(int number, String title, String body, Instant createdAt) {
        static RevisionView of(Revision r) {
            return new RevisionView(r.getNumber(), r.getTitle(), r.getBody(), r.getCreatedAt());
        }
    }

    public record AttachmentView(
            long id, String fileName, long size, RedactionStatus redactionStatus, int redactions,
            Person uploadedBy, Instant uploadedAt) {
        public static AttachmentView of(Attachment a) {
            return new AttachmentView(a.getId(), a.getFileName(), a.getSize(), a.getRedactionStatus(), a.getRedactions(),
                    Person.of(a.getUploadedBy()), a.getUploadedAt());
        }
    }

    /** What the current user may do; the UI hides buttons by it, the server checks again on every action. */
    public record Permissions(boolean edit, boolean submit, boolean recall, boolean decide, boolean register) {}

    public record Details(
            Summary summary, String body, Instant createdAt, Instant registeredAt, long version,
            List<RevisionView> revisions, List<Round> rounds, List<AttachmentView> attachments, Permissions can) {}

    public record HistoryEntry(long id, AuditAction action, Person actor, String details, Instant at) {
        public static HistoryEntry of(AuditEntry e) {
            return new HistoryEntry(e.getId(), e.getAction(), Person.of(e.getActor()), e.getDetails(), e.getAt());
        }
    }

    public record PageOf<T>(List<T> items, int page, int totalPages, long total) {
        public static <E, T> PageOf<T> of(Page<E> page, Function<E, T> mapper) {
            return new PageOf<>(page.map(mapper).getContent(), page.getNumber(), page.getTotalPages(), page.getTotalElements());
        }
    }

    public record StageTemplate(StageMode mode, List<Person> approvers) {}

    public record RegistryStats(long inReview, long overdue, long awaitingRegistration, long registered) {}
}
