import * as THREE from 'three';

// The film's shot list. t = chapter index + progress through that chapter.
// p: camera position, l: look-at, f: vertical field of view, o: how far the subject
// is pushed away from the text column (fraction of frame width).
const SHOTS = [
  // 0 · PROLOGUE – the towers before dawn
  { t: 0.0, p: [-74, 5, 322], l: [-8, 94, 0], f: 36, o: 0.12 },
  { t: 0.55, p: [-60, 6, 284], l: [-6, 92, 0], f: 36, o: 0.12 },
  { t: 0.74, p: [-30, 10, 150], l: [-1, 50, 2], f: 36, o: 0.05 },
  { t: 0.9, p: [3, 10, 46], l: [0, 2, 7], f: 36, o: 0.0 },
  // 1 · FOUNDATION – through the ground, down to the piles
  { t: 1.1, p: [5, -4, 21], l: [1, -10, 7], f: 38, o: 0.1 },
  { t: 1.3, p: [5.5, -12.4, 17.5], l: [0.5, -12.6, 6], f: 38, o: 0.16 },
  { t: 1.6, p: [-2.6, -6.8, 15.8], l: [0, -6.9, 0], f: 38, o: 0.17 },
  { t: 1.88, p: [2.4, -6.3, 14.6], l: [0.5, -6.6, 0], f: 38, o: 0.17 },
  // 2 · LOBBY
  { t: 2.14, p: [5.6, 2.2, 16.8], l: [0.6, 2.5, 0], f: 38, o: 0.17 },
  { t: 2.5, p: [0.9, 2.35, 14.4], l: [0, 2.75, -3], f: 38, o: 0.17 },
  { t: 2.87, p: [-3.6, 2.6, 15.6], l: [-0.6, 2.65, 0], f: 38, o: 0.17 },
  // 3 · DESIGN STUDIO
  { t: 3.14, p: [-5.2, 7.4, 16.0], l: [-1.2, 7.0, 0], f: 38, o: 0.17 },
  { t: 3.5, p: [0.6, 7.25, 13.4], l: [0.5, 6.85, 0], f: 38, o: 0.17 },
  { t: 3.87, p: [5.2, 7.3, 14.4], l: [2.8, 6.95, 0], f: 38, o: 0.17 },
  // 4 · ENGINEERING OFFICE
  { t: 4.14, p: [5.4, 11.55, 16.0], l: [1.2, 11.2, 0], f: 38, o: 0.17 },
  { t: 4.5, p: [0, 11.4, 13.6], l: [-0.5, 11.1, 0], f: 38, o: 0.17 },
  { t: 4.87, p: [-4.8, 11.5, 14.8], l: [-1.8, 11.15, 0], f: 38, o: 0.17 },
  // 5 · PROJECTS GALLERY
  { t: 5.14, p: [-4.4, 15.7, 16.8], l: [-1.0, 15.6, 0], f: 38, o: 0.2 },
  { t: 5.5, p: [0, 15.6, 15.4], l: [0, 15.7, -2], f: 38, o: 0.22 },
  { t: 5.87, p: [3.8, 15.7, 16.4], l: [1.0, 15.7, 0], f: 38, o: 0.2 },
  // 6 · THE ASCENT
  { t: 6.12, p: [7, 23, 31], l: [0, 31, 0], f: 40, o: 0.0 },
  { t: 6.5, p: [36, 98, 82], l: [0, 108, 0], f: 40, o: 0.0 },
  { t: 6.9, p: [15, 171, 46], l: [0, 177, 0], f: 38, o: 0.06 },
  // 7 · THE SUMMIT
  { t: 7.14, p: [5.4, 178.7, 18.0], l: [0.5, 176.7, -3], f: 38, o: 0.17 },
  { t: 7.5, p: [0.4, 178.3, 14.6], l: [0, 177.0, -4.6], f: 38, o: 0.17 },
  { t: 7.87, p: [-3.8, 178.5, 15.8], l: [-0.6, 177.1, -4], f: 38, o: 0.17 },
  // 8 · FINALE – pull back until the building becomes the mark
  { t: 8.2, p: [0, 150, 160], l: [0, 132, 0], f: 36, o: 0.0, v: 0.0 },
  { t: 8.62, p: [0, 86, 640], l: [0, 92, 0], f: 34, o: 0.0, v: 0.17 },
  { t: 9.0, p: [0, 84, 668], l: [0, 92, 0], f: 34, o: 0.0, v: 0.17 },
];

const N = SHOTS.length;
const tmp = { p: new THREE.Vector3(), l: new THREE.Vector3(), f: 38, o: 0, v: 0 };

function hermite(a, b, ma, mb, u, dt) {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * dt * ma + (-2 * u3 + 3 * u2) * b + (u3 - u2) * dt * mb;
}

function tangent(i, get) {
  const a = Math.max(i - 1, 0), b = Math.min(i + 1, N - 1);
  return (get(SHOTS[b]) - get(SHOTS[a])) / (SHOTS[b].t - SHOTS[a].t);
}

export function sampleShot(t, out = tmp) {
  t = THREE.MathUtils.clamp(t, 0, SHOTS[N - 1].t);
  let i = 0;
  while (i < N - 2 && t > SHOTS[i + 1].t) i++;
  const A = SHOTS[i], B = SHOTS[i + 1], dt = B.t - A.t, u = (t - A.t) / dt;
  const ch = (get) => hermite(get(A), get(B), tangent(i, get), tangent(i + 1, get), u, dt);
  out.p.set(ch((s) => s.p[0]), ch((s) => s.p[1]), ch((s) => s.p[2]));
  out.l.set(ch((s) => s.l[0]), ch((s) => s.l[1]), ch((s) => s.l[2]));
  out.f = ch((s) => s.f);
  out.o = ch((s) => s.o);
  out.v = ch((s) => s.v || 0);
  return out;
}

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.t = 0;          // smoothed story time
    this.target = 0;     // where the scroll wants us
    this.pointer = new THREE.Vector2();
    this.pointerSm = new THREE.Vector2();
    this.dir = -1;       // -1: text column on the right (Arabic), +1: on the left
    this.focus = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.size = new THREE.Vector2(1, 1);
    this.reduced = false;
    this.velocity = 0;
    this.override = null;   // { p, l, f } set by a game
    this.held = null;       // last override, kept while blending back to the film
    this.ov = 0;
    this.tour = null;       // the visitor's own camera, blended over the film
    this.focusDist = 12; this.focusRange = 6;
  }

  setSize(w, h) { this.size.set(w, h); }

  jump(t) { this.t = this.target = t; }

  update(dt, time) {
    const prev = this.t;
    const k = 1 - Math.exp(-dt * (this.reduced ? 30 : 5.5));
    this.t += (this.target - this.t) * k;
    this.velocity = (this.t - prev) / Math.max(dt, 1e-4);

    const s = sampleShot(this.t);
    // a game may borrow the camera; blend in and out so it never cuts
    this.ov += ((this.override ? 1 : 0) - this.ov) * (1 - Math.exp(-dt * 3.4));
    if (this.override) this.held = this.override;
    if (this.ov > 0.002 && this.held) {
      const e = this.ov * this.ov * (3 - 2 * this.ov);
      s.p.lerp(this.held.p, e); s.l.lerp(this.held.l, e);
      s.f += (this.held.f - s.f) * e; s.o *= 1 - e; s.v *= 1 - e;
    } else if (!this.override) this.held = null;
    const cam = this.camera;
    const aspect = this.size.x / this.size.y;
    const portrait = aspect < 1.15;

    cam.position.copy(s.p);
    this.focus.copy(s.l);

    // pointer parallax + a breath of hand-held drift, scaled to the shot's size
    this.pointerSm.lerp(this.pointer, 1 - Math.exp(-dt * 3));
    const reach = s.p.distanceTo(s.l);
    const amp = this.reduced ? 0 : Math.min(reach, 60) * 0.022 * (1 - this.ov * 0.8);
    cam.lookAt(this.focus);
    cam.updateMatrix();
    this.right.setFromMatrixColumn(cam.matrix, 0);
    this.up.setFromMatrixColumn(cam.matrix, 1);
    const drift = this.reduced ? 0 : 1;
    cam.position.addScaledVector(this.right, this.pointerSm.x * amp + Math.sin(time * 0.31) * 0.012 * reach * 0.06 * drift);
    cam.position.addScaledVector(this.up, this.pointerSm.y * amp * 0.6 + Math.sin(time * 0.23 + 1.7) * 0.01 * reach * 0.06 * drift);
    cam.lookAt(this.focus);

    // narrow screens need a wider lens to hold a whole storey
    if (aspect < 1.5) s.f = Math.min(74, s.f * (1 + (1.5 - aspect) * 0.62));

    // the 360° tour takes the camera over from the film, and gives it back, without a cut
    const e = this.tour ? this.tour.apply(dt, cam, s) : 0;
    const fov = e > 0 ? this.tour.fovOut : s.f;
    if (Math.abs(cam.fov - fov) > 0.001) { cam.fov = fov; }
    const orbit = this.tour?.zone.mode === 'orbit';
    this.focusDist = e > 0 ? this.tour.focus : reach;
    this.focusRange = this.focusDist * THREE.MathUtils.lerp(0.5, orbit ? 0.75 : 0.9, e);

    // composition: slide the subject away from the text column (or above it on phones)
    // (a window moved right shows what lies to the right, i.e. the scene slides left)
    const ox = (portrait ? 0 : -this.dir * s.o) * (1 - e);
    const oy = (portrait ? s.o * 0.95 + s.v * 0.6 : s.v) * (1 - e);
    cam.setViewOffset(this.size.x, this.size.y, ox * this.size.x, oy * this.size.y, this.size.x, this.size.y);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    return s;
  }
}
