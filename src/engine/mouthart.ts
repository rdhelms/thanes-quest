// The ways down out past the first wall, one to each of the four far countries, and what stands in the
// first room of each (mouths.ts has the rooms, and game/data/mouths.ts what is in them): a great tree
// blown over, with a hole where its roots were; a roof sticking up out of a lake; a hill split from top
// to bottom; and a chimney with nothing under it. Fetched with the rest of what is under the ground
// (src/game/under.ts), and registered by importing it. As in deeplands.ts, y is the floor line for
// anything against the back wall of a room, and the foot of everything else.

import { LAYERS } from './layers';
import { clamp, fbm, hash2, lerp, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { PW, Scene, line } from './scene';
import type { LayerDef, PropDef } from './types';

type P = PropDef;

// ---------------------------------------------------------------------------------------------
// Out in the country

/** A great tree, down, seen from the root end: a wheel of earth and roots as high as a house, the trunk going away behind it, and the hole it came out of. */
function rootPlate(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = (p.h ?? 84) * 0.82;
  const way = p.v === 'left' ? -1 : 1;
  const r = h / 2;
  const cy = y - r + 3;
  // The trunk, behind it: thick as a man is tall, going off to one side and thinning, until it is lost in its own boughs.
  for (let k = 0; k < 112; k++) {
    const t = k / 112;
    const thick = lerp(16, 2, t * t);
    const mid = cy + 10 - 9 * t;
    const px = x + way * k;
    for (let j = Math.round(-thick); j <= thick; j++) {
      const n = j / thick;
      const snow = n < -0.78 + 0.3 * (vnoise(k * 0.11, 3, 611) - 0.5);
      const bark = fbm(k * 0.05, j * 0.7, 612, 3) - 0.5;
      sc.put(px, mid + j, snow ? R.snow : R.wood, snow ? 0.72 : 0.4 - 0.24 * n + 0.4 * bark, y - 3);
    }
  }
  for (let k = 0; k < 9; k++) {
    const t = 0.36 + 0.075 * k;
    const [px, mid] = [x + way * 112 * t, cy + 10 - 9 * t];
    const up = k % 3 === 2 ? -0.5 : 1;
    const [bx, by] = [px + way * (10 + 10 * hash2(k, 1, 613)), mid - up * (16 + 18 * hash2(k, 2, 613))];
    line(sc, px, mid, bx, by, R.wood, 0.3, y - 3, 2.6);
    line(sc, bx, by, bx + way * 9, by - up * 7, R.wood, 0.34, y - 3, 1.3);
    line(sc, bx, by, bx + way * 2, by - up * 11, R.wood, 0.34, y - 3, 1.2);
    // The needles that are left on it, gone brown.
    for (let n = 0; n < 46; n++) {
      const u = hash2(n, k, 618);
      const [nx, ny] = [lerp(px, bx + way * 7, u) + (hash2(n, k, 619) - 0.5) * 15, lerp(mid, by - up * 8, u) + hash2(n, k, 620) * 8];
      if (u > 0.3) sc.put(nx, ny, n % 4 ? R.pine : R.leather, 0.24 + 0.24 * hash2(n, k, 622), y - 3);
    }
  }
  // The plate of it: earth, with stones held in it, and the roots coming out all round like the spokes of a wheel.
  for (let py = Math.floor(cy - r - 6); py < y; py++)
    for (let px = Math.floor(x - r - 8); px <= x + r + 8; px++) {
      const [dx, dy] = [px - x, py - cy];
      const ang = Math.atan2(dy, dx);
      const d = Math.hypot(dx, dy) / (r * (0.84 + 0.26 * vnoise(ang * 2.6 + 9, 1, 614)));
      if (d > 1) continue;
      const clod = fbm(px * 0.12, py * 0.12, 615, 3) - 0.5;
      const stone = fbm(px * 0.17, py * 0.17, 616, 2) > 0.66;
      const lit = 0.38 - 0.13 * (dx / r) - 0.14 * (dy / r) + 0.5 * clod - (d > 0.93 ? 0.1 : 0);
      if (d > 0.82 && dy < -r * 0.45) sc.put(px, py, R.snow, 0.9 - 0.12 * (dx / r), y);
      else sc.put(px, py, stone ? R.rock : R.earth, stone ? lit + 0.14 : lit, y);
    }
  for (let k = 0; k < 17; k++) {
    const a = (k / 17) * Math.PI * 2 + 0.5 * hash2(k, 1, 617);
    if (Math.sin(a) > 0.86) continue;
    const long = r * (0.95 + 0.42 * hash2(k, 2, 617));
    const bend = (hash2(k, 3, 617) - 0.5) * 0.7;
    let [px, py] = [x + Math.cos(a) * r * 0.16, cy + Math.sin(a) * r * 0.16];
    for (let s = 1; s <= 7; s++) {
      const t = s / 7;
      const [nx, ny] = [x + Math.cos(a + bend * t) * long * t, cy + Math.sin(a + bend * t) * long * t];
      if (ny < y) line(sc, px, py, nx, ny, R.wood, 0.46 - 0.12 * Math.cos(a - 0.6) - 0.1 * t, y, lerp(4.4, 1, t));
      [px, py] = [nx, ny];
    }
  }
  for (let py = Math.floor(cy - 7); py <= cy + 7; py++)
    for (let px = x - 7; px <= x + 7; px++) if (Math.hypot(px - x, py - cy) < 6.5) sc.put(px, py, R.wood, 0.5 - 0.03 * (px - x) + 0.08 * Math.sin(Math.hypot(px - x, py - cy) * 2.6), y);
  hole(sc, x, y, 11, 19);
  sc.blockEllipse(x, y - 3, r + 2, 5);
  sc.blockRect(Math.min(x, x + way * 104), y - 12, Math.max(x, x + way * 104), y - 6);
}

/** Black, with a broken edge: somewhere to go in. */
function hole(sc: Scene, x: number, y: number, hw: number, h: number): void {
  for (let py = y - h; py <= y; py++)
    for (let px = x - hw; px <= x + hw; px++) {
      const d = Math.hypot((px - x) / hw, (py - y) / h) + 0.22 * (vnoise(px * 0.4, py * 0.4, 621) - 0.5);
      if (d < 0.94) sc.put(px, py, R.ink, 0, y);
    }
}

/** The end of a great roof, and nothing under it but ice: the hall is down there, with a lake over it. */
function gable(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = (p.h ?? 84) * 0.74;
  const hw = 38;
  // The lake, frozen, with the ice pushed up in slabs where it has worked against the timbers.
  for (let py = y - 9; py <= y + 11; py++)
    for (let px = x - 78; px <= x + 78; px++) {
      const d = Math.hypot((px - x) / 78, (py - y - 1) / 10) + 0.14 * (fbm(px * 0.07, py * 0.2, 631, 2) - 0.5);
      if (d > 1) continue;
      const crack = Math.abs(fbm(px * 0.05, py * 0.16, 632, 3) - 0.5) < 0.012;
      sc.put(px, py, d > 0.9 ? R.snow : crack ? R.white : R.ice, d > 0.9 ? 0.8 : crack ? 0.9 : 0.34 + 0.2 * vnoise(px * 0.06 + py * 0.4, py * 0.5, 633));
    }
  const lean = 5;
  for (let py = Math.floor(y - h - 6); py < y; py++) {
    const up = (y - py) / h;
    const mid = x + lean * up;
    const half = hw * (1 - up);
    for (let px = Math.floor(mid - half - 8); px <= mid + half + 26; px++) {
      const n = px - mid;
      const eave = Math.abs(Math.abs(n) - half) < 3.6 && up < 1.03;
      if (n > half + 3 && n < half + 24 - 10 * up && up < 0.97) {
        // The slope of the roof going away behind, under its snow, with the shingles showing through.
        const bare = fbm(px * 0.07, py * 0.12, 634, 3) > 0.56;
        const course = (py + Math.floor(px * 0.5)) % 5 === 0;
        sc.put(px, py, bare ? R.wood : R.snow, bare ? (course ? 0.12 : 0.3) : (course ? 0.4 : 0.52) - 0.008 * (n - half) + 0.06 * hash2(px >> 1, py >> 1, 635), y - 2);
      } else if (eave) {
        const snow = Math.abs(n) > half + 0.6;
        sc.put(px, py, snow ? R.snow : R.wood, snow ? (n < 0 ? 0.96 : 0.76) : 0.54 - 0.003 * n, y);
      } else if (Math.abs(n) < half) {
        // Upright boards, green at the foot where the lake has been.
        const b = Math.floor((n + 60) / 6);
        const seam = (Math.floor(n) + 60) % 6 === 0;
        const wet = up < 0.2 + 0.08 * vnoise(b, 1, 636);
        sc.put(px, py, wet ? R.ice : R.wood, wet ? 0.5 + 0.1 * hash2(b, py, 637) : (seam ? 0.14 : 0.34 + 0.12 * (hash2(b, 2, 637) - 0.5) - 0.002 * n + 0.1 * (fbm(px * 0.5, py * 0.06, 638, 2) - 0.5)), y);
      }
    }
  }
  // The two boards crossed over the ridge, cut into horses' heads.
  const [tx, ty] = [x + lean, y - h];
  for (const s of [-1, 1]) {
    line(sc, tx - s * 4, ty + 5, tx + s * 9, ty - 11, R.wood, 0.5, y, 2.6);
    line(sc, tx + s * 9, ty - 11, tx + s * 15, ty - 9, R.wood, 0.5, y, 2.6);
    sc.put(tx + s * 8, ty - 14, R.wood, 0.5, y);
  }
  // A loft door, with its own small lintel, gone.
  const dy = y - 1;
  for (let py = dy - 20; py <= dy; py++) for (let px = x - 8; px <= x + 9; px++) sc.put(px, py, Math.abs(px - x) > 6 || py < dy - 18 ? R.wood : R.ink, Math.abs(px - x) > 6 || py < dy - 18 ? 0.62 : 0, y);
  for (let k = 0; k < 9; k++) {
    const sx = x + (k < 4 ? -48 + k * 9 : 18 + (k - 4) * 10) + 4 * hash2(k, 1, 639);
    const tall = 5 + 9 * hash2(k, 2, 639);
    for (let j = 0; j < tall; j++) for (let i = 0; i < 9 - (j / tall) * 6; i++) sc.put(sx + i + j * 0.5, y + 1 - j, R.ice, 0.62 + 0.3 * (j / tall) - 0.04 * i, y + 1);
  }
  sc.blockEllipse(x + 4, y - 3, hw + 8, 5);
}

/** A hill of bare rock, split from the top of it to the bottom, and snow blowing out of the split. */
function cleft(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 96;
  const hw = 58;
  const at = (t: number): number => 8 * Math.sin(t * 5.2) + 5 * Math.sin(t * 13 + 1) + 3 * (vnoise(t * 22, 3, 640) - 0.5);
  for (let px = x - hw; px <= x + hw; px++) {
    const n = (px - x) / hw;
    const crown = (1 - Math.abs(n) ** 1.9) * (0.62 + 0.38 * vnoise(px * 0.075, 1, 641)) + 0.09 * vnoise(px * 0.36, 5, 641);
    // It has settled since: one half stands a man's height lower than the other.
    const top = y - h * clamp(crown + (px > x + at(0.8) ? -0.12 : 0.04));
    for (let py = Math.floor(top); py < y - 2 * n * n; py++) {
      const t = (y - py) / h;
      const wide = 3.5 + 5.5 * t * t + (t < 0.26 ? 5 * (1 - t / 0.26) : 0) + 1.6 * (hash2(1, py >> 2, 642) - 0.5);
      const off = px - x - at(t) + at(0);
      const d = py - top;
      if (Math.abs(off) < wide) {
        if (t > 0.84) continue;
        // Far enough in, there is a little light from somewhere over it.
        sc.put(px, py, t > 0.6 && Math.abs(off) < 1.6 ? R.stone : R.ink, t > 0.6 && Math.abs(off) < 1.6 ? 0.1 : 0, y);
        continue;
      }
      const face = vnoise(px * 0.14 + py * 0.05, py * 0.1, 643);
      const crackle = Math.abs(vnoise(px * 0.25, py * 0.06, 644) - 0.5) < 0.035;
      let s = 0.5 - 0.26 * n + (face - 0.5) * 0.44 + (fbm(px * 0.3, py * 0.3, 645, 2) - 0.5) * 0.16;
      if (Math.abs(off) < wide + 3) s += off < 0 ? -0.16 : 0.24;
      if (crackle) s *= 0.5;
      const lit = n < 0.2;
      if (d < 2.5 + 2 * vnoise(px * 0.3, 1, 646)) sc.put(px, py, R.snow, lit ? 0.97 : 0.68, y);
      else if (d > 6 && Math.abs(off) > wide + 3 && vnoise(px * 0.13, py * 0.5, 647) > 0.78) sc.put(px, py, R.snow, lit ? 0.9 : 0.62, y);
      else sc.put(px, py, R.rock, s, y);
    }
  }
  // Snow, coming out of it along the ground in a long tongue.
  for (let py = y - 5; py < y + 13; py++)
    for (let px = x - 20; px <= x + 70; px++) {
      const u = (px - x) / 70;
      const d = Math.abs(py - y - 4 - 3 * u) / (4 + 6 * Math.max(0, u));
      if (d < 1 && px > x - 14 && hash2(px >> 2, py, 646) > 0.35 + 0.5 * Math.max(0, u)) sc.put(px, py, R.snow, 0.97 - 0.1 * d, 0);
    }
  sc.blockEllipse(x, y - 4, hw, 6);
}

/** A chimney, of black stone, with an iron door in the foot of it, and a fire at the bottom of it that nobody has seen. */
function stack(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = (p.h ?? 96) * 0.94;
  for (let py = Math.floor(y - h); py < y; py++) {
    const t = (y - py) / h;
    const cap = t > 0.93;
    const half = lerp(17, 9.5, t) + (cap ? 3 : 0) + (t < 0.1 ? 3 : 0);
    for (let px = Math.floor(x - half); px <= x + half; px++) {
      const n = (px - x) / half;
      const row = Math.floor(py / 5);
      const joint = ((py % 5) + 5) % 5 === 0 || (px + (row & 1 ? 5 : 0) + 100) % 10 === 0;
      const soot = t > 0.6 ? (t - 0.6) * 0.5 : 0;
      const s = 0.46 - 0.24 * n + 0.14 * (hash2(Math.floor((px + (row & 1 ? 5 : 0)) / 10), row, 651) - 0.5) - soot;
      sc.put(px, py, R.rock, joint ? s * 0.5 : s, y);
      if (y - py < 4 && Math.abs(n) > 0.6) sc.put(px, py, R.snow, 0.8, y);
    }
  }
  // The door it is fed by: ajar, on a red dark.
  for (let py = y - 23; py < y; py++)
    for (let px = x - 9; px <= x + 9; px++) {
      const arch = py < y - 14 ? Math.hypot(px - x, py - (y - 14)) : Math.abs(px - x);
      if (arch > 9) continue;
      const deep = clamp((y - py) / 22);
      sc.put(px, py, arch > 7.4 ? R.metal : R.fire, arch > 7.4 ? 0.5 : 0.1 + 0.34 * (1 - deep) + 0.1 * hash2(px, py, 652), y);
    }
  for (let py = y - 21; py < y; py++) for (let px = x + 8; px < x + 17; px++) sc.put(px, py - (px - x - 8) * 0.2, R.metal, (py - y + 21) % 7 === 0 ? 0.6 : 0.34 - 0.015 * (px - x), y + 1);
  // Bare ground all round the foot of it, where no snow has lain in a long time.
  for (let py = y - 6; py < y + 11; py++)
    for (let px = x - 46; px <= x + 46; px++) {
      const d = Math.hypot((px - x) / 46, (py - y - 1) / 10) + 0.3 * (fbm(px * 0.09, py * 0.2, 653, 2) - 0.5);
      if (d < 0.9 && !(sc.pri[py * PW + clamp(px, 0, PW - 1)] > 0)) sc.put(px, py, R.rock, 0.2 + 0.12 * hash2(px >> 1, py, 654));
    }
  sc.flames.push({ x, y, up: h - 2, size: 0.6 });
  sc.blockEllipse(x, y - 3, 20, 5);
}

// ---------------------------------------------------------------------------------------------
// Inside: the way out to the day, and the way on down

const EDGE: Record<string, number> = { root: R.earth, ice: R.stone, rock: R.rock, slag: R.rock };

/** The way back up: a break in the wall with the sky in it, and steps cut up to it. `v`: what it is a break in; `n`: it is night. */
function dayBreak(sc: Scene, p: P): void {
  const { x, y } = p;
  const v = String(p.v ?? 'root');
  const tall = 62;
  const at = (up: number): number => 7 * Math.sin(up * 0.05 + 2);
  for (let py = y - tall - 4; py < y; py++) {
    const up = y - py;
    const hw = (up > tall * 0.55 ? 17 * Math.sqrt(clamp(1 - ((up - tall * 0.55) / (tall * 0.45)) ** 2)) : 17) + 5 * (vnoise(py * 0.17, 2, 661) - 0.5);
    for (let px = Math.floor(x - hw - 4); px <= x + hw + 4; px++) {
      const n = px - x - at(up);
      if (Math.abs(n) > hw) {
        if (Math.abs(n) < hw + 4 && up < tall) sc.put(px, py, EDGE[v] ?? R.rock, 0.5 + 0.16 * Math.sign(-n) + 0.12 * hash2(px >> 1, py >> 1, 662), y);
        continue;
      }
      // Steps, cut in packed snow (or black stone), and over them the open air.
      const step = Math.floor(up / 7);
      const tread = up % 7 === 6;
      if (up < 36) sc.put(px, py, v === 'slag' ? R.rock : R.snow, (p.n ? -0.2 : 0) + (v === 'slag' ? (tread ? 0.72 : 0.26 + 0.04 * step) : tread ? 0.99 : 0.5 + 0.05 * step + 0.05 * hash2(px, py, 663)), y);
      else sc.put(px, py, p.n ? R.water : R.ice, p.n ? 0.04 : 0.76 + 0.2 * ((up - 36) / 26), y);
    }
  }
}

/** The way on down: a break in the wall going the other way, with steps into the dark. */
function darkBreak(sc: Scene, p: P): void {
  const { x, y } = p;
  const v = String(p.v ?? 'root');
  const tall = 48;
  for (let py = y - tall - 3; py < y + 3; py++) {
    const up = y - py;
    const hw = (up > 26 ? 15 * Math.sqrt(clamp(1 - ((up - 26) / (tall - 26)) ** 2)) : 15) + 4 * (vnoise(py * 0.21, 5, 671) - 0.5);
    for (let px = Math.floor(x - hw - 4); px <= x + hw + 4; px++) {
      const n = px - x;
      if (Math.abs(n) > hw) {
        if (up >= 0) sc.put(px, py, EDGE[v] ?? R.rock, 0.36 + 0.2 * Math.sign(-n) + 0.14 * hash2(px >> 1, py >> 1, 672), y);
        continue;
      }
      const step = up < 1 ? 0 : Math.floor(up / 5);
      if (up < 15) sc.put(px, py, EDGE[v] ?? R.rock, up % 5 === 0 ? 0.5 - 0.13 * step : 0.24 - 0.07 * step, y);
      else sc.put(px, py, R.ink, 0, y);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Inside: what is there

/** Under a great roof, from within: boards, and the rafters coming down either side of a tie-beam. */
function loftWall(sc: Scene, fl: number, seed: number): void {
  for (let y = 0; y < fl; y++)
    for (let x = 0; x < PW; x++) {
      const b = Math.floor((x + 3 * Math.sin(y * 0.05)) / 13);
      const seam = Math.floor((x - 1 + 3 * Math.sin(y * 0.05)) / 13) !== b;
      const damp = fbm(x * 0.03, y * 0.05, seed + 681, 3) + 0.5 * (y / fl) ** 3;
      let s = 0.28 + 0.14 * (hash2(b, 1, seed + 682) - 0.5) + 0.22 * (fbm(x * 0.4, y * 0.035, seed + 683, 3) - 0.5) - (y < 18 ? 0.1 : 0);
      if (seam) s = 0.06;
      sc.put(x, y, damp > 0.78 ? R.ice : R.wood, damp > 0.78 ? 0.34 + s : s);
    }
  for (let k = 0; k < 7; k++) {
    const foot = -6 + k * 55;
    const [ax, bx] = [foot, 160 + (foot - 160) * 0.62];
    for (const [d, s] of [[2, 0.12], [0, 0.44], [-1, 0.6]] as const) line(sc, ax + d, fl, bx + d, -2, R.wood, s, 0, d ? 1.6 : 6);
  }
  for (let y = 26; y < 36; y++) for (let x = 0; x < PW; x++) sc.put(x, y, R.wood, y === 26 ? 0.66 : y > 33 ? 0.14 : 0.42 + 0.1 * (fbm(x * 0.06, y * 0.6, seed + 684, 2) - 0.5));
  for (let x = 0; x < PW; x++) if (fbm(x * 0.05, 1, seed + 685, 2) > 0.52) for (let y = 24; y < 27; y++) sc.put(x, y, R.snow, 0.7);
}

/** A boat, slung by ropes from the beams over it. `v: 'down'`: on its side on the ice, with the ropes hanging. */
function slungBoat(sc: Scene, p: P): void {
  const { x, y } = p;
  const down = p.v === 'down';
  const cy = down ? y - 8 : y - 58;
  const hw = 44;
  if (down) sc.shadowEllipse(x, y, hw, 7);
  for (const s of [-1, 1]) line(sc, x + s * 28, 34, x + s * (down ? 31 : 28), down ? 56 : cy - 5, R.thatch, 0.6, y, 1.4);
  for (let px = x - hw; px <= x + hw; px++) {
    const n = (px - x) / hw;
    const sheer = 9 * n * n * Math.abs(n);
    const deep = 13 * Math.sqrt(Math.max(0, 1 - n * n)) + 2;
    for (let j = 0; j < deep; j++) {
      const strake = Math.floor(j / 3.4);
      const lap = Math.floor((j + 1) / 3.4) !== strake;
      sc.put(px, cy - sheer + j - 4, R.wood, (j < 1.6 ? 0.76 : 0.54 - 0.055 * strake) - 0.1 * n - (lap ? 0.18 : 0), y);
    }
  }
  for (const s of [-1, 1]) line(sc, x + s * hw, cy - 13, x + s * (hw + 5), cy - 23, R.wood, 0.62, y, 2.4);
  if (down) {
    line(sc, x - 36, y + 3, x + 24, y + 6, R.wood, 0.5, y + 6, 1.8);
    sc.blockEllipse(x, y - 3, hw, 5);
  }
}

/** Nets, hung up to dry a very long time ago, and frozen as they hung. */
function hungNets(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = (p.w ?? 80) / 2;
  for (let px = x - hw; px <= x + hw; px++) {
    const n = (px - x) / hw;
    const top = 30 + 12 * (1 - (((n + 1) * 1.5) % 1 - 0.5) ** 2 * 4) * 0.8;
    const foot = y - 14 - 12 * Math.abs(Math.sin(n * 4 + (p.seed ?? 0)));
    for (let py = Math.floor(top); py < foot; py++) {
      const [u, v] = [(px + py * 0.8 + 400) % 7, (px - py * 0.8 + 800) % 7];
      if (u < 1.1 || v < 1.1) sc.put(px, py, R.thatch, 0.5 - 0.1 * n, 0);
      else if (vnoise(px * 0.09, py * 0.05, 691) > 0.6) sc.put(px, py, R.ice, 0.56, 0);
    }
    if (Math.floor(px) % 9 === 0) for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) sc.put(px + i, foot + j - 2, R.rock, 0.5 - 0.1 * i, 0);
  }
}

/** Something under the ice of the floor: a chest, seen from over it. `v: 'open'`: the hole somebody made to get at it. */
function underIce(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 9; py <= y + 9; py++)
    for (let px = x - 24; px <= x + 24; px++) {
      const d = Math.hypot((px - x) / 24, (py - y) / 9);
      if (d > 1) continue;
      if (p.v === 'open') sc.put(px, py, d > 0.8 ? R.ice : R.water, d > 0.8 ? 0.9 : 0.16 + 0.1 * vnoise(px * 0.2, py * 0.6, 701));
      else {
        const box = Math.abs(px - x) < 12 && Math.abs(py - y) < 5;
        const band = box && (Math.abs(px - x) === 7 || Math.abs(py - y) === 4);
        sc.put(px, py, box ? (band ? R.metal : R.wood) : R.water, box ? (band ? 0.42 : 0.3) : 0.3 + 0.12 * (1 - d) + (Math.abs(px - x + (py - y) * 2) % 17 < 1 ? 0.4 : 0));
      }
    }
}

/** A crooked line of sky, a long way up, between two walls that nearly touch. `n`: it is night. */
function skyLine(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = 0; py < y; py++) {
    const t = 1 - py / y;
    const cx = x + 15 * Math.sin(py * 0.052) + 7 * Math.sin(py * 0.15);
    const hw = 1 + 8 * t * t;
    for (let px = Math.floor(cx - hw - 12); px <= cx + hw + 12; px++) {
      const d = Math.abs(px - cx) - hw;
      if (d < 0) sc.put(px, py, p.n ? R.water : R.ice, p.n ? 0.04 : 0.55 + 0.42 * t);
      else if (d < 2) sc.put(px, py, R.snow, (p.n ? 0.24 : 0.5) + 0.3 * t);
      else sc.put(px, py, R.rock, 0.12 + 0.03 * d);
    }
  }
}

/** A rope down the face of the rock to a ledge, with a pack on it. `v: 'bare'`: and no pack. */
function ropeLedge(sc: Scene, p: P): void {
  const { x, y } = p;
  const ly = y - 42;
  for (let px = x - 22; px <= x + 22; px++) {
    const deep = 5 + 13 * (1 - Math.abs(px - x) / 23) * (0.6 + 0.6 * vnoise(px * 0.3, 2, 706));
    for (let j = 0; j < deep; j++) sc.put(px, ly + j, j < 2 ? R.snow : R.rock, j < 2 ? 0.92 : 0.62 - 0.035 * j + 0.1 * hash2(px >> 2, j >> 1, 707), 1);
  }
  line(sc, x + 15, 0, x + 13, ly, R.thatch, 0.62, 1, 1.4);
  line(sc, x + 13, ly, x + 17, y - 8, R.thatch, 0.52, 1, 1.4);
  for (let j = 10; j < y - 10; j += 9) sc.put(x + 14, j, R.thatch, 0.9, 1);
  if (p.v === 'bare') return;
  pack(sc, x - 5, ly, 1);
}

/** A pack, buckled, with a blanket rolled on the top of it. */
function pack(sc: Scene, x: number, y: number, base: number): void {
  for (let j = 0; j < 13; j++) for (let i = -7; i <= 7; i++) if (Math.abs(i) < 7.5 - 0.3 * Math.abs(j - 5)) sc.put(x + i, y - j, R.leather, (j > 7 ? 0.7 : 0.52) - 0.03 * i - (Math.abs(i) === 4 ? 0.2 : 0) - (j === 7 ? 0.24 : 0), base);
  for (let j = 13; j < 17; j++) for (let i = -8; i <= 8; i++) sc.put(x + i, y - j, R.red, 0.62 - 0.1 * (16 - j) - 0.02 * i, base);
  for (const i of [-4, 4]) sc.put(x + i, y - 5, R.metal, 0.9, base);
}

/** Three who stood too close to the ice, a long time ago. `v: 'out'`: the shapes of them, left behind in it. */
function iceMen(sc: Scene, p: P): void {
  const { x, y } = p;
  const out = p.v === 'out';
  for (let py = y - 66; py < y + 2; py++)
    for (let px = x - 46; px <= x + 46; px++) {
      const d = Math.hypot((px - x) / 46, (py - y + 26) / 42) + 0.12 * (fbm(px * 0.09, py * 0.05, 711, 2) - 0.5);
      if (d > 1) continue;
      // Three of them, no two of a height: hoods, and long coats, seen through a hand's breadth of ice that bends them.
      let man = 0;
      for (const [k, mx, tall] of [[0, -25, 0.94], [1, 0, 1.06], [2, 25, 0.88]] as const) {
        const u = (y - py - 3) / tall;
        const dx = px - x - mx + 1.4 * Math.sin(py * 0.3 + k * 2);
        const ax = Math.abs(dx);
        if (u < 0 || u > 50) continue;
        const coat = u < 12 ? (ax > 1 && ax < 5.4 ? 1 : 0) : u < 37 ? (ax < 9.6 - 0.1 * (u - 12) + (u < 16 ? 1 : 0) ? 1 : 0) : 0;
        const hood = Math.hypot(dx - (k === 2 ? 1.6 : 0), (u - 41) * 0.9) < 5.6 ? 1 : 0;
        const face = Math.hypot(dx - (k === 2 ? 2.4 : 0), u - 40) < 2.9 ? 2 : 0;
        // The middle one has an arm out, down toward whoever left him holding a rope.
        const arm = k === 1 && dx < -5 && dx > -13 && Math.abs(u - 26 - (dx + 5) * 0.9) < 2.6 ? 1 : 0;
        man = Math.max(man, coat, hood, face, arm, coat && ax < 1 && u > 14 ? 3 : 0);
      }
      const ridge = 0.1 * Math.sin(px * 0.37 + 5 * fbm(px * 0.05, py * 0.03, 712, 2));
      if (man) sc.put(px, py, out ? R.ink : man === 2 ? R.cream : R.water, out ? 0 : (man === 2 ? 0.3 : man === 3 ? 0.02 : 0.14) + 0.7 * ridge + 0.1 * vnoise(px * 0.3, py * 0.3, 714), 1);
      else sc.put(px, py, R.ice, (d > 0.93 ? 0.84 : 0.4 + ridge + 0.16 * (1 - d)) + (hash2(px >> 1, py >> 3, 713) > 0.97 ? 0.3 : 0), 1);
    }
}

/** Reindeer, a great many winters of them: what falls into a crack in a hill stays there. */
function boneHeap(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 44;
  sc.shadowEllipse(x, y, w, 6);
  for (let k = 0; k < 44; k++) {
    const bx = x + (hash2(k, 1, 721) - 0.5) * 2 * w * (1 - k / 70);
    const by = y - (k / 44) * 14 * (1 - Math.abs(bx - x) / w) - 1;
    const a = hash2(k, 2, 721) * Math.PI;
    const l = 5 + 7 * hash2(k, 3, 721);
    line(sc, bx - Math.cos(a) * l, by - Math.sin(a) * 2.4, bx + Math.cos(a) * l, by + Math.sin(a) * 2.4, R.cream, 0.44 + 0.4 * hash2(k, 4, 721), y, 1.6);
  }
  for (const [k, s] of [[-0.5, -1], [0.1, 1], [0.55, 1]] as const) {
    const [bx, by] = [x + k * w, y - 12 + 8 * Math.abs(k)];
    let [px, py] = [bx, by];
    for (let i = 1; i <= 6; i++) {
      const [nx, ny] = [bx + s * (i * 1.6 + 5 * Math.sin(i * 0.5)), by - i * 4.6];
      line(sc, px, py, nx, ny, R.leather, 0.62, y, 1.7);
      if (i > 1) line(sc, nx, ny, nx + s * 6, ny - 5, R.leather, 0.72, y, 1.1);
      [px, py] = [nx, ny];
    }
  }
  sc.blockEllipse(x, y - 2, w * 0.8, 4);
}

/** The grate at the foot of the chimney: bars, and the fire behind them, and it is a big one. */
function stokeFire(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 30;
  const top = y - 50;
  for (let py = top - 6; py < y; py++)
    for (let px = x - hw - 7; px <= x + hw + 7; px++) {
      const ax = Math.abs(px - x);
      const arch = py < top + 18 ? Math.hypot(ax / hw, (py - top - 18) / 18) : ax / hw;
      if (arch > 1.24) continue;
      const bar = (px - x + 120) % 9 < 2 || py === top + 20;
      if (arch > 1) sc.put(px, py, R.rock, 0.46 + 0.14 * (hash2(px >> 3, py >> 2, 731) - 0.5) - 0.003 * (px - x), 0);
      else if (bar) sc.put(px, py, R.metal, 0.16, 0);
      else {
        const lick = fbm(px * 0.1, py * 0.06, 732, 3) + 0.5 * ((py - top) / 50) - 0.3;
        sc.put(px, py, p.v === 'high' || lick > 0.12 ? R.fire : R.ember, clamp(0.2 + lick + (p.v === 'high' ? 0.3 : 0)), 0);
      }
    }
  sc.flames.push(...(p.v === 'high' ? [-17, 0, 16] : [-9, 10]).map((d) => ({ x: x + d, y: y - 1, up: 5, size: p.v === 'high' ? 1.25 : 0.7 })));
}

/** A bin of coal, and a shovel stood in it. */
function coalBin(sc: Scene, p: P): void {
  const { x, y } = p;
  sc.shadowEllipse(x, y, 30, 5);
  for (let px = x - 26; px <= x + 26; px++) {
    const n = (px - x) / 26;
    const heap = 15 + 13 * (1 - n * n) + 4 * vnoise(px * 0.4, 1, 741);
    for (let j = 0; j < heap; j++) {
      if (j < 15) sc.put(px, y - j, R.wood, (j % 5 === 0 ? 0.12 : 0.4 - 0.1 * n) - (Math.abs(n) > 0.92 ? 0.14 : 0), y);
      else sc.put(px, y - j, R.rock, hash2(px >> 1, j >> 1, 742) > 0.8 ? 0.42 : 0.1 + 0.08 * hash2(px, j, 743), y);
    }
  }
  line(sc, x + 6, y - 24, x + 18, y - 56, R.wood, 0.56, y, 2);
  line(sc, x + 15, y - 57, x + 22, y - 55, R.wood, 0.6, y, 2);
  sc.blockEllipse(x, y - 3, 26, 5);
}

/** A bellows, twice as long as a man, and still going. `v: 'shut'`: at the bottom of its breath. */
function greatBellows(sc: Scene, p: P): void {
  const { x, y } = p;
  const lift = p.v === 'shut' ? 9 : 30;
  sc.shadowEllipse(x, y, 56, 7);
  for (let px = x - 46; px <= x + 46; px++) {
    const t = (px - x + 46) / 92;
    const [lo, hi] = [6, 9 + lift * (1 - (1 - t) ** 1.6)];
    for (let j = lo; j < hi + 5; j++) {
      const board = j < lo + 3 || j > hi + 1;
      const fold = Math.floor(((j - lo) / Math.max(4, hi - lo)) * 5) % 2;
      sc.put(px, y - j, board ? R.wood : R.leather, board ? (j > hi + 3 ? 0.86 : 0.56) - 0.1 * t : (fold ? 0.74 : 0.4) - 0.14 * t + 0.08 * hash2(px >> 2, j, 751), y);
    }
  }
  // The iron snout of it, into the wall of the hearth; the beam over it, and the rope off the end of that.
  for (let k = 0; k < 22; k++) for (let j = -3 + k * 0.05; j < 3 - k * 0.05; j++) sc.put(x - 46 - k, y - 9 + j, R.metal, 0.44 - 0.05 * j, y);
  for (const dx of [-14, 62]) for (let j = 0; j < 66; j++) for (let i = 0; i < 4; i++) sc.put(x + dx + i, y - j, R.wood, 0.44 - 0.08 * i, y - 1);
  const tip = p.v === 'shut' ? 13 : -8;
  line(sc, x - 24, y - 66 - tip * 0.4, x + 78, y - 66 + tip * 0.5, R.wood, 0.56, y, 4);
  line(sc, x + 40, y - 66 + tip * 0.3, x + 40, y - lift - 12, R.metal, 0.5, y, 1.2);
  line(sc, x + 76, y - 66 + tip * 0.5, x + 76, y - 22 + tip * 0.5, R.thatch, 0.64, y, 1.4);
  sc.blockEllipse(x, y - 3, 48, 5);
}

const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });
const num = (l: LayerDef, k: string, d: number): number => (typeof l[k] === 'number' ? (l[k] as number) : d);

Object.assign(LAYERS, { loftwall: (sc: Scene, l: LayerDef) => loftWall(sc, num(l, 'floor', 98), num(l, 'seed', 1)) });
Object.assign(PROPS, {
  rootplate: draw(rootPlate), gable: draw(gable), cleft: draw(cleft), stack: draw(stack),
  daybreak: draw(dayBreak), darkbreak: draw(darkBreak),
  slungboat: draw(slungBoat), hungnets: draw(hungNets), underice: draw(underIce),
  skyline: draw(skyLine), ropeledge: draw(ropeLedge), icemen: draw(iceMen), boneheap: draw(boneHeap),
  oldpack: draw((sc, p) => { sc.shadowEllipse(p.x, p.y, 10, 3); pack(sc, p.x, p.y, p.y); }),
  stokefire: draw(stokeFire), coalbin: draw(coalBin), greatbellows: draw(greatBellows),
});
