package com.docflow.registration;

import com.docflow.document.DocumentType;
import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import java.io.Serializable;

@Entity
@Table(name = "registration_counters")
public class RegistrationCounter {

    @Embeddable
    public record Key(
            @Enumerated(EnumType.STRING) @Column(name = "doc_type") DocumentType type,
            @Column(name = "reg_year") int year) implements Serializable {}

    @EmbeddedId
    private Key key;

    @Column(name = "last_value", nullable = false)
    private int lastValue;

    protected RegistrationCounter() {}

    RegistrationCounter(Key key) {
        this.key = key;
    }

    int next() {
        return ++lastValue;
    }
}
