import { expect, test } from 'vitest';
import { Governor, TIERS } from '../src/core/quality';

/** Pretend phone: each level costs this many milliseconds, shown on a 60 Hz screen. */
const run = (cost: number[], sec: number) => {
  const g = new Governor(); let changes = 0, late = 0;
  for (let t = 0; t < sec;) { const dt = Math.ceil(cost[g.level] / 16.7) * 0.0167; t += dt; if (g.frame(dt)) { changes++; if (t > sec / 2) late++; } }
  return { level: g.level, changes, late };
};
test('a slow phone settles on the lowest level', () => expect(run([14, 20, 30, 40, 50, 60], 120).level).toBe(0));
test('a mid-range phone settles on the heaviest level that holds 60, without flicker', () => {
  const r = run([5, 8, 12, 15, 19, 26], 240); expect(r.level).toBe(3); expect(r.late).toBe(0);
});
test('a fast phone climbs to the top', () => expect(run([2, 3, 4, 5, 6, 7], 120).level).toBe(TIERS.length - 1));
test('a chosen level never moves', () => { const g = new Governor(); g.set('high'); for (let i = 0; i < 1000; i++) g.frame(0.1); expect(g.tier.name).toBe('high'); });
