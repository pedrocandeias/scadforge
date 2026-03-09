import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

function deepCloneWithNewIds(obj: SceneObject, dx: number, dy: number): SceneObject {
  return {
    ...obj,
    id: crypto.randomUUID(),
    transform: {
      ...obj.transform,
      position: {
        x: obj.transform.position.x + dx,
        y: obj.transform.position.y + dy,
        z: obj.transform.position.z,
      },
    },
    children: obj.children.map((c) => deepCloneWithNewIds(c, 0, 0)),
  };
}

export class DuplicateCommand implements Command {
  readonly type = 'duplicate';
  readonly description: string;
  private copies: SceneObject[];

  constructor(private readonly sourceIds: string[]) {
    this.description = `Duplicate ${sourceIds.length} object${sourceIds.length > 1 ? 's' : ''}`;
    this.copies = [];
  }

  execute(): void {
    const { scene, setObjects, setSelected } = useSceneStore.getState();
    const sources = scene.objects.filter((o) => this.sourceIds.includes(o.id));
    this.copies = sources.map((o) => deepCloneWithNewIds(o, 10, 10));
    setObjects([...scene.objects, ...this.copies]);
    setSelected(this.copies.map((c) => c.id));
    syncSource();
  }

  undo(): void {
    const copyIds = new Set(this.copies.map((c) => c.id));
    const { scene, setObjects, setSelected } = useSceneStore.getState();
    setObjects(scene.objects.filter((o) => !copyIds.has(o.id)));
    setSelected(this.sourceIds);
    syncSource();
  }
}
