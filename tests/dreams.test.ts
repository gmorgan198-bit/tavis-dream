import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { dreamLoop } from '../src/dreams/index';
import { nurseryLoop } from '../src/dreams/nursery';
import { World } from '../src/sim/world';
import { geometryFor } from '../src/gfx/build';
import { Rig } from './helpers';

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
