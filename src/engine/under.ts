// Under the ground: the walls, floors and furnishings of the vaults (see vaults.ts), and the ways
// down into them that stand out in the snow. Importing this file registers them alongside the
// rest of the library, as scenery.ts and indoors.ts are.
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
// Walls and floors

/**
 * A barrow's wall: great slabs set on end along the foot of it, coursed drystone above, and the
 * underside of the capstones over all, low and dark.
 */
function barrowWall(sc: Scene, fl: number, seed: number, round = false): void {
  // The capstones: the ceiling, seen from below and far off.
  const cap = 22;
  for (let y = 0; y < fl; y++)
    for (let x = 0; x < PW; x++) {
      // A round room's roof is corbelled: course over course, each stepped in, closing over the
      // middle, lower toward the sides as the wall curves away.
      const u = (x - 160) / 160;
      const dome = 30 + 26 * u * u;
      if (round && y < dome) {
        const k = Math.floor((dome - y) / 5);
        const ly = (dome - y) % 5;
        const off = hash2(k, 11, seed) * 20;
        const bw = 12 + Math.floor(hash2(k, 12, seed) * 8) - k;
        const bx = Math.floor((x + off) / Math.max(5, bw));
        let s = 0.42 - 0.045 * k + (hash2(bx, k, seed + 13) - 0.5) * 0.14 + (fbm(x * 0.2, y * 0.3, seed + 14, 2) - 0.5) * 0.1;
        if (ly < 1 || Math.floor((x + off) % Math.max(5, bw)) === 0) s *= 0.45;
        else if (ly > 3.5) s += 0.08;
        sc.put(x, y, R.stone, Math.max(0.04, s));
        continue;
      }
      if (y < cap) {
        const slab = Math.floor((x + 17 * hash2(Math.floor(x / 70), 0, seed)) / 70);
        let s = 0.18 + 0.12 * (y / cap) + 0.08 * (hash2(slab, 1, seed) - 0.5) + (fbm(x * 0.08, y * 0.2, seed + 1, 2) - 0.5) * 0.12;
        if (y === cap - 1) s = 0.1;
        sc.put(x, y, R.rock, s);
        continue;
      }
      // Drystone: thin flat stones in courses.
      const course = Math.floor((y - cap) / 5);
      const ly = (y - cap) % 5;
      const off = hash2(course, 2, seed) * 30;
      const bw = 9 + Math.floor(hash2(course, 3, seed) * 9);
      const bx = Math.floor((x + off) / bw);
      const lx = (x + off) % bw;
      let s = 0.4 + 0.2 * (hash2(bx, course, seed + 4) - 0.5) + (fbm(x * 0.2, y * 0.2, seed + 5, 2) - 0.5) * 0.16;
      if (ly === 0 || lx < 1) s = 0.12;
      else if (ly === 1) s += 0.1;
      sc.put(x, y, R.stone, s);
    }
  // The orthostats: tall slabs on end, each its own height and lean.
  for (let x0 = -6 + Math.floor(hash2(9, 9, seed) * 12); x0 < PW; ) {
    const w = 26 + Math.floor(hash2(x0, 6, seed) * 22);
    const h = 40 + Math.floor(hash2(x0, 7, seed) * 22);
    for (let py = fl - h; py < fl; py++)
      for (let px = x0; px < x0 + w; px++) {
        const u = (px - x0) / w;
        const v = (py - (fl - h)) / h;
        const round = Math.abs(u - 0.5) * 2;
        if (v < 0.12 && round > 1 - v * 4) continue;
        let s = 0.5 + 0.18 * (0.5 - u) + (fbm(px * 0.09, py * 0.07, seed + 8, 3) - 0.5) * 0.26 - 0.1 * v;
        if (u < 0.04 || v < 0.03) s += 0.14;
        if (u > 0.95) s = 0.16;
        // Lichen, here and there.
        if (vnoise(px * 0.3, py * 0.3, seed + 9) > 0.82) s += 0.12;
        sc.put(px, py, R.rock, s);
      }
    x0 += w + 1 + Math.floor(hash2(x0, 8, seed) * 3);
  }
}

/** A mine's wall: rough rock, worked by hand, darker toward the roof, with a timber set here and there. */
function mineWall(sc: Scene, fl: number, seed: number, sets: number[]): void {
  for (let y = 0; y < fl; y++)
    for (let x = 0; x < PW; x++) {
      const n = fbm(x * 0.05, y * 0.07, seed, 4);
      const pick = vnoise(x * 0.5 + y * 0.25, y * 0.6, seed + 1);
      let s = 0.32 + 0.32 * n - 0.2 * clamp(1 - y / 40) + (pick > 0.7 ? -0.1 : 0);
      // The marks of picks, all slanting the same way.
      if (Math.abs(((x + y * 0.6) % 11) - 5) < 0.6 && hash2(Math.floor(x / 11), Math.floor(y / 8), seed + 2) > 0.6) s -= 0.12;
      sc.put(x, y, R.rock, s);
    }
  // The roof, low and close.
  for (let y = 0; y < 10; y++) for (let x = 0; x < PW; x++) sc.put(x, y, R.rock, 0.1 + 0.02 * y + 0.06 * hash2(x, y, seed + 3));
  for (const sx of sets) timberSet(sc, sx, fl);
}

/** Two posts and a cap across the roof: how a mine holds itself up. */
function timberSet(sc: Scene, x: number, fl: number): void {
  for (const px of [x - 20, x + 17])
    for (let py = 10; py < fl; py++)
      for (let k = 0; k < 4; k++) sc.put(px + k, py, R.wood, 0.42 - 0.08 * k + 0.06 * (hash2(px, py >> 2, 5) - 0.5));
  for (let py = 6; py < 12; py++)
    for (let px = x - 24; px <= x + 24; px++) sc.put(px, py, R.wood, py === 6 ? 0.55 : py === 11 ? 0.18 : 0.38 + 0.05 * (hash2(px >> 2, py, 6) - 0.5));
}

/** A floor of earth and loose stones, darker at the edges where no feet went. */
function rubbleFloor(sc: Scene, fl: number, ramp: number, seed: number): void {
  for (let y = fl; y < PH; y++) {
    const t = (y - fl) / (PH - fl);
    for (let x = 0; x < PW; x++) {
      const X = (x - 160) / (0.55 + 0.45 * t);
      let s = 0.36 + (fbm(X * 0.06 + 300, y * 0.14, seed, 3) - 0.5) * 0.3 + (hash2(x, y, seed + 1) - 0.5) * 0.08;
      s += 0.1 * clamp(1 - Math.abs(X) / 140) * t;
      if (y - fl < 4) s *= 0.5 + 0.12 * (y - fl);
      const stone = hash2(Math.floor(x / 3), Math.floor(y / 2), seed + 2) > 0.94;
      if (stone) sc.put(x, y, R.rock, 0.5 + 0.2 * hash2(x, y, seed + 3));
      else sc.put(x, y, ramp, s);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The ways through, at either end of a room

/** A doorway of three stones, two on end and one across: a barrow's. `v: 'day'` shows grey light at the far end of it. */
function portal(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 11;
  const top = y - 40;
  for (let py = top - 8; py < y; py++)
    for (let px = x - hw - 9; px <= x + hw + 9; px++) {
      const ax = Math.abs(px - x);
      const lintel = py < top;
      if (lintel) {
        if (ax > hw + 9 - (top - py < 2 ? 2 : 0)) continue;
        sc.put(px, py, R.rock, 0.62 - 0.015 * (px - x) + (fbm(px * 0.2, py * 0.3, 71, 2) - 0.5) * 0.2 - (py === top - 1 ? 0.3 : 0), y);
      } else if (ax > hw) {
        const side = px < x ? 1 : -1;
        sc.put(px, py, R.rock, 0.5 + 0.18 * side * ((ax - hw) / 9 - 0.5) + (fbm(px * 0.2, py * 0.15, 72, 2) - 0.5) * 0.2 - (ax === hw + 1 ? 0.2 : 0), y);
      } else {
        // The passage beyond: dark, and stepping down.
        const depth = (py - top) / (y - top);
        const day = p.v === 'day' && ax < 6 && py > top + 6 && py < top + 24;
        if (day) sc.put(px, py, R.snow, 0.3 + 0.1 * (1 - ax / 6), y);
        else sc.put(px, py, R.ink, 0, y);
        if ((y - py) % 4 === 0 && y - py < 12 && depth > 0) sc.put(px, py, R.rock, 0.18, y);
      }
    }
}

/** A mine's way through: two posts and a cap, and the dark beyond. `v: 'day'` shows grey light at the end of it; `v: 'boarded'`, boards nailed across. */
function aditFrame(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 12;
  const top = y - 38;
  for (let py = top; py < y; py++)
    for (let px = x - hw; px <= x + hw; px++) {
      const day = p.v === 'day' && Math.abs(px - x) < 5 && py > top + 8 && py < top + 22;
      sc.put(px, py, day ? R.snow : R.ink, day ? 0.28 : 0, y);
    }
  for (const px of [x - hw - 4, x + hw + 1])
    for (let py = top - 2; py < y; py++) for (let k = 0; k < 4; k++) sc.put(px + k, py, R.wood, 0.46 - 0.08 * k + 0.05 * (hash2(px, py >> 2, 3) - 0.5), y);
  for (let py = top - 7; py < top - 1; py++)
    for (let px = x - hw - 7; px <= x + hw + 7; px++) sc.put(px, py, R.wood, py === top - 7 ? 0.6 : py === top - 2 ? 0.2 : 0.42 + 0.05 * (hash2(px >> 2, py, 4) - 0.5), y);
  if (p.v === 'boarded') boards(sc, x, top + 2, hw, y);
}

/** Boards nailed across a frame, as somebody does who means nobody to come through. */
function boards(sc: Scene, x: number, top: number, hw: number, base: number): void {
  for (let k = 0; k < 5; k++) {
    const by = top + 2 + k * 7;
    const tilt = (hash2(k, 1, 31) - 0.5) * 4;
    for (let px = x - hw - 3; px <= x + hw + 3; px++) {
      const yy = by + Math.round(tilt * ((px - x) / hw));
      for (let j = 0; j < 4; j++) sc.put(px, yy + j, R.wood, (j === 0 ? 0.6 : j === 3 ? 0.2 : 0.42) + 0.06 * (hash2(px >> 1, k, 32) - 0.5), base);
      if (Math.abs(px - (x - hw)) < 1 || Math.abs(px - (x + hw)) < 1) sc.put(px, yy + 1, R.metal, 0.6, base);
    }
  }
}

/** A plank door in a stone arch, banded with iron and shut with a lock as big as a hand. `v: 'open'`: swung back on the dark. */
function ironDoor(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 13;
  const h = 40;
  const top = y - h;
  for (let py = top - 6; py < y; py++)
    for (let px = x - hw - 6; px <= x + hw + 6; px++) {
      const dx = px - x;
      const arc = py < top + hw ? Math.hypot(dx, py - (top + hw)) : Math.abs(dx);
      if (arc > hw + 6) continue;
      if (arc > hw) {
        sc.put(px, py, R.stone, 0.62 - 0.2 * ((arc - hw) / 6) + 0.08 * (hash2(px >> 2, py >> 2, 41) - 0.5), y);
        continue;
      }
      if (p.v === 'open') {
        // The door stands back against the jamb, edge on; beyond it the dark.
        if (dx < -hw + 5) sc.put(px, py, R.wood, 0.3 + 0.08 * (dx + hw), y);
        else sc.put(px, py, R.ink, 0, y);
        continue;
      }
      const plank = Math.floor((dx + hw) / 6);
      let s = 0.36 + 0.08 * (hash2(plank, 1, 42) - 0.5) + (fbm(px * 0.1, py * 0.4, 43, 2) - 0.5) * 0.12;
      if ((dx + hw) % 6 === 0) s = 0.16;
      sc.put(px, py, R.wood, s, y);
      if (py === top + 10 || py === top + 11 || py === y - 9 || py === y - 8) sc.put(px, py, R.metal, py % 2 ? 0.3 : 0.45, y);
    }
  if (p.v !== 'open') {
    // The lock: a black iron box, with the keyhole in it.
    for (let py = top + 18; py < top + 27; py++)
      for (let px = x + 3; px < x + 11; px++) sc.put(px, py, R.metal, py === top + 18 ? 0.55 : 0.28 - 0.02 * (px - x), y);
    sc.put(x + 7, top + 21, R.ink, 0, y);
    sc.put(x + 7, top + 22, R.ink, 0, y);
    sc.put(x + 7, top + 23, R.ink, 0, y);
    sc.put(x + 6, top + 21, R.ink, 0, y);
    sc.put(x + 8, top + 21, R.ink, 0, y);
  }
}

// ---------------------------------------------------------------------------------------------
// The barrow

/**
 * A stone shelf along the back wall, and whoever was laid on it. `v`: 'laid' (on their back, a
 * flat stone on the chest), 'empty' (nobody, and the stone fallen on the floor in front), 'bare'
 * (nobody, and no stone). `seed` picks who it was.
 */
function bier(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 44;
  const top = y - 16;
  for (let py = top; py < y; py++)
    for (let px = x - w / 2; px < x + w / 2; px++) {
      const u = (px - (x - w / 2)) / w;
      let s = 0.5 + 0.16 * (0.5 - u) + (fbm(px * 0.12, py * 0.2, 51, 2) - 0.5) * 0.16;
      if (py === top) s = 0.66;
      if (py === top + 1) s = 0.56;
      if (py === y - 1) s = 0.18;
      sc.put(px, py, R.stone, s, y);
    }
  if (p.v === 'laid') {
    laid(sc, x, top, p.seed ?? 0, y);
  } else if (p.v === 'empty') {
    // The stone, where it slid off: on the floor in front of the shelf.
    flatStone(sc, x + 6, y + 6, 8, y + 8);
    // Dust on the shelf where somebody lay, and does not.
    for (let px = x - 14; px < x + 14; px++) sc.put(px, top - 1, R.stone, 0.3, y);
  }
}

/** Somebody laid on their back, feet to the right, a flat stone on the chest held there by nothing, or by their own hands (`held`). */
function laid(sc: Scene, x: number, top: number, seed: number, base: number, held = false): void {
  const wraps = [R.cream, R.leather, R.fur, R.cream, R.grey];
  const wrap = wraps[seed % wraps.length];
  const len = 34;
  const x0 = x - len / 2;
  // The body, wrapped to the chin: a long rounded shape, the head at the left, lit from above.
  for (let k = 0; k < len; k++) {
    const u = k / (len - 1);
    const head = k < 7;
    // Head round; shoulders the highest; tapering to the feet.
    const h = head ? Math.round(4 + 2.6 * Math.sin(((k + 0.5) / 7) * Math.PI)) : Math.round(7 - 3.5 * Math.max(0, u - 0.25));
    for (let j = 0; j < h; j++) {
      const px = x0 + k;
      const py = top - 1 - j;
      const t = j / Math.max(1, h - 1);
      if (head) sc.put(px, py, R.wight, 0.36 + 0.4 * t, base);
      else {
        // Folds of the wrapping, across the body.
        const fold = (k + seed) % 5 === 0 ? -0.1 : 0;
        sc.put(px, py, wrap, 0.3 + 0.42 * t + fold, base);
      }
    }
  }
  // Feet, under the wrapping.
  sc.put(x0 + len, top - 2, R.leather, 0.35, base);
  sc.put(x0 + len, top - 3, R.leather, 0.45, base);
  // The stone on the chest.
  flatStone(sc, x0 + 15, top - 6, 7, base);
  if (held) {
    // Hands either side of it, holding it there.
    for (const hx of [x0 + 7, x0 + 23]) {
      sc.put(hx, top - 8, R.wight, 0.7, base);
      sc.put(hx, top - 7, R.wight, 0.6, base);
      sc.put(hx, top - 9, R.wight, 0.5, base);
    }
  }
}

/** A flat field stone, lying: centre x, its foot y. */
function flatStone(sc: Scene, x: number, y: number, r: number, base: number): void {
  for (let py = y - 4; py < y; py++)
    for (let px = x - r; px <= x + r; px++) {
      const d = ((px - x) / r) ** 2 + ((py - (y - 2)) / 2.4) ** 2;
      if (d > 1) continue;
      sc.put(px, py, R.rock, py === y - 4 || d < 0.3 ? 0.66 : 0.46 - 0.1 * ((px - x) / r), base);
    }
}

/** Somebody laid on the floor, not on a shelf, with a stone on their chest held there with both hands. */
function keeper(sc: Scene, p: P): void {
  laid(sc, p.x, p.y, p.seed ?? 3, p.y, true);
  sc.blockRect(p.x - 17, p.y - 3, p.x + 17, p.y + 1);
}

/** A wheel of spokes in a ring of short strokes, cut into the wall: the sun, as people drew it who expected to see it. */
function sunwheel(sc: Scene, p: P): void {
  const { x, y } = p;
  const r = p.r ?? 9;
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    sc.put(x + Math.cos(t) * r, y + Math.sin(t) * r, R.ink, 0, 0);
    sc.put(x + Math.cos(t) * (r + 0.8), y + Math.sin(t) * (r + 0.8), R.stone, 0.62, 0);
  }
  for (let k = 0; k < 4; k++) {
    const t = (k / 4) * Math.PI;
    line(sc, x - Math.cos(t) * r, y - Math.sin(t) * r, x + Math.cos(t) * r, y + Math.sin(t) * r, R.ink, 0, 0, 1.1);
  }
  for (let k = 0; k < 12; k++) {
    const t = (k / 12) * Math.PI * 2 + 0.13;
    line(sc, x + Math.cos(t) * (r + 3), y + Math.sin(t) * (r + 3), x + Math.cos(t) * (r + 6), y + Math.sin(t) * (r + 6), R.ink, 0, 0, 1.1);
  }
}

// ---------------------------------------------------------------------------------------------
// The mine

/**
 * Water across the floor from x to x + w, not frozen: a gallery flooded. Nobody walks through it.
 * `v: 'ice'`: frozen over, from wall to wall, and walked on.
 */
function pool(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 80;
  const ice = p.v === 'ice';
  for (let py = y; py < PH; py++) {
    const t = (py - y) / (PH - y);
    // Its shores wander, wider toward the front; the blocked span is always under water.
    const l = x - 6 - 4 * t - 4 * vnoise(py * 0.12, 1, 95);
    const r = x + w + 6 + 4 * t + 4 * vnoise(py * 0.12, 2, 95);
    for (let px = Math.floor(l - 3); px < r + 3; px++) {
      const edge = Math.min(px - l, r - px);
      if (edge < -2) continue;
      if (edge < 0) {
        // Wet stones at the edge of it.
        sc.put(px, py, R.rock, 0.18 + 0.1 * hash2(px, py, 96), 1);
        continue;
      }
      if (ice) {
        let s = 0.5 + 0.22 * fbm(px * 0.04, py * 0.12, 91, 3) + 0.12 * t;
        if (Math.abs(vnoise(px * 0.06, py * 0.1, 92) - 0.5) < 0.012) s = 0.96;
        if (hash2(px, py, 97) > 0.985) s = 0.9;
        if (edge < 2) s = 0.88;
        // The timbers and the wall, dim in the ice near the back.
        if (py - y < 10 && (px % 40 < 4)) s -= 0.2 * (1 - (py - y) / 10);
        sc.put(px, py, R.ice, s, 1);
      } else {
        // Black still water: near the back, the dark of the wall in it; nearer, the torch on it,
        // and long slow ripples, each a broken line of light.
        let s = 0.12 + 0.1 * t + 0.06 * fbm(px * 0.03, py * 0.2, 98, 2);
        const rip = Math.sin(py * 1.1 + Math.sin(px * 0.05) * 2) > 0.93 && hash2(px >> 2, py, 93) > 0.35;
        if (rip) s += 0.32 * (0.4 + t);
        if (py - y < 6) s = 0.06 + 0.02 * (py - y);
        if (edge < 1.5) s = 0.45;
        sc.put(px, py, R.water, s, 1);
      }
    }
  }
  if (!ice) sc.blockRect(x - 6, y, x + w + 6, PH);
}

/** Planks laid end to end on trestles, a hand under the water: `v: 'shown'` drawn plain, as ORUN shows them. */
function sunkPlanks(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 80;
  for (let px = x - 4; px < x + w + 4; px++) {
    const yy = y + 2 * Math.sin((px - x) * 0.05);
    for (let j = 0; j < 3; j++) sc.put(px, yy + j, R.wood, j ? 0.32 : 0.5, 2);
  }
}

/** Rock fallen from the roof and filling the way on, at x. `v: 'cleared'`: dug out, and heaped to one side. */
function fall(sc: Scene, p: P): void {
  const { x, y } = p;
  const cleared = p.v === 'cleared';
  const rocks: [number, number, number][] = [];
  for (let k = 0; k < (cleared ? 14 : 34); k++) {
    const a = hash2(k, 1, 61);
    const b = hash2(k, 2, 61);
    const r = 3 + Math.floor(hash2(k, 3, 61) * 5);
    if (cleared) rocks.push([x - 46 + a * 28, y + 14 + b * 10, r]);
    else rocks.push([x - 22 + a * 44, y - 40 * (1 - Math.abs(a - 0.5) * 1.6) * b + 10, r]);
  }
  rocks.sort((p1, p2) => p1[1] - p2[1]);
  for (const [cx, cy, r] of rocks)
    for (let py = Math.floor(cy - r); py <= cy + r; py++)
      for (let px = Math.floor(cx - r); px <= cx + r; px++) {
        const d = Math.hypot(px - cx, (py - cy) * 1.2) / r;
        if (d > 1) continue;
        sc.put(px, py, R.rock, 0.62 - 0.3 * ((px - cx + py - cy) / (2 * r)) - 0.15 * d + 0.05 * hash2(px, py, 62), cleared ? Math.max(1, Math.round(cy + r)) : y + 1);
      }
  if (!cleared) sc.blockRect(x - 26, y + 6, x + 26, y + 24);
  else sc.blockRect(x - 50, y + 12, x - 14, y + 24);
}

/**
 * A door of hide on a frame, hung in the mouth of a side passage: the miners' way of making the air
 * go round. `v: 'open'`: tied up out of the way.
 */
function airDoor(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 11;
  const top = y - 34;
  for (let py = top; py < y; py++) for (let px = x - hw; px <= x + hw; px++) sc.put(px, py, R.ink, 0, y);
  for (const px of [x - hw - 3, x + hw])
    for (let py = top - 3; py < y; py++) for (let k = 0; k < 3; k++) sc.put(px + k, py, R.wood, 0.42 - 0.1 * k, y);
  for (let px = x - hw - 4; px <= x + hw + 4; px++) for (let py = top - 5; py < top - 1; py++) sc.put(px, py, R.wood, py === top - 5 ? 0.55 : 0.36, y);
  if (p.v === 'open') {
    // Rolled up under the lintel and tied.
    for (let px = x - hw; px <= x + hw; px++) for (let py = top - 1; py < top + 4; py++) sc.put(px, py, R.leather, py === top - 1 ? 0.6 : 0.36 + 0.05 * Math.sin(px), y);
  } else {
    for (let px = x - hw; px <= x + hw; px++)
      for (let py = top - 1; py < y - 1; py++) sc.put(px, py, R.leather, 0.34 + 0.1 * Math.sin((px - x) * 0.6) + (fbm(px * 0.1, py * 0.1, 66, 2) - 0.5) * 0.12, y);
  }
}

/** A seam of silver in the wall, worked back in a long scoop, and glinting. */
function seam(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 90;
  for (let px = x - w / 2; px < x + w / 2; px++) {
    const u = (px - (x - w / 2)) / w;
    const mid = y - 30 + 10 * Math.sin(u * 3.1) + 4 * (vnoise(px * 0.05, 0, 71) - 0.5);
    const depth = 9 * Math.sin(u * Math.PI);
    for (let py = Math.floor(mid - depth); py < mid + depth; py++) sc.put(px, py, R.rock, 0.14 + 0.06 * hash2(px, py, 72), 0);
    // The vein itself, along the back of the scoop.
    for (let j = -1; j <= 1; j++) {
      const py = Math.round(mid + j + 2 * Math.sin(px * 0.2));
      const glint = hash2(px, py, 73) > 0.8;
      sc.put(px, py, glint ? R.metal : R.grey, glint ? 0.95 : 0.55, 0);
    }
  }
}

/** Baskets of broken ore, set down by the face: `r` of them. */
function baskets(sc: Scene, p: P): void {
  const { x, y } = p;
  const n = p.r ?? 3;
  for (let k = 0; k < n; k++) {
    const bx = x + k * 15 - (n - 1) * 7;
    const by = y + (k % 2) * 3;
    for (let py = by - 9; py < by; py++)
      for (let px = bx - 6; px <= bx + 6; px++) {
        const weave = (px + py) % 3 === 0;
        sc.put(px, py, R.wood, weave ? 0.24 : 0.44 - 0.02 * (px - bx), by);
      }
    for (let px = bx - 5; px <= bx + 5; px++)
      for (let py = by - 12; py < by - 9; py++) {
        const glint = hash2(px, py, 74 + k) > 0.85;
        sc.put(px, py, glint ? R.metal : R.rock, glint ? 0.9 : 0.36 + 0.2 * hash2(px, py, 75), by);
      }
    sc.blockRect(bx - 6, by - 2, bx + 7, by + 1);
  }
}

/**
 * Pictures scratched into the rock by children: suns, a great many of them. The first are suns as
 * anybody would draw one; the later ones, drawn by children who had only been told of it, are not.
 */
function scratches(sc: Scene, p: P): void {
  const { x, y } = p;
  const mark = (x0: number, y0: number, x1: number, y1: number): void => line(sc, x0, y0, x1, y1, R.rock, 0.86, 0, 1);
  const ring = (cx: number, cy: number, r: number, rays: number, square = false): void => {
    if (square) {
      mark(cx - r, cy - r, cx + r, cy - r);
      mark(cx + r, cy - r, cx + r, cy + r);
      mark(cx + r, cy + r, cx - r, cy + r);
      mark(cx - r, cy + r, cx - r, cy - r);
    } else for (let a = 0; a < 24; a++) mark(cx + Math.cos((a / 24) * 6.283) * r, cy + Math.sin((a / 24) * 6.283) * r, cx + Math.cos(((a + 1) / 24) * 6.283) * r, cy + Math.sin(((a + 1) / 24) * 6.283) * r);
    for (let k = 0; k < rays; k++) {
      const t = (k / rays) * 6.283;
      mark(cx + Math.cos(t) * (r + 2), cy + Math.sin(t) * (r + 2), cx + Math.cos(t) * (r + 5), cy + Math.sin(t) * (r + 5));
    }
  };
  ring(x - 40, y - 52, 5, 8);
  // A house and a tree: what was up there.
  mark(x - 28, y - 38, x - 20, y - 46);
  mark(x - 20, y - 46, x - 12, y - 38);
  mark(x - 27, y - 38, x - 27, y - 30);
  mark(x - 13, y - 38, x - 13, y - 30);
  mark(x - 27, y - 30, x - 13, y - 30);
  mark(x - 4, y - 30, x - 4, y - 42);
  ring(x - 4, y - 45, 3, 0);
  ring(x + 14, y - 56, 4, 12);
  // Later: a sun with a face; a square sun; a sun with a door in it; a sun with legs.
  ring(x + 32, y - 40, 5, 6);
  sc.put(x + 30, y - 41, R.rock, 0.86, 0);
  sc.put(x + 34, y - 41, R.rock, 0.86, 0);
  mark(x + 30, y - 38, x + 34, y - 38);
  ring(x + 52, y - 54, 4, 4, true);
  ring(x + 64, y - 36, 5, 5);
  mark(x + 63, y - 33, x + 63, y - 37);
  mark(x + 65, y - 33, x + 65, y - 37);
  mark(x + 63, y - 37, x + 65, y - 37);
  ring(x + 82, y - 50, 3, 3, true);
  mark(x + 80, y - 46, x + 78, y - 40);
  mark(x + 84, y - 46, x + 86, y - 40);
}

// ---------------------------------------------------------------------------------------------
// The cellar

/** A cradle on rockers. */
function cradle(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let px = x - 10; px <= x + 10; px++) {
    const ry = y - 1 - Math.round(((px - x) / 10) ** 2 * 3);
    sc.put(px, ry, R.wood, 0.3, y);
    sc.put(px, ry + 1, R.wood, 0.2, y);
  }
  for (let py = y - 12; py < y - 3; py++)
    for (let px = x - 8; px <= x + 8; px++) sc.put(px, py, R.wood, py === y - 12 ? 0.62 : px === x - 8 ? 0.55 : 0.4 - 0.01 * (px - x), y);
  for (let py = y - 16; py < y - 12; py++) for (let px = x - 8; px <= x - 4; px++) sc.put(px, py, R.wood, 0.5, y);
  sc.blockRect(x - 10, y - 3, x + 11, y + 1);
}

/** Meltwater that ran down the steps in some thaw and set across the floor, from x to x + w. `v: 'thawed'`: gone to a puddle. */
function spill(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 90;
  const thawed = p.v === 'thawed';
  for (let py = y; py < PH; py++) {
    const t = (py - y) / (PH - y);
    // It ran down from the back and spread as it came, in tongues, and set where it stopped.
    const l = x + 2 - 6 * t + 7 * (vnoise(py * 0.09, 1, 85) - 0.5);
    const r = x + w - 2 + 6 * t + 9 * (vnoise(py * 0.07, 2, 85) - 0.5);
    for (let px = Math.floor(l); px < r; px++) {
      const edge = Math.min(px - l, r - px);
      if (thawed) {
        if (hash2(px >> 2, py >> 1, 82) > 0.55) sc.put(px, py, R.water, 0.3 + 0.1 * hash2(px, py, 83), 1);
        continue;
      }
      // Ridges where it set in waves, curving round as it spread; bubbles held in it; a bright rim.
      const ridge = Math.sin(py * 0.75 - Math.abs(px - (x + w / 2)) * 0.06 + vnoise(px * 0.05, py * 0.1, 84) * 3);
      let s = 0.45 + 0.18 * ridge + 0.1 * vnoise(px * 0.15, py * 0.4, 84);
      if (ridge > 0.92) s = 0.95;
      if (hash2(px, py, 86) > 0.99) s = 0.98;
      if (edge < 1.5 || py < y + 2) s = 0.92;
      sc.put(px, py, R.ice, s, 1);
    }
  }
  if (!thawed) sc.blockRect(x + 4, y, x + w - 4, PH);
}

// ---------------------------------------------------------------------------------------------
// Out in the snow: the ways down

/**
 * The mouth of an old working in a little face of rock: two timbers and a third across them, with
 * the snow drifted against it. `v`: 'boarded' (boards nailed across), 'burst' (the boards gone, and
 * the dark), 'burnt' (the same, charred).
 */
function adit(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 70;
  const h = p.h ?? 46;
  // The rock round it.
  for (let px = Math.floor(x - w / 2); px <= x + w / 2; px++) {
    const nx = (px - x) / (w / 2);
    const top = y - h * (1 - nx * nx * 0.7) * (0.85 + 0.15 * vnoise(px * 0.1, 0, 101));
    for (let py = Math.floor(top); py < y; py++) {
      const d = py - top;
      const snowy = d < 3 + 2 * vnoise(px * 0.3, 1, 102) && nx < 0.6;
      const s = 0.44 - 0.18 * nx + (fbm(px * 0.08, py * 0.1, 103, 3) - 0.5) * 0.3;
      sc.put(px, py, snowy ? R.snow : R.rock, snowy ? 0.9 : s, y);
    }
  }
  const hw = 9;
  const top = y - 30;
  const open = p.v === 'burst' || p.v === 'burnt';
  for (let py = top; py < y; py++) for (let px = x - hw; px <= x + hw; px++) sc.put(px, py, R.ink, 0, y);
  for (const px of [x - hw - 3, x + hw + 1])
    for (let py = top - 2; py < y; py++) for (let k = 0; k < 3; k++) sc.put(px + k, py, R.wood, 0.42 - 0.1 * k, y);
  for (let py = top - 6; py < top - 1; py++) for (let px = x - hw - 6; px <= x + hw + 6; px++) sc.put(px, py, R.wood, py === top - 6 ? 0.6 : 0.36, y);
  for (let px = x - hw - 6; px <= x + hw + 6; px++) sc.put(px, top - 7, R.snow, 0.95, y);
  if (!open) boards(sc, x, top + 1, hw, y);
  if (p.v === 'burnt') for (let k = 0; k < 18; k++) sc.put(x - hw - 4 + hash2(k, 1, 104) * (2 * hw + 8), y - 1 - hash2(k, 2, 104) * 4, R.ink, 0, y);
  // A drift against the foot of it, with a way trodden through once it is open.
  for (let px = x - hw - 10; px <= x + hw + 10; px++) {
    const dh = 6 * (1 - Math.abs(px - x) / (hw + 10));
    if (open && Math.abs(px - x) < hw - 2) continue;
    for (let py = Math.floor(y - dh); py < y; py++) sc.put(px, py, R.snow, 0.8 + 0.1 * hash2(px, py, 105), y);
  }
  sc.blockRect(x - w / 2 + 6, y - 10, x - hw - 3, y + 1);
  sc.blockRect(x + hw + 4, y - 10, x + w / 2 - 6, y + 1);
  if (!open) sc.blockRect(x - hw - 3, y - 4, x + hw + 4, y + 1);
}

/**
 * Where a cellar is under the snow: `v`: 'snow' (only a square of snow lying flatter than the rest,
 * among the footings of a wall), 'bare' (the snow scraped off a hatch of boards with an iron ring,
 * all of it frozen), 'open' (the hatch thrown back, and steps going down).
 */
function hatch(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 14;
  const hh = 6;
  // The footings of a wall round it, knee-high at most.
  for (let k = 0; k < 9; k++) {
    const sx = x - 30 + k * 8 + Math.round(hash2(k, 1, 111) * 3);
    const sy = y - hh - 4 + (k % 3 === 0 ? 0 : 1);
    if (k > 1 && k < 7 && hash2(k, 2, 111) < 0.5) continue;
    for (let py = sy - 3; py < sy + 2; py++) for (let px = sx - 3; px <= sx + 3; px++) sc.put(px, py, py < sy - 1 ? R.snow : R.stone, py < sy - 1 ? 0.92 : 0.5 + 0.1 * hash2(px, py, 112), sy + 2);
  }
  for (let py = y - hh; py < y; py++)
    for (let px = x - hw; px <= x + hw; px++) {
      const edge = py === y - hh || py === y - 1 || Math.abs(px - x) === hw;
      if (p.v === 'snow' || !p.v) sc.put(px, py, R.snow, edge ? 0.86 : 0.98, 1);
      else if (p.v === 'bare') {
        const board = Math.floor((px - x + hw) / 5);
        let s = 0.34 + 0.08 * (hash2(board, 1, 113) - 0.5);
        if ((px - x + hw) % 5 === 0) s = 0.16;
        sc.put(px, py, hash2(px, py, 114) > 0.6 ? R.ice : R.wood, hash2(px, py, 114) > 0.6 ? 0.8 : s, 1);
      } else {
        const step = y - py;
        sc.put(px, py, step % 2 === 0 && Math.abs(px - x) < hw - 1 ? R.stone : R.ink, 0.25, 1);
      }
    }
  if (p.v === 'bare') {
    // The ring.
    for (let a = 0; a < 12; a++) sc.put(x + 3 + Math.round(Math.cos(a / 2) * 2), y - 3 + Math.round(Math.sin(a / 2)), R.metal, 0.5, 1);
  }
  if (p.v === 'open')
    // The hatch, thrown back on the snow behind.
    for (let py = y - hh - 5; py < y - hh; py++) for (let px = x - hw; px <= x + hw; px++) sc.put(px, py, R.wood, py === y - hh - 5 ? 0.55 : 0.32, y - hh);
}


// ---------------------------------------------------------------------------------------------
// Small things

/** A flagstone nobody has worn: sharper at the edges and paler than the path it lies in. */
function flagstone(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 6; py < y; py++) {
    const skew = Math.round((y - py) * 0.6);
    for (let px = x - 13 + skew; px <= x + 13 + skew; px++) {
      const edge = py === y - 6 || py === y - 1 || px === x - 13 + skew || px === x + 13 + skew;
      sc.put(px, py, R.stone, edge ? 0.18 : 0.62 + 0.05 * hash2(px, py, 121), 1);
    }
  }
}

/** Strokes cut into a timber post, in rows. */
function tally(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let row = 0; row < 9; row++)
    for (let k = 0; k < (row === 8 ? 3 : 7); k++) {
      const px = x - 6 + k * 2;
      const py = y - 70 + row * 5;
      sc.put(px, py, R.wood, 0.8, 0);
      sc.put(px, py + 1, R.wood, 0.8, 0);
      sc.put(px, py + 2, R.wood, 0.1, 0);
    }
}

/** A column of names cut into the wall, one under another, and the start of one more. */
function names(sc: Scene, p: P): void {
  const { x, y } = p;
  const lens = [16, 12, 18, 5];
  lens.forEach((len, row) => {
    const py = y - 66 + row * 8;
    for (let k = 0; k < len; k++) {
      const px = x - 9 + k;
      if (hash2(px, py, 131) > 0.72 && k % 4 !== 3) continue;
      if (k % 4 === 3) continue;
      sc.put(px, py, R.ink, 0, 0);
      sc.put(px, py + 2, R.ink, 0, 0);
      if (hash2(k, row, 132) > 0.5) sc.put(px, py + 1, R.ink, 0, 0);
      sc.put(px, py + 3, R.stone, 0.7, 0);
    }
  });
}

/** A mallet and a chisel, laid down side by side. */
function tools(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let k = 0; k < 9; k++) sc.put(x + k, y - 1, R.wood, 0.5, y);
  for (let py = y - 4; py < y; py++) for (let px = x + 9; px < x + 14; px++) sc.put(px, py, R.wood, 0.36, y);
  for (let k = 0; k < 8; k++) sc.put(x + 1 + k, y + 2, R.metal, k > 5 ? 0.8 : 0.5, y + 3);
}

/** A broom of birch twigs, worn down to the binding, leaning against the wall. */
function broom(sc: Scene, p: P): void {
  const { x, y } = p;
  line(sc, x, y - 4, x + 8, y - 40, R.wood, 0.45, y, 1.4);
  for (let k = -2; k <= 2; k++) line(sc, x + k * 0.6, y - 5, x + k * 1.2 - 1, y, R.wood, 0.3, y, 1);
  for (let k = 0; k < 3; k++) sc.put(x - 1 + k, y - 6, R.leather, 0.6, y);
}

/** A little wicker cage on the floor, and a heap of yellow feathers in it. */
function cage(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 8; py < y; py++)
    for (let px = x - 4; px <= x + 4; px++) {
      const bar = (px - x + 4) % 2 === 0 || py === y - 8 || py === y - 1;
      if (bar) sc.put(px, py, R.wood, 0.5, y);
      else if (py > y - 4) sc.put(px, py, R.gold, 0.7, y);
    }
}

// ---------------------------------------------------------------------------------------------

const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });

Object.assign(LAYERS, {
  barrowwall: (sc: Scene, l: LayerDef) => barrowWall(sc, num(l, 'floor', 98), num(l, 'seed', 1), l.round === 1),
  minewall: (sc: Scene, l: LayerDef) => mineWall(sc, num(l, 'floor', 98), num(l, 'seed', 1), (l.pts?.[0] as number[] | undefined) ?? [100, 220]),
  rubblefloor: (sc: Scene, l: LayerDef) => rubbleFloor(sc, num(l, 'floor', 98), l.ramp === 'rock' ? R.rock : R.earth, num(l, 'seed', 1)),
});

Object.assign(PROPS, {
  portal: draw(portal),
  aditframe: draw(aditFrame),
  irondoor: draw(ironDoor),
  bier: draw(bier),
  keeper: draw(keeper),
  sunwheel: draw(sunwheel),
  pool: draw(pool),
  sunkplanks: draw(sunkPlanks),
  fall: draw(fall),
  airdoor: draw(airDoor),
  seam: draw(seam),
  baskets: draw(baskets),
  scratches: draw(scratches),
  cradle: draw(cradle),
  spill: draw(spill),
  adit: { draw: adit, shadow: (sc: Scene, p: P) => sc.shadowEllipse(p.x + 6, p.y, (p.w ?? 70) / 2, 4) },
  hatch: draw(hatch),
  flagstone: draw(flagstone),
  tally: draw(tally),
  names: draw(names),
  tools: draw(tools),
  broom: draw(broom),
  cage: draw(cage),
});

export const UNDER_READY = PW > 0;
