package com.docflow.employee;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

class EmployeeTest {

    @Test
    void shortNameKeepsInitialsTogether() {
        Employee e = new Employee("a", "x", "Петрова Анна Викторовна", "Юрист", "Правовой отдел", Role.EMPLOYEE, Instant.EPOCH);
        assertThat(e.shortName()).isEqualTo("Петрова А. В.");
    }
}
