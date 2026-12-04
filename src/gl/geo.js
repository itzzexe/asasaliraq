import * as THREE from 'three';

/** Box whose UVs are expressed in metres / tile, so PBR textures keep real-world scale. */
export function uvBox(w, h, d, tile = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * dims[f][0]) / tile, (uv.getY(k) * dims[f][1]) / tile);
    }
  }
  return g;
}

/** Plane with metre-scaled UVs. */
export function uvPlane(w, h, tile = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  return g;
}

/** Cylinder with metre-scaled UVs on the wall. */
export function uvCylinder(r, h, seg = 24, tile = 1) {
  const g = new THREE.CylinderGeometry(r, r, h, seg);
  const uv = g.attributes.uv;
  const wallCount = (seg + 1) * 2;
  for (let i = 0; i < wallCount; i++) uv.setXY(i, (uv.getX(i) * Math.PI * 2 * r) / tile, (uv.getY(i) * h) / tile);
  return g;
}

/** Mesh factory. */
export function mk(geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  m.castShadow = o.cast ?? true;
  m.receiveShadow = o.receive ?? true;
  if (o.name) m.name = o.name;
  if (o.order !== undefined) m.renderOrder = o.order;
  if (o.parent) o.parent.add(m);
  return m;
}

/** Box helper: centre x/z, y is the BOTTOM of the box (how builders think). */
export function boxOn(w, h, d, mat, x, yBottom, z, o = {}) {
  const geo = o.tile ? uvBox(w, h, d, o.tile) : new THREE.BoxGeometry(w, h, d);
  return mk(geo, mat, x, yBottom + h / 2, z, o);
}

/**
 * Extrudes a convex elevation profile ([x,y] pairs, counter-clockwise) along Z.
 * UVs are in metres: walls use (run, height), roofs use (x, z).
 */
export function extrudeProfile(pts, z0, z1) {
  const pos = [], nor = [], uv = [];
  const push = (p, n, t) => { pos.push(...p); nor.push(...n); uv.push(...t); };
  const tri = (a, b, c, n, ta, tb, tc) => { push(a, n, ta); push(b, n, tb); push(c, n, tc); };

  // front (+z) and back (-z) caps, fan-triangulated
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[0], pts[i], pts[i + 1]];
    tri([a[0], a[1], z1], [b[0], b[1], z1], [c[0], c[1], z1], [0, 0, 1], a, b, c);
    tri([a[0], a[1], z0], [c[0], c[1], z0], [b[0], b[1], z0], [0, 0, -1], [-a[0], a[1]], [-c[0], c[1]], [-b[0], b[1]]);
  }
  // side walls / roofs
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const n = [dy / len, -dx / len, 0];
    const vertical = Math.abs(dx) < 1e-4;
    const A0 = [a[0], a[1], z0], A1 = [a[0], a[1], z1], B0 = [b[0], b[1], z0], B1 = [b[0], b[1], z1];
    const tA0 = vertical ? [z0, a[1]] : [a[0], z0], tA1 = vertical ? [z1, a[1]] : [a[0], z1];
    const tB0 = vertical ? [z0, b[1]] : [b[0], z0], tB1 = vertical ? [z1, b[1]] : [b[0], z1];
    tri(A1, A0, B0, n, tA1, tA0, tB0);
    tri(A1, B0, B1, n, tA1, tB0, tB1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Vertical ribbon following an XZ polyline – used for steel sheet piles. UVs in metres. */
export function ribbonWall(points, y0, y1, tile = 1) {
  const pos = [], uv = [], idx = [];
  let run = 0;
  for (let i = 0; i < points.length; i++) {
    if (i > 0) run += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    pos.push(points[i][0], y0, points[i][1], points[i][0], y1, points[i][1]);
    uv.push(run / tile, y0 / tile, run / tile, y1 / tile);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Trapezoidal sheet-pile profile along one axis. Returns XZ points. */
export function sheetPileProfile(from, to, fixed, axis = 'x', depth = 0.42, pitch = 1.2) {
  const pts = [];
  const len = to - from;
  const n = Math.round(Math.abs(len) / pitch);
  const step = len / n;
  for (let i = 0; i < n; i++) {
    const s = from + i * step;
    const q = [[0, 0], [0.3, 0], [0.5, 1], [0.8, 1]];
    for (const [u, v] of q) {
      const along = s + u * step, off = fixed + v * depth;
      pts.push(axis === 'x' ? [along, off] : [off, along]);
    }
  }
  pts.push(axis === 'x' ? [to, fixed] : [fixed, to]);
  return pts;
}

export const rad = THREE.MathUtils.degToRad;
export const lerp = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
export const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

/** Deterministic PRNG so the city / props are identical on every load. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
