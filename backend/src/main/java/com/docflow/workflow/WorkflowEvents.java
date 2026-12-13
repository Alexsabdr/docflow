package com.docflow.workflow;

import com.docflow.audit.AuditAction;
import com.docflow.audit.AuditEntry;
import com.docflow.audit.AuditRepository;
import com.docflow.document.Document;
import com.docflow.document.WorkflowEvent;
import com.docflow.employee.Employee;
import com.docflow.outbox.OutboxWriter;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Records each workflow step in the audit log and in the outbox, in the same transaction as the change. */
@Component
public class WorkflowEvents {

    private static final Set<WorkflowEvent.Type> SYSTEM_STEPS =
            Set.of(WorkflowEvent.Type.STAGE_STARTED, WorkflowEvent.Type.APPROVED, WorkflowEvent.Type.OVERDUE);

    private final AuditRepository audit;
    private final OutboxWriter outbox;
    private final Clock clock;

    public WorkflowEvents(AuditRepository audit, OutboxWriter outbox, Clock clock) {
        this.audit = audit;
        this.outbox = outbox;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void record(Document doc, Employee actor, List<WorkflowEvent> events) {
        Instant now = clock.instant();
        for (WorkflowEvent event : events) {
            Employee who = SYSTEM_STEPS.contains(event.type()) ? null : actor;
            audit.save(new AuditEntry(doc.getId(), who, AuditAction.valueOf(event.type().name()), details(doc, event), now));
            if (event.recipients().isEmpty()) continue;
            String type = "document." + event.type().name().toLowerCase();
            outbox.write(String.valueOf(doc.getId()), type, new DocumentEventPayload(
                    type, doc.getId(), doc.getType().label(), doc.getTitle(), doc.getRegNumber(),
                    who == null ? null : who.shortName(), event.recipients(), event.comment(), now));
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void note(Document doc, Employee actor, AuditAction action, String details) {
        audit.save(new AuditEntry(doc.getId(), actor, action, details, clock.instant()));
    }

    private static String details(Document doc, WorkflowEvent event) {
        return switch (event.type()) {
            case SUBMITTED -> "Редакция " + doc.getRevision();
            case STAGE_STARTED -> doc.findActiveStage().map(s -> "Этап " + s.getPosition()).orElse(null);
            case REGISTERED -> doc.getRegNumber();
            default -> event.comment();
        };
    }
}
