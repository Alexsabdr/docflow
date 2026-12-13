package com.docflow.workflow;

import com.docflow.audit.AuditAction;
import com.docflow.document.Document;
import com.docflow.document.DocumentNotFoundException;
import com.docflow.document.DocumentRepository;
import com.docflow.document.DocumentType;
import com.docflow.document.InvalidRouteException;
import com.docflow.document.StagePlan;
import com.docflow.document.WorkflowEvent;
import com.docflow.employee.Employee;
import com.docflow.employee.EmployeeRepository;
import com.docflow.registration.RegistrationNumbers;
import jakarta.persistence.OptimisticLockException;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Loads, checks access, lets the document apply its rules, records what happened. No rules of its own. */
@Service
public class DocumentService {

    private final DocumentRepository documents;
    private final EmployeeRepository employees;
    private final RegistrationNumbers numbers;
    private final WorkflowEvents events;
    private final WorkflowProperties properties;
    private final Clock clock;

    public DocumentService(DocumentRepository documents, EmployeeRepository employees, RegistrationNumbers numbers,
                           WorkflowEvents events, WorkflowProperties properties, Clock clock) {
        this.documents = documents;
        this.employees = employees;
        this.numbers = numbers;
        this.events = events;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public long create(long actorId, DocumentType type, String title, String body) {
        Employee actor = employee(actorId);
        Document doc = documents.save(new Document(type, title, body, actor, clock.instant()));
        events.note(doc, actor, AuditAction.CREATED, null);
        return doc.getId();
    }

    /** The client sends the version it edited; a stale tab cannot overwrite a newer text. */
    @Transactional
    public void edit(long actorId, long id, long expectedVersion, DocumentType type, String title, String body) {
        Employee actor = employee(actorId);
        Document doc = visible(documents.findById(id), id, actor);
        if (doc.getVersion() != expectedVersion) throw new OptimisticLockException("stale version");
        doc.edit(type, title, body, actor, clock.instant());
        events.note(doc, actor, AuditAction.EDITED, null);
    }

    @Transactional
    public void submit(long actorId, long id, RouteRequest route) {
        Employee actor = employee(actorId);
        Document doc = locked(id, actor);
        List<StagePlan> plan = resolve(route);
        events.record(doc, actor, doc.submit(plan, actor, properties.stageSla(), clock.instant()));
    }

    @Transactional
    public void approve(long actorId, long id, String comment) {
        Employee actor = employee(actorId);
        Document doc = locked(id, actor);
        events.record(doc, actor, doc.approve(actor, comment, properties.stageSla(), clock.instant()));
    }

    @Transactional
    public void reject(long actorId, long id, String reason) {
        Employee actor = employee(actorId);
        Document doc = locked(id, actor);
        events.record(doc, actor, doc.reject(actor, reason, clock.instant()));
    }

    @Transactional
    public void recall(long actorId, long id) {
        Employee actor = employee(actorId);
        Document doc = locked(id, actor);
        events.record(doc, actor, doc.recall(actor, clock.instant()));
    }

    @Transactional
    public String register(long clerkId, long id) {
        Employee clerk = employee(clerkId);
        Document doc = locked(id, clerk);
        Instant now = clock.instant();
        // Check before taking a number: a refused registration must not consume one.
        if (doc.getStatus() != com.docflow.document.DocumentStatus.APPROVED || !clerk.isClerk()) {
            doc.register(null, clerk, now);
        }
        String number = numbers.next(doc.getType(), now);
        events.record(doc, clerk, doc.register(number, clerk, now));
        return number;
    }

    /** One document per transaction, so a failure on one does not hold back reminders for the others. */
    @Transactional
    public void remindIfOverdue(long id) {
        Document doc = documents.findForUpdate(id).orElseThrow(() -> new DocumentNotFoundException(id));
        doc.overdue(clock.instant()).ifPresent(e -> events.record(doc, null, List.of(e)));
    }

    private List<StagePlan> resolve(RouteRequest route) {
        List<Long> ids = route.stages().stream().flatMap(s -> s.approverIds().stream()).distinct().toList();
        Map<Long, Employee> found = employees.findByIdIn(ids).stream()
                .collect(Collectors.toMap(Employee::getId, Function.identity()));
        if (found.size() != ids.size()) throw new InvalidRouteException("В маршруте есть несуществующий сотрудник");
        return route.stages().stream()
                .map(s -> new StagePlan(s.mode(), s.approverIds().stream().map(found::get).toList()))
                .toList();
    }

    private Document locked(long id, Employee actor) {
        return visible(documents.findForUpdate(id), id, actor);
    }

    private static Document visible(java.util.Optional<Document> doc, long id, Employee actor) {
        return doc.filter(d -> d.isVisibleTo(actor)).orElseThrow(() -> new DocumentNotFoundException(id));
    }

    private Employee employee(long id) {
        return employees.findById(id).orElseThrow(() -> new IllegalStateException("Employee " + id + " from token not found"));
    }
}
