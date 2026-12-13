package com.docflow.demo;

import com.docflow.document.DocumentType;
import com.docflow.document.StageMode;
import com.docflow.employee.Employee;
import com.docflow.employee.EmployeeRepository;
import com.docflow.employee.Role;
import com.docflow.workflow.DocumentService;
import com.docflow.workflow.RouteRequest;
import com.docflow.workflow.RouteRequest.StageRequest;
import com.docflow.workflow.RouteTemplates;
import com.docflow.workflow.RouteTemplates.StoredStage;
import java.time.Clock;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * A small company to click through: seven people and documents in every state.
 * Everything goes through the real services, so the demo data obeys the same rules as user actions.
 * All names, companies and requisites are invented.
 */
@Component
@ConditionalOnProperty(name = "docflow.demo-data", havingValue = "true")
public class DemoData implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DemoData.class);

    private final EmployeeRepository employees;
    private final PasswordEncoder passwords;
    private final DocumentService documents;
    private final RouteTemplates templates;
    private final Clock clock;
    private final Map<String, Long> ids = new HashMap<>();

    public DemoData(EmployeeRepository employees, PasswordEncoder passwords, DocumentService documents,
                    RouteTemplates templates, Clock clock) {
        this.employees = employees;
        this.passwords = passwords;
        this.documents = documents;
        this.templates = templates;
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (employees.count() > 0) return;
        String hash = passwords.encode("demo");
        person(hash, "ivanov", "Иванов Пётр Сергеевич", "Менеджер по закупкам", "Отдел закупок", Role.EMPLOYEE);
        person(hash, "petrova", "Петрова Анна Викторовна", "Ведущий юрист", "Юридический отдел", Role.EMPLOYEE);
        person(hash, "morozov", "Морозов Денис Алексеевич", "Юрист", "Юридический отдел", Role.EMPLOYEE);
        person(hash, "sidorov", "Сидоров Олег Ильич", "Финансовый контролёр", "Финансовая служба", Role.EMPLOYEE);
        person(hash, "belova", "Белова Ирина Николаевна", "Специалист по безопасности", "Служба безопасности", Role.EMPLOYEE);
        person(hash, "kovaleva", "Ковалёва Мария Андреевна", "Операционный директор", "Дирекция", Role.EMPLOYEE);
        person(hash, "orlova", "Орлова Нина Павловна", "Делопроизводитель", "Канцелярия", Role.CLERK);

        templates.save(DocumentType.CONTRACT, List.of(
                new StoredStage(StageMode.ANY, List.of(id("petrova"), id("morozov"))),
                new StoredStage(StageMode.ALL, List.of(id("sidorov"), id("belova"))),
                new StoredStage(StageMode.ALL, List.of(id("kovaleva")))));
        templates.save(DocumentType.ORDER, List.of(
                new StoredStage(StageMode.ANY, List.of(id("petrova"), id("morozov"))),
                new StoredStage(StageMode.ALL, List.of(id("kovaleva")))));
        templates.save(DocumentType.MEMO, List.of(new StoredStage(StageMode.ALL, List.of(id("kovaleva")))));
        templates.save(DocumentType.INVOICE, List.of(
                new StoredStage(StageMode.ALL, List.of(id("sidorov"))),
                new StoredStage(StageMode.ALL, List.of(id("kovaleva")))));

        long furniture = documents.create(id("ivanov"), DocumentType.CONTRACT, "Договор поставки офисной мебели", DemoTexts.FURNITURE);
        documents.submit(id("ivanov"), furniture, contractRoute());
        documents.approve(id("petrova"), furniture, "Замечаний нет");
        documents.approve(id("sidorov"), furniture, null);

        long laptops = documents.create(id("ivanov"), DocumentType.MEMO, "О закупке ноутбуков для отдела продаж", DemoTexts.LAPTOPS);
        documents.submit(id("ivanov"), laptops, route(stage(StageMode.ALL, "kovaleva")));

        long invoice = documents.create(id("ivanov"), DocumentType.INVOICE, "Счёт № 412 за картриджи", DemoTexts.INVOICE);
        documents.submit(id("ivanov"), invoice, route(stage(StageMode.ALL, "sidorov"), stage(StageMode.ALL, "kovaleva")));
        documents.approve(id("sidorov"), invoice, "Оплата в пределах бюджета");
        documents.approve(id("kovaleva"), invoice, null);

        long lease = documents.create(id("ivanov"), DocumentType.CONTRACT, "Договор аренды склада", DemoTexts.LEASE);
        documents.submit(id("ivanov"), lease, contractRoute());
        documents.reject(id("morozov"), lease, "Нет условия о порядке возврата обеспечительного платежа, добавьте п. 4.3");

        long duty = documents.create(id("kovaleva"), DocumentType.ORDER, "О дежурствах в праздничные дни", DemoTexts.DUTY);
        documents.submit(id("kovaleva"), duty, route(stage(StageMode.ANY, "petrova", "morozov")));
        documents.approve(id("morozov"), duty, null);
        documents.register(id("orlova"), duty);

        documents.create(id("ivanov"), DocumentType.CONTRACT, "Договор с самозанятым дизайнером", DemoTexts.FREELANCER);
        log.info("Demo data created: logins ivanov, petrova, morozov, sidorov, belova, kovaleva, orlova; password 'demo'");
    }

    private RouteRequest contractRoute() {
        return route(stage(StageMode.ANY, "petrova", "morozov"), stage(StageMode.ALL, "sidorov", "belova"),
                stage(StageMode.ALL, "kovaleva"));
    }

    private static RouteRequest route(StageRequest... stages) {
        return new RouteRequest(List.of(stages));
    }

    private StageRequest stage(StageMode mode, String... logins) {
        return new StageRequest(mode, java.util.Arrays.stream(logins).map(this::id).toList());
    }

    private void person(String hash, String login, String name, String position, String department, Role role) {
        Employee e = employees.save(new Employee(login, hash, name, position, department, role, clock.instant()));
        ids.put(login, e.getId());
    }

    private long id(String login) {
        return ids.get(login);
    }
}
