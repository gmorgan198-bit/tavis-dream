// Clicks every button in the test room, checks each move really happens.
import { open } from './harness.mjs';
const g = await open({ query: 'test&room' }); const { page, go } = g;
const expectMode = { Run: 'run', Jump: 'air', Dive: 'dive', 'Ear glide': 'glide', 'Tail swing': 'swing', Ski: 'ski', 'Otter swim': 'swim', 'Swim through ground': 'swim', 'Curl and bounce': 'ball' };
let bad = 0;
for (const b of await page.$$eval('.room button', (x) => x.map((e) => e.textContent))) {
  if (/Back/.test(b)) continue;
  await page.evaluate((b) => [...document.querySelectorAll('.room button')].find((e) => e.textContent === b).click(), b);
  const r = await page.evaluate(() => { const g = window.tavi, seen = {}; let spin = 0; for (let i = 0; i < 260; i++) { g.update(1 / 60); seen[g.player.mode] = 1; spin = Math.max(spin, g.player.spin); } return { seen: Object.keys(seen), spin, solid: g.player.mode }; });
  const want = expectMode[b]; const ok = !want || r.seen.includes(want); if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', b, r.seen.join(' '), b === 'Somersault' ? 'spin ' + r.spin.toFixed(1) : '');
}
await page.evaluate(() => { const r = window.taviRoom; [...document.querySelectorAll('.room button')].find((e) => /Turntable/.test(e.textContent)).click(); r.nextColour(); });
await page.evaluate(() => { document.body.classList.add('is-touch'); for (let i = 0; i < 100; i++) window.tavi.update(1 / 60); });
await g.shot('room-1');
await page.evaluate(() => { window.taviRoom.nextColour(); for (let i = 0; i < 45; i++) window.tavi.update(1 / 60); });
await g.shot('room-2');
void go; console.log(g.errors, bad ? 'FAILED ' + bad : 'all moves ok'); await g.browser.close();
