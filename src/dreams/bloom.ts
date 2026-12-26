import type { DreamRecipe, Feature, Isle, V3 } from './recipe';
import { terrainHeight } from '../sim/sdf';

export const MEADOW: Isle = { form: 'isle', y: 2300, outer: 205, hole: 26, hills: 10, bowl: 12, depth: 42, seed: 33 };
const ground = terrainHeight(MEADOW);
const at = (a: number, R: number, up = 0): V3 => { const x = Math.cos(a) * R, z = Math.sin(a) * R; return [x, ground(x, z) + up, z]; };
const PAIRS = [['#ff5f9e', '#ffd84a'], ['#7a5cff', '#5ff0e0'], ['#ff8a3d', '#ff4f7a'], ['#36b4ff', '#fff07a'], ['#e85cff', '#8affb0'], ['#ff6f6f', '#ffc0f0']];
/** A flower on a stalk, wide enough to land on. */
const flower = (p: V3, up: number, r: number, petals: number, i: number): Feature[] => {
  const top: V3 = [p[0], p[1] + up, p[2]], [color, color2] = PAIRS[i % 6];
  return [{ kind: 'blossom', mat: 'heart', p: top, r, petals, color, color2 }, ...(up > 3 ? [{ kind: 'blob', mat: 'stem', blend: 1, res: 1, parts: [{ t: 'rod', a: [p[0], p[1] - 3, p[2]], b: [p[0] + 1.5, p[1] + up * 0.5, p[2]], ra: r * 0.13, rb: r * 0.09 }, { t: 'rod', a: [p[0] + 1.5, p[1] + up * 0.5, p[2]], b: top, ra: r * 0.09, rb: r * 0.09 }] } as Feature] : [])];
};
export const bloom: DreamRecipe = {
  id: 'kaleido-blossom', title: 'Kaleido Blossom', style: 'bloom', arrive: [60, 2440, 30],
  palette: { skyTop: '#ff9ac0', skyMid: '#ffd9a0', skyLow: '#a8f0e0', sun: '#fff0b0', shadow: '#a070d8', light: '#fffaf0', inner: '#ff9ad8', accent: '#ff5fb0' },
  tavi: { a: '#ff4f8a', b: '#3fc8ff', belly: '#fffbe8', glow: '#fff07a' },
  sunDir: [-0.45, 0.6, 0.5], fog: 0.0020, gravity: 0.7, band: [2060, 2710],
  materials: {
    meadow: { look: 'petal', color: '#4fbf9a', color2: '#7a5cc0', slick: 0.4, bounce: 0, swim: 'dive' },
    heart: { look: 'quilt', color: '#ffd84a', color2: '#ff9a4a', slick: 0.2, bounce: 1, swim: 'dive' },
    stem: { look: 'cap', color: '#3fae74', color2: '#a8f09a', slick: 0.2, bounce: 0, swim: 'dive', glow: 0.15 },
  },
  features: [
    { kind: 'terrain', mat: 'meadow', shape: MEADOW },
    // One enormous flower hangs over the hole in the middle. Slip past its heart to fall out below.
    { kind: 'blossom', mat: 'heart', p: [0, 2316, 0], r: 24, petals: 12, color: '#ff5fb0', color2: '#ffe27a' },
    ...Array.from({ length: 16 }, (_, i) => flower(at(0.4 + i * 0.4, 52 + i * 7.6), 5 + i * 4.4, 13 + (i % 4) * 3, 7 + (i % 4), i)).flat(),
    ...Array.from({ length: 16 }, (_, i) => flower(at(i * 2.39996 + 0.9, 46 + ((i * 53) % 128)), 1.5, 8 + (i % 3) * 3, 6 + (i % 5), i + 3)).flat(),
    ...Array.from({ length: 6 }, (_, i): Feature => ({ kind: 'swing', p: at(3.4 + i * 0.26, 84, 22 + i * 3) })),
    ...[1.4, 3.3, 5.4].map((a): Feature => ({ kind: 'updraught', p: at(a, 118, -2), r: 13, h: 140, lift: 15 })),
    { kind: 'sprouts', isle: MEADOW, r0: 36, r1: 188, count: 420, h: 2.2 },
    { kind: 'wheels', p: [0, 2340, 0], spread: 260, rise: 150, count: 16, size: 30 },
    { kind: 'flock', shape: 'butterfly', move: 'circle', p: [0, 2308, 0], spread: 150, rise: 60, count: 70, size: 1.5 },
  ],
  motes: { shape: 'petal', color: '#ff7ab8', color2: '#ffd84a', count: 440, rise: -1.2, size: 0.9 },
  music: { root: 55, scale: [0, 2, 4, 6, 7, 9, 11], tempo: 76, voice: 'pluck' },
};
