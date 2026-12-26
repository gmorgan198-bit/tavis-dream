import type { DreamRecipe } from '../dreams/recipe';
import type { EventName, Mode } from '../sim/player';
import { rng } from '../core/math';

export interface SoundState { speed: number; mode: Mode; grounded: boolean; turn: number; under: boolean; solid: boolean; cloud: number }
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * All sound is synthesised as it plays. The music never loops: chords drift through the dream's scale, and
 * how Tavi moves decides how busy and bright it gets. Move sounds are tuned to the same scale.
 */
export class Sound {
  private out: GainNode; private bus: GainNode; private room: GainNode; private muffle: BiquadFilterNode;
  private noise: AudioBuffer;
  private wind; private water; private snow;
  private pads: { a: OscillatorNode; b: OscillatorNode; g: GainNode; f: BiquadFilterNode }[] = [];
  private rand = rng(77); private beat = 0; private nextBeat = 0; private step = 2; private chord = [0, 2, 4, 6]; private busy = 0;
  private dream: DreamRecipe | null = null; private last: Partial<Record<EventName, number>> = {}; private volume = 0.8; private duck = 1;

  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx, len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = this.rand() * 2 - 1;
    this.out = this.gain(0); const squash = c.createDynamicsCompressor(); squash.threshold.value = -16; squash.ratio.value = 5; squash.attack.value = 0.008; squash.release.value = 0.25;
    this.muffle = c.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 16000; this.muffle.Q.value = 0.4;
    this.bus = this.gain(1); this.bus.connect(this.muffle).connect(squash).connect(this.out).connect(c.destination);
    // A soft, wide hall made from fading noise.
    const verb = c.createConvolver(), n = Math.floor(c.sampleRate * 2.2), ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += ((this.rand() * 2 - 1) - lp) * (0.55 - 0.45 * k); q[i] = lp * (1 - k) ** 3 * Math.min(1, i / 400); } }
    verb.buffer = ir; this.room = this.gain(0.55); this.room.connect(verb).connect(this.bus);
    this.wind = this.hiss('bandpass', 400, 0.7); this.water = this.hiss('lowpass', 380, 3); this.snow = this.hiss('highpass', 3200, 0.5);
    for (let i = 0; i < 4; i++) {
      const g = this.gain(0), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 0.6;
      const a = c.createOscillator(), b = c.createOscillator(); a.type = 'triangle'; b.type = 'sawtooth'; b.detune.value = 5 + i * 2; a.detune.value = -4 - i;
      const half = this.gain(0.22); a.connect(f); b.connect(half).connect(f); f.connect(g); this.send(g, 0.6); a.start(); b.start(); this.pads.push({ a, b, g, f });
    }
  }
  private gain(v: number) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  private send(n: AudioNode, wet: number) { n.connect(this.bus); const s = this.gain(wet); n.connect(s).connect(this.room); return s; }
  private hiss(type: BiquadFilterType, freq: number, q: number) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = this.gain(0);
    s.connect(f).connect(g).connect(this.bus); s.start(0, this.rand()); return { f, g };
  }
  setOn(on: boolean) { this.volume = on ? 0.8 : 0; }
  /** Quieter while the menu is open. */
  setDuck(k: number) { this.duck = k; this.fade(); }
  private fade() { this.out.gain.setTargetAtTime(this.volume * this.duck, this.ctx.currentTime, 0.12); }

  /** Pitch of a scale step, which may run past the octave either way. */
  private note(step: number, octave = 0) {
    const m = this.dream!.music, n = m.scale.length, o = Math.floor(step / n);
    return hz(m.root + 12 * (o + octave) + m.scale[step - o * n]);
  }

  update(dt: number, r: DreamRecipe, s: SoundState) {
    const t = this.ctx.currentTime; this.fade();
    if (this.dream !== r) { this.dream = r; this.beat = 0; this.nextBeat = Math.max(this.nextBeat, t + 0.05); }
    const fast = clamp01((s.speed - 6) / 34), set = (p: AudioParam, v: number, k = 0.12) => p.setTargetAtTime(v, t, k);
    this.busy += (clamp01(s.speed / 26) - this.busy) * Math.min(1, dt * 0.8);
    set(this.wind.g.gain, s.under || s.solid ? 0 : fast * fast * 0.34 + s.cloud * 0.07); set(this.wind.f.frequency, 260 + 950 * fast);
    set(this.water.g.gain, s.under || s.solid ? 0.05 + 0.2 * clamp01(s.speed / 20) : 0); set(this.water.f.frequency, 220 + 420 * clamp01(s.speed / 20));
    set(this.snow.g.gain, s.mode === 'ski' && s.grounded ? 0.02 + 0.09 * clamp01(Math.abs(s.turn) * 0.6 + fast * 0.4) : 0, 0.05);
    set(this.muffle.frequency, s.solid ? 900 : s.under ? 2300 : 16000, 0.15);
    for (const p of this.pads) set(p.f.frequency, 420 + 900 * this.busy + (r.music.voice === 'glass' ? 260 : 0), 0.6);
    // Schedule a little ahead, so a slow frame never makes the music stumble. After a pause, start afresh.
    if (this.nextBeat < t - 0.5) this.nextBeat = t + 0.05;
    while (this.nextBeat < t + 0.25) { this.play(this.nextBeat); this.nextBeat += 60 / r.music.tempo / 2; this.beat++; }
  }

  private play(t: number) {
    const m = this.dream!.music, n = m.scale.length, q = this.rand;
    if (this.beat % 16 === 0) {
      const base = [0, 3, 1, 4, 2][Math.floor(q() * 5)] % n; this.chord = [base, base + 2, base + 4, base + (n > 5 ? 6 : 5)];
      this.pads.forEach((p, i) => {
        const f = this.note(this.chord[i], i === 0 ? -1 : 0);
        for (const o of [p.a, p.b]) { o.frequency.cancelScheduledValues(t); o.frequency.setTargetAtTime(f, t + 0.45, 0.02); }
        // Each voice breathes out, changes note, and breathes back in.
        p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0.004, t, 0.13); p.g.gain.setTargetAtTime([0.13, 0.075, 0.065, 0.045][i], t + 0.5 + i * 0.12, 0.7);
      });
    }
    const strong = this.beat % 4 === 0, chance = (strong ? 0.5 : 0.16) + this.busy * (strong ? 0.4 : 0.42);
    if (q() < chance) {
      this.step += Math.round((q() - 0.5) * 4.4); if (q() < 0.3) this.step = this.chord[Math.floor(q() * 4)] + (q() < 0.5 ? n : 0);
      this.step = Math.max(-1, Math.min(n * 2, this.step));
      this.voice(t, this.note(this.step, 1), 0.09 + 0.05 * q() + (strong ? 0.03 : 0), q() * 1.2 - 0.6);
    }
    if (this.busy > 0.35 && this.beat % 2 === 0) this.thump(t, this.note(this.chord[0], -1), 0.12 * this.busy);
  }

  /** One melody note in the dream's own voice. */
  private voice(t: number, f: number, v: number, pan = 0) {
    const c = this.ctx, kind = this.dream!.music.voice, g = this.gain(0), p = c.createStereoPanner(); p.pan.value = pan;
    const o = c.createOscillator(); let end = t + 2.6;
    if (kind === 'glass') {
      const mod = c.createOscillator(), depth = this.gain(0); mod.frequency.value = f * 3.5; depth.gain.setValueAtTime(f * 1.4, t); depth.gain.exponentialRampToValueAtTime(f * 0.02, t + 0.9);
      mod.connect(depth).connect(o.frequency); mod.start(t); end = t + 3.4; mod.stop(end);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0004, end); o.connect(g);
    } else if (kind === 'toy') {
      // Music box: a small bright tine and a lower body.
      const hi = c.createOscillator(), hg = this.gain(0); hi.frequency.value = f * 4.02; hg.gain.setValueAtTime(v * 0.35, t); hg.gain.exponentialRampToValueAtTime(0.0004, t + 0.22); hi.connect(hg).connect(g); hi.start(t); hi.stop(t + 0.25);
      end = t + 1.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 1.1, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0004, end); o.connect(g);
    } else if (kind === 'chip') {
      // Old console: a square wave that skips up to its chord notes, too fast to hear as steps.
      o.type = 'square'; end = t + 0.62; for (let i = 0; i < 12; i++) o.frequency.setValueAtTime(f * [1, 1.5, 2][i % 3], t + i * 0.045);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.42, t + 0.003); g.gain.setValueAtTime(v * 0.34, t + 0.09); g.gain.exponentialRampToValueAtTime(0.0004, end); o.connect(g);
    } else if (kind === 'pluck') {
      o.type = 'sawtooth'; const l = c.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = 2.5; l.frequency.setValueAtTime(Math.min(9000, f * 7), t); l.frequency.exponentialRampToValueAtTime(f * 1.1, t + 0.28);
      end = t + 1.1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.85, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, end); o.connect(l).connect(g);
    } else {
      o.type = 'triangle'; const vib = c.createOscillator(), vd = this.gain(f * 0.006); vib.frequency.value = 4.6; vib.connect(vd).connect(o.frequency); vib.start(t); vib.stop(end);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 1.15, t + 0.09); g.gain.setTargetAtTime(0, t + 0.3, 0.45); o.connect(g);
    }
    o.frequency.value = f; o.start(t); o.stop(end); g.connect(p); this.tidy(o, p, this.send(p, 0.8));
  }
  private tidy(src: AudioScheduledSourceNode, ...nodes: AudioNode[]) { src.onended = () => { for (const n of nodes) n.disconnect(); }; }
  /** A soft tone that slides from one pitch to another. */
  private slide(t: number, f0: number, f1: number, len: number, v: number, type: OscillatorType = 'sine') {
    const o = this.ctx.createOscillator(), g = this.gain(0); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g); o.start(t); o.stop(t + len + 0.02); this.tidy(o, g, this.send(g, 0.35));
  }
  private thump(t: number, f: number, v: number) { this.slide(t, f * 2.2, f, 0.32, v); }
  /** A breath of filtered noise. */
  private puff(t: number, f0: number, f1: number, len: number, v: number) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.gain(0); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 0.9;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * 0.25); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    s.connect(f).connect(g); s.start(t, this.rand() * 1.5, len + 0.05); this.tidy(s, g, this.send(g, 0.25));
  }

  event(type: EventName, power: number, r: DreamRecipe) {
    this.dream ??= r; const t = this.ctx.currentTime + 0.005, v = Math.min(1.3, 0.5 + power * 0.5);
    if (t - (this.last[type] ?? -9) < 0.09) return; this.last[type] = t;
    const c = this.chord, n = (i: number, o = 1) => this.note(c[i % 4], o);
    switch (type) {
      case 'jump': this.slide(t, n(0, 0), n(2, 0) * 1.5, 0.24, 0.16 * v); break;
      case 'flap': this.puff(t, 300, 900, 0.2, 0.3); this.slide(t, n(1, 0), n(2, 0), 0.18, 0.08); break;
      case 'glide': this.puff(t, 250, 1300, 0.45, 0.28 * v); break;
      case 'land': if (power > 0.12) { this.thump(t, 62, 0.3 * v); this.puff(t, 900, 250, 0.16, 0.14 * v); } break;
      case 'bounce': this.slide(t, n(0, 0) * 0.75, n(0, 1), 0.38, 0.26 * v); this.thump(t, 80, 0.2 * v); break;
      case 'dive': this.puff(t, 1400, 350, 0.35, 0.22); break;
      case 'enter': this.puff(t, 2200, 200, 0.6, 0.42 * v); for (let i = 0; i < 3; i++) this.slide(t + i * 0.06, n(3 - i, 0), n(3 - i, 0) * 0.7, 0.3, 0.09); break;
      case 'breach': this.puff(t, 300, 2600, 0.5, 0.4 * v); for (let i = 0; i < 4; i++) this.voice(t + i * 0.07, n(i), 0.12); break;
      case 'grab': this.slide(t, n(2, 0), n(1, 0), 0.16, 0.15, 'triangle'); break;
      case 'release': this.puff(t, 350, 1700, 0.45, 0.3 * v); this.voice(t, n(2), 0.12); break;
      case 'flip': for (let i = 0; i < 3; i++) this.slide(t + i * 0.075, n(i), n(i) * 1.02, 0.2, 0.09); break;
      case 'bloom': for (let i = 0; i < 5; i++) this.voice(t + i * 0.055, this.note(c[0] + i * 2, 1), 0.1, i * 0.25 - 0.5); break;
      case 'curl': this.slide(t, n(1, 0) * 1.4, n(0, 0), 0.13, 0.13); break;
      case 'ski': this.puff(t, 2600, 4200, 0.4, 0.14); break;
      case 'wrap': break;
    }
  }
}
