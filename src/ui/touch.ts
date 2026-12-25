import type { ButtonName, Input } from '../core/input';
import { clamp } from '../core/math';

const ICONS: Record<ButtonName, string> = {
  jump: '<path d="M8 25c-6-2-7-14 1-15 5 0 7 4 7 8 0-4 2-8 7-8 8 1 7 13 1 15"/><path d="M16 27V16"/>',
  dive: '<path d="M16 4v16M10 14l6 7 6-7"/><path d="M4 26c4-4 8 3 12 0s8-3 12 0"/>',
  tail: '<path d="M7 28C6 14 14 8 20 9c6 2 5 10 0 10-4 0-4-5-1-5"/><path d="M4 5h24"/>',
  curl: '<path d="M27 16a11 11 0 1 1-11-11c7 0 9 6 8 10-1 5-9 7-12 3-2-4 2-7 5-5"/>',
};

/** Floating stick on the left, four large buttons on the right, drag anywhere else on the right to look. */
export class TouchControls {
  el = document.createElement('div');
  private btns = {} as Record<ButtonName, HTMLElement>;
  constructor(private input: Input, private canvas: HTMLElement) {
    this.el.className = 'touch';
    this.el.innerHTML = `<div class="stick"><i></i></div>` + (['jump', 'dive', 'tail', 'curl'] as const)
      .map((b) => `<button class="btn b-${b}" data-b="${b}" aria-label="${b}"><svg viewBox="0 0 32 32">${ICONS[b]}</svg><span>${{ jump: 'jump · glide', dive: 'dive · swim', tail: 'tail', curl: 'curl' }[b]}</span></button>`).join('');
    document.body.append(this.el);
    const stick = this.el.querySelector<HTMLElement>('.stick')!, nub = stick.firstElementChild as HTMLElement;
    this.el.querySelectorAll<HTMLElement>('.btn').forEach((b) => {
      const name = b.dataset.b as ButtonName; this.btns[name] = b;
      const set = (v: boolean) => { input.touch[name] = v; b.classList.toggle('on', v); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } set(true); navigator.vibrate?.(8); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    let sid = -1, ox = 0, oy = 0, lid = -1, px = 0, py = 0;
    const R = 58;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      input.lastDevice = 'touch'; document.body.classList.add('is-touch');
      e.preventDefault();
      if (e.clientX < innerWidth * 0.45 && sid < 0) {
        sid = e.pointerId; ox = Math.max(e.clientX, R + 8); oy = clamp(e.clientY, R + 8, innerHeight - R - 8);
        stick.style.transform = `translate(${ox}px,${oy}px)`; stick.classList.add('on');
      } else if (lid < 0) { lid = e.pointerId; px = e.clientX; py = e.clientY; }
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerId === sid) {
        let dx = e.clientX - ox, dy = e.clientY - oy; const m = Math.hypot(dx, dy);
        // The base follows a thumb that wanders too far, so direction never sticks.
        if (m > R * 1.35) { const k = (m - R * 1.35) / m; ox += dx * k; oy += dy * k; dx -= dx * k; dy -= dy * k; stick.style.transform = `translate(${ox}px,${oy}px)`; }
        const l = Math.hypot(dx, dy) || 1, s = clamp((l - 6) / (R - 10), 0, 1);
        input.touch.x = (dx / l) * s; input.touch.y = (-dy / l) * s;
        const c = Math.min(l, R); nub.style.transform = `translate(${(dx / l) * c}px,${(dy / l) * c}px)`;
      } else if (e.pointerId === lid) { input.addLook((e.clientX - px) * 0.0058, (e.clientY - py) * 0.0046); px = e.clientX; py = e.clientY; }
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId === sid) { sid = -1; input.touch.x = input.touch.y = 0; stick.classList.remove('on'); nub.style.transform = ''; }
      if (e.pointerId === lid) lid = -1;
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  /** Lights the tail button when a swing is in reach. */
  hint(near: boolean) { this.btns.tail.classList.toggle('near', near); }
}
