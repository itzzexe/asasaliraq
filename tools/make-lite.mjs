// Writes the lighter set of files that phones and slow connections are given instead of the full ones:
//   public/models/lite/<id>.glb          the scanned objects with 512 px textures
//   public/textures/<set>/<map>-m.webp   the surfaces at 512 px
//   public/textures/<set>/<map>-s.webp   the 128 px preview every visitor starts with
// node tools/make-lite.mjs
import { mkdirSync, readdirSync, statSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { textureCompress, weld, simplify } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const kb = (n) => `${Math.round(n / 1024)} KB`;

// --- surfaces
let bytes = { s: 0, m: 0 };
for (const set of readdirSync('public/textures')) {
  for (const map of ['diff', 'nor', 'arm']) {
    const src = join('public/textures', set, `${map}.webp`);
    bytes.s += (await sharp(src).resize(128, 128, { kernel: 'lanczos3' }).webp({ quality: 82, effort: 6 }).toFile(join('public/textures', set, `${map}-s.webp`))).size;
    bytes.m += (await sharp(src).resize(512, 512, { kernel: 'lanczos3' }).webp({ quality: 80, effort: 6 }).toFile(join('public/textures', set, `${map}-m.webp`))).size;
  }
}
console.log(`surfaces: previews ${kb(bytes.s)}, 512 px ${kb(bytes.m)}`);

// --- scanned objects. The ones that can be picked up and turned in the viewer keep their full textures.
const KEEP = ['portable_generator', 'cement_bag', 'sledgehammer_01'];
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const tris = (doc) => { let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; return n; };
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
mkdirSync('public/models/lite', { recursive: true });
let before = 0, after = 0;
for (const f of readdirSync('public/models').filter((n) => n.endsWith('.glb'))) {
  const src = join('public/models', f), out = join('public/models/lite', f);
  const doc = await io.read(src);
  const big = doc.getRoot().listTextures().some((t) => Math.max(...(t.getSize() || [0, 0])) > 512);
  const heavy = tris(doc) > 30000; // far more triangles than a phone screen can show
  if (KEEP.includes(f.replace('.glb', '')) || (!big && !heavy)) copyFileSync(src, out);
  else {
    const n0 = tris(doc);
    if (heavy) await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.5, error: 0.0015 }));
    if (heavy) console.log(`  ${f}: ${Math.round(n0)} → ${Math.round(tris(doc))} triangles`);
    if (big) await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [512, 512], quality: 80, effort: 80 }));
    await io.write(out, doc);
    if (statSync(out).size > statSync(src).size) copyFileSync(src, out);
  }
  before += statSync(src).size; after += statSync(out).size;
}
console.log(`objects: ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB`);
