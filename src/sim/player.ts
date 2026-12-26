import { Vector3 } from 'three';
import { approach, clamp, damp, lerp, smooth, turnTowards, UP, wrapAngle } from '../core/math';
import type { Swing, World } from './world';

export type Mode = 'run' | 'air' | 'glide' | 'dive' | 'swim' | 'ski' | 'ball' | 'swing';

export interface Controls {
  /** Stick, -1..1. y is forward. */
  x: number; y: number;
  jump: boolean; dive: boolean; tail: boolean; curl: boolean;
}
export const noControls = (): Controls => ({ x: 0, y: 0, jump: false, dive: false, tail: false, curl: false });

export type EventName =
  | 'jump' | 'flap' | 'land' | 'bounce' | 'dive' | 'enter' | 'breach' | 'grab' | 'release'
  | 'flip' | 'bloom' | 'glide' | 'curl' | 'wrap' | 'ski';
export interface GameEvent { type: EventName; pos: Vector3; power: number; delta?: Vector3; turn?: number }

/** Every feel number lives here. Units are metres and seconds. */
export const FEEL = {
  radius: 0.55,
  gravity: 25, fallBoost: 1.18, cutBoost: 1.9, terminal: 40, diveTerminal: 58,
  runSpeed: 11, sprintSpeed: 15, sprintAfter: 2.2, runAccel: 42, runStop: 8,
  jump: 11.6, flap: 9.2, coyote: 0.13, buffer: 0.15,
  airAccel: 20, airTurn: 2.4,
  glideSink: 2.5, glideSpeed: 15, glideTurn: 2.5, glideDelay: 0.08,
  skiMax: 40, skiTurn: 2.3, skiBrake: 16,
  swimSpeed: 13, solidSpeed: 16, swimTurn: 3.6,
  ballBounce: 0.74, swingReach: 13,
};

const R = FEEL.radius;
const wish = new Vector3(), n = new Vector3(), t = new Vector3(), q = new Vector3(), side = new Vector3();

export class Player {
  pos = new Vector3(); prev = new Vector3(); vel = new Vector3();
  mode: Mode = 'air';
  modeTime = 0;
  grounded = false;
  /** Smoothed ground normal. */
  normal = new Vector3(0, 1, 0);
  /** Direction Tavi faces, radians about Y. */
  heading = 0;
  /** Remaining somersault, radians. Counts down to 0. */
  spin = 0;
  spinRate = 12;
  /** Continuous ball rotation. */
  roll = 0;
  inLiquid = false; inSolid = false;
  depth = 0;
  swing: Swing | null = null;
  rope = 0;
  /** Swing hook within reach, for the highlight. */
  nearSwing: Swing | null = null;
  turnRate = 0;
  gravityScale = 1;
  wishMag = 0;
  /** Seconds since last inside a solid. */
  sinceSolid = 99;
  events: GameEvent[] = [];
  lift = 0;

  private was = noControls();
  private coyote = 0; private jumpBuf = 0; private diveBuf = 0;
  private flapped = false; private jumping = false; private jumpHeld = 0;
  private runTime = 0; private noEnter = 0; private flips = 0; private skiLatch = false;
  private wet = false; private airTime = 0; private noSnap = 0; private glideCredit = 0;

  constructor(readonly world: World) {}

  place(p: Vector3, v?: Vector3) {
    this.pos.copy(p); this.prev.copy(p);
    if (v) this.vel.copy(v); else this.vel.set(0, 0, 0);
    this.set('air'); this.spin = 0; this.swing = null; this.inSolid = false; this.skiLatch = false; this.world.frame.on = false;
  }

  private emit(type: EventName, power = 1) { this.events.push({ type, pos: this.pos.clone(), power }); }
  private set(m: Mode) { if (m !== this.mode) { this.mode = m; this.modeTime = 0; } }
  get speed() { return this.vel.length(); }
  get flatSpeed() { return Math.hypot(this.vel.x, this.vel.z); }

  step(dt: number, c: Controls, camYaw: number, camPitch: number) {
    const w = this.world, v = this.vel, p = this.pos;
    this.prev.copy(p);
    this.modeTime += dt;
    const hit = (k: 'jump' | 'dive' | 'tail' | 'curl') => c[k] && !this.was[k];
    const pressJump = hit('jump'), pressDive = hit('dive'), pressTail = hit('tail'), pressCurl = hit('curl');
    this.jumpBuf = pressJump ? FEEL.buffer : Math.max(0, this.jumpBuf - dt);
    this.diveBuf = pressDive ? FEEL.buffer : Math.max(0, this.diveBuf - dt);
    this.jumpHeld = c.jump ? this.jumpHeld + dt : 0;
    this.noEnter = Math.max(0, this.noEnter - dt);
    this.noSnap = Math.max(0, this.noSnap - dt);
    this.coyote = this.grounded ? FEEL.coyote : Math.max(0, this.coyote - dt);
    this.airTime = this.grounded ? 0 : this.airTime + dt;

    // Stick, relative to the camera.
    const mag = Math.min(1, Math.hypot(c.x, c.y));
    this.wishMag = mag;
    const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
    wish.set(sy * c.y - cy * c.x, 0, cy * c.y + sy * c.x);
    if (mag > 0.01) wish.multiplyScalar(mag / Math.hypot(c.x, c.y));
    const g = FEEL.gravity * this.gravityScale;

    this.inLiquid = w.inLiquid(p);
    this.sinceSolid = this.inSolid ? 0 : this.sinceSolid + dt;
    if (this.inLiquid && this.mode !== 'swim') this.enter(false);

    q.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    this.nearSwing = this.mode === 'swing' ? this.swing : w.nearestSwing(p, this.flatSpeed > 2 ? v : q, FEEL.swingReach);

    // Tail: swing if a hook is near, else somersault.
    if (this.mode !== 'swing' && this.mode !== 'swim') {
      if (pressTail && this.nearSwing) this.grab(this.nearSwing);
      else if (pressTail) this.flip();
      // Holding Tail while flying past a hook also catches it. Forgiving timing.
      else if (c.tail && !this.grounded && this.nearSwing && this.modeTime > 0.25 && this.nearSwing.p.y > p.y - 0.5) this.grab(this.nearSwing);
    }
    if (pressCurl && this.mode !== 'swim' && this.mode !== 'swing') { this.set('ball'); this.emit('curl'); }

    const wind = w.lift(p);
    this.lift = wind.lift;

    switch (this.mode) {
      case 'run': this.run(dt, c, g, pressDive); break;
      case 'ski': this.ski(dt, c, g, pressDive); break;
      case 'air': this.air(dt, c, g, pressJump); break;
      case 'glide': this.glide(dt, c); break;
      case 'dive': this.dive(dt, c, g, pressJump); break;
      case 'ball': this.ball(dt, c, g); break;
      case 'swing': this.swinging(dt, c, g); break;
      case 'swim': this.swim(dt, c, camYaw, camPitch, pressTail); break;
    }

    // Stepping into a star lane plucks Tavi off the ground.
    if (w.frame.on && wind.always && wind.lift > 6 && this.grounded) { this.leaveIfGrounded(); this.set('air'); this.jumping = false; v.y = Math.max(v.y, 13); this.spin = Math.PI * 2; this.spinRate = 8; this.emit('release', 1.2); }

    if (wind.lift > 0 && this.mode !== 'swim' && this.mode !== 'swing') {
      const m = this.mode;
      if (wind.always) { v.y = damp(v.y, wind.lift, 1.6, dt); v.x = damp(v.x, wind.pullX, 1.1, dt); v.z = damp(v.z, wind.pullZ, 1.1, dt); }
      else if (m === 'glide') { v.x += wind.pullX * wind.lift * dt * 0.5; v.z += wind.pullZ * wind.lift * dt * 0.5; }
      else if (m === 'air') v.y += clamp((wind.lift * 0.35 - v.y) * 1.2, 0, g * 0.85) * dt;
    }

    this.integrate(dt, c);
    this.turnBody(dt);
    if (this.spin > 0) this.spin = Math.max(0, this.spin - this.spinRate * dt);

    // Round worlds: turn the scene so the nearest ground stays below. On leaving, settle back into ordinary space.
    if (w.planets.length) {
      const round = w.isRound(w.dreamAt(p));
      if (round && !w.frame.on) w.startFrame();
      if (w.frame.on && round) w.align(p, v, dt, this.grounded);
      else if (w.frame.on) {
        const to = w.truth(p), was = v.clone(), f0 = new Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)).applyQuaternion(w.frame.q), turn = wrapAngle(Math.atan2(f0.x, f0.z) - this.heading);
        v.copy(was).applyQuaternion(w.frame.q); w.frame.on = false;
        const d = to.sub(p); p.add(d); this.prev.copy(p); this.heading = wrapAngle(this.heading + turn);
        this.events.push({ type: 'wrap', pos: p.clone(), power: 1, delta: d, turn });
      }
    }

    const wr = w.loop.wrap;
    if (wr && p.y > wr.above && p.z > wr.minZ && w.dreamAt(p) === wr.region) {
      const d = new Vector3(...wr.delta);
      // Land back on the volcano's axis whatever sideways drift there was.
      d.x -= p.x; d.z -= p.z;
      const slip = Math.hypot(v.x, v.z);
      if (slip > 8) { v.x *= 8 / slip; v.z *= 8 / slip; }
      p.add(d); this.prev.add(d);
      this.events.push({ type: 'wrap', pos: p.clone(), power: 1, delta: d });
    }
    if (w.loop.floor !== undefined && !w.frame.on && p.y < w.loop.floor) {
      const d = new Vector3(...w.loop.start).sub(p);
      p.add(d); this.prev.add(d); this.set('air'); this.inSolid = false;
      this.events.push({ type: 'wrap', pos: p.clone(), power: 1, delta: d });
    }
    Object.assign(this.was, c);
  }

  // ---- modes ----------------------------------------------------------------

  private maybeJump(): boolean {
    if (this.jumpBuf <= 0 || this.coyote <= 0) return false;
    this.jumpBuf = 0; this.coyote = 0;
    const bouncy = this.springiness() > 0.5;
    this.vel.y = Math.max(this.vel.y, 0) * 0.6 + FEEL.jump * (bouncy ? 1.45 : 1);
    this.leaveGround();
    this.jumping = true;
    this.set('air');
    this.emit('jump', bouncy ? 1.5 : 1);
    return true;
  }
  private leaveGround() { this.grounded = false; this.noSnap = 0.12; this.flapped = false; this.flips = 0; this.glideCredit = 0; }

  private run(dt: number, c: Controls, g: number, pressDive: boolean) {
    const v = this.vel;
    if (this.maybeJump()) return;
    if (pressDive) {
      // A hop into a dive. Keep holding to go through the floor, let go to belly-ski.
      this.startDive(5.5);
      return;
    }
    this.runTime = this.wishMag > 0.85 && this.flatSpeed > 7 ? this.runTime + dt : Math.max(0, this.runTime - dt * 3);
    const top = lerp(FEEL.runSpeed, FEEL.sprintSpeed, smooth(0.6, FEEL.sprintAfter, this.runTime));
    this.onPlane(wish, t);
    const want = this.wishMag * top;
    let s = v.length();
    if (this.wishMag > 0.05) {
      const along = s > 0.1 ? v.dot(t) / (s * (t.length() || 1)) : 1;
      if (along < -0.45 && s > 4) s = approach(s, 0, 60 * dt); // skid, then go
      else {
        turnTowards(v, t, lerp(15, 4.5, clamp(s / 30, 0, 1)) * dt, this.normal);
        s = v.length();
        s = s < want ? Math.min(want, s + FEEL.runAccel * dt * (0.5 + 0.5 * this.wishMag)) : damp(s, want, s > top ? 0.8 : 7, dt);
      }
      if (v.lengthSq() < 0.05) v.copy(t).normalize(); else v.normalize();
      v.multiplyScalar(s);
    } else {
      v.multiplyScalar(Math.exp(-(s > 16 ? 2.2 : FEEL.runStop) * dt));
      if (v.lengthSq() < 0.02) v.set(0, 0, 0);
    }
    const slope = 1 - this.normal.y;
    if (slope > 0.28) this.pullDownhill(dt, g * smooth(0.28, 0.45, slope));
    const slick = this.world.hitMat?.slick ?? 0;
    const downhill = -v.y / (s + 0.01);
    if ((slick > 0.5 && slope > 0.03 && downhill > 0.12 && s > 8 && this.modeTime > 0.3) || slope > 0.5) this.startSki();
  }

  private startSki() { if (this.mode !== 'ski') { this.set('ski'); this.emit('ski'); } }

  private ski(dt: number, c: Controls, g: number, pressDive: boolean) {
    const v = this.vel;
    if (this.maybeJump()) return;
    if (pressDive) { this.startDive(4.5); return; }
    this.pullDownhill(dt, g * 0.95);
    let s = v.length();
    this.onPlane(wish, t);
    if (this.wishMag > 0.05) {
      const along = v.dot(t) / (s * (t.length() || 1) + 1e-4);
      if (along < -0.35) s = approach(s, 0, FEEL.skiBrake * this.wishMag * dt);
      else {
        const before = v.clone();
        turnTowards(v, t, FEEL.skiTurn * lerp(1.25, 0.8, clamp(s / 40, 0, 1)) * this.wishMag * dt, this.normal);
        const carve = before.angleTo(v) / Math.max(dt, 1e-5);
        s *= Math.exp(-0.05 * carve * dt);
        if (s < 13) s += 13 * this.wishMag * dt; // skate
      }
    }
    const slick = this.world.hitMat?.slick ?? 0;
    // Drag settles near skiMax on the steepest line. Tucking (stick forward) is a little faster.
    s *= Math.exp(-(lerp(0.75, 0.0, slick) + (s / FEEL.skiMax) ** 2 * 0.22) * dt);
    if (v.lengthSq() > 1e-4) v.setLength(s);
    const flat = this.normal.y > 0.985;
    if ((s < 6.5 && flat && this.modeTime > 0.4) || (s < 2.5 && this.normal.y > 0.8)) { this.skiLatch = false; this.set('run'); }
  }

  private pullDownhill(dt: number, g: number) {
    // Gravity's component along the ground.
    const m = this.normal;
    this.vel.x += g * m.y * m.x * dt;
    this.vel.y -= g * (1 - m.y * m.y) * dt;
    this.vel.z += g * m.y * m.z * dt;
  }

  private airSteer(dt: number, accel: number, top: number, turn: number) {
    if (this.wishMag < 0.05) return;
    const v = this.vel, vy = v.y;
    v.y = 0;
    const s = v.length();
    if (s > 6 && v.dot(wish) > -0.3 * s * this.wishMag) turnTowards(v, wish, turn * this.wishMag * dt);
    const along = v.dot(wish) / this.wishMag;
    if (along < top * this.wishMag) v.addScaledVector(wish, Math.min(accel * dt, top - along));
    v.y = vy;
  }

  private air(dt: number, c: Controls, g: number, pressJump: boolean) {
    const v = this.vel;
    if (this.maybeJump()) return;
    if (this.diveBuf > 0) { this.startDive(this.vel.y > 0 ? 1 : -3); return; }
    if (pressJump && !this.flapped && this.airTime > 0.05) {
      this.flapped = true; this.jumping = true; this.jumpBuf = 0;
      v.y = Math.max(v.y * 0.4, 0) + FEEL.flap * (v.y < -20 ? 0.25 : 1);
      this.emit('flap');
    }
    if (c.jump && this.jumpHeld > FEEL.glideDelay && v.y < 1.5 && this.spin <= 0.5) { this.startGlide(); return; }
    let k = 1;
    if (v.y > 0 && this.jumping && !c.jump) k = FEEL.cutBoost;
    else if (Math.abs(v.y) < 3 && c.jump) k = 0.62;
    else if (v.y < 0) k = FEEL.fallBoost;
    if (v.y <= 0) this.jumping = false;
    v.y -= g * k * dt;
    if (v.y < -FEEL.terminal) v.y = damp(v.y, -FEEL.terminal, 5, dt);
    this.airSteer(dt, FEEL.airAccel, FEEL.runSpeed, FEEL.airTurn);
  }

  private startGlide() {
    this.set('glide');
    // Falling fast becomes forward speed as the ears catch the air.
    this.glideCredit = clamp((-this.vel.y - 6) * 0.55, 0, 18);
    this.emit('glide', clamp(-this.vel.y / 30, 0.2, 1));
  }

  private glide(dt: number, c: Controls) {
    const v = this.vel;
    if (!c.jump) { this.set('air'); return; }
    if (this.diveBuf > 0) { this.startDive(-4); return; }
    let s = this.flatSpeed;
    if (this.glideCredit > 0.05) {
      const give = this.glideCredit * (1 - Math.exp(-3.5 * dt));
      this.glideCredit -= give;
      if (s > 0.5) { v.x *= (s + give) / s; v.z *= (s + give) / s; }
      else { v.x += Math.sin(this.heading) * give; v.z += Math.cos(this.heading) * give; }
      s = this.flatSpeed;
    }
    // Speed buys lift, so a fast entry swoops back up.
    const sink = Math.max(this.lift, Math.min(3.5, -FEEL.glideSink + Math.max(0, s - FEEL.glideSpeed) * 0.3));
    v.y = damp(v.y, sink, v.y < -8 ? 3.4 : 4.2, dt);
    this.airSteer(dt, 13, FEEL.glideSpeed, FEEL.glideTurn);
    s = this.flatSpeed;
    if (s > FEEL.glideSpeed) { const k = damp(s, FEEL.glideSpeed, 0.45, dt) / s; v.x *= k; v.z *= k; }
    if (this.wishMag < 0.05) { const k = Math.exp(-0.25 * dt); v.x *= k; v.z *= k; }
  }

  private startDive(vy: number) {
    const v = this.vel;
    this.diveBuf = 0;
    if (this.wishMag > 0.3) q.copy(wish).normalize(); else q.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    const s = Math.max(this.flatSpeed + 2.5, 10);
    v.set(q.x * s, vy > 0 ? Math.max(vy, v.y * 0.6) : Math.min(v.y, 0) + vy, q.z * s);
    this.leaveGround();
    this.flapped = true;
    this.set('dive');
    this.emit('dive');
  }

  private dive(dt: number, c: Controls, g: number, pressJump: boolean) {
    const v = this.vel;
    if (pressJump) { this.jumpHeld = FEEL.glideDelay; this.startGlide(); return; }
    v.y -= g * 1.45 * dt;
    if (v.y < -FEEL.diveTerminal) v.y = damp(v.y, -FEEL.diveTerminal, 5, dt);
    this.airSteer(dt, 16, 13, 2.2);
  }

  private ball(dt: number, c: Controls, g: number) {
    const v = this.vel;
    if (!c.curl && this.modeTime > 0.16) { this.set(this.grounded ? 'run' : 'air'); this.jumping = false; return; }
    if (this.grounded) {
      if (this.jumpBuf > 0) { const keep = this.maybeJump(); if (keep) { this.set('ball'); return; } }
      this.pullDownhill(dt, g);
      this.onPlane(wish, t);
      if (v.length() < 17 || v.dot(t) < 0) v.addScaledVector(t, 24 * dt);
      if (v.lengthSq() > 9) turnTowards(v, t, 2 * this.wishMag * dt, this.normal);
      v.multiplyScalar(Math.exp(-0.22 * dt));
    } else {
      v.y -= g * 1.1 * dt;
      if (v.y < -FEEL.terminal) v.y = damp(v.y, -FEEL.terminal, 1.5, dt);
      this.airSteer(dt, 16, FEEL.runSpeed, 1.8);
    }
    this.roll += (Math.max(v.length(), 5) / 0.62) * dt;
  }

  private grab(s: Swing) {
    const v = this.vel, p = this.pos;
    this.swing = s;
    this.rope = Math.max(3, p.distanceTo(s.p));
    this.leaveGround();
    this.set('swing');
    // All existing speed goes into the arc, so grabbing never kills momentum.
    const sp = Math.max(v.length(), 9);
    t.subVectors(p, s.p).normalize();
    if (v.lengthSq() < 1) v.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    v.addScaledVector(t, -v.dot(t));
    if (v.lengthSq() < 0.5) { v.set(Math.sin(this.heading), 0.2, Math.cos(this.heading)); v.addScaledVector(t, -v.dot(t)); }
    v.setLength(Math.min(sp, 34));
    this.emit('grab');
  }

  private swinging(dt: number, c: Controls, g: number) {
    const v = this.vel, a = this.swing!.p;
    if (!c.tail || this.jumpBuf > 0) {
      this.jumpBuf = 0;
      const s = v.length();
      v.multiplyScalar(1.12);
      v.y += 4.5 + Math.min(s * 0.08, 2.5);
      this.swing = null;
      this.set('air');
      this.jumping = false; this.flapped = false; this.noSnap = 0.15;
      this.spin = Math.PI * 2 * (s > 17 ? 2 : 1); this.spinRate = s > 17 ? 13 : 9.5;
      this.emit('release', clamp(s / 20, 0.4, 1.5));
      return;
    }
    v.y -= g * 1.15 * dt;
    // Pumping: push with the swing, and correct sideways.
    v.addScaledVector(wish, 11 * dt);
    v.multiplyScalar(Math.exp(-0.06 * dt));
    this.rope = damp(this.rope, 6, 1.6, dt);
    q.copy(this.pos).addScaledVector(v, dt).sub(a);
    const l = q.length();
    if (l > this.rope) {
      q.multiplyScalar(1 / l);
      const out = v.dot(q);
      if (out > 0) {
        const s = v.length();
        v.addScaledVector(q, -out);
        if (v.lengthSq() > 0.5) v.setLength(lerp(v.length(), s, 0.6));
      }
      this.pos.lerp(t.copy(a).addScaledVector(q, this.rope), 1 - Math.exp(-14 * dt));
    }
  }

  private flip() {
    if (this.spin > 2) return;
    const boost = this.grounded || this.coyote > 0 ? 9.5 : this.flips === 0 ? 6.5 : 0;
    if (boost && this.mode !== 'dive') this.vel.y = Math.max(this.vel.y, 0) * 0.5 + boost;
    this.leaveIfGrounded();
    this.flips++;
    if (this.mode !== 'ball') this.set('air');
    this.jumping = false;
    this.spin += Math.PI * 2; this.spinRate = 11;
    this.emit('flip');
  }
  private leaveIfGrounded() { if (this.grounded) this.leaveGround(); this.grounded = false; this.coyote = 0; this.noSnap = 0.12; }

  private enter(solid: boolean) {
    const s = this.vel.length();
    if (s < 6) this.vel.y -= 4;
    this.inSolid = solid; this.wet = false;
    this.grounded = false; this.swing = null; this.spin = 0;
    this.set('swim');
    this.emit('enter', clamp(s / 25, 0.3, 1.5));
  }

  private swim(dt: number, c: Controls, camYaw: number, camPitch: number, pressTail: boolean) {
    const v = this.vel, p = this.pos;
    const auto = this.inLiquid || this.world.hitMat?.swim === 'auto';
    // The stick steers in 3D: forward follows the camera's tilt.
    const tilt = -(camPitch - 0.2) * 1.15, ct = Math.cos(tilt);
    t.set(Math.sin(camYaw) * ct * c.y - Math.cos(camYaw) * c.x, Math.sin(tilt) * c.y, Math.cos(camYaw) * ct * c.y + Math.sin(camYaw) * c.x);
    if (c.jump) t.y += 0.9;
    if (c.dive) t.y -= auto ? 0.9 : 0.7;
    if (this.inSolid && !auto) {
      this.world.normal(p, n, 0.4);
      const far = this.world.hitMat?.deep ?? 12, deep = smooth(-far / 2, -far, this.depth);
      // Letting go of Dive steers Tavi out, and so does going too deep. There is no way to be trapped.
      if (!c.dive) t.addScaledVector(n, this.modeTime > 0.2 ? 0.95 : 0.2);
      if (deep > 0) { t.addScaledVector(n, -Math.min(t.dot(n), 0) * deep); t.addScaledVector(n, deep * 0.6); }
    }
    const want = Math.min(1, t.length());
    const top = this.inSolid ? FEEL.solidSpeed : FEEL.swimSpeed;
    if (pressTail && this.spin <= 0.5) {
      this.spin = Math.PI * 2; this.spinRate = 11;
      v.addScaledVector(q.copy(v).normalize(), 9);
      this.emit('flip');
    }
    let s = v.length();
    if (want > 0.05) {
      if (s < 0.5) v.copy(t).setLength(0.6);
      turnTowards(v, t, FEEL.swimTurn * lerp(1.1, 0.75, clamp(s / 30, 0, 1)) * dt);
      s = v.length();
      const stroke = 1 + 0.14 * Math.sin(this.modeTime * 7.5);
      s = s < top * want * stroke ? s + 22 * dt : damp(s, top * want * stroke, 0.9, dt);
      v.setLength(s);
    } else if (s > 0.01) v.setLength(damp(s, this.inSolid ? 6 : 2.2, 1.1, dt));

  }

  private springiness() {
    return Math.max(this.world.hitMat?.bounce ?? 0, this.world.bouncyAt(this.pos));
  }

  // ---- movement and contact ---------------------------------------------------

  private integrate(dt: number, c: Controls) {
    const steps = Math.max(1, Math.ceil((this.vel.length() * dt) / (R * 0.6)));
    for (let i = 0; i < steps; i++) {
      this.pos.addScaledVector(this.vel, dt / steps);
      if (this.collide(dt / steps, c)) break;
    }
    if (!Number.isFinite(this.pos.x + this.pos.y + this.pos.z + this.vel.x + this.vel.y + this.vel.z)) {
      this.pos.copy(this.prev); this.vel.set(0, 6, 0); this.set('air');
    }
  }

  /** Returns true when a state change should stop this step's remaining motion. */
  private collide(dt: number, c: Controls): boolean {
    const w = this.world, v = this.vel, p = this.pos;
    const d = w.sampleV(p);
    const mat = w.hitMat;
    this.depth = d;

    if (this.mode === 'swim') {
      const liquid = w.inLiquid(p);
      if (this.inSolid) {
        if (d < 0) this.wet = true;
        else if (!this.wet && this.modeTime < 0.5) {
          // Just touched the surface: draw Tavi under, however shallow the angle.
          w.normal(p, n);
          v.addScaledVector(n, -45 * dt);
          return false;
        }
        if (d > 0.12) {
          this.inSolid = false;
          if (!liquid) return this.breach();
          this.emit('enter', 0.5);
        }
        return false;
      }
      if (d < 0) { if (mat.swim === 'auto' || c.dive || d < -0.4) { this.inSolid = true; this.wet = true; this.modeTime = 0; this.emit('enter', 0.8); return false; } }
      if (!liquid && d > 0) return this.breach();
      if (d < R && mat.swim !== 'auto' && !c.dive) {
        w.normal(p, n);
        p.addScaledVector(n, R - d);
        const vn = v.dot(n);
        if (vn < 0) v.addScaledVector(n, -vn * (mat.bounce > 0.5 ? 1.9 : 1));
      }
      return false;
    }

    // Safety net: if ever deep inside something, start swimming rather than get stuck.
    if (d < -0.35) { this.enter(true); return true; }

    const canSnap = (this.mode === 'run' || this.mode === 'ski' || this.mode === 'ball') && this.grounded && this.noSnap <= 0;
    if (d >= R + 0.02) {
      if (!canSnap) { this.grounded = false; this.fallOff(); return false; }
      const gap = d - R;
      w.normal(p, n);
      // Stick to dips and bumps, but let a real edge or a fast crest launch.
      const stick = this.mode === 'run' ? 11 : this.mode === 'ski' ? 4.5 : 3;
      p.addScaledVector(n, -Math.min(gap, stick * dt));
      if (gap > (this.mode === 'run' ? 0.45 : 0.3) || n.y < 0.35) {
        this.grounded = false; this.fallOff(); return false;
      }
      this.track(n, dt);
      return false;
    }

    w.normal(p, n);
    const vn = v.dot(n);
    const floor = n.y > 0.45;

    if (mat.swim === 'auto' && vn < 0 && this.noEnter <= 0) { this.enter(true); return true; }
    if (this.mode === 'dive' && c.dive && vn < 0 && this.noEnter <= 0) {
      const s = Math.max(v.length(), 14);
      v.setLength(s);
      this.enter(true);
      return true;
    }

    p.addScaledVector(n, R - d);

    const spring = Math.max(mat.bounce, w.bouncyAt(p));
    if (vn < 0) {
      const impact = -vn;
      if (this.mode === 'ball') {
        if (floor && impact > 1.2 && w.addPatch(q.copy(p).addScaledVector(n, -R))) this.emit('bloom', 1);
        if (impact > 2.4) {
          const out = spring > 0.5 ? clamp(impact * 1.02, 13.5, 31) : impact * FEEL.ballBounce;
          v.addScaledVector(n, impact + out);
          this.grounded = false; this.noSnap = 0.1;
          this.emit('bounce', clamp(out / 14, 0.2, 2));
          return false;
        }
      } else if (spring > 0.5 && impact > (this.grounded ? 5 : 2.5)) {
        const out = clamp(impact * 0.9, 10, 29) + (c.jump ? 3 : 0);
        v.addScaledVector(n, impact + out);
        this.leaveGround();
        this.jumping = false;
        this.set('air');
        this.emit('bounce', clamp(out / 14, 0.3, 2));
        return false;
      }
      const wasAir = !this.grounded;
      const before = v.length();
      v.addScaledVector(n, impact);
      // Sliding over a small change of angle bends speed, it does not spend it.
      if (!wasAir && impact < before * 0.4 && v.lengthSq() > 0.01) v.setLength(before);
      if (floor && wasAir) this.land(impact, before, c);
    }
    if (floor) {
      if (!this.grounded) this.normal.copy(n);
      this.grounded = true;
      this.track(n, dt);
      if (this.mode === 'air' || this.mode === 'glide' || this.mode === 'dive') { this.set('run'); }
    }
    return false;
  }

  private track(to: Vector3, dt: number) {
    // Facets change direction abruptly. Smooth the normal and bend velocity with it.
    this.normal.lerp(to, 1 - Math.exp(-(this.mode === 'ski' ? 16 : 20) * dt)).normalize();
    const v = this.vel, s = v.length(), vn = v.dot(this.normal);
    if (vn > 0 && this.mode !== 'run') return; // free to launch
    v.addScaledVector(this.normal, -vn);
    if (this.mode !== 'run' && v.lengthSq() > 0.01) v.setLength(s);
  }

  private land(impact: number, before: number, c: Controls) {
    const v = this.vel, mat = this.world.hitMat;
    this.emit('land', clamp(impact / 22, 0.1, 1.6));
    if (this.mode === 'swing' || this.mode === 'ball') return;
    const flat = v.length();
    const dive = this.mode === 'dive';
    // Coming down onto a slope, or out of a dive, turns the fall into run speed.
    if (flat > 1 && (dive || n.y < 0.97)) v.setLength(Math.min(Math.max(flat, lerp(flat, before, dive ? 0.6 : 0.45)), 38));
    this.spin = 0;
    const slope = 1 - n.y;
    if ((dive && v.length() > 9) || (mat.slick > 0.5 && slope > 0.03 && v.length() > 8) || slope > 0.4) this.startSki();
    else this.set('run');
  }

  private fallOff() {
    if (this.mode === 'run' || this.mode === 'ski') { this.set('air'); this.jumping = false; this.flapped = false; this.flips = 0; }
  }

  private breach(): boolean {
    const v = this.vel, s = v.length();
    this.inSolid = false;
    this.noEnter = 0.35; this.noSnap = 0.2;
    this.set('air');
    this.flapped = false; this.flips = 0; this.jumping = false; this.coyote = 0; this.grounded = false;
    if (v.y > -2) {
      v.multiplyScalar(1.1);
      v.y = Math.max(v.y, 9);
      if (s > 11) { this.spin = Math.PI * 2; this.spinRate = 8.5; }
    }
    this.emit('breach', clamp(s / 16, 0.4, 1.5));
    return true;
  }

  private onPlane(a: Vector3, out: Vector3) {
    out.copy(a).addScaledVector(this.normal, -a.dot(this.normal));
    const l = out.length();
    if (l > 1e-4) out.multiplyScalar(a.length() / l);
    return out;
  }

  private turnBody(dt: number) {
    const v = this.vel, old = this.heading;
    if (this.flatSpeed > 0.8) {
      const to = Math.atan2(v.x, v.z);
      const rate = this.mode === 'run' ? 16 : 9;
      this.heading += wrapAngle(to - this.heading) * (1 - Math.exp(-rate * dt));
    } else if (this.wishMag > 0.1) {
      this.heading += wrapAngle(Math.atan2(wish.x, wish.z) - this.heading) * (1 - Math.exp(-12 * dt));
    }
    this.heading = wrapAngle(this.heading);
    this.turnRate = damp(this.turnRate, wrapAngle(this.heading - old) / dt, 9, dt);
  }
}
void side; void UP;
