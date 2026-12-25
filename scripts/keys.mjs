// Keyboard, mouse and a simulated gamepad, through the same page a person would use.
import { open } from './harness.mjs';
const g = await open({ query: 'q', touch: false, w: 640, h: 360 }); const { page } = g; const log = {};
await page.evaluate(() => { localStorage.tavi = JSON.stringify({ quality: 'low' }); window.tavi.setQuality('low'); });
await page.locator('.title button').click(); await page.waitForTimeout(1100);
const st = () => page.evaluate(() => { const t = window.tavi, p = t.player; return { x: p.pos.x, y: p.pos.y, z: p.pos.z, mode: p.mode, v: p.speed, yaw: t.follow.yaw }; });
const home = async () => { await page.evaluate(() => { const t = window.tavi, V = t.at.constructor; t.player.place(new V(20, 34, 90)); t.follow.snap(t.player, 2.5); }); await page.waitForTimeout(1500); };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
await home(); let a = await st(); await page.keyboard.down('KeyW'); await page.waitForTimeout(1200); let b = await st(); log['W runs'] = far(a, b) > 2;
await page.keyboard.down('Space'); await page.waitForTimeout(300); b = await st(); log['Space jumps'] = ['air', 'glide'].includes(b.mode); await page.keyboard.up('Space'); await page.waitForTimeout(60); await page.keyboard.down('Space'); await page.waitForTimeout(500); log['hold Space glides'] = (await st()).mode === 'glide'; await page.keyboard.up('Space'); await page.keyboard.up('KeyW');
await home(); await page.keyboard.down('KeyC'); await page.waitForTimeout(400); log['C curls'] = (await st()).mode === 'ball'; await page.keyboard.up('KeyC');
await home(); await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(900); log['Shift dives in'] = (await st()).mode === 'swim'; await page.keyboard.up('ShiftLeft');
await page.keyboard.press('Escape'); await page.waitForTimeout(300); log['Esc opens menu'] = await page.locator('.menu').isVisible(); await page.screenshot({ path: 'shots/keys-0.png' }); await page.keyboard.press('Escape');
// A pretend standard gamepad.
await page.evaluate(() => { const pad = window.pad = { connected: true, mapping: 'standard', id: 'test', index: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false })) }; navigator.getGamepads = () => [pad]; });
const pad = (ax, btn = []) => page.evaluate(([ax, btn]) => { window.pad.axes = ax; window.pad.buttons.forEach((b, i) => { b.pressed = btn.includes(i); b.value = +b.pressed; }); }, [ax, btn]);
await home(); a = await st(); await pad([0, -1, 0, 0]); await page.waitForTimeout(1200); b = await st(); log['pad stick runs'] = far(a, b) > 2;
await pad([0, -1, 0, 0], [0]); await page.waitForTimeout(250); log['pad A jumps'] = ['air', 'glide'].includes((await st()).mode);
await pad([0, 0, 0, 0]); await home(); a = await st(); await pad([0, 0, 1, 0]); await page.waitForTimeout(600); b = await st(); log['pad right stick looks'] = Math.abs(a.yaw - b.yaw) > 0.2;
await pad([0, 0, 0, 0], [1]); await page.waitForTimeout(400); log['pad B curls'] = (await st()).mode === 'ball'; await pad([0, 0, 0, 0]); await home();
await pad([0, 0, 0, 0], [2]); await page.waitForTimeout(900); log['pad X dives in'] = (await st()).mode === 'swim'; await pad([0, 0, 0, 0]);
console.log(log, g.errors); await g.browser.close(); process.exit(Object.values(log).every(Boolean) && !g.errors.length ? 0 : 1);
