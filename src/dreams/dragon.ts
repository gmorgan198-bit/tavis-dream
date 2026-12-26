import type { DreamRecipe, Feature, V3 } from './recipe';
import { rng } from '../core/math';
import { EYEBALL } from './places';

const r = rng(29), T = Math.PI * 2;
/** Crystals growing around the central lens, leaning outwards like a flower. */
const petals: Feature[] = Array.from({ length: 11 }, (_, i) => {
  const a = (i / 11) * T + r() * 0.3, ring = i % 2 ? 40 : 30, lean = 0.35 + r() * 0.4;
  return { kind: 'crystal', mat: 'crystal', p: [Math.cos(a) * ring, -124 + r() * 6, Math.sin(a) * ring] as V3, axis: [Math.cos(a) * lean, 1, Math.sin(a) * lean] as V3, r: 4.5 + r() * 5, len: 17 + r() * 15 };
});
const bubbles: Feature[] = Array.from({ length: 13 }, (_, i) => {
  const a = i * 2.4, R = 20 + r() * 34;
  return { kind: 'bubble', p: [Math.cos(a) * R, -28 - r() * 62, Math.sin(a) * R] as V3, r: 2 + r() * 3.6 };
});

export const dragonsEye: DreamRecipe = {
  id: 'dragons-eye', title: "The Dragon's Eye", style: 'liquid', arrive: [0, 40, 0],
  palette: { skyTop: '#2fb7b0', skyMid: '#1b6f92', skyLow: '#2b2468', sun: '#c8ffe6', shadow: '#2d3a86', light: '#d9fff2', inner: '#a78bff', accent: '#5fffd6' },
  tavi: { a: '#ff6f91', b: '#ffd166', belly: '#fff1e0', glow: '#7dffe3' },
  sunDir: [0.12, 1, 0.08], fog: 0.0125, gravity: 0.5, band: [-215, -140],
  materials: {
    crystal: { look: 'crystal', color: '#7fe8dc', color2: '#c08bff', slick: 0.8, bounce: 0, swim: 'auto', glow: 1 },
    arch: { look: 'retina', color: '#a06cf0', color2: '#3fd0c0', slick: 0.3, bounce: 0, swim: 'dive', glow: 1 },
    bubble: { look: 'crystal', color: '#ffffff', color2: '#bff5ff', slick: 0, bounce: 1, swim: 'dive' },
  },
  features: [
    { kind: 'liquid', p: EYEBALL.p, r: EYEBALL.r },
    // The lens: one huge crystal that runs right through the bottom of the eye.
    { kind: 'crystal', mat: 'crystal', p: [0, -138, 0], axis: [0.06, 1, 0.03], r: 21, len: 49 },
    ...petals, ...bubbles,
    // Living arches to weave through.
    { kind: 'blob', mat: 'arch', blend: 3, res: 1.1, parts: [{ t: 'ring', p: [34, -58, 14], axis: [0.7, 0.35, 1], R: 11, r: 2.1 }, { t: 'rod', a: [44, -62, 8], b: [68, -78, 0], ra: 2.2, rb: 5 }] },
    { kind: 'blob', mat: 'arch', blend: 3, res: 1.1, parts: [{ t: 'ring', p: [-32, -70, -18], axis: [1, 0.5, -0.3], R: 10, r: 2 }, { t: 'rod', a: [-34, -76, -27], b: [-46, -92, -46], ra: 2.2, rb: 5 }] },
    { kind: 'blob', mat: 'arch', blend: 3, res: 1.1, parts: [{ t: 'ring', p: [-14, -48, 36], axis: [-0.2, 0.6, 1], R: 9.5, r: 1.9 }, { t: 'rod', a: [-20, -44, 43], b: [-30, -40, 62], ra: 2, rb: 5 }] },
    { kind: 'fronds', p: [0, -120, 0], spread: 62, count: 46, h: 26 },
  ],
  motes: { shape: 'plankton', color: '#aaffe9', color2: '#ff9ad5', count: 520, rise: 0.35, size: 0.8 },
  music: { root: 45, scale: [0, 2, 4, 7, 11], tempo: 44, voice: 'glass' },
};
