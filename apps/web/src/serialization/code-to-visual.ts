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

    case 'translate':
    case 'rotate':
    case 'scale': {
      const childObjs = children.flatMap(nodeToObjects);
      return childObjs.map(obj => applyTransform(name, args, obj));
    }

    case 'union':
    case 'difference':
    case 'intersection': {
      const allObjs = children.flatMap(nodeToObjects);
      const base = allObjs[0];
      if (!base) return [];
      const operation = name as BooleanOperation;
      return [{ ...base, operation, children: allObjs.slice(1) }];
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
    color:     '#aaaaaa',
    visible:   true,
    isHole:    false,
  };
}
