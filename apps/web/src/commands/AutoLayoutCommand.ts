import type { Command, NodeGraphState } from '@openscad-studio/ui';
import { useGraphStore } from '../stores/graph-store';
import { useSourceStore } from '../stores/source-store';
import { graphToCode } from '../serialization/graph-to-code';
import { autoLayout } from '../node-editor/layout';

export class AutoLayoutCommand implements Command {
  readonly type = 'auto-layout';
  readonly description = 'Auto Layout';

  private readonly prevGraph: NodeGraphState;
  private readonly nextGraph: NodeGraphState;

  constructor(graph: NodeGraphState) {
    this.prevGraph = graph;
    this.nextGraph = autoLayout(graph);
  }

  get layoutedGraph(): NodeGraphState {
    return this.nextGraph;
  }

  execute(): void {
    useGraphStore.getState().setGraph(this.nextGraph);
    useSourceStore.getState().setSource(graphToCode(this.nextGraph), 'graph');
  }

  undo(): void {
    useGraphStore.getState().setGraph(this.prevGraph);
    useSourceStore.getState().setSource(graphToCode(this.prevGraph), 'graph');
  }
}
