package com.docflow.outbox;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Must be called inside the business transaction: the event is stored only if the change is committed,
 * and the change is never committed without its event.
 */
@Component
public class OutboxWriter {

    private final OutboxRepository events;
    private final ObjectMapper json;
    private final Clock clock;

    public OutboxWriter(OutboxRepository events, ObjectMapper json, Clock clock) {
        this.events = events;
        this.json = json;
        this.clock = clock;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void write(String aggregateId, String type, Object payload) {
        try {
            events.save(new OutboxEvent(aggregateId, type, json.writeValueAsString(payload), clock.instant()));
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException("Event payload is not serializable: " + type, e);
        }
    }
}
