import type { NodeProps, Node } from '@xyflow/react';
import { BaseNode } from './BaseNode';
import { NODE_DEFS } from '../nodeDefs';

export type BooleanNodeData = Record<string, never>;

function BoolNode({ id, data, type }: NodeProps<Node<Record<string, unknown>>>) {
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

export function UnionNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <BoolNode {...props} />;
}
export function DifferenceNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <BoolNode {...props} />;
}
export function IntersectionNode(props: NodeProps<Node<Record<string, unknown>>>) {
  return <BoolNode {...props} />;
}
