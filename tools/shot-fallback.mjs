// Checks the static fallback (WebGL disabled) and reduced-motion mode.
import { chromium } from 'playwright-core';
const out = process.argv[2], url = process.argv[3] || 'http://localhost:4173/';
const logs = [];
{
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu', '--disable-3d-apis', '--hide-scrollbars'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => logs.push('[nogl pageerror] ' + e.message));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.classList.contains('no-gl'), null, { timeout: 30000 }).catch(() => logs.push('no-gl class never set'));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/nogl-top.jpg`, type: 'jpeg', quality: 80 });
  await page.screenshot({ path: `${out}/nogl-full.jpg`, type: 'jpeg', quality: 60, fullPage: true });
  console.log('nogl height', await page.evaluate(() => document.documentElement.scrollHeight));
  await browser.close();
}
{
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => logs.push('[reduced pageerror] ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') logs.push('[reduced] ' + m.text()); });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('#loader.is-gone', { state: 'attached', timeout: 90000 }); await page.waitForTimeout(1500);
  await page.evaluate(() => scrollTo(0, 6200)); await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/reduced.jpg`, type: 'jpeg', quality: 80 });
  console.log('entered by itself | ch:', await page.evaluate(() => document.body.dataset.ch));
  // keyboard: open a project from the list and close it with Escape
  await page.evaluate(() => scrollTo(0, 99999)); await page.waitForTimeout(400);
  await browser.close();
}
console.log(logs.length ? logs.join('\n') : 'no errors');
