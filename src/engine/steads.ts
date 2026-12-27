// The country coming back after the winter, drawn as it is (see settle.ts): a hole in a roof and the
// patch over it, wood and meat put by, smoke at a hut, what each trade keeps about it, a waymark on a
// trodden road, and the stall in the village where what they make is sold. Importing this file
// registers them alongside the rest of the library, as passes.ts does.
//
// y is always the foot line: where the thing meets the ground.

import { LAYERS } from './layers';
import { R } from './palette';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import { clamp, hash2, vnoise } from './noise';
import type { PropDef } from './types';

type P = PropDef;

/** Smoke going up from a point, straight in the frost, thinning as it rises. */
export function smoke(sc: Scene, x: number, y: number, n = 26, lean = 0.12, seed = 50): void {
  for (let k = 0; k < n; k++) {
    const cx = x + k * lean + Math.sin(k * 0.45 + seed) * 1.2;
    const cy = y - 2 - k * 1.25;
    const rad = 1.4 + k * 0.16;
    for (let py = Math.floor(cy - rad); py <= cy + rad; py++)
      for (let px = Math.floor(cx - rad); px <= cx + rad; px++)
        if (Math.hypot(px - cx, py - cy) < rad && hash2(px, py, seed) > 0.3 + k * 0.022) sc.put(px, py, R.rock, 0.84 + 0.16 * hash2(px, py, seed + 1));
  }
}

/** A filled box, lighter at its top edge and darker down its right side. */
export function box(sc: Scene, x0: number, y0: number, x1: number, y1: number, ramp: number, s: number, b: number): void {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) sc.put(x, y, ramp, s + (y === y0 ? 0.18 : 0) - (x === x1 ? 0.18 : 0) - (y === y1 ? 0.12 : 0) + (hash2(x, y >> 1, 71) - 0.5) * 0.06, b);
}

/** Where on a hut's roof the gap is: the hut is a `hall` of the same x, y and w. */
function gapAt(p: P): [number, number] {
  const w = p.w ?? 64;
  return [Math.round(p.x + w * 0.7), Math.round(p.y - 40 - Math.min(50, w * 0.45) * 0.42)];
}

/** Thatch fallen in: a dark hole with the poles showing across it. */
function roofgap(sc: Scene, p: P): void {
  const [cx, cy] = gapAt(p);
  for (let dy = -8; dy <= 8; dy++)
    for (let dx = -13; dx <= 13; dx++) {
      const d = Math.hypot(dx / 12, dy / 7) + (vnoise((cx + dx) * 0.5, (cy + dy) * 0.5, 91) - 0.5) * 0.5;
      if (d > 1) continue;
      if (d > 0.82) sc.put(cx + dx, cy + dy, R.thatch, 0.12, p.y);
      else sc.put(cx + dx, cy + dy, R.ink, 0, p.y);
    }
  line(sc, cx - 7, cy + 5, cx - 4, cy - 6, R.wood, 0.42, p.y, 1.4);
  line(sc, cx + 2, cy + 6, cx + 4, cy - 6, R.wood, 0.36, p.y, 1.4);
}

/** New thatch over it, paler than the old, and pegged down. */
function roofpatch(sc: Scene, p: P): void {
  const [cx, cy] = gapAt(p);
  for (let dy = -8; dy <= 8; dy++)
    for (let dx = -13; dx <= 13; dx++) {
      const x = cx + dx + Math.round(dy * 0.25);
      if (Math.abs(dx) === 13 || Math.abs(dy) === 8) sc.put(x, cy + dy, R.thatch, 0.3, p.y);
      else sc.put(x, cy + dy, R.thatch, 0.78 + 0.22 * vnoise(x * 0.8, (cy + dy) * 0.15, 22), p.y);
    }
  for (const dy of [-4, 4]) line(sc, cx - 12, cy + dy, cx + 12, cy + dy, R.wood, 0.5, p.y, 1);
}

/** Smoke at a hut's roof, leaning in the wind there is now. The hut is a `hall` of the same x, y and w. */
function roofsmoke(sc: Scene, p: P): void {
  const w = p.w ?? 64;
  smoke(sc, p.x + w * 0.5, p.y - 38 - Math.min(50, Math.round(w * 0.45)), 30, 0.7, 50);
}

/** A small window in the front of a hut, a light behind it: four panes, and the snow under it yellow. The hut is a `hall` of the same x, y and w. */
function litpane(sc: Scene, p: P): void {
  const w = p.w ?? 64;
  const x = p.x + Math.round(w * 0.2);
  const y = p.y - 25;
  for (let dy = -1; dy <= 10; dy++)
    for (let dx = -1; dx <= 10; dx++) {
      const frame = dx < 0 || dx > 9 || dy < 0 || dy > 9 || dx === 4 || dx === 5 || dy === 4;
      if (frame) sc.put(x + dx, y + dy, R.wood, dy < 0 ? 0.8 : 0.34, p.y + 1);
      else sc.put(x + dx, y + dy, R.fire, 0.92 - 0.05 * Math.hypot(dx - 5, dy - 6), p.y + 1);
    }
}

/** Smoke at the toll-house, once it has a roof on, and that roof: boards, going back with the walls. */
function tollroof(sc: Scene, p: P): void {
  const w = p.w ?? 56;
  const [x0, x1] = [p.x - w / 2 - 4, p.x + w / 2 + 4];
  const eave = p.y - 25;
  for (let k = 0; k < 22; k++) {
    const y = eave - k;
    const [l, r] = [x0 + k * 0.55, x1 + 8 - Math.max(0, 12 - k) * 0.4 - Math.max(0, k - 12) * 0.5];
    for (let x = Math.round(l); x <= r; x++) {
      const plank = Math.floor((x - k * 0.55) / 6);
      const seam = Math.floor(x - k * 0.55) % 6 === 0;
      sc.put(x, y, R.wood, k === 0 ? 0.2 : k === 21 ? 0.9 : (seam ? 0.36 : 0.66 + 0.14 * (hash2(plank, 3, 81) - 0.5)) - 0.004 * (x - x0), p.y + 1);
    }
  }
  if (p.v === 'lit') smoke(sc, p.x + 12, eave - 20, 28, 0.7, 53);
}

/** Meat or fish hung to keep under the eave of a hut, or a couple of cheeses (`v: 'cheese'`). The hut is a `hall` of the same x, y and w. */
function eavemeat(sc: Scene, p: P): void {
  const w = p.w ?? 64;
  const x0 = p.x + Math.round(w * 0.1);
  const y0 = p.y - 33;
  for (let k = 0; k < 13; k++) sc.put(x0 - 1 + k, y0, R.wood, 0.16, p.y);
  if (p.v === 'cheese') {
    // Two rounds of it, white, each in a net on a cord.
    for (const cx of [x0 + 2, x0 + 9]) {
      const drop = cx === x0 + 2 ? 4 : 6;
      for (let k = 1; k < drop; k++) sc.put(cx, y0 + k, R.wood, 0.3, p.y);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx / 3.4, dy / 2.6) < 1) sc.put(cx + dx, y0 + drop + 2 + dy, R.cream, 0.86 - 0.05 * dx - 0.09 * dy, p.y);
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const len = 8 + Math.floor(hash2(i, p.x, 83) * 5);
    for (let k = 1; k < len; k++) {
      sc.put(x0 + i * 3, y0 + k, R.red, 0.72 - 0.3 * (k / len), p.y);
      sc.put(x0 + i * 3 + 1, y0 + k, R.red, 0.46 - 0.2 * (k / len), p.y);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// What each trade keeps about it. `v: 'more'` is a place that has everything it needs, and has grown.

/** Fish split and hung to dry on poles. */
function fishrack(sc: Scene, p: P): void {
  const { x, y } = p;
  const more = p.v === 'more';
  const hw = more ? 30 : 15;
  for (const px of more ? [x - hw, x, x + hw] : [x - hw, x + hw]) {
    line(sc, px - 4, y, px, y - 28, R.wood, 0.4, y, 1.6);
    line(sc, px + 4, y, px, y - 28, R.wood, 0.56, y, 1.6);
  }
  for (const row of [26, 15]) {
    line(sc, x - hw - 3, y - row, x + hw + 3, y - row, R.wood, 0.66, y, 1.4);
    for (let px = x - hw + 3; px < x + hw - 1; px += 5) {
      const len = 7 + Math.floor(hash2(px, row, 85) * 2);
      for (let k = 1; k <= len; k++) {
        const half = k < 2 || k === len - 1 ? 0 : 1;
        for (let dx = -half; dx <= half; dx++) sc.put(px + dx, y - row + k, R.metal, 0.86 - 0.22 * (dx + 1) - 0.02 * k, y);
      }
      sc.put(px - 1, y - row + len + 1, R.metal, 0.5, y);
      sc.put(px + 1, y - row + len + 1, R.metal, 0.4, y);
    }
  }
  sc.blockRect(x - hw - 5, y - 3, x + hw + 5, y + 1);
}

/** Trunks trimmed and stacked, and a block with an axe in it. */
function logpile(sc: Scene, p: P): void {
  const { x, y } = p;
  const rows = p.v === 'more' ? [6, 5, 4, 3] : [3, 2];
  const x0 = x - rows[0] * 4;
  rows.forEach((n, r) => {
    for (let k = 0; k < n; k++) {
      const [cx, cy] = [x0 + r * 4 + k * 8, y - 4 - r * 7];
      for (let dy = -4; dy <= 3; dy++)
        for (let dx = -4; dx <= 3; dx++) {
          const d = Math.hypot(dx + 0.5, dy + 0.5);
          if (d <= 4.1) sc.put(cx + dx, cy + dy, R.wood, d > 3 ? 0.2 : d > 1.7 && d < 2.4 ? 0.62 : 0.84 - 0.05 * (dx + dy), y);
        }
    }
  });
  const bx = x0 + rows[0] * 8 + 6;
  box(sc, bx - 5, y - 8, bx + 5, y + 1, R.wood, 0.5, y + 1);
  line(sc, bx, y - 9, bx + 8, y - 18, R.wood, 0.72, y + 1, 1.6);
  box(sc, bx - 3, y - 13, bx + 1, y - 8, R.metal, 0.66, y + 1);
  sc.blockRect(x0 - 5, y - 4, bx + 6, y + 1);
}

/** A charcoal clamp: a dome of turf over burning wood, smoke seeping from the top of it. */
function clampheap(sc: Scene, p: P): void {
  const { x, y } = p;
  const dome = (cx: number, rx: number, h: number, lit: boolean): void => {
    for (let py = y - h; py <= y; py++)
      for (let px = cx - rx; px <= cx + rx; px++) {
        const d = ((px - cx) / rx) ** 2 + ((py - y) / h) ** 2;
        if (d > 1) continue;
        const turf = vnoise(px * 0.35, py * 0.6, 87) > 0.55;
        sc.put(px, py, turf ? R.pine : R.earth, 0.52 - 0.3 * ((px - cx) / rx) + 0.12 * (hash2(px, py, 88) - 0.5) - (d > 0.88 ? 0.16 : 0), y);
      }
    for (const [dx, dy] of [[-rx * 0.5, -h * 0.35], [rx * 0.35, -h * 0.3], [0, -h * 0.6]]) for (let k = 0; k < 3; k++) sc.put(cx + dx + k, y + dy, lit ? R.fire : R.ink, lit ? 0.5 : 0, y);
    if (lit) for (const dx of [-5, 3]) smoke(sc, cx + dx, y - h + 1, 18, 0.7, 60 + dx);
    sc.blockEllipse(cx, y - 2, rx, 4);
  };
  if (p.v === 'more') dome(x + 26, 15, 13, false);
  dome(x - (p.v === 'more' ? 14 : 0), 20, 19, true);
  // Sacks of it, tied.
  for (const dx of p.v === 'more' ? [-44, -52, -47] : [-28]) {
    const top = dx === -47 ? 9 : 0;
    for (let py = 0; py < 11; py++) for (let px = -4; px <= 4; px++) if (Math.hypot(px / 4.6, (py - 6) / 6) < 1) sc.put(x + dx + px, y - top - py, R.cream, 0.42 - 0.05 * px - 0.02 * py, y);
    sc.put(x + dx, y - top - 11, R.ink, 0, y);
  }
}

/** Stone cut square and stacked, and a sledge to move it on. */
function cutstone(sc: Scene, p: P): void {
  const { x, y } = p;
  const rows = p.v === 'more' ? [5, 4, 3] : [3, 1];
  const x0 = x - rows[0] * 7;
  rows.forEach((n, r) => {
    for (let k = 0; k < n; k++) box(sc, x0 + k * 14 + (r % 2) * 5, y - 9 - r * 9, x0 + k * 14 + 12 + (r % 2) * 5, y - 1 - r * 9, R.rock, 0.62 + 0.12 * (hash2(k, r, 89) - 0.5), y);
  });
  // A maul leaning on it.
  line(sc, x0 - 7, y, x0 - 2, y - 17, R.wood, 0.66, y, 1.6);
  box(sc, x0 - 5, y - 21, x0 + 2, y - 16, R.metal, 0.5, y);
  sc.blockRect(x0 - 8, y - 4, x0 + rows[0] * 14 + 2, y + 1);
}

/** Hides laced into frames of poles to dry. */
function hideframe(sc: Scene, p: P): void {
  const { x, y } = p;
  const one = (cx: number, ramp: number, s: number): void => {
    for (const dx of [-11, 11]) line(sc, cx + dx, y, cx + dx, y - 30, R.wood, dx < 0 ? 0.6 : 0.4, y, 1.7);
    for (const dy of [-29, -4]) line(sc, cx - 13, y + dy, cx + 13, y + dy, R.wood, 0.54, y, 1.6);
    for (let dy = -26; dy <= -7; dy++) {
      const t = (dy + 26) / 19;
      const half = 5 + 3 * Math.abs(Math.cos(t * Math.PI)) + (hash2(dy, cx, 90) > 0.7 ? 1 : 0);
      for (let dx = -Math.round(half); dx <= half; dx++) sc.put(cx + dx, y + dy, ramp, s + 0.12 * (vnoise((cx + dx) * 0.3, dy * 0.3, 92) - 0.5) - (Math.abs(dx) > half - 1 ? 0.2 : 0), y);
    }
    for (const [a, b] of [[-1, -26], [1, -26], [-1, -7], [1, -7]]) line(sc, cx + a * 7, y + b, cx + a * 11, y + b + (b < -20 ? -3 : 3), R.cream, 0.6, y, 0.9);
    sc.blockRect(cx - 13, y - 3, cx + 13, y + 1);
  };
  if (p.v === 'more') {
    one(x - 30, R.fur, 0.7);
    one(x + 30, R.leather, 0.9);
  }
  one(x, R.leather, 0.72);
}

/** A two-wheeled cart, and what has come on it. */
function handcart(sc: Scene, p: P): void {
  const { x, y } = p;
  // The bed, on its shafts.
  line(sc, x - 20, y - 11, x - 38, y - 3, R.wood, 0.5, y, 1.8);
  box(sc, x - 20, y - 19, x + 18, y - 10, R.wood, 0.58, y);
  for (let k = 0; k < 5; k++) line(sc, x - 18 + k * 8, y - 19, x - 18 + k * 8, y - 11, R.wood, 0.3, y, 0.8);
  // The load, under a cloth.
  for (let px = x - 17; px <= x + 15; px++) {
    const h = 5 + Math.round(4 * Math.sin(((px - x + 17) / 32) * Math.PI) + 2 * vnoise(px * 0.3, 1, 94));
    for (let k = 0; k < h; k++) sc.put(px, y - 20 - k, R.cream, 0.6 + 0.05 * k - 0.012 * (px - x) - (k === 0 ? 0.3 : 0), y);
  }
  // The wheel.
  for (let dy = -9; dy <= 9; dy++)
    for (let dx = -9; dx <= 9; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 9.2) continue;
      const spoke = Math.abs(dx) < 1 || Math.abs(dy) < 1 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 1;
      if (d > 7) sc.put(x + 2 + dx, y - 8 + dy, R.wood, 0.34 - 0.02 * dx, y + 1);
      else if (d < 2 || spoke) sc.put(x + 2 + dx, y - 8 + dy, R.wood, 0.7, y + 1);
    }
  if (p.v === 'more') {
    // Kegs and bales stood by it.
    for (const [dx, up] of [[30, 0], [41, 0], [35, 12]]) box(sc, x + dx - 5, y - 11 - up, x + dx + 5, y - 1 - up, up ? R.cream : R.wood, up ? 0.66 : 0.46, y);
  }
  sc.blockRect(x - 22, y - 5, x + (p.v === 'more' ? 47 : 20), y + 1);
}

/** Sheep in a pen of rails; before it is finished, a hurdle or two and one ewe tied to them. */
function sheeppen(sc: Scene, p: P, def: { kind: string }): void {
  const { x, y } = p;
  const more = p.v === 'more';
  const hw = more ? 34 : 14;
  const at = (t: string, q: Partial<P>): void => PROPS[t].draw(sc, { t, x, y, ...q } as P, def as never);
  if (more) at('fence', { x: x - hw, y: y - 13, x1: x + hw, y1: y - 13 });
  // (With a seed, one of them has got out.)
  for (const [dx, dy] of (more ? [[-18, -7], [2, -9], [18, -5]] : [[2, -3]]).slice(p.seed ? 1 : 0)) at('sheep', { x: x + dx, y: y + dy, seed: 5 + dx });
  at('fence', { x: x - hw, y, x1: x + hw, y1: y });
  sc.blockRect(x - hw - 2, y - (more ? 14 : 4), x + hw + 2, y + 1);
}

// ---------------------------------------------------------------------------------------------

/**
 * A road trodden by people going somewhere: pale, beaten flat and dry, two wheel-ruts in it and the
 * stones thrown out to its edges. Nothing like the mud and the old tracks it runs over.
 */
function road(sc: Scene, pts: [number, number][], w0: number, hz: number): void {
  for (let y = hz + 4; y < PH; y++) {
    const w = Math.max(1.6, w0 * (0.3 + (0.7 * (y - hz)) / (PH - hz)));
    for (let x = 0; x < PW; x++) {
      // Across the ground, depth counts for more than it looks.
      let d = Infinity;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay, bx, by] = [pts[i][0], pts[i][1] * 1.7, pts[i + 1][0], pts[i + 1][1] * 1.7];
        const t = clamp(((x - ax) * (bx - ax) + (y * 1.7 - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1));
        d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y * 1.7 - ay - t * (by - ay)));
      }
      const e = d / (w + (vnoise(x * 0.2, y * 0.4, 61) - 0.5) * 2.4);
      if (e >= 1) continue;
      const m = vnoise(x * 0.35, y * 0.7, 63);
      if (e > 0.84) sc.put(x, y, hash2(x >> 1, y, 65) > 0.72 ? R.rock : R.earth, hash2(x >> 1, y, 65) > 0.72 ? 0.72 : 0.34 + 0.1 * m);
      else if (e > 0.4 && e < 0.58) sc.put(x, y, R.cream, 0.3 + 0.1 * m);
      else sc.put(x, y, R.cream, 0.5 + 0.16 * m);
    }
  }
}
LAYERS.road = (sc, l, def): void => road(sc, (l.pts ?? []) as [number, number][], Number(l.w ?? 10), def.horizon ?? 60);

/** A waymark on a trodden road: a pole driven in, two rags tied to it, and stones about its foot. */
function waypost(sc: Scene, p: P): void {
  const { x, y } = p;
  line(sc, x, y, x, y - 26, R.wood, 0.56, y, 2);
  for (const [dy, dx, ramp] of [[-25, 8, R.red], [-20, 7, R.cream]] as const)
    for (let k = 1; k <= dx; k++) for (let j = 0; j < 3; j++) if (j < 3 - k * 0.2) sc.put(x + k, y + dy + j + Math.round(Math.sin(k * 0.8)), ramp, 0.75 - 0.05 * k, y);
  for (const dx of [-4, 0, 4]) for (let j = 0; j < 4; j++) for (let k = -2; k <= 2; k++) if (Math.abs(k) + j < 5) sc.put(x + dx + k, y - j + (dx ? 1 : 2), R.rock, 0.66 - 0.06 * k + 0.05 * j, y + 1);
}

/** The stall in the village: a board on trestles under an awning. What is on it is drawn over it, a piece for each trade (`goods`). */
function stall(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const dx of [-27, 27]) line(sc, x + dx, y, x + dx, y - 38, R.wood, 0.5, y, 2);
  box(sc, x - 30, y - 15, x + 30, y - 12, R.wood, 0.72, y);
  for (const dx of [-18, 18]) {
    line(sc, x + dx, y - 12, x + dx - 5, y, R.wood, 0.44, y, 1.5);
    line(sc, x + dx, y - 12, x + dx + 5, y, R.wood, 0.36, y, 1.5);
  }
  for (let k = 0; k < 13; k++)
    for (let px = x - 31 + (k >> 2); px <= x + 31 - (k >> 2); px++) {
      const stripe = Math.floor((px - x + 62) / 7) % 2;
      const hem = k === 0 && (px - x + 62) % 7 > 4;
      if (!hem) sc.put(px, y - 36 - k, stripe ? R.red : R.cream, (stripe ? 0.62 : 0.72) + 0.02 * k - 0.004 * (px - x), y);
    }
  sc.blockRect(x - 31, y - 4, x + 31, y + 1);
}

/** Something from out in the country, on the board or on the ground before it: `v` is whose trade it is. */
function goods(sc: Scene, p: P): void {
  const { x, y } = p;
  const b = p.z ?? y;
  if (p.v === 'fisher') {
    for (let i = 0; i < 3; i++) for (let k = 0; k < 9; k++) for (let j = 0; j < (k < 1 || k > 6 ? 1 : 2); j++) sc.put(x - 5 + k, y - 1 - i * 2 - j, R.metal, 0.9 - 0.16 * j - 0.1 * (i % 2), b);
  } else if (p.v === 'woodcutter') PROPS.woodpile.draw(sc, { t: 'woodpile', x: x - 16, y, v: 'dry' }, { kind: 'outdoor' } as never);
  else if (p.v === 'burner') {
    for (const dx of [-5, 5]) for (let j = 0; j < 12; j++) for (let k = -4; k <= 4; k++) if (Math.hypot(k / 4.6, (j - 6) / 6.6) < 1) sc.put(x + dx + k, y - j, j > 8 ? R.ink : R.cream, 0.46 - 0.05 * k, b);
  } else if (p.v === 'herder') {
    for (let j = -4; j <= 0; j++) for (let k = -5; k <= 5; k++) if ((k / 5.4) ** 2 + ((j + 2) / 2.8) ** 2 < 1) sc.put(x + k, y + j, R.gold, 0.9 - 0.05 * k + (j < -2 ? 0.1 : -0.1), b);
  } else if (p.v === 'hunter') {
    for (let i = 0; i < 4; i++) for (let k = 0; k < 9; k++) sc.put(x - 5 + i * 3, y + k, R.red, 0.62 - 0.04 * k, b), sc.put(x - 4 + i * 3, y + k, R.red, 0.4 - 0.03 * k, b);
  } else if (p.v === 'stonecutter') {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 5; k++) if (hash2(k, j, 95 + i) > 0.15) sc.put(x - 9 + i * 4 + k, y - j - (i % 2) * 3, R.rock, 0.5 + 0.3 * hash2(i, k, 96) - 0.1 * j, b);
  } else {
    // Whatever a carter brings: a keg, and a coil of rope on it.
    box(sc, x - 5, y - 11, x + 5, y, R.wood, 0.52, b);
    for (const j of [2, 8]) for (let k = -5; k <= 5; k++) sc.put(x + k, y - j, R.metal, 0.6, b);
    for (let k = -4; k <= 4; k++) for (let j = 0; j < 3; j++) sc.put(x + k, y - 12 - j, R.thatch, j === 1 ? 0.4 : clamp(0.85 - 0.05 * k), b);
  }
}

const cast = (fn: (sc: Scene, p: P, def: { kind: string }) => void, rx: number, ry: number) => ({
  draw: fn,
  shadow: (sc: Scene, p: P, def: { kind: string }): void => void (def.kind === 'outdoor' && sc.shadowEllipse(p.x + 5, p.y + 1, p.v === 'more' ? rx * 1.7 : rx, ry)),
});

Object.assign(PROPS, {
  roofgap: { draw: roofgap },
  roofpatch: { draw: roofpatch },
  roofsmoke: { draw: roofsmoke },
  tollroof: { draw: tollroof },
  litpane: { draw: litpane },
  eavemeat: { draw: eavemeat },
  fishrack: cast(fishrack, 19, 3),
  logpile: cast(logpile, 20, 3),
  clampheap: cast(clampheap, 24, 4),
  cutstone: cast(cutstone, 22, 3),
  hideframe: cast(hideframe, 15, 3),
  handcart: cast(handcart, 24, 4),
  sheeppen: cast(sheeppen, 16, 3),
  waypost: cast(waypost, 5, 2),
  stall: cast(stall, 32, 4),
  goods: { draw: goods },
});

// Referenced so bundlers keep the registration above when this file is imported for its effect.
export const STEADS_READY = PW > 0;
