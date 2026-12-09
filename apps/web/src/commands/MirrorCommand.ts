import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';
import { cloneObject } from './clone-object';

export type MirrorAxis = 'x' | 'y' | 'z';

/** Reflect copies across a world-origin plane, preserving the original objects. */
export class MirrorCommand implements Command {
  readonly type = 'mirror';
  readonly description: string;
  private copies: SceneObject[] = [];
  private previousSelected: string[] = [];

  constructor(
    private readonly objectIds: string[],
    private readonly axis: MirrorAxis,
  ) {
    this.description = `Mirror copy ${axis.toUpperCase()}`;
  }

  execute(): void {
    const { scene, setObjects, setSelected } = useSceneStore.getState();
    this.previousSelected = scene.selected;
    if (this.copies.length === 0) {
      this.copies = scene.objects
        .filter((obj) => this.objectIds.includes(obj.id))
        .map((obj) => {
          const copy = cloneObject(obj);
          // F * T * Rz * Ry * Rx * S: reflecting a rotation reverses its
          // angle on the two perpendicular axes. This also handles zero scales.
          copy.transform.position[this.axis] *= -1;
          copy.transform.scale[this.axis] *= -1;
          for (const axis of ['x', 'y', 'z'] as const) {
            if (axis !== this.axis) copy.transform.rotation[axis] *= -1;
          }
          return copy;
        });
    }
    setObjects([...scene.objects, ...this.copies]);
    setSelected(this.copies.map((obj) => obj.id));
    syncSource();
  }

  undo(): void {
    const { scene, setObjects, setSelected } = useSceneStore.getState();
    const ids = new Set(this.copies.map((obj) => obj.id));
    setObjects(scene.objects.filter((obj) => !ids.has(obj.id)));
    setSelected(this.previousSelected);
    syncSource();
  }
}
