package com.docflow;

import com.docflow.employee.Employee;
import com.docflow.employee.EmployeeRepository;
import com.docflow.employee.Role;
import com.docflow.security.TokenService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** One Spring context for all integration tests; each test creates its own people so tests do not interfere. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public abstract class IntegrationTest {

    @Autowired protected MockMvc mvc;
    @Autowired protected ObjectMapper json;
    @Autowired protected EmployeeRepository employees;
    @Autowired protected TokenService tokens;

    protected Employee person(String fullName, Role role) {
        String login = "u-" + UUID.randomUUID().toString().substring(0, 8);
        return employees.save(new Employee(login, "{noop}x", fullName, "Специалист", "Отдел", role, Instant.now()));
    }

    protected Employee person(String fullName) {
        return person(fullName, Role.EMPLOYEE);
    }

    protected String bearer(Employee e) {
        return "Bearer " + tokens.issue(e).token();
    }

    protected JsonNode body(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }
}
