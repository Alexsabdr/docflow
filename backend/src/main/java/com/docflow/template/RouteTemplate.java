package com.docflow.template;

import com.docflow.document.DocumentType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** The usual route for a document type, offered to the author as a starting point. Stored as JSON. */
@Entity
@Table(name = "route_templates")
public class RouteTemplate {

    @Id
    @Enumerated(EnumType.STRING)
    @Column(name = "doc_type")
    private DocumentType type;

    @Column(nullable = false)
    private String stages;

    protected RouteTemplate() {}

    public RouteTemplate(DocumentType type, String stages) {
        this.type = type;
        this.stages = stages;
    }

    public DocumentType getType() { return type; }
    public String getStages() { return stages; }
}
