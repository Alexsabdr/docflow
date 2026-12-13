import { describe, expect, it } from 'vitest';
import type { Person } from '@/shared/api';
import { addApprover, addStage, moveStage, problems, removeApprover, toggleMode, toRequest } from './routeModel';

const person = (id: number): Person => ({ id, name: `P${id}`, fullName: `P${id}`, position: '', department: '' });

describe('route model', () => {
  it('builds a route with a parallel stage', () => {
    let route = addStage([], person(2));
    route = addApprover(route, route[0].key, person(3));
    route = toggleMode(route, route[0].key);
    route = addStage(route, person(6));

    expect(toRequest(route)).toEqual([
      { mode: 'ANY', approverIds: [2, 3] },
      { mode: 'ALL', approverIds: [6] },
    ]);
  });

  it('moves a person instead of adding them twice', () => {
    let route = addStage(addStage([], person(2)));
    route = addApprover(route, route[1].key, person(2));

    expect(route[0].approvers).toEqual([]);
    expect(route[1].approvers.map((a) => a.id)).toEqual([2]);
    expect(problems(route, 1)).toEqual(['Этап 1 пустой']);
  });

  it('reports the problems the server would refuse', () => {
    expect(problems([], 1)).toEqual(['Добавьте хотя бы один этап']);
    const withAuthor = addStage([], person(1));
    expect(problems(withAuthor, 1)).toContain('Автор не может согласовывать свой документ');
  });

  it('reorders and empties stages', () => {
    let route = addStage(addStage([], person(2)), person(3));
    route = moveStage(route, route[1].key, -1);
    expect(toRequest(route).map((s) => s.approverIds)).toEqual([[3], [2]]);
    expect(moveStage(route, route[0].key, -1)).toBe(route);
    route = removeApprover(route, route[0].key, 3);
    expect(route[0].approvers).toEqual([]);
  });
});
