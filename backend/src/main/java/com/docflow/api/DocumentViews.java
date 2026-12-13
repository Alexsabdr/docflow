package com.docflow.api;

import com.docflow.api.Views.ActiveStage;
import com.docflow.api.Views.ApprovalView;
import com.docflow.api.Views.AttachmentView;
import com.docflow.api.Views.Details;
import com.docflow.api.Views.Permissions;
import com.docflow.api.Views.Person;
import com.docflow.api.Views.RevisionView;
import com.docflow.api.Views.Round;
import com.docflow.api.Views.Stage;
import com.docflow.api.Views.Summary;
import com.docflow.attachment.Attachment;
import com.docflow.document.Approval;
import com.docflow.document.Decision;
import com.docflow.document.Document;
import com.docflow.document.DocumentStatus;
import com.docflow.document.RouteStage;
import com.docflow.employee.Employee;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Component;

/** Maps the aggregate to views. Called inside a read transaction, so lazy collections load in batches. */
@Component
public class DocumentViews {

    private final Clock clock;

    public DocumentViews(Clock clock) {
        this.clock = clock;
    }

    public Summary summary(Document d) {
        Instant now = clock.instant();
        ActiveStage active = d.findActiveStage().map(s -> new ActiveStage(
                s.getPosition(), d.currentStages().size(), s.getDueAt(), s.isOverdue(now),
                s.getApprovals().stream().filter(a -> a.getDecision() == Decision.PENDING)
                        .map(a -> Person.of(a.getApprover())).toList()))
                .orElse(null);
        return new Summary(d.getId(), d.getType(), d.getType().label(), d.getTitle(), d.getStatus(), d.getRevision(),
                d.getRegNumber(), Person.of(d.getAuthor()), d.getUpdatedAt(), active);
    }

    public Details details(Document d, List<Attachment> attachments, Employee viewer) {
        Instant now = clock.instant();
        Map<Integer, List<Stage>> rounds = new TreeMap<>();
        for (RouteStage s : d.getStages()) {
            rounds.computeIfAbsent(s.getRevision(), r -> new java.util.ArrayList<>()).add(stage(s, now));
        }
        boolean author = d.isAuthor(viewer);
        boolean editable = d.getStatus().isEditable();
        boolean decide = d.findActiveStage().stream().flatMap(s -> s.getApprovals().stream())
                .anyMatch(a -> a.getDecision() == Decision.PENDING && a.getApprover().getId().equals(viewer.getId()));
        var can = new Permissions(author && editable, author && editable, author && d.getStatus() == DocumentStatus.IN_REVIEW,
                decide, viewer.isClerk() && d.getStatus() == DocumentStatus.APPROVED);
        return new Details(summary(d), d.getBody(), d.getCreatedAt(), d.getRegisteredAt(), d.getVersion(),
                d.getRevisions().stream().map(RevisionView::of).toList(),
                rounds.entrySet().stream().map(e -> new Round(e.getKey(), e.getValue())).toList(),
                attachments.stream().map(AttachmentView::of).toList(), can);
    }

    private static Stage stage(RouteStage s, Instant now) {
        List<ApprovalView> approvals = s.getApprovals().stream().map(DocumentViews::approval).toList();
        return new Stage(s.getPosition(), s.getMode(), s.getStatus(), s.getStartedAt(), s.getDueAt(), s.getCompletedAt(),
                s.isOverdue(now), approvals);
    }

    private static ApprovalView approval(Approval a) {
        return new ApprovalView(Person.of(a.getApprover()), a.getDecision(), a.getComment(), a.getDecidedAt());
    }
}
