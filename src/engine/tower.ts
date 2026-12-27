// What the builders of the towers had under them (see `undercroft` in src/game/data/vaults.ts):
// walls, water, lamps, ice and silver. Fetched and registered with the rest of what is under the
// ground (under.ts). For anything against the back wall, y is the floor line.

import { LAYERS } from './layers';
import { clamp, fbm, hash2, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import type { LayerDef, PropDef } from './types';

type P = PropDef;

/** Big squared stones, laid dry, and between them the ribs that carry the tower: each springs from the floor and goes over in a round arch. */
function ribbedWall(sc: Scene, fl: number, seed: number): void {
  const bw = 34;
  const bh = 16;
  const bay = 116;
  const shift = Math.floor(hash2(seed, 1, 211) * bw);
  for (let y = 0; y < fl; y++) {
    const r = Math.floor((y + 14) / bh);
    const ly = (y + 14) % bh;
    for (let x = 0; x < PW; x++) {
      const ox = x + shift + (r & 1 ? bw >> 1 : 0);
      const bx = Math.floor(ox / bw);
      const lx = ox % bw;
      let s = 0.47 + 0.2 * (hash2(bx + seed, r, 212) - 0.5) + (fbm(x * 0.11 + seed, y * 0.13, 213, 3) - 0.5) * 0.22;
      if (lx === 0 || ly === 0) s = 0.12;
      else if (lx === 1 || ly === 1) s += 0.1;
      else if (lx === bw - 1 || ly === bh - 1) s -= 0.1;
      // Wet has come up the foot of it, and down in streaks.
      const wet = clamp((y - fl + 16 + 10 * vnoise(x * 0.06, seed, 214)) / 16);
      const streak = vnoise(x * 0.12 + seed * 3, y * 0.012, 215);
      s -= 0.14 * wet + (streak > 0.66 ? (streak - 0.66) * 0.8 : 0);
      // The ribs: a bay is `bay` across, and over it the arch is a half circle.
      const at = ((x - 160 + bay * 4 + (bay >> 1)) % bay) - (bay >> 1);
      const rad = bay / 2 - 1;
      const spring = 58;
      const d = y < spring ? Math.hypot(at, (y - spring) * 1.02) : Math.abs(at);
      const in_ = d - (rad - 7);
      if (in_ >= 0 || y < spring - rad) {
        const joint = y < spring ? Math.floor(Math.atan2(spring - y, at) * 7) !== Math.floor(Math.atan2(spring - y, at - 0.8) * 7) : (y + 3) % 13 === 0;
        s = joint ? 0.2 : 0.6 + 0.12 * (1 - clamp(in_ / 7)) + (fbm(x * 0.2, y * 0.2, 216, 2) - 0.5) * 0.16;
        if (in_ < 1 && in_ >= 0) s = 0.76;
        if (in_ > 7 || y < spring - rad) s = 0.3 + 0.1 * (hash2(bx, r, 217) - 0.5);
      } else if (in_ > -3) s *= 0.62;
      sc.put(x, y, R.stone, s);
    }
  }
}

/** A round arch in the wall, and steps going down through it: what makes it plain that there is more below. */
function stairDown(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 13;
  const top = y - 44;
  for (let py = top - 5; py < y; py++)
    for (let px = x - hw - 5; px <= x + hw + 5; px++) {
      const arc = py < top + hw ? Math.hypot(px - x, py - (top + hw)) : Math.abs(px - x);
      if (arc > hw + 5) continue;
      if (arc > hw) {
        const joint = py < top + hw ? Math.floor(Math.atan2(top + hw - py, px - x) * 5) !== Math.floor(Math.atan2(top + hw - py, px - x - 0.9) * 5) : (py - top) % 9 === 0;
        sc.put(px, py, R.stone, joint ? 0.2 : 0.7 - 0.05 * (arc - hw) + 0.08 * (hash2(px >> 1, py >> 1, 221) - 0.5), y);
        continue;
      }
      // Each step lower than the last, and darker, going away and down to the right.
      const up = y - py;
      const step = Math.floor((px - x + hw) / 5);
      const tread = 15 - step * 3;
      if (up <= tread) sc.put(px, py, R.stone, up === tread ? 0.62 - 0.1 * step : 0.34 - 0.055 * step, y);
      else sc.put(px, py, R.ink, 0, y);
    }
}

/** A board in a slot in the wall, shod with iron, and the chain that lifts it. `v: 'up'`: lifted, and the cut below it open and wet. */
function sluice(sc: Scene, p: P): void {
  const { x, y } = p;
  const up = p.v === 'up';
  const hw = 10;
  for (let py = y - 34; py < y; py++)
    for (let px = x - hw - 4; px <= x + hw + 4; px++) {
      const ax = Math.abs(px - x);
      if (ax > hw) sc.put(px, py, R.stone, ax === hw + 1 ? 0.18 : 0.62, y);
      else if (py < y - 30) sc.put(px, py, R.stone, 0.66, y);
      else sc.put(px, py, R.ink, 0, y);
    }
  const foot = up ? y - 17 : y - 1;
  for (let py = foot - 15; py < foot; py++)
    for (let px = x - hw + 1; px < x + hw; px++) {
      if (py < y - 30) continue;
      const iron = py > foot - 4 || py === foot - 12;
      sc.put(px, py, iron ? R.metal : R.wood, iron ? 0.42 + 0.14 * ((px - x) & 1) : (px - x + hw) % 6 === 0 ? 0.16 : 0.42 + 0.08 * vnoise(px, py * 0.2, 222), y);
    }
  // The chain, over a peg and down beside the slot.
  for (let py = y - 40; py < y - 10; py++) if (py % 3) sc.put(x + hw + 7 + (py % 2), py, R.metal, 0.66, y);
  for (let px = x; px <= x + hw + 8; px++) if (px % 3) sc.put(px, y - 40, R.metal, 0.6, y);
  if (up) for (let py = y - 15; py < y; py++) for (let px = x - 6; px <= x + 6; px++) if (hash2(px, py >> 2, 223) > 0.45) sc.put(px, py, R.water, 0.4 + 0.3 * hash2(px, py, 224), y);
}

/** A stone lip high in the wall where water comes in off the hill. Winter: a tongue of ice hanging from it. `v: 'run'`: running; `v: 'dry'`: nothing. */
function spout(sc: Scene, p: P): void {
  const { x, y } = p;
  const top = y - 44;
  for (let py = top - 9; py < top + 2; py++) for (let px = x - 7; px <= x + 7; px++) sc.put(px, py, Math.abs(px - x) < 5 && py > top - 7 && py < top - 1 ? R.ink : R.stone, Math.abs(px - x) < 5 && py > top - 7 && py < top - 1 ? 0 : 0.7 - 0.03 * (py - top + 9), 0);
  if (p.v === 'dry') return;
  const run = p.v === 'run';
  const end = run ? y + 3 : y - 12;
  for (let py = top; py < end; py++) {
    const w = run ? 3 : 4.5 * (1 - (py - top) / (end - top)) + 0.6;
    for (let px = Math.ceil(x - w); px <= x + w; px++) sc.put(px, py, run ? R.water : R.ice, run ? 0.5 + 0.45 * hash2(px, py >> 2, 225) : 0.62 + 0.3 * (1 - Math.abs(px - x) / 5), 0);
  }
}

/** The tank with nothing in it: a wide sunk floor with a kerb, dark with wet. `v: 'run'`: a thread of water crossing it. */
function tank(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 94;
  for (let py = y; py < PH; py++) {
    const t = (py - y) / (PH - y);
    const [l, r] = [x - 6 - 4 * t, x + w + 6 + 4 * t];
    for (let px = Math.floor(l) - 2; px <= r + 2; px++) {
      const edge = Math.min(px - l, r - px);
      if (edge < 0) sc.put(px, py, R.stone, 0.66, 1);
      else if (edge < 5) sc.put(px, py, R.stone, 0.1 + 0.03 * edge, 1);
      else {
        let s = 0.2 + 0.1 * t + 0.1 * (fbm(px * 0.06, py * 0.16, 226, 3) - 0.5);
        if (Math.floor(px / 22) !== Math.floor((px - 1) / 22) || (py - y) % 17 === 0) s *= 0.6;
        const puddle = vnoise(px * 0.05, py * 0.13, 227) > 0.7;
        const thread = p.v === 'run' && Math.abs(py - (y + 12 + 5 * Math.sin(px * 0.07))) < 2.5;
        if (puddle || thread) sc.put(px, py, R.water, thread ? 0.4 + 0.4 * hash2(px >> 1, py, 228) : 0.24, 1);
        else sc.put(px, py, R.stone, s, 1);
      }
    }
  }
}

/** A round iron grate let into the floor. `v: 'choked'`: silted over; only the rim of it shows. */
function grate(sc: Scene, p: P): void {
  const { x, y } = p;
  for (let py = y - 6; py <= y + 6; py++)
    for (let px = x - 13; px <= x + 13; px++) {
      const d = Math.hypot((px - x) / 13, (py - y) / 6);
      if (d > 1) continue;
      const bar = (px - x + 14) % 4 === 0 || d > 0.86;
      if (p.v === 'choked') sc.put(px, py, d > 0.86 ? R.metal : R.earth, d > 0.86 ? 0.4 : 0.3 + 0.12 * hash2(px, py, 229), 1);
      else sc.put(px, py, bar ? R.metal : R.ink, bar ? 0.5 : 0, 1);
    }
}

/** A lamp burning in its niche (indoors have the niche: `lampniche`). */
function lampFlame(sc: Scene, p: P): void {
  const { x, y } = p;
  const ny = y - 40;
  sc.flames.push({ x: x + 4, y: ny + 4, size: 0.24, up: 2 });
  for (let py = ny + 1; py < ny + 5; py++) sc.put(x + 4, py, R.fire, 0.7, 0);
}

/** Where the side of the hill has fallen in: broken wall, a slope of snow, and grey light. `v: 'open'`: a way out through it. */
function breach(sc: Scene, p: P): void {
  const { x, y } = p;
  const open = p.v === 'open';
  for (let py = y - 64; py < y; py++) {
    const t = (y - py) / 64;
    const hw = 30 * (1 - t * t * 0.7) + 8 * (vnoise(py * 0.14, 3, 231) - 0.5);
    for (let px = Math.floor(x - hw - 4); px <= x + hw + 4; px++) {
      const d = hw - Math.abs(px - x);
      if (d < 0) {
        sc.put(px, py, R.rock, 0.24 + 0.3 * hash2(px >> 2, py >> 2, 232), 0);
        continue;
      }
      // With the thaw there is only the gap, and the hill outside, and the day.
      if (p.v === 'bare') {
        const turf = 0.3 + 0.06 * Math.sin(px * 0.21) + 0.05 * vnoise(px * 0.3, 9, 237);
        if (t > turf) sc.put(px, py, R.ice, 0.66 + 0.22 * t, 0);
        else sc.put(px, py, t > turf - 0.05 ? R.green : R.earth, 0.34 + 0.3 * hash2(px, py, 238), 0);
        continue;
      }
      // Snow packed into it from below, with the light coming through where it is thin.
      const drift = 0.62 + 0.1 * Math.sin(px * 0.13) - 0.12 * Math.abs(px - x) / 30;
      if (t > drift) sc.put(px, py, R.ice, 0.74 + 0.2 * (t - drift) - 0.08 * hash2(px, py, 233), 0);
      else sc.put(px, py, R.snow, 0.56 + 0.34 * t + 0.08 * (fbm(px * 0.1, py * 0.14, 234, 2) - 0.5), 0);
      if (open && Math.abs(px - x) < 10 - 3 * Math.max(0, (y - py - 26) / 8) && y - py < 36) sc.put(px, py, y - py > 9 ? R.ice : R.snow, y - py > 9 ? 0.92 : 0.8, 0);
    }
  }
  if (p.v === 'bare') return;
  // It has spilled out over the floor.
  for (let py = y; py < y + 13; py++) {
    const hw = 40 - 2.1 * (py - y) + 6 * vnoise(py * 0.4, 5, 235);
    for (let px = Math.floor(x - hw); px <= x + hw; px++) if (!open || Math.abs(px - x) > 9) sc.put(px, py, R.snow, 0.7 + 0.12 * hash2(px, py, 236), 1);
  }
}

/** What a bear lies on: a flattened heap of heather and pine, and hair. */
function bedding(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 60;
  for (let n = 0; n < 260; n++) {
    const a = hash2(n, 1, 237) * Math.PI * 2;
    const d = Math.sqrt(hash2(n, 2, 237));
    const [px, py] = [x + Math.cos(a) * d * (w / 2), y + Math.sin(a) * d * 7];
    line(sc, px, py, px + 5 * (hash2(n, 3, 237) - 0.5), py - 2 - 2 * hash2(n, 4, 237), n % 5 ? R.thatch : R.cream, 0.3 + 0.3 * hash2(n, 5, 237), 1);
  }
}

/** Ice from roof to floor, where water came down the wall and set, and something behind it. `v: 'gone'`: the alcove, open and wet. */
function iceFall(sc: Scene, p: P): void {
  const { x, y } = p;
  const hw = 22;
  const top = y - 52;
  for (let py = top; py < y; py++)
    for (let px = x - hw; px <= x + hw; px++) {
      const arc = py < top + hw ? Math.hypot(px - x, py - (top + hw)) : Math.abs(px - x);
      if (arc > hw) continue;
      sc.put(px, py, arc > hw - 3 ? R.stone : R.ink, arc > hw - 3 ? 0.62 : 0.05, 0);
      // A shelf at the back of it.
      if (arc <= hw - 3 && (py === y - 20 || py === y - 19)) sc.put(px, py, R.stone, 0.5, 0);
    }
  if (p.v === 'gone') return;
  for (let py = 6; py < y + 6; py++) {
    const hang = hw + 5 + 5 * (vnoise(py * 0.1, 7, 241) - 0.5) + (py > y - 6 ? (py - y + 6) * 0.9 : 0);
    for (let px = Math.floor(x - hang); px <= x + hang; px++) {
      const fold = Math.sin(px * 0.55 + 2.2 * vnoise(px * 0.2, py * 0.03, 242));
      let s = 0.52 + 0.2 * fold + 0.1 * vnoise(px * 0.1, py * 0.05, 243);
      if (fold > 0.94) s = 0.95;
      if (hash2(px, py, 244) > 0.992) s = 1;
      // What is behind it shows, dim: the shelf, and something on it.
      if (py > y - 34 && py < y - 14 && Math.abs(px - x) < 14) s -= py === y - 19 ? 0.24 : py > y - 28 && py < y - 19 && Math.abs(px - x) < 8 ? 0.2 : 0.06;
      sc.put(px, py, R.ice, s, py < y ? 0 : 1);
    }
  }
}

/** Bars of old silver on two sleepers of oak, black, with a bright edge where they have rubbed: `r` of them. */
function bars(sc: Scene, p: P): void {
  const { x, y } = p;
  for (const px of [x - 15, x + 10]) for (let k = 0; k < 6; k++) for (let py = y - 3; py < y; py++) sc.put(px + k, py, R.wood, 0.36 - 0.04 * k, y);
  for (let n = 0; n < (p.r ?? 1); n++) {
    const row = n < 2 ? 0 : 1;
    const bx = row ? x - 11 : x - 20 + n * 21;
    const by = y - 4 - row * 5;
    for (let py = by - 4; py <= by; py++)
      for (let px = bx + (by - py) / 2; px < bx + 19 + (by - py) / 2; px++) sc.put(Math.round(px), py, R.metal, py === by - 4 ? 0.86 : py === by ? 0.2 : 0.5 + 0.12 * vnoise(px * 0.3, py, 245), y);
  }
}

/** An oak box with iron straps. `v: 'open'`: the lid up, and the dark inside. */
function strongbox(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 28;
  const h = Math.round(w * 0.42);
  const x0 = Math.round(x - w / 2);
  const strap = (px: number): boolean => px - x0 < 2 || x0 + w - 1 - px < 2 || Math.abs(px - x) < 2;
  for (let py = y - h; py <= y; py++)
    for (let px = x0; px < x0 + w; px++) sc.put(px, py, strap(px) ? R.metal : R.wood, py === y ? 0.12 : (strap(px) ? 0.5 : 0.42) - 0.012 * (py - y + h) * 2 + 0.07 * hash2(px, py >> 1, 248), y);
  const open = p.v === 'open';
  const lid = Math.round(w * (open ? 0.34 : 0.2));
  for (let k = 1; k <= lid; k++) {
    const inset = open ? 0 : Math.round((k / lid) * 2);
    for (let px = x0 + inset; px < x0 + w - inset; px++) sc.put(px, y - h - k, open && k < 3 ? R.ink : strap(px) ? R.metal : R.wood, open ? (k < 3 ? 0.04 : 0.26) : 0.5 + (0.24 * k) / lid, y);
  }
  // The hasp.
  if (!open) for (let py = y - h - 1; py < y - h + 3; py++) sc.put(Math.round(x), py, R.gold, 0.62, y);
}

/** Bunks two high against the wall, boards and posts. `v: 'half'`: the end one broken up; `v: 'gone'`: all of them, and the marks on the wall. */
function bunks(sc: Scene, p: P): void {
  const { x, y } = p;
  const n = p.v === 'gone' ? 0 : p.v === 'half' ? 1 : 2;
  for (let b = 0; b < 2; b++) {
    const bx = x - 42 + b * 44;
    if (b >= n) {
      for (let py = y - 38; py < y; py += 1) if (hash2(py, b, 246) > 0.4) sc.put(bx, py, R.ink, 0, 0), sc.put(bx + 38, py, R.ink, 0, 0);
      continue;
    }
    for (const top of [y - 30, y - 11])
      for (let py = top; py < top + 5; py++) for (let px = bx; px < bx + 40; px++) sc.put(px, py, py < top + 2 ? R.thatch : R.wood, py < top + 2 ? 0.34 + 0.1 * hash2(px >> 1, py, 247) : 0.4 - 0.04 * (py - top), y);
    for (const px of [bx - 1, bx + 38]) for (let py = y - 40; py < y; py++) for (let k = 0; k < 3; k++) sc.put(px + k, py, R.wood, 0.5 - 0.1 * k, y);
  }
}

const num = (l: LayerDef, k: string, d: number): number => (typeof l[k] === 'number' ? (l[k] as number) : d);
const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });

Object.assign(LAYERS, {
  ribbedwall: (sc: Scene, l: LayerDef) => ribbedWall(sc, num(l, 'floor', 98), num(l, 'seed', 1)),
});

Object.assign(PROPS, {
  stairdown: draw(stairDown),
  sluice: draw(sluice),
  spout: draw(spout),
  tank: draw(tank),
  grate: draw(grate),
  lampflame: draw(lampFlame),
  breach: draw(breach),
  bedding: draw(bedding),
  shaftice: draw(iceFall),
  bars: draw(bars),
  strongbox: draw(strongbox),
  bunks: draw(bunks),
});
