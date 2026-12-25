// Crystal and eye close up, reflections off then on.
import { open } from './harness.mjs';
const g = await open(); const { go, place, shot, page } = g;
await page.addStyleTag({ content: '.hud,.touch{display:none!important}' });
await page.evaluate(() => window.tavi.setQuality('high'));
let v = 0;
for (const view of [async () => { await place([14, -108, -26], [0, 0, 0], -0.5); await go(0.6, {}); }, async () => { await place([0, 14, 16], [0, 0, 0], 3.14); await go(1, {}); }]) {
  await view();
  for (const on of [false, true]) {
    await page.evaluate((on) => { const t = window.tavi; t.reflect = on; for (let i = 0; i < 7; i++) t.draw(); }, on);
    await shot(`s7b-${v}-${on ? 'on' : 'off'}`);
  }
  v++;
}
console.log(g.errors); await g.browser.close();
