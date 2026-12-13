package com.docflow.outbox;

import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OutboxRepository extends JpaRepository<OutboxEvent, Long> {

    @Query("""
            select e from OutboxEvent e
            where e.publishedAt is null and e.nextAttemptAt <= :now and e.attempts < :maxAttempts
            order by e.id
            """)
    List<OutboxEvent> due(Instant now, int maxAttempts, Pageable page);

    long countByPublishedAtIsNull();

    @Query("select count(e) from OutboxEvent e where e.publishedAt is null and e.attempts >= :maxAttempts")
    long countDead(int maxAttempts);
}
