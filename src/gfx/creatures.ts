import { Color } from 'three';

/** Small shapes for flocks, facing +z. `wing` above 0 flaps, below 0 sways like a tail. */
export function creature(kind: 'dolphin' | 'fish' | 'book' | 'butterfly' | 'comet') {
  const position: number[] = [], tint: number[] = [], wing: number[] = [], c = new Color();
  const tri = (hex: string, w: number, ...v: number[][]) => { c.set(hex); for (const p of v) { position.push(...p); tint.push(c.r, c.g, c.b); wing.push(w); } };
  const quad = (hex: string, w: number, a: number[], b: number[], d: number[], e: number[]) => tri(hex, w, a, b, d, a, d, e);
  const box = (hex: string, w: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const [a, b, d, e, f, g] = [x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, z - sz / 2, z + sz / 2];
    quad(hex, w, [a, d, g], [b, d, g], [b, e, g], [a, e, g]); quad(hex, w, [b, d, f], [a, d, f], [a, e, f], [b, e, f]); quad(hex, w, [b, d, g], [b, d, f], [b, e, f], [b, e, g]);
    quad(hex, w, [a, d, f], [a, d, g], [a, e, g], [a, e, f]); quad(hex, w, [a, e, g], [b, e, g], [b, e, f], [a, e, f]); quad(hex, w, [a, d, f], [b, d, f], [b, d, g], [a, d, g]);
  };
  if (kind === 'dolphin') {
    // Blocky on purpose: it lives in the pixel sea.
    const T = '#ffd0f0', D = '#ff5fc0', W = '#ffffff';
    box(D, 0, 0, 0.12, 0.1, 0.8, 0.6, 1.8); box(W, 0, 0, -0.26, 0.2, 0.62, 0.26, 1.5); box(T, 0, 0, 0.05, 1.2, 0.6, 0.5, 0.6); box(T, 0, 0, -0.08, 1.65, 0.3, 0.2, 0.5); box(D, 0, 0, 0.62, 0, 0.16, 0.5, 0.5); box(D, 0, 0, 0.05, -1.1, 0.5, 0.36, 0.7); box(T, 0, 0, 0.05, -1.65, 1.3, 0.14, 0.4);
    box(D, 0, 0.6, -0.15, 0.45, 0.6, 0.12, 0.4); box(D, 0, -0.6, -0.15, 0.45, 0.6, 0.12, 0.4); box('#201040', 0, 0.31, 0.14, 1.25, 0.05, 0.14, 0.14); box('#201040', 0, -0.31, 0.14, 1.25, 0.05, 0.14, 0.14);
  } else if (kind === 'fish') {
    box('#ff9a3d', -0.3, 0, 0, 0.1, 0.24, 0.7, 0.9); box('#ffffff', -0.3, 0, 0, 0.25, 0.26, 0.72, 0.16); box('#ff9a3d', -0.3, 0, 0, 0.65, 0.2, 0.4, 0.3); box('#ff5a7a', -1, 0, 0, -0.55, 0.1, 0.8, 0.35); box('#ff5a7a', -0.3, 0, 0.45, 0, 0.1, 0.25, 0.45); box('#201040', -0.3, 0, 0.08, 0.62, 0.24, 0.12, 0.12);
  } else if (kind === 'book') {
    for (const s of [-1, 1]) { quad('#d8556a', 1, [0, -0.03, 0.8], [s * 1.25, -0.03, 0.8], [s * 1.25, -0.03, -0.8], [0, -0.03, -0.8]); quad('#fff3dc', 1, [0, 0.05, 0.72], [s * 1.12, 0.05, 0.72], [s * 1.12, 0.05, -0.72], [0, 0.05, -0.72]); for (let i = 0; i < 4; i++) quad('#a898b8', 1, [s * 0.18, 0.06, 0.5 - i * 0.3], [s * 0.98, 0.06, 0.5 - i * 0.3], [s * 0.98, 0.06, 0.42 - i * 0.3], [s * 0.18, 0.06, 0.42 - i * 0.3]); }
    quad('#ffd36b', 0, [-0.05, 0.02, -0.8], [0.05, 0.02, -0.8], [0.05, -0.3, -1.3], [-0.05, -0.3, -1.3]);
  } else if (kind === 'butterfly') {
    box('#8a5ab0', 0, 0, 0, 0, 0.12, 0.12, 1);
    for (const s of [-1, 1]) for (const [hex, k, y] of [['#ff6fb0', 1, 0], ['#ffe27a', 0.6, 0.01]] as const) { const at = (x: number, z: number) => [s * (0.05 + x * k), y, 0.1 + (z - 0.1) * k]; tri(hex, 1, at(0, 0.3), at(1.2, 1), at(1.35, 0.25)); tri(hex, 1, at(0, 0.3), at(1.35, 0.25), at(0, -0.1)); tri(hex, 1, at(0, -0.05), at(0.95, -0.15), at(0.6, -0.85)); tri(hex, 1, at(0, -0.05), at(0.6, -0.85), at(0, -0.35)); }
  } else {
    box('#fff6d8', 0, 0, 0, 0, 0.6, 0.6, 0.6); for (let i = 0; i < 6; i++) { const k = 1 - i / 6; box(['#ffe27a', '#ffb35c', '#ff7d8c', '#e36bd0', '#9a6bff', '#5f7bff'][i], -0.12 * i, 0, 0, -0.7 - i * 0.75, 0.5 * k, 0.5 * k, 0.7); }
  }
  return { position, tint, wing };
}
