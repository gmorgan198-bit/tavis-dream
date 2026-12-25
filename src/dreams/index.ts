import type { Loop } from './recipe';
import { dragonsEye } from './dragon';
import { emberfall } from './emberfall';

/** The dreams, top to bottom. Add a recipe here to add a dream. */
export const dreamLoop: Loop = {
  recipes: [emberfall, dragonsEye],
  start: [0, 600, 0],
  floor: -300,
  clouds: [{ y0: 545, y1: 800, strength: 1 }, { y0: -320, y1: -190, strength: 1 }],
};
