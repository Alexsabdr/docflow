package com.docflow.redaction;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
public class RedactorConfig {

    @Bean
    RedactorClient redactorClient(RestClient.Builder builder, RedactorProperties properties) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.timeout());
        factory.setReadTimeout(properties.timeout());
        return new RedactorClient(builder.baseUrl(properties.url()).requestFactory(factory).build());
    }
}
