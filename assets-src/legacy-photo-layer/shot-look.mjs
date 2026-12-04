// Captures one storey from three look directions, to check the depth relief and the hotspots.
// node tools/shot-look.mjs <outDir> [t,t] [url]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const ts = (process.argv[3] || '1.6,2.5').split(',').map(Number);
const url = process.argv[4] || 'http://localhost:5173/';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url + '?qa=1', { waitUntil: 'load' });
await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 90000 });
for (const t of ts) {
  for (const [name, lx, ly] of [['left', -1, 0.3], ['centre', 0, 0], ['right', 1, -0.3]]) {
    await page.evaluate(([t, lx, ly]) => {
      const s = window.__qa.stage;
      window.__qa.goto(t);
      s.dragging = true; s.look.set(lx, ly); s.lookSm.set(lx, ly); s.pointer.set(0, 0); s.pointerSm.set(0, 0);
      s.render(t, 0.016);
    }, [t, lx, ly]);
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/t${String(t).replace('.', '_')}-${name}.jpg`, type: 'jpeg', quality: 86 });
  }
  await page.evaluate(() => { window.__qa.stage.dragging = false; });
}
console.log(logs.length ? logs.slice(0, 20).join('\n') : 'no console errors');
await browser.close();
