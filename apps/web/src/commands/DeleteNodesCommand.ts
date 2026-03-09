import type { Command, NodeGraphState } from '@openscad-studio/ui';
import { useGraphStore } from '../stores/graph-store';
import { useSourceStore } from '../stores/source-store';
import { graphToCode } from '../serialization/graph-to-code';

export class DeleteNodesCommand implements Command {
  readonly type = 'delete-nodes';
  readonly description = 'Delete Node(s)';

  constructor(
    private readonly prevGraph: NodeGraphState,
    private readonly nextGraph: NodeGraphState,
  ) {}

  execute(): void {
    useGraphStore.getState().setGraph(this.nextGraph);
    useSourceStore.getState().setSource(graphToCode(this.nextGraph), 'graph');
  }

  undo(): void {
    useGraphStore.getState().setGraph(this.prevGraph);
    useSourceStore.getState().setSource(graphToCode(this.prevGraph), 'graph');
  }
}
