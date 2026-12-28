// What a player makes of a house, as it is drawn: what goes on its walls and floor, the walls at its
// two ends and the ways through them to the rooms built on to it, the bench in the workshop; and
// from the yard, those rooms, the beasts on the gable, and the name over the door.

import { ICONS } from './icons';
import { cobble } from './indoors';
import { LAYERS } from './layers';
import { clamp, hash2, vnoise } from './noise';
import { isRamp, R } from './palette';
import { PROPS } from './props';
import { line, PH, PW, type Scene } from './scene';
import type { LayerDef, PropDef } from './types';

type P = PropDef;

/** Two bands of dyed wool hung right round the walls, with a border and a pattern of trees and deer woven in, and the logs showing over and under. */
function hangings(sc: Scene, fl: number, ramp: number): void {
  const top = 34;
  const h = 30;
  // Eleven wide and nine high: a tree, and a deer.
  const TREE = ['.....#.....', '....###....', '.....#.....', '...#####...', '.....#.....', '..#######..', '.....#.....', '.....#.....', '....###....'];
  const DEER = ['.#.#.......', '..##.......', '..###......', '.#####...#.', '...#######.', '...######..', '...#....#..', '...#....#..', '...#....#..'];
  for (let y = top; y < top + h; y++)
    for (let x = 0; x < PW; x++) {
      const k = y - top;
      // It hangs from pegs, and sags a little between them.
      const sag = Math.round(1.6 * Math.sin((((x + 11) % 46) / 46) * Math.PI));
      const row = k - sag;
      if (row < 0 || row >= h - 2) continue;
      const fold = 0.5 + 0.1 * Math.sin(x * 0.27 + 0.6 * Math.sin(x * 0.06)) - (row < 2 ? 0.14 : 0);
      const cx = Math.floor(x / 23);
      const px = (x % 23) - 6;
      const py = row - 9;
      const pat = (cx & 1 ? DEER : TREE)[py]?.[px] === '#';
      const edge = row === 3 || row === h - 6 || ((row === 5 || row === h - 8) && (x >> 1) % 3 === 0);
      if (pat || edge) sc.put(x, y, R.cream, fold + 0.12);
      else sc.put(x, y, ramp, fold);
      if (row === h - 3 && x % 3 === 0) sc.put(x, y + 1, R.cream, 0.4);
    }
  for (let x = 12; x < PW; x += 46) for (let k = 0; k < 3; k++) sc.put(x - 11 + (k >> 1) + 10, top - 1 + (k & 1), R.wood, 0.75);
  // Its shadow on the logs under it.
  for (let x = 0; x < PW; x++) for (let k = 0; k < 3; k++) sc.shade[(top + h + k) * PW + x] *= 0.7 + 0.1 * k;
  void fl;
}

/** Spruce twigs strewn over a floor, thicker toward the walls, green, with the stems of them paler. */
function twigs(sc: Scene, fl: number): void {
  for (let k = 0; k < 760; k++) {
    const t = Math.pow(hash2(k, 1, 411), 0.8);
    const y = fl + 4 + t * (PH - fl - 6);
    const x = hash2(k, 2, 412) * PW;
    const len = (3 + 5 * hash2(k, 3, 413)) * (0.6 + 0.6 * t);
    const a = (hash2(k, 4, 414) - 0.5) * 1.5 + (hash2(k, 5, 415) > 0.5 ? Math.PI : 0);
    const [dx, dy] = [Math.cos(a), Math.sin(a) * 0.45];
    const s = 0.3 + 0.42 * hash2(k, 6, 416);
    for (let j = 0; j < len; j++) {
      const [px, py] = [Math.round(x + dx * j), Math.round(y + dy * j)];
      if (py <= fl + 3) continue;
      sc.put(px, py, R.green, s);
      if (j > 1 && j < len - 1) sc.put(px + (j & 1 ? 0 : Math.round(-dx)), py + (j & 1 ? 1 : -1), R.green, s * 0.75);
    }
  }
}

/**
 * The walls at the two ends of a room are seen going away, from the corner at the back (`x`) out
 * toward the eye: `lit` which way (-1 the left one, 1 the right), and `w` how far across the
 * picture. Past the near edge of it is the dark. Of a point `k` columns out: how far along it that
 * is, and where the top and the foot of the wall are there.
 */
const along = (p: P, k: number): { t: number; top: number; foot: number } => {
  const t = k / (p.w ?? 46);
  return { t, top: 21 - t * 30, foot: p.y + t * (PH - p.y) };
};
const outward = (p: P): -1 | 1 => ((p.lit ?? 1) < 0 ? -1 : 1);
/** Every point of an end wall: `v` how far down it, from 0 to 1, and `far` the same for how far along, evened out for being seen aslant. */
export function eachOn(p: P, f: (x: number, y: number, at: { k: number; t: number; v: number; far: number; dim: number; foot: number }) => void): void {
  const s = outward(p);
  for (let k = 0; k <= (p.w ?? 46); k++) {
    const { t, top, foot } = along(p, k);
    const dim = (s < 0 ? 0.66 : 0.78) * (0.95 - 0.25 * t) * (k < 2 ? 0.55 : 1);
    for (let y = Math.max(0, Math.ceil(top)); y < Math.min(PH, foot); y++) f(p.x + s * k, y, { k, t, v: (y - top) / (foot - top), far: Math.log(1 + 1.4 * t) / Math.log(2.4), dim, foot: Math.min(253, Math.round(foot)) });
  }
}

/** An end wall, of logs, or of stone. */
function endwall(sc: Scene, p: P): void {
  const s = outward(p);
  const w = p.w ?? 46;
  const LOG = [0.52, 0.46, 0.38, 0.3, 0.22, 0.1];
  eachOn(p, (x, y, { k, v, far, dim, foot }) => {
    if (p.ramp === 'stone') {
      const c = cobble(Math.round(far * 60), Math.round(v * 76), 303, 11, 8);
      return sc.put(x, y, R.stone, (c < 0 ? 0.12 : c * 0.85) * dim, foot);
    }
    const u = v * 12.6;
    sc.put(x, y, R.wood, (LOG[Math.floor((u - Math.floor(u)) * 6)] + (vnoise(k * 0.5, Math.floor(u) * 5.3, 71) - 0.5) * 0.12) * dim, foot);
  });
  for (let k = 0; k < PW; k++) {
    const x = p.x + s * k;
    if (x < 0 || x >= PW) break;
    const { t, top, foot } = along(p, k);
    if (k > w) for (let y = 0; y < PH; y++) sc.put(x, y, R.ink, 0, 255);
    // The beam along the top of it.
    else for (let j = 0; j < 4; j++) sc.put(x, Math.round(top) - 4 + j, R.wood, (j === 0 ? 0.5 : 0.25) * (1 - 0.3 * t), 253);
    sc.blockRect(x, 0, x + 1, k > w ? PH : foot + 1);
  }
}

/** What an end wall is covered with: a band of dyed wool (`ramp` its colour), or boards. */
function endcover(sc: Scene, p: P): void {
  const cloth = p.ramp && isRamp(p.ramp) ? R[p.ramp] : null;
  eachOn(p, (x, y, { k, v, far, dim, foot }) => {
    if (cloth !== null) {
      const u = (v - 0.18) / 0.38;
      if (u < 0 || u > 1.1) return;
      if (u > 1) return void (sc.shade[y * PW + x] *= 0.75);
      const lozenge = Math.abs(((far * 4.5) % 1) - 0.5) * 1.6 + Math.abs(u - 0.5) * 2;
      const pat = Math.abs(u - 0.12) < 0.03 || Math.abs(u - 0.88) < 0.03 || (lozenge < 0.5 && lozenge > 0.26);
      return sc.put(x, y, pat ? R.cream : cloth, (0.52 + 0.1 * Math.sin(k * 0.7) + (pat ? 0.1 : 0)) * dim, foot);
    }
    const low = v > 0.6;
    const b = far * (low ? 6 : 9);
    const seam = b - Math.floor(b) < (low ? 0.16 : 0.22);
    let shade = (low ? 0.46 : 0.6) + 0.12 * (hash2(Math.floor(b), low ? 1 : 0, 221) - 0.5) + (vnoise(k * 0.6, y * 0.05, 222) - 0.5) * 0.1;
    if (seam) shade = 0.18;
    if (v > 0.575 && v < 0.625) shade = v < 0.59 ? 0.78 : v < 0.612 ? 0.5 : 0.14;
    if (v > 0.965) shade = v < 0.975 ? 0.66 : 0.3;
    sc.put(x, y, R.wood, shade * dim, foot);
  });
}

/** From where to where along an end wall the way through it is, and the rows it can be walked through in. */
const WAY = { from: 0.2, to: 0.62, y0: 114, y1: 140 };
/** The ground that is the way through an end wall. */
export function throughWall(x: number, side: number): { x0: number; y0: number; x1: number; y1: number } {
  return { x0: Math.min(x + side * 17, x + side * 27), y0: WAY.y0, x1: Math.max(x + side * 17, x + side * 27), y1: WAY.y1 };
}

/** The way through an end wall to the room beyond it: 'marked', where it will be; and with 'lit', somebody's fire on the far side. */
function endway(sc: Scene, p: P): void {
  const s = outward(p);
  const marked = p.v === 'marked';
  eachOn(p, (x, y, { k, t, foot: base }) => {
    if (t < WAY.from || t > WAY.to) return;
    const { top, foot } = along(p, k);
    const h = (foot - top) * 0.56;
    const up = foot - y;
    if (up > h) return;
    const edge = t < WAY.from + 0.06 || t > WAY.to - 0.06;
    if (marked) {
      // Chalk on the logs.
      if ((t < WAY.from + 0.03 || t > WAY.to - 0.03 || up > h - 1.5) && hash2(k, y, 421) > 0.25) sc.put(x, y, R.white, 0.7, base);
      return;
    }
    // New wood round it, paler than what it was cut through.
    if (edge || up > h - 4) return sc.put(x, y, R.wood, (edge ? (t < 0.4 ? 0.62 : 0.84) : 0.92) * (s < 0 ? 0.92 : 1) - 0.1 * vnoise(k * 0.6, y * 0.2, 423), base);
    // Through it: the floor going on, and the wall of the room beyond.
    const floor = up < 5 + 9 * t;
    const near = clamp(1 - Math.hypot((t - 0.44) / 0.2, (up - 20) / 30));
    if (p.v === 'lit') sc.put(x, y, floor ? R.earth : R.wood, floor ? 0.62 : 0.34 + 0.4 * near - ((y + 200) % 6 === 0 ? 0.12 : 0), 97);
    else sc.put(x, y, floor ? R.earth : R.wood, floor ? 0.44 : 0.16 + 0.06 * near + ((y + 200) % 6 === 0 ? -0.06 : 0), 97);
  });
  if (marked) return;
  const out = p.x + s * 32;
  sc.unblockRect(Math.min(p.x, out), WAY.y0 - 1, Math.max(p.x, out) + 1, WAY.y1 + 2);
}

/** The same thing hung on an end wall, seen aslant. */
export const aslant = (t: string) => (sc: Scene, p: P, def: Parameters<(typeof PROPS)[string]['draw']>[2]): void => {
  const { put } = sc;
  sc.put = (x, y, ramp, shade, base) => put.call(sc, Math.round(p.x + (x - p.x) * 0.5), y, ramp, shade * 0.85, base);
  try {
    PROPS[t].draw(sc, { ...p, t }, def);
  } finally {
    sc.put = put;
  }
};

/** One good board pegged to the wall. */
function wallshelf(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 36;
  const x0 = Math.round(x - w / 2);
  for (let px = x0; px < x0 + w; px++) {
    sc.put(px, y, R.wood, 0.92, 97);
    sc.put(px, y + 1, R.wood, 0.66, 97);
    sc.put(px, y + 2, R.wood, 0.3, 97);
    sc.put(px, y + 3, R.ink, 0.12, 96);
  }
  for (const bx of [x0 + 4, x0 + w - 6]) for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) if (k + j < 5) sc.put(bx + j, y + 3 + k, R.wood, 0.5 - 0.06 * k, 97);
}

/** Something small standing on it, as it looks in the pack: `v` its picture, `y` the board it stands on. */
function onshelf(sc: Scene, p: P): void {
  const it = ICONS[p.v ?? ''] ?? ICONS.sack;
  if (!it) return;
  // (No taller than there is wall for, nor wider than its third of the board.)
  const k = Math.max(1, Math.ceil(it.w / 12));
  const [w, h] = [Math.floor(it.w / k), Math.floor(it.h / k)];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const px = it.px[j * k * it.w + i * k];
      if (px) sc.put(Math.round(p.x - w / 2) + i, p.y - h + j, px[0], px[1], 98);
    }
}

/** A workbench along the wall, with a vice at one end of it and tools hung over it. */
function workbench(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 80;
  const x0 = Math.round(x - w / 2);
  const top = y - 22;
  for (let py = top; py < y; py++)
    for (let px = x0; px < x0 + w; px++) {
      const k = py - top;
      const leg = [0, w - 6, (w >> 1) - 3].some((l) => px - x0 >= l && px - x0 < l + 6);
      if (k < 5) sc.put(px, py, R.wood, 0.9 - 0.03 * k + 0.1 * (vnoise(px * 0.12, py, 431) - 0.5), y);
      else if (k < 9) sc.put(px, py, R.wood, k === 5 ? 0.62 : 0.46, y);
      else if (leg) sc.put(px, py, R.wood, 0.5 - 0.05 * ((px - x0) % 6), y);
      else if (k > 16 && k < 19) sc.put(px, py, R.wood, k === 17 ? 0.44 : 0.26, y);
      else sc.put(px, py, R.ink, 0.1, y);
    }
  // The vice, a mallet, shavings, and a knife stuck in the board.
  for (let py = top + 2; py < top + 13; py++) for (let k = 0; k < 7; k++) sc.put(x0 + 7 + k, py, R.wood, k === 6 ? 0.3 : 0.66, y + 1);
  for (let k = 0; k < 12; k++) sc.put(x0 + 4 + k, top + 8, R.metal, 0.6, y + 1);
  for (let py = top - 5; py < top + 1; py++) for (let k = 0; k < 9; k++) sc.put(x + 6 + k, py, R.wood, py === top - 5 ? 0.8 : 0.5, y + 1);
  line(sc, x + 15, top - 2, x + 24, top - 1, R.wood, 0.7, y + 1, 1.4);
  line(sc, x - 8, top + 1, x - 6, top - 7, R.metal, 0.85, y + 1, 1.2);
  line(sc, x - 6, top - 7, x - 5, top - 11, R.leather, 0.5, y + 1, 1.6);
  for (let k = 0; k < 16; k++) sc.put(x - 26 + Math.floor(20 * hash2(k, 1, 432)), top + Math.floor(3 * hash2(k, 2, 433)), R.cream, 0.5 + 0.4 * hash2(k, 3, 434), y + 1);
  // Over it: a rail with a saw, an awl, a chisel and a coil of cord.
  const rail = top - 34;
  for (let px = x0 + 8; px < x0 + w - 8; px++) sc.put(px, rail, R.wood, 0.85, 96), sc.put(px, rail + 1, R.wood, 0.4, 96);
  for (let k = 0; k < 20; k++) for (let j = 0; j < 5 - (k >> 2); j++) sc.put(x0 + 14 + k, rail + 5 + j + (k & 1), R.metal, 0.75 - 0.06 * j, 96);
  for (let j = 0; j < 7; j++) for (let k = 0; k < 4; k++) if (j < 2 || j > 4 || k === 0 || k === 3) sc.put(x0 + 10 + k, rail + 3 + j, R.wood, 0.6, 96);
  for (const [dx, len] of [[42, 12], [48, 9], [54, 13]] as const) line(sc, x0 + dx, rail + 2, x0 + dx, rail + 6, R.wood, 0.7, 96, 1.8), line(sc, x0 + dx, rail + 6, x0 + dx, rail + len, R.metal, 0.8, 96, 1);
  for (let a = 0; a < 40; a++) sc.put(Math.round(x0 + 65 + 4 * Math.cos(a / 6)), Math.round(rail + 8 + 5 * Math.sin(a / 6)), R.cream, 0.55 + 0.2 * Math.sin(a), 96);
  sc.blockRect(x0 - 1, y - 6, x0 + w + 1, y + 2);
}

/**
 * A room built on to the end of a hut, `w` wide, from the yard: `lit` which side of the hut it is
 * on (-1 left, 1 right), its roof falling away from the hut's wall. `v`: 'frame', posts and rails
 * and the sky through them; 'back', logs and thatch and a small window; 'shop', boards, with a bench
 * and a chopping block outside.
 */
function annexe(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 34;
  const side = (p.lit ?? 1) < 0 ? -1 : 1;
  const z = p.z ?? y;
  /** Height of the wall `u` of the way out from the hut. */
  const eave = (u: number): number => Math.round(34 - 10 * u);
  const out = (px: number): number => (side > 0 ? (px - x) / w : (x + w - 1 - px) / w);
  if (p.v === 'frame') {
    for (const u of [0.04, 0.5, 0.94]) {
      const px = Math.round(side > 0 ? x + u * w : x + w - 1 - u * w);
      line(sc, px, y, px, y - eave(u), R.wood, 0.86, z, 2.4);
      line(sc, px + 1, y, px + 1, y - eave(u), R.wood, 0.5, z, 1);
    }
    const [a, b] = side > 0 ? [x, x + w] : [x + w, x];
    line(sc, a, y - eave(0) - 2, b, y - eave(1) - 2, R.wood, 0.92, z, 2);
    line(sc, a, y - 15, b, y - 13, R.wood, 0.7, z, 1.6);
    line(sc, a, y - 2, b, y - 2, R.wood, 0.6, z, 2);
    line(sc, a, y - eave(0) - 9, b, y - eave(1) - 8, R.wood, 0.7, z, 1.6);
    sc.blockRect(x, y - 5, x + w, y + 1);
    return;
  }
  const boards = p.v === 'shop';
  const LOG = [0.72, 0.64, 0.54, 0.44, 0.24];
  for (let px = x; px < x + w; px++) {
    const u = out(px);
    const e = eave(u);
    for (let py = y - e; py < y; py++) {
      const k = y - py;
      let s: number;
      if (boards) s = (px - x) % 5 === 0 ? 0.24 : 0.62 + 0.14 * (hash2((px - x) / 5 | 0, 1, 441) - 0.5) + 0.06 * (vnoise(px, py * 0.2, 442) - 0.5);
      else s = LOG[(py - y + 200) % 5] + 0.12 * (vnoise(px * 0.45, Math.floor(py / 5) * 5.3, 443) - 0.5);
      if (u > 0.93) s *= 0.7;
      if (e - k < 5) s *= 0.55 + 0.09 * (e - k);
      if (k <= 4) sc.put(px, py, k <= 2 ? R.snow : R.rock, k <= 2 ? 0.84 + 0.12 * hash2(px, py, 444) : 0.34 + 0.2 * hash2(px >> 2, py, 445), z);
      else sc.put(px, py, R.wood, s, z);
    }
    // The roof: thatch with snow on it, falling away from the hut, over the eave at the end.
  }
  const x0 = side > 0 ? x : x - 6;
  const x1 = side > 0 ? x + w + 6 : x + w;
  for (let px = x0; px < x1; px++) {
    const u = side > 0 ? (px - x) / w : (x + w - 1 - px) / w;
    const foot = y - eave(Math.min(1, u)) + (u > 1 ? Math.round((u - 1) * 14) : 0) + 1;
    const deep = Math.round(15 - 3 * u);
    for (let k = 0; k < deep; k++) {
      const py = foot - k;
      const thatch = k < 3 + 2 * vnoise(px * 0.4, 1, 446);
      if (thatch) sc.put(px, py, R.thatch, k === 0 ? 0.24 : 0.6 + 0.24 * hash2(px, k, 447), z);
      else {
        sc.put(px, py, R.snow, clamp(0.98 - 0.1 * u - (k < 5 ? 0.16 : 0) - 0.05 * vnoise(px * 0.2, py * 0.3, 448)), z);
        if (px >= 0 && px < PW && py >= 0) sc.roofs.push(py * PW + px);
      }
    }
  }
  if (boards) {
    // A chopping block with a hatchet in it, and what has been split.
    const bx = Math.round(x + w / 2);
    for (let py = y - 5; py < y + 3; py++) for (let px = bx - 5; px <= bx + 5; px++) sc.put(px, py, R.wood, py < y - 3 ? 0.86 : 0.46 - 0.03 * (px - bx), y + 3);
    line(sc, bx + 1, y - 5, bx + 8, y - 12, R.wood, 0.7, y + 4, 1.4);
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) sc.put(bx - 1 + k, y - 8 + j, R.metal, 0.8 - 0.1 * j, y + 4);
  } else {
    // A small window in the end of it.
    const wx = Math.round(x + w / 2) - 5;
    for (let dy = -1; dy <= 9; dy++)
      for (let dx = -1; dx <= 9; dx++) {
        const bar = dx < 0 || dx > 8 || dy < 0 || dy > 8 || dx === 4 || dy === 4;
        sc.put(wx + dx, y - 21 + dy, bar ? R.wood : R.ink, bar ? (dy < 0 ? 0.9 : 0.36) : 0.16 + 0.08 * ((dx + dy) & 1), z);
      }
  }
  sc.blockRect(x, y - 5, x + w, y + 1);
}

/** Two beasts' heads where the roof crosses, one looking each way. The hut is a `hall` of the same x, y and w. */
function gablebeasts(sc: Scene, p: P): void {
  const w = p.w ?? 64;
  const top = p.y - 40 - Math.min(50, Math.round(w * 0.45));
  const HEAD = ['..##....', '.####...', '######..', '#o#####.', '#######.', '##..####', '.....###', '......##', '......##', '.......#'];
  for (const [at, dir] of [[p.x + 1, 1], [p.x + w - 1, -1]] as const) {
    // The roof goes in from the ends of the wall as it goes up: they stand at the ends of the ridge.
    const hx = at + dir * Math.round(w * 0.12);
    for (const [j, row] of HEAD.entries()) for (const [i, ch] of [...row].entries()) if (ch !== '.') sc.put(hx + dir * (i - 7), top + j - 5, ch === 'o' ? R.fire : R.wood, ch === 'o' ? 0.8 : 0.9 - 0.05 * j - (i > 4 ? 0.12 : 0), p.y + 2);
  }
}

/** A board hung over the door with a name cut in it. */
function nameboard(sc: Scene, p: P): void {
  const w = p.w ?? 64;
  const x = p.x + Math.round(w * 0.42) + 8 - (w ? 0 : 8);
  const y = p.y - (w ? 41 : 31);
  for (let dy = 0; dy < 7; dy++)
    for (let dx = -14; dx <= 14; dx++) {
      const edge = dy === 0 || dy === 6 || Math.abs(dx) === 14;
      const cut = !edge && dy > 1 && dy < 5 && Math.abs(dx) < 12 && (dx + 14) % 4 !== 0 && hash2(dx, dy, 451) > 0.36;
      sc.put(x + dx, y + dy, cut ? R.ink : R.wood, cut ? 0.14 : edge ? (dy === 0 ? 1 : 0.55) : 0.84, p.y + 2);
    }
  for (const dx of [-10, 10]) for (let k = 1; k < 3; k++) sc.put(x + dx, y - k, R.metal, 0.6, p.y + 2);
}

/** The window by the door, with no lamp lit behind it. */
function darkpane(sc: Scene, p: P): void {
  const x = p.x + Math.round((p.w ?? 64) * 0.2);
  const y = p.y - 25;
  for (let dy = -1; dy <= 10; dy++)
    for (let dx = -1; dx <= 10; dx++) {
      const frame = dx < 0 || dx > 9 || dy < 0 || dy > 9 || dx === 4 || dx === 5 || dy === 4;
      sc.put(x + dx, y + dy, frame ? R.wood : R.ink, frame ? (dy < 0 ? 0.8 : 0.34) : 0.2, p.y + 1);
    }
}

/** A plank chest, bound with iron, its lid a little rounded. */
function plankchest(sc: Scene, p: P): void {
  const { x, y } = p;
  const w = p.w ?? 28;
  const x0 = Math.round(x - w / 2);
  for (let k = 0; k < 17; k++)
    for (let dx = 0; dx < w; dx++) {
      const [px, py] = [x0 + dx, y - 1 - k];
      if (k > 13 && (dx < 17 - k + (k > 15 ? 1 : -1) || dx > w + k - 18 - (k > 15 ? 1 : -1))) continue;
      const band = dx === 5 || dx === 6 || dx === w - 6 || dx === w - 7;
      const lid = k > 9;
      if (k < 2 && dx > 2 && dx < w - 3) sc.put(px, py, R.ink, 0.1, y);
      else if (k === 9) sc.put(px, py, R.ink, 0.14, y);
      else if (band) sc.put(px, py, R.metal, lid ? 0.62 : 0.42 - 0.02 * (9 - k), y);
      else sc.put(px, py, R.wood, (lid ? 0.62 + 0.07 * (k - 10) : k === 5 ? 0.34 : 0.54) - (dx > w - 3 ? 0.14 : 0) + 0.12 * (vnoise(px * 0.2, py, 461) - 0.5), y);
    }
  for (let j = 0; j < 5; j++) for (let k = 0; k < 4; k++) sc.put(x - 2 + k, y - 12 + j, j === 2 && k > 0 && k < 3 ? R.ink : R.gold, j === 2 ? 0.2 : 0.66 - 0.06 * j, y);
  sc.blockRect(x0, y - 5, x0 + w, y + 1);
}

Object.assign(LAYERS, {
  hangings: (sc: Scene, l: LayerDef) => hangings(sc, 96, typeof l.ramp === 'string' && isRamp(l.ramp) ? R[l.ramp] : R.red),
  twigs: (sc: Scene, l: LayerDef) => twigs(sc, typeof l.floor === 'number' ? l.floor : 96),
});

const draw = (fn: (sc: Scene, p: P) => void) => ({ draw: fn });
Object.assign(PROPS, {
  endwall: draw(endwall),
  endcover: draw(endcover),
  endway: draw(endway),
  shield_end: { draw: aslant('shield') },
  arms_end: { draw: aslant('arms') },
  wallshelf: draw(wallshelf),
  onshelf: draw(onshelf),
  workbench: draw(workbench),
  plankchest: { draw: plankchest, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + 2, p.y, (p.w ?? 28) * 0.6, 3) },
  annexe: { draw: annexe, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + (p.w ?? 34) / 2 + 4, p.y + 1, (p.w ?? 34) * 0.6, 3) },
  gablebeasts: draw(gablebeasts),
  nameboard: draw(nameboard),
  darkpane: draw(darkpane),
});
