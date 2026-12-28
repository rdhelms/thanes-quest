// What lives under the towers of the far countries (deepfar.ts), as it is drawn: the borers in the roots
// of the Tall Woods, the clawbacks in the drowned halls of the Meres, the white owls of the wind stairs,
// and what the fires of the Cinder Country have left walking about. Of each there are the common run of
// them and one that is a great deal bigger. They are made the way the dragons are (dragon.ts), with the
// same few ways of being drawn as the beasts overhead (nativeart.ts).

import { bodies, breathes, rears, type Sprite } from './doll';
import { Beast, cell, LADDERS, type Hide, type Ladder, type Pt, type XY } from './dragon';
import { CRUST, DULL, slab } from './nativeart';
import { hash2, vnoise } from './noise';
import { R } from './palette';
import type { Act, CharSpec } from './types';

const H = LADDERS.horn;
const FIRE = LADDERS.fire;

/** A beast drawn at some part of its full size, its outline as fine as ever. */
class Sized extends Beast {
  constructor(w: number, h: number, readonly k: number) {
    super(Math.ceil(w * k) + 2, Math.ceil(h * k) + 2);
  }
  /** Room over it for what it lifts over its head, out of the height it was given. */
  room(n: number): this {
    this.dy = Math.round(n * this.k);
    return this;
  }
  override part(x0: number, y0: number, x1: number, y1: number, on: (x: number, y: number) => [Ladder, number] | null, line = true): void {
    const k = this.k;
    super.part(x0 * k, y0 * k, x1 * k, y1 * k, (x, y) => on(x / k, y / k), line);
  }
  /** The sprite of it, standing at a spot of the full size. */
  stand(x: number, y: number): Sprite {
    return this.done(Math.round(x * this.k), Math.round(y * this.k) + this.dy);
  }
  /** Turned over on its back, about the ground it stood on. */
  over(x: number, y: number): Sprite {
    const cells = new Uint8Array(this.cells.length);
    const g = Math.round(y * this.k);
    let top = 0;
    while (top < g && !this.cells.subarray(top * this.w, (top + 1) * this.w).some((c) => c)) top++;
    for (let r = top; r <= g && r < this.h; r++) cells.set(this.cells.subarray(r * this.w, (r + 1) * this.w), (g - (r - top)) * this.w);
    return { ...this.stand(x, y), cells };
  }
}
/** What of its full size it is, the biggest of its kind being all of it. */
const part = (spec: CharSpec, most: number, least = 0.34): number => Math.max(least, Math.min(1, (spec.size ?? 1) / most));

// ---------------------------------------------------------------------------------------------
// The borer

const SHELL: Ladder = [cell(R.ink, 0), cell(R.pine, 0), cell(R.pine, 1), cell(R.green, 1), cell(R.green, 2), cell(R.pine, 3), cell(R.gold, 2)];
const NECK: Ladder = [cell(R.ink, 0), cell(R.wood, 0), cell(R.brown, 1), cell(R.chestnut, 1), cell(R.chestnut, 2), cell(R.chestnut, 3), cell(R.gold, 2)];
const JAW: Ladder = [cell(R.brown, 0), cell(R.red, 0), cell(R.red, 1), cell(R.ginger, 1), cell(R.ginger, 2), cell(R.ginger, 3), cell(R.gold, 3)];
const SPORE: Ladder = [cell(R.glow, 1), cell(R.glow, 2), cell(R.glow, 3), cell(R.glow, 3)];

/** A beetle with horns to its jaws, and what grows in the dark growing on its back. Tipped over, it cannot get up in a hurry. */
function borer(frame: number, act: Act, spec: CharSpec): Sprite {
  const k = part(spec, 2.4);
  const f = frame & 3;
  const b = new Sized(170, 112, k);
  const g = 104;
  const move = act === 'swing' ? Math.floor(frame / 3) : -1;
  const at = act === 'swing' ? frame % 3 : 0;
  const tipped = act === 'dead' || act === 'kneel';
  const low = act === 'sit' ? 7 : 0;
  const rush = move === 1;
  const bob = act === 'walk' ? (f & 1 ? -1 : 0.6) : act === 'idle' ? [0, 0.6, 1, 0.6][f] : 0;
  const on = move === 0 ? (at ? 7 : -5) : rush ? (at ? 10 : -7) : 0;
  const y = low + bob;
  /** Six of them, jointed, going in two lots of three. */
  const leg = (x: number, n: number, far: boolean): void => {
    const lot = (n + (far ? 1 : 0)) & 1;
    const s = act === 'walk' ? [[6, 0], [0, -6], [-6, 0], [0, 0]][(f + lot * 2) & 3] : tipped ? [[3, 0], [-2, 3], [-4, 0], [2, 3]][act === 'dead' ? 0 : (f + n * 2 + lot) & 3] : [0, 0];
    const out = (n - 1) * 13 + s[0];
    const dim = far ? 0.22 : 0;
    const hip: XY = [x + on * 0.4, 74 + y];
    const knee: XY = tipped ? [x + out * 0.4, 86] : [x + out * 0.7 + (n === 2 ? 7 : -3), 70 + y + s[1]];
    const foot: XY = tipped ? [x + out * 0.2 + 6, 98 + s[1]] : [x + out + (n === 2 ? 12 : -8), g - 2 + s[1] * 0.8];
    b.tube([[...hip, 4.2], [...knee, 3.4]], NECK, { dim });
    b.tube([[...knee, 2.8], [(knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2, 2.2], [...foot, 1.5]], NECK, { dim: dim + 0.05 });
    b.tube([[...foot, 1.4], [foot[0] + (n === 0 ? -5 : 5), foot[1] + 1, 0.9]], H, { dim: dim + 0.3, line: false });
  };
  for (const [n, x] of [58, 76, 92].entries()) leg(x, n, true);
  // One great jaw behind the head, and one before it.
  const [hx, hy] = [112 + on, (rush && !at ? 76 : 70) + y];
  const wide = move === 0 ? (at === 0 ? 9 : at === 1 ? -4 : 0) : rush ? -1 : [0, 1, 2, 1][f];
  const jaw = (up: number, dim: number): void => {
    const c = b.tube([[hx + 7, hy - 1, 4.4], [hx + 20, hy - 5 - up * 0.7, 3.8], [hx + 34, hy - 8 - up, 3], [hx + 45, hy - 3 - up * 0.6, 1.9], [hx + 50, hy + 4 - up * 0.2, 0.9]], JAW, { dim });
    for (const [q, l] of [[0.34, 5], [0.58, 7], [0.76, 5]]) {
      const [px, py] = c[Math.floor(c.length * q)];
      b.poly([[px - 3, py + 1], [px + 3, py + 1], [px + 1, py + 2 + l]], () => [JAW, 0.7 - dim], false);
    }
  };
  jaw(wide + 5, 0.2);
  // The two halves of its back, ridged; and what grows there, which shines.
  const back: Hide = (px, py, s, up) => {
    const u = (px - 16) / 80;
    const ridge = Math.abs((((py - 30 - y) / 7 + u * 0.6) % 1) - 0.5);
    const seam = Math.abs(py - (39 + y) - (u - 0.5) ** 2 * 22) < 0.9;
    const gleam = up < -0.35 && up > -0.62 ? 0.3 : 0;
    const cap = vnoise(px * 0.21, (py - y) * 0.24, 201);
    if (cap > 0.74 && up < 0.45) return [SPORE, 0.3 + (cap - 0.74) * 3];
    return [SHELL, seam ? 0.02 : s * 0.9 + gleam + (ridge < 0.12 ? -0.16 : 0) + (hash2(px >> 1, py >> 1, 202) - 0.5) * 0.06];
  };
  b.tube([[20, 70 + y, 9], [34, 58 + y, 21], [54, 52 + y, 26], [74, 55 + y, 23], [86, 61 + y, 17]], SHELL, { hide: back });
  // Its belly, in bands, under the edge of that.
  b.tube([[26, 76 + y, 5], [54, 80 + y, 6], [86, 77 + y, 6]], NECK, { rings: 6, dim: 0.12 });
  // The collar, and the head let into it.
  b.tube([[86 + on * 0.4, 62 + y, 17], [96 + on * 0.7, 65 + y, 15.4], [101 + on * 0.8, 67 + y, 12.6]], SHELL, { hide: (px, py, s, up) => [SHELL, s * 0.95 + (up < -0.3 && up > -0.55 ? 0.24 : 0)] });
  b.tube([[hx - 6, hy, 11], [hx + 3, hy + 1, 9.6], [hx + 9, hy + 2, 6.4]], NECK, {});
  // Feelers: elbowed, with a fan at the end.
  const flick = act === 'dead' ? 0 : [0, 2, 3, 1][f];
  for (const d of [0.16, 0]) {
    b.tube([[hx + 6, hy - 6, 1.3], [hx + 13, hy - 15 - flick + d * 20, 1.1], [hx + 22, hy - 14 - flick * 1.4 + d * 40, 1]], NECK, { dim: d, line: false });
    for (const v of [-3, 0, 3]) b.tube([[hx + 22, hy - 14 - flick * 1.4 + d * 40, 1], [hx + 27, hy - 14 + v - flick * 1.4 + d * 40, 1.4]], JAW, { dim: d, line: false });
  }
  if (act !== 'dead') b.part(hx - 4, hy - 9, hx + 4, hy - 1, (px, py) => (Math.hypot(px - hx, (py - hy + 5) * 1.1) < 3.2 ? [SPORE, 0.95 - (px - hx + 1) * 0.12] : null));
  jaw(-wide - (act === 'sit' ? 2 : 0), 0);
  for (const [n, x] of [52, 72, 90].entries()) leg(x, n, false);
  return tipped ? b.over(70, g) : b.stand(70, g);
}

// ---------------------------------------------------------------------------------------------
// The clawback

const PLATE: Ladder = [cell(R.ink, 0), cell(R.water, 0), cell(R.blue, 0), cell(R.water, 1), cell(R.water, 2), cell(R.water, 3), cell(R.ice, 1), cell(R.ice, 2)];
const CLAW: Ladder = [cell(R.ink, 0), cell(R.blue, 0), cell(R.water, 1), cell(R.water, 2), cell(R.red, 2), cell(R.fire, 2), cell(R.ginger, 3), cell(R.fire, 3)];
const LEGS: Ladder = [cell(R.ink, 0), cell(R.water, 0), cell(R.water, 1), cell(R.red, 1), cell(R.ginger, 2), cell(R.ginger, 3)];

/** Something that ought to be as long as a hand, and lives under a stone in a brook. */
function clawback(frame: number, act: Act, spec: CharSpec): Sprite {
  const k = part(spec, 2.6);
  const f = frame & 3;
  const b = new Sized(210, 150, k).room(26);
  const g = 114;
  const move = act === 'swing' ? Math.floor(frame / 3) : -1;
  const at = act === 'swing' ? frame % 3 : 0;
  const [dead, spent, still] = [act === 'dead', act === 'kneel', act === 'sit'];
  const shut = move === 2;
  const low = dead ? 14 : still ? 9 : spent ? 6 : shut ? 4 : 0;
  const bob = act === 'walk' ? (f & 1 ? -1 : 0.6) : act === 'idle' ? [0, 0.6, 1, 0.6][f] : 0;
  const y = low + bob;
  const crust: Hide = (px, py, s, up) => {
    const n = vnoise(px * 0.3, (py - y) * 0.3, 211);
    if (up < -0.2 && n > 0.76) return [[cell(R.pine, 1), cell(R.green, 1), cell(R.pine, 3)], s];
    return [PLATE, s * 0.95 + (up < -0.4 && up > -0.62 ? 0.18 : 0) + (n < 0.22 ? 0.12 : 0)];
  };
  // Feelers, longer than the rest of it, first, being behind.
  const wave = dead ? 0 : [0, 3, 5, 2][f];
  for (const d of [0, 1]) b.tube([[128, 66 + y, 1.6], [150, 38 + y - wave + d * 8, 1.3], [178, 26 + y + wave + d * 14, 1], [204, 40 + y + wave * 2 + d * 16, 0.6]], LEGS, { dim: d * 0.05, line: false });
  const leg = (x: number, n: number, far: boolean): void => {
    const s = act === 'walk' ? [[5, 0], [0, -5], [-5, 0], [0, 0]][(f + n * 2 + (far ? 2 : 0)) & 3] : [0, 0];
    const out = (n - 1.5) * 9 + s[0];
    const dim = far ? 0.2 : 0;
    const knee: XY = [x + out * 0.8, 68 + y + (dead ? 8 : 0) + s[1]];
    const foot: XY = [x + out * 1.7, g - 2 + s[1] * 0.8 - (dead ? n * 2 : 0)];
    b.tube([[x, 82 + y, 3.8], [...knee, 3.2]], LEGS, { dim });
    b.tube([[...knee, 2.6], [...foot, 1.2]], LEGS, { dim: dim - 0.05 });
  };
  for (const [n, x] of [78, 90, 102, 113].entries()) leg(x, n, true);
  /** A claw: the arm to it, and two fingers, `gape` apart, at (x, y), pointing along (dx, dy). */
  const claw = (from: XY, el: XY, x: number, v: number, dx: number, dy: number, gape: number, big: number, dim: number): void => {
    const l = Math.hypot(dx, dy);
    const [ux, uy] = [dx / l, dy / l];
    const p = (u: number, w: number, r: number): Pt => [x + (ux * u - uy * w) * big, v + (uy * u + ux * w) * big, r * big];
    b.tube([[...from, 5], [...el, 5.6]], PLATE, { dim });
    b.tube([[...el, 5.4], p(-6, 0, 5)], PLATE, { dim });
    // The finger that moves, under; and the hand, with the other.
    b.tube([p(14, 5, 5), p(26, 8 + gape, 4.6), p(38, 5 + gape * 0.8, 2.8), p(43, 1 + gape * 0.5, 1)], CLAW, { dim: dim + 0.04 });
    b.tube([p(-4, 0, 7), p(8, 0, 11.4), p(20, -4 - gape * 0.3, 9), p(34, -7 - gape * 0.6, 5.2), p(44, -2 - gape * 0.4, 1.4)], CLAW, { dim, hide: (px, py, s) => {
      const u = ((px - x) * ux + (py - v) * uy) / big;
      const n = hash2(px >> 1, py >> 1, 212);
      return u < 6 ? [PLATE, s] : [CLAW, s * 0.8 + 0.04 + Math.min(0.2, u * 0.005) + (n > 0.9 ? 0.16 : 0)];
    } });
    for (let n = 0; n < 5; n++) { const [px, py] = p(17 + n * 4.6, -0.5 - gape * 0.4 + n * 0.3, 1); b.poly([[px - 1.8, py - 1], [px + 1.8, py - 1], [px, py + 3 * big]], () => [H, 0.9 - dim], false); }
  };
  // Where its two hands are.
  const snap = move === 0, slam = move === 1;
  if (shut) claw([116, 74 + y], [130, 80 + y], 138, 66 + y, 0.2, -1, 0, 0.92, 0.18);
  else if (slam && !at) claw([114, 70 + y], [128, 50 + y], 132, 34 + y, 0.5, -1, 9, 0.92, 0.18);
  else if (slam) claw([116, 74 + y], [136, 78 + y], 146, 88 + y, 1, 0.35, 2, 0.92, 0.18);
  else claw([116, 74 + y], [134, 70 + y], 142, 66 + y + [0, 1, 2, 1][f] * 0.7, 1, dead || spent ? 0.7 : -0.25, dead ? 1 : 5, 0.92, 0.18);
  // The tail: seven plates, going down behind and under, with a fan to the end of it.
  const tuck = dead ? 0 : [0, 1, 1.6, 0.8][f];
  for (const [n, a] of [-0.75, -0.3, 0.15, 0.6].entries()) {
    const [tx, ty] = [20 - tuck, 96 + y * 0.4];
    b.poly([[tx + 8, ty - 5], [tx - 14 + n * 3, ty + a * 20 - 6], [tx - 17 + n * 3, ty + a * 22 + 2], [tx - 6 + n * 2, ty + a * 12 + 7], [tx + 8, ty + 3]], (px) => [CLAW, 0.62 + (px - tx) * 0.014 - n * 0.06]);
  }
  for (const [n, [tx, ty, r]] of ([[26, 93, 8], [33, 86, 10.4], [41, 79, 12.6], [50, 74, 14.4], [60, 71, 15.6]] as Pt[]).entries())
    b.tube([[tx - 4 - tuck * (1 - n / 5), ty + 4 + y * (0.5 + n * 0.1), r * 0.92], [tx + 5, ty + y * (0.5 + n * 0.1), r]], PLATE, { hide: crust });
  // The back of it: one great plate, and a spike to the front.
  b.tube([[62, 72 + y, 17], [80, 66 + y, 20], [100, 66 + y, 18.6], [116, 70 + y, 13], [126, 71 + y, 8]], PLATE, { hide: (px, py, s, up) => (Math.abs(px - 88 - (py - 66 - y) ** 2 * 0.03) < 1 ? [PLATE, 0.05] : crust(px, py, s, up)) });
  b.poly([[116, 58 + y], [124, 62 + y], [140, 57 + y], [122, 68 + y]], (px) => [CLAW, 0.4 + (px - 116) / 50]);
  // Eyes, on stalks.
  for (const [ex, ey, d] of [[127, 53, 0.15], [121, 52, 0]]) {
    b.tube([[ex - 3, 62 + y, 2], [ex, ey + 2 + y, 1.8]], PLATE, { dim: d });
    b.part(ex - 4, ey - 4 + y, ex + 4, ey + 4 + y, (px, py) => (Math.hypot(px - ex, py - ey - y) < 3.4 ? [dead ? PLATE : [cell(R.ink, 0), cell(R.ink, 0), cell(R.stone, 1), cell(R.white, 2)], dead ? 0.2 : Math.hypot(px - ex + 1.2, py - ey - y + 1.4) < 1.2 ? 0.99 : 0.3] : null));
  }
  for (const [n, x] of [72, 86, 98, 110].entries()) leg(x, n, false);
  if (shut) claw([112, 80 + y], [128, 92 + y], 144, 82 + y, 0.12, -1, 0, 1.16, -0.02);
  else if (slam && !at) claw([110, 76 + y], [122, 54 + y], 118, 38 + y, 0.45, -1, 11, 1.16, -0.02);
  else if (slam) claw([112, 80 + y], [130, 90 + y], 142, 96 + y, 1, 0.12, 2, 1.1, -0.02);
  else if (snap) claw([112, 80 + y], [124 + (at ? 8 : -6), 90 + y], 132 + (at ? 12 : -8), 84 + y, 1, at ? -0.05 : -0.35, at === 0 ? 13 : at === 1 ? -1 : 2, 1.16, -0.02);
  else claw([112, 80 + y], [126, 92 + y], 136, dead || spent ? 100 : 88 + y, 1, dead || spent ? 0.05 : -0.18, dead ? 2 : spent ? 3 : 6 + [0, 1, 2, 1][f], 1.16, -0.02);
  return b.stand(92, g);
}

// ---------------------------------------------------------------------------------------------
// The owl

const DOWN: Ladder = [cell(R.stone, 2), cell(R.snow, 0), cell(R.moon, 0), cell(R.snow, 1), cell(R.moon, 1), cell(R.snow, 2), cell(R.moon, 3), cell(R.snow, 3)];
const BAR: Ladder = [cell(R.ink, 0), cell(R.rock, 0), cell(R.rock, 1), cell(R.snow, 0)];
const EYE: Ladder = [cell(R.gold, 0), cell(R.gold, 1), cell(R.gold, 2), cell(R.gold, 3), cell(R.fire, 3)];

/** A white owl. It is as tall as whoever is looking at it, or a good deal taller, and it makes no noise at all. */
function owl(frame: number, act: Act, spec: CharSpec): Sprite {
  const k = part(spec, 2.4);
  const f = frame & 3;
  const b = new Sized(190, 136, k);
  const g = 128;
  const cx = 90;
  const move = act === 'swing' ? Math.floor(frame / 3) : -1;
  const at = act === 'swing' ? frame % 3 : 0;
  const feather = (x: number, y: number, dx: number, dy: number, w: number, dim: number, bars: number): void => {
    const long = Math.hypot(dx, dy);
    const [ux, uy] = [dx / long, dy / long];
    b.poly([[x - uy * w * 0.6, y + ux * w * 0.6], [x + dx * 0.8 - uy * w, y + dy * 0.8 + ux * w], [x + dx, y + dy], [x + dx * 0.8 + uy * w, y + dy * 0.8 - ux * w], [x + uy * w * 0.6, y - ux * w * 0.6]], (px, py) => {
      const [u, v] = [((px - x) * ux + (py - y) * uy) / long, (px - x) * -uy + (py - y) * ux];
      if (bars && u > 0.25 && (u * bars) % 1 < 0.24) return [BAR, 0.85 - dim];
      return [DOWN, 0.86 - u * 0.12 - v / (w * 4) - (Math.abs(v) < 0.5 ? 0.2 : 0) - dim];
    });
  };
  const wing = (s: XY, w: XY, t: XY, fall: XY, dim: number): void => {
    const [ax, ay] = [t[0] - w[0], t[1] - w[1]];
    for (let n = 0; n < 7; n++) {
      const q = n / 6;
      feather(w[0] + ax * 0.12 * (1 - q), w[1] + ay * 0.12 * (1 - q), ax * (1 - q * 0.35) + fall[0] * q * 0.95, ay * (1 - q * 0.35) + fall[1] * q * 0.95, 3.4, dim, 4);
    }
    for (let n = 0; n < 8; n++) feather(w[0] + (s[0] - w[0]) * (n / 8), w[1] + (s[1] - w[1]) * (n / 8), fall[0] * (0.95 - n * 0.02), fall[1] * (0.95 - n * 0.02), 3.6, dim, 3);
    for (let n = 0; n < 9; n++) feather(w[0] + (s[0] - w[0]) * (n / 9), w[1] + (s[1] - w[1]) * (n / 9), fall[0] * 0.5, fall[1] * 0.5, 3.4, dim - 0.06, 0);
    b.tube([[...s, 5.4], [(s[0] + w[0]) / 2, (s[1] + w[1]) / 2 - 1.5, 4.4], [...w, 3.4]], DOWN, { dim: dim - 0.05 });
    b.tube([[...w, 3.4], [w[0] + ax * 0.3, w[1] + ay * 0.3, 2]], DOWN, { dim: dim - 0.05, line: false });
  };
  const breast: Hide = (px, py, s, up) => {
    const row = Math.floor(py / 5);
    const mark = Math.abs(((px + (row & 1) * 4) % 8) - 4) < 2.2 && py % 5 < 1.6;
    return mark && up > -0.7 ? [BAR, 0.75] : [DOWN, 0.34 + s * 0.8];
  };
  /** Its face: two hollows with an eye in each, and turned `q` of the way round, and tipped over by `tip`. */
  const head = (x: number, y: number, q: number, tip: number, glare: number): void => {
    b.tube([[x - 4, y - 1, 17], [x + 4, y - 1, 17]], DOWN, { hide: (px, py, s) => (vnoise(px * 0.5, py * 0.5, 221) > 0.78 ? [BAR, 0.8] : [DOWN, 0.36 + s * 0.8]) });
    const at_ = (u: number, v: number): XY => [x + 4 + u * Math.cos(tip) - v * Math.sin(tip) + q * 5, y + u * Math.sin(tip) + v * Math.cos(tip)];
    for (const side of [-1, 1]) {
      const [ex, ey] = at_(side * 7.4, 0);
      const w = side < 0 ? 8.6 - Math.max(0, q) * 2 : 8.6 + Math.min(0, q) * 2;
      b.part(ex - 10, ey - 10, ex + 10, ey + 10, (px, py) => {
        const d = Math.hypot((px - ex) / w, (py - ey) / 9);
        return d > 1 ? null : d > 0.86 ? [BAR, 0.6] : [DOWN, 0.62 + d * 0.22 + (Math.floor(Math.atan2(py - ey, px - ex) * 6) & 1 ? 0.06 : 0)];
      }, false);
      b.part(ex - 5, ey - 5, ex + 5, ey + 5, (px, py) => {
        const d = Math.hypot((px - ex) * (glare < 0 ? 0.8 : 1), py - ey);
        if (glare < 0) return Math.abs(py - ey - Math.abs(px - ex) * 0.12) < 0.8 && Math.abs(px - ex) < 4.6 ? [BAR, 0] : null;
        return d > 4.8 ? null : d > 4.1 ? [BAR, 0] : d < 1.9 + (1 - glare) * 0.8 ? (Math.hypot(px - ex + 1, py - ey + 1) < 0.9 ? [DOWN, 0.99] : [BAR, 0]) : [EYE, 0.5 + glare * 0.45 - (py - ey) * 0.05];
      }, false);
      // A brow, that comes down over it.
      const [b0, b1] = [at_(side * 1.6, -3 + glare), at_(side * 14, -10.5 - glare * 0.5)];
      b.tube([[...b0, 1.8], [(b0[0] + b1[0]) / 2, (b0[1] + b1[1]) / 2 - 0.6, 2.2], [...b1, 0.8]], DOWN, { dim: -0.1, line: false });
    }
    const [n0, n1] = [at_(0, 1), at_(0.6, 9)];
    b.tube([[...n0, 2.6], [(n0[0] + n1[0]) / 2 + 0.6, (n0[1] + n1[1]) / 2, 2.4], [...n1, 0.8]], BAR, { dim: -0.2 });
  };
  const foot = (x: number, y: number, dx: number, dy: number): void => {
    b.tube([[x, y, 5], [x + dx * 7, y + dy * 7, 3.8]], DOWN, {});
    for (const q of [-0.7, 0, 0.7]) {
      const [ux, uy] = [dx - dy * q, dy + dx * q];
      const [px, py] = [x + dx * 8, y + dy * 8];
      b.tube([[px, py, 2.6], [px + ux * 5, py + uy * 5, 2]], DOWN, { dim: 0.08 });
      b.tube([[px + ux * 5, py + uy * 5, 1.5], [px + ux * 10 + 1, py + uy * 10 + 1.4, 0.6]], BAR, { line: false });
    }
  };
  const tail = (x: number, y: number, dx: number, dy: number): void => { for (let n = 0; n < 5; n++) feather(x + n, y, dx + (n - 2) * 3, dy - (n - 2) * 1.5, 3.6, 0.1, 4); };
  if (act === 'dead' || act === 'kneel') {
    // Down, with everything it has all over the floor.
    const u = act === 'dead' ? 0 : [0, 4, 7, 3][f];
    wing([cx + 6, g - 20], [cx + 30, g - 28 - u], [cx + 72, g - 16 - u * 1.6], [6, 17], 0.14);
    tail(cx - 18, g - 8, -26, 3);
    b.tube([[cx - 20, g - 11, 9], [cx - 2, g - 16, 15], [cx + 14, g - 18, 13]], DOWN, { hide: breast });
    head(cx + 28, act === 'dead' ? g - 15 : g - 25, 0.4, act === 'dead' ? 0.5 : 0.2, act === 'dead' ? -1 : 0.3);
    wing([cx - 2, g - 22], [cx - 26, g - 32 - u], [cx - 70, g - 16 - u * 1.6], [-7, 17], 0);
    return b.stand(cx, g);
  }
  if (act === 'walk' || move >= 0) {
    // In the air, and nothing to be heard of it.
    const stoop = move === 0, gust = move === 1;
    const beat = move >= 0 ? (at === 0 ? -20 : at === 1 ? 22 : 6) : [-16, -2, 14, 0][f];
    const y = g - 52 + (stoop && at ? 12 : 0) - (move >= 0 && !at ? 7 : 0) - beat * 0.12;
    wing([cx + 5, y - 6], [cx + 30, y - 20 + beat * 0.9], [cx + (gust && at ? 62 : 74), y - 22 + beat * 2], [2 + (gust && at ? 12 : 0), 26 - Math.abs(beat) * 0.25], 0.14);
    tail(cx - 16, y + 16, -22, 14);
    if (!stoop || !at) foot(cx - 2, y + 20, -0.3, 0.8), foot(cx + 6, y + 20, -0.1, 0.9);
    b.tube([[cx - 16, y + 14, 8], [cx - 4, y + 5, 15], [cx + 9, y - 4, 14]], DOWN, { hide: breast });
    if (stoop && at) foot(cx + 8, y + 12, 0.85, 0.45), foot(cx + 14, y + 6, 0.9, 0.3);
    head(cx + 20, y - 14, 0.5, move >= 0 ? 0 : 0.08, move >= 0 ? 1 : 0.7);
    wing([cx - 3, y - 6], [cx - 28, y - 22 + beat], [cx - 74, y - 24 + beat * 2.1], [-3 + (gust && at ? 14 : 0), 28 - Math.abs(beat) * 0.25], 0);
    return b.stand(cx, g);
  }
  // Stood still, which it is very good at. Only the head goes round.
  const asleep = act === 'sit';
  const s = [0, 0.6, 1, 0.6][f] * (asleep ? 0.8 : 1);
  tail(cx - 12, g - 22, -12, 18);
  foot(cx - 4, g - 12, 0.1, 0.4);
  foot(cx + 10, g - 12, 0.2, 0.4);
  b.tube([[cx - 5, g - 20, 14], [cx, g - 38, 22 + s], [cx + 3, g - 58, 21 + s * 0.6], [cx + 4, g - 74, 15]], DOWN, { hide: breast });
  // The near wing, shut.
  for (let n = 0; n < 7; n++) feather(cx - 14 + n * 1.6, g - 66 + n * 2.6, -9 - n * 0.4, 46 - n * 3, 4, 0.02 + (n & 1) * 0.05, 5);
  b.tube([[cx - 8, g - 72, 7], [cx - 16, g - 60, 9], [cx - 17, g - 46, 6]], DOWN, { dim: -0.02 });
  head(cx + 4, g - 86 - s, asleep ? 0 : [0.2, 0.9, 0.2, -0.8][f], asleep ? 0 : [0, 0.12, 0, -0.3][f], asleep ? -1 : 0.8);
  return b.stand(cx, g);
}

// ---------------------------------------------------------------------------------------------
// The clinker

const IRON: Ladder = [cell(R.ink, 0), cell(R.metal, 0), cell(R.rock, 1), cell(R.metal, 1), cell(R.metal, 2), cell(R.metal, 2), cell(R.metal, 3)];

/**
 * Slag that has got up and walked. The biggest of them was a forge: it has the fire of it behind bars in
 * its chest, the chimney on its shoulder, and the anvil for a fist.
 */
function clinker(frame: number, act: Act, spec: CharSpec): Sprite {
  const k = part(spec, 2.4, 0.42);
  const forge = k > 0.8;
  const f = frame & 3;
  const b = new Sized(180, 162, k).room(20);
  const g = 132;
  const move = act === 'swing' ? Math.floor(frame / 3) : -1;
  const at = act === 'swing' ? frame % 3 : 0;
  const [dead, out, still] = [act === 'dead', act === 'kneel', act === 'sit'];
  const heat = dead ? 0 : out ? 0.1 : still ? 0.3 + [0, 0.06, 0.12, 0.06][f] : act === 'swing' ? 0.88 : 0.66 + [0, 0.06, 0.12, 0.06][f];
  const hide = heat < 0.2 ? DULL : CRUST;
  const glow = (s: number): [Ladder, number] => (heat < 0.05 ? [DULL, 0.03] : [FIRE, Math.max(0.02, heat * (0.5 + s * 0.6))]);
  const down = dead ? 23 : out ? 14 : still ? 21 : 0;
  const [slam, blast, low] = [move === 0, move === 1, move === 2];
  const lean = low ? (at ? 9 : -5) : slam ? (at ? 10 : -7) : blast ? (at ? 2 : -5) : out ? 8 : dead ? 4 : 0;
  const bob = act === 'walk' ? (f & 1 ? -1.6 : 0.8) : act === 'idle' ? [0, 0.7, 1.1, 0.6][f] : 0;
  const y = down + bob;
  const slag = (ox: number, dim = 0): Hide => (px, py, s, up) => {
    const { seam, low } = slab(px - ox + 40, py - y);
    if (seam < 1.5) return heat < 0.2 ? [hide, 0.04] : glow(0.42 - dim - up * 0.2 + (hash2(px >> 2, py >> 2, 231) - 0.5) * 0.6);
    return [hide, s - dim + (low < 0.3 ? 0.18 : 0) - (low > 0.75 ? 0.08 : 0) + (hash2(px | 0, py | 0, 232) - 0.5) * 0.12];
  };
  const T = (pts: Pt[], dim = 0): Pt[] => b.tube(pts, hide, { hide: slag(lean, dim) });
  const step = (n: number): XY => (act === 'walk' ? ([[7, 0], [0, -5], [-7, 0], [0, 0]][(f + n) & 3] as XY) : [0, 0]);
  const leg = (x: number, n: number, dim: number): void => {
    const [u, v] = step(n);
    if (down > 20) return void T([[x, g - 12, 10], [x + 16, g - 8, 8]], dim);
    T([[x, 90 + y * 0.9, 12], [x + 2 + u * 0.5, 106 + y * 0.5, 10], [x + u, 118 + v, 9]], dim);
    T([[x - 2 + u, g - 6 + v, 7], [x + 9 + u, g - 5 + v, 6]], dim + 0.04);
  };
  leg(96 + lean * 0.2, 2, 0.14);
  // The far arm: a hand of three stones.
  const sh: XY = [100 + lean, 52 + y];
  const far: [XY, XY] = low ? (at ? [[116, 70 + y], [112, 88 + y]] : [[122, 68 + y], [132, 82 + y]]) : slam ? (at ? [[122, 66 + y], [130, 84 + y]] : [[114, 34 + y], [120, 18 + y]]) : blast ? [[118, 62 + y], [124, 46 + y]] : dead || still ? [[114, 74 + y * 0.8], [120, g - 10]] : [[114 + lean, 70 + y], [118 + lean + step(0)[0], 90 + y]];
  T([[...sh, 10], [...far[0], 8.4], [...far[1], 9]], 0.14);
  // A chimney, for the one that has one.
  if (forge) {
    const [tx, ty] = [66 + lean * 1.1, 40 + y];
    b.tube([[tx, ty, 6.4], [tx - 2, ty - 14, 5.6], [tx - 5, ty - 26, 5.4]], IRON, { rings: 7 });
    b.tube([[tx - 11, ty - 26, 2.6], [tx + 1, ty - 28, 2.6]], IRON, {});
    b.part(tx - 9, ty - 30, tx - 1, ty - 27, (px, py) => (((px - tx + 5) / 4.4) ** 2 + ((py - ty + 28.4) / 1.4) ** 2 < 1 ? glow(0.6) : null), false);
  }
  // The bulk of it.
  T([[76 + lean * 0.3, 92 + y, 17], [80 + lean * 0.6, 74 + y, 25], [84 + lean, 56 + y, 26], [86 + lean, 44 + y, 18]]);
  // Its fire: behind bars, or only a crack that will not shut.
  const [dx, dy] = [92 + lean * 0.8, 68 + y];
  if (forge) {
    const wide = blast ? 14 : 11.5;
    b.part(dx - 17, dy - 17, dx + 17, dy + 17, (px, py) => {
      const arch = py < dy ? Math.hypot((px - dx) / (wide + 3), (py - dy) / 15) : Math.max(Math.abs(px - dx) / (wide + 3), (py - dy) / 13);
      return arch < 1 ? [IRON, 0.62 - (px - dx) * 0.012 - (py - dy) * 0.014 + (Math.abs(px - dx) > wide + 0.6 && (py | 0) % 6 === 0 ? 0.25 : 0)] : null;
    });
    b.part(dx - 14, dy - 13, dx + 14, dy + 11, (px, py) => {
      const arch = py < dy ? Math.hypot((px - dx) / wide, (py - dy) / 12) : Math.max(Math.abs(px - dx) / wide, (py - dy) / 10);
      if (arch >= 1) return null;
      // (The door is down, when it blows.)
      if (!blast && Math.abs(((px - dx + 40) % 5.4) - 2.7) < 0.9) return [IRON, 0.25];
      return heat < 0.05 ? [DULL, 0.02] : glow((blast ? 0.6 : 0.3) + (py - dy + 12) / 26 + 0.3 * (vnoise(px * 0.4, py * 0.3 + f * 3, 233) - 0.4));
    }, false);
  } else b.poly([[dx - 9, dy - 9], [dx - 1, dy - 3], [dx + 4, dy - 11], [dx + 9, dy + 1], [dx + 1, dy + 5], [dx - 4, dy + 11], [dx - 6, dy]], (px, py) => glow(0.9 - Math.hypot(px - dx, py - dy) * 0.04), false);
  // A head, of a sort: a lump set forward between the shoulders, and two holes in it.
  const [hx, hy] = [102 + lean * 1.3, 36 + y + (out || dead ? 8 : 0)];
  T([[hx - 8, hy + 2, 11], [hx, hy, 12], [hx + 7, hy + 3, 9]], -0.04);
  b.tube([[hx - 5, hy - 6, 3.4], [hx + 5, hy - 5, 3.6], [hx + 13, hy - 1, 2.4]], hide, { dim: -0.08 });
  for (const u of [2, 9.6]) b.part(hx + u - 3, hy - 3, hx + u + 3, hy + 3, (px, py) => (Math.hypot((px - hx - u) / 2.6, (py - hy - u * 0.12) / 1.7) < 1 ? (dead ? [DULL, 0] : [FIRE, out ? 0.3 : 0.96]) : null), false);
  b.poly([[hx - 1, hy + 7], [hx + 12, hy + 8], [hx + 11, hy + 9.6], [hx + 5, hy + 9 + (act === 'swing' ? 3 : 0)], [hx, hy + 8.4]], () => glow(0.6), false);
  leg(70 + lean * 0.2, 0, -0.02);
  // The near arm, and at the end of it the anvil.
  const s0: Pt = [68 + lean, 56 + y, 13];
  // (Lifted for a heavy blow; drawn back, low, for one that comes across.)
  const [el, fist]: [XY, XY] = low ? (at ? [[98, 84 + y], [132, 92 + y]] : [[42, 74 + y], [28, 96 + y]]) : slam ? (at ? [[96, 72 + y], [128, 100 + y]] : [[52, 30 + y], [66, 8 + y]]) : blast ? [[52, 76 + y], [62, 96 + y]] : dead || still ? [[60, 88 + y * 0.6], [80, g - 11]] : out ? [[84, 88 + y], [108, g - 12]] : [[60 + lean, 80 + y], [72 + lean + step(2)[0], 102 + y]];
  T([s0, [...el, 10], [...fist, 9]], -0.04);
  if (forge) {
    const [ax, ay] = fist;
    const q = slam && !at ? -1 : 1;
    // Horn, face, waist and foot, the right way up or otherwise.
    b.poly([[ax - 17, ay - 9 * q], [ax + 13, ay - 9 * q], [ax + 29, ay - 6 * q], [ax + 13, ay - 0 * q], [ax + 8, ay + 3 * q], [ax + 9, ay + 7 * q], [ax + 15, ay + 12 * q], [ax - 15, ay + 12 * q], [ax - 9, ay + 7 * q], [ax - 8, ay + 3 * q], [ax - 17, ay - 1 * q]],
      (px, py) => [IRON, 0.62 - ((py - ay) * q) / 34 + ((py - ay) * q < -6.6 ? 0.34 : 0) - (px - ax) / 160 + (hash2(px >> 1, py >> 1, 234) - 0.5) * 0.12]);
  } else T([[fist[0] - 3, fist[1] + 2, 10], [fist[0] + 6, fist[1] + 3, 9]], -0.04);
  const s = b.stand(82, g);
  if (dead) return s;
  // Sparks; and when it has gone out, steam. And smoke from the chimney.
  const dot = (x: number, v: number, c: number): void => { const i = (Math.round(v * k) + b.dy) * b.w + Math.round(x * k); if (v * k + b.dy >= 0 && x >= 0 && x * k < b.w && i < s.cells.length && !s.cells[i]) s.cells[i] = c; };
  for (let n = 0; n < (out ? 60 : act === 'swing' ? 26 : 12); n++) {
    const u = (hash2(n, 1, 235) + f * 0.25 + at * 0.33) % 1;
    dot(50 + hash2(n, 2, 235) * 70 + 5 * Math.sin(n + u * 4), 50 + y - u * 46, out ? cell(R.snow, u > 0.5 ? 2 : 3) : cell(R.fire, u > 0.6 ? 1 : u > 0.3 ? 2 : 3));
  }
  if (forge && !still) for (let n = 0; n < 46; n++) {
    const u = (hash2(n, 3, 235) + f * 0.25) % 1;
    dot(60 + lean - u * 22 + (hash2(n, 4, 235) - 0.5) * (6 + u * 16), 12 + y - u * 30, cell(R.grey, u > 0.5 ? 1 : 2));
  }
  if (blast && at) for (let n = 0; n < 150; n++) {
    // The door is open, and everything behind it is on its way out.
    const [u, v] = [hash2(n, 5, 236), hash2(n, 6, 236) - 0.5];
    const [x, z] = [dx + 12 + u * 66, dy + v * (12 + u * 40) + u * 14];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const c = (Math.round(z * k + j) + b.dy) * b.w + Math.round(x * k + i); if (x * k + i < b.w - 1 && c > 0 && c < s.cells.length) s.cells[c] = cell(R.fire, u > 0.75 ? 1 : u > 0.4 ? 2 + (n & 1) : 3); }
  }
  return s;
}

const deep = { borer, clawback, owl, clinker };
Object.assign(bodies, deep);
for (const n of Object.keys(deep)) breathes.add(n), rears.add(n);
