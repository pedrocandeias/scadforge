import { useEffect } from 'react';
import { useUIStore } from '../stores/ui-store';

interface ShortcutRow {
  keys: string;
  description: string;
}

interface ShortcutGroup {
  context: string;
  rows: ShortcutRow[];
}

const GROUPS: ShortcutGroup[] = [
  {
    context: 'Global',
    rows: [
      { keys: 'Ctrl+Z',        description: 'Undo'              },
      { keys: 'Ctrl+Shift+Z',  description: 'Redo'              },
      { keys: 'Ctrl+S',        description: 'Save project'       },
      { keys: 'Ctrl+Shift+S',  description: 'Save project as…'  },
      { keys: 'Ctrl+N',        description: 'New project'        },
      { keys: 'Ctrl+O',        description: 'Open project…'      },
      { keys: '?',             description: 'Show this panel'    },
    ],
  },
  {
    context: 'Visual Editor',
    rows: [
      { keys: 'G',             description: 'Translate (grab)'  },
      { keys: 'R',             description: 'Rotate'             },
      { keys: 'S',             description: 'Scale'              },
      { keys: 'Delete',        description: 'Delete selected'    },
      { keys: 'Double-click',  description: 'Rename object'      },
    ],
  },
  {
    context: 'Node Graph',
    rows: [
      { keys: 'Space',         description: 'Open node palette'  },
      { keys: 'Delete / Backspace', description: 'Delete selected node' },
      { keys: 'Ctrl+L',        description: 'Auto-layout (dagre)' },
      { keys: 'Ctrl+Z',        description: 'Undo node edit'     },
    ],
  },
  {
    context: 'Code Editor',
    rows: [
      { keys: 'Ctrl+Space',    description: 'Trigger completions' },
      { keys: 'Ctrl+/',        description: 'Toggle line comment'  },
      { keys: 'Alt+Shift+F',   description: 'Format document'      },
      { keys: 'F1',            description: 'Command palette'      },
    ],
  },
];

export function ShortcutsModal() {
  const { shortcutsOpen, setShortcutsOpen } = useUIStore();

  // Close on Escape
  useEffect(() => {
    if (!shortcutsOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShortcutsOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcutsOpen, setShortcutsOpen]);

  if (!shortcutsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={(e) => { if (e.target === e.currentTarget) setShortcutsOpen(false); }}
    >
      <div className="max-h-[80vh] w-[560px] overflow-y-auto rounded-lg border border-gray-600 bg-gray-800 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-700 px-5 py-3">
          <span className="text-sm font-semibold text-gray-100">Keyboard Shortcuts</span>
          <button
            onClick={() => setShortcutsOpen(false)}
            className="text-gray-400 hover:text-white"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Groups */}
        <div className="divide-y divide-gray-700">
          {GROUPS.map((group) => (
            <div key={group.context} className="px-5 py-3">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-400">
                {group.context}
              </div>
              <table className="w-full">
                <tbody>
                  {group.rows.map((row) => (
                    <tr key={row.keys} className="group">
                      <td className="w-44 py-0.5 pr-4">
                        <kbd className="rounded bg-gray-700 px-1.5 py-0.5 font-mono text-xs text-gray-200 group-hover:bg-gray-600">
                          {row.keys}
                        </kbd>
                      </td>
                      <td className="py-0.5 text-xs text-gray-300">{row.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
