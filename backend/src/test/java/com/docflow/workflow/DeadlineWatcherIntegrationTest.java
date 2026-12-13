package com.docflow.workflow;

import static org.assertj.core.api.Assertions.assertThat;

import com.docflow.IntegrationTest;
import com.docflow.audit.AuditAction;
import com.docflow.audit.AuditRepository;
import com.docflow.document.DocumentRepository;
import com.docflow.document.DocumentType;
import com.docflow.document.StageMode;
import com.docflow.employee.Employee;
import com.docflow.workflow.RouteRequest.StageRequest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;

@Import(DeadlineWatcherIntegrationTest.MovableClock.class)
class DeadlineWatcherIntegrationTest extends IntegrationTest {

    /** A clock the test can move forward. */
    @TestConfiguration
    static class MovableClock {
        static final MutableClock CLOCK = new MutableClock();

        @Bean
        @Primary
        Clock movableClock() {
            return CLOCK;
        }
    }

    static class MutableClock extends Clock {
        private Instant now = Instant.parse("2026-12-01T09:00:00Z");

        void advance(Duration d) { now = now.plus(d); }
        @Override public Instant instant() { return now; }
        @Override public java.time.ZoneId getZone() { return ZoneOffset.UTC; }
        @Override public Clock withZone(java.time.ZoneId zone) { return this; }
    }

    @Autowired DocumentService service;
    @Autowired DeadlineWatcher watcher;
    @Autowired AuditRepository audit;
    @Autowired DocumentRepository documents;

    @Test
    void missedDeadlineIsReportedOnce() {
        Employee author = person("Автор Сроков Ильич");
        Employee slow = person("Медленный Мирон Миронович");
        long id = service.create(author.getId(), DocumentType.MEMO, "Срочно", "Текст");
        service.submit(author.getId(), id, new RouteRequest(List.of(new StageRequest(StageMode.ALL, List.of(slow.getId()))))) ;

        MovableClock.CLOCK.advance(Duration.ofHours(25));
        watcher.checkOnce();
        watcher.checkOnce();

        assertThat(audit.findByDocumentIdOrderById(id)).filteredOn(e -> e.getAction() == AuditAction.OVERDUE).hasSize(1);
    }
}
