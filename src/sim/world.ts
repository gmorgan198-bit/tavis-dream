import { Quaternion, Vector3 } from 'three';
import { waveAt } from './waves';
import type { DreamRecipe, Feature, Loop, SurfaceMaterial, V3 } from '../dreams/recipe';
import { clamp, smooth } from '../core/math';
import { ROCK_BOTTOM } from '../dreams/places';
import { blobSdf, crystalSdf, helixSdf, isleSdf, partBounds, terrainHeight, type HeightFn, type Sdf } from './sdf';
import { Euler, Matrix4 } from 'three';

export interface Collider {
  sdf: Sdf; min: V3; max: V3; mat: SurfaceMaterial; dream: number;
  feature: Feature; height?: HeightFn; active: boolean;
}
export interface Updraught { p: V3; r: number; h: number; lift: number; always: boolean; dream: number }
export interface Swing { p: Vector3; arm?: V3; dream: number }
/** Where a small world pulls Tavi's feet. */
export interface Planet { p: Vector3; r: number; axis?: Vector3; tube: number; dream: number; sea?: boolean }
export interface Lane { a: Vector3; b: Vector3; dir: Vector3; len: number; r: number; speed: number; dream: number }
export interface Liquid { p: V3; r: number; dream: number }
/** Ground that Tavi has turned bouncy. */
export interface Patch { p: Vector3; r: number; age: number; life: number }

export const PATCH_RADIUS = 11;
const E = 0.06;
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _e = new Vector3(), _u = new Vector3(), _q = new Quaternion(), _r = new Quaternion();

export class World {
  colliders: Collider[] = [];
  updraughts: Updraught[] = [];
  swings: Swing[] = [];
  liquids: Liquid[] = [];
  patches: Patch[] = [];
  planets: Planet[] = [];
  lanes: Lane[] = [];
  /** Clock for moving water. */
  time = 0;
  /**
   * Round worlds. Movement always happens with up = +y, so instead of tipping Tavi over, the whole planet scene is
   * turned beneath the feet. `q` and `o` take a point from that turned space to where it was built.
   * Off, and costing nothing, in every flat dream.
   */
  frame = { on: false, q: new Quaternion(), o: new Vector3(), home: null as Planet | null, settling: false };
  /** Other points to carry along when the scene turns, such as ripples. */
  anchors: { x: number; y: number; z: number }[] = [];
  edges: { outside(x: number, z: number): number; top(x: number, z: number): number; floor: number; cx(x: number): number; cz(z: number): number }[] = [];
  /** Material of the surface found by the last `sample`. */
  hitMat!: SurfaceMaterial;
  hit: Collider | null = null;

  constructor(readonly loop: Loop) {
    loop.recipes.forEach((r, i) => r.features.forEach((f) => this.add(r, i, f)));
  }

  private add(r: DreamRecipe, dream: number, f: Feature) {
    const mat = 'mat' in f ? r.materials[f.mat] : undefined;
    if ('mat' in f && !mat) throw new Error(`${r.id}: unknown material "${f.mat}"`);
    const push = (sdf: Sdf, min: V3, max: V3, height?: HeightFn) =>
      this.colliders.push({ sdf, min, max, mat: mat!, dream, feature: f, height, active: true });
    switch (f.kind) {
      case 'terrain': {
        const h = terrainHeight(f.shape), s = f.shape;
        const zero = () => 0;
        // Stepping off an isle is just the quick way to the next dream, so it has no wind at its edge.
        if (s.form === 'isle') { push(isleSdf(s), [-s.outer, s.y - s.depth * 1.4 - 5, -s.outer], [s.outer, s.y + s.hills * 1.6 + s.bowl + 4, s.outer], h); break; }
        if (s.form === 'crater') this.edges.push({ outside: (x, z) => Math.hypot(x, z) - s.outer, top: () => s.floor, floor: ROCK_BOTTOM, cx: zero, cz: zero });
        else if (s.form === 'slope') this.edges.push({
          outside: (x, z) => Math.max(Math.abs(x) - s.width, -70 - z, z - s.length), floor: -1e6,
          top: (x, z) => h(clamp(x, -s.width, s.width), clamp(z, -70, s.length)), cx: zero, cz: (z) => clamp(z, 0, s.length - 60),
        });
        else this.edges.push({ outside: (x, z) => Math.max(Math.abs(x), Math.abs(z)) - s.size, top: zero, floor: -1e6, cx: zero, cz: zero });
        const surf: Sdf = (x, y, z) => {
          const h0 = h(x, z), e = 0.3;
          const gx = (h(x + e, z) - h0) / e, gz = (h(x, z + e) - h0) / e;
          return (y - h0) / Math.sqrt(1 + gx * gx + gz * gz);
        };
        if (s.form === 'plain') push(surf, [-s.size, -80, -s.size], [s.size, 6, s.size], h);
        else if (s.form === 'crater') {
          const [cx, cy, cz] = s.carve.p, cr = s.carve.r;
          push((x, y, z) => Math.max(surf(x, y, z), cr - Math.hypot(x - cx, y - cy, z - cz), ROCK_BOTTOM - y, Math.hypot(x, z) - s.outer),
            [-s.outer, ROCK_BOTTOM, -s.outer], [s.outer, s.rimHeight + 10, s.outer], h);
        } else {
          push(surf, [-s.width, s.y - s.drop - 90, -70], [s.width, s.y + 110, s.length], h);
        }
        break;
      }
      case 'blob': {
        const bs = f.parts.map(partBounds);
        const min = [0, 1, 2].map((k) => Math.min(...bs.map((b) => b[0][k])) - f.blend * 0.3) as V3;
        const max = [0, 1, 2].map((k) => Math.max(...bs.map((b) => b[1][k])) + f.blend * 0.3) as V3;
        push(blobSdf(f.parts, f.blend), min, max);
        break;
      }
      case 'box': {
        const m = new Matrix4().makeRotationFromEuler(new Euler(...f.rot)).transpose().elements;
        const [hx, hy, hz] = [f.size[0] / 2, f.size[1] / 2, f.size[2] / 2], [px, py, pz] = f.p;
        const R = Math.hypot(hx, hy, hz);
        push((x, y, z) => {
          x -= px; y -= py; z -= pz;
          const qx = Math.abs(m[0] * x + m[4] * y + m[8] * z) - hx;
          const qy = Math.abs(m[1] * x + m[5] * y + m[9] * z) - hy;
          const qz = Math.abs(m[2] * x + m[6] * y + m[10] * z) - hz;
          return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
        }, [px - R, py - R, pz - R], [px + R, py + R, pz + R]);
        break;
      }
      case 'crystal': {
        const R = Math.max(f.len, f.r);
        push(crystalSdf(f.p, f.axis, f.r, f.len), [f.p[0] - R, f.p[1] - R, f.p[2] - R], [f.p[0] + R, f.p[1] + R, f.p[2] + R]);
        break;
      }
      case 'tube': {
        const { R, r: tr, y, wave, waves } = f;
        push((x, py, z) => {
          const a = Math.atan2(z, x), cy = y + Math.sin(a * waves) * wave;
          return Math.hypot(Math.hypot(x, z) - R, py - cy) * 0.93 - tr * 0.93;
        }, [-R - tr, y - wave - tr, -R - tr], [R + tr, y + wave + tr, R + tr]);
        break;
      }
      case 'slide': {
        const o = f.R + f.w; push(helixSdf(f), [f.p[0] - o, f.p[1] - f.pitch * f.turns - 4, f.p[2] - o], [f.p[0] + o, f.p[1] + 10, f.p[2] + o]);
        break;
      }
      case 'planet': {
        const P: Planet = { p: new Vector3(...f.p), r: f.r, axis: f.ring && new Vector3(...f.ring).normalize(), tube: f.tube ?? 0, dream, sea: f.sea }, o = f.r + P.tube;
        this.planets.push(P);
        if (f.sea) this.liquids.push({ p: f.p, r: f.r, dream });
        else push((x, y, z) => this.height(P, x, y, z), [f.p[0] - o, f.p[1] - o, f.p[2] - o], [f.p[0] + o, f.p[1] + o, f.p[2] + o]);
        break;
      }
      case 'lane': {
        const a = new Vector3(...f.a), b = new Vector3(...f.b), dir = b.clone().sub(a), len = dir.length();
        this.lanes.push({ a, b, dir: dir.divideScalar(len), len, r: f.r, speed: f.speed, dream }); break;
      }
      case 'sea':
        push((x, y, z) => Math.max((y - f.y - waveAt(x, z, this.time)) * 0.96, f.y - f.depth - y, Math.abs(x) - f.half, Math.abs(z) - f.half),
          [-f.half, f.y - f.depth, -f.half], [f.half, f.y + 4, f.half]);
        break;
      case 'sprite': {
        const c = f.cell, W = f.art[0].length, H = f.art.length, cs = Math.cos(f.yaw), sn = Math.sin(f.yaw), runs: [number, number, number, number][] = [];
        f.art.forEach((row, j) => { for (let i = 0; i < W;) { if (row[i] === '.') { i++; continue; } let e = i; while (e < W && row[e] !== '.') e++; runs.push([((i + e) / 2 - W / 2) * c, (H - j - 0.5) * c, ((e - i) / 2) * c, c / 2]); i = e; } });
        const R = Math.hypot(W / 2, 0.5) * c;
        push((x, y, z) => {
          x -= f.p[0]; y -= f.p[1]; z -= f.p[2]; const u = x * cs - z * sn, dz = Math.abs(x * sn + z * cs) - c / 2; let best = 1e9;
          for (const r of runs) { const dx = Math.abs(u - r[0]) - r[2], dy = Math.abs(y - r[1]) - r[3], d = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0); if (d < best) best = d; }
          return best;
        }, [f.p[0] - R, f.p[1], f.p[2] - R], [f.p[0] + R, f.p[1] + H * c, f.p[2] + R]);
        break;
      }
      case 'blossom': {
        const [x, y, z] = f.p, h = f.r * 0.34;
        push(blobSdf([{ t: 'ball', p: [x, y, z], r: [h, h * 0.62, h] }], 1), [x - h, y - h, z - h], [x + h, y + h, z + h]); break;
      }
      case 'bubble':
        push((x, y, z) => Math.hypot(x - f.p[0], y - f.p[1], z - f.p[2]) - f.r,
          [f.p[0] - f.r, f.p[1] - f.r, f.p[2] - f.r], [f.p[0] + f.r, f.p[1] + f.r, f.p[2] + f.r]);
        this.colliders[this.colliders.length - 1].mat = r.materials.bubble;
        break;
      case 'liquid': this.liquids.push({ p: f.p, r: f.r, dream }); break;
      case 'updraught': this.updraughts.push({ p: f.p, r: f.r, h: f.h, lift: f.lift, always: !!f.always, dream }); break;
      case 'swing': this.swings.push({ p: new Vector3(...f.p), arm: f.arm, dream }); break;
    }
  }

  /** Signed distance to the nearest solid, capped at `max` for speed. Sets `hitMat`. */
  sample(x: number, y: number, z: number, max = 40): number {
    if (!this.frame.on) return this.raw(x, y, z, max);
    const v = this.truth(_a.set(x, y, z), _a); return this.raw(v.x, v.y, v.z, max);
  }
  /** From the space Tavi moves in to where the scene was built. The same thing outside round worlds. */
  truth(p: Vector3, out = new Vector3()) { out.copy(p); return this.frame.on ? out.applyQuaternion(this.frame.q).add(this.frame.o) : out; }
  /** The other way. */
  local(p: Vector3, out = new Vector3()) { out.copy(p); return this.frame.on ? out.sub(this.frame.o).applyQuaternion(_q.copy(this.frame.q).conjugate()) : out; }
  /** Distance above a planet's surface. */
  private height(P: Planet, x: number, y: number, z: number) {
    const dx = x - P.p.x, dy = y - P.p.y, dz = z - P.p.z;
    if (!P.axis) return Math.hypot(dx, dy, dz) - P.r;
    const h = dx * P.axis.x + dy * P.axis.y + dz * P.axis.z; return Math.hypot(Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - h * h)) - P.r, h) - P.tube;
  }
  nearestPlanet(t: Vector3): [Planet | null, number] {
    let best: Planet | null = null, d = 1e9;
    for (const P of this.planets) { const h = this.height(P, t.x, t.y, t.z); if (h < d) { d = h; best = P; } }
    return [best, d];
  }
  /**
   * Turns the scene about Tavi so that the nearest planet's ground is straight down. Velocity is carried round while
   * changing planets, and left alone while running, which is what makes a lap of a planet feel like flat ground.
   */
  align(p: Vector3, v: Vector3, dt: number, grounded: boolean) {
    const f = this.frame, t = this.truth(p, _b), [P, d] = this.nearestPlanet(t), home = P && d < 70 ? P : null;
    if (home !== f.home) { f.home = home; f.settling = true; }
    // Under water there is no telling which way is down, so the scene holds still until Tavi leaps out.
    if (home?.sea && d < -1.5) { f.settling = true; return; }
    if (!home) _u.set(0, 1, 0);
    else {
      _u.copy(t).sub(home.p);
      if (home.axis) { const h = _u.dot(home.axis); _c.copy(_u).addScaledVector(home.axis, -h); if (_c.lengthSq() < 1e-6) _c.set(1, 0, 0); _u.addScaledVector(_c.setLength(home.r), -1); }
      if (_u.lengthSq() < 1e-6) return; _u.normalize();
    }
    _u.applyQuaternion(_q.copy(f.q).conjugate());
    const err = Math.acos(clamp(_u.y, -1, 1));
    if (err < 0.04) f.settling = false;
    if (err < 1e-5) return;
    const turn = Math.min(err, Math.min(err * (grounded ? 30 : 5), f.settling ? 2.7 : 7) * dt);
    _c.set(-_u.z, 0, _u.x); if (_c.lengthSq() < 1e-8) _c.set(1, 0, 0);
    _r.setFromAxisAngle(_c.normalize(), turn);
    for (const a of [...this.anchors, ...this.patches.map((q) => q.p)]) { _a.set(a.x, a.y, a.z).sub(p).applyQuaternion(_r).add(p); a.x = _a.x; a.y = _a.y; a.z = _a.z; }
    if (f.settling && !grounded) v.applyQuaternion(_r);
    _b.copy(t);
    f.q.multiply(_r.conjugate()).normalize();
    f.o.copy(_b).sub(_a.copy(p).applyQuaternion(f.q));
  }
  startFrame() { const f = this.frame; f.on = true; f.q.identity(); f.o.set(0, 0, 0); f.home = null; f.settling = false; }
  isRound(dream: number) { return this.planets.some((q) => q.dream === dream); }

  /** Distance in the space the scene was built in. */
  raw(x: number, y: number, z: number, max = 40): number {
    let best = max;
    this.hit = null;
    for (const c of this.near(x, y, z)) {
      const dx = Math.max(c.min[0] - x, 0, x - c.max[0]);
      const dy = Math.max(c.min[1] - y, 0, y - c.max[1]);
      const dz = Math.max(c.min[2] - z, 0, z - c.max[2]);
      const bound = dx * dx + dy * dy + dz * dz;
      if (bound > 0 && (best <= 0 || bound >= best * best)) continue;
      const cut = Math.sqrt(bound);
      // Outside a terrain's footprint there is no ground, only its cut edge.
      let d = c.sdf(x, y, z);
      if (c.height && cut > 0) d = Math.max(d, cut);
      if (d < best) { best = d; this.hit = c; }
    }
    if (this.hit) this.hitMat = this.hit.mat;
    return best;
  }
  /** Colliders that could be within 40 m, looked up by 32 m cell and remembered. */
  private near(x: number, y: number, z: number): Collider[] {
    const i = Math.floor(x / 32), j = Math.floor(y / 32), k = Math.floor(z / 32);
    if (i === this.ci && j === this.cj && k === this.ck) return this.cell;
    this.ci = i; this.cj = j; this.ck = k;
    const key = (i + 512) * 1048576 + (j + 512) * 1024 + (k + 512);
    let l = this.cells.get(key);
    if (!l) {
      const a = [i * 32 - 41, j * 32 - 41, k * 32 - 41], b = [i * 32 + 73, j * 32 + 73, k * 32 + 73];
      l = this.colliders.filter((c) => [0, 1, 2].every((q) => c.max[q] >= a[q] && c.min[q] <= b[q]));
      this.cells.set(key, l);
    }
    return (this.cell = l);
  }
  private cells = new Map<number, Collider[]>(); private cell: Collider[] = []; private ci = NaN; private cj = NaN; private ck = NaN;
  sampleV(p: Vector3, max?: number) { return this.sample(p.x, p.y, p.z, max); }

  normal(p: Vector3, out: Vector3, e = E): Vector3 {
    const { x, y, z } = p;
    const a = this.sample(x + e, y - e, z - e), b = this.sample(x - e, y - e, z + e);
    const c = this.sample(x - e, y + e, z - e), d = this.sample(x + e, y + e, z + e);
    out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
    return out.lengthSq() < 1e-12 ? out.set(0, 1, 0) : out.normalize();
  }

  inLiquid(p: Vector3, dream = -1): boolean {
    return this.wet(this.truth(p, _d), dream);
  }
  private wet(p: Vector3, dream: number) {
    for (const l of this.liquids) if ((dream < 0 || l.dream === dream) && (p.x - l.p[0]) ** 2 + (p.y - l.p[1]) ** 2 + (p.z - l.p[2]) ** 2 < l.r * l.r) return true;
    return false;
  }

  /** Upward wind at a point: [speed Tavi settles at while gliding, whether it lifts regardless]. */
  lift(p: Vector3): { lift: number; always: boolean; pullX: number; pullZ: number } {
    const o = this._lift;
    o.lift = 0; o.always = false; o.pullX = o.pullZ = 0;
    if (this.frame.on) {
      const t = this.truth(p, _d);
      for (const l of this.lanes) {
        const s = _c.copy(t).sub(l.a).dot(l.dir); if (s < -3 || s > l.len) continue;
        _u.copy(l.a).addScaledVector(l.dir, s).sub(t); if (_u.length() > l.r) continue;
        _u.multiplyScalar(1.2).addScaledVector(l.dir, l.speed).applyQuaternion(_q.copy(this.frame.q).conjugate());
        if (_u.y > 0) { o.lift = _u.y; o.always = true; o.pullX = _u.x; o.pullZ = _u.z; } return o;
      }
      return o;
    }
    for (const u of this.updraughts) {
      const dx = p.x - u.p[0], dz = p.z - u.p[2], h = p.y - u.p[1];
      if (h < 0 || h > u.h) continue;
      const r = Math.hypot(dx, dz);
      if (r > u.r) continue;
      const k = (1 - smooth(u.r * 0.7, u.r, r)) * (1 - smooth(u.h * 0.8, u.h, h));
      if (u.lift * k > o.lift) {
        o.lift = u.lift * k; o.always = u.always;
        const w = u.always ? 0.35 : 1.2 / Math.max(u.r, 1);
        o.pullX = -dx * w; o.pullZ = -dz * w;
      }
    }
    // Falling off the edge of a landscape: a soft wind lifts Tavi and carries them home.
    for (const e of this.edges) {
      const out = e.outside(p.x, p.z);
      if (out < 0 || p.y < e.floor || p.y > e.top(p.x, p.z) + 18) continue;
      if (o.lift < 26) { o.lift = 26; o.always = true; }
      const l = Math.hypot(p.x - e.cx(p.x), p.z - e.cz(p.z)) || 1, k = (18 + out * 0.8) / l;
      o.pullX = -(p.x - e.cx(p.x)) * k; o.pullZ = -(p.z - e.cz(p.z)) * k;
    }
    return o;
  }
  private _lift = { lift: 0, always: false, pullX: 0, pullZ: 0 };

  nearestSwing(p: Vector3, dir: Vector3, reach: number): Swing | null {
    if (this.frame.on) return null;
    let best: Swing | null = null, score = reach * reach * 1.6;
    for (const s of this.swings) {
      const dx = s.p.x - p.x, dy = s.p.y - p.y, dz = s.p.z - p.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > reach * reach || dy < -2.5) continue;
      const ahead = (dx * dir.x + dz * dir.z) / (Math.sqrt(d2) * (Math.hypot(dir.x, dir.z) || 1) + 1e-5);
      const k = d2 * (1 - 0.6 * ahead);
      if (k < score) { score = k; best = s; }
    }
    return best;
  }

  addPatch(p: Vector3) {
    for (const q of this.patches) if (q.p.distanceTo(p) < PATCH_RADIUS * 0.4) { q.age = Math.min(q.age, 0.35); return false; }
    if (this.patches.length >= 4) this.patches.shift();
    this.patches.push({ p: p.clone(), r: PATCH_RADIUS, age: 0, life: 14 });
    return true;
  }
  /** Strength of player-made bounciness here, 0 to 1. */
  bouncyAt(p: Vector3) {
    let b = 0;
    for (const q of this.patches) {
      const grow = smooth(0, 0.35, q.age) * (1 - smooth(q.life - 2, q.life, q.age));
      if (p.distanceTo(q.p) < q.r * grow) b = Math.max(b, grow);
    }
    return b;
  }
  tick(dt: number) {
    this.time += dt;
    for (const q of this.patches) q.age += dt;
    if (this.patches.length && this.patches[0].age > this.patches[0].life) this.patches.shift();
  }

  /** Which dream owns this point. */
  dreamAt(p: Vector3): number {
    p = this.truth(p, _e);
    const rs = this.loop.recipes;
    for (let i = 0; i < rs.length; i++) if (p.y >= rs[i].band[0] && p.y < rs[i].band[1]) {
      // The eye and the volcano share a boundary shaped like an eyeball, not a flat plane.
      if (i === 0 && this.wet(p, 1)) return 1;
      return i;
    }
    return p.y > 0 ? 0 : 2;
  }
  cloudOver(p: Vector3) { return this.cloudAt(this.truth(p, _e).y); }
  cloudAt(y: number) {
    let c = 0;
    for (const b of this.loop.clouds) {
      const e = Math.min(40, (b.y1 - b.y0) * 0.35);
      c = Math.max(c, b.strength * smooth(b.y0, b.y0 + e, y) * (1 - smooth(b.y1 - e, b.y1, y)));
    }
    return clamp(c, 0, 1);
  }
}
