package com.docflow.document;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface DocumentRepository extends JpaRepository<Document, Long> {

    /**
     * Decisions lock the document row: two approvers of one parallel stage pressing "approve" together
     * are serialised, and the second one sees the stage already completed by the first.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from Document d where d.id = :id")
    Optional<Document> findForUpdate(long id);

    @Query("""
            select d from Document d
            where d.author.id = :authorId
              and (:q is null or lower(d.title) like :q or lower(d.regNumber) like :q)
            order by d.updatedAt desc
            """)
    Page<Document> findAuthored(long authorId, String q, Pageable page);

    /** Waiting for my decision right now, the nearest deadline first. */
    @Query(value = """
            select d from Document d join d.stages s join s.approvals a
            where s.status = com.docflow.document.StageStatus.ACTIVE
              and a.approver.id = :approverId and a.decision = com.docflow.document.Decision.PENDING
            order by s.dueAt
            """, countQuery = """
            select count(d) from Document d join d.stages s join s.approvals a
            where s.status = com.docflow.document.StageStatus.ACTIVE
              and a.approver.id = :approverId and a.decision = com.docflow.document.Decision.PENDING
            """)
    Page<Document> findInbox(long approverId, Pageable page);

    /** Everything I have been asked to approve, whatever happened to it since. */
    @Query(value = """
            select d from Document d where exists (
              select 1 from RouteStage s join s.approvals a where s.document = d and a.approver.id = :approverId)
              and (:q is null or lower(d.title) like :q or lower(d.regNumber) like :q)
            order by d.updatedAt desc
            """)
    Page<Document> findInvolving(long approverId, String q, Pageable page);

    @Query("""
            select d from Document d
            where d.status <> com.docflow.document.DocumentStatus.DRAFT
              and (:status is null or d.status = :status)
              and (:q is null or lower(d.title) like :q or lower(d.regNumber) like :q)
            order by d.updatedAt desc
            """)
    Page<Document> findForRegistry(DocumentStatus status, String q, Pageable page);

    @Query("""
            select distinct s.document.id from RouteStage s
            where s.status = com.docflow.document.StageStatus.ACTIVE and s.dueAt < :now and s.overdueNotified = false
            """)
    List<Long> findWithOverdueStages(Instant now);

    @Query("""
            select count(distinct s.document.id) from RouteStage s
            where s.status = com.docflow.document.StageStatus.ACTIVE and s.dueAt < :now
            """)
    long findWithOverdueStagesCount(Instant now);

    long countByStatus(DocumentStatus status);
}
