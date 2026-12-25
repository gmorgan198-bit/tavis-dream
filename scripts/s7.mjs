// The same views at each quality level, to compare effects and catch shader errors.
import { open } from './harness.mjs';
const g = await open(); const { go, place, shot, page } = g;
await page.addStyleTag({ content: '.hud,.touch{display:none!important}' });
const views = [
  async () => { await place([20, 60, 60], [0, -10, 0], 3.4); await go(1.2, { y: 1, jump: true }); },
  async () => { await place([0, -30, 40], [0, 0, 0], 3.14); await go(1.5, { y: 1 }); },
  async () => { await place([0, -330, 60], [0, -5, 20], 0); await go(4, { y: 1 }); },
];
let v = 0;
for (const view of views) {
  for (const q of ['low', 'medium', 'high']) {
    await page.evaluate((q) => window.tavi.setQuality(q), q); await view();
    for (let i = 0; i < 7; i++) await page.evaluate(() => window.tavi.draw());
    await shot(`s7-${v}-${q}`);
  }
  v++;
}
console.log(await page.evaluate(() => window.tavi.governor.tier), g.errors); await g.browser.close();
