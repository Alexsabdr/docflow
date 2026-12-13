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
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/** A step of the route. Approvers of one stage work in parallel; stages follow each other. */
@Entity
@Table(name = "route_stages")
public class RouteStage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "document_id")
    private Document document;

    @Column(nullable = false)
    private int revision;

    @Column(nullable = false)
    private int position;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StageMode mode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StageStatus status = StageStatus.WAITING;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "due_at")
    private Instant dueAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "overdue_notified", nullable = false)
    private boolean overdueNotified;

    @OneToMany(mappedBy = "stage", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id")
    private List<Approval> approvals = new ArrayList<>();

    protected RouteStage() {}

    RouteStage(Document document, int revision, int position, StageMode mode, List<Employee> approvers) {
        this.document = document;
        this.revision = revision;
        this.position = position;
        this.mode = mode;
        approvers.forEach(a -> approvals.add(new Approval(this, a)));
    }

    void start(Instant now, Duration sla) {
        status = StageStatus.ACTIVE;
        startedAt = now;
        dueAt = now.plus(sla);
    }

    boolean isComplete() {
        long approved = approvals.stream().filter(a -> a.getDecision() == Decision.APPROVED).count();
        return mode == StageMode.ANY ? approved > 0 : approved == approvals.size();
    }

    void complete(Instant now) {
        approvals.forEach(Approval::skip);
        status = StageStatus.DONE;
        completedAt = now;
    }

    void cancel(Instant now) {
        approvals.forEach(Approval::skip);
        if (status == StageStatus.ACTIVE) completedAt = now;
        status = StageStatus.CANCELLED;
    }

    Optional<Approval> pendingFor(Employee employee) {
        return approvals.stream().filter(a -> a.isPending() && a.belongsTo(employee)).findFirst();
    }

    boolean involves(Employee employee) {
        return approvals.stream().anyMatch(a -> a.belongsTo(employee));
    }

    Set<Long> pendingApproverIds() {
        return approvals.stream().filter(Approval::isPending)
                .map(a -> a.getApprover().getId()).collect(Collectors.toCollection(java.util.LinkedHashSet::new));
    }

    Set<Long> approverIds() {
        return approvals.stream().map(a -> a.getApprover().getId())
                .collect(Collectors.toCollection(java.util.LinkedHashSet::new));
    }

    public boolean isOverdue(Instant now) {
        return status == StageStatus.ACTIVE && dueAt != null && now.isAfter(dueAt);
    }

    /** @return true the first time only, so a reminder is sent once per stage. */
    public boolean markOverdueNotified() {
        if (overdueNotified) return false;
        overdueNotified = true;
        return true;
    }

    public Long getId() { return id; }
    public Document getDocument() { return document; }
    public int getRevision() { return revision; }
    public int getPosition() { return position; }
    public StageMode getMode() { return mode; }
    public StageStatus getStatus() { return status; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getDueAt() { return dueAt; }
    public Instant getCompletedAt() { return completedAt; }
    public List<Approval> getApprovals() { return Collections.unmodifiableList(approvals); }
}
