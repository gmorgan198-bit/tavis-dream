import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { buildBody, joints } from '../src/tavi/body';
import { SIZE, Tavi } from '../src/tavi/tavi';
import { nurseryLoop } from '../src/dreams/nursery';
import { Rig, DT } from './helpers';

describe('Tavi', () => {
  const g = buildBody(0.02);
  it('is one closed, connected surface', () => {
    const n = g.attributes.position.count, parent = Array.from({ length: n }, (_, i) => i);
    const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
    const idx = g.index!.array, edges = new Map<string, number>();
    for (let i = 0; i < idx.length; i += 3) for (let e = 0; e < 3; e++) {
      const a = idx[i + e], b = idx[i + ((e + 1) % 3)]; parent[find(a)] = find(b);
      const k = a < b ? `${a},${b}` : `${b},${a}`; edges.set(k, (edges.get(k) ?? 0) + 1);
    }
    expect(new Set(parent.map((_, i) => find(i))).size).toBe(1);
    expect([...edges.values()].filter((v) => v % 2).length).toBe(0);
  });
  it('has normalised weights and a full nose-to-tail coordinate', () => {
    const w = g.attributes.skinWeight.array, s = g.attributes.along.array as Float32Array;
    for (let i = 0; i < w.length; i += 4) expect(w[i] + w[i + 1] + w[i + 2] + w[i + 3]).toBeCloseTo(1, 4);
    expect(Math.min(...s)).toBeLessThan(0.05); expect(Math.max(...s)).toBeGreaterThan(0.95);
  });
  it('never tears or explodes through two minutes of random moves', () => {
    const t = new Tavi(0.03), r = new Rig(nurseryLoop); let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let worst = 0, feet = 0;
    for (let i = 0; i < 160; i++) {
      const a = rnd() * 6.28;
      r.go(0.75, { x: Math.cos(a), y: Math.sin(a), jump: rnd() < 0.4, dive: rnd() < 0.2, tail: rnd() < 0.2, curl: rnd() < 0.15 }, (q) => {
        t.update(DT, q.p, q.p.pos);
        for (let j = 0; j < joints.length; j++) {
          const p = t.P[j], far = p.distanceTo(q.p.pos);
          if (!(far < 1e3)) throw new Error('NaN at ' + joints[j].name);
          if (q.p.mode !== 'swing' && !joints[j].name.startsWith('tail')) worst = Math.max(worst, far);
        }
        if (q.p.mode === 'run' && q.p.modeTime > 0.6 && q.p.normal.y > 0.99) feet = Math.min(feet, t.P[joints.findIndex((k) => k.name === 'footL')].y - (q.p.pos.y - 0.55));
      });
      if (Math.hypot(r.p.pos.x, r.p.pos.z) > 120) { const d = new Vector3().sub(r.p.pos).setY(3); r.p.place(new Vector3(0, 3, 0)); r.cam.snap(r.p); t.reset(); void d; }
    }
    expect(worst).toBeLessThan(2.2 * SIZE);
    expect(feet, 'feet through floor').toBeGreaterThan(-0.12);
  }, 60000);
});
