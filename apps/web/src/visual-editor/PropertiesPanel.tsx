import { useState, useEffect } from 'react';
import type { SceneObject, PrimitiveParams } from '@openscad-studio/ui';
import { useHistoryStore } from '../stores/history-store';
import { useSceneStore } from '../stores/scene-store';
import { ChangeParamCommand } from '../commands/ChangeParamCommand';
import { TransformCommand } from '../commands/TransformCommand';

// ── Reusable numeric input ────────────────────────────────────────────────────

function NumericField({
  label,
  value,
  step = 1,
  onCommit,
}: {
  label: string;
  value: number;
  step?: number;
  onCommit: (n: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  function commit() {
    const n = parseFloat(draft);
    if (!isNaN(n) && n !== value) {
      onCommit(n);
    } else {
      setDraft(String(value));
    }
  }

  return (
    <div className="flex items-center gap-1">
      <span className="w-5 shrink-0 text-right text-gray-400 dark:text-gray-500 text-xs">
        {label}
      </span>
      <input
        type="number"
        aria-label={label}
        step={step}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="w-full rounded bg-gray-200 dark:bg-gray-700 px-1 py-0.5 text-xs text-gray-800 dark:text-gray-100
                   focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
    </div>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="mb-3">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
        {title}
      </div>
      <div className="space-y-1">{children}</div>
    </section>
  );
}

// ── Properties panel ─────────────────────────────────────────────────────────

interface Props {
  obj: SceneObject;
}

function PanelContent({ obj }: Props) {
  const { execute } = useHistoryStore();

  // Read latest state from store at commit time to get correct "before" value.
  function getLatestObj(): SceneObject | undefined {
    return useSceneStore.getState().scene.objects.find((o) => o.id === obj.id);
  }

  // ── Transform commits ────────────────────────────────────────────────────

  function commitPosition(axis: 'x' | 'y' | 'z', n: number) {
    const current = getLatestObj();
    if (!current) return;
    const before = current.transform;
    const after = { ...before, position: { ...before.position, [axis]: n } };
    execute(new TransformCommand(obj.id, before, after));
  }

  function commitRotation(axis: 'x' | 'y' | 'z', n: number) {
    const current = getLatestObj();
    if (!current) return;
    const before = current.transform;
    const after = { ...before, rotation: { ...before.rotation, [axis]: n } };
    execute(new TransformCommand(obj.id, before, after));
  }

  function commitScale(axis: 'x' | 'y' | 'z', n: number) {
    const current = getLatestObj();
    if (!current) return;
    const before = current.transform;
    const after = { ...before, scale: { ...before.scale, [axis]: n } };
    execute(new TransformCommand(obj.id, before, after));
  }

  const { position: pos, rotation: rot, scale: scl } = obj.transform;

  // ── Type-specific param commits ───────────────────────────────────────────

  function commitSphere(key: keyof PrimitiveParams['sphere'], n: number) {
    const current = getLatestObj();
    if (!current || current.type !== 'sphere') return;
    const before = current.params as PrimitiveParams['sphere'];
    const after: PrimitiveParams['sphere'] = { ...before, [key]: n };
    execute(new ChangeParamCommand<'sphere'>(obj.id, before, after));
  }

  function commitBox(key: keyof Omit<PrimitiveParams['box'], 'center'>, n: number) {
    const current = getLatestObj();
    if (!current || current.type !== 'box') return;
    const before = current.params as PrimitiveParams['box'];
    const after: PrimitiveParams['box'] = { ...before, [key]: n };
    execute(new ChangeParamCommand<'box'>(obj.id, before, after));
  }

  function commitCylinder(key: keyof PrimitiveParams['cylinder'], n: number) {
    const current = getLatestObj();
    if (!current || current.type !== 'cylinder') return;
    const before = current.params as PrimitiveParams['cylinder'];
    const after: PrimitiveParams['cylinder'] = { ...before, [key]: n };
    execute(new ChangeParamCommand<'cylinder'>(obj.id, before, after));
  }

  function commitCone(key: keyof PrimitiveParams['cone'], n: number) {
    const current = getLatestObj();
    if (!current || current.type !== 'cone') return;
    const before = current.params as PrimitiveParams['cone'];
    const after: PrimitiveParams['cone'] = { ...before, [key]: n };
    execute(new ChangeParamCommand<'cone'>(obj.id, before, after));
  }

  function commitTorus(key: keyof PrimitiveParams['torus'], n: number) {
    const current = getLatestObj();
    if (!current || current.type !== 'torus') return;
    const before = current.params as PrimitiveParams['torus'];
    const after: PrimitiveParams['torus'] = { ...before, [key]: n };
    execute(new ChangeParamCommand<'torus'>(obj.id, before, after));
  }

  // ── Type-specific fields ─────────────────────────────────────────────────

  function TypeParams() {
    switch (obj.type) {
      case 'sphere': {
        const p = obj.params as PrimitiveParams['sphere'];
        return (
          <Section title="Sphere">
            <NumericField
              label="r"
              value={p.radius}
              step={0.5}
              onCommit={(n) => commitSphere('radius', n)}
            />
            <NumericField
              label="$fn"
              value={p.fn}
              step={4}
              onCommit={(n) => commitSphere('fn', n)}
            />
          </Section>
        );
      }
      case 'box': {
        const p = obj.params as PrimitiveParams['box'];
        return (
          <Section title="Box">
            <NumericField
              label="W"
              value={p.width}
              step={1}
              onCommit={(n) => commitBox('width', n)}
            />
            <NumericField
              label="H"
              value={p.height}
              step={1}
              onCommit={(n) => commitBox('height', n)}
            />
            <NumericField
              label="D"
              value={p.depth}
              step={1}
              onCommit={(n) => commitBox('depth', n)}
            />
          </Section>
        );
      }
      case 'cylinder': {
        const p = obj.params as PrimitiveParams['cylinder'];
        return (
          <Section title="Cylinder">
            <NumericField
              label="h"
              value={p.height}
              step={1}
              onCommit={(n) => commitCylinder('height', n)}
            />
            <NumericField
              label="r"
              value={p.radius}
              step={0.5}
              onCommit={(n) => commitCylinder('radius', n)}
            />
            <NumericField
              label="$fn"
              value={p.fn}
              step={4}
              onCommit={(n) => commitCylinder('fn', n)}
            />
          </Section>
        );
      }
      case 'cone': {
        const p = obj.params as PrimitiveParams['cone'];
        return (
          <Section title="Cone">
            <NumericField
              label="h"
              value={p.height}
              step={1}
              onCommit={(n) => commitCone('height', n)}
            />
            <NumericField
              label="r1"
              value={p.radiusBottom}
              step={0.5}
              onCommit={(n) => commitCone('radiusBottom', n)}
            />
            <NumericField
              label="r2"
              value={p.radiusTop}
              step={0.5}
              onCommit={(n) => commitCone('radiusTop', n)}
            />
            <NumericField label="$fn" value={p.fn} step={4} onCommit={(n) => commitCone('fn', n)} />
          </Section>
        );
      }
      case 'torus': {
        const p = obj.params as PrimitiveParams['torus'];
        return (
          <Section title="Torus">
            <NumericField
              label="R"
              value={p.outerRadius}
              step={0.5}
              onCommit={(n) => commitTorus('outerRadius', n)}
            />
            <NumericField
              label="r"
              value={p.tubeRadius}
              step={0.5}
              onCommit={(n) => commitTorus('tubeRadius', n)}
            />
            <NumericField
              label="$fn"
              value={p.fn}
              step={4}
              onCommit={(n) => commitTorus('fn', n)}
            />
          </Section>
        );
      }
      default:
        return null;
    }
  }

  return (
    <div className="overflow-y-auto p-2 text-xs">
      <TypeParams />

      <Section title="Position">
        <NumericField label="X" value={pos.x} onCommit={(n) => commitPosition('x', n)} />
        <NumericField label="Y" value={pos.y} onCommit={(n) => commitPosition('y', n)} />
        <NumericField label="Z" value={pos.z} onCommit={(n) => commitPosition('z', n)} />
      </Section>

      <Section title="Rotation °">
        <NumericField label="X" value={rot.x} onCommit={(n) => commitRotation('x', n)} />
        <NumericField label="Y" value={rot.y} onCommit={(n) => commitRotation('y', n)} />
        <NumericField label="Z" value={rot.z} onCommit={(n) => commitRotation('z', n)} />
      </Section>

      <Section title="Scale">
        <NumericField label="X" value={scl.x} step={0.1} onCommit={(n) => commitScale('x', n)} />
        <NumericField label="Y" value={scl.y} step={0.1} onCommit={(n) => commitScale('y', n)} />
        <NumericField label="Z" value={scl.z} step={0.1} onCommit={(n) => commitScale('z', n)} />
      </Section>
    </div>
  );
}

export function PropertiesPanel() {
  const { scene } = useSceneStore();
  if (scene.selected.length !== 1) return null;

  const selectedId = scene.selected[0];
  if (!selectedId) return null;
  const obj = scene.objects.find((o) => o.id === selectedId);
  if (!obj) return null;

  return (
    <div className="flex flex-col border-t border-gray-200 dark:border-gray-700">
      <div className="border-b border-gray-200 dark:border-gray-700 px-3 py-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Properties
        </span>
      </div>
      <PanelContent key={selectedId} obj={obj} />
    </div>
  );
}
