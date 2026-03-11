import type { Command, SceneObject } from '@openscad-studio/ui';
import { useSceneStore } from '../stores/scene-store';
import { syncSource } from '../serialization/sync-source';

/** Flattens a boolean group back to its individual children at the root level. */
export class UnGroupCommand implements Command {
  readonly type = 'ungroup';
  readonly description = 'Ungroup';
  private previousObjects: SceneObject[] = [];
  private previousSelected: string[] = [];

  constructor(private readonly groupId: string) {}

  execute(): void {
    const { scene, setObjects, setSelected } = useSceneStore.getState();
    this.previousObjects = scene.objects;
    this.previousSelected = scene.selected;

    const group = scene.objects.find((o) => o.id === this.groupId);
    if (!group || group.children.length === 0) return;

    // Convert relative child positions back to absolute by adding the group's position.
    // (BooleanGroupCommand stored them relative to the base.)
    const ungrouped: SceneObject[] = [
      (({ label: _l, ...rest }) => ({ ...rest, children: [] as SceneObject[], operation: 'union' as const }))(group),
      ...group.children.map((c) => ({
        ...c,
        transform: {
          ...c.transform,
          position: {
            x: c.transform.position.x + group.transform.position.x,
            y: c.transform.position.y + group.transform.position.y,
            z: c.transform.position.z + group.transform.position.z,
          },
        },
      })),
    ];

    const newObjects = scene.objects.flatMap((o) =>
      o.id === this.groupId ? ungrouped : [o],
    );

    setObjects(newObjects);
    setSelected(ungrouped.map((o) => o.id));
    syncSource();
  }

  undo(): void {
    useSceneStore.getState().setObjects(this.previousObjects);
    useSceneStore.getState().setSelected(this.previousSelected);
    syncSource();
  }
}
