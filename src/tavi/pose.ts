import { clamp, lerp, smooth } from '../core/math';

/** Numbers that describe a pose in Tavi's own space: feet at y=0, facing +z. Any two poses can be mixed. */
export const rest = {
  hx: 0, hy: 0, hz: 0, hipP: 0, hipY: 0, hipR: 0,
  spP: 0, spY: 0, spR: 0, hdP: 0, hdY: 0, hdR: 0,
  LHx: 0.25, LHy: 0.43, LHz: 0.05, RHx: -0.25, RHy: 0.43, RHz: 0.05, grip: 0.25, elbow: 0.4,
  LFx: 0.11, LFy: 0, LFz: 0, LFp: 0, RFx: -0.11, RFy: 0, RFz: 0, RFp: 0, knee: 0.15,
  /** Trunk: base angle, bend per segment, sideways bend. */
  trP: 0.55, trC: -0.16, trS: 0,
  /** Ears: sweep back, lift, flatten to wings, size. */
  eaB: 0.55, eaL: -0.42, eaF: 0, eaS: 1,
  /** Tail: base angle down, bend per link, extra curl at the end, sideways. Negative bends curl up. */
  taP: 0.15, taC: -0.12, taE: -0.3, taS: 0,
  /** Height of the pivot that sits on the physics centre. */
  mid: 0.42, open: 1, smile: 0,
};
export type Pose = typeof rest;
export const KEYS = Object.keys(rest) as (keyof Pose)[];
type P = Partial<Pose>;
const { sin, cos, PI, max, abs } = Math;

export function idle(t: number, fidget: number, kind: number): P {
  const b = sin(t * 1.9), sway = sin(t * 0.75), f = fidget;
  const p: P = {
    hx: sway * 0.018, hy: b * 0.006 - 0.02, hipR: sway * 0.05, hipY: sin(t * 0.43) * 0.08, hipP: 0.06,
    spP: 0.03 + b * 0.025, spR: -sway * 0.04, hdP: -0.04 + sin(t * 0.6) * 0.06, hdY: sin(t * 0.37) * 0.35 * smooth(0.1, 0.7, abs(sin(t * 0.21))), hdR: sin(t * 0.53) * 0.09,
    LHx: 0.27 + b * 0.012, LHy: 0.43 + b * 0.01, LHz: 0.07, RHx: -0.27 - b * 0.012, RHy: 0.43 + b * 0.01, RHz: 0.07,
    LFx: 0.125, RFx: -0.125, knee: 0.35,
    trP: 0.75 + sin(t * 1.1) * 0.08, trC: -0.17 + sin(t * 0.8) * 0.07, trS: sin(t * 0.65) * 0.1,
    eaB: 0.55 + sin(t * 1.3) * 0.08, eaL: -0.4, taP: 0.3, taC: -0.15, taE: -0.36, taS: sin(t * 1.2) * 0.22,
  };
  if (f > 0) {
    const w = sin(t * 11);
    if (kind === 0) { // friendly wave
      p.LHx = lerp(p.LHx!, 0.4 + w * 0.07, f); p.LHy = lerp(p.LHy!, 1.28, f); p.LHz = lerp(p.LHz!, 0.12, f); p.hdR = lerp(p.hdR!, 0.2, f); p.spR = lerp(p.spR!, -0.1, f); p.trC = lerp(p.trC!, -0.42, f); p.smile = f;
    } else if (kind === 1) { // ear shake
      p.hdR = p.hdR! + w * 0.24 * f; p.eaL = lerp(p.eaL!, 0.1, f); p.hy = p.hy! - 0.03 * f; p.open = 1 - 0.8 * f;
    } else { // big stretch, trunk to the sky
      p.LHx = lerp(p.LHx!, 0.32, f); p.LHy = lerp(p.LHy!, 1.36, f); p.RHx = lerp(p.RHx!, -0.32, f); p.RHy = lerp(p.RHy!, 1.36, f);
      p.spP = lerp(p.spP!, -0.16, f); p.hdP = lerp(p.hdP!, -0.4, f); p.trP = lerp(p.trP!, -0.9, f); p.trC = lerp(p.trC!, -0.1, f); p.hy = p.hy! + 0.02 * f; p.eaL = lerp(p.eaL!, 0.35, f); p.open = 1 - 0.7 * f;
    }
  }
  return p;
}

/** One foot's path: planted while it passes under the body, then a high quick swing forward. */
function step(ph: number, A: number, lift: number, duty: number): [number, number, number] {
  ph -= Math.floor(ph);
  if (ph < duty) { const u = ph / duty; return [lerp(A, -A, u), 0, lerp(-0.25, 0.55, smooth(0.45, 1, u))]; }
  const u = (ph - duty) / (1 - duty), e = u * u * (3 - 2 * u);
  return [lerp(-A * 1.15, A, e), lift * sin(PI * Math.pow(u, 0.8)), lerp(1.0, -0.3, e)];
}

export function run(ph: number, speed: number, accel: number): P {
  const s = clamp(speed / 14, 0, 1), walk = 1 - smooth(1.5, 6, speed);
  const A = lerp(0.1, 0.3, s) * smooth(0, 1.2, speed), duty = lerp(0.56, 0.3, s), lift = lerp(0.06, 0.25, s);
  const [lz, ly, lp] = step(ph, A, lift, duty), [rz, ry, rp] = step(ph + 0.5, A, lift, duty);
  const c = cos(ph * 2 * PI), b = cos((ph * 2 - duty) * 2 * PI);
  const arm = lerp(0.1, 0.33, s);
  return {
    hy: -0.035 - 0.03 * s - b * lerp(0.012, 0.055, s), hipY: c * 0.22 * (0.4 + s), hipR: sin(ph * 2 * PI) * 0.07, hipP: 0.08 + 0.26 * s + accel * 0.2,
    spP: 0.04 + 0.1 * s, spY: -c * 0.3 * (0.4 + s), spR: -sin(ph * 2 * PI) * 0.05, hdP: -0.12 - 0.34 * s - accel * 0.12, hdY: c * 0.06,
    LHx: 0.27 + 0.05 * s, LHy: 0.5 + 0.13 * s + max(0, -c) * 0.13 * s, LHz: 0.05 - c * arm, RHx: -0.27 - 0.05 * s, RHy: 0.5 + 0.13 * s + max(0, c) * 0.13 * s, RHz: 0.05 + c * arm,
    grip: 0.55 * s + 0.2, elbow: 0.2,
    LFx: 0.075, LFz: lz, LFy: ly, LFp: lp, RFx: -0.075, RFz: rz, RFy: ry, RFp: rp, knee: 0.05,
    trP: lerp(0.7, 0.25, s) + sin(ph * 4 * PI) * 0.06, trC: lerp(-0.14, -0.19, s), trS: c * 0.05,
    eaB: 0.55 + 0.25 * s, eaL: -0.32 + b * 0.12 * s, taP: lerp(0.25, 0.12, s), taC: lerp(-0.13, -0.07, s), taE: lerp(-0.34, -0.16, s), taS: -c * 0.18, open: 1 + 0.12 * s * (1 - walk),
  };
}

export const rise = (t: number): P => ({
  hy: 0.02, hipP: 0.06, spP: -0.1, hdP: -0.22,
  LHx: 0.52, LHy: 1.12 + sin(t * 9) * 0.02, LHz: 0.04, RHx: -0.5, RHy: 0.92, RHz: 0.12, grip: 0,
  LFx: 0.1, LFy: 0.2, LFz: 0.12, LFp: 0.4, RFx: -0.1, RFy: 0.0, RFz: -0.13, RFp: 0.9, knee: 0.2,
  trP: 0.0, trC: -0.17, eaB: 0.75, eaL: -0.75, taP: 0.7, taC: -0.05, taE: -0.12, mid: 0.5, open: 1.12,
});
export const fall = (t: number, v: number): P => ({
  hy: 0.03, hipP: 0.16, spP: -0.06, hdP: 0.06,
  LHx: 0.52, LHy: 0.98 + sin(t * 7) * 0.06, LHz: 0.02 + cos(t * 7) * 0.07, RHx: -0.52, RHy: 0.98 - sin(t * 7) * 0.06, RHz: 0.02 - cos(t * 7) * 0.07, grip: 0,
  LFx: 0.15, LFy: 0.1 + sin(t * 8) * 0.03, LFz: 0.07, LFp: 0.3, RFx: -0.15, RFy: 0.1 - sin(t * 8) * 0.03, RFz: -0.06, RFp: 0.5, knee: 0.3,
  trP: 0.2, trC: -0.21, eaB: 0.3, eaL: 0.45, taP: -0.7, taC: 0.06, taE: -0.12, taS: sin(t * 3) * 0.15, mid: 0.52, open: 1.15 + 0.1 * clamp(v / 30, 0, 1),
});
/** Belly-down free fall: arms and legs wide, facing the ground. */
export const plunge = (t: number): P => ({
  hipP: -0.12, spP: -0.2, hdP: -0.85, LHx: 0.55, LHy: 1.02 + sin(t * 5) * 0.03, LHz: -0.06, RHx: -0.55, RHy: 1.02 + cos(t * 5) * 0.03, RHz: -0.06, grip: 0,
  LFx: 0.24, LFy: 0.12, LFz: -0.13 + sin(t * 6) * 0.03, LFp: 1, RFx: -0.24, RFy: 0.12, RFz: -0.13 - sin(t * 6) * 0.03, RFp: 1, knee: 0.3,
  trP: 0.1, trC: -0.13, eaB: 0.9, eaL: 0.1, taP: 0.75, taC: -0.05, taE: -0.12, taS: sin(t * 2) * 0.2, mid: 0.68, open: 1.2,
});
export const glide = (t: number, turn: number): P => ({
  hipP: -0.1, spP: -0.16, hdP: -0.9, hdR: turn * 0.12,
  LHx: 0.5, LHy: 0.8 + sin(t * 2.2) * 0.015, LHz: -0.1, RHx: -0.5, RHy: 0.8 + sin(t * 2.2) * 0.015, RHz: -0.1, grip: 0.1,
  LFx: 0.1, LFy: 0.03, LFz: -0.1 + sin(t * 2.6) * 0.03, LFp: 1.2, RFx: -0.1, RFy: 0.03, RFz: -0.1 - sin(t * 2.6) * 0.03, RFp: 1.2, knee: 0.1,
  trP: 0.15 + sin(t * 1.7) * 0.06, trC: -0.11, trS: -turn * 0.08,
  eaB: 0.05, eaL: 0.08 + sin(t * 2.6) * 0.09, eaF: 1, eaS: 1.75, taP: 1.15, taC: -0.04, taE: -0.1, taS: -turn * 0.25, mid: 0.78, open: 1.05,
});
export const dive = (): P => ({
  hipP: 0.03, spP: -0.08, hdP: -1.15, LHx: 0.15, LHy: 0.42, LHz: -0.12, RHx: -0.15, RHy: 0.42, RHz: -0.12, grip: 0.3,
  LFx: 0.055, LFy: 0.0, LFz: -0.07, LFp: 1.4, RFx: -0.055, RFy: 0.0, RFz: -0.07, RFp: 1.4, knee: 0,
  trP: 0.05, trC: 0.0, eaB: 1.25, eaL: -0.3, eaS: 0.85, taP: 1.45, taC: 0, taE: 0.0, mid: 0.68, open: 0.85,
});
/** Otter swimming: a wave runs from trunk to toes, arms tucked, a paddle now and then. */
export function swim(ph: number, speed: number): P {
  const a = 0.35 + 0.65 * clamp(speed / 14, 0, 1), w = (d: number) => sin(ph - d);
  const pad = smooth(0.55, 1, sin(ph * 0.31)) , r = ph * 1.0;
  return {
    hipP: w(1.6) * 0.3 * a, spP: -0.08 + w(0.7) * 0.17 * a, hdP: -1.15 - w(0.2) * 0.12 * a, hz: w(1.4) * 0.03 * a,
    LHx: lerp(0.18, 0.33 + cos(r) * 0.08, pad), LHy: lerp(0.45, 0.85 + sin(r) * 0.28, pad), LHz: lerp(-0.05, 0.16 - cos(r) * 0.2, pad),
    RHx: -lerp(0.18, 0.33 - cos(r) * 0.08, pad), RHy: lerp(0.45, 0.85 - sin(r) * 0.28, pad), RHz: lerp(-0.05, 0.16 + cos(r) * 0.2, pad), grip: 0.15,
    LFx: 0.06, LFy: 0.02, LFz: -0.06 + w(2.7) * 0.15 * a, LFp: 1.25 + w(3.3) * 0.4, RFx: -0.06, RFy: 0.02, RFz: -0.06 + w(3.0) * 0.15 * a, RFp: 1.25 + w(3.6) * 0.4, knee: 0,
    trP: 0.05 + w(-0.6) * 0.18, trC: w(-1.2) * 0.05, eaB: 1.2 + w(1) * 0.16, eaL: -0.25, eaS: 0.95, taP: 1.4 - w(2.2) * 0.34 * a, taC: w(3.4) * 0.09 * a, taE: 0, mid: 0.68, open: 1.05,
  };
}
export function ski(t: number, lean: number, speed: number, tuck: number): P {
  const j = sin(t * 13) * 0.008 * clamp(speed / 20, 0, 1), s = clamp(speed / 28, 0, 1);
  return {
    hy: -0.15 - 0.05 * tuck + j, hz: -0.05, hipP: 0.32 + 0.22 * tuck, hipY: -lean * 0.3, spP: 0.12, spY: lean * 0.12, hdP: -0.72 - 0.2 * tuck, hdR: -lean * 0.15,
    LHx: 0.46 - 0.12 * tuck, LHy: 0.66 - lean * 0.2 - 0.06 * tuck + j, LHz: 0.13 - 0.22 * tuck * s, RHx: -0.46 + 0.12 * tuck, RHy: 0.66 + lean * 0.2 - 0.06 * tuck + j, RHz: 0.13 - 0.22 * tuck * s, grip: 0.15, elbow: 0.7,
    LFx: 0.12, LFz: 0.05 - lean * 0.08, LFp: -0.05, RFx: -0.12, RFz: -0.03 + lean * 0.08, RFp: -0.05, knee: 0.25,
    trP: 0.25, trC: -0.17, trS: lean * 0.1, eaB: 0.8, eaL: -0.1, taP: -0.1, taC: -0.06, taE: -0.2, taS: lean * 0.5 + sin(t * 3) * 0.08, mid: 0.42, open: 1.12, smile: 1,
  };
}
export const ball = (): P => ({
  hy: 0.02, hipP: 0.55, spP: 0.95, hdP: 0.75, hz: -0.1, LHx: 0.13, LHy: 0.42, LHz: 0.3, RHx: -0.13, RHy: 0.42, RHz: 0.3, grip: 1, elbow: -0.1,
  LFx: 0.1, LFy: 0.36, LFz: 0.2, LFp: 0.9, RFx: -0.1, RFy: 0.36, RFz: 0.2, RFp: 0.9, knee: 0.7,
  trP: 1.7, trC: 0.32, eaB: 1.55, eaL: -1.25, eaS: 0.9, taP: 1.35, taC: 0.42, taE: 0, mid: 0.66, open: 0.15,
});
export const tuck = (): P => ({
  hipP: 0.45, spP: 0.42, hdP: 0.2, LHx: 0.16, LHy: 0.42, LHz: 0.3, RHx: -0.16, RHy: 0.42, RHz: 0.3, grip: 0.7,
  LFx: 0.09, LFy: 0.3, LFz: 0.2, LFp: 0.6, RFx: -0.09, RFy: 0.3, RFz: 0.2, RFp: 0.6, knee: 0.3,
  trP: 0.8, trC: -0.25, eaB: 0.9, eaL: -0.1, taP: 0.7, taC: -0.1, taE: -0.2, mid: 0.66, open: 1.1, smile: 1,
});
/** Hanging by the tail, reaching into the swing. */
export const swing = (t: number, fwd: number): P => ({
  hipP: 0.1, spP: -0.14, hdP: -0.85, LHx: 0.25 + 0.1 * abs(fwd), LHy: lerp(0.62, 1.32, clamp(fwd + 0.6, 0, 1)), LHz: 0.2, RHx: -0.25 - 0.1 * abs(fwd), RHy: lerp(0.62, 1.32, clamp(fwd + 0.6, 0, 1)), RHz: 0.2, grip: 0.1,
  LFx: 0.1, LFy: 0.05, LFz: lerp(0.18, -0.16, clamp(fwd + 0.5, 0, 1)), LFp: 1, RFx: -0.1, RFy: 0.1, RFz: lerp(0.24, -0.08, clamp(fwd + 0.5, 0, 1)), RFp: 1, knee: 0.15,
  trP: 0.0, trC: -0.1, eaB: 0.7, eaL: 0.1, mid: 0.5, open: 1.15, smile: 1,
});
