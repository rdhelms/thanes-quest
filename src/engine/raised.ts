// What is built in the country, drawn as far on as it is (raise.ts): a bridge, a mill, a beacon and a
// drove road, each half done and done, with the weather's work on it; what lies ready for them; and
// what Hollowmere has put up as the country fills. `n` is how many stages are finished, by halves.
// Importing this file registers them with the rest of the library.
//
// y is the foot line, but for the bridge, where it is the middle of the water.

import { hash2, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { line, type Scene } from './scene';
import { box } from './steads';
import type { PropDef } from './types';

type P = PropDef;

/** The face of a stone wall, laid in courses: `new_` for stone that has only just been cut. */
function laid(x: number, y: number, seed: number, new_ = false): number {
  const row = Math.floor(y / 5);
  const off = (row & 1) * 5 + Math.floor(hash2(row, 1, seed) * 3);
  const joint = ((y % 5) + 5) % 5 === 0 || (((x + off) % 10) + 10) % 10 === 0;
  return (joint ? 0.3 : 0.52 + 0.2 * (hash2(Math.floor((x + off) / 10), row, seed) - 0.5)) + (new_ ? 0.16 : 0);
}
function masonry(sc: Scene, x0: number, y0: number, x1: number, y1: number, b: number, seed = 5, new_ = true): void {
  for (let y = Math.round(y0); y <= y1; y++) for (let x = Math.round(x0); x <= x1; x++) sc.put(x, y, R.rock, laid(x, y, seed, new_) + (y === Math.round(y0) ? 0.16 : 0) - (x > x1 - 2 ? 0.12 : 0), b);
}

/** Over the river, from one bank to the other: x is the middle of the road, y of the water, h its length. */
function archbridge(sc: Scene, p: P): void {
  const { x, y } = p;
  const n = p.n ?? 0;
  const [y0, y1] = [Math.round(y - (p.h ?? 50) / 2), Math.round(y + (p.h ?? 50) / 2)];
  if (n < 4) {
    PROPS.bridge.draw(sc, { ...p, t: 'bridge' }, undefined as never);
    // (Half of its planks have gone into the frame.)
    if (n >= 2 && p.ways?.[2] === '0') for (let py = y0 + 5; py < y1 - 4; py++) for (let px = x + 2; px <= x + 12; px++) if ((py - y0) % 12 > 1) sc.put(px, py, R.water, 0.3 + 0.16 * vnoise(px * 0.2, py * 0.6, 5), y);
    // The new one goes up beside the planks, downstream of them.
    const [a, b] = [x + 20, x + 50];
    if (n >= 1) for (const [top, base] of [[y0 + 2, y - 7], [y + 9, y1 + 2]]) masonry(sc, a, top + (n < 1.5 ? 6 : 0), b, base, base);
    if (n >= 2)
      for (let k = 0; k <= 30; k++) {
        const py = y0 + 4 + ((y1 - y0 - 8) * k) / 30;
        const up = Math.round(Math.sin((k / 30) * Math.PI) * 13);
        if (n < 2.5 && k > 8 && k < 22) continue;
        for (const px of [a + 1, a + 10, a + 19, b - 1]) sc.put(px, py - up, R.wood, 0.7, y1), sc.put(px + 1, py - up, R.wood, 0.4, y1);
        if (k % 3 === 0) line(sc, a, py - up, b, py - up, R.wood, 0.56, y1, 1.4);
        // The stones climb from both ends over it.
        if (n >= 3 && (k < (n >= 3.5 ? 13 : 7) || k > (n >= 3.5 ? 17 : 23))) for (let dy = 0; dy < 3; dy++) for (let px = a; px <= b; px++) sc.put(px, py - up - dy, R.rock, laid(px, Math.round(py) * 2 + dy, 9, true), y1);
      }
    sc.blockRect(a - 2, y0 + 2, b + 2, y1 + 2);
    return;
  }
  const hw = 21;
  const deep = p.ways?.[1] === '1' ? 12 : p.ways?.[1] === '0' ? 5 : 8;
  // It narrows over the water, and its walls open like hands at each end.
  const half = (py: number): number => 17 + Math.round(5 * Math.min(1, Math.abs(py - y) / (y1 - y0) * 1.9) ** 3);
  // Its sides, seen past the walls, with the river coming out from under them.
  for (const side of [-1, 1])
    for (let py = y0 + 2; py <= y1; py++) {
      const edge = half(py);
      for (let k = 1; k <= deep - Math.abs(py - y) / 6; k++) {
        const under = Math.abs(py - y - 1) / (13 - k * 0.5);
        if (under < 0.86) sc.put(x + side * (edge + k), py, R.water, 0.1 + 0.03 * k, y);
        else sc.put(x + side * (edge + k), py, R.rock, under < 1.14 ? 0.74 : laid(x + side * (edge + k), py, 7, true) - 0.14 - (side > 0 ? 0.08 : 0), y);
      }
    }
  for (let py = y0 - 3; py <= y1 + 3; py++) {
    const edge = half(py);
    // Gravel, trodden pale down the middle, and lightest where it is highest.
    const high = 0.1 * Math.cos(Math.min(1, Math.abs(py - y) / (y1 - y0)) * Math.PI);
    for (let px = x - edge; px <= x + edge; px++) {
      const off = Math.abs(px - x);
      if (off > edge - 4) sc.put(px, py, R.rock, off === edge - 3 ? 0.3 : (off > edge - 2 ? 0.8 : 0.68) - (py % 5 === 0 ? 0.2 : 0) - (px > x ? 0.06 : 0) + 0.08 * hash2(px, py, 3), py);
      else sc.put(px, py, R.earth, 0.66 + high + 0.12 * (hash2(px, py, 12) - 0.5) + (off < 9 ? 0.07 : 0) - (hash2(px >> 1, py, 19) > 0.93 ? 0.16 : 0), 1);
    }
  }
  for (const px of [x - hw + 1, x + hw - 1]) for (const py of [y0 - 2, y1 + 3]) masonry(sc, px - 3, py - 6, px + 3, py, py, 6);
  // Walled to the height of a ewe's chin; or with a lamp over the middle of it.
  if (p.ways?.[3] === '1') for (let py = y0 - 2; py <= y1 + 3; py++) for (const side of [-1, 1]) for (let k = 0; k < 9; k++) sc.put(x + side * (half(py) - 1), py - k, R.rock, laid(py, k * 1.3, 31, true) + (k > 7 ? 0.2 : 0) - (side > 0 ? 0.1 : 0), py), sc.put(x + side * (half(py) - 2), py - k, R.rock, laid(py, k * 1.3, 31, true) + (k > 6 ? 0.24 : -0.08), py);
  if (p.ways?.[3] === '0') lamppost(sc, { ...p, x: x + half(y) - 2, y });
  sc.unblockRect(x - hw + 5, y0 - 6, x + hw - 4, y1 + 7);
  sc.blockRect(x - hw - 9, y0 - 3, x - hw + 5, y1 + 3);
  sc.blockRect(x + hw - 4, y0 - 3, x + hw + 10, y1 + 3);
  if (p.v !== 'down') return;
  // A tree across the arch, on the side the river comes from, and what it has caught.
  for (let k = 0; k < 26; k++) {
    const [px, py] = [x - 62 + hash2(k, 1, 33) * 44, y - 14 + hash2(k, 2, 33) * 26];
    line(sc, px, py, px + 6 + hash2(k, 3, 33) * 16, py + (hash2(k, 4, 33) - 0.5) * 14, k % 3 ? R.wood : R.pine, 0.24 + 0.3 * hash2(k, 5, 33), y + 14, 1.6);
  }
  line(sc, x - 74, y + 12, x - 18, y - 12, R.wood, 0.5, y + 15, 5);
}

/** The mill, by the river on its left: x is the middle of its front wall. */
function mill(sc: Scene, p: P): void {
  const { x, y } = p;
  const n = p.n ?? 0;
  const [x0, x1] = [x - 27, x + 29];
  // On a stone foot, it stands so much higher.
  const up = p.ways?.[0] === '1' ? 7 : 0;
  const wood = p.ways?.[1] === '0';
  if (n >= 1 && up) {
    masonry(sc, x0 - 3, y - up, x1 + 3, y, y, 12);
    for (let k = 0; k < 3; k++) for (let px = x - 5; px <= x + 13; px++) sc.put(px, y - up + 1 + k * 2, R.rock, 0.84 - 0.12 * k, y + 1);
    mill(sc, { ...p, y: y - up, ways: `0${p.ways!.slice(1)}` });
    return;
  }
  if (n < 1) {
    // Pegs and a string, and then a floor.
    if (n >= 0.5) for (let py = y - 9; py <= y; py++) for (let px = x0; px <= x1; px++) sc.put(px, py, R.earth, 0.42 + 0.16 * hash2(px >> 1, py, 14));
    for (const [px, py] of [[x0, y - 10], [x1, y - 10], [x0, y], [x1, y]]) line(sc, px, py, px, py - 8, R.wood, 0.7, y, 1.6);
    for (const py of [y - 15, y - 5]) for (let px = x0; px <= x1; px++) sc.put(px, py, R.cream, 0.8, y);
    return;
  }
  const high = n >= 2 ? 32 : n >= 1.5 ? 20 : 9;
  if (n < 1.5) for (let py = y - 9; py <= y; py++) for (let px = x0; px <= x1; px++) sc.put(px, py, R.rock, 0.5 + 0.12 * hash2(px >> 2, py >> 1, 14));
  for (let px = x0; px <= x1; px++) {
    const top = y - high - (n < 2 ? Math.round(3 * vnoise(px * 0.2, 1, 17)) : 0);
    for (let py = top; py < y; py++) {
      const door = Math.abs(px - x - 4) < 7 && py > y - 24;
      // (Split trunks, stood on end; or stone.)
      sc.put(px, py, door ? R.ink : wood ? R.wood : R.rock, door ? 0.1 : (wood ? 0.62 - 0.26 * (px % 5 === 0 ? 1 : 0) + 0.12 * hash2(px, py >> 3, 15) : laid(px, py, 11, true)) - (px > x1 - 5 ? 0.12 : 0), y);
    }
  }
  if (n >= 1.5) for (let k = -8; k <= 8; k++) for (let j = 0; j < 3; j++) sc.put(x + 4 + k, y - 24 - j, R.wood, 0.66 - 0.1 * j, y);
  // The roof: poles first, and then thatch, from one end.
  if (n >= 3)
    for (let k = 0; k < 24; k++) {
      const half = 34 - k * 0.5;
      for (let px = Math.round(x + 1 - half); px <= x + 1 + half; px++) {
        if (n < 4 && px > x - 4 && (px - x) % 11) continue;
        const thatch = n >= 4 || px <= x - 4;
        sc.put(px, y - high - k + 2, thatch ? R.thatch : R.wood, thatch ? 0.66 - 0.006 * (px - x) - 0.2 * hash2(px, k >> 2, 18) - (k < 2 ? 0.24 : 0) + (k > 21 ? 0.16 : 0) : 0.44, y);
      }
    }
  // Somebody's window, up in the loft.
  if (n >= 4 && p.ways?.[3] === '1') for (let dy = 0; dy < 8; dy++) for (let dx = -4; dx <= 4; dx++) sc.put(x + 4 + dx, y - high - 11 + dy, dy === 0 || dy === 7 || Math.abs(dx) === 4 || !dx ? R.wood : R.fire, dy === 0 || dy === 7 || Math.abs(dx) === 4 || !dx ? 0.3 : 0.62, y);
  if (n >= 2) wheel(sc, n < 3 ? x0 - 2 : x0 - 13, n < 3 ? y + 16 : y - 15, n >= 3 ? 20 : 15, n < 3, n < 2.5 || p.v === 'down', p.v === 'ice', n < 3 ? y + 18 : y + 2);
  if (n >= 3 && n < 4) for (const dx of [0, 17]) stone(sc, x + 40 + dx, y + 12);
  // Sacks by the door.
  if (n >= 4 && p.v !== 'ice') for (const [dx, dy] of [[15, 0], [22, 1], [18, -6]]) for (let py = 0; py < 9; py++) for (let px = -3; px <= 3; px++) if (Math.hypot(px / 3.8, (py - 4) / 5) < 1) sc.put(x + dx + px, y + dy - py, R.cream, 0.74 - 0.05 * px, y + 1);
  sc.blockRect(x0 - 2, y - 7, x1 + 2, y + 1);
}
/** A wheel, hung, or lying on its side in the grass. */
function wheel(sc: Scene, cx: number, cy: number, r: number, flat: boolean, short: boolean, ice: boolean, b: number): void {
  const sq = flat ? 0.34 : 1;
  for (let a = 0; a < 200; a++) {
    const t = (a / 200) * Math.PI * 2;
    if (short && t > 4 && t < 5) continue;
    for (const k of [r + 1, r, r - 1, r - 2, r - 6, r - 7]) sc.put(cx + Math.cos(t) * k, cy + Math.sin(t) * k * sq, R.wood, k < r - 4 ? 0.2 : 0.42 - 0.2 * Math.cos(t), b);
  }
  for (let k = 0; k < 12; k++) {
    const t = (k / 12) * Math.PI * 2 + 0.13;
    if (short && t > 3.9 && t < 5.1) continue;
    line(sc, cx + Math.cos(t) * (r - 5), cy + Math.sin(t) * (r - 5) * sq, cx + Math.cos(t) * (r + 3), cy + Math.sin(t) * (r + 3) * sq, R.wood, 0.5, b, 3.4);
    if (k % 2) line(sc, cx, cy, cx + Math.cos(t) * (r - 5), cy + Math.sin(t) * (r - 5) * sq, R.wood, 0.26, b, 2);
    if (ice) for (let j = 0; j < 7 + 5 * hash2(k, 2, 21); j++) sc.put(cx + Math.cos(t) * r, cy + Math.sin(t) * r + j, R.ice, 0.95 - 0.04 * j, b);
  }
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) sc.put(cx + dx, cy + dy * (flat ? 0.5 : 1), R.metal, 0.5 - 0.1 * dx, b);
}
/** A millstone, lying down. */
function stone(sc: Scene, x: number, y: number): void {
  for (let dy = -4; dy <= 5; dy++) for (let dx = -8; dx <= 8; dx++) {
    const top = (dx / 8) ** 2 + ((dy + 1) / 3.2) ** 2 < 1;
    if (top || ((dx / 8) ** 2 + ((dy - 2) / 3.2) ** 2 < 1)) sc.put(x + dx, y + dy, top && Math.hypot(dx, (dy + 1) * 2) < 2.4 ? R.ink : R.rock, top ? 0.8 - 0.04 * ((dx + 8) % 4) : 0.44, y + 5);
  }
  sc.blockEllipse(x, y + 1, 9, 3);
}

/** The old tower, mended from the top down to the stair, and an iron basket on it. */
function beacon(sc: Scene, p: P): void {
  const { x, y } = p;
  const n = p.n ?? 0;
  // (What was left of the top is taken down to where it is sound, and built up from there.)
  const [w, h] = [p.w ?? 46, n >= 1 ? 82 + (n >= 1.5 ? { 0: 6, 1: -12 }[p.ways?.[1] ?? ''] ?? 0 : 0) : p.h ?? 104];
  const hw = w / 2;
  PROPS.tower.draw(sc, { ...p, h, t: 'tower' }, undefined as never);
  const top = y - h - 3;
  // The top courses, level, in paler stone.
  if (n >= 1.5)
    for (let px = Math.floor(x - hw); px <= x + hw; px++) {
      const nx = (px - x) / hw;
      const from = n >= 2 ? top - (Math.floor((px - x + 200) / 6) % 2 ? 0 : 5) : top + 14;
      for (let py = from; py < y - h + 34; py++) if (py < y - h + 24 + 8 * vnoise(px * 0.2, 4, 23)) sc.put(px, py, R.rock, laid(px, py, 13, true) + 0.04 - 0.28 * nx - 0.08 * nx * nx, y);
    }
  // Scaffolding, while it is wanted.
  if (n >= 1 && n < 2) {
    for (const px of [x - hw - 5, x + hw + 5]) line(sc, px, y, px, y - h + 6, R.wood, 0.6, y + 1, 1.8);
    for (const py of [y - 30, y - 54, y - 78]) for (let px = x - hw - 8; px <= x + hw + 8; px++) sc.put(px, py, R.wood, 0.72, y + 1), sc.put(px, py + 1, R.wood, 0.36, y + 1);
    for (const [a, b] of [[y, y - 30], [y - 54, y - 30], [y - 54, y - 78]]) line(sc, x - hw - 5, a, x + hw + 5, b, R.wood, 0.5, y + 1, 1.3);
  }
  // Rungs, up the outside.
  if (n >= 2.5 && p.ways?.[2] === '1') for (let k = 4; k < (n < 3 ? h * 0.5 : h + 4); k += 5) for (let dx = -3; dx <= 3; dx++) sc.put(x + hw - 9 + dx, y - k, R.metal, 0.66 - (dx === 3 ? 0.3 : 0), y + 1), sc.put(x + hw - 9 + dx, y - k + 1, R.ink, 0.1, y + 1);
  // Light at the slits, once there is a stair for somebody to be on.
  if (n >= 3) for (const [sx, sy] of [[-9, 62], [-3, 46]]) for (let k = 0; k < 8; k++) for (const d of [0, 1]) sc.put(x + sx + d, y - sy + k, p.v === 'lit' ? R.fire : R.ink, p.v === 'lit' ? 0.5 : 0, y);
  if (n < 3) return;
  const down = p.v === 'down';
  const [bx, by] = n < 4 ? [x + hw + 14, y - 2] : down ? [x + hw + 5, top + 8] : [x, top - 5];
  if (n >= 4 && !down) for (const dx of [-9, 0, 9]) line(sc, x + dx, top, x + dx * 0.7, by, R.metal, 0.3, y, 1.4);
  for (let k = 0; k < 12; k++) {
    const half = 8 + k * 0.45;
    const tilt = down ? k * 0.5 : 0;
    for (let px = -Math.round(half); px <= half; px++) if (k % 5 === 0 || k === 11 || Math.abs(px) % 4 === 0) sc.put(bx + px + tilt, by - k, R.metal, k === 11 ? 0.62 : 0.34, y + 1);
      else if (p.v === 'lit' && k < 9) sc.put(bx + px, by - k, R.fire, 0.4 + 0.3 * hash2(px, k, 27), y);
      else if (n >= 4 && k < 8 && !down) sc.put(bx + px, by - k, R.wood, 0.3 + 0.3 * hash2(px >> 1, k, 28), y);
  }
  if (p.v === 'lit') sc.flames.push({ x: bx, y: by - 8, up: 2, size: 1.7 });
}

/** The walls of the drove road: the old one, with as much of it built up again as has been (n, from 0 to 1). */
function drystone(sc: Scene, p: P): void {
  const { x, y } = p;
  const [x1, y1] = [p.x1 ?? x + 40, p.y1 ?? y];
  PROPS.dyke.draw(sc, { ...p, t: 'dyke' }, undefined as never);
  const n = Math.ceil(Math.hypot(x1 - x, y1 - y));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    // Mended from the notch outwards.
    if (1 - t > (p.n ?? 0) || (p.v === 'down' && t > 0.4 && t < 0.62)) continue;
    const [fx, fy] = [Math.round(x + (x1 - x) * t), Math.round(y + (y1 - y) * t)];
    const top = (p.h ?? 13) + 3;
    for (let j = 0; j < top; j++) sc.put(fx, fy - j, R.rock, j > top - 3 ? 0.84 - 0.2 * (fx % 4 === 0 ? 1 : 0) : laid(fx, (fy - j) * 1.4, 19) + 0.12, fy);
    sc.blockRect(fx - 1, fy - 2, fx + 1, fy + 1);
  }
}

/** A pen of hurdles, and the gate to it. */
function hurdles(sc: Scene, p: P): void {
  const { x, y } = p;
  const panel = (x0: number, y0: number, x1: number, y1: number): void => {
    for (const d of [2, 6, 10]) line(sc, x0, y0 - d, x1, y1 - d, R.wood, 0.6 - 0.02 * d, Math.max(y0, y1), 1.2);
    for (const [a, b] of [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]]) line(sc, a, b, a, b - 13, R.wood, 0.44, Math.max(y0, y1), 1.6);
  };
  panel(x - 72, y - 2, x - 24, y - 2);
  panel(x - 80, y + 16, x - 72, y - 2);
  if ((p.n ?? 0) >= 3) panel(x - 80, y + 16, x - 46, y + 16), panel(x - 24, y - 2, x - 18, y + 8);
  sc.blockRect(x - 72, y - 4, x - 24, y - 1);
  if ((p.n ?? 0) >= 3) sc.blockRect(x - 80, y + 14, x - 46, y + 17);
}

/** What lies ready: stone, by the load, and trunks. */
function stonepile(sc: Scene, p: P): void {
  const n = Math.min(9, Math.ceil(p.n ?? 1));
  let k = 0;
  for (const [row, most] of [[0, 4], [1, 3], [2, 2]]) for (let i = 0; i < most && k < n; i++, k++) {
    const x0 = p.x - 24 + row * 6 + i * 12 + Math.floor(hash2(i, row, 41) * 3);
    box(sc, x0, p.y - 7 - row * 7, x0 + 10, p.y - 1 - row * 7, R.rock, 0.66 + 0.16 * (hash2(k, 3, 42) - 0.5), p.y);
  }
  sc.blockRect(p.x - 25, p.y - 4, p.x - 25 + Math.min(4, n) * 12, p.y + 1);
}
function trunks(sc: Scene, p: P): void {
  const n = Math.min(6, Math.ceil(p.n ?? 1));
  for (let k = 0; k < n; k++) {
    const row = k < 3 ? 0 : k < 5 ? 1 : 2;
    const [y, x0] = [p.y - 2 - (k < 3 ? k * 3 : k < 5 ? 5 + (k - 3) * 3 : 11), p.x - 26 + row * 2 + (k % 2) * 3];
    for (let px = x0; px < x0 + 50; px++) for (let d = -2; d <= 2; d++) sc.put(px, y + d, R.wood, 0.62 - 0.1 * d - 0.14 * hash2(px >> 2, y + d, 43), p.y);
    for (let d = -2; d <= 2; d++) for (let e = 0; e < 3; e++) if (Math.abs(d) + e < 4) sc.put(x0 + 50 + e, y + d, R.cream, d || e !== 1 ? 0.62 : 0.4, p.y);
  }
  sc.blockRect(p.x - 26, p.y - 6, p.x + 26, p.y + 1);
}

/** A box with a slot in the lid of it, on a post. */
function tollbox(sc: Scene, p: P): void {
  line(sc, p.x, p.y, p.x, p.y - 11, R.wood, 0.4, p.y, 2.6);
  box(sc, p.x - 6, p.y - 20, p.x + 6, p.y - 11, R.wood, 0.62, p.y);
  for (let k = -2; k <= 2; k++) sc.put(p.x + k, p.y - 18, R.ink, 0, p.y);
  sc.put(p.x, p.y - 14, R.metal, 0.9, p.y);
  sc.blockEllipse(p.x, p.y - 1, 5, 2);
}

/** A lamp on a post, in the square. */
function lamppost(sc: Scene, p: P): void {
  line(sc, p.x, p.y, p.x, p.y - 36, R.wood, 0.42, p.y, 2.2);
  line(sc, p.x, p.y - 35, p.x + 7, p.y - 35, R.wood, 0.5, p.y, 1.6);
  for (let py = -33; py <= -25; py++) for (let px = 4; px <= 10; px++) sc.put(p.x + px, p.y + py, py === -33 || py === -25 || px === 4 || px === 10 ? R.metal : R.fire, py === -33 || py === -25 ? 0.3 : px === 4 || px === 10 ? 0.4 : 0.76, p.y);
  sc.blockEllipse(p.x, p.y - 1, 3, 2);
}

/** A standing stone with a mark cut in it for each of something. */
function countstone(sc: Scene, p: P): void {
  for (let py = 0; py < 30; py++) {
    const half = 8 - (py > 22 ? (py - 22) * 0.7 : 0);
    for (let px = -Math.floor(half); px <= half; px++) sc.put(p.x + px, p.y - py, R.rock, 0.68 - 0.03 * px + 0.1 * (vnoise(px * 0.3, py * 0.3, 47) - 0.5), p.y);
  }
  for (let k = 0; k < Math.min(24, p.n ?? 0); k++) for (let j = 0; j < 3; j++) sc.put(p.x - 5 + (k % 6) * 2, p.y - 22 + Math.floor(k / 6) * 5 + j, R.ink, 0.1, p.y);
  sc.blockEllipse(p.x, p.y - 1, 10, 3);
}

/** A fire on a height a long way off: x where on the skyline, y the skyline. */
function farfire(sc: Scene, p: P): void {
  for (let py = -9; py <= 0; py++) for (let px = -1; px <= 1; px++) sc.put(p.x + px, p.y + py, R.rock, 0.16);
  for (let py = -14; py <= -9; py++) for (let px = -2; px <= 2; px++) if (Math.abs(px) + Math.abs(py + 11) < 4) sc.put(p.x + px, p.y + py, R.fire, 0.72 - 0.14 * (Math.abs(px) + Math.abs(py + 11)));
}

Object.assign(PROPS, {
  archbridge: { draw: archbridge }, mill: { draw: mill }, drystone: { draw: drystone }, hurdles: { draw: hurdles },
  beacon: { draw: beacon, shadow: PROPS.tower?.shadow },
  stonepile: { draw: stonepile }, trunks: { draw: trunks }, tollbox: { draw: tollbox }, lamppost: { draw: lamppost }, countstone: { draw: countstone }, farfire: { draw: farfire },
});
