import * as THREE from 'three';
import { TOWER, LV, ROOF } from './layout.js';

// The 360° tour. The film (scroll) owns the camera until the visitor grabs it; then every storey can be
// walked and looked around from the inside, and the towers can be circled from the outside.

const W = TOWER.halfW, D = TOWER.halfD, CORE_Z = -D + 3.5, EYE = 1.62;
const { clamp } = THREE.MathUtils;
const ease = (dt, k) => 1 - Math.exp(-dt * k);
const TERRACE = ROOF + 0.06;

// free-standing walls of the gallery, as rows of circles the visitor cannot walk through
const wallRow = (cx, ax, az) => [-1.7, -0.85, 0, 0.85, 1.7].map((t) => [cx + ax * t, -0.1 + az * t, 0.55]);

/**
 * a…b: the stretch of story time the zone belongs to.
 * look zones: y = floor level, stands = [x, z, lookAtX, lookAtZ], block = [x, z, radius] obstacles.
 * orbit zones: c = centre, r = [min, max] radius, p = [min, max] elevation.
 * spots: p = world position, key = label, plus one of game / project / jump / inspect.
 */
export const ZONES = [
  {
    id: 'towers', a: -1, b: 0.9, mode: 'orbit', c: [0, 82, 0], r: [150, 640], p: [0.01, 1.15],
    spots: [
      { p: [0, 196, 0], key: 'h.apex', jump: 7 },
      { p: [0, 9, D + 0.4], key: 'h.enter', jump: 2 },
      { p: [0, -1, D + 6], key: 'h.down', jump: 1 },
    ],
  },
  {
    id: 'b2', a: 0.9, b: 2.02, mode: 'look', y: LV.b2,
    stands: [[2.9, 1.7, -2, 0.2], [-0.8, 3.5, 6.5, 0], [-6.6, -1.4, 1, 2.5], [6.2, 4.6, -4, -2]],
    block: [[-3.9, -0.05, 0.75], [-2.2, 0.3, 0.75], [-0.5, 0.65, 0.75], [4.3, 2.9, 1.35], [7.7, 0.8, 0.95], [1.6, 4.2, 0.75], [-3.4, 4.5, 0.8], [-5.4, 3.1, 0.55], [6.6, -2.6, 0.55], [-8.1, -6.2, 0.7], [-7.7, 2.3, 0.75], [0.4, -2.95, 0.9], [8.7, 4.5, 0.85], [-6.5, 5.0, 0.45], [7.5, -5.6, 0.5]],
    spots: [
      { p: [W - 0.25, LV.b2 + 2.3, 1.2], key: 'h.piles', game: 'pile' },
      { p: [-W + 0.25, LV.b2 + 2.2, 0.4], key: 'h.sheet', inspect: 'sheetpile' },
      { p: [-2.2, LV.b2 + 0.75, 0.3], key: 'h.cage', inspect: 'cage' },
      { p: [7.7, LV.b2 + 0.95, 0.8], key: 'h.generator', inspect: 'generator' },
      { p: [4.3, LV.b2 + 0.85, 2.9], key: 'h.cement', inspect: 'cement' },
      { p: [-2.9, LV.b2 + 0.4, 4.7], key: 'h.hammer', inspect: 'hammer' },
    ],
  },
  {
    id: 'lobby', a: 2.02, b: 3.02, mode: 'look', y: LV.g,
    stands: [[2.3, 3.7, 0, -3.5], [-2.2, 4.1, -5.7, 0.6], [5.7, -0.4, W, 0.7], [0, 5.9, 0, -3], [-6.2, -3.6, -2, 2]],
    block: [[-1.5, -1.25, 0.95], [0, -1.25, 0.95], [1.5, -1.25, 0.95], [-6.5, 0.25, 0.85], [-4.9, 0.25, 0.85], [-5.7, 1.75, 0.8], [-7.75, 2.2, 0.7], [-3.65, 2.2, 0.7], [-8.9, -2.2, 0.7], [8.8, -2.6, 0.8], [9.25, 0, 0.6], [9.25, 1.4, 0.6], [8.9, 3.6, 0.5], [-9.6, 0.6, 0.55], [-9.6, 2.2, 0.55], [-0.95, -2.2, 0.5], [0.95, -2.2, 0.5], [6.9, 4.9, 0.6]],
    spots: [
      { p: [0, 3.22, CORE_Z + 0.3], key: 'h.mark', inspect: 'mark' },
      { p: [0, 1.25, -0.8], key: 'h.desk', jump: 7 },
      { p: [-5.7, 0.95, 0.4], key: 'h.lounge' },
      { p: [W - 0.12, 2.55, 0.7], key: 'h.p.fawz', project: 'fawz' },
      { p: [3.12, 1.5, -5.2], key: 'h.lift', jump: 3 },
    ],
  },
  {
    id: 'studio', a: 3.02, b: 4.02, mode: 'look', y: LV.l1,
    stands: [[2.5, 4.6, 0.1, 2.3], [-2.9, 4.2, -5.7, 1.5], [2.7, -1.2, 5.5, 1.2], [-2.4, -1.3, 0, CORE_Z], [-7.6, -3.2, -W, -1.2]],
    block: [[-5.7, 1.5, 1.25], [-5.2, 2.75, 0.45], [-7.75, 2.6, 0.45], [-7.7, 0.9, 0.5], [0.1, 2.5, 1.35], [4.0, 1.2, 0.9], [5.5, 1.2, 0.9], [7.0, 1.2, 0.9], [4.3, 2.3, 0.4], [6.2, 2.35, 0.4], [8.7, -5.4, 0.7], [-8.2, 4.9, 0.8], [-8.7, -5.8, 0.7]],
    spots: [
      { p: [0.1, LV.l1 + 1.45, 2.5], key: 'h.model', inspect: 'model' },
      { p: [-5.7, LV.l1 + 1.25, 1.4], key: 'h.drafting', inspect: 'drafting' },
      { p: [5.2, LV.l1 + 1.35, 1.0], key: 'h.board', game: 'eye' },
      { p: [-1.5, LV.l1 + 2.2, CORE_Z + 0.1], key: 'h.blueprint' },
      { p: [-W + 0.25, LV.l1 + 2.2, -1.2], key: 'h.samples' },
    ],
  },
  {
    id: 'office', a: 4.02, b: 5.02, mode: 'look', y: LV.l2,
    stands: [[3.0, 4.5, -0.9, 1.5], [-5.3, 2.7, -W, -1.6], [3.5, 0.5, 6.3, -1.6], [-4.6, -1.4, -1, CORE_Z], [7.2, -4.4, 2, 2]],
    block: [[-2.2, 1.5, 0.95], [-0.9, 1.5, 0.95], [0.4, 1.5, 0.95], [-2, 0.35, 0.4], [0.2, 0.3, 0.4], [1.6, 2.2, 0.4], [-9.6, -2.6, 0.7], [-9.6, -1.4, 0.7], [-9.7, 0.6, 0.7], [-9.5, 2, 0.5], [6.3, -1.6, 0.8], [5.8, 2.6, 0.9], [7.0, 2.4, 0.9], [6.5, 3.5, 0.4], [3.9, -1.9, 0.9], [-9.05, 3.7, 0.8], [8.9, -2.9, 0.6], [9.45, -0.5, 0.5]],
    spots: [
      { p: [-0.3, LV.l2 + 1.0, 1.5], key: 'h.helmets', game: 'crane' },
      { p: [-1.05, LV.l2 + 2.3, CORE_Z + 0.12], key: 'h.programme' },
      { p: [6.3, LV.l2 + 1.6, -1.6], key: 'h.station', inspect: 'station' },
      { p: [-W + 0.4, LV.l2 + 2.35, -2.1], key: 'h.store', inspect: 'helmet' },
      { p: [6.75, LV.l2 + 0.95, 2.15], key: 'h.cubes', inspect: 'cubes' },
      { p: [3.9, LV.l2 + 1.25, -1.9], key: 'h.plotter', inspect: 'plotter' },
    ],
  },
  {
    id: 'gallery', a: 5.02, b: 6.02, mode: 'look', y: LV.l3,
    stands: [[0, 5.3, 0, CORE_Z], [0, 0.9, -0.3, CORE_Z], [-2.4, 3.6, -4.55, 0.1], [2.4, 3.6, 4.0, -0.25], [-7.4, -4.2, 0, 2]],
    block: [...wallRow(-4.4, 0.829, -0.559), ...wallRow(4.4, 0.829, 0.559), [-0.85, 3.1, 0.55], [0, 3.1, 0.55], [0.85, 3.1, 0.55]],
    spots: [
      { p: [-0.3, LV.l3 + 2.0, CORE_Z + 0.2], key: 'h.p.fawz', project: 'fawz' },
      { p: [-4.5, LV.l3 + 1.9, 0.15], key: 'h.p.kirkuk', project: 'kirkuk' },
      { p: [4.0, LV.l3 + 1.82, -0.2], key: 'h.p.ramadi', project: 'ramadi' },
    ],
  },
  {
    id: 'ascent', a: 6.02, b: 7.02, mode: 'orbit', c: [0, 100, 0], follow: true, r: [46, 320], p: [-0.5, 1.0],
    spots: [{ p: [0, ROOF + 6, D], key: 'h.sign', jump: 7 }],
  },
  {
    id: 'terrace', a: 7.02, b: 8.02, mode: 'look', y: TERRACE, open: true,
    stands: [[0, 5.0, 0, -4.6], [4.3, -1.9, -2, 5], [-3.8, -1.4, 3, 6], [-7.6, 5.4, 6, -2]],
    block: [[-1.6, -4.6, 0.8], [0, -4.6, 0.8], [1.6, -4.6, 0.8], [-5.4, 2.0, 1.4], [5.9, 0.2, 1.4], [-1.9, 2.6, 0.8], [1.7, 2.9, 0.8], [-0.1, 2.4, 0.4], [-8.7, -3.6, 0.6], [8.7, -4.2, 0.6], [-8.8, 5.2, 0.6], [8.8, 4.6, 0.6]],
    spots: [
      { p: [0, TERRACE + 3.6, -4.45], key: 'h.sign', inspect: 'mark' },
      { p: [0.5, TERRACE + 1.0, 2.7], key: 'h.seat' },
      { p: [6.5, TERRACE + 1.35, D - 0.15], key: 'h.view' },
    ],
  },
  { id: 'mark', a: 8.02, b: 99, mode: 'orbit', c: [0, 92, 0], r: [260, 820], p: [-0.02, 1.1], spots: [] },
];

const COLUMNS = [[-6.6, -4.8, 0.72], [6.6, -4.8, 0.72], [-9.3, 4.8, 0.72], [9.3, 4.8, 0.72]];
const UI = 'a, button, input, header, .panel, .hero__cta, .finale, .pv, .game, .inspect, .tourbar, .gauge, .loader';

export class Tour {
  constructor(app, { onSpot, onChange, onFloor, label, spotsEl, padEl }) {
    Object.assign(this, { app, onSpot, onChange, onFloor, label, spotsEl, padEl });
    this.on = false;
    this.blend = 0;          // 0 the film has the camera … 1 the visitor has it
    this.zone = ZONES[0];
    this.stand = 0;
    this.yaw = this.yawT = 0; this.pitch = this.pitchT = 0;
    this.fov = this.fovT = 58;
    this.radius = this.radiusT = 300;
    this.pos = new THREE.Vector3(); this.posT = new THREE.Vector3();
    this.centre = new THREE.Vector3();
    this.focus = 8;
    this.idle = 0;
    this.keys = new Set();
    this.pointers = new Map();
    this.spots = [];
    this.spotZone = null;
    this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._v = new THREE.Vector3(); this._m = new THREE.Matrix4(); this._up = new THREE.Vector3(0, 1, 0);
    this.ray = new THREE.Raycaster();

    // floor markers: where the visitor can stand
    const ringGeo = new THREE.RingGeometry(0.3, 0.38, 48).rotateX(-Math.PI / 2);
    const dotGeo = new THREE.CircleGeometry(0.1, 24).rotateX(-Math.PI / 2);
    this.markMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, 0.62), transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.marks = new THREE.Group();
    this.marks.name = 'tour-marks';
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(ringGeo, this.markMat), new THREE.Mesh(dotGeo, this.markMat));
      g.children.forEach((m) => { m.renderOrder = 8; });
      this.marks.add(g);
    }
    this.marks.visible = false;
    app.scene.add(this.marks);
    this._bind();
  }

  zoneAt(t) { return ZONES.find((z) => t >= z.a && t < z.b) || ZONES[ZONES.length - 1]; }

  /* ---------------------------------------------------------------- */
  /*  entering and leaving                                             */
  /* ---------------------------------------------------------------- */

  enter(stand) {
    const cam = this.app.camera, z = this.zone = this.zoneAt(this.app.rig.t);
    this.on = true;
    this.idle = 0;
    if (z.mode === 'orbit') {
      this.centre.set(z.c[0], z.follow ? clamp(cam.position.y, 30, 168) : z.c[1], z.c[2]);
      const v = this._v.copy(cam.position).sub(this.centre);
      this.radius = this.radiusT = clamp(v.length(), z.r[0], z.r[1]);
      this.yaw = this.yawT = Math.atan2(v.x, v.z);
      this.pitch = this.pitchT = clamp(Math.asin(clamp(v.y / Math.max(1, v.length()), -1, 1)), z.p[0], z.p[1]);
      this.fov = this.fovT = cam.fov;
    } else {
      // step in through the open front, to the standpoint nearest to where the film was looking
      let best = stand ?? 0;
      if (stand === undefined) {
        let bd = 1e9;
        z.stands.slice(0, 2).forEach((s, i) => { const d = Math.abs(s[0] - cam.position.x); if (d < bd) { bd = d; best = i; } });
      }
      this._toStand(best, true);
      this.fov = this.fovT = 60;
    }
    this._buildSpots();
    this.onChange?.(true, z);
  }

  exit(instant) {
    if (!this.on) return;
    this.on = false;
    this.keys.clear();
    this.pointers.clear();
    if (instant) this.blend = 0;
    this.onChange?.(false, this.zone);
  }

  _toStand(i, snap) {
    const s = this.zone.stands[i];
    if (!s) return;
    this.stand = i;
    this.posT.set(s[0], this.zone.y + EYE, s[1]);
    this.yawT = Math.atan2(-(s[2] - s[0]), -(s[3] - s[1]));
    // turn the short way round
    this.yawT = this.yaw + Math.atan2(Math.sin(this.yawT - this.yaw), Math.cos(this.yawT - this.yaw));
    this.pitchT = -0.04;
    if (snap) { this.pos.copy(this.posT); this.yaw = this.yawT; this.pitch = this.pitchT; }
  }

  goStand(i) { if (this.on && this.zone.mode === 'look') { this._toStand(i, false); this.idle = 0; } }

  /** Keeps a point inside the storey and out of the furniture. */
  _constrain(p) {
    const z = this.zone, m = 0.62;
    p.x = clamp(p.x, -W + m, W - m);
    p.z = clamp(p.z, -D + m, D - (z.open ? 0.75 : m));
    if (!z.open) {
      // the service core
      if (Math.abs(p.x) < 3 + m && p.z < CORE_Z + m) {
        if (CORE_Z + m - p.z < 3 + m - Math.abs(p.x)) p.z = CORE_Z + m; else p.x = Math.sign(p.x || 1) * (3 + m);
      }
    }
    const list = z.open ? z.block : z.block.concat(COLUMNS);
    for (let k = 0; k < 2; k++) for (const [bx, bz, br] of list) {
      const dx = p.x - bx, dz = p.z - bz, d = Math.hypot(dx, dz), r = br + 0.22;
      if (d < r) { const s = d > 1e-3 ? r / d : 1; p.x = bx + (d > 1e-3 ? dx * s : r); p.z = bz + dz * s; }
    }
    return p;
  }

  /* ---------------------------------------------------------------- */
  /*  input                                                            */
  /* ---------------------------------------------------------------- */

  _bind() {
    const pad = this.padEl;
    let lead = null;       // a drag that started on the film, before the tour is on
    addEventListener('pointerdown', (e) => {
      if (this.on || e.pointerType !== 'mouse' || e.button !== 0 || this.app.blocked || document.body.classList.contains('is-intro')) return;
      if (e.target.closest?.(UI)) return;
      lead = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    addEventListener('pointermove', (e) => {
      if (!lead || e.pointerId !== lead.id) return;
      if (!(e.buttons & 1)) { lead = null; return; }
      if (Math.hypot(e.clientX - lead.x, e.clientY - lead.y) < 9) return;
      lead = null;
      this.enter();
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 99 });
      try { pad.setPointerCapture(e.pointerId); } catch { /* the pointer may already be gone */ }
    });
    addEventListener('pointerup', () => { lead = null; });

    pad.addEventListener('pointerdown', (e) => {
      if (!this.on) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: 0 });
      try { pad.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      this.idle = 0;
    });
    pad.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p || !this.on) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (this.pointers.size === 2) {
        // pinch: zoom
        const [a, b] = [...this.pointers.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX; p.y = e.clientY;
        const after = Math.hypot(a.x - b.x, a.y - b.y);
        this._zoom((before - after) * 0.006);
        p.moved = 99;
        return;
      }
      p.x = e.clientX; p.y = e.clientY;
      p.moved += Math.abs(dx) + Math.abs(dy);
      const k = (this.zone.mode === 'orbit' ? 0.0052 : 0.0034 * (this.fov / 60)) * (900 / Math.max(500, innerHeight));
      if (this.zone.mode === 'orbit') { this.yawT -= dx * k; this.pitchT += dy * k; }
      else { this.yawT += dx * k; this.pitchT += dy * k; }
      this.idle = 0;
    });
    const up = (e) => {
      const p = this.pointers.get(e.pointerId);
      this.pointers.delete(e.pointerId);
      if (!p || !this.on) return;
      // a click on the floor walks there
      if (p.moved < 6 && this.zone.mode === 'look' && e.type === 'pointerup') this._walkTo(e.clientX, e.clientY);
    };
    pad.addEventListener('pointerup', up);
    pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', (e) => { if (!this.on) return; e.preventDefault(); this._zoom(clamp(e.deltaY, -160, 160) * 0.0016); this.idle = 0; }, { passive: false });

    addEventListener('keydown', (e) => {
      if (!this.on || this.app.blocked) return;
      if (e.code === 'Escape') { this.app.inspector?.on ? this.app.inspector.close() : this.exit(); return; }
      if (/^(Key[WASD]|Arrow(Up|Down|Left|Right)|Equal|Minus|NumpadAdd|NumpadSubtract)$/.test(e.code) && !e.target.closest?.('input, textarea')) {
        e.preventDefault();
        this.keys.add(e.code);
        this.idle = 0;
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.pointers.clear(); });
  }

  _zoom(d) {
    const z = this.zone;
    if (z.mode === 'orbit') this.radiusT = clamp(this.radiusT * (1 + d * 1.6), z.r[0], z.r[1]);
    else this.fovT = clamp(this.fovT * (1 + d), 24, 78);
  }

  _walkTo(x, y) {
    const ndc = this._v2 || (this._v2 = new THREE.Vector2());
    ndc.set((x / innerWidth) * 2 - 1, -((y / innerHeight) * 2 - 1));
    this.ray.setFromCamera(ndc, this.app.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    if (d.y > -0.04) return;
    const k = (this.zone.y - o.y) / d.y;
    if (k < 0.6 || k > 30) return;
    this.posT.set(o.x + d.x * k, this.zone.y + EYE, o.z + d.z * k);
    this._constrain(this.posT);
    this.stand = -1;
  }

  /* ---------------------------------------------------------------- */
  /*  per frame                                                        */
  /* ---------------------------------------------------------------- */

  /** Blends the visitor's camera over the film's. Returns the blend (0…1). */
  apply(dt, cam, shot) {
    this.blend += ((this.on ? 1 : 0) - this.blend) * ease(dt, this.on ? 2.6 : 3.2);
    if (!this.on && this.blend < 0.002) this.blend = 0;
    const b = this.blend, e = b * b * (3 - 2 * b), z = this.zone;
    this.marks.visible = false;
    if (b <= 0) { this.focus = shot.p.distanceTo(shot.l); this.fovOut = shot.f; return 0; }

    if (this.on) {
      this.idle += dt;
      const K = this.keys;
      const turn = (K.has('ArrowLeft') ? 1 : 0) - (K.has('ArrowRight') ? 1 : 0);
      const zoom = (K.has('Minus') || K.has('NumpadSubtract') ? 1 : 0) - (K.has('Equal') || K.has('NumpadAdd') ? 1 : 0);
      if (zoom) this._zoom(zoom * dt * 0.9);
      if (z.mode === 'orbit') {
        const lift = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
        const side = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0) - turn;
        this.yawT += side * dt * 0.8; this.pitchT += lift * dt * 0.5;
        // left alone, the camera keeps circling slowly, like a crane shot
        if (this.idle > 5 && !this.app.rig.reduced) this.yawT += dt * 0.035 * Math.min(1, (this.idle - 5) / 3);
      } else {
        this.yawT += turn * dt * 1.5;
        const fwd = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0);
        const side = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0);
        if (fwd || side) {
          const s = Math.sin(this.yaw), c = Math.cos(this.yaw), sp = 2.9 * dt / Math.hypot(fwd, side);
          this.posT.x += (-s * fwd + c * side) * sp;
          this.posT.z += (-c * fwd - s * side) * sp;
          this._constrain(this.posT);
          this.stand = -1;
        }
      }
    }

    if (z.mode === 'orbit') {
      this.pitchT = clamp(this.pitchT, Math.max(z.p[0], Math.asin(clamp((2.5 - this.centre.y) / this.radiusT, -1, 1))), z.p[1]);
      this.yaw += (this.yawT - this.yaw) * ease(dt, 7);
      this.pitch += (this.pitchT - this.pitch) * ease(dt, 7);
      this.radius += (this.radiusT - this.radius) * ease(dt, 5);
      const cp = Math.cos(this.pitch);
      this._p.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp).multiplyScalar(this.radius).add(this.centre);
      this._q.setFromRotationMatrix(this._m.lookAt(this._p, this.centre, this._up));
      this.focus = THREE.MathUtils.lerp(shot.p.distanceTo(shot.l), this.radius, e);
    } else {
      this.pitchT = clamp(this.pitchT, -1.25, 1.3);
      this.yaw += (this.yawT - this.yaw) * ease(dt, 9);
      this.pitch += (this.pitchT - this.pitch) * ease(dt, 9);
      this.pos.lerp(this.posT, ease(dt, 4.2));
      this._p.copy(this.pos);
      this._q.setFromEuler(this._e.set(this.pitch, this.yaw, 0));
      this.focus = THREE.MathUtils.lerp(shot.p.distanceTo(shot.l), 6.5, e);
      this._marks(e);
    }
    this.fov += (this.fovT - this.fov) * ease(dt, 6);
    cam.position.lerp(this._p, e);
    cam.quaternion.slerp(this._q, e);
    this.fovOut = THREE.MathUtils.lerp(shot.f, this.fov, e);
    return e;
  }

  _marks(e) {
    const z = this.zone;
    this.marks.visible = true;
    this.markMat.opacity = e * (0.5 + 0.2 * Math.sin(this.app.time * 2.4));
    this.marks.children.forEach((g, i) => {
      const s = z.stands[i];
      g.visible = !!s && i !== this.stand;
      if (s) g.position.set(s[0], z.y + 0.045, s[1]);
    });
  }

  /* ---------------------------------------------------------------- */
  /*  points of interest                                               */
  /* ---------------------------------------------------------------- */

  _buildSpots() {
    const z = this.zoneAt(this.app.rig.t);
    if (z === this.spotZone) return;
    this.spotZone = z;
    const make = (cls, s) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `spot ${cls}`;
      el.append(document.createElement('i'), document.createElement('span'));
      el.addEventListener('click', (ev) => { ev.stopPropagation(); this._click(s); });
      return el;
    };
    this.spots = (z.spots || []).map((s) => { const act = !!(s.game || s.project || s.inspect || s.jump !== undefined); return { ...s, act, v: new THREE.Vector3(...s.p), el: make(act ? 'spot--act' : '', s) }; });
    if (z.mode === 'look') z.stands.forEach((s, i) => { const o = { stand: i, key: 'h.stand', v: new THREE.Vector3(s[0], z.y + 0.05, s[1]) }; o.el = make('spot--stand', o); this.spots.push(o); });
    this.spotsEl.replaceChildren(...this.spots.map((s) => s.el));
    this.relabel();
  }

  relabel() {
    for (const s of this.spots) {
      const text = this.label(s.key);
      s.el.lastChild.textContent = text;
      s.el.setAttribute('aria-label', text);
      s.lw = undefined; // measured again when it is next shown
    }
  }

  _click(s) {
    if (s.stand !== undefined) { if (!this.on) this.enter(s.stand); else this.goStand(s.stand); return; }
    if (s.inspect) { this.app.inspector?.open(s.inspect); return; }
    this.onSpot?.(s);
  }

  /**
   * Places the points over the picture. dir: −1 when the text column is on the right.
   * band: [top, bottom] in px, the part of the screen that is free of interface (narrow screens).
   */
  place(cam, w, h, dir, textShown, band) {
    this._buildSpots();
    const hide = this.app.blocked || this.app.inspector?.on || this.app.gameActive;
    const look = this.spotZone.mode === 'look';
    const top = band ? band[0] : 0, bottom = band ? band[1] : h;
    for (const s of this.spots) {
      const v = this._v.copy(s.v).project(cam);
      const d = s.v.distanceTo(cam.position);
      let on = !hide && v.z < 1 && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.86;
      if (s.stand !== undefined) on = on && this.on && this.blend > 0.6 && s.stand !== this.stand && d < 16;
      else if (look) on = on && d < (this.on ? 15 : 28);
      const x = s.x = (v.x * 0.5 + 0.5) * w, y = s.y = (-v.y * 0.5 + 0.5) * h;
      // never under the chapter's copy, the header or the tour bar
      const col = h <= 500 ? 0.47 : 0.57; // the copy's column is wider on a phone held sideways
      if (on && textShown && !this.on && !band && (dir < 0 ? x > w * col : x < w * (1 - col))) on = false;
      if (on && band && (y < top + 14 || y > bottom - 14)) on = false;
      if (on !== s.shown) { s.shown = on; s.el.classList.toggle('is-off', !on); s.el.tabIndex = on ? 0 : -1; }
      if (on) s.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
    // labels: beside their point, clear of each other, of the other points and of the screen edge
    const taken = this._taken || (this._taken = []);
    taken.length = 0;
    for (const s of this.spots) if (s.shown && s.stand === undefined) taken.push(s.x - 15, s.y - 15, s.x + 15, s.y + 15, s);
    // beside a column of copy, a label must not reach into it either
    let x0 = 6, x1 = w - 6;
    if (textShown && !this.on && !band) { const col = h <= 500 ? 0.47 : 0.6; if (dir < 0) x1 = w * col; else x0 = w * (1 - col); }
    const free = (l, t, r, b, self) => {
      if (l < x0 || r > x1 || t < top + 2 || b > bottom - 2) return false;
      for (let i = 0; i < taken.length; i += 5) if (taken[i + 4] !== self && l < taken[i + 2] + 4 && r > taken[i] - 4 && t < taken[i + 3] + 4 && b > taken[i + 1] - 4) return false;
      return true;
    };
    for (const s of this.spots) {
      if (!s.shown) continue;
      const left = s.x > w * (w < 700 ? 0.5 : 0.72);
      if (!s.act) { if (left !== s.flip) { s.flip = left; s.el.classList.toggle('is-flip', left); } continue; }
      if (s.lw === undefined || s.lwAt !== w) { const sp = s.el.lastChild; s.lw = sp.offsetWidth; s.lh = sp.offsetHeight; s.lwAt = w; }
      const step = s.lh / 2 + 15;
      // [label on the left?, vertical shift]; the choice made last frame is tried first, so labels do not jitter
      const opts = [[left, 0], [!left, 0], [left, step], [left, -step], [!left, step], [!left, -step]];
      if (s.opt) opts.unshift(s.opt);
      let pick = null;
      for (const o of opts) {
        const l = o[0] ? s.x - 20 - s.lw : s.x + 20, t = s.y - 11 + o[1];
        if (free(l, t, l + s.lw, t + s.lh, s)) { pick = o; taken.push(l, t, l + s.lw, t + s.lh, s); break; }
      }
      const mute = !pick;
      if (mute !== s.mute) { s.mute = mute; s.el.classList.toggle('is-mute', mute); }
      if (!pick) { s.opt = null; continue; }
      if (pick[0] !== s.flip) { s.flip = pick[0]; s.el.classList.toggle('is-flip', pick[0]); }
      if (!s.opt || s.opt[1] !== pick[1]) s.el.style.setProperty('--ly', `${pick[1].toFixed(0)}px`);
      s.opt = pick;
    }
  }
}
