// GAME 02 · THE ENGINEER'S EYE
// Draw lines of a stated length on the sheet with nothing but a 5 m scale bar to judge by.
// The dimension is only revealed once the pen is lifted.

const ROUNDS = [
  { len: 5 },
  { len: 12.5 },
  { len: 20, note: 'g.eye.n.tower' },
  { len: 7.5, angle: 45 },
  { len: 14, angle: 90, note: 'g.eye.n.depth' },
];
const SHEET_M = 36; // metres represented across the sheet

export function createEye(ctx) {
  const { stage, t, setStats, hint, finish } = ctx;
  stage.innerHTML = `<div class="g-sheet"><canvas></canvas><p class="g-sheet__task"></p></div>`;
  const wrap = stage.querySelector('.g-sheet'), cv = wrap.querySelector('canvas'), task = wrap.querySelector('.g-sheet__task');
  const c = cv.getContext('2d');
  let W = 1, H = 1, ppm = 1, dpr = 1;

  const camera = null; // played on a sheet over the studio photograph; no 3D camera involved
  const results = [];
  let round = 0, a = null, b = null, drawing = false, reveal = null, wait = 0, ended = false;

  const resize = () => {
    const r = cv.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(10, r.width); H = Math.max(10, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ppm = W / SHEET_M;
    draw();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(cv);

  const mono = (px) => `500 ${px}px "IBM Plex Mono", monospace`;
  const INK = 'rgba(236,243,255,0.92)', FAINT = 'rgba(236,243,255,0.3)', GOLD = '#e2cf96';

  function tickLine(x1, y1, x2, y2, col, w = 2) {
    c.strokeStyle = col; c.lineWidth = w;
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
    for (const [x, y] of [[x1, y1], [x2, y2]]) { c.beginPath(); c.moveTo(x - Math.cos(ang) * 7, y - Math.sin(ang) * 7); c.lineTo(x + Math.cos(ang) * 7, y + Math.sin(ang) * 7); c.stroke(); }
  }

  function draw() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = '#0b3157'; c.fillRect(0, 0, W, H);
    // sheet border + registration marks (no grid: the grid would give the answer away)
    c.strokeStyle = FAINT; c.lineWidth = 1; c.strokeRect(14.5, 14.5, W - 29, H - 29);
    for (const [x, y] of [[W / 2, 14], [W / 2, H - 14], [14, H / 2], [W - 14, H / 2]]) { c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.stroke(); }
    // scale bar: the only reference
    const sx = 34, sy = H - 40, bar = 5 * ppm;
    c.fillStyle = INK; c.strokeStyle = INK; c.lineWidth = 1.5;
    c.strokeRect(sx, sy - 6, bar, 6);
    for (let i = 0; i < 5; i += 2) c.fillRect(sx + (bar / 5) * i, sy - 6, bar / 5, 6);
    c.font = mono(11); c.textBaseline = 'top'; c.textAlign = 'left';
    c.fillText('0', sx - 3, sy + 5); c.fillText('5 m', sx + bar - 8, sy + 5);
    c.fillStyle = FAINT; c.fillText('SCALE BAR', sx + bar + 26, sy - 8);
    // earlier attempts, faint
    c.globalAlpha = 0.28;
    for (const r of results) tickLine(r.a.x, r.a.y, r.b.x, r.b.y, INK, 1);
    c.globalAlpha = 1;

    if (reveal) {
      const { a: A, b: B, target, actual, round: rd } = reveal;
      // what the target length looks like from the same start point
      c.setLineDash([6, 6]); c.strokeStyle = GOLD; c.lineWidth = 1;
      c.beginPath(); c.arc(A.x, A.y, target * ppm, 0, Math.PI * 2); c.stroke();
      if (rd.angle !== undefined) {
        const s = Math.sign(B.x - A.x) || 1, ang = (rd.angle * Math.PI) / 180;
        c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(A.x + Math.cos(ang) * target * ppm * s, A.y - Math.sin(ang) * target * ppm); c.stroke();
      }
      c.setLineDash([]);
      tickLine(A.x, A.y, B.x, B.y, GOLD, 2.5);
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      c.font = mono(18); c.fillStyle = GOLD; c.textAlign = 'center'; c.textBaseline = 'bottom';
      c.fillText(`${actual.toFixed(2)} m`, mx, my - 12);
    } else if (a && b) {
      tickLine(a.x, a.y, b.x, b.y, INK, 2.5);
    }
  }

  function prompt() {
    const r = ROUNDS[round];
    let s = t('g.eye.task').replace('{len}', r.len.toFixed(2));
    if (r.angle !== undefined) s += ' ' + t(r.angle === 90 ? 'g.eye.vertical' : 'g.eye.angle').replace('{a}', r.angle);
    task.textContent = s;
    setStats([[t('g.eye.s.round'), `${round + 1} / ${ROUNDS.length}`], [t('g.eye.s.target'), `${r.len.toFixed(2)} m`], [t('g.eye.s.avg'), results.length ? `${(results.reduce((x, q) => x + q.err, 0) / results.length).toFixed(1)} %` : '—']]);
    hint(r.note ? t(r.note) : t('g.eye.hint'));
  }

  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e) => { if (reveal || ended) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); a = pos(e); b = { ...a }; drawing = true; draw(); };
  const move = (e) => { if (!drawing) return; b = pos(e); draw(); };
  const up = () => {
    if (!drawing) return;
    drawing = false;
    const r = ROUNDS[round], actual = Math.hypot(b.x - a.x, b.y - a.y) / ppm;
    if (actual < 0.6) { a = b = null; draw(); return; }
    const err = (Math.abs(actual - r.len) / r.len) * 100;
    let score = Math.max(0, 100 - err * 5), angErr = 0;
    if (r.angle !== undefined) {
      let ang = (Math.atan2(-(b.y - a.y), Math.abs(b.x - a.x)) * 180) / Math.PI; // 0..90 from the horizontal, either direction
      ang = Math.abs(ang);
      angErr = Math.abs(ang - r.angle);
      score = Math.max(0, score - angErr * 3);
    }
    results.push({ a, b, err, angErr, score, actual, len: r.len });
    reveal = { a, b, target: r.len, actual, round: r };
    const good = err < 4 && angErr < 4;
    hint(`${t('g.err')} ${err.toFixed(1)} %${r.angle !== undefined ? ` · ${angErr.toFixed(1)}°` : ''}`, good);
    wait = 1.7;
    draw();
  };
  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);

  prompt();

  return {
    camera,
    update(dt) {
      if (!reveal || ended) return;
      wait -= dt;
      if (wait > 0) return;
      reveal = null; a = b = null;
      if (round < ROUNDS.length - 1) { round++; prompt(); draw(); }
      else {
        ended = true;
        const score = results.reduce((x, q) => x + q.score, 0) / results.length;
        finish({ score, lines: results.map((q) => `${t('g.eye.s.target')} ${q.len.toFixed(2)} m · ${q.actual.toFixed(2)} m · ${t('g.err')} ${q.err.toFixed(1)} %`) });
      }
    },
    key() {},
    dispose() { ro.disconnect(); stage.innerHTML = ''; },
  };
}
