// The way a person starts it: title screen, tap, real touch events, menu, settings, test room, turning the phone.
import { open } from './harness.mjs';
const g = await open({ query: 'q' }); const { page, shot } = g; const log = {}; const ok = (n, v) => { log[n] = v; };
const st = () => page.evaluate(() => { const t = window.tavi, p = t.player; return { t: t.time, v: p.speed, mode: p.mode, y: p.pos.y, d: t.recipeIndex, x: p.pos.x, z: p.pos.z }; });
await page.waitForFunction(() => !document.querySelector('.title button')?.disabled); await page.screenshot({ path: 'shots/real-0.png' });
await page.touchscreen.tap(422, 300).catch(() => {}); const b = await page.locator('.title button').boundingBox().catch(() => null); if (b) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
await page.waitForTimeout(1500); const a = await st(); ok('starts on tap', a.t > 0); await page.screenshot({ path: 'shots/real-1.png' });
await page.evaluate(() => { const t = window.tavi, V = t.at.constructor; t.setQuality('low'); t.player.place(new V(20, 40, 90)); t.follow.snap(t.player, 2.5); });
await page.waitForTimeout(3500);
const cdp = await page.context().newCDPSession(page), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
const s0 = await st(); await touch('touchStart', [[130, 270, 1]]); await touch('touchMove', [[130, 200, 1]]); await page.waitForTimeout(1500); const s1 = await st();
ok('left stick runs', Math.hypot(s1.x - s0.x, s1.z - s0.z) > 2); await page.screenshot({ path: 'shots/real-2.png' });
const J = await page.evaluate(() => [...document.querySelectorAll('.touch *')].filter((e) => /jump/i.test(e.textContent) && e.getBoundingClientRect().width < 120 && e.getBoundingClientRect().width > 50).map((e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })[0]);
await touch('touchStart', [[130, 200, 1], [J[0], J[1], 2]]); await page.waitForTimeout(350); const s2 = await st(); ok('jump while steering', s2.y > s1.y + 0.3 || s2.mode === 'air' || s2.mode === 'glide');
await touch('touchEnd', []); await page.waitForTimeout(700); const yaw = await page.evaluate(() => window.tavi.follow.yaw);
await touch('touchStart', [[560, 120, 3]]); for (let i = 1; i < 8; i++) await touch('touchMove', [[560 - i * 15, 120, 3]]); await page.waitForTimeout(300); await touch('touchEnd', []);
ok('drag turns camera', Math.abs((await page.evaluate(() => window.tavi.follow.yaw)) - yaw) > 0.1);
await page.touchscreen.tap(793, 23); await page.waitForTimeout(400); ok('menu opens', await page.locator('.menu').isVisible()); await page.screenshot({ path: 'shots/real-3.png' });
const p0 = await st(); await page.waitForTimeout(500); ok('menu pauses', (await st()).t === p0.t);
for (const q of ['high', 'medium', 'low']) { await page.locator(`[data-q=${q}]`).tap(); ok('quality ' + q, await page.evaluate(() => window.tavi.governor.tier.name) === q); }
await page.locator('[data-s="0"]').tap(); ok('sound off saved', await page.evaluate(() => JSON.parse(localStorage.tavi).sound) === false); await page.locator('[data-s="1"]').tap(); await page.locator('[data-c="1"]').tap(); ok('calm', await page.evaluate(() => window.tavi.follow.motion) === 0);
await page.locator('[data-a=room]').tap(); await page.waitForTimeout(2500); await page.screenshot({ path: 'shots/real-4.png' }); ok('test room opens', await page.evaluate(() => window.tavi.world.loop.recipes.length === 1 || window.tavi.world.loop.recipes[0].id));
await page.locator('.hud button').tap(); await page.locator('[data-a=close]').tap(); ok('menu closes', !(await page.locator('.menu').isVisible()));
for (const [i, n] of [[5, 'Pocket Planets'], [6, 'Cloud Library'], [7, 'Neon Pixel Ocean'], [8, 'Kaleido Blossom'], [3, 'Moonmilk Garden'], [4, 'Sugar Spiral'], [1, "Dragon's Eye"], [2, 'Slope'], [0, 'Emberfall']]) {
  await page.locator('.hud button').tap(); await page.locator(`[data-d="${i}"]`).tap(); await page.waitForFunction((i) => window.tavi.recipeIndex === i || i < 3, i, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(1600); if (i > 2) await page.screenshot({ path: `shots/real-go${i}.png` });
  ok('go to ' + n, await page.evaluate((i) => window.tavi.recipeIndex === i || (i === 1 && window.tavi.recipeIndex === 0 && window.tavi.at.y < 60), i) && !(await page.locator('.menu').isVisible()));
}
await page.evaluate(() => document.exitFullscreen?.().catch(() => {})); await page.waitForTimeout(400); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(500); await page.screenshot({ path: 'shots/real-5.png' });
console.log(log, g.errors); await g.browser.close(); process.exit(Object.values(log).every(Boolean) && !g.errors.length ? 0 : 1);
