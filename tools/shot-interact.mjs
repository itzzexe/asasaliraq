// Interaction QA of the tour: real mouse drag to enter, look, walk with keys, click a ring, change floor,
// pick an object up, leave. node tools/shot-interact.mjs <outDir> [url] [width] [height]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const url = process.argv[3] || 'http://localhost:5173/';
const W = Number(process.argv[4] || 1600), H = Number(process.argv[5] || 900);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: W < 700, isMobile: W < 700 });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
await page.goto(url + '?qa=1', { waitUntil: 'load' });
await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 120000 });
const shot = (n) => page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 84 });
const state = () => page.evaluate(() => { const a = window.__qa.app, T = a.tour; return { on: T.on, zone: T.zone.id, blend: +T.blend.toFixed(2), yaw: +T.yaw.toFixed(2), pos: [T.pos.x, T.pos.z].map((v) => +v.toFixed(2)), t: +a.rig.t.toFixed(2), tour: document.body.classList.contains('is-tour'), inspect: a.inspector.id, scrollY: Math.round(scrollY) }; });
const res = {};
await page.evaluate(() => window.__qa.goto(3.5));
await page.waitForTimeout(600);
if (W >= 700) {
  // 1. drag on the picture: the visitor takes the camera
  await page.mouse.move(W * 0.3, H * 0.5); await page.mouse.down(); await page.mouse.move(W * 0.2, H * 0.52, { steps: 12 }); await page.mouse.up();
} else await page.tap('#tour-go');
await page.waitForTimeout(1800);
res.entered = await state(); await shot('01-entered');
// 2. look round with a drag, then walk forward with the keyboard
await page.mouse.move(W * 0.5, H * 0.5); await page.mouse.down(); await page.mouse.move(W * 0.75, H * 0.5, { steps: 10 }); await page.mouse.up();
await page.keyboard.down('KeyW'); await page.waitForTimeout(1200); await page.keyboard.up('KeyW');
await page.waitForTimeout(700);
res.walked = await state(); await shot('02-walked');
// 3. a gold ring on the floor
// (one that is well inside the screen: a ring on the very edge can leave it while the camera settles)
const ring = await page.evaluate(() => { for (const e of document.querySelectorAll('.spot--stand:not(.is-off)')) { const r = e.getBoundingClientRect(); if (r.x > 40 && r.x < innerWidth - 40 && r.y > 80 && r.y < innerHeight - 80) return [r.x, r.y]; } return null; });
res.ringFound = !!ring;
if (ring) { await page.mouse.click(ring[0], ring[1]); await page.waitForTimeout(1600); }
res.ring = await state(); await shot('03-ring');
// 4. wheel = zoom, never scroll
await page.mouse.wheel(0, 600); await page.waitForTimeout(500);
res.wheel = await state();
// 5. pick an object up and turn it
const item = await page.evaluate(() => { const T = window.__qa.app.tour; const s = T.spots.find((s) => s.inspect); if (s) T._click(s); return s?.inspect; });
await page.waitForTimeout(1500);
await page.mouse.move(W * 0.4, H * 0.5); await page.mouse.down(); await page.mouse.move(W * 0.55, H * 0.45, { steps: 8 }); await page.mouse.up();
await page.waitForTimeout(600);
res.inspect = { item, ...(await state()), title: await page.textContent('#ins-title') }; await shot('04-inspect');
await page.keyboard.press('Escape'); await page.waitForTimeout(900);
res.afterInspect = await state();
// 6. take the lift up one storey without leaving the tour
await page.click('#tour-up'); await page.waitForTimeout(1600);
res.up = await state(); await shot('05-up');
// 7. leave
await page.keyboard.press('Escape'); await page.waitForTimeout(1800);
res.left = await state(); await shot('06-left');
console.log(JSON.stringify(res, null, 1));
console.log(logs.length ? logs.slice(0, 30).join('\n') : 'no console errors');
await browser.close();
