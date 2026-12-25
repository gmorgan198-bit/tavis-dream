import type { V3 } from './recipe';
/** The dragon's eyeball: its top is the volcano's crater floor, its inside is the second dream. */
export const EYEBALL: { p: V3; r: number } = { p: [0, -70, 0], r: 75 };
/** Lowest point of volcano rock. Below this only crystal hangs. */
export const ROCK_BOTTOM = -140;
export const SLOPE = { y: -330, width: 110, length: 1000, drop: 360, cell: 7 };
/** The wandering line of the valley floor that skiers naturally follow. */
export const slopeMid = (z: number) => {
  const s = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return Math.sin(z * 0.011) * 22 * s(30, 160, z) * (1 - s(SLOPE.length - 220, SLOPE.length - 90, z));
};
