// Writes the tiny preview of every scanned surface (public/textures/<set>/<map>-s.webp).
// The loading screen waits only for these; the full scans follow once the site is open.
// node tools/make-previews.mjs
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const root = 'public/textures', SIZE = 128;
let n = 0, bytes = 0;
for (const set of await readdir(root)) {
  for (const map of ['diff', 'nor', 'arm']) {
    const out = join(root, set, `${map}-s.webp`);
    const info = await sharp(join(root, set, `${map}.webp`)).resize(SIZE, SIZE, { kernel: 'lanczos3' }).webp({ quality: 82, effort: 6 }).toFile(out);
    n++; bytes += info.size;
  }
}
console.log(`${n} previews, ${(bytes / 1024).toFixed(0)} KB in all`);
