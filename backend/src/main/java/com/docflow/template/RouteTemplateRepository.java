package com.docflow.template;

import com.docflow.document.DocumentType;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RouteTemplateRepository extends JpaRepository<RouteTemplate, DocumentType> {}
