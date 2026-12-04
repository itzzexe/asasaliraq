// Phone QA: every chapter, the tour, an object, the project viewer and the three challenge panels,
// at several phone sizes with touch emulation.
// node tools/shot-phone.mjs <outDir> [url] [WxH,WxH,…] [lang]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const url = process.argv[3] || 'http://localhost:5173/';
const sizes = (process.argv[4] || '360x640,390x844,430x932').split(',').map((s) => s.split('x').map(Number));
const lang = process.argv[5] || 'ar';
const args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars'];
const browser = await chromium.launch({ channel: 'chrome', headless: true, args });
const logs = [];
for (const [width, height] of sizes) {
  const tag = `${width}x${height}${lang === 'ar' ? '' : '-' + lang}`;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`[${tag}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[${tag} pageerror] ${e.message}`));
  const shot = (name) => page.screenshot({ path: `${out}/${tag}-${name}.jpg`, type: 'jpeg', quality: 80 });

  // the loader, as a visitor meets it
  await page.goto(`${url}?lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700); await shot('00-loader');
  await page.waitForSelector('#loader.is-gone', { state: 'attached', timeout: 90000 });
  await page.waitForTimeout(2600); await shot('01-entered');

  await page.goto(`${url}?qa=1&lang=${lang}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__qa && window.__qa.ready, null, { timeout: 90000 });
  // anything wider than the screen is a layout bug
  const wide = [];
  for (const t of [0.1, 1.6, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.9]) {
    await page.evaluate((t) => window.__qa.goto(t), t); await page.waitForTimeout(650);
    await shot(`ch-${String(t).replace('.', '_')}`);
    const over = await page.evaluate(() => {
      const w = innerWidth, bad = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('#gl, .spots, .loader, [hidden]')) continue;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
        if (r.left < -1 || r.right > w + 1) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.left)}…${Math.round(r.right)}`);
      }
      return { bad: bad.slice(0, 6), sw: document.documentElement.scrollWidth };
    });
    if (over.bad.length || over.sw > width) wide.push(`t=${t} scrollWidth=${over.sw} ${over.bad.join(' | ')}`);
  }
  // tour, object viewer
  await page.evaluate(() => { const q = window.__qa; q.goto(3.5); q.app.tour.enter(); }); await page.waitForTimeout(1600); await shot('tour-studio');
  await page.evaluate(() => window.__qa.app.inspector.open('station')); await page.waitForTimeout(1500); await shot('inspect');
  await page.evaluate(() => { const q = window.__qa; q.app.inspector.close(); q.app.tour.exit(true); q.goto(0.3); q.app.tour.enter(); }); await page.waitForTimeout(1600); await shot('tour-orbit');
  await page.evaluate(() => window.__qa.app.tour.exit(true)); await page.waitForTimeout(400);
  // project viewer
  await page.evaluate(() => { window.__qa.goto(5.5); window.__qa.open('fawz'); }); await page.waitForTimeout(1500); await shot('viewer');
  await page.keyboard.press('Escape'); await page.waitForTimeout(700);
  // challenge panels and their touch controls
  for (const id of ['pile', 'eye', 'crane']) {
    await page.evaluate((id) => window.__qa.games.start(id), id); await page.waitForTimeout(3000); await shot(`game-${id}`);
    await page.evaluate(() => window.__qa.games.stop()); await page.waitForTimeout(900);
  }
  console.log(tag, wide.length ? 'OVERFLOW:\n  ' + wide.join('\n  ') : 'nothing wider than the screen');
  await ctx.close();
}
console.log(logs.length ? logs.slice(0, 30).join('\n') : 'no console errors');
await browser.close();
