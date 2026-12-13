package com.docflow.document;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.docflow.employee.Employee;
import com.docflow.employee.Role;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class DocumentTest {

    private static final Duration SLA = Duration.ofHours(24);
    private static final Instant T0 = Instant.parse("2026-12-01T09:00:00Z");

    private long nextId = 1;
    private final Employee author = employee("Иванов Пётр Сергеевич", Role.EMPLOYEE);
    private final Employee lawyer = employee("Петрова Анна Викторовна", Role.EMPLOYEE);
    private final Employee finance = employee("Сидоров Олег Ильич", Role.EMPLOYEE);
    private final Employee director = employee("Ковалёва Мария Андреевна", Role.EMPLOYEE);
    private final Employee clerk = employee("Орлова Нина Павловна", Role.CLERK);

    private Employee employee(String name, Role role) {
        Employee e = new Employee("u" + nextId, "x", name, "Специалист", "Отдел", role, T0);
        ReflectionTestUtils.setField(e, "id", nextId++);
        return e;
    }

    private Document contract() {
        return new Document(DocumentType.CONTRACT, "Договор поставки", "Текст", author, T0);
    }

    /** Lawyer and finance in parallel, then the director. */
    private List<StagePlan> route() {
        return List.of(new StagePlan(StageMode.ALL, List.of(lawyer, finance)), new StagePlan(StageMode.ALL, List.of(director)));
    }

    @Test
    void submitFreezesRevisionAndStartsFirstStage() {
        Document doc = contract();
        List<WorkflowEvent> events = doc.submit(route(), author, SLA, T0);

        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.IN_REVIEW);
        assertThat(doc.getRevision()).isEqualTo(1);
        assertThat(doc.getRevisions()).singleElement().extracting(Revision::getBody).isEqualTo("Текст");
        RouteStage first = doc.findActiveStage().orElseThrow();
        assertThat(first.getPosition()).isEqualTo(1);
        assertThat(first.getDueAt()).isEqualTo(T0.plus(SLA));
        assertThat(events).singleElement().satisfies(e -> {
            assertThat(e.type()).isEqualTo(WorkflowEvent.Type.SUBMITTED);
            assertThat(e.recipients()).containsExactly(lawyer.getId(), finance.getId());
        });
    }

    @Test
    void parallelStageWaitsForEveryoneInAllMode() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);

        List<WorkflowEvent> afterLawyer = doc.approve(lawyer, null, SLA, T0.plusSeconds(60));
        assertThat(afterLawyer).extracting(WorkflowEvent::type).containsExactly(WorkflowEvent.Type.VISA_GIVEN);
        assertThat(doc.findActiveStage().orElseThrow().getPosition()).isEqualTo(1);

        List<WorkflowEvent> afterFinance = doc.approve(finance, "Бюджет есть", SLA, T0.plusSeconds(120));
        assertThat(afterFinance).extracting(WorkflowEvent::type)
                .containsExactly(WorkflowEvent.Type.VISA_GIVEN, WorkflowEvent.Type.STAGE_STARTED);
        assertThat(afterFinance.get(1).recipients()).containsExactly(director.getId());
        assertThat(doc.findActiveStage().orElseThrow().getPosition()).isEqualTo(2);
    }

    @Test
    void anyModeStageIsDoneAfterFirstApprovalAndSkipsTheRest() {
        Document doc = contract();
        doc.submit(List.of(new StagePlan(StageMode.ANY, List.of(lawyer, finance))), author, SLA, T0);

        List<WorkflowEvent> events = doc.approve(finance, null, SLA, T0);

        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.APPROVED);
        assertThat(events).extracting(WorkflowEvent::type).contains(WorkflowEvent.Type.APPROVED);
        assertThat(doc.currentStages().getFirst().getApprovals())
                .extracting(Approval::getDecision).containsExactly(Decision.SKIPPED, Decision.APPROVED);
    }

    @Test
    void lastApprovalApprovesTheDocument() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);
        doc.approve(lawyer, null, SLA, T0);
        doc.approve(finance, null, SLA, T0);
        doc.approve(director, null, SLA, T0);

        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.APPROVED);
        assertThat(doc.findActiveStage()).isEmpty();
    }

    @Test
    void approverOfALaterStageMustWait() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);

        assertThatThrownBy(() -> doc.approve(director, null, SLA, T0))
                .isInstanceOf(WorkflowException.class).hasMessageContaining("другие участники");
    }

    @Test
    void outsiderCannotDecide() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);

        assertThatThrownBy(() -> doc.approve(clerk, null, SLA, T0)).isInstanceOf(ForbiddenActionException.class);
    }

    @Test
    void approverCannotDecideTwice() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);
        doc.approve(lawyer, null, SLA, T0);

        assertThatThrownBy(() -> doc.approve(lawyer, null, SLA, T0)).isInstanceOf(WorkflowException.class);
    }

    @Test
    void rejectionNeedsReasonAndStopsTheRoute() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);

        assertThatThrownBy(() -> doc.reject(lawyer, "  ", T0)).isInstanceOf(WorkflowException.class);

        List<WorkflowEvent> events = doc.reject(lawyer, "Нет пункта об ответственности", T0);
        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.REJECTED);
        assertThat(doc.currentStages()).extracting(RouteStage::getStatus)
                .containsOnly(StageStatus.CANCELLED);
        assertThat(events).singleElement().satisfies(e -> {
            assertThat(e.recipients()).containsExactly(author.getId());
            assertThat(e.comment()).isEqualTo("Нет пункта об ответственности");
        });
    }

    @Test
    void resubmissionAfterRejectionStartsANewRevisionAndRoute() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);
        doc.reject(lawyer, "Поправьте сроки", T0);
        doc.edit(DocumentType.CONTRACT, "Договор поставки", "Исправленный текст", author, T0);

        doc.submit(route(), author, SLA, T0.plusSeconds(3600));

        assertThat(doc.getRevision()).isEqualTo(2);
        assertThat(doc.getRevisions()).extracting(Revision::getBody).containsExactly("Текст", "Исправленный текст");
        assertThat(doc.currentStages()).hasSize(2).allMatch(s -> s.getRevision() == 2);
        assertThat(doc.getStages()).hasSize(4);
    }

    @Test
    void documentUnderReviewCannotBeEdited() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);

        assertThatThrownBy(() -> doc.edit(DocumentType.CONTRACT, "x", "y", author, T0))
                .isInstanceOf(WorkflowException.class);
    }

    @Test
    void onlyAuthorEditsAndSubmits() {
        Document doc = contract();
        assertThatThrownBy(() -> doc.edit(DocumentType.MEMO, "x", "y", lawyer, T0))
                .isInstanceOf(ForbiddenActionException.class);
        assertThatThrownBy(() -> doc.submit(route(), lawyer, SLA, T0)).isInstanceOf(ForbiddenActionException.class);
    }

    @Test
    void routeIsValidated() {
        Document doc = contract();
        assertThatThrownBy(() -> doc.submit(List.of(), author, SLA, T0)).isInstanceOf(InvalidRouteException.class);
        assertThatThrownBy(() -> doc.submit(List.of(new StagePlan(StageMode.ALL, List.of())), author, SLA, T0))
                .hasMessageContaining("пустой этап");
        assertThatThrownBy(() -> doc.submit(List.of(new StagePlan(StageMode.ALL, List.of(author))), author, SLA, T0))
                .hasMessageContaining("Автор");
        assertThatThrownBy(() -> doc.submit(List.of(
                new StagePlan(StageMode.ALL, List.of(lawyer)), new StagePlan(StageMode.ALL, List.of(lawyer))), author, SLA, T0))
                .hasMessageContaining("дважды");
    }

    @Test
    void recallReturnsDraftAndTellsWaitingApprovers() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);
        doc.approve(lawyer, null, SLA, T0);

        List<WorkflowEvent> events = doc.recall(author, T0);

        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.DRAFT);
        assertThat(events.getFirst().recipients()).containsExactly(finance.getId());
    }

    @Test
    void onlyClerkRegistersApprovedDocuments() {
        Document doc = contract();
        doc.submit(List.of(new StagePlan(StageMode.ALL, List.of(lawyer))), author, SLA, T0);
        assertThatThrownBy(() -> doc.register("ДГ-2026/0001", clerk, T0)).isInstanceOf(WorkflowException.class);
        doc.approve(lawyer, null, SLA, T0);
        assertThatThrownBy(() -> doc.register("ДГ-2026/0001", lawyer, T0)).isInstanceOf(ForbiddenActionException.class);

        List<WorkflowEvent> events = doc.register("ДГ-2026/0001", clerk, T0);

        assertThat(doc.getStatus()).isEqualTo(DocumentStatus.REGISTERED);
        assertThat(doc.getRegNumber()).isEqualTo("ДГ-2026/0001");
        assertThat(events.getFirst().recipients()).containsExactlyInAnyOrder(author.getId(), lawyer.getId());
    }

    @Test
    void overdueReminderIsSentOncePerStage() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);

        assertThat(doc.overdue(T0.plus(Duration.ofHours(23)))).isEmpty();
        assertThat(doc.overdue(T0.plus(Duration.ofHours(25)))).hasValueSatisfying(e ->
                assertThat(e.recipients()).containsExactly(lawyer.getId(), finance.getId(), author.getId()));
        assertThat(doc.overdue(T0.plus(Duration.ofHours(26)))).isEmpty();
    }

    @Test
    void visibility() {
        Document doc = contract();
        doc.submit(route(), author, SLA, T0);
        Employee stranger = employee("Чужой Человек Иванович", Role.EMPLOYEE);

        assertThat(doc.isVisibleTo(author)).isTrue();
        assertThat(doc.isVisibleTo(director)).isTrue();
        assertThat(doc.isVisibleTo(clerk)).isTrue();
        assertThat(doc.isVisibleTo(stranger)).isFalse();
    }
}
