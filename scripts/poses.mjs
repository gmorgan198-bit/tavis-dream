// Contact sheet of every move, caught mid-action from a three-quarter view.
import { open } from './harness.mjs';
const g = await open({ w: 420, h: 420, query: 'test&room&bare', touch: false }); await g.page.addStyleTag({ content: '.hud,.touch{display:none!important}' }); const { go, place } = g;
const only = process.argv[2]?.split(',');
const snap = async (name, a = 0.9, d = 3.4, up = 0.6) => {
  await g.page.evaluate(([a, d, up]) => {
    const t = window.tavi, p = t.at, c = t.camera, h = t.player.heading + a;
    c.position.set(p.x + Math.sin(h) * d, p.y + up, p.z + Math.cos(h) * d); c.lookAt(p.x, p.y + 0.15, p.z); c.fov = 45; c.updateProjectionMatrix(); t.renderer.render(t.scene, c);
  }, [a, d, up]);
  await g.page.screenshot({ path: `shots/pose-${name}.png` });
};
const set = {
  '01-idle': async () => { await go(3); },
  '02-wave': async () => { await g.page.evaluate(() => { window.tavi.tavi.forceFidget = 0; }); await go(1.2); await snap('02-wave', 0.5); await g.page.evaluate(() => { window.tavi.tavi.forceFidget = -1; }); return 1; },
  '03-walk': async () => { await go(1, { y: 0.3 }); },
  '04-run': async () => { await go(1.4, { y: 1 }); await snap('04-run', 1.3); await go(0.1, { y: 1 }); await snap('04-runb', 1.3); await go(0.1, { y: 1 }); await snap('04-runc', 2.6); return 1; },
  '05-rise': async () => { await go(0.8, { y: 1 }); await go(0.22, { y: 1, jump: true }); },
  '06-fall': async () => { await place([0, 14, 0], [0, 0, 6]); await go(0.6, { y: 1 }); },
  '07-plunge': async () => { await place([0, 90, 0], [0, -20, 4]); await go(1.2, { y: 0.4 }); await snap('07-plunge', 0.9, 4, 1.4); return 1; },
  '08-glide': async () => { await place([0, 40, 0], [0, 0, 8]); await go(1.4, { y: 1, jump: true }); await snap('08-glide', 0.7, 4.6, 1.4); await snap('08-glideb', 3.14, 5, 1.6); return 1; },
  '09-dive': async () => { await place([0, 60, 0], [0, 0, 8]); await go(0.5, { y: 1, dive: true }); await snap('09-dive', 1.5, 4); return 1; },
  '10-swim': async () => { await place([0, 11, -48], [0, 0, 8]); await go(0.7, { y: 1 }); await snap('10-swim', 1.5, 4); await go(0.35, { y: 1 }); await snap('10-swimb', 1.1, 4, 1.4); return 1; },
  '11-ski': async () => { await place([-24, 16, 42], [0, 0, 0], Math.PI); await go(1.3, { y: 1 }); await snap('11-ski', 0.8, 3.8); await go(0.3, { y: 0.6, x: 1 }); await snap('11-skib', 0.2, 3.8); return 1; },
  '12-ball': async () => { await go(0.8, { y: 1 }); await go(0.5, { y: 1, curl: true }); for (const [i, a] of [1.57, 1.0, 0.3].entries()) { await go(0.12, { y: 1, curl: true }); await snap('12-ball' + i, a, 2.8, 0.5); } return 1; },
  '13-flip': async () => { await go(0.5, { y: 1 }); await go(0.05, { y: 1, tail: true }); await go(0.25, { y: 1 }); },
  '14-swing': async () => { await place([0, 5, 20], [0, 0, 11]); await go(0.45, { y: 1, tail: true }); await snap('14-swing', 1.4, 7, 1); return 1; },
};
for (const [n, f] of Object.entries(set)) { if (only && !only.some((o) => n.startsWith(o))) continue; await place([0, 0.6, 0]); await go(0.4); if (!(await f())) await snap(n); }
console.log(g.errors); await g.browser.close();
