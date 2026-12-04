// Prints node hierarchy + accessor bounds of GLB files (debug helper).
import { readFileSync, readdirSync } from 'node:fs';
const dir = 'public/models';
const only = process.argv.slice(2);
for (const f of readdirSync(dir)) {
  if (only.length && !only.some((o) => f.startsWith(o))) continue;
  const buf = readFileSync(`${dir}/${f}`);
  const len = buf.readUInt32LE(12);
  const j = JSON.parse(buf.slice(20, 20 + len).toString('utf8'));
  const out = [];
  const walk = (i, depth) => {
    const n = j.nodes[i];
    let b = '';
    if (n.mesh !== undefined) {
      const prims = j.meshes[n.mesh].primitives;
      let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const p of prims) { const a = j.accessors[p.attributes.POSITION]; for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); } }
      b = ` mesh[${prims.length}] min=${mn.map((v) => v.toFixed(2))} max=${mx.map((v) => v.toFixed(2))}`;
    }
    const t = n.translation ? ` t=${n.translation.map((v) => v.toFixed(2))}` : '';
    const s = n.scale ? ` s=${n.scale.map((v) => v.toFixed(3))}` : '';
    const r = n.rotation ? ` r=${n.rotation.map((v) => v.toFixed(2))}` : '';
    out.push('  '.repeat(depth) + (n.name || i) + t + r + s + b);
    (n.children || []).forEach((c) => walk(c, depth + 1));
  };
  j.scenes[j.scene || 0].nodes.forEach((n) => walk(n, 1));
  console.log(f, '| ext:', (j.extensionsUsed || []).join(','), '| mats:', j.materials.length);
  console.log(out.slice(0, 14).join('\n'));
}
