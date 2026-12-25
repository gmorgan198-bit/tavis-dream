import { BufferAttribute, BufferGeometry } from 'three';
import type { V3 } from '../dreams/recipe';
import { clamp, smin } from '../core/math';
import { partSdf, type Sdf } from '../sim/sdf';
import { meshSdf } from '../gfx/mesher';

/**
 * Tavi's body, described once: joints, soft volumes around them, and a nose-to-tail coordinate.
 * The volumes melt together into a single surface, which becomes one skinned mesh.
 * Bind pose faces +Z with arms out. +X is Tavi's left.
 */
export const TRUNK = 8, EAR = 3, TAIL = 13;
export interface Joint { name: string; parent: number; p: V3; end: V3; r: number; s: number }
export const J: Record<string, number> = {};
export const joints: Joint[] = [];
const joint = (name: string, parent: string | null, p: V3, end: V3, r: number, s: number) => {
  J[name] = joints.length;
  joints.push({ name, parent: parent ? J[parent] : -1, p, end, r, s });
};
const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

joint('hips', null, [0, 0.5, -0.02], [0, 0.6, -0.02], 0.105, 0.6);
joint('spine', 'hips', [0, 0.64, -0.02], [0, 0.74, -0.015], 0.1, 0.52);
joint('chest', 'spine', [0, 0.78, -0.01], [0, 0.87, 0], 0.115, 0.44);
joint('neck', 'chest', [0, 0.92, 0.01], [0, 0.99, 0.03], 0.095, 0.37);
joint('head', 'neck', [0, 1.02, 0.04], [0, 1.14, 0.07], 0.17, 0.29);
for (const [n, s] of [['L', 1], ['R', -1]] as const) {
  joint('arm' + n, 'chest', [0.125 * s, 0.865, 0], [0.36 * s, 0.715, -0.01], 0.044, 0.47);
  joint('fore' + n, 'arm' + n, [0.36 * s, 0.715, -0.01], [0.575 * s, 0.56, 0], 0.036, 0.55);
  joint('hand' + n, 'fore' + n, [0.575 * s, 0.56, 0], [0.62 * s, 0.525, 0.005], 0.042, 0.64);
  joint('grip' + n, 'hand' + n, [0.635 * s, 0.515, 0.005], [0.7 * s, 0.465, 0.01], 0.028, 0.7);
  joint('thigh' + n, 'hips', [0.075 * s, 0.46, -0.015], [0.1 * s, 0.28, 0.02], 0.062, 0.64);
  joint('shin' + n, 'thigh' + n, [0.1 * s, 0.27, 0.02], [0.105 * s, 0.09, -0.01], 0.043, 0.74);
  joint('foot' + n, 'shin' + n, [0.105 * s, 0.065, -0.012], [0.112 * s, 0.042, 0.07], 0.042, 0.82);
  joint('toes' + n, 'foot' + n, [0.112 * s, 0.038, 0.085], [0.12 * s, 0.028, 0.15], 0.026, 0.88);
}
const chain = (name: string, parent: string, n: number, a: V3, b: V3, r0: number, r1: number, s0: number, s1: number) => {
  for (let i = 0; i < n; i++) joint(name + i, i ? name + (i - 1) : parent, mix3(a, b, i / n), mix3(a, b, (i + 1) / n), r0 + (r1 - r0) * (i / n), s0 + (s1 - s0) * (i / (n - 1)));
};
chain('trunk', 'head', TRUNK, [0, 1.03, 0.2], [0, 0.805, 0.66], 0.068, 0.028, 0.2, 0);
chain('earL', 'head', EAR, [0.14, 1.16, 0.0], [0.6, 1.26, -0.1], 0.06, 0.06, 0.31, 0.36);
chain('earR', 'head', EAR, [-0.14, 1.16, 0.0], [-0.6, 1.26, -0.1], 0.06, 0.06, 0.31, 0.36);
chain('tail', 'hips', TAIL, [0, 0.5, -0.1], [0, 0.6, -1.62], 0.044, 0.02, 0.62, 1);

export const EYE = { x: 0.092, y: 1.115, z: 0.168, r: 0.074 };
export const BODY_MIN: V3 = [-0.78, -0.01, -1.66], BODY_MAX: V3 = [0.78, 1.52, 0.72];

export function bodySdf(): Sdf {
  const parts: { f: Sdf; k: number }[] = [];
  const ball = (p: V3, r: V3, k: number) => parts.push({ f: partSdf({ t: 'ball', p, r }), k });
  const rod = (a: V3, b: V3, ra: number, rb: number, k: number) => parts.push({ f: partSdf({ t: 'rod', a, b, ra, rb }), k });

  // Torso: narrow waist, soft tummy, shoulders that flow up into the head.
  ball([0, 0.52, -0.015], [0.112, 0.105, 0.1], 0.08);
  rod([0, 0.55, -0.02], [0, 0.8, -0.01], 0.09, 0.105, 0.09);
  ball([0, 0.62, 0.035], [0.085, 0.1, 0.075], 0.07);
  rod([-0.075, 0.855, -0.005], [0.075, 0.855, -0.005], 0.07, 0.07, 0.09);
  rod([0, 0.86, -0.005], [0, 1.03, 0.03], 0.085, 0.115, 0.1);
  // Head: rounded, two gentle brow domes, soft cheeks, small chin.
  ball([0, 1.12, 0.05], [0.175, 0.17, 0.165], 0.08);
  for (const s of [1, -1]) {
    ball([0.062 * s, 1.215, 0.06], [0.095, 0.085, 0.1], 0.07);
    ball([0.075 * s, 1.035, 0.13], [0.08, 0.07, 0.075], 0.06);
    ball([EYE.x * s, EYE.y, EYE.z], [EYE.r, EYE.r, EYE.r], 0.018);
  }
  ball([0, 0.972, 0.13], [0.055, 0.035, 0.06], 0.04);
  // Trunk, with a tiny flare at the tip for gripping.
  const t0: V3 = [0, 1.045, 0.17], t1: V3 = [0, 0.805, 0.66];
  rod(t0, mix3(t0, t1, 0.4), 0.075, 0.047, 0.07);
  rod(mix3(t0, t1, 0.4), t1, 0.047, 0.029, 0.03);
  ball(t1, [0.034, 0.03, 0.03], 0.03);
  for (const s of [1, -1]) {
    // Ears: broad, thin leaves.
    rod([0.13 * s, 1.17, 0.005], [0.26 * s, 1.19, -0.025], 0.05, 0.026, 0.05);
    ball([0.38 * s, 1.215, -0.05], [0.225, 0.255, 0.03], 0.05);
    ball([0.42 * s, 1.1, -0.06], [0.15, 0.16, 0.026], 0.06);
    // Arms and hands.
    rod([0.1 * s, 0.865, 0], [0.36 * s, 0.715, -0.01], 0.052, 0.036, 0.06);
    rod([0.36 * s, 0.715, -0.01], [0.575 * s, 0.56, 0], 0.036, 0.03, 0.03);
    ball([0.612 * s, 0.533, 0.003], [0.046, 0.043, 0.034], 0.03);
    rod([0.63 * s, 0.525, 0.024], [0.695 * s, 0.482, 0.036], 0.0185, 0.017, 0.012);
    rod([0.635 * s, 0.515, 0.0], [0.71 * s, 0.462, 0.0], 0.0195, 0.0175, 0.012);
    rod([0.625 * s, 0.512, -0.022], [0.685 * s, 0.462, -0.034], 0.0185, 0.016, 0.012);
    rod([0.595 * s, 0.54, 0.03], [0.625 * s, 0.545, 0.085], 0.019, 0.017, 0.014);
    // Legs and gripping feet with a splayed big toe.
    rod([0.072 * s, 0.47, -0.015], [0.1 * s, 0.275, 0.02], 0.072, 0.046, 0.06);
    rod([0.1 * s, 0.275, 0.02], [0.105 * s, 0.075, -0.012], 0.046, 0.034, 0.03);
    rod([0.105 * s, 0.05, -0.03], [0.112 * s, 0.042, 0.075], 0.04, 0.038, 0.03);
    rod([0.13 * s, 0.034, 0.08], [0.15 * s, 0.027, 0.14], 0.023, 0.02, 0.014);
    rod([0.112 * s, 0.035, 0.085], [0.116 * s, 0.027, 0.157], 0.024, 0.02, 0.014);
    rod([0.09 * s, 0.034, 0.05], [0.054 * s, 0.027, 0.112], 0.023, 0.021, 0.018);
  }
  const tail = joints[J.tail0].p, tip = joints[J['tail' + (TAIL - 1)]].end;
  rod([0, 0.52, -0.06], mix3(tail, tip, 0.12), 0.06, 0.036, 0.06);
  rod(mix3(tail, tip, 0.12), tip, 0.036, 0.021, 0.03);
  ball(mix3(tail, tip, 0.985), [0.032, 0.032, 0.06], 0.05);

  return (x, y, z) => {
    let d = parts[0].f(x, y, z);
    for (let i = 1; i < parts.length; i++) {
      const e = parts[i].f(x, y, z), k = parts[i].k;
      if (e < d + k) d = smin(d, e, k);
    }
    return d;
  };
}

/** The finished mesh with bone weights, nose-to-tail coordinate and bind positions. */
export function buildBody(res = 0.0165): BufferGeometry {
  const g = meshSdf(bodySdf(), BODY_MIN, BODY_MAX, res, 1.6);
  const P = g.attributes.position.array as Float32Array, n = P.length / 3, B = joints.length;
  const rods = joints.map((j) => partSdf({ t: 'rod', a: j.p, b: j.end, ra: j.r, rb: j.r }));
  // Broad ears need a wider capsule so their edges follow the ear and not the arm.
  let W = new Float32Array(n * B);
  const dist = new Float32Array(B);
  const near = joints.map((_, a) => joints.map((__, b) => related(a, b)));
  for (let v = 0; v < n; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    let best = 1e9, bi = 0;
    for (let b = 0; b < B; b++) {
      dist[b] = rods[b](x, y, z);
      if (joints[b].name.startsWith('ear')) dist[b] = y > 0.93 && Math.abs(x) > 0.17 ? earDist(b, x, z) : 9;
      if (dist[b] < best) { best = dist[b]; bi = b; }
    }
    let sum = 0;
    for (let b = 0; b < B; b++) if (near[bi][b]) { const w = Math.exp(-(dist[b] - best) / 0.022); W[v * B + b] = w; sum += w; }
    for (let b = 0; b < B; b++) W[v * B + b] /= sum;
  }
  // Relax weights over the surface so bends are soft everywhere.
  const idx = g.index!.array;
  for (let it = 0; it < 5; it++) {
    const A = W.slice(), c = new Float32Array(n).fill(1);
    for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = idx[i + e], b = idx[i + ((e + 1) % 3)];
      for (let k = 0; k < B; k++) { A[a * B + k] += W[b * B + k]; A[b * B + k] += W[a * B + k]; }
      c[a]++; c[b]++;
    }
    for (let v = 0; v < n; v++) for (let k = 0; k < B; k++) A[v * B + k] /= c[v];
    W = A;
  }
  const si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), S = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    const top = [-1, -1, -1, -1], tw = [0, 0, 0, 0];
    let s = 0;
    for (let b = 0; b < B; b++) {
      const w = W[v * B + b]; s += w * joints[b].s;
      for (let q = 0; q < 4; q++) if (w > tw[q]) { top.splice(q, 0, b); tw.splice(q, 0, w); top.pop(); tw.pop(); break; }
    }
    const sum = tw[0] + tw[1] + tw[2] + tw[3];
    for (let q = 0; q < 4; q++) { si[v * 4 + q] = Math.max(top[q], 0); sw[v * 4 + q] = tw[q] / sum; }
    S[v] = clamp(s, 0, 1);
  }
  g.setAttribute('skinIndex', new BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new BufferAttribute(sw, 4));
  g.setAttribute('along', new BufferAttribute(S, 1));
  return g;
}
function earDist(b: number, x: number, z: number) {
  const j = joints[b];
  if (Math.sign(x) !== Math.sign(j.p[0])) return 9;
  const a = Math.abs(x), lo = Math.abs(j.p[0]), hi = Math.abs(j.end[0]);
  return -0.05 + Math.max(lo - a, a - hi, 0) + Math.max(0, z - 0.06);
}
/** Only bones close in the skeleton may share a vertex. */
function related(a: number, b: number) {
  const up = (x: number) => { const l = [x]; while (joints[x].parent >= 0) l.push((x = joints[x].parent)); return l; };
  const A = up(a), C = up(b);
  for (let i = 0; i < A.length; i++) { const k = C.indexOf(A[i]); if (k >= 0) return i + k <= 2; }
  return false;
}
