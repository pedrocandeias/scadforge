import { useEffect, useRef } from 'react';
import { useUIStore } from './stores/ui-store';
import { useRenderPipeline } from './hooks/useRenderPipeline';
import { useUndoRedo } from './hooks/useUndoRedo';
import { useSceneSync } from './hooks/useSceneSync';
import { Toolbar } from './toolbar/Toolbar';
import { ShortcutsModal } from './toolbar/ShortcutsModal';
import { Console } from './console/Console';
import { ThreeViewport } from './viewport/ThreeViewport';
import { VisualEditor } from './visual-editor/VisualEditor';
import { NodeEditor } from './node-editor/NodeEditor';
import { CodeEditor } from './code-editor/CodeEditor';
import { AIPanel } from './ai/AIPanel';
import { ShapeSidebar } from './visual-editor/ShapeSidebar';
import { VisualToolbar } from './visual-editor/VisualToolbar';
import type { EditorMode } from '@openscad-studio/ui';

function ActiveEditor({ mode }: { mode: EditorMode }) {
  if (mode === 'visual') return <VisualEditor />;
  if (mode === 'graph') return <NodeEditor />;
  return <CodeEditor />;
}

export default function App() {
  const { activeMode, leftPaneWidth, consoleOpen, aiPanelOpen, theme, setLeftPaneWidth } = useUIStore();
  const splitRef = useRef<HTMLDivElement>(null);

  useRenderPipeline();
  useUndoRedo();
  useSceneSync();

  // Sync dark/light class to <html> so Tailwind dark: variants activate globally.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const handleDividerMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const container = splitRef.current;
    if (!container) return;

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (ev: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setLeftPaneWidth(Math.max(20, Math.min(80, pct)));
    };

    const onMouseUp = () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div className="flex h-full flex-col bg-gray-100 text-gray-900 dark:bg-gray-900 dark:text-gray-200">
      <Toolbar />

      {/* Editor + Viewport + AI panel row */}
      <div ref={splitRef} className="flex min-h-0 flex-1">
        {/* Left pane: scene list + properties */}
        <div
          id="editor-pane"
          className="min-w-0 overflow-hidden"
          style={{ width: `${leftPaneWidth}%`, flexShrink: 0 }}
        >
          <ActiveEditor mode={activeMode} />
        </div>

        {/* Draggable divider */}
        <div
          role="separator"
          aria-orientation="vertical"
          className="w-1 flex-shrink-0 cursor-col-resize bg-gray-300 transition-colors hover:bg-blue-500 dark:bg-gray-700"
          onMouseDown={handleDividerMouseDown}
        />

        {/* Right pane: toolbar (visual only) + 3D viewport + shape sidebar (visual only) */}
        <div id="viewport-pane" className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {activeMode === 'visual' && <VisualToolbar />}
          <div id="viewport-area" className="flex flex-1 overflow-hidden min-h-0">
            {/* Wrapper gives ThreeViewport a shrinkable flex slot so the canvas
                never occludes the shape sidebar when it remounts. */}
            <div className="flex-1 min-w-0 overflow-hidden">
              <ThreeViewport />
            </div>
            {activeMode === 'visual' && (
              <div className="w-36 flex-shrink-0 border-l border-gray-300 dark:border-gray-700">
                <ShapeSidebar />
              </div>
            )}
          </div>
        </div>

        {/* AI Panel — right side, fixed 360px */}
        {aiPanelOpen && (
          <div className="w-[360px] flex-shrink-0 border-l border-gray-300 dark:border-gray-700">
            <AIPanel />
          </div>
        )}
      </div>

      {/* Console — always mounted, animated height */}
      <div
        className="overflow-hidden border-t border-gray-300 transition-all duration-200 dark:border-gray-700"
        style={{ height: consoleOpen ? 180 : 0, flexShrink: 0 }}
      >
        <Console />
      </div>

      {/* Keyboard shortcuts overlay */}
      <ShortcutsModal />
    </div>
  );
}
