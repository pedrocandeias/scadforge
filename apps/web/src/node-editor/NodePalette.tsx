import { useState, useEffect, useRef, useCallback } from 'react';
import { PALETTE_GROUPS, NODE_DEFS, CATEGORY_COLORS } from './nodeDefs';

interface NodePaletteProps {
  onClose: () => void;
  onSelect: (nodeType: string) => void;
}

export function NodePalette({ onClose, onSelect }: NodePaletteProps) {
  const [query, setQuery]       = useState('');
  const [focusedIdx, setFocusedIdx] = useState(0);
  const inputRef    = useRef<HTMLInputElement>(null);
  const listRef     = useRef<HTMLDivElement>(null);
  const itemRefs    = useRef<(HTMLButtonElement | null)[]>([]);

  // Auto-focus search input on open
  useEffect(() => { inputRef.current?.focus(); }, []);

  // Build filtered flat list (for keyboard navigation)
  const q = query.toLowerCase();
  const filtered = PALETTE_GROUPS.map((group) => ({
    ...group,
    types: group.types.filter((t) => {
      if (!q) return true;
      const def = NODE_DEFS[t];
      return t.includes(q) || (def?.label.toLowerCase().includes(q) ?? false);
    }),
  })).filter((g) => g.types.length > 0);

  const flatTypes: string[] = filtered.flatMap((g) => g.types);

  // Reset selection to 0 when query changes
  useEffect(() => { setFocusedIdx(0); }, [query]);

  // Scroll focused item into view
  useEffect(() => {
    itemRefs.current[focusedIdx]?.scrollIntoView({ block: 'nearest' });
  }, [focusedIdx]);

  const confirmSelection = useCallback(
    (type: string) => { onSelect(type); onClose(); },
    [onSelect, onClose],
  );

  // Keyboard handler on the input field
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      switch (e.key) {
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
        case 'ArrowDown':
          e.preventDefault();
          setFocusedIdx((i) => Math.min(i + 1, flatTypes.length - 1));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setFocusedIdx((i) => Math.max(i - 1, 0));
          break;
        case 'Enter': {
          e.preventDefault();
          const t = flatTypes[focusedIdx];
          if (t) confirmSelection(t);
          break;
        }
      }
    },
    [flatTypes, focusedIdx, onClose, confirmSelection],
  );

  // Build flat item index map for highlighted state
  const flatIdx: Record<string, number> = {};
  flatTypes.forEach((t, i) => { flatIdx[t] = i; });

  itemRefs.current = [];

  return (
    <div
      data-testid="node-search"
      className="flex w-64 flex-col overflow-hidden rounded-lg border border-gray-600 bg-gray-800 shadow-2xl"
    >
      {/* Search input */}
      <div className="border-b border-gray-700 px-3 py-2">
        <input
          ref={inputRef}
          className="w-full bg-transparent text-sm text-gray-200 placeholder-gray-500 focus:outline-none"
          placeholder="Search nodes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>

      {/* Results */}
      <div ref={listRef} className="max-h-96 overflow-y-auto py-1">
        {filtered.length === 0 && (
          <div className="px-3 py-4 text-center text-xs text-gray-500">No results</div>
        )}
        {filtered.map((group) => (
          <div key={group.category}>
            <div className="px-3 py-1 text-xs font-semibold uppercase tracking-wider text-gray-500">
              {group.label}
            </div>
            {group.types.map((t) => {
              const def   = NODE_DEFS[t];
              const color = CATEGORY_COLORS[group.category] ?? '#2a2a2a';
              const idx   = flatIdx[t] ?? 0;
              const isFocused = idx === focusedIdx;
              return (
                <button
                  key={t}
                  ref={(el) => { itemRefs.current[idx] = el; }}
                  className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-gray-200 ${
                    isFocused ? 'bg-blue-600' : 'hover:bg-gray-700'
                  }`}
                  onMouseEnter={() => setFocusedIdx(idx)}
                  onClick={() => confirmSelection(t)}
                >
                  <span
                    className="h-2.5 w-2.5 flex-shrink-0 rounded-sm"
                    style={{ backgroundColor: color }}
                  />
                  {def?.label ?? t}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
