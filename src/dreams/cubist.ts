import type { DreamRecipe, Feature, TerrainShape, V3 } from './recipe';
import { rng } from '../core/math';
import { terrainHeight } from '../sim/sdf';
import { SLOPE, slopeMid } from './places';

const shape: TerrainShape = { form: 'slope', ...SLOPE };
const ground = terrainHeight(shape), r = rng(5);
const OCHRE = '#e0a63c', BRICK = '#cf5a3c', BLUE = '#34489e', BONE = '#f6e9d2', TEAL = '#4a9c94', ROSE = '#eda7a0', INK = '#3a2a58';
const PAL = [OCHRE, BRICK, BLUE, BONE, TEAL, ROSE];
const pick = () => PAL[Math.floor(r() * PAL.length)];
const box = (p: V3, size: V3, rot: V3, color: string): Feature => ({ kind: 'box', mat: 'form', p, size, rot, color });
/** Position relative to the ski line: `off` metres to the side at distance `z`. */
const on = (z: number, off: number, up = 0): V3 => { const x = slopeMid(z) + off; return [x, ground(x, z) + up, z]; };

/** A head seen from the front and the side at once. */
function head(z: number, off: number, s: number, yaw: number, c: string[]): Feature[] {
  const [x, y] = on(z, off), cos = Math.cos(yaw), sin = Math.sin(yaw);
  const at = (a: number, b: number, d: number): V3 => [x + (a * cos + d * sin) * s, y + b * s, z + (-a * sin + d * cos) * s];
  return [
    box(at(0, 2, 0), [3.2 * s, 5 * s, 2.4 * s], [0, yaw, 0.08], c[0]), box(at(-1.5, 6.6, 0), [4 * s, 6.4 * s, 3 * s], [0.1, yaw + 0.25, -0.12], c[1]),
    box(at(1.6, 6.9, 0.2), [3.6 * s, 6.8 * s, 2.6 * s], [-0.06, yaw - 0.3, 0.14], c[2]), box(at(0.4, 6.1, 1.9), [1.1 * s, 3.6 * s, 1.8 * s], [0.42, yaw + 0.1, 0.1], c[3]),
    box(at(0, 10.4, 0), [6.6 * s, 1.5 * s, 4 * s], [0, yaw + 0.12, 0.1], INK), box(at(-1.7, 7.7, 1.6), [1.9 * s, 1.0 * s, 0.5 * s], [0, yaw + 0.25, 0.3], BONE), box(at(1.9, 8.1, 1.4), [1.5 * s, 1.5 * s, 0.5 * s], [0, yaw - 0.3, 0.78], BONE),
    box(at(-1.6, 7.7, 1.85), [0.7 * s, 0.7 * s, 0.4 * s], [0, yaw + 0.25, 0.3], INK), box(at(1.9, 8.1, 1.65), [0.6 * s, 0.6 * s, 0.4 * s], [0, yaw - 0.3, 0.78], INK),
    box(at(0.2, 4.1, 1.6), [2.4 * s, 0.6 * s, 0.7 * s], [0, yaw, -0.16], BRICK),
  ];
}
function tree(z: number, off: number, s: number): Feature[] {
  const p = on(z, off), lean = (r() - 0.5) * 0.5, y = r() * 3;
  const out = [box([p[0], p[1] + 3 * s, p[2]], [0.9 * s, 8 * s, 0.9 * s], [lean * 0.5, y, lean], INK)];
  for (let i = 0; i < 3; i++) out.push(box([p[0] + (r() - 0.5) * 3 * s - lean * 6 * s, p[1] + (6 + i * 2.1) * s, p[2] + (r() - 0.5) * 3 * s], [(5 - i) * s, (2.8 - i * 0.3) * s, (4.4 - i) * s], [r() * 0.6 - 0.3, y + r() * 2, r() * 0.8 - 0.4], [TEAL, OCHRE, BLUE, ROSE][Math.floor(r() * 4)]));
  return out;
}
function house(z: number, off: number, s: number): Feature[] {
  const p = on(z, off), y = r() * 3, t = (r() - 0.5) * 0.35;
  return [box([p[0], p[1] + 2.5 * s, p[2]], [6 * s, 7 * s, 5 * s], [t, y, -t], pick()), box([p[0], p[1] + 6.2 * s, p[2]], [5 * s, 5 * s, 4.6 * s], [0.4 + t, y + 0.3, 0.78], pick()), box([p[0] + 2.4 * s, p[1] + 7 * s, p[2]], [1.2 * s, 5 * s, 1.2 * s], [t, y, 0.12], INK)];
}
/** Two leaning slabs and a lintel to ski beneath. */
function gate(z: number, w: number): Feature[] {
  const m = slopeMid(z), y = ground(m, z);
  return [box([m - w, y + 7, z], [3.4, 20, 5], [0, 0.3, -0.16], BLUE), box([m + w, y + 7, z], [3.8, 20, 4.4], [0, -0.25, 0.2], BRICK), box([m, y + 16.5, z], [w * 2 + 9, 3.2, 5], [0, 0.08, 0.09], OCHRE), box([m + 3, y + 20, z], [7, 5, 3.6], [0.2, 0.4, 0.5], BONE)];
}
const ramp = (z: number, off: number, w = 15): Feature => { const p = on(z, off); return { kind: 'box', mat: 'ramp', p: [p[0], p[1] + 0.5, p[2]], size: [w, 3.6, 17], rot: [0.02, 0, 0], color: BONE }; };
/** Inflated pillows across the whole valley. */
function castle(z: number, n: number, spread: number, big = 1): Feature {
  return { kind: 'blob', mat: 'quilt', blend: 3, res: 1.15, parts: Array.from({ length: n }, (_, i) => {
    const p = on(z + (i % 2) * 13 * big, (i - (n - 1) / 2) * spread, -0.6);
    return { t: 'ball' as const, p, r: [11 * big, 3.4 + (i % 3) * 0.7, 10 * big] as V3 };
  }) };
}

const scenery: Feature[] = [];
for (let z = 70; z < SLOPE.length - 130; z += 23) for (const side of [-1, 1]) {
  const k = r(), off = side * (30 + r() * 38);
  if (Math.abs(z - 560) < 40) continue;
  scenery.push(...(k < 0.5 ? tree(z + r() * 9, off, 1 + r() * 0.8) : k < 0.8 ? house(z + r() * 9, off, 1 + r() * 0.7) : []));
}
/** Hooks on leaning cranes over the big dip, spaced for swing-release-swing. */
const DIP = SLOPE.length * 0.56;
const hooks: Feature[] = [-58, -36, -14, 8, 30, 52].flatMap((d, i): Feature[] => {
  const z = DIP + d, m = slopeMid(z), y = ground(m, z) + 17 * Math.exp(-((d / 34) ** 2)) + 12, side = i % 2 ? 1 : -1;
  const foot = on(z, side * 27, -3);
  return [{ kind: 'swing', p: [m, y, z], arm: [foot[0], foot[1], foot[2]] }];
});

export const cubist: DreamRecipe = {
  id: 'many-sides', title: 'Slope of Many Sides', style: 'cubist', arrive: [0, -300, 0],
  palette: { skyTop: '#4a5fb0', skyMid: '#f2c58e', skyLow: '#f7e6cc', sun: '#fff2c4', shadow: '#9390d2', light: '#fff6e4', inner: '#f0a35e', accent: '#ff7d4d' },
  tavi: { a: '#22b8a8', b: '#ff5d73', belly: '#fff3d6', glow: '#ffe27a' },
  sunDir: [-0.34, 0.4, 0.8], fog: 0.0028, gravity: 1, band: [-3000, -215],
  materials: {
    slope: { look: 'shard', color: BONE, color2: ROSE, slick: 0.93, bounce: 0, swim: 'dive', palette: [BONE, '#f3d9b4', ROSE, '#e9b45a', '#8fb7c4', '#d9785a', '#6f86c4'] },
    form: { look: 'shard', color: BONE, color2: BRICK, slick: 0.3, bounce: 0, swim: 'dive' },
    ramp: { look: 'shard', color: BONE, color2: OCHRE, slick: 0.93, bounce: 0, swim: 'dive' },
    quilt: { look: 'quilt', color: '#ff9ec7', color2: '#ffd37a', slick: 0.6, bounce: 1, swim: 'dive' },
  },
  features: [
    { kind: 'terrain', mat: 'slope', shape },
    ...gate(118, 17), ...gate(690, 19),
    ...head(190, -40, 2.1, 0.5, [ROSE, OCHRE, TEAL, BRICK]), ...head(430, 44, 2.5, -0.6, [BLUE, ROSE, BONE, OCHRE]), ...head(800, -46, 2.8, 0.7, [OCHRE, BLUE, ROSE, TEAL]),
    ...scenery, ...hooks,
    ramp(238, 0), ramp(415, -6), ramp(640, 5),
    castle(318, 6, 13), castle(735, 7, 12), castle(872, 4, 22, 1.1),
    { kind: 'updraught', p: on(470, -34), r: 11, h: 60, lift: 15 },
    // The kicker throws Tavi into this: a column of wind back up to the first dream.
    { kind: 'updraught', p: [0, SLOPE.y - SLOPE.drop - 30, SLOPE.length + 28], r: 95, h: 640, lift: 62, always: true },
  ],
  motes: { shape: 'shard', color: '#fff3d6', color2: '#ff7d4d', count: 380, rise: -1.6, size: 1 },
  music: { root: 48, scale: [0, 2, 4, 6, 7, 9, 11], tempo: 76, voice: 'pluck' },
};
