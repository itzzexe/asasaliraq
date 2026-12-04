import * as THREE from 'three';
import { TOWER } from '../gl/layout.js';
import { ribbonWall, sheetPileProfile, mk, boxOn } from '../gl/geo.js';
import { labelTexture } from '../gl/drawings.js';

// GAME 01 · PILE DRIVER
// Drive three sheet piles to the design toe level. Each strike sinks the pile by an amount set by
// the power you catch on the gauge; the ground gets stiffer with depth and a pile cannot be pulled back.

const D = TOWER.halfD;
const N = 3, X0 = 16.6, PITCH = 1.24, LEN = 10.6, START = -1.0, TARGET = -8.5, TOL = 0.2;

export function createPile(ctx) {
  const { app, M, stage, t, setStats, hint, finish } = ctx;
  const scene = app.scene;
  const g = new THREE.Group();
  g.name = 'game-pile';
  scene.add(g);
  const cx = X0 + ((N - 1) * PITCH) / 2;

  // --- piles
  const geo = ribbonWall(sheetPileProfile(-PITCH / 2, PITCH / 2, 0, 'x', 0.42, PITCH), 0, LEN, 2);
  const piles = [];
  for (let i = 0; i < N; i++) {
    const mesh = mk(geo, M.rust, X0 + i * PITCH, i === 0 ? START : 2.2, D + 0.3, { parent: g });
    piles.push({ mesh, toe: START, strikes: 0, done: false, err: 0 });
  }

  // --- design level, drawn the way a section shows it
  const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.0, 0.9) });
  boxOn(N * PITCH + 3.2, 0.035, 0.035, gold, cx, TARGET, D + 0.82, { parent: g, cast: false, receive: false });
  const band = mk(new THREE.PlaneGeometry(N * PITCH + 3.2, TOL * 2), new THREE.MeshBasicMaterial({ color: 0xe2cf96, transparent: true, opacity: 0.16, depthWrite: false }), cx, TARGET, D + 0.8, { parent: g, cast: false, receive: false });
  const label = mk(new THREE.PlaneGeometry(2.9, 0.6), new THREE.MeshBasicMaterial({ map: labelTexture('−8.50', 'DESIGN TOE LEVEL'), transparent: true, depthWrite: false, fog: false, toneMapped: false }), cx + (N * PITCH) / 2 + 3.3, TARGET + 0.36, D + 0.84, { parent: g, cast: false, receive: false });
  label.renderOrder = 7;
  // depth staff
  for (let y = 0; y >= -11; y -= 1) boxOn(y % 5 === 0 ? 0.5 : 0.26, 0.02, 0.02, gold, X0 - PITCH / 2 - 0.9, y, D + 0.82, { parent: g, cast: false, receive: false });

  // --- hammer rig riding on the pile head
  const rig = new THREE.Group();
  g.add(rig);
  boxOn(1.5, 0.3, 0.9, M.steel, 0, 0, 0.2, { parent: rig });
  const ram = boxOn(0.86, 1.6, 0.78, M.safetyYellow, 0, 0.3, 0.2, { parent: rig });
  for (const sx of [-1, 1]) boxOn(0.09, 4.2, 0.09, M.steel, sx * 0.6, 0.3, 0.2, { parent: rig, cast: false });
  boxOn(1.3, 0.14, 0.3, M.steel, 0, 4.5, 0.2, { parent: rig, cast: false });
  boxOn(0.035, 60, 0.035, M.steel, 0, 4.6, 0.2, { parent: rig, cast: false });
  const stripe = boxOn(0.88, 0.16, 0.8, M.black, 0, 0.9, 0.2, { parent: rig, cast: false });

  // --- lighting for the night shift
  const key = new THREE.PointLight(0xffd9a8, 520, 60, 2); key.position.set(cx - 5, 5, 18);
  const low = new THREE.PointLight(0xffc98c, 260, 44, 2); low.position.set(cx + 4, -6, 17);
  g.add(key, low);

  // --- dust
  const PN = 70, ppos = new Float32Array(PN * 3), pvel = new Float32Array(PN * 3), plife = new Float32Array(PN);
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const pmat = new THREE.PointsMaterial({ color: 0xcbb393, size: 0.42, sizeAttenuation: true, transparent: true, opacity: 0.0, depthWrite: false });
  const dust = new THREE.Points(pgeo, pmat);
  dust.frustumCulled = false;
  g.add(dust);
  let pnext = 0, dustGlow = 0;
  const puff = (x, power) => {
    for (let k = 0; k < 16 + power * 20; k++) {
      const i = pnext++ % PN;
      ppos[i * 3] = x + (Math.random() - 0.5) * 1.4; ppos[i * 3 + 1] = 0.05; ppos[i * 3 + 2] = D + 0.5 + Math.random() * 0.8;
      pvel[i * 3] = (Math.random() - 0.5) * 3.2; pvel[i * 3 + 1] = 1 + Math.random() * 3.4 * (0.4 + power); pvel[i * 3 + 2] = Math.random() * 1.6;
      plife[i] = 1;
    }
    dustGlow = 0.6;
  };

  // --- interface: power gauge + strike
  stage.innerHTML = `
    <div class="g-meter" aria-hidden="true"><i class="g-meter__fill"></i><span class="g-meter__zone"></span></div>
    <button class="btn btn--gold g-strike" type="button"><span>${t('g.pile.strike')}</span><kbd>Space</kbd></button>`;
  const fill = stage.querySelector('.g-meter__fill'), zone = stage.querySelector('.g-meter__zone');
  const strikeBtn = stage.querySelector('.g-strike');

  const camera = { p: new THREE.Vector3(cx + 1.2, -2.6, 34), l: new THREE.Vector3(cx + 0.9, 0.1, D), f: 44 };
  const baseLY = camera.l.y;

  let cur = 0, phase = 'aim', clock = 0, power = 0, meter = 0, from = 0, to = 0, shake = 0, wait = 0, ended = false;
  const resistance = (toe) => 1 - 0.5 * THREE.MathUtils.clamp((START - toe) / (START - TARGET), 0, 1);
  const sink = (p, toe) => (0.2 + 2.15 * Math.pow(p, 1.15)) * resistance(toe);

  function strike() {
    if (phase !== 'aim' || ended) return;
    power = meter; phase = 'drop'; clock = 0;
  }
  const onDown = (e) => { if (e.target.closest('.game__top, .game__result')) return; e.preventDefault(); strike(); };
  strikeBtn.addEventListener('click', (e) => { e.stopPropagation(); strike(); });
  stage.addEventListener('pointerdown', onDown);

  function refresh() {
    const p = piles[cur];
    const rem = p.toe - TARGET;
    setStats([
      [t('g.pile.s.pile'), `${cur + 1} / ${N}`],
      [t('g.pile.s.toe'), (p.toe < 0 ? '−' : '+') + Math.abs(p.toe).toFixed(2)],
      [t('g.pile.s.left'), `${rem >= 0 ? '' : '−'}${Math.abs(rem).toFixed(2)} m`],
      [t('g.pile.s.strikes'), String(p.strikes).padStart(2, '0')],
    ]);
    // show on the gauge which power would land exactly on the line (as a hint band, generous)
    let best = 1;
    for (let k = 0; k <= 40; k++) { const q = k / 40; if (sink(q, p.toe) >= rem) { best = q; break; } }
    zone.style.bottom = `${Math.max(0, best * 100 - 5)}%`;
    zone.style.opacity = rem < sink(1, p.toe) ? 1 : 0;
  }

  function endPile(ok) {
    const p = piles[cur];
    p.done = true; p.err = Math.abs(p.toe - TARGET);
    const acc = ok ? 1 - (p.err / TOL) * 0.45 : Math.max(0, 0.45 - (p.err - TOL) * 0.5);
    const eff = THREE.MathUtils.clamp(1 - (p.strikes - 5) / 7, 0, 1);
    p.score = 100 * (0.8 * acc + 0.2 * eff);
    p.ok = ok;
    hint(ok ? t('g.pile.ok') : t('g.pile.over'), ok);
    phase = 'next'; wait = 1.15;
  }

  refresh();
  hint(t('g.pile.hint'));

  return {
    camera,
    update(dt) {
      const p = piles[cur];
      const speed = 0.62 + cur * 0.16;
      if (phase === 'aim') {
        clock += dt * speed;
        meter = 1 - Math.abs(((clock * 2) % 2) - 1); // triangle wave 0..1
      } else if (phase === 'drop') {
        clock += dt;
        if (clock >= 0.085) {
          const pen = sink(power, p.toe);
          from = p.toe; to = p.toe - pen; p.strikes++;
          phase = 'settle'; clock = 0; shake = 0.25 + power * 0.75;
          puff(p.mesh.position.x, power);
        }
      } else if (phase === 'settle') {
        clock += dt;
        const u = Math.min(1, clock / 0.24), e = 1 - Math.pow(1 - u, 3);
        p.toe = from + (to - from) * e;
        if (u >= 1) {
          const rem = p.toe - TARGET;
          refresh();
          if (Math.abs(rem) <= TOL) endPile(true);
          else if (rem < -TOL) endPile(false);
          else { phase = 'aim'; clock = Math.random() * 2; }
        }
      } else if (phase === 'next') {
        wait -= dt;
        if (wait <= 0) {
          if (cur < N - 1) { cur++; phase = 'aim'; clock = 0; refresh(); hint(t('g.pile.hint')); }
          else if (!ended) {
            ended = true; phase = 'done';
            const score = piles.reduce((a, q) => a + q.score, 0) / N;
            finish({ score, lines: piles.map((q, i) => `${t('g.pile.s.pile')} ${i + 1} — ${t('g.err')} ${(q.err * 100).toFixed(0)} cm · ${q.strikes} ${t('g.pile.s.strikes')}`) });
          }
        }
      }

      // pose
      piles.forEach((q, i) => {
        const y = q.done || i === cur ? q.toe : 2.2;
        q.mesh.position.y += (y - q.mesh.position.y) * (1 - Math.exp(-dt * (i === cur && phase !== 'next' ? 40 : 5)));
      });
      const head = piles[cur].mesh.position;
      rig.position.x += (head.x - rig.position.x) * (1 - Math.exp(-dt * 6));
      rig.position.y = head.y + LEN;
      rig.position.z = D + 0.3;
      const lift = phase === 'aim' ? meter * 2.3 : phase === 'drop' ? power * 2.3 * (1 - clock / 0.085) : 0;
      ram.position.y = 0.3 + 0.8 + Math.max(0, lift);
      stripe.position.y = ram.position.y + 0.1;
      fill.style.height = `${(phase === 'aim' ? meter : power) * 100}%`;

      // dust + shake
      let alive = false;
      for (let i = 0; i < PN; i++) {
        if (plife[i] <= 0) continue;
        alive = true;
        plife[i] -= dt * 0.9;
        pvel[i * 3 + 1] -= 4.2 * dt;
        ppos[i * 3] += pvel[i * 3] * dt; ppos[i * 3 + 1] = Math.max(0.02, ppos[i * 3 + 1] + pvel[i * 3 + 1] * dt); ppos[i * 3 + 2] += pvel[i * 3 + 2] * dt;
        if (plife[i] <= 0) ppos[i * 3 + 1] = -999;
      }
      if (alive) pgeo.attributes.position.needsUpdate = true;
      dustGlow = Math.max(0, dustGlow - dt * 0.5);
      pmat.opacity = dustGlow;
      shake *= Math.exp(-dt * 9);
      camera.l.y = baseLY + Math.sin(performance.now() * 0.09) * shake * 0.5;
      band.material.opacity = 0.13 + 0.06 * Math.sin(performance.now() * 0.004);
    },
    key(code, down) { if (down && (code === 'Space' || code === 'Enter')) strike(); },
    dispose() {
      stage.removeEventListener('pointerdown', onDown);
      stage.innerHTML = '';
      scene.remove(g);
      g.traverse((o) => { if (o.isMesh && o.geometry !== geo) o.geometry.dispose(); });
      geo.dispose(); pgeo.dispose(); pmat.dispose();
    },
  };
}
