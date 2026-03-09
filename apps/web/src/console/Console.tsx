import { useRenderStore } from '../stores/render-store';

type LineKind = 'echo' | 'warning' | 'error' | 'info';

function classifyLine(line: string): LineKind {
  const t = line.trimStart();
  if (t.startsWith('ECHO:'))    return 'echo';
  if (t.startsWith('WARNING:')) return 'warning';
  if (t.startsWith('ERROR:'))   return 'error';
  return 'info';
}

const KIND_CLASS: Record<LineKind, string> = {
  echo:    'text-gray-800 dark:text-gray-100',
  warning: 'text-yellow-400',
  error:   'text-red-400',
  info:    'text-gray-400 dark:text-gray-500',
};

export function Console() {
  const { log, error, renderTime, clearLog } = useRenderStore();

  // Build structured line list from log + error
  const lines: { text: string; kind: LineKind }[] = [];

  if (log) {
    for (const raw of log.split('\n')) {
      if (!raw.trim()) continue;
      lines.push({ text: raw, kind: classifyLine(raw) });
    }
  }
  if (error) {
    lines.push({ text: error, kind: 'error' });
  }

  return (
    <div
      data-testid="console-panel"
      className="flex h-full flex-col bg-gray-50 dark:bg-gray-950"
    >
      {/* Header */}
      <div className="flex flex-shrink-0 items-center border-b border-gray-200 dark:border-gray-700 px-3 py-1">
        <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">Console</span>

        {renderTime !== null && (
          <span className="ml-3 text-xs text-gray-400 dark:text-gray-500">
            Rendered in {renderTime.toFixed(1)}s
          </span>
        )}

        <div className="flex-1" />

        <button
          onClick={clearLog}
          className="rounded px-2 py-0.5 text-xs text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300"
          title="Clear console"
        >
          Clear
        </button>
      </div>

      {/* Output */}
      <div className="flex-1 overflow-auto p-2 font-mono text-xs">
        {lines.length === 0 ? (
          <span className="text-gray-400 dark:text-gray-600">No output.</span>
        ) : (
          lines.map((l, i) => (
            <div key={i} className={KIND_CLASS[l.kind]}>
              {l.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
