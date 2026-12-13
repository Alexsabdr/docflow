import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Person } from '@/shared/api';
import { nodeTypes, type AuthorNode, type EndNode, type StageActions, type StageNode } from './nodes';
import type { DraftStage } from './routeModel';
import styles from './RouteEditor.module.css';

interface Props {
  author: Person;
  stages: DraftStage[];
  selectedKey: string | null;
  actions: StageActions;
}

const COLUMN = 280;
/** Author pill before the stages, «new stage» and the registry office after them. */
const LEAD = 200;
const TAIL = 380;

function Canvas({ author, stages, selectedKey, actions, width }: Props & { width: number }) {
  const flow = useReactFlow();

  const nodes = useMemo(() => {
    const list: (AuthorNode | StageNode | EndNode)[] = [
      { id: 'author', type: 'author', position: { x: 0, y: 40 }, data: { author } },
    ];
    stages.forEach((stage, index) =>
      list.push({
        id: stage.key,
        type: 'stage',
        position: { x: LEAD + index * COLUMN, y: 0 },
        data: { stage, index, total: stages.length, selected: stage.key === selectedKey, actions },
      }),
    );
    list.push({ id: 'end', type: 'end', position: { x: LEAD + stages.length * COLUMN, y: 0 }, data: { actions } });
    return list;
  }, [author, stages, selectedKey, actions]);

  const edges = useMemo<Edge[]>(() => {
    const ids = ['author', ...stages.map((s) => s.key), 'end'];
    return ids.slice(1).map((id, i) => ({
      id: `${ids[i]}-${id}`,
      source: ids[i],
      target: id,
      type: 'smoothstep',
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16 },
      className: styles.edge,
    }));
  }, [stages]);

  // Readable size first: shrink to fit a short route, but never below 80 % — a long one is panned instead.
  useEffect(() => {
    if (!width) return;
    const content = LEAD + stages.length * COLUMN + TAIL;
    const zoom = Math.min(1, Math.max(0.8, (width - 32) / content));
    const x = content * zoom + 32 <= width ? (width - content * zoom) / 2 : 16;
    flow.setViewport({ x, y: 28, zoom }, { duration: 200 });
  }, [flow, width, stages.length]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      zoomOnScroll={false}
      preventScrolling={false}
      minZoom={0.4}
      maxZoom={1.2}
    >
      <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} className={styles.grid} />
    </ReactFlow>
  );
}

/**
 * The route drawn left to right: author, stages with parallel approvers, registry office.
 * React Flow handles the canvas (pan, zoom, edges); layout is computed, not dragged,
 * because stage order is the meaning of the route and must stay readable.
 */
export function RouteEditor(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={styles.canvas} ref={ref}>
      <ReactFlowProvider>
        <Canvas {...props} width={width} />
      </ReactFlowProvider>
    </div>
  );
}
