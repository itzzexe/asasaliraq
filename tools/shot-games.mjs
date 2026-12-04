// QA for the three engineering challenges: plays each one with scripted input and captures stills.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const url = process.argv[3] || 'http://localhost:5173/';
const only = process.argv[4];
const mobile = process.argv[5] === 'm';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1600, height: 900 } });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
await page.goto(`${url}?qa=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 90000 });
const shot = (n) => page.screenshot({ path: `${out}/${mobile ? 'm-' : ''}${n}.jpg`, type: 'jpeg', quality: 86 });
const wait = (ms) => page.waitForTimeout(ms);
const start = async (id) => { await page.evaluate((id) => window.__qa.games.start(id), id); await wait(2600); };
const stop = async () => { await page.evaluate(() => window.__qa.games.stop()); await wait(900); };

if (!only || only === 'pile') {
  await page.evaluate(() => window.__qa.goto(1.62)); await wait(400);
  await shot('pile-0-panel');
  await start('pile'); await shot('pile-1-start');
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Space'); await wait(700); }
  await shot('pile-2-mid');
  // play until the result card shows (strike at a moderate cadence)
  for (let i = 0; i < 60; i++) { if (await page.evaluate(() => !document.getElementById('g-result').hidden)) break; await page.keyboard.press('Space'); await wait(620); }
  await wait(600); await shot('pile-3-result');
  console.log('pile best', await page.evaluate(() => JSON.stringify(window.__qa.games.best)));
  await stop();
}
if (!only || only === 'eye') {
  await page.evaluate(() => window.__qa.goto(3.5)); await wait(400);
  await start('eye'); await shot('eye-1-start');
  const box = await page.locator('.g-sheet canvas').boundingBox();
  const ppm = box.width / 36;
  const rounds = [[5, 0], [12.5, 0], [20, 0], [7.5, 45], [14, 90]];
  for (let i = 0; i < rounds.length; i++) {
    const [len, ang] = rounds[i], a = (ang * Math.PI) / 180, fudge = 1 + (i % 2 ? 0.06 : -0.03);
    const x0 = box.x + box.width * 0.25, y0 = box.y + box.height * 0.8;
    await page.mouse.move(x0, y0); await page.mouse.down();
    await page.mouse.move(x0 + Math.cos(a) * len * ppm * fudge, y0 - Math.sin(a) * len * ppm * fudge, { steps: 8 });
    if (i === 1) await shot('eye-2-drawing');
    await page.mouse.up(); await wait(500);
    if (i === 3) await shot('eye-3-reveal');
    await wait(1700);
  }
  await wait(700); await shot('eye-4-result');
  console.log('eye best', await page.evaluate(() => JSON.stringify(window.__qa.games.best)));
  await stop();
}
if (!only || only === 'crane') {
  await page.evaluate(() => window.__qa.goto(4.5)); await wait(400);
  await start('crane'); await shot('crane-1-start');
  const st = () => page.evaluate(() => { const s = window.__qa.app.city.site; return { theta: s.st.theta, r: s.st.r, L: s.st.L, hx: s.st.hx, hz: s.st.hz, hy: s.hook.position.y }; });
  const hold = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
  // scripted operator: steer theta / r / L towards a goal using the same keys a player has
  const goTo = async (gx, gz, hy) => {
    const mx = 22, H = 78.5;
    const theta = Math.atan2(-gz, gx - mx), r = Math.hypot(gx - mx, gz);
    for (let i = 0; i < 90; i++) {
      const s = await st();
      let dth = theta - s.theta; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
      const dr = r - s.r, dL = (H - hy) - s.L;
      if (Math.abs(dth) < 0.012 && Math.abs(dr) < 0.4 && Math.abs(dL) < 0.5) break;
      const keys = [];
      if (Math.abs(dth) > 0.012) keys.push(dth > 0 ? 'KeyA' : 'KeyD');
      if (Math.abs(dr) > 0.4) keys.push(dr > 0 ? 'KeyW' : 'KeyS');
      if (Math.abs(dL) > 0.5) keys.push(dL > 0 ? 'KeyQ' : 'KeyE');
      for (const k of keys) await page.keyboard.down(k);
      await wait(Math.min(450, 60 + 600 * Math.max(Math.abs(dth) / 0.2, Math.abs(dr) / 6.5, Math.abs(dL) / 10)));
      for (const k of keys) await page.keyboard.up(k);
      await wait(260); // the drives coast to a stop
    }
    await wait(3000); // let the swing settle
  };
  const loads = [[52, 14, -8.5, -5.5, 0.3], [59, -9, 5.5, 5.5, 0.46], [46, -21, -2, 0.5, 0.62]];
  for (let i = 0; i < loads.length; i++) {
    const [lx, lz, tx, tz, h] = loads[i];
    await goTo(lx, lz, 50); await goTo(lx, lz, 0.3 + h + 2.2);
    if (i === 0) await shot('crane-2-over-load');
    await page.keyboard.press('Space'); await wait(400);
    await goTo(lx, lz, 48);
    if (i === 0) await shot('crane-3-lifted');
    await goTo(tx, tz, 48); await goTo(tx, tz, 39.8 + h + 1.6 + 0.45); // load bottom ~0.45 m above the slab
    if (i === 0) await shot('crane-4-over-target');
    await page.keyboard.press('Space'); await wait(1200);
    console.log('load', i + 1, await page.evaluate(() => document.getElementById('g-hint').textContent));
    await goTo(tx, tz, 50);
  }
  await wait(1500); await shot('crane-5-result');
  console.log('crane best', await page.evaluate(() => JSON.stringify(window.__qa.games.best)));
  await stop();
  await page.evaluate(() => window.__qa.goto(8.9)); await wait(600); await shot('finale-badges');
}
console.log(logs.length ? logs.slice(0, 30).join('\n') : 'no console errors');
await browser.close();
