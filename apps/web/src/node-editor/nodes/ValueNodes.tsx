import type { NodeProps, Node } from '@xyflow/react';
import { BaseNode } from './BaseNode';
import { NODE_DEFS } from '../nodeDefs';

export type NumberNodeData       = { value: number };
export type VectorNodeData       = { x: number; y: number; z: number };
export type StringNodeData       = { value: string };
export type BooleanValueNodeData = { value: boolean };

function ValNode({ id, data, type }: NodeProps<Node<Record<string, unknown>>>) {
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

export function NumberNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <ValNode {...props} />;
}
export function VectorNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <ValNode {...props} />;
}
export function StringNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <ValNode {...props} />;
}
export function BooleanValueNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <ValNode {...props} />;
}
