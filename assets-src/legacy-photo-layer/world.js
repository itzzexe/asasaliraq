import * as THREE from 'three';

// The tower as nine real 3D spaces. Every storey is a photograph rebuilt as relief from its depth
// map, so the camera can move inside it: it dollies with the scroll, parallaxes with the pointer,
// can be dragged to look around, and rides a lift between storeys through actual floor slabs.

const W = 16, H = 9;            // size of a storey in world units (16:9 photographs)
const MARGIN = 1.14;            // the storey is this much larger than the view, so looking around never shows an edge
const FOV = 30;
const GAP = 1.15;               // thickness of the slab the lift passes between storeys
const SLAB_D = 5.8;             // the slab runs from the storey's wall plane out past the deepest relief, towards the lens
const SLAB_Z = SLAB_D / 2 - 0.5;

// k: how deep the relief is. dolly: how far the camera pushes in while the chapter is read.
// spots: interactive points in photo coordinates (u from the left, v from the bottom).
export const SCENES = [
  { id: '01', k: 0.2, dolly: 0.1, fit: 0.94, spots: [{ u: 0.5, v: 0.86, key: 'h.apex' }, { u: 0.035, v: 0.36, key: 'h.next' }] },
  { id: '02', k: 0.3, dolly: 0.1, spots: [{ u: 0.07, v: 0.6, key: 'h.piles', game: 'pile' }, { u: 0.615, v: 0.34, key: 'h.cage' }, { u: 0.37, v: 0.33, key: 'h.cement' }, { u: 0.11, v: 0.58, key: 'h.light' }] },
  { id: '03', k: 0.26, dolly: 0.11, spots: [{ u: 0.5, v: 0.63, key: 'h.mark' }, { u: 0.5, v: 0.27, key: 'h.desk', jump: 7 }, { u: 0.2, v: 0.26, key: 'h.lounge' }] },
  { id: '04', k: 0.3, dolly: 0.1, spots: [{ u: 0.115, v: 0.4, key: 'h.board', game: 'eye' }, { u: 0.5, v: 0.4, key: 'h.model' }, { u: 0.31, v: 0.74, key: 'h.blueprint' }, { u: 0.84, v: 0.44, key: 'h.cad' }] },
  { id: '05', k: 0.3, dolly: 0.1, spots: [{ u: 0.63, v: 0.43, key: 'h.helmets', game: 'crane' }, { u: 0.5, v: 0.7, key: 'h.programme' }, { u: 0.845, v: 0.42, key: 'h.station' }, { u: 0.12, v: 0.62, key: 'h.store' }] },
  { id: '06', k: 0.28, dolly: 0.1, spots: [{ u: 0.5, v: 0.52, key: 'h.p.fawz', project: 'fawz' }, { u: 0.14, v: 0.52, key: 'h.p.kirkuk', project: 'kirkuk' }, { u: 0.86, v: 0.52, key: 'h.p.ramadi', project: 'ramadi' }] },
  { id: '07', k: 0.22, dolly: 0.16, spots: [] },
  { id: '08', k: 0.3, dolly: 0.1, spots: [{ u: 0.5, v: 0.5, key: 'h.sign' }, { u: 0.5, v: 0.1, key: 'h.seat' }] },
  { id: '09', k: 0.16, dolly: 0.04, fit: 0.9, spots: [] },   // fit < 1 shows more of the photograph (the whole mark)
];
// How we travel from storey i to i+1: -1 the lift goes down, +1 up, 0 a dissolve between exterior shots.
const TRAVEL = [-1, 1, 1, 1, 1, 0, 1, 0];

// screen-space finish shared by every material: vignette, film grain, cinema bars, fade
const FINISH = /* glsl */ `
uniform vec2 uRes; uniform float uTime, uFade, uBars;
float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 finish(vec3 col) {
  vec2 s = gl_FragCoord.xy / uRes, c = s - 0.5;
  col *= mix(1.0, smoothstep(0.98, 0.25, length(c * vec2(1.0, 1.15))), 0.42);
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col += (hash(gl_FragCoord.xy + fract(uTime) * 311.0) - 0.5) * 0.05 * (1.0 - luma * 0.6);
  col *= 1.0 - clamp(step(s.y, uBars) + step(1.0 - uBars, s.y), 0.0, 1.0);
  return col * uFade;
}`;

const ROOM_VERT = /* glsl */ `
uniform sampler2D uDepth; uniform vec3 uEye; uniform float uK;
varying vec2 vUv; varying float vD;
void main() {
  vUv = uv;
  float d = texture2D(uDepth, uv).r;
  // the rim of the storey stays on its wall plane, so floors and ceilings meet the slabs without a gap
  d *= smoothstep(0.0, 0.03, uv.y) * smoothstep(1.0, 0.97, uv.y) * smoothstep(0.0, 0.02, uv.x) * smoothstep(1.0, 0.98, uv.x);
  vD = d;
  // pull every point towards the eye it was photographed from: undistorted from that eye, real parallax from any other
  vec3 p = mix(position, uEye, d * uK);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const ROOM_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uMap; uniform float uOpacity;
varying vec2 vUv; varying float vD;
${FINISH}
void main() { gl_FragColor = vec4(finish(texture2D(uMap, vUv).rgb), uOpacity); }`;

const SLAB_VERT = /* glsl */ `varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SLAB_FRAG = /* glsl */ `
precision highp float;
varying vec3 vP; varying vec3 vN;
${FINISH}
void main() {
  // fair-faced concrete with formwork joints, a gold datum line above and a turquoise one below
  float n = hash(floor(vP.xz * 7.0)) * 0.5 + hash(floor(vP.xy * 23.0)) * 0.5;
  vec3 col = vec3(0.055, 0.068, 0.082) * (0.7 + 0.6 * n);
  col *= abs(vN.z) > 0.5 ? 1.0 : 0.55;
  float joint = smoothstep(0.03, 0.0, abs(fract(vP.x / 2.4) - 0.5) - 0.48);
  col *= 1.0 - joint * 0.35;
  float y = vP.y / ${GAP.toFixed(2)} + 0.5;
  if (abs(vN.z) > 0.5) {
    col += vec3(0.89, 0.81, 0.59) * smoothstep(0.03, 0.0, abs(y - 0.94));
    col += vec3(0.09, 0.70, 0.67) * smoothstep(0.025, 0.0, abs(y - 0.07));
  }
  gl_FragColor = vec4(finish(col), 1.0);
}`;

const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export class World {
  constructor(canvas, { onProgress, onSpot, label, spotsEl } = {}) {
    Object.assign(this, { canvas, onProgress, onSpot, label, spotsEl });
    this.dir = -1;             // -1: text column on the right (Arabic), +1: on the left
    this.pointer = new THREE.Vector2(); this.pointerSm = new THREE.Vector2();
    this.look = new THREE.Vector2(); this.lookSm = new THREE.Vector2(); this.dragging = false;
    this.fade = 0; this.fadeTarget = 0; this.bars = 0.14; this.barsTarget = 0.14;
    this.time = 0; this.loaded = 0; this.paused = false;
    this.small = Math.min(innerWidth, innerHeight) < 720;

    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
    renderer.setClearColor(0x05070b, 1);
    renderer.autoClear = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
    this.shared = { uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 }, uFade: { value: 0 }, uBars: { value: 0 } };

    const seg = this.small ? [192, 108] : [320, 180];
    const geo = new THREE.PlaneGeometry(W, H, seg[0], seg[1]);
    this.rooms = SCENES.map((s) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: ROOM_VERT, fragmentShader: ROOM_FRAG, transparent: true,
        uniforms: { ...this.shared, uMap: { value: null }, uDepth: { value: null }, uEye: { value: new THREE.Vector3(0, 0, 15) }, uK: { value: s.k }, uOpacity: { value: 1 } },
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return { ...s, mesh, mat, ready: false, depth: null };
    });
    // the floor slab the lift passes
    this.slab = new THREE.Mesh(new THREE.BoxGeometry(W * 1.5, GAP, SLAB_D), new THREE.ShaderMaterial({ vertexShader: SLAB_VERT, fragmentShader: SLAB_FRAG, uniforms: { ...this.shared } }));
    this.slab.visible = false;
    this.scene.add(this.slab);

    this._spotNodes = [];
    this._spotScene = -1;
    this._v = new THREE.Vector3();
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('pointermove', (e) => {
      const x = (e.clientX / innerWidth) * 2 - 1, y = -((e.clientY / innerHeight) * 2 - 1);
      if (this.dragging) { this.look.x = THREE.MathUtils.clamp(this.look.x - (x - this.pointer.x) * 1.6, -1, 1); this.look.y = THREE.MathUtils.clamp(this.look.y - (y - this.pointer.y) * 1.2, -1, 1); }
      this.pointer.set(x, y);
    }, { passive: true });
    // drag on the scene itself to look around; let go and the view eases back
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) { this.dragging = true; document.body.classList.add('is-looking'); } });
    addEventListener('pointerup', () => { this.dragging = false; document.body.classList.remove('is-looking'); });
  }

  /** Loads photographs and depth maps; resolves when the first two storeys are ready so the film can start. */
  load() {
    let firstTwo;
    const ready = new Promise((r) => { firstTwo = r; });
    const loader = new THREE.TextureLoader();
    const aniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.rooms.forEach((room) => {
      let n = 0;
      const done = () => {
        if (++n < 2) return;
        room.ready = true;
        this.loaded++;
        this.onProgress?.(this.loaded / this.rooms.length);
        if (this.rooms[0].ready && this.rooms[1].ready) firstTwo();
      };
      const map = loader.load(`/photos/${room.id}${this.small ? '-m' : ''}.webp`, done, undefined, done);
      map.anisotropy = aniso; map.generateMipmaps = true;
      const depth = loader.load(`/photos/${room.id}-d.png`, (t) => {
        // keep a CPU copy of the depth so hotspots can be placed on the relief
        const c = document.createElement('canvas'); c.width = 168; c.height = 94;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(t.image, 0, 0, c.width, c.height);
        room.depth = { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
        done();
      }, undefined, done);
      depth.minFilter = depth.magFilter = THREE.LinearFilter; depth.generateMipmaps = false;
      room.mat.uniforms.uMap.value = map;
      room.mat.uniforms.uDepth.value = depth;
    });
    return ready;
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.small ? 1.5 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.aspect = innerWidth / innerHeight;
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    // distance from which a storey exactly covers the view (with margin)
    this.E = Math.min(H, W / this.aspect) / (2 * MARGIN * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    this.shared.uRes.value.set(innerWidth * dpr, innerHeight * dpr);
    for (const r of this.rooms) {
      const fit = r.fit ?? 1;
      r.mesh.scale.setScalar(fit);
      r.mat.uniforms.uEye.value.set(0, 0, this.E / fit); // the eye, in the storey's own (scaled) space
    }
  }

  _depthAt(room, u, v) {
    const d = room.depth;
    if (!d) return 0.3;
    const x = Math.min(d.w - 1, Math.max(0, Math.round(u * (d.w - 1)))), y = Math.min(d.h - 1, Math.max(0, Math.round((1 - v) * (d.h - 1))));
    return d.data[(y * d.w + x) * 4] / 255;
  }

  /** Where the camera sits inside storey i, f = 0…1 through its chapter. Returned in that storey's own space. */
  _pose(i, f, out) {
    const s = SCENES[i], e = ease(f), wide = this.aspect > 1.15;
    out.z = this.E * (1 - s.dolly * e);
    out.x = (e - 0.5) * 0.6 * -this.dir;                                   // a slow drift across the storey while it is read
    out.y = wide ? 0.1 - e * 0.2 : 0;
    out.fz = this.E * s.k * 0.45;                                          // look at a point inside the relief, so parallax pivots there
    return out;
  }

  render(t, dt) {
    if (this.paused) return;
    this.time += dt;
    this.pointerSm.lerp(this.pointer, 1 - Math.exp(-dt * 3));
    if (!this.dragging) this.look.multiplyScalar(Math.exp(-dt * 1.4));
    this.lookSm.lerp(this.look, 1 - Math.exp(-dt * 6));
    this.fade += (this.fadeTarget - this.fade) * (1 - Math.exp(-dt * 3));
    this.bars += (this.barsTarget - this.bars) * (1 - Math.exp(-dt * 4));
    this.shared.uTime.value = this.time;
    this.shared.uFade.value = this.fade;
    this.shared.uBars.value = this.bars;

    t = Math.min(8.999, Math.max(0, t));
    const i = Math.floor(t), f = t - i;
    let a = i, b = i, m = 0;
    if (f > 0.9 && i < 8) { b = i + 1; m = (f - 0.9) / 0.2; }
    else if (f < 0.1 && i > 0) { a = i - 1; m = 0.5 + f / 0.2; }
    if (!this.rooms[b].ready) { b = a; m = 0; }
    if (!this.rooms[a].ready) return;
    const travel = a === b ? 0 : TRAVEL[a], lift = a !== b && travel !== 0, mix = ease(m);

    const A = this.rooms[a], B = this.rooms[b];
    for (const r of this.rooms) r.mesh.visible = false;
    A.mesh.visible = true; A.mesh.position.set(0, 0, 0); A.mat.uniforms.uOpacity.value = 1;
    this.slab.visible = false;
    const ha = (H * (A.fit ?? 1)) / 2, hb = (H * (B.fit ?? 1)) / 2;
    const step = travel * (ha + GAP + hb);
    if (a !== b) {
      B.mesh.visible = true; B.mat.uniforms.uOpacity.value = 1;
      if (lift) { B.mesh.position.set(0, step, 0); this.slab.visible = true; this.slab.position.set(0, travel * (ha + GAP / 2), SLAB_Z); }
      else { B.mesh.position.set(0, 0, 0); A.mat.uniforms.uOpacity.value = 1 - mix; }
    }

    // camera: blend the two storeys' poses, ride the lift, then add the visitor's own movement
    const pa = this._pose(a, (t - (a - 0.1)) / 1.2, this._pa || (this._pa = {}));
    const pb = this._pose(b, (t - (b - 0.1)) / 1.2, this._pb || (this._pb = {}));
    const cam = this.camera, L = THREE.MathUtils.lerp;
    // how far the visitor may move: less on phones, and less on the wide exterior shots that have little spare picture
    const reach = (this.aspect > 1.15 ? 1 : 0.45) * L(A.fit ?? 1, B.fit ?? 1, mix) ** 6;
    const ox = (this.pointerSm.x * 0.5 + this.lookSm.x * 1.9) * reach, oy = (this.pointerSm.y * 0.28 + this.lookSm.y * 1.0) * reach;
    const baseY = lift ? step * mix : 0;
    cam.position.set(L(pa.x, pb.x, mix) + ox, baseY + L(pa.y, pb.y, mix) + oy, L(pa.z, pb.z, mix));
    this._v.set(L(pa.x, pb.x, mix) * 0.55 - this.lookSm.x * 0.5, baseY + L(pa.y, pb.y, mix) * 0.5, L(pa.fz, pb.fz, mix));
    cam.lookAt(this._v);
    // composition: slide the picture away from the text column (or above it on phones)
    const wide = this.aspect > 1.15, vw = innerWidth, vh = innerHeight;
    const finale = THREE.MathUtils.smoothstep(t, 7.95, 8.1);
    cam.setViewOffset(vw, vh, wide ? -this.dir * 0.03 * vw * (1 - finale) : 0, (wide ? 0.035 * finale : 0.06) * vh, vw, vh);
    cam.updateMatrixWorld();

    const r = this.renderer;
    r.clear();
    if (a !== b && !lift) {
      // dissolve: the incoming storey first, then the outgoing one over it
      A.mesh.visible = false; r.render(this.scene, cam);
      r.clearDepth();
      A.mesh.visible = true; B.mesh.visible = false; r.render(this.scene, cam);
    } else r.render(this.scene, cam);

    this._spots(a === b ? a : -1, f);
  }

  /* ---------- interactive points, anchored on the relief ---------- */

  _spots(i, f) {
    const el = this.spotsEl;
    if (!el) return;
    const show = i >= 0 && f > 0.16 && f < 0.86 && !this.hideSpots;
    if (i !== this._spotScene) {
      this._spotScene = i;
      el.replaceChildren();
      this._spotNodes = [];
      if (i >= 0) {
        for (const s of SCENES[i].spots) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'spot' + (s.game || s.project || s.jump !== undefined ? ' spot--act' : '');
          b.innerHTML = '<i></i><span></span>';
          b.addEventListener('click', () => this.onSpot?.(s));
          el.append(b);
          this._spotNodes.push({ s, b, d: this._depthAt(this.rooms[i], s.u, s.v), text: '' });
        }
      }
    }
    el.classList.toggle('is-on', show);
    if (!show) return;
    const room = this.rooms[i], k = SCENES[i].k;
    for (const n of this._spotNodes) {
      if (!n.d && room.depth) n.d = this._depthAt(room, n.s.u, n.s.v);
      const text = this.label?.(n.s.key) ?? '';
      if (text !== n.text) { n.text = text; n.b.lastChild.textContent = text; n.b.setAttribute('aria-label', text); }
      const w = n.d * k, fit = room.fit ?? 1;
      this._v.set((n.s.u - 0.5) * W * (1 - w) * fit, (n.s.v - 0.5) * H * (1 - w) * fit, this.E * w).project(this.camera);
      const x = (this._v.x * 0.5 + 0.5) * innerWidth, y = (1 - (this._v.y * 0.5 + 0.5)) * innerHeight;
      // keep clear of the text column and the screen edges
      const nx = x / innerWidth, column = this.aspect > 1.15 ? (this.dir < 0 ? nx > 0.6 : nx < 0.4) : y / innerHeight > 0.5;
      n.b.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      n.b.classList.toggle('is-off', column || nx < 0.03 || nx > 0.97);
      n.b.classList.toggle('is-flip', nx > 0.5);
    }
  }
}
