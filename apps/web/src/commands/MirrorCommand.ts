import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

export type MirrorAxis = 'x' | 'y' | 'z';

export class MirrorCommand implements Command {
  readonly type = 'mirror';
  readonly description: string;
  private previousObjects: SceneObject[] = [];

  constructor(
    private readonly objectIds: string[],
    private readonly axis: MirrorAxis,
  ) {
    this.description = `Mirror ${axis.toUpperCase()}`;
  }

  execute(): void {
    const { scene, setObjects } = useSceneStore.getState();
    this.previousObjects = scene.objects;
    setObjects(scene.objects.map((o) => this.objectIds.includes(o.id) ? this.mirror(o) : o));
    syncSource();
  }

  undo(): void {
    useSceneStore.getState().setObjects(this.previousObjects);
    syncSource();
  }

  private mirror(obj: SceneObject): SceneObject {
    const scale = { ...obj.transform.scale };
    if (this.axis === 'x') scale.x = -scale.x;
    else if (this.axis === 'y') scale.y = -scale.y;
    else scale.z = -scale.z;
    return { ...obj, transform: { ...obj.transform, scale } };
  }
}
