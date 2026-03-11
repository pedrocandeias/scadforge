import type { Command, BooleanOperation, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

/** 'hole' is a convenience alias that creates a difference() and marks the last operand isHole=true */
export type BooleanGroupOp = BooleanOperation | 'hole';

export class BooleanGroupCommand implements Command {
  readonly type = 'boolean-group';
  readonly description: string;
  private op: BooleanGroupOp;
  private objectIds: string[];  // in selection order — first = base
  private previousObjects: SceneObject[];
  private previousSelected: string[];

  constructor(op: BooleanGroupOp, objectIds: string[]) {
    this.op = op;
    this.objectIds = objectIds;
    this.description = `${op} group`;
    this.previousObjects = [];
    this.previousSelected = [];
  }

  execute(): void {
    const { scene } = useSceneStore.getState();
    this.previousObjects = scene.objects;
    this.previousSelected = scene.selected;

    const selected = this.objectIds
      .map((id) => scene.objects.find((o) => o.id === id))
      .filter((o): o is SceneObject => o != null);

    if (selected.length < 2) return;

    const base = selected[0];
    const rest = selected.slice(1);
    if (!base) return;

    const isHoleOp = this.op === 'hole';
    const boolOp: BooleanOperation = isHoleOp ? 'difference' : (this.op as BooleanOperation);

    // Children are stored with positions RELATIVE to the base's position so that
    // the outer translate() wrapping the group (from base.transform) correctly
    // positions all members. This also lets Three.js apply parent transform naturally.
    const children: SceneObject[] = rest.map((o, idx) => {
      const withHole = isHoleOp && idx === rest.length - 1
        ? { ...o, isHole: true, color: '#cc3333' }
        : o;
      return {
        ...withHole,
        transform: {
          ...withHole.transform,
          position: {
            x: withHole.transform.position.x - base.transform.position.x,
            y: withHole.transform.position.y - base.transform.position.y,
            z: withHole.transform.position.z - base.transform.position.z,
          },
        },
      };
    });

    const opLabel = boolOp.charAt(0).toUpperCase() + boolOp.slice(1);

    const group: SceneObject = {
      id:        base.id,
      type:      base.type,
      transform: base.transform,
      params:    base.params,
      color:     base.color,
      visible:   base.visible,
      isHole:    base.isHole,
      operation: boolOp,
      children,
      label:     opLabel,
    };

    // Replace base with group in-place; remove remaining selected objects
    const removedIds = new Set(this.objectIds.filter((id) => id !== base.id));
    const newObjects = scene.objects
      .map((o): SceneObject | null => {
        if (o.id === base.id) return group;
        if (removedIds.has(o.id)) return null;
        return o;
      })
      .filter((o): o is SceneObject => o !== null);

    useSceneStore.getState().setObjects(newObjects);
    useSceneStore.getState().setSelected([base.id]);
    syncSource();
  }

  undo(): void {
    useSceneStore.getState().setObjects(this.previousObjects);
    useSceneStore.getState().setSelected(this.previousSelected);
    syncSource();
  }
}
