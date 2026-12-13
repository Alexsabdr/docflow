package com.docflow.outbox;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

/**
 * Publishes to a topic exchange and waits for the broker's confirm: an event is marked published
 * only when RabbitMQ has taken responsibility for it. The outbox id travels as message id,
 * so consumers can drop the duplicates that at-least-once delivery produces.
 */
public class RabbitEventSink implements EventSink {

    private static final Duration CONFIRM_TIMEOUT = Duration.ofSeconds(5);

    private final RabbitTemplate rabbit;
    private final String exchange;

    public RabbitEventSink(RabbitTemplate rabbit, String exchange) {
        this.rabbit = rabbit;
        this.exchange = exchange;
    }

    @Override
    public void deliver(OutboxEvent event) {
        MessageProperties props = new MessageProperties();
        props.setContentType(MessageProperties.CONTENT_TYPE_JSON);
        props.setContentEncoding(StandardCharsets.UTF_8.name());
        props.setMessageId("docflow-" + event.getId());
        props.setType(event.getType());
        props.setDeliveryMode(MessageDeliveryMode.PERSISTENT);
        Message message = new Message(event.getPayload().getBytes(StandardCharsets.UTF_8), props);
        rabbit.invoke(ops -> {
            ops.send(exchange, event.getType(), message);
            ops.waitForConfirmsOrDie(CONFIRM_TIMEOUT.toMillis());
            return null;
        });
    }
}
