// Estimates a depth map for every photograph so the site can rebuild each still as real 3D relief.
// Runs locally (Depth Anything V2, ONNX). node tools/depth.mjs
import { pipeline, RawImage } from '@huggingface/transformers';
import sharp from 'sharp';
import { readdirSync } from 'node:fs';

const src = 'assets-src/photos', out = 'public/photos';
const estimate = await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', { dtype: 'fp32' });
for (const f of readdirSync(src).filter((f) => f.endsWith('.png')).sort()) {
  const n = f.slice(0, 2);
  const img = await RawImage.read(`${src}/${f}`);
  const { depth } = await estimate(img);
  // near = bright. Normalise, soften edges a little, store small: the mesh is coarser than this anyway.
  const d = depth.data;
  let lo = 255, hi = 0;
  for (let i = 0; i < d.length; i++) { if (d[i] < lo) lo = d[i]; if (d[i] > hi) hi = d[i]; }
  const norm = Buffer.alloc(d.length);
  for (let i = 0; i < d.length; i++) norm[i] = Math.round(((d[i] - lo) / Math.max(1, hi - lo)) * 255);
  await sharp(norm, { raw: { width: depth.width, height: depth.height, channels: 1 } })
    .resize(672, 376, { fit: 'fill', kernel: 'cubic' }).blur(1.6).png({ compressionLevel: 9 }).toFile(`${out}/${n}-d.png`);
  console.log(f, '→', `${n}-d.png`, depth.width + 'x' + depth.height, 'range', lo, hi);
}
