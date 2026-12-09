import { primitiveDragType } from './placement';
import type { PrimitiveType } from '@openscad-studio/ui';

interface PrimitiveDef {
  type: PrimitiveType;
  label: string;
  icon: React.ReactNode;
}

// ── Icons ─────────────────────────────────────────────────────────────────

function BoxIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 10 L16 4 L28 10 L28 22 L16 28 L4 22 Z" />
      <path d="M4 10 L16 16 L28 10" />
      <path d="M16 16 L16 28" />
    </svg>
  );
}

function SphereIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="16" cy="16" r="11" />
      <ellipse cx="16" cy="16" rx="11" ry="5" />
      <path d="M16 5 L16 27" />
    </svg>
  );
}

function CylinderIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <ellipse cx="16" cy="9" rx="10" ry="4" />
      <ellipse cx="16" cy="23" rx="10" ry="4" />
      <path d="M6 9 L6 23" />
      <path d="M26 9 L26 23" />
    </svg>
  );
}

function ConeIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 4 L27 26 L5 26 Z" />
      <ellipse cx="16" cy="26" rx="11" ry="3" />
    </svg>
  );
}

function TorusIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <ellipse cx="16" cy="18" rx="12" ry="6" />
      <ellipse cx="16" cy="14" rx="12" ry="6" />
      <path d="M4 14 L4 18" />
      <path d="M28 14 L28 18" />
    </svg>
  );
}

function PyramidIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 4 L28 26 L4 26 Z" />
      <path d="M4 26 L16 22 L28 26" />
      <path d="M16 4 L16 22" strokeDasharray="3 2" />
    </svg>
  );
}

function WedgeIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 26 L28 26 L4 6 Z" />
      <path d="M4 26 L28 26" />
      <path d="M28 26 L16 26 L8 16" strokeDasharray="3 2" />
    </svg>
  );
}

function TubeIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <ellipse cx="16" cy="8" rx="10" ry="4" />
      <ellipse cx="16" cy="24" rx="10" ry="4" />
      <ellipse cx="16" cy="8" rx="5" ry="2" />
      <ellipse cx="16" cy="24" rx="5" ry="2" />
      <path d="M6 8 L6 24" />
      <path d="M26 8 L26 24" />
      <path d="M11 8 L11 24" />
      <path d="M21 8 L21 24" />
    </svg>
  );
}

function RoundedBoxIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="5" y="7" width="22" height="18" rx="4" ry="4" />
      <path d="M5 13 L5 19" strokeOpacity="0.4" />
      <path d="M27 13 L27 19" strokeOpacity="0.4" />
    </svg>
  );
}

function RoofIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 24 L16 8 L28 24 Z" />
      <path d="M8 24 L8 20 L16 8" strokeDasharray="3 2" />
      <path d="M8 20 L20 20" strokeDasharray="3 2" />
      <path d="M20 20 L28 24" strokeDasharray="3 2" />
    </svg>
  );
}

function RoundRoofIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M4 24 Q4 8 16 8 Q28 8 28 24" />
      <path d="M4 24 L28 24" />
      <path d="M8 24 Q8 14 16 14 Q24 14 24 24" strokeDasharray="3 2" />
    </svg>
  );
}

function HalfSphereIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M5 20 Q5 7 16 7 Q27 7 27 20" />
      <ellipse cx="16" cy="20" rx="11" ry="4" />
    </svg>
  );
}

function RingIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <ellipse cx="16" cy="16" rx="12" ry="5" />
      <ellipse cx="16" cy="14" rx="12" ry="5" />
      <ellipse cx="16" cy="16" rx="6" ry="2.5" />
      <ellipse cx="16" cy="14" rx="6" ry="2.5" />
      <path d="M4 14 L4 16" />
      <path d="M28 14 L28 16" />
      <path d="M10 14 L10 16" />
      <path d="M22 14 L22 16" />
    </svg>
  );
}

function PolygonIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      {/* Hexagon top face */}
      <path d="M16 5 L25 10 L25 20 L16 25 L7 20 L7 10 Z" />
      {/* Depth lines */}
      <path d="M7 20 L4 23" strokeDasharray="3 2" />
      <path d="M25 20 L28 23" />
      <path d="M16 25 L16 28" />
      <path d="M4 23 L16 28 L28 23" strokeDasharray="3 2" />
    </svg>
  );
}

function IcosahedronIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 4 L27 12 L23 25 L9 25 L5 12 Z" />
      <path d="M16 4 L16 25" strokeDasharray="3 2" />
      <path d="M5 12 L27 12" strokeDasharray="3 2" />
      <path d="M5 12 L23 25" strokeDasharray="3 2" />
      <path d="M27 12 L9 25" strokeDasharray="3 2" />
    </svg>
  );
}

function TextIcon() {
  return (
    <svg viewBox="0 0 32 32" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M6 8 L26 8" />
      <path d="M16 8 L16 24" />
      <path d="M10 24 L22 24" />
    </svg>
  );
}

// ── Categories ────────────────────────────────────────────────────────────

interface Category {
  label: string;
  items: PrimitiveDef[];
}

const CATEGORIES: Category[] = [
  {
    label: 'Basic',
    items: [
      { type: 'box', label: 'Box', icon: <BoxIcon /> },
      { type: 'sphere', label: 'Sphere', icon: <SphereIcon /> },
      { type: 'cylinder', label: 'Cylinder', icon: <CylinderIcon /> },
      { type: 'cone', label: 'Cone', icon: <ConeIcon /> },
      { type: 'torus', label: 'Torus', icon: <TorusIcon /> },
    ],
  },
  {
    label: 'Extruded',
    items: [
      { type: 'pyramid', label: 'Pyramid', icon: <PyramidIcon /> },
      { type: 'wedge', label: 'Wedge', icon: <WedgeIcon /> },
      { type: 'polygon', label: 'Polygon', icon: <PolygonIcon /> },
      { type: 'roof', label: 'Roof', icon: <RoofIcon /> },
      { type: 'round-roof', label: 'Round Roof', icon: <RoundRoofIcon /> },
    ],
  },
  {
    label: 'Special',
    items: [
      { type: 'tube', label: 'Tube', icon: <TubeIcon /> },
      { type: 'ring', label: 'Ring', icon: <RingIcon /> },
      { type: 'half-sphere', label: 'Half Sphere', icon: <HalfSphereIcon /> },
      { type: 'rounded-box', label: 'Round Box', icon: <RoundedBoxIcon /> },
      { type: 'icosahedron', label: 'Icosahedron', icon: <IcosahedronIcon /> },
      { type: 'text', label: 'Text', icon: <TextIcon /> },
    ],
  },
];

interface Props {
  onAdd: (type: PrimitiveType) => void;
}

export function PrimitiveLibrary({ onAdd }: Props) {
  return (
    <div
      id="shape-sidebar"
      className="flex h-full flex-col border-r border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"
    >
      <div className="border-b border-gray-200 dark:border-gray-700 px-3 py-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Shapes
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {CATEGORIES.map((cat) => (
          <div key={cat.label}>
            <p className="mb-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-600">
              {cat.label}
            </p>
            <div className="grid grid-cols-2 gap-1">
              {cat.items.map(({ type, label, icon }) => (
                <button
                  key={type}
                  data-testid={`add-${type}`}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('primitive-type', type);
                    e.dataTransfer.setData(primitiveDragType(type), type);
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  onClick={() => onAdd(type)}
                  className="flex flex-col items-center gap-1 rounded p-2 text-gray-700 dark:text-gray-300
                             transition-colors hover:bg-gray-200 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white
                             active:bg-blue-700 cursor-grab active:cursor-grabbing"
                  title={`Add ${label} — drag to place in viewport`}
                >
                  {icon}
                  <span className="text-[10px] leading-tight text-center">{label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
