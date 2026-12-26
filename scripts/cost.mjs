// Processor cost per frame without drawing, at normal speed and slowed 4x to stand in for a phone; plus scene size.
import { open } from './harness.mjs';
const g = await open(); const { page } = g; const cdp = await page.context().newCDPSession(page);
const spots = { volcano: [[20, 40, 90], [0, 0, 0]], eye: [[0, -30, 40], [0, 0, 0]], slope: [[0, -330, 60], [0, -5, 20]], garden: [[70, 1645, 10], [0, 0, 0]], slide: [[71, 1291, 6], [0, 0, 8]], sweets: [[90, 930, 60], [0, 0, 0]], planets: [[0, 4456, 0], [0, 0, 0]], library: [[60, 3572, 20], [0, 0, 0]], ocean: [[-10, 2966, 20], [0, 0, 0]], blossom: [[50, 2312, 20], [0, 0, 0]] };
for (const rate of [1, 4]) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  for (const [n, [p, v]] of Object.entries(spots)) {
    await g.place(p, v, 0);
    const r = await page.evaluate(() => { const t = window.tavi, ms = []; t.input.script = { x: 0, y: 1, jump: false, dive: false, tail: false, curl: false }; for (let i = 0; i < 300; i++) { const a = performance.now(); t.update(1 / 60); ms.push(performance.now() - a); } t.renderer.info.autoReset = false; t.renderer.info.reset(); t.draw(); ms.sort((a, b) => a - b); return { mean: +(ms.reduce((a, b) => a + b) / 300).toFixed(2), p99: +ms[296].toFixed(2), calls: t.renderer.info.render.calls, tris: t.renderer.info.render.triangles }; });
    console.log(`x${rate}`, n, JSON.stringify(r));
  }
}
await g.browser.close();
