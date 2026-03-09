import { useEffect, useRef, useCallback } from 'react';
import MonacoEditor, { loader } from '@monaco-editor/react';
import type { Monaco } from '@monaco-editor/react';
import type { editor } from 'monaco-editor';
import * as monacoEditor from 'monaco-editor';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import { useSourceStore } from '../stores/source-store';
import { useRenderStore } from '../stores/render-store';
import { useUIStore } from '../stores/ui-store';
import { registerOpenSCADLanguage } from './openscad-language';
import { registerLSPProviders } from './lsp-client';

// ── Monaco web worker setup ────────────────────────────────────────────────
// Must be configured before loader.config() so Monaco can offload its
// tokenization and editing services to a dedicated worker thread.
// Monaco augments Window.MonacoEnvironment with its own Environment type.
window.MonacoEnvironment = {
  getWorker() {
    return new editorWorker();
  },
};

// ── Monaco loader config ───────────────────────────────────────────────────
// Pass the already-imported monaco instance instead of loading from CDN or a
// path. This works reliably with pnpm workspaces and Vite's dev server.
loader.config({ monaco: monacoEditor });

// ── CodeEditor ─────────────────────────────────────────────────────────────

export function CodeEditor() {
  const { source, setSource } = useSourceStore();
  const { error }             = useRenderStore();
  const { theme }             = useUIStore();

  const editorRef   = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef   = useRef<Monaco | null>(null);
  const timerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);
  /**
   * Set to true while we programmatically call model.setValue() so that
   * the onChange handler knows to ignore the resulting content-change event.
   */
  const isProgrammaticRef = useRef(false);

  // ── Language registration ────────────────────────────────────────────────
  const beforeMount = useCallback((monacoInstance: Monaco) => {
    registerOpenSCADLanguage(monacoInstance);
    registerLSPProviders(monacoInstance);
  }, []);

  // ── Editor mount ─────────────────────────────────────────────────────────
  const onMount = useCallback(
    (ed: editor.IStandaloneCodeEditor, monacoInstance: Monaco) => {
      editorRef.current  = ed;
      monacoRef.current  = monacoInstance;
    },
    [],
  );

  // ── onChange: debounce → setSource ────────────────────────────────────────
  const onChange = useCallback(
    (value: string | undefined) => {
      if (isProgrammaticRef.current) return; // skip external setValue()
      if (value === undefined) return;
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setSource(value, 'code');
      }, 500);
    },
    [setSource],
  );

  // ── External source changes → update editor ───────────────────────────────
  useEffect(() => {
    const unsub = useSourceStore.subscribe((state, prev) => {
      // Only react to changes that didn't originate from this editor
      if (state.source === prev.source) return;
      if (state.syncOrigin === 'code') return;

      const ed = editorRef.current;
      if (!ed) return;

      const model = ed.getModel();
      if (!model) return;
      if (model.getValue() === state.source) return; // already in sync

      isProgrammaticRef.current = true;
      model.setValue(state.source);
      isProgrammaticRef.current = false;
    });

    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // ── Render errors → Monaco markers ────────────────────────────────────────
  useEffect(() => {
    const monaco = monacoRef.current;
    const ed     = editorRef.current;
    if (!monaco || !ed) return;

    const model = ed.getModel();
    if (!model) return;

    if (!error) {
      monaco.editor.setModelMarkers(model, 'openscad', []);
      return;
    }

    // Parse a line number hint from the error string if available (e.g. "line 3:")
    const lineMatch = /line[: ]+(\d+)/i.exec(error);
    const line = lineMatch ? parseInt(lineMatch[1]!, 10) : 1;

    monaco.editor.setModelMarkers(model, 'openscad', [
      {
        severity:        monaco.MarkerSeverity.Error,
        startLineNumber: line,
        startColumn:     1,
        endLineNumber:   line,
        endColumn:       model.getLineMaxColumn(line) || 80,
        message:         error,
      },
    ]);
  }, [error]);

  return (
    <div data-testid="code-editor" className="flex h-full w-full flex-col bg-gray-900">
      <MonacoEditor
        defaultValue={source}
        language="openscad"
        theme={theme === 'dark' ? 'openscad-dark' : 'vs'}
        beforeMount={beforeMount}
        onMount={onMount}
        onChange={onChange}
        options={{
          fontSize:           13,
          fontFamily:         '"Cascadia Code", "Fira Code", "JetBrains Mono", Consolas, monospace',
          fontLigatures:      true,
          lineNumbers:        'on',
          minimap:            { enabled: true },
          scrollBeyondLastLine: false,
          wordWrap:           'on',
          tabSize:            4,
          insertSpaces:       true,
          renderWhitespace:   'selection',
          smoothScrolling:    true,
          cursorBlinking:     'smooth',
          cursorSmoothCaretAnimation: 'on',
          formatOnPaste:      true,
          automaticLayout:    true,
          padding:            { top: 8, bottom: 8 },
        }}
      />
    </div>
  );
}
