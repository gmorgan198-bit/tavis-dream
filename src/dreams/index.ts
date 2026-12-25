import type { Loop } from './recipe';
import { emberfall } from './emberfall';

/** The dreams, top to bottom. Add a recipe here to add a dream. */
export const dreamLoop: Loop = {
  recipes: [emberfall],
  start: [0, 600, 0],
  floor: -260,
  clouds: [{ y0: 545, y1: 800, strength: 1 }],
};
