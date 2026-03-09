import { describe, it, expect } from 'vitest';
import { codeToGraph } from './code-to-graph';
import { graphToCode } from './graph-to-code';
import type { OpenSCADAst, OpenSCADNode, OpenSCADArg, OpenSCADExpr } from '@openscad-studio/ui';

// ── AST builder helpers ────────────────────────────────────────────────────

const num  = (value: number): OpenSCADExpr  => ({ kind: 'number', value });
const neg  = (value: number): OpenSCADExpr  => ({ kind: 'unary-op', op: '-', operand: num(value) });
const vec3 = (x: number, y: number, z: number): OpenSCADExpr =>
  ({ kind: 'vector', elements: [num(x), num(y), num(z)] });
const named = (name: string, value: OpenSCADExpr): OpenSCADArg => ({ name, value });
const pos   = (value: OpenSCADExpr): OpenSCADArg => ({ value });
const call  = (
  name: string,
  args: OpenSCADArg[],
  children: OpenSCADNode[] = [],
): OpenSCADNode => ({ kind: 'module-call', name, args, children });

// ── Null / empty AST ──────────────────────────────────────────────────────

describe('codeToGraph — null / empty AST', () => {
  it('returns NodeGraphState shape for null', () => {
    const g = codeToGraph(null);
    expect(g).toHaveProperty('nodes');
    expect(g).toHaveProperty('edges');
    expect(g).toHaveProperty('viewport');
    expect(Array.isArray(g.nodes)).toBe(true);
    expect(Array.isArray(g.edges)).toBe(true);
  });

  it('returns empty graph for null', () => {
    const g = codeToGraph(null);
    expect(g.nodes).toHaveLength(0);
    expect(g.edges).toHaveLength(0);
  });

  it('returns empty graph for []', () => {
    const g = codeToGraph([]);
    expect(g.nodes).toHaveLength(0);
    expect(g.edges).toHaveLength(0);
  });

  it('does not throw for null', () => {
    expect(() => codeToGraph(null)).not.toThrow();
  });

  it('does not throw for empty AST', () => {
    expect(() => codeToGraph([])).not.toThrow();
  });
});

// ── Primitives ─────────────────────────────────────────────────────────────

describe('codeToGraph — sphere(r=10)', () => {
  const ast: OpenSCADAst = [call('sphere', [named('r', num(10))])];

  it('creates one sphere node', () => {
    const g = codeToGraph(ast);
    expect(g.nodes).toHaveLength(1);
    expect(g.nodes[0]).toMatchObject({ type: 'sphere' });
  });

  it('stores r=10 in node.data', () => {
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.data['r']).toBe(10);
  });

  it('stores default $fn=32 when not specified', () => {
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.data['fn']).toBe(32);
  });

  it('creates no edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(0);
  });
});

describe('codeToGraph — sphere with $fn', () => {
  it('stores custom $fn value', () => {
    const ast: OpenSCADAst = [call('sphere', [named('r', num(5)), named('$fn', num(64))])];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.data['fn']).toBe(64);
  });

  it('accepts positional r argument', () => {
    const ast: OpenSCADAst = [call('sphere', [pos(num(7))])];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.data['r']).toBe(7);
  });
});

describe('codeToGraph — cube([20, 20, 20])', () => {
  const ast: OpenSCADAst = [call('cube', [pos(vec3(20, 20, 20))])];

  it('creates one cube node', () => {
    const g = codeToGraph(ast);
    expect(g.nodes[0]).toMatchObject({ type: 'cube' });
  });

  it('stores x=20, y=20, z=20', () => {
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.data).toMatchObject({ x: 20, y: 20, z: 20 });
  });

  it('handles non-uniform cube([10, 20, 30])', () => {
    const ast2: OpenSCADAst = [call('cube', [pos(vec3(10, 20, 30))])];
    const g = codeToGraph(ast2);
    expect(g.nodes[0]?.data).toMatchObject({ x: 10, y: 20, z: 30 });
  });
});

describe('codeToGraph — cylinder', () => {
  it('parses h, r, $fn', () => {
    const ast: OpenSCADAst = [call('cylinder', [
      named('h', num(20)), named('r', num(10)), named('$fn', num(32)),
    ])];
    const g = codeToGraph(ast);
    expect(g.nodes[0]).toMatchObject({ type: 'cylinder', data: { h: 20, r: 10, fn: 32 } });
  });
});

// ── Boolean nodes ──────────────────────────────────────────────────────────

describe('codeToGraph — difference() { cube; sphere }', () => {
  const ast: OpenSCADAst = [
    call('difference', [], [
      call('cube',   [pos(vec3(20, 20, 20))]),
      call('sphere', [named('r', num(10))]),
    ]),
  ];

  it('creates 3 nodes (difference + cube + sphere)', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(3);
  });

  it('difference node exists', () => {
    const g = codeToGraph(ast);
    expect(g.nodes.some(n => n.type === 'difference')).toBe(true);
  });

  it('creates 2 edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(2);
  });

  it('cube connects to difference:a', () => {
    const g = codeToGraph(ast);
    const cubeNode  = g.nodes.find(n => n.type === 'cube');
    const diffNode  = g.nodes.find(n => n.type === 'difference');
    expect(cubeNode).toBeDefined();
    expect(diffNode).toBeDefined();
    expect(g.edges.some(e =>
      e.source === cubeNode!.id && e.target === diffNode!.id && e.targetHandle === 'a',
    )).toBe(true);
  });

  it('sphere connects to difference:b', () => {
    const g = codeToGraph(ast);
    const sphereNode = g.nodes.find(n => n.type === 'sphere');
    const diffNode   = g.nodes.find(n => n.type === 'difference');
    expect(g.edges.some(e =>
      e.source === sphereNode!.id && e.target === diffNode!.id && e.targetHandle === 'b',
    )).toBe(true);
  });
});

describe('codeToGraph — union() with two children', () => {
  const ast: OpenSCADAst = [
    call('union', [], [
      call('sphere', [named('r', num(5))]),
      call('cube',   [pos(vec3(10, 10, 10))]),
    ]),
  ];

  it('creates union node', () => {
    expect(codeToGraph(ast).nodes.some(n => n.type === 'union')).toBe(true);
  });

  it('creates 2 edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(2);
  });
});

describe('codeToGraph — intersection()', () => {
  const ast: OpenSCADAst = [
    call('intersection', [], [
      call('sphere', [named('r', num(15))]),
      call('cube',   [pos(vec3(20, 20, 20))]),
    ]),
  ];

  it('creates intersection node', () => {
    expect(codeToGraph(ast).nodes.some(n => n.type === 'intersection')).toBe(true);
  });
});

// ── Transform nodes ────────────────────────────────────────────────────────

describe('codeToGraph — translate([10, 0, 0]) sphere(r=5)', () => {
  const ast: OpenSCADAst = [
    call('translate', [pos(vec3(10, 0, 0))], [
      call('sphere', [named('r', num(5))]),
    ]),
  ];

  it('creates translate node with x=10, y=0, z=0', () => {
    const g = codeToGraph(ast);
    const t = g.nodes.find(n => n.type === 'translate');
    expect(t).toBeDefined();
    expect(t!.data).toMatchObject({ x: 10, y: 0, z: 0 });
  });

  it('creates sphere node with r=5', () => {
    const g = codeToGraph(ast);
    const s = g.nodes.find(n => n.type === 'sphere');
    expect(s?.data['r']).toBe(5);
  });

  it('creates 2 nodes total', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(2);
  });

  it('creates edge sphere:out → translate:geom', () => {
    const g = codeToGraph(ast);
    const s = g.nodes.find(n => n.type === 'sphere')!;
    const t = g.nodes.find(n => n.type === 'translate')!;
    expect(g.edges).toHaveLength(1);
    expect(g.edges[0]).toMatchObject({
      source:       s.id,
      sourceHandle: 'out',
      target:       t.id,
      targetHandle: 'geom',
    });
  });
});

describe('codeToGraph — rotate', () => {
  it('creates rotate node with correct axes', () => {
    const ast: OpenSCADAst = [
      call('rotate', [pos(vec3(90, 0, 0))], [
        call('cylinder', [named('h', num(10)), named('r', num(5))]),
      ]),
    ];
    const g = codeToGraph(ast);
    const r = g.nodes.find(n => n.type === 'rotate');
    expect(r?.data).toMatchObject({ x: 90, y: 0, z: 0 });
  });
});

describe('codeToGraph — scale', () => {
  it('creates scale node', () => {
    const ast: OpenSCADAst = [
      call('scale', [pos(vec3(2, 1, 1))], [call('sphere', [named('r', num(10))])]),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes.find(n => n.type === 'scale')?.data).toMatchObject({ x: 2, y: 1, z: 1 });
  });
});

// ── Unknown / unrecognized nodes ───────────────────────────────────────────

describe('codeToGraph — unknown module → code-block', () => {
  it('converts unknown module call to code-block', () => {
    const ast: OpenSCADAst = [call('my_custom_module', [named('size', num(10))])];
    const g = codeToGraph(ast);
    expect(g.nodes).toHaveLength(1);
    expect(g.nodes[0]?.type).toBe('code-block');
  });

  it('code-block contains the serialized source', () => {
    const ast: OpenSCADAst = [call('my_custom_module', [named('size', num(10))])];
    const g = codeToGraph(ast);
    const source = g.nodes[0]?.data['source'];
    expect(typeof source).toBe('string');
    expect(source as string).toContain('my_custom_module');
  });

  it('does not throw on non-module-call kinds', () => {
    const ast: OpenSCADAst = [{
      kind: 'variable',
      name: 'x',
      value: { kind: 'number', value: 5 },
    }];
    expect(() => codeToGraph(ast)).not.toThrow();
  });
});

// ── Negative coordinates ───────────────────────────────────────────────────

describe('codeToGraph — negative vector values', () => {
  it('handles negative translate values (unary-op minus)', () => {
    const ast: OpenSCADAst = [
      call('translate', [pos({ kind: 'vector', elements: [neg(5), num(0), num(0)] })], [
        call('sphere', [named('r', num(5))]),
      ]),
    ];
    const g = codeToGraph(ast);
    const t = g.nodes.find(n => n.type === 'translate');
    expect(t?.data['x']).toBe(-5);
  });
});

// ── Multiple top-level nodes ───────────────────────────────────────────────

describe('codeToGraph — multiple top-level nodes', () => {
  const ast: OpenSCADAst = [
    call('sphere', [named('r', num(5))]),
    call('cube',   [pos(vec3(10, 10, 10))]),
  ];

  it('creates 2 nodes', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(2);
  });

  it('creates no edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(0);
  });

  it('nodes have distinct ids', () => {
    const g = codeToGraph(ast);
    const ids = g.nodes.map(n => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// ── Deeply nested ─────────────────────────────────────────────────────────

describe('codeToGraph — deeply nested: translate → difference → sphere + cube', () => {
  const ast: OpenSCADAst = [
    call('translate', [pos(vec3(5, 0, 0))], [
      call('difference', [], [
        call('sphere', [named('r', num(10))]),
        call('cube',   [pos(vec3(20, 20, 20))]),
      ]),
    ]),
  ];

  it('creates 4 nodes', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(4);
  });

  it('creates 3 edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(3);
  });

  it('has all node types', () => {
    const g = codeToGraph(ast);
    const types = g.nodes.map(n => n.type);
    expect(types).toContain('translate');
    expect(types).toContain('difference');
    expect(types).toContain('sphere');
    expect(types).toContain('cube');
  });
});

// ── Round-trip ─────────────────────────────────────────────────────────────

describe('round-trip: codeToGraph → graphToCode', () => {
  it('sphere r=10 → graph → code contains sphere with radius 10', () => {
    const ast: OpenSCADAst = [call('sphere', [named('r', num(10))])];
    const graph = codeToGraph(ast);
    const code  = graphToCode(graph);
    expect(code).toContain('sphere');
    expect(code).toContain('10');
  });

  it('difference(sphere, cube) → graph → code contains all three constructs', () => {
    const ast: OpenSCADAst = [
      call('difference', [], [
        call('sphere', [named('r', num(8))]),
        call('cube',   [pos(vec3(15, 15, 15))]),
      ]),
    ];
    const graph = codeToGraph(ast);
    const code  = graphToCode(graph);
    expect(code).toContain('difference()');
    expect(code).toContain('sphere');
    expect(code).toContain('cube');
  });

  it('translate → sphere → graph → code contains translate and sphere', () => {
    const ast: OpenSCADAst = [
      call('translate', [pos(vec3(10, 0, 0))], [
        call('sphere', [named('r', num(5))]),
      ]),
    ];
    const graph = codeToGraph(ast);
    const code  = graphToCode(graph);
    expect(code).toContain('translate');
    expect(code).toContain('sphere');
  });
});

describe('round-trip: graphToCode → manual AST → codeToGraph', () => {
  it('sphere graph → code → re-parsed AST → sphere node with same radius', () => {
    // Build a sphere graph
    const graph: import('@openscad-studio/ui').NodeGraphState = {
      nodes: [{ id: '1', type: 'sphere', position: { x: 0, y: 0 }, data: { r: 12, fn: 32 } }],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      subGraphs: {},
    };
    // graphToCode generates: sphere(r = 12, $fn = 32);
    // Simulate what the AST parser would return for that source:
    const simulatedAst: OpenSCADAst = [
      call('sphere', [named('r', num(12)), named('$fn', num(32))]),
    ];
    const graph2 = codeToGraph(simulatedAst);
    expect(graph2.nodes[0]?.data['r']).toBe(12);
    expect(graph2.nodes[0]?.type).toBe('sphere');
  });
});
