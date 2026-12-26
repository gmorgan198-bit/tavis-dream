import { Vector3 } from 'three';
import { FollowCamera } from '../src/sim/camera';
import { noControls, Player, type Controls, type GameEvent } from '../src/sim/player';
import { World } from '../src/sim/world';
import type { Loop } from '../src/dreams/recipe';

export const DT = 1 / 120;
/** Drives the real simulation and camera with no renderer. */
export class Rig {
  world: World; p: Player; cam: FollowCamera; log: GameEvent[] = []; time = 0;
  modes = new Set<string>();
  constructor(loop: Loop, at?: [number, number, number]) {
    this.world = new World(loop); this.p = new Player(this.world); this.cam = new FollowCamera(this.world);
    this.p.place(new Vector3(...(at ?? loop.start))); this.cam.snap(this.p);
  }
  /** Runs for `sec` seconds. `each` runs per step and may stop early by returning true. */
  go(sec: number, c: Partial<Controls> = {}, each?: (r: Rig) => boolean | void) {
    const ctl = { ...noControls(), ...c };
    for (let i = 0; i < sec / DT; i++) {
      this.p.gravityScale = this.world.loop.recipes[this.world.dreamAt(this.p.pos)].gravity;
      this.p.step(DT, ctl, this.cam.yaw, this.cam.pitch);
      this.world.tick(DT);
      for (const e of this.p.events) { this.log.push(e); if (e.delta) { this.cam.shift(e.delta); if (e.turn !== undefined) this.cam.spin(this.p.pos, e.turn); } }
      this.p.events.length = 0;
      this.cam.update(DT, this.p, 0, 0, this.p.pos);
      this.modes.add(this.p.mode); this.time += DT;
      if (each?.(this)) return true;
    }
    return false;
  }
  saw(t: string) { return this.log.some((e) => e.type === t); }
}
