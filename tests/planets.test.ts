import { expect, it, describe } from 'vitest';
import { nursery } from '../src/dreams/nursery';
import type { DreamRecipe, Loop } from '../src/dreams/recipe';
import { Rig } from './helpers';

const plain = Object.keys(nursery.materials)[0];
const loop = (features: DreamRecipe['features']): Loop => ({ recipes: [{ ...nursery, band: [-1e4, 1e4], gravity: 0.6, features }], start: [0, 25, 0], clouds: [] });
describe('small planets', () => {
  it.each([8, 12, 20, 30])('Tavi runs all the way round a %i m planet and comes back', (r) => {
    const g = new Rig(loop([{ kind: 'planet', mat: plain, p: [0, 0, 0], r }]), [0, r + 3, 0]); g.go(1.5);
    const home = g.world.truth(g.p.pos); let far = 0, back = 99, high = 0, tilt = 0;
    g.go((2 * Math.PI * r) / 11 + 3, { y: 1 }, (q) => { const t = q.world.truth(q.p.pos), d = t.distanceTo(home); far = Math.max(far, d); if (far > r * 1.8) back = Math.min(back, d); high = Math.max(high, t.length() - r); tilt = Math.max(tilt, 1 - q.p.normal.y); });
    expect(far).toBeGreaterThan(r * 1.8); expect(back).toBeLessThan(2.5); expect(high).toBeLessThan(1.6); expect(tilt).toBeLessThan(0.05);
  });
  it('jumping comes back down anywhere on the planet', () => {
    const g = new Rig(loop([{ kind: 'planet', mat: plain, p: [0, 0, 0], r: 18 }]), [0, 21, 0]); g.go(1);
    for (let i = 0; i < 8; i++) { g.go(0.4, { y: 1, jump: true }); g.go(2.2, { y: 1 }); expect(g.world.truth(g.p.pos).length()).toBeLessThan(20); }
  });
  it('runs round the inside of a doughnut', () => {
    const g = new Rig(loop([{ kind: 'planet', mat: plain, p: [0, 0, 0], r: 24, ring: [1, 0, 0], tube: 8 }]), [0, 34, 0]); g.cam.snap(g.p, Math.PI / 2); g.go(1.5); let low = 99, off = 0;
    g.go(9, { y: 1 }, (q) => { const t = q.world.truth(q.p.pos); low = Math.min(low, Math.hypot(t.y, t.z)); off = Math.max(off, q.world.sampleV(q.p.pos)); });
    expect(low).toBeLessThan(17); expect(off).toBeLessThan(2);
  });
  it('a star lane carries Tavi to the next planet, feet first', () => {
    const g = new Rig(loop([{ kind: 'planet', mat: plain, p: [0, 0, 0], r: 15 }, { kind: 'planet', mat: plain, p: [0, 62, 0], r: 15 }, { kind: 'lane', a: [0, 15, 0], b: [0, 44, 0], r: 5, speed: 20 }]), [0, 17, 0]);
    expect(g.go(9, {}, (q) => q.p.grounded && q.world.truth(q.p.pos).y > 40)).toBe(true); expect(g.p.normal.y).toBeGreaterThan(0.95);
  });
});
