// Visual QA: drives the running dev server in headless Chrome and captures stills.
// node tools/shot.mjs <outDir> [t,t,t] [width] [height] [url] [query]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const out = process.argv[2] || 'shots';
const ts = (process.argv[3] || '0,1.3,1.7,2.5,3.5,4.5,5.5,6.5,7.5,8.9').split(',').map(Number);
const width = Number(process.argv[4] || 1600), height = Number(process.argv[5] || 900);
const url = process.argv[6] || 'http://localhost:5173/';
const query = process.argv[7] || 'qa=1';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
page.on('requestfailed', (r) => logs.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText}`));
page.on('response', (r) => { if (r.status() >= 400) logs.push(`[http ${r.status()}] ${r.url()}`); });

await page.goto(`${url}?${query}`, { waitUntil: 'load' });
try {
  await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 90000 });
} catch (e) {
  console.log('NOT READY:', e.message);
}
for (const t of ts) {
  await page.evaluate((t) => window.__qa.goto(t), t);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/t${t.toFixed(2).replace('.', '_')}.jpg`, type: 'jpeg', quality: 86 });
}
const info = await page.evaluate(() => window.__qa?.info?.());
console.log('info', JSON.stringify(info));
console.log(logs.length ? logs.slice(0, 40).join('\n') : 'no console errors');
await browser.close();
