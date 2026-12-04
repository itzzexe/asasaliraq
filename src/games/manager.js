// Runs one engineering challenge at a time: locks the scroll, owns the HUD, remembers the best
// result for each challenge. Two of the three are played in the live 3D model of the building,
// which is only downloaded the first time one of them is opened.

export const GAMES = {
  pile: { no: 'G-01', t: 1.62, needs3d: true, load: () => import('./pile.js').then((m) => m.createPile) },
  eye: { no: 'G-02', t: 3.5, needs3d: false, load: () => import('./eye.js').then((m) => m.createEye) },
  crane: { no: 'G-03', t: 4.5, needs3d: true, load: () => import('./crane.js').then((m) => m.createCrane) },
};
const KEY = 'asas-games';
const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Enter']);

export const stars = (score) => (score >= 85 ? 3 : score >= 60 ? 2 : score >= 30 ? 1 : 0);

export class Games {
  constructor({ t, goTo, lock, unlock, onChange, loadApp }) {
    Object.assign(this, { t, goTo, lock, unlock, onChange, loadApp });
    this.app = null;
    this.el = document.getElementById('game');
    this.stage = document.getElementById('g-stage');
    this.statsEl = document.getElementById('g-stats');
    this.hintEl = document.getElementById('g-hint');
    this.result = document.getElementById('g-result');
    this.active = null; this.id = null; this.statNodes = []; this.session = 0;
    this.best = {};
    try { this.best = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { /* no storage */ }

    document.getElementById('g-exit').addEventListener('click', () => this.stop());
    document.getElementById('g-back').addEventListener('click', () => this.stop());
    document.getElementById('g-again').addEventListener('click', () => { const id = this.id; this.stop(true); this.start(id); });
    addEventListener('keydown', (e) => this._key(e, true));
    addEventListener('keyup', (e) => this._key(e, false));
    addEventListener('blur', () => { if (this.active) for (const c of BLOCK) this.active.key(c, false); });
  }

  get is3d() { return !!this.active && GAMES[this.id]?.needs3d; }

  _key(e, down) {
    if (!this.id) return;
    if (e.code === 'Escape') { if (down) this.stop(); return; }
    if (!this.active || !this.result.hidden) return;
    if (BLOCK.has(e.code) || /^Key[A-Z]$/.test(e.code)) {
      if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter') && !e.target.closest('#g-stage')) return; // let focused HUD buttons work
      e.preventDefault();
      if (!e.repeat) this.active.key(e.code, down);
    }
  }

  async start(id) {
    const def = GAMES[id];
    if (!def || this.id) return;
    const session = ++this.session;
    this.id = id;
    this.returnFocus = document.activeElement;
    this.goTo(def.t);
    this.lock();
    document.body.classList.add('is-game');
    document.body.dataset.game = id;
    document.getElementById('g-no').textContent = def.no;
    document.getElementById('g-title').textContent = this.t(`g.${id}.title`);
    document.getElementById('g-brief').textContent = this.t(`g.${id}.brief`);
    this.result.hidden = true;
    this.statsEl.replaceChildren(); this.statNodes = [];
    this.hintEl.textContent = '';
    this.el.hidden = false;
    requestAnimationFrame(() => this.el.classList.add('is-open'));
    // focus the play area itself, so Space plays the game instead of pressing a button
    this.el.focus({ preventScroll: true });

    try {
      this._hint(this.t('g.loading'));
      const [create] = await Promise.all([
        def.load(),
        def.needs3d ? this.loadApp((p) => { if (this.session === session) this._hint(`${this.t('g.loading')} ${Math.round(p * 100)}%`); }).then((a) => { this.app = a; }) : null,
      ]);
      if (this.session !== session || this.id !== id) return; // left while it was loading
      if (def.needs3d) {
        this.app.jump(def.t);
        this.app.setFade(1); this.app.setBars(0);
        this.app.render(0.016);
        document.body.classList.add('is-game3d');
      }
      this._hint('');
      this.active = create({
        app: this.app, M: this.app?.M, stage: this.stage, t: this.t,
        setStats: (rows) => this._stats(rows),
        hint: (text, good) => this._hint(text, good),
        finish: (res) => this._finish(res),
      });
      this.app?.refreshLayers?.();
      if (def.needs3d) {
        this.app.rig.override = this.active.camera;
        this.app.gameActive = id === 'crane';
        this.app.blocked = true;
      }
    } catch (err) {
      console.warn('[asas] challenge could not start', err);
      if (this.session === session) { this._hint(this.t('g.failed')); setTimeout(() => { if (this.session === session) this.stop(); }, 2200); }
    }
  }

  _stats(rows) {
    if (this.statNodes.length !== rows.length) {
      this.statsEl.replaceChildren(...rows.map(() => { const d = document.createElement('div'); d.append(document.createElement('small'), document.createElement('b')); return d; }));
      this.statNodes = [...this.statsEl.children].map((d) => ({ k: d.firstChild, v: d.lastChild, kt: '', vt: '' }));
    }
    rows.forEach(([k, v], i) => {
      const n = this.statNodes[i];
      if (n.kt !== k) { n.kt = k; n.k.textContent = k; }
      if (n.vt !== v) { n.vt = v; n.v.textContent = v; }
    });
  }

  _hint(text, good) {
    if (this.hintEl.textContent !== text) this.hintEl.textContent = text;
    this.hintEl.classList.toggle('is-good', good === true);
    this.hintEl.classList.remove('is-pop');
    void this.hintEl.offsetWidth; // restart the pop
    this.hintEl.classList.add('is-pop');
  }

  _finish({ score, lines }) {
    if (!this.active) return;
    const s = Math.round(Math.max(0, Math.min(100, score)));
    const n = stars(s);
    const prev = this.best[this.id] ?? -1;
    if (s > prev) { this.best[this.id] = s; try { localStorage.setItem(KEY, JSON.stringify(this.best)); } catch { /* ignore */ } }
    document.getElementById('g-score').textContent = String(s).padStart(2, '0');
    document.getElementById('g-stars').dataset.n = n;
    document.getElementById('g-verdict').textContent = this.t(`g.verdict.${n}`);
    document.getElementById('g-lines').replaceChildren(...lines.map((l) => Object.assign(document.createElement('li'), { textContent: l })));
    document.getElementById('g-best').textContent = `${this.t('g.best')} ${String(Math.max(prev, s)).padStart(2, '0')}`;
    this.result.hidden = false;
    this.onChange?.();
    document.getElementById('g-back').focus({ preventScroll: true });
  }

  stop(silent) {
    if (!this.id) return;
    this.session++;
    if (this.active) this.active.dispose();
    this.active = null;
    if (this.app) { this.app.rig.override = null; this.app.gameActive = false; this.app.blocked = false; }
    document.body.classList.remove('is-game', 'is-game3d');
    delete document.body.dataset.game;
    this.id = null;
    this.el.classList.remove('is-open');
    this.el.hidden = true;
    this.unlock();
    if (!silent) this.returnFocus?.focus?.({ preventScroll: true });
  }

  update(dt) { this.active?.update(dt); }
}
