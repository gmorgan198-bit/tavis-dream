// Turntable: close-up views of Tavi in the bind pose and idle, from four sides.
import { open } from './harness.mjs';
const g = await open({ w: 420, h: 420, query: 'test&room&bare', touch: false }); await g.page.addStyleTag({ content: '.hud,.touch{display:none!important}' });
const cam = (a, d = 3.2, up = 0.5) => g.page.evaluate(([a, d, up]) => {
  const t = window.tavi, p = t.at, c = t.camera;
  c.position.set(p.x + Math.sin(a) * d, p.y + up, p.z + Math.cos(a) * d); c.lookAt(p.x, p.y + 0.35, p.z); c.fov = 42; c.updateProjectionMatrix(); t.renderer.render(t.scene, c);
}, [a, d, up]);
await g.go(1.2);
console.log('verts', await g.page.evaluate(() => window.tavi.tavi.mesh.geometry.attributes.position.count), 'load', g.loadMs);
let i = 0;
for (const [a, d, u] of [[0, 3.2, 0.5], [0.8, 3.2, 0.5], [1.57, 3.2, 0.5], [3.14, 3.2, 0.8], [0.25, 1.5, 0.7], [2.4, 3.2, 1.2]]) { await cam(a, d, u); await g.page.screenshot({ path: `shots/look-${i++}.png` }); }
console.log(g.errors); await g.browser.close();
