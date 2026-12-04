import * as THREE from 'three';
import { SITE } from '../gl/city.js';

// GAME 03 · TOWER CRANE
// Lift three loads from the yard and set them on the marked positions of the top slab.
// The hook swings like a real one: smooth hands place better than fast ones.

const R_MIN = 6, R_MAX = 55, SLING = 1.6;

export function createCrane(ctx) {
  const { app, M, stage, t, setStats, hint, finish } = ctx;
  const site = app.city.site, st = site.st, g = site.g;
  const { top, mx, H, bw, bd } = SITE;
  const world = new THREE.Vector3(SITE.x, 0, SITE.z);
  const game = new THREE.Group();
  game.name = 'game-crane';
  g.add(game);

  const inside = (x, z, pad = 0) => Math.abs(x) < bw / 2 + pad && Math.abs(z) < bd / 2 + pad;
  const support = (x, z) => (inside(x, z) ? top : 0.04);

  // --- loads waiting in the yard, and where each belongs on the slab
  const mats = {
    slab: new THREE.MeshStandardMaterial({ color: 0xc9c5bc, roughness: 0.9, emissive: 0xe2cf96, emissiveIntensity: 0 }),
    rebar: new THREE.MeshStandardMaterial({ color: 0x9a5a3a, roughness: 0.7, metalness: 0.4, emissive: 0xe2cf96, emissiveIntensity: 0 }),
    beam: new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.5, metalness: 0.7, emissive: 0xe2cf96, emissiveIntensity: 0 }),
    sling: new THREE.MeshStandardMaterial({ color: 0xe0a80f, roughness: 0.6 }),
  };
  const defs = [
    { id: 'slab', size: [5.2, 0.3, 2.3], at: [mx + 30, 14], to: [-8.5, -5.5] },
    { id: 'rebar', size: [6.4, 0.46, 0.9], at: [mx + 37, -9], to: [5.5, 5.5] },
    { id: 'beam', size: [7.0, 0.62, 0.5], at: [mx + 24, -21], to: [-2.0, 0.5] },
  ];
  const loads = defs.map((d) => {
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(...d.size), mats[d.id]);
    body.castShadow = true; body.receiveShadow = true;
    grp.add(body);
    if (d.id === 'rebar') for (const x of [-2.2, 0, 2.2]) { const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, d.size[1] + 0.04, d.size[2] + 0.04), mats.beam); tie.position.x = x; grp.add(tie); }
    // slings, shown only while the load hangs
    const slings = new THREE.Group();
    const half = d.size[0] * 0.36, len = Math.hypot(half, SLING);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 5), mats.sling);
      leg.position.set((s * half) / 2, d.size[1] / 2 + SLING / 2, 0);
      leg.rotation.z = s * Math.atan2(half, SLING);
      slings.add(leg);
    }
    slings.visible = false;
    grp.add(slings);
    grp.position.set(d.at[0], d.size[1] / 2 + 0.3, d.at[1]);
    grp.rotation.y = 0.2 - Math.random() * 0.4;
    // timber bearers under each load
    for (const x of [-d.size[0] * 0.3, d.size[0] * 0.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, d.size[2] + 0.4), M.oakDark); b.position.set(d.at[0] + x, 0.17, d.at[1]); game.add(b); }
    game.add(grp);
    return { ...d, grp, slings, h: d.size[1], state: 'yard', err: 0 };
  });

  // --- markers
  const goldLine = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 0.8), transparent: true, opacity: 0.95, depthWrite: false });
  const frame = (w, d) => {
    const f = new THREE.Group();
    for (const [x, z, sx, sz] of [[0, d / 2, w, 0.14], [0, -d / 2, w, 0.14], [w / 2, 0, 0.14, d], [-w / 2, 0, 0.14, d]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.04, sz), goldLine); m.position.set(x, 0, z); f.add(m); }
    for (const [x, z, sx, sz] of [[0, 0, 0.9, 0.08], [0, 0, 0.08, 0.9]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.04, sz), goldLine); m.position.set(x, 0, z); f.add(m); }
    return f;
  };
  const target = new THREE.Group(); game.add(target);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xe2cf96, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  game.add(beacon);
  // plumb mark: where the hook is over the ground – the operator's best friend
  const plumb = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 28), new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.55, depthWrite: false }));
  plumb.rotation.x = -Math.PI / 2;
  const plumbDot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), goldLine);
  plumbDot.rotation.x = -Math.PI / 2;
  game.add(plumb, plumbDot);

  // --- interface: touch pad + legend
  stage.innerHTML = `
    <div class="g-pad" dir="ltr">
      <div class="g-pad__grp"><small>${t('g.crane.slew')}</small><div><button type="button" data-a="slew" data-d="1" aria-label="${t('g.crane.slew')} ⟲">⟲<kbd>A</kbd></button><button type="button" data-a="slew" data-d="-1" aria-label="${t('g.crane.slew')} ⟳">⟳<kbd>D</kbd></button></div></div>
      <div class="g-pad__grp"><small>${t('g.crane.trolley')}</small><div><button type="button" data-a="trolley" data-d="-1" aria-label="${t('g.crane.trolley')} −">⇤<kbd>S</kbd></button><button type="button" data-a="trolley" data-d="1" aria-label="${t('g.crane.trolley')} +">⇥<kbd>W</kbd></button></div></div>
      <div class="g-pad__grp"><small>${t('g.crane.hoist')}</small><div><button type="button" data-a="hoist" data-d="1" aria-label="${t('g.crane.hoist')} ↓">↓<kbd>Q</kbd></button><button type="button" data-a="hoist" data-d="-1" aria-label="${t('g.crane.hoist')} ↑">↑<kbd>E</kbd></button></div></div>
      <button type="button" class="g-pad__grab btn btn--gold" data-a="grab"><span>${t('g.crane.grab')}</span><kbd>Space</kbd></button>
    </div>`;
  const input = { slew: 0, trolley: 0, hoist: 0 };
  const vel = { slew: 0, trolley: 0, hoist: 0 };
  const pad = stage.querySelector('.g-pad');
  const grabBtn = pad.querySelector('.g-pad__grab span');
  const press = (e) => { const b = e.target.closest('button[data-a]'); if (!b) return; e.preventDefault(); if (b.dataset.a === 'grab') { act(); return; } b.setPointerCapture?.(e.pointerId); input[b.dataset.a] = Number(b.dataset.d); b.classList.add('is-on'); };
  const release = (e) => { const b = e.target.closest('button[data-a]'); if (!b || b.dataset.a === 'grab') return; input[b.dataset.a] = 0; b.classList.remove('is-on'); };
  pad.addEventListener('pointerdown', press);
  pad.addEventListener('pointerup', release);
  pad.addEventListener('pointercancel', release);
  pad.addEventListener('lostpointercapture', release);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());

  // --- start pose: jib over the yard, hook high
  st.theta = -0.35; st.r = 34; st.L = 34; st.vx = st.vz = 0; st.init = false;
  site.pose(0.016);

  // the camera keeps the whole job in view but leans towards the hook
  const lookBase = new THREE.Vector3(22, 40, 0).add(world), camOff = new THREE.Vector3(16, 30, 112);
  const camera = { p: lookBase.clone().add(camOff), l: lookBase.clone(), f: 42 };
  const aim = lookBase.clone();
  const shadowFocus = new THREE.Vector3();
  app.shadowFocus = shadowFocus;

  let cur = 0, carrying = null, time = 0, started = false, ended = false, blocked = 0;
  const tip2 = new THREE.Vector3();

  function objective() {
    const l = loads[cur];
    if (!l) return;
    target.clear();
    const f = frame(l.size[0] + 0.8, l.size[2] + 0.8);
    target.add(f);
    target.position.set(l.to[0], top + 0.05, l.to[1]);
    hint(t(carrying ? 'g.crane.h.place' : 'g.crane.h.pick'));
    grabBtn.textContent = t(carrying ? 'g.crane.release' : 'g.crane.grab');
  }

  function act() {
    if (ended) return;
    const hook = site.hook.position;
    if (!carrying) {
      const l = loads[cur];
      const dx = hook.x - l.grp.position.x, dz = hook.z - l.grp.position.z;
      const dy = hook.y - (l.grp.position.y + l.h / 2);
      if (Math.hypot(dx, dz) < 2.4 && dy < SLING + 1.4 && dy > -0.5) {
        carrying = l; l.state = 'air'; l.slings.visible = true;
        st.L = Math.min(st.L, site.tip.y - (l.grp.position.y + l.h / 2 + SLING)); // take up the slack
        objective();
      } else hint(t('g.crane.h.closer'));
      return;
    }
    const l = carrying;
    const bottom = l.grp.position.y - l.h / 2;
    const sup = support(l.grp.position.x, l.grp.position.z);
    if (bottom - sup > 1.3) { hint(t('g.crane.h.lower')); return; }
    if (sup < 1) { // set back down in the yard: allowed, nothing scored
      l.state = 'yard'; l.slings.visible = false; l.grp.position.y = sup + l.h / 2 + 0.26; carrying = null; objective(); return;
    }
    l.err = Math.hypot(l.grp.position.x - l.to[0], l.grp.position.z - l.to[1]);
    l.state = 'placed'; l.slings.visible = false; l.grp.position.y = top + l.h / 2 + 0.02;
    carrying = null;
    const good = l.err < 1.2;
    hint(`${t('g.err')} ${l.err.toFixed(2)} m`, good);
    cur++;
    if (cur >= loads.length) {
      ended = true;
      const precision = loads.reduce((a, q) => a + Math.max(0, 1 - q.err / 4.5), 0) / loads.length;
      const pace = THREE.MathUtils.clamp(1 - (time - 110) / 170, 0, 1);
      setTimeout(() => finish({ score: 100 * (0.78 * precision + 0.22 * pace), lines: [...loads.map((q, i) => `${t('g.crane.load')} ${i + 1} — ${t('g.err')} ${q.err.toFixed(2)} m`), `${t('g.crane.s.time')} ${fmt(time)}`] }), 900);
    } else setTimeout(objective, 900);
  }

  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const KEYS = { KeyA: ['slew', 1], ArrowLeft: ['slew', 1], KeyD: ['slew', -1], ArrowRight: ['slew', -1], KeyW: ['trolley', 1], ArrowUp: ['trolley', 1], KeyS: ['trolley', -1], ArrowDown: ['trolley', -1], KeyQ: ['hoist', 1], KeyF: ['hoist', 1], PageDown: ['hoist', 1], KeyE: ['hoist', -1], KeyR: ['hoist', -1], PageUp: ['hoist', -1] };

  objective();

  return {
    camera,
    update(dt) {
      if (ended) { site.pose(dt); return; }
      // drives ramp up and down like real ones; the slew is the slowest and the one that swings the load
      vel.slew += (input.slew * 0.2 - vel.slew) * (1 - Math.exp(-dt * 1.7));
      vel.trolley += (input.trolley * 6.5 - vel.trolley) * (1 - Math.exp(-dt * 2.6));
      vel.hoist += (input.hoist * 10 - vel.hoist) * (1 - Math.exp(-dt * 3.5));
      if (input.slew || input.trolley || input.hoist) started = true;
      if (started) time += dt;

      const hang = carrying ? SLING + carrying.h + 0.05 : 0.6;
      const bottomY = site.tip.y - st.L - hang;

      // a hanging load may not be dragged sideways into the building
      const nt = st.theta + vel.slew * dt, nr = THREE.MathUtils.clamp(st.r + vel.trolley * dt, R_MIN, R_MAX);
      const reach = carrying ? carrying.size[0] / 2 : 1;
      const low = bottomY < top + 0.3, wasIn = inside(site.tip.x, site.tip.z, reach);
      const enters = (th, rr) => low && !wasIn && inside(mx + rr * Math.cos(th), -rr * Math.sin(th), reach);
      if (!enters(nt, nr)) { st.theta = nt; st.r = nr; }
      else if (!enters(nt, st.r)) { st.theta = nt; vel.trolley = 0; }   // slide along the façade
      else if (!enters(st.theta, nr)) { st.r = nr; vel.slew = 0; }
      else {
        vel.slew = vel.trolley = 0;
        if (blocked <= 0) { hint(t('g.crane.h.raise')); blocked = 1.6; }
      }
      blocked -= dt;

      const sup = support(st.hx, st.hz);
      st.L = THREE.MathUtils.clamp(st.L + vel.hoist * dt, 5, site.tip.y - hang - sup - 0.03);
      site.pose(dt);

      const hook = site.hook.position;
      if (carrying) {
        carrying.grp.position.set(hook.x, hook.y - SLING - carrying.h / 2, hook.z);
        carrying.grp.rotation.y = st.theta;
      }
      // guides
      plumb.position.set(st.hx, sup + 0.07, st.hz); plumbDot.position.set(st.hx, sup + 0.08, st.hz);
      const l = loads[cur];
      if (l) {
        const bx = carrying ? l.to[0] : l.grp.position.x, bz = carrying ? l.to[1] : l.grp.position.z;
        beacon.position.set(bx, (carrying ? top : 0) + 30, bz);
        beacon.material.opacity = 0.11 + 0.07 * Math.sin(performance.now() * 0.004);
        target.visible = true;
      } else { beacon.visible = false; target.visible = false; }

      // camera leans towards the hook; shadows follow it
      shadowFocus.copy(hook).add(world);
      aim.lerp(tip2.copy(lookBase).lerp(shadowFocus, 0.62), 1 - Math.exp(-dt * 1.6));
      camera.l.copy(aim);
      camera.p.copy(aim).add(camOff);
      // the load to fetch glows until it is on the hook
      for (const q of loads) q.grp.children[0].material.emissiveIntensity = q === loads[cur] && !carrying ? 0.35 + 0.3 * Math.sin(performance.now() * 0.006) : 0;

      const radius = Math.hypot(st.hx - mx, st.hz);
      setStats([
        [t('g.crane.s.load'), `${Math.min(cur + 1, loads.length)} / ${loads.length}`],
        [t('g.crane.s.radius'), `${radius.toFixed(1)} m`],
        [t('g.crane.s.height'), `${(hook.y - (carrying ? SLING + carrying.h : 0)).toFixed(1)} m`],
        [t('g.crane.s.time'), fmt(time)],
      ]);
    },
    key(code, down) {
      if (code === 'Space' || code === 'Enter') { if (down) act(); return; }
      const m = KEYS[code];
      if (!m) return;
      if (down) input[m[0]] = m[1]; else if (input[m[0]] === m[1]) input[m[0]] = 0;
    },
    dispose() {
      app.shadowFocus = null;
      stage.innerHTML = '';
      g.remove(game);
      game.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      Object.values(mats).forEach((m) => m.dispose());
      st.init = false;
    },
  };
}
