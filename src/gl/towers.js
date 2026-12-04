import * as THREE from 'three';
import { TOWER, LV, SLAB, GEN, ROOF, EAVE, APEX, SIDE, RING, BRAND } from './layout.js';
import { uvBox, uvPlane, uvCylinder, mk, boxOn, extrudeProfile, ribbonWall, sheetPileProfile, rad } from './geo.js';
import { windowsTexture, labelTexture } from './drawings.js';

const W = TOWER.halfW, D = TOWER.halfD;

function instancedBoxes(list, material, o = {}) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
  list.forEach((b, i) => {
    p.set(b.x, b.y, b.z); s.set(b.w, b.h, b.d);
    e.set(b.rx || 0, b.ry || 0, b.rz || 0); q.setFromEuler(e);
    mesh.setMatrixAt(i, m.compose(p, q, s));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = o.cast ?? false;
  mesh.receiveShadow = o.receive ?? false;
  mesh.computeBoundingSphere();
  return mesh;
}

/* ------------------------------------------------------------------ */
/*  Glass towers (typical floors)                                      */
/* ------------------------------------------------------------------ */

function buildGlassTower(group, M, shared, { x0, x1, z0, z1, y0, top, profile }) {
  const inset = 0.9;
  const cx = (x0 + x1) / 2;
  const shrink = profile.map(([x, y]) => [x + Math.sign(cx - x || 1) * inset, y - (y > y0 + 1 ? inset * 0.5 : 0)]);

  // warm lit interiors, seen through the skin
  const glow = mk(extrudeProfile(shrink, z0 + inset, z1 - inset), shared.glowMat, 0, 0, 0, { cast: false, receive: false });
  group.add(glow);
  // reflective skin
  const skin = mk(extrudeProfile(profile, z0, z1), shared.skinMat, 0, 0, 0, { cast: false, receive: false, order: 2 });
  group.add(skin);

  // floor plates reading through the façade + vertical champagne fins
  const bands = [], fins = [];
  const yTop = Math.max(...profile.map((p) => p[1]));
  for (let y = y0 + GEN.fh; y < yTop - 1; y += GEN.fh) {
    let xa = Infinity, xb = -Infinity;
    for (let i = 0; i <= 80; i++) {
      const x = x0 + ((x1 - x0) * i) / 80;
      if (top(x) >= y + 0.3) { xa = Math.min(xa, x); xb = Math.max(xb, x); }
    }
    if (xb - xa < 1) continue;
    bands.push({ x: (xa + xb) / 2, y, z: (z0 + z1) / 2, w: xb - xa + 0.3, h: 0.42, d: z1 - z0 + 0.3 });
  }
  const finBase = y0;
  const nx = Math.round((x1 - x0) / 2.5);
  for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    const h = top(x) - finBase;
    fins.push({ x, y: finBase + h / 2, z: z1 + 0.14, w: 0.13, h, d: 0.42 });
    fins.push({ x, y: finBase + h / 2, z: z0 - 0.14, w: 0.13, h, d: 0.42 });
  }
  const nz = Math.round((z1 - z0) / 2.33);
  for (let i = 1; i < nz; i++) {
    const z = z0 + ((z1 - z0) * i) / nz;
    for (const x of [x0, x1]) {
      const h = top(x) - finBase;
      fins.push({ x: x + (x === x0 ? -0.14 : 0.14), y: finBase + h / 2, z, w: 0.42, h, d: 0.13 });
    }
  }
  group.add(instancedBoxes(bands, M.steel));
  group.add(instancedBoxes(fins, shared.finMat));
}

/* ------------------------------------------------------------------ */
/*  Story storeys of the centre tower – open section cut               */
/* ------------------------------------------------------------------ */

function buildStoryShell(group, M) {
  const g = new THREE.Group();
  g.name = 'story-shell';
  group.add(g);

  // slabs (top of slab = finished level)
  const slabLevels = [LV.b1, LV.g, LV.l1, LV.l2, LV.l3, LV.l4];
  for (const y of slabLevels) boxOn(W * 2, SLAB, D * 2, M.concrete, 0, y - SLAB, 0, { parent: g, tile: 3 });
  // raft foundation
  boxOn(W * 2, 1.2, D * 2, M.concreteDark, 0, LV.raftBot, 0, { parent: g, tile: 3 });
  // blinding layer under the raft
  boxOn(W * 2, 0.12, D * 2, M.concrete, 0, LV.raftBot - 0.12, 0, { parent: g, tile: 3, cast: false });

  // section-cut plates (poché) with a brass datum line on every level
  for (const y of slabLevels) {
    boxOn(W * 2 + (y > -1 ? 0.6 : 0), SLAB, 0.05, M.poche, 0, y - SLAB, D + 0.02, { parent: g, cast: false });
    boxOn(W * 2 + (y > -1 ? 0.6 : 0), 0.035, 0.07, M.brass, 0, y - 0.035, D + 0.03, { parent: g, cast: false });
  }
  boxOn(W * 2, 1.2, 0.05, M.poche, 0, LV.raftBot, D + 0.02, { parent: g, cast: false });
  boxOn(W * 2, 0.035, 0.07, M.brass, 0, LV.b2 - 0.035, D + 0.03, { parent: g, cast: false });

  // side walls above ground
  for (const sx of [-1, 1]) {
    boxOn(0.3, LV.l4 - LV.g, D * 2, M.plaster, sx * (W + 0.15), LV.g, 0, { parent: g });
    boxOn(0.3, LV.l4 - LV.g, 0.05, M.poche, sx * (W + 0.15), LV.g, D + 0.02, { parent: g, cast: false });
  }

  // columns: a rear pair framing the core, a front pair tucked against the flank walls
  const cols = [[-6.6, -4.8], [6.6, -4.8], [-9.3, 4.8], [9.3, 4.8]];
  for (const [cx, cz] of cols) {
    mk(new THREE.CylinderGeometry(0.3, 0.3, LV.l3 - LV.g, 32), M.plaster, cx, (LV.l3 + LV.g) / 2, cz, { parent: g });
    mk(new THREE.CylinderGeometry(0.3, 0.3, LV.l4 - LV.l3, 32), M.charcoal, cx, (LV.l4 + LV.l3) / 2, cz, { parent: g });
    mk(new THREE.CylinderGeometry(0.42, 0.42, LV.g - LV.b2, 32), M.concreteSmooth, cx, (LV.g + LV.b2) / 2, cz, { parent: g });
    // painted parking bands, as on the company's real basement
    mk(new THREE.CylinderGeometry(0.43, 0.43, 1.1, 32), M.safetyWhite, cx, LV.b1 + 0.55, cz, { parent: g, cast: false });
    mk(new THREE.CylinderGeometry(0.435, 0.435, 0.5, 32), M.navy, cx, LV.b1 + 0.25, cz, { parent: g, cast: false });
  }

  // service core
  boxOn(6, LV.l4 - LV.b2, 3.5, M.concreteWall, 0, LV.b2, -D + 1.75, { parent: g, tile: 3 });

  // rear curtain wall above ground: glass + steel mullions
  const mull = [];
  const levels = [[LV.g, LV.l1], [LV.l1, LV.l2], [LV.l2, LV.l3], [LV.l3, LV.l4]];
  for (const [a, b] of levels) {
    const h = b - SLAB - a;
    for (const sx of [-1, 1]) {
      mk(new THREE.PlaneGeometry(7, h), M.glass, sx * 6.5, a + h / 2, -D + 0.08, { parent: g, cast: false, receive: false, order: 5 });
      for (let i = 0; i <= 4; i++) mull.push({ x: sx * (3 + i * 1.75), y: a + h / 2, z: -D + 0.08, w: 0.06, h, d: 0.16 });
      mull.push({ x: sx * 6.5, y: a + 0.04, z: -D + 0.08, w: 7, h: 0.08, d: 0.16 });
      mull.push({ x: sx * 6.5, y: a + h - 0.04, z: -D + 0.08, w: 7, h: 0.08, d: 0.16 });
      mull.push({ x: sx * 6.5, y: a + 1.05, z: -D + 0.08, w: 7, h: 0.05, d: 0.12 });
    }
  }
  g.add(instancedBoxes(mull, M.steel, { cast: true }));

  // The front of the storeys is cut away for the film. Once the visitor steps inside (360° tour) it closes:
  // a curtain wall with an entrance above ground, the fourth sheet-pile wall below it.
  const front = new THREE.Group();
  front.name = 'front';
  front.visible = false;
  g.add(front);
  const fm = [];
  for (const [a, b] of levels) {
    const h = b - SLAB - a, z = D - 0.07;
    mk(new THREE.PlaneGeometry(W * 2, h), M.glass, 0, a + h / 2, z, { parent: front, cast: false, receive: false, order: 5 });
    for (let i = 0; i <= 8; i++) fm.push({ x: -W + i * 2.5, y: a + h / 2, z, w: 0.07, h, d: 0.18 });
    fm.push({ x: 0, y: a + 0.04, z, w: W * 2, h: 0.08, d: 0.18 }, { x: 0, y: a + h - 0.04, z, w: W * 2, h: 0.08, d: 0.18 });
    fm.push({ x: 0, y: a + (a === LV.g ? 2.55 : 1.05), z, w: W * 2, h: 0.06, d: 0.14 });
  }
  // entrance: two pairs of doors with brass pulls
  for (const x of [-1.25, 0, 1.25]) fm.push({ x, y: LV.g + 1.275, z: D - 0.07, w: 0.09, h: 2.55, d: 0.2 });
  front.add(instancedBoxes(fm, M.steel, { cast: false }));
  for (const x of [-0.22, 0.22, -1.03, 1.03]) boxOn(0.035, 0.9, 0.05, M.brass, x, LV.g + 0.75, D - 0.2, { parent: front, cast: false });
  mk(ribbonWall(sheetPileProfile(-W - 0.04, W + 0.04, D + 0.04, 'x', 0.42), -13.5, 0, 2), M.rust, 0, 0, 0, { parent: front, cast: false });
  boxOn(W * 2, 0.3, 0.22, M.steel, 0, LV.b1 - SLAB - 0.34, D - 0.07, { parent: front, cast: false });
  g.userData.front = front;

  /* ---------- below ground ---------- */

  // steel sheet piles – the permanent basement wall (structural sheet piles)
  const pileTop = 0, pileToe = -13.5;
  const left = sheetPileProfile(-D - 0.4, D, -W - 0.04, 'z', -0.42);
  const right = sheetPileProfile(-D - 0.4, D, W + 0.04, 'z', 0.42);
  const back = sheetPileProfile(-W - 0.04, W + 0.04, -D - 0.04, 'x', -0.42);
  for (const pts of [left, right, back]) mk(ribbonWall(pts, pileToe, pileTop, 2), M.rust, 0, 0, 0, { parent: g });
  // waling beam + capping
  for (const sx of [-1, 1]) boxOn(0.22, 0.3, D * 2, M.steel, sx * (W - 0.07), LV.b1 - SLAB - 0.34, 0, { parent: g, cast: false });

  // soil – the cut face of the ground, left and right of the pit, and under the raft
  const soilH = 46, edge = W + 0.5, under = soilH + LV.raftBot - 0.12;
  for (const sx of [-1, 1]) {
    mk(uvPlane(170, soilH, 7), M.soil, sx * (edge + 85), -soilH / 2, D - 0.01, { parent: g, cast: false });
    // pavement build-up in section
    boxOn(170, 0.3, 0.06, M.poche, sx * (edge + 85), -0.3, D + 0.02, { parent: g, cast: false });
    boxOn(170, 0.03, 0.08, M.brass, sx * (edge + 85), -0.03, D + 0.03, { parent: g, cast: false });
    // return of the notch under the raft
    mk(uvPlane(1.6, under, 7), M.soil, sx * edge, LV.raftBot - 0.12 - under / 2, D - 0.8, { parent: g, cast: false, ry: -sx * Math.PI / 2 });
  }
  mk(uvPlane(edge * 2, under, 7), M.soil, 0, LV.raftBot - 0.12 - under / 2, D - 1.6, { parent: g, cast: false });

  // bored piles, exposed by the section
  for (const px of [-7.5, -2.5, 2.5, 7.5]) {
    mk(uvCylinder(0.5, LV.raftBot - LV.pileTip, 28, 3), M.concrete, px, (LV.raftBot + LV.pileTip) / 2, D - 0.95, { parent: g });
  }

  // buried services crossing the section: the infrastructure the company also builds
  const pipe = (r, x, y, mat, len = 1.3) => mk(new THREE.CylinderGeometry(r, r, len, 28), mat, x, y, D - 0.01 + len / 2 - 0.25, { parent: g, rx: Math.PI / 2 });
  pipe(0.55, -16.5, -3.2, M.concrete);
  mk(new THREE.CylinderGeometry(0.45, 0.45, 0.02, 28), M.black, -16.5, -3.2, D + 1.06, { parent: g, rx: Math.PI / 2, cast: false });
  pipe(0.16, -14.2, -1.5, M.navy);
  pipe(0.16, -13.6, -1.5, M.navy);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) pipe(0.07, 14 + i * 0.22, -1.2 - j * 0.22, M.safetyOrange, 1.1);
  boxOn(0.9, 0.62, 1.0, M.concreteDark, 14.22, -1.62, D + 0.2, { parent: g });

  // level markers standing on the section, like an architect's annotation
  const labels = [[LV.l3, '+13.80'], [LV.l2, '+9.60'], [LV.l1, '+5.40'], [LV.g, '±0.00'], [LV.b1, '−4.20'], [LV.b2, '−8.40']];
  for (const [y, text] of labels) {
    const mat = new THREE.MeshBasicMaterial({ map: labelTexture(text), transparent: true, depthWrite: false, fog: false, toneMapped: false });
    mk(new THREE.PlaneGeometry(2.6, 0.54), mat, -W - 2.0, y + 0.33, D + 0.12, { parent: g, cast: false, receive: false, order: 6 });
  }
  return g;
}

/* ------------------------------------------------------------------ */
/*  Crown + sky terrace of the centre tower                            */
/* ------------------------------------------------------------------ */

function buildCrown(group, M, shared) {
  const g = new THREE.Group();
  g.name = 'crown';
  group.add(g);

  // terrace deck
  boxOn(W * 2, 0.5, D * 2, M.concrete, 0, ROOF - 0.5, 0, { parent: g, tile: 3 });
  boxOn(W * 2 - 0.6, 0.06, D * 2 - 0.6, M.pavers, 0, ROOF, 0, { parent: g, tile: 3, cast: false });

  // portal frames following the gable of the mark
  const beams = [];
  const rafterLen = Math.hypot(W, APEX - EAVE), rafterAng = Math.atan2(APEX - EAVE, W);
  const frames = [-D, -D / 2, 0, D / 2, D];
  for (const z of frames) {
    for (const sx of [-1, 1]) {
      beams.push({ x: sx * (W - 0.15), y: (ROOF + EAVE) / 2, z, w: 0.3, h: EAVE - ROOF, d: 0.3 });
      beams.push({ x: sx * W / 2, y: (EAVE + APEX) / 2, z, w: rafterLen + 0.3, h: 0.34, d: 0.3, rz: sx * -rafterAng });
    }
  }
  // purlins
  for (const t of [0, 0.33, 0.66, 1]) {
    for (const sx of [-1, 1]) beams.push({ x: sx * W * (1 - t), y: EAVE + (APEX - EAVE) * t + 0.1, z: 0, w: 0.2, h: 0.2, d: D * 2 });
  }
  g.add(instancedBoxes(beams, M.steel, { cast: true }));

  // glass lantern: side walls, rear wall and roof (front stays open towards the city)
  const sideGlass = new THREE.PlaneGeometry(D * 2, EAVE - ROOF);
  for (const sx of [-1, 1]) mk(sideGlass, M.glass, sx * W, (ROOF + EAVE) / 2, 0, { parent: g, ry: sx * Math.PI / 2, cast: false, receive: false, order: 5 });
  const roofGlass = new THREE.PlaneGeometry(rafterLen, D * 2);
  for (const sx of [-1, 1]) {
    const m = mk(roofGlass, M.glass, sx * W / 2, (EAVE + APEX) / 2, 0, { parent: g, cast: false, receive: false, order: 5 });
    m.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), sx * -rafterAng));
  }
  const gable = new THREE.Shape();
  gable.moveTo(-W, ROOF); gable.lineTo(W, ROOF); gable.lineTo(W, EAVE); gable.lineTo(0, APEX); gable.lineTo(-W, EAVE); gable.closePath();
  mk(new THREE.ShapeGeometry(gable), M.glass, 0, 0, -D, { parent: g, cast: false, receive: false, order: 5 });

  // balustrade on the open front
  mk(new THREE.PlaneGeometry(W * 2 - 0.6, 1.15), M.glass, 0, ROOF + 0.63, D - 0.12, { parent: g, cast: false, receive: false, order: 6 });
  boxOn(W * 2 - 0.6, 0.05, 0.08, M.brassSoft, 0, ROOF + 1.2, D - 0.12, { parent: g, cast: false });

  // gold LED outline of the gable – this is what draws the mark at night
  const led = [];
  for (const sx of [-1, 1]) led.push({ x: sx * W / 2, y: (EAVE + APEX) / 2 + 0.3, z: D + 0.2, w: rafterLen + 0.34, h: 0.34, d: 0.3, rz: sx * -rafterAng });
  g.add(instancedBoxes(led, shared.edgeMat));

  // aviation light
  shared.beacon = mk(new THREE.SphereGeometry(0.35, 12, 8), M.lightRed, 0, APEX + 0.9, 0, { parent: g, cast: false, receive: false });
  boxOn(0.1, 0.9, 0.1, M.steel, 0, APEX, 0, { parent: g, cast: false });
  return g;
}

/* ------------------------------------------------------------------ */
/*  The arc of the mark                                                */
/* ------------------------------------------------------------------ */

function buildRing(group) {
  const start = rad(90 + RING.gapDeg), length = rad(360 - RING.gapDeg * 2);
  const geo = new THREE.RingGeometry(RING.rInner, RING.rOuter, 160, 1, start, length);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uDraw: { value: 0 }, uColor: { value: new THREE.Color(0xc9ad5e) }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vP;
      uniform float uDraw, uTime; uniform vec3 uColor;
      void main() {
        float r = length(vP);
        // angle measured from the bottom of the arc, growing symmetrically to both ends
        if (abs(vP.x) < ${RING.notch.toFixed(1)}) discard; // the centre tower passes through the arc
        float a = abs(atan(vP.x, -vP.y)) / ${rad(180 - RING.gapDeg).toFixed(5)};
        float head = uDraw * 1.08;
        float vis = smoothstep(head, head - 0.06, a);
        float edge = smoothstep(${RING.rInner.toFixed(1)}, ${(RING.rInner + 0.6).toFixed(1)}, r) * smoothstep(${RING.rOuter.toFixed(1)}, ${(RING.rOuter - 0.6).toFixed(1)}, r);
        // fine drafting hatch across the band
        float hatch = 0.82 + 0.18 * step(0.5, fract((vP.x + vP.y) * 0.55));
        float rim = 1.0 + 1.6 * (smoothstep(${(RING.rInner + 1.4).toFixed(1)}, ${RING.rInner.toFixed(1)}, r) + smoothstep(${(RING.rOuter - 1.4).toFixed(1)}, ${RING.rOuter.toFixed(1)}, r));
        float tip = smoothstep(head - 0.1, head - 0.02, a) * vis * 2.5;
        float sheen = 0.78 + 0.22 * sin(vP.y * 0.05 + uTime * 0.35);
        vec3 col = uColor * (0.62 * hatch * rim * sheen + tip);
        gl_FragColor = vec4(col, vis * edge * 0.96);
      }`,
  });
  const ring = new THREE.Mesh(geo, mat);
  ring.position.set(0, RING.cy, RING.z);
  ring.renderOrder = 9;
  ring.visible = false;
  ring.frustumCulled = false;
  group.add(ring);
  return ring;
}

/* ------------------------------------------------------------------ */

export function buildTowers(scene, M) {
  const group = new THREE.Group();
  group.name = 'towers';
  scene.add(group);

  const shared = {
    glowMat: new THREE.MeshStandardMaterial({ color: 0x0a0f16, roughness: 0.95, emissive: 0xffffff, emissiveMap: windowsTexture(11), emissiveIntensity: 0.1 }),
    // turquoise-tinted glazing: the cool counterpart to the gold fins
    skinMat: new THREE.MeshStandardMaterial({ color: 0x6fcfc8, roughness: 0.07, metalness: 1.0, transparent: true, opacity: 0.6, envMapIntensity: 1.25 }),
    finMat: new THREE.MeshStandardMaterial({ color: 0xbfae78, roughness: 0.38, metalness: 1.0, envMapIntensity: 1.3 }),
    edgeMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), fog: false }),
  };

  const shell = buildStoryShell(group, M);

  // centre tower, typical floors (above the story storeys)
  buildGlassTower(group, M, shared, {
    x0: -W, x1: W, z0: -D, z1: D, y0: GEN.y0, top: () => ROOF,
    profile: [[-W, GEN.y0], [W, GEN.y0], [W, ROOF], [-W, ROOF]],
  });
  // its flanks next to the story storeys: skin only, the interior is real there
  for (const sx of [-1, 1]) {
    mk(new THREE.PlaneGeometry(D * 2, LV.l4), shared.skinMat, sx * (W + 0.32), LV.l4 / 2, 0, { parent: group, ry: sx * Math.PI / 2, cast: false, receive: false });
    const fins = [];
    for (let i = 0; i <= 6; i++) fins.push({ x: sx * (W + 0.46), y: LV.l4 / 2, z: -D + (i * D * 2) / 6, w: 0.42, h: LV.l4, d: 0.13 });
    group.add(instancedBoxes(fins, shared.finMat));
  }

  // side towers with sloped crowns
  const leftTop = (x) => SIDE.outer + ((x + SIDE.x1) / (SIDE.x1 - SIDE.x0)) * (SIDE.inner - SIDE.outer);
  buildGlassTower(group, M, shared, {
    x0: -SIDE.x1, x1: -SIDE.x0, z0: -D, z1: D, y0: 0, top: leftTop,
    profile: [[-SIDE.x1, 0], [-SIDE.x0, 0], [-SIDE.x0, SIDE.inner], [-SIDE.x1, SIDE.outer]],
  });
  const rightTop = (x) => leftTop(-x);
  buildGlassTower(group, M, shared, {
    x0: SIDE.x0, x1: SIDE.x1, z0: -D, z1: D, y0: 0, top: rightTop,
    profile: [[SIDE.x0, 0], [SIDE.x1, 0], [SIDE.x1, SIDE.outer], [SIDE.x0, SIDE.inner]],
  });

  // gold LED edges tracing the silhouette of every tower
  const led = [];
  const slopeLen = Math.hypot(SIDE.x1 - SIDE.x0, SIDE.inner - SIDE.outer), slopeAng = Math.atan2(SIDE.inner - SIDE.outer, SIDE.x1 - SIDE.x0);
  for (const sx of [-1, 1]) {
    led.push({ x: sx * W, y: (EAVE + LV.l4) / 2, z: D + 0.3, w: 0.34, h: EAVE - LV.l4, d: 0.3 });
    led.push({ x: sx * SIDE.x0, y: SIDE.inner / 2, z: D + 0.3, w: 0.34, h: SIDE.inner, d: 0.3 });
    led.push({ x: sx * SIDE.x1, y: SIDE.outer / 2, z: D + 0.3, w: 0.34, h: SIDE.outer, d: 0.3 });
    led.push({ x: sx * (SIDE.x0 + SIDE.x1) / 2, y: (SIDE.inner + SIDE.outer) / 2 + 0.2, z: D + 0.3, w: slopeLen + 0.34, h: 0.34, d: 0.3, rz: -sx * slopeAng });
  }
  group.add(instancedBoxes(led, shared.edgeMat));

  buildCrown(group, M, shared);
  const ring = buildRing(group);

  const gold = new THREE.Color(1.0, 0.78, 0.36);
  const update = (day, t, time) => {
    const n = day.night;
    shared.glowMat.emissiveIntensity = 0.035 + n * 1.5;
    shared.skinMat.opacity = 0.74 - n * 0.3;
    // LED edges come on at dusk and peak in the finale
    const fin = THREE.MathUtils.smoothstep(t, 7.9, 8.6);
    const k = THREE.MathUtils.smoothstep(n, 0.45, 0.95) * (0.75 + fin * 1.9);
    shared.edgeMat.color.copy(gold).multiplyScalar(k);
    shared.beacon.visible = Math.sin(time * 3.2) > 0.2 && n > 0.3;
    ring.visible = fin > 0.001;
    ring.material.uniforms.uDraw.value = THREE.MathUtils.smoothstep(t, 8.05, 8.75);
    ring.material.uniforms.uTime.value = time;
  };

  return { group, shared, ring, update, front: shell.userData.front };
}

/* ------------------------------------------------------------------ */
/*  Ground                                                             */
/* ------------------------------------------------------------------ */

export function buildGround(scene, M) {
  const g = new THREE.Group();
  g.name = 'ground';
  scene.add(g);
  const far = new THREE.MeshStandardMaterial({ color: 0x23211d, roughness: 1 });
  // behind the section plane: solid ground
  mk(new THREE.PlaneGeometry(4000, 2400), far, 0, -0.25, D - 1200, { parent: g, rx: -Math.PI / 2, cast: false });
  // in front of the section plane: single-sided, so it vanishes when the camera goes underground
  mk(new THREE.PlaneGeometry(4000, 2400), far, 0, -0.25, D + 1200, { parent: g, rx: -Math.PI / 2, cast: false });
  // plaza
  mk(uvPlane(220, 150, 3), M.pavers, 0, 0.02, D + 75, { parent: g, rx: -Math.PI / 2, cast: false });
  // forecourt behind the cut (around the towers) and the gardens beyond it
  mk(uvPlane(220, 60, 3), M.pavers, 0, 0.02, D - 30, { parent: g, rx: -Math.PI / 2, cast: false });
  mk(new THREE.CircleGeometry(232, 48), new THREE.MeshStandardMaterial({ color: 0x3a3b2b, roughness: 1 }), 0, -0.08, -10, { parent: g, rx: -Math.PI / 2, cast: false });
  return g;
}
