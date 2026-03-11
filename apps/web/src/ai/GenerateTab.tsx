import { useRef, useState } from 'react';
import { useAIStore } from '../stores/ai-store';
import { useHistoryStore } from '../stores/history-store';
import { useSourceStore } from '../stores/source-store';
import { streamCompletion, extractOpenSCADCode } from './ai-client';
import { CodeEditCommand } from '../commands/CodeEditCommand';

const SYSTEM_PROMPT =
  `You are an expert OpenSCAD programmer. Generate clean, idiomatic OpenSCAD code based on the user's description.

Return ONLY the OpenSCAD code wrapped in a single \`\`\`openscad code block, with no extra explanation before or after.`;

export function GenerateTab() {
  const { pendingSource, setPendingSource, isLoading, setLoading } = useAIStore();
  const [description, setDescription] = useState('');
  const [streamedText, setStreamedText] = useState('');
  const [error, setError]               = useState('');
  const abortRef = useRef<AbortController | null>(null);

  async function generate() {
    const desc = description.trim();
    if (!desc || isLoading) return;

    setStreamedText('');
    setError('');
    setPendingSource(null);
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let full = '';

    await streamCompletion(
      [{ role: 'user', content: desc }],
      SYSTEM_PROMPT,
      {
        onToken: (token) => {
          full += token;
          setStreamedText(full);
        },
        onDone: () => {
          const code = extractOpenSCADCode(full);
          if (code) {
            setPendingSource(code);
          } else {
            setError('Could not extract OpenSCAD code from response.');
          }
          setStreamedText('');
          setLoading(false);
        },
        onError: (err) => {
          setError(err);
          setStreamedText('');
          setLoading(false);
        },
      },
      controller.signal,
    );
    abortRef.current = null;
  }

  function apply() {
    if (!pendingSource) return;
    const before = useSourceStore.getState().source;
    useHistoryStore.getState().execute(new CodeEditCommand(before, pendingSource, 'code'));
    setPendingSource(null);
    setDescription('');
  }

  function discard() {
    setPendingSource(null);
  }

  function stop() {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setStreamedText('');
  }

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      {/* Description input */}
      <div>
        <label className="mb-1 block text-xs font-medium text-gray-400">
          Describe the 3D model you want to create
        </label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. A hollow cylinder 40mm tall with 20mm outer radius and 2mm wall thickness"
          rows={4}
          className="w-full resize-none rounded border border-gray-600 bg-gray-800 px-2 py-1.5 text-xs text-gray-200 placeholder-gray-500 focus:border-blue-500 focus:outline-none"
        />
      </div>

      <div className="flex gap-2">
        {isLoading ? (
          <button
            onClick={stop}
            className="flex-1 rounded bg-red-700/80 py-1.5 text-xs text-white hover:bg-red-600"
          >
            Stop
          </button>
        ) : (
          <button
            onClick={() => void generate()}
            disabled={!description.trim()}
            className="flex-1 rounded bg-blue-600 py-1.5 text-xs text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Generate
          </button>
        )}
      </div>

      {/* Streaming progress */}
      {streamedText && (
        <div className="flex-1 overflow-auto rounded border border-gray-700 bg-gray-950 p-2">
          <pre className="text-[11px] font-mono text-gray-300">{streamedText}</pre>
          <span className="inline-block h-2 w-1 animate-pulse bg-blue-400" />
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded border border-red-800/60 bg-red-900/30 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Preview */}
      {pendingSource && (
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-400">Generated code</span>
            <div className="flex gap-1">
              <button
                onClick={discard}
                className="rounded px-2 py-0.5 text-[10px] text-gray-500 hover:bg-gray-700 hover:text-gray-200"
              >
                Discard
              </button>
              <button
                onClick={apply}
                className="rounded bg-green-700/80 px-2 py-0.5 text-[10px] text-green-100 hover:bg-green-600"
              >
                Apply to Editor
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-auto rounded border border-gray-600 bg-gray-950 p-2">
            <pre className="text-[11px] font-mono text-gray-100">{pendingSource}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
