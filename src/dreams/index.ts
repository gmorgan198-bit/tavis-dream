import type { Loop } from './recipe';
import { cubist } from './cubist';
import { dragonsEye } from './dragon';
import { emberfall } from './emberfall';
import { moonmilk } from './moon';
import { sugar } from './sugar';

/**
 * Every dream shares one tall space, so there are no loading screens. From the top down: Moonmilk Garden, Sugar Spiral,
 * Emberfall, the Dragon's Eye, the Slope of Many Sides. The slope throws Tavi into cloud, which joins to the very top.
 * To add one: write a recipe, give it a height band and a cloud on each side, and list it at the end here.
 */
export const dreamLoop: Loop = {
  recipes: [emberfall, dragonsEye, cubist, moonmilk, sugar],
  start: [0, 600, 0],
  floor: -1500,
  clouds: [{ y0: 1980, y1: 2140, strength: 1 }, { y0: 1390, y1: 1530, strength: 1 }, { y0: 545, y1: 800, strength: 1 }, { y0: -322, y1: -188, strength: 1 }],
  // Deep in the lowest cloud, slip to the middle of the highest one.
  wrap: { above: -258, minZ: 700, region: 2, delta: [0, 2322, 0] },
};
