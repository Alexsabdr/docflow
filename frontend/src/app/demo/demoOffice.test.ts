import { beforeEach, describe, expect, it } from 'vitest';
import { tokenStore } from '@/entities/session';
import { ApiError } from '@/shared/api';
import { DemoOffice } from './demoOffice';

const NOW = Date.parse('2026-12-10T09:00:00Z');
const as = async (office: DemoOffice, login: string) => tokenStore.set((await office.login(login, 'demo')).token);

describe('DemoOffice', () => {
  let office: DemoOffice;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    office = new DemoOffice(() => NOW);
  });

  it('gives the lawyer the resubmitted lease with both revisions to compare', async () => {
    await as(office, 'petrova');
    const inbox = await office.documents('INBOX');
    const lease = inbox.items.find((d) => d.title === 'Договор аренды склада')!;
    const details = await office.document(lease.id);

    expect(details.revisions.map((r) => r.number)).toEqual([1, 2]);
    expect(details.rounds[0].stages[0].approvals.find((a) => a.decision === 'REJECTED')?.comment).toContain('4.3');
    expect(details.can.decide).toBe(true);
  });

  it('runs a parallel stage to the director', async () => {
    await as(office, 'belova');
    const [furniture] = (await office.documents('INBOX')).items;
    const after = await office.approve(furniture.id, 'Проверено');

    expect(after.summary.activeStage?.position).toBe(3);
    expect(after.summary.activeStage?.waitingFor.map((p) => p.name)).toEqual(['Ковалёва М.\u00a0А.']);
  });

  it('reports the overdue memo to the director', async () => {
    await as(office, 'kovaleva');
    const inbox = await office.documents('INBOX');
    expect(inbox.items[0].activeStage?.overdue).toBe(true);
    const { items } = await office.notifications();
    expect(items.some((n) => n.kind === 'overdue')).toBe(true);
  });

  it('continues registration numbers after the seeded ones', async () => {
    await as(office, 'orlova');
    const { items } = await office.registry('APPROVED');
    const registered = await office.register(items[0].id);
    expect(registered.summary.regNumber).toBe('СЧ-2026/0003');
  });

  it('refuses what the server refuses', async () => {
    await as(office, 'ivanov');
    const mine = await office.documents('MINE');
    const draft = mine.items.find((d) => d.status === 'DRAFT')!;
    const details = await office.document(draft.id);

    await expect(office.submit(draft.id, [{ mode: 'ALL', approverIds: [1] }])).rejects.toMatchObject({
      code: 'invalid-route',
    });
    await office.edit(draft.id, details.version, { type: 'CONTRACT', title: 'Новое', body: 'Текст' });
    const stale = await office
      .edit(draft.id, details.version, { type: 'CONTRACT', title: 'x', body: 'y' })
      .catch((e) => e);
    expect(stale).toBeInstanceOf(ApiError);
    expect((stale as ApiError).code).toBe('concurrent-change');
  });

  it('hides documents from people outside the route', async () => {
    await as(office, 'belova');
    const mine = (await office.documents('MINE')).items;
    expect(mine.map((d) => d.author.name)).toEqual(['Белова И.\u00a0Н.']);
    // the holiday schedule order went through lawyers and the director only
    await expect(office.document(1)).rejects.toMatchObject({ status: 404 });
  });
});
