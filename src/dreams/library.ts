import type { DreamRecipe, Feature, Isle, V3 } from './recipe';
import { rng } from '../core/math';
import { terrainHeight } from '../sim/sdf';

const r = rng(77), T = Math.PI * 2;
export const CUMULUS: Isle = { form: 'isle', y: 3560, outer: 200, hole: 24, hills: 7, bowl: 10, depth: 40, seed: 21 };
const ground = terrainHeight(CUMULUS);
const at = (a: number, R: number, up = 0): V3 => { const x = Math.cos(a) * R, z = Math.sin(a) * R; return [x, ground(x, z) + up, z]; };
const BOOKS = ['#e0607a', '#4f8fe0', '#f0b04a', '#58b48c', '#9a6fd8', '#f08a58'];

/** A bookcase tall as a building, facing the middle of the room. */
const shelf = (a: number, R: number, w: number, h: number): Feature => { const p = at(a, R, h / 2 - 5); return { kind: 'box', mat: 'shelf', p, size: [w, h, 11], rot: [0, Math.PI / 2 - a, 0] }; };
/** One closed book, floating flat: cover, pages, cover. */
const book = (p: V3, yaw: number, s: number, i: number): Feature[] => [
  { kind: 'box', mat: 'cover', p: [p[0], p[1] + 0.95 * s, p[2]], size: [8 * s, 0.4 * s, 11 * s], rot: [0, yaw, 0], color: BOOKS[i % 6] },
  { kind: 'box', mat: 'page', p, size: [7.4 * s, 1.5 * s, 10.4 * s], rot: [0, yaw, 0] },
  { kind: 'box', mat: 'cover', p: [p[0], p[1] - 0.95 * s, p[2]], size: [8 * s, 0.4 * s, 11 * s], rot: [0, yaw, 0], color: BOOKS[i % 6] },
];
/** An open book lying in the cloud. Its pages are long slides that meet in the middle. */
const open = (a: number, R: number, s: number): Feature[] => {
  const p = at(a, R, 2.5 * s), k = 0.3;
  return [-1, 1].map((q): Feature => ({ kind: 'box', mat: 'sheet', p: [p[0] + Math.cos(a) * q * 12 * s, p[1] + 2.6 * s, p[2] + Math.sin(a) * q * 12 * s], size: [25 * s, 2.4, 34 * s], rot: [0, -a, q * k] }));
};
const puff = (p: V3, R: number): Feature => ({ kind: 'blob', mat: 'puff', blend: R * 0.14, res: Math.max(1, R * 0.12), parts: [{ t: 'ball', p, r: [R, R * 0.62, R] }, { t: 'ball', p: [p[0] + R * 0.8, p[1] - R * 0.1, p[2] + R * 0.2], r: [R * 0.62, R * 0.45, R * 0.62] }, { t: 'ball', p: [p[0] + R * 0.15, p[1] + R * 0.45, p[2] - R * 0.2], r: [R * 0.6, R * 0.45, R * 0.6] }, { t: 'ball', p: [p[0] - R * 0.1, p[1] + R * 0.1, p[2] + R * 0.75], r: [R * 0.5, R * 0.4, R * 0.5] }, { t: 'ball', p: [p[0] - R * 0.7, p[1] - R * 0.12, p[2] - R * 0.4], r: [R * 0.66, R * 0.44, R * 0.66] }] });

/** Books climb in a spiral from the lawn to the tops of the tallest shelves. */
const stair = Array.from({ length: 18 }, (_, i) => { const a = 1.1 + i * 0.27, R = 74 + i * 1.7, y = ground(Math.cos(a) * 74, Math.sin(a) * 74); return book([Math.cos(a) * R, y + 3 + i * 3.1, Math.sin(a) * R], -a + 0.2 * Math.sin(i * 2), 1.25, i); }).flat();

export const library: DreamRecipe = {
  id: 'cloud-library', title: 'Cloud Library', style: 'cloud', arrive: [40, 3700, -40],
  palette: { skyTop: '#5b6fd8', skyMid: '#ffb9a0', skyLow: '#ffe3c0', sun: '#ffdf9a', shadow: '#8f86d0', light: '#fff6e6', inner: '#ffe9c8', accent: '#ffc65c' },
  tavi: { a: '#3f6fe8', b: '#ff7a5c', belly: '#fff6dc', glow: '#ffe27a' },
  sunDir: [0.5, 0.42, 0.6], fog: 0.0022, gravity: 0.65, band: [3310, 3910],
  materials: {
    cloud: { look: 'cloud', color: '#fff4ea', color2: '#c9b8ee', slick: 0.4, bounce: 0, swim: 'dive' },
    puff: { look: 'cloud', color: '#fff0f4', color2: '#ffc4d4', slick: 0.2, bounce: 1, swim: 'dive' },
    shelf: { look: 'shelf', color: '#b0764a', color2: '#7a4a34', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    cover: { look: 'plain', color: '#ffffff', color2: '#ffe9d0', slick: 0.2, bounce: 0, swim: 'dive' },
    page: { look: 'page', color: '#fff6e0', color2: '#f0dcb8', slick: 0.2, bounce: 0, swim: 'dive' },
    sheet: { look: 'page', color: '#fff6e0', color2: '#f0dcb8', slick: 0.85, bounce: 0, swim: 'dive' },
    globe: { look: 'orb', color: '#6fc4e8', color2: '#3f6fc8', slick: 0.2, bounce: 0, swim: 'dive', glow: 0.5 },
    brass: { look: 'plain', color: '#f0c060', color2: '#c88a3c', slick: 0.2, bounce: 0, swim: 'dive' },
  },
  features: [
    { kind: 'terrain', mat: 'cloud', shape: CUMULUS },
    // A pool of ink in the middle. Dive through it and out of the bottom of the page.
    { kind: 'liquid', p: [0, 3546, 0], r: 33 },
    ...Array.from({ length: 13 }, (_, i) => shelf((i / 13) * T + 0.12, 112 + (i % 3) * 24, 34 + (i % 4) * 5, 44 + ((i * 17) % 38))),
    ...stair, ...open(0.35, 72, 1), ...open(3.7, 150, 1.2),
    ...Array.from({ length: 12 }, (_, i) => { const a = i * 2.39996 + 0.4, R = 50 + ((i * 47) % 110); return puff(at(a, R, i % 3 === 0 ? 16 + r() * 22 : 2), 7 + r() * 5); }),
    // A globe on a brass stand.
    { kind: 'blob', mat: 'globe', blend: 0.5, res: 1.5, parts: [{ t: 'ball', p: at(5.75, 74, 21), r: [13, 13, 13] }] },
    { kind: 'blob', mat: 'brass', blend: 1.5, res: 1, parts: [{ t: 'rod', a: at(5.75, 74, -2), b: at(5.75, 74, 9), ra: 3, rb: 1.6 }, { t: 'ring', p: at(5.75, 74, 21), axis: [0.4, 0.2, 0.9], R: 15.5, r: 0.9 }] },
    ...Array.from({ length: 7 }, (_, i): Feature => ({ kind: 'swing', p: at(2.2 + i * 0.3, 60 + i * 5, 24 + i * 4) })),
    ...[0.8, 2.9, 5.0].map((a): Feature => ({ kind: 'updraught', p: at(a, 92, -2), r: 13, h: 130, lift: 15 })),
    { kind: 'flock', shape: 'book', move: 'circle', p: [0, 3590, 0], spread: 150, rise: 80, count: 34, size: 2.6 },
  ],
  motes: { shape: 'glyph', color: '#6a4fc0', color2: '#e0705a', count: 380, rise: 1.1, size: 0.8 },
  music: { root: 50, scale: [0, 2, 3, 5, 7, 9], tempo: 60, voice: 'warm' },
};
