import * as THREE from 'three';
import { mk, ribbonWall, sheetPileProfile } from './geo.js';
import { sheetTexture } from './drawings.js';
import { createContactShadowMaterial } from './materials.js';

// "Pick it up and turn it round": any tool or piece of the building can be lifted out of the scene
// and rotated through 360°, like examining an item in a game.

export const ITEMS = {
  mark: (a) => a.P.mark(2.25, 0.14),
  model: (a) => a.P.scaleModel(),
  drafting: (a) => a.P.draftingTable(sheetTexture('plan', 'paper')),
  station: (a) => a.P.totalStation(),
  helmet: (a) => a.P.hardHat(a.M.safetyYellow),
  cubes: (a) => a.P.testCubes(),
  plotter: (a) => a.P.plotter(sheetTexture('elevation', 'paper')),
  cage: (a) => a.P.rebarCage(2.4, 0.38),
  sheetpile: (a) => mk(ribbonWall(sheetPileProfile(-1.8, 1.8, 0, 'x', 0.42), 0, 3.4, 2), a.M.rust),
  generator: (a) => a.A.place('portable_generator', 0, 0, 0),
  cement: (a) => a.A.place('cement_bag', 0, 0, 0),
  hammer: (a) => a.A.place('sledgehammer_01', 0, 0, 0),
};

// items that are scanned objects: their file may still be on its way when the visitor asks for them
const NEEDS = { generator: 'portable_generator', cement: 'cement_bag', hammer: 'sledgehammer_01' };

const ease = (dt, k) => 1 - Math.exp(-dt * k);

export class Inspector {
  constructor(app, { padEl, onChange }) {
    this.app = app; this.padEl = padEl; this.onChange = onChange;
    this.on = false; this.id = null; this.blend = 0;
    this.yaw = this.yawT = 0; this.pitch = this.pitchT = 0.18; this.dist = this.distT = 3.9;
    this.idle = 9;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 60);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.holder = null;

    // a small photographic set: warm key, cool rim, soft fill from below the lens
    const key = new THREE.DirectionalLight(0xfff1dc, 3.4); key.position.set(2.6, 3.4, 3.2);
    const rim = new THREE.DirectionalLight(0x9fdcff, 2.4); rim.position.set(-3.2, 1.8, -3.4);
    const fill = new THREE.DirectionalLight(0xffe2c0, 0.7); fill.position.set(-2.4, -0.6, 3.5);
    this.scene.add(key, rim, fill, new THREE.HemisphereLight(0xcfe3f5, 0x40382e, 0.75));
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), createContactShadowMaterial());
    this.shadow.renderOrder = -1;
    this.scene.add(this.shadow);
    this._bind();
  }

  open(id) {
    const make = ITEMS[id];
    if (!make || this.id === id) return;
    const need = NEEDS[id], A = this.app.A;
    if (need && !A.has(need)) {
      this.wanted = id;
      A.request(need).then(() => { if (this.wanted === id && A.has(need)) this.open(id); });
      return;
    }
    this.wanted = null;
    this._clear();
    let obj;
    try { obj = make(this.app); } catch (e) { console.warn('[asas] nothing to inspect', id, e); }
    if (!obj) return;
    // normalise: centred, and scaled so every object fills the frame the same way
    const holder = this.holder = new THREE.Group();
    holder.add(obj);
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const r = Math.max(0.001, size.length() / 2), s = 1 / r;
    obj.position.sub(c);
    holder.scale.setScalar(s);
    holder.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.layers.set(0); } });
    this.pivot.add(holder);
    this.floorY = -(size.y / 2) * s - 0.02;
    this.shadow.scale.set(Math.max(size.x, size.z) * s * 1.9, 1, Math.max(size.x, size.z) * s * 1.9);
    this.id = id; this.on = true; this.idle = 9;
    this.yaw = this.yawT = -0.6; this.pitch = this.pitchT = 0.2; this.dist = this.distT = 3.4;
    this.onChange?.(id);
  }

  close() {
    this.wanted = null;
    if (!this.on) return;
    this.on = false;
    this.onChange?.(null);
  }

  _clear() {
    if (this.holder) { this.pivot.remove(this.holder); this.holder = null; }
    this.id = null;
  }

  _bind() {
    const pad = this.padEl, pts = new Map();
    pad.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { pad.setPointerCapture(e.pointerId); } catch { /* ignore */ } this.idle = 0; });
    pad.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], before = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        this.distT = THREE.MathUtils.clamp(this.distT * (1 + (before - Math.hypot(a.x - b.x, a.y - b.y)) * 0.004), 2.3, 6.5);
        return;
      }
      this.yawT += (e.clientX - p.x) * 0.0085; this.pitchT = THREE.MathUtils.clamp(this.pitchT + (e.clientY - p.y) * 0.006, -1.2, 1.35);
      p.x = e.clientX; p.y = e.clientY; this.idle = 0;
    });
    const up = (e) => pts.delete(e.pointerId);
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', (e) => { e.preventDefault(); this.distT = THREE.MathUtils.clamp(this.distT * (1 + THREE.MathUtils.clamp(e.deltaY, -160, 160) * 0.0016), 2.3, 6.5); this.idle = 0; }, { passive: false });
    addEventListener('keydown', (e) => {
      if (!this.on) return;
      if (e.code === 'Escape') { e.stopImmediatePropagation(); this.close(); }
      if (e.code === 'ArrowLeft') { this.yawT -= 0.35; this.idle = 0; e.preventDefault(); }
      if (e.code === 'ArrowRight') { this.yawT += 0.35; this.idle = 0; e.preventDefault(); }
      if (e.code === 'ArrowUp') { this.pitchT = Math.max(-1.2, this.pitchT - 0.2); this.idle = 0; e.preventDefault(); }
      if (e.code === 'ArrowDown') { this.pitchT = Math.min(1.35, this.pitchT + 0.2); this.idle = 0; e.preventDefault(); }
    }, true);
  }

  /** Returns how present the object is (0…1): the scene behind dims and blurs by this much. */
  update(dt, w, h, dir, reduced) {
    this.blend += ((this.on ? 1 : 0) - this.blend) * ease(dt, this.on ? 5 : 7);
    if (!this.on && this.blend < 0.004) { this.blend = 0; if (this.holder) this._clear(); return 0; }
    if (!this.holder) return 0;
    const b = this.blend, e = b * b * (3 - 2 * b);
    this.idle += dt;
    if (this.idle > 2.5 && !reduced) this.yawT += dt * 0.32 * Math.min(1, (this.idle - 2.5) / 2);
    this.yaw += (this.yawT - this.yaw) * ease(dt, 8);
    this.pitch += (this.pitchT - this.pitch) * ease(dt, 8);
    this.dist += (this.distT - this.dist) * ease(dt, 6);
    this.pivot.rotation.set(this.pitch, this.yaw, 0, 'XYZ');
    this.pivot.scale.setScalar(0.55 + 0.45 * e);
    this.pivot.position.y = (1 - e) * -0.5;
    this.shadow.position.y = this.floorY * (0.55 + 0.45 * e) + this.pivot.position.y - 0.12;
    this.shadow.material.opacity = e * 0.7;
    const cam = this.camera, portrait = w / h < 1.05;
    cam.aspect = w / h;
    cam.fov = portrait ? 44 : 30;
    cam.position.set(0, 0.25, this.dist);
    cam.lookAt(0, 0, 0);
    // the object sits beside its caption (or above it on a phone)
    cam.setViewOffset(w, h, portrait ? 0 : -dir * 0.15 * w, portrait ? 0.14 * h : 0, w, h);
    cam.updateProjectionMatrix();
    this.scene.environment = this.app.scene.environment;
    return e;
  }
}
