// Plays the built game at phone size: a scripted lap through every dream and on into the next, watching for errors, clipping and stalls.
import { open } from './harness.mjs';
const g = await open(); const { page } = g;
await page.evaluate(() => document.body.classList.add('is-touch'));
const programs = () => page.evaluate(() => window.tavi.renderer.info.programs.length); const p0 = await programs(); const seen = []; let shots = 0, T = 0, stalls = 0, clip = 0;
for (let i = 0; i < 330; i++) {
  const r = await page.evaluate(() => {
    const g = window.tavi, p = g.player; let slow = 0, clip = 0;
    for (let k = 0; k < 90; k++) {
      const s = window.taviGuide(g.world, p, g.follow.yaw); if (g.world.dreamAt(p.pos) === 2) s.tail = !!p.nearSwing && k < 60;
      g.input.script = s; g.update(1 / 60); if (p.speed < 0.5) slow++; if (g.follow.inside && !p.inSolid && p.sinceSolid > 0.95) clip++;
    }
    return { d: g.world.dreamAt(p.pos), slow, clip };
  });
  stalls += r.slow > 75 ? 1 : 0; clip += r.clip; T += 1.5;
  if (seen[seen.length - 1] !== r.d) seen.push(r.d);
  if (i % 10 === 2 && shots < 33) await g.shot('play-' + String(shots++).padStart(2, '0'));
}
const ok = !g.errors.length && !clip && !stalls && seen.join('').includes('012567834012');
console.log({ load: g.loadMs, shaders: `${p0} ready, ${await programs()} after`, dreams: seen.join(' '), simulated: T + 's', stalls, clip, errors: g.errors }, ok ? 'PASS' : 'FAIL');
await g.browser.close(); process.exit(ok ? 0 : 1);
