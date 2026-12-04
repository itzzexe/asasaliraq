import * as THREE from 'three';
import { BRAND } from './layout.js';

/**
 * Shared material library. PBR sets are real scanned surfaces (Poly Haven, CC0).
 * Geometry carries metre-scaled UVs, so every material can be shared freely.
 */
export function createMaterials(manager, renderer) {
  const loader = new THREE.TextureLoader(manager);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const tex = (path, srgb) => {
    const t = loader.load(path);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const pbr = (name, o = {}) => {
    const arm = tex(`/textures/${name}/arm.webp`, false);
    return new THREE.MeshStandardMaterial({
      map: tex(`/textures/${name}/diff.webp`, true),
      normalMap: tex(`/textures/${name}/nor.webp`, false),
      aoMap: arm,
      roughnessMap: arm,
      metalnessMap: o.metal ? arm : null,
      metalness: o.metal ? 1 : 0,
      roughness: o.roughness ?? 1,
      color: o.color ?? 0xffffff,
      normalScale: new THREE.Vector2(o.normal ?? 1, o.normal ?? 1),
      envMapIntensity: o.env ?? 1,
      side: o.side ?? THREE.FrontSide,
    });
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
    sand: pbr('gravelly_sand', { color: 0x8f8573 }),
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
