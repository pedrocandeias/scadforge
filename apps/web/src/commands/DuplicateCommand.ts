import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { cloneObject } from './clone-object';
import { syncSource } from '../serialization/sync-source';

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
    if (this.copies.length === 0) {
      this.copies = sources.map((obj) => {
        const copy = cloneObject(obj);
        copy.transform.position.x += 10;
        copy.transform.position.y += 10;
        return copy;
      });
    }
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
