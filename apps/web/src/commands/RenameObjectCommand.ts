import type { Command } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

export class RenameObjectCommand implements Command {
  readonly type = 'rename-object';
  readonly description: string;

  constructor(
    private readonly id: string,
    private readonly prevLabel: string | undefined,
    private readonly nextLabel: string,
  ) {
    this.description = `Rename to "${nextLabel}"`;
  }

  execute(): void {
    this.apply(this.nextLabel);
  }

  undo(): void {
    this.apply(this.prevLabel);
  }

  private apply(label: string | undefined): void {
    const { scene, setObjects } = useSceneStore.getState();
    setObjects(
      scene.objects.map((o) => {
        if (o.id !== this.id) return o;
        const next = { ...o };
        if (label !== undefined) next.label = label;
        else delete next.label;
        return next;
      }),
    );
    syncSource();
  }
}
