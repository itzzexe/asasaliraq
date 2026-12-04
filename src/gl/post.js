import * as THREE from 'three';
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Depth of the opaque scene, rendered once per frame and shared by the ambient-occlusion and the
 * depth-of-field passes. Glass, glows and other see-through things live on layer 1 and are left out.
 */
export class DepthPass extends Pass {
  constructor(scene, camera, w, h) {
    super();
    this.scene = scene; this.camera = camera;
    this.needsSwap = false;
    this.target = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.material = new THREE.MeshBasicMaterial({ colorWrite: false });
  }

  get depthTexture() { return this.target.depthTexture; }

  setSize(w, h) { this.target.setSize(w, h); }

  render(renderer) {
    const { scene, camera } = this, shadows = renderer.shadowMap.autoUpdate, auto = renderer.autoClear;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    camera.layers.set(0);
    scene.overrideMaterial = this.material;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.enable(1);
    renderer.autoClear = auto;
    renderer.shadowMap.autoUpdate = shadows;
  }

  dispose() { this.target.dispose(); this.material.dispose(); }
}

/** Sends everything that must not occlude (transparent, additive, un-written depth) to layer 1. */
export function sortLayers(root) {
  root.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const scanned = o.userData.scanned; // real scanned objects keep their depth even where they use alpha
    if (o.isPoints || o.isLine || mats.some((m) => (m.transparent && !scanned) || m.depthWrite === false || m.colorWrite === false)) o.layers.set(1);
  });
}

/** A lens: sharp where the camera focuses, soft in front of and behind it. Also blurs the whole frame on demand. */
export const LensShader = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null },
    uNear: { value: 0.3 }, uFar: { value: 6000 }, uFocus: { value: 10 }, uRange: { value: 5 }, uAperture: { value: 1 },
    uMax: { value: 8 }, uTexel: { value: new THREE.Vector2(1 / 1600, 1 / 900) }, uAll: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse, tDepth;
    uniform float uNear, uFar, uFocus, uRange, uAperture, uMax, uAll;
    uniform vec2 uTexel;
    varying vec2 vUv;
    float coc(vec2 uv) {
      float d = textureLod(tDepth, uv, 0.0).x;
      float z = uNear * uFar / (uFar - d * (uFar - uNear));           // metres from the lens
      float c = clamp(uAperture * max(0.0, abs(z - uFocus) - uRange) / max(z, 0.5), 0.0, 1.0);
      return max(c, uAll);
    }
    void main() {
      float c = coc(vUv);
      vec4 base = texture2D(tDiffuse, vUv);
      float rad = c * uMax;
      if (rad < 0.6) { gl_FragColor = base; return; }
      vec3 acc = base.rgb; float sum = 1.0;
      // golden-angle disc; a tap only counts if it is itself out of focus enough to reach this pixel
      for (int i = 1; i <= 22; i++) {
        float fi = float(i);
        float r = sqrt(fi / 22.0) * rad, a = fi * 2.39996323;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uTexel;
        float w = smoothstep(r - 1.5, r + 0.5, coc(uv) * uMax + 0.75);
        acc += textureLod(tDiffuse, uv, 0.0).rgb * w; sum += w;
      }
      gl_FragColor = vec4(acc / sum, base.a);
    }`,
};

/** Dims and cools the frame behind an object that has been picked up. */
export const DimShader = {
  uniforms: { tDiffuse: { value: null }, uDim: { value: 0 } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform sampler2D tDiffuse; uniform float uDim; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 cool = mix(vec3(l), c.rgb, 0.55) * vec3(0.78, 0.9, 1.0);
      float v = smoothstep(1.05, 0.15, length(vUv - 0.5));
      gl_FragColor = vec4(mix(c.rgb, cool * (0.16 + 0.2 * v), uDim), c.a);
    }`,
};
