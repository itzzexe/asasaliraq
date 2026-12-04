// Captures clean, centred frames of the 3D film (no interface, no wordmark) to use as
// composition references for the photographic version. node tools/ref-frames.mjs <outDir> [url]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const url = process.argv[3] || 'http://localhost:5173/';
const SHOTS = [['01-exterior', 0.0], ['02-foundation', 1.6], ['03-lobby', 2.5], ['04-studio', 3.5], ['05-office', 4.5], ['06-gallery', 5.5], ['07-ascent', 6.5], ['08-terrace', 7.5], ['09-finale', 8.9]];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage({ viewport: { width: 1536, height: 864 } });
await page.goto(url + '?qa=1', { waitUntil: 'load' });
await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 90000 });
// hide the interface without changing the page's height (the scroll position drives the camera)
await page.addStyleTag({ content: 'body > *:not(#gl) { opacity: 0 !important; }' });
await page.evaluate(() => {
  const app = window.__qa.app;
  app.rig.dir = 0; // centred composition
  app.scene.traverse((o) => { if (o.isMesh && o.userData.width !== undefined) o.visible = false; }); // wordmarks: text is added in type, not by the image model
  app.grade.uniforms.uGrain.value = 0;
});
for (const [name, t] of SHOTS) {
  await page.evaluate((t) => window.__qa.goto(t), t);
  await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/' + name + '.jpg', type: 'jpeg', quality: 92 });
}
console.log('captured', SHOTS.length);
await browser.close();
