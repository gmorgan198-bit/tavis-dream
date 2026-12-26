// Things that go wrong on real phones: the game must start anyway, or say why not.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { resolve } from 'node:path';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const log = {}, size = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const visit = async (args, init, tap) => {
  const b = await pw.chromium.launch({ args }), p = await (await b.newContext(size)).newPage(); if (init) await p.addInitScript(init);
  await p.goto('file://' + resolve('docs/index.html')); await p.waitForFunction(() => document.querySelector('.trouble') || document.body.dataset.ready, null, { timeout: 40000 });
  if (tap) { await p.locator('.title button').tap(); await p.waitForTimeout(2500); }
  return { b, p };
};
const gl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
await Promise.all([
  (async () => { const { b, p } = await visit(gl, () => { Element.prototype.requestFullscreen = () => new Promise(() => {}); }, true); log['starts when fullscreen never answers'] = await p.evaluate(() => window.tavi.time) > 0;
    await p.evaluate(() => { window.tavi.update = () => { throw new Error('pretend fault'); }; }); await p.waitForTimeout(1500); log['fault while playing is shown'] = /pretend fault/.test(await p.locator('.trouble').textContent()); await b.close(); })(),
  (async () => { const { b, p } = await visit(['--disable-gpu', '--disable-3d-apis']); log['no 3D graphics is explained'] = /WebGL/.test(await p.locator('.trouble').textContent()); await p.screenshot({ path: 'shots/trouble.png' }); await b.close(); })(),
]);
await Promise.all([
  (async () => { const { b, p } = await visit(gl, () => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, o) { return o?.powerPreference === 'high-performance' ? null : f.call(this, t, o); }; }, true); log['starts when fast graphics are refused'] = await p.evaluate(() => window.tavi.time) > 0; await b.close(); })(),
  (async () => { const { b, p } = await visit(gl, () => { WebGL2RenderingContext.prototype.checkFramebufferStatus = () => 0; }, true); log['falls back to Low without glow'] = await p.evaluate(() => window.tavi.time > 0 && window.tavi.governor.tier.name === 'low'); await b.close(); })(),
]);
console.log(log); process.exit(Object.values(log).length === 5 && Object.values(log).every(Boolean) ? 0 : 1);
