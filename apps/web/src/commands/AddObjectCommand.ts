import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

export class AddObjectCommand implements Command {
  readonly type = 'add-object';
  readonly description: string;
  private object: SceneObject;

  constructor(object: SceneObject) {
    this.object = object;
    this.description = `Add ${object.type}`;
  }

  execute(): void {
    const { scene, setObjects } = useSceneStore.getState();
    setObjects([...scene.objects, this.object]);
    syncSource();
  }

  undo(): void {
    const { scene, setObjects } = useSceneStore.getState();
    setObjects(scene.objects.filter((o) => o.id !== this.object.id));
    syncSource();
  }
}
