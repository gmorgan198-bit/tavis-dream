import type { DreamRecipe, Feature, Isle, V3 } from './recipe';
import { rng } from '../core/math';
import { terrainHeight } from '../sim/sdf';

const r = rng(41), T = Math.PI * 2;
export const LAWN: Isle = { form: 'isle', y: 1620, outer: 205, hole: 25, hills: 9, bowl: 13, depth: 46, seed: 3 };
const ground = terrainHeight(LAWN), GLOWS = ['#ff8fd0', '#7dfbe0', '#ffd27a', '#b69bff', '#8fd0ff'];

/** One mushroom: a leaning stalk and a springy cap. */
function shroom(a: number, R: number, h: number, cap: number, i: number): Feature[] {
  const x = Math.cos(a) * R, z = Math.sin(a) * R, y = ground(x, z), lean = (r() - 0.5) * cap * 0.9, top: V3 = [x + lean, y + h, z - lean * 0.6];
  return [
    { kind: 'blob', mat: 'stalk', blend: 1.5, res: Math.max(1, cap * 0.09), parts: [{ t: 'rod', a: [x, y - 3, z], b: [x + lean * 0.3, y + h * 0.5, z], ra: cap * 0.26, rb: cap * 0.15 }, { t: 'rod', a: [x + lean * 0.3, y + h * 0.5, z], b: top, ra: cap * 0.15, rb: cap * 0.2 }] },
    { kind: 'blob', mat: 'cap', blend: cap * 0.3, res: Math.max(1, cap * 0.085), color: GLOWS[i % GLOWS.length], parts: [{ t: 'ball', p: [top[0], top[1] + cap * 0.1, top[2]], r: [cap, cap * 0.42, cap] }, { t: 'ball', p: [top[0], top[1] + cap * 0.32, top[2]], r: [cap * 0.6, cap * 0.42, cap * 0.6] }] },
  ];
}
/** A spiral stair of caps out to the giants, and scattered little ones to hop about on. */
const stair = Array.from({ length: 11 }, (_, i) => shroom(0.5 + i * 0.52, 62 + i * 8.2, 9 + i * 7.2, 9 + (i % 3) * 2.4 + i * 0.5, i));
const small = Array.from({ length: 13 }, (_, i) => shroom(i * 2.39996 + 1, 48 + ((i * 37) % 120), 4 + r() * 6, 4 + r() * 3.5, i + 2));

/** An arc of hanging water to leap along like an otter, drop to drop. */
const drops: Feature[] = Array.from({ length: 9 }, (_, i) => { const a = 3.4 + i * 0.34, R = 78 + 16 * Math.sin(i * 0.9); return { kind: 'liquid', p: [Math.cos(a) * R, 1664 + 15 * Math.sin(i * 1.15) + i * 6, Math.sin(a) * R] as V3, r: 8.5 + (i % 3) * 2 }; });

export const moonmilk: DreamRecipe = {
  id: 'moonmilk', title: 'Moonmilk Garden', style: 'night', arrive: [70, 1800, -70],
  palette: { skyTop: '#130f3d', skyMid: '#3a2a7a', skyLow: '#1d5a7c', sun: '#cfd6ff', shadow: '#3b3a8c', light: '#c9d4ff', inner: '#4be0c8', accent: '#52f2d0' },
  tavi: { a: '#c8ff6b', b: '#ff7ad9', belly: '#fdffe6', glow: '#8ffcff' },
  sunDir: [-0.6, 0.27, 0.75], fog: 0.0027, gravity: 0.55, band: [1460, 9000],
  materials: {
    lawn: { look: 'moss', color: '#2b3f8a', color2: '#3f9a94', slick: 0.35, bounce: 0, swim: 'dive', glow: 1 },
    stalk: { look: 'cap', color: '#cdbcf0', color2: '#efe4ff', slick: 0.2, bounce: 0, swim: 'dive', glow: 0.18 },
    cap: { look: 'cap', color: '#a44fb0', color2: '#fff3da', slick: 0.2, bounce: 1, swim: 'dive', glow: 1 },
  },
  features: [
    { kind: 'terrain', mat: 'lawn', shape: LAWN },
    // The moon pool fills the hole in the middle. Dive through it to fall out of the bottom of the garden.
    { kind: 'liquid', p: [0, 1606, 0], r: 34 },
    ...stair.flat(), ...small.flat(), ...drops,
    ...[2, 5, 8, 10].map((i): Feature => { const a = 0.5 + i * 0.52 + 0.24, R = 68 + i * 8.2; return { kind: 'swing', p: [Math.cos(a) * R, ground(Math.cos(a) * R, Math.sin(a) * R) + 26 + i * 6, Math.sin(a) * R] }; }),
    ...[0.9, 2.7, 4.6].map((a): Feature => ({ kind: 'updraught', p: [Math.cos(a) * 125, 1616, Math.sin(a) * 125], r: 13, h: 150, lift: 15 })),
    { kind: 'sprouts', isle: LAWN, r0: 36, r1: 180, count: 520, h: 2.6 },
    { kind: 'jellies', p: [0, 1665, 0], spread: 210, rise: 190, count: 22, size: 6.5 },
  ],
  motes: { shape: 'plankton', color: '#aefcff', color2: '#ffb3ec', count: 480, rise: 0.8, size: 0.9 },
  music: { root: 52, scale: [0, 2, 4, 6, 7, 11], tempo: 50, voice: 'glass' },
};
