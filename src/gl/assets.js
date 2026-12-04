import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Real photo-scanned / hand-modelled objects (Poly Haven, CC0), meshopt + WebP compressed.
export const MODEL_IDS = [
  'cement_bag', 'sledgehammer_01', 'rusted_spade_01', 'metal_toolbox', 'ladder_sectioned_01',
  'portable_generator', 'hand_truck', 'sofa_02', 'modern_arm_chair_01', 'modern_coffee_table_01',
  'potted_plant_02', 'potted_plant_04', 'modern_ceiling_lamp_01', 'desk_lamp_arm_01',
  'stationery_supplies', 'office_notepads', 'measuring_tape_01', 'magnifying_glass_01', 'clipboard',
  'binder_notebook', 'steel_frame_shelves_01', 'drawer_cabinet', 'wall_clock',
  'outdoor_table_chair_set_01', 'side_table_01', 'mid_century_lounge_chair', 'modern_wooden_cabinet',
  'metal_office_desk', 'metal_stool_01', 'metal_stool_02', 'tool_cart', 'flood_lights', 'concrete_road_barrier', 'cardboard_box_01',
  'book_encyclopedia_set_01', 'potted_plant_01', 'dining_chair_02', 'WetFloorSign_01', 'Drill_01', 'pipe_wrench', 'retro_multimeter',
  'hanging_industrial_lamp', 'portable_welding_cart', 'plastic_crate_01', 'industrial_storage_cart', 'metal_tool_chest', 'coffee_table_round_01',
];

// Real-world longest dimension (m) of each object, used to normalise inconsistent export scales.
const REAL_SIZE = {
  cement_bag: 0.7, sledgehammer_01: 1.0, rusted_spade_01: 1.1, metal_toolbox: 0.4, ladder_sectioned_01: 2.13,
  portable_generator: 0.82, hand_truck: 1.4, sofa_02: 1.81, modern_arm_chair_01: 1.02, modern_coffee_table_01: 1.2,
  potted_plant_02: 0.84, potted_plant_04: 0.27, modern_ceiling_lamp_01: 0.95, desk_lamp_arm_01: 0.88,
  stationery_supplies: 0.3, office_notepads: 1.1, measuring_tape_01: 0.17, magnifying_glass_01: 0.27, clipboard: 0.34,
  binder_notebook: 0.58, steel_frame_shelves_01: 2.14, drawer_cabinet: 1.88, wall_clock: 0.32,
  outdoor_table_chair_set_01: 1.83, side_table_01: 0.55, mid_century_lounge_chair: 1.19, modern_wooden_cabinet: 2.44,
};

export class Assets {
  constructor(manager) {
    this.loader = new GLTFLoader(manager);
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.models = new Map();
    this.box = new THREE.Box3();
  }

  async load() {
    await Promise.all(MODEL_IDS.map((id) => new Promise((resolve) => {
      this.loader.load(`/models/${id}.glb`, (gltf) => {
        const root = gltf.scene;
        root.traverse((o) => {
          if (o.isMesh) {
            o.userData.scanned = true;
            o.castShadow = true;
            o.receiveShadow = true;
            if (o.material.map) o.material.map.anisotropy = 4;
          }
        });
        root.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(root);
        const size = b.getSize(new THREE.Vector3());
        const longest = Math.max(size.x, size.y, size.z);
        const ratio = REAL_SIZE[id] ? REAL_SIZE[id] / longest : 1;
        root.userData.fix = ratio < 0.8 || ratio > 1.25 ? ratio : 1;
        root.userData.size = size.multiplyScalar(root.userData.fix);
        this.models.set(id, root);
        resolve();
      }, undefined, (err) => {
        console.warn(`[assets] ${id} failed to load`, err);
        resolve();
      });
    })));
  }

  has(id) { return this.models.has(id); }

  /**
   * Places a clone of a model so that its base sits on (x, y, z).
   * o: { ry, s, parent, cast }
   */
  place(id, x, y, z, o = {}) {
    const src = this.models.get(id);
    if (!src) return null;
    const inst = src.clone(true);
    const holder = new THREE.Group();
    const s = o.s ?? 1;
    inst.scale.setScalar(src.userData.fix);
    if (o.tilt) inst.rotation.set(o.tilt[0], o.tilt[1], o.tilt[2]); // e.g. lay an upright object flat
    inst.updateMatrixWorld(true);
    const b = this.box.setFromObject(inst);
    // rest on the ground plane, centred on its own footprint
    inst.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    holder.add(inst);
    holder.scale.setScalar(s);
    holder.position.set(x, y, z);
    if (o.ry) holder.rotation.y = o.ry;
    if (o.rx) holder.rotation.x = o.rx;
    if (o.rz) holder.rotation.z = o.rz;
    if (o.cast === false) holder.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    holder.name = id;
    if (o.parent) o.parent.add(holder);
    return holder;
  }

  size(id) { return this.models.get(id)?.userData.size ?? new THREE.Vector3(1, 1, 1); }
}
