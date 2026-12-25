import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { nurseryLoop } from '../src/dreams/nursery';
import { Rig } from './helpers';

const rig = (at?: [number, number, number]) => { const r = new Rig(nurseryLoop, at); r.go(0.5); r.log.length = 0; return r; };

describe('running and jumping', () => {
  it('settles on the ground and stays still', () => {
    const r = rig(); r.go(1);
    expect(r.p.mode).toBe('run'); expect(r.p.speed).toBeLessThan(0.01); expect(r.p.pos.y).toBeCloseTo(0.55, 1);
  });
  it('reaches run speed quickly, then sprints', () => {
    const r = rig(); r.go(0.45, { y: 1 }); expect(r.p.speed).toBeGreaterThan(9.5);
    r.go(2.5, { y: 1 }); expect(r.p.speed).toBeGreaterThan(14);
  });
  it('holding jump goes higher than tapping', () => {
    const top = (hold: number) => { const r = rig(); let y = 0; const f = (q: Rig) => { y = Math.max(y, q.p.pos.y); }; r.go(hold, { jump: true }, f); r.go(1, {}, f); return y; };
    expect(top(0.35)).toBeGreaterThan(top(0.05) + 0.9);
  });
  it('jumping keeps running speed', () => {
    const r = rig(); r.go(1.5, { y: 1 }); const s = r.p.flatSpeed; r.go(0.3, { y: 1, jump: true }); expect(r.p.flatSpeed).toBeGreaterThan(s * 0.97);
  });
  it('coyote time: can still jump just after an edge', () => {
    const r = rig([18, 4, 14]); r.go(0.4);
    r.go(2, { x: 1 }, (q) => !q.p.grounded); r.go(0.08, { x: 1 }); r.go(0.05, { x: 1, jump: true });
    expect(r.saw('jump')).toBe(true);
  });
});

describe('ear glide', () => {
  it('falls slowly, travels far, and turns a fall into speed', () => {
    const r = rig(); r.p.place(new Vector3(0, 60, -20), new Vector3(0, -25, 3)); r.p.heading = 0;
    r.go(1.6, { jump: true, y: 1 });
    expect(r.p.mode).toBe('glide'); expect(r.p.vel.y).toBeGreaterThan(-6); expect(r.p.flatSpeed).toBeGreaterThan(11);
  });
  it('rises in an updraught', () => {
    const r = rig(); r.p.place(new Vector3(36, 12, 32)); const y = r.p.pos.y; r.go(2, { jump: true }); expect(r.p.pos.y).toBeGreaterThan(y + 9);
  });
});

describe('dive and swimming through solids', () => {
  it('holding dive goes through the floor, letting go pops back out', () => {
    const r = rig(); r.go(1.0, { dive: true, y: 1 });
    expect(r.p.mode).toBe('swim'); expect(r.p.inSolid).toBe(true); expect(r.p.pos.y).toBeLessThan(-1);
    const out = r.go(4, { y: 1 }, (q) => q.saw('breach')); expect(out).toBe(true); expect(r.p.vel.y).toBeGreaterThan(5);
  });
  it('never gets lost underground however long dive is held', () => {
    const r = rig(); r.go(12, { dive: true, y: 0.4 }); expect(r.p.pos.y).toBeGreaterThan(-25);
    expect(r.go(5, {}, (q) => q.p.mode === 'run')).toBe(true);
  });
  it('a tapped dive lands skiing with speed kept', () => {
    const r = rig(); r.go(1.5, { y: 1 }); r.go(0.05, { y: 1, dive: true });
    expect(r.go(2, { y: 1 }, (q) => q.p.mode === 'ski')).toBe(true); expect(r.p.speed).toBeGreaterThan(12);
  });
  it('slips straight into crystal and out the far side', () => {
    const r = rig([-20, 2, -5]); r.cam.yaw = Math.PI; r.go(1.6, { y: 1 }, (q) => q.p.inSolid);
    expect(r.p.inSolid).toBe(true); expect(r.go(4, { y: 1 }, (q) => q.p.mode !== 'swim')).toBe(true);
  });
  it('swims in liquid and leaps out of it', () => {
    const r = rig(); r.p.place(new Vector3(0, 14, -44)); r.go(1, { y: 1 }); expect(r.modes.has('swim')).toBe(true);
    expect(r.go(6, { y: 1, jump: true }, (q) => q.saw('breach'))).toBe(true);
  });
});

describe('tail, curl and bouncy ground', () => {
  it('swings from a hook and releases into a somersault with speed', () => {
    const r = rig([0, 1, 8]); r.go(0.9, { y: 1 }); r.go(0.2, { y: 1, jump: true }); r.go(0.9, { y: 1, tail: true });
    expect(r.modes.has('swing')).toBe(true); r.go(0.1, { y: 1 });
    expect(r.saw('release')).toBe(true); expect(r.p.spin).toBeGreaterThan(3); expect(r.p.speed).toBeGreaterThan(9);
  });
  it('somersaults when no hook is near', () => { const r = rig([60, 1, -60]); r.go(0.1, { tail: true }); expect(r.saw('flip')).toBe(true); });
  it('curling makes ground bouncy, and bounces grow then hold', () => {
    const r = rig([0, 9, 0]); r.p.place(new Vector3(0, 9, 0));
    let top = 0; r.go(5, { curl: true }); r.go(3, { curl: true }, (q) => { top = Math.max(top, q.p.pos.y); });
    expect(r.saw('bloom')).toBe(true); expect(top).toBeGreaterThan(3.2); expect(top).toBeLessThan(25);
  });
  it('quilted ground bounces Tavi without any button', () => {
    const r = rig(); r.p.place(new Vector3(24, 8, -18)); r.go(2); expect(r.log.filter((e) => e.type === 'bounce').length).toBeGreaterThan(0);
  });
  it('skis down the slide', () => {
    const r = rig(); r.p.place(new Vector3(-24, 16, 42)); r.cam.yaw = Math.PI; r.p.heading = Math.PI;
    expect(r.go(4, { y: 1 }, (q) => q.p.mode === 'ski')).toBe(true); r.go(0.8, { y: 1 }); expect(r.p.speed).toBeGreaterThan(13);
  });
});

describe('robustness', () => {
  it('ten minutes of random input: no stuck spots, no NaN, camera never in a wall', () => {
    const r = rig(); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let clipped = 0, jerk = 0, py = r.cam.yaw, pp = r.cam.pitch;
    for (let i = 0; i < 700; i++) {
      const a = rnd() * 6.283, still = rnd() < 0.1;
      r.go(0.2 + rnd() * 1.3, { x: still ? 0 : Math.cos(a), y: still ? 0 : Math.sin(a), jump: rnd() < 0.35, dive: rnd() < 0.2, tail: rnd() < 0.2, curl: rnd() < 0.15 }, (q) => {
        if (q.cam.inside && !q.p.inSolid && q.p.sinceSolid > 0.95) clipped++;
        let d = Math.abs(q.cam.yaw - py); if (d > 3.14) d = 6.283 - d; jerk = Math.max(jerk, d / (1 / 120), Math.abs(q.cam.pitch - pp) * 120);
        py = q.cam.yaw; pp = q.cam.pitch;
      });
      expect(Number.isFinite(r.p.pos.length())).toBe(true);
      if (Math.hypot(r.p.pos.x, r.p.pos.z) > 130 || r.p.pos.y < -60) { r.p.place(new Vector3(0, 5, 0)); r.cam.snap(r.p); py = r.cam.yaw; pp = r.cam.pitch; }
      if (i % 20 === 0) { const from = r.p.pos.clone(); let far = 0; r.go(2.5, { y: 1, jump: i % 40 === 0 }, (q) => { far = Math.max(far, q.p.pos.distanceTo(from)); py = q.cam.yaw; pp = q.cam.pitch; }); expect(far, `stuck at ${from.toArray()}`).toBeGreaterThan(2); }
    }
    expect(clipped).toBe(0);
    expect(jerk, 'camera turn speed, rad/s').toBeLessThan(2.2);
  }, 120000);
});
