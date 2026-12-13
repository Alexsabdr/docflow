package com.docflow.outbox;

import java.time.Clock;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Delivers stored events at least once. The HTTP call happens outside any database transaction,
 * so a slow broker never keeps rows locked. Running several instances would need
 * FOR UPDATE SKIP LOCKED on the selection; one relay is enough for this project.
 */
@Component
@ConditionalOnProperty(name = "docflow.outbox.enabled", havingValue = "true")
public class OutboxRelay {

    private static final Logger log = LoggerFactory.getLogger(OutboxRelay.class);

    private final OutboxRepository events;
    private final EventSink sink;
    private final OutboxProperties properties;
    private final TransactionTemplate tx;
    private final Clock clock;

    public OutboxRelay(
            OutboxRepository events, EventSink sink, OutboxProperties properties, TransactionTemplate tx, Clock clock) {
        this.events = events;
        this.sink = sink;
        this.properties = properties;
        this.tx = tx;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${docflow.outbox.poll-interval}")
    public void relay() {
        relayOnce();
    }

    /** @return how many events were delivered in this pass */
    public int relayOnce() {
        List<OutboxEvent> due = events.due(
                clock.instant(), properties.maxAttempts(), PageRequest.of(0, properties.batchSize()));
        int delivered = 0;
        for (OutboxEvent event : due) {
            try {
                sink.deliver(event);
                tx.executeWithoutResult(s -> events.findById(event.getId()).ifPresent(e -> e.published(clock.instant())));
                delivered++;
            } catch (Exception e) {
                log.warn("Event {} not delivered (attempt {}): {}", event.getId(), event.getAttempts() + 1, e.getMessage());
                tx.executeWithoutResult(s -> events.findById(event.getId())
                        .ifPresent(stored -> stored.failed(String.valueOf(e.getMessage()), clock.instant())));
            }
        }
        return delivered;
    }
}
