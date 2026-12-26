import { Vector3 } from 'three';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/math';
import type { Player } from './player';
import type { World } from './world';

const UP = new Vector3(0, 1, 0);
const dir = new Vector3(), n = new Vector3(), want = new Vector3(), lead = new Vector3();
export const CAMERA_MARGIN = 0.4;

/** Follow camera. Never rolls, limits its own turn speed, and uses the world's distance field to stay out of walls. */
export class FollowCamera {
  pos = new Vector3(); look = new Vector3();
  yaw = 0; pitch = 0.25; dist = 7;
  fov = 62;
  /** Seconds since the player last moved the camera by hand. */
  idle = 9;
  /** 0 = calm: no speed zoom, slower auto-turn. */
  motion = 1;
  inside = false;
  /** Multiplies follow distance. The test room uses it for close-ups. */
  zoom = 1;
  private focus = new Vector3();
  private clear = 7; private cramp = 0;
  private autoRate = 0;

  constructor(readonly world: World) {}

  snap(p: Player, yaw = p.heading) {
    this.yaw = yaw; this.focus.copy(p.pos); this.focus.y += 0.55; this.clear = this.dist = 7; this.pitch = 0.25; this.idle = 9;
    this.update(1 / 60, p, 0, 0, p.pos);
  }
  /** Turns the whole view about a point, for when the scene itself is turned. */
  spin(about: Vector3, a: number) { this.yaw = wrapAngle(this.yaw + a); for (const v of [this.pos, this.look, this.focus]) v.sub(about).applyAxisAngle(UP, a).add(about); }
  shift(d: Vector3) { this.pos.add(d); this.look.add(d); this.focus.add(d); }

  update(dt: number, p: Player, lookX: number, lookY: number, at: Vector3) {
    const moved = Math.abs(lookX) + Math.abs(lookY) > 1e-5;
    this.idle = moved ? 0 : this.idle + dt;
    this.yaw = wrapAngle(this.yaw - lookX);
    this.pitch += lookY;

    const flat = p.flatSpeed, sp = p.speed, m = p.mode;
    const auto = smooth(0.7, 1.7, this.idle);

    // Yaw drifts behind Tavi. Running at the camera leaves it alone, so there is no whip-round.
    let rate = 0;
    if (flat > 2.5 && auto > 0) {
      const err = wrapAngle(Math.atan2(p.vel.x, p.vel.z) - this.yaw);
      const facing = 1 - smooth(2.0, 2.9, Math.abs(err));
      const k = m === 'ski' || m === 'glide' ? 1.7 : m === 'swim' ? 0.9 : m === 'swing' ? 0.45 : 0.85;
      const steep = smooth(2.5, 9, flat) / (1 + Math.max(0, Math.abs(p.vel.y) - flat) * 0.12);
      rate = clamp(err * k * facing * steep, -1.5, 1.5) * auto * lerp(0.6, 1, this.motion);
    }
    this.autoRate = damp(this.autoRate, rate, 5, dt);
    this.yaw = wrapAngle(this.yaw + this.autoRate * dt);

    // Resting pitch depends on what is worth seeing.
    let rest = 0.24, dist = 5.2;
    if (m === 'ski') { rest = 0.3 + (1 - p.normal.y) * 0.5; dist = 5.9; }
    else if (m === 'swim') { rest = clamp(0.2 - (p.vel.y / (sp + 4)) * 0.75, -0.5, 0.95); dist = 5.5; }
    else if (m === 'glide') { rest = 0.34; dist = 6.5; }
    else if (m === 'swing') { rest = 0.12; dist = 7.8; }
    else if (!p.grounded && p.vel.y < -14) { rest = lerp(0.3, 1.02, smooth(-14, -36, p.vel.y)); dist = 6.7; }
    else if (!p.grounded && p.vel.y > 18) { rest = -0.1; dist = 7.1; }
    dist += this.motion * clamp((sp - 12) * 0.06, 0, 1.8);
    this.pitch = damp(this.pitch, rest, 1.5 * auto, dt);
    this.pitch = clamp(this.pitch, -1.15, 1.3);
    this.dist = damp(this.dist, dist * this.zoom, 2, dt);
    this.fov = damp(this.fov, 62 + this.motion * clamp((sp - 14) * 0.42, 0, 12), 2.2, dt);

    // Focus leads with velocity so it does not trail at speed, and ignores small hops.
    lead.copy(at); lead.y += p.mode === 'swim' ? 0.15 : 0.55;
    const h = 13, vr = p.grounded ? 7 : Math.abs(p.vel.y) > 13 ? 12 : 5;
    this.focus.addScaledVector(p.vel, dt * 0.9);
    this.focus.x = damp(this.focus.x, lead.x, h, dt);
    this.focus.z = damp(this.focus.z, lead.z, h, dt);
    this.focus.y = damp(this.focus.y, lead.y, vr, dt);
    const lag = this.focus.y - lead.y;
    this.focus.y = lead.y + clamp(lag, -1.3, 1.3);

    // Short of room behind, look from higher up instead of crowding in.
    const tilt = Math.min(this.pitch + this.cramp * 0.95, 1.35), cp = Math.cos(tilt);
    dir.set(-Math.sin(this.yaw) * cp, Math.sin(tilt), -Math.cos(this.yaw) * cp);

    // Swimming through solids: the camera follows through too, and the renderer opens a window.
    const ghost = p.inSolid || p.sinceSolid < 0.9;
    let room = this.dist;
    if (!ghost) {
      let s = 0.2;
      for (let i = 0; i < 40 && s < this.dist; i++) {
        want.copy(this.focus).addScaledVector(dir, s);
        const d = this.world.sampleV(want) - CAMERA_MARGIN;
        if (d < 0.02) { if (s > 0.7) break; }
        s += Math.max(d * 0.9, 0.12);
      }
      room = Math.min(this.dist, s);
    }
    this.cramp = damp(this.cramp, ghost ? 0 : clamp(1.1 - room / this.dist, 0, 1), room < this.dist * 0.9 ? 4 : 1.1, dt);
    this.clear = room < this.clear ? damp(this.clear, room, ghost ? 3 : 24, dt) : damp(this.clear, room, 2.2, dt);
    if (!ghost) this.clear = Math.min(this.clear, room + 0.15);
    this.pos.copy(this.focus).addScaledVector(dir, this.clear);
    this.inside = false;
    const d = this.world.sampleV(this.pos);
    if (ghost) this.inside = d < 0;
    else if (d < CAMERA_MARGIN * 0.8) {
      for (let i = 0; i < 5; i++) {
        const e = this.world.sampleV(this.pos);
        if (e >= CAMERA_MARGIN * 0.8) break;
        this.world.normal(this.pos, n);
        this.pos.addScaledVector(n, CAMERA_MARGIN - e);
      }
      this.inside = this.world.sampleV(this.pos) < 0;
    }
    this.look.copy(this.focus);
  }
}
