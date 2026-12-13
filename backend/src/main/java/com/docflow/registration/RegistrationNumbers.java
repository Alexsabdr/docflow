package com.docflow.registration;

import com.docflow.document.DocumentType;
import java.time.Instant;
import java.time.ZoneId;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Journal numbers like ДГ-2026/0042: per type, restarting every year, without gaps or repeats.
 * A database sequence would leave gaps after rollbacks, which registry offices do not accept,
 * so the counter row is locked until the registering transaction commits.
 */
@Component
public class RegistrationNumbers {

    private static final ZoneId OFFICE_ZONE = ZoneId.of("Europe/Moscow");

    private final RegistrationCounterRepository counters;
    private final TransactionTemplate newTransaction;

    public RegistrationNumbers(RegistrationCounterRepository counters, PlatformTransactionManager txManager) {
        this.counters = counters;
        this.newTransaction = new TransactionTemplate(txManager);
        this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public String next(DocumentType type, Instant now) {
        int year = now.atZone(OFFICE_ZONE).getYear();
        var key = new RegistrationCounter.Key(type, year);
        RegistrationCounter counter = counters.findForUpdate(key).orElseGet(() -> {
            createIfMissing(key);
            return counters.findForUpdate(key).orElseThrow();
        });
        return format(type, year, counter.next());
    }

    public static String format(DocumentType type, int year, int number) {
        return "%s-%d/%04d".formatted(type.prefix(), year, number);
    }

    /** The first number of a year: two clerks may race to create the row, the primary key lets one win. */
    private void createIfMissing(RegistrationCounter.Key key) {
        try {
            newTransaction.executeWithoutResult(s -> {
                if (counters.findById(key).isEmpty()) counters.saveAndFlush(new RegistrationCounter(key));
            });
        } catch (DataIntegrityViolationException alreadyCreated) {
            // the other transaction created it; we simply lock it next
        }
    }
}
