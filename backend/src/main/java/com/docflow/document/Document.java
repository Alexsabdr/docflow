package com.docflow.document;

import com.docflow.employee.Employee;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * The aggregate: every rule of the approval workflow lives here, so it is tested without Spring or a database.
 * Methods that change state return the events that people should be told about.
 */
@Entity
@Table(name = "documents")
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "doc_type", nullable = false)
    private DocumentType type;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String body;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "author_id")
    private Employee author;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DocumentStatus status = DocumentStatus.DRAFT;

    /** Number of the last revision sent for approval; 0 while it has never been sent. */
    @Column(nullable = false)
    private int revision;

    @Column(name = "reg_number")
    private String regNumber;

    @Column(name = "registered_at")
    private Instant registeredAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /** Two approvers deciding at the same moment must not both move the route on. */
    @Version
    private Long version;

    @OneToMany(mappedBy = "document", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("number")
    private List<Revision> revisions = new ArrayList<>();

    @OneToMany(mappedBy = "document", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("revision, position")
    private List<RouteStage> stages = new ArrayList<>();

    protected Document() {}

    public Document(DocumentType type, String title, String body, Employee author, Instant now) {
        this.type = type;
        this.title = title.trim();
        this.body = body;
        this.author = author;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public void edit(DocumentType type, String title, String body, Employee actor, Instant now) {
        requireAuthor(actor);
        requireEditable();
        this.type = type;
        this.title = title.trim();
        this.body = body;
        this.updatedAt = now;
    }

    /** Sends the current text for approval along the given route; also used to resend after a rejection. */
    public List<WorkflowEvent> submit(List<StagePlan> plan, Employee actor, Duration sla, Instant now) {
        requireAuthor(actor);
        requireEditable();
        validate(plan);
        revision++;
        revisions.add(new Revision(this, revision, title, body, now));
        for (int i = 0; i < plan.size(); i++) {
            stages.add(new RouteStage(this, revision, i + 1, plan.get(i).mode(), plan.get(i).approvers()));
        }
        RouteStage first = currentStages().getFirst();
        first.start(now, sla);
        status = DocumentStatus.IN_REVIEW;
        updatedAt = now;
        return List.of(WorkflowEvent.of(WorkflowEvent.Type.SUBMITTED, first.pendingApproverIds()));
    }

    public List<WorkflowEvent> approve(Employee actor, String comment, Duration sla, Instant now) {
        RouteStage stage = activeStage();
        Approval approval = requirePendingApproval(stage, actor);
        approval.decide(Decision.APPROVED, comment, now);
        updatedAt = now;

        List<WorkflowEvent> events = new ArrayList<>();
        events.add(new WorkflowEvent(WorkflowEvent.Type.VISA_GIVEN, Set.of(author.getId()), approval.getComment()));
        if (!stage.isComplete()) return events;

        stage.complete(now);
        Optional<RouteStage> next = currentStages().stream()
                .filter(s -> s.getPosition() == stage.getPosition() + 1).findFirst();
        if (next.isPresent()) {
            next.get().start(now, sla);
            events.add(WorkflowEvent.of(WorkflowEvent.Type.STAGE_STARTED, next.get().pendingApproverIds()));
        } else {
            status = DocumentStatus.APPROVED;
            events.add(WorkflowEvent.of(WorkflowEvent.Type.APPROVED, Set.of(author.getId())));
        }
        return events;
    }

    /** Any approver of the active stage can stop the whole route; the reason goes back to the author. */
    public List<WorkflowEvent> reject(Employee actor, String reason, Instant now) {
        if (reason == null || reason.isBlank()) {
            throw new WorkflowException("Укажите причину: автор увидит её и сможет исправить документ");
        }
        RouteStage stage = activeStage();
        requirePendingApproval(stage, actor).decide(Decision.REJECTED, reason, now);
        currentStages().forEach(s -> s.cancel(now));
        status = DocumentStatus.REJECTED;
        updatedAt = now;
        return List.of(new WorkflowEvent(WorkflowEvent.Type.REJECTED, Set.of(author.getId()), reason.trim()));
    }

    /** The author takes the document back to fix something before anyone has finished. */
    public List<WorkflowEvent> recall(Employee actor, Instant now) {
        requireAuthor(actor);
        if (status != DocumentStatus.IN_REVIEW) throw new WorkflowException("Отозвать можно только документ на согласовании");
        Set<Long> waiting = activeStage().pendingApproverIds();
        currentStages().forEach(s -> s.cancel(now));
        status = DocumentStatus.DRAFT;
        updatedAt = now;
        return List.of(WorkflowEvent.of(WorkflowEvent.Type.RECALLED, waiting));
    }

    /** Separate from register(), so the service can check before it takes a number from the journal. */
    public void requireRegistrable(Employee clerk) {
        if (!clerk.isClerk()) throw new ForbiddenActionException("Регистрирует только канцелярия");
        if (status != DocumentStatus.APPROVED) throw new WorkflowException("Зарегистрировать можно только согласованный документ");
    }

    public List<WorkflowEvent> register(String number, Employee clerk, Instant now) {
        requireRegistrable(clerk);
        regNumber = number;
        registeredAt = now;
        status = DocumentStatus.REGISTERED;
        updatedAt = now;
        Set<Long> recipients = new LinkedHashSet<>();
        recipients.add(author.getId());
        currentStages().forEach(s -> recipients.addAll(s.approverIds()));
        return List.of(WorkflowEvent.of(WorkflowEvent.Type.REGISTERED, recipients));
    }

    /** Called by the deadline watcher; returns the reminder only once per stage. */
    public Optional<WorkflowEvent> overdue(Instant now) {
        if (status != DocumentStatus.IN_REVIEW) return Optional.empty();
        RouteStage stage = activeStage();
        if (!stage.isOverdue(now) || !stage.markOverdueNotified()) return Optional.empty();
        Set<Long> recipients = new LinkedHashSet<>(stage.pendingApproverIds());
        recipients.add(author.getId());
        return Optional.of(WorkflowEvent.of(WorkflowEvent.Type.OVERDUE, recipients));
    }

    public boolean isVisibleTo(Employee employee) {
        return employee.isClerk() || isAuthor(employee) || stages.stream().anyMatch(s -> s.involves(employee));
    }

    public boolean isAuthor(Employee employee) {
        return author.getId().equals(employee.getId());
    }

    public List<RouteStage> currentStages() {
        return stages.stream().filter(s -> s.getRevision() == revision).toList();
    }

    public Optional<RouteStage> findActiveStage() {
        return currentStages().stream().filter(s -> s.getStatus() == StageStatus.ACTIVE).findFirst();
    }

    private RouteStage activeStage() {
        if (status != DocumentStatus.IN_REVIEW) throw new WorkflowException("Документ не на согласовании");
        return findActiveStage().orElseThrow(() -> new IllegalStateException("No active stage in document " + id));
    }

    private Approval requirePendingApproval(RouteStage stage, Employee actor) {
        return stage.pendingFor(actor).orElseThrow(() -> currentStages().stream().anyMatch(s -> s.involves(actor))
                ? new WorkflowException("Сейчас решение принимают другие участники маршрута")
                : new ForbiddenActionException("Вы не участвуете в согласовании этого документа"));
    }

    private void validate(List<StagePlan> plan) {
        if (plan.isEmpty()) throw new InvalidRouteException("В маршруте нет ни одного этапа");
        Set<Long> seen = new HashSet<>();
        for (StagePlan stage : plan) {
            if (stage.approvers().isEmpty()) throw new InvalidRouteException("В маршруте есть пустой этап");
            for (Employee approver : stage.approvers()) {
                if (isAuthor(approver)) throw new InvalidRouteException("Автор не может согласовывать свой документ");
                if (!seen.add(approver.getId())) {
                    throw new InvalidRouteException(approver.shortName() + " встречается в маршруте дважды");
                }
            }
        }
    }

    private void requireAuthor(Employee actor) {
        if (!isAuthor(actor)) throw new ForbiddenActionException("Это может сделать только автор документа");
    }

    private void requireEditable() {
        if (!status.isEditable()) throw new WorkflowException("Документ на согласовании или уже согласован, менять его нельзя");
    }

    public Long getId() { return id; }
    public DocumentType getType() { return type; }
    public String getTitle() { return title; }
    public String getBody() { return body; }
    public Employee getAuthor() { return author; }
    public DocumentStatus getStatus() { return status; }
    public int getRevision() { return revision; }
    public String getRegNumber() { return regNumber; }
    public Instant getRegisteredAt() { return registeredAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public Long getVersion() { return version; }
    public List<Revision> getRevisions() { return Collections.unmodifiableList(revisions); }
    public List<RouteStage> getStages() { return Collections.unmodifiableList(stages); }
}
