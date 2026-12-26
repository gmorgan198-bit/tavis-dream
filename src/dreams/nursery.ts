import type { DreamRecipe, Loop } from './recipe';

/** The plain test world, also used as Tavi's test room. One of everything, within a short run. */
export const nursery: DreamRecipe = {
  id: 'nursery', title: 'The Nursery', style: 'plain', arrive: [0, 6, 0],
  palette: { skyTop: '#b9a7ff', skyMid: '#ffd9ec', skyLow: '#fff3da', sun: '#fff6d8', shadow: '#8f78d8', light: '#fffaf0', inner: '#ffb8d8', accent: '#ff7fb0' },
  tavi: { a: '#8f7be8', b: '#ff9fc2', belly: '#ffd9c8', glow: '#ffd66b' },
  sunDir: [0.45, 0.8, 0.35], fog: 0.0065, gravity: 1, band: [-200, 1000],
  materials: {
    floor: { look: 'plain', color: '#f6e6f2', color2: '#cdb6f0', slick: 0.2, bounce: 0, swim: 'dive' },
    slide: { look: 'plain', color: '#a9e4e2', color2: '#6fb8e0', slick: 0.95, bounce: 0, swim: 'dive' },
    block: { look: 'plain', color: '#ffc9a8', color2: '#f090a8', slick: 0.1, bounce: 0, swim: 'dive' },
    crystal: { look: 'crystal', color: '#9ff0e0', color2: '#c79bff', slick: 0.3, bounce: 0, swim: 'auto' },
    quilt: { look: 'quilt', color: '#ff9ec7', color2: '#ffd37a', slick: 0.2, bounce: 1, swim: 'dive' },
  },
  features: [
    { kind: 'terrain', shape: { form: 'plain', size: 150 }, mat: 'floor' },
    { kind: 'box', mat: 'slide', p: [-24, 5, 26], size: [14, 1.5, 46], rot: [-0.42, 0, 0] },
    { kind: 'box', mat: 'block', p: [-24, 6.9, 52], size: [14, 14.6, 10], rot: [0, 0, 0] },
    { kind: 'box', mat: 'block', p: [-33, 2, 57], size: [8, 4, 8], rot: [0, 0.2, 0] },
    { kind: 'box', mat: 'block', p: [-30, 5, 63], size: [8, 10, 6], rot: [0, 0, 0] },
    { kind: 'box', mat: 'block', p: [18, 1.2, 14], size: [6, 2.4, 6], rot: [0, 0.4, 0] },
    { kind: 'box', mat: 'block', p: [25, 2.4, 20], size: [6, 4.8, 6], rot: [0, 0.8, 0] },
    { kind: 'blob', mat: 'quilt', blend: 2, res: 0.7, parts: [
      { t: 'ball', p: [24, -0.4, -18], r: [8, 2.6, 8] }, { t: 'ball', p: [33, -0.2, -24], r: [6, 3.4, 6] }, { t: 'ball', p: [18, -0.3, -29], r: [7, 2.8, 6] } ] },
    { kind: 'crystal', mat: 'crystal', p: [-20, 3, -26], axis: [0.2, 1, 0.1], r: 6, len: 13 },
    { kind: 'crystal', mat: 'crystal', p: [-28, 2, -20], axis: [-0.5, 1, 0.3], r: 3.5, len: 9 },
    { kind: 'liquid', p: [0, 11, -44], r: 10 },
    { kind: 'updraught', p: [36, -2, 32], r: 7, h: 42, lift: 13 },
    { kind: 'swing', p: [0, 11, 26] }, { kind: 'swing', p: [0, 12, 44] }, { kind: 'swing', p: [0, 13, 62] },
  ],
  motes: { shape: 'dust', color: '#ffffff', color2: '#ffd37a', count: 260, rise: 0.4, size: 0.9 },
  music: { root: 57, scale: [0, 2, 4, 7, 9], tempo: 66, voice: 'pluck' },
};
export const nurseryLoop: Loop = { recipes: [nursery], start: [0, 1, 0], clouds: [] };
