import { objectBounds } from './object-geometry';
import { useSceneStore } from '../stores/scene-store';
import { useHistoryStore } from '../stores/history-store';
import { DuplicateCommand } from '../commands/DuplicateCommand';
import { MirrorCommand, type MirrorAxis } from '../commands/MirrorCommand';
import { SetColorCommand } from '../commands/SetColorCommand';
import { BooleanGroupCommand, type BooleanGroupOp } from '../commands/BooleanGroupCommand';
import { UnGroupCommand } from '../commands/UnGroupCommand';
import { AlignCommand, type AlignType } from '../commands/AlignCommand';

// ── SVG Icons ─────────────────────────────────────────────────────────────

function DuplicateIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <rect x="5" y="5" width="8" height="8" rx="1" />
      <path d="M3 11V3h8" />
    </svg>
  );
}

function MirrorIcon({ axis }: { axis: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      {axis === 'x' && (
        <>
          <line x1="8" y1="2" x2="8" y2="14" strokeDasharray="2 1.5" />
          <path d="M2 8 L5 5 L5 11 Z" fill="currentColor" stroke="none" />
          <path d="M14 8 L11 5 L11 11 Z" fill="currentColor" stroke="none" />
        </>
      )}
      {axis === 'y' && (
        <>
          <line x1="2" y1="8" x2="14" y2="8" strokeDasharray="2 1.5" />
          <path d="M8 2 L5 5 L11 5 Z" fill="currentColor" stroke="none" />
          <path d="M8 14 L5 11 L11 11 Z" fill="currentColor" stroke="none" />
        </>
      )}
      {axis === 'z' && (
        <>
          <line x1="8" y1="2" x2="8" y2="14" strokeDasharray="2 1.5" />
          <rect x="2" y="5" width="4" height="6" rx="0.5" />
          <rect x="10" y="5" width="4" height="6" rx="0.5" strokeDasharray="2 1" />
        </>
      )}
    </svg>
  );
}

/** Union: two shapes merged (both filled) */
function UnionIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" stroke="none">
      <circle cx="6" cy="8" r="4.5" opacity="0.7" />
      <circle cx="10" cy="8" r="4.5" opacity="0.7" />
    </svg>
  );
}

/** Subtract/Difference: left shape minus the overlap */
function SubtractIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
    >
      <circle cx="6" cy="8" r="4.5" fill="currentColor" fillOpacity="0.75" stroke="none" />
      <circle
        cx="10"
        cy="8"
        r="4.5"
        fill="var(--toolbar-bg,#f9fafb)"
        stroke="currentColor"
        strokeWidth="1.3"
      />
    </svg>
  );
}

/** Intersect: only the overlapping region */
function IntersectIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
    >
      <circle cx="6" cy="8" r="4.5" />
      <circle cx="10" cy="8" r="4.5" />
      {/* Filled lens shape approximated by a path */}
      <path
        d="M8 3.56 A4.5 4.5 0 0 1 8 12.44 A4.5 4.5 0 0 1 8 3.56 Z"
        fill="currentColor"
        fillOpacity="0.75"
        stroke="none"
      />
    </svg>
  );
}

/** Hole: left shape solid, right shape punched out (red tint) */
function HoleIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="none">
      <circle cx="6" cy="8" r="4.5" fill="currentColor" fillOpacity="0.75" />
      <circle cx="10" cy="8" r="4.5" fill="#cc3333" fillOpacity="0.85" />
    </svg>
  );
}

/** Split/Ungroup: two shapes separating */
function SplitIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <rect x="1" y="5" width="6" height="6" rx="1" />
      <rect x="9" y="5" width="6" height="6" rx="1" />
      <path d="M6.5 8 L9.5 8" strokeDasharray="1.5 1.5" />
    </svg>
  );
}

function AlignLeftIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="3" y1="2" x2="3" y2="14" />
      <rect x="3" y="4" width="8" height="3" rx="0.5" />
      <rect x="3" y="9" width="5" height="3" rx="0.5" />
    </svg>
  );
}

function AlignCenterXIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="8" y1="2" x2="8" y2="14" />
      <rect x="4" y="4" width="8" height="3" rx="0.5" />
      <rect x="5.5" y="9" width="5" height="3" rx="0.5" />
    </svg>
  );
}

function AlignRightIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="13" y1="2" x2="13" y2="14" />
      <rect x="5" y="4" width="8" height="3" rx="0.5" />
      <rect x="8" y="9" width="5" height="3" rx="0.5" />
    </svg>
  );
}

function AlignTopIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="2" y1="3" x2="14" y2="3" />
      <rect x="4" y="3" width="3" height="8" rx="0.5" />
      <rect x="9" y="3" width="3" height="5" rx="0.5" />
    </svg>
  );
}

function AlignMiddleYIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="2" y1="8" x2="14" y2="8" />
      <rect x="4" y="4" width="3" height="8" rx="0.5" />
      <rect x="9" y="5.5" width="3" height="5" rx="0.5" />
    </svg>
  );
}

function AlignBottomIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="2" y1="13" x2="14" y2="13" />
      <rect x="4" y="5" width="3" height="8" rx="0.5" />
      <rect x="9" y="8" width="3" height="5" rx="0.5" />
    </svg>
  );
}

// ── Shared button style ────────────────────────────────────────────────────

const btn =
  'flex items-center justify-center rounded border border-gray-300 dark:border-gray-600 p-1 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

const segBtn =
  'flex items-center justify-center p-1 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed border-r border-gray-300 dark:border-gray-600 last:border-r-0 transition-colors';

// ── Component ──────────────────────────────────────────────────────────────

export function VisualToolbar() {
  const { scene } = useSceneStore();
  const { execute } = useHistoryStore();

  const hasSel = scene.selected.length > 0;
  const selObjs = scene.objects.filter((o) => scene.selected.includes(o.id));
  const selColor = selObjs[0]?.color ?? '#4a90d9';
  const mixedColors = selObjs.some((obj) => obj.color !== selColor);
  const canAlign = selObjs.length >= 2 && selObjs.every((obj) => objectBounds(obj) !== null);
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

  function handleBoolean(op: BooleanGroupOp) {
    if (scene.selected.length < 2) return;
    execute(new BooleanGroupCommand(op, scene.selected));
  }

  function handleUngroup() {
    if (!selIsGroup) return;
    execute(new UnGroupCommand(scene.selected[0]!));
  }

  function handleAlign(alignType: AlignType) {
    if (scene.selected.length < 2) return;
    execute(new AlignCommand(scene.selected, alignType));
  }

  const MIRRORS: { axis: MirrorAxis; label: string }[] = [
    { axis: 'x', label: 'X' },
    { axis: 'y', label: 'Y' },
    { axis: 'z', label: 'Z' },
  ];

  const ALIGNS: { t: AlignType; Icon: React.ComponentType; title: string }[] = [
    { t: 'left', Icon: AlignLeftIcon, title: 'Align left (X)' },
    { t: 'centerX', Icon: AlignCenterXIcon, title: 'Center X' },
    { t: 'right', Icon: AlignRightIcon, title: 'Align right (X)' },
    { t: 'front', Icon: AlignTopIcon, title: 'Align front (Y)' },
    { t: 'centerY', Icon: AlignMiddleYIcon, title: 'Center Y' },
    { t: 'back', Icon: AlignBottomIcon, title: 'Align back (Y)' },
    { t: 'bottom', Icon: AlignBottomIcon, title: 'Align bottom (Z)' },
    { t: 'centerZ', Icon: AlignMiddleYIcon, title: 'Center Z' },
    { t: 'top', Icon: AlignTopIcon, title: 'Align top (Z)' },
  ];

  return (
    <div
      id="visual-toolbar"
      className="flex flex-wrap items-center gap-1.5 border-b border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80 px-2 py-1.5"
    >
      {/* Duplicate */}
      <button
        id="btn-duplicate"
        title="Duplicate (Ctrl+D or D)"
        aria-label="Duplicate"
        disabled={!hasSel}
        onClick={handleDuplicate}
        className={btn}
      >
        <DuplicateIcon />
      </button>

      {/* Mirror */}
      <div
        id="btn-mirror"
        className="flex overflow-hidden rounded border border-gray-300 dark:border-gray-600"
      >
        {MIRRORS.map(({ axis, label }) => (
          <button
            key={axis}
            title={`Mirror copy across ${label}=0`}
            aria-label={`Mirror ${label}`}
            disabled={!hasSel}
            onClick={() => handleMirror(axis)}
            className={segBtn}
          >
            <MirrorIcon axis={axis} />
          </button>
        ))}
      </div>

      {/* Color picker */}
      <label
        id="btn-color"
        title="Object color"
        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded border border-gray-300 dark:border-gray-600 ${!hasSel ? 'opacity-40 pointer-events-none' : ''}`}
      >
        <input
          data-testid="color-picker"
          type="color"
          aria-label={mixedColors ? 'Object color (mixed selection)' : 'Object color'}
          className="sr-only"
          value={selColor}
          disabled={!hasSel}
          onChange={(e) => handleColorChange(e.target.value)}
        />
        <span
          className="block h-4 w-4 rounded"
          style={{
            background: mixedColors
              ? `linear-gradient(135deg, ${selColor} 50%, #888 50%)`
              : selColor,
          }}
        />
      </label>

      {/* Divider */}
      <div className="h-5 w-px bg-gray-300 dark:bg-gray-600" />

      {/* Boolean ops: Union / Subtract / Intersect / Hole */}
      <div
        id="btn-boolean"
        className="flex overflow-hidden rounded border border-gray-300 dark:border-gray-600"
      >
        {(
          [
            { op: 'union' as BooleanGroupOp, Icon: UnionIcon, title: 'Union (merge selected)' },
            {
              op: 'difference' as BooleanGroupOp,
              Icon: SubtractIcon,
              title: 'Subtract (first minus rest)',
            },
            {
              op: 'intersection' as BooleanGroupOp,
              Icon: IntersectIcon,
              title: 'Intersect (overlap only)',
            },
            { op: 'hole' as BooleanGroupOp, Icon: HoleIcon, title: 'Hole (punch out of first)' },
          ] as const
        ).map(({ op, Icon, title }) => (
          <button
            key={op}
            title={title}
            disabled={scene.selected.length < 2}
            onClick={() => handleBoolean(op)}
            className={segBtn}
          >
            <Icon />
          </button>
        ))}
      </div>

      {/* Split / Ungroup */}
      <button
        id="btn-split"
        title="Ungroup / split"
        disabled={!selIsGroup}
        onClick={handleUngroup}
        className={btn}
      >
        <SplitIcon />
      </button>

      {/* Divider */}
      <div className="h-5 w-px bg-gray-300 dark:bg-gray-600" />

      {/* Align */}
      <div
        id="btn-align"
        className="flex overflow-hidden rounded border border-gray-300 dark:border-gray-600"
      >
        {ALIGNS.map(({ t, Icon, title }) => (
          <button
            key={t}
            title={canAlign ? title : 'Select at least two objects with supported geometry'}
            aria-label={title}
            disabled={!canAlign}
            onClick={() => handleAlign(t)}
            className={segBtn}
          >
            <Icon />
          </button>
        ))}
      </div>
    </div>
  );
}
