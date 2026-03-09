import type { NodeProps, Node } from '@xyflow/react';
import { BaseNode } from './BaseNode';
import { NODE_DEFS } from '../nodeDefs';

export type TranslateNodeData = { x: number; y: number; z: number };
export type RotateNodeData    = { x: number; y: number; z: number };
export type ScaleNodeData     = { x: number; y: number; z: number };

function TransformNode({ id, data, type }: NodeProps<Node<Record<string, unknown>>>) {
  const def = NODE_DEFS[type ?? ''];
  if (!def) return null;
  return (
    <BaseNode
      nodeId={id}
      label={def.label}
      category={def.category}
      inputs={def.inputs}
      outputs={def.outputs}
      data={data}
    />
  );
}

export function TranslateNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <TransformNode {...props} />;
}
export function RotateNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <TransformNode {...props} />;
}
export function ScaleNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <TransformNode {...props} />;
}
