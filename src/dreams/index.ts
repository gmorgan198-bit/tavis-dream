import type { Loop } from './recipe';
import { bloom } from './bloom';
import { cubist } from './cubist';
import { dragonsEye } from './dragon';
import { emberfall } from './emberfall';
import { library } from './library';
import { moonmilk } from './moon';
import { pixel } from './pixel';
import { space } from './space';
import { sugar } from './sugar';

/**
 * Every dream shares one tall space, so there are no loading screens. From the top down: Pocket Planets, Cloud Library,
 * Neon Pixel Ocean, Kaleido Blossom, Moonmilk Garden, Sugar Spiral, Emberfall, the Dragon's Eye, the Slope of Many Sides.
 * The slope throws Tavi into cloud, which joins to the very top.
 * To add one: write a recipe, give it a height band and a cloud on each side, and list it at the end here and in `route`.
 */
export const dreamLoop: Loop = {
  recipes: [emberfall, dragonsEye, cubist, moonmilk, sugar, space, library, pixel, bloom],
  route: [0, 1, 2, 5, 6, 7, 8, 3, 4],
  start: [0, 600, 0],
  floor: -1500,
  clouds: [[4640, 4800], [3840, 3980], [3240, 3380], [2640, 2780], [1980, 2140], [1390, 1530], [545, 800], [-322, -188]].map(([y0, y1]) => ({ y0, y1, strength: 1 })),
  // Deep in the lowest cloud, slip to the middle of the highest one.
  wrap: { above: -258, minZ: 700, region: 2, delta: [0, 4978, 0] },
};
