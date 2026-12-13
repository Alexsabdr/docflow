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
import { useEffect, useMemo } from 'react';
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

function Canvas({ author, stages, selectedKey, actions }: Props) {
  const flow = useReactFlow();

  const nodes = useMemo(() => {
    const list: (AuthorNode | StageNode | EndNode)[] = [
      { id: 'author', type: 'author', position: { x: 0, y: 40 }, data: { author } },
    ];
    stages.forEach((stage, index) =>
      list.push({
        id: stage.key,
        type: 'stage',
        position: { x: 200 + index * COLUMN, y: 0 },
        data: { stage, index, total: stages.length, selected: stage.key === selectedKey, actions },
      }),
    );
    list.push({ id: 'end', type: 'end', position: { x: 200 + stages.length * COLUMN, y: 0 }, data: { actions } });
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

  // Keep the whole route in view as stages are added or removed.
  useEffect(() => {
    const frame = requestAnimationFrame(() => flow.fitView({ padding: 0.12, maxZoom: 1, duration: 200 }));
    return () => cancelAnimationFrame(frame);
  }, [flow, stages.length]);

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
      fitView
      fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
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
  return (
    <div className={styles.canvas}>
      <ReactFlowProvider>
        <Canvas {...props} />
      </ReactFlowProvider>
    </div>
  );
}
