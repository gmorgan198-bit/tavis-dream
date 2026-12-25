import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { dreamLoop } from '../src/dreams/index';
import { nurseryLoop } from '../src/dreams/nursery';
import { World } from '../src/sim/world';
import { geometryFor } from '../src/gfx/build';
import { slopeMid } from '../src/dreams/places';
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
    while (lap.length < 2 && r.time < 420) {
      const p = r.p.pos, zone = r.world.dreamAt(p);
      // Head for the eye, then the lens, then down the valley.
      const tx = zone === 2 ? slopeMid(p.z + 25) : 0, tz = zone === 2 ? p.z + 25 : 0, a = Math.atan2(tx - p.x, tz - p.z) - r.cam.yaw, near = zone < 2 && Math.hypot(p.x, p.z) < 3;
      r.go(0.1, { x: near ? 0 : -Math.sin(a), y: near ? 0 : Math.cos(a), dive: zone === 1 }, (q) => {
        const d = q.world.dreamAt(q.p.pos); if (visits[visits.length - 1] !== d) visits.push(d);
        const step = q.p.pos.distanceTo(prev);
        if (step > 50) { lap.push(q.time); if (q.world.cloudAt(prev.y) < 0.99 || q.world.cloudAt(q.p.pos.y) < 0.99) cut++; } else if (step > 1.5) cut++;
        if (q.cam.inside && !q.p.inSolid && q.p.sinceSolid > 0.95) clip++;
        still = q.p.speed < 1 ? still + DT : 0; slowest = Math.max(slowest, still);
        prev.copy(q.p.pos); return lap.length === 2;
      });
    }
    const at = `visits ${visits} laps ${lap.map((x) => x.toFixed())} at ${r.p.pos.toArray().map((x) => x.toFixed())} ${r.p.mode}`;
    console.log(at);
    expect(lap.length, at).toBe(2); expect(cut).toBe(0); expect(clip).toBe(0); expect(slowest, 'longest standstill').toBeLessThan(3);
  }, 60000);
  it('bouncy castles throw Tavi up, and swings on the dip can be chained', () => {
    const r = new Rig(dreamLoop, [0, 0, 0]); const w = r.world, s = w.swings.filter((q) => q.p.z > 480 && q.p.z < 620).sort((a, b) => a.p.z - b.p.z);
    r.p.place(new Vector3(s[0].p.x, s[0].p.y - 5, s[0].p.z - 9), new Vector3(0, 2, 17)); r.p.heading = 0; r.cam.snap(r.p, 0);
    let grabs = 0; for (let i = 0; i < 6; i++) { r.go(1.6, { y: 1, tail: true }, (q) => q.p.mode === 'swing' && q.p.vel.y > 2.5 && q.p.pos.z > q.p.swing!.p.z + 1.5); r.go(0.18, { y: 1 }); }
    grabs = r.log.filter((e) => e.type === 'grab').length; expect(grabs).toBeGreaterThan(2);
  });
});
