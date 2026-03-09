import type { Command } from '@openscad-studio/ui';
import { useSourceStore, type SyncOrigin } from '../stores/source-store';

export class CodeEditCommand implements Command {
  readonly type = 'code-edit';
  readonly description = 'Edit code';
  private before: string;
  private after: string;
  private origin: SyncOrigin;

  constructor(before: string, after: string, origin: SyncOrigin = 'code') {
    this.before = before;
    this.after = after;
    this.origin = origin;
  }

  execute(): void {
    useSourceStore.getState().setSource(this.after, this.origin);
  }

  undo(): void {
    useSourceStore.getState().setSource(this.before, this.origin);
  }
}
