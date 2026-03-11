import type {
  SceneObject,
  OpenSCADAst,
  OpenSCADNode,
  OpenSCADArg,
  OpenSCADExpr,
  PrimitiveType,
  BooleanOperation,
} from '@openscad-studio/ui';

type AnyParams = SceneObject['params'];

export function codeToVisual(ast: OpenSCADAst | null): SceneObject[] {
  if (!ast) return [];
  return ast.flatMap(nodeToObjects);
}

function nodeToObjects(node: OpenSCADNode): SceneObject[] {
  if (node.kind !== 'module-call') return [];
  const { name, args, children } = node;
  return moduleCallToObjects(name, args, children);
}

function moduleCallToObjects(
  name: string,
  args: OpenSCADArg[],
  children: OpenSCADNode[],
): SceneObject[] {
  switch (name) {
    case 'cube':     return [parseCube(args)];
    case 'sphere':   return [parseSphere(args)];
    case 'cylinder': return [parseCylinder(args)];
    case 'text':     return [parseText(args)];

    case 'color': {
      const childObjs = children.flatMap(nodeToObjects);
      if (childObjs.length === 0) return [];
      const colorExpr = args[0]?.value;
      let hex = '#aaaaaa';
      if (colorExpr?.kind === 'vector' && colorExpr.elements.length >= 3) {
        const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
        const r = clamp(numVal(colorExpr.elements[0], 0) * 255);
        const g = clamp(numVal(colorExpr.elements[1], 0) * 255);
        const b = clamp(numVal(colorExpr.elements[2], 0) * 255);
        hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
      }
      return childObjs.map(obj => ({ ...obj, color: hex }));
    }

    case 'translate':
    case 'rotate':
    case 'scale': {
      const childObjs = children.flatMap(nodeToObjects);
      return childObjs.map(obj => applyTransform(name, args, obj));
    }

    case 'union': {
      const allObjs = children.flatMap(nodeToObjects);
      const base = allObjs[0];
      if (!base) return [];
      return [{ ...base, operation: 'union' as BooleanOperation, children: allObjs.slice(1) }];
    }

    case 'difference': {
      // Tube / ring: difference of two same-height cylinders
      if (children.length === 2) {
        const c0 = children[0];
        const c1 = children[1];
        if (c0?.kind === 'module-call' && c1?.kind === 'module-call' &&
            c0.name === 'cylinder' && c1.name === 'cylinder') {
          const h0 = numVal(getArgVal(c0.args, 'h', 0), 0);
          const h1 = numVal(getArgVal(c1.args, 'h', 0), 0);
          if (h0 === h1) {
            const r0 = numVal(getArgVal(c0.args, 'r', 1), 10);
            const r1 = numVal(getArgVal(c1.args, 'r', 1), 5);
            const fn = fnVal(c0.args);
            const outerRadius = Math.max(r0, r1);
            const innerRadius = Math.min(r0, r1);
            // Ring if height ≤ outerRadius (flat), otherwise tube
            if (h0 <= outerRadius) {
              return [makeObj('ring', { outerRadius, innerRadius, height: h0, fn })];
            }
            return [makeObj('tube', { height: h0, outerRadius, innerRadius, fn })];
          }
        }
      }
      const allObjs = children.flatMap(nodeToObjects);
      const base = allObjs[0];
      if (!base) return [];
      return [{ ...base, operation: 'difference' as BooleanOperation, children: allObjs.slice(1) }];
    }

    case 'intersection': {
      if (children.length === 2) {
        const c0 = children[0];
        const c1 = children[1];
        // Half-sphere: intersection(sphere, translate(cube))
        if (c0?.kind === 'module-call' && c1?.kind === 'module-call' &&
            c0.name === 'sphere' && c1.name === 'translate') {
          const inner = c1.children[0];
          if (inner?.kind === 'module-call' && inner.name === 'cube') {
            const r = numVal(getArgVal(c0.args, 'r', 0), 10);
            return [makeObj('half-sphere', { radius: r, fn: fnVal(c0.args) })];
          }
        }
        // Round-roof: intersection(rotate(cylinder), translate(cube))
        if (c0?.kind === 'module-call' && c1?.kind === 'module-call' &&
            c0.name === 'rotate' && c1.name === 'translate') {
          const rotChild = c0.children[0];
          const transChild = c1.children[0];
          if (rotChild?.kind === 'module-call' && rotChild.name === 'cylinder' &&
              transChild?.kind === 'module-call' && transChild.name === 'cube') {
            const depth  = numVal(getArgVal(rotChild.args, 'h', 0), 20);
            const r      = numVal(getArgVal(rotChild.args, 'r', 1), 15);
            const fn     = fnVal(rotChild.args);
            const cubeExpr = getArgVal(transChild.args, 'size', 0);
            const height   = vecElem(cubeExpr, 2, 15);
            return [makeObj('round-roof', { width: r * 2, depth, height, fn })];
          }
        }
      }
      const allObjs = children.flatMap(nodeToObjects);
      const base = allObjs[0];
      if (!base) return [];
      return [{ ...base, operation: 'intersection' as BooleanOperation, children: allObjs.slice(1) }];
    }

    case 'linear_extrude': {
      const height = numVal(getArgVal(args, 'height', 0), 10);
      const scale  = numVal(args.find(a => a.name === 'scale')?.value, 1);
      const child  = children[0];
      if (child?.kind === 'module-call') {
        if (child.name === 'circle') {
          const r  = numVal(getArgVal(child.args, 'r', 0), 10);
          const fn = Math.round(numVal(child.args.find(a => a.name === '$fn')?.value, 32));
          if (scale === 0) return [makeObj('pyramid',  { base: r * 2, height, sides: fn })];
          return              [makeObj('polygon',  { radius: r, height, sides: fn })];
        }
        if (child.name === 'polygon') {
          const pointsArg = child.args.find(a => a.name === 'points') ?? child.args[0];
          if (pointsArg?.value.kind === 'vector') {
            const pts = pointsArg.value.elements;
            if (pts.length === 3) {
              const p0 = pts[0]; const p1 = pts[1]; const p2 = pts[2];
              if (p0?.kind === 'vector' && p1?.kind === 'vector' && p2?.kind === 'vector') {
                const x0 = resolveNum(p0.elements[0], -1);
                if (x0 === 0) {
                  // wedge: [[0,0],[w,0],[0,h]]
                  const w = resolveNum(p1.elements[0], 10);
                  const h = resolveNum(p2.elements[1], 10);
                  return [makeObj('wedge', { width: w, depth: height, height: h })];
                } else {
                  // roof: [[-w/2,0],[w/2,0],[0,h]]
                  const w = Math.abs(x0) * 2;
                  const h = resolveNum(p2.elements[1], 10);
                  return [makeObj('roof', { width: w, depth: height, height: h })];
                }
              }
            }
          }
        }
      }
      return [makeObj('code-block', { source: `/* ${name}(...) */` })];
    }

    case 'rotate_extrude': {
      const fn    = fnVal(args);
      const child = children[0];
      if (child?.kind === 'module-call' && child.name === 'translate') {
        const R     = vecElem(child.args[0]?.value, 0, 15);
        const inner = child.children[0];
        if (inner?.kind === 'module-call' && inner.name === 'circle') {
          const r = numVal(getArgVal(inner.args, 'r', 0), 5);
          return [makeObj('torus', { outerRadius: R, tubeRadius: r, fn })];
        }
      }
      return [makeObj('code-block', { source: `/* ${name}(...) */` })];
    }

    case 'minkowski': {
      const c0 = children[0]; const c1 = children[1];
      if (c0?.kind === 'module-call' && c1?.kind === 'module-call' &&
          c0.name === 'cube' && c1.name === 'sphere') {
        const sizeExpr = getArgVal(c0.args, 'size', 0);
        const r  = numVal(getArgVal(c1.args, 'r', 0), 3);
        const iw = vecElem(sizeExpr, 0, 14);
        const id = vecElem(sizeExpr, 1, 14);
        const ih = vecElem(sizeExpr, 2, 14);
        return [makeObj('rounded-box', { width: iw + 2 * r, depth: id + 2 * r, height: ih + 2 * r, radius: r })];
      }
      return [makeObj('code-block', { source: `/* ${name}(...) */` })];
    }

    case 'polyhedron': {
      // Best-effort: treat as icosahedron, recover radius from first vertex magnitude
      const pointsArg = args.find(a => a.name === 'points') ?? args[0];
      let radius = 10;
      if (pointsArg?.value.kind === 'vector' && pointsArg.value.elements.length > 0) {
        const first = pointsArg.value.elements[0];
        if (first?.kind === 'vector' && first.elements.length >= 3) {
          const x = resolveNum(first.elements[0], 0);
          const y = resolveNum(first.elements[1], 0);
          const z = resolveNum(first.elements[2], 0);
          radius = parseFloat(Math.sqrt(x * x + y * y + z * z).toFixed(4));
        }
      }
      return [makeObj('icosahedron', { radius })];
    }

    default:
      return [makeObj('code-block', { source: `/* ${name}(...) */` })];
  }
}

// ── Arg helpers ──────────────────────────────────────────────────────────────

function getArgVal(args: OpenSCADArg[], argName: string, pos: number): OpenSCADExpr | undefined {
  return args.find(a => a.name === argName)?.value ?? args[pos]?.value;
}

function numVal(expr: OpenSCADExpr | undefined, fallback: number): number {
  return expr?.kind === 'number' ? expr.value : fallback;
}

/** Like numVal but also resolves unary-minus (e.g. -5 parsed as unary-op). */
function resolveNum(expr: OpenSCADExpr | undefined, fallback: number): number {
  if (!expr) return fallback;
  if (expr.kind === 'number') return expr.value;
  if (expr.kind === 'unary-op' && expr.op === '-') return -resolveNum((expr as { operand: OpenSCADExpr }).operand, fallback);
  return fallback;
}

function strVal(expr: OpenSCADExpr | undefined, fallback: string): string {
  return expr?.kind === 'string' ? expr.value : fallback;
}

function boolVal(expr: OpenSCADExpr | undefined, fallback: boolean): boolean {
  return expr?.kind === 'boolean' ? expr.value : fallback;
}

function vecElem(expr: OpenSCADExpr | undefined, idx: number, fallback: number): number {
  if (!expr || expr.kind !== 'vector') return fallback;
  return numVal(expr.elements[idx], fallback);
}

function fnVal(args: OpenSCADArg[]): number {
  return numVal(args.find(a => a.name === '$fn')?.value, 32);
}

// ── Primitive parsers ─────────────────────────────────────────────────────────

function parseCube(args: OpenSCADArg[]): SceneObject {
  const sizeExpr = getArgVal(args, 'size', 0);
  let width = 10, height = 10, depth = 10;
  if (sizeExpr?.kind === 'vector') {
    width  = vecElem(sizeExpr, 0, 10);
    height = vecElem(sizeExpr, 1, 10);
    depth  = vecElem(sizeExpr, 2, 10);
  } else if (sizeExpr?.kind === 'number') {
    width = height = depth = sizeExpr.value;
  }
  const center = boolVal(getArgVal(args, 'center', 1), false);
  return makeObj('box', { width, height, depth, center });
}

function parseSphere(args: OpenSCADArg[]): SceneObject {
  const r  = numVal(getArgVal(args, 'r', 0), 10);
  const fn = fnVal(args);
  return makeObj('sphere', { radius: r, fn });
}

function parseCylinder(args: OpenSCADArg[]): SceneObject {
  const h  = numVal(getArgVal(args, 'h', 0), 10);
  const fn = fnVal(args);
  const r1Arg = args.find(a => a.name === 'r1');
  const r2Arg = args.find(a => a.name === 'r2');
  if (r1Arg !== undefined || r2Arg !== undefined) {
    const radiusBottom = numVal(r1Arg?.value, 10);
    const radiusTop    = numVal(r2Arg?.value, 0);
    return makeObj('cone', { height: h, radiusBottom, radiusTop, fn });
  }
  const r = numVal(getArgVal(args, 'r', 1), 5);
  return makeObj('cylinder', { height: h, radius: r, fn });
}

function parseText(args: OpenSCADArg[]): SceneObject {
  const text   = strVal(getArgVal(args, 'text', 0), '');
  const size   = numVal(getArgVal(args, 'size', 1), 10);
  const font   = strVal(getArgVal(args, 'font', 2), 'Liberation Sans');
  const halign = strVal(getArgVal(args, 'halign', 3), 'left');
  const valign = strVal(getArgVal(args, 'valign', 4), 'baseline');
  return makeObj('text', { text, size, font, halign, valign });
}

// ── Transform application ────────────────────────────────────────────────────

function applyTransform(kind: string, args: OpenSCADArg[], obj: SceneObject): SceneObject {
  const transform = { ...obj.transform };
  const vecArg = args[0]?.value;

  if (kind === 'translate') {
    transform.position = {
      x: vecElem(vecArg, 0, 0),
      y: vecElem(vecArg, 1, 0),
      z: vecElem(vecArg, 2, 0),
    };
  } else if (kind === 'rotate') {
    transform.rotation = {
      x: vecElem(vecArg, 0, 0),
      y: vecElem(vecArg, 1, 0),
      z: vecElem(vecArg, 2, 0),
    };
  } else if (kind === 'scale') {
    transform.scale = {
      x: vecElem(vecArg, 0, 1),
      y: vecElem(vecArg, 1, 1),
      z: vecElem(vecArg, 2, 1),
    };
  }
  return { ...obj, id: crypto.randomUUID(), transform };
}

// ── SceneObject factory ──────────────────────────────────────────────────────

function makeObj(type: PrimitiveType, params: AnyParams): SceneObject {
  return {
    id: crypto.randomUUID(),
    type,
    transform: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale:    { x: 1, y: 1, z: 1 },
    },
    params,
    operation: 'union',
    children:  [],
    color:     '#4a90d9',
    visible:   true,
    isHole:    false,
  };
}
