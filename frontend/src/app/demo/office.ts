import type { Details, DocumentType, HistoryEntry, Person, RouteStageInput, Summary } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { shortName, type DDocument, type DEmployee, type DStage, type OfficeState } from './state';
import { notificationText } from './texts';
import * as wf from './workflow';

const TYPE_LABEL: Record<DocumentType, string> = {
  CONTRACT: 'Договор',
  ORDER: 'Приказ',
  MEMO: 'Служебная записка',
  INVOICE: 'Счёт на оплату',
};

const SYSTEM_STEPS = new Set<wf.EventType>(['STAGE_STARTED', 'APPROVED', 'OVERDUE']);
const iso = (t: number | null) => (t == null ? null : new Date(t).toISOString());

/** The service layer of the demo: access checks, audit log and notifications around the workflow rules. */
export class OfficeCore {
  constructor(readonly state: OfficeState) {}

  employee(id: number): DEmployee {
    const e = this.state.employees.find((x) => x.id === id);
    if (!e) throw new ApiError(401, 'unauthorized', 'Сессия истекла, войдите снова');
    return e;
  }

  person(id: number): Person {
    const e = this.employee(id);
    return {
      id: e.id,
      name: shortName(e.fullName),
      fullName: e.fullName,
      position: e.position,
      department: e.department,
    };
  }

  visible(id: number, user: DEmployee): DDocument {
    const doc = this.state.documents.find((d) => d.id === id);
    if (!doc || !wf.isVisibleTo(doc, user)) throw new ApiError(404, 'not-found', `Документ ${id} не найден`);
    return doc;
  }

  create(userId: number, type: DocumentType, title: string, body: string, now: number): DDocument {
    const doc: DDocument = {
      id: ++this.state.seq.document,
      type,
      title: title.trim(),
      body,
      authorId: userId,
      status: 'DRAFT',
      revision: 0,
      regNumber: null,
      registeredAt: null,
      createdAt: now,
      updatedAt: now,
      version: 0,
      revisions: [],
      stages: [],
    };
    this.state.documents.push(doc);
    this.note(doc, userId, 'CREATED', null, now);
    return doc;
  }

  edit(userId: number, id: number, version: number, type: DocumentType, title: string, body: string, now: number) {
    const user = this.employee(userId);
    const doc = this.visible(id, user);
    if (doc.version !== version) {
      throw new ApiError(409, 'concurrent-change', 'Документ изменили, пока вы его редактировали. Обновите страницу');
    }
    wf.edit(doc, user, type, title, body, now);
    this.note(doc, userId, 'EDITED', null, now);
  }

  submit(userId: number, id: number, stages: RouteStageInput[], now: number) {
    const user = this.employee(userId);
    const doc = this.visible(id, user);
    const plan = stages.map((s) => ({
      mode: s.mode,
      approvers: s.approverIds.map((a) => {
        const found = this.state.employees.find((e) => e.id === a);
        if (!found) throw new ApiError(422, 'invalid-route', 'В маршруте есть несуществующий сотрудник');
        return found;
      }),
    }));
    this.record(doc, user, wf.submit(doc, user, plan, now), now);
  }

  approve(userId: number, id: number, comment: string, now: number) {
    const user = this.employee(userId);
    const doc = this.visible(id, user);
    this.record(doc, user, wf.approve(doc, user, comment, now), now);
  }

  reject(userId: number, id: number, reason: string, now: number) {
    const user = this.employee(userId);
    const doc = this.visible(id, user);
    this.record(doc, user, wf.reject(doc, user, reason, now), now);
  }

  recall(userId: number, id: number, now: number) {
    const user = this.employee(userId);
    const doc = this.visible(id, user);
    this.record(doc, user, wf.recall(doc, user, now), now);
  }

  register(userId: number, id: number, now: number) {
    const user = this.employee(userId);
    const doc = this.visible(id, user);
    this.record(doc, user, wf.register(doc, user, this.state.counters, now), now);
  }

  /** The deadline watcher: on the server it runs on a schedule, here whenever the office is looked at. */
  tick(now: number) {
    for (const doc of this.state.documents) {
      const event = wf.overdue(doc, now);
      if (event) this.record(doc, null, [event], now);
    }
  }

  private note(doc: DDocument, actorId: number | null, action: string, details: string | null, at: number) {
    this.state.audit.push({ id: ++this.state.seq.audit, documentId: doc.id, actorId, action, details, at });
  }

  private record(doc: DDocument, actor: DEmployee | null, events: wf.WorkflowEvent[], now: number) {
    for (const e of events) {
      const who = SYSTEM_STEPS.has(e.type) ? null : actor;
      const details =
        e.type === 'SUBMITTED'
          ? `Редакция ${doc.revision}`
          : e.type === 'STAGE_STARTED'
            ? `Этап ${wf.activeStage(doc)?.position}`
            : e.type === 'REGISTERED'
              ? doc.regNumber
              : e.comment;
      this.note(doc, who?.id ?? null, e.type, details, now);
      const text = notificationText(e.type, {
        title: doc.title,
        typeLabel: TYPE_LABEL[doc.type],
        actor: who ? shortName(who.fullName) : null,
        comment: e.comment,
        regNumber: doc.regNumber,
      });
      for (const recipientId of new Set(e.recipients)) {
        this.state.notifications.push({
          id: ++this.state.seq.notification,
          recipientId,
          kind: e.type.toLowerCase(),
          documentId: doc.id,
          title: doc.title,
          text,
          read: false,
          createdAt: now,
        });
      }
    }
  }

  // ---- views, the same shapes as the backend returns ----

  summary(doc: DDocument, now: number): Summary {
    const active = wf.activeStage(doc);
    return {
      id: doc.id,
      type: doc.type,
      typeLabel: TYPE_LABEL[doc.type],
      title: doc.title,
      status: doc.status,
      revision: doc.revision,
      regNumber: doc.regNumber,
      author: this.person(doc.authorId),
      updatedAt: iso(doc.updatedAt)!,
      activeStage: active
        ? {
            position: active.position,
            total: wf.currentStages(doc).length,
            dueAt: iso(active.dueAt)!,
            overdue: active.dueAt! < now,
            waitingFor: active.approvals.filter((a) => a.decision === 'PENDING').map((a) => this.person(a.approverId)),
          }
        : null,
    };
  }

  details(doc: DDocument, viewer: DEmployee, now: number): Details {
    const author = doc.authorId === viewer.id;
    const editable = doc.status === 'DRAFT' || doc.status === 'REJECTED';
    const decide = !!wf.activeStage(doc)?.approvals.some((a) => a.approverId === viewer.id && a.decision === 'PENDING');
    const revisions = [...new Set(doc.stages.map((s) => s.revision))].sort((a, b) => a - b);
    return {
      summary: this.summary(doc, now),
      body: doc.body,
      createdAt: iso(doc.createdAt)!,
      registeredAt: iso(doc.registeredAt),
      version: doc.version,
      revisions: doc.revisions.map((r) => ({ ...r, createdAt: iso(r.createdAt)! })),
      rounds: revisions.map((revision) => ({
        revision,
        stages: doc.stages.filter((s) => s.revision === revision).map((s) => this.stage(s, now)),
      })),
      attachments: [],
      can: {
        edit: author && editable,
        submit: author && editable,
        recall: author && doc.status === 'IN_REVIEW',
        decide,
        register: viewer.role === 'CLERK' && doc.status === 'APPROVED',
      },
    };
  }

  history(doc: DDocument): HistoryEntry[] {
    return this.state.audit
      .filter((a) => a.documentId === doc.id)
      .map((a) => ({
        id: a.id,
        action: a.action,
        actor: a.actorId == null ? null : this.person(a.actorId),
        details: a.details,
        at: iso(a.at)!,
      }));
  }

  private stage(s: DStage, now: number) {
    return {
      position: s.position,
      mode: s.mode,
      status: s.status,
      startedAt: iso(s.startedAt),
      dueAt: iso(s.dueAt),
      completedAt: iso(s.completedAt),
      overdue: s.status === 'ACTIVE' && s.dueAt != null && s.dueAt < now,
      approvals: s.approvals.map((a) => ({
        approver: this.person(a.approverId),
        decision: a.decision,
        comment: a.comment,
        decidedAt: iso(a.decidedAt),
      })),
    };
  }
}
