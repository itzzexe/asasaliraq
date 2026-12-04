import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { createMaterials, createContactShadowMaterial } from './materials.js';
import { Assets } from './assets.js';
import { createProps } from './props.js';
import { createSky, createEnvironment, createDayState, sampleDay } from './sky.js';
import { buildTowers, buildGround } from './towers.js';
import { buildCity } from './city.js';
import { buildPlaza } from './plaza.js';
import { buildFloors } from './floors.js';
import { CameraRig } from './camera.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { LV, ROOF, TOWER } from './layout.js';
import { DepthPass, sortLayers, LensShader, DimShader } from './post.js';
import { Tour } from './tour.js';
import { Inspector } from './inspect.js';

// Final grade: vignette, fine film grain, a trace of lens fringing and the cinema bars.
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.05 }, uVignette: { value: 1 }, uFringe: { value: 0.0014 }, uBars: { value: 0 }, uFade: { value: 1 }, uAspect: { value: 1.7 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse; uniform float uTime, uGrain, uVignette, uFringe, uBars, uFade, uAspect;
    varying vec2 vUv;
    float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 off = c * r2 * uFringe * 6.0;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      // print contrast: deeper shadows, slightly richer colour
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.32);
      col = mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.07);
      // vignette (slightly oval, like a real lens)
      float v = smoothstep(0.95, 0.2, length(c * vec2(1.0, 1.15)));
      col *= mix(1.0, v, 0.42 * uVignette);
      // grain, stronger in the shadows
      float n = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 311.0) - 0.5;
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col += n * uGrain * (1.0 - luma * 0.6);
      // cinema bars
      float bar = step(vUv.y, uBars) + step(1.0 - uBars, vUv.y);
      col *= 1.0 - clamp(bar, 0.0, 1.0);
      gl_FragColor = vec4(col * uFade, 1.0);
    }`,
};

export class App {
  constructor(canvas, { onProgress, onProject, onHover, onSpot, onTour, onInspect, onFloor, label } = {}) {
    this.canvas = canvas;
    this.onProject = onProject;
    this.onHover = onHover;
    this.hooks = { onSpot, onTour, onInspect, onFloor, label };
    this.textShown = true;
    this.band = null; // [top, bottom] px free of interface, set by the page on narrow screens
    this.clock = new THREE.Timer();
    this.time = 0;
    this.ready = false;
    this.running = false;

    const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 820;
    const cores = navigator.hardwareConcurrency || 4;
    this.tier = mobile || cores <= 4 ? 'low' : 'high';
    this.maxDpr = this.tier === 'high' ? 1.75 : 1.25;
    this.dpr = Math.min(devicePixelRatio || 1, this.maxDpr);

    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, alpha: false });
    renderer.setPixelRatio(this.dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x050b14, 1);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x101c36, 0.001);
    this.camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.3, 6000);
    this.rig = new CameraRig(this.camera);
    this.rig.setSize(innerWidth, innerHeight);
    this.rig.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.manager = new THREE.LoadingManager();
    this.manager.onProgress = (_, loaded, total) => onProgress?.(loaded / total);

    this.day = createDayState();
    this.fogColor = new THREE.Color();
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2(9, 9);
    this.hovered = null;

    this._bind();
  }

  async init() {
    const { renderer, scene } = this;
    // The loading screen waits only for what the first frame needs: the night sky, a small preview of every
    // surface and the typefaces (under 1 MB). Scanned objects and full surfaces follow once the site is open.
    const M = this.M = createMaterials(this.manager, renderer);
    const A = this.A = new Assets();
    this.sky = createSky(this.manager);
    const first = new Promise((resolve) => { this.manager.onLoad = resolve; setTimeout(resolve, 15000); });
    await Promise.all([
      first,
      document.fonts.load('500 20px "SST Arabic"', 'أساس العراق'),
      document.fonts.load('500 14px "IBM Plex Mono"'),
      document.fonts.load('700 20px "Saira Condensed"'),
    ]);

    scene.add(this.sky.mesh);
    this.env = createEnvironment(renderer, this.sky);

    // --- lighting
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    const sm = this.tier === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(sm, sm);
    const sc = this.sun.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 20; sc.far = 520;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.radius = 3;
    scene.add(this.sun, this.sun.target);

    this.moon = new THREE.DirectionalLight(0x8fa9e0, 0);
    this.moon.position.set(-260, 300, -280); // behind the towers: a rim light, never a glare on the glass
    scene.add(this.moon);

    this.hemi = new THREE.HemisphereLight(0xbcd6ee, 0xb3a898, 0.6);
    scene.add(this.hemi);

    // camera-side fill, the "bounce board" of the shoot: keeps faces towards the lens readable
    this.fill = new THREE.DirectionalLight(0xfff0de, 1);
    scene.add(this.fill, this.fill.target);

    // the ceiling of the storey the camera is on: a soft top light whose shadows sit under every table and chair.
    // The scene is static, so its shadow map is only redrawn a few times a second.
    this.down = new THREE.DirectionalLight(0xfff3e2, 0);
    this.down.castShadow = true;
    this.down.shadow.mapSize.set(sm, sm);
    const dc = this.down.shadow.camera;
    dc.left = -11.5; dc.right = 11.5; dc.top = 9; dc.bottom = -9; dc.near = 0.05; dc.far = 8;
    this.down.shadow.bias = -0.0008; this.down.shadow.normalBias = 0.03; this.down.shadow.radius = 5;
    this.down.shadow.autoUpdate = false;
    scene.add(this.down, this.down.target);
    this._downDir = new THREE.Vector3(0.22, 1, 0.36).normalize();

    // one practical per storey – warm, un-shadowed fill that reads as the room's own lighting
    const lamp = (x, y, z, color, intensity, distance = 24) => {
      const l = new THREE.PointLight(color, intensity, distance, 2);
      l.position.set(x, y, z);
      l.userData.base = intensity;
      scene.add(l);
      return l;
    };
    this.lamps = {
      pile: lamp(2.2, -13.2, 10.6, 0xffc98c, 70, 26),
      b2a: lamp(-4.4, LV.b2 + 2.1, 3.9, 0xffcf96, 30, 20),
      b2b: lamp(5.4, LV.b2 + 2.1, -1.2, 0xffd9ae, 22, 20),
      b1: lamp(0, LV.b1 + 2.2, 4.6, 0xdce8ff, 10, 20),
      lobby: lamp(-1, LV.g + 2.7, 4.8, 0xffe2c0, 20, 26),
      studio: lamp(1.2, LV.l1 + 2.3, 4.8, 0xffe6ca, 16, 24),
      office: lamp(0, LV.l2 + 2.3, 4.8, 0xffe9d2, 18, 24),
      gallery: lamp(0, LV.l3 + 2.4, 4.6, 0xffd6a8, 12, 22),
      roof: lamp(0, ROOF + 4.5, 3.5, 0xffd49a, 0, 34),
    };

    // --- world
    const shadowMat = createContactShadowMaterial();
    this.P = createProps(M, shadowMat);
    buildGround(scene, M);
    this.towers = buildTowers(scene, M);
    this.city = buildCity(scene);
    this.floors = buildFloors(scene, M, this.P, A);
    this.plaza = buildPlaza(scene, M, this.P, A);

    this._buildMotes();

    // the visitor's own camera (360° tour) and the object viewer
    const h = this.hooks;
    this.tour = new Tour(this, {
      onSpot: h.onSpot, onFloor: h.onFloor, label: h.label || ((k) => k),
      onChange: (on, zone) => h.onTour?.(on, zone),
      spotsEl: document.getElementById('spots'), padEl: document.getElementById('tourpad'),
    });
    this.rig.tour = this.tour;
    this.inspector = new Inspector(this, { padEl: document.getElementById('inspect-pad'), onChange: (id) => h.onInspect?.(id) });
    this.camera.layers.enable(1);
    this.raycaster.layers.enableAll();
    this.refreshLayers();
    this._buildComposer();
    this.resize();

    // warm everything up so the first scroll is smooth
    sampleDay(0, this.day);
    this._applyDay(0, 0, true);
    this.rig.update(0.016, 0);
    try { await this._warm(scene); } catch { /* optional */ }
    this.render(0.016); // one real frame behind the loading screen: shadow maps, lens and grade are ready when it lifts
    this.ready = true;

    // The rest arrives behind the open site: the skies of the later hours first (small, and the scroll must
    // never outrun them), then full surfaces and every scanned object, nearest the camera first.
    // Phones and slow connections are given lighter files: half-size textures, which a small screen cannot tell apart.
    const lite = this.lite = this._lite();
    const skies = Promise.race([this.sky.rest(), new Promise((resolve) => setTimeout(resolve, 6000))]);
    this.settled = skies.then(() => Promise.all([
      M.sharpen(this.camera, lite),
      A.start(this.camera, {
        lite,
        // shaders of a new object are built off the main thread before it is shown, so the film never stalls
        prepare: (root) => this._warm(root, scene),
        onFill: (holders) => {
          for (const h of holders) sortLayers(h);
          this.down.shadow.needsUpdate = true;
        },
      }),
    ]));
  }

  /** Whether to fetch the lighter models and surfaces: on a phone, on request, or when the first files came in slowly. */
  _lite() {
    const q = new URLSearchParams(location.search);
    if (q.has('lite')) return true;
    if (q.has('full')) return false;
    if (this.tier === 'low' || navigator.connection?.saveData) return true;
    let before = null;
    try { before = localStorage.getItem('asas-net'); } catch { /* private mode */ }
    // how fast did the skies and previews arrive? (nothing to measure when they came from the cache)
    const got = performance.getEntriesByType('resource').filter((e) => /[/](sky|textures)[/]/.test(e.name) && e.transferSize > 0);
    const bytes = got.reduce((a, e) => a + e.transferSize, 0);
    if (bytes < 60000) return before === 'slow'; // keep what this browser already holds
    const ms = Math.max(...got.map((e) => e.responseEnd)) - Math.min(...got.map((e) => e.fetchStart));
    const slow = (bytes * 8) / Math.max(ms, 1) < 2500; // kbit/s
    try { localStorage.setItem('asas-net', slow ? 'slow' : 'fast'); } catch { /* private mode */ }
    return slow;
  }

  /**
   * Builds the shaders of `root` without blocking. The picture is drawn into the lens chain's buffer, not the
   * screen, and shaders are specific to where they draw: they have to be built with that buffer selected.
   */
  _warm(root, into = null) {
    const { renderer } = this, was = renderer.getRenderTarget();
    renderer.setRenderTarget(this.composer.renderTarget1);
    let done;
    try { done = renderer.compileAsync(root, this.camera, into); } finally { renderer.setRenderTarget(was); }
    return done;
  }

  /** Dust in the air: catches the light and gives the interiors depth. */
  _buildMotes() {
    const N = this.tier === 'high' ? 260 : 120, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 22; pos[i * 3 + 1] = (Math.random() - 0.5) * 4.2; pos[i * 3 + 2] = (Math.random() - 0.5) * 14 + 2; seed[i] = Math.random(); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(1, 0.86, 0.66) }, uScale: { value: 1 } },
      vertexShader: [
        'attribute float aSeed; uniform float uTime, uScale; varying float vA;',
        'void main() {',
        '  vec3 p = position;',
        '  float t = uTime * (0.05 + aSeed * 0.07);',
        '  p.x += sin(t * 2.1 + aSeed * 40.0) * 0.6; p.y += sin(t * 1.3 + aSeed * 17.0) * 0.5; p.z += cos(t * 1.7 + aSeed * 9.0) * 0.6;',
        '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
        '  gl_Position = projectionMatrix * mv;',
        '  gl_PointSize = (2.0 + aSeed * 5.0) * uScale / max(1.0, -mv.z) * 6.0;',
        '  vA = (0.4 + 0.6 * (0.5 + 0.5 * sin(t * 9.0 + aSeed * 100.0))) * smoothstep(1.0, 4.0, -mv.z);',
        '}',
      ].join('\n'),
      fragmentShader: [
        'precision highp float; uniform vec3 uColor; uniform float uAlpha; varying float vA;',
        'void main() { float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(uColor * a * vA * uAlpha, 1.0); }',
      ].join('\n'),
    });
    this.motes = new THREE.Points(geo, mat);
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }

  _buildComposer() {
    const { renderer } = this;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: this.tier === 'high' ? 4 : 2 });
    const composer = this.composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(this.scene, this.camera));
    if (this.tier === 'high') {
      // contact shadows in every corner, then a real lens
      this.depthPass = new DepthPass(this.scene, this.camera, size.x, size.y);
      composer.addPass(this.depthPass);
      this.ao = new GTAOPass(this.scene, this.camera, size.x, size.y, { depthTexture: this.depthPass.depthTexture });
      this.ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.3, thickness: 1.0, scale: 1.2, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
      this.ao.blendIntensity = 0.85;
      composer.addPass(this.ao);
      this.lens = new ShaderPass(LensShader);
      this.lens.uniforms.tDepth.value = this.depthPass.depthTexture;
      composer.addPass(this.lens);
    }
    // an object picked up for a closer look is drawn over a dimmed frame
    this.dim = new ShaderPass(DimShader);
    this.dim.enabled = false;
    composer.addPass(this.dim);
    this.inspectPass = new RenderPass(this.inspector.scene, this.inspector.camera);
    this.inspectPass.clear = false; this.inspectPass.clearDepth = true; this.inspectPass.enabled = false;
    composer.addPass(this.inspectPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.42, 0.75, 1.0);
    composer.addPass(this.bloom);
    composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    composer.addPass(this.grade);
  }

  _bind() {
    this._onResize = () => this.resize();
    addEventListener('resize', this._onResize);
    addEventListener('pointermove', (e) => {
      this.rig.pointer.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
      this.pointerNdc.copy(this.rig.pointer);
      this._pointerMoved = true;
    }, { passive: true });
    this.canvas.addEventListener('click', () => { if (this.hovered) this.onProject?.(this.hovered); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.clock.reset(); });
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.rig.setSize(w, h);
    this.composer?.setPixelRatio(this.dpr);
    this.composer?.setSize(w, h);
    if (this.grade) this.grade.uniforms.uAspect.value = w / h;
  }

  /** Call after adding objects: keeps see-through things out of the depth the lens and the AO read. */
  refreshLayers() { sortLayers(this.scene); }

  /** Story time requested by the scroll (0 … 9). */
  setTarget(t) { this.rig.target = t; }
  jump(t) { this.rig.jump(t); }
  setDirection(dir) { this.rig.dir = dir === 'rtl' ? -1 : 1; }
  setBars(v) { this.barsTarget = v; }
  setFade(v) { this.fadeTarget = v; }

  _applyDay(t, time, force) {
    const d = sampleDay(t, this.day);
    const { scene } = this;
    this.sky.update(d, time);

    // fog takes the horizon colour, so distance dissolves into the sky
    this.fogColor.copy(d.hor).lerp(d.zen, 0.25).multiplyScalar(0.9 - d.night * 0.25);
    scene.fog.color.copy(this.fogColor);
    scene.fog.density = d.fog;

    const focus = this.rig.focus;
    this.sun.color.copy(d.sun);
    this.sun.intensity = d.sunI;
    this.sun.castShadow = d.sunI > 0.05;
    const sf = this.shadowFocus || focus; // games can pin the shadow volume to what matters
    this.sun.target.position.copy(sf);
    this.sun.position.copy(sf).addScaledVector(d.dir.y > 0.02 ? d.dir : new THREE.Vector3(d.dir.x, 0.02, d.dir.z).normalize(), 260);
    this.moon.intensity = d.night * 0.5;
    // no camera-side fill on the glass towers during the ascent: it would mirror straight back into the lens
    const glassShot = THREE.MathUtils.smoothstep(t, 5.9, 6.05) * (1 - THREE.MathUtils.smoothstep(t, 6.98, 7.12));
    this.fill.intensity = d.fill * 0.6 * (1 - glassShot);
    this.fill.target.position.copy(focus);
    this.fill.position.copy(focus).add(this._fillDir || (this._fillDir = new THREE.Vector3(0.32, 0.42, 1).normalize().multiplyScalar(120)));

    // sky light, pulled halfway to neutral: interiors should not turn the colour of the sky
    this.hemi.color.copy(d.zen).lerp(d.hor, 0.55).lerp(this._white || (this._white = new THREE.Color(0.92, 0.86, 0.78)), 0.7 * (1 - d.night));
    this.hemi.intensity = d.amb * 0.56;
    scene.environmentIntensity = 0.5 + 0.4 * (1 - d.night);
    this.renderer.toneMappingExposure = d.exp;

    // interior practicals: gentle by day, carrying the scene at night
    const k = 0.62 + 0.55 * d.night;
    for (const key in this.lamps) this.lamps[key].intensity = this.lamps[key].userData.base * k;
    this.lamps.roof.intensity = 34 * THREE.MathUtils.smoothstep(d.night, 0.2, 0.75);
    const sign = THREE.MathUtils.smoothstep(d.night, 0.2, 0.8);
    this.floors.roof.signMat.emissiveIntensity = 0.03 + sign * 0.1;
    this.floors.roof.halo.material.opacity = sign * 0.85;
    this.floors.roof.wordMat.emissiveIntensity = sign * 0.9;
    this.floors.roof.festoon.color.setRGB(3.4 * sign + 0.25, 2.5 * sign + 0.2, 1.2 * sign + 0.12);

    // top light: follows the storey in shot
    const zone = this.tour ? this.tour.zoneAt(t) : null;
    const indoor = zone && zone.mode === 'look' && zone.id !== 'terrace';
    const dTarget = indoor && t > 1.12 && t < 5.98 ? (zone.id === 'b2' ? 0.75 : zone.id === 'gallery' ? 0.8 : 1.35) : 0;
    this.down.intensity += (dTarget - this.down.intensity) * 0.08;
    this.down.castShadow = this.down.intensity > 0.02;
    if (indoor) {
      const clear = zone.id === 'lobby' ? 4.6 : 3.7;
      this.down.target.position.set(0, zone.y, 0);
      this.down.position.copy(this.down.target.position).addScaledVector(this._downDir, clear / this._downDir.y);
      this._downTick = (this._downTick || 0) + 1;
      if (zone !== this._downZone || this._downTick % 24 === 0) { this._downZone = zone; this.down.shadow.needsUpdate = true; }
    }

    this.floors.cull(t);
    // dust is thickest in the basement work lights and the low morning sun of the lobby
    const mu = this.motes.material.uniforms;
    const indoors = THREE.MathUtils.smoothstep(t, 1.12, 1.4) * (1 - THREE.MathUtils.smoothstep(t, 5.9, 6.1));
    mu.uAlpha.value = indoors * (t < 2.05 ? 0.5 : t < 3.05 ? 0.42 : t < 5.05 ? 0.2 : 0.3) * (this.gameActive ? 0 : 1);
    mu.uTime.value = time;
    mu.uScale.value = (this.renderer.getPixelRatio() * innerHeight) / 900;
    this.motes.visible = mu.uAlpha.value > 0.005;
    this.motes.position.y += (this.rig.focus.y - 0.2 - this.motes.position.y) * 0.08;
    this.towers.update(d, t, time);
    this.city.animate(time, this.gameActive);
    this.city.update(d, this.fogColor);
    this.plaza.update(d);
    this.env.update(force ? t + 99 : t, performance.now(), scene, d);
  }

  _raycast(t) {
    if (!this._pointerMoved) return;
    this._pointerMoved = false;
    let hit = null;
    if (t > 5.05 && t < 5.95 && !this.blocked && this.tour.blend < 0.01) {
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const res = this.raycaster.intersectObjects(this.floors.interactive, false);
      if (res.length) hit = res[0].object.userData.project;
    }
    if (hit !== this.hovered) { this.hovered = hit; this.onHover?.(hit); }
  }

  start() {
    if (this.running) return;
    this.running = true;
    const frame = () => {
      if (!this.running) return;
      requestAnimationFrame(frame);
      if (document.hidden) return;
      this.render();
    };
    requestAnimationFrame(frame);
  }

  render(fixedDt) {
    this.clock.update();
    const dt = fixedDt ?? Math.min(this.clock.getDelta(), 0.1);
    this.lastDt = dt;
    this.time += dt;
    const s = this.rig.update(dt, this.time);
    const t = this.rig.t;
    this._applyDay(t, this.time);
    this._raycast(t);

    // sky dome rides with the camera
    this.sky.mesh.position.copy(this.camera.position);
    this.sky.mesh.scale.setScalar(4500);

    // grade
    const u = this.grade.uniforms;
    u.uTime.value = this.time;
    u.uBars.value += ((this.barsTarget ?? 0) - u.uBars.value) * (1 - Math.exp(-dt * 4));
    u.uFade.value += ((this.fadeTarget ?? 1) - u.uFade.value) * (1 - Math.exp(-dt * 3));
    this.bloom.strength = 0.3 + this.day.night * 0.24;

    // inside a storey the cut-away front closes: glazing above ground, the fourth pile wall below it
    const cam = this.camera;
    this.towers.front.visible = this.tour.blend > 0 && cam.position.z < TOWER.halfD - 0.25 && cam.position.y < LV.l4;
    this.plaza.canopy.visible = this.towers.front.visible;
    this.plaza.group.visible = cam.position.y > 0.3; // from below ground the forecourt would be seen from underneath

    const w = innerWidth, h = innerHeight;
    const ie = this.inspector.update(dt, w, h, this.rig.dir, this.rig.reduced);
    this.dim.enabled = this.inspectPass.enabled = ie > 0;
    this.dim.uniforms.uDim.value = ie;
    if (this.lens) {
      const L = this.lens.uniforms, buf = this.renderer.getDrawingBufferSize(this._buf || (this._buf = new THREE.Vector2()));
      L.uNear.value = cam.near; L.uFar.value = cam.far;
      L.uFocus.value = this.rig.focusDist; L.uRange.value = this.rig.focusRange;
      L.uMax.value = 7.5 * buf.y / 900;
      L.uTexel.value.set(1 / buf.x, 1 / buf.y);
      L.uAll.value = ie * 0.85;
    }
    this.tour.place(cam, w, h, this.rig.dir, this.textShown, this.band);

    this.composer.render(dt);
    this._adapt(dt);
    return s;
  }

  // keeps the film at speed on slower GPUs by trimming resolution, never the content
  _adapt(dt) {
    this._acc = (this._acc || 0) + dt; this._frames = (this._frames || 0) + 1;
    if (this._acc < 2.5) return;
    const fps = this._frames / this._acc;
    this._acc = 0; this._frames = 0;
    if (fps < 40 && this.dpr > 0.8) { this.dpr = Math.max(0.8, this.dpr - 0.2); this.resize(); }
    else if (fps > 57 && this.dpr < Math.min(devicePixelRatio || 1, this.maxDpr)) { this.dpr = Math.min(Math.min(devicePixelRatio || 1, this.maxDpr), this.dpr + 0.1); this.resize(); }
  }
}
