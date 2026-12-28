// What lies under the towers out past the first wall, where whoever built them dug down into
// something older than they were: a wood's roots, a drowned hall under the ice, a stair the wind
// made, a forge nobody let go out. One for each of the four far countries (src/game/data/
// deepfar.ts). Fetched with the rest of what is under the ground (src/game/under.ts), and
// registered by importing it. For anything against the back wall, y is the floor line; for the
// rest, the foot. A band across the floor (`x`, `w`) goes from the wall to the foot of the picture.

import { LAYERS } from './layers';
import { clamp, fbm, hash2, lerp, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import type { LayerDef, PropDef } from './types';

type P = PropDef;
const num = (l: LayerDef, k: string, d: number): number => (typeof l[k] === 'number' ? (l[k] as number) : d);

/** Cells, as mud cracks or stone cools: how far a point is from the edge of its own, and which it is. */
function cells(x: number, y: number, size: number, seed: number): { edge: number; id: number } {
  const [gx, gy] = [Math.floor(x / size), Math.floor(y / size)];
  let [a, b, id] = [9, 9, 0];
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const d = Math.hypot(gx + i + hash2(gx + i, gy + j, seed) - x / size, gy + j + hash2(gx + i, gy + j, seed + 1) - y / size);
      if (d < a) [b, a, id] = [a, d, hash2(gx + i, gy + j, seed + 2)];
      else if (d < b) b = d;
    }
  return { edge: b - a, id };
}

/** A root, thick at one end and thin at the other, along a run of points: round, lit from the upper left, bark and all. */
function root(sc: Scene, pts: readonly (readonly [number, number])[], r0: number, r1: number, base: number, seed: number, moss = 0): void {
  const segs = pts.length - 1;
  const at = (t: number): [number, number] => {
    const k = Math.min(segs - 1, Math.floor(t * segs));
    const u = t * segs - k;
    const [p0, p1, p2, p3] = [pts[Math.max(0, k - 1)], pts[k], pts[k + 1], pts[Math.min(segs, k + 2)]];
    const on = (i: 0 | 1): number => 0.5 * (2 * p1[i] + (p2[i] - p0[i]) * u + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * u * u + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * u * u * u);
    return [on(0), on(1)];
  };
  const long = pts.slice(1).reduce((n, p, k) => n + Math.hypot(p[0] - pts[k][0], p[1] - pts[k][1]), 0);
  const steps = Math.ceil(long * 1.4);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const [cx, cy] = at(t);
    const [nx, ny] = at(Math.min(1, t + 0.01));
    const len = Math.hypot(nx - cx, ny - cy) || 1;
    const r = lerp(r0, r1, t) * (0.9 + 0.2 * vnoise(t * long * 0.09, seed, 401));
    for (let py = Math.floor(cy - r); py <= cy + r; py++)
      for (let px = Math.floor(cx - r); px <= cx + r; px++) {
        const [dx, dy] = [px + 0.5 - cx, py + 0.5 - cy];
        const d = Math.hypot(dx, dy) / r;
        if (d > 1) continue;
        // Across it: from -1, on the side the light is, to 1; and the bark runs along it.
        const across = (dx * -(ny - cy) + dy * (nx - cx)) / len / r;
        const lit = -(dx * 0.6 + dy * 0.8) / r;
        const bark = fbm(across * 5 + seed, t * long * 0.12, 402, 3) - 0.5;
        const green = moss && lit > 0.35 && fbm(px * 0.12, py * 0.12, seed + 403, 3) < moss;
        sc.put(px, py, green ? R.green : R.wood, (green ? 0.4 : 0.4) + 0.26 * lit + bark * 0.5 - (d > 0.86 ? 0.16 : 0), base);
      }
  }
}

// ---------------------------------------------------------------------------------------------
// Walls and floors

/** Earth and boulders, held up by the roots of something enormous. */
function rootWall(sc: Scene, fl: number, seed: number): void {
  for (let y = 0; y < fl; y++)
    for (let x = 0; x < PW; x++) {
      const c = cells(x + 30 * fbm(x * 0.03, y * 0.03, seed, 2), y * 1.25, 21, seed + 5);
      const stone = c.id > 0.55 && c.edge > 0.12;
      const dirt = 0.26 + 0.3 * (fbm(x * 0.06, y * 0.11, seed + 6, 4) - 0.5) + 0.12 * (y / fl);
      sc.put(x, y, stone ? R.stoneW : R.earth, stone ? 0.3 + 0.24 * clamp(c.edge * 1.6) + 0.14 * (c.id - 0.7) + 0.1 * (fbm(x * 0.2, y * 0.2, seed + 7, 2) - 0.5) : dirt - (c.id > 0.55 ? 0.1 : 0));
    }
  // Threads first, then the great ones over them, down out of the roof and in along the foot of the wall.
  for (let k = 0; k < 26; k++) {
    const x = hash2(k, 1, seed + 8) * PW;
    const len = 14 + 60 * hash2(k, 2, seed + 8);
    line(sc, x, 0, x + (hash2(k, 3, seed + 8) - 0.5) * 22, len, R.wood, 0.24 + 0.2 * hash2(k, 4, seed + 8), 0, 1.2);
  }
  const from = hash2(1, 9, seed) * 40;
  for (let k = 0; k < 6; k++) {
    const x = from - 10 + k * 62 + (hash2(k, 5, seed) - 0.5) * 26;
    if (Math.abs(x - 44) < 20 || Math.abs(x - 276) < 20) continue;
    const way = hash2(k, 6, seed) > 0.5 ? 1 : -1;
    const w = 5 + 5 * hash2(k, 7, seed);
    root(sc, [[x - way * 16, -8], [x + way * 4, 24], [x - way * 5, 58], [x + way * 9, fl - 8], [x + way * 30, fl + 3]], w, w * 0.5, 0, seed + k * 7, 0.44);
    if (k % 2) root(sc, [[x - way * 2, 40], [x - way * 18, 64], [x - way * 24, fl - 4], [x - way * 40, fl + 2]], w * 0.55, 1.4, 0, seed + k * 7 + 3, 0.4);
  }
}

/** Trodden leaf-mould, with roots running just under the top of it. */
function rootFloor(sc: Scene, fl: number, seed: number): void {
  for (let y = fl; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const deep = (y - fl) / (PH - fl);
      const vein = Math.abs(fbm(x * 0.022 + seed, y * 0.05, seed + 11, 3) - 0.5);
      const moss = fbm(x * 0.03, y * 0.07, seed + 12, 3);
      let s = 0.3 + 0.12 * deep + 0.3 * (fbm(x * 0.12, y * 0.24, seed + 13, 3) - 0.5) + (hash2(x >> 1, y, seed + 14) - 0.5) * 0.1;
      if (y < fl + 4) s *= 0.55 + 0.1 * (y - fl);
      if (vein < 0.022) sc.put(x, y, R.wood, 0.44 - vein * 6 + (vein < 0.008 ? 0.1 : 0));
      else sc.put(x, y, moss > 0.6 ? R.green : hash2(x >> 1, y >> 1, seed + 15) > 0.985 ? R.leather : R.earth, moss > 0.6 ? s * 0.9 + 0.06 : s);
    }
}

/** A hall that has stood under a lake: big old courses of stone, seen through a sheet of ice as thick as an arm. */
function iceWall(sc: Scene, fl: number, seed: number): void {
  for (let y = 0; y < fl; y++)
    for (let x = 0; x < PW; x++) {
      const r = Math.floor((y + 6) / 18);
      const ox = x + (r & 1 ? 20 : 0) + seed * 7;
      const joint = ox % 40 === 0 || (y + 6) % 18 === 0;
      const block = 0.4 + 0.16 * (hash2(Math.floor(ox / 40), r, seed + 21) - 0.5) + 0.2 * (fbm(x * 0.1, y * 0.1, seed + 22, 3) - 0.5);
      // How thick it lies: in long runs, down the wall, heavier toward the foot of it.
      const run = fbm(x * 0.05, y * 0.012, seed + 23, 4) + 0.24 * (y / fl) - 0.04;
      if (run < 0.47) {
        sc.put(x, y, R.stone, joint ? 0.12 : block);
        continue;
      }
      const edge = run < 0.485;
      const ridge = Math.sin(x * 0.42 + 6 * fbm(x * 0.05, y * 0.02, seed + 24, 2));
      const thick = clamp((run - 0.47) * 4);
      const s = 0.16 + 0.34 * thick + 0.13 * ridge + (joint ? -0.1 : 0.12 * (block - 0.4)) + (edge ? 0.3 : 0);
      sc.put(x, y, thick > 0.36 ? R.ice : R.water, thick > 0.36 ? s * 0.72 : s + 0.24);
      if (ridge > 0.96 && thick > 0.3 && hash2(x >> 1, y >> 4, seed + 25) > 0.5) sc.put(x, y, R.ice, 0.92);
    }
  // A row of icicles along the roof.
  for (let k = 0; k < 46; k++) {
    const x = Math.floor(hash2(k, 1, seed + 26) * PW);
    const h = 5 + 22 * hash2(k, 2, seed + 26) ** 2;
    for (let y = 0; y < h; y++) for (let i = 0; i <= 2.4 * (1 - y / h); i++) sc.put(x + i, y, R.ice, 0.5 + 0.3 * (y / h) + (i === 0 ? 0.2 : 0));
  }
}

/** Flagstones with a glaze on them, and the old lake's sand in the joints. */
function iceFloor(sc: Scene, fl: number, seed: number): void {
  for (let y = fl; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const d = (y - fl + 8) / 78;
      const u = (x - 160) / d / 40 + seed;
      const row = Math.floor(6 / d);
      const joint = Math.abs(u + (row & 1) * 0.5 - Math.round(u + (row & 1) * 0.5)) < 0.018 / d + 0.012 || Math.floor(6 / ((y - fl + 7) / 78)) !== row;
      const ice = fbm(x * 0.022, y * 0.07, seed + 31, 3);
      const s = 0.34 + 0.16 * (hash2(Math.round(u + (row & 1) * 0.5), row, seed + 32) - 0.5) + 0.14 * (fbm(x * 0.14, y * 0.3, seed + 33, 2) - 0.5);
      if (ice > 0.52) {
        const sheen = vnoise(x * 0.05 + y * 0.3, y * 0.5, seed + 34);
        sc.put(x, y, R.ice, 0.14 + 0.26 * sheen + (joint ? -0.08 : 0) + (ice < 0.533 ? 0.26 : 0) + (sheen > 0.86 ? 0.24 : 0));
      } else sc.put(x, y, joint ? R.earth : R.stone, joint ? 0.3 : s + (y < fl + 4 ? -0.16 : 0));
    }
}

/** Pale rock in a hundred beds, and all of it worn into flutes and hollows by wind. */
function windWall(sc: Scene, fl: number, seed: number): void {
  for (let y = 0; y < fl; y++)
    for (let x = 0; x < PW; x++) {
      const warp = 26 * (fbm(x * 0.011, y * 0.02, seed + 41, 3) - 0.5) + 10 * Math.sin(x * 0.02 + seed);
      const v = y + warp;
      const bed = Math.floor(v / 7);
      const in_ = v / 7 - bed;
      const hollow = fbm(x * 0.016, v * 0.05, seed + 42, 3);
      let s = 0.42 + 0.3 * (hash2(bed, 1, seed + 43) - 0.5) + 0.22 * (0.5 - in_) + 0.7 * (hollow - 0.5) + 0.08 * (fbm(x * 0.2, y * 0.2, seed + 44, 2) - 0.5);
      if (hollow < 0.36) s = Math.min(s, 0.16);
      else if (hollow < 0.385) s += 0.24;
      s *= 0.72 + 0.4 * (y / fl);
      sc.put(x, y, hash2(bed, 2, seed + 45) > 0.72 ? R.cream : R.rock, hash2(bed, 2, seed + 45) > 0.72 ? s * 0.42 : s);
      // Snow, sifted along whatever will hold it.
      if (in_ < 0.24 && hollow > 0.5 && fbm(x * 0.06, bed, seed + 46, 2) > 0.55) sc.put(x, y, R.snow, 0.5 + 0.3 * hollow);
    }
}

/** Bare rock scoured smooth, and fine snow going over it all one way. */
function windFloor(sc: Scene, fl: number, seed: number): void {
  for (let y = fl; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const snow = fbm(x * 0.016 + y * 0.02, y * 0.15, seed + 51, 4);
      const s = 0.44 + 0.26 * (fbm(x * 0.03, y * 0.13, seed + 52, 3) - 0.5) + 0.08 * ((y - fl) / 70) - (y < fl + 4 ? 0.2 : 0) + (Math.abs(fbm(x * 0.03, y * 0.06, seed + 53, 3) - 0.5) < 0.007 ? -0.2 : 0);
      if (snow > 0.54) sc.put(x, y, R.snow, 0.34 + 1.5 * (snow - 0.5) + 0.08 * Math.sin(x * 0.12 + y * 0.8));
      else sc.put(x, y, R.rock, s);
    }
}

/** Black rock that cooled standing up, in columns, with the heat still showing down between some of them. */
function slagWall(sc: Scene, fl: number, seed: number): void {
  let x0 = -4;
  for (let k = 0; x0 < PW; k++) {
    const w = 9 + Math.floor(hash2(k, 1, seed + 61) * 8);
    const top = -6 + 20 * hash2(k, 2, seed + 61) ** 2;
    const hot = hash2(k, 3, seed + 61) > 0.74;
    const step = fl - (hash2(k, 4, seed + 61) > 0.72 ? 12 + 22 * hash2(k, 5, seed + 61) : 0);
    for (let x = x0; x < x0 + w; x++)
      for (let y = 0; y < fl; y++) {
        const n = (x - x0) / w;
        const face = n < 0.3 ? 0.36 : n < 0.72 ? 0.26 : 0.13;
        const joint = Math.floor((y + hash2(k, 6, seed) * 30) / 23) !== Math.floor((y - 1 + hash2(k, 6, seed) * 30) / 23);
        let s = face + 0.12 * (fbm(x * 0.14, y * 0.05, seed + 62, 3) - 0.5) - (joint ? 0.12 : 0) + (hash2(k, 7, seed + 61) - 0.5) * 0.08;
        if (y < top) s = 0.05;
        // One broken off short: the top of it, and the next rank behind.
        if (y < step && step < fl) s = y > step - 4 ? 0.46 - 0.1 * n : s * 0.62;
        sc.put(x, y, R.rock, s);
        const glow = hot && n < 0.15 ? fbm(y * 0.05, k, seed + 63, 2) + 0.3 * (y / fl) - 0.52 : 0;
        if (glow > 0) sc.put(x, y, R.fire, 0.26 + 2.2 * glow);
      }
    x0 += w;
  }
}

/** The same rock underfoot, cracked into plates, and some of the cracks lit. */
function slagFloor(sc: Scene, fl: number, seed: number): void {
  for (let y = fl; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const d = 0.5 + (y - fl) / 80;
      const c = cells((x - 160) / d + 400, ((y - fl) * 2.1) / d + 200, 27, seed + 71);
      const heat = fbm(x * 0.018, y * 0.04, seed + 72, 3);
      const s = 0.2 + 0.12 * (c.id - 0.5) + 0.12 * (fbm(x * 0.12, y * 0.24, seed + 73, 3) - 0.5) + 0.1 * clamp(0.3 - c.edge) * (c.edge > 0.09 ? 1 : 0);
      if (c.edge < 0.07) sc.put(x, y, heat > 0.55 ? R.fire : R.ink, heat > 0.55 ? 0.14 + 1.8 * (heat - 0.55) + (c.edge < 0.03 ? 0.16 : 0) : 0);
      else sc.put(x, y, R.rock, (y < fl + 4 ? s * 0.6 : s) + (heat > 0.55 && c.edge < 0.16 ? 0.06 : 0));
      if (c.edge > 0.2 && fbm(x * 0.05, y * 0.12, seed + 74, 3) > 0.6) sc.put(x, y, R.grey, 0.2 + 0.24 * hash2(x, y, seed + 75));
    }
}

// ---------------------------------------------------------------------------------------------
// In the Tall Woods

/** Roots grown down over the way on, as thick as a wrist and as close as a basket. `v: 'cut'`: hacked through, and the ends of them. */
function rootCurtain(sc: Scene, p: P): void {
  const { x, y } = p;
  const cut = p.v === 'cut';
  for (let k = 0; k < 15; k++) {
    const rx = x - 25 + k * 3.6 + (hash2(k, 1, 411) - 0.5) * 4;
    const w = 1.5 + 1.8 * hash2(k, 2, 411);
    const sway = (hash2(k, 3, 411) - 0.5) * 12;
    const mid = Math.abs(k - 7) < 5;
    if (cut && mid) {
      const h = 10 + 9 * hash2(k, 4, 411);
      root(sc, [[rx, y - 62], [rx + sway * 0.3, y - 62 + h]], w, w * 0.8, y, k + 40);
      root(sc, [[rx + sway, y + 2], [rx + sway * 1.2, y - 3 - 5 * hash2(k, 5, 411)]], w, w * 0.7, 0, k + 60);
      sc.put(rx + sway * 0.3, y - 62 + h, R.cream, 0.7, y);
    } else root(sc, [[rx, y - 64], [rx + sway, y - 40], [rx - sway * 0.6, y - 20], [rx + sway * 0.8, y + 2]], w, w * 0.8, y, k + 40, 0.3);
  }
}

/** Mushrooms that give their own light: up the foot of the wall in shelves (`v: 'shelf'`), or standing on the floor. `r`: how many. */
function glowcaps(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  const n = p.r ?? 7;
  const all = Array.from({ length: n }, (_, k) => ({ dx: (hash2(k, 1, seed + 421) - 0.5) * (p.w ?? 34), up: p.v === 'shelf' ? hash2(k, 2, seed + 421) * (p.h ?? 40) : -hash2(k, 2, seed + 421) * 7, r: 2.2 + 4 * hash2(k, 3, seed + 421) ** 2, k }));
  for (const { dx, up, r, k } of all.sort((a, b) => b.up - a.up)) {
    const [cx, foot] = [x + dx, y - up];
    const stem = p.v === 'shelf' ? 0 : 4 + r * 1.7;
    for (let j = 0; j < stem; j++) for (let i = -0.8; i <= 0.8; i++) sc.put(cx + i, foot - j, R.cream, 0.34 + 0.3 * (j / stem), foot);
    const cy = foot - stem;
    for (let j = 0; j <= r * 0.95; j++) {
      const hw = r * Math.sqrt(1 - (j / (r * 1.05)) ** 2);
      for (let px = Math.floor(cx - hw); px <= cx + hw; px++) {
        const gill = j < 1;
        sc.put(px, cy - j, R.glow, gill ? 1 : 0.5 + 0.24 * (j / r) - (0.12 * (px - cx)) / r + (hash2(px, k, 422) > 0.88 ? 0.3 : 0), foot);
      }
    }
    sc.shadowEllipse(cx, foot, r, 1.6);
  }
}

/** A tunnel something round has gone in by, through earth and root alike, and left as smooth as a pipe. */
function borehole(sc: Scene, p: P): void {
  const { x, y } = p;
  const r = p.r ?? 15;
  const cy = y - r + 2;
  for (let py = Math.floor(cy - r - 4); py < y; py++)
    for (let px = x - r - 4; px <= x + r + 4; px++) {
      const a = Math.atan2(py - cy, px - x);
      const d = Math.hypot(px - x, py - cy) + 1.6 * Math.sin(a * 9 + r);
      if (d > r + 3) continue;
      if (d > r - 1) sc.put(px, py, R.wood, 0.5 - 0.24 * Math.sin(a) + 0.2 * (hash2(px, py, 431) - 0.5), 0);
      else {
        const ring = Math.sin((r - d) * 1.5) * 0.06;
        sc.put(px, py, d > r * 0.55 ? R.earth : R.ink, d > r * 0.55 ? 0.34 * ((d - r * 0.55) / (r * 0.45)) + ring : 0, 0);
      }
    }
  // What was in the way of it, chewed small.
  for (let k = 0; k < 26; k++) sc.put(x - r + hash2(k, 1, 432) * r * 2.4, y + hash2(k, 2, 432) * 7, k % 3 ? R.wood : R.cream, 0.5 + 0.3 * hash2(k, 3, 432), 0);
}

/** One of the great roots, come down through the roof and on into the floor: as thick as a horse, and nothing goes through it. */
function greatRoot(sc: Scene, p: P): void {
  const { x, y } = p;
  const s = p.v === 'back' ? -1 : 1;
  sc.shadowEllipse(x, y, 24, 5);
  for (const [dx, dy, w] of [[-22, 1, 4], [24, 0, 4.4], [-10, 5, 3.6], [15, 6, 3.4]] as const) root(sc, [[x, y - 22], [x + dx * 0.5, y - 6 + dy * 0.4], [x + dx, y + dy], [x + dx * 1.4, y + dy + 1]], 6, w * 0.3, y, dx + 70, 0.46);
  root(sc, [[x - 12 * s, -14], [x + 5 * s, 30], [x - 4 * s, y - 44], [x, y - 4]], 11, 10, y, p.seed ?? 5, 0.42);
  sc.blockEllipse(x, y - 2, 13, 5);
}

/** Leaves, bark and wing-cases, raked together into a bed by something with six legs. */
function mulch(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = (p.w ?? 60) / 2;
  for (let py = Math.floor(y - w * 0.5); py <= y + w * 0.3; py++)
    for (let px = Math.floor(x - w); px <= x + w; px++) {
      const d = Math.hypot((px - x) / w, py < y ? (py - y) / (w * 0.5) : (py - y) / (w * 0.3)) + (vnoise(px * 0.2, py * 0.3, 441) - 0.5) * 0.3;
      if (d > 1) continue;
      const leaf = hash2(px >> 1, py, 442);
      const case_ = hash2(px >> 2, py >> 1, 443) > 0.965;
      sc.put(px, py, case_ ? R.pine : leaf > 0.78 ? R.thatch : leaf > 0.5 ? R.leather : R.earth, (case_ ? 0.8 : 0.3) + 0.24 * (1 - d) + 0.24 * (leaf - 0.5), 0);
    }
}

// ---------------------------------------------------------------------------------------------
// In the Thousand Meres

/** Where a stretch of the floor has gone, and the lake has come up in it and skinned over. `v: 'open'`: broken; `v: 'thick'`: ice to be trusted. */
function thinIce(sc: Scene, p: P): void {
  const { x } = p;
  const w = p.w ?? 100;
  for (let py = 100; py < PH; py++) {
    const lean = (py - 100) * 0.16;
    const l = x - w / 2 - lean + 7 * (vnoise(py * 0.13, 1, 451) - 0.5);
    const r = x + w / 2 + lean + 7 * (vnoise(py * 0.13, 2, 451) - 0.5);
    for (let px = Math.floor(l) - 2; px <= r + 2; px++) {
      const e = Math.min(px - l, r - px);
      if (e < 0) sc.put(px, py, R.stone, 0.6, 0);
      else {
        const c = cells(px, py * 2, 30, 452);
        const deep = 0.12 + 0.2 * fbm(px * 0.03, py * 0.08, 453, 3);
        const open = p.v === 'open';
        const gap = open && c.edge < 0.2 + 0.16 * hash2(Math.round(c.id * 97), 1, 454);
        if (gap) sc.put(px, py, R.water, e < 3 ? 0.04 : deep + (vnoise(px * 0.1, py * 0.6, 455) > 0.76 ? 0.3 : 0), 0);
        else if (p.v === 'thick') sc.put(px, py, R.ice, 0.48 + 0.24 * vnoise(px * 0.04 + py * 0.2, py * 0.3, 456) + (c.edge < 0.03 ? 0.2 : 0), 0);
        else {
          // Black, with the light lying along it, and white lines through it that go further than anybody would like.
          const crack = c.edge < 0.035;
          const sheen = vnoise(px * 0.03 + py * 0.24, py * 0.4, 457);
          sc.put(px, py, crack ? R.ice : sheen > 0.78 ? R.ice : R.water, crack ? 0.62 + (open ? 0.2 : 0) : sheen > 0.78 ? 0.3 : deep + 0.14 * sheen + (open ? 0.24 : 0) + (e < 4 ? 0.16 : 0), 0);
          if (hash2(px, py, 458) > 0.994) sc.put(px, py, R.ice, 0.8, 0);
        }
      }
    }
    if (p.v === 'open') sc.blockRect(l, py, r + 1, py + 1);
  }
}

/** A great wooden wheel in a slot in the wall, and the bar that lets the water on to it. `v: 'down'`: the gate is down, and it hangs dry. */
function millWheel(sc: Scene, p: P): void {
  const { x, y } = p;
  const r = 35;
  const cy = y - 34;
  for (let py = cy - r - 5; py < y; py++)
    for (let px = x - r - 6; px <= x + r + 6; px++) {
      const d = Math.hypot(px - x, py - cy);
      if (d < r + 5 || (py > cy && Math.abs(px - x) < r + 5)) sc.put(px, py, d < r + 5 && d > r + 3 ? R.stone : R.ink, d > r + 3 && d < r + 5 ? 0.6 : 0, 0);
    }
  if (p.v !== 'down')
    for (let py = cy - r - 4; py < y + 2; py++) for (let px = x + 10; px < x + r + 4; px++) if (hash2(px, py >> 3, 461) > 0.3) sc.put(px, py, hash2(px, py >> 2, 462) > 0.7 ? R.ice : R.water, 0.4 + 0.5 * hash2(px, py >> 1, 463), 0);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6 + 0.16;
    line(sc, x, cy, x + Math.cos(a) * r, cy + Math.sin(a) * r, R.wood, 0.34 + 0.24 * -Math.sin(a), 0, 2.4);
    const [ex, ey] = [x + Math.cos(a) * r, cy + Math.sin(a) * r];
    line(sc, ex - Math.sin(a) * 6, ey + Math.cos(a) * 6, ex + Math.sin(a) * 2, ey - Math.cos(a) * 2, R.wood, 0.66, 0, 3);
  }
  for (let py = cy - r; py <= cy + r; py++)
    for (let px = x - r; px <= x + r; px++) {
      const d = Math.hypot(px - x, py - cy);
      if (Math.abs(d - r + 3) < 2.2 || Math.abs(d - 18) < 1.6) sc.put(px, py, R.wood, 0.5 - 0.2 * ((px - x) / r) - 0.16 * ((py - cy) / r) + 0.1 * (hash2(px, py, 464) - 0.5), 0);
      if (d < 4.5) sc.put(px, py, R.metal, 0.7 - d * 0.08, 0);
    }
  // The bar, in its bracket beside the slot.
  const bx = x - r - 14;
  line(sc, bx, y - 6, bx + (p.v === 'down' ? 9 : -7), y - 36, R.metal, 0.66, 0, 2.6);
  for (let py = y - 10; py < y; py++) for (let px = bx - 5; px <= bx + 5; px++) sc.put(px, py, R.stone, 0.62 - 0.03 * (px - bx), 0);
}

/** Water coming down the wall into a drain. `v: 'gone'`: stopped, and what was behind it: a niche, with something in it, or (`v: 'bare'`) nothing. */
function weir(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 17;
  const dry = p.v === 'gone' || p.v === 'bare';
  for (let py = 4; py < y + 5; py++)
    for (let px = x - hw - 3; px <= x + hw + 3; px++) {
      const ax = Math.abs(px - x);
      if (dry) {
        const niche = py > y - 40 && py < y - 12 && ax < 11 - (py < y - 34 ? (y - 34 - py) * 1.1 : 0);
        if (niche) sc.put(px, py, R.ink, 0, 0);
        else if (py > y - 43 && py < y - 9 && ax < 14) sc.put(px, py, R.stone, 0.62 - (py >= y - 12 ? 0.2 : 0), 0);
        else if (ax < hw && hash2(px, 1, 471) > 0.66 && hash2(px, py >> 3, 472) > 0.3) sc.put(px, py, R.ice, 0.34 + 0.3 * hash2(px, py >> 2, 473), 0);
      } else if (ax < hw + 1.5 * Math.sin(py * 0.2)) {
        const strand = vnoise(px * 0.5, py * 0.03, 474);
        sc.put(px, py, strand > 0.62 ? R.ice : R.water, strand > 0.62 ? 0.7 : 0.42 + 0.44 * strand + 0.1 * hash2(px, py >> 2, 475), 0);
      }
    }
  if (p.v === 'gone') for (let k = 0; k < 14; k++) sc.put(x - 6 + hash2(k, 1, 476) * 12, y - 13 - hash2(k, 2, 476) * 4, k % 3 ? R.gold : R.metal, 0.6 + 0.4 * hash2(k, 3, 476), 0);
  for (let px = x - hw - 8; px <= x + hw + 8; px++) for (let j = 0; j < 5; j++) sc.put(px, y + 3 + j, dry ? R.ink : R.ice, dry ? 0 : 0.55 + 0.4 * hash2(px, j, 477), 0);
}

/** A pillar of the drowned hall, carved round with waves, and the ice standing up its foot. It holds up the lake. */
function lakePillar(sc: Scene, p: P): void {
  const { x, y } = p;
  sc.shadowEllipse(x, y, 20, 5);
  for (let py = 0; py < y; py++) {
    const cap = py < 12 ? (12 - py) * 0.6 : 0;
    const hw = 9 + cap;
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const n = (px - x) / hw;
      const wave = Math.sin(py * 0.22 + 2.4 * Math.asin(clamp(n, -1, 1)));
      const s = 0.46 - 0.26 * n + (wave > 0.8 ? 0.2 : wave < -0.86 ? -0.18 : 0) + 0.14 * (fbm(px * 0.16, py * 0.14, 481, 3) - 0.5);
      sc.put(px, py, R.stone, s, y);
    }
  }
  for (let px = x - 17; px <= x + 17; px++) {
    const h = 26 * (1 - ((px - x) / 18) ** 2) * (0.55 + 0.7 * vnoise(px * 0.24, 3, 482));
    for (let j = 0; j < h; j++) sc.put(px, y + 2 - j, R.ice, 0.32 + 0.44 * (j / 26) - 0.012 * (px - x) + (vnoise(px * 0.5, j * 0.1, 483) > 0.7 ? 0.2 : 0), y);
  }
  sc.blockEllipse(x, y - 1, 15, 5);
}

/** Mussel shells, a great many, cracked and thrown down in a heap. */
function shellHeap(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 40;
  for (let k = 0; k < w * 2.6; k++) {
    const [a, b] = [hash2(k, 1, 491) + hash2(k, 5, 491) - 1, hash2(k, 2, 491)];
    const [cx, cy] = [x + a * w * 0.6, y - b * 13 * (1 - Math.abs(a))];
    const blue = hash2(k, 3, 491) > 0.4;
    for (let i = -3; i <= 3; i++) for (let j = 0; j < 2.4 - Math.abs(i) * 0.6; j++) sc.put(cx + i, cy - j, blue ? R.blue : R.white, blue ? 0.2 + 0.2 * j + 0.1 * hash2(k, i, 492) : 0.5 + 0.3 * j, cy < y - 5 ? y : 0);
  }
}

// ---------------------------------------------------------------------------------------------
// In the Bare Fells

/** A slit worn through to the outside: sky, and the snow that has come in by it. */
function windSlit(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 44;
  const w = p.w ?? 12;
  for (let py = y - h - 4; py <= y + 5; py++) {
    const t = clamp((y - py) / h);
    const hw = w * Math.sin(Math.PI * clamp(0.12 + 0.86 * t)) * (0.8 + 0.4 * vnoise(py * 0.13, x, 501));
    const cx = x + 6 * Math.sin(t * 2.4);
    for (let px = Math.floor(cx - hw - 4); px <= cx + hw + 4; px++) {
      const d = hw - Math.abs(px - cx);
      if (d < 0) sc.put(px, py, R.rock, px < cx ? 0.24 : 0.82, 0);
      else if (py > y - 7 + 2 * Math.sin(px * 0.5)) sc.put(px, py, R.snow, 0.7 + 0.2 * hash2(px, py, 502), 0);
      else sc.put(px, py, R.sky, 0.5 + 0.44 * (1 - t) + 0.05 * (vnoise(px * 0.2, py * 0.6, 503) - 0.5), 0);
    }
  }
}

/** The floor gone from wall to wall, and a long way down; and one rib of rock left across it, a stride wide (at `h`). */
function gulf(sc: Scene, p: P): void {
  const { x } = p;
  const w = p.w ?? 104;
  const by = p.h ?? 134;
  for (let py = 99; py < PH; py++) {
    const l = x - w / 2 + 9 * (vnoise(py * 0.1, 1, 511) - 0.5) - (py - 99) * 0.1;
    const r = x + w / 2 + 9 * (vnoise(py * 0.1, 2, 511) - 0.5) + (py - 99) * 0.1;
    for (let px = Math.floor(l); px <= r; px++) {
      const e = Math.min(px - l, r - px);
      const rib = Math.abs(px - x) / (w / 2);
      const top = by - 5 + 2.5 * (1 - rib * rib) + 1.6 * (vnoise(px * 0.16, 3, 512) - 0.5);
      const under = top + 11 + 9 * rib ** 4 + 4 * vnoise(px * 0.2, 4, 512);
      const over = py >= top && py < under;
      if (over) {
        const face = py > top + 10;
        const snow = !face && fbm(px * 0.09, py * 0.3, 513, 2) > 0.52;
        sc.put(px, py, snow ? R.snow : R.rock, face ? 0.2 : snow ? 0.62 : 0.58 + 0.1 * (vnoise(px * 0.2, py * 0.5, 514) - 0.5), 0);
        continue;
      }
      // Down the side of it, bed under bed, and then only the dark, and the breath of it coming up.
      const down = clamp((py - 99) / 24);
      const wall = e < 5 ? 0.3 - e * 0.05 : (0.4 - 0.42 * down) * (0.72 + 0.4 * hash2(Math.floor((py + 3 * vnoise(px * 0.05, 1, 517)) / 4), 5, 518));
      sc.put(px, py, wall > 0.05 ? R.rock : R.ink, wall, 0);
      if (vnoise(px * 0.035 + py * 0.05, py * 0.2, 515) > 0.75 && e > 8) sc.put(px, py, R.rock, 0.12 + 0.08 * hash2(px, py, 516), 0);
    }
    if (Math.abs(py - by) > 7) sc.blockRect(l - 1, py, r + 1, py + 1);
  }
}

/** A ledge high on the wall, white under it with years of whoever sits there. */
function roost(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 40;
  const top = y - (p.h ?? 48);
  for (let px = x - w; px <= x + w; px++) {
    const n = Math.abs(px - x) / w;
    const lip = 6 + 4 * (1 - n) + 3 * vnoise(px * 0.2, 1, 521);
    for (let j = 0; j < lip; j++) sc.put(px, top + j, R.rock, j < 2 ? 0.86 : 0.4 - 0.04 * j, 0);
    const run = hash2(px >> 1, 2, 522) > 0.4 ? 40 * (1 - n * n) * hash2(px >> 1, 3, 522) : 0;
    for (let j = 0; j < run; j++) sc.put(px, top + lip + j, R.white, 0.86 - 0.5 * (j / run), 0);
  }
  for (let k = 0; k < 16; k++) line(sc, x - w * 0.7 + k * (w * 0.09), top + 1, x - w * 0.8 + k * (w * 0.1), top - 3 - 3 * hash2(k, 4, 522), k % 3 ? R.white : R.wood, 0.7, 0, 1.2);
}

/** What an owl cannot use of a meal, a great many times over; `v: 'searched'`: pulled apart. */
function pellets(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 44;
  const n = p.v === 'searched' ? 9 : 17;
  for (let k = 0; k < n; k++) {
    const [a, b] = [hash2(k, 1, 531) - 0.5, hash2(k, 2, 531)];
    const [cx, cy] = [x + a * w, y - b * 11 * (1 - Math.abs(a))];
    const r = 3 + 3 * hash2(k, 3, 531);
    for (let j = -r * 0.6; j <= r * 0.6; j++) for (let i = -r; i <= r; i++) if ((i / r) ** 2 + (j / (r * 0.6)) ** 2 < 1) sc.put(cx + i, cy + j, R.fur, 0.42 - 0.07 * j + 0.16 * hash2(Math.floor(cx + i), Math.floor(cy + j), 532), 0);
    line(sc, cx - r * 0.5, cy - 1, cx + r * 0.6, cy - 2, R.cream, 0.9, 0, 1.1);
  }
  if (p.v === 'searched') for (let k = 0; k < 22; k++) sc.put(x + (hash2(k, 4, 531) - 0.5) * w * 1.3, y - hash2(k, 5, 531) * 8 + 3, k & 1 ? R.cream : R.fur, 0.7, 0);
}

/** A stack of rock the wind has not got through yet: hard beds sticking out, soft ones worn back, and none of it quite plumb. */
function windStack(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.h ?? 74;
  sc.shadowEllipse(x + 4, y, 22, 5);
  for (let py = y - h; py < y; py++) {
    const t = (y - py) / h;
    const v = py + 5 * Math.sin(py * 0.05 + x);
    const bed = Math.floor(v / 7);
    const hard = hash2(bed, x, 542);
    const waist = 1 - 0.5 * Math.sin(Math.PI * clamp(t * 1.15)) ** 2;
    const cap = t > 0.8 ? 1.35 : 1;
    const hw = 17 * waist * cap * (0.78 + 0.34 * hard) * (t > 0.95 ? 0.8 : 1);
    const cx = x + 5 * Math.sin(t * 3 + x * 0.3) * t;
    const side = (n: number): number => hw * (0.55 + 0.8 * vnoise(py * 0.07, x, n)) + 3 * vnoise(py * 0.34, x, n + 9);
    const [l, r] = [cx - side(543), cx + side(544)];
    const snow = hash2(Math.floor((v - 7) / 7), x, 542) + 0.5 < hard;
    for (let px = Math.floor(l); px <= r; px++) {
      const n = (2 * (px - l)) / (r - l) - 1;
      const in_ = v / 7 - bed;
      const top = t > 0.965 || (snow && in_ < 0.3 && t > 0.1);
      sc.put(px, py, top ? R.snow : hard > 0.7 ? R.cream : R.rock, top ? 0.62 - 0.24 * n : (hard > 0.7 ? 0.34 : 0.54) - 0.26 * n + 0.2 * (hard - 0.5) - (in_ > 0.8 ? 0.16 : 0) + 0.12 * (fbm(px * 0.16, py * 0.3, 545, 2) - 0.5), y);
    }
  }
  sc.blockEllipse(x, y - 1, 15, 5);
}

// ---------------------------------------------------------------------------------------------
// In the Cinder Country

/** Molten rock, going by in a channel. `v: 'slab'`: something has been pushed in, to be walked on; `v: 'crust'`: skinned over black, for a while. */
function molten(sc: Scene, p: P): void {
  const { x } = p;
  const w = p.w ?? 60;
  for (let py = 100; py < PH; py++) {
    const l = x - w / 2 + 10 * (vnoise(py * 0.09, 1, 551) - 0.5) - (py - 100) * 0.12;
    const r = x + w / 2 + 10 * (vnoise(py * 0.09, 2, 551) - 0.5) + (py - 100) * 0.12;
    for (let px = Math.floor(l) - 3; px <= r + 3; px++) {
      const e = Math.min(px - l, r - px);
      if (e < 0) {
        sc.put(px, py, R.rock, 0.4 + 0.1 * e, 0);
        continue;
      }
      const flow = fbm(px * 0.05 + 2 * Math.sin(py * 0.05), py * 0.028, 552, 4);
      const scum = cells(px * 0.8 + 14 * flow, py * 0.7, 15, 553);
      const hot = 0.52 + 0.55 * (flow - 0.4) + 0.34 * clamp(0.16 - scum.edge) * 3;
      if (p.v === 'crust') sc.put(px, py, scum.edge < 0.045 ? R.fire : R.rock, scum.edge < 0.045 ? 0.42 : 0.16 + 0.1 * scum.id, 0);
      else if (scum.id > 0.62 && scum.edge > 0.2) sc.put(px, py, R.fire, 0.16 + 0.1 * scum.id, 0);
      else sc.put(px, py, R.fire, e < 3 ? 0.42 : clamp(hot, 0.4, 0.97), 0);
      if (p.v === 'slab' && Math.abs(py - 133 - (px - x) * 0.05) < 10 + (hash2(px >> 3, 1, 554) - 0.5) * 3) {
        const top = py - 133 - (px - x) * 0.05;
        sc.put(px, py, R.rock, top > 7 ? 0.14 : top < -8 ? 0.6 : 0.36 + 0.14 * (fbm(px * 0.12, py * 0.2, 555, 2) - 0.5), 0);
      }
    }
    if (p.v !== 'crust' && !(p.v === 'slab' && Math.abs(py - 133) < 8)) sc.blockRect(l, py, r + 1, py + 1);
  }
}

/** A column of the wall, come loose and leaning out over the floor. `v: 'gone'`: the stump of it. */
function looseColumn(sc: Scene, p: P): void {
  const { x, y } = p;
  const h = p.v === 'gone' ? 9 : 78;
  for (let j = 0; j < h; j++) {
    const lean = p.v === 'gone' ? 0 : j * 0.13;
    for (let i = -9; i <= 9; i++) {
      const top = j > h - 4;
      sc.put(x + i + lean, y - j, R.rock, top ? 0.62 : (i < -3 ? 0.5 : i < 4 ? 0.36 : 0.18) + 0.1 * (fbm((x + i) * 0.2, j * 0.06, 561, 2) - 0.5) - (j % 25 === 0 ? 0.16 : 0), y);
    }
  }
  if (p.v !== 'gone') sc.blockEllipse(x, y - 1, 11, 4);
}

/** A forge the size of a room, cut into the rock, and the fire in it that nobody is seeing to; and before it, an anvil. */
function deepForge(sc: Scene, p: P): void {
  const { x, y } = p;
  const top = y - 66;
  for (let py = top - 8; py < y; py++)
    for (let px = x - 42; px <= x + 42; px++) {
      const ax = Math.abs(px - x);
      const arch = py < top + 26 ? Math.hypot(ax / 34, (py - top - 26) / 26) : ax / 34;
      if (arch > 1.22) continue;
      if (arch > 1) sc.put(px, py, R.stoneW, 0.46 - (px - x) * 0.004 + (Math.floor((py + ax) / 9) % 2 ? 0.06 : -0.04) + 0.1 * (hash2(px >> 2, py >> 2, 571) - 0.5), 0);
      else {
        const up = (y - py) / 60;
        const bed = py > y - 20 - 5 * Math.sin(px * 0.2);
        const lick = fbm(px * 0.09, py * 0.05, 572, 3);
        if (bed) sc.put(px, py, R.fire, cells(px, py * 1.4, 8, 573).edge < 0.12 ? 0.95 : 0.4 + 0.2 * lick, 0);
        else sc.put(px, py, lick > 0.36 + up * 0.5 ? R.fire : R.ink, lick > 0.36 + up * 0.5 ? 0.3 + 0.8 * (lick - 0.3 - up * 0.3) : 0, 0);
      }
    }
  sc.flames.push({ x: x - 14, y: y - 16, up: 16, size: 0.95 }, { x: x + 13, y: y - 17, up: 14, size: 0.85 });
}

/** An anvil on a block, a good deal bigger than Odd's. */
function deepAnvil(sc: Scene, p: P): void {
  const { x, y } = p;
  sc.shadowEllipse(x, y, 18, 4);
  for (let j = 0; j < 27; j++) {
    const [l, r] = j < 11 ? [-11, 11] : j < 17 ? [-6, 6] : [-19 + Math.max(0, 22 - j) * 2, 14];
    for (let i = l; i <= r; i++) {
      const iron = j >= 11;
      sc.put(x + i, y - j, iron ? R.metal : R.rock, (iron ? 0.36 : 0.3) + (j === 26 ? 0.44 : 0) - 0.008 * i + 0.1 * (hash2(x + i, y - j, 581) - 0.5), y);
    }
  }
  sc.blockRect(x - 13, y - 5, x + 14, y + 1);
}

/** What was skimmed off, tipped out, and set where it lay. */
function slagHeap(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 34;
  for (let px = x - w; px <= x + w; px++) {
    const n = (px - x) / w;
    const h = (p.h ?? 30) * (1 - n * n) * (0.7 + 0.6 * vnoise(px * 0.13, x, 591));
    for (let j = 0; j < h; j++) {
      const c = cells(px, (y - j) * 1.3, 10, 592);
      const ember = c.edge < 0.08 && c.id > 0.6;
      sc.put(px, y - j, ember ? R.fire : R.rock, ember ? 0.45 : 0.16 + 0.3 * (j / 30) - 0.12 * n + 0.12 * c.id, y);
    }
  }
  sc.blockEllipse(x, y - 2, w * 0.86, 5);
}

const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });

const layer = (wall: (sc: Scene, fl: number, seed: number) => void) => (sc: Scene, l: LayerDef): void => wall(sc, num(l, 'floor', 98), num(l, 'seed', 1));

Object.assign(LAYERS, {
  rootwall: layer(rootWall), rootfloor: layer(rootFloor),
  icewall: layer(iceWall), icefloor: layer(iceFloor),
  windwall: layer(windWall), windfloor: layer(windFloor),
  slagwall: layer(slagWall), slagfloor: layer(slagFloor),
});

Object.assign(PROPS, {
  rootcurtain: draw(rootCurtain), glowcaps: draw(glowcaps), borehole: draw(borehole), greatroot: draw(greatRoot), mulch: draw(mulch),
  thinice: draw(thinIce), deepwheel: draw(millWheel), weir: draw(weir), lakepillar: draw(lakePillar), shellheap: draw(shellHeap),
  windslit: draw(windSlit), gulf: draw(gulf), roost: draw(roost), pellets: draw(pellets), windstack: draw(windStack),
  molten: draw(molten), loosecolumn: draw(looseColumn), deepforge: draw(deepForge), deepanvil: draw(deepAnvil), slagheap: draw(slagHeap),
});
