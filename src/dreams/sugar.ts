import type { DreamRecipe, Feature, Helix, Isle, Part, V3 } from './recipe';
import { rng } from '../core/math';
import { terrainHeight } from '../sim/sdf';

const r = rng(63), T = Math.PI * 2;
export const CAKE: Isle = { form: 'isle', y: 1300, outer: 60, hole: 0, hills: 1.6, bowl: 0, depth: 20, seed: 8 };
export const FIELDS: Isle = { form: 'isle', y: 900, outer: 190, hole: 24, hills: 8, bowl: 9, depth: 34, seed: 12 };
export const HELTER: Helix = { p: [0, 1289, 0], R: 71, pitch: 118, turns: 2.86, w: 10.5, kick: 20 };
const cakeTop = terrainHeight(CAKE), ground = terrainHeight(FIELDS);
const at = (a: number, R: number, up = 0): V3 => { const x = Math.cos(a) * R, z = Math.sin(a) * R; return [x, ground(x, z) + up, z]; };
const PASTEL = ['#ff9fc0', '#ffd48a', '#a6ecc4', '#a9c4ff', '#d8b0ff'];

const lolly = (p: V3, h: number, R: number, i: number): Feature[] => {
  const flat: V3 = i % 2 ? [R, R, R * 0.28] : [R * 0.28, R, R];
  return [{ kind: 'blob', mat: 'stick', blend: 1, res: 1, parts: [{ t: 'rod', a: [p[0], p[1] - 2, p[2]], b: [p[0], p[1] + h, p[2]], ra: 0.9, rb: 0.9 }] }, { kind: 'blob', mat: 'candy', blend: 1, res: 1.1, color: PASTEL[i % 5], parts: [{ t: 'ball', p: [p[0], p[1] + h + R * 0.7, p[2]], r: flat }] }];
};
/** A candy cane with a swing hook under its crook. */
const cane = (p: V3, a: number, h: number): Feature[] => {
  const parts: Part[] = [{ t: 'rod', a: [p[0], p[1] - 3, p[2]], b: [p[0], p[1] + h, p[2]], ra: 1.5, rb: 1.5 }], B = 7;
  const on = (q: number): V3 => [p[0] + Math.cos(a) * B * (1 - Math.cos(q)), p[1] + h + B * Math.sin(q), p[2] + Math.sin(a) * B * (1 - Math.cos(q))];
  for (let i = 0; i < 6; i++) parts.push({ t: 'rod', a: on((i / 6) * 3.3), b: on(((i + 1) / 6) * 3.3), ra: 1.5, rb: 1.5 });
  const e = on(3.3); return [{ kind: 'blob', mat: 'cane', blend: 0.5, res: 0.9, parts }, { kind: 'swing', p: [e[0], e[1] - 2.6, e[2]] }];
};
const gum = (p: V3, R: number, i: number): Feature => ({ kind: 'blob', mat: 'gum', blend: R * 0.4, res: Math.max(1, R * 0.13), color: PASTEL[i % 5], parts: [{ t: 'ball', p, r: [R, R * 0.7, R] }, { t: 'ball', p: [p[0], p[1] + R * 0.5, p[2]], r: [R * 0.7, R * 0.55, R * 0.7] }] });

/** A jelly whale, asleep in mid-air. Tavi can swim right through. */
const whale = (x: number, y: number, z: number, s: number): Feature[] => [
  { kind: 'blob', mat: 'jelly', blend: 9 * s, res: 1.7 * s, parts: [
    { t: 'ball', p: [x, y, z], r: [15 * s, 13 * s, 25 * s] }, { t: 'ball', p: [x, y - 2 * s, z + 15 * s], r: [13 * s, 10 * s, 15 * s] },
    { t: 'rod', a: [x, y + 1 * s, z - 18 * s], b: [x, y + 9 * s, z - 42 * s], ra: 7 * s, rb: 2.4 * s }, { t: 'rod', a: [x, y + 9 * s, z - 41 * s], b: [x + 13 * s, y + 13 * s, z - 50 * s], ra: 3 * s, rb: 1.4 * s }, { t: 'rod', a: [x, y + 9 * s, z - 41 * s], b: [x - 13 * s, y + 13 * s, z - 50 * s], ra: 3 * s, rb: 1.4 * s },
    { t: 'rod', a: [x + 11 * s, y - 5 * s, z + 6 * s], b: [x + 27 * s, y - 9 * s, z - 6 * s], ra: 3.6 * s, rb: 1.5 * s }, { t: 'rod', a: [x - 11 * s, y - 5 * s, z + 6 * s], b: [x - 27 * s, y - 9 * s, z - 6 * s], ra: 3.6 * s, rb: 1.5 * s },
  ] },
  ...[-1, 1].map((k): Feature => ({ kind: 'blob', mat: 'eye', blend: 0.5, res: 0.8, parts: [{ t: 'rod', a: [x + k * 12.2 * s, y + 1.5 * s, z + 16 * s], b: [x + k * 11.3 * s, y + 1.5 * s, z + 21 * s], ra: 0.9 * s, rb: 0.9 * s }] })),
];

export const sugar: DreamRecipe = {
  id: 'sugar-spiral', title: 'Sugar Spiral', style: 'candy', arrive: [18, 1375, 0],
  palette: { skyTop: '#58b4f4', skyMid: '#ffaccb', skyLow: '#9fe6f4', sun: '#ffe09a', shadow: '#a98ad6', light: '#fff8ea', inner: '#ff9ac8', accent: '#ff86b4' },
  tavi: { a: '#4b63ff', b: '#ff4f9a', belly: '#fffbe8', glow: '#fff27a' },
  sunDir: [0.62, 0.5, 0.4], fog: 0.0022, gravity: 0.9, band: [680, 1460],
  materials: {
    icing: { look: 'frost', color: '#ffb7d2', color2: '#e8b27c', slick: 0.4, bounce: 0, swim: 'dive' },
    fields: { look: 'frost', color: '#b8f0d4', color2: '#f3c08d', slick: 0.55, bounce: 0, swim: 'dive' },
    slide: { look: 'rainbow', color: '#ffffff', color2: '#ffffff', slick: 1, bounce: 0, swim: 'dive' },
    candy: { look: 'candy', color: '#ffffff', color2: '#ff86a8', slick: 0.2, bounce: 0, swim: 'dive' },
    cane: { look: 'candy', color: '#ffffff', color2: '#f2506e', slick: 0.2, bounce: 0, swim: 'dive' },
    stick: { look: 'plain', color: '#fff6ea', color2: '#ffe2ef', slick: 0.2, bounce: 0, swim: 'dive' },
    gum: { look: 'frost', color: '#ffffff', color2: '#ffffff', slick: 0.2, bounce: 1, swim: 'dive' },
    pillow: { look: 'quilt', color: '#ffc3dc', color2: '#fff0a8', slick: 0.4, bounce: 1, swim: 'dive' },
    jelly: { look: 'crystal', color: '#ff9ed2', color2: '#8fd8ff', slick: 0.6, bounce: 0, swim: 'auto', glow: 1 },
    eye: { look: 'plain', color: '#4a2a5e', color2: '#4a2a5e', slick: 0.2, bounce: 0, swim: 'dive' },
  },
  features: [
    { kind: 'terrain', mat: 'icing', shape: CAKE }, { kind: 'terrain', mat: 'fields', shape: FIELDS },
    { kind: 'slide', mat: 'slide', ...HELTER },
    // A cherry-sized bounce in the middle of the cake, candles round the edge, and an arch where the slide begins.
    gum([0, cakeTop(0, 0) + 3, 0], 10, 0),
    ...Array.from({ length: 7 }, (_, i): Feature => { const a = 1 + (i / 7) * 5.2, x = Math.cos(a) * 44, z = Math.sin(a) * 44, y = cakeTop(x, z); return { kind: 'blob', mat: 'cane', blend: 0.5, res: 0.9, parts: [{ t: 'rod', a: [x, y - 2, z], b: [x, y + 13, z], ra: 1.6, rb: 1.4 }] }; }),
    { kind: 'blob', mat: 'cane', blend: 1, res: 1, parts: [{ t: 'ring', p: [71, 1290, 7], axis: [0, -0.2, 1], R: 14, r: 1.5 }] },
    ...whale(-124, 1130, 10, 1), ...whale(118, 1010, -78, 0.6),
    ...Array.from({ length: 12 }, (_, i) => lolly(at(i * 2.39996, 106 + ((i * 29) % 62)), 12 + r() * 16, 5 + r() * 4.5, i)).flat(),
    ...Array.from({ length: 6 }, (_, i) => cane(at((i / 6) * T + 0.3, 128 + (i % 2) * 22), (i / 6) * T + 1.9, 17 + (i % 3) * 3)).flat(),
    ...Array.from({ length: 9 }, (_, i) => gum(at(i * 1.7 + 0.6, 44 + ((i * 41) % 110), 0.5), 5 + r() * 4, i)),
    { kind: 'blob', mat: 'pillow', blend: 3, res: 1.3, parts: Array.from({ length: 5 }, (_, i) => ({ t: 'ball' as const, p: at(5.75 + i * 0.13, 118 + (i % 2) * 16, -0.8), r: [13, 4.4, 13] as V3 })) },
    // Warm sugar-steam carries a gliding Tavi from the fields back up to the cake.
    { kind: 'updraught', p: [-59, 900, 81], r: 16, h: 500, lift: 19 }, { kind: 'updraught', p: [-124, 900, 60], r: 15, h: 300, lift: 18 },
    { kind: 'sprouts', isle: FIELDS, r0: 34, r1: 172, count: 420, h: 2.2 },
  ],
  motes: { shape: 'shard', color: '#fff27a', color2: '#ff86b4', count: 420, rise: -1.2, size: 0.8 },
  music: { root: 53, scale: [0, 2, 4, 7, 9], tempo: 92, voice: 'toy' },
};
