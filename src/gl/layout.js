// Single source of truth for the building's dimensions (metres).
// The three towers reproduce the proportions of the Asas Al-Iraq mark:
// 1 logo unit = 0.5 m, bars 40u wide, 15u apart, centre apex at 390u.

export const TOWER = { halfW: 10, halfD: 7, gap: 7.5 };

// Finished floor levels of the "story" storeys in the centre tower.
export const LV = {
  pileTip: -24,
  raftBot: -9.6,
  b2: -8.4,
  b1: -4.2,
  g: 0,
  l1: 5.4,
  l2: 9.6,
  l3: 13.8,
  l4: 18,
};

export const SLAB = 0.4;

// Typical office floors above the story storeys.
export const GEN = { y0: 18, fh: 4, n: 39 };
export const ROOF = GEN.y0 + GEN.fh * GEN.n; // 174 – sky terrace
export const EAVE = 185;
export const APEX = 195;

// Side towers: sloped crowns, higher on the inner edge (as in the mark).
export const SIDE = { inner: 175, outer: 157.5, x0: TOWER.halfW + TOWER.gap, x1: TOWER.halfW + TOWER.gap + TOWER.halfW * 2 };

// The arc of the mark, standing behind the towers.
export const RING = { cy: 77.5, rOuter: 77.5, rInner: 59, gapDeg: 40, z: 15, notch: 12.8 };

export const BRAND = {
  gold: 0xb6a76d,
  goldBright: 0xe2cf96,
  navy: 0x0a3d69,
  ink: 0x050b14,
};
