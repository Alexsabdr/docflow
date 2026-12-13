package com.docflow.workflow;

import com.docflow.document.DocumentRepository;
import java.time.Clock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Reminds approvers and the author once when a stage misses its deadline. */
@Component
public class DeadlineWatcher {

    private static final Logger log = LoggerFactory.getLogger(DeadlineWatcher.class);

    private final DocumentRepository documents;
    private final DocumentService service;
    private final Clock clock;

    public DeadlineWatcher(DocumentRepository documents, DocumentService service, Clock clock) {
        this.documents = documents;
        this.service = service;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${docflow.workflow.overdue-check-interval}", initialDelayString = "PT30S")
    public void check() {
        checkOnce();
    }

    public int checkOnce() {
        int reminded = 0;
        for (Long id : documents.findWithOverdueStages(clock.instant())) {
            try {
                service.remindIfOverdue(id);
                reminded++;
            } catch (RuntimeException e) {
                log.warn("Overdue reminder for document {} failed: {}", id, e.getMessage());
            }
        }
        return reminded;
    }
}
