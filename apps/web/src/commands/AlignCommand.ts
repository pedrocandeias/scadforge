import type { Command, SceneObject } from '@openscad-studio/ui';
import { Box3, Vector3 } from 'three';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';
import { objectBounds } from '../visual-editor/object-geometry';

export type AlignType =
  | 'left'
  | 'right'
  | 'centerX'
  | 'front'
  | 'back'
  | 'centerY'
  | 'bottom'
  | 'top'
  | 'centerZ'
  | 'center';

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
    const bounds = new Map(targets.map((o) => [o.id, objectBounds(o)]));
    // Never invent bounds for unsupported source or silently align only part of a selection.
    if ([...bounds.values()].some((box) => box === null)) return;
    const combined = new Box3();
    for (const box of bounds.values()) if (box) combined.union(box);
    const center = combined.getCenter(new Vector3());
    const align = this.alignType;
    setObjects(
      scene.objects.map((obj) => {
        const box = bounds.get(obj.id);
        if (!box) return obj;
        const ownCenter = box.getCenter(new Vector3());
        const position = { ...obj.transform.position };
        if (align === 'left') position.x += combined.min.x - box.min.x;
        if (align === 'right') position.x += combined.max.x - box.max.x;
        if (align === 'front') position.y += combined.min.y - box.min.y;
        if (align === 'back') position.y += combined.max.y - box.max.y;
        if (align === 'bottom') position.z += combined.min.z - box.min.z;
        if (align === 'top') position.z += combined.max.z - box.max.z;
        if (align === 'centerX' || align === 'center') position.x += center.x - ownCenter.x;
        if (align === 'centerY' || align === 'center') position.y += center.y - ownCenter.y;
        if (align === 'centerZ') position.z += center.z - ownCenter.z;
        return { ...obj, transform: { ...obj.transform, position } };
      }),
    );
    syncSource();
  }

  undo(): void {
    useSceneStore.getState().setObjects(this.previousObjects);
    syncSource();
  }
}
