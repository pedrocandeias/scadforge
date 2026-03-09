import type { Command, Transform } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

export class TransformCommand implements Command {
  readonly type = 'transform';
  readonly description = 'Transform object';
  private objectId: string;
  private before: Transform;
  private after: Transform;

  constructor(objectId: string, before: Transform, after: Transform) {
    this.objectId = objectId;
    this.before = before;
    this.after = after;
  }

  execute(): void {
    this.applyTransform(this.after);
  }

  undo(): void {
    this.applyTransform(this.before);
  }

  private applyTransform(transform: Transform): void {
    const { scene, setObjects } = useSceneStore.getState();
    setObjects(
      scene.objects.map((o) => (o.id === this.objectId ? { ...o, transform } : o)),
    );
    syncSource();
  }
}
