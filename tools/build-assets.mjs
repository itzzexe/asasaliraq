// One-off asset pipeline: optimises CC0 Poly Haven sources into /public.
// Usage: node tools/build-assets.mjs <rawDir>
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, copyFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const raw = resolve(process.argv[2]);
const pub = resolve('public');
const small = new Set(['measuring_tape_01', 'magnifying_glass_01', 'stationery_supplies', 'clipboard', 'binder_notebook', 'office_notepads', 'wall_clock', 'sledgehammer_01', 'rusted_spade_01', 'modern_ceiling_lamp_01', 'side_table_01']);

mkdirSync(join(pub, 'models'), { recursive: true });
const cli = resolve('node_modules/@gltf-transform/cli/bin/cli.js');
for (const id of readdirSync(join(raw, 'models'))) {
  const src = join(raw, 'models', id, `${id}.gltf`);
  const out = join(pub, 'models', `${id}.glb`);
  if (existsSync(out)) continue;
  const size = small.has(id) ? '512' : '1024';
  try {
    execFileSync(process.execPath, [cli, 'optimize', src, out, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', size], { stdio: 'pipe' });
    console.log('model', id, (statSync(out).size / 1024).toFixed(0) + 'KB');
  } catch (e) {
    console.error('FAILED', id, String(e.stderr || e).slice(0, 400));
  }
}

for (const id of readdirSync(join(raw, 'textures'))) {
  const dir = join(pub, 'textures', id);
  mkdirSync(dir, { recursive: true });
  for (const map of ['diff', 'nor', 'arm']) {
    const src = join(raw, 'textures', id, `${map}.jpg`);
    const out = join(dir, `${map}.webp`);
    if (!existsSync(src) || existsSync(out)) continue;
    await sharp(src).resize(1024, 1024).webp({ quality: map === 'nor' ? 88 : 80 }).toFile(out);
  }
  console.log('texture', id);
}

mkdirSync(join(pub, 'hdri'), { recursive: true });
for (const f of readdirSync(join(raw, 'hdri'))) copyFileSync(join(raw, 'hdri', f), join(pub, 'hdri', f));
console.log('done');

// Real project photography -> web formats (large + thumb). Originals stay untouched.
for (const p of readdirSync(join(pub, 'projects'))) {
  const dir = join(pub, 'projects', p);
  for (const f of readdirSync(dir).filter((f) => /^\d+\.jpg$/.test(f))) {
    const base = f.replace('.jpg', '');
    const big = join(dir, `${base}.webp`), th = join(dir, `${base}-t.webp`);
    if (!existsSync(big)) await sharp(join(dir, f)).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(big);
    if (!existsSync(th)) await sharp(join(dir, f)).rotate().resize(640, 640, { fit: 'inside' }).webp({ quality: 72 }).toFile(th);
  }
}
console.log('photos done');
