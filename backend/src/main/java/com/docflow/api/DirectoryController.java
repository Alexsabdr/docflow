package com.docflow.api;

import com.docflow.api.Views.Person;
import com.docflow.api.Views.StageTemplate;
import com.docflow.document.DocumentType;
import com.docflow.employee.EmployeeRepository;
import com.docflow.security.CurrentUser;
import com.docflow.workflow.RouteTemplates;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** People and usual routes, for the route editor. */
@RestController
@RequestMapping("/api")
public class DirectoryController {

    private final EmployeeRepository employees;
    private final RouteTemplates templates;

    public DirectoryController(EmployeeRepository employees, RouteTemplates templates) {
        this.employees = employees;
        this.templates = templates;
    }

    @GetMapping("/employees")
    @Transactional(readOnly = true)
    public List<Person> employees() {
        return employees.findAllByOrderByFullName().stream().map(Person::of).toList();
    }

    @GetMapping("/route-templates/{type}")
    public List<StageTemplate> template(@PathVariable DocumentType type, @AuthenticationPrincipal Jwt jwt) {
        return templates.forType(type, CurrentUser.id(jwt));
    }
}
