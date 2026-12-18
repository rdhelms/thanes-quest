// Under the ground, the second part: what makes one room down there unlike the next. The walls and
// floors take a seed of their own vault, so that no two barrows have the same stones; and each
// room is dressed with a few things the dice choose, by kind (see VaultDef.dress): roots come
// down between a barrow's capstones, a mine has a lamp in a niche and a bucket by the wall, a
// cellar has herbs hung from its joists. Importing this file registers them.
//
// For anything that stands against the back wall, y is the floor line; for the rest, y is the foot.

import { R } from './palette';
import { LAYERS } from './layers';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import { clamp, fbm, hash2, vnoise } from './noise';
import type { LayerDef, PropDef } from './types';

type P = PropDef;
const num = (l: LayerDef, k: string, d: number): number => (typeof l[k] === 'number' ? (l[k] as number) : d);

// ---------------------------------------------------------------------------------------------
// Walls and floors of a cellar, by the vault's own dice

/**
 * A cellar's wall, in one of three builds, by the seed: dressed blocks, long and even (0); small
 * field stones laid as they came (1); or dressed blocks limewashed once, the wash flaking (2).
 * Near the roof, rime, more in some than others.
 */
function cellarWall(sc: Scene, fl: number, seed: number): void {
  const build = seed % 3;
  const bw = build === 1 ? 0 : 20 + (seed % 4) * 3;
  const bh = build === 1 ? 7 : 11 + (seed % 3);
  const rimeTo = 8 + (seed % 5) * 5;
  for (let y = 0; y < fl; y++) {
    const r = Math.floor((y + 4) / bh);
    const ly = (y + 4) % bh;
    for (let x = 0; x < PW; x++) {
      let s: number;
      let ramp: number = R.stone;
      if (build === 1) {
        // Field stones: rounded, each its own width, the mortar between them deep.
        const off = hash2(r, 1, seed) * 20;
        const w = 9 + Math.floor(hash2(Math.floor((x + off) / 13), r, seed + 1) * 7);
        const bx = Math.floor((x + off) / w);
        const lx = (x + off) % w;
        const round = Math.hypot((lx - w / 2) / (w / 2), (ly - bh / 2) / (bh / 2));
        s = round > 0.92 ? 0.12 : 0.46 + 0.22 * (hash2(bx, r, seed + 2) - 0.5) - 0.18 * round * round + (fbm(x * 0.2, y * 0.2, seed + 3, 2) - 0.5) * 0.16;
        ramp = hash2(bx, r, seed + 4) > 0.7 ? R.rock : R.stone;
      } else {
        const off = r & 1 ? bw / 2 : 0;
        const bx = Math.floor((x + off) / bw);
        const lx = (x + off) % bw;
        s = 0.56 + 0.22 * (hash2(bx, r, seed + 5) - 0.5) + (fbm(x * 0.13, y * 0.13, seed + 8, 3) - 0.5) * 0.24;
        if (lx === 0 || ly === 0) s = 0.14;
        else if (lx === 1 || ly === 1) s += 0.12;
        else if (lx === bw - 1 || ly === bh - 1) s -= 0.12;
        if (build === 2) {
          // The wash: pale where it holds, and the stone showing through where it has flaked.
          const holds = fbm(x * 0.04, y * 0.06, seed + 9, 3) + 0.25 * (y / fl) > 0.5;
          if (holds && s > 0.2) {
            ramp = R.grey;
            s = 0.5 + 0.3 * (s - 0.5) + 0.05 * hash2(x >> 1, y >> 1, seed + 10);
          }
        }
      }
      const damp = vnoise(x * 0.07, y * 0.018, seed + 3);
      if (damp > 0.62) s -= (damp - 0.62) * 0.9;
      sc.put(x, y, ramp, s);
      // Rime up under the roof: it was always cold down here, and it is colder now.
      if (y < rimeTo && fbm(x * 0.08, y * 0.12, seed + 11, 3) + (rimeTo - y) / rimeTo * 0.4 > 0.78 && hash2(x, y, seed + 12) > 0.4)
        sc.put(x, y, R.ice, 0.5 + 0.4 * hash2(x, y, seed + 13));
    }
  }
}

/** A cellar's floor: flagstones of a size of its own (even seeds), or beaten earth with a few flags laid in it (odd). */
function cellarFloor(sc: Scene, fl: number, seed: number): void {
  const earth = seed % 2 === 1;
  const tw = 30 + (seed % 5) * 4;
  for (let y = fl; y < PH; y++) {
    const t = (y - fl) / (PH - fl);
    const u = Math.pow(t, 0.72) * 6;
    const r = Math.floor(u);
    const fu = u - r;
    const scale = 0.5 + 0.5 * t;
    for (let x = 0; x < PW; x++) {
      const X = (x - 160) / scale + 1000 + hash2(r, 0, seed + 9) * 40;
      const tile = Math.floor(X / tw);
      const lx = X / tw - tile;
      const flag = !earth || hash2(tile, r, seed + 16) > 0.72;
      let s: number;
      if (flag) {
        s = 0.5 + 0.22 * (hash2(tile, r, seed + 15) - 0.5) + (fbm(x * 0.15, y * 0.3, seed + 18, 3) - 0.5) * 0.22;
        if (fu < 0.07 / (0.4 + t) || lx < 0.03 / scale) s = 0.13;
        else if (fu < 0.14 / (0.4 + t)) s += 0.1;
      } else s = 0.34 + (fbm(x * 0.08, y * 0.2, seed + 19, 3) - 0.5) * 0.3 + (hash2(x, y, seed + 20) - 0.5) * 0.08 + 0.1 * clamp(1 - Math.abs(x - 160) / 140) * t;
      if (y - fl < 4) s *= 0.5 + 0.12 * (y - fl);
      sc.put(x, y, flag ? R.stone : R.earth, s);
    }
  }
}

/**
 * Over a mine's wall, by the seed: a vein running through the rock (rust, or white quartz), and
 * dark stains where water seeps down. Laid on whatever the wall already is.
 */
function mineVeins(sc: Scene, fl: number, seed: number): void {
  const quartz = seed % 2 === 0;
  const y0 = 24 + (seed % 7) * 6;
  const tilt = ((seed % 5) - 2) * 0.08;
  for (let x = 0; x < PW; x++) {
    const cy = y0 + tilt * (x - 160) + 8 * (vnoise(x * 0.03, 1, seed) - 0.5);
    // It comes and goes in the rock, thick in places and pinching out in others.
    const run = vnoise(x * 0.025, 5, seed);
    if (run < 0.42) continue;
    const w = (0.5 + 2 * vnoise(x * 0.08, 2, seed)) * Math.min(1, (run - 0.42) * 6);
    for (let y = Math.floor(cy - w); y <= cy + w; y++) {
      if (y < 11 || y >= fl - 2) continue;
      const i = y * PW + x;
      if (sc.pri[i] !== 0) continue;
      if (hash2(x, y, seed + 1) < 0.4) continue;
      sc.put(x, y, quartz ? R.rock : R.earth, quartz ? 0.55 + 0.25 * hash2(x, y, seed + 2) : 0.35 + 0.25 * hash2(x, y, seed + 2), 0);
    }
  }
  // Seeps: dark wet streaks from the roof, two or three.
  for (let k = 0; k < 2 + (seed % 2); k++) {
    const sx = 70 + Math.floor(hash2(k, 3, seed) * 180);
    const len = 30 + Math.floor(hash2(k, 4, seed) * 40);
    for (let y = 10; y < Math.min(fl, 10 + len); y++)
      for (let dx = -1; dx <= 1; dx++) {
        const x = sx + dx + Math.round(2 * Math.sin(y * 0.15 + k));
        const i = y * PW + x;
        if (x < 0 || x >= PW || sc.pri[i] !== 0 || sc.ramp[i] !== R.rock) continue;
        sc.shade[i] *= 0.62 + 0.25 * ((y - 10) / len);
      }
  }
}

// ---------------------------------------------------------------------------------------------
// Dressing: a few things in a room, chosen by its dice

/** Roots come down between the stones of the roof, pale and fine, feeling about in the air. `h` is how far down the roof is. */
function roots(sc: Scene, p: P): void {
  const { x } = p;
  const top = p.h ?? 22;
  const seed = p.seed ?? 1;
  for (let k = 0; k < 7; k++) {
    let rx = x + (hash2(k, 1, seed) - 0.5) * 22;
    const len = 10 + hash2(k, 2, seed) * 32;
    for (let j = 0; j < len; j++) {
      rx += (vnoise(j * 0.2, k, seed) - 0.5) * 0.9;
      const shade = 0.7 - 0.25 * (j / len) + 0.1 * hash2(k, j, seed + 1);
      sc.put(rx, top + j - 1, j < 3 ? R.wood : R.cream, j < 3 ? 0.35 : shade, 0);
      // Rootlets off the side.
      if (hash2(k, j, seed + 2) > 0.9) for (let m = 1; m < 4; m++) sc.put(rx + (hash2(k, j, seed + 3) > 0.5 ? m : -m), top + j + m, R.cream, shade - 0.1, 0);
    }
  }
  // A gap between the stones where they come through, dark.
  for (let dx = -6; dx <= 6; dx++) sc.put(x + dx, top - 1, R.ink, 0, 0);
}

/** Pots by the wall, one fallen and broken: clay, with dark mouths. */
function pots(sc: Scene, p: P): void {
  const { x } = p;
  const y = p.y + 4;
  const seed = p.seed ?? 1;
  const n = 2 + (seed % 2);
  for (let k = 0; k < n; k++) {
    const px0 = x + (k - (n - 1) / 2) * 11;
    const h = 7 + Math.floor(hash2(k, 1, seed) * 4);
    const broken = k === n - 1;
    for (let py = y - h; py < y; py++) {
      const t = (y - py) / h;
      const hw = 2 + 3.2 * Math.sin(Math.PI * Math.min(1, t * 1.15));
      for (let px = Math.floor(px0 - hw); px <= px0 + hw; px++) {
        const nx = (px - px0) / hw;
        if (broken && py < y - h * 0.5 && nx > -0.2) continue;
        sc.put(px, py, R.earth, 0.66 - 0.3 * nx - (py === y - h ? 0.3 : 0) + 0.04 * hash2(px, py, seed), y);
      }
    }
    if (!broken) for (let px = Math.floor(px0 - 1); px <= px0 + 1; px++) sc.put(px, y - h, R.ink, 0, y);
    else for (const [dx, dy] of [[6, 0], [8, -1], [10, 0], [4, 1]]) sc.put(px0 + dx, y + dy, R.earth, 0.55, y + 1);
  }
}

/** A heap of stones fallen out of the wall at its foot, and the dark hole they left. */
function rubble(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  // The gap they left in the wall: a few stones' worth, each its own dark slot, dust on the sill.
  const hy = y - 18 - Math.floor(hash2(1, 1, seed) * 14);
  for (let k = 0; k < 4; k++) {
    const bx = x - 10 + k * 5 + Math.floor(hash2(k, 5, seed) * 3);
    const by = hy - (k % 2) * 4 - (k === 2 ? 4 : 0);
    for (let py = by; py < by + 4; py++)
      for (let px = bx; px < bx + 7; px++) sc.put(px, py, py === by + 3 ? R.stone : R.ink, py === by + 3 ? 0.45 : 0, 0);
  }
  const stones: [number, number, number][] = [];
  for (let k = 0; k < 11; k++) stones.push([x + (hash2(k, 2, seed) - 0.5) * 30, y + 3 - hash2(k, 3, seed) * 6 * (1 - Math.abs(hash2(k, 2, seed) - 0.5)), 2 + hash2(k, 4, seed) * 2.5]);
  stones.sort((a, b) => a[1] - b[1]);
  for (const [cx, cy, r] of stones)
    for (let py = Math.floor(cy - r); py <= cy + 1; py++)
      for (let px = Math.floor(cx - r * 1.5); px <= cx + r * 1.5; px++)
        if (((px - cx) / (r * 1.5)) ** 2 + ((py - cy) / r) ** 2 < 1) sc.put(px, py, R.rock, py < cy - r + 1.5 ? 0.62 : 0.38 - 0.1 * ((px - cx) / r) + 0.06 * hash2(px, py, seed), Math.round(cy) + 2);
}

/**
 * Daylight, a thread of it, coming down slantwise through a chink in the roof, motes turning in
 * it, and a little snow sifted onto the floor where it lands. `h` is the roof line.
 */
function chink(sc: Scene, p: P): void {
  const { x } = p;
  const top = p.h ?? 22;
  const foot = (p.y1 ?? 140);
  const lean = 0.32;
  for (let y = top; y < foot; y++) {
    const cx = x + (y - top) * lean;
    const w = 1 + (y - top) * 0.05;
    for (let px = Math.floor(cx - w); px <= cx + w; px++) {
      const d = Math.abs(px - cx) / w;
      const i = y * PW + px;
      if (px < 0 || px >= PW || d > 1) continue;
      // Dithered over whatever is there, thinner toward its edges and its foot.
      const fade = (y - top) / (foot - top);
      if (hash2(px, y, 141) < 0.5 + 0.25 * d + 0.25 * fade) continue;
      sc.put(px, y, R.snow, 0.3 + 0.3 * (1 - d) * (1 - 0.5 * fade), sc.pri[i]);
    }
  }
  for (let k = 0; k < 9; k++) sc.put(x + 6 + hash2(k, 1, 142) * 24, top + 10 + hash2(k, 2, 142) * (foot - top - 20), R.snow, 1, 0);
  // Where it lands: a sifting of snow.
  const lx = x + (foot - top) * lean;
  for (let py = foot - 3; py <= foot + 3; py++)
    for (let px = lx - 9; px <= lx + 9; px++)
      if (((px - lx) / 9) ** 2 + ((py - foot) / 3) ** 2 < 1 && hash2(px, py, 143) > 0.35) sc.put(px, py, R.snow, 0.7 + 0.25 * hash2(px, py, 144), 0);
  // The chink itself, a sliver of white between dark stones.
  for (let dx = -3; dx <= 3; dx++) sc.put(x + dx, top - 1, R.snow, 0.95, 0);
}

/** A niche cut in the wall at shoulder height, a clay lamp in it, and the soot of years above. */
function lampniche(sc: Scene, p: P): void {
  const { x, y } = p;
  const ny = y - 40;
  for (let py = ny - 12; py < ny - 1; py++)
    for (let px = x - 6; px <= x + 6; px++) {
      const i = py * PW + px;
      const soot = clamp(1 - Math.abs(px - x) / 6) * clamp((ny - 1 - py) / 10);
      if (sc.ramp[i] && soot > 0) sc.shade[i] *= 1 - 0.55 * soot;
    }
  for (let py = ny; py < ny + 9; py++)
    for (let px = x - 5; px <= x + 5; px++) {
      const arc = py < ny + 4 ? Math.hypot(px - x, (py - (ny + 4)) * 1.3) : Math.abs(px - x);
      if (arc > 5) continue;
      sc.put(px, py, arc > 4 ? R.rock : R.ink, arc > 4 ? 0.2 : 0, 0);
    }
  // The lamp: a little clay boat with a spout.
  for (let px = x - 3; px <= x + 3; px++) sc.put(px, ny + 7, R.earth, 0.6 - 0.05 * (px - x), 0);
  for (let px = x - 2; px <= x + 2; px++) sc.put(px, ny + 6, R.earth, 0.75, 0);
  sc.put(x + 4, ny + 6, R.earth, 0.6, 0);
  sc.put(x + 4, ny + 5, R.ink, 0, 0);
}

/** A bucket by the wall, with a coil of rope and a broken pick-head beside it. */
function gear(sc: Scene, p: P): void {
  const { x } = p;
  const y = p.y + 4;
  for (let py = y - 9; py < y; py++) {
    const hw = 4 + (y - py) * 0.12;
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const nx = (px - x) / hw;
      const band = py === y - 7 || py === y - 2;
      sc.put(px, py, band ? R.metal : R.wood, band ? 0.4 - 0.2 * nx : 0.5 - 0.25 * nx - ((px + 9) % 3 === 0 ? 0.1 : 0), y);
    }
  }
  for (let px = x - 3; px <= x + 3; px++) sc.put(px, y - 10, R.ink, 0, y);
  for (let a = 0; a < 14; a++) sc.put(Math.round(x + Math.cos(a * 0.45) * 4), Math.round(y - 12 + Math.sin(a * 0.45) * 3) - 2, R.metal, 0.45, y);
  // The rope, coiled.
  for (let ring = 0; ring < 3; ring++)
    for (let a = 0; a < 26; a++) {
      const t = (a / 26) * Math.PI * 2;
      sc.put(Math.round(x + 13 + Math.cos(t) * (5 - ring)), Math.round(y - 2 - ring + Math.sin(t) * 1.6), R.thatch, 0.45 + 0.1 * ring + (a % 4 === 0 ? -0.15 : 0), y);
    }
  // The pick-head, with no haft.
  line(sc, x - 14, y - 1, x - 6, y - 3, R.metal, 0.45, y, 1.4);
  sc.put(x - 10, y - 3, R.metal, 0.7, y);
}

/** A spare prop, a length of timber leaning on the wall where somebody left it to hand. */
function spareprop(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let k = 0; k < 4; k++) line(sc, x + k, y + 3, x + 12 + k, y - 52, R.wood, 0.48 - 0.08 * k, y + 3, 1.2);
  for (let k = 0; k < 5; k++) sc.put(x + 12 + k, y - 53, R.wood, 0.68, y + 3);
}

/** Water dripping from the roof into a puddle it has made, rings on it. */
function drip(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 4; py <= y + 4; py++)
    for (let px = x - 14; px <= x + 14; px++) {
      const d = Math.hypot((px - x) / 14, (py - y) / 4) + 0.15 * (vnoise(px * 0.2, py * 0.3, 151) - 0.5);
      if (d > 1) continue;
      const ring = Math.abs(d - 0.45) < 0.08 || Math.abs(d - 0.8) < 0.06;
      sc.put(px, py, R.water, ring ? 0.75 : 0.32 + 0.12 * (1 - d), 0);
    }
  // The wet streak down the wall it comes from, far behind; and one drop, falling.
  sc.put(x, y - 14, R.water, 0.8, 0);
  sc.put(x, y - 13, R.water, 0.6, 0);
}

/** Bunches of herbs hung from a joist to dry, years ago: grey and brittle now, on their strings. `h` is the joist's underside. */
function herbs(sc: Scene, p: P): void {
  const { x } = p;
  const top = p.h ?? 20;
  const seed = p.seed ?? 1;
  for (let k = 0; k < 4; k++) {
    const bx = x + (k - 1.5) * 9;
    const len = 6 + Math.floor(hash2(k, 1, seed) * 6);
    for (let j = 0; j < len; j++) sc.put(bx, top + j, R.thatch, 0.3, 0);
    const by = top + len;
    const onions = hash2(k, 2, seed) > 0.6;
    for (let j = 0; j < 9; j++)
      for (let dx = -3; dx <= 3; dx++) {
        if (onions) {
          if (Math.hypot(dx, j - 4) > 3.2) continue;
          sc.put(bx + dx, by + j, R.gold, 0.45 - 0.08 * dx + (j < 2 ? 0.2 : 0), 0);
        } else {
          const w = 1 + j * 0.35;
          if (Math.abs(dx) > w || hash2(bx + dx, by + j, seed) < 0.25) continue;
          sc.put(bx + dx, by + j, hash2(k, 3, seed) > 0.5 ? R.green : R.thatch, 0.22 + 0.18 * hash2(dx, j, seed + 1), 0);
        }
      }
  }
}

/** Crocks along a plank shelf, stoppered, some with a wax cloth tied over. */
function crocks(sc: Scene, p: P): void {
  const { x, y } = p;
  const sy = y - 30;
  for (let px = x - 22; px <= x + 22; px++) {
    sc.put(px, sy, R.wood, 0.55, 0);
    sc.put(px, sy + 1, R.wood, 0.3, 0);
  }
  for (const bx of [x - 18, x + 18]) for (let k = 2; k < 5; k++) sc.put(bx, sy + k, R.wood, 0.3, 0);
  for (let k = 0; k < 5; k++) {
    const cx = x - 16 + k * 8;
    const h = 7 + (k % 2) * 2;
    for (let py = sy - h; py < sy; py++) {
      const t = (sy - py) / h;
      const hw = 2.4 + 1.2 * Math.sin(Math.PI * t);
      for (let px = Math.floor(cx - hw); px <= cx + hw; px++) sc.put(px, py, k === 2 ? R.stone : R.earth, 0.62 - 0.25 * ((px - cx) / hw) - (py === sy - h ? 0.2 : 0), 0);
    }
    if (k % 2) for (let px = cx - 2; px <= cx + 2; px++) sc.put(px, sy - h - 1, R.cream, 0.6, 0);
  }
}

/** Sacks slumped against the wall, necks tied, one split and spilling grain. */
function sacks(sc: Scene, p: P): void {
  const { x } = p;
  const y = p.y + 6;
  for (let k = 0; k < 3; k++) {
    const cx = x + (k - 1) * 12 + (k === 1 ? 0 : 1);
    const h = 13 - Math.abs(k - 1) * 2;
    for (let py = y - h; py < y; py++) {
      const t = (y - py) / h;
      const hw = 5.5 * Math.sqrt(Math.max(0, 1 - Math.pow(t * 0.95, 3))) + (t < 0.15 ? 0.8 : 0);
      for (let px = Math.floor(cx - hw); px <= cx + hw; px++) {
        const nx = (px - cx) / Math.max(1, hw);
        sc.put(px, py, R.cream, 0.55 - 0.3 * nx - 0.1 * t + ((px + py) % 4 === 0 ? -0.06 : 0), y - (k === 1 ? 1 : 0));
      }
    }
    // The tied neck.
    for (let j = 0; j < 3; j++) sc.put(cx, y - h - j, R.cream, 0.45, y);
    sc.put(cx - 1, y - h, R.thatch, 0.4, y);
    sc.put(cx + 1, y - h, R.thatch, 0.4, y);
  }
  for (let k = 0; k < 14; k++) sc.put(x + 16 + hash2(k, 1, 161) * 10, y - hash2(k, 2, 161) * 2, R.gold, 0.4 + 0.3 * hash2(k, 3, 161), y + 1);
}

// ---------------------------------------------------------------------------------------------
// People down there

/**
 * One of the dead, standing with its face to the wall as close as it can get: drawn from behind,
 * its forehead to the stone, its hands flat on the wall either side of its head, the stone dark
 * where it has stood so long. y is the floor line; `seed` picks how it stands.
 */
function facewall(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  const dim = p.lit ?? 1;
  const foot = y + 3;
  const lean = hash2(seed, 1, 171) > 0.5 ? 1 : -1;
  // Where it has stood: the wall worn dark at the height of a face, and the floor at its feet.
  for (let py = y - 30; py < y - 16; py++)
    for (let px = x - 8; px <= x + 8; px++) {
      const d = Math.hypot((px - x) / 8, (py - (y - 23)) / 7);
      const i = py * PW + px;
      if (d < 1 && sc.pri[i] === 0) sc.shade[i] *= 0.55 + 0.4 * d;
    }
  // Clothes for living in the warm, faded: by the seed, a coat of one colour or another.
  const coats = [R.leather, R.blue, R.red, R.green, R.brown, R.grey];
  const coat = coats[seed % coats.length];
  const put = (px: number, py: number, ramp: number, s: number): void => sc.put(px, py, ramp, s * dim, foot);
  // Legs, close together, and bare grey feet.
  for (let py = foot - 9; py < foot; py++) for (const lx of [-3, -2, 1, 2]) put(x + lx, py, R.leather, lx < 0 ? 0.42 : 0.22);
  for (const lx of [-3, -2, 1, 2]) put(x + lx, foot - 1, R.wight, 0.5);
  // The back of the coat, ragged at the hem, the light from the left.
  for (let py = foot - 23; py < foot - 8; py++) {
    const t = (py - (foot - 23)) / 15;
    const hw = 4.2 + 1.4 * t;
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const nx = (px - x) / hw;
      if (py > foot - 11 && hash2(px, 0, seed) > 0.55) continue;
      const edge = nx < -0.8 ? 0.22 : nx > 0.8 ? -0.18 : 0;
      put(px, py, coat, 0.5 - 0.25 * nx + edge - (px === x && py > foot - 18 ? 0.15 : 0) + 0.06 * hash2(px >> 1, py >> 2, seed));
    }
  }
  // Arms up the wall: elbows out, the forearms going up beside the head, the hands flat on the stone.
  for (const side of [-1, 1]) {
    line(sc, x + side * 4, foot - 21, x + side * 8, foot - 25, coat, (side < 0 ? 0.6 : 0.3) * dim, foot, 2);
    line(sc, x + side * 8, foot - 25, x + side * 6.5, foot - 30, coat, (side < 0 ? 0.55 : 0.28) * dim, foot, 1.8);
    const hx = Math.round(x + side * 6.5);
    const hy = foot - 33;
    for (let j = 0; j < 4; j++) for (let i = -1; i <= 1; i++) put(hx + i, hy + j, R.wight, 0.75 - 0.1 * j + (i === -side ? -0.12 : 0));
  }
  // The head, from behind, bowed into the wall: thin white hair over grey skin.
  const hx = x + lean * 0.5;
  for (let py = foot - 30; py < foot - 22; py++)
    for (let px = Math.floor(hx - 3); px <= hx + 3; px++) {
      const d = Math.hypot(px - hx, (py - (foot - 26)) * 1.1);
      if (d > 3.5) continue;
      const hair = hash2(px, py, seed + 2) > 0.3;
      put(px, py, hair ? R.white : R.wight, hair ? 0.4 + 0.35 * (1 - d / 3.5) - (px > hx ? 0.15 : 0) : 0.45);
    }
  if (dim === 1) sc.blockEllipse(x, foot - 1, 6, 2.5);
}

/**
 * The last keeper, on the floor in the middle of the room, seen from above and in front: on their
 * back, wrapped to the chin, feet to the right, a flat stone on the chest and both their own hands
 * on it, holding it there.
 */
function floorKeeper(sc: Scene, p: P): void {
  const { x, y } = p;
  const L = 40;
  const x0 = x - L / 2;
  // A shadow round them on the floor.
  for (let py = y - 6; py <= y + 3; py++)
    for (let px = x0 - 3; px <= x0 + L + 4; px++) {
      const d = Math.hypot((px - x) / (L / 2 + 4), (py - (y - 1)) / 5);
      const i = py * PW + px;
      if (d < 1 && sc.pri[i] === 0) sc.shade[i] *= 0.55 + 0.4 * d;
    }
  // The body: a long wrapped shape, widest at the shoulders, its upper face lit.
  for (let k = 0; k < L; k++) {
    const u = k / L;
    const head = k < 8;
    const half = head ? 3.2 * Math.sin(((k + 0.5) / 8) * Math.PI) + 0.4 : 4.4 - 2.4 * Math.max(0, u - 0.25) / 0.75;
    for (let dy = -Math.round(half * 1.4); dy <= Math.round(half * 0.6); dy++) {
      const t = (dy + half * 1.4) / (half * 2);
      const px = x0 + k;
      const py = y - 3 + dy;
      if (head) sc.put(px, py, dy < -1 ? R.white : R.wight, dy < -1 ? 0.45 + 0.2 * hash2(px, py, 181) : 0.65 - 0.3 * t, y);
      else sc.put(px, py, R.cream, 0.68 - 0.42 * t + ((k * 3 + dy) % 7 === 0 ? -0.12 : 0), y);
    }
  }
  // Wrappings bound round, three bands.
  for (const bk of [16, 26, 34]) for (let dy = -4; dy <= 2; dy++) sc.put(x0 + bk, y - 3 + dy, R.leather, 0.35, y);
  // The stone on the chest, and the hands either side of it, fingers over its edge.
  const sx = x0 + 15;
  const sy = y - 6;
  for (let py = sy - 3; py <= sy + 2; py++)
    for (let px = sx - 6; px <= sx + 6; px++) {
      const d = ((px - sx) / 6.5) ** 2 + ((py - sy) / 3) ** 2;
      if (d < 1) sc.put(px, py, R.rock, py <= sy - 2 || d < 0.25 ? 0.68 : 0.46 - 0.06 * (px - sx) / 6, y + 1);
    }
  for (const hx of [sx - 7, sx + 7])
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) sc.put(hx + i - (hx < sx ? 0 : 1), sy - 1 + j, R.wight, 0.7 - 0.12 * j, y + 1);
  // Feet, pointing up under the wrapping.
  for (let j = 0; j < 3; j++) sc.put(x0 + L, y - 5 - j, R.cream, 0.6, y);
  sc.blockRect(x0 - 1, y - 4, x0 + L + 2, y + 1);
}

// ---------------------------------------------------------------------------------------------

const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });

Object.assign(LAYERS, {
  cellarwall: (sc: Scene, l: LayerDef) => cellarWall(sc, num(l, 'floor', 98), num(l, 'seed', 0)),
  cellarfloor: (sc: Scene, l: LayerDef) => cellarFloor(sc, num(l, 'floor', 98), num(l, 'seed', 0)),
  veins: (sc: Scene, l: LayerDef) => mineVeins(sc, num(l, 'floor', 98), num(l, 'seed', 0)),
});

Object.assign(PROPS, {
  roots: draw(roots),
  pots: draw(pots),
  rubble: draw(rubble),
  chink: draw(chink),
  lampniche: draw(lampniche),
  gear: draw(gear),
  spareprop: draw(spareprop),
  drip: draw(drip),
  herbs: draw(herbs),
  crocks: draw(crocks),
  sacks: draw(sacks),
  facewall: draw(facewall),
  floorkeeper: draw(floorKeeper),
});

export const DEEP_READY = PW > 0;
