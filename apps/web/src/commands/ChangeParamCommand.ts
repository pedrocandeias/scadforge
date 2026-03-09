import type { Command, PrimitiveType, PrimitiveParams } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

export class ChangeParamCommand<T extends PrimitiveType> implements Command {
  readonly type = 'change-param';
  readonly description = 'Change parameter';
  private objectId: string;
  private before: PrimitiveParams[T];
  private after: PrimitiveParams[T];

  constructor(objectId: string, before: PrimitiveParams[T], after: PrimitiveParams[T]) {
    this.objectId = objectId;
    this.before = before;
    this.after = after;
  }

  execute(): void {
    this.applyParams(this.after);
  }

  undo(): void {
    this.applyParams(this.before);
  }

  private applyParams(params: PrimitiveParams[T]): void {
    const { scene, setObjects } = useSceneStore.getState();
    setObjects(
      scene.objects.map((o) => (o.id === this.objectId ? { ...o, params } : o)),
    );
    syncSource();
  }
}
