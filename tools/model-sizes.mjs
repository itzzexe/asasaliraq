import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/?qa=1', { waitUntil: 'load' });
await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 120000 });
const r = await page.evaluate(() => { const o = {}; for (const [id, m] of window.__qa.app.A.models) { const s = m.userData.size; o[id] = [s.x, s.y, s.z].map((v) => +v.toFixed(2)).join('x') + (m.userData.fix !== 1 ? ' fix' : ''); } return o; });
console.log(JSON.stringify(r).replace(/,"/g, '\n"'));
await browser.close();
