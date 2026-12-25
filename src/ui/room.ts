import { Vector3 } from 'three';
import type { Frame } from '../core/input';
import type { DreamRecipe } from '../dreams/recipe';
import type { Game } from '../game';

type Step = [number, Partial<Frame>];
interface Demo { at?: [number, number, number]; v?: [number, number, number]; yaw?: number; steps: Step[] }
const F = { y: 1 };
/** Each demo plays the real move through the real physics. */
export const DEMOS: Record<string, Demo> = {
  Run: { at: [0, 0.6, -20], steps: [[2.6, F]] },
  Jump: { at: [0, 0.6, -10], steps: [[0.6, F], [0.4, { y: 1, jump: true }], [0.25, F], [0.15, { y: 1, jump: true }], [1, F]] },
  Dive: { at: [0, 0.6, -10], steps: [[0.6, F], [0.35, { y: 1, jump: true }], [0.06, { y: 1, dive: true }], [1.4, F]] },
  'Ear glide': { at: [0, 26, -30], v: [0, 0, 8], steps: [[4.2, { y: 1, jump: true }]] },
  'Tail swing': { at: [0, 0.6, 6], steps: [[0.9, F], [0.16, { y: 1, jump: true }], [0.95, { y: 1, tail: true }], [0.35, F], [1.0, { y: 1, tail: true }], [1.4, F]] },
  Somersault: { at: [0, 0.6, -10], steps: [[0.6, F], [0.08, { y: 1, tail: true }], [1.4, F]] },
  Ski: { at: [-24, 16, 45], yaw: Math.PI, steps: [[1.2, F], [0.5, { y: 1, x: 0.8 }], [0.6, { y: 1, x: -0.8 }], [1, F]] },
  'Otter swim': { at: [0, 11, -52], v: [0, 0, 8], steps: [[1, F], [1, { y: 1, x: 0.6 }], [1.2, { y: 0.6, jump: true }], [1.4, F]] },
  'Swim through ground': { at: [0, 0.6, -14], steps: [[0.4, F], [1.1, { y: 1, dive: true }], [2.2, F]] },
  'Curl and bounce': { at: [0, 8, -6], steps: [[4.5, { y: 0.25, curl: true }], [0.8, {}]] },
  Wave: { steps: [[2.2, {}]] },
};

/** Test room panel: turntable, every move, colour ripple. */
export class Room {
  el = document.createElement('div');
  private queue: Step[] = []; private left = 0; private spin = false; private ci = 0; private zoomBack = 1;
  constructor(private g: Game, private colours: DreamRecipe['tavi'][], leave: () => void) {
    this.el.className = 'panel room'; this.el.hidden = true;
    const row = (label: string, fn: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { fn(b); b.blur(); }; this.el.append(b); return b; };
    const spin = row('Turntable', (b) => { this.setSpin(!this.spin); b.setAttribute('aria-pressed', String(this.spin)); });
    spin.setAttribute('aria-pressed', 'false');
    row('Change colour', () => this.nextColour());
    for (const name of Object.keys(DEMOS)) row(name, () => { if (name !== 'Wave') { this.setSpin(false); spin.setAttribute('aria-pressed', 'false'); } this.play(name); });
    row('Back to the dream', leave).classList.add('leave');
    document.body.append(this.el);
  }
  open(on: boolean) { this.el.hidden = !on; document.body.classList.toggle('in-room', on); if (!on) { this.queue = []; this.g.input.script = null; this.setSpin(false); this.g.tavi.forceFidget = -1; } }
  private setSpin(on: boolean) {
    this.spin = on; this.g.follow.zoom = on ? 0.52 : 1;
    if (on) { this.queue = []; this.g.input.script = null; }
  }
  nextColour() { this.ci = (this.ci + 1) % this.colours.length; this.g.tavi.setColours(this.colours[this.ci]); }
  play(name: string) {
    const d = DEMOS[name], g = this.g;
    if (d.at) {
      g.player.place(new Vector3(...d.at), d.v && new Vector3(...d.v)); g.player.heading = d.yaw ?? 0;
      g.follow.snap(g.player, d.yaw ?? 0); g.tavi.reset();
    }
    g.tavi.forceFidget = name === 'Wave' ? 0 : -1;
    this.queue = d.steps.map((s) => [...s] as Step); this.left = 0; this.g.input.script = null;
  }
  update(dt: number) {
    if (this.el.hidden) return;
    if (this.spin) this.g.input.addLook(dt * 0.7, 0);
    this.left -= dt;
    if (this.left > 0) return;
    const s = this.queue.shift();
    if (s) { this.left = s[0]; this.g.input.script = s[1]; } else if (this.left > -1) { this.left = -9; this.g.input.script = null; this.g.tavi.forceFidget = -1; }
  }
}
