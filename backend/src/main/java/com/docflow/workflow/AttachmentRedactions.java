package com.docflow.workflow;

import com.docflow.attachment.AttachmentRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class AttachmentRedactions {

    private final AttachmentRepository attachments;

    public AttachmentRedactions(AttachmentRepository attachments) {
        this.attachments = attachments;
    }

    @Transactional
    public void store(long attachmentId, byte[] content, int count) {
        attachments.findById(attachmentId).ifPresent(a -> a.redacted(content, count));
    }
}
