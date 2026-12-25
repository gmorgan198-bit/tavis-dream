import type { V3 } from './recipe';
/** The dragon's eyeball: its top is the volcano's crater floor, its inside is the second dream. */
export const EYEBALL: { p: V3; r: number } = { p: [0, -70, 0], r: 75 };
/** Lowest point of volcano rock. Below this only crystal hangs. */
export const ROCK_BOTTOM = -140;
export const SLOPE = { y: -330, width: 110, length: 1000, drop: 360, cell: 7 };
