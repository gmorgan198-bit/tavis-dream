import { trouble } from './trouble';
import type { Game } from '../game';

export interface MenuHooks { room(): void; quality(q: string): void; sound(on: boolean): void; calm(on: boolean): void; restart(): void; visit(i: number): void }
export interface Settings { quality: string; sound: boolean; calm: boolean }
export function loadSettings(): Settings {
  const d: Settings = { quality: 'auto', sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
  try { return { ...d, ...JSON.parse(localStorage.getItem('tavi') ?? '{}') }; } catch { return d; }
}
const save = (s: Settings) => { try { localStorage.setItem('tavi', JSON.stringify(s)); } catch { /* private mode */ } };

/** Title screen, shown while the world is built. Resolves on the first tap. */
export function titleScreen() {
  const el = document.createElement('div'); el.className = 'title';
  el.innerHTML = `<h1>${"Tavi's Dream".split(' ').map((w) => `<span>${w}</span>`).join(' ')}</h1><p>Nothing to win. Just run, fall, swim and fly.</p><button disabled>Falling asleep…</button>`;
  document.body.append(el);
  const b = el.querySelector('button')!;
  return {
    el, progress: (x: number) => { b.textContent = `Falling asleep… ${Math.round(x * 100)}%`; },
    ready: () => new Promise<void>((done) => {
      b.disabled = false; b.textContent = 'Dream'; b.focus({ preventScroll: true });
      b.onclick = () => { el.classList.add('gone'); setTimeout(() => el.remove(), 950); done(); };
    }),
    show: (t: string) => { b.textContent = t; },
  };
}

export class Menu {
  hud = document.createElement('div'); el = document.createElement('div');
  constructor(g: Game, public s: Settings, h: MenuHooks, dreams: { i: number; title: string }[]) {
    this.hud.className = 'hud'; this.hud.innerHTML = '<button aria-label="Menu">Menu</button>';
    this.el.className = 'panel menu'; this.el.hidden = true;
    this.el.innerHTML = `<div class="row head"><h2>Paused</h2><button data-a="close">Keep dreaming</button></div>
<div class="row dreams"><b>Go to</b>${dreams.map((d) => `<button data-d="${d.i}">${d.title}</button>`).join('')}</div>
<div class="row"><b>Quality</b><button data-q="auto">Auto</button><button data-q="low">Low</button><button data-q="medium">Medium</button><button data-q="high">High</button></div>
<div class="row"><b>Sound</b><button data-s="1">On</button><button data-s="0">Off</button></div>
<div class="row"><b>Camera</b><button data-c="0">Lively</button><button data-c="1">Calm</button></div>
<div class="row"><button data-a="room">Tavi's test room</button><button data-a="restart">Fall from the top</button><button data-a="report">Problem report</button></div>
<p><b>Jump</b> again in the air to flap, hold to glide. <b>Dive</b>: tap in the air to land skiing, hold to swim into anything. <b>Tail</b>: somersault, or hold near a glowing hook to swing. <b>Curl</b>: hold to be a ball; the ground you hit turns bouncy.</p>
<p>Keys: WASD, Space jump, Shift dive, E tail, C curl, click for mouse look. Gamepad: A jump, X dive, Y tail, B curl.</p>`;
    document.body.append(this.hud, this.el);
    const mark = () => {
      this.el.querySelectorAll<HTMLElement>('[data-q]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.q === s.quality)));
      this.el.querySelectorAll<HTMLElement>('[data-s]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.s === '1') === s.sound)));
      this.el.querySelectorAll<HTMLElement>('[data-c]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.c === '1') === s.calm)));
      save(s);
    };
    mark();
    this.hud.firstElementChild!.addEventListener('click', () => this.toggle());
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.q) { s.quality = d.q; h.quality(d.q); }
      if (d.s) { s.sound = d.s === '1'; h.sound(s.sound); }
      if (d.c) { s.calm = d.c === '1'; h.calm(s.calm); }
      if (d.d) { this.toggle(false); h.visit(+d.d); }
      if (d.a === 'close') this.toggle(false);
      if (d.a === 'report') trouble.show('Problem report', 'Copy this and paste it to Claude if something looks wrong. It stays on this device.');
      if (d.a === 'room') { this.toggle(false); h.room(); }
      if (d.a === 'restart') { this.toggle(false); h.restart(); }
      mark();
    });
    addEventListener('keydown', (e) => { if (e.code === 'Escape' || e.code === 'KeyP') this.toggle(); });
    void g;
  }
  get open() { return !this.el.hidden; }
  toggle(on = this.el.hidden) { this.el.hidden = !on; if (on) document.exitPointerLock?.(); }
}
