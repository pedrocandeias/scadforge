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
          const h  = getNamedNum(args, 'h')  ?? getPosNum(args, 0) ?? 20;
          const r  = getNamedNum(args, 'r')  ?? getPosNum(args, 1) ?? 10;
          const fn = getNamedNum(args, '$fn') ?? 32;
          nodes.push({ id, type: 'cylinder', position: { x, y }, data: { h, r, fn } });
          return id;
        }

        case 'union':
        case 'difference':
        case 'intersection': {
          nodes.push({ id, type: name, position: { x, y }, data: {} });
          const handles = ['a', 'b', 'c', 'd'];
          for (let i = 0; i < children.length; i++) {
            const child = children[i];
            const handle = handles[i];
            if (!child || !handle) continue;
            const childId = process(child, x - X_STEP, y + i * Y_STEP);
            if (childId) addEdge(childId, id, handle);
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
