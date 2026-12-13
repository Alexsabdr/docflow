package com.docflow.audit;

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

/** Append-only: nothing in the application updates or deletes these rows. */
@Entity
@Table(name = "audit_log")
public class AuditEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    /** Null for actions of the system itself, such as a missed deadline. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "actor_id")
    private Employee actor;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AuditAction action;

    private String details;

    @Column(nullable = false)
    private Instant at;

    protected AuditEntry() {}

    public AuditEntry(Long documentId, Employee actor, AuditAction action, String details, Instant at) {
        this.documentId = documentId;
        this.actor = actor;
        this.action = action;
        this.details = details == null || details.length() <= 1000 ? details : details.substring(0, 1000);
        this.at = at;
    }

    public Long getId() { return id; }
    public Long getDocumentId() { return documentId; }
    public Employee getActor() { return actor; }
    public AuditAction getAction() { return action; }
    public String getDetails() { return details; }
    public Instant getAt() { return at; }
}
