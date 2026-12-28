// What lives in each of the far countries and nowhere else (natives.ts), as it is drawn: the troll of the
// Tall Woods, the black pike under the ice of the Meres, the fell eagle and the cinderback. They are made
// the way the dragons are (dragon.ts).
//
// Each has the same few ways of being drawn: `idle` and `walk`; `swing`, three frames to a move (gathering
// itself for it, doing it, and what is left of that); `kneel`, when it is open to be struck; `sit`, when it
// has not been disturbed; and `dead`.

import { bodies, breathes, rears, sunk, type Sprite } from './doll';
import { Beast, cell, LADDERS, type Hide, type Ladder, type Pt, type XY } from './dragon';
import { hash2, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import type { Scene } from './scene';
import type { Act, PropDef as P } from './types';

const H = LADDERS.horn;
const TROLL: Ladder = [cell(R.ink, 0), cell(R.earth, 0), cell(R.rock, 1), cell(R.earth, 1), cell(R.fur, 2), cell(R.earth, 2), cell(R.fur, 3), cell(R.cream, 1)];
const STONE: Ladder = [cell(R.ink, 0), cell(R.stone, 1), cell(R.rock, 1), cell(R.stone, 2), cell(R.stone, 3), cell(R.rock, 2), cell(R.grey, 3), cell(R.rock, 3)];
const MOSS: Ladder = [cell(R.pine, 0), cell(R.pine, 1), cell(R.green, 1), cell(R.pine, 2), cell(R.green, 2), cell(R.green, 3), cell(R.pine, 3)];
const SNOW: Ladder = [cell(R.snow, 0), cell(R.snow, 1), cell(R.snow, 2), cell(R.snow, 3), cell(R.snow, 3)];
const BARK: Ladder = [cell(R.ink, 0), cell(R.wood, 0), cell(R.leather, 1), cell(R.wood, 1), cell(R.wood, 2), cell(R.wood, 3)];

/** The troll: as tall as a house door and half as tall again, and grown over. By day it is a rock, and so is a dead one. */
function troll(frame: number, act: Act): Sprite {
  const f = frame & 3;
  const still = act === 'sit' || act === 'dead';
  const b = new Beast(150, 122);
  b.dy = 40;
  const g = 80;
  const skin = still ? STONE : TROLL;
  const rough: Hide = (x, y, s, up) => {
    const n = vnoise(x * 0.16 + 3, y * 0.2, 91) + 0.25 * (hash2(x >> 1, y >> 1, 92) - 0.5);
    if (act === 'sit' && up < -0.55 && n > 0.32) return [SNOW, 0.35 + s * 0.6];
    if (up < 0.1 && n - up * 0.25 > 0.72) return [MOSS, s * 1.05];
    // Cracks, in the rock of it; pits and warts, in the hide.
    const crack = Math.abs(vnoise(x * 0.11, y * 0.11, 93) - 0.5);
    if (still && crack < 0.022) return [skin, s * 0.35];
    return [skin, s + (hash2(x >> 1, y >> 1, 94) - 0.5) * 0.14 + (n < 0.24 ? -0.12 : 0)];
  };
  const T = (pts: Pt[], dim = 0, line = true): Pt[] => b.tube(pts, skin, { hide: (x, y, s, u) => rough(x, y, s - dim, u), line });
  /** A little fir, growing out of it, leaning as it leans. */
  const fir = (x: number, y: number, h: number, lean: number): void => {
    b.tube([[x, y, 1], [x + lean * h, y - h, 0.7]], BARK, { line: false });
    for (let k = 0; k < 3; k++) {
      const [cx, cy, w] = [x + lean * h * (0.35 + k * 0.25), y - h * (0.3 + k * 0.28), h * (0.42 - k * 0.1)];
      b.poly([[cx - w, cy], [cx + w, cy + 0.6], [cx + lean * h * 0.35, cy - h * 0.45]], (px, py) => [MOSS, 0.7 - (px - cx) / (w * 4) - (py - cy + h * 0.4) / (h * 1.6)]);
    }
  };
  /** Its head, looking right: mostly nose. */
  const head = (x: number, y: number, o: { gape?: number; nod?: number } = {}): void => {
    const n = o.nod ?? 0;
    const j = o.gape ?? 0;
    // The far ear, the jaw, and what has been let grow in it.
    b.poly([[x - 5, y - 6], [x - 9, y - 19], [x + 1, y - 9]], () => [skin, 0.2]);
    T([[x - 2, y + 8, 6.5], [x + 7, y + 10 + j, 5.6], [x + 13, y + 9.4 + j * 1.6, 3.4]], 0.08);
    if (j > 1) b.poly([[x + 3, y + 4], [x + 15, y + 4.6], [x + 14, y + 7 + j * 1.3], [x + 5, y + 7 + j]], () => [H, 0], false);
    T([[x - 3, y - 1, 9.6], [x + 4, y - 0.6, 9], [x + 9, y + 2, 5.6]]);
    for (const [u, l] of [[6, 5], [12, 6]]) b.poly([[x + u - 1.3, y + 7 + j * 1.2], [x + u + 1.6, y + 7 + j * 1.3], [x + u + 0.8, y + 7.4 + j * 1.2 - l]], () => [H, still ? 0.5 : 0.95]);
    // Eyes: two, small, close together, under a good deal of brow.
    const eye = still ? null : LADDERS.gold;
    const bare = (pts: Pt[]): void => void b.tube(pts, skin, { hide: (px, py, s) => [skin, s + 0.12 + (hash2(px >> 1, py >> 1, 94) - 0.5) * 0.12] });
    bare([[x - 1, y - 7, 2.8], [x + 6, y - 7.2, 2.8], [x + 11, y - 5.6, 1.8]]);
    // And the nose.
    bare([[x + 10, y - 3, 2.4], [x + 15, y - 1 + n, 3.8], [x + 19.6, y + 3 + n * 1.6, 4.9], [x + 20, y + 6 + n * 1.8, 4.3]]);
    b.poly([[x + 20, y + 8 + n * 1.8], [x + 23, y + 7 + n * 1.8], [x + 22, y + 9.6 + n * 1.8]], () => [skin, 0], false);
    for (const u of [2.6, 8.4]) {
      b.part(x + u - 3, y - 5, x + u + 3, y + 1, (px, py) => ((px - x - u) ** 2 + ((py - y + 2.4) * 1.1) ** 2 < 6 ? [skin, 0] : null), false);
      if (eye) b.part(x + u - 0.4, y - 2.8, x + u + 1.4, y - 1.4, () => [eye, 0.95], false);
    }
    // The near ear, and its hair, which is moss.
    b.poly([[x - 6, y - 2], [x - 20, y - 9], [x - 14, y + 1], [x - 7, y + 4]], (px) => [skin, 0.62 + (px - x) / 60]);
    b.poly([[x - 8, y - 2.4], [x - 16, y - 6.6], [x - 12, y - 0.6]], () => [skin, 0.18], false);
    for (let k = 0; k < 7; k++) {
      const u = -10 + k * 2;
      b.poly([[x + u - 1.6, y - 8 + Math.abs(k - 5) * 0.5], [x + u + 2, y - 8 + Math.abs(k - 5) * 0.5], [x + u - 3 - (k & 1), y - 2.5 + ((k * 5) % 4) - (k > 5 ? 3 : 0)]], () => [act === 'sit' ? SNOW : MOSS, 0.35 + ((k * 7) % 5) * 0.13], false);
    }
  };
  if (act === 'sit') {
    // Sitting on its heels with its arms round its knees: a boulder, but for the one thing.
    T([[44, 60, 17], [52, 48, 20], [60, 40, 18]]);
    T([[50, 68, 11.6], [66, 69, 11]], 0.06);
    head(72, 38, { nod: 0 });
    T([[66, 72, 9], [76, 63, 8.4], [80, 71, 6.4]], 0.02);
    T([[72, 77, 4.6], [86, 77, 4]]);
    T([[50, 42, 10], [56, 56, 7.6], [72, 62, 6.6], [82, 60, 6]], -0.04);
    fir(44, 34, 15, -0.12);
    fir(54, 27, 9, 0.1);
    return b.done(60, g + b.dy);
  }
  const move = act === 'swing' ? Math.floor(frame / 3) : -1;
  const at = act === 'swing' ? frame % 3 : 0;
  const [smash, sweep] = [move === 0 || act === 'dead', move === 1];
  const spent = act === 'kneel';
  const w = act === 'walk' ? [[6, 0], [1, -3], [-6, 0], [-1, 0]] : [[2, 0], [2, 0], [2, 0], [2, 0]];
  const [nl, fl] = [w[f], act === 'walk' ? w[(f + 2) & 3] : [3, 0]];
  const bob = act === 'walk' ? (f & 1 ? -1.6 : 0.6) : act === 'idle' ? [0, 0.6, 1, 0.5][f] : spent ? 4 : 0;
  const up = act === 'dead' || (smash && !at);
  const on = (smash && !up) || spent ? 9 : sweep && at ? 5 : up ? -4 : 0;
  /** The tree it carries: from the hand, along the way it points, roots at the far end of it. */
  const tree = (x: number, y: number, dx: number, dy: number, long: number): void => {
    const l = Math.hypot(dx, dy);
    const [ux, uy] = [dx / l, dy / l];
    const p = (t: number, off = 0): XY => [x + ux * t - uy * off, y + uy * t + ux * off];
    b.tube([[...p(-10), 3], [...p(long * 0.5), 4], [...p(long), 5.6]], act === 'dead' ? STONE : BARK, { rings: 4 });
    for (const [o, t, r] of [[-9, 9, 1.8], [-4, 13, 1.6], [3, 14, 1.7], [9, 8, 1.8], [12, 1, 1.2]]) b.tube([[...p(long - 2, o * 0.3), 2.6], [...p(long + t * 0.6, o * 0.8), r], [...p(long + t, o * 1.3), 0.7]], act === 'dead' ? STONE : BARK, {});
    for (const [t, o] of [[long * 0.3, -8], [long * 0.55, 8]]) b.tube([[...p(t), 1.6], [...p(t + 3, o), 0.8]], act === 'dead' ? STONE : BARK, {});
  };
  // The tail, with its tuft.
  const sw = act === 'walk' ? [2, 0, -2, 0][f] : [0, 0.6, 1, 0.4][f];
  T([[38, 56 + bob, 3.6], [28, 62 + sw, 2.4], [20, 58 + sw * 2, 1.7], [17, 50 + sw * 2, 1.4]], 0.1);
  for (const [u, v] of [[-4, -8], [1, -10], [4, -7]]) b.poly([[15 + sw, 51 + sw * 2], [19 + sw, 51 + sw * 2], [17 + u, 50 + v + sw * 2]], () => [act === 'dead' ? STONE : MOSS, 0.5]);
  // Far leg and far arm.
  T([[56, 52 + bob, 9.6], [59 + fl[0], 64, 8], [57 + fl[0], 72 + fl[1], 7]], 0.16);
  T([[56 + fl[0], g - 4 + fl[1], 4.6], [67 + fl[0], g - 3.6 + fl[1], 3.8]], 0.14);
  const farHand: Pt = up ? [74, -14, 6] : smash || spent ? [92, 62, 6] : sweep ? (at ? [94, 48, 6] : [52, 36, 6]) : [82, 62 + bob, 6.4];
  T([[62 + on * 0.6, 26 + bob, 8.6], [up ? 78 : sweep && !at ? 66 : 80, up ? 6 : 42 + bob, 6.6], farHand], 0.16);
  // The bulk of it: a belly, and over that a back.
  T([[48, 55 + bob, 14.6], [52 + on * 0.2, 43 + bob, 18], [58 + on * 0.6, 28 + bob, 17]]);
  T([[40 + on * 0.4, 32 + bob, 9], [48 + on * 0.6, 21 + bob, 12.6], [62 + on, 19 + bob, 11.4]], -0.03);
  // A hide, tied round it, for the look of the thing.
  b.poly([[36, 52 + bob], [68, 55 + bob], [66, 66 + bob], [60, 62 + bob], [54, 68 + bob], [47, 63 + bob], [40, 66 + bob]], (x, y) => [act === 'dead' ? STONE : BARK, 0.62 - (x - 36) / 90 - (y - 52) / 60 + (hash2(x, y >> 2, 95) - 0.5) * 0.3]);
  if (act !== 'dead') fir(42 + on * 0.5, 17 + bob, 13, -0.2);
  else fir(42 + on * 0.5, 17, 13, -0.2);
  fir(51 + on * 0.6, 10 + bob, 8, 0.12);
  head(75 + on * 1.3, 18 + bob + (spent ? 9 : up ? -3 : at ? 4 : 0), { gape: act === 'swing' || act === 'dead' ? 4.4 : spent ? 2 : 0.6, nod: spent ? 1 : 0 });
  // Near leg.
  T([[48, 56 + bob, 11], [51 + nl[0] * 0.8, 66, 8.8], [48 + nl[0], 73 + nl[1], 7.6]], -0.02);
  T([[47 + nl[0], g - 4.4 + nl[1], 5], [60 + nl[0], g - 3.8 + nl[1], 4]], -0.04);
  for (const u of [58, 61.4, 64]) b.poly([[u + nl[0] - 2, g - 5 + nl[1]], [u + nl[0] + 1, g - 4 + nl[1]], [u + nl[0], g - 0.4 + nl[1]]], () => [H, 0.6], false);
  // And the near arm, with a tree in the hand of it.
  const sh: Pt = [50 + on * 0.8, 28 + bob, 10.4];
  if (up) {
    tree(66, -20, -30, -6, 38);
    T([sh, [50, 4, 8], [66, -18, 7]], -0.06);
  } else if (smash || spent) {
    tree(94, 62, 30, 11, 34);
    T([sh, [66, 46, 8], [92, 62, 7]], -0.06);
  } else if (sweep) {
    if (!at) tree(30, 46, -14, -30, 34), T([sh, [34, 36, 8], [32, 46, 7]], -0.06);
    else tree(96, 46, 30, at === 1 ? 2 : -14, 34), T([sh, [72, 40, 8], [94, 46, 7]], -0.06);
  } else {
    // On its shoulder, on the way; and dragged along behind it.
    const a = act === 'walk' ? [3, 1, -3, -1][f] : 0;
    tree(54 + a, 60 + bob, -30, 13.4 - bob, 26);
    T([sh, [44 + a * 0.4, 45 + bob, 8], [54 + a, 60 + bob, 7]], -0.06);
  }
  return b.done(60, g + b.dy);
}

const PIKE: Ladder = [cell(R.ink, 0), cell(R.stone, 0), cell(R.rock, 0), cell(R.pine, 1), cell(R.stone, 2), cell(R.pine, 2), cell(R.wight, 2), cell(R.wight, 3)];
const PALEB: Ladder = [cell(R.stone, 1), cell(R.wight, 1), cell(R.cream, 0), cell(R.cream, 1), cell(R.cream, 2)];
const FIN: Ladder = [cell(R.ink, 0), cell(R.fire, 0), cell(R.red, 0), cell(R.red, 1), cell(R.red, 2)];
const ICE: Ladder = [cell(R.ice, 0), cell(R.ice, 1), cell(R.ice, 2), cell(R.ice, 3), cell(R.white, 2)];
const DEEP: Ladder = [cell(R.ink, 0), cell(R.water, 0), cell(R.water, 1), cell(R.water, 1), cell(R.water, 2)];

/** The black pike: under the ice, a long shape and nothing else; out of it, a great many teeth with a fish behind them. */
function pike(frame: number, act: Act): Sprite {
  const f = frame & 3;
  const b = new Beast(190, 112);
  const g = 92;
  const move = act === 'swing' ? frame % 3 : -1;
  const under = act === 'idle' || act === 'walk' || act === 'sit' || move === 0;
  /** The hole it came up by, and the plates of ice stood up round it. */
  const hole = (x: number, rx: number, ry: number): void => {
    b.part(x - rx, g - ry, x + rx, g + ry, (px, py) => {
      const d = Math.hypot((px - x) / rx, (py - g) / ry) + (hash2(px >> 2, py >> 1, 96) - 0.5) * 0.3;
      return d < 1 ? [DEEP, 0.2 + d * 0.5 + (Math.floor(px + py * 2) % 9 === 0 ? 0.25 : 0)] : null;
    }, false);
  };
  const plates = (x: number, rx: number, near: boolean): void => {
    for (let k = 0; k < 7; k++) {
      const a = (near ? 0.25 : Math.PI + 0.25) + (k * (Math.PI - 0.5)) / 6;
      const [px, py] = [x + Math.cos(a) * rx, g + Math.sin(a) * 9];
      const h = 5 + hash2(k, near ? 1 : 0, 97) * 8;
      const l = Math.cos(a) * 7;
      b.poly([[px - 5, py], [px + 5, py + 1], [px + 3 + l, py - h], [px - 3 + l, py - h * 0.7]], (u, v) => [ICE, 0.45 + (py - v) / (h * 2.4) + (u - px) / 30]);
    }
  };
  if (under) {
    // Seen through the ice, from above: dark, and with no edge to it. It is a good deal nearer when it stops.
    const near = move === 0 ? 1 : 0;
    const wag = (t: number): number => (1 - t) ** 2 * 5 * Math.sin((f * Math.PI) / 2 + t * 4) * (near ? 0.3 : 1);
    for (let y = g - 14; y <= g + 14; y++) for (let x = 30; x < 160; x++) {
      const t = (x - 38) / 104; // 0 the tail, 1 the snout
      if (t < -0.04 || t > 1.06) continue;
      const v = Math.abs(y - g - wag(t));
      const body = t < 0.12 ? 1.4 : t < 0.7 ? 1.4 + 5 * Math.sin(((t - 0.12) / 0.58) * 1.7) ** 0.8 : 5 - 3.2 * ((t - 0.7) / 0.36) ** 1.3;
      // The fork of its tail, the fins set back by that, and the pair behind its head.
      const fin = t < 0.1 ? 1 + (0.1 - t) * 58 : t > 0.2 && t < 0.31 ? 5 + (0.31 - t) * 46 : t > 0.6 && t < 0.68 ? 5.4 + (0.68 - t) * 50 : 0;
      if (t < 0.05 && v < (0.05 - t) * 60) continue;
      const wide = Math.max(body, fin) * (near ? 1.3 : 1);
      const d = v / Math.max(0.4, wide);
      const edge = near ? 1.25 : 1;
      if (d > edge) continue;
      const dither = ((x & 1) * 2 + (y & 1) * 3) % 4;
      // Most of it dark, going to nothing at the edge.
      if (d > edge * 0.72 && dither !== 0) continue;
      if (!near && d > edge * 0.45 && dither === 1) continue;
      b.cells[y * b.w + x] = cell(near && d < 0.6 ? R.stone : R.water, d < 0.6 ? 0 : near ? 0 : 1);
    }
    if (near) for (let k = 0; k < 11; k++) {
      // And the ice over it has begun to go.
      let [x, y] = [128, g];
      const a = (k / 11) * Math.PI * 2;
      for (let n = 0; n < 16 + (k * 7) % 12; n++) {
        x += Math.cos(a) * 1.4 + (hash2(n >> 1, k, 98) - 0.5) * 1.8;
        y += Math.sin(a) * 0.6 + (hash2(n >> 1, k, 99) - 0.5) * 0.9;
        const i = Math.round(y) * b.w + Math.round(x);
        if (y > 0 && y < b.h && x < b.w) b.cells[i] = cell(R.white, 2);
      }
    }
    return { w: b.w, h: b.h, ox: 95, oy: g, cells: b.cells };
  }
  /** The fish itself, along a line from its tail to where its head begins. */
  const fish = (way: Pt[], gape: number, look: number): void => {
    const [p, q] = [way[way.length - 2], way[way.length - 1]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uy] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const at = (u: number, v: number): XY => [q[0] + ux * u - uy * v, q[1] + uy * u + ux * v];
    const V = (u: number, v: number, r: number): Pt => [...at(u, v), r];
    const barred: Hide = (x, y, s) => {
      const n = vnoise(x * 0.13, y * 0.13, 101);
      return n > 0.6 ? [PIKE, s + 0.2] : [PIKE, s - 0.02 + (hash2(x, y, 102) > 0.9 ? 0.18 : 0)];
    };
    // Tail and fins.
    const [a, c] = [way[0], way[1]];
    const tl = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const [tx, ty] = [(a[0] - c[0]) / tl, (a[1] - c[1]) / tl];
    const fin = (x: number, y: number, dx: number, dy: number, px: number, py: number, h: number, w: number): void => {
      b.poly([[x - dx * w * 0.5, y - dy * w * 0.5], [x + dx * w * 0.5, y + dy * w * 0.5], [x + dx * w + px * h, y + dy * w + py * h], [x + px * h * 0.8 + dx * w * 0.1, y + py * h * 0.8 + dy * w * 0.1]], (u, v) => [FIN, 0.45 + 0.4 * (((u * dy - v * dx + 200) / 2.2) % 1)]);
    };
    fin(a[0], a[1], tx, ty, -ty, tx, 15, 9);
    fin(a[0], a[1], tx, ty, ty, -tx, 15, 9);
    const d = way[1];
    fin(d[0], d[1], tx, ty, ty, -tx, d[2] + 10, 11);
    fin(d[0], d[1], tx, ty, -ty, tx, d[2] + 9, 10);
    const body = b.tube(way, PIKE, { hide: barred, belly: PALEB, up: 0.55, scale: 3 });
    const m = body[Math.floor(body.length * 0.66)];
    fin(m[0], m[1] + m[2] * 0.6, tx, ty, -ty * 0.7 + tx * 0.6, tx * 0.7 + ty * 0.6, 12, 7);
    // The lower jaw, longer than the upper, and its teeth.
    b.tube([V(-2, 5, 6), V(12, 6 + gape, 4.4), V(28, 5 + gape * 2, 3), V(35, 2 + gape * 2.5, 1.7)], PIKE, { hide: (x, y, s) => barred(x, y, s - 0.05, 0), belly: PALEB, up: 0.3 });
    b.poly([at(4, 1), at(28, 0), at(30, 3 + gape * 2), at(12, 4 + gape), at(4, 4)], (x, y) => [FIN, 0.35 + 0.3 * hash2(x >> 1, y >> 1, 103)], false);
    for (let k = 0; k < 6; k++) b.poly([at(12 + k * 3.8, 3.6 + gape * (0.9 + k * 0.23)), at(14 + k * 3.8, 3.6 + gape * (1 + k * 0.23)), at(12.4 + k * 3.8, -1 + gape * (0.7 + k * 0.2) - (k % 2) * 1.8)], () => [H, 0.95], false);
    // The upper: long, flat, like the bill of a duck that has gone wrong.
    b.tube([V(-6, -1, way[way.length - 1][2]), V(6, -2, 7.4), V(18, -1.6, 4.6), V(31, -0.4, 2.8)], PIKE, { hide: barred });
    for (let k = 0; k < 7; k++) b.poly([at(8 + k * 3.4, 1.6), at(10 + k * 3.4, 1.6), at(9.4 + k * 3.4, 5.4 + (k % 3) * 1.4)], () => [H, 0.98], false);
    const [ex, ey] = at(9, -4.4);
    b.part(ex - 3, ey - 3, ex + 3, ey + 3, (x, y) => (Math.hypot(x - ex, y - ey) < 2.7 ? [LADDERS.gold, 0.8 - Math.hypot(x - ex, y - ey) * 0.1] : null));
    b.part(ex - 1 + look, ey - 1, ex + 1 + look, ey + 1, () => [H, 0], false);
    // The gill.
    const gl = [V(-7, -6, 0), V(-4, 0, 0), V(-7, 7, 0)];
    b.tube(gl.map(([x, y]) => [x, y, 0.8] as Pt), PIKE, { dim: 0.5, line: false });
  };
  /** Bits of ice, and water, going up. */
  const spray = (x: number, y: number, r: number): void => {
    for (let k = 0; k < 40; k++) {
      const a = -Math.PI * hash2(k, 1, 104);
      const d = r * (0.4 + 0.8 * hash2(k, 2, 104));
      const [px, py] = [Math.round(x + Math.cos(a) * d * 1.3), Math.round(y + Math.sin(a) * d)];
      const s = hash2(k, 3, 104) > 0.7 ? 2 : 1;
      for (let j = 0; j < s; j++) for (let i = 0; i <= s; i++) if (px + i >= 0 && px + i < b.w && py + j >= 0 && py + j < b.h && !b.cells[(py + j) * b.w + px + i]) b.cells[(py + j) * b.w + px + i] = cell(k % 3 ? R.ice : R.white, k % 3 ? 3 : 2);
    }
  };
  if (move === 1) {
    // Up through it, and over.
    hole(74, 24, 9);
    plates(74, 24, false);
    fish([[52, 98, 4], [58, 80, 8.6], [70, 60, 11.6], [90, 44, 11.6], [108, 42, 10]], 6, 0.6);
    // What is still in the water does not show.
    for (let y = g; y < b.h; y++) for (let x = 0; x < b.w; x++) if (x < 100 && Math.hypot((x - 74) / 24, (y - g) / 9) > 1) b.cells[y * b.w + x] = 0;
    b.part(50, g - 2, 98, g + 9, (x, y) => (y > g + 1 && Math.hypot((x - 74) / 24, (y - g) / 9) < 1 ? [DEEP, 0.35 + (Math.floor(x + y * 2) % 7 === 0 ? 0.4 : 0)] : null), false);
    plates(74, 25, true);
    const s = b.done(95, g);
    spray(74, g - 8, 44);
    return s;
  }
  const dead = act === 'dead';
  // Out on the ice, all of it: and it does not lie still, unless it is dead.
  const k = dead ? 0 : [0, 1, 0, -1][f];
  const [t, n] = [k > 0 ? 14 : k < 0 ? 5 : 2, k < 0 ? 8 : k > 0 ? 2 : 0];
  fish([[24, g - 7 - t, 3.6], [38, g - 8 - t * 0.7, 7.6], [58, g - 11, 11], [82, g - 11, 12], [106, g - 11 - n * 0.5, 11]], dead ? 3 : 3 + Math.abs(k) * 2, dead ? 0 : 0.6);
  const s = b.done(82, g);
  if (!dead) spray(80, g - 2, 20 + f * 3);
  return s;
}

const PLUME: Ladder = [cell(R.ink, 0), cell(R.leather, 0), cell(R.leather, 1), cell(R.chestnut, 1), cell(R.chestnut, 2), cell(R.chestnut, 3), cell(R.gold, 2)];
const MANE: Ladder = [cell(R.chestnut, 0), cell(R.gold, 0), cell(R.gold, 1), cell(R.chestnut, 3), cell(R.gold, 2), cell(R.gold, 3)];
const TIP: Ladder = [cell(R.ink, 0), cell(R.stone, 0), cell(R.leather, 0), cell(R.leather, 1), cell(R.leather, 2)];
const PALE: Ladder = [cell(R.earth, 1), cell(R.cream, 0), cell(R.cream, 1), cell(R.cream, 2), cell(R.white, 2)];
const FOOT: Ladder = [cell(R.gold, 0), cell(R.gold, 1), cell(R.gold, 2), cell(R.gold, 3)];
/** How far over its shadow it is drawn, when it is up. */
const ALOFT = 74;

/** The fell eagle: four paces from tip to tip. Up, it is drawn with its shadow under it, which is where it will come down. */
function eagle(frame: number, act: Act): Sprite {
  const f = frame & 3;
  const b = new Beast(176, 134);
  const g = 124;
  const move = act === 'swing' ? frame % 3 : -1;
  const cx = 88;
  /** A feather: long, narrow, dark at the end of it, with a pale bar. */
  const feather = (x: number, y: number, dx: number, dy: number, w: number, l: Ladder, bar: boolean, dim = 0): void => {
    const long = Math.hypot(dx, dy);
    const [ux, uy] = [dx / long, dy / long];
    b.poly([[x - uy * w * 0.6, y + ux * w * 0.6], [x + dx * 0.7 - uy * w, y + dy * 0.7 + ux * w], [x + dx, y + dy], [x + dx * 0.72 + uy * w, y + dy * 0.72 - ux * w], [x + uy * w * 0.6, y - ux * w * 0.6]], (px, py) => {
      const [u, v] = [((px - x) * ux + (py - y) * uy) / long, (px - x) * -uy + (py - y) * ux];
      if (bar && u > 0.2 && u < 0.46) return [PALE, 0.55 - v / (w * 5) - dim];
      return [u > 0.66 ? TIP : l, 0.62 - u * 0.3 - v / (w * 4) - (Math.abs(v) < 0.5 ? 0.18 : 0) - dim];
    });
  };
  /** A wing, from the shoulder to the wrist to the tip, feathers hanging from it the way `fall` says. */
  const wing = (s: XY, w: XY, t: XY, fall: XY, dim = 0): void => {
    // The long ones, off the end, spread like fingers.
    const [ax, ay] = [t[0] - w[0], t[1] - w[1]];
    for (let k = 0; k < 7; k++) {
      const q = k / 6;
      feather(w[0] + ax * 0.12 * (1 - q), w[1] + ay * 0.12 * (1 - q), ax * (1 - q * 0.35) + fall[0] * q * 0.95, ay * (1 - q * 0.35) + fall[1] * q * 0.95, 2.6, PLUME, false, dim);
    }
    for (let k = 0; k < 8; k++) {
      const q = k / 8;
      feather(w[0] + (s[0] - w[0]) * q, w[1] + (s[1] - w[1]) * q, fall[0] * (0.95 - q * 0.2), fall[1] * (0.95 - q * 0.2), 3, PLUME, true, dim);
    }
    for (let k = 0; k < 9; k++) {
      const q = k / 9;
      feather(w[0] + (s[0] - w[0]) * q, w[1] + (s[1] - w[1]) * q, fall[0] * 0.48, fall[1] * 0.48, 3, MANE, false, dim + 0.12);
    }
    b.tube([[s[0], s[1], 4.6], [(s[0] + w[0]) / 2, (s[1] + w[1]) / 2 - 1.5, 3.8], [w[0], w[1], 3]], PLUME, { scale: 3, dim });
    b.tube([[w[0], w[1], 3], [w[0] + ax * 0.3, w[1] + ay * 0.3, 1.8]], PLUME, { scale: 3, dim, line: false });
  };
  /** Its head, looking along (dx, dy). */
  const head = (x: number, y: number, dx: number, dy: number, gape: number): void => {
    const at = (u: number, v: number): XY => [x + dx * u - dy * v, y + dy * u + dx * v];
    const V = (u: number, v: number, r: number): Pt => [...at(u, v), r];
    b.tube([V(-8, 2, 6), V(-2, 0, 5.4), V(3, 0, 4.4)], MANE, { scale: 3 });
    b.tube([V(5, 2.2 + gape * 0.4, 1.6), V(10, 3 + gape, 1)], TIP, {});
    b.tube([V(5, 0, 2.7), V(9.6, 0.4, 2.3), V(12, 3, 1.4), V(11.8, 5, 0.7)], TIP, { dim: -0.2 });
    b.tube([V(4.4, 0.8, 1.8), V(6.4, 0.8, 1.6)], FOOT, { line: false });
    const [ex, ey] = at(2.4, -1);
    b.part(ex - 1.6, ey - 1.6, ex + 1.6, ey + 1.6, (px, py) => (Math.hypot(px - ex, py - ey) < 1.7 ? [FOOT, 0.95] : null), false);
    b.part(ex, ey - 0.4, ex + 0.8, ey + 0.4, () => [TIP, 0], false);
    b.tube([V(0.4, -2.8, 1), V(5, -1.8, 0.8)], PLUME, { line: false });
  };
  const talons = (x: number, y: number, dx: number, dy: number): void => {
    b.tube([[x, y, 3.4], [x + dx * 4, y + dy * 4, 1.8]], PALE, { scale: 2 });
    b.tube([[x + dx * 4, y + dy * 4, 1.7], [x + dx * 8, y + dy * 8, 1.6]], FOOT, {});
    for (const k of [-0.7, 0, 0.7]) {
      const [ux, uy] = [dx - dy * k, dy + dx * k];
      b.tube([[x + dx * 8, y + dy * 8, 1.4], [x + dx * 8 + ux * 4, y + dy * 8 + uy * 4, 1.2]], FOOT, {});
      b.tube([[x + dx * 8 + ux * 4, y + dy * 8 + uy * 4, 1], [x + dx * 8 + ux * 6.4 + 1, y + dy * 8 + uy * 6.4 + 1, 0.5]], TIP, { line: false });
    }
  };
  if (act === 'idle' || act === 'walk' || move === 0) {
    const y = g - ALOFT;
    const s = Math.round([0, 1, 2, 1][f]);
    // It goes round on the wind, and hardly has to move them; until it stops.
    const beat = move === 0 ? -16 : act === 'walk' ? [0, -5, 0, 4][f] : s;
    wing([cx + 2, y - 3], [cx + 26, y - 15 + beat * 0.7], [cx + 62, y - 14 + beat * 1.4], [-7, 20], 0.12);
    // The tail, spread.
    for (let k = 0; k < 6; k++) feather(cx - 12, y + 3, -22 + Math.abs(k - 2.5), -7 + k * 4.4, 3.2, PALE, false);
    b.tube([[cx - 15, y + 3, 3.4], [cx - 4, y + 1, 7], [cx + 8, y - 1, 7], [cx + 15, y - 3, 5]], PLUME, { scale: 4, belly: MANE, up: 0.35 });
    talons(cx - 3, y + 7, move === 0 ? 0.6 : -0.7, move === 0 ? 0.8 : 0.5);
    head(cx + 20, y - 4, 0.94, 0.34, move === 0 ? 2.4 : 0);
    wing([cx - 2, y - 2], [cx - 24, y - 17 + beat], [cx - 62, y - 20 + beat * 1.8], [-9, 25]);
    return b.done(cx, g);
  }
  if (move === 1) {
    // Down: everything shut but its feet.
    const [x, y] = [cx - 16, g - 42];
    wing([x + 4, y - 4], [x - 12, y - 22], [x - 42, y - 46], [-15, 4], 0.12);
    for (let k = 0; k < 5; k++) feather(x - 14, y - 12, -20 + k * 2.4, -17 - k * 2.6, 3, PALE, false);
    b.tube([[x - 16, y - 14, 3.6], [x - 6, y - 5, 7.2], [x + 6, y + 5, 7.4], [x + 13, y + 11, 5]], PLUME, { scale: 4, belly: MANE, up: 0.35, under: -1 });
    head(x + 17, y + 14, 0.76, 0.65, 3);
    wing([x, y - 1], [x - 24, y - 12], [x - 54, y - 30], [-14, 12]);
    talons(x + 6, y + 14, 0.62, 0.78);
    talons(x + 12, y + 12, 0.8, 0.6);
    return b.done(cx, g);
  }
  const dead = act === 'dead';
  if (dead) {
    wing([cx + 4, g - 9], [cx + 22, g - 14], [cx + 52, g - 6], [4, 12], 0.1);
    for (let k = 0; k < 5; k++) feather(cx - 14, g - 6, -22, -4 + k * 2.4, 3, PALE, false);
    b.tube([[cx - 18, g - 6, 4], [cx - 4, g - 8, 7.4], [cx + 9, g - 7, 7], [cx + 16, g - 5, 4.4]], PLUME, { scale: 4, belly: MANE, up: 0.45 });
    head(cx + 21, g - 4, 0.98, 0.2, 2);
    wing([cx, g - 10], [cx - 22, g - 20], [cx - 58, g - 8], [-6, 14]);
    return b.done(cx, g);
  }
  // On the ground, which it does not care for: `sit`, with its wings shut; and `kneel` (and what is left of a stoop), getting them in again.
  if (act === 'sit') {
    for (let k = 0; k < 4; k++) feather(cx - 9, g - 16, -13 + k, 15 - k, 3, PALE, false);
    wing([cx + 3, g - 34], [cx - 1, g - 38], [cx - 20, g - 4], [-7, 20], 0.12);
    talons(cx - 1, g - 11, 0.1, 0.8);
    b.tube([[cx - 8, g - 16, 5], [cx - 2, g - 23, 8.4], [cx + 4, g - 32, 8], [cx + 6, g - 40, 5.6]], PLUME, { scale: 4, belly: MANE, up: 0.35 });
    talons(cx + 3, g - 11, 0.1, 0.8);
    head(cx + 9, g - 45, f === 3 ? 0.8 : 0.99, f === 3 ? 0.6 : 0.1, 0);
    wing([cx, g - 36], [cx - 5, g - 38], [cx - 23, g - 2], [-6, 19]);
    return b.done(cx, g);
  }
  const k = [0, 5, 1, -5][f];
  wing([cx + 6, g - 27], [cx + 20, g - 48 - k], [cx + 50, g - 60 - k * 1.8], [2, 23], 0.12);
  for (let j = 0; j < 5; j++) feather(cx - 12, g - 16, -20 + j * 2, 1 + j * 3, 3, PALE, false);
  talons(cx + 2, g - 11, 0.3, 0.75);
  b.tube([[cx - 13, g - 16, 4.6], [cx - 3, g - 20, 8], [cx + 7, g - 25, 7.8], [cx + 13, g - 31, 5.4]], PLUME, { scale: 4, belly: MANE, up: 0.35 });
  talons(cx + 8, g - 11, 0.35, 0.75);
  head(cx + 18, g - 35, 0.97, 0.24, 2.6);
  wing([cx - 1, g - 26], [cx - 18, g - 46 + k], [cx - 52, g - 52 + k * 1.8], [-6, 25]);
  return b.done(cx, g);
}

export const CRUST: Ladder = [cell(R.ink, 0), cell(R.stone, 0), cell(R.rock, 0), cell(R.stone, 1), cell(R.grey, 0), cell(R.rock, 1), cell(R.stone, 3), cell(R.grey, 2)];
export const DULL: Ladder = [cell(R.ink, 0), cell(R.rock, 0), cell(R.stone, 1), cell(R.stone, 2), cell(R.stone, 2), cell(R.grey, 2), cell(R.stone, 3), cell(R.grey, 3)];

/** Slag, split as it cooled into slabs of no particular shape: how near a spot is to the edge of its slab, and how far down it (0 to 1). */
export function slab(x: number, y: number): { seam: number; low: number } {
  const [w, h] = [12, 8.6];
  const [cx, cy] = [Math.floor(x / w), Math.floor(y / h)];
  let [a, b, low] = [99, 99, 0];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const [u, v] = [cx + i, cy + j];
    const mx = (u + 0.5 + (v & 1) * 0.5 + (hash2(u, v, 109) - 0.5) * 0.7) * w;
    const my = (v + 0.5 + (hash2(u, v, 110) - 0.5) * 0.6) * h;
    const d = Math.hypot((x - mx) * 0.72, y - my);
    if (d < a) (b = a), (a = d), (low = 0.5 + (y - my) / h);
    else if (d < b) b = d;
  }
  return { seam: b - a, low };
}

/** The cinderback: a beast with a hide of black slag, plate over plate, and whatever it ate last still burning under it. */
function cinderback(frame: number, act: Act): Sprite {
  const f = frame & 3;
  const b = new Beast(150, 96);
  b.dy = 26;
  const g = 60;
  const move = act === 'swing' ? Math.floor(frame / 3) : -1;
  const at = act === 'swing' ? frame % 3 : 0;
  const spit = move === 1;
  const [cool, dead, asleep] = [act === 'kneel', act === 'dead', act === 'sit'];
  /** How hot it is, 0 to 1. */
  const heat = dead ? 0 : cool ? 0.12 : asleep ? 0.45 + [0, 0.05, 0.1, 0.05][f] : act === 'swing' ? 1 : 0.72 + [0, 0.05, 0.1, 0.05][f];
  const hide = heat < 0.2 ? DULL : CRUST;
  const down = dead || asleep ? 8 : cool ? 3 : 0;
  const w = act === 'walk' ? [[5, 0], [0, -3], [-5, 0], [0, 0]] : [[0, 0], [0, 0], [0, 0], [0, 0]];
  const bob = act === 'walk' && f & 1 ? -1 : 0;
  const y = down + bob;
  const on = move === 0 ? (at ? 7 : -5) : 0;
  const glow = (s: number): [Ladder, number] => [LADDERS.fire, Math.max(0.02, heat * (0.55 + s * 0.6))];
  // Legs: short, thick and a long way apart.
  const leg = (x: number, k: number, dim: number): void => {
    const [u, v] = w[(f + k) & 3];
    if (dead || asleep) {
      b.tube([[x, g - 6, 5.4], [x + 10, g - 3.4, 3.6]], hide, { dim, scale: 4 });
      return;
    }
    b.tube([[x, 40 + y, 7.6], [x + 2 + u * 0.5, 48 + y * 0.5, 6], [x + u, 55 + v, 5]], hide, { dim, scale: 4 });
    b.tube([[x - 1 + u, g - 3 + v, 3.6], [x + 6 + u, g - 2.6 + v, 3]], hide, { dim });
    for (const c of [5, 8, 10.6]) b.poly([[x + c + u - 2, g - 5 + v], [x + c + u + 1, g - 4 + v], [x + c + u + 0.6, g + v]], () => [H, 0.55 - dim], false);
  };
  leg(41, 2, 0.14);
  leg(86 + on * 0.6, 0, 0.14);
  // The tail, like the end of a poker.
  const sw = act === 'walk' ? [2, 0, -2, 0][f] : 0;
  const t = b.tube([[34, 38 + y, 8], [22, 42 + y + sw, 5.6], [11, 44 + y * 0.6 + sw * 1.6, 3.6], [3, 41 + y * 0.6 + sw * 2, 2]], hide, { scale: 5, hot: LADDERS.fire });
  b.spines(t, 0.05, 0.9, 5, (q) => 5 - q * 2.4, hide, -1);
  // What is under the plates, first: and then the plates, with that showing between them.
  const body = b.tube([[34, 38 + y, 12], [48, 33 + y, 16], [66, 31 + y, 18], [82 + on * 0.6, 34 + y, 15.4], [92 + on, 38 + y, 11.6]], hide, {
    hide: (px, py, s, up) => {
      const { seam, low: c } = slab(px - on * 0.5, py - y);
      if (up > 0.72) return heat < 0.2 ? [hide, 0.15] : glow(0.35);
      if (seam < (heat > 0.9 ? 2.3 : 1.5)) return heat < 0.2 ? [hide, 0.04] : glow(0.5 + up * -0.2 + (hash2(px >> 2, py >> 2, 105) - 0.5) * 0.7);
      return [hide, s + (c < 0.3 ? 0.16 : 0) + (hash2(px, py, 106) - 0.5) * 0.16 - (c > 0.75 ? 0.08 : 0)];
    },
  });
  // Along the ridge of it, slabs stood on end, lit from beneath.
  for (let k = 0; k < 8; k++) {
    const c = body[Math.floor(((k + 0.7) / 8.6) * (body.length - 1))];
    const h = 8 + 6 * Math.sin(((k + 1) / 9) * Math.PI) + (k & 1) * 2.5 + (heat > 0.9 ? 2 : 0);
    const [x, v] = [c[0], c[1] - c[2] + 2.5];
    b.poly([[x - 5, v + 1.6], [x + 5, v + 1.6], [x + 1 - 5, v - h], [x - 5.6, v - h * 0.7]], (px, py) => {
      const q = (v + 1.6 - py) / h;
      return q < 0.28 * heat + 0.02 && heat > 0.2 ? glow(0.8 - q * 2) : [hide, 0.35 + q * 0.4 - (px - x) / 26];
    });
  }
  leg(45, 0, -0.03);
  leg(84 + on * 0.6, 2, -0.03);
  // The head: low, wide, and shut like a stove.
  const [hx, hy] = [104 + on * 1.3 + (spit && !at ? -5 : 0), (cool ? 47 : dead || asleep ? 47 : spit ? (at ? 34 : 26) : move === 0 ? 42 : 40) + bob];
  const gape = spit ? (at ? 6 : 1.4) : cool ? 3 : dead ? 2 : asleep ? 0 : 1.2;
  b.tube([[92 + on, 39 + y, 11], [98 + on, (39 + y + hy) / 2, 9.4], [hx, hy, 8.4]], hide, { scale: 5, hot: heat > 0.2 ? LADDERS.fire : undefined });
  b.tube([[hx - 1, hy + 5, 4.8], [hx + 8, hy + 6 + gape * 0.7, 4], [hx + 15, hy + 5 + gape * 1.3, 2.6]], hide, { dim: 0.08 });
  if (gape > 0.5) b.poly([[hx + 1, hy + 2], [hx + 16, hy + 2.4], [hx + 15.4, hy + 5 + gape * 1.2], [hx + 7, hy + 5 + gape * 0.7]], () => (heat < 0.2 ? [LADDERS.fire, 0.05] : glow(0.8)), false);
  b.tube([[hx - 3, hy - 1, 8], [hx + 5, hy - 0.4, 7], [hx + 12, hy + 0.6, 5], [hx + 17, hy + 1.2, 3.6]], hide, { scale: 4 });
  for (let k = 0; k < 4; k++) b.poly([[hx + 5 + k * 3.2, hy + 4.4], [hx + 7 + k * 3.2, hy + 4.4], [hx + 6 + k * 3.2, hy + 7.4 + (k & 1)]], () => [H, 0.9], false);
  // Two blunt horns before the eyes, and a brow of slag.
  b.tube([[hx + 9, hy - 4, 2.6], [hx + 14, hy - 9, 1.9], [hx + 15, hy - 14, 0.8]], H, { rings: 2.4 });
  b.tube([[hx - 1, hy - 6, 3], [hx + 1, hy - 13, 2.2], [hx - 2, hy - 19, 0.8]], H, { rings: 2.4 });
  if (!asleep && !dead) b.part(hx + 4, hy - 3, hx + 8, hy, (px, py) => (Math.abs(px - hx - 6) + Math.abs(py - hy + 1.6) * 1.6 < 2.4 ? [LADDERS.fire, cool ? 0.35 : 0.95] : null));
  else b.poly([[hx + 3.6, hy - 2], [hx + 8, hy - 1.4], [hx + 8, hy - 0.6], [hx + 3.6, hy - 1]], () => [hide, 0], false);
  const s = b.done(66, g + b.dy);
  if (dead) return s;
  // What comes off it: sparks when it is hot, steam when that has gone.
  for (let k = 0; k < (cool ? 16 : act === 'swing' ? 26 : 9); k++) {
    const u = (hash2(k, 1, 107) + f * 0.25 + (cool ? 0 : at * 0.33)) % 1;
    const [x, v] = [Math.round(38 + hash2(k, 2, 107) * 60 + u * 5 * Math.sin(k)), Math.round(18 + y + b.dy - u * (cool ? 24 : 34))];
    const r = cool ? 2 + Math.round(u * 2) : k % 4 === 0 ? 1 : 0;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const c = (v + j) * b.w + x + i;
      if (v + j < 0 || s.cells[c] || (cool && ((i + j + v) & 1 || i * i + j * j > r * r + 1))) continue;
      s.cells[c] = cool ? cell(R.snow, u > 0.5 ? 3 : 2) : cell(R.fire, u > 0.6 ? 1 : u > 0.3 ? 2 : 3);
    }
  }
  if (spit && at) for (let k = 0; k < 24; k++) {
    // Cinders, out of its mouth in a spread.
    const [u, v] = [hash2(k, 4, 108), hash2(k, 5, 108) - 0.5];
    const [x, z] = [Math.round(hx + 18 + u * 26), Math.round(hy + b.dy + 6 + v * (6 + u * 22) + u * 6)];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2 + (k & 1); i++) if (x + i < b.w && z + j < b.h) s.cells[(z + j) * b.w + x + i] = cell(R.fire, k % 3 === 0 ? 3 : 2);
  }
  return s;
}

const natives = { troll, pike, eagle, cinderback };
Object.assign(bodies, natives);
for (const k of Object.keys(natives)) breathes.add(k), rears.add(k);
sunk.add('pike');

/** What a troll has got together, over the years: a heap of it, none of it matching. `v` 'had' is what is left when somebody has been through it. */
function heap(sc: Scene, p: P): void {
  const { x, y } = p;
  const put = (dx: number, dy: number, ramp: number, s: number): void => sc.put(x + dx, y + dy, ramp, s, y);
  const top = p.v === 'had' ? 5 : 13;
  for (let dx = -19; dx <= 19; dx++) {
    const h = top * Math.sqrt(Math.max(0, 1 - (dx / 19.5) ** 2)) * (0.8 + 0.3 * vnoise(dx * 0.4, 1, 111));
    for (let d = 0; d < h; d++) {
      const n = Math.floor(hash2((dx + 40) >> 2, d >> 2, 112) * 6);
      put(dx, -d, [R.leather, R.metal, R.wood, R.cream, R.blue, R.red][n], 0.24 + 0.5 * hash2((dx + 40) >> 2, d >> 2, 113) - 0.015 * dx + 0.2 * (d / 13));
    }
  }
  if (p.v === 'had') return;
  // The better things: a kettle, a wheel, a boot, a shield, and a sword on end that nobody has been able to use for a while.
  for (let a = 0; a < 40; a++) for (const r of [6, 5.4]) put(-10 + Math.round(Math.cos(a / 6.3) * r), -11 + Math.round(Math.sin(a / 6.3) * r), R.wood, r > 5.8 ? 0.25 : 0.7);
  for (const [ux, uy] of [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7]]) for (let k = -5; k <= 5; k++) put(-10 + Math.round(ux * k), -11 + Math.round(uy * k), R.wood, 0.55);
  for (let dy = -4; dy <= 3; dy++) for (let dx = -5; dx <= 5; dx++) if ((dx / 5.4) ** 2 + (dy / 4.4) ** 2 < 1) put(4 + dx, -14 + dy, R.metal, 0.5 - dx * 0.06 - dy * 0.06);
  for (let k = -4; k <= 4; k++) put(4 + k, -19 - Math.round(2.4 * Math.sqrt(1 - (k / 4.4) ** 2)), R.metal, 0.2);
  for (let d = 0; d < 17; d++) put(12 + (d >> 3), -8 - d, R.metal, 0.9), put(13 + (d >> 3), -8 - d, R.metal, 0.35);
  for (let k = -3; k <= 4; k++) put(12 + k, -11, R.gold, 0.6);
  for (let dy = -5; dy <= 5; dy++) for (let dx = -4; dx <= 4; dx++) { const q = Math.hypot(dx * 1.2, dy); if (q < 5.4) put(-1 + dx, -4 + dy - 1, q > 4.4 ? R.metal : q < 1.4 ? R.gold : R.red, q > 4.4 ? 0.8 : 0.6 - dx * 0.05); }
}
Object.assign(PROPS, { trollheap: { draw: heap, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + 3, p.y + 1, 22, 3) } });
