import { describe, it, expect } from 'vitest';
import { codeToVisual } from './code-to-visual';
import type { OpenSCADAst, OpenSCADNode, OpenSCADArg, OpenSCADExpr } from '@openscad-studio/ui';

// ── AST building helpers ──────────────────────────────────────────────────────

const num = (v: number): OpenSCADExpr => ({ kind: 'number', value: v });
const bool = (v: boolean): OpenSCADExpr => ({ kind: 'boolean', value: v });
const str = (v: string): OpenSCADExpr => ({ kind: 'string', value: v });
const vec = (...ns: number[]): OpenSCADExpr => ({ kind: 'vector', elements: ns.map(num) });
const named = (name: string, value: OpenSCADExpr): OpenSCADArg => ({ name, value });
const pos = (value: OpenSCADExpr): OpenSCADArg => ({ value });

function call(name: string, args: OpenSCADArg[], children: OpenSCADNode[] = []): OpenSCADNode {
  return { kind: 'module-call', name, args, children };
}

// ── Edge cases ────────────────────────────────────────────────────────────────

describe('codeToVisual', () => {
  it('returns empty array for null AST', () => {
    expect(codeToVisual(null)).toHaveLength(0);
  });

  it('returns empty array for empty AST', () => {
    expect(codeToVisual([])).toHaveLength(0);
  });

  it('does not throw on null input', () => {
    expect(() => codeToVisual(null)).not.toThrow();
  });

  it('ignores non-module-call AST nodes', () => {
    const ast: OpenSCADAst = [{ kind: 'variable', name: 'x', value: { kind: 'number', value: 5 } }];
    expect(codeToVisual(ast)).toHaveLength(0);
  });

  it('falls back to code-block for unrecognised module calls', () => {
    const ast: OpenSCADAst = [call('hull', [], [call('sphere', [named('r', num(5))])])];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('code-block');
  });

  // ── Primitives ────────────────────────────────────────────────────────────

  it('parses sphere', () => {
    const ast: OpenSCADAst = [call('sphere', [named('r', num(10)), named('$fn', num(32))])];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('sphere');
    const p = result[0]?.params as { radius: number; fn: number };
    expect(p.radius).toBe(10);
    expect(p.fn).toBe(32);
  });

  it('parses cube as box (vector size)', () => {
    const ast: OpenSCADAst = [call('cube', [pos(vec(20, 15, 10)), named('center', bool(true))])];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('box');
    const p = result[0]?.params as {
      width: number;
      height: number;
      depth: number;
      center: boolean;
    };
    expect(p.width).toBe(20);
    expect(p.height).toBe(15);
    expect(p.depth).toBe(10);
    expect(p.center).toBe(true);
  });

  it('parses cube with uniform scalar size', () => {
    const ast: OpenSCADAst = [call('cube', [pos(num(15))])];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('box');
    const p = result[0]?.params as { width: number; height: number; depth: number };
    expect(p.width).toBe(15);
    expect(p.height).toBe(15);
    expect(p.depth).toBe(15);
  });

  it('parses cylinder', () => {
    const ast: OpenSCADAst = [
      call('cylinder', [named('h', num(30)), named('r', num(5)), named('$fn', num(32))]),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('cylinder');
    const p = result[0]?.params as { height: number; radius: number; fn: number };
    expect(p.height).toBe(30);
    expect(p.radius).toBe(5);
    expect(p.fn).toBe(32);
  });

  it('parses cylinder with r1/r2 as cone', () => {
    const ast: OpenSCADAst = [
      call('cylinder', [
        named('h', num(20)),
        named('r1', num(10)),
        named('r2', num(2)),
        named('$fn', num(32)),
      ]),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('cone');
    const p = result[0]?.params as {
      height: number;
      radiusBottom: number;
      radiusTop: number;
      fn: number;
    };
    expect(p.height).toBe(20);
    expect(p.radiusBottom).toBe(10);
    expect(p.radiusTop).toBe(2);
    expect(p.fn).toBe(32);
  });

  it('parses text', () => {
    const ast: OpenSCADAst = [
      call('text', [
        named('text', str('Hello')),
        named('size', num(12)),
        named('font', str('Liberation Sans')),
        named('halign', str('left')),
        named('valign', str('baseline')),
      ]),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('text');
    const p = result[0]?.params as { text: string; size: number; font: string };
    expect(p.text).toBe('Hello');
    expect(p.size).toBe(12);
    expect(p.font).toBe('Liberation Sans');
  });

  it('torus (rotate_extrude + translate + circle) → torus object', () => {
    const ast: OpenSCADAst = [
      call(
        'rotate_extrude',
        [named('$fn', num(32))],
        [call('translate', [pos(vec(10, 0, 0))], [call('circle', [pos(num(3))])])],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('torus');
    expect((result[0]?.params as { outerRadius: number }).outerRadius).toBe(10);
    expect((result[0]?.params as { tubeRadius: number }).tubeRadius).toBe(3);
  });

  // ── Transforms ───────────────────────────────────────────────────────────

  it('applies translate transform', () => {
    const ast: OpenSCADAst = [
      call('translate', [pos(vec(5, 10, 3))], [call('sphere', [named('r', num(5))])]),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('sphere');
    expect(result[0]?.transform.position).toEqual({ x: 5, y: 10, z: 3 });
  });

  it('applies rotate transform', () => {
    const ast: OpenSCADAst = [
      call('rotate', [pos(vec(0, 0, 45))], [call('cube', [pos(vec(10, 10, 10))])]),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('box');
    expect(result[0]?.transform.rotation).toEqual({ x: 0, y: 0, z: 45 });
  });

  it('applies scale transform', () => {
    const ast: OpenSCADAst = [
      call('scale', [pos(vec(2, 1, 0.5))], [call('sphere', [named('r', num(5))])]),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.transform.scale).toEqual({ x: 2, y: 1, z: 0.5 });
  });

  it('chains translate → sphere: primitive keeps identity position and inherits translate', () => {
    const ast: OpenSCADAst = [
      call('translate', [pos(vec(1, 2, 3))], [call('sphere', [named('r', num(7))])]),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.transform.position).toEqual({ x: 1, y: 2, z: 3 });
    expect(result[0]?.transform.rotation).toEqual({ x: 0, y: 0, z: 0 });
  });

  // ── Booleans ─────────────────────────────────────────────────────────────

  it('parses difference: first child is base, rest are operands', () => {
    const ast: OpenSCADAst = [
      call(
        'difference',
        [],
        [
          call('cube', [pos(vec(20, 20, 20)), named('center', bool(true))]),
          call('sphere', [named('r', num(12))]),
        ],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('box');
    expect(result[0]?.operation).toBe('difference');
    expect(result[0]?.children).toHaveLength(1);
    expect(result[0]?.children[0]?.type).toBe('sphere');
  });

  it('parses union', () => {
    const ast: OpenSCADAst = [
      call(
        'union',
        [],
        [call('cube', [pos(vec(10, 10, 10))]), call('sphere', [named('r', num(5))])],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.operation).toBe('union');
    expect(result[0]?.children).toHaveLength(1);
    expect(result[0]?.children[0]?.type).toBe('sphere');
  });

  it('parses intersection', () => {
    const ast: OpenSCADAst = [
      call(
        'intersection',
        [],
        [call('sphere', [named('r', num(10))]), call('cube', [pos(vec(15, 15, 15))])],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.operation).toBe('intersection');
    expect(result[0]?.type).toBe('sphere');
  });

  it('parses nested booleans: difference inside union — outer op is union', () => {
    // Note: the SceneObject model uses the first child's primitive as the container's
    // primitive, so the inner difference's sphere children are overwritten by the
    // outer union's remaining children (cylinder). The outer 'union' operation is
    // correctly preserved; the inner difference is partially represented.
    const ast: OpenSCADAst = [
      call(
        'union',
        [],
        [
          call(
            'difference',
            [],
            [call('cube', [pos(vec(20, 20, 20))]), call('sphere', [named('r', num(8))])],
          ),
          call('cylinder', [named('h', num(10)), named('r', num(5))]),
        ],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.operation).toBe('union');
    // The cylinder ends up as a child of the union container
    expect(result[0]?.children).toHaveLength(1);
    expect(result[0]?.children[0]?.type).toBe('cylinder');
  });

  it('returns empty array for boolean with no children', () => {
    const ast: OpenSCADAst = [call('difference', [], [])];
    expect(codeToVisual(ast)).toHaveLength(0);
  });

  // ── Multiple top-level nodes ──────────────────────────────────────────────

  it('handles multiple top-level nodes', () => {
    const ast: OpenSCADAst = [
      call('sphere', [named('r', num(5))]),
      call('cube', [pos(vec(10, 10, 10))]),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(2);
    expect(result[0]?.type).toBe('sphere');
    expect(result[1]?.type).toBe('box');
  });

  // ── Round-trips (AST equivalent to visualToCode output) ──────────────────

  it('round-trip sphere', () => {
    const ast: OpenSCADAst = [call('sphere', [named('r', num(15)), named('$fn', num(64))])];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('sphere');
    const p = result[0]?.params as { radius: number; fn: number };
    expect(p.radius).toBe(15);
    expect(p.fn).toBe(64);
  });

  it('round-trip box', () => {
    const ast: OpenSCADAst = [call('cube', [pos(vec(20, 15, 10)), named('center', bool(true))])];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('box');
    const p = result[0]?.params as {
      width: number;
      height: number;
      depth: number;
      center: boolean;
    };
    expect(p.width).toBe(20);
    expect(p.height).toBe(15);
    expect(p.depth).toBe(10);
    expect(p.center).toBe(true);
  });

  it('round-trip cylinder', () => {
    const ast: OpenSCADAst = [
      call('cylinder', [named('h', num(30)), named('r', num(5)), named('$fn', num(32))]),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('cylinder');
    const p = result[0]?.params as { height: number; radius: number };
    expect(p.height).toBe(30);
    expect(p.radius).toBe(5);
  });

  it('round-trip cone', () => {
    const ast: OpenSCADAst = [
      call('cylinder', [
        named('h', num(20)),
        named('r1', num(10)),
        named('r2', num(2)),
        named('$fn', num(32)),
      ]),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('cone');
    const p = result[0]?.params as { height: number; radiusBottom: number; radiusTop: number };
    expect(p.height).toBe(20);
    expect(p.radiusBottom).toBe(10);
    expect(p.radiusTop).toBe(2);
  });

  it('round-trip text', () => {
    const ast: OpenSCADAst = [
      call('text', [
        named('text', str('World')),
        named('size', num(14)),
        named('font', str('Arial')),
        named('halign', str('center')),
        named('valign', str('center')),
      ]),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('text');
    const p = result[0]?.params as { text: string; size: number; font: string };
    expect(p.text).toBe('World');
    expect(p.size).toBe(14);
    expect(p.font).toBe('Arial');
  });

  it('round-trip translate: position is preserved', () => {
    const ast: OpenSCADAst = [
      call(
        'translate',
        [pos(vec(5, 10, 15))],
        [call('sphere', [named('r', num(10)), named('$fn', num(32))])],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('sphere');
    expect(result[0]?.transform.position).toEqual({ x: 5, y: 10, z: 15 });
    const p = result[0]?.params as { radius: number };
    expect(p.radius).toBe(10);
  });

  it('round-trip difference', () => {
    const ast: OpenSCADAst = [
      call(
        'difference',
        [],
        [
          call('cube', [pos(vec(20, 20, 20)), named('center', bool(true))]),
          call('sphere', [named('r', num(12)), named('$fn', num(32))]),
        ],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result[0]?.type).toBe('box');
    expect(result[0]?.operation).toBe('difference');
    expect(result[0]?.children[0]?.type).toBe('sphere');
    const sp = result[0]?.children[0]?.params as { radius: number };
    expect(sp.radius).toBe(12);
  });

  // ── color() modifier ──────────────────────────────────────────────────────

  it('color() wrapping a cube sets hex color on the object', () => {
    // color([0.624, 1.000, 0.000]) cube([20, 20, 20], center = true);
    const ast: OpenSCADAst = [
      call(
        'color',
        [pos(vec(0.624, 1.0, 0.0))],
        [call('cube', [pos(vec(20, 20, 20)), named('center', bool(true))])],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('box');
    // 0.624 * 255 ≈ 159 = 0x9f, 1.0 * 255 = 255 = 0xff, 0.0 * 255 = 0 = 0x00
    expect(result[0]?.color).toBe('#9fff00');
  });

  it('color() preserves child transforms', () => {
    const ast: OpenSCADAst = [
      call(
        'color',
        [pos(vec(1, 0, 0))],
        [
          call(
            'translate',
            [pos(vec(5, 0, 0))],
            [call('sphere', [named('r', num(8)), named('$fn', num(32))])],
          ),
        ],
      ),
    ];
    const result = codeToVisual(ast);
    expect(result).toHaveLength(1);
    expect(result[0]?.type).toBe('sphere');
    expect(result[0]?.color).toBe('#ff0000');
    expect(result[0]?.transform.position).toEqual({ x: 5, y: 0, z: 0 });
  });

  it('color() with no children returns empty', () => {
    const ast: OpenSCADAst = [call('color', [pos(vec(1, 0, 0))], [])];
    expect(codeToVisual(ast)).toHaveLength(0);
  });
});
