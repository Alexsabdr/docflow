package com.docflow.workflow;

import com.docflow.api.Views.Person;
import com.docflow.api.Views.StageTemplate;
import com.docflow.document.DocumentType;
import com.docflow.document.StageMode;
import com.docflow.employee.Employee;
import com.docflow.employee.EmployeeRepository;
import com.docflow.template.RouteTemplate;
import com.docflow.template.RouteTemplateRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RouteTemplates {

    /** How a template is stored: approver ids, resolved to people when read. */
    public record StoredStage(StageMode mode, List<Long> approverIds) {}

    private final RouteTemplateRepository templates;
    private final EmployeeRepository employees;
    private final ObjectMapper json;

    public RouteTemplates(RouteTemplateRepository templates, EmployeeRepository employees, ObjectMapper json) {
        this.templates = templates;
        this.employees = employees;
        this.json = json;
    }

    /** The author is left out: they cannot approve their own document. Empty stages are dropped. */
    @Transactional(readOnly = true)
    public List<StageTemplate> forType(DocumentType type, long authorId) {
        List<StoredStage> stages = templates.findById(type).map(this::parse).orElse(List.of());
        Map<Long, Employee> people = employees.findByIdIn(stages.stream().flatMap(s -> s.approverIds().stream()).toList())
                .stream().collect(Collectors.toMap(Employee::getId, Function.identity()));
        return stages.stream()
                .map(s -> new StageTemplate(s.mode(), s.approverIds().stream()
                        .filter(id -> id != authorId && people.containsKey(id)).map(id -> Person.of(people.get(id))).toList()))
                .filter(s -> !s.approvers().isEmpty())
                .toList();
    }

    @Transactional
    public void save(DocumentType type, List<StoredStage> stages) {
        try {
            templates.save(new RouteTemplate(type, json.writeValueAsString(stages)));
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException(e);
        }
    }

    private List<StoredStage> parse(RouteTemplate template) {
        try {
            return json.readValue(template.getStages(), new TypeReference<>() {});
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Broken route template for " + template.getType(), e);
        }
    }
}
