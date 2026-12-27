// Outposts, drawn (outposts.ts says what they are and what each piece is for). Each piece is made of
// what its country has to build with, so that no two countries' outposts look alike: whole trunks and
// shingles in the Tall Woods, reed and wicker and a ship's mast on the Thousand Meres, laid stone and
// turf on the Bare Fells, black rock and hide in the Cinder Country. `v` is the country's look, and `n`
// how far on the piece is: 1 where it is pegged out and the stuff for it lies ready, and 2 done.
//
// y is the foot line. Importing this file registers them with the rest of the library.

import { Near, NearFbm, clamp, hash2, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { line, type Scene } from './scene';
import type { PropDef as P } from './types';

/** How a wall's face looks at a point: `up` from its foot. */
type Face = (px: number, up: number) => [ramp: number, shade: number];

const LOG = [0.66, 0.58, 0.48, 0.38, 0.2];

/** What each country's walls are made of. */
function faceOf(look: string, seed: number): Face {
  const [grain, warp] = [new NearFbm(seed + 1, 2), new Near(seed + 2)];
  switch (look) {
    case 'broken':
      // Wicker: withies in and out of stakes.
      return (px, up) => {
        const stake = ((px % 7) + 7) % 7 < 1;
        const over = (Math.floor(px / 7) + Math.floor(up / 2)) & 1;
        return [R.thatch, stake ? 0.12 : (over ? 0.62 : 0.36) - (up % 2 < 1 ? 0.16 : 0) + 0.18 * (grain.at(px * 0.3, up * 0.3) - 0.5)];
      };
    case 'bare':
      // Stone, laid dry: long flat ones, no two courses alike.
      return (px, up) => {
        const row = Math.floor(up / 4 + 0.5 * warp.at(px * 0.05, 1));
        const wide = 7 + Math.floor(5 * hash2(row, 3, seed));
        const at = px + Math.floor(20 * hash2(row, 1, seed));
        const joint = up % 4 < 0.8 || ((at % wide) + wide) % wide === 0;
        return [R.rock, joint ? 0.16 : 0.42 + 0.34 * hash2(Math.floor(at / wide), row, seed) + 0.1 * (grain.at(px * 0.4, up * 0.4) - 0.5)];
      };
    case 'black':
      // Six-sided posts of black rock, stood side by side.
      return (px, up) => {
        const k = ((px % 6) + 6) % 6;
        const cut = Math.abs(up - 6 - 22 * hash2(Math.floor(px / 6), 5, seed)) < 0.7;
        return [R.stone, (k < 1 ? 0.12 : k < 3 ? 0.74 : k < 5 ? 0.5 : 0.3) - (cut ? 0.22 : 0) + 0.12 * (grain.at(px * 0.3, up * 0.2) - 0.5)];
      };
    default:
      return (px, up) => [R.wood, LOG[4 - Math.floor(up % 5)] + 0.16 * (warp.at(px * 0.3, Math.floor(up / 5) * 5.3) - 0.5)];
  }
}

/** The pegs and string something is to stand inside, and what has been brought for it. */
function begun(sc: Scene, x0: number, x1: number, y: number, look: string): void {
  for (let px = x0; px <= x1; px++) for (let py = y - 6; py <= y; py++) if (hash2(px, py, 71) > 0.2) sc.put(px, py, R.earth, 0.42 + 0.22 * hash2(px >> 1, py, 72));
  for (const px of [x0, x1]) for (const py of [y - 7, y + 1]) line(sc, px, py, px, py - 6, R.wood, 0.66, y + 1, 1.8);
  for (let px = x0; px <= x1; px++) sc.put(px, y - 12, R.cream, 0.8, y), sc.put(px, y - 4, R.cream, 0.7, y + 1);
  const mid = Math.round((x0 + x1) / 2);
  heap(sc, mid, y - 1, look);
}
/** What a country builds with, in a heap. */
function heap(sc: Scene, x: number, y: number, look: string): void {
  if (look === 'bare' || look === 'black') {
    for (const [dx, dy, r] of [[-8, 0, 5], [2, 0, 5], [10, 0, 4], [-3, -6, 4.5], [5, -6, 4], [1, -11, 3.5]])
      for (let py = -r; py <= 0; py++) for (let px = -r; px <= r; px++) {
        if ((px / r) ** 2 + ((py + r * 0.5) / (r * 0.6)) ** 2 > 1.1) continue;
        sc.put(x + dx + px, y + dy + py, look === 'bare' ? R.rock : R.stone, (look === 'bare' ? 0.5 : 0.62) - 0.05 * px - 0.06 * (py + r), y);
      }
    return;
  }
  for (const [row, n] of [[0, 4], [1, 3], [2, 2]])
    for (let k = 0; k < n; k++) {
      const cx = x - (n - 1) * 3 + k * 6;
      const cy = y - 3 - row * 5;
      for (let dy = -3; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
        const r = Math.hypot(dx, dy + 0.5);
        if (r < 3.2) sc.put(cx + dx, cy + dy, look === 'broken' ? R.thatch : R.wood, r < 1 ? 0.5 : r < 2.3 ? 0.86 : 0.34, y);
      }
    }
}

/** Snow, as it lies along an edge at a point: how deep. */
const cap = (px: number, seed: number, deep = 3): number => deep * (0.45 + 0.8 * vnoise(px * 0.16, 2, seed));

/** The house: `x` its left corner, `w` how wide, and the door where every house in the country has it. */
function posthall(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 60;
  const look = p.v ?? 'tall';
  const seed = p.seed ?? 3;
  if ((p.n ?? 2) < 2) return void begun(sc, x + 2, x + w - 2, y, look);
  sc.blockRect(x - 3, y - 7, x + w + 3, y + 1);
  if (sc.bare) return;
  const face = faceOf(look, seed);
  const high = look === 'bare' ? 26 : look === 'broken' ? 27 : 30;
  // How far in the wall is at each end: the reed house is round-ended.
  const round = look === 'broken' ? 9 : 0;
  for (let px = x; px < x + w; px++) {
    const end = Math.min(px - x, x + w - 1 - px);
    const lift = round && end < round ? Math.round(3 * (1 - end / round) ** 2) : 0;
    for (let up = 0; up < high; up++) {
      const [ramp, s] = face(px, up);
      const side = (px - x) / w;
      sc.put(px, y - 1 - up - lift, ramp, s * (up > high - 7 ? 0.55 : 1) * (1.12 - 0.36 * side) * (round && end < round ? 0.68 + 0.32 * (end / round) : 1), y);
    }
  }
  // Corner posts: whole trunks, or the ends of the logs crossing.
  if (look === 'tall') for (const cx of [x + 1, x + w - 3]) for (let up = 0; up < high + 2; up++) for (let k = -1; k <= 2; k++) sc.put(cx + k, y - 1 - up, R.wood, (k < 0 ? 0.8 : k > 1 ? 0.3 : 0.56) - (up % 5 === 0 ? 0.24 : 0), y);
  // The door.
  const dx = x + Math.round(w * 0.42);
  for (let up = 0; up < 25; up++) for (let k = -2; k < 16 + 2; k++) {
    const frame = k < 0 || k > 15 || up > 22;
    if (look === 'black' && !frame) sc.put(dx + k, y - 1 - up, R.leather, 0.62 - 0.018 * k + 0.16 * Math.sin(k * 0.9) - (up < 2 ? 0.2 : 0), y);
    else if (frame) sc.put(dx + k, y - 1 - up, look === 'bare' ? R.rock : R.wood, look === 'bare' ? 0.82 - 0.1 * (k > 0 ? 1 : 0) : up > 22 ? 0.86 : k < 0 ? 0.76 : 0.5, y);
    else sc.put(dx + k, y - 1 - up, up === 6 || up === 17 ? R.metal : R.wood, up === 6 || up === 17 ? 0.34 : k % 4 === 0 ? 0.1 : 0.28 + 0.08 * ((k >> 2) & 1), y);
  }
  if (look !== 'black') sc.put(dx + 12, y - 12, R.metal, 0.85, y), sc.put(dx + 12, y - 11, R.metal, 0.5, y);
  // A small square window, with a light in it if there is anybody to light one.
  const wx = x + Math.round(w * 0.16);
  for (let up = 11; up < 20; up++) for (let k = 0; k < 9; k++) {
    const frame = k === 0 || k === 8 || up === 11 || up === 19;
    sc.put(wx + k, y - up, frame ? R.wood : k === 4 || up === 15 ? R.wood : p.lit ? R.fire : R.ink, frame ? 0.78 : k === 4 || up === 15 ? 0.2 : p.lit ? 0.78 - 0.05 * Math.abs(k - 4) : 0, y);
  }
  roof(sc, x, y - high + 2, w, look, seed, y);
  bankUp(sc, x - 2, x + w + 1, y, seed, dx - 1, dx + 17);
}

/** Snow blown against the foot of a wall, and kept clear of a door. */
function bankUp(sc: Scene, x0: number, x1: number, y: number, seed: number, from = 0, to = 0): void {
  for (let px = x0; px <= x1; px++) {
    if (px >= from && px <= to) continue;
    const d = 1 + 3.4 * vnoise(px * 0.17, 1, seed + 8);
    for (let k = 0; k < d; k++) sc.put(px, y - k, R.snow, k > d - 1.4 ? 0.98 : 0.82, y);
  }
}

/** The roof over a house: `ey` its eaves. */
function roof(sc: Scene, x: number, ey: number, w: number, look: string, seed: number, base: number): void {
  const n = new NearFbm(seed + 5, 3);
  const high = look === 'tall' ? 34 : look === 'broken' ? 27 : look === 'bare' ? 15 : 17;
  const over = look === 'tall' ? 9 : look === 'broken' ? 10 : 6;
  for (let k = 0; k <= high; k++) {
    const t = k / high;
    // Steep and straight; round as a haycock; low and humped; or a slope of slabs with a flat top.
    const half = look === 'tall' ? (w / 2 + over) * (1 - 0.42 * t) : look === 'broken' ? (w / 2 + over) * Math.sqrt(1 - (t * 0.94) ** 2.2) : look === 'bare' ? (w / 2 + over) * Math.sqrt(1 - (t * 0.96) ** 2) * 1.02 : (w / 2 + over) * (1 - 0.3 * t);
    const cx = x + w / 2;
    for (let px = Math.floor(cx - half); px <= cx + half; px++) {
      const u = (px - cx) / half;
      const lit = 0.66 - 0.26 * u;
      const py = ey - k;
      const edge = Math.abs(Math.abs(px - cx) - half) < 1.2;
      const snow = t > (look === 'bare' ? 0.52 : look === 'black' ? 0.94 : 0.42) + 0.62 * (n.at(px * 0.09, k * 0.05) - 0.5) + (look === 'black' ? 0.02 : 0.1 * u);
      if (snow) sc.put(px, py, R.snow, k >= high - 1 ? 1 : edge ? 0.5 : 0.96 - 0.3 * clamp(u + 0.2), base);
      else if (look === 'tall') {
        // Shingles as long as a hand, in rows.
        const row = Math.floor(k / 4);
        const col = (px + (row & 1 ? 2 : 0)) % 5;
        sc.put(px, py, R.wood, k % 4 === 0 ? 0.14 : (col === 0 ? 0.26 : 0.5 + 0.2 * hash2(Math.floor((px + (row & 1 ? 2 : 0)) / 5), row, seed)) * (0.7 + lit * 0.5), base);
      } else if (look === 'broken') sc.put(px, py, R.thatch, k < 3 ? 0.2 + 0.4 * hash2(px, 1, seed) : 0.36 + 0.42 * vnoise(px * 0.9, k * 0.1, seed) + 0.2 * (lit - 0.6) - (k % 9 === 0 ? 0.2 : 0), base);
      else if (look === 'bare') sc.put(px, py, k < 3 ? R.rock : hash2(px, k, seed) > 0.55 ? R.green : R.thatch, k < 3 ? 0.36 + 0.2 * hash2(px >> 2, 1, seed) : 0.2 + 0.4 * n.at(px * 0.2, k * 0.2) + 0.16 * lit, base);
      else {
        // Hides, sewn edge to edge and pegged down.
        const seam = Math.abs(((px + k * 0.4) % 17) - 8.5) < 0.7 || k % 9 === 8;
        sc.put(px, py, R.leather, seam ? 0.12 : lit * 0.9 + 0.24 * (n.at(px * 0.1, k * 0.14) - 0.5), base);
      }
    }
  }
  const [l, r] = [x + w / 2 - (w / 2 + over) * 0.58, x + w / 2 + (w / 2 + over) * 0.58];
  if (look === 'tall') {
    // The gable boards carried up past the ridge, and cut to beasts' heads.
    for (const [ex, s] of [[l, -1], [r, 1]]) {
      line(sc, ex - s * 5, ey - high + 8, ex + s * 7, ey - high - 11, R.wood, s < 0 ? 0.62 : 0.4, base, 2.6);
      line(sc, ex + s * 7, ey - high - 11, ex + s * 12, ey - high - 10, R.wood, s < 0 ? 0.7 : 0.5, base, 2.4);
      sc.put(ex + s * 8, ey - high - 12, R.gold, 0.9, base);
    }
  } else if (look === 'broken') {
    // Bent rods over the top of the reed, to hold it.
    for (let px = Math.round(l + 3); px < r - 3; px++) sc.put(px, ey - high + 1 + (px % 8 < 4 ? 0 : 2), R.wood, 0.3, base);
  } else if (look === 'bare') {
    // Ropes over the turf, and a stone hung on the end of each, for the wind.
    for (let k = 0; k < 5; k++) {
      const px = x + 5 + (k * (w - 10)) / 4;
      line(sc, px, ey + 3, x + w / 2 + (px - x - w / 2) * 0.86, ey - high + 3, R.thatch, 0.75, base, 1);
      for (let dy = 0; dy < 4; dy++) for (let d = -2; d <= 2; d++) if (Math.abs(d) + Math.abs(dy - 1.5) < 3.4) sc.put(px + d, ey + 4 + dy, R.rock, 0.8 - 0.1 * d - 0.1 * dy, base);
    }
  } else {
    // Poles through the smoke hole, and stones along the edge.
    for (let k = -2; k <= 2; k++) line(sc, x + w / 2 + k * 2, ey - high + 1, x + w / 2 + k * 5, ey - high - 9, R.wood, 0.36 + 0.06 * k, base, 1.2);
    for (let px = x - 3; px < x + w + 3; px += 9) for (let dy = -2; dy <= 1; dy++) for (let d = -3; d <= 3; d++) if (Math.abs(d) + Math.abs(dy) < 4) sc.put(px + d, ey + dy, R.rock, 0.6 - 0.07 * d - 0.1 * dy, base);
  }
  // Under the eaves.
  for (let px = Math.floor(x - over + 2); px < x + w + over - 2; px++) {
    if (sc.pri[Math.min(167, ey + 1) * 320 + clamp(px, 0, 319)] === base) sc.put(px, ey + 1, R.ink, 0, base);
    if (look !== 'black' && hash2(px, 0, seed + 41) > 0.72) for (let k = 0; k < 1 + 5 * hash2(px, 1, seed + 41); k++) sc.put(px, ey + 1 + k, R.snow, 0.98, base);
  }
}

/** The wall along the back, from one side of the picture to the other, with a gate in the middle of it. */
function postwall(sc: Scene, p: P): void {
  const { x, y } = p;
  const look = p.v ?? 'tall';
  const seed = p.seed ?? 5;
  const half = 20;
  const done = (p.n ?? 2) >= 2;
  if (!done) {
    // A trench, and the first few of whatever it is to be.
    for (let px = 6; px < 314; px++) if (Math.abs(px - x) > half) for (let d = 0; d < 3; d++) sc.put(px, y - d, R.earth, 0.3 + 0.3 * hash2(px >> 1, d, seed), 0);
    for (const cx of [x - 104, x + 96]) heap(sc, cx, y + 1, look);
  } else {
    for (const [a, b] of [[4, x - half], [x + half, 316]]) sc.blockRect(a, y - 4, b, y + 1);
    if (sc.bare) return;
    const face = faceOf(look, seed);
    for (let px = 0; px < 320; px++) {
      const off = Math.abs(px - x);
      if (off < half) continue;
      if (look === 'tall') {
        // Trunks set on end, each cut to a point.
        const k = ((px % 7) + 7) % 7;
        const post = Math.floor(px / 7);
        const top = 29 + 5 * hash2(post, 1, seed) - Math.abs(k - 3) * 1.7;
        for (let up = 0; up < top; up++) sc.put(px, y - up, R.wood, (k < 1 ? 0.2 : k < 3 ? 0.72 : k < 5 ? 0.52 : 0.32) + 0.14 * (hash2(px, up >> 2, seed) - 0.5) + (up > top - 4 ? 0.16 : 0) - (up === 19 || up === 9 ? 0.2 : 0), y);
        if (k > 0 && k < 5) for (let d = 0; d < 1.6; d++) sc.put(px, y - top - d + 1, R.snow, 0.97, y);
      } else if (look === 'broken') {
        // Hurdles between stakes, in lengths, and reed tied along the top.
        const bay = ((px % 34) + 34) % 34;
        const top = 23 - Math.round(2.4 * Math.sin((bay / 34) * Math.PI)) + (bay < 2 ? 8 : 0);
        for (let up = 0; up < top; up++) {
          const [ramp, s] = bay < 2 ? [R.wood, bay ? 0.36 : 0.62] : up > top - 6 ? [R.thatch, 0.56 + 0.4 * hash2(px, up >> 2, seed) - (up === top - 6 ? 0.4 : 0)] : face(px, up);
          sc.put(px, y - up, ramp, s, y);
        }
        for (let d = 0; d < cap(px, seed, 2.6); d++) sc.put(px, y - top - d, R.snow, 0.97, y);
      } else {
        const top = (look === 'bare' ? 17 : 24) + (look === 'bare' ? 2 * vnoise(px * 0.12, 4, seed) : 9 * hash2(Math.floor(px / 6), 6, seed));
        for (let up = 0; up < top; up++) {
          const [ramp, s] = face(px, up);
          sc.put(px, y - up, ramp, s + (up > top - 2 ? 0.14 : 0), y);
        }
        if (look === 'bare') for (let d = 0; d < cap(px, seed); d++) sc.put(px, y - top - d, R.snow, 0.97, y);
      }
    }
    // Antlers along the top of the stone, points outward.
    if (look === 'bare') for (let cx = 14; cx < 312; cx += 23) {
      if (Math.abs(cx - x) < half + 7) continue;
      const s = hash2(cx, 1, seed) > 0.5 ? 1 : -1;
      line(sc, cx, y - 18, cx + s * 5, y - 29, R.cream, 0.7, y, 1.5);
      for (const [a, b] of [[1.5, -5], [3, -4], [4, -2]]) line(sc, cx + s * a, y - 18 - a * 2.2, cx + s * (a + b), y - 24 - a * 2.4, R.cream, 0.55, y, 1.1);
    }
    bankUp(sc, 0, x - half - 5, y, seed);
    bankUp(sc, x + half + 5, 319, y, seed + 1);
  }
  // The gate: two posts, something over them, and both leaves standing open.
  const high = done ? 44 : 26;
  for (const s of [-1, 1]) {
    const gx = x + s * (half + 1);
    sc.blockRect(gx - 4, y - 4, gx + 4, y + 2);
    for (let up = 0; up < high; up++) for (let k = -3; k <= 3; k++) {
      const [ramp, sh] = look === 'black' ? [R.stone, k < -1 ? 0.8 : k < 2 ? 0.5 : 0.24] : look === 'bare' ? [R.rock, (k < 0 ? 0.72 : 0.44) - (up % 9 === 0 ? 0.2 : 0)] : [R.wood, k < -1 ? 0.74 : k < 2 ? 0.52 : 0.28];
      sc.put(gx + k, y + 1 - up, ramp, sh, y + 1);
    }
    for (let k = -3; k <= 3; k++) for (let d = 0; d < 2; d++) sc.put(gx + k, y + 1 - high - d, R.snow, 0.98, y + 1);
    if (done) for (let k = 0; k < 9; k++) for (let up = 2; up < 26; up++) {
      const rail = up === 6 || up === 21;
      if (look === 'broken' && !rail && (k + up) % 4 > 1) continue;
      sc.put(x + s * (half - 3 - k * 0.45), y - up + k * 0.7, R.wood, rail ? 0.7 : (k % 3 ? 0.42 : 0.2) + (s < 0 ? 0 : 0.1), y + 1);
    }
  }
  if (!done) return;
  line(sc, x - half - 6, y - high + 5, x + half + 6, y - high + 5, R.wood, 0.5, y + 1, 4);
  line(sc, x - half - 6, y - high + 3, x + half + 6, y - high + 3, R.snow, 0.98, y + 1, 1.4);
  if (look === 'bare') for (const s of [-1, 1]) for (const [a, b, c, d] of [[2, 4, 13, 14], [7, 9, 6, 17], [10, 12, 14, 20]]) line(sc, x + s * a, y - high + 4 - b * 0.5, x + s * c, y - high + 4 - d * 0.7, R.cream, 0.72, y + 1, 1.5);
  if (look === 'broken') for (let k = 0; k < 4; k++) { const fx = x - 12 + k * 8; line(sc, fx, y - high + 7, fx, y - high + 12, R.cream, 0.4, y + 1, 1); for (let d = 0; d < 7; d++) for (let e = -1; e <= 1; e++) if (Math.abs(e) < 2 - Math.abs(d - 3) * 0.4) sc.put(fx + e, y - high + 12 + d, R.metal, 0.6 - 0.2 * e, y + 1); }
}

/** Something high to look out from: `x` its middle. */
function posttower(sc: Scene, p: P): void {
  const { x, y } = p;
  const look = p.v ?? 'tall';
  const seed = p.seed ?? 7;
  if ((p.n ?? 2) < 2) return void begun(sc, x - 16, x + 16, y, look);
  const high = look === 'broken' ? 92 : 74;
  sc.blockRect(x - 17, y - 8, x + 18, y + 1);
  if (sc.bare) return;
  if (look === 'broken') {
    // A ship's mast, stepped in the ground and stayed, with a basket at the top of it.
    for (const s of [-1, 1]) line(sc, x, y - high + 22, x + s * 24, y, R.leather, 0.5, y, 1);
    for (const s of [-1, 1]) line(sc, x + s * 12, y, x, y - 26, R.wood, s < 0 ? 0.6 : 0.34, y, 3);
    line(sc, x, y, x, y - high, R.wood, 0.42, y, 4.4);
    line(sc, x - 1.4, y, x - 1.4, y - high, R.wood, 0.76, y, 1.4);
    for (let up = 8; up < high - 20; up += 6) line(sc, x - 5, y - up, x + 5, y - up, R.wood, 0.66, y, 1.4);
    const by = y - high + 20;
    for (let up = 0; up < 13; up++) for (let k = -11 - up * 0.2; k <= 11 + up * 0.2; k++) {
      const [ramp, s] = faceOf('broken', seed)(Math.floor(k) + 40, up);
      sc.put(x + k, by - up, ramp, s - 0.016 * k, y);
    }
    for (let k = -14; k <= 14; k++) sc.put(x + k, by - 13, R.wood, 0.7, y), sc.put(x + k, by - 14, R.snow, 0.98, y);
    line(sc, x, by - 14, x, y - high - 8, R.wood, 0.5, y, 1.8);
    pennant(sc, x + 1, y - high - 8, 15, y);
    return bankUp(sc, x - 15, x + 15, y, seed);
  }
  const fl = y - high + 26;
  if (look === 'tall') {
    // Four trunks leaning in, braced, with a ladder.
    for (const [a, b, s, d] of [[-10, -9, 0.28, 1], [12, 9, 0.2, 1], [-17, -13, 0.6, 0], [17, 13, 0.36, 0]]) line(sc, x + a, y - d * 5, x + b, fl, R.wood, s, y - d, 4);
    for (const [a, b] of [[y - 4, y - 26], [y - 26, fl + 2]]) line(sc, x - 15, a, x + 14, b, R.wood, 0.5, y, 2), line(sc, x + 15, a, x - 14, b, R.wood, 0.34, y, 2);
  } else {
    // A round tower of whatever the walls are made of, drawing in as it goes up.
    const face = faceOf(look, seed);
    for (let up = 0; up < y - fl; up++) {
      const half = 17 - (up / (y - fl)) * 4.5;
      for (let px = Math.floor(x - half); px <= x + half; px++) {
        const u = (px - x) / half;
        const [ramp, s] = face(px + 200, up);
        sc.put(px, y - 1 - up, ramp, s * (1.16 - 0.5 * u - 0.3 * u * u), y);
      }
    }
    for (let up = 0; up < 19; up++) for (let k = -4; k <= 4; k++) if (up < 15 || Math.abs(k) < 19 - up) sc.put(x + 3 + k, y - 1 - up, R.ink, 0, y);
    for (let up = 32; up < 39; up++) sc.put(x - 4, y - up, R.ink, 0, y), sc.put(x - 3, y - up, R.ink, 0, y);
  }
  // The floor of it, the rail, and a roof on four posts.
  for (let k = -17; k <= 17; k++) for (let d = 0; d < 4; d++) sc.put(x + k, fl - d, R.wood, d === 3 ? 0.8 : k % 6 === 0 ? 0.16 : 0.42, y);
  for (const k of [-15, -5, 5, 15]) line(sc, x + k, fl - 3, x + k, fl - 25, R.wood, k < 0 ? 0.62 : 0.38, y, 2);
  for (let up = 5; up < 12; up++) for (let k = -16; k <= 16; k++) if (look !== 'tall' || up % 3) sc.put(x + k, fl - up, look === 'tall' ? R.wood : R.leather, look === 'tall' ? 0.6 - 0.014 * k - (((k % 5) + 5) % 5 === 0 ? 0.3 : 0) : 0.62 - 0.016 * k + 0.1 * Math.sin(k), y);
  for (let k = 0; k <= 13; k++) {
    const half = (look === 'bare' ? 20 : 21) * (1 - k / 15);
    for (let px = -half; px <= half; px++) {
      const snow = k > 3 + 4 * vnoise((x + px) * 0.2, 1, seed) && look !== 'black';
      sc.put(x + px, fl - 23 - k, snow ? R.snow : look === 'tall' ? R.wood : look === 'black' ? R.leather : R.thatch, snow ? 0.98 - 0.3 * clamp(px / half) : 0.44 - 0.2 * (px / 20) + 0.16 * hash2(px >> 1, k >> 1, seed), y);
    }
  }
  if (look === 'tall') for (const s of [-3, 3]) line(sc, x + s, y - 1, x + s, fl + 1, R.wood, s < 0 ? 0.86 : 0.6, y, 1.4);
  if (look === 'tall') for (let up = 4; up < y - fl; up += 5) line(sc, x - 3, y - up, x + 3, y - up, R.wood, 0.9, y, 1.3);
  bankUp(sc, x - 19, x + 19, y, seed, look === 'tall' ? x - 5 : x - 2, look === 'tall' ? x + 5 : x + 8);
}

/** The player's own colours, on whatever they are flown from: green, with a gold sun on it. */
function pennant(sc: Scene, x: number, y: number, len: number, base: number): void {
  for (let k = 0; k < len; k++) {
    const deep = 11 - (k > len * 0.6 ? (k - len * 0.6) * 0.5 : 0);
    const wave = Math.sin(k * 0.42) * 1.7;
    for (let d = 0; d < deep; d++) {
      const sun = Math.hypot(k - len * 0.42, d - 5) < 2.9;
      sc.put(x + k, y + d + wave, sun ? R.gold : R.green, sun ? 0.86 : 0.5 + 0.28 * Math.sin(k * 0.42 + 1.1) - (d > deep - 2 ? 0.2 : 0), base);
    }
  }
}

/** The flag that says whose it is. */
function postflag(sc: Scene, p: P): void {
  const { x, y } = p;
  sc.blockRect(x - 3, y - 2, x + 4, y + 1);
  if (sc.bare) return;
  line(sc, x, y, x, y - 62, R.wood, 0.4, y, 2.4);
  line(sc, x - 0.7, y, x - 0.7, y - 62, R.wood, 0.74, y, 1);
  sc.put(x, y - 64, R.gold, 0.95, y), sc.put(x - 1, y - 63, R.gold, 0.8, y), sc.put(x + 1, y - 63, R.gold, 0.6, y);
  pennant(sc, x + 2, y - 61, 21, y);
  for (const [dx, r] of [[-5, 3], [4, 3.4], [0, 4]]) for (let dy = -r; dy <= 0; dy++) for (let d = -r; d <= r; d++) if (Math.hypot(d, dy) < r) sc.put(x + dx + d, y + 1 + dy, dy < -r + 1.4 ? R.snow : R.rock, dy < -r + 1.4 ? 0.96 : 0.56 - 0.07 * d, y + 1);
}

/** The stall: a board, an awning over it, and what is for sale. */
function poststall(sc: Scene, p: P): void {
  const { x, y } = p;
  const look = p.v ?? 'tall';
  const seed = p.seed ?? 11;
  if ((p.n ?? 2) < 2) return void begun(sc, x - 19, x + 19, y, look);
  sc.blockRect(x - 22, y - 8, x + 23, y + 1);
  if (sc.bare) return;
  const cloth = look === 'broken' ? R.blue : look === 'bare' ? R.gold : look === 'black' ? R.purple : R.red;
  // The back of it, in shadow, with things hung there.
  for (let up = 0; up < 33; up++) for (let k = -19; k <= 19; k++) sc.put(x + k, y - 7 - up, R.wood, 0.16 + 0.06 * (((k % 6) + 6) % 6 === 0 ? 1 : 0) + 0.05 * hash2(k, up >> 2, seed), y - 2);
  for (const [k, ramp, len] of [[-14, R.fur, 10], [-7, R.leather, 13], [1, R.leather, 9], [8, R.fur, 12], [14, R.leather, 9]]) for (let d = 0; d < len; d++) for (let e = -2; e <= 2; e++) if (Math.abs(e) < 3 - (d < 2 ? 1 : 0) - (d > len - 2 ? 1 : 0)) sc.put(x + k + e, y - 36 + d, ramp, 0.66 - 0.1 * e - 0.02 * d, y - 1);
  for (const s of [-1, 1]) line(sc, x + s * 20, y, x + s * 20, y - 36, R.wood, s < 0 ? 0.66 : 0.4, y, 2.6);
  // The board, and what is on it.
  for (let d = 0; d < 13; d++) for (let k = -20; k <= 20; k++) sc.put(x + k, y - d, R.wood, d > 10 ? 0.86 : (((k % 8) + 8) % 8 === 0 ? 0.14 : 0.46 - 0.006 * k) + 0.08 * (hash2(k >> 1, d, seed) - 0.5), y);
  jars(sc, x, y - 12, y);
  // The awning, in stripes, with snow on it.
  for (let d = 0; d < 15; d++) {
    const half = 19 + d * 0.42;
    for (let k = -half; k <= half; k++) {
      const stripe = Math.floor((k / half) * 4.5 + 40) & 1;
      const hem = d > 12 && ((Math.floor(k + 40) % 6) + 6) % 6 > 3;
      if (hem && d > 13) continue;
      const snow = d < 5 + 4 * (vnoise((x + k) * 0.17, 3, seed) - 0.5);
      sc.put(x + k, y - 42 + d, snow ? R.snow : stripe ? cloth : R.cream, snow ? (d < 1 ? 1 : 0.92) : (stripe ? 0.62 : 0.8) - 0.012 * d - 0.006 * k, y);
    }
  }
  bankUp(sc, x - 22, x + 22, y, seed);
}
/** Pots, a strongbox, a coil of rope, a loaf or two. */
function jars(sc: Scene, x: number, y: number, base: number): void {
  const blob = (cx: number, rx: number, ry: number, ramp: number, s: number): void => {
    for (let dy = -ry * 2; dy <= 0; dy++) for (let dx = -rx; dx <= rx; dx++) if ((dx / (rx + 0.4)) ** 2 + ((dy + ry) / (ry + 0.3)) ** 2 < 1) sc.put(cx + dx, y + dy, ramp, s - 0.09 * dx - 0.05 * (dy + ry), base);
  };
  for (const [k, ramp] of [[-16, R.red], [-12, R.red], [-8, R.green]]) blob(x + k, 1.6, 2.4, ramp, 0.7), sc.put(x + k, y - 5, R.cream, 0.7, base), sc.put(x + k, y - 6, R.wood, 0.5, base);
  blob(x - 2, 3.4, 2, R.thatch, 0.7), blob(x + 3, 3, 1.8, R.thatch, 0.6);
  // The strongbox, with a slot in it.
  for (let d = 0; d < 8; d++) for (let k = 0; k < 11; k++) sc.put(x + 8 + k, y - d, k === 1 || k === 9 || d === 7 ? R.metal : R.wood, k === 1 || k === 9 ? 0.6 : d === 7 ? 0.8 : 0.36, base);
  sc.put(x + 13, y - 7, R.ink, 0, base), sc.put(x + 14, y - 7, R.ink, 0, base);
}

/** The one thing each country's outpost has that no other's does: `x` its middle. */
function postwork(sc: Scene, p: P): void {
  const look = p.v ?? 'tall';
  if ((p.n ?? 2) < 2) return void begun(sc, p.x - 16, p.x + 16, p.y, look);
  WORKS[look]?.(sc, p, p.seed ?? 13);
}
const WORKS: Record<string, (sc: Scene, p: P, seed: number) => void> = {
  /** A fletcher's bench, under a lean-to, with a butt of straw to try them on. */
  tall(sc, { x, y }, seed) {
    sc.blockRect(x - 19, y - 7, x + 20, y + 1);
    if (sc.bare) return;
    for (const [k, s] of [[-17, 0.66], [8, 0.4]]) line(sc, x + k, y - 3, x + k, y - 32, R.wood, s, y - 1, 2.4);
    // Staves, stood along the back to dry.
    for (let k = 0; k < 7; k++) line(sc, x - 14 + k * 3.2, y - 6, x - 13 + k * 3.2 + (k % 2), y - 27, k % 3 ? R.wood : R.stoneW, 0.55 + 0.05 * (k % 4), y - 1, 1.3);
    for (let d = 0; d < 9; d++) for (let k = -21 + d * 0.5; k <= 12 - d * 0.2; k++) { const snow = d > 2 + 2 * vnoise((x + k) * 0.2, 1, seed); sc.put(x + k, y - 30 - d, snow ? R.snow : R.wood, snow ? 0.97 : 0.3 + 0.3 * hash2(k >> 2, 1, seed), y); }
    // The bench, with arrows on it, and feathers in a pot.
    for (let k = -15; k <= 7; k++) for (let d = 0; d < 3; d++) sc.put(x + k, y - 11 + d, R.wood, d ? 0.44 : 0.86, y);
    for (const k of [-13, 5]) line(sc, x + k, y - 8, x + k, y, R.wood, 0.4, y, 2.4);
    for (let k = 0; k < 3; k++) line(sc, x - 12, y - 12 - k, x + 1, y - 13 - k, R.cream, 0.7, y, 0.9), sc.put(x + 2, y - 13 - k, R.metal, 0.9, y), sc.put(x - 13, y - 12 - k, R.red, 0.7, y);
    // The butt.
    for (let dy = -10; dy <= 10; dy++) for (let dx = -8; dx <= 8; dx++) {
      const r = Math.hypot(dx / 0.8, dy);
      if (r < 10) sc.put(x + 17 + dx, y - 12 + dy, r < 2.4 ? R.red : r < 4.6 ? R.cream : r < 7 ? R.red : R.thatch, r < 2.4 ? 0.8 : r < 4.6 ? 0.8 : r < 7 ? 0.6 : 0.6 - 0.04 * dx, y);
    }
    line(sc, x + 11, y - 2, x + 10, y + 1, R.wood, 0.4, y, 2), line(sc, x + 23, y - 2, x + 24, y + 1, R.wood, 0.3, y, 2);
    line(sc, x + 16, y - 13, x + 8, y - 17, R.wood, 0.7, y, 1), line(sc, x + 18, y - 9, x + 11, y - 12, R.wood, 0.7, y, 1);
  },
  /** Fish, split and hung on racks, over a tub. */
  broken(sc, { x, y }, seed) {
    sc.blockRect(x - 19, y - 6, x + 20, y + 1);
    if (sc.bare) return;
    for (const [b, up, s] of [[y - 3, 35, 0.36], [y, 30, 0.6]]) {
      for (const k of [-17, 17]) line(sc, x + k, b, x + k * 0.86, b - up, R.wood, k < 0 ? s + 0.12 : s - 0.1, b, 2);
      for (const h of [up - 2, up - 16]) {
        line(sc, x - 17, b - h, x + 17, b - h, R.wood, s, b, 1.6);
        for (let k = -13; k <= 13; k += 5) for (let d = 0; d < 10; d++) {
          const half = d < 7 ? 1.9 - Math.abs(d - 3) * 0.32 : (d - 6) * 0.7;
          for (let e = -half; e <= half; e++) sc.put(x + k + e, b - h + 1 + d, d % 3 ? R.metal : R.ice, 0.78 - 0.16 * e - (b < y ? 0.26 : 0) - 0.1 * hash2(k, d, seed), b);
        }
      }
      for (let k = -17; k <= 17; k++) sc.put(x + k, b - up, R.snow, 0.98, b);
    }
    for (let d = 0; d < 8; d++) for (let k = -7; k <= 7; k++) sc.put(x + 2 + k, y + 1 - d, d === 2 || d === 6 ? R.metal : R.wood, d === 7 ? 0.2 : (d === 2 || d === 6 ? 0.4 : 0.52) - 0.03 * k, y + 1);
  },
  /** A pen, with a reindeer in it. */
  bare(sc, { x, y }, seed) {
    sc.blockRect(x - 21, y - 10, x + 22, y + 2);
    if (sc.bare) return;
    const rail = (b: number, s: number): void => {
      for (const h of [5, 11]) line(sc, x - 21, b - h, x + 21, b - h + 1, R.wood, s, b, 1.8);
      for (let k = -21; k <= 21; k += 14) line(sc, x + k, b, x + k, b - 15, R.wood, s + 0.14, b, 2.4), sc.put(x + k, b - 16, R.snow, 1, b), sc.put(x + k + 1, b - 16, R.snow, 1, b);
      for (let k = -20; k <= 20; k++) if (vnoise(k * 0.3, b, seed) > 0.4) sc.put(x + k, b - 12, R.snow, 0.98, b);
    };
    rail(y - 10, 0.34);
    // With a dark edge, so that it stands off from the moor.
    const deer = (cx: number, b: number, s: number): void => {
      const cells = new Map<string, [number, number]>();
      const at = (px: number, py: number, ramp: number, sh: number): void => void cells.set(`${Math.round(cx + px * s)},${Math.round(b + py)}`, [ramp, sh]);
      const up = 14;
      for (const [lx, far] of [[-6, 1], [5, 1], [-8, 0], [7, 0]]) for (let k = 0; k < 9; k++) for (let e = 0; e < 2; e++) at(lx + e, -k, R.wood, far ? 0.16 : k < 2 ? 0.14 : 0.4);
      for (let dy = -5; dy <= 5; dy++) for (let dx = -10; dx <= 10; dx++) if ((dx / 10.4) ** 2 + (dy / 5.2) ** 2 < 1) at(dx, -up + dy, R.wood, 0.6 - 0.06 * dy + 0.08 * (hash2(dx, dy, seed) - 0.5));
      // The pale ruff, the head, and the antlers.
      for (let k = 0; k < 8; k++) for (let e = -2; e <= 2; e++) at(8 + k * 0.5 + e, -up - 1 - k, R.cream, 0.7 - 0.1 * e);
      for (let dx = 0; dx < 8; dx++) for (let dy = -2; dy <= 2 - (dx > 4 ? 1 : 0); dy++) at(11 + dx, -up - 10 + dy + dx * 0.4, R.wood, dx > 6 ? 0.1 : 0.5 - 0.06 * dy);
      for (const key of [...cells.keys()]) { const [px, py] = key.split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!cells.has(`${px + dx},${py + dy}`)) sc.put(px + dx, py + dy, R.ink, 0, b); }
      for (const [key, [ramp, sh]] of cells) { const [px, py] = key.split(',').map(Number); sc.put(px, py, ramp, sh, b); }
      sc.put(cx + 14 * s, b - up - 10, R.ink, 0, b);
      const tine = (a: number, c: number, e: number, g: number, sh = 0.9): void => line(sc, cx + a * s, b - up + c, cx + e * s, b - up + g, R.cream, sh, b, 1.3);
      tine(11, -12, 6, -18), tine(6, -18, 9, -26), tine(7, -21, 3, -24), tine(9, -25, 13, -27), tine(12, -12, 17, -17);
    };
    deer(x - 5, y - 2, 1);
    rail(y + 1, 0.56);
  },
  /** A bath, built round a hot spring, and steaming. */
  black(sc, { x, y }, seed) {
    sc.blockRect(x - 20, y - 11, x + 21, y + 1);
    if (sc.bare) return;
    const face = faceOf('black', seed);
    // The wall behind it, against the wind.
    for (let k = -19; k <= 19; k++) { const top = 22 + 9 * hash2(Math.floor((x + k) / 6), 6, seed); for (let up = 0; up < top; up++) { const [ramp, s] = face(x + k, up); sc.put(x + k, y - 9 - up, ramp, s * 0.86, y - 9); } }
    for (let dy = -7; dy <= 7; dy++) for (let dx = -20; dx <= 20; dx++) {
      const r = (dx / 20) ** 2 + (dy / 7) ** 2;
      if (r > 1) continue;
      const water = r < 0.62;
      sc.put(x + dx, y - 6 + dy, water ? R.glow : R.rock, water ? 0.52 + 0.24 * vnoise(dx * 0.3, dy * 0.8, seed) - (dy < -3 ? 0.2 : 0) : (Math.floor((Math.atan2(dy * 2.8, dx) + 4) * 4) % 2 ? 0.52 : 0.36) + (dy < 0 ? 0.14 : 0), y);
    }
    // A peg, and somebody's towel on it.
    for (let d = 0; d < 11; d++) for (let e = 0; e < 5; e++) sc.put(x - 14 + e, y - 29 + d, R.cream, 0.8 - 0.1 * e, y - 8);
    for (let k = 0; k < 46; k++) for (const s of [-9, 1, 10]) {
      const [cx, cy, half] = [x + s + Math.sin(k * 0.17 + s) * (1 + k * 0.09), y - 8 - k, 2.2 + 2.6 * Math.sin(Math.min(1, k / 30) * 1.6) * vnoise(k * 0.2, s, seed)];
      for (let dx = -half; dx <= half; dx++) if (vnoise((cx + dx) * 0.4, cy * 0.24, seed + s) > 0.36 + k * 0.009) sc.put(cx + dx, cy, R.grey, 0.98 - 0.1 * Math.abs(dx / half), y);
    }
  },
};

const shaded = (fn: (sc: Scene, p: P) => void, dx: number, rx: number, ry: number) => ({ draw: fn, shadow: (sc: Scene, p: P): void => void sc.shadowEllipse(p.x + dx, p.y + 1, rx, ry) });

Object.assign(PROPS, {
  posthall: shaded(posthall, 40, 42, 5),
  postwall: { draw: postwall, shadow: (sc: Scene, p: P): void => { if ((p.n ?? 2) > 1) for (let px = 0; px < 320; px++) if (Math.abs(px - p.x) > 20) for (let d = 1; d < 6; d++) sc.shadow(px, p.y + d, 0.78); } },
  posttower: shaded(posttower, 9, 24, 4),
  postflag: shaded(postflag, 5, 8, 2),
  poststall: shaded(poststall, 7, 26, 4),
  postwork: shaded(postwork, 7, 24, 4),
});
