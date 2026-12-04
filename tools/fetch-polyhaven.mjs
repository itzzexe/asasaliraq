// Downloads CC0 sources from Poly Haven and optimises them into /public.
//   node tools/fetch-polyhaven.mjs <rawDir> models <id> <id> …   → public/models/<id>.glb
//   node tools/fetch-polyhaven.mjs <rawDir> skies  <id> <id> …   → public/sky/<id>.webp (+ sun azimuth printed)
//   node tools/fetch-polyhaven.mjs <rawDir> thumbs <id> <id> …   → <rawDir>/thumbs.jpg (contact sheet)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import sharp from 'sharp';

const [rawArg, kind, ...ids] = process.argv.slice(2);
const raw = resolve(rawArg), pub = resolve('public');
const UA = { 'User-Agent': 'asset-fetch/1.0' };
const get = async (url) => { const r = await fetch(url, { headers: UA }); if (!r.ok) throw new Error(`${r.status} ${url}`); return Buffer.from(await r.arrayBuffer()); };
const save = async (url, file) => { if (existsSync(file)) return; mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, await get(url)); };

if (kind === 'models') {
  const cli = resolve('node_modules/@gltf-transform/cli/bin/cli.js');
  mkdirSync(join(pub, 'models'), { recursive: true });
  for (const id of ids) {
    const out = join(pub, 'models', `${id}.glb`);
    if (existsSync(out)) { console.log('have', id); continue; }
    try {
      const files = JSON.parse(await get(`https://api.polyhaven.com/files/${id}`));
      const g = files.gltf['1k'].gltf;
      const dir = join(raw, 'models', id);
      await save(g.url, join(dir, `${id}.gltf`));
      for (const [path, inc] of Object.entries(g.include || {})) await save(inc.url, join(dir, path));
      execFileSync(process.execPath, [cli, 'optimize', join(dir, `${id}.gltf`), out, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024'], { stdio: 'pipe' });
      console.log('model', id, (statSync(out).size / 1024).toFixed(0) + 'KB');
    } catch (e) { console.error('FAILED', id, String(e.stderr || e).slice(0, 300)); }
  }
}

if (kind === 'skies') {
  mkdirSync(join(pub, 'sky'), { recursive: true });
  for (const id of ids) {
    try {
      const files = JSON.parse(await get(`https://api.polyhaven.com/files/${id}`));
      const src = join(raw, 'sky', `${id}.jpg`);
      await save(files.tonemapped.url, src);
      const out = join(pub, 'sky', `${id}.webp`);
      if (!existsSync(out)) await sharp(src).resize(4096, 2048).webp({ quality: 80 }).toFile(out);
      // where the sun (or the brightest part of the sky) sits, as a fraction of the panorama's width
      const { data, info } = await sharp(src).resize(360, 180).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      let best = -1, bu = 0, bv = 0;
      for (let y = 0; y < 100; y++) for (let x = 0; x < info.width; x++) {
        let s = 0, n = 0;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const yy = Math.min(179, Math.max(0, y + dy)), xx = (x + dx + 360) % 360, o = (yy * 360 + xx) * 3; s += data[o] * 0.3 + data[o + 1] * 0.6 + data[o + 2] * 0.1; n++; }
        if (s / n > best) { best = s / n; bu = x / 360; bv = y / 180; }
      }
      console.log('sky', id, (statSync(out).size / 1024).toFixed(0) + 'KB', 'sunU', bu.toFixed(3), 'sunV', bv.toFixed(3));
    } catch (e) { console.error('FAILED', id, String(e).slice(0, 300)); }
  }
}

if (kind === 'thumbs') {
  const size = 200, cols = 6, tiles = [];
  for (const id of ids) {
    try { tiles.push({ id, buf: await sharp(await get(`https://cdn.polyhaven.com/asset_img/thumbs/${id}.png?height=${size}`)).resize(size, size, { fit: 'contain', background: '#222' }).flatten({ background: '#222' }).toBuffer() }); }
    catch (e) { console.error('no thumb', id); }
  }
  const rows = Math.ceil(tiles.length / cols);
  const label = (t) => Buffer.from(`<svg width="${size}" height="20"><rect width="100%" height="100%" fill="#000"/><text x="4" y="14" font-size="11" fill="#fff" font-family="Arial">${t}</text></svg>`);
  await sharp({ create: { width: cols * size, height: rows * (size + 20), channels: 3, background: '#111' } })
    .composite(tiles.flatMap((t, i) => [
      { input: t.buf, left: (i % cols) * size, top: Math.floor(i / cols) * (size + 20) },
      { input: label(t.id), left: (i % cols) * size, top: Math.floor(i / cols) * (size + 20) + size },
    ])).jpeg({ quality: 85 }).toFile(join(raw, 'thumbs.jpg'));
  console.log('sheet', join(raw, 'thumbs.jpg'));
}
