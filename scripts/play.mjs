// Plays the built game at phone size: two scripted laps through every dream, watching for errors, clipping and stalls.
import { open } from './harness.mjs';
const g = await open(); const { page } = g;
await page.evaluate(() => document.body.classList.add('is-touch'));
const seen = []; let shots = 0, lapT = 0, stalls = 0, clip = 0;
for (let i = 0; i < 125; i++) {
  const r = await page.evaluate(() => {
    const g = window.tavi, p = g.player, s = { x: 0, y: 0, jump: false, dive: false, tail: false, curl: false }; let slow = 0, clip = 0;
    for (let k = 0; k < 72; k++) {
      const z = g.world.dreamAt(p.pos), P = p.pos, tz = z === 2 ? P.z + 25 : 0, tx = z === 2 ? 22 * Math.sin((P.z + 25) * 0.011) * (P.z > 100 && P.z < 850 ? 1 : 0) : 0;
      const a = Math.atan2(tx - P.x, tz - P.z) - g.follow.yaw, near = z < 2 && Math.hypot(P.x, P.z) < 3;
      Object.assign(s, { x: near ? 0 : -Math.sin(a), y: near ? 0 : Math.cos(a), dive: z === 1, tail: z === 2 && p.nearSwing && (k % 72) < 50 });
      g.input.script = s; g.update(1 / 60); if (p.speed < 0.5) slow++; if (g.follow.inside && !p.inSolid && p.sinceSolid > 0.95) clip++;
    }
    return { d: g.world.dreamAt(p.pos), mode: p.mode, y: p.pos.y, z: p.pos.z, slow, clip };
  });
  stalls += r.slow > 60 ? 1 : 0; clip += r.clip;
  if (seen[seen.length - 1] !== r.d) seen.push(r.d);
  if (i % 5 === 2 && shots < 14) await g.shot('play-' + String(shots++).padStart(2, '0'));
  lapT += 1.2;
}
const ok = !g.errors.length && !clip && !stalls && seen.join('').includes('01201');
console.log({ load: g.loadMs, dreams: seen.join(' '), simulated: Math.round(lapT) + 's', stalls, clip, errors: g.errors }, ok ? 'PASS' : 'FAIL');
await g.browser.close(); process.exit(ok ? 0 : 1);
