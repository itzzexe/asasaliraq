import * as THREE from 'three';

// Procedurally drafted technical drawings, screen UIs and labels.
// Everything here is drawn to scale from the same dimensions the 3D building uses.

const F_MONO = '"IBM Plex Mono", ui-monospace, monospace';
const F_KUFI = '"SST Arabic", sans-serif';
const F_COND = '"Saira Condensed", "Arial Narrow", sans-serif';

const CYAN = { bg: '#0b3157', ink: 'rgba(236,243,255,0.92)', faint: 'rgba(236,243,255,0.35)', accent: '#e2cf96', fill: 'rgba(236,243,255,0.10)' };
const PAPER = { bg: '#f3f0e7', ink: '#17273a', faint: 'rgba(23,39,58,0.32)', accent: '#9a7f2e', fill: 'rgba(23,39,58,0.08)' };
const SCREEN = { bg: '#0a0f15', ink: 'rgba(214,226,240,0.9)', faint: 'rgba(214,226,240,0.22)', accent: '#e2cf96', fill: 'rgba(226,207,150,0.10)' };

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(c, aniso = 8) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}

function paperGrain(g, w, h, st, amount = 0.05) {
  g.fillStyle = st.bg;
  g.fillRect(0, 0, w, h);
  // subtle fibre / exposure variation so sheets don't look like flat fills
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * amount})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1);
  }
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
}

function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }

function dim(g, x1, y1, x2, y2, label, st, off = 0) {
  // dimension line with 45° ticks
  g.save();
  g.strokeStyle = st.faint; g.fillStyle = st.ink; g.lineWidth = 1;
  line(g, x1, y1, x2, y2);
  for (const [x, y] of [[x1, y1], [x2, y2]]) line(g, x - 5, y + 5, x + 5, y - 5);
  g.font = `500 13px ${F_MONO}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  if (Math.abs(x2 - x1) < 1) { g.translate(mx - 4 + off, my); g.rotate(-Math.PI / 2); g.fillText(label, 0, 0); }
  else g.fillText(label, mx, my - 3 + off);
  g.restore();
}

function levelMark(g, x, y, label, st, right = true) {
  g.save();
  g.strokeStyle = st.ink; g.fillStyle = st.ink; g.lineWidth = 1;
  const d = right ? 1 : -1;
  line(g, x, y, x + 64 * d, y);
  g.beginPath(); g.moveTo(x + 10 * d, y); g.lineTo(x + 4 * d, y - 9); g.lineTo(x + 16 * d, y - 9); g.closePath(); g.stroke();
  g.font = `500 12px ${F_MONO}`; g.textAlign = right ? 'left' : 'right'; g.textBaseline = 'bottom';
  g.fillText(label, x + 22 * d, y - 2);
  g.restore();
}

function titleBlock(g, w, h, st, title, sheet, scale) {
  const bw = 330, bh = 96, x = w - bw - 26, y = h - bh - 26;
  g.save();
  g.strokeStyle = st.ink; g.lineWidth = 1.5;
  g.strokeRect(26, 26, w - 52, h - 52);
  g.lineWidth = 1;
  g.strokeRect(x, y, bw, bh);
  line(g, x, y + 34, x + bw, y + 34);
  line(g, x, y + 66, x + bw, y + 66);
  line(g, x + 210, y + 34, x + 210, y + bh);
  g.fillStyle = st.ink; g.textBaseline = 'middle';
  g.font = `700 19px ${F_COND}`; g.textAlign = 'left';
  g.fillText('IRAQ FOUNDATION', x + 12, y + 18);
  g.font = `600 15px ${F_KUFI}`; g.textAlign = 'right'; g.direction = 'rtl';
  g.fillText('أساس العراق', x + bw - 12, y + 17);
  g.direction = 'ltr'; g.textAlign = 'left';
  g.font = `500 12px ${F_MONO}`;
  g.fillText(title, x + 12, y + 51);
  g.fillText('SCALE ' + scale, x + 12, y + 81);
  g.fillStyle = st.accent;
  g.font = `600 20px ${F_MONO}`; g.textAlign = 'center';
  g.fillText(sheet, x + 270, y + 66);
  g.restore();
}

function gridBubble(g, x, y, label, st) {
  g.save();
  g.strokeStyle = st.ink; g.fillStyle = st.ink; g.lineWidth = 1;
  g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.stroke();
  g.font = `500 12px ${F_MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, x, y + 1);
  g.restore();
}

/** Front elevation of the three towers – the mark, drafted. */
function drawElevation(g, w, h, st) {
  const s = (h - 190) / 205; // px per metre
  const gx = w * 0.44, gy = h - 96; // ground origin
  const X = (m) => gx + m * s, Y = (m) => gy - m * s;
  g.strokeStyle = st.ink; g.lineWidth = 1.6; g.fillStyle = st.fill;

  const towers = [
    [[-10, 0], [10, 0], [10, 185], [0, 195], [-10, 185]],
    [[-37.5, 0], [-17.5, 0], [-17.5, 175], [-37.5, 157.5]],
    [[17.5, 0], [37.5, 0], [37.5, 157.5], [17.5, 175]],
  ];
  for (const t of towers) {
    g.beginPath();
    t.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))));
    g.closePath(); g.fill(); g.stroke();
  }
  // floor lines
  g.lineWidth = 0.5; g.strokeStyle = st.faint;
  for (let y = 4; y < 185; y += 4) {
    line(g, X(-10), Y(y), X(10), Y(y));
    if (y < 157) { line(g, X(-37.5), Y(y), X(-17.5), Y(y)); line(g, X(17.5), Y(y), X(37.5), Y(y)); }
  }
  // the arc – drawn as a construction line
  g.setLineDash([7, 5]); g.strokeStyle = st.accent; g.lineWidth = 1.2;
  const a0 = (-90 + 40) * Math.PI / 180, a1 = (-90 - 40 + 360) * Math.PI / 180;
  for (const r of [77.5, 59]) { g.beginPath(); g.arc(X(0), Y(77.5), r * s, a0, a1); g.stroke(); }
  g.setLineDash([]);
  line(g, X(0), Y(77.5), X(0) + 77.5 * s * Math.cos(0.6), Y(77.5) + 77.5 * s * Math.sin(0.6));
  g.fillStyle = st.accent; g.font = `500 12px ${F_MONO}`; g.textAlign = 'left';
  g.fillText('R 77.50', X(22), Y(58));
  // ground
  g.strokeStyle = st.ink; g.lineWidth = 2.2;
  line(g, 60, gy, w - 60, gy);
  g.lineWidth = 0.6;
  for (let x = 60; x < w - 60; x += 12) line(g, x, gy, x - 8, gy + 8);
  // levels + dims
  levelMark(g, X(41), Y(195), '+195.00  APEX', st);
  levelMark(g, X(41), Y(174), '+174.00  TERRACE', st);
  levelMark(g, X(41), Y(18), '+18.00', st);
  levelMark(g, X(41), Y(0), '±0.00', st);
  dim(g, X(-10), gy + 34, X(10), gy + 34, '20.00', st);
  dim(g, X(-17.5), gy + 34, X(-10), gy + 34, '7.50', st);
  dim(g, X(-37.5), gy + 34, X(-17.5), gy + 34, '20.00', st);
  dim(g, X(-48), Y(0), X(-48), Y(157.5), '157.50', st);
  g.fillStyle = st.ink; g.font = `600 15px ${F_MONO}`; g.textAlign = 'left';
  g.fillText('FRONT ELEVATION', 52, 62);
  g.font = `500 11px ${F_MONO}`; g.fillStyle = st.faint;
  g.fillText('TOWERS A · B · C', 52, 80);
}

/** Typical floor plan of the centre tower (20 x 14 m). */
function drawPlan(g, w, h, st) {
  const s = Math.min((w - 300) / 20, (h - 250) / 14);
  const ox = w / 2 - 30, oy = h / 2 - 20;
  const X = (m) => ox + m * s, Y = (m) => oy + m * s;
  // grid
  g.strokeStyle = st.faint; g.lineWidth = 0.8; g.setLineDash([14, 4, 2, 4]);
  const gx = [-10, -5, 0, 5, 10], gz = [-7, -2.33, 2.33, 7];
  gx.forEach((x) => line(g, X(x), Y(-9.2), X(x), Y(8.6)));
  gz.forEach((z) => line(g, X(-12.2), Y(z), X(11.6), Y(z)));
  g.setLineDash([]);
  gx.forEach((x, i) => gridBubble(g, X(x), Y(-9.9), String.fromCharCode(65 + i), st));
  gz.forEach((z, i) => gridBubble(g, X(-12.9), Y(z), String(i + 1), st));
  // envelope (double line = curtain wall)
  g.strokeStyle = st.ink; g.lineWidth = 3;
  g.strokeRect(X(-10), Y(-7), 20 * s, 14 * s);
  g.lineWidth = 0.8;
  g.strokeRect(X(-10) + 5, Y(-7) + 5, 20 * s - 10, 14 * s - 10);
  // core
  g.fillStyle = st.fill; g.lineWidth = 2.4;
  g.fillRect(X(-3), Y(-7), 6 * s, 3.5 * s); g.strokeRect(X(-3), Y(-7), 6 * s, 3.5 * s);
  g.lineWidth = 0.9;
  line(g, X(-1), Y(-7), X(-1), Y(-3.5)); line(g, X(1), Y(-7), X(1), Y(-3.5));
  for (let i = 0; i < 9; i++) line(g, X(1.2) + i * 4.2, Y(-6.8), X(1.2) + i * 4.2, Y(-4.6)); // stair treads
  for (const cx of [-2, 0]) { g.strokeRect(X(cx - 0.8), Y(-6.6), 1.6 * s, 1.9 * s); line(g, X(cx - 0.8), Y(-6.6), X(cx + 0.8), Y(-4.7)); line(g, X(cx + 0.8), Y(-6.6), X(cx - 0.8), Y(-4.7)); }
  // columns
  g.fillStyle = st.ink;
  for (const [cx, cz] of [[-6.6, -4.8], [6.6, -4.8], [-9.3, 4.8], [9.3, 4.8]]) { g.beginPath(); g.arc(X(cx), Y(cz), 0.32 * s, 0, Math.PI * 2); g.fill(); }
  // furniture hints
  g.strokeStyle = st.faint; g.lineWidth = 1;
  g.strokeRect(X(3.6), Y(-0.6), 4.2 * s, 1.2 * s);
  g.strokeRect(X(-8.2), Y(0.2), 2.4 * s, 1.5 * s);
  g.beginPath(); g.arc(X(0), Y(2.4), 0.9 * s, 0, Math.PI * 2); g.stroke();
  // door swing
  g.beginPath(); g.arc(X(3), Y(-3.5), 1.0 * s, 0, Math.PI / 2); g.stroke();
  // dims
  dim(g, X(-10), Y(8.9), X(10), Y(8.9), '20.00', st);
  dim(g, X(11.9), Y(-7), X(11.9), Y(7), '14.00', st);
  dim(g, X(-3), Y(-8.2), X(3), Y(-8.2), '6.00', st);
  g.fillStyle = st.ink; g.font = `600 15px ${F_MONO}`; g.textAlign = 'left';
  g.fillText('TYPICAL FLOOR PLAN', 52, 62);
  g.font = `500 11px ${F_MONO}`; g.fillStyle = st.faint;
  g.fillText('TOWER B · LEVEL 02', 52, 80);
  // north arrow
  g.save(); g.translate(w - 90, 90); g.strokeStyle = st.ink; g.fillStyle = st.ink;
  g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.moveTo(0, -17); g.lineTo(6, 8); g.lineTo(0, 3); g.lineTo(-6, 8); g.closePath(); g.fill();
  g.font = `600 12px ${F_MONO}`; g.textAlign = 'center'; g.fillText('N', 0, -27); g.restore();
}

/** Section through the foundation: steel sheet piles, raft, bored piles. */
function drawSection(g, w, h, st) {
  const s = (w - 330) / 34;
  const ox = w / 2 - 40, oy = 250;
  const X = (m) => ox + m * s, Y = (m) => oy - m * s;
  // soil hatch
  g.strokeStyle = st.faint; g.lineWidth = 0.7;
  for (let x = -17; x <= 17; x += 0.55) {
    if (x > -10.9 && x < 10.9) { line(g, X(x), Y(-9.6), X(x) - 9, Y(-9.6) + 9); continue; }
    for (let y = 0; y > -15; y -= 2.2) line(g, X(x), Y(y), X(x) - 8, Y(y) + 8);
  }
  // ground line
  g.strokeStyle = st.ink; g.lineWidth = 2.2;
  line(g, X(-17), Y(0), X(-10.6), Y(0)); line(g, X(10.6), Y(0), X(17), Y(0));
  // sheet piles
  g.strokeStyle = st.accent; g.lineWidth = 3;
  line(g, X(-10.6), Y(0.4), X(-10.6), Y(-13.5)); line(g, X(10.6), Y(0.4), X(10.6), Y(-13.5));
  // raft + slabs
  g.fillStyle = st.fill; g.strokeStyle = st.ink; g.lineWidth = 2;
  g.fillRect(X(-10.3), Y(-8.4), 20.6 * s, 1.2 * s); g.strokeRect(X(-10.3), Y(-8.4), 20.6 * s, 1.2 * s);
  for (const y of [-4.2, 0]) { g.fillRect(X(-10.3), Y(y), 20.6 * s, 0.4 * s); g.strokeRect(X(-10.3), Y(y), 20.6 * s, 0.4 * s); }
  // columns
  g.lineWidth = 1.2;
  for (const cx of [-6.6, 6.6]) { g.strokeRect(X(cx - 0.4), Y(-0.4), 0.8 * s, 3.8 * s); g.strokeRect(X(cx - 0.4), Y(-4.6), 0.8 * s, 3.8 * s); }
  // bored piles
  for (const px of [-7.5, -2.5, 2.5, 7.5]) {
    g.fillRect(X(px - 0.5), Y(-9.6), 1.0 * s, 6.2 * s); g.strokeRect(X(px - 0.5), Y(-9.6), 1.0 * s, 6.2 * s);
  }
  levelMark(g, X(17.4), Y(0), '±0.00', st);
  levelMark(g, X(17.4), Y(-4.2), '−4.20  B1', st);
  levelMark(g, X(17.4), Y(-8.4), '−8.40  B2', st);
  dim(g, X(-10.6), Y(-17), X(10.6), Y(-17), '21.20', st);
  g.fillStyle = st.accent; g.font = `500 12px ${F_MONO}`; g.textAlign = 'right';
  g.fillText('STRUCTURAL SHEET PILES', X(-11.2), Y(-11.5));
  g.fillStyle = st.ink; g.font = `600 15px ${F_MONO}`; g.textAlign = 'left';
  g.fillText('SECTION A-A · FOUNDATION', 52, 62);
  g.font = `500 11px ${F_MONO}`; g.fillStyle = st.faint;
  g.fillText('RAFT 1200 · BORED PILES Ø1000', 52, 80);
}

const SHEETS = {
  elevation: [drawElevation, 'FRONT ELEVATION', 'A-201', '1:500'],
  plan: [drawPlan, 'TYPICAL FLOOR PLAN', 'A-102', '1:100'],
  section: [drawSection, 'FOUNDATION SECTION', 'S-301', '1:150'],
};

export function sheetTexture(kind, style = 'cyan') {
  const [c, g] = canvas(1448, 1024);
  const st = style === 'cyan' ? CYAN : PAPER;
  paperGrain(g, c.width, c.height, st, style === 'cyan' ? 0.05 : 0.5);
  g.save(); g.scale(1448 / 1024, 1448 / 1024);
  const [fn, title, sheet, scale] = SHEETS[kind];
  const w = 1024, h = 724;
  fn(g, w, h, st);
  titleBlock(g, w, h, st, title, sheet, scale);
  g.restore();
  return toTexture(c);
}

/** CAD workstation screen. */
export function screenTexture(kind) {
  const [c, g] = canvas(1280, 720);
  const st = SCREEN, w = 1280, h = 720;
  g.fillStyle = st.bg; g.fillRect(0, 0, w, h);
  // app chrome
  g.fillStyle = '#111923'; g.fillRect(0, 0, w, 38); g.fillRect(0, 38, 54, h - 38); g.fillRect(w - 250, 38, 250, h - 38);
  g.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 9; i++) g.fillRect(14, 58 + i * 44, 26, 26);
  g.fillStyle = st.faint; g.font = `500 13px ${F_MONO}`; g.textBaseline = 'middle';
  g.fillText('ASAS-TOWER-B.dwg', 70, 19);
  g.textAlign = 'right'; g.fillText(kind === 'plan' ? 'A-102 · 1:100' : kind === 'section' ? 'S-301 · 1:150' : 'A-201 · 1:500', w - 268, 19); g.textAlign = 'left';
  // properties panel
  g.fillStyle = st.faint; g.font = `500 11px ${F_MONO}`;
  ['LAYERS', 'A-WALL', 'A-GLAZ', 'S-COLS', 'S-SLAB', 'S-PILE', 'A-DIMS', 'A-ANNO'].forEach((t, i) => {
    g.fillStyle = i === 0 ? st.accent : st.faint;
    g.fillText(t, w - 232, 66 + i * 26);
    if (i > 0) { g.fillStyle = ['#e2cf96', '#7fb3d9', '#d98b6a', '#9fb0c2', '#c7a36a', '#6f8296', '#8c9aa8'][i - 1]; g.fillRect(w - 44, 60 + i * 26, 22, 10); }
  });
  g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(w - 232, 300, 214, 1);
  g.fillStyle = st.faint;
  ['X  12480.00', 'Y   7350.00', 'Z      0.00', 'LEN 20000.00', 'ANG    90.00'].forEach((t, i) => g.fillText(t, w - 232, 326 + i * 24));
  // drawing viewport
  g.save();
  g.beginPath(); g.rect(54, 38, w - 304, h - 38); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
  for (let x = 54; x < w; x += 32) line(g, x, 38, x, h);
  for (let y = 38; y < h; y += 32) line(g, 54, y, w, y);
  g.translate(40, 30); g.scale(0.94, 0.94);
  SHEETS[kind][0](g, 1024, 724, st);
  g.restore();
  // command line
  g.fillStyle = '#0d141c'; g.fillRect(54, h - 30, w - 304, 30);
  g.fillStyle = st.accent; g.font = `500 12px ${F_MONO}`;
  g.fillText('> DIMLINEAR  specify first extension line origin:', 68, h - 15);
  return toTexture(c);
}

/** Construction programme shown on the site office wall display. */
export function programmeTexture() {
  const [c, g] = canvas(1600, 900);
  const w = 1600, h = 900;
  g.fillStyle = '#080d13'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e2cf96'; g.font = `700 34px ${F_COND}`; g.textBaseline = 'middle';
  g.fillText('CONSTRUCTION PROGRAMME', 50, 58);
  g.fillStyle = 'rgba(214,226,240,0.5)'; g.font = `500 16px ${F_MONO}`;
  g.fillText('TOWER B · MASTER SCHEDULE', 52, 94);
  g.textAlign = 'right'; g.font = `600 22px ${F_KUFI}`; g.direction = 'rtl'; g.fillStyle = 'rgba(214,226,240,0.85)';
  g.fillText('البرنامج الزمني للتنفيذ', w - 50, 62);
  g.direction = 'ltr'; g.textAlign = 'left';
  const rows = [
    ['SITE SURVEY', 0.00, 0.08], ['SHEET PILING', 0.06, 0.2], ['EXCAVATION', 0.14, 0.3], ['RAFT FOUNDATION', 0.26, 0.4],
    ['BASEMENT B2–B1', 0.36, 0.5], ['STRUCTURE', 0.46, 0.78], ['FAÇADE', 0.6, 0.9], ['MEP', 0.55, 0.94], ['FINISHES', 0.7, 0.98], ['HANDOVER', 0.96, 1.0],
  ];
  const x0 = 330, x1 = w - 60, y0 = 150, rh = 66;
  g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 1;
  for (let i = 0; i <= 12; i++) { const x = x0 + ((x1 - x0) * i) / 12; line(g, x, y0 - 14, x, y0 + rows.length * rh); g.fillStyle = 'rgba(214,226,240,0.35)'; g.font = `500 13px ${F_MONO}`; if (i < 12) g.fillText('Q' + ((i % 4) + 1), x + 6, y0 - 24); }
  rows.forEach(([name, a, b], i) => {
    const y = y0 + i * rh;
    g.fillStyle = 'rgba(214,226,240,0.8)'; g.font = `500 17px ${F_MONO}`;
    g.fillText(name, 52, y + rh / 2 - 6);
    const done = i < 6 ? 1 : i === 6 ? 0.55 : i === 7 ? 0.4 : 0;
    const bx = x0 + (x1 - x0) * a, bw = (x1 - x0) * (b - a);
    g.fillStyle = 'rgba(214,226,240,0.12)'; g.fillRect(bx, y + 14, bw, 26);
    g.fillStyle = i === 1 ? '#e2cf96' : '#3f7fb5'; g.fillRect(bx, y + 14, bw * done, 26);
    line(g, 52, y + rh - 6, x1, y + rh - 6);
  });
  const today = x0 + (x1 - x0) * 0.72;
  g.strokeStyle = '#e5591a'; g.lineWidth = 2; line(g, today, y0 - 14, today, y0 + rows.length * rh);
  g.fillStyle = '#e5591a'; g.font = `600 13px ${F_MONO}`; g.fillText('TODAY', today + 8, y0 + rows.length * rh - 10);
  return toTexture(c);
}

/** Small gold annotation used on the section cut (level markers etc.). */
export function labelTexture(text, sub = '') {
  const [c, g] = canvas(768, 160);
  g.clearRect(0, 0, 768, 160);
  g.strokeStyle = '#e2cf96'; g.fillStyle = '#e2cf96'; g.lineWidth = 3;
  line(g, 10, 110, 758, 110);
  g.beginPath(); g.moveTo(60, 110); g.lineTo(34, 70); g.lineTo(86, 70); g.closePath(); g.stroke();
  g.font = `500 52px ${F_MONO}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillText(text, 112, 96);
  if (sub) { g.font = `500 26px ${F_MONO}`; g.fillStyle = 'rgba(226,207,150,0.75)'; g.fillText(sub, 112, 148); }
  const t = toTexture(c);
  return t;
}

/** Museum plaque for the gallery. */
export function plaqueTexture(title, sub, no) {
  const [c, g] = canvas(768, 384);
  g.fillStyle = '#ece8dd'; g.fillRect(0, 0, 768, 384);
  g.fillStyle = '#9a7f2e'; g.font = `600 30px ${F_MONO}`; g.textBaseline = 'top'; g.textAlign = 'left';
  g.fillText(no, 44, 40);
  g.fillStyle = '#15202c'; g.direction = 'rtl'; g.textAlign = 'right';
  g.font = `700 52px ${F_KUFI}`; g.fillText(title, 724, 110);
  g.font = `400 32px ${F_KUFI}`; g.fillStyle = '#4a5663'; g.fillText(sub, 724, 210);
  g.fillStyle = '#9a7f2e'; g.fillRect(44, 330, 680, 3);
  return toTexture(c);
}

/** Lit-office pattern for the tower façades (emissive map). */
export function windowsTexture(seed = 7) {
  const cols = 16, rows = 32, cw = 64, ch = 64;
  const [c, g] = canvas(cols * cw, rows * ch);
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < rows; y++) {
    const floorOn = r() < 0.14; // some floors fully lit (late shift)
    for (let x = 0; x < cols; x++) {
      const px = x * cw, py = y * ch;
      const lit = floorOn ? r() < 0.92 : r() < 0.3;
      if (!lit) {
        // dark room: a faint sky reflection only
        const gr = g.createLinearGradient(0, py, 0, py + ch);
        gr.addColorStop(0, `rgba(70,95,130,${0.05 + r() * 0.07})`); gr.addColorStop(1, 'rgba(20,30,45,0.02)');
        g.fillStyle = gr; g.fillRect(px + 3, py + 8, cw - 6, ch - 14);
        continue;
      }
      const warm = r(), b = 0.5 + r() * 0.5;
      const col = warm < 0.7 ? [255, 206 + r() * 24, 140 + r() * 40] : warm < 0.9 ? [255, 236, 208] : [196, 222, 255];
      const rgb = (k) => `rgb(${col.map((v) => Math.round(Math.min(255, v * b * k))).join(',')})`;
      // lit room: bright ceiling fading down to the furniture line
      const gr = g.createLinearGradient(0, py + 8, 0, py + ch - 6);
      gr.addColorStop(0, rgb(1.0)); gr.addColorStop(0.55, rgb(0.72)); gr.addColorStop(1, rgb(0.34));
      g.fillStyle = gr; g.fillRect(px + 3, py + 8, cw - 6, ch - 14);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(px + 8, py + 10, cw - 16, 3); // luminaire
      // soft partition / column shadows
      for (let k = 0; k < 2; k++) { g.fillStyle = `rgba(0,0,0,${0.12 + r() * 0.16})`; g.fillRect(px + 6 + r() * (cw - 20), py + 8, 3 + r() * 5, ch - 14); }
      if (r() < 0.28) { const bh = 6 + r() * 22; g.fillStyle = 'rgba(8,10,14,0.55)'; g.fillRect(px + 3, py + 8, cw - 6, bh); } // blinds
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / (cols * 2.5), 1 / (rows * 4));
  t.anisotropy = 8;
  return t;
}

/** Parking bay markings + arrows for basement B1. */
export function parkingTexture() {
  const [c, g] = canvas(1024, 716);
  g.clearRect(0, 0, 1024, 716);
  g.strokeStyle = 'rgba(240,240,235,0.85)'; g.lineWidth = 6;
  for (let i = 0; i <= 8; i++) { const x = 20 + i * 123; line(g, x, 20, x, 250); line(g, x, 466, x, 696); }
  line(g, 20, 20, 1004, 20); line(g, 20, 696, 1004, 696);
  g.fillStyle = 'rgba(240,240,235,0.8)';
  g.beginPath(); g.moveTo(420, 358); g.lineTo(560, 358); g.lineTo(560, 338); g.lineTo(604, 368); g.lineTo(560, 398); g.lineTo(560, 378); g.lineTo(420, 378); g.closePath(); g.fill();
  return toTexture(c);
}
