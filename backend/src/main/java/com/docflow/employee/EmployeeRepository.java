package com.docflow.employee;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    Optional<Employee> findByLogin(String login);

    List<Employee> findAllByOrderByFullName();

    List<Employee> findByRole(Role role);

    List<Employee> findByIdIn(Collection<Long> ids);
}
