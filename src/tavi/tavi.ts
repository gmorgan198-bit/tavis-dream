import { Bone, Color, DoubleSide, FrontSide, Matrix4, Quaternion, ShaderMaterial, Skeleton, SkinnedMesh, Vector3 } from 'three';
import type { DreamRecipe } from '../dreams/recipe';
import type { EventName, Mode } from '../sim/player';
import { clamp, damp, lerp, smooth, UP } from '../core/math';
import { U } from '../gfx/env';
import { Chain } from './chain';
import { buildBody, EAR, EYE, J, joints, TAIL, TRUNK } from './body';
import * as poses from './pose';
import { KEYS, rest, type Pose } from './pose';
import { SKIN_FRAG, SKIN_VERT } from './skin';

/** What the animator needs to know. The game's Player fits, and so does the test room's puppet. */
export interface Motion {
  mode: Mode; modeTime: number; vel: Vector3; normal: Vector3; heading: number; spin: number; roll: number;
  turnRate: number; grounded: boolean; wishMag: number; swing: { p: Vector3 } | null; inSolid: boolean;
}
const STATES = ['idle', 'run', 'rise', 'fall', 'plunge', 'glide', 'dive', 'swim', 'ski', 'ball', 'tuck', 'swing'] as const;
type State = (typeof STATES)[number];
export const SIZE = 1.32;

const m4 = new Matrix4(), a = new Vector3(), b = new Vector3(), c = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
const qa = new Quaternion(), qb = new Quaternion(), qc = new Quaternion();
const AX = new Vector3(1, 0, 0), AY = UP, AZ = new Vector3(0, 0, 1), ONE = new Vector3(1, 1, 1);
const off = joints.map((j) => (j.parent < 0 ? new Vector3(...j.p) : new Vector3(...j.p).sub(new Vector3(...joints[j.parent].p))));
const bindDir = joints.map((j) => new Vector3(...j.end).sub(new Vector3(...j.p)).normalize());

export class Tavi {
  mesh: SkinnedMesh; material: ShaderMaterial;
  P = joints.map(() => new Vector3()); Q = joints.map(() => new Quaternion());
  pose: Pose = { ...rest };
  /** World position of the tail tip and ear tips, for trails. */
  tailTip = new Vector3(); earTips = [new Vector3(), new Vector3()];
  headPos = new Vector3(); faceDir = new Vector3();
  private w = Object.fromEntries(STATES.map((s) => [s, s === 'idle' ? 1 : 0])) as Record<State, number>;
  private bones: Bone[]; private rootQ = new Quaternion(); private rootP = new Vector3();
  private trunk: Chain; private ears: Chain[]; private tail: Chain;
  private phase = 0; private swimPhase = 0; private time = 0; private lean = 0; private accel = 0; private lastSpeed = 0;
  private squash = 0; private squashV = 0; private blinkT = 2; private blink = 0;
  private fidgetT = 4; private fidget = 0; private fidgetKind = 0; private still = 0;
  private reach = 0; private look = new Vector3(); private lookTo = new Vector3(); private lookT = 0; private ballRoll = 0;
  private wave = 2; private prevA = new Vector3(); private vel = new Vector3();
  /** Test room: hold one idle fidget. */
  forceFidget = -1;

  constructor(res?: number) {
    const geo = buildBody(res);
    const u = (h: string) => ({ value: new Color(h) });
    this.material = new ShaderMaterial({
      vertexShader: SKIN_VERT, fragmentShader: SKIN_FRAG, side: FrontSide,
      uniforms: {
        ...U, uA: u('#fff'), uB: u('#fff'), uBelly: u('#fff'), uGlowC: u('#fff'), uA2: u('#fff'), uB2: u('#fff'), uBelly2: u('#fff'), uGlow2: u('#fff'),
        uWave: { value: 2 }, uBlink: { value: 0 }, uOpen: { value: 1 }, uLook: { value: this.look }, uSmile: { value: 0 },
        uEye: { value: new Vector3(EYE.x, EYE.y, EYE.z) }, uEyeR: { value: EYE.r },
      },
    });
    this.bones = joints.map(() => { const b = new Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    const inv = joints.map((j) => new Matrix4().makeTranslation(-j.p[0], -j.p[1], -j.p[2]));
    this.mesh = new SkinnedMesh(geo, this.material);
    this.mesh.bind(new Skeleton(this.bones, inv), new Matrix4());
    this.mesh.frustumCulled = false; this.mesh.castShadow = false;
    const mk = (name: string, n: number) => {
      const j0 = joints[J[name + 0]]; return new Chain(n, new Vector3(...j0.end).distanceTo(new Vector3(...j0.p)), bindDir[J[name + 0]]);
    };
    this.trunk = mk('trunk', TRUNK); this.tail = mk('tail', TAIL); this.ears = [mk('earL', EAR), mk('earR', EAR)];
    Object.assign(this.trunk, { stiff: 900, drag: 24, weight: 1.5, carry: 0.93, wind: 0.35 });
    Object.assign(this.tail, { stiff: 620, drag: 15, weight: 1.2, carry: 0.88, wind: 0.8 });
    for (const e of this.ears) Object.assign(e, { stiff: 210, drag: 10, weight: 9, carry: 0.9, wind: 1.15 });
  }

  setColours(t: DreamRecipe['tavi'], instant = false) {
    const u = this.material.uniforms;
    if (this.wave < 1.5) { u.uA.value.copy(u.uA2.value); u.uB.value.copy(u.uB2.value); u.uBelly.value.copy(u.uBelly2.value); u.uGlowC.value.copy(u.uGlow2.value); }
    u.uA2.value.set(t.a); u.uB2.value.set(t.b); u.uBelly2.value.set(t.belly); u.uGlow2.value.set(t.glow);
    this.wave = instant ? 1.6 : -0.25;
    if (instant) { u.uA.value.set(t.a); u.uB.value.set(t.b); u.uBelly.value.set(t.belly); u.uGlowC.value.set(t.glow); }
  }
  shift(d: Vector3) { for (const ch of [this.trunk, this.tail, ...this.ears]) ch.shift(d); this.prevA.add(d); }
  reset() { for (const ch of [this.trunk, this.tail, ...this.ears]) ch.reset(); this.rootQ.setFromAxisAngle(UP, 0); }

  react(type: EventName, power: number) {
    const kick = { land: -7, bounce: 8, jump: 6, flap: 4, dive: 4, enter: -3, breach: 6, release: 5, flip: 3, bloom: -5 } as Partial<Record<EventName, number>>;
    this.squashV += (kick[type] ?? 0) * clamp(power, 0.2, 1.3);
    if (type === 'land' && power > 0.7) this.blinkT = 0;
    if (type === 'jump' || type === 'flap') this.blinkT = Math.max(this.blinkT, 0.5);
    this.still = 0;
  }

  private stateFor(m: Motion): State {
    switch (m.mode) {
      case 'run': return m.vel.lengthSq() < 0.6 && m.wishMag < 0.1 ? 'idle' : 'run';
      case 'air': return m.spin > 0.35 ? 'tuck' : m.vel.y > 1 ? 'rise' : m.vel.y < -17 ? 'plunge' : 'fall';
      default: return m.mode;
    }
  }

  update(dt: number, m: Motion, at: Vector3, eye?: Vector3) {
    dt = clamp(dt, 1e-4, 0.1);
    this.time += dt;
    const t = this.time, speed = m.vel.length(), st = this.stateFor(m);
    this.vel.copy(m.vel);
    // --- blend weights
    let sum = 0;
    for (const s of STATES) {
      const fast = st === 'ball' || st === 'tuck' || st === 'dive' ? 15 : st === 'glide' ? 9 : st === 'idle' ? 9 : 12;
      sum += this.w[s] = damp(this.w[s], s === st ? 1 : 0, fast, dt);
    }
    // --- clocks
    const flat = Math.hypot(m.vel.x, m.vel.z);
    this.phase += (Math.max(speed, 0.8) / lerp(1.0, 3.7, smooth(1, 15, speed))) * dt * (this.w.run > 0.05 ? 1 : 0);
    this.swimPhase += (3.2 + speed * 0.36) * dt;
    this.accel = damp(this.accel, clamp((speed - this.lastSpeed) / dt / 40, -1, 1), 8, dt); this.lastSpeed = speed;
    this.lean = damp(this.lean, clamp(m.turnRate * (0.12 + flat * 0.014), -1, 1), 7, dt);
    this.still = st === 'idle' ? this.still + dt : 0;
    if (this.forceFidget >= 0) { this.fidgetKind = this.forceFidget; this.fidget = damp(this.fidget, 1, 6, dt); }
    else {
      this.fidgetT -= st === 'idle' ? dt : 0;
      if (this.fidgetT < -2.1) { this.fidgetT = 4 + Math.random() * 5; this.fidgetKind = (this.fidgetKind + 1 + Math.floor(Math.random() * 2)) % 3; }
      this.fidget = damp(this.fidget, this.fidgetT < 0 && this.fidgetT > -1.7 ? 1 : 0, 6, dt);
    }
    // --- mix poses
    const p = this.pose, lean = this.lean;
    for (const k of KEYS) p[k] = 0;
    const add = (s: State, q: Partial<Pose>) => { const w = this.w[s] / sum; for (const k of KEYS) p[k] += (q[k] ?? rest[k]) * w; };
    for (const s of STATES) {
      if (this.w[s] < 0.002) { continue; }
      if (s === 'idle') add(s, poses.idle(t, this.fidget, this.fidgetKind));
      else if (s === 'run') add(s, poses.run(this.phase, speed, this.accel));
      else if (s === 'rise') add(s, poses.rise(t));
      else if (s === 'fall') add(s, poses.fall(t, -m.vel.y));
      else if (s === 'plunge') add(s, poses.plunge(t));
      else if (s === 'glide') add(s, poses.glide(t, clamp(m.turnRate, -1.5, 1.5)));
      else if (s === 'dive') add(s, poses.dive());
      else if (s === 'swim') add(s, poses.swim(this.swimPhase, speed));
      else if (s === 'ski') add(s, poses.ski(t, lean, speed, clamp(m.wishMag * (1 - Math.abs(lean)), 0, 1)));
      else if (s === 'ball') add(s, poses.ball());
      else if (s === 'tuck') add(s, poses.tuck());
      else add(s, poses.swing(t, clamp(m.vel.y / 9, -1, 1)));
    }
    for (const k of KEYS) { let miss = 0; for (const s of STATES) if (this.w[s] < 0.002) miss += this.w[s]; if (miss) p[k] += (rest[k] * miss) / sum; }

    // --- body orientation
    const face = a.set(Math.sin(m.heading), 0, Math.cos(m.heading));
    if (st === 'dive' || st === 'swim' || st === 'glide' || st === 'plunge') {
      // Long axis along travel, belly down.
      Y.copy(m.vel); if (speed < 1.5) Y.addScaledVector(face, 2);
      if (st === 'glide') { Y.normalize().lerp(b.copy(face).multiplyScalar(0.9).addScaledVector(UP, 0.42), 0.75); }
      if (st === 'plunge') { Y.copy(face).multiplyScalar(0.95).addScaledVector(UP, -0.3); }
      Y.normalize();
      Z.copy(UP).negate(); if (Math.abs(Y.y) > 0.92) Z.lerp(face, smooth(0.92, 1, Math.abs(Y.y)) * (Y.y > 0 ? -1 : 1));
      Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    } else if (st === 'swing' && m.swing) {
      Y.subVectors(m.swing.p, at).normalize().multiplyScalar(0.55).addScaledVector(face, 0.75).normalize();
      Z.copy(face).addScaledVector(UP, -1.2); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    } else {
      Y.copy(UP).lerp(m.normal, m.grounded ? (st === 'ski' ? 0.92 : 0.45) : 0).normalize();
      Z.copy(face).addScaledVector(Y, -face.dot(Y)).normalize();
    }
    X.crossVectors(Y, Z);
    qa.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
    // Lean into turns.
    const roll = st === 'run' ? -lean * 0.42 : st === 'ski' ? -lean * 0.75 : 0;
    if (roll) qa.multiply(qb.setFromAxisAngle(AZ, roll));
    if (st === 'glide' || st === 'swim' || st === 'dive') qa.multiply(qb.setFromAxisAngle(AY, lean * 0.95));
    this.rootQ.slerp(qa, 1 - Math.exp(-(st === 'ball' ? 14 : 11) * dt));
    const q = qc.copy(this.rootQ);
    if (m.spin > 0) q.multiply(qb.setFromAxisAngle(m.mode === 'swim' ? AY : AX, -m.spin));
    this.ballRoll = m.mode === 'ball' ? m.roll : this.ballRoll;
    const bw = this.w.ball / sum;
    if (bw > 0.02) {
      // Unwind to the nearest whole turn as Tavi uncurls.
      const r = this.ballRoll, whole = Math.round(r / (2 * Math.PI)) * 2 * Math.PI;
      q.multiply(qb.setFromAxisAngle(AX, lerp(whole, r, smooth(0, 0.85, bw))));
    }
    const S = SIZE;
    this.rootP.copy(at).sub(b.set(0, p.mid * S, 0).applyQuaternion(q));

    // --- torso, forward
    const P = this.P, Q = this.Q;
    const eul = (x: number, y: number, z: number) => { qa.setFromAxisAngle(AY, y).multiply(qb.setFromAxisAngle(AX, x)); return qa.multiply(qb.setFromAxisAngle(AZ, z)); };
    P[J.hips].copy(off[J.hips]).add(b.set(p.hx, p.hy, p.hz)).multiplyScalar(S).applyQuaternion(q).add(this.rootP);
    Q[J.hips].copy(q).multiply(eul(p.hipP, p.hipY, p.hipR));
    const child = (n: string) => { const i = J[n], k = joints[i].parent; P[i].copy(off[i]).multiplyScalar(S).applyQuaternion(Q[k]).add(P[k]); return i; };
    let i = child('spine'); Q[i].copy(Q[J.hips]).multiply(eul(p.spP, p.spY * 0.5, p.spR));
    i = child('chest'); Q[i].copy(Q[J.spine]).multiply(eul(p.spP, p.spY * 0.5, p.spR));
    i = child('neck'); Q[i].copy(Q[J.chest]).multiply(eul(p.hdP * 0.45, p.hdY * 0.4, p.hdR * 0.4));
    i = child('head'); Q[i].copy(Q[J.neck]).multiply(eul(p.hdP * 0.55, p.hdY * 0.6, p.hdR * 0.6));

    // --- limbs, reaching for targets
    const curlArms = bw > 0.3 || this.w.tuck / sum > 0.4;
    for (const s of ['L', 'R'] as const) {
      const sg = s === 'L' ? 1 : -1;
      const chestSpace = curlArms;
      a.set(s === 'L' ? p.LHx : p.RHx, s === 'L' ? p.LHy : p.RHy, s === 'L' ? p.LHz : p.RHz).multiplyScalar(S).applyQuaternion(q).add(this.rootP);
      void chestSpace;
      b.set(sg * (0.35 + p.elbow), -0.25, -0.8).applyQuaternion(Q[J.chest]);
      this.limb('arm' + s, 'fore' + s, a, b);
      const h = child('hand' + s); Q[h].copy(Q[J['fore' + s]]).multiply(qb.setFromAxisAngle(AY, -sg * 0.1 - sg * p.grip * 0.3));
      const g = child('grip' + s); Q[g].copy(Q[h]).multiply(qb.setFromAxisAngle(AY, -sg * p.grip * 1.3));

      a.set(s === 'L' ? p.LFx : p.RFx, (s === 'L' ? p.LFy : p.RFy) + 0.065, (s === 'L' ? p.LFz : p.RFz) - 0.012).multiplyScalar(S).applyQuaternion(q).add(this.rootP);
      b.set(sg * p.knee, 0.15, 1).applyQuaternion(Q[J.hips]);
      this.limb('thigh' + s, 'shin' + s, a, b);
      const f = child('foot' + s), fp = s === 'L' ? p.LFp : p.RFp;
      Q[f].copy(q).multiply(eul(fp, sg * 0.14, 0));
      const to = child('toes' + s); Q[to].copy(Q[f]).multiply(qb.setFromAxisAngle(AX, -clamp(fp, 0, 0.8) * 0.75 + (fp > 1 ? 0.9 : 0)));
    }

    // --- springy parts
    const tight = smooth(0.3, 0.95, bw);
    this.trunk.rigid = tight; this.tail.rigid = tight; this.tail.stretch = lerp(1, 0.72, tight); this.ears[0].rigid = this.ears[1].rigid = tight * 0.85;
    const head = Q[J.head];
    child('trunk0');
    this.shape(this.trunk, head, bindDir[J.trunk0], (k) => p.trP - 0.45 + p.trC * k * (0.55 + k * 0.13), (k) => p.trS * k);
    this.trunk.update(dt, P[J.trunk0], this.vel, head, S);
    const es = p.eaS;
    for (const [e, ch] of this.ears.entries()) {
      const sg = e ? -1 : 1, n = e ? 'earR' : 'earL';
      child(n + 0);
      // Sweep back, lift, then roll the leaf flat into a wing.
      qa.copy(head).multiply(qb.setFromAxisAngle(AX, -p.eaF * 1.4 - 0.1)).multiply(qb.setFromAxisAngle(AY, sg * p.eaB)).multiply(qb.setFromAxisAngle(AZ, sg * p.eaL));
      const fr = this.earFrame[e].copy(qa);
      for (let k = 0; k < EAR; k++) ch.dir[k].copy(bindDir[J[n + 0]]).applyAxisAngle(AZ, -sg * k * 0.16 * (1 - p.eaF)).applyQuaternion(fr);
      ch.stretch = es; ch.stiff = lerp(210, 420, p.eaF);
      ch.update(dt, P[J[n + 0]], this.vel, fr, S);
    }
    child('tail0');
    const wob = this.time * 2.3;
    this.shape(this.tail, Q[J.hips], bindDir[J.tail0], (k) => -p.taP - p.taC * k * 0.8 - p.taE * Math.max(0, k - 6) * 0.95, (k) => p.taS * k * 0.35 + Math.sin(wob - k * 0.45) * 0.05 * k * 0.4);
    this.reach = m.swing && m.mode === 'swing' ? Math.min(1, this.reach + dt / 0.11) : Math.max(0, this.reach - dt / 0.25);
    if (m.swing) this.hook.copy(m.swing.p);
    this.tail.update(dt, P[J.tail0], this.vel, Q[J.hips], S);
    if (this.reach > 0) {
      const r = this.reach * this.reach * (3 - 2 * this.reach);
      const d = a.subVectors(this.hook, P[J.tail0]), n = TAIL - 3;
      for (let k = 1; k <= TAIL; k++) {
        // A long reach, then the last links wrap the hook.
        const u = Math.min(k / n, 1);
        b.copy(P[J.tail0]).addScaledVector(d, u * 0.985);
        b.y -= Math.sin(u * Math.PI) * 0.25 * (1 - Math.min(1, this.vel.length() / 20));
        if (k > n) { const w = (k - n) * 2.0; b.addScaledVector(face, Math.sin(w) * 0.2).y += 0.2 - Math.cos(w) * 0.2; }
        this.tail.p[k].lerp(b, r);
      }
      this.tail.orient(Q[J.hips]);
    }

    // --- squash and stretch, along travel in the air and upright on the ground
    this.squashV += (-this.squash * 240 - this.squashV * 15) * dt; this.squash += this.squashV * dt;
    const pull = m.grounded ? 0 : clamp((speed - 10) * 0.0042, 0, 0.13) * (m.mode === 'ball' ? 0.6 : 1);
    const k = clamp(1 + this.squash * 0.95 + pull, 0.62, 1.42), side = 1 / Math.sqrt(k);
    if (m.grounded || speed < 4) Y.copy(m.grounded ? m.normal : UP); else Y.copy(m.vel).normalize();
    qa.setFromUnitVectors(UP, Y);
    const pivot = b.copy(at).addScaledVector(Y, m.grounded ? -0.55 : 0);
    const sq = this.sq.compose(pivot, qa, c.set(side, k, side)).multiply(m4.makeRotationFromQuaternion(qa.invert())).multiply(this.m2.makeTranslation(-pivot.x, -pivot.y, -pivot.z));

    // --- write bones
    const chainOut = (ch: Chain, name: string, n: number, wide: number) => { for (let k = 0; k < n; k++) { const j = J[name + k]; P[j].copy(ch.p[k]); Q[j].copy(ch.q[k]); this.scale[j] = wide; } };
    chainOut(this.trunk, 'trunk', TRUNK, 1); chainOut(this.tail, 'tail', TAIL, 1);
    chainOut(this.ears[0], 'earL', EAR, es); chainOut(this.ears[1], 'earR', EAR, es);
    for (let j = 0; j < joints.length; j++) {
      const s = S * (this.scale[j] ?? 1);
      this.bones[j].matrixWorld.compose(P[j], Q[j], c.set(s, s, s)).premultiply(sq);
    }
    this.tailTip.copy(this.tail.p[TAIL]); this.earTips[0].copy(this.ears[0].p[EAR]); this.earTips[1].copy(this.ears[1].p[EAR]);
    this.headPos.copy(P[J.head]).applyMatrix4(sq); this.faceDir.set(0, 0, 1).applyQuaternion(head);
    this.face(dt, m, eye);
  }
  private hook = new Vector3(); private earFrame = [new Quaternion(), new Quaternion()]; private scale: number[] = [];
  private sq = new Matrix4(); private m2 = new Matrix4();

  private shape(ch: Chain, frame: Quaternion, bind: Vector3, pitch: (k: number) => number, yaw: (k: number) => number) {
    for (let k = 0; k < ch.n; k++) ch.dir[k].copy(bind).applyAxisAngle(AX, pitch(k)).applyAxisAngle(AY, yaw(k)).applyQuaternion(frame);
  }

  /** Two-bone reach with a pole direction for the elbow or knee. */
  private limb(upper: string, lower: string, target: Vector3, pole: Vector3) {
    const u = J[upper], l = J[lower], par = joints[u].parent, P = this.P, Q = this.Q, S = SIZE;
    P[u].copy(off[u]).multiplyScalar(S).applyQuaternion(Q[par]).add(P[par]);
    const la = off[l].length() * S, end = joints[l + 1], lb = Math.hypot(end.p[0] - joints[l].p[0], end.p[1] - joints[l].p[1], end.p[2] - joints[l].p[2]) * S;
    const d = Y.subVectors(target, P[u]); let D = d.length() || 1e-3; d.multiplyScalar(1 / D);
    D = clamp(D, Math.abs(la - lb) + 0.05, (la + lb) * 0.995);
    const x = (la * la - lb * lb + D * D) / (2 * D), h = Math.sqrt(Math.max(la * la - x * x, 0));
    const pl = Z.copy(pole).addScaledVector(d, -pole.dot(d)); if (pl.lengthSq() < 1e-6) pl.set(0, 0, 1).addScaledVector(d, -d.z); pl.normalize();
    P[l].copy(P[u]).addScaledVector(d, x).addScaledVector(pl, h);
    const elbow = X.subVectors(P[l], P[u]).normalize();
    c.copy(bindDir[u]).applyQuaternion(Q[par]);
    Q[u].setFromUnitVectors(c, elbow).multiply(Q[par]);
    pl.copy(P[u]).addScaledVector(d, D).sub(P[l]).normalize();
    c.copy(bindDir[l]).applyQuaternion(Q[u]);
    Q[l].setFromUnitVectors(c, pl).multiply(Q[u]);
  }

  private face(dt: number, m: Motion, eye?: Vector3) {
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blink = 1.35; this.blinkT = Math.random() < 0.2 ? 0.28 : 1.6 + Math.random() * 3.4; }
    this.blink = Math.max(0, this.blink - dt * 7);
    const u = this.material.uniforms;
    u.uBlink.value = Math.min(1, this.blink);
    u.uOpen.value = this.pose.open; u.uSmile.value = this.pose.smile;
    this.lookT -= dt;
    if (this.lookT < 0) { this.lookT = 0.6 + Math.random() * 2; this.lookTo.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.25, 0); if (Math.random() < 0.45) this.lookTo.set(0, 0, 0); }
    a.copy(this.lookTo);
    if (m.vel.lengthSq() > 9) a.set(clamp(m.turnRate * 0.16, -0.35, 0.35), clamp(m.vel.y * 0.012, -0.25, 0.25), 0);
    else if (eye && this.still > 1.2) {
      // Meets the player's gaze when idle.
      b.subVectors(eye, this.headPos).normalize().applyQuaternion(qa.copy(this.Q[J.head]).invert());
      if (b.z > 0.45) a.set(clamp(b.x * 0.55, -0.4, 0.4), clamp(b.y * 0.55, -0.3, 0.3), 0);
    }
    this.look.lerp(a, 1 - Math.exp(-16 * dt));
    this.wave += dt * 0.95; u.uWave.value = Math.min(this.wave, 2);
    if (this.wave > 1.5 && this.wave - dt * 0.95 <= 1.5) { u.uA.value.copy(u.uA2.value); u.uB.value.copy(u.uB2.value); u.uBelly.value.copy(u.uBelly2.value); u.uGlowC.value.copy(u.uGlow2.value); }
  }
}
void DoubleSide; void ONE;
