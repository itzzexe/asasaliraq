import * as THREE from 'three';
import { TOWER, LV, SLAB, ROOF } from './layout.js';
import { uvBox, uvPlane, mk, boxOn, rad } from './geo.js';
import { sheetTexture, screenTexture, programmeTexture, plaqueTexture, parkingTexture } from './drawings.js';

const W = TOWER.halfW, D = TOWER.halfD;
const CORE_Z = -D + 3.5; // front face of the service core

export const PROJECT_HERO = {
  fawz: { src: '/projects/fawz/01.webp', aspect: 1280 / 970 },
  kirkuk: { src: '/projects/kirkuk/02.webp', aspect: 1600 / 900 },
  ramadi: { src: '/projects/ramadi/06.webp', aspect: 960 / 1280 },
};

/** Builds every storey's content. Returns handles the app animates or raycasts. */
export function buildFloors(scene, M, P, A) {
  const root = new THREE.Group();
  root.name = 'floors';
  scene.add(root);
  const interactive = [];

  const photo = (src) => {
    const t = M.tex(src, true);
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  };
  const add = (obj, x, y, z, ry = 0, parent = root) => { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; };
  const finish = (mat, y, tile, parent) => boxOn(W * 2 - 0.02, 0.03, D * 2 - 0.02, mat, 0, y, 0, { parent, tile, cast: false });

  // soft pool of light on a wall behind artwork / signage
  const washTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(128, 110, 6, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,226,180,0.95)'); grd.addColorStop(0.45, 'rgba(255,205,140,0.3)'); grd.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  washTex.colorSpace = THREE.SRGBColorSpace;
  const wash = (w, h, strength = 1) => mk(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: washTex, transparent: true, opacity: strength, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 0, 0, 0, { cast: false, receive: false, order: 4 });

  /* ================================================================== */
  /*  B2 – THE FOUNDATION                                                */
  /* ================================================================== */
  {
    const g = new THREE.Group(); g.name = 'b2'; root.add(g);
    const y = LV.b2;

    add(P.workLight(), -5.4, y, 3.1, rad(40), g);
    add(P.workLight(), 6.6, y, -2.6, rad(-150), g);

    // pallet of cement
    const pal = add(P.pallet(), 4.3, y, 2.9, rad(-14), g);
    P.shadow(2.2, 2.0, 0, 0.012, 0, pal);
    const bag = (x, yy, z, ry) => A.place('cement_bag', x, yy, z, { ry, parent: pal });
    bag(-0.27, 0.122, 0.1, 0); bag(0.25, 0.122, 0.1, 0.04);
    bag(0, 0.3, -0.12, Math.PI / 2 + 0.05); bag(0.02, 0.3, 0.36, Math.PI / 2);
    bag(-0.18, 0.48, 0.12, 0.2);
    add(P.hardHat(M.safetyYellow), 0.22, 0.48, 0.2, 0.6, pal);

    A.place('portable_generator', 7.7, y, 0.8, { ry: rad(-35), parent: g });
    P.shadow(1.6, 1.3, 7.7, y + 0.012, 0.8, g);
    A.place('hand_truck', 1.6, y, 4.2, { ry: rad(28), parent: g });
    P.shadow(1.2, 1.2, 1.6, y + 0.012, 4.2, g, 0.7);
    A.place('metal_toolbox', -3.6, y, 4.4, { ry: rad(24), parent: g });
    P.shadow(0.9, 0.8, -3.6, y + 0.012, 4.4, g);
    add(P.hardHat(M.safetyWhite), -3.56, y + 0.3, 4.38, 0.9, g);
    A.place('sledgehammer_01', -2.3, y, 4.9, { tilt: [0, 0, Math.PI / 2], ry: rad(-20), parent: g });
    A.place('rusted_spade_01', -6.08, y, 5.05, { rz: rad(-9), parent: g });
    A.place('ladder_sectioned_01', -8.1, y, -6.2, { rx: rad(-11), parent: g });

    // reinforcement cage waiting to be lowered into a pile bore
    add(P.rebarCage(5.2, 0.38), -2.2, y, 0.3, rad(12), g);

    // more of the site: welding set, a barrier, the fitters' cart, crates, and lamps hung from the slab above
    A.place('portable_welding_cart', -7.7, y, 2.3, { ry: rad(70), parent: g });
    P.shadow(1.2, 1.1, -7.7, y + 0.012, 2.3, g, 0.8);
    A.place('concrete_road_barrier', 0.4, y, -2.95, { ry: rad(3), parent: g });
    A.place('tool_cart', 8.7, y, 4.5, { ry: rad(-90), parent: g });
    P.shadow(1.1, 1.5, 8.7, y + 0.012, 4.5, g, 0.8);
    A.place('pipe_wrench', 8.62, y + 0.84, 4.3, { parent: g, tilt: [Math.PI / 2, 0, 0], ry: rad(25) });
    A.place('plastic_crate_01', -6.5, y, 5.0, { ry: rad(15), parent: g });
    A.place('plastic_crate_01', -6.46, y + 0.26, 5.02, { ry: rad(-8), parent: g });
    A.place('cardboard_box_01', 7.5, y, -5.6, { ry: rad(20), parent: g });
    for (const x of [-5.6, 0.6, 6.2]) A.place('hanging_industrial_lamp', x, LV.b1 - SLAB - 1.36, 1.6, { parent: g, cast: false });

    // temporary cable run between the lamps
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-5.4, y + 0.02, 3.1), new THREE.Vector3(-2, y + 0.02, 5.2), new THREE.Vector3(3, y + 0.02, 5.4), new THREE.Vector3(6.4, y + 0.02, 2.2), new THREE.Vector3(7.5, y + 0.02, 1.4)]);
    mk(new THREE.TubeGeometry(curve, 60, 0.018, 6), M.safetyOrange, 0, 0, 0, { parent: g, cast: false });
  }

  /* ================================================================== */
  /*  B1 – PARKING                                                       */
  /* ================================================================== */
  {
    const g = new THREE.Group(); g.name = 'b1'; root.add(g);
    const y = LV.b1, ceil = LV.g - SLAB;
    mk(new THREE.PlaneGeometry(18.6, 13), new THREE.MeshBasicMaterial({ map: parkingTexture(), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 0, y + 0.01, 0.2, { parent: g, rx: -Math.PI / 2, cast: false, receive: false });
    // exposed services under the slab, as in the real basement
    for (const [z, r, mat] of [[2.6, 0.045, M.red], [2.2, 0.045, M.red], [-1.0, 0.08, M.steelLight]]) {
      mk(new THREE.CylinderGeometry(r, r, W * 2 - 0.4, 12), mat, 0, ceil - 0.32, z, { parent: g, rz: Math.PI / 2, cast: false });
    }
    boxOn(W * 2 - 0.6, 0.07, 0.34, M.steel, 0, ceil - 0.62, 0.6, { parent: g, cast: false });
    for (const x of [-6, 0, 6]) {
      boxOn(1.3, 0.05, 0.12, M.white, x, ceil - 0.2, 3.6, { parent: g, cast: false });
      add(P.ceilingStrip(1.24, 0.09, M.lightCool), x, ceil - 0.205, 3.6, 0, g);
    }
  }

  /* ================================================================== */
  /*  GROUND – LOBBY                                                     */
  /* ================================================================== */
  {
    const g = new THREE.Group(); g.name = 'lobby'; root.add(g);
    const y = LV.g, ceil = LV.l1 - SLAB;
    finish(M.marble, y, 3.2, g);
    // soffit with two recessed light slots
    boxOn(W * 2 - 0.02, 0.08, D * 2 - 0.02, M.plaster, 0, ceil - 0.18, 0, { parent: g, cast: false });
    for (const z of [2.6, -0.8]) add(P.ceilingStrip(15, 0.12, M.lightWarm), 0, ceil - 0.185, z, 0, g);

    // feature wall on the core: fluted timber, brass mark, back-glow
    boxOn(6.06, ceil - 0.18, 0.06, M.oakDark, 0, y, CORE_Z + 0.03, { parent: g, tile: 1.6 });
    const slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, ceil - 0.2, 0.06), M.oakDark, 34);
    const mm = new THREE.Matrix4();
    for (let i = 0; i < 34; i++) slats.setMatrixAt(i, mm.makeTranslation(-2.97 + i * 0.18, y + (ceil - 0.2) / 2, CORE_Z + 0.09));
    slats.castShadow = true; slats.receiveShadow = true;
    g.add(slats);
    add(wash(4.6, 4.4, 0.3), 0, y + 3.1, CORE_Z + 0.125, 0, g);
    add(P.mark(2.25, 0.09), 0, y + 3.22, CORE_Z + 0.2, 0, g);
    const word = P.wordmark(0.5, new THREE.MeshStandardMaterial({ color: 0xd9c487, metalness: 1, roughness: 0.3, emissive: 0xc8a85a, emissiveIntensity: 0.35 }));
    add(word, 0, y + 1.66, CORE_Z + 0.135, 0, g);

    add(P.receptionDesk(), 0, y, -1.25, 0, g);
    A.place('dining_chair_02', -0.95, y + 0.03, -2.2, { parent: g, ry: rad(8) });
    A.place('dining_chair_02', 0.95, y + 0.03, -2.25, { parent: g, ry: rad(-12) });
    A.place('potted_plant_01', 6.9, y + 0.03, 4.9, { parent: g, s: 1.25, ry: 1.1 });
    P.shadow(1.2, 1.2, 6.9, y + 0.04, 4.9, g);
    A.place('book_encyclopedia_set_01', -W + 0.38, y + 0.71, 0.55, { parent: g, ry: Math.PI / 2 });
    A.place('potted_plant_04', 1.75, y + 1.11, -1.2, { parent: g, s: 1.5 });
    A.place('desk_lamp_arm_01', -1.7, y + 1.11, -1.3, { parent: g, ry: rad(160), s: 0.75 });

    // lifts on both flanks of the core
    add(P.elevator(2.5), 3.035, y, -5.2, Math.PI / 2, g);
    add(P.elevator(2.5), -3.035, y, -5.2, -Math.PI / 2, g);

    // waiting area
    add(P.rug(5.0, 3.6), -5.7, y + 0.03, 1.5, 0, g);
    A.place('sofa_02', -5.7, y + 0.045, 0.25, { parent: g, s: 1.18 });
    P.shadow(3.0, 1.7, -5.7, y + 0.05, 0.25, g);
    A.place('modern_coffee_table_01', -5.7, y + 0.045, 1.75, { parent: g, ry: Math.PI / 2 });
    P.shadow(1.8, 1.1, -5.7, y + 0.05, 1.75, g);
    A.place('modern_arm_chair_01', -7.75, y + 0.045, 2.2, { parent: g, ry: rad(68) });
    P.shadow(1.4, 1.4, -7.75, y + 0.05, 2.2, g);
    A.place('modern_arm_chair_01', -3.65, y + 0.045, 2.2, { parent: g, ry: rad(-68) });
    P.shadow(1.4, 1.4, -3.65, y + 0.05, 2.2, g);
    A.place('binder_notebook', -5.6, y + 0.44, 1.75, { parent: g, ry: rad(18), s: 0.7 });
    for (const [x, z, s] of [[-6.5, 1.3, 1.25], [-5.6, 1.9, 1.0], [-4.7, 1.2, 1.15]]) {
      const h = 0.95 * s;
      A.place('modern_ceiling_lamp_01', x, ceil - 0.18 - h, z, { parent: g, s, cast: false });
    }
    A.place('potted_plant_02', -8.9, y + 0.03, -2.2, { parent: g, s: 1.9 });
    P.shadow(1.6, 1.6, -8.9, y + 0.04, -2.2, g);
    // credenza against the left wall, with the company's work on it
    A.place('modern_wooden_cabinet', -W + 0.32, y + 0.03, 1.4, { parent: g, ry: Math.PI / 2 });
    P.shadow(1.0, 3.0, -W + 0.4, y + 0.04, 1.4, g);
    add(P.frame(photo('/projects/ramadi/08-t.webp'), 1.5, 1.125, { glow: 0.3, border: 0.025 }), -W + 0.04, y + 1.95, 1.4, Math.PI / 2, g);
    A.place('potted_plant_04', -W + 0.34, y + 0.71, 2.3, { parent: g, s: 1.4 });

    // right flank: the flagship render, framed
    const hero = P.frame(photo('/projects/fawz/01.webp'), 3.0, 3.0 / PROJECT_HERO.fawz.aspect, { glow: 0.42 });
    add(hero, W - 0.04, y + 2.55, 0.7, -Math.PI / 2, g);
    add(P.bench(2.6), W - 0.75, y + 0.03, 0.7, Math.PI / 2, g);
    A.place('potted_plant_02', 8.8, y + 0.03, -2.6, { parent: g, s: 2.1, ry: 1.2 });
    P.shadow(1.7, 1.7, 8.8, y + 0.04, -2.6, g);
    A.place('side_table_01', 8.9, y + 0.03, 3.6, { parent: g });
    A.place('potted_plant_04', 8.9, y + 0.58, 3.6, { parent: g, s: 1.4 });
  }

  /* ================================================================== */
  /*  LEVEL 1 – DESIGN STUDIO                                            */
  /* ================================================================== */
  {
    const g = new THREE.Group(); g.name = 'studio'; root.add(g);
    const y = LV.l1, ceil = LV.l2 - SLAB;
    finish(M.parquet, y, 2.6, g);

    // pin-up wall on the core
    boxOn(5.7, 3.0, 0.05, M.felt, 0, y + 0.42, CORE_Z + 0.03, { parent: g });
    const pin = (tex, w, h, x, yy, rot = 0) => {
      const m = mk(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), x, y + yy, CORE_Z + 0.062, { parent: g, cast: false });
      m.rotation.z = rot;
      mk(new THREE.SphereGeometry(0.012, 8, 6), M.brass, x - w / 2 + 0.04, y + yy + h / 2 - 0.04, CORE_Z + 0.07, { parent: g, cast: false });
      mk(new THREE.SphereGeometry(0.012, 8, 6), M.brass, x + w / 2 - 0.04, y + yy + h / 2 - 0.04, CORE_Z + 0.07, { parent: g, cast: false });
      return m;
    };
    pin(sheetTexture('elevation', 'cyan'), 2.1, 1.485, -1.55, 2.05, 0.004);
    pin(sheetTexture('section', 'paper'), 1.45, 1.025, 0.45, 2.55, -0.006);
    pin(photo('/projects/fawz/02-t.webp'), 0.74, 0.555, 1.85, 2.85, 0.01);
    pin(photo('/projects/fawz/09-t.webp'), 0.74, 0.555, 2.38, 2.2, -0.012);
    pin(photo('/projects/kirkuk/04-t.webp'), 0.74, 0.555, 1.62, 1.52, 0.008);
    pin(photo('/projects/ramadi/04-t.webp'), 0.74, 0.555, 0.5, 1.3, -0.004);
    add(P.linearPendant(5.2, 0.35), 0, ceil, CORE_Z + 0.9, 0, g);

    // drafting station
    add(P.draftingTable(sheetTexture('plan', 'paper')), -5.7, y + 0.03, 1.5, rad(18), g);
    A.place('metal_stool_01', -5.2, y + 0.03, 2.75, { parent: g, s: 0.82 });
    add(P.rollBin(), -7.75, y + 0.03, 2.6, 0.3, g);
    A.place('side_table_01', -7.7, y + 0.03, 0.9, { parent: g });
    A.place('desk_lamp_arm_01', -7.7, y + 0.58, 0.9, { parent: g, ry: rad(-140), s: 0.8 });
    add(P.linearPendant(2.2, 1.0), -5.7, ceil, 1.5, rad(18), g);

    // the presentation model – hero of the room
    add(P.scaleModel(), 0.1, y + 0.03, 2.5, 0, g);
    A.place('modern_ceiling_lamp_01', 0.1, ceil - 1.15, 2.4, { parent: g, s: 1.2, cast: false });

    // long CAD table
    const table = add(P.desk(4.4, 1.15, 0.75), 5.5, y + 0.03, 1.2, 0, g);
    const ty = 0.75;
    add(P.monitor(screenTexture('plan'), 0.7), -1.25, ty, -0.22, rad(6), table);
    add(P.monitor(screenTexture('elevation'), 0.7), 0.55, ty, -0.22, rad(-5), table);
    add(P.keyboard(), -1.25, ty, 0.22, rad(4), table);
    add(P.keyboard(), 0.55, ty, 0.22, rad(-3), table);
    A.place('office_notepads', -0.32, ty, 0.3, { parent: table, s: 0.42, ry: rad(-8) });
    A.place('stationery_supplies', 1.2, ty, 0.3, { parent: table, ry: rad(20) });
    A.place('measuring_tape_01', -0.4, ty, -0.15, { parent: table, ry: rad(40) });
    A.place('magnifying_glass_01', 1.55, ty, 0.05, { parent: table, tilt: [Math.PI / 2, 0, 0], ry: rad(-30) });
    A.place('binder_notebook', 1.75, ty, -0.28, { parent: table, ry: rad(-12), s: 0.8 });
    A.place('desk_lamp_arm_01', -2.0, ty, -0.3, { parent: table, ry: rad(35), s: 0.85 });
    add(P.hardHat(M.safetyWhite), 1.95, ty, 0.32, rad(-50), table);
    A.place('potted_plant_04', -1.95, ty, 0.3, { parent: table, s: 1.3 });
    add(P.rolledPlan(0.9, 0.03), 0.2, ty, 0.44, rad(4), table);
    A.place('metal_stool_02', 4.3, y + 0.03, 2.3, { parent: g, s: 1.2 });
    A.place('metal_stool_02', 6.2, y + 0.03, 2.35, { parent: g, s: 1.2, ry: 0.7 });
    A.place('cardboard_box_01', -8.9, y + 0.03, -5.7, { parent: g, ry: rad(12) });
    A.place('cardboard_box_01', -8.3, y + 0.03, -5.9, { parent: g, ry: rad(-30), s: 0.85 });
    add(P.linearPendant(3.8, 1.05), 5.5, ceil, 1.2, 0, g);

    // material library on the left wall
    for (const yy of [1.05, 1.75]) boxOn(0.16, 0.035, 4.6, M.oak, -W + 0.09, y + yy, -1.2, { parent: g, tile: 1.4 });
    const samples = [M.marble, M.oak, M.concrete, M.brass, M.parquet, M.pavers, M.stone, M.rust, M.concreteFloor, M.oakDark];
    samples.forEach((mat, i) => {
      const b = P.sampleBoard(mat, 0.36);
      b.rotation.set(0, Math.PI / 2, 0);
      b.rotation.z = -0.1;
      add(b, -W + 0.1, y + (i % 2 ? 1.085 : 1.785) + 0.18, -3.2 + Math.floor(i / 2) * 0.92 + (i % 2) * 0.3, Math.PI / 2, g);
    });
    A.place('potted_plant_02', 8.7, y + 0.03, -5.4, { parent: g, s: 1.8, ry: 2 });
    P.shadow(1.6, 1.6, 8.7, y + 0.04, -5.4, g);
    A.place('mid_century_lounge_chair', -8.2, y + 0.03, 4.9, { parent: g, ry: rad(125) });
    P.shadow(1.5, 1.5, -8.2, y + 0.04, 4.9, g);
    add(P.rug(3.2, 2.2), -5.6, y + 0.03, 2.0, rad(18), g);
  }

  /* ================================================================== */
  /*  LEVEL 2 – ENGINEERING & SITE OFFICE                                */
  /* ================================================================== */
  {
    const g = new THREE.Group(); g.name = 'office'; root.add(g);
    const y = LV.l2, ceil = LV.l3 - SLAB;
    finish(M.concreteFloor, y, 4, g);
    for (const z of [3.0, -0.4]) { boxOn(8, 0.05, 0.1, M.black, 0, ceil - 0.06, z, { parent: g, cast: false }); add(P.ceilingStrip(7.9, 0.07, M.lightCool), 0, ceil - 0.062, z, 0, g); }
    boxOn(W * 2 - 1, 0.06, 0.32, M.steel, 0, ceil - 0.42, -2.2, { parent: g, cast: false });
    for (const x of [-7, -2.4, 2.4, 7]) boxOn(0.02, 0.36, 0.02, M.steel, x, ceil - 0.36, -2.2, { parent: g, cast: false });

    // programme wall
    boxOn(3.5, 2.0, 0.07, M.black, -1.05, y + 0.95, CORE_Z + 0.04, { parent: g });
    mk(new THREE.PlaneGeometry(3.4, 1.9125), new THREE.MeshBasicMaterial({ map: programmeTexture(), color: new THREE.Color(1.15, 1.15, 1.15) }), -1.05, y + 1.95, CORE_Z + 0.078, { parent: g, cast: false, receive: false });
    add(P.frame(photo('/projects/fawz/07-t.webp'), 0.96, 0.72, { glow: 0.3, border: 0.02 }), 1.95, y + 2.42, CORE_Z + 0.03, 0, g);
    add(P.frame(photo('/projects/kirkuk/07-t.webp'), 0.96, 0.72, { glow: 0.3, border: 0.02 }), 1.95, y + 1.5, CORE_Z + 0.03, 0, g);

    // coordination table
    const table = add(P.desk(3.9, 1.35, 0.75), -0.9, y + 0.03, 1.5, 0, g);
    const ty = 0.75;
    add(P.laptop(screenTexture('section')), -1.1, ty, 0.1, rad(12), table);
    const drawing = mk(new THREE.PlaneGeometry(1.5, 1.06), new THREE.MeshStandardMaterial({ map: sheetTexture('section', 'cyan'), roughness: 0.9 }), 0.55, ty + 0.004, 0.02, { parent: table, rx: -Math.PI / 2, cast: false });
    drawing.rotation.z = rad(-7);
    A.place('clipboard', -0.35, ty, 0.42, { parent: table, ry: rad(-15) });
    add(P.rolledPlan(1.0, 0.032), 0.6, ty, -0.52, rad(3), table);
    add(P.rolledPlan(0.9, 0.028, M.brassSoft), 0.75, ty, -0.44, rad(-5), table);
    add(P.hardHat(M.brass), 1.55, ty, 0.32, rad(-35), table);
    add(P.hardHat(M.safetyWhite), -1.72, ty, 0.36, rad(40), table);
    A.place('measuring_tape_01', 1.2, ty + 0.006, 0.1, { parent: table, ry: rad(70) });
    A.place('stationery_supplies', -1.55, ty, -0.35, { parent: table, ry: rad(-30) });
    A.place('metal_stool_02', -2.0, y + 0.03, 0.35, { parent: g, s: 1.2 });
    A.place('metal_stool_02', 0.2, y + 0.03, 0.3, { parent: g, s: 1.2, ry: 1.0 });
    A.place('metal_stool_02', 1.6, y + 0.03, 2.2, { parent: g, s: 1.2, ry: 2.1 });
    A.place('Drill_01', 1.62, ty, -0.36, { parent: table, tilt: [Math.PI / 2, 0, 0], ry: rad(200) });

    // stores on the left wall
    A.place('steel_frame_shelves_01', -W + 0.34, y + 0.03, -2.6, { parent: g, ry: Math.PI / 2 });
    A.place('steel_frame_shelves_01', -W + 0.34, y + 0.03, -1.42, { parent: g, ry: Math.PI / 2 });
    [[M.safetyYellow, -3.0], [M.safetyWhite, -2.55], [M.safetyOrange, -2.1], [M.safetyWhite, -1.6], [M.safetyYellow, -1.15]].forEach(([mat, z], i) => add(P.hardHat(mat), -W + 0.36, y + 2.18, z, Math.PI / 2 + (i % 2 ? 0.2 : -0.15), g));
    A.place('drawer_cabinet', -W + 0.3, y + 0.03, 0.6, { parent: g, ry: Math.PI / 2 });
    A.place('metal_toolbox', -W + 0.5, y + 0.03, 2.0, { parent: g, ry: rad(100) });
    P.shadow(1.3, 4.6, -W + 0.5, y + 0.04, -1.2, g);

    // survey corner
    add(P.totalStation(), 6.3, y + 0.03, -1.6, rad(-25), g);
    const staff = new THREE.Group();
    for (let i = 0; i < 10; i++) boxOn(0.07, 0.3, 0.025, i % 2 ? M.red : M.safetyWhite, 0, i * 0.3, 0, { parent: staff, cast: i === 0 });
    add(staff, W - 0.2, y + 0.03, -4.2, 0, g).rotation.z = rad(4);

    // second workstation
    const desk2 = add(new THREE.Group(), 6.4, y + 0.03, 2.5, rad(-8), g);
    A.place('metal_office_desk', 0, 0, 0, { parent: desk2 });
    P.shadow(2.4, 1.3, 0, 0.012, 0, desk2, 0.8);
    const t2 = 0.79; // top of the steel desk
    add(P.monitor(screenTexture('section'), 0.66), -0.2, t2, -0.18, rad(4), desk2);
    add(P.keyboard(), -0.2, t2, 0.2, 0, desk2);
    add(P.hardHat(M.safetyOrange), 0.8, t2, 0.1, rad(30), desk2);
    A.place('retro_multimeter', -0.82, t2, 0.02, { parent: desk2, ry: rad(25) });
    A.place('metal_stool_02', 6.5, y + 0.03, 3.5, { parent: g, s: 1.2 });
    A.place('tool_cart', -W + 0.95, y + 0.03, 3.7, { parent: g, ry: Math.PI / 2 });
    A.place('metal_tool_chest', 8.9, y + 0.03, -2.9, { parent: g, ry: rad(-70) });
    A.place('cardboard_box_01', W - 0.55, y + 0.03, -0.5, { parent: g, ry: rad(80) });
    A.place('cardboard_box_01', W - 0.5, y + 0.37, -0.45, { parent: g, ry: rad(96), s: 0.85 });
    A.place('book_encyclopedia_set_01', W - 0.17, y + 1.535, -1.0, { parent: g, ry: -Math.PI / 2 });

    add(P.plotter(sheetTexture('elevation', 'paper')), 3.9, y + 0.03, -1.9, rad(-6), g);
    add(P.testCubes(), 0.35, t2, -0.3, rad(8), desk2);

    // right wall: record binders + clock
    boxOn(0.3, 0.035, 3.2, M.oak, W - 0.16, y + 1.5, 0.2, { parent: g, tile: 1.4 });
    const b1 = P.binderRow(9), b2 = P.binderRow(8);
    add(b1, W - 0.17, y + 1.535, 1.5, -Math.PI / 2, g);
    add(b2, W - 0.17, y + 1.535, 0.2, -Math.PI / 2, g);
    A.place('wall_clock', W - 0.03, y + 2.55, 3.4, { parent: g, ry: -Math.PI / 2, s: 1.4 });
  }

  /* ================================================================== */
  /*  LEVEL 3 – PROJECTS GALLERY                                         */
  /* ================================================================== */
  {
    const g = new THREE.Group(); g.name = 'gallery'; root.add(g);
    const y = LV.l3, ceil = LV.l4 - SLAB;
    finish(M.galleryFloor, y, 4, g);
    boxOn(W * 2 - 0.02, 0.05, D * 2 - 0.02, M.black, 0, ceil - 0.06, 0, { parent: g, cast: false });
    for (const sx of [-1, 1]) boxOn(0.05, ceil - y, D * 2 - 0.02, M.charcoal, sx * (W - 0.03), y, 0, { parent: g });
    boxOn(6.08, ceil - y, 0.07, M.charcoal, 0, y, CORE_Z + 0.035, { parent: g });

    const hang = (id, title, sub, no, w, wall, lx, ly, lz) => {
      const h = w / PROJECT_HERO[id].aspect;
      const fr = P.frame(photo(PROJECT_HERO[id].src), w, h, { glow: 0.5 });
      fr.position.set(lx, ly, lz + 0.03);
      wall.add(fr);
      const ws = wash(w * 1.9, h * 2.1, 0.5);
      ws.position.set(lx, ly + 0.25, lz + 0.004);
      wall.add(ws);
      const plTex = plaqueTexture(title, sub, no);
      const pl = mk(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshStandardMaterial({ map: plTex, roughness: 0.8, emissive: 0xffffff, emissiveMap: plTex, emissiveIntensity: 0.25 }), lx + w / 2 + 0.5, ly - h / 2 + 0.2, lz + 0.006, { parent: wall, cast: false });
      fr.userData.photo.userData.project = id;
      pl.userData.project = id;
      interactive.push(fr.userData.photo, pl);
      return fr;
    };

    // centre: Al-Fawz Mall
    const core = new THREE.Group(); core.position.set(0, y, CORE_Z + 0.07); g.add(core);
    hang('fawz', 'الفوز مول', 'كربلاء', '01', 3.0, core, -0.3, 1.98, 0);

    // two free-standing walls turned towards the visitor
    const standWall = (x, ry) => {
      const w = new THREE.Group();
      boxOn(4.3, 3.35, 0.24, M.charcoal, 0, 0, -0.12, { parent: w });
      w.position.set(x, y + 0.03, -0.1);
      w.rotation.y = ry;
      g.add(w);
      P.shadow(5.0, 1.6, 0, 0.012, 0.2, w, 0.8);
      return w;
    };
    hang('kirkuk', 'مجمع ملينيوم', 'كركوك', '02', 3.0, standWall(-4.4, rad(34)), -0.2, 1.86, 0);
    hang('ramadi', 'بناية المصرف', 'الرمادي', '03', 1.95, standWall(4.4, rad(-34)), -0.45, 1.78, 0);

    add(P.spotTrack(5, 4, 0.55), 0, ceil - 0.06, -1.2, 0, g);
    add(P.spotTrack(4, 3, 0.5), -4.6, ceil - 0.06, 2.1, rad(32), g);
    add(P.spotTrack(4, 3, 0.5), 4.6, ceil - 0.06, 2.1, rad(-32), g);
    add(P.bench(2.6), 0, y + 0.03, 3.1, 0, g);
  }

  /* ================================================================== */
  /*  THE SUMMIT – SKY TERRACE                                           */
  /* ================================================================== */
  const roof = { signMat: null, festoon: null, halo: null };
  {
    const g = new THREE.Group(); g.name = 'terrace'; root.add(g);
    const y = ROOF + 0.06;

    // the mark, self-lit, standing against the city
    roof.signMat = new THREE.MeshStandardMaterial({ color: 0xc8b06f, metalness: 1, roughness: 0.3, emissive: 0xe2cf96, emissiveIntensity: 0.0 });
    boxOn(4.6, 1.15, 0.5, M.stone, 0, y, -4.6, { parent: g });
    add(P.mark(4.4, 0.22, roof.signMat), 0, y + 1.15 + 2.3, -4.6, 0, g);
    roof.halo = wash(8.4, 8.4, 0);
    add(roof.halo, 0, y + 1.15 + 2.4, -4.76, 0, g);
    roof.wordMat = new THREE.MeshStandardMaterial({ color: 0xf1ead8, metalness: 0.2, roughness: 0.5, emissive: 0xfff1d0, emissiveIntensity: 0.0 });
    add(P.wordmark(0.72, roof.wordMat), 0, y + 0.58, -4.345, 0, g);

    A.place('outdoor_table_chair_set_01', -5.4, y, 2.0, { parent: g, ry: rad(35) });
    P.shadow(2.6, 2.2, -5.4, y + 0.012, 2.0, g, 0.8);
    A.place('outdoor_table_chair_set_01', 5.9, y, 0.2, { parent: g, ry: rad(-60) });
    P.shadow(2.6, 2.2, 5.9, y + 0.012, 0.2, g, 0.8);
    for (const [x, z, s, ry] of [[-8.7, -3.6, 2.1, 0.4], [8.7, -4.2, 2.3, 2.1], [-8.8, 5.2, 1.7, 1.2], [8.8, 4.6, 1.8, 3.0]]) {
      add(P.planter(0.62, 0.42), x, y, z, 0, g);
      A.place('potted_plant_02', x, y + 0.3, z, { parent: g, s, ry });
    }
    // two loungers turned towards the city
    A.place('mid_century_lounge_chair', -1.9, y, 2.6, { parent: g, ry: rad(196) });
    A.place('mid_century_lounge_chair', 1.7, y, 2.9, { parent: g, ry: rad(168) });
    A.place('side_table_01', -0.1, y, 2.4, { parent: g, s: 0.8 });
    P.shadow(5.0, 2.2, 0, y + 0.012, 2.7, g, 0.7);
    // festoon lights under the gable
    roof.festoon = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 0.25, 0.15) });
    for (const z of [-3.5, 0.2, 3.9, 6.6]) g.add(P.festoon(new THREE.Vector3(-W + 0.4, ROOF + 6.4, z), new THREE.Vector3(W - 0.4, ROOF + 6.4, z), 0.9, 18, roof.festoon));
    // deck uplights along both edges
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) mk(new THREE.CircleGeometry(0.07, 14), M.lightGold, sx * (W - 0.7), y + 0.008, -5.5 + i * 2.2, { parent: g, rx: -Math.PI / 2, cast: false, receive: false });
  }

  // From far away the storeys are only a few pixels tall: swap their contents for one lit card each.
  const groups = {};
  for (const g of root.children) groups[g.name] = g;
  const far = new THREE.Group(); far.name = 'far-cards'; scene.add(far);
  const cardTex = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, '#ffe2b0'); gr.addColorStop(0.5, '#c99a5e'); gr.addColorStop(1, '#3a2a18');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 64);
    x.fillStyle = 'rgba(12,10,8,0.75)';
    for (let i = 0; i < 9; i++) x.fillRect(8 + i * 28 + (i % 3) * 5, 34 + (i % 2) * 8, 10 + (i % 4) * 4, 30);
    x.fillStyle = 'rgba(20,14,8,0.9)'; x.fillRect(98, 6, 60, 58);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const cardMat = new THREE.MeshBasicMaterial({ map: cardTex, color: new THREE.Color(0.62, 0.62, 0.62) });
  for (const [a, b] of [[LV.g, LV.l1], [LV.l1, LV.l2], [LV.l2, LV.l3], [LV.l3, LV.l4]]) {
    mk(new THREE.PlaneGeometry(W * 2 - 0.2, b - a - SLAB - 0.1), cardMat, 0, (a + b - SLAB) / 2, D - 0.4, { parent: far, cast: false, receive: false });
  }

  /** Shows only what the current shot can see. */
  const cull = (t) => {
    const all = t > 0.74 && t < 1.04; // the approach sees every storey at once
    const on = (a, b) => all || (t > a && t < b);
    groups.b2.visible = groups.b1.visible = t > 0.9 && t < 2.3;
    groups.lobby.visible = on(0.74, 3.3);
    groups.studio.visible = on(2.7, 4.3);
    groups.office.visible = on(3.7, 5.3);
    groups.gallery.visible = on(4.7, 6.32);
    groups.terrace.visible = t > 6.5 && t < 8.4;
    far.visible = t <= 0.74 || t >= 6.32;
  };

  return { root, interactive, roof, cull };
}
