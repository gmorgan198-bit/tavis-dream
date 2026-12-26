import type { DreamRecipe, Feature, V3 } from './recipe';

/** Small worlds, in the order the star lanes join them. `out` is where the lane leaves. */
const P: { p: V3; r: number; mat: string }[] = [
  { p: [0, 4430, 0], r: 22, mat: 'coral' }, { p: [74, 4392, 34], r: 14, mat: 'mint' }, { p: [26, 4352, 96], r: 17, mat: 'water' },
  { p: [-66, 4330, 58], r: 20, mat: 'violet' }, { p: [-76, 4268, -40], r: 15, mat: 'gold' }, { p: [22, 4240, -52], r: 27, mat: 'candy' }, { p: [20, 4172, 26], r: 13, mat: 'mint' },
];
const lane = (a: number, b: number, speed = 24): Feature => {
  const A = P[a], B = P[b], d = [0, 1, 2].map((k) => B.p[k] - A.p[k]) as V3, l = Math.hypot(...d), on = (s: number): V3 => [0, 1, 2].map((k) => A.p[k] + (d[k] / l) * s) as V3;
  return { kind: 'lane', a: on(A.r), b: on(l - B.r - 5), r: 5.5, speed };
};
/** Little lollipop trees and lamps standing out from a world in every direction. */
const TREES = ['#ffe27a', '#7dfbe0', '#ff9ed0', '#b6a0ff'];
const grove = (q: { p: V3; r: number }, n: number, seed: number): Feature[] => Array.from({ length: n }, (_, i) => {
  const y = 1 - (2 * i + 1) / n, a = i * 2.39996 + seed, k = Math.sqrt(1 - y * y), d: V3 = [Math.cos(a) * k, y, Math.sin(a) * k], h = 2.4 + ((i * 7 + seed) % 5) * 0.7, on = (s: number): V3 => [0, 1, 2].map((c) => q.p[c] + d[c] * (q.r + s)) as V3;
  return [{ kind: 'blob', mat: 'stem', blend: 0.4, res: 0.6, parts: [{ t: 'rod', a: on(-0.6), b: on(h), ra: 0.42, rb: 0.24 }] }, { kind: 'blob', mat: 'leaf', blend: 0.6, res: 0.7, color: TREES[(i + seed) % 4], parts: [{ t: 'ball', p: on(h + 0.9), r: [1.5, 1.5, 1.5] }] }] as Feature[];
}).flat();
const small = (p: V3, r: number, mat: string): Feature => ({ kind: 'planet', mat, p, r });

export const space: DreamRecipe = {
  id: 'pocket-planets', title: 'Pocket Planets', style: 'space', arrive: [0, 4540, 0],
  palette: { skyTop: '#0b0626', skyMid: '#2a1058', skyLow: '#0d2450', sun: '#fff0d0', shadow: '#43308e', light: '#fff4e2', inner: '#ff7ac8', accent: '#6df6ff' },
  tavi: { a: '#ffd84a', b: '#ff5fa8', belly: '#fff8e0', glow: '#7df6ff' },
  sunDir: [0.55, 0.6, 0.58], fog: 0.0006, gravity: 0.7, band: [3910, 9000],
  materials: {
    coral: { look: 'orb', color: '#ff7a6b', color2: '#a43f9e', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    mint: { look: 'orb', color: '#5fe6b4', color2: '#2878b8', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    violet: { look: 'orb', color: '#b98cff', color2: '#4a3ad0', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    gold: { look: 'orb', color: '#ffd25e', color2: '#ef6a4a', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    candy: { look: 'orb', color: '#ff9ed8', color2: '#5fc4ff', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    stem: { look: 'cap', color: '#fff2dc', color2: '#ffd9ec', slick: 0.2, bounce: 0, swim: 'dive', glow: 0.1 },
    leaf: { look: 'candy', color: '#ffffff', color2: '#ffffff', slick: 0.2, bounce: 1, swim: 'dive' },
    spring: { look: 'quilt', color: '#ff8ad0', color2: '#ffe27a', slick: 0.2, bounce: 1, swim: 'dive' },
  },
  features: [
    ...P.map((q): Feature => q.mat === 'water' ? { kind: 'planet', mat: 'mint', p: q.p, r: q.r, sea: true } : small(q.p, q.r, q.mat)),
    ...P.slice(1).map((_, i) => lane(i, i + 1)),
    ...P.flatMap((q, i) => (q.mat === 'water' ? [] : grove(q, 5 + Math.round(q.r / 5), i + 1))),
    // The last stream leads down and out, to the library.
    { kind: 'lane', a: [20, 4159, 26], b: [20, 4085, 26], r: 5.5, speed: 24 },
    // Stepping moons, close enough to hop between, out to a springy one.
    small([-31, 4440, -14], 8, 'gold'), small([-49, 4452, -29], 9, 'violet'), small([-57, 4474, -45], 9, 'spring'),
    // A doughnut to run round, through and inside.
    { kind: 'planet', mat: 'violet', p: [96, 4275, 40], r: 25, ring: [0.5, 0.3, 0.8], tube: 8 }, { kind: 'lane', a: [45.6, 4252.5, -30], b: [80, 4268, 14], r: 5.5, speed: 24 },
    { kind: 'flock', shape: 'comet', move: 'circle', p: [0, 4230, 0], spread: 230, rise: 260, count: 16, size: 3 },
  ],
  motes: { shape: 'dust', color: '#ffffff', color2: '#8fd8ff', count: 200, rise: 0, size: 0.6 },
  music: { root: 48, scale: [0, 2, 4, 7, 9, 11], tempo: 64, voice: 'glass' },
};
