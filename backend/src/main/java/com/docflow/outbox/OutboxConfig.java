package com.docflow.outbox;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConditionalOnProperty(name = "docflow.outbox.enabled", havingValue = "true")
public class OutboxConfig {

    /** Declared by the producer, so the exchange exists even before any consumer starts. */
    @Bean
    TopicExchange eventsExchange(OutboxProperties properties) {
        return new TopicExchange(properties.exchange(), true, false);
    }

    @Bean
    EventSink rabbitEventSink(RabbitTemplate rabbit, OutboxProperties properties) {
        return new RabbitEventSink(rabbit, properties.exchange());
    }
}
