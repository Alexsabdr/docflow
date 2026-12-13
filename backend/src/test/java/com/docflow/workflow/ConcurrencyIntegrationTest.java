package com.docflow.workflow;

import static org.assertj.core.api.Assertions.assertThat;

import com.docflow.IntegrationTest;
import com.docflow.document.DocumentRepository;
import com.docflow.document.DocumentStatus;
import com.docflow.document.DocumentType;
import com.docflow.document.StageMode;
import com.docflow.employee.Employee;
import com.docflow.employee.Role;
import com.docflow.workflow.RouteRequest.StageRequest;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

class ConcurrencyIntegrationTest extends IntegrationTest {

    @Autowired DocumentService service;
    @Autowired DocumentRepository documents;
    @Autowired TransactionTemplate tx;

    private <T> List<Future<T>> together(List<Callable<T>> tasks) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(tasks.size());
        CountDownLatch start = new CountDownLatch(1);
        List<Future<T>> futures = new ArrayList<>();
        for (Callable<T> task : tasks) {
            futures.add(pool.submit(() -> {
                start.await();
                return task.call();
            }));
        }
        start.countDown();
        pool.shutdown();
        return futures;
    }

    @Test
    void parallelApproversDecidingAtOnceMoveTheRouteOnExactlyOnce() throws Exception {
        Employee author = person("Автор Гонок Иванович");
        List<Employee> approvers = List.of(person("Первый А. А."), person("Второй Б. Б."), person("Третий В. В."));
        Employee director = person("Директор Г. Г.");
        long id = service.create(author.getId(), DocumentType.CONTRACT, "Гонка", "Текст");
        service.submit(author.getId(), id, new RouteRequest(List.of(
                new StageRequest(StageMode.ALL, approvers.stream().map(Employee::getId).toList()),
                new StageRequest(StageMode.ALL, List.of(director.getId())))));

        List<Callable<Boolean>> decisions = approvers.stream().<Callable<Boolean>>map(a -> () -> {
            service.approve(a.getId(), id, null);
            return true;
        }).toList();
        for (Future<Boolean> f : together(decisions)) assertThat(f.get()).isTrue();

        tx.executeWithoutResult(s -> {
            var doc = documents.findById(id).orElseThrow();
            assertThat(doc.findActiveStage().orElseThrow().getPosition()).isEqualTo(2);
            assertThat(doc.currentStages().get(1).getApprovals()).hasSize(1);
        });
    }

    @Test
    void registrationNumbersHaveNoGapsOrRepeatsUnderLoad() throws Exception {
        Employee author = person("Автор Номеров Петрович");
        Employee approver = person("Согласующий Номеров Петрович");
        Employee clerk = person("Делопроизводитель Номерова Нина", Role.CLERK);
        List<Long> ids = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            long id = service.create(author.getId(), DocumentType.INVOICE, "Счёт " + i, "Текст");
            service.submit(author.getId(), id, new RouteRequest(List.of(new StageRequest(StageMode.ALL, List.of(approver.getId())))));
            service.approve(approver.getId(), id, null);
            ids.add(id);
        }

        List<Callable<String>> registrations = ids.stream().<Callable<String>>map(id -> () -> service.register(clerk.getId(), id)).toList();
        Set<Integer> numbers = new HashSet<>();
        for (Future<String> f : together(registrations)) numbers.add(Integer.parseInt(f.get().substring(f.get().indexOf('/') + 1)));

        assertThat(numbers).hasSize(8);
        assertThat(numbers.stream().mapToInt(Integer::intValue).max().orElseThrow()
                - numbers.stream().mapToInt(Integer::intValue).min().orElseThrow()).isEqualTo(7);
        assertThat(ids).allSatisfy(id -> assertThat(documents.findById(id).orElseThrow().getStatus())
                .isEqualTo(DocumentStatus.REGISTERED));
    }
}
