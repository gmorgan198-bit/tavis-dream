import { clamp } from './math';
import { noControls, type Controls } from '../sim/player';

export interface Frame extends Controls { lookX: number; lookY: number; menu: boolean }
const KEYS: Record<string, keyof Controls | 'up' | 'down' | 'left' | 'right'> = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', ShiftLeft: 'dive', ShiftRight: 'dive', KeyK: 'dive', KeyE: 'tail', KeyJ: 'tail', KeyC: 'curl', KeyQ: 'curl', KeyL: 'curl',
};
export type ButtonName = 'jump' | 'dive' | 'tail' | 'curl';

let padsAllowed = true;
/** Some apps show the game in a frame where asking for gamepads is an error. Ask once, then play without. */
function pads(): (Gamepad | null)[] {
  if (!padsAllowed) return [];
  try { return navigator.getGamepads?.() ?? []; } catch { padsAllowed = false; return []; }
}

/** Merges touch, gamepad, keyboard and mouse into one set of controls. */
export class Input {
  private held = new Set<string>();
  private mouse = { jump: false, dive: false, tail: false, curl: false };
  private lx = 0; private ly = 0;
  touch = noControls();
  /** Set by tests to play scripted input through the real game. */
  script: Partial<Frame> | null = null;
  lastDevice: 'touch' | 'pad' | 'keys' = 'keys';
  private menuWas = false;
  sensitivity = 1;

  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => { if (KEYS[e.code]) { this.held.add(e.code); this.lastDevice = 'keys'; if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); } });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.release());
    document.addEventListener('visibilitychange', () => this.release());
    el.addEventListener('mousedown', (e) => {
      if (this.lastDevice === 'touch') return;
      if (document.pointerLockElement !== el) { try { void (el.requestPointerLock() as unknown as Promise<void>)?.catch?.(() => {}); } catch { /* not allowed here */ } return; }
      if (e.button === 0) this.mouse.tail = true;
      if (e.button === 2) this.mouse.dive = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.tail = false; if (e.button === 2) this.mouse.dive = false; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === el) this.addLook(clamp(e.movementX, -120, 120) * 0.0024, clamp(e.movementY, -120, 120) * 0.0021);
    });
  }
  release() { this.held.clear(); Object.assign(this.touch, noControls()); this.mouse = { jump: false, dive: false, tail: false, curl: false }; }
  addLook(x: number, y: number) { this.lx += x * this.sensitivity; this.ly += y * this.sensitivity; }

  read(dt: number): Frame {
    const f: Frame = { ...noControls(), lookX: this.lx, lookY: this.ly, menu: false };
    this.lx = this.ly = 0;
    const on = (n: string) => { for (const k of this.held) if (KEYS[k] === n) return true; return false; };
    f.x = +on('right') - +on('left'); f.y = +on('up') - +on('down');
    for (const b of ['jump', 'dive', 'tail', 'curl'] as const) f[b] = on(b) || this.mouse[b] || this.touch[b];
    if (Math.hypot(this.touch.x, this.touch.y) > 0.02) { f.x = this.touch.x; f.y = this.touch.y; }
    for (const p of pads()) {
      if (!p || !p.connected || p.axes.length < 2) continue;
      const [mx, my] = stick(p.axes[0], p.axes[1]), [cx, cy] = stick(p.axes[2] ?? 0, p.axes[3] ?? 0);
      const b = (i: number) => !!p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.35);
      if (mx || my) { f.x = mx; f.y = -my; this.lastDevice = 'pad'; }
      f.lookX += cx * 2.7 * dt; f.lookY += cy * 1.9 * dt;
      f.jump ||= b(0); f.dive ||= b(2) || b(7); f.tail ||= b(3) || b(5); f.curl ||= b(1) || b(6);
      const m = b(9); if (m && !this.menuWas) f.menu = true; this.menuWas = m;
      break;
    }
    if (this.script) Object.assign(f, this.script);
    return f;
  }
}
/** Round dead zone with a gentle curve, so small pushes are precise. */
export function stick(x: number, y: number): [number, number] {
  const m = Math.hypot(x, y), dz = 0.16;
  if (m < dz) return [0, 0];
  const k = clamp((m - dz) / (0.94 - dz), 0, 1);
  const s = (k * (0.55 + 0.45 * k)) / m;
  return [x * s, y * s];
}
