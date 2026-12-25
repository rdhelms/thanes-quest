// The ways down into the vaults (see vaults.ts), as they stand out in the snow. Importing this file
// registers them alongside the rest of the library. What is under them is in under.ts and deep.ts.
//
// y is the foot of the thing.

import { R } from './palette';
import { PROPS } from './props';
import { Scene } from './scene';
import { fbm, hash2, vnoise } from './noise';
import type { PropDef } from './types';

type P = PropDef;

/** Boards nailed across a frame, as somebody does who means nobody to come through. */
export function boards(sc: Scene, x: number, top: number, hw: number, base: number): void {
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

/** A hole low in the snow at the foot of something, with the snow thrown out in front of it. */
function burrow(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 15; py < y + 5; py++)
    for (let px = x - 17; px <= x + 17; px++) {
      const d = Math.hypot((px - x) / 11, (py - y + 3) / 10);
      const lip = Math.hypot((px - x) / 16, (py - y + 2) / 15);
      // The dark, with a little of the stair-side of it catching the light; then what is left of a course of stones; then the bank.
      const stone = Math.floor((Math.atan2(y - py + 1, px - x) / Math.PI) * 6.5);
      if (py <= y && d < 0.86) sc.put(px, py, R.ink, py > y - 3 ? 0.1 : 0, y);
      else if (py <= y && d < 1.22 + 0.16 * hash2(stone, 3, 117)) sc.put(px, py, R.rock, 0.36 + 0.26 * hash2(stone, 1, 117) + 0.018 * (y - py) - (d < 0.98 ? 0.16 : 0), y);
      else if (lip < 1 && (py <= y || Math.abs(px - x) > 7)) sc.put(px, py, R.snow, 0.98 - 0.22 * lip + 0.05 * (hash2(px, py, 116) - 0.5) - (py > y ? 0.12 : 0), y);
    }
}

Object.assign(PROPS, {
  burrow: { draw: burrow },
  adit: { draw: adit, shadow: (sc: Scene, p: P) => sc.shadowEllipse(p.x + 6, p.y, (p.w ?? 70) / 2, 4) },
  hatch: { draw: hatch },
});
