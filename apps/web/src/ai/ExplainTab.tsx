import { useRef, useState } from 'react';
import { useRenderStore } from '../stores/render-store';
import { useSourceStore } from '../stores/source-store';
import { useHistoryStore } from '../stores/history-store';
import { streamCompletion, extractOpenSCADCode } from './ai-client';
import { CodeEditCommand } from '../commands/CodeEditCommand';
import { MessageRenderer } from './MessageRenderer';

const SYSTEM_PROMPT =
  `You are an expert OpenSCAD programmer helping to debug and fix errors.
Explain clearly what is causing the error and provide a corrected version of the code.
Always wrap the fixed code in a \`\`\`openscad code block.`;

export function ExplainTab() {
  const { error } = useRenderStore();
  const [content, setContent]   = useState('');
  const [streaming, setStreaming] = useState(false);
  const [loading, setLoading]   = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  async function explainAndFix() {
    if (!error) return;
    const source = useSourceStore.getState().source;

    setContent('');
    setLoading(true);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const prompt = `Error from OpenSCAD renderer:\n\`\`\`\n${error}\n\`\`\`\n\nSource code:\n\`\`\`openscad\n${source}\n\`\`\`\n\nExplain the error and provide a fixed version.`;

    let full = '';
    await streamCompletion(
      [{ role: 'user', content: prompt }],
      SYSTEM_PROMPT,
      {
        onToken: (token) => {
          full += token;
          setContent(full);
        },
        onDone: () => {
          setContent(full);
          setStreaming(false);
          setLoading(false);
        },
        onError: (err) => {
          setContent(`⚠ ${err}`);
          setStreaming(false);
          setLoading(false);
        },
      },
      controller.signal,
    );
    abortRef.current = null;
  }

  function applyFix() {
    const code = extractOpenSCADCode(content);
    if (!code) return;
    const before = useSourceStore.getState().source;
    useHistoryStore.getState().execute(new CodeEditCommand(before, code, 'code'));
  }

  function stop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setLoading(false);
  }

  const fixedCode = content && !streaming ? extractOpenSCADCode(content) : null;

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      {/* Error display */}
      {error ? (
        <div className="rounded border border-red-800/60 bg-red-900/20 px-3 py-2 text-[11px] font-mono text-red-300 break-all">
          {error}
        </div>
      ) : (
        <div className="rounded border border-gray-700 bg-gray-800/40 px-3 py-3 text-center text-xs text-gray-500">
          No errors — your model is rendering successfully.
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2">
        {loading ? (
          <button
            onClick={stop}
            className="flex-1 rounded bg-red-700/80 py-1.5 text-xs text-white hover:bg-red-600"
          >
            Stop
          </button>
        ) : (
          <button
            onClick={() => void explainAndFix()}
            disabled={!error}
            className="flex-1 rounded bg-blue-600 py-1.5 text-xs text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Explain &amp; Fix
          </button>
        )}
        {fixedCode && (
          <button
            onClick={applyFix}
            className="rounded bg-green-700/80 px-3 py-1.5 text-xs text-green-100 hover:bg-green-600"
          >
            Apply Fix
          </button>
        )}
      </div>

      {/* Explanation */}
      {content && (
        <div className="flex-1 overflow-y-auto rounded border border-gray-700 bg-gray-800/30 p-2">
          <MessageRenderer content={content} isStreaming={streaming} />
          {streaming && (
            <span className="mt-1 inline-block h-2 w-1 animate-pulse bg-blue-400" />
          )}
        </div>
      )}
    </div>
  );
}
