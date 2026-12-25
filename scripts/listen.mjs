// Renders the sound engine offline and measures it: level, clipping, silence, and whether it stays in key.
import { open } from './harness.mjs';
const g = await open({ query: 'test' });
const out = await g.page.evaluate(async () => {
  const res = [], recipes = window.tavi.world.loop.recipes, SEC = 24, SR = 32000;
  const go = async (r, name, state, events) => {
    const c = new OfflineAudioContext(2, SEC * SR, SR), s = new window.TaviSound(c); s.setOn(true);
    for (let t = 0; t < SEC; t += 0.05) c.suspend(t).then(() => { s.update(0.05, r, state(t)); const e = events[Math.round(t * 20)]; if (e) s.event(e, 1, r); c.resume(); });
    const b = await c.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1); let peak = 0, sum = 0, bad = 0, jump = 0, quiet = 0, run = 0;
    for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (!(v >= 0)) bad++; peak = Math.max(peak, v); sum += L[i] * L[i]; if (i) jump = Math.max(jump, Math.abs(L[i] - L[i - 1])); if (i > SR * 3 && v < 0.0008) { run++; quiet = Math.max(quiet, run); } else run = 0; }
    // Energy at each semitone, to see whether the music stays in the dream's scale.
    const pc = new Array(12).fill(0); for (let m = 55; m < 91; m++) { const f = 440 * 2 ** ((m - 69) / 12), k = 2 * Math.cos(2 * Math.PI * f / SR); const N = 8192; for (let o = SR * 4; o + N < L.length; o += SR) { let a = 0, z = 0; for (let i = 0; i < N; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N), q = L[o + i] * w + k * a - z; z = a; a = q; } pc[m % 12] += a * a + z * z - k * a * z; } }
    const tot = pc.reduce((a, b) => a + b, 0), scale = new Set(r.music.scale.map((x) => (x + r.music.root) % 12)); let inKey = 0; pc.forEach((e, i) => { if (scale.has(i)) inKey += e; });
    res.push({ name: r.id + ' ' + name, peak: +peak.toFixed(3), rmsDb: +(10 * Math.log10(sum / L.length)).toFixed(1), step: +jump.toFixed(3), longestSilence: +(quiet / SR).toFixed(2), inKey: Math.round(100 * inKey / tot) + '%', scaleShare: Math.round(100 * scale.size / 12) + '%', bad });
  };
  const base = { speed: 0, mode: 'run', grounded: true, turn: 0, under: false, solid: false, cloud: 0 };
  const all = ['jump', 'flap', 'glide', 'land', 'bounce', 'dive', 'enter', 'breach', 'grab', 'release', 'flip', 'bloom', 'curl', 'ski'], ev = {}; all.forEach((e, i) => { ev[80 + i * 20] = e; });
  const storm = {}; for (let i = 60; i < 460; i += 2) storm[i] = all[(i / 2) % 14];
  await Promise.all(recipes.map((r) => go(r, 'idle', () => base, {})));
  await Promise.all(recipes.map((r, i) => go(r, 'moves', (t) => ({ ...base, speed: 12 + 14 * Math.sin(t) ** 2, mode: i === 2 ? 'ski' : 'air', under: i === 1 }), ev)));
  await go(recipes[2], 'worst', () => ({ ...base, speed: 45, mode: 'ski', turn: 2 }), storm);
  return res;
});
console.table(out); console.log(g.errors); await g.browser.close();
process.exit(out.every((o) => o.peak < 1 && !o.bad && o.longestSilence < 3) ? 0 : 1);
