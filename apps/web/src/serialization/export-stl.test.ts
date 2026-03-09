import { describe, it, expect } from 'vitest';
import { exportSTL } from './export-stl';
import type { Mesh } from '@openscad-studio/ui';

// ── Helpers ───────────────────────────────────────────────────────────────

function makeView(mesh: Mesh) {
  return new DataView(exportSTL(mesh));
}

/** Read triangle count from byte offset 80 (uint32 LE). */
function triCount(view: DataView): number {
  return view.getUint32(80, true);
}

// ── Fixtures ──────────────────────────────────────────────────────────────

const emptyMesh: Mesh = {
  vertices: new Float32Array(0),
  faces:    new Uint32Array(0),
};

/**
 * One triangle: vertices (0,0,0) (1,0,0) (0,1,0)
 * Normal should be (0,0,1) (pointing toward +Z).
 */
const oneTri: Mesh = {
  vertices: new Float32Array([
    0, 0, 0,  // vertex 0
    1, 0, 0,  // vertex 1
    0, 1, 0,  // vertex 2
  ]),
  faces: new Uint32Array([0, 1, 2]),
};

/**
 * Two triangles forming a unit right-angle triangle fan.
 * Vertices (0,0,0) (2,0,0) (2,2,0) (0,2,0)
 * Faces: [0,1,2] and [0,2,3]
 */
const twoTri: Mesh = {
  vertices: new Float32Array([
    0, 0, 0,
    2, 0, 0,
    2, 2, 0,
    0, 2, 0,
  ]),
  faces: new Uint32Array([0, 1, 2, 0, 2, 3]),
};

// ── Empty mesh ────────────────────────────────────────────────────────────

describe('exportSTL — empty mesh', () => {
  it('returns an ArrayBuffer', () => {
    expect(exportSTL(emptyMesh)).toBeInstanceOf(ArrayBuffer);
  });

  it('is exactly 84 bytes (header only)', () => {
    expect(exportSTL(emptyMesh).byteLength).toBe(84);
  });

  it('triangle count in header is 0', () => {
    expect(triCount(makeView(emptyMesh))).toBe(0);
  });

  it('does not throw', () => {
    expect(() => exportSTL(emptyMesh)).not.toThrow();
  });
});

// ── One triangle ──────────────────────────────────────────────────────────

describe('exportSTL — one triangle', () => {
  it('byte length is 84 + 50 = 134', () => {
    expect(exportSTL(oneTri).byteLength).toBe(134);
  });

  it('triangle count in header is 1', () => {
    expect(triCount(makeView(oneTri))).toBe(1);
  });

  it('normal at offset 84 is (0, 0, 1)', () => {
    const view = makeView(oneTri);
    const nx = view.getFloat32(84,      true);
    const ny = view.getFloat32(84 + 4,  true);
    const nz = view.getFloat32(84 + 8,  true);
    expect(nx).toBeCloseTo(0, 5);
    expect(ny).toBeCloseTo(0, 5);
    expect(nz).toBeCloseTo(1, 5);
  });

  it('first vertex at offset 96 matches (0, 0, 0)', () => {
    const view = makeView(oneTri);
    expect(view.getFloat32(96,      true)).toBeCloseTo(0, 5);
    expect(view.getFloat32(96 + 4,  true)).toBeCloseTo(0, 5);
    expect(view.getFloat32(96 + 8,  true)).toBeCloseTo(0, 5);
  });

  it('attribute byte count at offset 132 is 0', () => {
    const view = makeView(oneTri);
    expect(view.getUint16(132, true)).toBe(0);
  });
});

// ── Two triangles ─────────────────────────────────────────────────────────

describe('exportSTL — two triangles', () => {
  it('byte length is 84 + 2×50 = 184', () => {
    expect(exportSTL(twoTri).byteLength).toBe(184);
  });

  it('triangle count in header is 2', () => {
    expect(triCount(makeView(twoTri))).toBe(2);
  });

  it('both normals point toward +Z', () => {
    const view = makeView(twoTri);
    // First triangle normal at offset 84
    expect(view.getFloat32(84 + 8,  true)).toBeCloseTo(1, 5); // nz of tri 0
    // Second triangle normal at offset 84 + 50
    expect(view.getFloat32(134 + 8, true)).toBeCloseTo(1, 5); // nz of tri 1
  });
});

// ── General invariants ────────────────────────────────────────────────────

describe('exportSTL — size invariant', () => {
  it.each([
    [0,  84],
    [1,  134],
    [2,  184],
    [10, 584],
    [100, 5084],
  ])('%i triangles → %i bytes', (numTri, expectedBytes) => {
    const mesh: Mesh = {
      vertices: new Float32Array(numTri * 3 * 3), // 3 verts × 3 coords per tri
      faces:    new Uint32Array(
        Array.from({ length: numTri * 3 }, (_, i) => i),
      ),
    };
    expect(exportSTL(mesh).byteLength).toBe(expectedBytes);
  });

  it.each([0, 1, 2, 5, 20])('header triangle count matches for %i triangles', (numTri) => {
    const mesh: Mesh = {
      vertices: new Float32Array(numTri * 9),
      faces:    new Uint32Array(Array.from({ length: numTri * 3 }, (_, i) => i)),
    };
    const view = new DataView(exportSTL(mesh));
    expect(view.getUint32(80, true)).toBe(numTri);
  });
});
