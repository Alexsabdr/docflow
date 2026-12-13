import type { Person, RouteStageInput, StageMode, StageTemplate } from '@/shared/api';

/** The route as the author edits it. Pure functions: the canvas only draws this and calls them. */
export interface DraftStage {
  key: string;
  mode: StageMode;
  approvers: Person[];
}

let counter = 0;
const key = () => `stage-${++counter}`;

export const emptyStage = (): DraftStage => ({ key: key(), mode: 'ALL', approvers: [] });

export function fromTemplate(template: StageTemplate[]): DraftStage[] {
  return template.map((s) => ({ key: key(), mode: s.mode, approvers: s.approvers }));
}

export function inRoute(stages: DraftStage[], personId: number): boolean {
  return stages.some((s) => s.approvers.some((a) => a.id === personId));
}

/** Adding someone who is already on the route moves them: one person, one visa. */
export function addApprover(stages: DraftStage[], stageKey: string, person: Person): DraftStage[] {
  return stages.map((s) => {
    const without = s.approvers.filter((a) => a.id !== person.id);
    return { ...s, approvers: s.key === stageKey ? [...without, person] : without };
  });
}

export function removeApprover(stages: DraftStage[], stageKey: string, personId: number): DraftStage[] {
  return stages.map((s) =>
    s.key === stageKey ? { ...s, approvers: s.approvers.filter((a) => a.id !== personId) } : s,
  );
}

export function toggleMode(stages: DraftStage[], stageKey: string): DraftStage[] {
  return stages.map((s) => (s.key === stageKey ? { ...s, mode: s.mode === 'ALL' ? 'ANY' : 'ALL' } : s));
}

export function addStage(stages: DraftStage[], person?: Person): DraftStage[] {
  const stage = emptyStage();
  const next = [...stages, stage];
  return person ? addApprover(next, stage.key, person) : next;
}

export function removeStage(stages: DraftStage[], stageKey: string): DraftStage[] {
  return stages.filter((s) => s.key !== stageKey);
}

export function moveStage(stages: DraftStage[], stageKey: string, by: -1 | 1): DraftStage[] {
  const from = stages.findIndex((s) => s.key === stageKey);
  const to = from + by;
  if (from < 0 || to < 0 || to >= stages.length) return stages;
  const next = [...stages];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** The same rules the server checks, shown before sending so the author is not surprised by a refusal. */
export function problems(stages: DraftStage[], authorId: number): string[] {
  const result: string[] = [];
  if (stages.length === 0) result.push('Добавьте хотя бы один этап');
  stages.forEach((s, i) => s.approvers.length === 0 && result.push(`Этап ${i + 1} пустой`));
  if (stages.some((s) => s.approvers.some((a) => a.id === authorId))) {
    result.push('Автор не может согласовывать свой документ');
  }
  return result;
}

export function toRequest(stages: DraftStage[]): RouteStageInput[] {
  return stages.map((s) => ({ mode: s.mode, approverIds: s.approvers.map((a) => a.id) }));
}

/** Rough time to the end of the route if every stage takes its full day. */
export function worstCaseDays(stages: DraftStage[]): number {
  return stages.length;
}
