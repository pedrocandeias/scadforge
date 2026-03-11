import { useState, useRef, useEffect, useCallback } from 'react';
import { useUIStore } from '../stores/ui-store';
import { useHistoryStore } from '../stores/history-store';
import { useSceneStore } from '../stores/scene-store';
import { useRenderStore } from '../stores/render-store';
import { useSourceStore } from '../stores/source-store';
import { BooleanGroupCommand, type BooleanGroupOp } from '../commands/BooleanGroupCommand';
import { exportSTL } from '../serialization/export-stl';
import { exportOBJ } from '../serialization/export-obj';
import { saveFile } from '../serialization/save-file';
import { projectManager } from '../project/ProjectManager';
import type { EditorMode, GridSettings } from '@openscad-studio/ui';

const MODES: { id: EditorMode; label: string }[] = [
  { id: 'visual', label: 'Visual' },
  { id: 'graph',  label: 'Graph'  },
  { id: 'code',   label: 'Code'   },
];

const EXPORT_OPTIONS = [
  { id: 'stl',  label: 'Export STL',   testId: 'export-stl'  },
  { id: 'obj',  label: 'Export OBJ',   testId: 'export-obj'  },
  { id: 'scad', label: 'Export .scad', testId: 'export-scad' },
] as const;

type ExportId = (typeof EXPORT_OPTIONS)[number]['id'];

const SNAP_INCREMENTS: GridSettings['snapIncrement'][] = [0.1, 0.5, 1, 5, 10];

const BOOLEAN_OPS: { op: BooleanGroupOp; label: string; title: string; testId: string }[] = [
  { op: 'union',        label: '⊕',  title: 'Union',     testId: 'bool-union'     },
  { op: 'difference',   label: '⊖',  title: 'Subtract',  testId: 'bool-subtract'  },
  { op: 'intersection', label: '⊗',  title: 'Intersect', testId: 'bool-intersect' },
  { op: 'hole',         label: '⬤',  title: 'Hole',      testId: 'bool-hole'      },
];

export function Toolbar() {
  const {
    activeMode, setActiveMode,
    consoleOpen, setConsoleOpen,
    aiPanelOpen, setAIPanelOpen,
    gridSettings, setGridSettings,
    theme, setTheme,
    setShortcutsOpen,
    projectName,
  } = useUIStore();
  const { canUndo, canRedo, undo, redo, execute } = useHistoryStore();
  const { scene } = useSceneStore();

  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  const [fileOpen, setFileOpen] = useState(false);
  const fileRef = useRef<HTMLDivElement>(null);

  // ── Toast ───────────────────────────────────────────────────────────────
  const [toast, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showToast(msg: string) {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 3000);
  }

  const multiSelected = activeMode === 'visual' && scene.selected.length >= 2;

  // ── Dropdown outside-click handlers ────────────────────────────────────
  useEffect(() => {
    if (!exportOpen) return;
    const h = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [exportOpen]);

  useEffect(() => {
    if (!fileOpen) return;
    const h = (e: MouseEvent) => {
      if (fileRef.current && !fileRef.current.contains(e.target as Node)) {
        setFileOpen(false);
      }
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [fileOpen]);

  function handleBooleanOp(op: BooleanGroupOp) {
    execute(new BooleanGroupCommand(op, scene.selected));
  }

  // ── File menu handlers ──────────────────────────────────────────────────

  const handleNew = useCallback(() => {
    setFileOpen(false);
    projectManager.newProject();
    showToast('New project');
  }, []);

  const handleOpen = useCallback(async () => {
    setFileOpen(false);
    try {
      await projectManager.openProject();
      showToast(`Opened ${projectManager.getProjectName() ?? 'project'}`);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        showToast('Open failed: ' + (err as Error).message);
      }
    }
  }, []);

  const handleSave = useCallback(async () => {
    setFileOpen(false);
    try {
      await projectManager.saveProject();
      showToast(`Saved ${projectManager.getProjectName() ?? 'project'}`);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        showToast('Save failed: ' + (err as Error).message);
      }
    }
  }, []);

  const handleSaveAs = useCallback(async () => {
    setFileOpen(false);
    try {
      await projectManager.saveProjectAs();
      showToast(`Saved as ${projectManager.getProjectName() ?? 'project'}`);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        showToast('Save As failed: ' + (err as Error).message);
      }
    }
  }, []);

  // ── Keyboard shortcuts ──────────────────────────────────────────────────
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      // "?" — show shortcuts (no modifier needed)
      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsOpen(true);
        return;
      }

      const ctrl = e.ctrlKey || e.metaKey;
      if (!ctrl) return;

      switch (e.key.toLowerCase()) {
        case 'n':
          e.preventDefault();
          handleNew();
          break;
        case 'o':
          e.preventDefault();
          void handleOpen();
          break;
        case 's':
          e.preventDefault();
          if (e.shiftKey) void handleSaveAs();
          else            void handleSave();
          break;
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNew, handleOpen, handleSave, handleSaveAs, setShortcutsOpen]);

  // ── Export handlers ─────────────────────────────────────────────────────

  async function handleExport(id: ExportId) {
    setExportOpen(false);
    try {
      if (id === 'stl') {
        const mesh = useRenderStore.getState().mesh;
        if (!mesh) { showToast('No mesh — render the model first'); return; }
        await saveFile(exportSTL(mesh), 'model.stl', 'model/stl');
        showToast('Exported model.stl');

      } else if (id === 'obj') {
        const mesh = useRenderStore.getState().mesh;
        if (!mesh) { showToast('No mesh — render the model first'); return; }
        await saveFile(exportOBJ(mesh), 'model.obj', 'model/obj');
        showToast('Exported model.obj');

      } else {
        const source = useSourceStore.getState().source;
        await saveFile(source, 'model.scad', 'text/plain');
        showToast('Exported model.scad');
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        showToast('Export failed: ' + (err as Error).message);
      }
    }
  }

  // ── Recent projects ─────────────────────────────────────────────────────
  const recents = projectManager.getRecentProjects();

  return (
    <div className="flex flex-shrink-0 items-center gap-1 border-b border-gray-300 bg-gray-100 px-2 py-1 dark:border-gray-700 dark:bg-gray-900">

      {/* File menu */}
      <div ref={fileRef} className="relative">
        <button
          data-testid="toolbar-file"
          onClick={() => setFileOpen((o) => !o)}
          className="rounded px-3 py-1 text-sm text-gray-400 hover:bg-gray-700 hover:text-white"
        >
          File ▾
        </button>
        {fileOpen && (
          <div className="absolute left-0 top-full z-50 mt-1 min-w-[200px] rounded border border-gray-600 bg-gray-800 py-1 shadow-lg">
            <button
              data-testid="file-new"
              onClick={handleNew}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
            >
              <span>New Project</span>
              <span className="text-xs text-gray-500">Ctrl+N</span>
            </button>
            <button
              data-testid="file-open"
              onClick={() => void handleOpen()}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
            >
              <span>Open Project…</span>
              <span className="text-xs text-gray-500">Ctrl+O</span>
            </button>
            <div className="my-1 border-t border-gray-700" />
            <button
              data-testid="file-save"
              onClick={() => void handleSave()}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
            >
              <span>Save</span>
              <span className="text-xs text-gray-500">Ctrl+S</span>
            </button>
            <button
              data-testid="file-save-as"
              onClick={() => void handleSaveAs()}
              className="flex w-full items-center justify-between px-4 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
            >
              <span>Save As…</span>
              <span className="text-xs text-gray-500">Ctrl+Shift+S</span>
            </button>

            {/* Recent projects */}
            {recents.length > 0 && (
              <>
                <div className="my-1 border-t border-gray-700" />
                <div className="px-4 py-1 text-xs text-gray-500">Recent</div>
                {recents.map((r) => (
                  <button
                    key={r.openedAt}
                    onClick={() => { setFileOpen(false); showToast(`Use Open to re-open "${r.name}"`); }}
                    className="flex w-full items-center gap-2 px-4 py-1.5 text-left text-xs text-gray-400 hover:bg-gray-700 hover:text-gray-200"
                  >
                    <span className="truncate">{r.name}</span>
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Separator */}
      <div className="h-4 w-px bg-gray-700" />

      {/* Mode tabs */}
      {MODES.map(({ id, label }) => (
        <button
          key={id}
          data-testid={`mode-${id}`}
          onClick={() => setActiveMode(id)}
          className={`rounded px-3 py-1 text-sm transition-colors ${
            activeMode === id
              ? 'bg-blue-600 text-white'
              : 'text-gray-400 hover:bg-gray-700 hover:text-white'
          }`}
        >
          {label}
        </button>
      ))}

      {/* Project name */}
      {projectName && (
        <span className="ml-2 text-xs text-gray-500">{projectName}</span>
      )}

      {/* Snap controls — visible only in visual mode with 0 or 1 selected */}
      {activeMode === 'visual' && !multiSelected && (
        <div className="ml-2 flex items-center gap-1 border-l border-gray-700 pl-2">
          <button
            data-testid="snap-toggle"
            onClick={() => setGridSettings({ enabled: !gridSettings.enabled })}
            title="Toggle snap to grid"
            className={`rounded px-2 py-1 text-xs transition-colors ${
              gridSettings.enabled
                ? 'bg-blue-700 text-white'
                : 'text-gray-500 hover:bg-gray-700 hover:text-white'
            }`}
          >
            Snap
          </button>
          <div className="flex items-center rounded border border-gray-700 bg-gray-800">
            {SNAP_INCREMENTS.map((inc) => (
              <button
                key={inc}
                data-testid={`snap-increment-${inc}`}
                onClick={() => setGridSettings({ snapIncrement: inc })}
                disabled={!gridSettings.enabled}
                className={`px-1.5 py-0.5 text-xs transition-colors first:rounded-l last:rounded-r ${
                  gridSettings.snapIncrement === inc && gridSettings.enabled
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-500 hover:bg-gray-700 hover:text-gray-200 disabled:cursor-not-allowed disabled:opacity-40'
                }`}
              >
                {inc}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Boolean operation buttons — visible when 2+ objects selected in visual mode */}
      {multiSelected && (
        <div className="ml-2 flex items-center gap-1 border-l border-gray-700 pl-2">
          <span className="mr-1 text-xs text-gray-500">
            {scene.selected.length} selected:
          </span>
          {BOOLEAN_OPS.map(({ op, label, title, testId }) => (
            <button
              key={op}
              data-testid={testId}
              onClick={() => handleBooleanOp(op)}
              title={title}
              className={`rounded px-2 py-1 text-sm transition-colors ${
                op === 'hole'
                  ? 'text-red-400 hover:bg-red-900/40 hover:text-red-300'
                  : 'text-gray-300 hover:bg-gray-700 hover:text-white'
              }`}
            >
              <span className="mr-1">{label}</span>
              <span className="text-xs">{title}</span>
            </button>
          ))}
        </div>
      )}

      {/* Undo / Redo */}
      <div className="ml-2 flex items-center gap-0.5 border-l border-gray-700 pl-2">
        <button
          data-testid="toolbar-undo"
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="rounded px-2 py-1 text-sm text-gray-400 transition-colors hover:bg-gray-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
        >
          ↩
        </button>
        <button
          data-testid="toolbar-redo"
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          className="rounded px-2 py-1 text-sm text-gray-400 transition-colors hover:bg-gray-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
        >
          ↪
        </button>
      </div>

      <div className="flex-1" />

      {/* Toast message */}
      {toast && (
        <span className="rounded bg-gray-700 px-2 py-0.5 text-xs text-gray-200">
          {toast}
        </span>
      )}

      {/* Theme toggle */}
      <button
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        className="rounded px-2 py-1 text-sm text-gray-400 hover:bg-gray-700 hover:text-white"
        title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>

      {/* Keyboard shortcuts */}
      <button
        onClick={() => setShortcutsOpen(true)}
        className="rounded px-2 py-1 text-xs font-bold text-gray-400 hover:bg-gray-700 hover:text-white"
        title="Keyboard shortcuts (?)"
      >
        ?
      </button>

      {/* AI Panel toggle */}
      <button
        onClick={() => setAIPanelOpen(!aiPanelOpen)}
        title="Toggle AI Assistant"
        className={`rounded px-2 py-1 text-xs transition-colors ${
          aiPanelOpen
            ? 'bg-purple-700 text-white hover:bg-purple-600'
            : 'text-gray-400 hover:bg-gray-700 hover:text-white'
        }`}
      >
        AI
      </button>

      {/* Console toggle */}
      <button
        onClick={() => setConsoleOpen(!consoleOpen)}
        className="rounded px-2 py-1 text-xs text-gray-400 hover:bg-gray-700 hover:text-white"
        title="Toggle console"
      >
        Console
      </button>

      {/* Export dropdown */}
      <div ref={exportRef} className="relative">
        <button
          data-testid="toolbar-export"
          onClick={() => setExportOpen((o) => !o)}
          className="rounded px-3 py-1 text-sm text-gray-400 hover:bg-gray-700 hover:text-white"
        >
          Export ▾
        </button>
        {exportOpen && (
          <div className="absolute right-0 top-full z-50 mt-1 min-w-[140px] rounded border border-gray-600 bg-gray-800 py-1 shadow-lg">
            {EXPORT_OPTIONS.map(({ id, label, testId }) => (
              <button
                key={id}
                data-testid={testId}
                onClick={() => void handleExport(id)}
                className="block w-full px-4 py-2 text-left text-sm text-gray-300 hover:bg-gray-700 hover:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
