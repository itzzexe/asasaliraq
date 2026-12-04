import * as THREE from 'three';
import { BRAND, LV } from './layout.js';

// The storey where each scanned surface is mostly seen: full scans are fetched nearest the camera first.
// The structural concrete is everywhere, so it has no home and goes before the rest.
const HOME = {
  concrete_pavers: LV.g, marble_01: LV.g, excavated_soil_wall: LV.b2, rusty_metal_02: LV.b2,
  concrete_wall_004: LV.b1, concrete_floor_worn_001: LV.b1, herringbone_parquet: LV.l1, oak_veneer_01: (LV.l1 + LV.l2) / 2,
};

/**
 * Shared material library. PBR sets are real scanned surfaces (Poly Haven, CC0).
 * Geometry carries metre-scaled UVs, so every material can be shared freely.
 */
export function createMaterials(manager, renderer) {
  const loader = new THREE.TextureLoader(manager);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const setup = (t, srgb) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // an image fetched and decoded off the main thread, so that showing it never stalls a frame
  const image = (path) => { const img = new Image(); img.src = path; return img.decode().then(() => img); };

  // Everything below is fetched after the site has opened (see `sharpen`), a few files at a time.
  const jobs = [];

  /** A picture that is not needed to open the site (project photographs): empty until it arrives. */
  const tex = (path, srgb) => {
    const t = setup(new THREE.Texture(), srgb);
    jobs.push({ run: () => image(path).then((img) => { t.image = img; t.needsUpdate = true; }) });
    return t;
  };

  // Scanned surfaces come in two steps: a small preview that the loading screen waits for (a few KB),
  // then the full scan, swapped in wherever the preview is used.
  const maps = new Map();
  const surface = (name, map, srgb) => {
    const path = `/textures/${name}/${map}.webp`;
    let s = maps.get(path);
    if (!s) maps.set(path, s = { path, srgb, y: HOME[name], low: setup(loader.load(path.replace('.webp', '-s.webp')), srgb), users: [] });
    return s;
  };
  const sharpenSurface = (s, lite) => image(lite ? s.path.replace('.webp', '-m.webp') : s.path).then((img) => {
    const t = setup(new THREE.Texture(img), s.srgb);
    t.needsUpdate = true;
    for (const [m, k] of s.users) m[k] = t;
    s.low.dispose();
  });

  const pbr = (name, o = {}) => {
    const diff = surface(name, 'diff', true), nor = surface(name, 'nor', false), arm = surface(name, 'arm', false);
    const m = new THREE.MeshStandardMaterial({
      map: diff.low,
      normalMap: nor.low,
      aoMap: arm.low,
      roughnessMap: arm.low,
      metalnessMap: o.metal ? arm.low : null,
      metalness: o.metal ? 1 : 0,
      roughness: o.roughness ?? 1,
      color: o.color ?? 0xffffff,
      normalScale: new THREE.Vector2(o.normal ?? 1, o.normal ?? 1),
      envMapIntensity: o.env ?? 1,
      side: o.side ?? THREE.FrontSide,
    });
    diff.users.push([m, 'map']); nor.users.push([m, 'normalMap']); arm.users.push([m, 'aoMap'], [m, 'roughnessMap']);
    if (o.metal) arm.users.push([m, 'metalnessMap']);
    return m;
  };

  const std = (color, roughness = 0.8, metalness = 0, o = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });

  const M = {
    // --- scanned surfaces
    concrete: pbr('brushed_concrete', { color: 0xd9d6cf, env: 0.3 }),
    concreteDark: pbr('brushed_concrete', { color: 0x8f8f8c }),
    concreteFloor: pbr('concrete_floor_worn_001', { color: 0xc9c7c2, roughness: 0.75, env: 0.3 }),
    concreteWall: pbr('concrete_wall_004', { color: 0xbdbbb6 }),
    galleryFloor: pbr('concrete_floor_worn_001', { color: 0x6c6c6c, roughness: 0.55, env: 0.45 }),
    soil: pbr('excavated_soil_wall', { color: 0xb9a48a, normal: 1.4 }),
    marble: pbr('marble_01', { roughness: 0.34, env: 0.6 }),
    parquet: pbr('herringbone_parquet', { roughness: 0.85, env: 0.25, color: 0xe6d3bd }),
    rust: pbr('rusty_metal_02', { metal: true, color: 0xd8c9bd, side: THREE.DoubleSide }),
    oak: pbr('oak_veneer_01', { roughness: 0.85 }),
    oakDark: pbr('oak_veneer_01', { roughness: 0.8, color: 0x4a3b30 }),
    pavers: pbr('concrete_pavers', { color: 0xb8b4ac }),

    // --- plain materials
    plaster: std(0xe8e4dc, 0.92, 0, { envMapIntensity: 0.35 }),
    concreteSmooth: std(0xaaa7a0, 0.88, 0, { envMapIntensity: 0.3 }),
    plasterWarm: std(0xd9d2c5, 0.9),
    charcoal: std(0x15181d, 0.85),
    black: std(0x0b0c0e, 0.6),
    steel: std(0x17191c, 0.42, 0.85),
    steelLight: std(0x8d9299, 0.35, 0.9),
    brass: std(0xc8b06f, 0.26, 1.0, { envMapIntensity: 1.4 }),
    brassSoft: std(0xb6a76d, 0.45, 1.0),
    navy: std(BRAND.navy, 0.7),
    navyDeep: std(0x071a2e, 0.8),
    teal: std(0x128b86, 0.85),
    white: std(0xf4f2ed, 0.6),
    paper: std(0xf2efe6, 0.95),
    rubber: std(0x101010, 0.95),
    stone: std(0x1c2026, 0.38, 0.1, { envMapIntensity: 1.2 }),
    felt: std(0x4b5258, 1.0),
    asphalt: std(0x191b1e, 0.95),
    safetyYellow: std(0xf2b705, 0.45),
    safetyOrange: std(0xe5591a, 0.5),
    safetyWhite: std(0xf3f3ef, 0.4),
    red: std(0xb3261e, 0.6),

    glass: new THREE.MeshStandardMaterial({
      color: 0xc4e6e2, roughness: 0.03, metalness: 0.0, transparent: true, opacity: 0.13,
      envMapIntensity: 1.5, depthWrite: false, side: THREE.DoubleSide,
    }),
    acrylic: new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.1, envMapIntensity: 2, depthWrite: false,
    }),

    // --- emitters (values > 1 feed the bloom pass)
    lightWarm: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.5), toneMapped: true }),
    lightCool: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.4, 2.6) }),
    lightGold: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.5, 1.2) }),
    lightWork: new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.2, 3) }),
    lightRed: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.2, 0.1) }),
  };

  // section-cut faces: solid dark poché, like an architect's drawing
  M.poche = std(0x0d1218, 0.9);

  M.tex = tex;
  for (const s of maps.values()) jobs.push({ run: (lite) => sharpenSurface(s, lite), surface: true, y: s.y });
  /**
   * Fetches the full surfaces (those of the storey the camera `eye` is on first), then the pictures.
   * `lite` takes the 512 px surfaces instead of the full scans.
   * Call once the site can open. Resolves when all have arrived.
   */
  M.sharpen = (eye, lite = false, limit = 3) => {
    const pick = () => {
      let best = -1, bestD = Infinity;
      for (let i = 0; i < jobs.length; i++) {
        const j = jobs[i];
        const d = !j.surface ? 1e6 + i : j.y === undefined ? -1 : Math.abs(j.y - (eye ? eye.position.y : 0));
        if (d < bestD) { bestD = d; best = i; }
      }
      return best < 0 ? null : jobs.splice(best, 1)[0];
    };
    const run = () => { const job = pick(); return job ? job.run(lite).catch((e) => console.warn('[asas] picture failed to load', e)).then(run) : null; };
    return Promise.all(Array.from({ length: limit }, run));
  };
  M.std = std;
  M.aniso = aniso;
  return M;
}

/** Soft blob used as a fake contact shadow under furniture. */
export function createContactShadowMaterial() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(0,0,0,0.62)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.25)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
