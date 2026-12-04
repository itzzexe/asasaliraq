import * as THREE from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { MARK, WORDMARK } from '../brand/paths.js';
import { uvBox, mk, boxOn, extrudeProfile, rad } from './geo.js';
import { RING } from './layout.js';

// Hand-built engineering props. Every builder returns a Group resting on y = 0.

/** Turns a traced logo path into centred, y-up shapes scaled to `height` metres. */
function logoShapes(src, height) {
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${src.d}"/></svg>`);
  const s = height / src.h, cx = src.w / 2, cy = src.h / 2;
  const fix = (pts) => pts.map((p) => new THREE.Vector2((p.x - cx) * s, (cy - p.y) * s));
  const out = [];
  for (const path of data.paths) {
    for (const shape of path.toShapes(true)) {
      const sh = new THREE.Shape(fix(shape.getPoints(6)));
      sh.holes = shape.holes.map((h) => new THREE.Path(fix(h.getPoints(6))));
      out.push(sh);
    }
  }
  return { shapes: out, width: src.w * s };
}

export function createProps(M, shadowMat) {
  const P = {};
  const G = () => new THREE.Group();

  P.shadow = (w, d, x = 0, y = 0.012, z = 0, parent, strength = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadowMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.renderOrder = 3;
    if (strength !== 1) { m.material = shadowMat.clone(); m.material.opacity = strength; }
    parent?.add(m);
    return m;
  };

  /* ---------------- brand ---------------- */

  /** The mark as a solid, extruded object. */
  P.mark = (height = 2.4, depth = 0.1, mat = M.brass) => {
    const { shapes } = logoShapes(MARK, height);
    const geo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: depth * 0.12, bevelSize: height * 0.004, bevelSegments: 2, curveSegments: 4 });
    geo.translate(0, 0, -depth / 2);
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };

  /** The Arabic/Latin wordmark as a flat inlay. */
  P.wordmark = (height = 0.6, mat = M.brass) => {
    const { shapes, width } = logoShapes(WORDMARK, height);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shapes, 3), mat);
    m.userData.width = width;
    m.castShadow = false;
    return m;
  };

  /* ---------------- furniture ---------------- */

  P.desk = (w = 2.4, d = 1.0, h = 0.74, top = M.oak) => {
    const g = G();
    mk(uvBox(w, 0.04, d, 1.4), top, 0, h - 0.02, 0, { parent: g });
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 0.12);
      for (const sz of [-1, 1]) boxOn(0.04, h - 0.04, 0.04, M.steel, x, 0, sz * (d / 2 - 0.08), { parent: g });
      boxOn(0.04, 0.04, d - 0.2, M.steel, x, h - 0.1, 0, { parent: g, cast: false });
      boxOn(0.04, 0.04, d - 0.2, M.steel, x, 0.12, 0, { parent: g, cast: false });
    }
    boxOn(w - 0.28, 0.04, 0.04, M.steel, 0, h - 0.1, -(d / 2 - 0.08), { parent: g, cast: false });
    P.shadow(w * 1.25, d * 1.6, 0, 0.012, 0, g);
    return g;
  };

  P.monitor = (tex, w = 0.66) => {
    const g = G();
    const h = w * 9 / 16;
    const y = 0.14 + h / 2;
    boxOn(w + 0.016, h + 0.016, 0.022, M.black, 0, 0.132, 0, { parent: g });
    const scr = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.25, 1.25, 1.25) });
    mk(new THREE.PlaneGeometry(w, h), scr, 0, y, 0.0125, { parent: g, cast: false, receive: false });
    boxOn(0.05, 0.16, 0.03, M.steel, 0, 0, -0.03, { parent: g });
    boxOn(0.24, 0.012, 0.18, M.steel, 0, 0, -0.02, { parent: g });
    return g;
  };

  P.keyboard = () => {
    const g = G();
    boxOn(0.42, 0.014, 0.13, M.black, 0, 0, 0, { parent: g, cast: false });
    boxOn(0.06, 0.022, 0.1, M.black, 0.34, 0, 0, { parent: g, cast: false });
    return g;
  };

  P.laptop = (tex) => {
    const g = G();
    boxOn(0.34, 0.014, 0.235, M.steelLight, 0, 0, 0, { parent: g });
    const lid = G();
    boxOn(0.34, 0.225, 0.008, M.steelLight, 0, 0, 0, { parent: lid });
    mk(new THREE.PlaneGeometry(0.32, 0.2), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.2, 1.2, 1.2) }), 0, 0.113, 0.0045, { parent: lid, cast: false });
    lid.position.set(0, 0.014, -0.115);
    lid.rotation.x = -0.28;
    g.add(lid);
    return g;
  };

  P.stool = (h = 0.64) => {
    const g = G();
    mk(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 28), M.oak, 0, h - 0.017, 0, { parent: g });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = mk(new THREE.CylinderGeometry(0.011, 0.011, h, 8), M.steel, Math.cos(a) * 0.17, h / 2, Math.sin(a) * 0.17, { parent: g });
      leg.rotation.set(Math.sin(a) * 0.14, 0, -Math.cos(a) * 0.14);
    }
    mk(new THREE.TorusGeometry(0.19, 0.009, 6, 28), M.steel, 0, h * 0.36, 0, { parent: g, rx: Math.PI / 2, cast: false });
    P.shadow(0.6, 0.6, 0, 0.012, 0, g);
    return g;
  };

  P.bench = (len = 2.4) => {
    const g = G();
    mk(uvBox(len, 0.07, 0.46, 1.4), M.oak, 0, 0.44, 0, { parent: g });
    for (const sx of [-1, 1]) boxOn(0.03, 0.41, 0.42, M.steel, sx * (len / 2 - 0.3), 0, 0, { parent: g });
    P.shadow(len * 1.2, 1.0, 0, 0.012, 0, g);
    return g;
  };

  P.rug = (w, d, mat = M.teal) => boxOn(w, 0.015, d, mat, 0, 0, 0, { cast: false });

  /* ---------------- drafting ---------------- */

  P.draftingTable = (tex) => {
    const g = G();
    const board = G();
    mk(new THREE.BoxGeometry(1.6, 0.035, 1.1), M.white, 0, 0, 0, { parent: board });
    mk(new THREE.PlaneGeometry(1.42, 1.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), 0, 0.0185, 0, { parent: board, rx: -Math.PI / 2, cast: false });
    // parallel motion ruler + set square
    mk(new THREE.BoxGeometry(1.5, 0.008, 0.055), new THREE.MeshStandardMaterial({ color: 0xd9dde2, roughness: 0.15, transparent: true, opacity: 0.55 }), 0, 0.024, 0.18, { parent: board, cast: false });
    boxOn(1.6, 0.03, 0.05, M.steel, 0, -0.01, 0.57, { parent: board, cast: false });
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.3, 0); tri.lineTo(0, 0.18); tri.closePath();
    mk(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ color: 0xe9c46a, roughness: 0.2, transparent: true, opacity: 0.6, side: THREE.DoubleSide }), 0.25, 0.026, 0.1, { parent: board, rx: -Math.PI / 2, cast: false });
    board.position.set(0, 0.98, 0);
    board.rotation.x = rad(24);
    g.add(board);
    for (const sx of [-1, 1]) {
      const x = sx * 0.62;
      boxOn(0.045, 0.94, 0.045, M.steel, x, 0, 0.05, { parent: g });
      boxOn(0.045, 0.045, 0.82, M.steel, x, 0, 0.05, { parent: g, cast: false });
      const brace = boxOn(0.03, 0.72, 0.03, M.steel, x, 0.24, -0.16, { parent: g, cast: false });
      brace.rotation.x = rad(-32);
    }
    boxOn(1.24, 0.04, 0.04, M.steel, 0, 0.3, 0.05, { parent: g, cast: false });
    P.shadow(2.2, 1.7, 0, 0.012, 0, g);
    return g;
  };

  P.rolledPlan = (len = 0.95, r = 0.03, band = M.navy) => {
    const g = G();
    mk(new THREE.CylinderGeometry(r, r, len, 14), M.paper, 0, 0, 0, { parent: g, rz: Math.PI / 2 });
    mk(new THREE.CylinderGeometry(r + 0.002, r + 0.002, 0.03, 14), band, 0, 0, 0, { parent: g, rz: Math.PI / 2, cast: false });
    g.children.forEach((c) => (c.position.y = r));
    return g;
  };

  P.rollBin = () => {
    const g = G();
    boxOn(0.42, 0.5, 0.42, M.steel, 0, 0, 0, { parent: g });
    const bands = [M.navy, M.brassSoft, M.navy, M.red, M.navy, M.brassSoft, M.navy];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = 0.03 + (i % 3) * 0.008, len = 0.9 + (i % 4) * 0.09;
      const x = Math.cos(a) * 0.11, z = Math.sin(a) * 0.11;
      const roll = mk(new THREE.CylinderGeometry(r, r, len, 12), M.paper, x, 0.12 + len / 2, z, { parent: g });
      roll.rotation.set(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12);
      mk(new THREE.CylinderGeometry(r + 0.002, r + 0.002, 0.03, 12), bands[i], 0, len * 0.3, 0, { parent: roll, cast: false });
    }
    P.shadow(0.9, 0.9, 0, 0.012, 0, g);
    return g;
  };

  /** 1:250 presentation model of the three towers and the arc. */
  P.scaleModel = () => {
    const g = G();
    const k = 1 / 250;
    mk(uvBox(1.5, 0.92, 1.0, 1.2), M.oakDark, 0, 0.46, 0, { parent: g });
    boxOn(1.42, 0.03, 0.92, M.stone, 0, 0.92, 0, { parent: g });
    const model = G();
    const towers = [
      [[-10, 0], [10, 0], [10, 185], [0, 195], [-10, 185]],
      [[-37.5, 0], [-17.5, 0], [-17.5, 175], [-37.5, 157.5]],
      [[17.5, 0], [37.5, 0], [37.5, 157.5], [17.5, 175]],
    ];
    for (const t of towers) mk(extrudeProfile(t, -7, 7), M.white, 0, 0, 0, { parent: model });
    // context blocks
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996, r = 62 + (i % 5) * 16;
      const x = Math.cos(a) * r * 1.15, z = Math.sin(a) * r * 0.62;
      if (Math.abs(x) < 46 && Math.abs(z) < 16) continue;
      boxOn(12 + (i % 3) * 5, 8 + (i % 4) * 5, 12 + (i % 2) * 6, M.plasterWarm, x, 0, z, { parent: model });
    }
    // the arc, as a brass inlay standing behind the towers
    const start = rad(90 + RING.gapDeg), length = rad(360 - RING.gapDeg * 2);
    mk(new THREE.RingGeometry(RING.rInner, RING.rOuter, 72, 1, start, length), new THREE.MeshStandardMaterial({ color: 0xc8b06f, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }), 0, RING.cy, -16, { parent: model });
    model.scale.setScalar(k);
    model.position.set(0, 0.951, 0.1);
    g.add(model);
    mk(new THREE.BoxGeometry(1.36, 0.95, 0.86), M.acrylic, 0, 0.95 + 0.475, 0, { parent: g, cast: false, receive: false, order: 8 });
    P.shadow(2.3, 1.8, 0, 0.012, 0, g);
    return g;
  };

  P.sampleBoard = (mat, s = 0.32) => mk(uvBox(s, s, 0.025, 0.9), mat, 0, s / 2, 0);

  /* ---------------- site & survey ---------------- */

  P.hardHat = (mat = M.safetyWhite) => {
    const g = G();
    const dome = mk(new THREE.SphereGeometry(0.125, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat, 0, 0.02, 0, { parent: g });
    dome.scale.set(1, 0.92, 1.18);
    const brim = mk(new THREE.CylinderGeometry(0.14, 0.145, 0.014, 28), mat, 0, 0.022, 0.012, { parent: g });
    brim.scale.set(1, 1, 1.28);
    const ridge = mk(new THREE.TorusGeometry(0.118, 0.012, 6, 20, Math.PI), mat, 0, 0.02, 0, { parent: g, cast: false });
    ridge.rotation.y = Math.PI / 2;
    ridge.scale.set(1.18, 0.95, 1);
    return g;
  };

  P.totalStation = () => {
    const g = G();
    const top = 1.42;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.5;
      const leg = G();
      mk(new THREE.BoxGeometry(0.035, 1.56, 0.05), M.safetyYellow, 0, -0.78, 0, { parent: leg });
      mk(new THREE.ConeGeometry(0.02, 0.1, 8), M.steelLight, 0, -1.6, 0, { parent: leg, rx: Math.PI, cast: false });
      leg.position.set(Math.cos(a) * 0.06, top, Math.sin(a) * 0.06);
      leg.rotation.set(Math.sin(a) * -0.36, 0, Math.cos(a) * 0.36);
      g.add(leg);
    }
    mk(new THREE.CylinderGeometry(0.09, 0.1, 0.05, 18), M.steel, 0, top + 0.02, 0, { parent: g });
    boxOn(0.07, 0.24, 0.16, M.safetyYellow, -0.085, top + 0.05, 0, { parent: g });
    boxOn(0.07, 0.24, 0.16, M.safetyYellow, 0.085, top + 0.05, 0, { parent: g });
    boxOn(0.1, 0.06, 0.16, M.steel, 0, top + 0.05, 0, { parent: g });
    mk(new THREE.CylinderGeometry(0.035, 0.042, 0.2, 16), M.steel, 0, top + 0.2, 0, { parent: g, rx: Math.PI / 2 });
    mk(new THREE.CircleGeometry(0.03, 16), M.stone, 0, top + 0.2, 0.101, { parent: g, cast: false });
    boxOn(0.24, 0.025, 0.03, M.steel, 0, top + 0.3, 0, { parent: g, cast: false });
    P.shadow(1.5, 1.5, 0, 0.012, 0, g, 0.7);
    return g;
  };

  P.workLight = () => {
    const g = G();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = mk(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 8), M.steel, Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3, { parent: g });
      leg.rotation.set(Math.sin(a) * -0.75, 0, Math.cos(a) * 0.75);
    }
    mk(new THREE.CylinderGeometry(0.018, 0.018, 1.75, 8), M.safetyYellow, 0, 0.6 + 0.875, 0, { parent: g });
    boxOn(0.8, 0.03, 0.03, M.steel, 0, 2.3, 0, { parent: g, cast: false });
    for (const sx of [-1, 1]) {
      const head = G();
      mk(new THREE.BoxGeometry(0.32, 0.24, 0.07), M.black, 0, 0, 0, { parent: head });
      mk(new THREE.PlaneGeometry(0.28, 0.2), M.lightWork, 0, 0, 0.036, { parent: head, cast: false, receive: false });
      head.position.set(sx * 0.25, 2.46, 0.02);
      head.rotation.x = 0.3;
      g.add(head);
    }
    P.shadow(1.2, 1.2, 0, 0.012, 0, g, 0.6);
    return g;
  };

  P.pallet = () => {
    const g = G();
    for (const z of [-0.45, 0, 0.45]) boxOn(1.2, 0.1, 0.1, M.oakDark, 0, 0, z, { parent: g });
    for (let i = 0; i < 6; i++) boxOn(0.14, 0.022, 1.0, M.oak, -0.53 + i * 0.212, 0.1, 0, { parent: g });
    return g;
  };

  /** Reinforcement cage for a bored pile. Lies along X. */
  P.rebarCage = (len = 5, r = 0.4) => {
    const g = G();
    const bar = new THREE.MeshStandardMaterial({ color: 0x5a3d2e, roughness: 0.7, metalness: 0.6 });
    const n = 12;
    const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, len, 6), bar, n);
    const hoops = new THREE.InstancedMesh(new THREE.TorusGeometry(r + 0.014, 0.008, 5, 28), bar, Math.floor(len / 0.25));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      bars.setMatrixAt(i, m.compose(new THREE.Vector3(0, r + Math.cos(a) * r, Math.sin(a) * r), q, new THREE.Vector3(1, 1, 1)));
    }
    const qh = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
    for (let i = 0; i < hoops.count; i++) hoops.setMatrixAt(i, m.compose(new THREE.Vector3(-len / 2 + 0.15 + i * 0.25, r, 0), qh, new THREE.Vector3(1, 1, 1)));
    bars.castShadow = hoops.castShadow = true;
    g.add(bars, hoops);
    for (const x of [-len * 0.3, len * 0.3]) boxOn(0.12, 0.1, r * 2.6, M.oakDark, x, -0.1, 0, { parent: g });
    g.children.forEach((c) => (c.position.y += 0.1));
    P.shadow(len * 1.1, r * 5, 0, 0.012, 0, g);
    return g;
  };

  P.binderRow = (n = 7) => {
    const g = G();
    const cols = [M.navy, M.navyDeep, M.felt, M.navy, M.charcoal, M.brassSoft, M.navy, M.felt, M.navyDeep];
    let x = 0;
    for (let i = 0; i < n; i++) {
      const w = 0.055 + (i % 3) * 0.012, h = 0.3 + (i % 2) * 0.012;
      boxOn(w, h, 0.26, cols[i % cols.length], x + w / 2, 0, 0, { parent: g });
      boxOn(w * 0.6, 0.07, 0.002, M.paper, x + w / 2, h * 0.55, 0.131, { parent: g, cast: false });
      x += w + 0.004;
    }
    g.userData.width = x;
    return g;
  };

  /* ---------------- lighting & wall elements ---------------- */

  P.linearPendant = (len = 2.4, drop = 0.9, mat = M.lightWarm) => {
    const g = G(); // origin = ceiling
    boxOn(len, 0.045, 0.07, M.black, 0, -drop, 0, { parent: g, cast: false });
    mk(new THREE.PlaneGeometry(len - 0.04, 0.045), mat, 0, -drop - 0.002, 0, { parent: g, rx: Math.PI / 2, cast: false, receive: false });
    for (const sx of [-1, 1]) mk(new THREE.CylinderGeometry(0.003, 0.003, drop, 4), M.steel, sx * (len / 2 - 0.2), -drop / 2, 0, { parent: g, cast: false });
    return g;
  };

  P.ceilingStrip = (len, w = 0.09, mat = M.lightWarm) => mk(new THREE.PlaneGeometry(len, w), mat, 0, 0, 0, { rx: Math.PI / 2, cast: false, receive: false });

  P.spotTrack = (len = 6, n = 4, aim = 0.5) => {
    const g = G(); // origin = ceiling
    boxOn(len, 0.035, 0.04, M.black, 0, -0.035, 0, { parent: g, cast: false });
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (len / n) * (i + 0.5);
      const head = G();
      mk(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 14), M.black, 0, -0.1, 0, { parent: head, cast: false });
      mk(new THREE.CircleGeometry(0.036, 14), M.lightWarm, 0, -0.181, 0, { parent: head, rx: Math.PI / 2, cast: false, receive: false });
      head.position.set(x, -0.05, 0);
      head.rotation.x = aim;
      g.add(head);
    }
    return g;
  };

  /** Framed photograph. Photos keep a little self-illumination so they read like lit artwork. */
  P.frame = (tex, w, h, o = {}) => {
    const g = G();
    const depth = 0.05, border = o.border ?? 0.03;
    mk(new THREE.BoxGeometry(w + border * 2, h + border * 2, depth), M.black, 0, 0, 0, { parent: g });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.glow ?? 0.32 });
    const photo = mk(new THREE.PlaneGeometry(w, h), mat, 0, 0, depth / 2 + 0.002, { parent: g, cast: false });
    g.userData.photo = photo;
    return g;
  };

  P.elevator = (h = 2.4) => {
    const g = G();
    boxOn(1.5, h + 0.12, 0.06, M.brass, 0, 0, 0, { parent: g, cast: false });
    for (const sx of [-1, 1]) boxOn(0.64, h, 0.07, M.steelLight, sx * 0.33, 0, 0.005, { parent: g, cast: false });
    boxOn(0.012, h, 0.075, M.black, 0, 0, 0.006, { parent: g, cast: false });
    mk(new THREE.PlaneGeometry(0.22, 0.07), M.lightGold, 0, h + 0.3, 0.035, { parent: g, cast: false, receive: false });
    return g;
  };

  P.receptionDesk = () => {
    const g = G();
    mk(uvBox(4.4, 1.06, 0.9, 2), M.stone, 0, 0.53, 0, { parent: g });
    boxOn(4.5, 0.05, 1.0, M.oak, 0, 1.06, 0, { parent: g, tile: 1.4 });
    boxOn(4.42, 0.03, 0.92, M.brass, 0, 0.1, 0, { parent: g, cast: false });
    mk(new THREE.PlaneGeometry(4.3, 0.03), M.lightGold, 0, 0.045, 0.462, { parent: g, cast: false, receive: false });
    P.shadow(5.6, 2.2, 0, 0.012, 0.1, g);
    return g;
  };

  /** Large-format plotter with a sheet coming off the roll. */
  P.plotter = (tex) => {
    const g = G();
    for (const sx of [-1, 1]) { boxOn(0.05, 0.9, 0.42, M.steel, sx * 0.62, 0, 0, { parent: g }); boxOn(0.07, 0.04, 0.56, M.steel, sx * 0.62, 0, 0, { parent: g, cast: false }); }
    boxOn(1.24, 0.03, 0.03, M.steel, 0, 0.3, 0, { parent: g, cast: false });
    boxOn(1.5, 0.3, 0.42, M.white, 0, 0.9, 0, { parent: g });
    boxOn(1.5, 0.05, 0.44, M.charcoal, 0, 1.2, 0, { parent: g });
    mk(new THREE.PlaneGeometry(0.2, 0.07), M.lightCool, 0.56, 1.1, 0.212, { parent: g, cast: false, receive: false });
    // the plot, hanging in a soft curve
    const sheet = new THREE.PlaneGeometry(1.1, 0.78, 1, 10);
    const p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i) / 0.78; p.setZ(i, Math.sin(t * 1.6) * 0.16); }
    sheet.computeVertexNormals();
    mk(sheet, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.56, 0.22, { parent: g, cast: false });
    P.shadow(2.0, 1.1, 0, 0.012, 0, g);
    return g;
  };

  /** Concrete test cubes waiting for the crushing test. */
  P.testCubes = () => {
    const g = G();
    boxOn(0.74, 0.02, 0.5, M.steel, 0, 0, 0, { parent: g, cast: false });
    for (let i = 0; i < 6; i++) {
      const c = mk(uvBox(0.15, 0.15, 0.15, 0.6), i === 4 ? M.concreteDark : M.concrete, -0.24 + (i % 3) * 0.24, 0.095, -0.11 + Math.floor(i / 3) * 0.22, { parent: g });
      c.rotation.y = (i * 0.37) % 0.3 - 0.15;
      boxOn(0.07, 0.001, 0.04, M.paper, c.position.x, 0.171, c.position.z, { parent: g, cast: false });
    }
    return g;
  };

  /** Festoon lighting strung between two points. */
  P.festoon = (a, b, sag, n, mat) => {
    const g = G();
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid.clone().setY(mid.y - sag), b);
    mk(new THREE.TubeGeometry(curve, 24, 0.008, 4), M.black, 0, 0, 0, { parent: g, cast: false });
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), mat, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const p = curve.getPoint((i + 0.5) / n); bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y - 0.07, p.z)); }
    bulbs.frustumCulled = false;
    g.add(bulbs);
    return g;
  };

  P.planter = (h = 0.5, r = 0.26, mat = M.stone) => mk(new THREE.CylinderGeometry(r, r * 0.82, h, 24), mat, 0, h / 2, 0);

  return P;
}
