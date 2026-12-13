import { tokenStore } from '@/entities/session';
import type { Box, DocflowApi, DocumentType } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { OfficeCore } from './office';
import { scan } from './pii';
import { seedOffice } from './seed';
import { shortName, type DDocument, type OfficeState } from './state';
import * as wf from './workflow';

const STORAGE_KEY = 'docflow.demo.v1';
const PAGE = 20;

/**
 * The whole office in the browser for the GitHub Pages demo: same API, same rules, same errors,
 * kept in localStorage. Files are the one thing it does not do: they need the real backend.
 */
export class DemoOffice implements DocflowApi {
  private readonly core: OfficeCore;

  constructor(private readonly now: () => number = Date.now) {
    this.core = new OfficeCore(DemoOffice.load() ?? seedOffice(now()));
    this.save();
  }

  static reset(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  private static load(): OfficeState | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as OfficeState) : null;
    } catch {
      return null;
    }
  }

  private get state() {
    return this.core.state;
  }

  private save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
  }

  /** A little network delay, so loading states are seen in the demo the way they are in real use. */
  private async run<T>(work: (userId: number, now: number) => T, write = false): Promise<T> {
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 180));
    const now = this.now();
    this.core.tick(now);
    const result = work(this.userId(), now);
    if (write) this.save();
    return result;
  }

  private userId(): number {
    const id = Number(tokenStore.get()?.replace('demo-token-', ''));
    return this.core.employee(id).id;
  }

  private page(docs: DDocument[], page: number, now: number) {
    const items = docs.slice(page * PAGE, page * PAGE + PAGE).map((d) => this.core.summary(d, now));
    return { items, page, totalPages: Math.ceil(docs.length / PAGE), total: docs.length };
  }

  private matches(doc: DDocument, query?: string) {
    const q = query?.trim().toLowerCase();
    return !q || doc.title.toLowerCase().includes(q) || !!doc.regNumber?.toLowerCase().includes(q);
  }

  private byUpdate = (a: DDocument, b: DDocument) => b.updatedAt - a.updatedAt;

  async login(login: string, password: string) {
    await new Promise((r) => setTimeout(r, 250));
    const e = this.state.employees.find((x) => x.login === login.trim().toLowerCase());
    if (!e || password !== 'demo') throw new ApiError(401, 'bad-credentials', 'Неверный логин или пароль');
    return {
      token: `demo-token-${e.id}`,
      expiresAt: new Date(this.now() + 8 * 3_600_000).toISOString(),
      user: {
        id: e.id,
        login: e.login,
        name: shortName(e.fullName),
        fullName: e.fullName,
        position: e.position,
        role: e.role,
      },
    };
  }

  me() {
    return this.run((id) => {
      const e = this.core.employee(id);
      return {
        id: e.id,
        login: e.login,
        name: shortName(e.fullName),
        fullName: e.fullName,
        position: e.position,
        role: e.role,
      };
    });
  }

  employees() {
    return this.run(() =>
      [...this.state.employees]
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'ru'))
        .map((e) => this.core.person(e.id)),
    );
  }

  routeTemplate(type: DocumentType) {
    return this.run((id) =>
      (this.state.templates[type] ?? [])
        .map((s) => ({
          mode: s.mode,
          approvers: s.approverIds.filter((a) => a !== id).map((a) => this.core.person(a)),
        }))
        .filter((s) => s.approvers.length > 0),
    );
  }

  documents(box: Box, query?: string, page = 0) {
    return this.run((id, now) => {
      const docs = this.state.documents.filter((d) => {
        if (box === 'MINE') return d.authorId === id && this.matches(d, query);
        const stage = wf.activeStage(d);
        if (box === 'INBOX') return !!stage?.approvals.some((a) => a.approverId === id && a.decision === 'PENDING');
        return d.stages.some((s) => s.approvals.some((a) => a.approverId === id)) && this.matches(d, query);
      });
      if (box === 'INBOX') docs.sort((a, b) => wf.activeStage(a)!.dueAt! - wf.activeStage(b)!.dueAt!);
      else docs.sort(this.byUpdate);
      return this.page(docs, page, now);
    });
  }

  async inboxCount() {
    return (await this.documents('INBOX')).total;
  }

  document(id: number) {
    return this.run((userId, now) => {
      const user = this.core.employee(userId);
      return this.core.details(this.core.visible(id, user), user, now);
    });
  }

  create(draft: { type: DocumentType; title: string; body: string }) {
    return this.run((userId, now) => {
      const doc = this.core.create(userId, draft.type, draft.title, draft.body, now);
      return this.core.details(doc, this.core.employee(userId), now);
    }, true);
  }

  private act(id: number, work: (userId: number, now: number) => void) {
    return this.run((userId, now) => {
      work(userId, now);
      const user = this.core.employee(userId);
      return this.core.details(this.core.visible(id, user), user, now);
    }, true);
  }

  edit(id: number, version: number, draft: { type: DocumentType; title: string; body: string }) {
    return this.act(id, (u, now) => this.core.edit(u, id, version, draft.type, draft.title, draft.body, now));
  }

  submit(id: number, stages: { mode: 'ALL' | 'ANY'; approverIds: number[] }[]) {
    return this.act(id, (u, now) => this.core.submit(u, id, stages, now));
  }

  approve(id: number, comment: string) {
    return this.act(id, (u, now) => this.core.approve(u, id, comment, now));
  }

  reject(id: number, reason: string) {
    return this.act(id, (u, now) => this.core.reject(u, id, reason, now));
  }

  recall(id: number) {
    return this.act(id, (u, now) => this.core.recall(u, id, now));
  }

  history(id: number) {
    return this.run((u) => this.core.history(this.core.visible(id, this.core.employee(u))));
  }

  personalData(id: number, revision?: number) {
    return this.run((u) => {
      const doc = this.core.visible(id, this.core.employee(u));
      const text = revision ? doc.revisions.find((r) => r.number === revision)?.body : doc.body;
      if (text == null) throw new ApiError(404, 'not-found', `Документ ${id} не найден`);
      return scan(text);
    });
  }

  async upload(): Promise<never> {
    throw new ApiError(
      422,
      'demo',
      'В демо файлы не загружаются: PDF обезличивает Python-сервис, он есть в полной версии',
    );
  }

  async download(): Promise<never> {
    throw new ApiError(404, 'not-found', 'В демо файлов нет');
  }

  async retryRedaction(): Promise<void> {}

  registry(status?: DDocument['status'], query?: string, page = 0) {
    return this.run((u, now) => {
      if (this.core.employee(u).role !== 'CLERK') throw new ApiError(403, 'forbidden', 'Только для канцелярии');
      const docs = this.state.documents
        .filter((d) => d.status !== 'DRAFT' && (!status || d.status === status) && this.matches(d, query))
        .sort(this.byUpdate);
      return this.page(docs, page, now);
    });
  }

  register(id: number) {
    return this.act(id, (u, now) => this.core.register(u, id, now));
  }

  registryStats() {
    return this.run((_, now) => {
      const count = (s: DDocument['status']) => this.state.documents.filter((d) => d.status === s).length;
      return {
        inReview: count('IN_REVIEW'),
        overdue: this.state.documents.filter((d) => (wf.activeStage(d)?.dueAt ?? Infinity) < now).length,
        awaitingRegistration: count('APPROVED'),
        registered: count('REGISTERED'),
      };
    });
  }

  notifications() {
    return this.run((u) => {
      const mine = this.state.notifications
        .filter((n) => n.recipientId === u)
        .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id);
      return {
        items: mine
          .slice(0, 30)
          .map(({ recipientId: _r, ...n }) => ({ ...n, createdAt: new Date(n.createdAt).toISOString() })),
        unread: mine.filter((n) => !n.read).length,
      };
    });
  }

  markRead(id: number) {
    return this.run((u) => {
      const n = this.state.notifications.find((x) => x.id === id && x.recipientId === u);
      if (!n) throw new ApiError(404, 'not-found', 'Уведомление не найдено');
      n.read = true;
    }, true);
  }

  markAllRead() {
    return this.run((u) => {
      this.state.notifications.forEach((n) => n.recipientId === u && (n.read = true));
    }, true);
  }
}
