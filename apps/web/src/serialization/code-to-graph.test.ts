import { describe, it, expect } from 'vitest';
import { codeToGraph } from './code-to-graph';
import { graphToCode } from './graph-to-code';
import type { OpenSCADAst, OpenSCADNode, OpenSCADArg, OpenSCADExpr } from '@openscad-studio/ui';

// ── AST builder helpers ────────────────────────────────────────────────────

const num = (value: number): OpenSCADExpr => ({ kind: 'number', value });
const neg = (value: number): OpenSCADExpr => ({ kind: 'unary-op', op: '-', operand: num(value) });
const vec3 = (x: number, y: number, z: number): OpenSCADExpr => ({
  kind: 'vector',
  elements: [num(x), num(y), num(z)],
});
const named = (name: string, value: OpenSCADExpr): OpenSCADArg => ({ name, value });
const pos = (value: OpenSCADExpr): OpenSCADArg => ({ value });
const call = (name: string, args: OpenSCADArg[], children: OpenSCADNode[] = []): OpenSCADNode => ({
  kind: 'module-call',
  name,
  args,
  children,
});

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
    const ast: OpenSCADAst = [
      call('cylinder', [named('h', num(20)), named('r', num(10)), named('$fn', num(32))]),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]).toMatchObject({ type: 'cylinder', data: { h: 20, r: 10, fn: 32 } });
  });
});

// ── Boolean nodes ──────────────────────────────────────────────────────────

describe('codeToGraph — difference() { cube; sphere }', () => {
  const ast: OpenSCADAst = [
    call(
      'difference',
      [],
      [call('cube', [pos(vec3(20, 20, 20))]), call('sphere', [named('r', num(10))])],
    ),
  ];

  it('creates 3 nodes (difference + cube + sphere)', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(3);
  });

  it('difference node exists', () => {
    const g = codeToGraph(ast);
    expect(g.nodes.some((n) => n.type === 'difference')).toBe(true);
  });

  it('creates 2 edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(2);
  });

  it('cube connects to difference:a', () => {
    const g = codeToGraph(ast);
    const cubeNode = g.nodes.find((n) => n.type === 'cube');
    const diffNode = g.nodes.find((n) => n.type === 'difference');
    expect(cubeNode).toBeDefined();
    expect(diffNode).toBeDefined();
    expect(
      g.edges.some(
        (e) => e.source === cubeNode!.id && e.target === diffNode!.id && e.targetHandle === 'a',
      ),
    ).toBe(true);
  });

  it('sphere connects to difference:b', () => {
    const g = codeToGraph(ast);
    const sphereNode = g.nodes.find((n) => n.type === 'sphere');
    const diffNode = g.nodes.find((n) => n.type === 'difference');
    expect(
      g.edges.some(
        (e) => e.source === sphereNode!.id && e.target === diffNode!.id && e.targetHandle === 'b',
      ),
    ).toBe(true);
  });
});

describe('codeToGraph — union() with two children', () => {
  const ast: OpenSCADAst = [
    call(
      'union',
      [],
      [call('sphere', [named('r', num(5))]), call('cube', [pos(vec3(10, 10, 10))])],
    ),
  ];

  it('creates union node', () => {
    expect(codeToGraph(ast).nodes.some((n) => n.type === 'union')).toBe(true);
  });

  it('creates 2 edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(2);
  });
});

describe('codeToGraph — intersection()', () => {
  const ast: OpenSCADAst = [
    call(
      'intersection',
      [],
      [call('sphere', [named('r', num(15))]), call('cube', [pos(vec3(20, 20, 20))])],
    ),
  ];

  it('creates intersection node', () => {
    expect(codeToGraph(ast).nodes.some((n) => n.type === 'intersection')).toBe(true);
  });
});

// ── Transform nodes ────────────────────────────────────────────────────────

describe('codeToGraph — translate([10, 0, 0]) sphere(r=5)', () => {
  const ast: OpenSCADAst = [
    call('translate', [pos(vec3(10, 0, 0))], [call('sphere', [named('r', num(5))])]),
  ];

  it('creates translate node with x=10, y=0, z=0', () => {
    const g = codeToGraph(ast);
    const t = g.nodes.find((n) => n.type === 'translate');
    expect(t).toBeDefined();
    expect(t!.data).toMatchObject({ x: 10, y: 0, z: 0 });
  });

  it('creates sphere node with r=5', () => {
    const g = codeToGraph(ast);
    const s = g.nodes.find((n) => n.type === 'sphere');
    expect(s?.data['r']).toBe(5);
  });

  it('creates 2 nodes total', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(2);
  });

  it('creates edge sphere:out → translate:geom', () => {
    const g = codeToGraph(ast);
    const s = g.nodes.find((n) => n.type === 'sphere')!;
    const t = g.nodes.find((n) => n.type === 'translate')!;
    expect(g.edges).toHaveLength(1);
    expect(g.edges[0]).toMatchObject({
      source: s.id,
      sourceHandle: 'out',
      target: t.id,
      targetHandle: 'geom',
    });
  });
});

describe('codeToGraph — rotate', () => {
  it('creates rotate node with correct axes', () => {
    const ast: OpenSCADAst = [
      call(
        'rotate',
        [pos(vec3(90, 0, 0))],
        [call('cylinder', [named('h', num(10)), named('r', num(5))])],
      ),
    ];
    const g = codeToGraph(ast);
    const r = g.nodes.find((n) => n.type === 'rotate');
    expect(r?.data).toMatchObject({ x: 90, y: 0, z: 0 });
  });
});

describe('codeToGraph — scale', () => {
  it('creates scale node', () => {
    const ast: OpenSCADAst = [
      call('scale', [pos(vec3(2, 1, 1))], [call('sphere', [named('r', num(10))])]),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes.find((n) => n.type === 'scale')?.data).toMatchObject({ x: 2, y: 1, z: 1 });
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
    const ast: OpenSCADAst = [
      {
        kind: 'variable',
        name: 'x',
        value: { kind: 'number', value: 5 },
      },
    ];
    expect(() => codeToGraph(ast)).not.toThrow();
  });
});

// ── Negative coordinates ───────────────────────────────────────────────────

describe('codeToGraph — negative vector values', () => {
  it('handles negative translate values (unary-op minus)', () => {
    const ast: OpenSCADAst = [
      call(
        'translate',
        [pos({ kind: 'vector', elements: [neg(5), num(0), num(0)] })],
        [call('sphere', [named('r', num(5))])],
      ),
    ];
    const g = codeToGraph(ast);
    const t = g.nodes.find((n) => n.type === 'translate');
    expect(t?.data['x']).toBe(-5);
  });
});

// ── Multiple top-level nodes ───────────────────────────────────────────────

describe('codeToGraph — multiple top-level nodes', () => {
  const ast: OpenSCADAst = [
    call('sphere', [named('r', num(5))]),
    call('cube', [pos(vec3(10, 10, 10))]),
  ];

  it('creates 2 nodes', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(2);
  });

  it('creates no edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(0);
  });

  it('nodes have distinct ids', () => {
    const g = codeToGraph(ast);
    const ids = g.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// ── Deeply nested ─────────────────────────────────────────────────────────

describe('codeToGraph — deeply nested: translate → difference → sphere + cube', () => {
  const ast: OpenSCADAst = [
    call(
      'translate',
      [pos(vec3(5, 0, 0))],
      [
        call(
          'difference',
          [],
          [call('sphere', [named('r', num(10))]), call('cube', [pos(vec3(20, 20, 20))])],
        ),
      ],
    ),
  ];

  it('creates 4 nodes', () => {
    expect(codeToGraph(ast).nodes).toHaveLength(4);
  });

  it('creates 3 edges', () => {
    expect(codeToGraph(ast).edges).toHaveLength(3);
  });

  it('has all node types', () => {
    const g = codeToGraph(ast);
    const types = g.nodes.map((n) => n.type);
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
    const code = graphToCode(graph);
    expect(code).toContain('sphere');
    expect(code).toContain('10');
  });

  it('difference(sphere, cube) → graph → code contains all three constructs', () => {
    const ast: OpenSCADAst = [
      call(
        'difference',
        [],
        [call('sphere', [named('r', num(8))]), call('cube', [pos(vec3(15, 15, 15))])],
      ),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('difference()');
    expect(code).toContain('sphere');
    expect(code).toContain('cube');
  });

  it('translate → sphere → graph → code contains translate and sphere', () => {
    const ast: OpenSCADAst = [
      call('translate', [pos(vec3(10, 0, 0))], [call('sphere', [named('r', num(5))])]),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('translate');
    expect(code).toContain('sphere');
  });
});

// ── Color node ────────────────────────────────────────────────────────────

describe('codeToGraph — color node', () => {
  it('creates a color node with r,g,b from vector arg', () => {
    const ast: OpenSCADAst = [
      call('color', [pos(vec3(0.624, 1.0, 0.0))], [call('cube', [pos(vec3(20, 20, 20))])]),
    ];
    const g = codeToGraph(ast);
    const colorNode = g.nodes.find((n) => n.type === 'color');
    expect(colorNode).toBeDefined();
    expect(colorNode?.data['r']).toBeCloseTo(0.624);
    expect(colorNode?.data['g']).toBe(1);
    expect(colorNode?.data['b']).toBe(0);
  });

  it('connects cube to color node geom input', () => {
    const ast: OpenSCADAst = [
      call('color', [pos(vec3(1, 0, 0))], [call('cube', [pos(vec3(10, 10, 10))])]),
    ];
    const g = codeToGraph(ast);
    const colorNode = g.nodes.find((n) => n.type === 'color');
    const edge = g.edges.find((e) => e.target === colorNode?.id && e.targetHandle === 'geom');
    expect(edge).toBeDefined();
    const cubeNode = g.nodes.find((n) => n.id === edge?.source);
    expect(cubeNode?.type).toBe('cube');
  });

  it('round-trip: color(cube) → graph → code preserves color and geometry', () => {
    const ast: OpenSCADAst = [
      call('color', [pos(vec3(1, 0.5, 0))], [call('sphere', [named('r', num(8))])]),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('color(');
    expect(code).toContain('sphere');
    expect(code).toContain('0.5');
  });
});

// ── Compound primitive detection ───────────────────────────────────────────

describe('codeToGraph — cone detection', () => {
  it('cylinder with r1/r2 → cone node', () => {
    const ast: OpenSCADAst = [
      call('cylinder', [
        named('h', num(20)),
        named('r1', num(10)),
        named('r2', num(0)),
        named('$fn', num(32)),
      ]),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('cone');
    expect(g.nodes[0]?.data).toMatchObject({ h: 20, r1: 10, r2: 0, fn: 32 });
  });

  it('cylinder with only r → cylinder node (not cone)', () => {
    const ast: OpenSCADAst = [call('cylinder', [named('h', num(20)), named('r', num(10))])];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('cylinder');
  });
});

describe('codeToGraph — torus detection (rotate_extrude → translate → circle)', () => {
  it('creates torus node with R and r', () => {
    const ast: OpenSCADAst = [
      call(
        'rotate_extrude',
        [named('$fn', num(32))],
        [
          call(
            'translate',
            [pos(vec3(15, 0, 0))],
            [call('circle', [pos(num(5)), named('$fn', num(32))])],
          ),
        ],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('torus');
    expect(g.nodes[0]?.data).toMatchObject({ R: 15, r: 5 });
  });

  it('round-trip: torus → graph → code contains rotate_extrude', () => {
    const ast: OpenSCADAst = [
      call(
        'rotate_extrude',
        [named('$fn', num(32))],
        [
          call(
            'translate',
            [pos(vec3(15, 0, 0))],
            [call('circle', [pos(num(5)), named('$fn', num(32))])],
          ),
        ],
      ),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('rotate_extrude');
    expect(code).toContain('translate');
    expect(code).toContain('circle');
  });
});

describe('codeToGraph — tube detection (difference of two cylinders)', () => {
  it('creates tube node from difference(cylinder, cylinder)', () => {
    const ast: OpenSCADAst = [
      call(
        'difference',
        [],
        [
          call('cylinder', [named('h', num(30)), named('r', num(10)), named('$fn', num(32))]),
          call('cylinder', [named('h', num(30)), named('r', num(7)), named('$fn', num(32))]),
        ],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('tube');
    expect(g.nodes[0]?.data).toMatchObject({ height: 30, outerRadius: 10, innerRadius: 7 });
  });

  it('difference of cylinder and sphere → difference node, not tube', () => {
    const ast: OpenSCADAst = [
      call(
        'difference',
        [],
        [
          call('cylinder', [named('h', num(20)), named('r', num(10))]),
          call('sphere', [named('r', num(5))]),
        ],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes.some((n) => n.type === 'difference')).toBe(true);
    expect(g.nodes.some((n) => n.type === 'tube')).toBe(false);
  });

  it('round-trip: tube → graph → code contains difference and cylinder', () => {
    const ast: OpenSCADAst = [
      call(
        'difference',
        [],
        [
          call('cylinder', [named('h', num(30)), named('r', num(10)), named('$fn', num(32))]),
          call('cylinder', [named('h', num(30)), named('r', num(7)), named('$fn', num(32))]),
        ],
      ),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('difference()');
    expect(code).toContain('cylinder');
  });
});

describe('codeToGraph — rounded-box detection (minkowski of cube + sphere)', () => {
  it('creates rounded-box node from minkowski(cube, sphere)', () => {
    const ast: OpenSCADAst = [
      call(
        'minkowski',
        [],
        [
          call('cube', [pos(vec3(14, 14, 14)), named('center', { kind: 'boolean', value: true })]),
          call('sphere', [named('r', num(3)), named('$fn', num(16))]),
        ],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('rounded-box');
    expect(g.nodes[0]?.data['radius']).toBe(3);
  });

  it('round-trip: rounded-box → graph → code contains minkowski', () => {
    const ast: OpenSCADAst = [
      call(
        'minkowski',
        [],
        [
          call('cube', [pos(vec3(14, 14, 14)), named('center', { kind: 'boolean', value: true })]),
          call('sphere', [named('r', num(3)), named('$fn', num(16))]),
        ],
      ),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('minkowski()');
    expect(code).toContain('sphere');
  });
});

describe('codeToGraph — pyramid detection (linear_extrude scale=0, circle)', () => {
  it('creates pyramid node', () => {
    const ast: OpenSCADAst = [
      call(
        'linear_extrude',
        [named('height', num(20)), named('scale', num(0))],
        [call('circle', [named('r', num(10)), named('$fn', num(4))])],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('pyramid');
    expect(g.nodes[0]?.data).toMatchObject({ height: 20, sides: 4 });
  });

  it('round-trip: pyramid → graph → code contains linear_extrude scale=0', () => {
    const ast: OpenSCADAst = [
      call(
        'linear_extrude',
        [named('height', num(20)), named('scale', num(0))],
        [call('circle', [named('r', num(10)), named('$fn', num(4))])],
      ),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('linear_extrude');
    expect(code).toContain('scale = 0');
    expect(code).toContain('circle');
  });
});

describe('codeToGraph — polygon detection (linear_extrude, circle, no scale)', () => {
  it('creates polygon node from linear_extrude(circle) without scale=0', () => {
    const ast: OpenSCADAst = [
      call(
        'linear_extrude',
        [named('height', num(5))],
        [call('circle', [named('r', num(10)), named('$fn', num(6))])],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('polygon');
    expect(g.nodes[0]?.data).toMatchObject({ height: 5, sides: 6, radius: 10 });
  });
});

describe('codeToGraph — wedge detection (linear_extrude, polygon with 3 points starting [0,0])', () => {
  it('creates wedge node from linear_extrude(polygon([[0,0],[w,0],[0,h]]))', () => {
    const vec2 = (x: number, y: number): OpenSCADExpr => ({
      kind: 'vector',
      elements: [num(x), num(y)],
    });
    const pointsList: OpenSCADExpr = {
      kind: 'vector',
      elements: [vec2(0, 0), vec2(20, 0), vec2(0, 20)],
    };
    const ast: OpenSCADAst = [
      call(
        'linear_extrude',
        [named('height', num(20))],
        [call('polygon', [named('points', pointsList)])],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('wedge');
    expect(g.nodes[0]?.data).toMatchObject({ width: 20, height: 20, depth: 20 });
  });

  it('handles positional points arg', () => {
    const vec2 = (x: number, y: number): OpenSCADExpr => ({
      kind: 'vector',
      elements: [num(x), num(y)],
    });
    const pointsList: OpenSCADExpr = {
      kind: 'vector',
      elements: [vec2(0, 0), vec2(15, 0), vec2(0, 10)],
    };
    const ast: OpenSCADAst = [
      call('linear_extrude', [named('height', num(25))], [call('polygon', [pos(pointsList)])]),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('wedge');
    expect(g.nodes[0]?.data).toMatchObject({ width: 15, height: 10, depth: 25 });
  });
});

describe('codeToGraph — half-sphere detection (intersection sphere + translate(cube))', () => {
  it('creates half-sphere node from intersection(sphere, translate(cube))', () => {
    const ast: OpenSCADAst = [
      call(
        'intersection',
        [],
        [
          call('sphere', [named('r', num(10)), named('$fn', num(32))]),
          call(
            'translate',
            [pos(vec3(0, 0, 0))],
            [
              call('cube', [
                pos(vec3(20, 20, 10)),
                named('center', { kind: 'boolean', value: true }),
              ]),
            ],
          ),
        ],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes[0]?.type).toBe('half-sphere');
    expect(g.nodes[0]?.data).toMatchObject({ radius: 10, fn: 32 });
  });

  it('bare intersection(sphere, cube) → intersection node, not half-sphere', () => {
    const ast: OpenSCADAst = [
      call(
        'intersection',
        [],
        [call('sphere', [named('r', num(15))]), call('cube', [pos(vec3(20, 20, 20))])],
      ),
    ];
    const g = codeToGraph(ast);
    expect(g.nodes.some((n) => n.type === 'intersection')).toBe(true);
    expect(g.nodes.some((n) => n.type === 'half-sphere')).toBe(false);
  });

  it('round-trip: half-sphere → graph → code contains intersection and sphere', () => {
    const ast: OpenSCADAst = [
      call(
        'intersection',
        [],
        [
          call('sphere', [named('r', num(10)), named('$fn', num(32))]),
          call(
            'translate',
            [pos(vec3(0, 0, 0))],
            [
              call('cube', [
                pos(vec3(20, 20, 10)),
                named('center', { kind: 'boolean', value: true }),
              ]),
            ],
          ),
        ],
      ),
    ];
    const graph = codeToGraph(ast);
    const code = graphToCode(graph);
    expect(code).toContain('intersection()');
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
    expect(graphToCode(graph)).toContain('sphere(r = 12, $fn = 32)');
    // Simulate what the AST parser would return for that source:
    const simulatedAst: OpenSCADAst = [
      call('sphere', [named('r', num(12)), named('$fn', num(32))]),
    ];
    const graph2 = codeToGraph(simulatedAst);
    expect(graph2.nodes[0]?.data['r']).toBe(12);
    expect(graph2.nodes[0]?.type).toBe('sphere');
  });
});
