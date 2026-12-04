import sharp from 'sharp';
const raw = process.argv[2];
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
for (const id of ['night', 'dawn', 'sunrise', 'noon', 'late_afternoon', 'sunset', 'dusk_2']) {
  const f = `${raw}/sky/qwantani_${id}_puresky.jpg`;
  await sharp(f).resize(2048, 1024).webp({ quality: 82 }).toFile(`public/sky/${id}.webp`);
  const { data } = await sharp(f).resize(256, 128).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const band = (v0, v1) => { const c = [0, 0, 0]; let n = 0; for (let y = Math.floor(v0 * 128); y < Math.floor(v1 * 128); y++) for (let x = 0; x < 256; x++) { const o = (y * 256 + x) * 3; c[0] += lin(data[o]); c[1] += lin(data[o + 1]); c[2] += lin(data[o + 2]); n++; } return c.map((v) => +(v / n).toFixed(3)); };
  console.log(id, 'hor', JSON.stringify(band(0.44, 0.495)), 'zen', JSON.stringify(band(0.02, 0.2)));
}
