// Views of the two newest dreams.
import { open } from './harness.mjs';
const g = await open(); const { go, shot, page } = g; await page.addStyleTag({ content: '.hud,.touch,.name{display:none!important}' });
await page.evaluate(() => window.tavi.setQuality('medium'));
const at = async (n, p, yaw, pitch = 0.2, sec = 0.7) => { await g.place(p, [0, 0, 0], yaw); await go(sec); await page.evaluate(([y, q]) => { const f = window.tavi.follow; f.yaw = y; f.pitch = q; f.idle = 0; window.tavi.update(1 / 60); }, [yaw, pitch]); await shot('new-' + n); };
const D = Math.PI / 180;
await at('00', [40, 1640, -60], -37 * D, 0.1, 1.5); await at('01', [100, 1645, 40], 200 * D, 0.05, 2); await at('01b', [40, 1650, -100], -38 * D, -0.12, 0.6); await at('02', [0, 1900, -40], 0, 0.7); await at('03', [40, 1665, -60], -100 * D, 0.1); await at('04', [-70, 1660, -40], 60 * D, -0.2);
await at('05', [0, 1640, 10], 20 * D, 0.5, 1.4); await at('06', [18, 1375, 0], 90 * D, 0.8); await at('07', [40, 1306, -20], 60 * D, 0.35, 1.4); await at('08', [71, 1291, 6], 0, 0.3, 1.2); await at('09', [-71, 1235, 0], 180 * D, 0.3, 1);
await at('10', [-124, 1155, 60], 180 * D, 0.15); await at('11', [110, 925, 60], 240 * D, 0.1, 1.5); await at('12', [-60, 930, -60], 45 * D, -0.1, 1.5); await at('12b', [-60, 960, 60], 57 * D, -0.15, 0.6); await at('13', [118, 1015, -78], 0, 0.1, 0.5);
console.log(g.loadMs, await page.evaluate(() => { const i = window.tavi.renderer.info; return i.memory; }), g.errors); await g.browser.close();
