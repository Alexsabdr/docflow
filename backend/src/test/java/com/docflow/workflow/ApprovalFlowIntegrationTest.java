package com.docflow.workflow;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.docflow.IntegrationTest;
import com.docflow.employee.Employee;
import com.docflow.employee.Role;
import com.docflow.outbox.OutboxRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

class ApprovalFlowIntegrationTest extends IntegrationTest {

    @Autowired OutboxRepository outbox;

    private long create(Employee author, String title) throws Exception {
        var result = mvc.perform(post("/api/documents").header("Authorization", bearer(author))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(Map.of("type", "CONTRACT", "title", title, "body", "Текст договора"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.summary.status").value("DRAFT"))
                .andExpect(jsonPath("$.can.submit").value(true))
                .andReturn();
        return body(result).at("/summary/id").asLong();
    }

    private void submit(Employee author, long id, Object stages) throws Exception {
        mvc.perform(post("/api/documents/{id}/submit", id).header("Authorization", bearer(author))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("stages", stages))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.status").value("IN_REVIEW"));
    }

    private org.springframework.test.web.servlet.ResultActions decide(Employee who, long id, String action, String comment)
            throws Exception {
        return mvc.perform(post("/api/documents/{id}/" + action, id).header("Authorization", bearer(who))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("comment", comment))));
    }

    @Test
    void documentGoesThroughParallelStageToRegistration() throws Exception {
        Employee author = person("Автор Иван Иванович");
        Employee lawyer = person("Юристова Анна Петровна");
        Employee finance = person("Финансов Олег Олегович");
        Employee clerk = person("Канцелярская Нина Павловна", Role.CLERK);
        long id = create(author, "Договор поставки");
        long eventsBefore = outbox.count();

        submit(author, id, java.util.List.of(
                Map.of("mode", "ALL", "approverIds", java.util.List.of(lawyer.getId(), finance.getId()))));

        mvc.perform(get("/api/documents").param("box", "INBOX").header("Authorization", bearer(lawyer)))
                .andExpect(jsonPath("$.items[0].id").value(id))
                .andExpect(jsonPath("$.items[0].activeStage.waitingFor.length()").value(2));

        decide(lawyer, id, "approve", "ok").andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.status").value("IN_REVIEW"));
        decide(finance, id, "approve", "").andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.status").value("APPROVED"))
                .andExpect(jsonPath("$.rounds[0].stages[0].status").value("DONE"));

        mvc.perform(post("/api/registry/documents/{id}/register", id).header("Authorization", bearer(clerk)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.status").value("REGISTERED"))
                .andExpect(jsonPath("$.summary.regNumber").value(org.hamcrest.Matchers.matchesPattern("ДГ-\\d{4}/\\d{4}")));

        JsonNode history = body(mvc.perform(get("/api/documents/{id}/history", id).header("Authorization", bearer(author)))
                .andReturn());
        assertThat(history.findValuesAsText("action")).containsExactly(
                "CREATED", "SUBMITTED", "VISA_GIVEN", "VISA_GIVEN", "APPROVED", "REGISTERED");
        // submitted, two visas, approved, registered: each with someone to tell
        assertThat(outbox.count() - eventsBefore).isEqualTo(5);
    }

    @Test
    void rejectedDocumentCanBeFixedAndSentAgain() throws Exception {
        Employee author = person("Автор Пётр Петрович");
        Employee lawyer = person("Строгая Мария Ивановна");
        long id = create(author, "Договор аренды");
        var route = java.util.List.of(Map.of("mode", "ANY", "approverIds", java.util.List.of(lawyer.getId())));
        submit(author, id, route);

        decide(lawyer, id, "reject", " ").andExpect(status().isConflict());
        decide(lawyer, id, "reject", "Нет пункта о залоге").andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.status").value("REJECTED"))
                .andExpect(jsonPath("$.can.edit").value(false));

        JsonNode doc = body(mvc.perform(get("/api/documents/{id}", id).header("Authorization", bearer(author))).andReturn());
        assertThat(doc.at("/can/edit").asBoolean()).isTrue();
        mvc.perform(put("/api/documents/{id}", id).header("Authorization", bearer(author))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of(
                                "version", doc.at("/version").asLong(), "type", "CONTRACT", "title", "Договор аренды",
                                "body", "Текст с пунктом о залоге"))))
                .andExpect(status().isOk());
        submit(author, id, route);

        mvc.perform(get("/api/documents/{id}", id).header("Authorization", bearer(lawyer)))
                .andExpect(jsonPath("$.revisions.length()").value(2))
                .andExpect(jsonPath("$.rounds.length()").value(2))
                .andExpect(jsonPath("$.rounds[0].stages[0].approvals[0].decision").value("REJECTED"))
                .andExpect(jsonPath("$.can.decide").value(true));
    }

    @Test
    void staleEditIsRefused() throws Exception {
        Employee author = person("Автор Сергей Сергеевич");
        long id = create(author, "Приказ");
        JsonNode doc = body(mvc.perform(get("/api/documents/{id}", id).header("Authorization", bearer(author))).andReturn());
        long version = doc.at("/version").asLong();
        var edit = Map.of("version", version, "type", "ORDER", "title", "Приказ", "body", "Первая правка");
        mvc.perform(put("/api/documents/{id}", id).header("Authorization", bearer(author))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(edit))).andExpect(status().isOk());

        mvc.perform(put("/api/documents/{id}", id).header("Authorization", bearer(author))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(edit)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("https://docflow.local/problems/concurrent-change"));
    }

    @Test
    void outsidersDoNotSeeTheDocumentAndEmployeesCannotUseTheRegistry() throws Exception {
        Employee author = person("Автор Анна Андреевна");
        Employee stranger = person("Посторонний Павел Павлович");
        long id = create(author, "Служебная записка");

        mvc.perform(get("/api/documents/{id}", id).header("Authorization", bearer(stranger)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/registry/documents").header("Authorization", bearer(stranger)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/documents/{id}", id)).andExpect(status().isUnauthorized());
    }

    @Test
    void routeWithTheAuthorIsRefused() throws Exception {
        Employee author = person("Автор Борис Борисович");
        long id = create(author, "Счёт");
        mvc.perform(post("/api/documents/{id}/submit", id).header("Authorization", bearer(author))
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(Map.of("stages",
                                java.util.List.of(Map.of("mode", "ALL", "approverIds", java.util.List.of(author.getId())))))))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("https://docflow.local/problems/invalid-route"));
    }
}
