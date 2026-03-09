import type { Mesh } from '@openscad-studio/ui';

// ── Normal helper ─────────────────────────────────────────────────────────

function faceNormal(
  v: Float32Array,
  ai: number, bi: number, ci: number,
): [number, number, number] {
  const ax = v[ai]!, ay = v[ai + 1]!, az = v[ai + 2]!;
  const bx = v[bi]!, by = v[bi + 1]!, bz = v[bi + 2]!;
  const cx = v[ci]!, cy = v[ci + 1]!, cz = v[ci + 2]!;

  // Edge vectors
  const ux = bx - ax, uy = by - ay, uz = bz - az;
  const vx = cx - ax, vy = cy - ay, vz = cz - az;

  // Cross product
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;

  const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  return [nx / len, ny / len, nz / len];
}

// ── exportSTL ─────────────────────────────────────────────────────────────

/**
 * Writes a binary STL file from a mesh.
 * Format: 80-byte header + 4-byte triangle count + n × 50-byte triangles.
 *
 * Each triangle record:
 *   12 bytes — face normal (3 × float32)
 *   36 bytes — 3 vertices × 3 × float32
 *    2 bytes — attribute byte count (always 0)
 */
export function exportSTL(mesh: Mesh): ArrayBuffer {
  const numTriangles = mesh.faces.length / 3;
  const buffer = new ArrayBuffer(84 + numTriangles * 50);
  const view   = new DataView(buffer);

  // Header: ASCII text (first 80 bytes left as zero = valid)
  const headerText = 'Binary STL — OpenSCAD Studio';
  for (let i = 0; i < headerText.length && i < 80; i++) {
    view.setUint8(i, headerText.charCodeAt(i));
  }

  // Triangle count (offset 80, 4 bytes, little-endian)
  view.setUint32(80, numTriangles, true);

  let off = 84;
  for (let t = 0; t < mesh.faces.length; t += 3) {
    const ai = mesh.faces[t]!     * 3;
    const bi = mesh.faces[t + 1]! * 3;
    const ci = mesh.faces[t + 2]! * 3;

    const [nx, ny, nz] = faceNormal(mesh.vertices, ai, bi, ci);

    // Normal (3 × float32)
    view.setFloat32(off,      nx, true); off += 4;
    view.setFloat32(off,      ny, true); off += 4;
    view.setFloat32(off,      nz, true); off += 4;

    // Vertices (3 × 3 × float32)
    for (const vi of [ai, bi, ci]) {
      view.setFloat32(off,     mesh.vertices[vi]!,     true); off += 4;
      view.setFloat32(off,     mesh.vertices[vi + 1]!, true); off += 4;
      view.setFloat32(off,     mesh.vertices[vi + 2]!, true); off += 4;
    }

    // Attribute byte count (always 0)
    view.setUint16(off, 0, true); off += 2;
  }

  return buffer;
}
