import type {
  NodeGraphState,
  NodeInstance,
  EdgeInstance,
  OpenSCADAst,
  OpenSCADNode,
  OpenSCADArg,
  OpenSCADExpr,
} from '@openscad-studio/ui';

const emptyGraph: NodeGraphState = {
  nodes: [],
  edges: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  subGraphs: {},
};

/** Module names we know how to convert to typed nodes. */
const RECOGNIZED = new Set([
  'sphere', 'cube', 'cylinder',
  'union', 'difference', 'intersection',
  'translate', 'rotate', 'scale',
  'color',
  'linear_extrude', 'rotate_extrude', 'minkowski',
]);

// Layout constants (pixels)
const X_STEP = 250;
const Y_STEP = 150;

// ── Expression evaluation helpers ─────────────────────────────────────────

function evalNum(expr: OpenSCADExpr): number | null {
  if (expr.kind === 'number') return expr.value;
  if (expr.kind === 'unary-op' && expr.op === '-') {
    const v = evalNum(expr.operand);
    return v !== null ? -v : null;
  }
  return null;
}

function evalVec3(expr: OpenSCADExpr): [number, number, number] | null {
  if (expr.kind !== 'vector') return null;
  const [e0, e1, e2] = expr.elements;
  if (!e0 || !e1 || !e2) return null;
  const x = evalNum(e0), y = evalNum(e1), z = evalNum(e2);
  if (x === null || y === null || z === null) return null;
  return [x, y, z];
}

/** Named argument value, or null. */
function getNamedNum(args: OpenSCADArg[], name: string): number | null {
  const arg = args.find(a => a.name === name);
  return arg ? evalNum(arg.value) : null;
}

/** Positional argument expression (skipping named), or null. */
function getPosExpr(args: OpenSCADArg[], idx: number): OpenSCADExpr | null {
  const positionals = args.filter(a => a.name === undefined);
  return positionals[idx]?.value ?? null;
}

function getPosNum(args: OpenSCADArg[], idx: number): number | null {
  const e = getPosExpr(args, idx);
  return e ? evalNum(e) : null;
}

// ── AST → source serializer (for code-block fallback) ────────────────────

function exprToSrc(expr: OpenSCADExpr): string {
  switch (expr.kind) {
    case 'number':    return String(expr.value);
    case 'string':    return `"${expr.value}"`;
    case 'boolean':   return String(expr.value);
    case 'identifier': return expr.name;
    case 'vector':    return `[${expr.elements.map(exprToSrc).join(', ')}]`;
    case 'binary-op': return `(${exprToSrc(expr.left)} ${expr.op} ${exprToSrc(expr.right)})`;
    case 'unary-op':  return `${expr.op}${exprToSrc(expr.operand)}`;
    case 'function-call': {
      const argStrs = expr.args.map(a =>
        a.name ? `${a.name} = ${exprToSrc(a.value)}` : exprToSrc(a.value),
      );
      return `${expr.name}(${argStrs.join(', ')})`;
    }
  }
}

function nodeToSrc(node: OpenSCADNode, indent = ''): string {
  if (node.kind !== 'module-call') return `${indent}// ${node.kind}`;
  const argStrs = node.args.map(a =>
    a.name ? `${a.name} = ${exprToSrc(a.value)}` : exprToSrc(a.value),
  );
  const argStr = argStrs.join(', ');
  if (node.children.length === 0) return `${indent}${node.name}(${argStr});`;
  const childStr = node.children.map(c => nodeToSrc(c, `${indent}  `)).join('\n');
  return `${indent}${node.name}(${argStr}) {\n${childStr}\n${indent}}`;
}

// ── Main conversion ───────────────────────────────────────────────────────

/**
 * Converts an OpenSCAD AST to a React Flow node graph.
 * Best-effort: unrecognised constructs become `code-block` nodes.
 * Never throws — malformed or null AST returns an empty graph.
 */
export function codeToGraph(ast: OpenSCADAst | null): NodeGraphState {
  if (!ast || ast.length === 0) return emptyGraph;

  const nodes: NodeInstance[] = [];
  const edges: EdgeInstance[] = [];
  let nCount = 0;
  let eCount = 0;

  function newId(): string { return String(++nCount); }
  function newEId(): string { return `e${++eCount}`; }

  function addEdge(source: string, target: string, targetHandle: string): void {
    edges.push({ id: newEId(), source, sourceHandle: 'out', target, targetHandle });
  }

  /**
   * Process one AST node. Returns the id of the created output node, or null.
   * `x` / `y` are the suggested position of THIS node (children go to the left).
   */
  function process(scadNode: OpenSCADNode, x: number, y: number): string | null {
    try {
      if (scadNode.kind !== 'module-call') {
        const id = newId();
        nodes.push({ id, type: 'code-block', position: { x, y }, data: { source: nodeToSrc(scadNode) } });
        return id;
      }

      const { name, args, children } = scadNode;
      const id = newId();

      if (!RECOGNIZED.has(name)) {
        nodes.push({ id, type: 'code-block', position: { x, y }, data: { source: nodeToSrc(scadNode) } });
        return id;
      }

      switch (name) {
        case 'sphere': {
          const r  = getNamedNum(args, 'r')  ?? getPosNum(args, 0) ?? 10;
          const fn = getNamedNum(args, '$fn') ?? 32;
          nodes.push({ id, type: 'sphere', position: { x, y }, data: { r, fn } });
          return id;
        }

        case 'cube': {
          const pos0 = getPosExpr(args, 0);
          let cx = 10, cy = 10, cz = 10;
          if (pos0) {
            const v3 = evalVec3(pos0);
            if (v3) { [cx, cy, cz] = v3; }
            else { const n = evalNum(pos0); if (n !== null) { cx = cy = cz = n; } }
          }
          nodes.push({ id, type: 'cube', position: { x, y }, data: { x: cx, y: cy, z: cz } });
          return id;
        }

        case 'cylinder': {
          const h   = getNamedNum(args, 'h')   ?? getPosNum(args, 0) ?? 20;
          const fn  = getNamedNum(args, '$fn') ?? 32;
          const r1Arg = args.find(a => a.name === 'r1');
          const r2Arg = args.find(a => a.name === 'r2');
          if (r1Arg !== undefined || r2Arg !== undefined) {
            const r1 = r1Arg ? (evalNum(r1Arg.value) ?? 10) : 10;
            const r2 = r2Arg ? (evalNum(r2Arg.value) ?? 0)  : 0;
            nodes.push({ id, type: 'cone', position: { x, y }, data: { h, r1, r2, fn } });
          } else {
            const r = getNamedNum(args, 'r') ?? getPosNum(args, 1) ?? 10;
            nodes.push({ id, type: 'cylinder', position: { x, y }, data: { h, r, fn } });
          }
          return id;
        }

        case 'difference': {
          // tube / ring: difference() { cylinder(h, r_outer); cylinder(h, r_inner); }
          if (children.length === 2) {
            const c0 = children[0];
            const c1 = children[1];
            if (
              c0?.kind === 'module-call' && c0.name === 'cylinder' &&
              c1?.kind === 'module-call' && c1.name === 'cylinder'
            ) {
              const h0 = getNamedNum(c0.args, 'h') ?? getPosNum(c0.args, 0);
              const h1 = getNamedNum(c1.args, 'h') ?? getPosNum(c1.args, 0);
              if (h0 !== null && h1 !== null && h0 === h1) {
                const outerR = getNamedNum(c0.args, 'r') ?? getPosNum(c0.args, 1) ?? 10;
                const innerR = getNamedNum(c1.args, 'r') ?? getPosNum(c1.args, 1) ?? 5;
                const fn     = getNamedNum(c0.args, '$fn') ?? 32;
                nodes.push({ id, type: 'tube', position: { x, y }, data: { height: h0, outerRadius: outerR, innerRadius: innerR, fn } });
                return id;
              }
            }
          }
          // Normal boolean difference
          nodes.push({ id, type: 'difference', position: { x, y }, data: {} });
          const diffHandles = ['a', 'b', 'c', 'd'];
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const handle = diffHandles[i];
            if (!child || !handle) continue;
            const childId = process(child, x - X_STEP, y + i * Y_STEP);
            if (childId) addEdge(childId, id, handle);
          }
          return id;
        }

        case 'intersection': {
          // half-sphere: intersection() { sphere(r, fn); [translate] cube([r*2, r*2, r], center=true) }
          if (children.length === 2) {
            const c0 = children[0];
            const c1 = children[1];
            // half-sphere: intersection() { sphere(r,fn); translate([0,0,0]) cube([r*2,r*2,r], center=true) }
            // Requires translate(cube) — not a bare cube — to avoid false-positive on general intersection(sphere,cube).
            if (
              c0?.kind === 'module-call' && c0.name === 'sphere' &&
              c1?.kind === 'module-call' && c1.name === 'translate' &&
              c1.children[0]?.kind === 'module-call' && c1.children[0].name === 'cube'
            ) {
              const r  = getNamedNum(c0.args, 'r') ?? getPosNum(c0.args, 0) ?? 10;
              const fn = getNamedNum(c0.args, '$fn') ?? 32;
              nodes.push({ id, type: 'half-sphere', position: { x, y }, data: { radius: r, fn } });
              return id;
            }
            // round-roof: intersection() { rotate([90,0,0]) cylinder(h,r,fn,center); translate cube([w*2,d,h]) }
            if (
              c0?.kind === 'module-call' && c0.name === 'rotate' &&
              c1?.kind === 'module-call' && c1.name === 'translate'
            ) {
              const rotCyl   = c0.children[0];
              const transCube = c1.children[0];
              if (
                rotCyl?.kind === 'module-call' && rotCyl.name === 'cylinder' &&
                transCube?.kind === 'module-call' && transCube.name === 'cube'
              ) {
                const depth  = getNamedNum(rotCyl.args, 'h') ?? getPosNum(rotCyl.args, 0) ?? 20;
                const rCyl   = getNamedNum(rotCyl.args, 'r') ?? getPosNum(rotCyl.args, 1) ?? 15;
                const fn     = getNamedNum(rotCyl.args, '$fn') ?? 32;
                const cubeVec = getPosExpr(transCube.args, 0);
                const cubeH   = cubeVec?.kind === 'vector' ? (evalNum(cubeVec.elements[2]!) ?? 15) : 15;
                nodes.push({ id, type: 'round-roof', position: { x, y }, data: { width: rCyl * 2, depth, height: cubeH, fn } });
                return id;
              }
            }
          }
          // Normal boolean intersection
          nodes.push({ id, type: 'intersection', position: { x, y }, data: {} });
          const sectHandles = ['a', 'b', 'c', 'd'];
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const handle = sectHandles[i];
            if (!child || !handle) continue;
            const childId = process(child, x - X_STEP, y + i * Y_STEP);
            if (childId) addEdge(childId, id, handle);
          }
          return id;
        }

        case 'union': {
          nodes.push({ id, type: 'union', position: { x, y }, data: {} });
          const unionHandles = ['a', 'b', 'c', 'd'];
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const handle = unionHandles[i];
            if (!child || !handle) continue;
            const childId = process(child, x - X_STEP, y + i * Y_STEP);
            if (childId) addEdge(childId, id, handle);
          }
          return id;
        }

        case 'linear_extrude': {
          const height = getNamedNum(args, 'height') ?? getPosNum(args, 0) ?? 10;
          const scale  = getNamedNum(args, 'scale');
          const child  = children[0];
          if (!child || child.kind !== 'module-call') {
            nodes.push({ id, type: 'code-block', position: { x, y }, data: { source: nodeToSrc(scadNode) } });
            return id;
          }

          // pyramid: linear_extrude(height, scale=0) circle(r, $fn=sides)
          if (scale === 0 && child.name === 'circle') {
            const r     = getNamedNum(child.args, 'r') ?? getPosNum(child.args, 0) ?? 10;
            const sides = getNamedNum(child.args, '$fn') ?? 4;
            nodes.push({ id, type: 'pyramid', position: { x, y }, data: { base: r * 2, height, sides } });
            return id;
          }

          // polygon / extruded-polygon: linear_extrude(height) circle(r, $fn=sides)
          if (child.name === 'circle') {
            const r     = getNamedNum(child.args, 'r') ?? getPosNum(child.args, 0) ?? 10;
            const sides = getNamedNum(child.args, '$fn') ?? 32;
            nodes.push({ id, type: 'polygon', position: { x, y }, data: { sides, radius: r, height } });
            return id;
          }

          // wedge / roof: linear_extrude(height) polygon([[...]])
          if (child.name === 'polygon') {
            // Handle both positional and named 'points' arg
            const pointsExpr = child.args.find(a => a.name === 'points')?.value
              ?? getPosExpr(child.args, 0);
            if (pointsExpr?.kind === 'vector' && pointsExpr.elements.length >= 3) {
              const p0 = pointsExpr.elements[0];
              const p1 = pointsExpr.elements[1];
              const p2 = pointsExpr.elements[2];
              if (p0?.kind === 'vector' && p1?.kind === 'vector' && p2?.kind === 'vector') {
                const x0 = evalNum(p0.elements[0]!) ?? 0;
                if (x0 < 0) {
                  // roof: [[-w/2,0],[w/2,0],[0,h]]
                  const w = (evalNum(p1.elements[0]!) ?? 15) * 2;
                  const h = evalNum(p2.elements[1]!) ?? 15;
                  nodes.push({ id, type: 'roof', position: { x, y }, data: { width: w, depth: height, height: h } });
                } else {
                  // wedge: [[0,0],[w,0],[0,h]]
                  const w = evalNum(p1.elements[0]!) ?? 20;
                  const h = evalNum(p2.elements[1]!) ?? 20;
                  nodes.push({ id, type: 'wedge', position: { x, y }, data: { width: w, depth: height, height: h } });
                }
                return id;
              }
            }
          }

          nodes.push({ id, type: 'code-block', position: { x, y }, data: { source: nodeToSrc(scadNode) } });
          return id;
        }

        case 'rotate_extrude': {
          // torus: rotate_extrude($fn) translate([R,0,0]) circle(r)
          const fn = getNamedNum(args, '$fn') ?? 32;
          const child = children[0];
          if (
            child?.kind === 'module-call' && child.name === 'translate' &&
            child.children[0]?.kind === 'module-call' && child.children[0].name === 'circle'
          ) {
            const tVec   = getPosExpr(child.args, 0);
            const outerR = tVec?.kind === 'vector' ? (evalNum(tVec.elements[0]!) ?? 15) : 15;
            const circleChild = child.children[0];
            const tubeR  = getNamedNum(circleChild.args, 'r') ?? getPosNum(circleChild.args, 0) ?? 5;
            nodes.push({ id, type: 'torus', position: { x, y }, data: { R: outerR, r: tubeR, fn } });
            return id;
          }
          nodes.push({ id, type: 'code-block', position: { x, y }, data: { source: nodeToSrc(scadNode) } });
          return id;
        }

        case 'minkowski': {
          // rounded-box: minkowski() { cube([w,d,h], center=true); sphere(r, $fn=16); }
          if (children.length === 2) {
            const c0 = children[0];
            const c1 = children[1];
            if (
              c0?.kind === 'module-call' && c0.name === 'cube' &&
              c1?.kind === 'module-call' && c1.name === 'sphere'
            ) {
              const sphereR  = getNamedNum(c1.args, 'r') ?? getPosNum(c1.args, 0) ?? 0;
              const cubeVec  = getPosExpr(c0.args, 0);
              if (cubeVec?.kind === 'vector' && cubeVec.elements.length >= 3) {
                const cw = evalNum(cubeVec.elements[0]!) ?? 0;
                const cd = evalNum(cubeVec.elements[1]!) ?? 0;
                const ch = evalNum(cubeVec.elements[2]!) ?? 0;
                nodes.push({ id, type: 'rounded-box', position: { x, y }, data: {
                  width:  cw + 2 * sphereR,
                  depth:  cd + 2 * sphereR,
                  height: ch + 2 * sphereR,
                  radius: sphereR,
                }});
                return id;
              }
            }
          }
          nodes.push({ id, type: 'code-block', position: { x, y }, data: { source: nodeToSrc(scadNode) } });
          return id;
        }

        case 'color': {
          let r = 1, g = 1, b = 1;
          const colorExpr = args[0]?.value;
          if (colorExpr?.kind === 'vector' && colorExpr.elements.length >= 3) {
            r = evalNum(colorExpr.elements[0]!) ?? 1;
            g = evalNum(colorExpr.elements[1]!) ?? 1;
            b = evalNum(colorExpr.elements[2]!) ?? 1;
          }
          nodes.push({ id, type: 'color', position: { x, y }, data: { r, g, b } });
          if (children.length > 0 && children[0]) {
            const childId = process(children[0], x - X_STEP, y);
            if (childId) addEdge(childId, id, 'geom');
          }
          return id;
        }

        case 'translate':
        case 'rotate':
        case 'scale': {
          const defVal = name === 'scale' ? 1 : 0;
          let tx = defVal, ty = defVal, tz = defVal;
          const pos0 = getPosExpr(args, 0);
          if (pos0) {
            const v3 = evalVec3(pos0);
            if (v3) [tx, ty, tz] = v3;
          }
          nodes.push({ id, type: name, position: { x, y }, data: { x: tx, y: ty, z: tz } });
          // Connect each child to this node's `geom` input
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            if (!child) continue;
            const childId = process(child, x - X_STEP, y + i * Y_STEP);
            if (childId) addEdge(childId, id, 'geom');
          }
          return id;
        }

        default: {
          nodes.push({ id, type: 'code-block', position: { x, y }, data: { source: nodeToSrc(scadNode) } });
          return id;
        }
      }
    } catch {
      return null;
    }
  }

  // Top-level nodes are placed on the right (x=500); children recurse left
  let y = 0;
  for (const node of ast) {
    process(node, 500, y);
    y += Y_STEP;
  }

  return { nodes, edges, viewport: { x: 0, y: 0, zoom: 1 }, subGraphs: {} };
}
