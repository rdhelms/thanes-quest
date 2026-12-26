// What the summer and the autumn bring to the places in the valley: hens in the square, barley in the
// field and then stubble with geese on it, doors standing open, and what is left of a man of snow.
// Fetched with the words of those seasons (src/game/spring.ts); importing it registers the drawings
// alongside the rest of the library.
//
// y is always the foot line: where the thing meets the ground.

import { R } from './palette';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import { clamp, fbm, hash2, vnoise } from './noise';
import type { PropDef } from './types';

type P = PropDef;

/** A bird on the ground, `s` half its length, facing `dir`: a hen, or a goose with its neck up. */
function fowl(sc: Scene, x: number, y: number, dir: number, ramp: number, goose: boolean, pecking: boolean): void {
  const L = goose ? 5 : 3;
  const h = goose ? 4 : 3;
  for (const lx of [-1, 1]) for (let k = 1; k <= 2; k++) sc.put(x + lx, y - k, R.gold, 0.5, y);
  for (let dy = -h; dy <= 0; dy++)
    for (let dx = -L; dx <= L; dx++) {
      const d = (dx / (L + 0.4)) ** 2 + ((dy + h / 2) / (h / 2 + 0.5)) ** 2;
      if (d < 1) sc.put(x + dx, y - 3 + dy, ramp, clamp(0.72 - 0.12 * dy * -1 + 0.06 * dx * dir + 0.2 * (hash2(x + dx, y + dy, 5) - 0.5) + (dy < -1 ? 0.25 : 0)), y);
    }
  // The tail, up at the back; then a neck and a head.
  for (let k = 0; k < 2; k++) sc.put(x - dir * (L + k), y - 5 - k - (goose ? 0 : 1), ramp, 0.42, y);
  const neck = goose ? 6 : 2;
  for (let k = 0; k <= neck; k++) sc.put(x + dir * (L + (pecking ? k * 0.7 : 0)), y - 5 - (pecking ? -k * 0.7 : k), ramp, 0.86, y);
  const hx = x + dir * (L + (pecking ? neck * 0.7 + 1 : 1));
  const hy = y - 5 - (pecking ? -neck * 0.7 : neck);
  sc.put(hx - dir, hy - 1, goose ? ramp : R.red, 0.8, y);
  sc.put(hx, hy, R.gold, 0.7, y);
}

/** `n` hens about a yard `w` wide; with v 'geese', geese. */
function fowls(sc: Scene, p: P): void {
  const n = p.n ?? 3;
  const goose = p.v === 'geese';
  for (let k = 0; k < n; k++) {
    const x = Math.round(p.x + ((k + 0.2 + 0.6 * hash2(k, 1, p.seed ?? 1)) / n) * (p.w ?? 40));
    const y = Math.round(p.y + (hash2(k, 2, p.seed ?? 1) - 0.5) * (p.h ?? 10));
    const ramp = goose ? R.grey : [R.white, R.stoneW, R.chestnut][k % 3];
    sc.shadowEllipse(x + 2, y, goose ? 6 : 4, 1.5);
    fowl(sc, x, y, hash2(k, 3, p.seed ?? 1) > 0.5 ? 1 : -1, ramp, goose, hash2(k, 4, p.seed ?? 1) > 0.55);
  }
}

/** What is left of a man of snow: his two eyes, and the wool that was at his neck. */
function remains(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const [sx, s] of [[x - 4, 0.45], [x + 1, 0.3]]) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) sc.put(sx + dx, y - 3 + dy, R.rock, s + (dy ? 0 : 0.25), y);
  for (let k = 0; k < 12; k++) sc.put(x + 6 + k, y - 1 + Math.round(Math.sin(k * 0.9)), R[p.ramp ?? 'purple'], 0.62 - 0.02 * k, y);
  line(sc, x - 12, y + 1, x - 4, y + 2, R.wood, 0.34, y, 1.2);
}

/**
 * A field of barley standing to the thigh, `w` wide and `h` deep, leaning with the wind; with v
 * 'stubble', the same field cut. Each row stands at its own depth, so that whoever walks in it is in it.
 */
function barley(sc: Scene, p: P): void {
  const w = p.w ?? 100;
  const h = p.h ?? 20;
  const cut = p.v === 'stubble';
  for (let y = p.y - h; y <= p.y; y += 2)
    for (let x = p.x; x < p.x + w; x++) {
      // A ragged edge, where the seed was thrown.
      const edge = Math.min(x - p.x, p.x + w - x) / 7;
      if (edge < fbm(y * 0.3, x * 0.2, 7, 2)) continue;
      if (cut) {
        if ((x + (y >> 1)) % 3 === 0) for (let k = 0; k < 2; k++) sc.put(x, y - k, R.thatch, 0.7 + 0.25 * hash2(x, y, 8), y);
        else sc.put(x, y, R.stoneW, 0.55 + 0.12 * hash2(x, y, 9), 0);
        continue;
      }
      const gust = vnoise(x * 0.035 + y * 0.02, y * 0.07, 11);
      const tall = 11 + Math.round(2 * hash2(x, y, 10));
      const lean = Math.round(3 * gust);
      if (hash2(x, y, 12) < 0.25) continue;
      for (let k = 0; k < tall; k++) {
        const ear = k > tall - 5;
        sc.put(x + Math.round((lean * k) / tall), y - k, ear ? R.gold : R.green, ear ? 0.5 + 0.3 * gust + 0.12 * hash2(x, k, 13) : 0.5 + 0.035 * k, y);
      }
    }
}

/**
 * A house in the warm of the year, laid over the `hall` of the same x, y and w: its door open, and v
 * 'summer' grass on the thatch and martins' nests under the eaves; v 'autumn' onions hung by the
 * door, and with `lit` a patch of new thatch at one end.
 */
function house(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 96;
  const dx0 = x + Math.round(w * 0.42);
  const wt = y - 40;
  const ry = wt - Math.min(50, Math.round(w * 0.45));
  if (p.v === 'autumn') {
    // Two strings of onions.
    for (const sx of [dx0 - 6, dx0 + 21]) for (let k = 0; k < 5; k++) for (let j = 0; j < 9; j++) sc.put(sx + (j % 3) - 1 + (k & 1), y - 31 + k * 3 + ((j / 3) | 0), R.gold, j === 0 ? 0.9 : 0.5 - 0.05 * (j % 3), y);
    if (p.lit)
      for (let py = ry + 2; py < wt + 2; py++)
        for (let px = x + w * 0.62; px < x + w + 10; px++) {
          const i = py * PW + Math.floor(px);
          if (py < 0 || px >= PW || sc.pri[i] !== y || (sc.ramp[i] !== R.thatch && sc.ramp[i] !== R.snow)) continue;
          sc.put(px, py, R.thatch, 0.82 + 0.18 * vnoise(Math.floor(px) * 0.8, py * 0.12, 22), y);
        }
    return;
  }
  // The door, swung in: the dark of the room, with the fire's light on the floor of it.
  for (let py = y - 32; py < y - 2; py++)
    for (let px = dx0; px < dx0 + 16; px++) {
      if (px >= dx0 + 13) sc.put(px, py, R.wood, 0.2 + 0.05 * (py % 9 === 0 ? 0 : 1), y);
      else if (py > y - 8) sc.put(px, py, R.wood, 0.3 + 0.25 * clamp((py - y + 8) / 6), y);
      else sc.put(px, py, R.wood, 0.05 + 0.08 * clamp((py - y + 26) / 20), y);
    }
  // Grass, where a seed has found the thatch.
  for (let py = Math.max(0, ry); py < wt + 2; py++)
    for (let px = Math.max(0, x - 9); px < Math.min(PW, x + w + 9); px++) {
      const i = py * PW + px;
      if (sc.pri[i] !== y || (sc.ramp[i] !== R.thatch && sc.ramp[i] !== R.snow)) continue;
      const g = fbm(px * 0.07, py * 0.11, 31, 3) + (0.12 * (py - ry)) / (wt - ry);
      if (g > 0.62) sc.put(px, py, R.green, 0.45 + 0.5 * hash2(px, py, 32), y);
    }
  // Nests, daubed under the eaves in a row, and one of those who built them going home.
  for (let k = 0; k < 3; k++) {
    const nx = x + Math.round(w * (0.12 + 0.09 * k));
    for (let dy = 0; dy < 4; dy++) for (let dx = -3 + dy; dx <= 3 - dy; dx++) sc.put(nx + dx, wt + 4 + dy, R.earth, 0.75 - 0.1 * dy, y);
    sc.put(nx, wt + 4, R.ink, 0, y);
  }
  const bx = x + Math.round(w * 0.06);
  for (const [dx, dy] of [[-3, -1], [-2, 0], [-1, 0], [0, 1], [1, 0], [2, 0], [3, -1]]) sc.put(bx + dx, wt + 14 + dy, R.ink, 0.1, y);
}

/** A hut the height of a child, of sticks, with a roof to it; or v 'stack', a stack of split wood somebody is counting. */
function sticks(sc: Scene, p: P): void {
  const { x, y } = p;
  if (p.v === 'stack') {
    for (let r = 0; r < 3; r++)
      for (let k = 0; k < 4 - r; k++)
        for (let dy = 0; dy < 4; dy++)
          for (let dx = 0; dx < 5; dx++) sc.put(x - 11 + r * 3 + k * 6 + dx, y - 1 - r * 4 - dy, R.wood, dx % 4 && dy % 3 ? 0.85 : 0.35, y);
  } else {
    for (let k = 0; k < 7; k++) line(sc, x - 10 + k * 3.4, y, x - 1 + (k - 3) * 0.7, y - 17, R.wood, 0.32 + 0.12 * (k % 3), y, 1.4);
    // The roof: bracken, laid on thick.
    for (let j = 0; j < 9; j++) for (let dx = -j - 3; dx <= j + 3; dx++) sc.put(x - 1 + dx, y - 21 + j, R.thatch, j === 8 || Math.abs(dx) === j + 3 ? 0.15 : 0.45 + 0.45 * hash2(x + dx, j, 42), y);
  }
  sc.blockRect(x - 9, y - 3, x + 9, y + 1);
}

/** What has to be got under cover before the snow: sacks, and a basket of roots. */
function harvest(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const [ox, oy] of [[0, 0], [9, 1], [5, -3]])
    for (let dy = -9; dy <= 0; dy++)
      for (let dx = -5; dx <= 5; dx++) {
        if ((dx / 5.4) ** 2 + ((dy + 4) / 5) ** 2 > 1) continue;
        sc.put(x + ox + dx, y + oy + dy, R.cream, 0.55 - 0.05 * dx + (dy < -7 ? -0.35 : 0), y + oy);
      }
  for (let dy = 0; dy < 6; dy++) for (let dx = -6 + (dy >> 1); dx <= 6 - (dy >> 1); dx++) sc.put(x + 23 + dx, y + 1 - 5 + dy, R.leather, (dx + dy) & 1 ? 0.8 : 0.55, y + 1);
  for (let k = 0; k < 9; k++) sc.put(x + 18 + k + (k & 1), y - 5 - (k % 3), k % 2 ? R.red : R.gold, 0.7, y + 1);
  sc.blockRect(x - 5, y - 3, x + 29, y + 1);
}

/** On a river, wherever there is water: v 'low' stones standing out of it, v 'leaves' leaves going down on it. */
function onriver(sc: Scene, p: P): void {
  const h = p.h ?? 24;
  const wet = (x: number, y: number): boolean => x >= 0 && x < PW && y >= 0 && y < PH && !sc.pri[y * PW + x] && [R.water, R.ice].includes(sc.ramp[y * PW + x]);
  for (let gy = p.y - h / 2; gy < p.y + h / 2; gy += 5)
    for (let gx = 0; gx < PW; gx += 11) {
      const [x, y] = [Math.floor(gx + 11 * hash2(gx, gy, 51)), Math.floor(gy + 5 * hash2(gx, gy, 52))];
      if (p.v === 'leaves') {
        if (wet(x, y)) sc.put(x, y, R.gold, 0.4 + 0.5 * hash2(x, y, 53), 1);
        if (wet(x + 1, y) && hash2(x, y, 54) > 0.4) sc.put(x + 1, y, R.gold, 0.5, 1);
        continue;
      }
      if (hash2(gx, gy, 55) > 0.42) continue;
      const r = 2 + 2.4 * hash2(gx, gy, 56);
      for (let dy = Math.ceil(-r * 0.6); dy <= r * 0.4; dy++)
        for (let dx = Math.ceil(-r); dx <= r; dx++) if ((dx / r) ** 2 + (dy / (r * 0.6)) ** 2 <= 1 && wet(x + dx, y + dy)) sc.put(x + dx, y + dy, R.rock, clamp(0.62 - 0.1 * dy - 0.04 * dx), 1);
    }
}

Object.assign(PROPS, {
  fowls: { draw: fowls },
  remains: { draw: remains },
  barley: { draw: barley },
  house: { draw: house },
  sticks: { draw: sticks, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + 4, p.y, 14, 2.5) },
  harvest: { draw: harvest, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + 14, p.y + 1, 20, 2.5) },
  onriver: { draw: onriver },
});
