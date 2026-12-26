import type { Helix, Isle, Part, TerrainShape, V3 } from '../dreams/recipe';
import { slopeMid } from '../dreams/places';
import { clamp, hash2, lerp, noise2, smin, smooth } from '../core/math';

/** Signed distance shapes. Negative is inside. These drive collision, camera, meshing and baked shading. */
export type Sdf = (x: number, y: number, z: number) => number;

export function partSdf(q: Part): Sdf {
  if (q.t === 'ball') {
    const [px, py, pz] = q.p, [rx, ry, rz] = q.r;
    if (rx === ry && ry === rz) return (x, y, z) => Math.hypot(x - px, y - py, z - pz) - rx;
    return (x, y, z) => {
      const dx = x - px, dy = y - py, dz = z - pz;
      const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
      const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
      return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    };
  }
  if (q.t === 'rod') {
    const [ax, ay, az] = q.a, bx = q.b[0] - ax, by = q.b[1] - ay, bz = q.b[2] - az;
    const l2 = bx * bx + by * by + bz * bz || 1, { ra, rb } = q;
    return (x, y, z) => {
      const dx = x - ax, dy = y - ay, dz = z - az;
      const h = clamp((dx * bx + dy * by + dz * bz) / l2, 0, 1);
      return Math.hypot(dx - bx * h, dy - by * h, dz - bz * h) - lerp(ra, rb, h);
    };
  }
  const [px, py, pz] = q.p, [ax, ay, az] = norm(q.axis), { R, r } = q;
  return (x, y, z) => {
    const dx = x - px, dy = y - py, dz = z - pz;
    const h = dx * ax + dy * ay + dz * az;
    const rad = Math.sqrt(Math.max(dx * dx + dy * dy + dz * dz - h * h, 0));
    return Math.hypot(rad - R, h) - r;
  };
}

export function partBounds(q: Part): [V3, V3] {
  if (q.t === 'ball') return [[q.p[0] - q.r[0], q.p[1] - q.r[1], q.p[2] - q.r[2]], [q.p[0] + q.r[0], q.p[1] + q.r[1], q.p[2] + q.r[2]]];
  if (q.t === 'rod') {
    const r = Math.max(q.ra, q.rb);
    return [
      [Math.min(q.a[0], q.b[0]) - r, Math.min(q.a[1], q.b[1]) - r, Math.min(q.a[2], q.b[2]) - r],
      [Math.max(q.a[0], q.b[0]) + r, Math.max(q.a[1], q.b[1]) + r, Math.max(q.a[2], q.b[2]) + r],
    ];
  }
  const R = q.R + q.r;
  return [[q.p[0] - R, q.p[1] - R, q.p[2] - R], [q.p[0] + R, q.p[1] + R, q.p[2] + R]];
}

export function blobSdf(parts: Part[], k: number): Sdf {
  const fs = parts.map(partSdf);
  return (x, y, z) => {
    let d = fs[0](x, y, z);
    for (let i = 1; i < fs.length; i++) d = smin(d, fs[i](x, y, z), k);
    return d;
  };
}

export const norm = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Six-sided crystal with pointed ends. */
export function crystalSdf(p: V3, axis: V3, r: number, len: number): Sdf {
  const [u, v, w] = basis(axis);
  const s = Math.sqrt(3) / 2;
  const tip = 0.5; // slope of the points
  const k = 1 / Math.hypot(1, tip);
  return (x, y, z) => {
    const dx = x - p[0], dy = y - p[1], dz = z - p[2];
    const a = dx * u[0] + dy * u[1] + dz * u[2], b = dx * v[0] + dy * v[1] + dz * v[2];
    const h = Math.abs(dx * w[0] + dy * w[1] + dz * w[2]);
    const hex = Math.max(Math.abs(a), Math.abs(a) * 0.5 + Math.abs(b) * s);
    return Math.max(hex - r * s, (hex + (h - len) * tip) * k);
  };
}

/** Right-handed frame whose third axis is `axis`. */
export function basis(axis: V3): [V3, V3, V3] {
  const w = norm(axis);
  const h: V3 = Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = norm([h[1] * w[2] - h[2] * w[1], h[2] * w[0] - h[0] * w[2], h[0] * w[1] - h[1] * w[0]]);
  const v: V3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  return [u, v, w];
}

export type HeightFn = (x: number, z: number) => number;

/** Rock beneath an isle: deepest in the middle, meeting the top at the rim. */
export function isleUnder(s: Isle): HeightFn {
  return (x, z) => { const q = Math.min(1, Math.hypot(x, z) / s.outer); return s.y - 3 - s.depth * (1 - q * q) * (0.75 + 0.5 * noise2(x * 0.05 + s.seed * 3, z * 0.05)); };
}
export function isleSdf(s: Isle): Sdf {
  const h = terrainHeight(s), u = isleUnder(s), e = 0.4;
  const side = (f: HeightFn, x: number, z: number, y: number) => { const a = f(x, z); return (y - a) / Math.hypot(1, (f(x + e, z) - a) / e, (f(x, z + e) - a) / e); };
  return (x, y, z) => {
    const r = Math.hypot(x, z), d = Math.max(side(h, x, z, y), -side(u, x, z, y), s.hole - r);
    return r > s.outer ? Math.max(d, r - s.outer) : d;
  };
}

/** Height of the slide's centre line after turning by `t` radians, and of its curved floor `d` metres from that line. */
export const helixY = (s: Helix, t: number) => { const end = s.turns * Math.PI * 2, k = smooth(end - 0.55, end, t); return s.p[1] - (s.pitch * t) / (Math.PI * 2) + s.kick * k * k; };
export const helixFloor = (s: Helix, d: number) => { const q = clamp(d / s.w, -1, 1); return 6.5 * q * q + 1.6 * q; };
export const SLIDE_THICK = 1.6;
export function helixSdf(s: Helix): Sdf {
  const T = Math.PI * 2, end = s.turns * T;
  return (x, y, z) => {
    const dx = x - s.p[0], dz = z - s.p[2], r = Math.hypot(dx, dz), d = r - s.R; let a = Math.atan2(dz, dx); if (a < 0) a += T;
    const f = helixFloor(s, d), g = (13 * clamp(d / s.w, -1, 1) + 1.6) / s.w, k0 = Math.round((s.p[1] + f - y - (s.pitch * a) / T) / s.pitch);
    let best = 1e9;
    for (let k = k0 - 1; k <= k0 + 1; k++) {
      const t = a + k * T, c = clamp(t, 0, end), over = Math.abs(t - c) * r; if (over > r * 4) continue;
      const m = helixY(s, c) + f - SLIDE_THICK / 2, along = (helixY(s, c + 0.01) - helixY(s, c - 0.01)) / (0.02 * s.R);
      const slab = (Math.abs(y - m) - SLIDE_THICK / 2) / Math.hypot(1, g, along), out = Math.max(Math.abs(d) - s.w, over);
      best = Math.min(best, out > 0 ? Math.hypot(out, Math.max(slab, 0)) : Math.max(slab, out));
    }
    return best;
  };
}

export function terrainHeight(s: TerrainShape): HeightFn {
  if (s.form === 'plain') return (x, z) => 1.2 * smooth(30, 60, Math.hypot(x, z)) * (1 + Math.sin(x * 0.07) * Math.cos(z * 0.06));
  if (s.form === 'isle') return (x, z) => {
    const r = Math.hypot(x, z), q = r / s.outer, edge = smooth(0.76, 1, q), lip = smooth(s.hole, s.hole + 26, r);
    const roll = noise2(x * 0.021 + s.seed, z * 0.021) + 0.4 * noise2(x * 0.052, z * 0.052 + s.seed);
    return s.y + (s.hills * roll * lip + s.bowl * smooth(s.hole, s.outer * 0.8, r)) * (1 - edge) - 3 * edge;
  };
  if (s.form === 'crater') {
    const { rim, rimHeight, outer, floor } = s;
    return (x, z) => {
      const r = Math.hypot(x, z), a = Math.atan2(z, x);
      const fold = Math.sin(a * 5 + Math.sin(r * 0.03) * 1.2) * 0.5 + Math.sin(a * 11 - r * 0.02) * 0.22;
      const t = smooth(38, rim, r);
      // Bowl, with one wide terrace so there is somewhere to run laps.
      let h = rimHeight * (0.42 * smooth(36, 66, r) + 0.58 * smooth(84, rim, r));
      h += fold * 5 * t * (1 - 0.4 * smooth(rim, outer, r));
      if (r > rim) h = lerp(h, floor, smooth(rim, outer, r));
      return h;
    };
  }
  const { y, width, length, drop, cell } = s;
  const corner = (i: number, j: number) => {
    const x = i * cell, z = j * cell;
    return slopeBase(x, z, y, width, length, drop) + (hash2(i, j) - 0.5) * 1.5 * smooth(6, 34, Math.abs(x));
  };
  // Exact planar facets, so what Tavi skis on is exactly what is drawn.
  return (x, z) => {
    const fx = x / cell, fz = z / cell, i = Math.floor(fx), j = Math.floor(fz);
    const u = fx - i, v = fz - j;
    const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1);
    return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  };
}

function slopeBase(x: number, z: number, y: number, width: number, length: number, drop: number) {
  const t = z / length;
  // Steeper at the top, easing out to the kicker.
  let h = y - drop * (t < 0 ? t * 0.25 : t - 0.1 * Math.sin(t * Math.PI * 2) * 0.5);
  // Rollers. They get longer as speed builds.
  h += Math.sin(z * 0.052 + Math.sin(x * 0.03) * 0.8) * 2.4 * smooth(40, 140, z) * (1 - smooth(length - 170, length - 110, z));
  // A swooping valley floor that wanders left and right, with banked walls.
  const mid = slopeMid(z);
  const s = (x - mid) / width;
  h += s * s * 74;
  h += noise2(x * 0.022 + 9, z * 0.022) * 3.2 * smooth(12, 50, Math.abs(x - mid));
  // The dip crossed on swings.
  h -= 17 * Math.exp(-(((z - length * 0.56) / 34) ** 2));
  // Kicker: curls up into the sky.
  const k = smooth(length - 72, length, z);
  return h + k * k * 46;
}
