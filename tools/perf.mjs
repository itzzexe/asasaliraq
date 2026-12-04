import { chromium } from 'playwright-core';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto((process.argv[2] || 'http://localhost:5173/') + '?qa=1', { waitUntil: 'load' });
await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 90000 });
for (const t of [0, 1.6, 2.5, 3.5, 5.5, 6.5, 7.5, 8.9]) {
  const r = await page.evaluate(async (t) => {
    window.__qa.goto(t);
    const i = window.__qa.info();
    const app = window.__qa.app; const gl = app.renderer.getContext();
    const t0 = performance.now(); for (let k = 0; k < 30; k++) app.render(0.016); gl.finish(); const ms = (performance.now() - t0) / 30;
    return { t, calls: i.calls, tris: i.tris, ms: +ms.toFixed(2) };
  }, t);
  console.log(JSON.stringify(r));
}
console.log(await page.evaluate(() => { const gl = window.__qa.app.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; }));
await browser.close();
