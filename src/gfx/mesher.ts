import { BufferAttribute, BufferGeometry } from 'three';
import type { Sdf } from '../sim/sdf';
import type { V3 } from '../dreams/recipe';

/** Naive surface nets: turns a distance field into one smooth indexed mesh. Skips empty blocks, so it is quick. */
export function meshSdf(sdf: Sdf, min: V3, max: V3, res: number, blockSlack = 1.25): BufferGeometry {
  const pad = res * 2;
  const ox = min[0] - pad, oy = min[1] - pad, oz = min[2] - pad;
  const nx = Math.ceil((max[0] + pad - ox) / res) + 1, ny = Math.ceil((max[1] + pad - oy) / res) + 1, nz = Math.ceil((max[2] + pad - oz) / res) + 1;
  const g = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const B = 6, half = (B * res * Math.sqrt(3)) / 2;
  for (let bk = 0; bk < nz; bk += B) for (let bj = 0; bj < ny; bj += B) for (let bi = 0; bi < nx; bi += B) {
    const c = sdf(ox + (bi + B / 2) * res, oy + (bj + B / 2) * res, oz + (bk + B / 2) * res);
    const far = Math.abs(c) > half * blockSlack + res * 2;
    for (let k = bk; k < Math.min(bk + B, nz); k++) for (let j = bj; j < Math.min(bj + B, ny); j++) for (let i = bi; i < Math.min(bi + B, nx); i++)
      g[at(i, j, k)] = far ? c : sdf(ox + i * res, oy + j * res, oz + k * res);
  }
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], idx: number[] = [];
  const v = new Float64Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { v[c] = g[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (let a = 0; a < 8; a++) for (let ax = 0; ax < 3; ax++) {
      const b = a | (1 << ax);
      if (b === a || v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + (ax === 0 ? t : 0); y += ((a >> 1) & 1) + (ax === 1 ? t : 0); z += (a >> 2) + (ax === 2 ? t : 0); n++;
    }
    vid[at(i, j, k)] = pos.length / 3;
    pos.push(ox + (i + x / n) * res, oy + (j + y / n) * res, oz + (k + z / n) * res);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(vid[at(i, j - 1, k - 1)], vid[at(i, j, k - 1)], vid[at(i, j, k)], vid[at(i, j - 1, k)], !s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(vid[at(i - 1, j, k - 1)], vid[at(i - 1, j, k)], vid[at(i, j, k)], vid[at(i, j, k - 1)], !s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(vid[at(i - 1, j - 1, k)], vid[at(i, j - 1, k)], vid[at(i, j, k)], vid[at(i - 1, j, k)], !s);
  }
  const P = new Float32Array(pos), N = new Float32Array(pos.length), e = res * 0.35;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    const a = sdf(x + e, y - e, z - e), b = sdf(x - e, y - e, z + e), c = sdf(x - e, y + e, z - e), d = sdf(x + e, y + e, z + e);
    const gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = Math.hypot(gx, gy, gz) || 1;
    N[i] = gx / l; N[i + 1] = gy / l; N[i + 2] = gz / l;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(P, 3));
  geo.setAttribute('normal', new BufferAttribute(N, 3));
  geo.setIndex(idx);
  return geo;
}
