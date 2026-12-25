import { Vector3 } from 'three';

export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent approach. `rate` is roughly "how many times per second it closes the gap". */
export const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
export const approach = (a: number, b: number, step: number) => (a < b ? Math.min(a + step, b) : Math.max(a - step, b));
export const wrapAngle = (a: number) => {
  a = (a + Math.PI) % (Math.PI * 2);
  return a < 0 ? a + Math.PI : a - Math.PI;
};

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise2(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), fx), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), fx), fy) * 2 - 1;
}

export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

const _axis = new Vector3();
/** Rotates `v` towards the direction of `to` by at most `maxAngle`, keeping its length. */
export function turnTowards(v: Vector3, to: Vector3, maxAngle: number, fallbackAxis?: Vector3) {
  const lv = v.length(), lt = to.length();
  if (lv < 1e-5 || lt < 1e-5) return v;
  const c = clamp(v.dot(to) / (lv * lt), -1, 1);
  const ang = Math.acos(c);
  if (ang < 1e-4) return v;
  _axis.crossVectors(v, to);
  if (_axis.lengthSq() < 1e-8 * lv * lt) {
    // Exactly opposite: any axis works as long as it is not along v itself.
    _axis.copy(fallbackAxis ?? UP);
    if (Math.abs(_axis.dot(v)) > 0.9 * lv) _axis.set(v.y, v.z, v.x).cross(v);
    if (_axis.lengthSq() < 1e-8) _axis.set(1, 0, 0);
  }
  return v.applyAxisAngle(_axis.normalize(), Math.min(ang, maxAngle));
}
export const UP = new Vector3(0, 1, 0);
