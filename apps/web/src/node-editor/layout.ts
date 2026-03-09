import dagre from 'dagre';
import type { NodeGraphState } from '@openscad-studio/ui';

const NODE_WIDTH  = 180;
const NODE_HEIGHT = 120;

/**
 * Applies an automatic left-to-right DAG layout to the graph using dagre.
 * Returns a new graph with updated node positions.
 */
export function autoLayout(graph: NodeGraphState): NodeGraphState {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 60, ranksep: 120 });

  for (const node of graph.nodes) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }
  for (const edge of graph.edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  const nodes = graph.nodes.map((node) => {
    const pos = g.node(node.id);
    // Guard against NaN from dagre (disconnected components, cycles, etc.)
    const okX = pos && Number.isFinite(pos.x);
    const okY = pos && Number.isFinite(pos.y);
    return {
      ...node,
      position: {
        x: okX ? pos.x - NODE_WIDTH  / 2 : node.position.x,
        y: okY ? pos.y - NODE_HEIGHT / 2 : node.position.y,
      },
    };
  });

  return { ...graph, nodes };
}
