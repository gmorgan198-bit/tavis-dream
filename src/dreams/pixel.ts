import type { DreamRecipe, Feature, V3 } from './recipe';

export const SEA = { y: 2960, half: 260, depth: 46 };
const C = { P: '#ff4fa3', p: '#ff9ed0', G: '#2fe08a', g: '#14a878', B: '#7a4fd0', b: '#c08aff', Y: '#ffe14d', O: '#ff9a3d', K: '#2a1458', W: '#ffffff', c: '#38e6ff', T: '#1f7af0' };

const PALM = ['..GG....GG...', '.GGGG..GGGG..', 'GGgGGGGGGgGG.', 'Gg..GGGG..gGG', '...GGbGGG..gG', '..GGgBbgGG..G', '..Gg.Bb.gG...', '.....Bb......', '.....Bb......', '....Bb.......', '....Bb.......', '....Bb.......', '....Bb.......', '...BBbb......'];
const HEART = ['.PPP...PPP.', 'PppPP.PPPPP', 'PpPPPPPPPPP', 'PPPPPPPPPPP', '.PPPPPPPPP.', '..PPPPPPP..', '...PPPPP...', '....PPP....', '.....P.....'];
const TAPE = ['KKKKKKKKKKKKKKK', 'KYYYYYYYYYYYYYK', 'KWWWWWWWWWWWWWK', 'KWKKKKKWKKKKKWK', 'KPPPPPPPPPPPPPK', 'KPWWWPPPPPWWWPK', 'KPWKWPcccPWKWPK', 'KPWWWPPPPPWWWPK', 'KOOOOOOOOOOOOOK', 'KKKKcKKKKKcKKKK'];
const FLAMINGO = ['....PPP...', '...PPKPP..', '...PP.KK..', '...PP.....', '....PP....', '.....PP...', 'ppPPPPPP..', 'PPPpPPPP..', '.PPPPPP...', '...O.O....', '...O.O....', '...O.O....', '...O.O....', '...O.OO...', '...OO.....'];
const SHADES = ['...YYYYYYY...', '..YYYYYYYYY..', '.YYYYYYYYYYY.', 'KKKKKKKKKKKKK', 'YKWKKKYKWKKKY', 'YKKKKKYKKKKKY', 'YYKKKYYYKKKYY', 'YYYYYYYYYYYYY', '.YYKYYYYYKYY.', '..YYKKKKKYY..', '...YYYYYYY...'];
const GEM = ['..cccccc..', '.cWWcccTT.', 'cWWccccTTT', '.cccccTTT.', '..ccccTT..', '...ccTT...', '....cT....'];
const sprite = (art: string[], x: number, z: number, up: number, cell: number): Feature => ({ kind: 'sprite', mat: 'toy', p: [x, SEA.y + up, z], yaw: Math.atan2(-x, -z), cell, art, colors: C });

/** A stepped neon island. */
const isle = (x: number, z: number, s: number, steps: number): Feature[] => Array.from({ length: steps }, (_, i): Feature => { const w = Math.round((s * (steps - i)) / steps / 4) * 4; return { kind: 'box', mat: i % 2 ? 'blockB' : 'blockA', p: [x, SEA.y - 1 + i * 2.6, z], size: [w, 7, w], rot: [0, 0, 0] }; });
const ramp = (x: number, z: number, yaw: number): Feature => ({ kind: 'box', mat: 'ramp', p: [x, SEA.y + 3.4, z], size: [14, 2, 34], rot: [-0.34, yaw, 0] });
const pad = (x: number, y: number, z: number): Feature => ({ kind: 'box', mat: 'pad', p: [x, y, z], size: [10, 3, 10], rot: [0, 0, 0] });
const gate = (x: number, z: number, R: number, yaw: number): Feature => ({ kind: 'blob', mat: 'gate', blend: 0.5, res: 1.3, parts: [{ t: 'ring', p: [x, SEA.y + 3, z], axis: [Math.sin(yaw), 0, Math.cos(yaw)], R, r: 1.8 }] });
const ISLES: V3[] = [[64, 48, 40], [-76, 40, 48], [20, -96, 44], [-120, -70, 36], [130, -50, 40], [10, 150, 48], [160, 110, 36]];

export const pixel: DreamRecipe = {
  id: 'pixel-ocean', title: 'Neon Pixel Ocean', style: 'pixel', arrive: [24, 3080, -30],
  palette: { skyTop: '#1a0a4a', skyMid: '#7a2ab8', skyLow: '#ff5fa8', sun: '#ffb45c', shadow: '#5a3ac0', light: '#ffe6f6', inner: '#1590f0', accent: '#3ff0ff' },
  tavi: { a: '#ffe14d', b: '#ff4fa3', belly: '#fffbe0', glow: '#3ff0ff' },
  sunDir: [0.3, 0.45, 0.85], fog: 0.0019, gravity: 0.85, band: [2710, 3310],
  materials: {
    sea: { look: 'sea', color: '#1a45d8', color2: '#25c4ff', slick: 0.4, bounce: 0, swim: 'dive', deep: 120 },
    blockA: { look: 'neon', color: '#4a2ab0', color2: '#6a35d8', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    blockB: { look: 'neon', color: '#c02f9a', color2: '#e84aa8', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    ramp: { look: 'neon', color: '#ff7a3d', color2: '#ffc23d', slick: 0.3, glow: 1, bounce: 0, swim: 'dive' },
    pad: { look: 'neon', color: '#ffcf3d', color2: '#ff9a3d', slick: 0.2, bounce: 1, swim: 'dive', glow: 1 },
    gate: { look: 'neon', color: '#20c0e0', color2: '#4affc8', slick: 0.2, bounce: 0, swim: 'dive', glow: 1 },
    toy: { look: 'toy', color: '#ffffff', color2: '#ffffff', slick: 0.2, bounce: 0, swim: 'dive' },
  },
  features: [
    { kind: 'sea', mat: 'sea', y: SEA.y, half: SEA.half, depth: SEA.depth },
    ...ISLES.flatMap(([x, z, s], i) => isle(x, z, s, 3 + (i % 2))),
    ...ISLES.flatMap(([x, z, s], i) => [sprite(PALM, x + s * 0.36, z - s * 0.36, 2, 1.5), sprite(PALM, x - s * 0.4, z + s * 0.3, 2, 1.1), sprite([HEART, TAPE, GEM, SHADES][i % 4], x, z, 30 + (i % 3) * 7, 1.6)]),
    sprite(FLAMINGO, -30, 88, -2, 2), sprite(FLAMINGO, 96, 6, -2, 1.6), sprite(TAPE, -150, 60, 34, 3), sprite(SHADES, 40, 215, 16, 4), sprite(HEART, 190, 10, 22, 3.4),
    ...[[0, 46, 0], [-40, -40, 2.2], [100, 90, 1], [-130, 0, 4.4], [70, -130, 3.6]].map(([x, z, a]) => ramp(x, z, a)),
    ...[[-22, 0, 9], [-34, 0, 21], [-22, 10, 33], [-6, 14, 45], [90, 60, 14], [104, 64, 28]].map(([x, z, y]) => pad(x, SEA.y + y, z)),
    ...[[-40, 60, 20, 0.4], [60, -40, 24, 1.2], [-90, -20, 18, 2.2], [120, 40, 22, 0.8]].map(([x, z, R, a]) => gate(x, z, R, a)),
    ...Array.from({ length: 8 }, (_, i): Feature => ({ kind: 'swing', p: [Math.cos(i * 0.32 + 3.6) * 60, SEA.y + 17 + 3 * Math.sin(i), Math.sin(i * 0.32 + 3.6) * 60] })),
    ...([[-60, 100], [120, -110], [-20, -30]] as const).map(([x, z]): Feature => ({ kind: 'updraught', p: [x, SEA.y, z], r: 12, h: 120, lift: 16 })),
    { kind: 'flock', shape: 'dolphin', move: 'leap', p: [0, SEA.y, 0], spread: 110, rise: 0, count: 20, size: 3.6 },
    { kind: 'flock', shape: 'fish', move: 'circle', p: [0, SEA.y - 38, 0], spread: 120, rise: 30, count: 70, size: 2 },
  ],
  motes: { shape: 'pixel', color: '#3ff0ff', color2: '#ff6fd0', count: 420, rise: 1.4, size: 0.7 },
  music: { root: 45, scale: [0, 3, 5, 7, 10], tempo: 104, voice: 'chip' },
};
