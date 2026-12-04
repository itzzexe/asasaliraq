import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/saira-condensed/500.css';
import '@fontsource/saira-condensed/600.css';
import '@fontsource/saira-condensed/700.css';
import 'lenis/dist/lenis.css';

import Lenis from 'lenis';
import gsap from 'gsap';
import { STR, PROJECTS } from './content.js';
import { MARK } from './brand/paths.js';

const GAME_IDS = ['pile', 'eye', 'crane']; // the game code itself loads with the 3D scene, not before it

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, u) => a + (b - a) * u;
const query = new URLSearchParams(location.search);
const QA = query.has('qa');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const body = document.body;

let lang = query.get('lang') === 'en' ? 'en' : 'ar';
try { if (!query.has('lang') && localStorage.getItem('asas-lang') === 'en') lang = 'en'; } catch { /* storage unavailable */ }

/* ------------------------------------------------------------------ */
/*  Language                                                           */
/* ------------------------------------------------------------------ */

function applyLanguage() {
  const s = STR[lang];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = s.title;
  $$('[data-i18n]').forEach((el) => { const v = s[el.dataset.i18n]; if (v !== undefined) el.textContent = v; });
  $$('[data-i18n-html]').forEach((el) => { const v = s[el.dataset.i18nHtml]; if (v !== undefined) el.innerHTML = v; });
  $$('[data-i18n-aria]').forEach((el) => { const v = s[el.dataset.i18nAria]; if (v !== undefined) el.setAttribute('aria-label', v); });
  const lb = $('#lang');
  lb.textContent = s.langCode;
  lb.setAttribute('aria-label', s.langLabel);
  lb.lang = lang === 'ar' ? 'en' : 'ar';
  $('#pv-prev').setAttribute('aria-label', s['pv.prev']);
  $('#pv-next').setAttribute('aria-label', s['pv.next']);
  $('#pv-close').setAttribute('aria-label', s['pv.close']);
  app?.setDirection(document.documentElement.dir);
  app?.tour?.relabel();
  if (app?.tour?.on) tourUI(true, app.tour.zone);
  if (app?.inspector?.id) fillInspect(app.inspector.id);
  ui.goSub = '';
  ui.lastChapter = -1; // forces title-block refresh
  if (viewer.id) viewer.fill();
  refreshBadges();
}

/* ------------------------------------------------------------------ */
/*  Scroll ⇄ story time                                                */
/* ------------------------------------------------------------------ */

const sections = $$('.ch');
let metrics = [], maxScroll = 1;
function measure() {
  metrics = sections.map((s) => ({ top: s.offsetTop, h: s.offsetHeight }));
  maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
}
const segEnd = (i) => (i === metrics.length - 1 ? maxScroll : metrics[i + 1].top);
function scrollToTime(y) {
  for (let i = 0; i < metrics.length; i++) {
    const end = segEnd(i);
    if (y < end || i === metrics.length - 1) return i + clamp((y - metrics[i].top) / Math.max(1, end - metrics[i].top), 0, 1);
  }
  return 0;
}
function timeToScroll(t) {
  const i = clamp(Math.floor(t), 0, metrics.length - 1);
  return lerp(metrics[i].top, segEnd(i), clamp(t - i, 0, 1));
}

const JUMPS = { 0: 0, 1: 1.6, 2: 2.5, 3: 3.5, 4: 4.5, 5: 5.5, 6: 6.5, 7: 7.5, 8: 8.86 };
let lenis = null;
function jumpTo(ch) {
  const y = timeToScroll(JUMPS[ch] ?? ch);
  if (lenis) {
    const dist = Math.abs(y - scrollY) / innerHeight;
    lenis.scrollTo(y, { duration: clamp(1.2 + dist * 0.22, 1.4, 5), easing: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) });
  } else scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
}

/* ------------------------------------------------------------------ */
/*  Chapter choreography                                               */
/* ------------------------------------------------------------------ */

// when (in story time) each chapter's copy is on screen, and how much shade the text needs
const WINDOWS = [[-1, 0.58], [1.22, 1.93], [2.1, 2.93], [3.1, 3.93], [4.1, 4.93], [5.1, 5.93], [6.1, 6.9], [7.1, 7.93], [8.52, 9.5]];
const SHADE = [0.8, 0.82, 0.96, 0.96, 0.96, 0.78, 0.4, 0.8, 0.9];
const MODE = ['bottom', 'side', 'side', 'side', 'side', 'side', 'side', 'side', 'bottom'];
const blocks = sections.map((s) => { const el = $('.panel, .hero, .ascent, .finale', s); return { el, parts: $$('.rv', el), live: false }; });

function setLive(i, on, instant) {
  const b = blocks[i];
  if (b.live === on) return;
  b.live = on;
  gsap.killTweensOf(b.parts);
  if (on) {
    b.el.classList.add('is-live');
    if (instant || reduced) gsap.set(b.parts, { opacity: 1, y: 0 });
    else gsap.fromTo(b.parts, { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 1.05, ease: 'power3.out', stagger: 0.085, delay: 0.05 });
  } else if (instant || reduced) {
    gsap.set(b.parts, { opacity: 0 }); b.el.classList.remove('is-live');
  } else {
    gsap.to(b.parts, { opacity: 0, y: -18, duration: 0.42, ease: 'power2.in', stagger: 0.025, onComplete: () => b.el.classList.remove('is-live') });
  }
}

const CAR = [[0, 5 / 6], [1.35, 1], [2.5, 5 / 6], [3.5, 4 / 6], [4.5, 3 / 6], [5.5, 2 / 6], [7.5, 1 / 6], [8.7, 0]];
const CLOCK = [[0, 280], [1.6, 320], [2.45, 370], [3.5, 570], [4.5, 760], [5.5, 1010], [6.55, 1090], [7.45, 1130], [8.45, 1290], [9, 1320]];
function piecewise(table, t) {
  if (t <= table[0][0]) return table[0][1];
  for (let i = 0; i < table.length - 1; i++) if (t <= table[i + 1][0]) return lerp(table[i][1], table[i + 1][1], (t - table[i][0]) / (table[i + 1][0] - table[i][0]));
  return table[table.length - 1][1];
}
const fmtLevel = (v) => (Math.abs(v) < 0.005 ? '±0.00' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(2));

const ui = {
  lastChapter: -1,
  gauge: $('.gauge'), stops: $$('.gauge__stops li'), navLinks: $$('.nav a'),
  tbSheet: $('#tb-sheet'), tbLevel: $('#tb-level'), tbTime: $('#tb-time'), tbTitle: $('#tb-title'),
  liftFloor: $('#lift-floor'), liftH: $('#lift-h'), progress: $('.progress i'),
  lastTexts: {},
};
// Narrow screens stack the picture over the copy. This measures the strip between the header and the
// copy (or the tour bar), so the shade starts where the text does and no point of interest sits under either.
const mqPhone = matchMedia('(max-width: 860px), (max-aspect-ratio: 1 / 1)'), mqSideways = matchMedia('(max-height: 500px) and (min-aspect-ratio: 1 / 1)');
const narrow = { get matches() { return mqPhone.matches && !mqSideways.matches; } };
const band = { live: -2, tour: null, n: 0, top: 0, bottom: 0 };
function freeBand(live) {
  if (!app) return;
  if (!narrow.matches) { if (app.band) { app.band = null; band.live = -2; } return; }
  const tour = app.tour.on;
  if (live === band.live && tour === band.tour && ++band.n % 24) return;
  band.live = live; band.tour = tour;
  const head = $('.tools').getBoundingClientRect().bottom + 6;
  const top = tour ? head : Math.max(head, $('#tour-go').getBoundingClientRect().bottom + 4);
  let bottom = innerHeight;
  if (tour) { const r = $('#tourbar').getBoundingClientRect(); if (r.height) bottom = r.top; }
  else if (live >= 0) bottom = blocks[live].el.getBoundingClientRect().top;
  if (!tour && Math.abs(bottom - band.bottom) > 0.5) body.style.setProperty('--tt', `${Math.round(bottom)}px`);
  band.top = top; band.bottom = bottom;
  app.band = [top, bottom];
}
const setText = (el, key, v) => { if (ui.lastTexts[key] !== v) { ui.lastTexts[key] = v; el.textContent = v; } };

function updateUI(t, camY, instant) {
  // copy in / out
  let shade = 0, mode = body.dataset.mode || 'side', live = -1;
  for (let i = 0; i < blocks.length; i++) {
    const on = t >= WINDOWS[i][0] && t <= WINDOWS[i][1];
    setLive(i, on, instant);
    if (on) { shade = SHADE[i]; mode = MODE[i]; live = i; }
  }
  freeBand(live);
  if (body.dataset.mode !== mode && shade > 0) body.dataset.mode = mode;
  body.style.setProperty('--scrim', shade.toFixed(2));
  if (app) app.textShown = shade > 0 && mode === 'side';
  // the tour button says what grabbing the camera will do here
  const sub = app?.tour ? `tour.sub.${app.tour.zoneAt(t).mode}` : '';
  if (sub && sub !== ui.goSub) { ui.goSub = sub; $('#tour-go-sub').textContent = STR[lang][sub]; }

  const ch = clamp(Math.floor(t + 0.001), 0, 8);
  if (ch !== ui.lastChapter) {
    ui.lastChapter = ch;
    body.dataset.ch = ch;
    ui.stops.forEach((li) => li.classList.toggle('is-on', Number($('button', li).dataset.jump) === ch));
    ui.navLinks.forEach((a) => a.classList.toggle('is-on', Number(a.dataset.jump) === ch));
    ui.tbSheet.textContent = `A-${String(ch).padStart(2, '0')} / 08`;
    ui.tbTitle.textContent = STR[lang][`scene.${ch}`];
  }
  ui.gauge.style.setProperty('--car', piecewise(CAR, t).toFixed(4));
  ui.progress.style.setProperty('--p', (t / 9).toFixed(4));
  setText(ui.tbLevel, 'lv', fmtLevel(camY));
  const mins = Math.round(piecewise(CLOCK, t));
  setText(ui.tbTime, 'tm', `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`);
  if (ch === 6 || ch === 5 || ch === 7) {
    setText(ui.liftFloor, 'fl', String(clamp(Math.round(4 + (camY - 18) / 4), 4, 43)).padStart(2, '0'));
    setText(ui.liftH, 'lh', fmtLevel(clamp(camY, 0, 174)));
  }
}

/* ------------------------------------------------------------------ */
/*  Project viewer                                                     */
/* ------------------------------------------------------------------ */

const viewer = {
  el: $('#pv'), img: $('#pv-img'), id: null, index: 0, returnFocus: null,
  fill() {
    const p = PROJECTS[this.id], c = p[lang];
    $('#pv-no').textContent = p.no;
    $('#pv-place').textContent = c.place;
    $('#pv-title').textContent = c.title;
    $('#pv-body').textContent = c.body;
    $('#pv-facts').replaceChildren(...c.facts.map((f) => Object.assign(document.createElement('li'), { textContent: f })));
    $('#pv-n').textContent = String(p.images.length).padStart(2, '0');
    this.img.alt = c.title;
  },
  show(i) {
    const p = PROJECTS[this.id];
    this.index = (i + p.images.length) % p.images.length;
    const src = `${p.images[this.index]}.webp`;
    this.img.classList.add('is-swap');
    const pre = new Image();
    pre.onload = pre.onerror = () => { this.img.src = src; this.img.classList.remove('is-swap'); };
    pre.src = src;
    $('#pv-i').textContent = String(this.index + 1).padStart(2, '0');
    $$('#pv-thumbs button').forEach((b, k) => b.classList.toggle('is-on', k === this.index));
  },
  open(id, i = 0) {
    if (!PROJECTS[id]) return;
    this.id = id;
    this.returnFocus = document.activeElement;
    this.fill();
    const thumbs = PROJECTS[id].images.map((src, k) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', `${k + 1}`);
      const im = new Image(); im.src = `${src}-t.webp`; im.alt = ''; im.loading = 'lazy';
      b.append(im);
      b.addEventListener('click', () => this.show(k));
      return b;
    });
    $('#pv-thumbs').replaceChildren(...thumbs);
    this.el.hidden = false;
    this.show(i);
    requestAnimationFrame(() => this.el.classList.add('is-open'));
    lenis?.stop();
    if (app) app.blocked = true;
    body.classList.add('is-pv');
    body.classList.remove('is-pointing');
    $('#pv-close').focus({ preventScroll: true });
  },
  close() {
    if (!this.id) return;
    this.id = null;
    this.el.classList.remove('is-open');
    setTimeout(() => { this.el.hidden = true; }, 480);
    if (!app?.tour?.on) lenis?.start();
    if (app) app.blocked = false;
    body.classList.remove('is-pv');
    this.returnFocus?.focus?.({ preventScroll: true });
  },
};
$('#pv-close').addEventListener('click', () => viewer.close());
$('#pv-prev').addEventListener('click', () => viewer.show(viewer.index - 1));
$('#pv-next').addEventListener('click', () => viewer.show(viewer.index + 1));
addEventListener('keydown', (e) => {
  if (!viewer.id) return;
  if (e.key === 'Escape') viewer.close();
  // arrows follow the reading direction
  const fwd = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const back = document.documentElement.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  if (e.key === fwd) viewer.show(viewer.index + 1);
  if (e.key === back) viewer.show(viewer.index - 1);
  if (e.key === 'Tab') { // keep focus inside the dialog
    const f = $$('button, a[href]', viewer.el).filter((n) => n.offsetParent !== null);
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
$$('[data-project]').forEach((b) => b.addEventListener('click', () => viewer.open(b.dataset.project, b.classList.contains('evidence') ? 8 : 0)));

/* ------------------------------------------------------------------ */
/*  Wiring                                                             */
/* ------------------------------------------------------------------ */

$('#lang').addEventListener('click', () => {
  lang = lang === 'ar' ? 'en' : 'ar';
  try { localStorage.setItem('asas-lang', lang); } catch { /* ignore */ }
  const t = film.target;
  applyLanguage();
  measure();
  // keep the visitor on the same scene after the layout flips
  const y = timeToScroll(t);
  if (lenis) lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
  blocks.forEach((b, i) => { if (b.live) { b.live = false; setLive(i, true, true); } });
});

$$('[data-jump]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); jumpTo(Number(el.dataset.jump)); }));

let app = null, games = null;
// story time: where the scroll wants the film to be, and where it currently is
const film = { t: 0, target: 0, velocity: 0 };
// the level (m) the lift is at: drives the title block and the ascent counter
const LEVEL = [[0, 5.2], [1.1, -4], [1.6, -6.8], [2.5, 2.4], [3.5, 7.25], [4.5, 11.4], [5.5, 15.6], [6.1, 22], [6.9, 172], [7.5, 178.3], [8.2, 150], [8.9, 84]];

// challenge buttons + the tally shown at the end of the film
function refreshBadges() {
  const best = games?.best ?? (() => { try { return JSON.parse(localStorage.getItem('asas-games') || '{}') || {}; } catch { return {}; } })();
  const tier = (v) => (v === undefined ? 0 : v >= 85 ? 3 : v >= 60 ? 2 : v >= 30 ? 1 : 0);
  $$('.play').forEach((b) => { $('.towers', b).dataset.n = tier(best[b.dataset.game]); });
  const done = GAME_IDS.filter((id) => best[id] !== undefined).length;
  $('#sum-towers').dataset.n = done;
  $('#chip-towers').dataset.n = done;
  $('#sum-text').textContent = done ? `${STR[lang]['g.sum']} ${done} / 3` : STR[lang]['g.sum.none'];
}
$$('[data-game]').forEach((b) => b.addEventListener('click', () => games?.start(b.dataset.game)));
$('#chip').addEventListener('click', () => {
  const next = GAME_IDS.find((id) => games?.best[id] === undefined) || 'pile';
  jumpTo({ pile: 1, eye: 3, crane: 4 }[next]);
});

body.classList.add('is-intro');
applyLanguage();
measure();

// loader mark: drawn like a pen plot, then filled
const loader = $('#loader'), lpath = $('#loader-path');
lpath.setAttribute('d', MARK.d);
const plen = lpath.getTotalLength();
lpath.style.strokeDasharray = plen;
lpath.style.strokeDashoffset = plen;
let shown = 0, loaded = 0, ready = false;
const tickLoader = () => {
  shown += (loaded - shown) * (ready ? 0.22 : 0.08); // once the scene is built there is nothing left to wait for
  if (ready && loaded - shown < 0.004) shown = 1;
  $('#loader-pct').textContent = String(Math.round(shown * 100)).padStart(3, '0');
  $('#loader-bar').style.transform = `scaleX(${shown})`;
  lpath.style.strokeDashoffset = plen * (1 - shown);
  if (shown < 1) requestAnimationFrame(tickLoader);
  else {
    loader.style.setProperty('--fill', 1);
    loader.classList.add('is-ready');
    $('#loader-pct').nextElementSibling.textContent = STR[lang]['load.ready'];
    // nothing to choose: the doors open by themselves once the scene is built
    if (!QA) setTimeout(enter, reduced ? 200 : 600);
  }
};
requestAnimationFrame(tickLoader);

let entered = false;
function enter() {
  if (entered) return;
  entered = true;
  loader.classList.add('is-gone');
  body.classList.remove('is-intro');
  lenis?.start();
  if (app) { app.setFade(1); setTimeout(() => app.setBars(0), 500); }
  updateUI(film.t, piecewise(LEVEL, film.t), false);
}

function startScroll() {
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.1, smoothWheel: true });
    lenis.stop();
  }
  history.scrollRestoration = 'manual';
  scrollTo(0, 0);
}

/* ------------------------------------------------------------------ */
/*  360° tour and object viewer                                        */
/* ------------------------------------------------------------------ */

const coarse = matchMedia('(pointer: coarse)').matches;
const lockScroll = (on) => {
  if (on) { lenis?.stop(); if (!lenis) document.documentElement.style.overflow = 'hidden'; }
  else { lenis?.start(); if (!lenis) document.documentElement.style.overflow = ''; }
};
function tourUI(on, zone) {
  body.classList.toggle('is-tour', on);
  $('#tourbar').hidden = !on;
  if (!on) return;
  const ch = clamp(Math.floor(app.rig.t + 0.001), 0, 8);
  $('#tour-title').textContent = STR[lang][`scene.${ch}`];
  $('#tour-hint').textContent = STR[lang][`tour.hint.${zone.mode}${coarse ? '.touch' : ''}`];
  $('#tour-down').disabled = ch <= 0;
  $('#tour-up').disabled = ch >= 8;
}
/** Takes the lift to another storey without leaving the tour. */
function stepFloor(d) {
  const ch = clamp(Math.floor(app.rig.t + 0.001) + d, 0, 8), t = JUMPS[ch];
  const y = timeToScroll(t);
  if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
  app.tour.exit(true);
  app.jump(t);
  app.grade.uniforms.uFade.value = 0; // a blink of the lift doors
  app.render(0.016);
  app.tour.enter();
}
function fillInspect(id) {
  $('#ins-title').textContent = STR[lang][`i.${id}.t`] ?? '';
  $('#ins-body').textContent = STR[lang][`i.${id}.b`] ?? '';
  $('.inspect__hint').textContent = STR[lang][coarse ? 'ins.hint.touch' : 'ins.hint'];
}
let inspectFocus = null;
function inspectUI(id) {
  const el = $('#inspect');
  body.classList.toggle('is-inspect', !!id);
  app.blocked = !!id || !!viewer.id || !!games?.id;
  if (id) {
    fillInspect(id);
    inspectFocus = document.activeElement;
    el.hidden = false;
    requestAnimationFrame(() => el.classList.add('is-open'));
    lockScroll(true);
    $('#ins-close').focus({ preventScroll: true });
  } else {
    el.classList.remove('is-open');
    setTimeout(() => { if (!app.inspector.on) el.hidden = true; }, 500);
    if (!app.tour.on && !games?.id && !viewer.id) lockScroll(false);
    inspectFocus?.focus?.({ preventScroll: true });
  }
}
$('#tour-go').addEventListener('click', () => app?.tour.enter());
$('#tour-exit').addEventListener('click', () => app?.tour.exit());
$('#tour-up').addEventListener('click', () => stepFloor(1));
$('#tour-down').addEventListener('click', () => stepFloor(-1));
$('#ins-close').addEventListener('click', () => app?.inspector.close());

let lastFrame = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  lenis?.raf(now);
  const dt = Math.min(0.1, Math.max(0.001, (now - lastFrame) / 1000));
  lastFrame = now;
  if (document.hidden) return;
  film.target = scrollToTime(scrollY);
  app.setTarget(film.target);
  games?.update(dt);
  app.render();
  film.t = app.rig.t; film.velocity = app.rig.velocity;
  const level = app.camera.position.y;
  updateUI(film.t, level, false);
}

async function boot() {
  startScroll();
  try {
    const { App } = await import('./gl/App.js'); // three.js and the scene: fetched while the loader draws
    app = new App($('#gl'), {
      onProgress: (p) => { loaded = Math.max(loaded, p * 0.96); },
      onProject: (id) => viewer.open(id),
      onHover: (id) => body.classList.toggle('is-pointing', !!id),
      label: (k) => STR[lang][k] ?? k,
      // a point in the scene can start a challenge, open a real project, or take the lift elsewhere
      onSpot: (s) => {
        if (s.game) games?.start(s.game);
        else if (s.project) viewer.open(s.project);
        else if (s.jump !== undefined) jumpTo(s.jump);
      },
      onTour: (on, zone) => {
        tourUI(on, zone);
        if (on) lockScroll(true);
        else if (!games?.id && !viewer.id && !app.inspector.on) lockScroll(false);
      },
      onInspect: (id) => inspectUI(id),
    });
    app.setDirection(document.documentElement.dir);
    app.setFade(0); app.setBars(0.12);
    await app.init();
    loaded = 1;
  } catch (err) {
    console.warn('[asas] WebGL unavailable, showing the static version.', err);
    app = null;
    document.documentElement.classList.add('no-gl');
    loader.classList.add('is-gone');
    body.classList.remove('is-intro');
    lenis?.destroy(); lenis = null;
    return;
  }
  const { Games } = await import('./games/manager.js');
  games = new Games({
    loadApp: () => Promise.resolve(app),
    t: (k) => STR[lang][k] ?? k,
    goTo: (t) => { const y = timeToScroll(t); if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); },
    lock: () => { app.inspector.close(); app.tour.exit(true); lockScroll(true); },
    unlock: () => lockScroll(false),
    onChange: refreshBadges,
  });
  refreshBadges();
  ready = true;
  addEventListener('resize', () => { measure(); });
  new ResizeObserver(measure).observe(document.documentElement);
  requestAnimationFrame(loop);

  if (QA) {
    // visual-QA hooks used by the scripts in tools/
    enter();
    lenis?.destroy(); lenis = null;
    app.setFade(1); app.setBars(0);
    app.grade.uniforms.uFade.value = 1; app.grade.uniforms.uBars.value = 0;
    await app.settled; // the pictures are compared with every object in place
    window.__qa = {
      ready: true, app, games,
      goto: (t) => { scrollTo(0, timeToScroll(t)); film.t = film.target = t; app.jump(t); app.render(0.016); updateUI(t, app.camera.position.y, true); },
      open: (id) => viewer.open(id),
      info: () => ({ calls: app.renderer.info.render.calls, tris: app.renderer.info.render.triangles, dpr: app.dpr, tier: app.tier }),
    };
  }
}
boot();
