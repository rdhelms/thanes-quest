// Under the ground, the third part: what stands about in the rooms that are fought over (see
// src/game/data/depths.ts). Some of it is to be put between oneself and something in a hurry: a
// pit-prop goes from the floor to the roof, and stops whatever runs into it. Importing this file
// registers them. For anything against the back wall, y is the floor line; for the rest, the foot.

import { fbm, hash2 } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { Scene, line } from './scene';
import type { PropDef } from './types';

type P = PropDef;

/** A pine trunk with the bark on, wedged between the floor and the roof, with a wedge knocked in at the foot of it. */
function pitprop(sc: Scene, p: P): void {
  const { x, y } = p;
  const lean = p.v === 'back' ? -5 : 5;
  for (let py = 0; py < y; py++) {
    const cx = x + (lean * (y - py)) / y;
    const hw = py < 7 ? 13 : 5;
    for (let px = Math.floor(cx - hw); px <= cx + hw; px++) {
      const nx = (px - cx) / hw;
      const bark = fbm(px * 0.45, py * 0.09, 301, 3) - 0.5;
      sc.put(px, py, R.wood, py < 7 ? 0.5 - 0.05 * py - 0.1 * nx : 0.46 - 0.3 * nx + bark * 0.5, y);
    }
  }
  // Worn pale where something keeps brushing past it, with hairs caught in the bark.
  for (let k = 0; k < 9; k++) sc.put(x + 1 - 4 + Math.floor(hash2(k, 1, 302) * 8), y - 18 - Math.floor(hash2(k, 2, 302) * 9), R.white, 0.6 + 0.4 * hash2(k, 3, 302), y);
  for (let k = 0; k < 4; k++) line(sc, x - 9 + k, y - 1, x - 3, y - 6 + k, R.wood, 0.62 - 0.08 * k, y, 1.4);
  sc.blockEllipse(x, y - 2, 9, 3);
}

/** A chair cut out of one stone, wide enough for somebody bigger than anybody. */
function stoneseat(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 50; py < y; py++)
    for (let px = x - 17; px <= x + 17; px++) {
      const ax = Math.abs(px - x);
      const top = y - 50 + Math.floor((ax * ax) / 26);
      const back = py >= top && py < y - 17 && ax <= 13;
      const arm = py >= y - 25 && ax >= 11;
      const seat = py >= y - 17;
      if (!back && !arm && !seat) continue;
      let s = 0.5 - 0.012 * (px - x) + (fbm(px * 0.14, py * 0.14, 303, 3) - 0.5) * 0.24;
      if (py === top || (arm && py === y - 25) || (seat && !arm && py === y - 17)) s += 0.2;
      if (back && !arm && ax === 10) s = 0.2;
      if (seat && !arm && py > y - 15) s -= 0.16;
      sc.put(px, py, R.stone, s, y);
    }
  // The sun again, on the back of it, over where a head would come.
  for (let k = 0; k < 12; k++) line(sc, x, y - 39, x + Math.cos((k * Math.PI) / 6) * 6, y - 39 + Math.sin((k * Math.PI) / 6) * 6, R.gold, 0.4 + 0.3 * (k & 1), y, 1);
  sc.blockRect(x - 18, y - 6, x + 19, y + 1);
}

/** A slab as big as a door, lying where it fell, broken in two across the middle. */
function halfslab(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const [cx, cy, w, tilt] of [[x - 17, y, 28, -0.1], [x + 17, y + 5, 30, 0.14]] as const)
    for (let px = cx - w / 2; px < cx + w / 2; px++) {
      const jag = Math.floor(hash2(px >> 1, cx, 304) * 3);
      const base = cy + Math.round((px - cx) * tilt);
      for (let py = base - 11 + (Math.abs(px - cx) > w / 2 - 4 ? jag : 0); py < base; py++) {
        const face = py >= base - 4;
        sc.put(px, py, R.rock, (face ? 0.24 : 0.56) + (fbm(px * 0.16, py * 0.3, 305, 3) - 0.5) * 0.22 - 0.003 * (px - x), 0);
      }
    }
}

/** Straw and dry moss, trodden round and round into a bed: `w` across. */
function straw(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = (p.w ?? 36) / 2;
  const seed = p.seed ?? 1;
  for (let py = Math.floor(y - w * 0.36); py <= y + w * 0.36; py++)
    for (let px = Math.floor(x - w); px <= x + w; px++) {
      const d = Math.hypot((px - x) / w, (py - y) / (w * 0.36)) + (hash2(px, py, seed + 306) - 0.5) * 0.4;
      if (d > 1) continue;
      const stalk = hash2(px >> 2, py, seed + 307);
      const s = 0.3 + 0.3 * stalk + (d > 0.62 ? 0.18 : -0.06);
      sc.put(px, py, hash2(px, py, 308) > 0.95 ? R.white : R.thatch, s, 0);
    }
}

/** What has been eaten, pushed to one side. */
function bonepile(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let k = 0; k < 22; k++) {
    const [a, b] = [hash2(k, 1, 309), hash2(k, 2, 309)];
    const bx = x + (a - 0.5) * 38;
    const by = y - b * 10 * (1 - Math.abs(a - 0.5) * 1.6);
    const t = hash2(k, 3, 309) * Math.PI;
    line(sc, bx, by, bx + Math.cos(t) * 7, by + Math.sin(t) * 3, R.cream, 0.45 + 0.4 * hash2(k, 4, 309), y - 2, 1.3);
  }
}

/** A hole in a cellar wall, stones and all, come through from the other side; what fell out of it lies below. */
function wallhole(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 50; py < y; py++)
    for (let px = x - 34; px <= x + 34; px++) {
      const d = Math.hypot((px - x) / 27, (py - (y - 18)) / 30) + (hash2(px >> 3, py >> 2, 310) - 0.5) * 0.24;
      if (d > 1.08) continue;
      if (d > 0.92) sc.put(px, py, R.rock, 0.62 - 0.2 * hash2(px, py, 311), 0);
      else sc.put(px, py, R.ink, 0.1, 0);
    }
  // Eyes, a long way back.
  for (const [ex, ey] of [[-9, -20], [4, -12], [11, -26]]) for (const dx of [0, 3]) sc.put(x + ex + dx, y + ey, R.red, 0.9, 0);
  for (let k = 0; k < 16; k++) {
    const [cx, cy, r] = [x + (hash2(k, 1, 312) - 0.5) * 66, y + 1 + hash2(k, 2, 312) * 9, 2 + hash2(k, 3, 312) * 3];
    for (let py = Math.floor(cy - r); py <= cy; py++)
      for (let px = Math.floor(cx - r * 1.4); px <= cx + r * 1.4; px++) if (((px - cx) / (r * 1.4)) ** 2 + ((py - cy) / r) ** 2 < 1) sc.put(px, py, R.rock, py < cy - r + 1.6 ? 0.66 : 0.4, 0);
  }
}

/** A nest, as high as somebody's chest, of sacking and straw and curtains. */
function nest(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let px = x - 38; px <= x + 38; px++) {
    const nx = (px - x) / 38;
    const h = 34 * Math.sqrt(Math.max(0, 1 - nx * nx)) * (0.86 + 0.28 * fbm(px * 0.09, 1, 313, 3));
    for (let py = Math.floor(y - h); py < y; py++) {
      const t = (y - py) / 34;
      const patch = fbm(px * 0.07, py * 0.11, 314, 2);
      const ramp = patch > 0.63 ? R.red : patch < 0.36 ? R.cream : R.thatch;
      const s = 0.26 + 0.42 * t - 0.16 * nx + (hash2(px >> 1, py, 315) - 0.5) * 0.34;
      sc.put(px, py, ramp, ramp === R.thatch ? s : s * 0.8, y);
    }
  }
  for (let k = 0; k < 7; k++) sc.put(x - 26 + Math.floor(hash2(k, 1, 316) * 52), y - 3 - Math.floor(hash2(k, 2, 316) * 14), R.metal, 0.95, y);
  sc.blockEllipse(x, y - 4, 36, 5);
}

/** A rack along the wall for a great many more spears than are in it. */
function spearrack(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const top of [y - 38, y - 14]) for (let py = top; py < top + 4; py++) for (let px = x - 44; px <= x + 44; px++) sc.put(px, py, R.wood, (px - x + 88) % 8 < 2 && py < top + 2 ? 0.12 : 0.5 - 0.09 * (py - top), 0);
  for (const k of [-38, -14, 26]) {
    line(sc, x + k, y - 2, x + k + 2, y - 58, R.wood, 0.6, 0, 1.4);
    for (let j = 0; j < 7; j++) for (let i = -Math.min(1, j >> 1); i <= Math.min(1, j >> 1); i++) sc.put(x + k + 2 + i, y - 64 + j, R.metal, 0.75 - 0.15 * i, 0);
  }
}

Object.assign(PROPS, Object.fromEntries(Object.entries({ pitprop, stoneseat, halfslab, straw, bonepile, wallhole, nest, spearrack }).map(([k, draw]) => [k, { draw }])));
