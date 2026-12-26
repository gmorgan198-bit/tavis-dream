// Views of the newest dreams. Give a letter to see one dream: s(pace) l(ibrary) p(ixel) b(loom) k(aleidoscope cloud).
import { open } from './harness.mjs';
const only = process.argv[2] ?? 'slpbk', tier = process.argv[3] ?? 'medium', D = Math.PI / 180;
const g = await open(); const { go, shot, page } = g; await page.addStyleTag({ content: '.hud,.touch,.name{display:none!important}' });
await page.evaluate((q) => window.tavi.setQuality(q), tier);
const at = async (n, p, yaw, pitch = 0.2, sec = 0.7, c = {}) => { if (!only.includes(n[0])) return; await g.place(p, [0, 0, 0], yaw * D); await go(sec, c); await page.evaluate(([y, q]) => { const f = window.tavi.follow; if (y !== null) f.yaw = y; f.pitch = q; f.idle = 0; window.tavi.update(1 / 60); }, [c.keep ? null : yaw * D, pitch]); await shot('new-' + n); };
await at('s0', [0, 4456, 0], 60, 0.15, 1.6); await at('s1', [0, 4456, 0], 200, 0.3, 4.5, { y: 1, keep: 1 }); await at('s2', [-10, 4455, -4], 245, 0.1, 1.6); await at('s3', [26, 4376, 96], 30, 0.2, 1.8); await at('s4', [96, 4312, 40], 30, 0.3, 2); await at('s5', [22, 4270, -52], 130, -0.1, 1.5);
await at('s6', [19, 4448, 2], 100, 0.25, 1.2); await at('s7', [19, 4448, 6], 66, 0.2, 2.6, { y: 1, keep: 1 });
await at('l0', [60, 3572, 20], 200, 0.05, 1.5); await at('l1', [40, 3700, -40], 30, 0.6, 0.5); await at('l2', [38, 3590, 66], 60, 0.1, 1.2); await at('l3', [68, 3580, 24], 20, 0.35, 1.5); await at('l4', [64, 3575, -38], 110, -0.1, 1.5); await at('l5', [-60, 3575, 40], 300, -0.15, 1.5);
await at('p0', [-10, 2966, 20], 20, 0.12, 1.5); await at('p1', [30, 3010, -30], 40, 0.35, 0.6); await at('p2', [-50, 2966, 60], 230, 0.05, 1.5); await at('p3', [0, 2968, 20], 45, 0.0, 2.2, { dive: true, y: 0.3 }); await at('p4', [64, 2985, 48], 150, 0.15, 1.5); await at('p5', [96, 2966, -30], 0, 0.1, 1.5);
await at('b0', [48, 2312, 20], 230, 0.1, 1.5); await at('b1', [60, 2400, 30], 220, 0.6, 0.4); await at('b2', [50, 2320, 45], 40, 0.05, 1.2); await at('b3', [-80, 2312, 30], 100, 0.3, 1.5, { y: 0.4 }); await at('b4', [10, 2330, -34], 340, 0.25, 0.4); await at('b5', [-60, 2312, -80], 210, -0.25, 1.5);
await at('k0', [0, 4720, 0], 30, 0.8, 0.6); await at('k1', [0, 3315, 0], 30, 0.05, 0.4); await at('k2', [0, 3315, 0], 30, 0.4, 0.4);
console.log(g.loadMs, await page.evaluate(() => window.tavi.renderer.info.memory), g.errors); await g.browser.close();
