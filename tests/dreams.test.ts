import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { dreamLoop } from '../src/dreams/index';
import { nurseryLoop } from '../src/dreams/nursery';
import { World } from '../src/sim/world';
import { geometryFor } from '../src/gfx/build';
import { guide } from '../src/sim/guide';
import { HELTER } from '../src/dreams/sugar';
import { DT, Rig } from './helpers';

const recipes = [...dreamLoop.recipes, ...nurseryLoop.recipes];
describe('recipes', () => {
  it.each(recipes.map((r) => [r.id, r] as const))('%s is complete and valid', (_id, r) => {
    for (const c of [...Object.values(r.palette), ...Object.values(r.tavi)]) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    for (const f of r.features) if ('mat' in f) expect(r.materials[f.mat], f.mat).toBeDefined();
    expect(r.gravity).toBeGreaterThan(0); expect(r.band[1]).toBeGreaterThan(r.band[0]);
  });
  it('what is drawn matches what is solid', () => {
    const w = new World(dreamLoop), bad: string[] = [];
    for (const c of w.colliders) {
      const g = geometryFor(c); if (!g) continue;
      const p = g.attributes.position.array; let worst = 0;
      for (let i = 0; i < p.length; i += 3 * 7) worst = Math.max(worst, Math.abs(c.sdf(p[i], p[i + 1], p[i + 2])));
      if (worst > 0.6) bad.push(`${c.feature.kind} ${JSON.stringify('p' in c.feature ? c.feature.p : '')} off by ${worst.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('emberfall', () => {
  it('falling with no input goes from the sky into the eye', () => {
    const r = new Rig(dreamLoop); let t = 0; r.go(40, {}, (q) => { t = q.time; return q.p.mode === 'swim'; });
    expect(r.p.mode).toBe('swim'); expect(t).toBeGreaterThan(9); expect(t).toBeLessThan(28);
  });
  it('updraughts carry a gliding Tavi from crater floor to above the rim', () => {
    const r = new Rig(dreamLoop, [56, 30, 0]); expect(r.go(14, { jump: true }, (q) => q.p.pos.y > 85)).toBe(true);
  });
  it('walking off the outer edge blows Tavi back, never lost', () => {
    const r = new Rig(dreamLoop, [325, -60, 0]); r.p.vel.set(14, 0, 0); r.cam.yaw = Math.PI / 2;
    r.go(3, { y: 1 }); expect(r.go(25, {}, (q) => q.p.grounded && Math.hypot(q.p.pos.x, q.p.pos.z) < 328)).toBe(true);
  });
});
void Vector3;

describe('the dragon\'s eye', () => {
  it('diving carries Tavi through liquid, into crystal and out below', () => {
    const r = new Rig(dreamLoop, [0, 30, 0]); const seen: string[] = [];
    r.go(30, { dive: true }, (q) => { const s = q.p.inSolid ? 'crystal' : q.p.inLiquid ? 'liquid' : 'air'; if (seen[seen.length - 1] !== s) seen.push(s); return q.p.pos.y < -200; });
    expect(seen.join(' ')).toMatch(/^air liquid crystal.*air$/); expect(r.p.pos.y).toBeLessThan(-199);
  });
  it('bubbles bounce, and Tavi can swim back up and out of the eye', () => {
    const r = new Rig(dreamLoop, [0, -40, 0]); expect(r.go(14, { jump: true }, (q) => q.saw('breach'))).toBe(true); expect(r.p.pos.y).toBeGreaterThan(3);
  });
});

describe('the slope and the loop', () => {
  it('skiing builds real speed', () => {
    const r = new Rig(dreamLoop, [0, -326, 0]); let top = 0; r.go(22, { y: 1 }, (q) => { top = Math.max(top, q.p.speed); });
    expect(r.modes.has('ski')).toBe(true); expect(top).toBeGreaterThan(27); expect(r.p.pos.z).toBeGreaterThan(330);
  });
  it('a simple player goes all the way round, twice, with no visible cut', () => {
    const r = new Rig(dreamLoop); const visits: number[] = []; let cut = 0, clip = 0, slowest = 0, still = 0; const prev = r.p.pos.clone(); const lap: number[] = [];
    while (lap.length < 2 && r.time < 1100) {
      r.go(0.1, guide(r.world, r.p, r.cam.yaw), (q) => {
        const d = q.world.dreamAt(q.p.pos), now = q.world.truth(q.p.pos); if (visits[visits.length - 1] !== d) visits.push(d);
        const step = now.distanceTo(prev);
        if (step > 50) { lap.push(q.time); if (q.world.cloudAt(prev.y) < 0.99 || q.world.cloudAt(now.y) < 0.99) cut++; } else if (step > 1.5) cut++;
        if (q.cam.inside && !q.p.inSolid && q.p.sinceSolid > 0.95) clip++;
        still = q.p.speed < 1 ? still + DT : 0; slowest = Math.max(slowest, still);
        prev.copy(now); return lap.length === 2;
      });
    }
    const at = `visits ${visits} laps ${lap.map((x) => x.toFixed())} at ${r.p.pos.toArray().map((x) => x.toFixed())} ${r.p.mode}`;
    console.log(at);
    expect(lap.length, at).toBe(2); expect(visits.join('')).toContain('0125678340'); expect(cut).toBe(0); expect(clip).toBe(0); expect(slowest, 'longest standstill').toBeLessThan(3);
  }, 120000);
  it('bouncy castles throw Tavi up, and swings on the dip can be chained', () => {
    const r = new Rig(dreamLoop, [0, 0, 0]); const w = r.world, s = w.swings.filter((q) => q.p.z > 480 && q.p.z < 620).sort((a, b) => a.p.z - b.p.z);
    r.p.place(new Vector3(s[0].p.x, s[0].p.y - 5, s[0].p.z - 9), new Vector3(0, 2, 17)); r.p.heading = 0; r.cam.snap(r.p, 0);
    let grabs = 0; for (let i = 0; i < 6; i++) { r.go(1.6, { y: 1, tail: true }, (q) => q.p.mode === 'swing' && q.p.vel.y > 2.5 && q.p.pos.z > q.p.swing!.p.z + 1.5); r.go(0.18, { y: 1 }); }
    grabs = r.log.filter((e) => e.type === 'grab').length; expect(grabs).toBeGreaterThan(2);
  });
});

describe('the garden and the spiral', () => {
  it('the slide carries Tavi all the way down at speed', () => {
    const r = new Rig(dreamLoop, [HELTER.R, HELTER.p[1] + 2, 2]); r.p.vel.set(0, 0, 8); r.p.heading = 0; r.cam.snap(r.p, 0);
    let top = 0, on = 0, n = 0; const t0 = r.time;
    while (r.p.pos.y > 962 && r.time - t0 < 90) r.go(0.1, guide(r.world, r.p, r.cam.yaw), (q) => { n++; top = Math.max(top, q.p.speed); if (q.p.mode === 'ski' || q.p.grounded) on++; });
    const d = Math.abs(Math.hypot(r.p.pos.x, r.p.pos.z) - HELTER.R); console.log('slide', (r.time - t0).toFixed(0) + 's', 'top', top.toFixed(0), 'on', (on / n).toFixed(2));
    expect(r.time - t0).toBeLessThan(70); expect(top).toBeGreaterThan(22); expect(on / n).toBeGreaterThan(0.8); expect(d).toBeLessThan(HELTER.w + 1);
  });
  it('mushroom caps throw Tavi up', () => {
    const r = new Rig(dreamLoop); const cap = r.world.colliders.filter((c) => c.dream === 3 && c.mat.bounce === 1)[4], x = (cap.min[0] + cap.max[0]) / 2, z = (cap.min[2] + cap.max[2]) / 2;
    r.p.place(new Vector3(x, cap.max[1] + 14, z)); r.go(4); expect(r.saw('bounce')).toBe(true);
  });
  it('hanging drops can be swum into and burst out of', () => {
    const r = new Rig(dreamLoop); const l = r.world.liquids.filter((q) => q.dream === 3)[3]; r.p.place(new Vector3(l.p[0], l.p[1] + l.r + 6, l.p[2]));
    r.go(6, {}, (q) => q.saw('enter')); expect(r.saw('enter')).toBe(true); expect(r.go(8, { y: 1, jump: true }, (q) => q.saw('breach'))).toBe(true);
  });
  it('steam lifts a gliding Tavi from the fields to cake height', () => {
    const r = new Rig(dreamLoop, [-59, 930, 81]); expect(r.go(45, { jump: true }, (q) => q.p.pos.y > 1300)).toBe(true);
  });
  it('the pixel sea can be run on, dived into, floated out of and swum right through', () => {
    const r = new Rig(dreamLoop, [0, 2968, 0]); let low = 1e9, wet = 0; r.go(1.5); r.go(5, { y: 1 }, (q) => { low = Math.min(low, q.p.pos.y); if (q.p.inSolid) wet++; });
    expect(wet).toBe(0); expect(low).toBeGreaterThan(2955);
    r.p.place(new Vector3(0, 2972, 0)); expect(r.go(4, { dive: true }, (q) => q.p.inSolid && q.p.pos.y < 2945)).toBe(true);
    expect(r.go(6, {}, (q) => !q.p.inSolid && q.p.pos.y > 2957)).toBe(true);
    r.p.place(new Vector3(0, 2972, 0)); expect(r.go(14, { dive: true }, (q) => q.p.pos.y < 2900)).toBe(true);
  });
  it('flower hearts and library puffs bounce', () => {
    for (const [d, y] of [[8, 14], [6, 12]]) {
      const r = new Rig(dreamLoop), c = r.world.colliders.filter((q) => q.dream === d && q.mat.bounce === 1 && q.max[0] - q.min[0] > 7)[3];
      r.p.place(new Vector3((c.min[0] + c.max[0]) / 2, c.max[1] + y, (c.min[2] + c.max[2]) / 2)); r.go(4); expect(r.saw('bounce'), `dream ${d}`).toBe(true);
    }
  });
  it('small moons can be hopped between with a plain jump', () => {
    const r = new Rig(dreamLoop, [-31, 4452, -14]); r.go(1.5); const w = r.world, near = () => w.planets.indexOf(w.nearestPlanet(w.truth(r.p.pos))[0]!), from = near(), to = new Vector3();
    r.go(14, {}, undefined); let hop = false;
    for (let i = 0; i < 140 && !hop; i++) { w.local(new Vector3(-49, 4452, -29), to); const a = Math.atan2(to.x - r.p.pos.x, to.z - r.p.pos.z) - r.cam.yaw; r.go(0.1, { x: -Math.sin(a), y: Math.cos(a), jump: i % 14 > 2 && i % 14 < 9 }); hop = near() !== from && r.p.grounded; }
    expect(from).toBe(7); expect(hop).toBe(true);
  });
  it('every place the menu offers is open air inside its own dream', () => {
    const w = new World(dreamLoop); dreamLoop.recipes.forEach((q, i) => { const p = new Vector3(...q.arrive); expect(w.dreamAt(p)).toBe(i === 1 ? 0 : i); expect(w.sampleV(p)).toBeGreaterThan(2); });
  });
});
