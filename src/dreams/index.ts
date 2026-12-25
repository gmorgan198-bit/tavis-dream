import type { Loop } from './recipe';
import { cubist } from './cubist';
import { dragonsEye } from './dragon';
import { emberfall } from './emberfall';

/** The dreams, top to bottom. To add one: write a recipe, give it a height band, and list it here. */
export const dreamLoop: Loop = {
  recipes: [emberfall, dragonsEye, cubist],
  start: [0, 600, 0],
  floor: -1500,
  clouds: [{ y0: 545, y1: 800, strength: 1 }, { y0: -322, y1: -188, strength: 1 }],
  // Deep in the lower cloud, slip to the middle of the upper one.
  wrap: { above: -258, minZ: 700, region: 2, delta: [0, 878, 0] },
};
