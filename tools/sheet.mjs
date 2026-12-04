// Tiles screenshots into one contact sheet for quick review. node tools/sheet.mjs <dir> <out> [cols] [cellW]
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
const [dir, out, colsArg, wArg, filter] = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith('.jpg') && (!filter || f.includes(filter))).sort();
const cols = Number(colsArg || 2), cw = Number(wArg || 800);
const meta = await sharp(`${dir}/${files[0]}`).metadata();
const ch = Math.round((cw * meta.height) / meta.width);
const comps = [];
for (let i = 0; i < files.length; i++) {
  comps.push({ input: await sharp(`${dir}/${files[i]}`).resize(cw - 6, ch - 6, { fit: 'inside' }).toBuffer(), left: (i % cols) * cw + 3, top: Math.floor(i / cols) * ch + 3 });
  comps.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="26"><rect width="200" height="26" fill="#000"/><text x="6" y="19" font-size="16" font-family="Arial" fill="#ff0">${files[i].replace('.jpg', '')}</text></svg>`), left: (i % cols) * cw + 3, top: Math.floor(i / cols) * ch + 3 });
}
await sharp({ create: { width: cols * cw, height: Math.ceil(files.length / cols) * ch, channels: 3, background: '#111' } }).composite(comps).jpeg({ quality: 84 }).toFile(out);
console.log(files.length, 'tiles');
