// Measures what a first visit downloads before the site opens, and after.
// node tools/net.mjs <url> [mbps] [width] [height]
import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://localhost:4173/';
const mbps = Number(process.argv[3] || 0), W = Number(process.argv[4] || 1440), H = Number(process.argv[5] || 900);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H } });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Network.enable');
if (mbps) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: (mbps * 1e6) / 8, uploadThroughput: 1e6 / 8 });
const reqs = new Map(); let opened = 0;
cdp.on('Network.responseReceived', (e) => reqs.set(e.requestId, { url: e.response.url, enc: e.response.headers['content-encoding'] || '', cache: e.response.headers['cache-control'] || '', bytes: 0, t: 0 }));
cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.t = Date.now() - t0; r.before = !opened; } });
const t0 = Date.now();
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#loader.is-gone', { state: 'attached', timeout: 600000 });
opened = Date.now() - t0;
// the rest arrives behind the open site: wait until nothing has finished for 15 s (4 minutes at most)
for (let last = -1, quiet = 0, i = 0; i < 480 && quiet < 30; i++) { await page.waitForTimeout(500); const n = [...reqs.values()].filter((r) => r.bytes).length; quiet = n === last ? quiet + 1 : 0; last = n; }
const settled = Date.now() - t0;
const all = [...reqs.values()].filter((r) => r.bytes);
const kind = (u) => (/\.glb/.test(u) ? 'models' : /\/sky\//.test(u) ? 'skies' : /\/textures\//.test(u) ? 'textures' : /\.(js)(\?|$)/.test(u) ? 'js' : /\.css/.test(u) ? 'css' : /\.(woff2?|ttf)/.test(u) ? 'fonts' : /\.(webp|jpg|png|svg)/.test(u) ? 'images' : 'other');
const sum = (list) => { const o = {}; for (const r of list) { const k = kind(r.url); o[k] = (o[k] || 0) + r.bytes; } return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, (v / 1048576).toFixed(2) + ' MB'])); };
const tot = (list) => (list.reduce((a, r) => a + r.bytes, 0) / 1048576).toFixed(2) + ' MB';
const before = all.filter((r) => r.before), after = all.filter((r) => !r.before);
console.log('opened after', (opened / 1000).toFixed(1) + ' s', mbps ? `(at ${mbps} Mbps)` : '(no throttle)');
console.log('before opening:', before.length, 'files,', tot(before), JSON.stringify(sum(before)));
console.log('after opening: ', after.length, 'files,', tot(after), JSON.stringify(sum(after)), '- all in by', ((settled - 15000) / 1000).toFixed(1) + ' s');
console.log('largest before opening:'); for (const r of before.sort((a, b) => b.bytes - a.bytes).slice(0, 8)) console.log('  ', (r.bytes / 1024).toFixed(0).padStart(6) + ' KB', r.enc.padEnd(4), r.url.replace(/^https?:\/\/[^/]+/, '').slice(0, 70), '|', r.cache.slice(0, 40));
await browser.close();
