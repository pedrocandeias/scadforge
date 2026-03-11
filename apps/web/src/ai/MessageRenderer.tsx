import { useCallback } from 'react';
import { useHistoryStore } from '../stores/history-store';
import { useSourceStore } from '../stores/source-store';
import { CodeEditCommand } from '../commands/CodeEditCommand';

interface Segment {
  isCode: boolean;
  language: string;
  text: string;
}

function parseSegments(content: string): Segment[] {
  const segments: Segment[] = [];
  const re = /```(\w*)\n([\s\S]*?)```/g;
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(content)) !== null) {
    if (m.index > last) {
      segments.push({ isCode: false, language: '', text: content.slice(last, m.index) });
    }
    segments.push({ isCode: true, language: m[1] ?? '', text: m[2] ?? '' });
    last = m.index + m[0].length;
  }
  if (last < content.length) {
    segments.push({ isCode: false, language: '', text: content.slice(last) });
  }
  return segments;
}

interface Props {
  content: string;
  isStreaming?: boolean | undefined;
}

export function MessageRenderer({ content, isStreaming }: Props) {
  const apply = useCallback((code: string) => {
    const before = useSourceStore.getState().source;
    useHistoryStore.getState().execute(new CodeEditCommand(before, code, 'code'));
  }, []);

  const copy = useCallback((code: string) => {
    void navigator.clipboard.writeText(code);
  }, []);

  const segments = isStreaming === true
    ? [{ isCode: false, language: '', text: content }]
    : parseSegments(content);

  return (
    <div className="text-xs leading-relaxed text-gray-200">
      {segments.map((seg, i) => {
        if (!seg.isCode) {
          return (
            <span key={i} className="whitespace-pre-wrap">
              {seg.text}
            </span>
          );
        }

        const isOpenSCAD = seg.language === 'openscad' || seg.language === '';
        return (
          <div key={i} className="my-2 overflow-hidden rounded border border-gray-600 bg-gray-950">
            {/* Code block header */}
            <div className="flex items-center justify-between border-b border-gray-700 px-2 py-1">
              <span className="text-[10px] font-medium text-gray-500">
                {seg.language || 'openscad'}
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => copy(seg.text)}
                  className="rounded px-1.5 py-0.5 text-[10px] text-gray-400 hover:bg-gray-700 hover:text-gray-200"
                >
                  Copy
                </button>
                {isOpenSCAD && (
                  <button
                    onClick={() => apply(seg.text.trimEnd())}
                    className="rounded bg-blue-700/70 px-1.5 py-0.5 text-[10px] text-blue-200 hover:bg-blue-600 hover:text-white"
                  >
                    Apply
                  </button>
                )}
              </div>
            </div>
            <pre className="overflow-x-auto p-2 text-[11px] font-mono leading-snug text-gray-100">
              {seg.text}
            </pre>
          </div>
        );
      })}
    </div>
  );
}
