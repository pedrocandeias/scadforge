import type { SceneObject } from '@openscad-studio/ui';

/** Each command retains its clone so redo preserves IDs used by later edits. */
export function cloneObject(obj: SceneObject): SceneObject {
  const copy = structuredClone(obj);
  function assignIds(node: SceneObject): void {
    node.id = crypto.randomUUID();
    node.children.forEach(assignIds);
  }
  assignIds(copy);
  return copy;
}
