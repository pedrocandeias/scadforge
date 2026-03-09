import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

export type AlignType =
  | 'left'    // min X
  | 'right'   // max X
  | 'centerX' // average X
  | 'front'   // min Y
  | 'back'    // max Y
  | 'centerY' // average Y
  | 'bottom'  // min Z
  | 'top'     // max Z
  | 'centerZ' // average Z
  | 'center'; // centroid XY

export class AlignCommand implements Command {
  readonly type = 'align';
  readonly description: string;
  private previousObjects: SceneObject[] = [];

  constructor(
    private readonly objectIds: string[],
    private readonly alignType: AlignType,
  ) {
    this.description = `Align ${alignType}`;
  }

  execute(): void {
    const { scene, setObjects } = useSceneStore.getState();
    this.previousObjects = scene.objects;

    const targets = scene.objects.filter((o) => this.objectIds.includes(o.id));
    if (targets.length < 2) return;

    const xs = targets.map((o) => o.transform.position.x);
    const ys = targets.map((o) => o.transform.position.y);
    const zs = targets.map((o) => o.transform.position.z);

    const targetX = this.alignType === 'left'    ? Math.min(...xs)
                  : this.alignType === 'right'   ? Math.max(...xs)
                  : this.alignType === 'centerX' || this.alignType === 'center'
                    ? xs.reduce((a, b) => a + b, 0) / xs.length
                  : null;

    const targetY = this.alignType === 'front'   ? Math.min(...ys)
                  : this.alignType === 'back'    ? Math.max(...ys)
                  : this.alignType === 'centerY' || this.alignType === 'center'
                    ? ys.reduce((a, b) => a + b, 0) / ys.length
                  : null;

    const targetZ = this.alignType === 'bottom'  ? Math.min(...zs)
                  : this.alignType === 'top'     ? Math.max(...zs)
                  : this.alignType === 'centerZ' ? zs.reduce((a, b) => a + b, 0) / zs.length
                  : null;

    setObjects(scene.objects.map((o) => {
      if (!this.objectIds.includes(o.id)) return o;
      return {
        ...o,
        transform: {
          ...o.transform,
          position: {
            x: targetX !== null ? targetX : o.transform.position.x,
            y: targetY !== null ? targetY : o.transform.position.y,
            z: targetZ !== null ? targetZ : o.transform.position.z,
          },
        },
      };
    }));
    syncSource();
  }

  undo(): void {
    useSceneStore.getState().setObjects(this.previousObjects);
    syncSource();
  }
}
