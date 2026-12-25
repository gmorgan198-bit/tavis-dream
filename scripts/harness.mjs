import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }

/** Opens the built single file from disk at phone size and drives it with scripted input. */
export async function open({ w = 844, h = 390, query = 'test', touch = true } = {}) {
  mkdirSync('shots', { recursive: true });
  const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /THREE|WebGL|shader/i.test(m.text()) && !/GPU stall|swiftshader|ReadPixels/i.test(m.text()))) errors.push(m.type() + ': ' + m.text().replace(/\s+/g,' ').slice(0, 420)); });
  const t0 = Date.now();
  await page.goto('file://' + resolve('docs/index.html') + '?' + query);
  await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 180000 });
  const loadMs = Date.now() - t0;
  /** Simulates `sec` seconds of play without drawing. */
  const go = (sec, c = {}) => page.evaluate(([sec, c]) => {
    const g = window.tavi; g.input.script = { x: 0, y: 0, jump: false, dive: false, tail: false, curl: false, ...c };
    for (let i = 0; i < sec * 60; i++) g.update(1 / 60);
    const p = g.player; return { mode: p.mode, pos: p.pos.toArray().map((x) => +x.toFixed(1)), speed: +p.speed.toFixed(1), inside: g.follow.inside, near: !!p.nearSwing, solid: p.inSolid };
  }, [sec, c]);
  const place = (pos, vel = [0, 0, 0], yaw = 0) => page.evaluate(([p, v, y]) => {
    const g = window.tavi, V = g.player.pos.constructor; g.player.place(new V(...p), new V(...v)); g.player.heading = y; g.follow.snap(g.player, y);
  }, [pos, vel, yaw]);
  const shot = async (name) => { await page.evaluate(() => window.tavi.draw()); await page.screenshot({ path: `shots/${name}.png` }); };
  return { browser, page, errors, go, place, shot, loadMs };
}
