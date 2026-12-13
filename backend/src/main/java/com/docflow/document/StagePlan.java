package com.docflow.document;

import com.docflow.employee.Employee;
import java.util.List;

/** A stage as the author draws it in the route editor. */
public record StagePlan(StageMode mode, List<Employee> approvers) {}
