import * as THREE from 'three';
import { lerp, rad } from './geo.js';

// A full day compressed into the scroll: pre-dawn at the foundation, night at the summit.
// t is the story coordinate (chapter index + fraction).
const KEYS = [
  { t: 0.0, el: -7, az: -24, sun: '#ff9a5c', sunI: 0.0, zen: '#050b18', hor: '#26355c', glow: '#c9805e', night: 0.95, amb: 0.42, fog: 0.00115, exp: 1.1, fill: 0.0 },
  { t: 0.9, el: -6, az: -34, sun: '#ff9a5c', sunI: 0.0, zen: '#060d1c', hor: '#2c3a62', glow: '#d08860', night: 0.92, amb: 0.42, fog: 0.00115, exp: 1.08, fill: 0.0 },
  { t: 1.6, el: -4, az: -44, sun: '#ff9a5c', sunI: 0.0, zen: '#0a1730', hor: '#3c3f66', glow: '#b0665a', night: 0.8, amb: 0.4, fog: 0.0012, exp: 1.05, fill: 0.2 },
  { t: 2.45, el: 9, az: -46, sun: '#ffb37a', sunI: 3.2, zen: '#2b4f86', hor: '#f0b891', glow: '#ffcf9a', night: 0.18, amb: 0.7, fog: 0.0012, exp: 0.98, fill: 0.95 },
  { t: 3.5, el: 30, az: -30, sun: '#fff0dc', sunI: 4.0, zen: '#2f6fbe', hor: '#bcd6ee', glow: '#fff4dd', night: 0.0, amb: 0.95, fog: 0.0009, exp: 0.95, fill: 1.2 },
  { t: 4.5, el: 52, az: 6, sun: '#ffffff', sunI: 4.4, zen: '#2a69c0', hor: '#b5d2ef', glow: '#ffffff', night: 0.0, amb: 1.0, fog: 0.0008, exp: 0.94, fill: 1.25 },
  { t: 5.5, el: 17, az: 34, sun: '#ffc98a', sunI: 3.8, zen: '#33609f', hor: '#f3c58e', glow: '#ffd9a0', night: 0.05, amb: 0.8, fog: 0.001, exp: 0.98, fill: 0.7 },
  { t: 6.55, el: 3.5, az: 44, sun: '#ff8a4a', sunI: 3.0, zen: '#27386e', hor: '#f08a55', glow: '#ffb070', night: 0.35, amb: 0.6, fog: 0.0011, exp: 1.0, fill: 0.3 },
  { t: 7.45, el: -4.5, az: 22, sun: '#ff7a4a', sunI: 0.0, zen: '#081430', hor: '#c8644a', glow: '#ffa25e', night: 0.8, amb: 0.46, fog: 0.001, exp: 1.06, fill: 0.5 },
  { t: 7.95, el: -9, az: 30, sun: '#ff7a4a', sunI: 0.0, zen: '#050d20', hor: '#4a3350', glow: '#7a4a5e', night: 0.95, amb: 0.4, fog: 0.001, exp: 1.08, fill: 0.0 },
  { t: 8.45, el: -16, az: 56, sun: '#ff7a4a', sunI: 0.0, zen: '#03070f', hor: '#101c36', glow: '#26305c', night: 1.0, amb: 0.36, fog: 0.0006, exp: 1.1, fill: 0.0 },
];
for (const k of KEYS) for (const c of ['sun', 'zen', 'hor', 'glow']) k[c] = new THREE.Color(k[c]);

// Real skies: one location photographed through a whole day (Poly Haven "Qwantani" pure-sky panoramas, CC0).
// hor / zen are the measured horizon and zenith colours of each photograph (linear), so the fog, the
// ambient light and the reflections agree with what is actually in the picture. gain lifts the
// display-referred photograph back into scene light.
export const SKIES = {
  night: { hor: [0.16, 0.23, 0.5], zen: [0.04, 0.06, 0.16], gain: 0.2 },
  dawn: { hor: [0.56, 0.506, 0.477], zen: [0.14, 0.19, 0.31], gain: 0.62 },
  sunrise: { hor: [0.518, 0.475, 0.428], zen: [0.127, 0.204, 0.347], gain: 1.25 },
  noon: { hor: [0.415, 0.521, 0.647], zen: [0.152, 0.258, 0.452], gain: 1.55 },
  late_afternoon: { hor: [0.478, 0.519, 0.544], zen: [0.133, 0.206, 0.335], gain: 1.45 },
  sunset: { hor: [0.58, 0.554, 0.489], zen: [0.104, 0.185, 0.339], gain: 1.15 },
  dusk_2: { hor: [0.427, 0.315, 0.365], zen: [0.218, 0.248, 0.436], gain: 0.55 },
};
const TRACK = [[0, 'night'], [1.25, 'night'], [1.95, 'dawn'], [2.45, 'sunrise'], [3.5, 'noon'], [4.5, 'noon'], [5.5, 'late_afternoon'], [6.55, 'sunset'], [7.4, 'dusk_2'], [8.0, 'night'], [9.5, 'night']];
const SUN_U = 0.6; // where the sun sits in every panorama of the series (fraction of the width)
const _ca = new THREE.Color(), _cb = new THREE.Color();

export function sampleDay(t, out) {
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  let u = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t), 0, 1);
  u = u * u * (3 - 2 * u);
  for (const k of ['el', 'az', 'sunI', 'night', 'amb', 'fog', 'exp', 'fill']) out[k] = lerp(a[k], b[k], u);
  for (const k of ['sun', 'zen', 'hor', 'glow']) out[k].copy(a[k]).lerp(b[k], u);
  // which two photographs, and how far between them
  let j = 0;
  while (j < TRACK.length - 2 && t > TRACK[j + 1][0]) j++;
  let m = THREE.MathUtils.clamp((t - TRACK[j][0]) / (TRACK[j + 1][0] - TRACK[j][0]), 0, 1);
  m = m * m * (3 - 2 * m);
  const A = SKIES[TRACK[j][1]], B = SKIES[TRACK[j + 1][1]];
  out.skyA = TRACK[j][1]; out.skyB = TRACK[j + 1][1]; out.skyMix = m;
  out.gain = lerp(A.gain, B.gain, m);
  out.hor.copy(_ca.setRGB(...A.hor).multiplyScalar(A.gain)).lerp(_cb.setRGB(...B.hor).multiplyScalar(B.gain), m);
  out.zen.copy(_ca.setRGB(...A.zen).multiplyScalar(A.gain)).lerp(_cb.setRGB(...B.zen).multiplyScalar(B.gain), m);
  const el = rad(out.el), az = rad(out.az);
  // the sun travels behind the towers (−z), so interiors are back-lit through the glazing
  out.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
  return out;
}

export function createDayState() {
  return { el: 0, az: 0, sunI: 0, night: 0, amb: 1, fog: 0.001, exp: 1, fill: 1, sun: new THREE.Color(), zen: new THREE.Color(), hor: new THREE.Color(), glow: new THREE.Color(), dir: new THREE.Vector3() };
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = modelViewMatrix * vec4(position, 0.0); // rotation only: the dome follows the camera
  gl_Position = projectionMatrix * vec4(p.xyz, 1.0);
  gl_Position.z = gl_Position.w; // always at the far plane
}`;

const SKY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uGlow, uSunColor, uSunDir;
uniform float uNight, uTime, uSunVis, uMix, uGain, uTurn;
uniform sampler2D tA, tB;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 photo(sampler2D tex, vec3 d) {
  vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5 + uTurn, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
  return texture2D(tex, uv).rgb;
}

void main() {
  vec3 d = normalize(vDir);
  // never sample the blurred ground of the panorama: hold the horizon row below it
  vec3 ds = normalize(vec3(d.x, max(d.y, 0.012), d.z));
  vec3 col = mix(photo(tA, ds), photo(tB, ds), uMix) * uGain;
  col *= mix(vec3(1.0), vec3(0.5, 0.78, 1.7), uNight * 0.85); // moonlit blue, not the grey of a long exposure
  // below the horizon: fade into a dark haze so the ground plane meets the sky softly
  col = mix(col, uHorizon * 0.5, smoothstep(0.0, -0.22, d.y));

  // the photograph's sun is display-white: give it back the energy the bloom and the eye expect
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  float luma = dot(col, vec3(0.3, 0.6, 0.1));
  col += uSunColor * (pow(sd, 260.0) * 5.0 + pow(sd, 24.0) * 0.5 * smoothstep(0.5, 1.2, luma)) * uSunVis;
  col += uGlow * pow(sd, 6.0) * exp(-abs(d.y) * 6.0) * 0.22 * (0.4 + uSunVis);

  // stars
  if (uNight > 0.05 && d.y > 0.0) {
    vec3 sp = d * 420.0;
    vec3 cell = floor(sp);
    float r = hash(cell);
    float star = step(0.9972, r) * smoothstep(0.5, 0.0, length(fract(sp) - 0.5));
    float tw = 0.65 + 0.35 * sin(uTime * (1.5 + r * 4.0) + r * 60.0);
    col += vec3(0.9, 0.95, 1.0) * star * tw * 2.2 * smoothstep(0.35, 1.0, uNight) * smoothstep(0.0, 0.25, d.y);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function createSky(manager) {
  // The story opens at night and stays there for the whole first chapter: only that sky is fetched before
  // the site opens. The others follow at once (`rest`), long before the scroll can reach them.
  const loader = new THREE.TextureLoader(manager), images = new THREE.ImageLoader();
  const tex = {}, FIRST = TRACK[0][1];
  for (const id in SKIES) {
    const t = tex[id] = id === FIRST ? loader.load(`/sky/${id}.webp`) : new THREE.Texture();
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter;
  }
  const uniforms = {
    tA: { value: tex.night }, tB: { value: tex.night }, uMix: { value: 0 }, uGain: { value: 1 }, uTurn: { value: 0 },
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
    uGlow: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uNight: { value: 0 },
    uSunVis: { value: 1 },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false });
  const geo = new THREE.SphereGeometry(1, 48, 24);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.name = 'sky';

  const rest = () => Promise.all(Object.keys(SKIES).filter((id) => id !== FIRST).map((id) => new Promise((resolve) => {
    images.load(`/sky/${id}.webp`, (img) => { tex[id].image = img; tex[id].needsUpdate = true; resolve(); }, undefined, resolve);
  })));

  const update = (day, time) => {
    uniforms.uZenith.value.copy(day.zen);
    uniforms.uHorizon.value.copy(day.hor);
    uniforms.uGlow.value.copy(day.glow);
    uniforms.uSunColor.value.copy(day.sun);
    uniforms.uSunDir.value.copy(day.dir);
    uniforms.uNight.value = day.night;
    uniforms.uSunVis.value = THREE.MathUtils.smoothstep(day.el, -3.5, 1.5);
    uniforms.uTime.value = time;
    uniforms.tA.value = tex[day.skyA]; uniforms.tB.value = tex[day.skyB];
    uniforms.uMix.value = day.skyMix; uniforms.uGain.value = day.gain;
    // turn the panorama so that its sun stands where the scene's sun is
    uniforms.uTurn.value = (SUN_U - 0.5) - Math.atan2(day.dir.z, day.dir.x) / (Math.PI * 2);
  };
  return { mesh, mat, uniforms, update, rest };
}

/**
 * Image-based lighting generated from the same sky, so reflections on glass, marble and brass
 * always agree with the time of day. Re-baked only when the light has changed noticeably.
 */
export function createEnvironment(renderer, sky) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(sky.mesh.geometry, sky.mat);
  dome.frustumCulled = false;
  scene.add(dome);
  // soft boxes: stand in for interior luminaires so brass and stone get shaped highlights
  const card = (w, h, x, y, z, c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide, fog: false }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m); return m;
  };
  const cards = [card(30, 5, 0, 24, 8, '#ffe2bd', 2.2), card(8, 14, -26, 8, 10, '#ffd9a8', 1.5), card(8, 14, 26, 8, 10, '#dfeaff', 1.2)];
  // ground bounce
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 24), new THREE.MeshBasicMaterial({ color: 0x3a342c, fog: false }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -6; scene.add(ground);

  let current = null, lastT = -99, lastAt = 0;
  const update = (t, now, scn, day) => {
    if (Math.abs(t - lastT) < 0.035 || now - lastAt < 160) return;
    lastT = t; lastAt = now;
    ground.material.color.copy(day.hor).multiplyScalar(0.22 + 0.2 * (1 - day.night));
    const k = 0.55 + 0.45 * day.night; // luminaires matter more after dark
    cards.forEach((c, i) => c.material.color.set(i === 2 ? '#dfeaff' : '#ffdcae').multiplyScalar([2.2, 1.5, 1.2][i] * k));
    const rt = pmrem.fromScene(scene, 0, 0.1, 1000);
    scn.environment = rt.texture;
    if (current) current.dispose();
    current = rt;
  };
  return { update, dispose: () => { current?.dispose(); pmrem.dispose(); } };
}
