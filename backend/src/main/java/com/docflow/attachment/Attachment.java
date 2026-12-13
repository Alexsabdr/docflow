package com.docflow.attachment;

import com.docflow.employee.Employee;
import jakarta.persistence.Basic;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * A PDF attached to a document together with its copy without personal data, the one that may be sent outside.
 * Files are small (10 MB limit) and kept in the database for simplicity; object storage would be the next step.
 */
@Entity
@Table(name = "attachments")
public class Attachment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Column(name = "file_name", nullable = false)
    private String fileName;

    @Column(name = "content_type", nullable = false)
    private String contentType;

    @Column(name = "size_bytes", nullable = false)
    private long size;

    @Basic(fetch = FetchType.LAZY)
    @Column(nullable = false)
    private byte[] data;

    @Basic(fetch = FetchType.LAZY)
    private byte[] redacted;

    @Enumerated(EnumType.STRING)
    @Column(name = "redaction_status", nullable = false)
    private RedactionStatus redactionStatus = RedactionStatus.FAILED;

    @Column(nullable = false)
    private int redactions;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "uploaded_by")
    private Employee uploadedBy;

    @Column(name = "uploaded_at", nullable = false)
    private Instant uploadedAt;

    protected Attachment() {}

    public Attachment(Long documentId, String fileName, byte[] data, Employee uploadedBy, Instant uploadedAt) {
        this.documentId = documentId;
        this.fileName = fileName;
        this.contentType = "application/pdf";
        this.size = data.length;
        this.data = data;
        this.uploadedBy = uploadedBy;
        this.uploadedAt = uploadedAt;
    }

    public void redacted(byte[] content, int count) {
        this.redacted = content;
        this.redactions = count;
        this.redactionStatus = RedactionStatus.DONE;
    }

    public Long getId() { return id; }
    public Long getDocumentId() { return documentId; }
    public String getFileName() { return fileName; }
    public String getContentType() { return contentType; }
    public long getSize() { return size; }
    public byte[] getData() { return data; }
    public byte[] getRedacted() { return redacted; }
    public RedactionStatus getRedactionStatus() { return redactionStatus; }
    public int getRedactions() { return redactions; }
    public Employee getUploadedBy() { return uploadedBy; }
    public Instant getUploadedAt() { return uploadedAt; }
}
