import * as THREE from 'three';
import { TOWER } from './layout.js';
import { mk, boxOn } from './geo.js';

const D = TOWER.halfD;

/**
 * The forecourt: what the visitor sees when they turn round inside the lobby, and the foreground of
 * every exterior shot. A ceremonial axis to the entrance, flanked by two long reflecting pools, lamp
 * standards and benches. Everything is low and off the axis, so the film's sight-lines stay clear.
 */
export function buildPlaza(scene, M, P, A) {
  const g = new THREE.Group();
  g.name = 'plaza';
  scene.add(g);

  // still water: mirrors the sky of the hour
  const water = new THREE.MeshStandardMaterial({ color: 0x0c2a30, roughness: 0.035, metalness: 0.92, envMapIntensity: 1.5 });
  const rim = M.stone;
  const pools = [];
  for (const sx of [-1, 1]) {
    const cx = sx * 33, cz = D + 58, w = 30, d = 78;
    mk(new THREE.PlaneGeometry(w - 0.5, d - 0.5), water, cx, 0.2, cz, { parent: g, rx: -Math.PI / 2, cast: false });
    // coping
    boxOn(w, 0.34, 0.5, rim, cx, 0, cz - d / 2 + 0.25, { parent: g, cast: false });
    boxOn(w, 0.34, 0.5, rim, cx, 0, cz + d / 2 - 0.25, { parent: g, cast: false });
    boxOn(0.5, 0.34, d, rim, cx - w / 2 + 0.25, 0, cz, { parent: g, cast: false });
    boxOn(0.5, 0.34, d, rim, cx + w / 2 - 0.25, 0, cz, { parent: g, cast: false });
    // a line of low fountains down the middle of each pool
    for (let i = 0; i < 6; i++) boxOn(0.5, 0.26, 0.5, M.brassSoft, cx, 0.1, cz - d / 2 + 8 + i * 12.4, { parent: g, cast: false });
    pools.push([cx, cz, w, d]);
  }

  // the axis itself: a band of darker stone with brass inlays leading to the doors
  mk(new THREE.PlaneGeometry(9, 132), new THREE.MeshStandardMaterial({ color: 0x2a2d31, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.9 }), 0, 0.035, D + 67, { parent: g, rx: -Math.PI / 2, cast: false });
  for (const sx of [-1, 1]) mk(new THREE.PlaneGeometry(0.12, 132), M.brass, sx * 4.56, 0.04, D + 67, { parent: g, rx: -Math.PI / 2, cast: false, receive: false });

  // lamp standards: slim bronze masts with a lit head, both sides of the axis
  const masts = [], heads = [];
  for (let z = D + 12; z < D + 132; z += 15) for (const sx of [-1, 1]) {
    masts.push([sx * 9.5, z]);
    heads.push([sx * 9.5, z]);
  }
  const mastGeo = new THREE.CylinderGeometry(0.055, 0.09, 5.2, 10), headGeo = new THREE.BoxGeometry(0.16, 0.5, 0.16);
  const mast = new THREE.InstancedMesh(mastGeo, M.steel, masts.length), head = new THREE.InstancedMesh(headGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.45, 0.36) }), heads.length);
  const m = new THREE.Matrix4();
  masts.forEach(([x, z], i) => { mast.setMatrixAt(i, m.makeTranslation(x, 2.6, z)); head.setMatrixAt(i, m.makeTranslation(x, 5.4, z)); });
  mast.castShadow = true;
  mast.frustumCulled = head.frustumCulled = false;
  g.add(mast, head);

  // somewhere to sit by the water, and two planters at the door
  for (const sx of [-1, 1]) {
    for (const z of [D + 30, D + 56, D + 82]) {
      const b = P.bench(2.4);
      b.position.set(sx * 15.6, 0.03, z); b.rotation.y = Math.PI / 2;
      g.add(b);
    }
    const pot = P.planter(0.7, 0.5);
    pot.position.set(sx * 12.2, 0.03, D + 3.4);
    g.add(pot);
    A.place('potted_plant_02', sx * 12.2, 0.45, D + 3.4, { parent: g, s: 2.2, ry: sx });
  }
  // entrance canopy: a thin brass-edged blade over the doors. It belongs to the closed front, so it is
  // only there once the visitor is inside (the film looks in through the cut-away).
  const canopy = new THREE.Group();
  canopy.visible = false;
  g.add(canopy);
  boxOn(8.4, 0.16, 3.2, M.steel, 0, 3.05, D + 1.75, { parent: canopy });
  boxOn(8.46, 0.05, 3.26, M.brass, 0, 3.0, D + 1.75, { parent: canopy, cast: false });
  for (const sx of [-1, 1]) boxOn(0.1, 3.05, 0.1, M.steel, sx * 4.0, 0, D + 3.2, { parent: canopy });

  const warm = new THREE.Color(3.2, 2.5, 1.5), off = new THREE.Color(0.5, 0.45, 0.36);
  return {
    group: g, pools, canopy,
    update(day) { head.material.color.copy(off).lerp(warm, THREE.MathUtils.smoothstep(day.night, 0.25, 0.7)); },
  };
}
