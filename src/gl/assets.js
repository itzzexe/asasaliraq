import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Real photo-scanned / hand-modelled objects (Poly Haven, CC0), meshopt + WebP compressed: public/models/<id>.glb.

// Real-world longest dimension (m) of each object, used to normalise inconsistent export scales.
const REAL_SIZE = {
  cement_bag: 0.7, sledgehammer_01: 1.0, rusted_spade_01: 1.1, metal_toolbox: 0.4, ladder_sectioned_01: 2.13,
  portable_generator: 0.82, hand_truck: 1.4, sofa_02: 1.81, modern_arm_chair_01: 1.02, modern_coffee_table_01: 1.2,
  potted_plant_02: 0.84, potted_plant_04: 0.27, modern_ceiling_lamp_01: 0.95, desk_lamp_arm_01: 0.88,
  stationery_supplies: 0.3, office_notepads: 1.1, measuring_tape_01: 0.17, magnifying_glass_01: 0.27, clipboard: 0.34,
  binder_notebook: 0.58, steel_frame_shelves_01: 2.14, drawer_cabinet: 1.88, wall_clock: 0.32,
  outdoor_table_chair_set_01: 1.83, side_table_01: 0.55, mid_century_lounge_chair: 1.19, modern_wooden_cabinet: 2.44,
};

const _p = new THREE.Vector3();

/**
 * The scanned objects that furnish the storeys. They are 14 MB in all, so nothing waits for them:
 * `place()` hands back an empty holder at once and the object appears in it when its file arrives.
 * Files are fetched a few at a time, the ones nearest the camera first.
 */
export class Assets {
  constructor() {
    this.loader = new GLTFLoader(); // its own manager: the loading screen does not wait for these
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.models = new Map(); // id → the prepared original
    this.waiting = new Map(); // id → holders placed before the file arrived
    this.asked = new Map(); // id → promise of the file
    this.queue = []; // ids placed but not asked for yet
    this.box = new THREE.Box3();
    this.busy = 0;
    this.limit = 3;
    this.eye = null;
    this.onFill = null;
    this.dir = '/models/';
  }

  has(id) { return this.models.has(id); }

  /**
   * Places a model so that its base sits on (x, y, z) and returns its holder.
   * o: { ry, rx, rz, s, tilt, parent, cast }
   */
  place(id, x, y, z, o = {}) {
    const holder = new THREE.Group();
    holder.scale.setScalar(o.s ?? 1);
    holder.position.set(x, y, z);
    if (o.ry) holder.rotation.y = o.ry;
    if (o.rx) holder.rotation.x = o.rx;
    if (o.rz) holder.rotation.z = o.rz;
    holder.name = id;
    if (o.parent) o.parent.add(holder);
    const src = this.models.get(id);
    if (src) this._fill(holder, src, o);
    else {
      let list = this.waiting.get(id);
      if (!list) { this.waiting.set(id, list = []); if (!this.asked.has(id)) this.queue.push(id); }
      list.push({ holder, o, at: null });
    }
    return holder;
  }

  /**
   * Starts fetching. `eye` is the camera: whatever stands nearest to it is fetched first. `lite` takes the
   * lighter files (public/models/lite, written by tools/make-lite.mjs). Resolves when all have arrived.
   */
  start(eye, { lite, prepare, onFill } = {}) {
    this.eye = eye; this.prepare = prepare; this.onFill = onFill;
    if (lite) this.dir = '/models/lite/';
    return new Promise((resolve) => { this._idle = resolve; this._pump(); this._rest(); });
  }

  _rest() { if (this._idle && !this.busy && !this.queue.length) { this._idle(); this._idle = null; } }

  /** Fetches one model ahead of the queue. Resolves when it can be placed (or has failed). */
  request(id) {
    const i = this.queue.indexOf(id);
    if (i >= 0) this.queue.splice(i, 1);
    return this.asked.get(id) ?? this._load(id);
  }

  _pump() {
    while (this.eye && this.busy < this.limit && this.queue.length) this._load(this._nearest());
  }

  /** The queued model with a copy standing closest to the camera. */
  _nearest() {
    let best = 0, bestD = Infinity;
    const eye = this.eye.position;
    for (let i = 0; i < this.queue.length; i++) {
      for (const w of this.waiting.get(this.queue[i]) || []) {
        if (!w.at) w.at = w.holder.getWorldPosition(new THREE.Vector3());
        const d = _p.copy(w.at).sub(eye).lengthSq();
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    return this.queue.splice(best, 1)[0];
  }

  _load(id) {
    this.busy++;
    const promise = new Promise((resolve) => {
      const done = () => { this.busy--; resolve(); this._pump(); this._rest(); };
      this.loader.load(`${this.dir}${id}.glb`, (gltf) => {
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
        const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
        const ratio = REAL_SIZE[id] ? REAL_SIZE[id] / Math.max(size.x, size.y, size.z) : 1;
        root.userData.fix = ratio < 0.8 || ratio > 1.25 ? ratio : 1;
        const show = () => {
          this.models.set(id, root);
          const list = this.waiting.get(id) || [];
          this.waiting.delete(id);
          for (const w of list) this._fill(w.holder, root, w.o);
          if (list.length) this.onFill?.(list.map((w) => w.holder), id);
          done();
        };
        // let the renderer get its shaders ready first; show it either way
        Promise.resolve().then(() => this.prepare?.(root)).then(show, show);
      }, undefined, (err) => {
        console.warn(`[assets] ${id} failed to load`, err);
        this.waiting.delete(id);
        done();
      });
    });
    this.asked.set(id, promise);
    return promise;
  }

  _fill(holder, src, o) {
    const inst = src.clone(true);
    inst.scale.setScalar(src.userData.fix);
    if (o.tilt) inst.rotation.set(o.tilt[0], o.tilt[1], o.tilt[2]); // e.g. lay an upright object flat
    inst.updateMatrixWorld(true);
    const b = this.box.setFromObject(inst);
    // rest on the ground plane, centred on its own footprint
    inst.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    if (o.cast === false) inst.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    holder.add(inst);
  }
}
