// QA for interface states: loader, project viewer, English, mobile.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const url = process.argv[3] || 'http://localhost:5173/';
const args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
const logs = [];
const hook = (page, tag) => {
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`[${tag}:${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[${tag}:pageerror] ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400) logs.push(`[${tag}:http ${r.status()}] ${r.url()}`); });
};
const ready = (page) => page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 90000 });
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 });

// 1) loader (no qa flag): capture mid-load, the ready state and the automatic entry
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); hook(page, 'loader');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(900); await shot(page, 'loader-mid');
  await page.waitForSelector('#loader.is-ready', { timeout: 90000 }); await shot(page, 'loader-ready');
  // the site opens by itself once it is loaded
  await page.waitForSelector('#loader.is-gone', { state: 'attached', timeout: 20000 }); await page.waitForTimeout(3200); await shot(page, 'after-enter');
  // real scrolling through Lenis
  await page.mouse.move(800, 450);
  for (let i = 0; i < 26; i++) { await page.mouse.wheel(0, 420); await page.waitForTimeout(90); }
  await page.waitForTimeout(2200); await shot(page, 'scrolled');
  const st = await page.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight, ch: document.body.dataset.ch }));
  console.log('scroll state', JSON.stringify(st));
  await page.close();
}
// 2) project viewer + English, desktop
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); hook(page, 'viewer');
  await page.goto(`${url}?qa=1`, { waitUntil: 'load' }); await ready(page);
  await page.evaluate(() => window.__qa.goto(5.5)); await page.waitForTimeout(500);
  await page.evaluate(() => window.__qa.open('fawz')); await page.waitForTimeout(1400); await shot(page, 'viewer-ar');
  await page.keyboard.press('Escape'); await page.waitForTimeout(700);
  await page.click('#lang'); await page.waitForTimeout(600);
  for (const t of [0.1, 2.5, 3.5, 5.5, 7.5]) { await page.evaluate((t) => window.__qa.goto(t), t); await page.waitForTimeout(600); await shot(page, `en-${String(t).replace('.', '_')}`); }
  await page.evaluate(() => window.__qa.open('kirkuk')); await page.waitForTimeout(1400); await shot(page, 'viewer-en');
  await page.close();
}
// 3) phone
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); hook(page, 'phone');
  await page.goto(`${url}?qa=1`, { waitUntil: 'load' }); await ready(page);
  for (const t of [0.1, 1.6, 2.5, 3.5, 5.5, 6.5, 7.5, 8.9]) { await page.evaluate((t) => window.__qa.goto(t), t); await page.waitForTimeout(600); await shot(page, `m-${String(t).replace('.', '_')}`); }
  await page.evaluate(() => window.__qa.open('ramadi')); await page.waitForTimeout(1400); await shot(page, 'm-viewer');
  await page.close();
}
console.log(logs.length ? logs.slice(0, 40).join('\n') : 'no console errors');
await browser.close();
