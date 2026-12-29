// What the inside of a fort in the far country is made of (forts.ts puts it together): the gate seen
// from within, the stair in the tower, the door with the iron on it, the box behind that door, the hole
// in the wall, and the top of the tower with the country all round it. For anything against the back
// wall, y is the floor line.

import { LAYERS } from './layers';
import { clamp, fbm, hash2, vnoise } from './noise';
import { isRamp, R } from './palette';
import { PROPS } from './props';
import { line, PH, PW, type Scene } from './scene';
import { eachOn } from './underart';
import type { LayerDef, PropDef } from './types';

type P = PropDef;

/** The gate from inside: an arch, the one leaf still on it standing open, and the yard. `n` 1: by night. */
function fortgate(sc: Scene, p: P): void {
  const { x, y } = p;
  const night = p.n === 1;
  const [hw, h, spring] = [17, 54, 36];
  for (let up = 0; up < h + 6; up++) {
    const half = up < spring ? hw : hw * Math.sqrt(Math.max(0, 1 - ((up - spring) / (h - spring)) ** 2));
    const ring = up < spring ? hw + 6 : (hw + 6) * Math.sqrt(Math.max(0, 1 - ((up - spring) / (h + 6 - spring)) ** 2));
    for (let dx = -Math.ceil(ring); dx <= ring; dx++) {
      const py = y - 1 - up;
      if (Math.abs(dx) > half) {
        const joint = up < spring ? up % 10 === 0 : Math.floor(Math.atan2(up - spring, dx) * 5.2) !== Math.floor(Math.atan2(up - spring, dx - 1) * 5.2);
        sc.put(x + dx, py, R.stone, joint ? 0.16 : (dx < 0 ? 0.78 : 0.6) + 0.1 * (hash2(dx >> 1, up >> 1, 611) - 0.5), y);
      } else if (up < 15 + 2 * vnoise(dx * 0.2, 1, 612)) sc.put(x + dx, py, R.snow, night ? 0.36 + 0.06 * hash2(dx, up, 613) : 0.86 + 0.1 * hash2(dx >> 1, up, 613), y);
      else {
        // The far side of the yard, and the sky.
        const hill = 24 + 5 * vnoise(dx * 0.12 + 3, 4, 614);
        if (up < hill) sc.put(x + dx, py, R.rock, night ? 0.12 : 0.62 + 0.06 * vnoise(dx * 0.5, up * 0.4, 615), y);
        else sc.put(x + dx, py, night ? R.water : R.sky, night ? 0.14 : 0.72 + 0.006 * (h - up), y);
        if (night && up > hill + 2 && hash2(dx, up, 616) > 0.975) sc.put(x + dx, py, R.white, 0.9, y);
      }
    }
  }
  // The leaf that still hangs, folded back against the wall.
  for (let k = 0; k < 15; k++)
    for (let up = 1; up < 44 - k * 0.5; up++) {
      const iron = up === 9 || up === 10 || up === 32 || up === 33;
      sc.put(x + hw + 2 + k, y - 1 - up + k * 0.45, iron ? R.metal : R.wood, iron ? 0.46 : k % 5 === 0 ? 0.16 : 0.52 - 0.012 * k + 0.08 * (hash2(k, up >> 3, 617) - 0.5), y + 1);
    }
  // Snow that has come in, and been trodden.
  for (let py = y; py < y + 12; py++) {
    const w = 20 - (py - y) * 0.9 + 5 * vnoise(py * 0.5, 2, 618);
    for (let px = Math.ceil(x - w); px <= x + w; px++) if (hash2(px, py, 619) > 0.12 + (py - y) * 0.05) sc.put(px, py, R.snow, (night ? 0.34 : 0.74) + 0.14 * hash2(px >> 1, py, 620), 1);
  }
}

/**
 * The way through an end wall of dressed stone, under a flat arch. `v`: 'stair', the inside of the
 * tower, with a stair going up round it; 'hall', somebody's fire on the far side; 'iron', a door in it,
 * shut, with more iron on it than wood; and otherwise only a passage. (The ground it opens is as
 * `endway`'s is: see `throughWall` in underart.ts.)
 */
function endarch(sc: Scene, p: P): void {
  const s = (p.lit ?? 1) < 0 ? -1 : 1;
  const [from, to] = [0.2, 0.62];
  const iron = p.v === 'iron';
  eachOn(p, (x, y, { t, foot }) => {
    if (t < from || t > to) return;
    const wall = foot - (21 - t * 30);
    const u = (t - from) / (to - from);
    // It is lower at its two sides than in the middle.
    const h = wall * (0.57 - 0.16 * Math.abs(u - 0.5) ** 2.4 * 4);
    const up = foot - y;
    if (up > h || up < 0) return;
    if (t < from + 0.055 || t > to - 0.055 || up > h - 6) {
      const joint = up > h - 6 ? Math.floor(u * 9) !== Math.floor((u - 0.03) * 9) : Math.floor(up) % 10 === 0;
      return sc.put(x, y, R.stone, joint ? 0.14 : (up > h - 6 ? 0.76 : t < 0.4 ? 0.58 : 0.72) * (s < 0 ? 0.9 : 1), foot);
    }
    const w = (u - 0.13) / 0.74;
    if (iron) {
      const v = up / h;
      const band = [0.14, 0.48, 0.8].some((b) => Math.abs(v - b) < 0.045);
      if (Math.abs(w - 0.8) < 0.13 && Math.abs(v - 0.34) < 0.07) return sc.put(x, y, R.metal, Math.abs(w - 0.8) < 0.05 && v < 0.35 ? 0 : 0.78, foot);
      return band ? sc.put(x, y, R.metal, Math.floor(w * 12) % 3 === 1 ? 0.85 : 0.42, foot) : sc.put(x, y, R.wood, Math.floor(w * 14) % 3 === 0 ? 0.12 : 0.38 + 0.05 * hash2(Math.floor(w * 5), 1, 632), foot);
    }
    if (p.v === 'stair') {
      // Each step is higher than the last, and further round; and there is daylight at the top of it.
      const step = Math.floor(w * 5);
      const k = up - 6 - step * 8;
      const day = clamp((up - 20) / 46) * clamp(w * 1.3);
      return sc.put(x, y, R.stone, k > 0 ? 0.12 + 0.55 * day + 0.07 * hash2(Math.floor(w * 6 + (up >> 3) * 0.5), up >> 3, 631) : k > -3 ? 1 : 0.5 - 0.02 * step, 97);
    }
    const floor = up < 5 + 9 * t;
    const near = clamp(1 - Math.hypot((t - 0.44) / 0.2, (up - 20) / 30));
    const seam = Math.floor(up) % 8 === 0;
    if (p.v === 'hall') sc.put(x, y, R.stoneW, floor ? 0.62 : 0.4 + 0.4 * near - (seam ? 0.16 : 0), 97);
    else sc.put(x, y, R.stone, floor ? 0.46 : 0.18 + 0.1 * near - (seam ? 0.08 : 0), 97);
  });
  const [a, b] = [Math.min(p.x, p.x + s * 32), Math.max(p.x, p.x + s * 32)];
  if (iron) sc.blockRect(a, 104, b, 146);
  else sc.unblockRect(a, 113, b + 1, 142);
}

/** Three spears and a shield, stood in a rack against the wall. */
function spears(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const r of [16, 40]) for (let dx = -17; dx <= 17; dx++) for (let k = 0; k < 3; k++) sc.put(x + dx, y - r + k, R.wood, 0.62 - 0.18 * k, 96);
  for (const [dx, h] of [[-12, 62], [-1, 58], [11, 64]]) {
    line(sc, x + dx, y - 1, x + dx + 1, y - h, R.wood, 0.72, 96, 1.6);
    line(sc, x + dx + 1, y - h, x + dx + 1, y - h - 7, R.metal, 0.88, 96, 2.4);
  }
}

/** A box bound with iron, as long as a man's arm. `v: 'open'`: the lid back, and nothing in it. */
function ironbox(sc: Scene, p: P): void {
  const { x, y } = p;
  const open = p.v === 'open';
  const w = 17;
  for (let up = 0; up < 15; up++)
    for (let dx = -w; dx <= w; dx++) {
      const band = Math.abs(Math.abs(dx) - 9) < 2 || Math.abs(dx) > w - 2 || up === 0 || up === 14;
      sc.put(x + dx, y - up, band ? R.metal : R.wood, band ? 0.5 - 0.012 * dx + (up === 14 ? 0.16 : 0) : 0.42 - 0.008 * dx - (up % 5 === 0 ? 0.18 : 0), y);
    }
  // The lid, shut down or thrown back.
  for (let k = 0; k < (open ? 12 : 7); k++)
    for (let dx = -w + (open ? 0 : k * 0.4); dx <= w - (open ? 0 : k * 0.4); dx++) {
      const band = Math.abs(Math.abs(dx) - 9) < 2 || k === (open ? 11 : 6);
      sc.put(x + dx + (open ? 0 : k * 0.5), y - (open ? 18 : 15) - k, band ? R.metal : R.wood, (band ? 0.62 : 0.56) - 0.01 * dx - (open ? 0.18 : 0), y - (open ? 1 : 0));
    }
  if (open) for (let k = 0; k < 4; k++) for (let dx = -w + 2; dx <= w - 2; dx++) sc.put(x + dx, y - 14 - k, R.ink, 0.05, y - 1);
  else for (let k = 0; k < 7; k++) for (let dx = -3; dx <= 3; dx++) sc.put(x + dx, y - 9 - k, R.metal, Math.abs(dx) < 1 && k < 4 ? 0 : 0.86 - 0.04 * dx, y + 1);
  sc.shadowEllipse(x + 2, y + 1, w + 5, 4);
  sc.blockRect(x - w, y - 5, x + w + 1, y + 1);
}

/** Where the wall of the store has come down: daylight, a slope of stones and snow to climb by. `n` 1: by night. */
function wallgap(sc: Scene, p: P): void {
  const { x, y } = p;
  const night = p.n === 1;
  for (let py = y - 84; py < y; py++) {
    const up = y - py;
    const hw = 9 + 17 * clamp((up - 22) / 60) + 5 * (vnoise(py * 0.16, 7, 641) - 0.5);
    if (up < 24) continue;
    for (let px = Math.floor(x - hw - 3); px <= x + hw + 3; px++) {
      if (Math.abs(px - x) > hw) sc.put(px, py, R.stone, 0.2 + 0.3 * hash2(px >> 2, py >> 2, 642), 1);
      else sc.put(px, py, night ? R.water : R.sky, night ? 0.12 : 0.62 + 0.003 * up, 1);
      if (night && Math.abs(px - x) < hw && hash2(px, py, 643) > 0.982) sc.put(px, py, R.white, 0.9, 1);
    }
  }
  // What came down, heaped to the foot of the gap, with snow on the top of every stone.
  for (let k = 0; k < 46; k++) {
    const t = hash2(k, 1, 644);
    const by = y - 30 * (1 - t) + 10 * t;
    const bx = x + (hash2(k, 2, 644) - 0.5) * (20 + 58 * t);
    const r = 3 + 4 * hash2(k, 3, 644);
    for (let dy = -r; dy <= r * 0.5; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if ((dx / r) ** 2 + (dy / r) ** 2 > 1) continue;
        const cap = dy < -r * 0.35;
        sc.put(bx + dx, by + dy, cap ? R.snow : R.stone, cap ? (night ? 0.42 : 0.9) : 0.5 - 0.1 * (dx / r) - 0.16 * (dy / r), Math.max(1, Math.round(Math.min(by + 3, y + 8))));
      }
  }
  sc.blockRect(x - 34, y - 4, x + 34, y + 9);
}

/** Furs on straw, for whoever has the run of the place. */
function furbed(sc: Scene, p: P): void {
  const { x, y } = p;
  const ramp = p.ramp && isRamp(p.ramp) ? R[p.ramp] : R.fur;
  for (let py = y - 15; py <= y; py++)
    for (let px = x - 25; px <= x + 25; px++) {
      const k = y - py;
      const post = Math.abs(px - x) > 22;
      if (post) sc.put(px, py, R.wood, 0.56 - 0.014 * k - (px > x ? 0.16 : 0), y);
      else if (k < 6) sc.put(px, py, R.wood, k === 5 ? 0.66 : 0.34, y);
      else if (k < 8) sc.put(px, py, R.thatch, 0.5 + 0.3 * hash2(px, k, 651), y);
      else {
        const pillow = px < x - 12;
        const rough = 0.14 * (hash2(px, py, 652) - 0.5);
        sc.put(px, py, pillow ? R.cream : ramp, (pillow ? 0.62 : 0.5) + 0.03 * (k - 11) + rough + 0.08 * Math.sin(px * 0.3), y);
      }
    }
  sc.shadowEllipse(x, y + 1, 28, 4);
  sc.blockRect(x - 25, y - 7, x + 26, y + 1);
}

/** The top of the tower: the paving of it, and the wall round it with its teeth, over whatever is to be seen from there. */
function towertop(sc: Scene, l: LayerDef): void {
  const fl = typeof l.floor === 'number' ? l.floor : 116;
  const seed = typeof l.seed === 'number' ? l.seed : 1;
  // A lookout is boards underfoot, and a fence of split logs round them.
  const logs = l.wall === 'log';
  if (logs) for (let py = fl; py < PH; py++) for (let px = 0; px < PW; px++) {
    const t = (py - fl) / (PH - fl);
    const lx = (px - 160) / (9 + 9 * t) + 60;
    const b = Math.floor(lx);
    sc.put(px, py, R.wood, lx - b < 0.09 ? 0.12 : 0.44 + 0.16 * (hash2(b, 4, seed) - 0.5) + (fbm(px * 0.35, py * 0.05 + b * 7, seed, 2) - 0.5) * 0.24, 0);
  }
  else LAYERS.flagstones(sc, { t: 'flagstones', floor: fl }, { kind: 'outdoor' } as never);
  // (Out of doors it is the grey of the walls outside, and has the day on it.)
  for (let i = fl * PW; i < PH * PW; i++) if (sc.ramp[i] === R.stone) (sc.ramp[i] = R.rock), (sc.shade[i] = sc.shade[i] * 0.95 + 0.02);
  for (let px = 0; px < PW; px++)
    for (let py = fl - 34; py < PH; py++) {
      const u = (px - 160) / 176;
      const bend = 13 * u * u;
      const foot = fl + bend;
      const tooth = Math.floor((Math.asin(clamp(u, -1, 1)) + 3) * 6.6);
      const high = tooth % 2 === 0;
      const lost = hash2(tooth, 3, seed) > 0.72;
      if (logs) {
        const post = ((px % 46) + 46) % 46;
        const up = foot - py;
        const [a, b] = [up - 7, up - 20];
        if (up <= 0) continue;
        if (post < 7 && up < 33 - Math.abs(post - 3) * 1.4) sc.put(px, py, up > 28 && post < 4 ? R.snow : R.wood, up > 28 && post < 4 ? 0.95 : 0.6 - 0.06 * post, 0);
        else if ((a >= 0 && a < 8) || (b >= 0 && b < 7)) sc.put(px, py, (a === 7 || b === 6) || (a > 6 && a < 8) || (b > 5 && b < 7) ? R.snow : R.wood, (a > 6 || (b > 5 && b < 7)) && !(a >= 8 && b < 5) ? 0.92 : 0.42 - 0.02 * (a < 8 ? 8 - a : 7 - b) + (fbm(px * 0.08, py * 0.8, seed, 2) - 0.5) * 0.2, 0);
        continue;
      }
      const top = foot - (high && !lost ? 30 : 17) - (lost ? 5 * vnoise(px * 0.3, 2, seed) : 0);
      if (py < top || py >= foot) continue;
      const cap = py - top < 3 && py >= top;
      const row = Math.floor((py - top) / 7);
      const seam = Math.floor(py - top) % 7 === 6 || Math.floor(px + (row & 1 ? 6 : 0)) % 13 === 0;
      if (cap) sc.put(px, py, R.snow, 0.9 + 0.08 * hash2(px >> 1, py, seed), 0);
      else sc.put(px, py, R.rock, (seam ? 0.2 : 0.5 + 0.14 * (hash2(Math.floor((px + (row & 1 ? 6 : 0)) / 13), row, seed) - 0.5)) - 0.1 * Math.abs(u) + (fbm(px * 0.2, py * 0.2, seed, 2) - 0.5) * 0.16, 0);
    }
  // Snow drifted in the lee of it, and lying in patches on the floor.
  for (let py = fl; py < PH; py++)
    for (let px = 0; px < PW; px++) {
      const n = fbm(px * 0.028, py * 0.075, seed + 5, 3);
      const foot = fl + 13 * ((px - 160) / 176) ** 2;
      if (py < foot) continue;
      const lee = clamp(1 - (py - foot) / 9);
      if (n + lee * 0.3 > 0.63) sc.put(px, py, R.snow, 0.78 + 0.18 * fbm(px * 0.1, py * 0.2, seed + 6, 2) - (n + lee * 0.3 < 0.66 ? 0.14 : 0), 0);
    }
}

/** The way down from the top of a tower: a square hole with the head of a ladder in it. */
function towerhole(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 7; py <= y + 7; py++)
    for (let px = x - 17; px <= x + 17; px++) {
      const sx = px - (py - y) * 0.3 - x;
      if (Math.abs(sx) > 15) continue;
      const rim = Math.abs(sx) > 13 || py < y - 5 || py > y + 5;
      sc.put(px, py, rim ? R.rock : R.ink, rim ? (py > y + 5 ? 0.76 : 0.42) : 0.02, 1);
    }
  for (const dx of [-5, 5]) line(sc, x + dx, y + 5, x + dx - 1, y - 21, R.wood, dx < 0 ? 0.74 : 0.5, y + 2, 2);
  for (const up of [-2, 5, 12, 18]) line(sc, x - 5, y - up, x + 5, y - up, R.wood, 0.66, y + 2, 1.4);
}

/** A flag of whoever has the place, on a pole at the edge of the tower. `ramp` its colour. */
function towerflag(sc: Scene, p: P): void {
  const { x, y } = p;
  const ramp = p.ramp && isRamp(p.ramp) ? R[p.ramp] : R.red;
  line(sc, x, y, x, y - 76, R.wood, 0.62, y, 2);
  // (`v`: one that has flown there since the garrison put it up, or a pole that something has had the flag off.)
  if (p.v === 'beasts') return;
  const worn = p.v === 'dead';
  for (let k = 0; k < 34; k++)
    for (let d = 0; d < 20 - (k > 24 ? (k - 24) * 0.9 : 0); d++) {
      const py = y - 74 + d + Math.sin(k * 0.32) * 2.4;
      if (worn && hash2(k >> 1, d, 641) < (k - 8) / 20) continue;
      const sun = !worn && ramp !== R.red && Math.hypot(k - 14, d - 9) < 5;
      sc.put(x + 2 + k, py, sun ? R.gold : worn ? R.blue : ramp, (sun ? 0.8 : 0.46) + 0.2 * Math.sin(k * 0.32 + 1.1), y);
    }
}

/** A plank on the wall with four pegs in it, and a tag on as many of them (`n`) as there are hands to hold the place. */
function fortboard(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let dy = 0; dy < 12; dy++) for (let dx = -15; dx <= 15; dx++) sc.put(x + dx, y + dy, R.wood, dy === 0 || dy === 11 ? 0.3 : 0.62 - 0.006 * dx, 96);
  for (let k = 0; k < 4; k++) {
    const px = x - 11 + k * 7;
    sc.put(px + 1, y + 2, R.metal, 0.9, 97);
    if (k < (p.n ?? 0)) for (let dy = 3; dy < 9; dy++) for (let dx = -1; dx < 4; dx++) sc.put(px + dx, y + dy, R.cream, dy === 5 || dy === 7 ? 0.1 : 0.85, 97);
  }
}

/** A big key on a nail, with the wood round it bitten. */
function nailkey(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let dy = -3; dy < 17; dy++) for (let dx = -5; dx <= 5; dx++) sc.put(x + dx, y + dy, R.wood, 0.42 + 0.14 * hash2(dx, dy >> 2, 651) - (Math.abs(dx) === 5 ? 0.2 : 0), 96);
  sc.put(x, y - 1, R.metal, 1, 97);
  for (let a = 0; a < 16; a++) sc.put(x + 2.6 * Math.cos(a * 0.4), y + 3 + 2.6 * Math.sin(a * 0.4), R.metal, 0.9, 97);
  for (let k = 5; k < 14; k++) sc.put(x, y + k, R.metal, 0.85, 97);
  for (const k of [10, 13]) for (let dx = 1; dx < 4; dx++) sc.put(x + dx, y + k, R.metal, 0.75, 97);
}

const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });
Object.assign(LAYERS, { towertop });
Object.assign(PROPS, {
  fortgate: draw(fortgate), fortboard: draw(fortboard), nailkey: draw(nailkey), endarch: draw(endarch), spears: draw(spears), ironbox: draw(ironbox), wallgap: draw(wallgap),
  furbed: draw(furbed), towerhole: draw(towerhole), towerflag: draw(towerflag),
});
