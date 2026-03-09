import { useEffect, useRef, useState } from 'react';
import type { PrimitiveType, SceneObject } from '@openscad-studio/ui';
import { PrimitiveLibrary } from './PrimitiveLibrary';
import { PropertiesPanel } from './PropertiesPanel';
import { SelectionManager } from './SelectionManager';
import { makeDefaultObject } from './makeDefaultObject';
import { AddObjectCommand } from '../commands/AddObjectCommand';
import { DeleteObjectCommand } from '../commands/DeleteObjectCommand';
import { RenameObjectCommand } from '../commands/RenameObjectCommand';
import { DuplicateCommand } from '../commands/DuplicateCommand';
import { MirrorCommand, type MirrorAxis } from '../commands/MirrorCommand';
import { SetColorCommand } from '../commands/SetColorCommand';
import { BooleanGroupCommand } from '../commands/BooleanGroupCommand';
import { UnGroupCommand } from '../commands/UnGroupCommand';
import { AlignCommand, type AlignType } from '../commands/AlignCommand';
import { useHistoryStore } from '../stores/history-store';
import { useSceneStore } from '../stores/scene-store';
import { useSourceStore } from '../stores/source-store';
import { parseOpenSCAD } from '../serialization/openscad-parser';
import { codeToVisual } from '../serialization/code-to-visual';

const selectionManager = new SelectionManager();

export function VisualEditor() {
  const { execute } = useHistoryStore();
  const { scene } = useSceneStore();

  // Inline rename state
  const [editingId,    setEditingId]    = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  // Populate scene from source on mount, then keep in sync with external changes.
  useEffect(() => {
    function syncFromSource(source: string, syncOrigin: string | null) {
      if (syncOrigin === 'visual') return;
      const objects = codeToVisual(parseOpenSCAD(source));
      useSceneStore.getState().setObjects(objects);
    }

    const { source, syncOrigin } = useSourceStore.getState();
    syncFromSource(source, syncOrigin);

    const unsub = useSourceStore.subscribe((state, prev) => {
      if (state.source === prev.source) return;
      syncFromSource(state.source, state.syncOrigin);
    });
    return unsub;
  }, []);

  // Global keyboard handler — fires when visual editor is active
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Don't intercept while renaming or in any input
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const { scene: s } = useSceneStore.getState();

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (s.selected.length === 0) return;
        e.preventDefault();
        for (const id of s.selected) {
          const obj = s.objects.find((o) => o.id === id);
          if (obj) useHistoryStore.getState().execute(new DeleteObjectCommand(obj));
        }
        useSceneStore.getState().setSelected([]);
      } else if (e.key === 'd' && !e.ctrlKey && !e.metaKey) {
        if (s.selected.length === 0) return;
        e.preventDefault();
        useHistoryStore.getState().execute(new DuplicateCommand(s.selected));
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Focus rename input when editing starts
  useEffect(() => {
    if (editingId) renameInputRef.current?.focus();
  }, [editingId]);

  function handleAdd(type: PrimitiveType) {
    const obj = makeDefaultObject(type);
    execute(new AddObjectCommand(obj));
    selectionManager.select(obj.id);
  }

  function handleItemClick(id: string, e: React.MouseEvent) {
    // Don't start selection while clicking the × button or rename input
    if ((e.target as HTMLElement).closest('button,input')) return;
    selectionManager.toggle(id, e.shiftKey);
  }

  function handlePaneClick(e: React.MouseEvent) {
    if (e.target === e.currentTarget) {
      selectionManager.clear();
    }
  }

  function handleDelete(obj: SceneObject, e: React.MouseEvent) {
    e.stopPropagation();
    execute(new DeleteObjectCommand(obj));
    // Deselect if it was selected
    const sel = useSceneStore.getState().scene.selected;
    if (sel.includes(obj.id)) {
      useSceneStore.getState().setSelected(sel.filter((id) => id !== obj.id));
    }
  }

  function startRename(obj: SceneObject) {
    setEditingId(obj.id);
    setEditingLabel(obj.label ?? obj.type);
  }

  function commitRename() {
    if (!editingId) return;
    const obj = scene.objects.find((o) => o.id === editingId);
    if (obj) {
      const next = editingLabel.trim() || obj.type;
      if (next !== (obj.label ?? obj.type)) {
        execute(new RenameObjectCommand(editingId, obj.label, next));
      }
    }
    setEditingId(null);
  }

  function cancelRename() {
    setEditingId(null);
  }

  const hasSel = scene.selected.length > 0;
  const selObjs = scene.objects.filter((o) => scene.selected.includes(o.id));
  const selColor = selObjs.length === 1 ? (selObjs[0]?.color ?? '#4a90d9') : '#4a90d9';
  const selIsGroup = selObjs.length === 1 && (selObjs[0]?.children.length ?? 0) > 0;

  function handleDuplicate() {
    if (!hasSel) return;
    execute(new DuplicateCommand(scene.selected));
  }

  function handleMirror(axis: MirrorAxis) {
    if (!hasSel) return;
    execute(new MirrorCommand(scene.selected, axis));
  }

  function handleColorChange(color: string) {
    if (!hasSel) return;
    execute(new SetColorCommand(scene.selected, color));
  }

  function handleGroup() {
    if (scene.selected.length < 2) return;
    execute(new BooleanGroupCommand('union', scene.selected));
  }

  function handleUngroup() {
    if (!selIsGroup) return;
    execute(new UnGroupCommand(scene.selected[0]!));
  }

  function handleAlign(alignType: AlignType) {
    if (scene.selected.length < 2) return;
    execute(new AlignCommand(scene.selected, alignType));
  }

  return (
    <div data-testid="visual-canvas" className="flex h-full w-full overflow-hidden">
      {/* Primitive library sidebar */}
      <div className="w-36 flex-shrink-0">
        <PrimitiveLibrary onAdd={handleAdd} />
      </div>

      {/* Scene list + Properties panel */}
      <div className="flex flex-1 flex-col overflow-hidden border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900">

        {/* ── Tools toolbar ─────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-1 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 px-2 py-1.5">
          {/* Duplicate */}
          <button
            title="Duplicate (D)"
            disabled={!hasSel}
            onClick={handleDuplicate}
            className="rounded border border-gray-300 dark:border-gray-600 px-1.5 py-0.5 text-[10px] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >⊕ Dup</button>

          {/* Mirror */}
          <div className="flex rounded border border-gray-300 dark:border-gray-600 overflow-hidden">
            {(['x','y','z'] as MirrorAxis[]).map((ax) => (
              <button
                key={ax}
                title={`Mirror ${ax.toUpperCase()}`}
                disabled={!hasSel}
                onClick={() => handleMirror(ax)}
                className="px-1.5 py-0.5 text-[10px] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed border-r border-gray-300 dark:border-gray-600 last:border-r-0"
              >↔{ax.toUpperCase()}</button>
            ))}
          </div>

          {/* Color */}
          <label
            title="Object color"
            className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-gray-300 dark:border-gray-600 ${!hasSel ? 'opacity-40 pointer-events-none' : ''}`}
          >
            <input
              type="color"
              className="sr-only"
              value={selColor}
              disabled={!hasSel}
              onChange={(e) => handleColorChange(e.target.value)}
            />
            <span
              className="block h-4 w-4 rounded"
              style={{ background: selColor }}
            />
          </label>

          {/* Group / Ungroup */}
          <button
            title="Group selected as union"
            disabled={scene.selected.length < 2}
            onClick={handleGroup}
            className="rounded border border-gray-300 dark:border-gray-600 px-1.5 py-0.5 text-[10px] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >⊞ Group</button>
          <button
            title="Ungroup boolean group"
            disabled={!selIsGroup}
            onClick={handleUngroup}
            className="rounded border border-gray-300 dark:border-gray-600 px-1.5 py-0.5 text-[10px] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >⊟ Split</button>

          {/* Align */}
          <div className="flex rounded border border-gray-300 dark:border-gray-600 overflow-hidden">
            {([
              { t: 'left'    as AlignType, icon: '⇤', title: 'Align left (X)' },
              { t: 'centerX' as AlignType, icon: '↔', title: 'Center X' },
              { t: 'right'   as AlignType, icon: '⇥', title: 'Align right (X)' },
              { t: 'front'   as AlignType, icon: '⇡', title: 'Align front (Y)' },
              { t: 'centerY' as AlignType, icon: '↕', title: 'Center Y' },
              { t: 'back'    as AlignType, icon: '⇣', title: 'Align back (Y)' },
            ]).map(({ t, icon, title }) => (
              <button
                key={t}
                title={title}
                disabled={scene.selected.length < 2}
                onClick={() => handleAlign(t)}
                className="px-1.5 py-0.5 text-[10px] text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed border-r border-gray-300 dark:border-gray-600 last:border-r-0"
              >{icon}</button>
            ))}
          </div>
        </div>

        {/* Scene object list */}
        <div className="flex flex-col overflow-hidden" style={{ minHeight: 0, flex: '0 0 auto', maxHeight: '50%' }}>
          <div className="border-b border-gray-200 dark:border-gray-700 px-3 py-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Scene
            </span>
          </div>
          <div
            className="flex-1 overflow-y-auto p-2"
            onClick={handlePaneClick}
          >
            {scene.objects.length === 0 ? (
              <p className="mt-4 text-center text-xs text-gray-400 dark:text-gray-600">
                Click a primitive to add it
              </p>
            ) : (
              <ul className="space-y-1">
                {scene.objects.map((obj) => {
                  const isSelected = scene.selected.includes(obj.id);
                  const isEditing  = editingId === obj.id;

                  return (
                    <li
                      key={obj.id}
                      data-testid={`scene-item-${obj.id}`}
                      onClick={(e) => handleItemClick(obj.id, e)}
                      onDoubleClick={() => !isEditing && startRename(obj)}
                      className={`group flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs
                        transition-colors
                        ${isSelected
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                        }`}
                    >
                      {/* Operation badge for boolean groups */}
                      {obj.children.length > 0 && (
                        <span className={`shrink-0 rounded px-1 font-mono text-[10px] ${
                          isSelected ? 'bg-blue-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                        }`}>
                          {obj.operation}()
                        </span>
                      )}

                      {/* Label: inline input when editing, otherwise plain text */}
                      {isEditing ? (
                        <input
                          ref={renameInputRef}
                          value={editingLabel}
                          onChange={(e) => setEditingLabel(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter')  { e.preventDefault(); commitRename(); }
                            if (e.key === 'Escape') { e.preventDefault(); cancelRename(); }
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="min-w-0 flex-1 rounded bg-white dark:bg-gray-900 px-1 text-xs text-gray-900 dark:text-white outline outline-1 outline-blue-400"
                        />
                      ) : (
                        <span className="flex-1 capitalize truncate" title="Double-click to rename">
                          {obj.label ?? obj.type}
                        </span>
                      )}

                      {/* Child count badge */}
                      {obj.children.length > 0 && !isEditing && (
                        <span className={`ml-auto shrink-0 text-[10px] ${
                          isSelected ? 'text-blue-200' : 'text-gray-400 dark:text-gray-600'
                        }`}>
                          {obj.children.length + 1} obj
                        </span>
                      )}

                      {/* Delete × button */}
                      {!isEditing && (
                        <button
                          data-testid={`delete-obj-${obj.id}`}
                          onClick={(e) => handleDelete(obj, e)}
                          title="Delete"
                          className={`ml-auto shrink-0 rounded px-1 text-[11px] opacity-0 transition-opacity group-hover:opacity-100
                            ${isSelected
                              ? 'hover:bg-blue-500 hover:text-white text-blue-200'
                              : 'hover:bg-gray-200 dark:hover:bg-gray-600 hover:text-red-400 text-gray-400 dark:text-gray-500'
                            }`}
                        >
                          ×
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Properties panel — shown only when exactly one object is selected */}
        <div className="flex-1 overflow-hidden">
          <PropertiesPanel />
        </div>
      </div>
    </div>
  );
}
