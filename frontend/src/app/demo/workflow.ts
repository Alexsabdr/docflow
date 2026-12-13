import type { DocumentType, StageMode } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { STAGE_SLA, shortName, type DDocument, type DEmployee, type DStage } from './state';

/** The same rules as the Document aggregate on the server, with the same messages and error codes. */

export type EventType =
  'SUBMITTED' | 'VISA_GIVEN' | 'STAGE_STARTED' | 'APPROVED' | 'REJECTED' | 'RECALLED' | 'REGISTERED' | 'OVERDUE';

export interface WorkflowEvent {
  type: EventType;
  recipients: number[];
  comment: string | null;
}

const PREFIX: Record<DocumentType, string> = { CONTRACT: 'ДГ', ORDER: 'ПР', MEMO: 'СЗ', INVOICE: 'СЧ' };

const conflict = (message: string) => new ApiError(409, 'workflow', message);
const forbidden = (message: string) => new ApiError(403, 'forbidden', message);
const invalidRoute = (message: string) => new ApiError(422, 'invalid-route', message);

export const currentStages = (doc: DDocument) => doc.stages.filter((s) => s.revision === doc.revision);
export const activeStage = (doc: DDocument) => currentStages(doc).find((s) => s.status === 'ACTIVE');
const pending = (stage: DStage) => stage.approvals.filter((a) => a.decision === 'PENDING').map((a) => a.approverId);
const editable = (doc: DDocument) => doc.status === 'DRAFT' || doc.status === 'REJECTED';

export function isVisibleTo(doc: DDocument, user: DEmployee): boolean {
  return (
    user.role === 'CLERK' ||
    doc.authorId === user.id ||
    doc.stages.some((s) => s.approvals.some((a) => a.approverId === user.id))
  );
}

function requireAuthor(doc: DDocument, user: DEmployee) {
  if (doc.authorId !== user.id) throw forbidden('Это может сделать только автор документа');
}

function requireEditable(doc: DDocument) {
  if (!editable(doc)) throw conflict('Документ на согласовании или уже согласован, менять его нельзя');
}

function touch(doc: DDocument, now: number) {
  doc.updatedAt = now;
  doc.version++;
}

export function edit(doc: DDocument, user: DEmployee, type: DocumentType, title: string, body: string, now: number) {
  requireAuthor(doc, user);
  requireEditable(doc);
  Object.assign(doc, { type, title: title.trim(), body });
  touch(doc, now);
}

export function submit(
  doc: DDocument,
  user: DEmployee,
  plan: { mode: StageMode; approvers: DEmployee[] }[],
  now: number,
): WorkflowEvent[] {
  requireAuthor(doc, user);
  requireEditable(doc);
  if (plan.length === 0) throw invalidRoute('В маршруте нет ни одного этапа');
  const seen = new Set<number>();
  for (const stage of plan) {
    if (stage.approvers.length === 0) throw invalidRoute('В маршруте есть пустой этап');
    for (const a of stage.approvers) {
      if (a.id === doc.authorId) throw invalidRoute('Автор не может согласовывать свой документ');
      if (seen.has(a.id)) throw invalidRoute(`${shortName(a.fullName)} встречается в маршруте дважды`);
      seen.add(a.id);
    }
  }
  doc.revision++;
  doc.revisions.push({ number: doc.revision, title: doc.title, body: doc.body, createdAt: now });
  plan.forEach((p, i) =>
    doc.stages.push({
      revision: doc.revision,
      position: i + 1,
      mode: p.mode,
      status: i === 0 ? 'ACTIVE' : 'WAITING',
      startedAt: i === 0 ? now : null,
      dueAt: i === 0 ? now + STAGE_SLA : null,
      completedAt: null,
      overdueNotified: false,
      approvals: p.approvers.map((a) => ({ approverId: a.id, decision: 'PENDING', comment: null, decidedAt: null })),
    }),
  );
  doc.status = 'IN_REVIEW';
  touch(doc, now);
  return [{ type: 'SUBMITTED', recipients: plan[0].approvers.map((a) => a.id), comment: null }];
}

function pendingApproval(doc: DDocument, user: DEmployee) {
  if (doc.status !== 'IN_REVIEW') throw conflict('Документ не на согласовании');
  const stage = activeStage(doc)!;
  const approval = stage.approvals.find((a) => a.approverId === user.id && a.decision === 'PENDING');
  if (approval) return { stage, approval };
  const involved = currentStages(doc).some((s) => s.approvals.some((a) => a.approverId === user.id));
  throw involved
    ? conflict('Сейчас решение принимают другие участники маршрута')
    : forbidden('Вы не участвуете в согласовании этого документа');
}

const skipRest = (stage: DStage) =>
  stage.approvals.forEach((a) => a.decision === 'PENDING' && (a.decision = 'SKIPPED'));

export function approve(doc: DDocument, user: DEmployee, comment: string, now: number): WorkflowEvent[] {
  const { stage, approval } = pendingApproval(doc, user);
  Object.assign(approval, { decision: 'APPROVED', comment: comment.trim() || null, decidedAt: now });
  touch(doc, now);
  const events: WorkflowEvent[] = [{ type: 'VISA_GIVEN', recipients: [doc.authorId], comment: approval.comment }];
  const approved = stage.approvals.filter((a) => a.decision === 'APPROVED').length;
  if (stage.mode === 'ANY' ? approved === 0 : approved < stage.approvals.length) return events;

  skipRest(stage);
  Object.assign(stage, { status: 'DONE', completedAt: now });
  const next = currentStages(doc).find((s) => s.position === stage.position + 1);
  if (next) {
    Object.assign(next, { status: 'ACTIVE', startedAt: now, dueAt: now + STAGE_SLA });
    events.push({ type: 'STAGE_STARTED', recipients: pending(next), comment: null });
  } else {
    doc.status = 'APPROVED';
    events.push({ type: 'APPROVED', recipients: [doc.authorId], comment: null });
  }
  return events;
}

function cancelRoute(doc: DDocument, now: number) {
  for (const stage of currentStages(doc)) {
    skipRest(stage);
    if (stage.status === 'ACTIVE') stage.completedAt = now;
    stage.status = 'CANCELLED';
  }
}

export function reject(doc: DDocument, user: DEmployee, reason: string, now: number): WorkflowEvent[] {
  if (!reason.trim()) throw conflict('Укажите причину: автор увидит её и сможет исправить документ');
  const { approval } = pendingApproval(doc, user);
  Object.assign(approval, { decision: 'REJECTED', comment: reason.trim(), decidedAt: now });
  cancelRoute(doc, now);
  doc.status = 'REJECTED';
  touch(doc, now);
  return [{ type: 'REJECTED', recipients: [doc.authorId], comment: reason.trim() }];
}

export function recall(doc: DDocument, user: DEmployee, now: number): WorkflowEvent[] {
  requireAuthor(doc, user);
  if (doc.status !== 'IN_REVIEW') throw conflict('Отозвать можно только документ на согласовании');
  const waiting = pending(activeStage(doc)!);
  cancelRoute(doc, now);
  doc.status = 'DRAFT';
  touch(doc, now);
  return [{ type: 'RECALLED', recipients: waiting, comment: null }];
}

export function register(
  doc: DDocument,
  clerk: DEmployee,
  counters: Record<string, number>,
  now: number,
): WorkflowEvent[] {
  if (clerk.role !== 'CLERK') throw forbidden('Регистрирует только канцелярия');
  if (doc.status !== 'APPROVED') throw conflict('Зарегистрировать можно только согласованный документ');
  const year = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Europe/Moscow' }).format(now));
  const key = `${doc.type}-${year}`;
  counters[key] = (counters[key] ?? 0) + 1;
  doc.regNumber = `${PREFIX[doc.type]}-${year}/${String(counters[key]).padStart(4, '0')}`;
  doc.registeredAt = now;
  doc.status = 'REGISTERED';
  touch(doc, now);
  const recipients = new Set([
    doc.authorId,
    ...currentStages(doc).flatMap((s) => s.approvals.map((a) => a.approverId)),
  ]);
  return [{ type: 'REGISTERED', recipients: [...recipients], comment: null }];
}

/** The server's deadline watcher, run lazily whenever the demo state is read. */
export function overdue(doc: DDocument, now: number): WorkflowEvent | null {
  const stage = doc.status === 'IN_REVIEW' ? activeStage(doc) : undefined;
  if (!stage || stage.overdueNotified || !stage.dueAt || stage.dueAt > now) return null;
  stage.overdueNotified = true;
  return { type: 'OVERDUE', recipients: [...pending(stage), doc.authorId], comment: null };
}
