import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

export class SetColorCommand implements Command {
  readonly type = 'set-color';
  readonly description = 'Set color';
  private previousObjects: SceneObject[] = [];

  constructor(
    private readonly objectIds: string[],
    private readonly color: string,
  ) {}

  execute(): void {
    const { scene, setObjects } = useSceneStore.getState();
    this.previousObjects = scene.objects;
    setObjects(scene.objects.map((o) =>
      this.objectIds.includes(o.id) ? { ...o, color: this.color } : o,
    ));
    syncSource();
  }

  undo(): void {
    useSceneStore.getState().setObjects(this.previousObjects);
    syncSource();
  }
}
