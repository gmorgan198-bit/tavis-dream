import type { DreamRecipe, Feature, Part, V3 } from './recipe';
import { rng } from '../core/math';
import { EYEBALL } from './places';

const r = rng(11), T = Math.PI * 2;
/** Floating islets on the way down, each a small cluster of rounded rock. */
const islets: Feature[] = [
  [38, 470, 26, 13], [-46, 395, -14, 16], [18, 322, -58, 12], [-30, 262, 52, 15], [62, 214, 30, 13], [-66, 170, -50, 17], [8, 148, 70, 11],
].map(([x, y, z, s]) => ({
  kind: 'blob', mat: 'islet', blend: 5, res: 1.35,
  parts: [
    { t: 'ball', p: [x, y, z], r: [s, s * 0.3, s * 0.9] },
    { t: 'ball', p: [x + (r() - 0.5) * s, y - s * 0.35, z + (r() - 0.5) * s], r: [s * 0.55, s * 0.6, s * 0.55] },
    { t: 'ball', p: [x + (r() - 0.5) * s * 0.6, y - s * 0.85, z], r: [s * 0.25, s * 0.55, s * 0.25] },
  ] as Part[],
}));

/** Great horns that sweep up from the terrace and over the crater. */
const horn = (a: number, h: number, lean: number): Feature => {
  const parts: Part[] = [], n = 7;
  const at = (t: number): V3 => { const R = 98 - lean * t * t, b = a + t * 0.55; return [Math.cos(b) * R, 24 + h * Math.sin(t * 1.75), Math.sin(b) * R]; };
  for (let i = 0; i < n; i++) parts.push({ t: 'rod', a: at(i / n), b: at((i + 1) / n), ra: 7.5 * (1 - i / n) ** 0.8 + 1.1, rb: 7.5 * (1 - (i + 1) / n) ** 0.8 + 1.1 });
  return { kind: 'blob', mat: 'horn', blend: 2.5, res: 1.1, parts };
};
const hornTip = (a: number, h: number, lean: number): V3 => [Math.cos(a + 0.5) * (98 - lean * 0.82), 24 + h * Math.sin(0.91 * 1.75) - 3.6, Math.sin(a + 0.5) * (98 - lean * 0.82)];
const HORNS: [number, number, number][] = [[0.4, 52, 46], [0.4 + T / 4, 42, 40], [0.4 + T / 2, 56, 48], [0.4 + (T * 3) / 4, 44, 42]];

export const emberfall: DreamRecipe = {
  id: 'emberfall', title: 'Emberfall', style: 'ember',
  palette: { skyTop: '#3a1d5c', skyMid: '#e8637a', skyLow: '#ffb066', sun: '#ffcf87', shadow: '#7b3f86', light: '#fff0d6', inner: '#e8503a', accent: '#ff7a3c' },
  tavi: { a: '#ffb02e', b: '#f0447c', belly: '#fff0c4', glow: '#5fe8d0' },
  sunDir: [0.55, 0.52, -0.5], fog: 0.0031, gravity: 0.85, band: [-140, 2000],
  materials: {
    rock: { look: 'rock', color: '#6b3560', color2: '#c9605f', slick: 0.55, bounce: 0, swim: 'dive', glow: 1 },
    islet: { look: 'rock', color: '#7a3f74', color2: '#f0906a', slick: 0.2, bounce: 0, swim: 'dive', glow: 0.7 },
    scales: { look: 'scales', color: '#3f6f86', color2: '#e2697a', slick: 0.6, bounce: 0, swim: 'dive', glow: 0.8 },
    lids: { look: 'scales', color: '#a8446a', color2: '#ffb27a', slick: 0.2, bounce: 0.6, swim: 'dive', glow: 0.4 },
    horn: { look: 'rock', color: '#f0c9a0', color2: '#8a4a72', slick: 0.3, bounce: 0, swim: 'dive', glow: 0 },
  },
  features: [
    { kind: 'terrain', mat: 'rock', shape: { form: 'crater', rim: 130, rimHeight: 70, outer: 330, floor: -72, carve: { p: EYEBALL.p, r: EYEBALL.r } } },
    { kind: 'tube', mat: 'scales', R: 152, r: 12, y: 72, wave: 6, waves: 3, spines: 54 },
    { kind: 'blob', mat: 'lids', blend: 4, res: 1.5, parts: [{ t: 'ring', p: [0, 1.5, 0], axis: [0, 1, 0], R: 31.5, r: 4.2 }, { t: 'ball', p: [37, 1, 0], r: [9, 4, 6] }, { t: 'ball', p: [-37, 1, 0], r: [9, 4, 6] }] },
    { kind: 'liquid', p: EYEBALL.p, r: EYEBALL.r },
    { kind: 'eye', p: EYEBALL.p, r: EYEBALL.r, cap: 27.6 },
    ...islets, ...HORNS.map((h) => horn(...h)),
    ...HORNS.map((h): Feature => ({ kind: 'swing', p: hornTip(...h) })),
    { kind: 'swing', p: [-46, 380, -14] }, { kind: 'swing', p: [62, 201, 30] },
    // Warm air rises off the eye's edge and beneath the islets.
    ...[0, 1, 2, 3, 4].map((i): Feature => ({ kind: 'updraught', p: [Math.cos((i / 5) * T) * 56, 0, Math.sin((i / 5) * T) * 56], r: 11, h: 120, lift: 16 })),
    { kind: 'updraught', p: [-30, 110, 12], r: 14, h: 130, lift: 18 }, { kind: 'updraught', p: [34, 180, -24], r: 14, h: 190, lift: 18 },
  ],
  motes: { shape: 'ember', color: '#ffd27a', color2: '#ff5a3c', count: 620, rise: 5, size: 1 },
  music: { root: 50, scale: [0, 3, 5, 7, 10], tempo: 58, voice: 'warm' },
};
