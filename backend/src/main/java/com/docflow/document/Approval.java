package com.docflow.document;

import com.docflow.employee.Employee;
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
import jakarta.persistence.Table;
import java.time.Instant;

/** One approver's visa on one stage. */
@Entity
@Table(name = "approvals")
public class Approval {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "stage_id")
    private RouteStage stage;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "approver_id")
    private Employee approver;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Decision decision = Decision.PENDING;

    private String comment;

    @Column(name = "decided_at")
    private Instant decidedAt;

    protected Approval() {}

    Approval(RouteStage stage, Employee approver) {
        this.stage = stage;
        this.approver = approver;
    }

    void decide(Decision decision, String comment, Instant now) {
        this.decision = decision;
        this.comment = comment == null || comment.isBlank() ? null : comment.trim();
        this.decidedAt = now;
    }

    void skip() {
        if (decision == Decision.PENDING) decision = Decision.SKIPPED;
    }

    boolean isPending() {
        return decision == Decision.PENDING;
    }

    boolean belongsTo(Employee employee) {
        return approver.getId().equals(employee.getId());
    }

    public Long getId() { return id; }
    public RouteStage getStage() { return stage; }
    public Employee getApprover() { return approver; }
    public Decision getDecision() { return decision; }
    public String getComment() { return comment; }
    public Instant getDecidedAt() { return decidedAt; }
}
