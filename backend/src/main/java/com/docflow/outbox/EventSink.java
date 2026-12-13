package com.docflow.outbox;

/** Where stored events go. Must throw if delivery is not confirmed, so the event is retried. */
public interface EventSink {

    void deliver(OutboxEvent event) throws Exception;
}
