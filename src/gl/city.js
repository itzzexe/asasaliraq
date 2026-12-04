import * as THREE from 'three';
import { rng } from './geo.js';

// The city around the towers: thousands of instanced blocks with procedural windows.
// Low-rise and sand-coloured, with a few taller clusters – a Baghdad-like skyline, not a generic downtown.

const VERT = /* glsl */ `
attribute vec3 aTint;
attribute float aSeed;
varying vec3 vLocal; varying vec3 vN; varying vec3 vTint; varying float vSeed; varying vec3 vWorld; varying vec3 vScale;
void main() {
  vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vScale = sc;
  vLocal = position * sc;
  vN = normal;
  vTint = aTint; vSeed = aSeed;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
precision highp float;
varying vec3 vLocal; varying vec3 vN; varying vec3 vTint; varying float vSeed; varying vec3 vWorld; varying vec3 vScale;
uniform vec3 uSunDir, uSunColor, uSky, uZenith, uFogColor;
uniform float uSunI, uNight, uFogD, uAmb;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 n = normalize(vN);
  bool roof = n.y > 0.5;
  float u = abs(n.x) > 0.5 ? vLocal.z : vLocal.x;
  float v = vLocal.y + vScale.y * 0.5;
  float style = hash(vec2(vSeed, 7.7));           // 0-.55 punched windows, .55-.82 ribbon glazing, .82-1 curtain wall
  float bay = style > 0.82 ? 1.6 : 2.9;
  vec2 g = vec2(u / bay, v / 3.3);
  vec2 cell = floor(g), f = fract(g);
  // fade the pattern out before it can alias into moiré
  float fw = max(fwidth(g.x), fwidth(g.y));
  float aa = clamp(1.0 - fw * 1.6, 0.0, 1.0);
  float e = clamp(fw * 1.5, 0.02, 0.4);
  float wx = style > 0.55 ? smoothstep(0.03, 0.03 + e, f.x) * smoothstep(0.97, 0.97 - e, f.x)
                          : smoothstep(0.2, 0.2 + e, f.x) * smoothstep(0.8, 0.8 - e, f.x);
  float wy = style > 0.82 ? smoothstep(0.1, 0.1 + e, f.y) * smoothstep(0.96, 0.96 - e, f.y)
                          : smoothstep(0.3, 0.3 + e, f.y) * smoothstep(0.8, 0.8 - e, f.y);
  float top = smoothstep(vScale.y - 1.1, vScale.y - 1.4, v);   // parapet
  float win = roof ? 0.0 : wx * wy * step(4.2, v) * top * aa;
  float r = hash(cell + vSeed * 91.7);
  float lit = step(1.0 - (0.12 + 0.3 * hash(vec2(vSeed, 3.1))), r);

  // daylight: sun, sky and a warm bounce from the streets
  float nl = max(dot(n, uSunDir), 0.0);
  vec3 base = vTint * (roof ? 0.5 : 0.74);
  base *= 0.9 + 0.2 * hash(floor(vec2(u / 9.0, v / 6.6)) + vSeed);                // weathering
  vec3 glass = mix(vec3(0.03, 0.045, 0.06), mix(uSky, uZenith, 0.5) * 0.6, style > 0.82 ? 0.75 : 0.4);
  vec3 alb = mix(base, glass, win * (style > 0.82 ? 0.95 : 0.88));
  float ao = mix(0.62, 1.0, smoothstep(0.0, 14.0, v));
  vec3 light = mix(uSky, vec3(0.8, 0.76, 0.7), 0.35) * uAmb * 0.4 + vec3(0.5, 0.42, 0.32) * uAmb * 0.14 * (1.0 - n.y) + uSunColor * uSunI * (nl * 0.44 + 0.03);
  vec3 col = alb * light * (roof ? 1.0 : ao);
  if (roof) {
    // parapet, roof plant and water tanks, so rooftops read from above
    vec2 edge = vScale.xz * 0.5 - abs(vLocal.xz);
    float parapet = 1.0 - smoothstep(0.35, 0.6, min(edge.x, edge.y));
    float unit = step(0.84, hash(floor(vLocal.xz / 2.6) + vSeed * 13.0)) * step(1.6, min(edge.x, edge.y));
    col *= 0.86 + 0.14 * hash(floor(vLocal.xz / 5.0) + vSeed);
    col = mix(col, col * 1.55, parapet);
    col = mix(col, col * 0.45 + uSky * 0.03, unit);
  }

  // lit rooms after dark
  vec3 warm = mix(vec3(1.0, 0.7, 0.38), vec3(1.0, 0.9, 0.74), hash(cell.yx + vSeed));
  col += warm * win * lit * (0.3 + r) * uNight * 2.1;

  // aerial perspective: the city dissolves into the horizon haze
  float dist = length(vWorld - cameraPosition);
  float fd = uFogD * mix(2.1, 1.05, uNight) * dist;
  float fog = 1.0 - exp(-fd * fd);
  col = mix(col, uFogColor, clamp(fog, 0.0, 0.985));
  gl_FragColor = vec4(col, 1.0);
}`;

export function buildCity(scene) {
  const group = new THREE.Group();
  group.name = 'city';
  scene.add(group);
  const R = rng(20181);

  const blocks = [];
  const CELL = 58, STREET = 15;
  const tints = [[0.78, 0.71, 0.6], [0.7, 0.66, 0.6], [0.62, 0.6, 0.58], [0.82, 0.78, 0.7], [0.55, 0.52, 0.5], [0.72, 0.62, 0.5]];
  // taller clusters, kept away from the towers so they never compete with the mark
  const clusters = [[-520, -620, 260], [640, -760, 300], [150, -1050, 240], [-900, -260, 220], [880, -180, 200]];

  for (let gx = -26; gx <= 26; gx++) {
    for (let gz = -28; gz <= 21; gz++) {
      if (gz > 8 && gz < 14) continue; // open ground between the forecourt and the district across it
      const cx = gx * CELL + (R() - 0.5) * 6, cz = gz * CELL - 20 + (R() - 0.5) * 6;
      // keep the site, its gardens and the camera's sight-lines clear
      const away = Math.hypot(cx, cz + 10);
      if (away < 215) continue;
      // …and the neighbouring site with its yard
      if (Math.abs(cx - (SITE.x + 22)) < 112 && cz > SITE.z - 78 && cz < SITE.z + 150) continue;
      if (cz > 20 && Math.abs(cx) < 150 + (cz - 20) * 0.62) continue;
      if (R() < 0.07) continue; // squares, gardens
      let boost = 0;
      for (const [x, z, r] of clusters) boost = Math.max(boost, 1 - Math.hypot(cx - x, cz - z) / r);
      const split = R() < 0.55 ? 2 : 1;
      const lot = (CELL - STREET) / split;
      for (let i = 0; i < split; i++) for (let j = 0; j < split; j++) {
        if (R() < 0.08) continue;
        const w = lot * (0.62 + R() * 0.3), d = lot * (0.62 + R() * 0.3);
        let h = 7 + R() * 12;
        const k = R();
        if (k > 0.82) h = 20 + R() * 26;
        if (boost > 0 && R() < boost * 0.9) h = 30 + R() * 85 * boost;
        h = Math.min(h, 9 + (away - 215) * 0.11); // low-rise next to the site, taller with distance
        const x = cx + (i - (split - 1) / 2) * lot, z = cz + (j - (split - 1) / 2) * lot;
        blocks.push({ x, z, w, d, h, tint: tints[Math.floor(R() * tints.length)], seed: R() });
      }
    }
  }

  const geo = new THREE.BoxGeometry(1, 1, 1);
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() },
    uFogColor: { value: new THREE.Color() }, uSunI: { value: 1 }, uNight: { value: 0 }, uFogD: { value: 0.001 }, uAmb: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
  const mesh = new THREE.InstancedMesh(geo, mat, blocks.length);
  const tint = new Float32Array(blocks.length * 3), seed = new Float32Array(blocks.length);
  const m = new THREE.Matrix4();
  blocks.forEach((b, i) => {
    m.makeScale(b.w, b.h, b.d).setPosition(b.x, b.h / 2 - 0.2, b.z);
    mesh.setMatrixAt(i, m);
    tint.set(b.tint, i * 3);
    seed[i] = b.seed;
  });
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  mesh.frustumCulled = false;
  mesh.castShadow = false; mesh.receiveShadow = false;
  group.add(mesh);

  // street lighting: one point per junction, plus the long lines of the main roads
  const pts = [];
  for (let gx = -26; gx <= 26; gx++) {
    for (let gz = -28; gz <= 21; gz++) {
      if (gz > 8 && gz < 14) continue; // open ground between the forecourt and the district across it
      const x = gx * CELL + CELL / 2, z = gz * CELL - 20 + CELL / 2;
      if (z > 20 && Math.abs(x) < 130 + (z - 20) * 0.62) continue;
      if (Math.hypot(x, z + 10) < 200) continue;
      if (Math.abs(x - (SITE.x + 22)) < 108 && z > SITE.z - 74 && z < SITE.z + 146) continue;
      pts.push(x, 7, z);
      if (gx % 4 === 0) for (let k = 1; k < 4; k++) pts.push(x, 7, z + (k * CELL) / 4);
      if (gz % 5 === 0) for (let k = 1; k < 4; k++) pts.push(x + (k * CELL) / 4, 7, z);
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lampMat = new THREE.PointsMaterial({ color: new THREE.Color(3.0, 2.0, 0.95), size: 3.4, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, fog: true });
  const lamps = new THREE.Points(pg, lampMat);
  lamps.frustumCulled = false;
  group.add(lamps);

  const next = buildNextSite(group);
  const palms = buildPalms(group);

  const update = (day, fogColor) => {
    uniforms.uSunDir.value.copy(day.dir);
    uniforms.uSunColor.value.copy(day.sun);
    uniforms.uSky.value.copy(day.hor).lerp(day.zen, 0.35);
    uniforms.uZenith.value.copy(day.zen);
    uniforms.uFogColor.value.copy(fogColor);
    uniforms.uSunI.value = day.sunI;
    uniforms.uNight.value = day.night;
    uniforms.uFogD.value = day.fog;
    uniforms.uAmb.value = day.amb;
    lampMat.opacity = THREE.MathUtils.smoothstep(day.night, 0.25, 0.7) * 0.95;
    lamps.visible = lampMat.opacity > 0.01;
    next.update(day);
    palms.update(day, fogColor);
  };
  return { group, update, site: next, animate: (time, playing) => next.animate(time, playing) };
}

/** The next project: a concrete frame going up under a working tower crane, a few blocks away. */
export const SITE = { x: -250, z: -230, floors: 11, fh: 3.6, bw: 34, bd: 24, H: 78, jib: 58 };
SITE.top = SITE.floors * SITE.fh + 0.18;
SITE.mx = SITE.bw / 2 + 5;

function buildNextSite(parent) {
  const g = new THREE.Group();
  g.name = 'next-site';
  g.position.set(SITE.x, 0, SITE.z);
  parent.add(g);
  const { floors, fh, bw, bd, H, mx, jib } = SITE;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8d8981, roughness: 0.95 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xe0a80f, roughness: 0.5, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.6, metalness: 0.5 });
  const frame = [], mast = [], boom = [];

  for (let f = 0; f <= floors; f++) {
    frame.push({ x: 0, y: f * fh, z: 0, w: bw, h: 0.35, d: bd });
    if (f < floors) for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) frame.push({ x: -bw / 2 + 1 + (i * (bw - 2)) / 4, y: f * fh + fh / 2, z: -bd / 2 + 1 + (j * (bd - 2)) / 3, w: 0.6, h: fh, d: 0.6 });
  }
  // starter bars on the top slab
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) for (const [ox, oz] of [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]]) frame.push({ x: -bw / 2 + 1 + (i * (bw - 2)) / 4 + ox, y: floors * fh + 0.75, z: -bd / 2 + 1 + (j * (bd - 2)) / 3 + oz, w: 0.035, h: 1.2, d: 0.035 });

  // mast (fixed)
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) mast.push({ x: mx + a, y: H / 2, z: b, w: 0.22, h: H, d: 0.22 });
  for (let y = 0; y < H; y += 2.6) {
    const flip = Math.round(y / 2.6) % 2 ? 1 : -1;
    for (const zz of [-1, 1]) { mast.push({ x: mx, y: y + 1.3, z: zz, w: 3.3, h: 0.1, d: 0.1, rz: flip * 0.915 }); mast.push({ x: mx, y, z: zz, w: 2, h: 0.1, d: 0.1 }); }
    for (const xx of [-1, 1]) { mast.push({ x: mx + xx, y: y + 1.3, z: 0, w: 0.1, h: 0.1, d: 3.3, rx: flip * 0.915 }); mast.push({ x: mx + xx, y, z: 0, w: 0.1, h: 0.1, d: 2 }); }
  }
  mast.push({ x: mx, y: 0.5, z: 0, w: 5, h: 1, d: 5 }); // foundation block

  // slewing unit (rotates): jib along +x, counter-jib along −x
  const cj = 18;
  boom.push({ x: jib / 2, y: 1.0, z: 0.75, w: jib, h: 0.22, d: 0.22 }, { x: jib / 2, y: 1.0, z: -0.75, w: jib, h: 0.22, d: 0.22 });
  boom.push({ x: jib / 2 - 1, y: 2.9, z: 0, w: jib - 2, h: 0.2, d: 0.2, rz: -0.012 });
  for (let x = 1.2; x < jib - 1; x += 2.4) {
    const flip = Math.round(x / 2.4) % 2 ? 1 : -1;
    boom.push({ x, y: 1.95, z: 0.38, w: 2.75, h: 0.08, d: 0.08, rz: flip * 0.9, rx: 0.38 });
    boom.push({ x, y: 1.95, z: -0.38, w: 2.75, h: 0.08, d: 0.08, rz: flip * 0.9, rx: -0.38 });
    boom.push({ x, y: 1.0, z: 0, w: 0.08, h: 0.08, d: 1.5 });
  }
  boom.push({ x: -cj / 2, y: 1.0, z: 0, w: cj, h: 0.35, d: 1.7 });
  boom.push({ x: 0, y: 4.6, z: 0, w: 0.4, h: 7.4, d: 0.4 });                    // tower top
  boom.push({ x: jib * 0.36, y: 4.75, z: 0, w: jib * 0.74, h: 0.07, d: 0.07, rz: -0.176 }); // jib tie
  boom.push({ x: -cj * 0.46, y: 4.6, z: 0, w: cj * 0.98, h: 0.07, d: 0.07, rz: 0.42 });     // counter-jib tie

  const inst = (arr, mat, into, shadow) => {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, arr.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    arr.forEach((b, i) => { e.set(b.rx || 0, 0, b.rz || 0); q.setFromEuler(e); mesh.setMatrixAt(i, m.compose(new THREE.Vector3(b.x, b.y, b.z), q, new THREE.Vector3(b.w, b.h, b.d))); });
    mesh.frustumCulled = false;
    mesh.castShadow = !!shadow; mesh.receiveShadow = !!shadow;
    into.add(mesh);
    return mesh;
  };
  inst(frame, concrete, g, true);
  inst(mast, yellow, g, false);

  const slew = new THREE.Group();
  slew.position.set(mx, H, 0);
  g.add(slew);
  inst(boom, yellow, slew, false);
  const box = (w, h, d, mat, x, y, z, into = slew) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); into.add(m); return m; };
  box(4, 2.6, 2.2, concrete, -cj + 2.4, -0.5, 0);                                  // counterweights
  box(1.7, 2.2, 1.7, new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.5 }), 1.9, -1.3, 1.6); // cab
  box(1.72, 0.9, 0.05, dark, 1.9, -0.9, 2.46);                                     // cab glazing
  const trolley = box(1.6, 0.45, 1.9, dark, 30, 0.75, 0);

  // rope + hook live in site space so the load can swing freely under the trolley
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), dark);
  const hook = new THREE.Group();
  box(0.9, 1.1, 0.5, yellow, 0, 0.55, 0, hook);
  const hk = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 8, 16, Math.PI * 1.4), dark);
  hk.position.set(0, -0.25, 0); hk.rotation.z = -Math.PI * 0.2;
  hook.add(hk);
  hook.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(rope, hook);

  // the yard: compacted ground, cabins, stacked material
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(190, 130), new THREE.MeshStandardMaterial({ color: 0x6f6657, roughness: 1 }));
  yard.rotation.x = -Math.PI / 2; yard.position.set(22, 0.04, 6); yard.receiveShadow = true;
  g.add(yard);
  const white = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.8 }), navy = new THREE.MeshStandardMaterial({ color: 0x0a3d69, roughness: 0.7 });
  for (const [x, z, m2] of [[-30, 26, white], [-30, 32.6, navy], [-23.5, 26, white]]) { const c = box(6, 2.7, 2.5, m2, x, 1.39, z, g); c.castShadow = true; }
  for (let i = 0; i < 6; i++) { const p = box(2.4, 0.5 + (i % 3) * 0.35, 1.2, concrete, 62 + (i % 3) * 3.2, 0.3 + (i % 3) * 0.17, 30 + Math.floor(i / 3) * 2.2, g); p.castShadow = true; }
  // hoarding along the street side, in the company colours
  for (let i = 0; i < 16; i++) box(5.9, 2.4, 0.12, i % 4 === 0 ? yellow : navy, -24 + i * 6, 1.2, 62, g);

  const lampMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), lampMat);
  lamp.position.set(0, 8.6, 0);
  slew.add(lamp);
  const work = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  work.position.set(6, 0.4, 0);
  slew.add(work);

  // crane state: slew angle, trolley radius, rope length, and the swinging hook
  const st = { theta: 0.5, r: 30, L: 24, hx: 0, hz: 0, vx: 0, vz: 0, init: false };
  const tip = new THREE.Vector3(), mid = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const pose = (dt) => {
    slew.rotation.y = st.theta;
    trolley.position.x = st.r;
    tip.set(mx + st.r * Math.cos(st.theta), H + 0.5, -st.r * Math.sin(st.theta));
    if (!st.init) { st.hx = tip.x; st.hz = tip.z; st.px = tip.x; st.pz = tip.z; st.vx = st.vz = 0; st.init = true; }
    // The load swings under the trolley. Damping acts on its motion relative to the trolley, so it
    // trails when the crane accelerates and settles in a couple of seconds once the crane is still.
    const tvx = (tip.x - st.px) / Math.max(dt, 1e-3), tvz = (tip.z - st.pz) / Math.max(dt, 1e-3);
    st.px = tip.x; st.pz = tip.z;
    const k = 9.81 / THREE.MathUtils.clamp(st.L, 4, 8), c = 1.5, n = Math.max(1, Math.ceil(dt / 0.016));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      st.vx += (-k * (st.hx - tip.x) - c * (st.vx - tvx)) * h; st.vz += (-k * (st.hz - tip.z) - c * (st.vz - tvz)) * h;
      st.hx += st.vx * h; st.hz += st.vz * h;
    }
    const dx = st.hx - tip.x, dz = st.hz - tip.z, d2 = Math.min(dx * dx + dz * dz, st.L * st.L * 0.6);
    hook.position.set(st.hx, tip.y - Math.sqrt(st.L * st.L - d2), st.hz);
    dir.copy(hook.position).setY(hook.position.y + 1.1).sub(tip);
    const len = dir.length();
    mid.copy(tip).addScaledVector(dir, 0.5);
    rope.position.copy(mid);
    rope.scale.set(1, len, 1);
    rope.quaternion.setFromUnitVectors(up, dir.multiplyScalar(-1 / len).negate());
  };

  return {
    g, st, slew, hook, tip, pose,
    update(day) {
      const n = THREE.MathUtils.smoothstep(day.night, 0.3, 0.8);
      lampMat.color.setRGB(5 * n, 0.25 * n, 0.12 * n);
      work.material.color.setRGB(6 * n, 5.4 * n, 4.2 * n);
    },
    /** Idle life when nobody is at the controls. */
    animate(time, playing) {
      if (playing) return;
      st.theta = 0.9 + Math.sin(time * 0.06) * 0.8;
      st.r = 30 + Math.sin(time * 0.09 + 1) * 14;
      st.L = 30 + Math.sin(time * 0.13 + 2) * 12;
      pose(0.016);
    },
  };
}

/** Date palms lining the avenue and gardens around the site. */
function buildPalms(parent) {
  const R = rng(77);
  const spots = [];
  // avenue running away from the towers, and a ring of gardens around the forecourt
  for (let z = -34; z > -205; z -= 13) for (const x of [-15, 15, -52, 52]) spots.push([x + (R() - 0.5) * 2, z + (R() - 0.5) * 3]);
  for (let i = 0; i < 46; i++) { const a = Math.PI * (0.02 + 0.96 * (i / 45)); spots.push([Math.cos(a) * (150 + R() * 40), -10 - Math.sin(a) * (130 + R() * 60)]); }
  for (let i = 0; i < 26; i++) { const sx = i % 2 ? 1 : -1; spots.push([sx * (62 + R() * 60), 30 + R() * 90]); }
  // two formal rows along the forecourt, outside the reflecting pools (a gap where the opening shot flies through)
  for (let z = 24; z < 150; z += 11.5) for (const x of [-52, 52, -14.2, 14.2]) {
    if (Math.abs(x) < 20 && (z < 30 || (x < 0 && z > 96))) continue;
    spots.push([x + (R() - 0.5) * 0.8, z + (R() - 0.5) * 1.5]);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3c2e, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f4a26, roughness: 0.9, side: THREE.DoubleSide });
  const FR = 11;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.3, 1, 7), trunkMat, spots.length);
  // a frond: a long tapered blade that droops along its length
  const frondGeo = new THREE.PlaneGeometry(0.9, 4.2, 1, 5);
  frondGeo.translate(0, 2.1, 0);
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = fp.getY(i) / 4.2; fp.setX(i, fp.getX(i) * (1 - y * 0.85)); fp.setZ(i, y * y * 1.7); }
  frondGeo.computeVertexNormals();
  const fronds = new THREE.InstancedMesh(frondGeo, leafMat, spots.length * FR);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  spots.forEach(([x, z], i) => {
    const h = 6.5 + R() * 4.5;
    trunks.setMatrixAt(i, m.compose(p.set(x, h / 2, z), q.identity(), sc.set(1, h, 1)));
    for (let k = 0; k < FR; k++) {
      e.set(0.95 + R() * 0.5, (k / FR) * Math.PI * 2 + R() * 0.4, 0, 'YXZ');
      const s = 0.8 + R() * 0.45;
      fronds.setMatrixAt(i * FR + k, m.compose(p.set(x, h - 0.1, z), q.setFromEuler(e), sc.set(s, s, s)));
    }
  });
  trunks.frustumCulled = fronds.frustumCulled = false;
  parent.add(trunks, fronds);
  return { update() {} };
}
