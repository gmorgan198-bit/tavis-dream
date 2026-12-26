// Things that go wrong on real phones: the game must start anyway, or say why not.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { resolve } from 'node:path';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
import http from 'node:http'; import { readFileSync } from 'node:fs';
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
// Shown inside another app: a sandboxed frame, upright phone, every optional browser feature blocked.
{
  const deny = ['gamepad', 'fullscreen', 'autoplay', 'clipboard-write', 'screen-wake-lock', 'accelerometer', 'gyroscope'].map((f) => f + '=()').join(', '), html = readFileSync('docs/index.html');
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html', 'permissions-policy': deny });
    r.end(q.url === '/game' ? html : `<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><script>const f=document.createElement('iframe');f.sandbox='allow-scripts';f.style='border:0;width:100vw;height:100vh';fetch('/game').then(r=>r.text()).then(t=>{f.srcdoc=t;document.body.append(f)})</script>`); }).listen(0);
  await new Promise((f) => srv.once('listening', f));
  const b = await pw.chromium.launch({ args: gl }), p = await (await b.newContext({ ...size, viewport: { width: 363, height: 631 } })).newPage();
  await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('iframe'); const f = p.frames().at(-1);
  await f.waitForFunction(() => document.body?.dataset.ready, null, { timeout: 40000 });
  log['frame really blocks gamepads'] = await f.evaluate(() => { try { navigator.getGamepads(); return false; } catch { return true; } });
  await f.evaluate(() => window.tavi.setQuality('low'));
  await f.locator('.title button').tap(); await p.waitForTimeout(2500); const t = await f.evaluate(() => window.tavi.time);
  const cdp = await p.context().newCDPSession(p); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 480, id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 90, y: 420, id: 1 }] }); await p.waitForTimeout(800);
  log['stick works in frame'] = await f.evaluate(() => window.tavi.input.touch.y) > 0.5; await p.screenshot({ path: 'shots/frame.png' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await f.locator('.hud button').tap(); await f.locator('[data-s="0"]').tap(); await f.locator('[data-s="1"]').tap(); await f.locator('[data-a=close]').tap(); await p.waitForTimeout(500);
  log['plays in a locked-down frame'] = t > 0 && await f.evaluate(() => window.tavi.time) > t; log['no problems logged there'] = !(await f.evaluate(() => window.trouble.log.join())); 
  await b.close(); srv.close();
}
console.log(log); process.exit(Object.values(log).length === 9 && Object.values(log).every(Boolean) ? 0 : 1);
