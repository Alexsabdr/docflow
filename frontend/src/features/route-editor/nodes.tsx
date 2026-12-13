import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { useState } from 'react';
import { Initials } from '@/entities/person';
import type { Person } from '@/shared/api';
import { acceptsPerson, personFromDrop } from './dnd';
import type { DraftStage } from './routeModel';
import styles from './RouteEditor.module.css';

export interface StageActions {
  onDrop(stageKey: string | null, personId: number): void;
  onRemovePerson(stageKey: string, personId: number): void;
  onToggleMode(stageKey: string): void;
  onMove(stageKey: string, by: -1 | 1): void;
  onRemoveStage(stageKey: string): void;
  onSelect(stageKey: string): void;
  onAddStage(): void;
}

export type AuthorNode = Node<{ author: Person }, 'author'>;
export type StageNode = Node<
  { stage: DraftStage; index: number; total: number; selected: boolean; actions: StageActions },
  'stage'
>;
export type EndNode = Node<{ actions: StageActions }, 'end'>;

function useDropTarget(onPerson: (id: number) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    props: {
      onDragOver: (e: React.DragEvent) => {
        if (!acceptsPerson(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: React.DragEvent) => {
        setOver(false);
        const id = personFromDrop(e);
        if (id) {
          e.preventDefault();
          onPerson(id);
        }
      },
    },
  };
}

export function AuthorNodeView({ data }: NodeProps<AuthorNode>) {
  return (
    <div className={styles.terminal}>
      <div className={styles.terminalLabel}>Автор</div>
      <div className={styles.terminalName}>{data.author.name}</div>
      <Handle type="source" position={Position.Right} className={styles.handle} />
    </div>
  );
}

export function StageNodeView({ data }: NodeProps<StageNode>) {
  const { stage, index, total, selected, actions } = data;
  const drop = useDropTarget((id) => actions.onDrop(stage.key, id));
  const parallel = stage.approvers.length > 1;
  return (
    <section
      className={`${styles.stage} ${selected ? styles.selected : ''} ${drop.over ? styles.over : ''} nodrag nopan`}
      aria-label={`Этап ${index + 1}`}
      onClick={() => actions.onSelect(stage.key)}
      {...drop.props}
    >
      <Handle type="target" position={Position.Left} className={styles.handle} />
      <header className={styles.stageHead}>
        <span className={styles.stageNo}>Этап {index + 1}</span>
        <span className={styles.stageTools}>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => actions.onMove(stage.key, -1)}
            aria-label="Раньше"
          >
            ←
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => actions.onMove(stage.key, 1)}
            aria-label="Позже"
          >
            →
          </button>
          <button
            type="button"
            onClick={() => actions.onRemoveStage(stage.key)}
            aria-label={`Удалить этап ${index + 1}`}
          >
            ×
          </button>
        </span>
      </header>

      {parallel && (
        <button
          type="button"
          className={styles.mode}
          onClick={() => actions.onToggleMode(stage.key)}
          title="Переключить: нужны визы всех или достаточно одной"
        >
          <span className={stage.mode === 'ALL' ? styles.modeOn : ''}>все</span>
          <span className={stage.mode === 'ANY' ? styles.modeOn : ''}>любой</span>
        </button>
      )}

      <ul className={styles.people}>
        {stage.approvers.map((p) => (
          <li key={p.id}>
            <Initials person={p} size={28} />
            <span className={styles.personText}>
              <strong>{p.name}</strong>
              <small>{p.position}</small>
            </span>
            <button
              type="button"
              onClick={() => actions.onRemovePerson(stage.key, p.id)}
              aria-label={`Убрать ${p.name}`}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.dropHint}>
        {stage.approvers.length ? '+ ещё согласующий' : 'Перетащите сюда сотрудника'}
      </div>
      <Handle type="source" position={Position.Right} className={styles.handle} />
    </section>
  );
}

/** "New stage" drop target and the registry office at the end of every route. */
export function EndNodeView({ data }: NodeProps<EndNode>) {
  const drop = useDropTarget((id) => data.actions.onDrop(null, id));
  return (
    <div className={styles.endGroup}>
      <button
        type="button"
        className={`${styles.newStage} ${drop.over ? styles.over : ''} nodrag nopan`}
        onClick={data.actions.onAddStage}
        {...drop.props}
      >
        <span>+</span>
        Новый этап
        <small>или перетащите сюда сотрудника</small>
      </button>
      <div className={styles.terminal}>
        <Handle type="target" position={Position.Left} className={styles.handle} />
        <div className={styles.terminalLabel}>Канцелярия</div>
        <div className={styles.terminalName}>регистрация</div>
      </div>
    </div>
  );
}

export const nodeTypes = { author: AuthorNodeView, stage: StageNodeView, end: EndNodeView };
