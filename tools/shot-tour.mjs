// Visual QA of the 360° tour: enters the tour at each storey and looks in several directions.
// node tools/shot-tour.mjs <outDir> [t,t] [yawDeg,yawDeg] [url]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const ts = (process.argv[3] || '2.5').split(',').map(Number);
const yaws = (process.argv[4] || '0,120,240').split(',').map(Number);
const url = process.argv[5] || 'http://localhost:5173/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
await page.goto(url + '?qa=1', { waitUntil: 'load' });
await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 120000 });
for (const t of ts) {
  await page.evaluate((t) => { const q = window.__qa; q.app.tour.exit(true); q.goto(t); q.app.tour.enter(); }, t);
  for (const yaw of yaws) {
    await page.evaluate((yaw) => {
      const a = window.__qa.app, T = a.tour;
      const base = T.zone.mode === 'orbit' ? T.yawT : T.yawT;
      T.yaw = T.yawT = (T._base ?? (T._base = base)) + yaw * Math.PI / 180;
      T.blend = 1; T.idle = 0;
      for (let i = 0; i < 4; i++) a.render(0.05);
    }, yaw);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/t${String(t).replace('.', '_')}-y${yaw}.jpg`, type: 'jpeg', quality: 84 });
  }
  await page.evaluate(() => { delete window.__qa.app.tour._base; });
}
console.log(JSON.stringify(await page.evaluate(() => window.__qa.info())));
console.log(logs.length ? logs.slice(0, 30).join('\n') : 'no console errors');
await browser.close();
