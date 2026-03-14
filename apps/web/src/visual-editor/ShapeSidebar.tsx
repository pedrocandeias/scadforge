import type { PrimitiveType } from '@openscad-studio/ui';
import { PrimitiveLibrary } from './PrimitiveLibrary';
import { makeDefaultObject } from './makeDefaultObject';
import { AddObjectCommand } from '../commands/AddObjectCommand';
import { SelectionManager } from './SelectionManager';
import { useHistoryStore } from '../stores/history-store';

const selectionManager = new SelectionManager();

/** Self-contained shape sidebar — mounts next to the 3D viewport in visual mode. */
export function ShapeSidebar() {
  const { execute } = useHistoryStore();

  function handleAdd(type: PrimitiveType) {
    const obj = makeDefaultObject(type);
    execute(new AddObjectCommand(obj));
    selectionManager.select(obj.id);
  }

  return <PrimitiveLibrary onAdd={handleAdd} />;
}
