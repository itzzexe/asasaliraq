// Hangs the company's REAL project photographs in the three frames of the generated gallery image,
// with a perspective warp, so the gallery shows actual work. node tools/composite-gallery.mjs
import sharp from 'sharp';
import { existsSync, copyFileSync } from 'node:fs';

const base = 'assets-src/photos/06-gallery.png', orig = 'assets-src/photos/06-gallery.orig.png';
if (!existsSync(orig)) copyFileSync(base, orig);

// frame openings in the 1344x752 image: top-left, top-right, bottom-right, bottom-left
const FRAMES = [
  { src: 'public/projects/kirkuk/02.webp', quad: [[88, 211], [272, 271], [272, 450], [88, 460]] },
  { src: 'public/projects/fawz/01.webp', quad: [[527, 262], [828, 262], [828, 443], [527, 443]] },
  { src: 'public/projects/ramadi/06.webp', quad: [[1088, 269], [1257, 207], [1257, 460], [1088, 449]] },
];

// homography that maps the unit square onto a quad (Heckbert)
function squareToQuad([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
function invert(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}

const { data, info } = await sharp(orig).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
for (const f of FRAMES) {
  const q = f.quad;
  const fw = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), fh = (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / 2;
  // crop the photograph to the frame's proportions, at twice the frame's resolution
  const sw = Math.round(fw * 2.2), sh = Math.round(fh * 2.2);
  const src = await sharp(f.src).resize(sw, sh, { fit: 'cover' }).removeAlpha().raw().toBuffer();
  const inv = invert(squareToQuad(q));
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      const w = inv[6] * x + inv[7] * y + inv[8];
      const s = (inv[0] * x + inv[1] * y + inv[2]) / w, t = (inv[3] * x + inv[4] * y + inv[5]) / w;
      if (s < 0 || s > 1 || t < 0 || t > 1) continue;
      const fx = s * (sw - 1), fy = t * (sh - 1), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
      // soften the very edge so the print sits inside its frame
      const edge = Math.min(1, Math.min(s, 1 - s) * fw / 1.2, Math.min(t, 1 - t) * fh / 1.2);
      const o = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) {
        const v = (src[(y0 * sw + x0) * 3 + c] * (1 - ax) + src[(y0 * sw + x1) * 3 + c] * ax) * (1 - ay) + (src[(y1 * sw + x0) * 3 + c] * (1 - ax) + src[(y1 * sw + x1) * 3 + c] * ax) * ay;
        // gallery lighting: a touch darker and warmer than the raw photograph
        const lit = v * [0.93, 0.9, 0.84][c];
        data[o + c] = Math.round(data[o + c] * (1 - edge) + lit * edge);
      }
    }
  }
}
await sharp(data, { raw: { width: W, height: H, channels: 3 } }).png().toFile(base);
await sharp(base).resize(1920, null, { kernel: 'lanczos3' }).sharpen({ sigma: 0.7, m1: 0.6, m2: 1.2 }).webp({ quality: 84 }).toFile('public/photos/06.webp');
await sharp(base).resize(1152, null, { kernel: 'lanczos3' }).webp({ quality: 80 }).toFile('public/photos/06-m.webp');
await sharp(base).jpeg({ quality: 88 }).toFile(process.argv[2] || 'gallery-preview.jpg');
console.log('gallery composited');
