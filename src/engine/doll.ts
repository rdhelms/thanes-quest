// Procedural characters. A character is a parameter record (colours, hair, clothing); the
// renderer poses it for a direction and frame and rasterises it at whatever horizontal
// resolution the style needs. Nothing here is a hand-plotted bitmap.

import { R } from './palette';
import { hash2 } from './noise';
import type { Act, CharSpec, Held } from './types';

export interface Sprite {
  w: number;
  h: number;
  /** Foot point, in cells. */
  ox: number;
  oy: number;
  /** 0 = transparent, otherwise 1 + ramp * 4 + tone. */
  cells: Uint8Array;
}

type Shape =
  | { k: 'r'; x0: number; y0: number; x1: number; y1: number; r: number; t: number; sh?: number; hl?: number }
  | { k: 's'; x0: number; y0: number; x1: number; y1: number; w: number; r: number; t: number }
  | { k: 'e'; cx: number; cy: number; rx: number; ry: number; r: number; t: number; flat?: boolean };

export class Pose {
  shapes: Shape[] = [];
  bias = 0;
  /** Added to every y, to leave headroom above the figure. */
  dy = 0;
  rect(x0: number, y0: number, x1: number, y1: number, r: number, t: number, sh = 0, hl = 0): void {
    this.shapes.push({ k: 'r', x0, y0: y0 + this.dy, x1, y1: y1 + this.dy, r, t: t + this.bias, sh, hl });
  }
  seg(x0: number, y0: number, x1: number, y1: number, w: number, r: number, t: number): void {
    this.shapes.push({ k: 's', x0, y0: y0 + this.dy, x1, y1: y1 + this.dy, w, r, t: t + this.bias });
  }
  ell(cx: number, cy: number, rx: number, ry: number, r: number, t: number, flat = false): void {
    this.shapes.push({ k: 'e', cx, cy: cy + this.dy, rx, ry, r, t: t + this.bias, flat });
  }
}

/** `k` enlarges the whole figure: shapes are scaled before they are drawn, so edges stay clean. */
export function raster(shapes: Shape[], W: number, H0: number, xs: number, ox: number, oy: number, outline: [number, number] | null, k = 1): Sprite {
  const w = Math.round(W * xs * k);
  const H = Math.round(H0 * k);
  const cells = new Uint8Array(w * H);
  const minHalf = xs < 1 ? 1.05 : 0;
  for (let py = 0; py < H; py++)
    for (let px = 0; px < w; px++) {
      const vx = (px + 0.5) / (xs * k);
      const vy = (py + 0.5) / k;
      let cell = 0;
      for (const s of shapes) {
        let tone = s.t;
        if (s.k === 'r') {
          if (vx < s.x0 || vx >= s.x1 || vy < s.y0 || vy >= s.y1) continue;
          if (s.sh && vx >= s.x1 - s.sh) tone--;
          else if (s.hl && vx < s.x0 + s.hl) tone++;
        } else if (s.k === 's') {
          const dx = s.x1 - s.x0;
          const dy = s.y1 - s.y0;
          const t = Math.max(0, Math.min(1, ((vx - s.x0) * dx + (vy - s.y0) * dy) / (dx * dx + dy * dy || 1)));
          const ex = vx - (s.x0 + dx * t);
          const ey = vy - (s.y0 + dy * t);
          const half = Math.max(minHalf, s.w / 2);
          if (ex * ex + ey * ey > half * half) continue;
        } else {
          const nx = (vx - s.cx) / s.rx;
          const ny = (vy - s.cy) / s.ry;
          if (nx * nx + ny * ny > 1) continue;
          if (!s.flat) {
            const l = nx * 0.6 + ny * 0.8;
            if (l > 0.42) tone--;
            else if (l < -0.55) tone++;
          }
        }
        cell = 1 + s.r * 4 + (tone < 0 ? 0 : tone > 3 ? 3 : tone);
      }
      cells[py * w + px] = cell;
    }
  if (outline) {
    const oc = 1 + outline[0] * 4 + outline[1];
    const src = cells.slice();
    for (let py = 0; py < H; py++)
      for (let px = 0; px < w; px++) {
        if (src[py * w + px]) continue;
        const near =
          (px > 0 && src[py * w + px - 1]) ||
          (px < w - 1 && src[py * w + px + 1]) ||
          (py > 0 && src[(py - 1) * w + px]) ||
          (py < H - 1 && src[(py + 1) * w + px]);
        if (near) cells[py * w + px] = oc;
      }
  }
  return { w, h: H, ox: Math.round(ox * xs * k), oy: Math.round(oy * k), cells };
}

// ---------------------------------------------------------------------------------------------

export type Facing = 'down' | 'up' | 'side';
export type Action = 'idle' | 'walk' | 'swing' | 'sit' | 'kneel';

/** A CharSpec with its material names resolved to ramp ids. */
interface HumanSpec {
  skin: number;
  hair: number;
  hairStyle: 'short' | 'long' | 'crown';
  beard?: boolean;
  tunic: number;
  legs: number;
  boots: number;
  collar?: number;
  cloak?: number;
  scarf?: number;
  mantle?: number;
  /** What the hands are: skin, or whatever is worn on them. */
  hand: number;
  mitts?: boolean;
  hood?: number;
  rackets?: number;
  mail?: boolean;
  dress?: boolean;
  apron?: number;
  eyes?: [number, number];
  hunch?: boolean;
  pack?: number;
  /** Always carries a drawn blade. */
  armed?: boolean;
  holds?: Held;
  slung?: boolean;
  /** Shift every clothing tone (negative = darker). */
  bias?: number;
  outline?: [number, number];
  ragged?: boolean;
}

const HW = 34;
const HH = 41;
const CX = 16;
const G = 39;
const HEAD = 7;

/** A shirt of rings: grey, with a darker line of rings every other row, and a ragged hem. */
function mail(P: Pose, x0: number, x1: number, y0: number, y1: number, sh: number): void {
  const bias = P.bias;
  P.bias = 0;
  P.rect(x0, y0, x1, y1, R.metal, 1, sh, 1);
  for (let y = y0 + 2; y < y1 - 1; y += 2) P.rect(x0 + 1, y, x1 - sh, y + 0.5, R.metal, 0);
  P.rect(x0, y1 - 1, x1, y1, R.metal, 0);
  P.bias = bias;
}

/**
 * What somebody has in their hand, the hand being at (x, y); `k` is which way they are turned (1 to the
 * right, 0 to or from us), `on` how high the body is carried, and `low` whether they are down on the ground.
 */
function held(P: Pose, what: Held, x: number, y: number, k: number, on: number, low: boolean): void {
  const W = R.wood;
  if (what === 'bow') {
    // A short bow, upright in the fist, and its string.
    P.seg(x + 0.5, y - 7, x + 2.6, y - 3, 1.3, W, 3);
    P.seg(x + 2.6, y - 3, x + 2.6, y + 2, 1.3, W, 2);
    P.seg(x + 2.6, y + 2, x + 0.5, y + 6, 1.3, W, 3);
    P.seg(x + 0.5, y - 7, x + 0.5, y + 6, 0.7, R.cream, 3);
  } else if (what === 'spear') {
    // Its butt on the ground, and the point well over the head.
    const px = x + (k && !low ? 4.5 : 1);
    P.seg(px, G, px, 0, 1.4, W, 2);
    P.seg(px, 0, px, -5, 2, R.metal, 3);
  } else if (what === 'axe' || what === 'rake') {
    // Over the shoulder: the haft up from the hand, and the head behind.
    const [tx, ty] = [x - (k ? 7 : 1), 6 + on];
    P.seg(x, y, tx, ty, 1.5, W, 3);
    if (what === 'axe') P.rect(tx - 3, ty - 2, tx + 1, ty + 2.5, R.metal, 2, 1);
    else {
      P.seg(tx - 4, ty - 1, tx + 4, ty - 1, 1.4, W, 2);
      for (const d of [-4, -1.4, 1.2, 3.8]) P.seg(tx + d, ty - 1, tx + d, ty + 1.6, 0.9, W, 1);
    }
  } else if (what === 'buckets') {
    P.rect(x - 2, y + 2, x + 2.4, y + 7, W, 2, 1);
    P.rect(x - 2, y + 3.6, x + 2.4, y + 4.4, R.metal, 1);
    P.rect(x - 1.4, y + 2, x + 1.8, y + 2.8, R.ice, 3);
  } else if (what === 'shield') {
    // A long one, on the arm, from the chin to the shin: edge on from the side, but for a hand's breadth.
    const [w, at] = k ? [2.4, x + 5.5] : [3.6, x + 1];
    P.rect(at - w, 13 + on, at + w, 29 + on, W, 2, 1);
    P.rect(at - w + 1, 29 + on, at + w - 1, 31 + on, W, 1, 1);
    P.rect(at - w, 13 + on, at - w + 1, 29 + on, R.metal, 2);
    P.rect(at + w - 1, 13 + on, at + w, 29 + on, R.metal, 1);
    P.ell(at, 20 + on, 1.6, 1.8, R.metal, 3);
  } else if (what === 'knives') {
    // One in each hand, held low, points outward.
    P.seg(x, y, x + (k ? 7 : 2.5), y + (k ? -2 : 6), 1.5, R.metal, 3);
    P.seg(x - (k ? 5 : 10), y, x + (k ? 2 : -12.5), y + (k ? 3 : 6), 1.5, R.metal, 2);
  } else if (what === 'knife') P.seg(x, y, x + (k ? 5 : 1), y + (k || low ? -1 : 4.5), 1.3, R.metal, 3);
  else if (what === 'pen') P.seg(x, y, x + 2, y - 4, 1, R.white, 3);
  else if (what === 'cup') {
    P.rect(x - 1.4, y - 3.4, x + 2, y, R.cream, 2, 1);
    P.rect(x - 1.4, y - 3.4, x + 2, y - 2.6, R.cream, 3);
  } else {
    // A lamb inside the coat, looking out at the top.
    const cx = k ? CX + 2 : CX;
    P.ell(cx, 20 + on, 3.2, 3, R.cream, 3);
    P.ell(cx + (k ? 1.8 : 0), 18.4 + on, 1.9, 1.8, R.cream, 2);
    P.rect(cx + (k ? 2 : -1), 18 + on, cx + (k ? 3 : 0), 19 + on, R.ink, 0);
    P.seg(cx - 2, 17.4 + on, cx - 3.2, 18.6 + on, 1, R.cream, 1);
  }
}

/** A bow across the back: seen edge on from the side, and slantwise from before or behind. */
function slung(P: Pose, x: number, on: number, side: number): void {
  const was = P.bias;
  P.bias = 0;
  if (side) {
    P.seg(x + 1.4, 9 + on, x - 1.2, 14 + on, 1.4, R.wood, 3);
    P.seg(x - 1.2, 14 + on, x - 1.8, 22 + on, 1.4, R.wood, 2);
    P.seg(x - 1.8, 22 + on, x + 0.4, 27 + on, 1.4, R.wood, 3);
  } else {
    P.seg(x + 7.6, 8 + on, x + 5.6, 14 + on, 1.4, R.wood, 3);
    P.seg(x + 5.6, 14 + on, x - 5, 26 + on, 1.4, R.wood, 2);
    P.seg(x - 5, 26 + on, x - 8, 28 + on, 1.4, R.wood, 3);
  }
  P.bias = was;
}

function human(sp: HumanSpec, dir: Facing, frame: number, act: Action, xs: number, outlined: boolean, size = 1): Sprite {
  const P = new Pose();
  P.dy = HEAD;
  const lo = xs < 1;
  const f = act === 'walk' ? frame & 3 : act === 'swing' ? frame % 3 : 1;
  // A quick blow is made from the hip, point first, and the slow ones from over the head.
  const quick = act === 'swing' && frame > 2;
  /** Gone in behind a shield. */
  const shut = frame > 5;
  const walk = act === 'walk';
  const swing = act === 'swing';
  // Sitting folds the thighs forward and lowers everything above them; kneeling puts the shins on the ground.
  const sit = act === 'sit';
  const kneel = act === 'kneel';
  // (In a long dress, from in front, there are no knees to tell it by: right down on the heels, and the skirt spread.)
  const b = (walk && f & 1 ? -1 : 0) + (sit ? 5 : kneel ? (sp.dress && dir !== 'side' ? 10 : 7) : 0);
  const bias = sp.bias ?? 0;
  const eye: [number, number] = sp.eyes ?? [R.ink, 0];
  const blade = (hx: number, hy: number, dx: number, dy: number): void => {
    P.bias = 0;
    P.seg(hx, hy, hx + dx, hy + dy, 2.1, R.metal, sp.ragged || lo ? 1 : 3);
    const len = Math.hypot(dx, dy);
    P.seg(hx - (dy / len) * 2, hy + (dx / len) * 2, hx + (dy / len) * 2, hy - (dx / len) * 2, 1.5, R.leather, 2);
    P.bias = bias;
  };
  /** What a blow is struck with: a sword, or whatever is held instead. */
  const strike = (hx: number, hy: number, dx: number, dy: number): void => {
    if (sp.holds === 'bow') return (P.bias = 0), held(P, 'bow', hx, hy, 1, b, false), void (P.bias = bias);
    if (sp.holds === 'shield') {
      // It is kept up in front, whatever the other hand is about; and gone in behind, there is nothing else to be seen.
      P.bias = 0;
      if (!shut) blade(hx, hy, dx, dy);
      P.bias = 0;
      held(P, 'shield', shut ? CX - 0.5 : CX - 1.5, 0, 1, shut ? 1 : 0, false);
      P.bias = bias;
      return;
    }
    if (sp.holds === 'knives') {
      // The other one is on its way back while this one goes.
      blade(hx, hy, dx * 0.7, dy * 0.7);
      return blade(CX + 3, 20, quick ? -4 + dx * 0.2 : dx * 0.7, quick ? 5 : dy * 0.6);
    }
    if (sp.holds !== 'spear' && sp.holds !== 'axe') return blade(hx, hy, dx, dy);
    P.bias = 0;
    if (sp.holds === 'axe') {
      // In both hands, with the head of it out at the end, edge down.
      const [tx, ty, n] = [hx + dx * 1.25, hy + dy * 1.25, Math.hypot(dx, dy)];
      P.seg(hx - dx * 0.4, hy - dy * 0.4, tx, ty, 1.5, R.wood, 3);
      P.seg(tx - (dx / n) * 1.5, ty - (dy / n) * 1.5, tx - (dx / n) * 1.5 - (dy / n) * 4.5, ty - (dy / n) * 1.5 + (dx / n) * 4.5, 4, R.metal, 2);
      P.bias = bias;
      return;
    }
    P.seg(hx - dx, hy - dy, hx + dx * 1.2, hy + dy * 1.2, 1.4, R.wood, 2);
    P.seg(hx + dx * 1.2, hy + dy * 1.2, hx + dx * 1.7, hy + dy * 1.7, 2, R.metal, 3);
    P.bias = bias;
  };
  const skinTone = (t: number): number => t;
  // Mittens make a hand a little bigger.
  const fat = sp.mitts ? 0.6 : 0;

  if (dir === 'side') {
    const st = walk ? [3.2, 0, -3.2, 0][f] : swing ? 2.5 : 0.6;
    const liftNear = walk && f === 3 ? 2 : 0;
    const liftFar = walk && f === 1 ? 2 : 0;
    const sw = walk ? -st * 0.85 : 0;
    const hx = sp.hunch ? 1.5 : 0;
    P.bias = bias;
    // Where the hands go: at the sides, on the knees, or down flat on the ground in front.
    const [hx2, hy2] = sit ? [CX + 4, 28 + b - 2] : kneel ? [CX + 5.5, G - 2] : [CX - 0.5 + sw, 23 + b];
    // far arm
    if (!swing) {
      if (sit || kneel) P.seg(CX + 0.5, 17 + b, hx2 - 1, hy2, 2.2, sp.tunic, 0);
      else P.seg(CX + 0.5, 17 + b, CX + 0.5 - sw, 23 + b, 2.2, sp.tunic, 0);
      P.bias = 0;
      P.ell(sit || kneel ? hx2 - 1 : CX + 0.5 - sw, sit || kneel ? hy2 + 1.3 : 24.3 + b, 1.2 + fat, 1.2 + fat, sp.hand, 0, true);
      P.bias = bias;
    }
    if (sit && sp.dress) {
      // A lap, and the skirt falling from the knee.
      P.rect(CX - 4, 25 + b, CX + 3, 29 + b, sp.tunic, 1, 1);
      P.rect(CX - 4, 29 + b - 2, CX + 7, 29 + b + 1, sp.tunic, 2, 1);
      P.rect(CX + 2, 29 + b + 1, CX + 7, G - 2, sp.tunic, 1, 2);
      P.rect(CX + 3, G - 2, CX + 8, G, sp.boots, 1);
    } else if (kneel && sp.dress) {
      P.rect(CX - 5, 25 + b, CX + 4, G - 1, sp.tunic, 1, 2);
      P.rect(CX - 7, G - 3, CX + 6, G - 1, sp.tunic, 0);
    } else if (sit) {
      // thigh out level from the hip, shin straight down, for each leg
      for (const [dx, tone] of [[-1, 0], [0, 1]] as const) {
        P.seg(CX - 0.5 + dx, 27 + b, CX + 5 + dx, 27 + b, 3.2, sp.legs, tone);
        P.seg(CX + 5 + dx, 27 + b, CX + 5.5 + dx, G - 3, 3, sp.legs, tone);
        P.rect(CX + 3.9 + dx, G - 3, CX + 8.7 + dx, G, sp.boots, tone);
      }
    } else if (kneel) {
      // thigh down to a knee on the ground, shin laid back along it
      for (const [dx, tone] of [[-1, 0], [0, 1]] as const) {
        P.seg(CX - 0.5 + dx, 27 + b - 2, CX + 4 + dx, G - 2, 3.2, sp.legs, tone);
        P.seg(CX + 4 + dx, G - 1.5, CX - 4 + dx, G - 1.5, 2.6, sp.legs, tone);
        P.rect(CX - 8 + dx, G - 3, CX - 4 + dx, G, sp.boots, tone);
      }
    } else if (sp.dress) {
      P.rect(CX - 1 - st * 0.4, G - 2, CX + 3 - st * 0.4, G - liftFar, sp.boots, 0);
      P.rect(CX - 1 + st * 0.4, G - 2, CX + 4 + st * 0.4, G - liftNear, sp.boots, 1);
      P.rect(CX - 4, 25 + b, CX + 3, 31 + b, sp.tunic, 1, 1);
      P.rect(CX - 5, 31 + b, CX + 4, G - 2, sp.tunic, 1, 2);
      P.rect(CX - 5, G - 3, CX + 4, G - 2, sp.tunic, 0);
    } else {
      // far leg, near leg
      const leg = (stride: number, lift: number, tone: number): void => {
        const fx = CX - 0.5 + stride;
        const fy = G - 3 - lift;
        P.seg(CX - 0.5, 27 + b, fx, fy, 3.2, sp.legs, tone);
        // A snowshoe is long, and turned up a little at the toe.
        if (sp.rackets !== undefined) {
          P.seg(fx - 4.5, fy + 3, fx + 5, fy + 3, 1.4, sp.rackets, tone + 1);
          P.seg(fx + 5, fy + 3, fx + 6.5, fy + 1.8, 1.2, sp.rackets, tone + 1);
        }
        P.rect(fx - 1.6, fy, fx + 3.2, fy + 3, sp.boots, tone);
      };
      leg(-st, liftFar, 0);
      leg(st, liftNear, 1);
    }
    if (sp.cloak !== undefined) {
      P.seg(CX - 3, 17 + b, CX - 4.6 - (walk ? Math.abs(st) * 0.3 : 0), 31 + b, 3.6, sp.cloak, 1);
      P.seg(CX - 3.6, 17 + b, CX - 5.6 - (walk ? Math.abs(st) * 0.3 : 0), 31 + b, 1.4, sp.cloak, 0);
    }
    if (sp.slung) slung(P, CX - 5, b, -1);
    // On the back, over whatever is worn there; it rides higher the fuller it is.
    if (sp.pack) {
      P.bias = 0;
      const [w, h] = [2.2 + sp.pack * 1.1, 3 + sp.pack * 1.3];
      P.ell(CX - 3 - w * 0.7, 20 - sp.pack * 0.4 + b, w, h, R.leather, 1);
      P.rect(CX - 3 - w * 1.5, 19 - sp.pack * 0.4 + b, CX - 3, 20 - sp.pack * 0.4 + b, R.leather, 0);
      if (sp.pack > 2) P.rect(CX - 7.5, 12 + b, CX - 2, 14.5 + b, R.cream, 1, 1);
      P.bias = bias;
    }
    // torso
    P.rect(CX - 3, 15 + b, CX + 2, 25 + b, sp.tunic, 2, 1);
    if (!sp.dress) P.rect(CX - 3, 25 + b, CX + 3, 28 + b - (sit || kneel ? 2 : 0), sp.tunic, 1);
    if (sp.mail) mail(P, CX - 3, CX + 3, 15 + b, 27 + b - (sit || kneel ? 2 : 0), 1);
    P.rect(CX - 3, 23 + b, CX + 2, 24 + b, R.leather, 1);
    if (sp.apron !== undefined) P.rect(CX, 19 + b, CX + 3, sit || kneel ? 28 + b : G - 5, sp.apron, 2, 1);
    if (sp.collar !== undefined) P.rect(CX - 4, 14 + b, CX + 3, 17 + b, sp.collar, 2, 2);
    // head
    P.bias = 0;
    P.rect(CX - 1 + hx, 14 + b, CX + 1 + hx, 15 + b, sp.skin, skinTone(1));
    P.rect(CX - 3 + hx, 8 + b, CX + 3 + hx, 13 + b, sp.skin, skinTone(2));
    P.rect(CX - 2 + hx, 13 + b, CX + 3 + hx, 14 + b, sp.skin, skinTone(2));
    P.rect(CX + 3 + hx, 11 + b, CX + 4 + hx, 12 + b, sp.skin, skinTone(1));
    if (!lo) P.rect(CX + 1 + hx, 10 + b, CX + 2 + hx, 11 + b, eye[0], eye[1]);
    if (sp.beard) P.rect(CX + hx, 12 + b, CX + 3 + hx, 15 + b, sp.hair, 1);
    if (sp.hairStyle === 'crown') {
      P.rect(CX - 3 + hx, 7 + b, CX + 3 + hx, 10 + b, R.metal, 1);
      P.rect(CX - 3 + hx, 10 + b, CX - 1 + hx, 13 + b, R.metal, 0);
      P.rect(CX - 3 + hx, 5 + b, CX - 2 + hx, 7 + b, R.metal, 2);
      P.rect(CX - 0.5 + hx, 4 + b, CX + 0.5 + hx, 7 + b, R.metal, 2);
      P.rect(CX + 2 + hx, 5 + b, CX + 3 + hx, 7 + b, R.metal, 2);
    } else {
      P.rect(CX - 2 + hx, 7 + b, CX + 2 + hx, 8 + b, sp.hair, 3);
      P.rect(CX - 3 + hx, 8 + b, CX + 3 + hx, 10 + b, sp.hair, 2);
      P.rect(CX - 3 + hx, 10 + b, CX + hx, sp.hairStyle === 'long' ? 17 + b : 13 + b, sp.hair, 1);
      P.rect(CX - 4 + hx, 9 + b, CX - 3 + hx, sp.hairStyle === 'long' ? 16 + b : 12 + b, sp.hair, 0);
    }
    // A fur hood, up: over the crown and down the neck, pale at the edge round the face.
    if (sp.hood !== undefined) {
      P.rect(CX - 3.5 + hx, 6 + b, CX + 2 + hx, 9 + b, sp.hood, 2);
      P.rect(CX - 4.5 + hx, 7.5 + b, CX + hx, 16.5 + b, sp.hood, 1);
      P.rect(CX + 0 + hx, 8.5 + b, CX + 3.6 + hx, 9.6 + b, R.cream, 3);
      P.rect(CX - 0.6 + hx, 9 + b, CX + 0.6 + hx, 14.5 + b, R.cream, 3);
    }
    // A muffler wound high round the neck, its end streaming out behind.
    if (sp.scarf !== undefined) {
      P.bias = bias;
      const blow = walk ? [1.5, 0.5, 1.5, 0.5][f] : 0;
      P.seg(CX - 3.4, 16 + b, CX - 6.5 - blow, 22.5 + b - blow, 1.8, sp.scarf, 1);
      P.rect(CX - 4 + hx, 13.5 + b, CX + 2.5 + hx, 17 + b, sp.scarf, 2, 1);
      P.rect(CX - 4 + hx, 15 + b, CX + 2.5 + hx, 15.6 + b, sp.scarf, 1);
    }
    // near arm
    P.bias = bias;
    if (swing) {
      const [ax, ay] = quick ? [[CX - 3, 21], [CX + 8, 17.5], [CX + 6, 19]][f] : [[CX + 1.5, 9], [CX + 7, 15], [CX + 6.5, 22]][f];
      const [sx, sy] = quick ? [[10.5, -2], [11, -0.5], [10, 3]][f] : [[-3, -10], [9.5, -6], [9, 5.5]][f];
      P.seg(CX - 0.5, 16.5, ax, ay, 2.6, sp.tunic, 3);
      strike(ax, ay, sx, sy);
      P.bias = 0;
      P.ell(ax, ay, 1.4 + fat, 1.4 + fat, sp.hand, 2, true);
    } else if (sit || kneel) {
      P.seg(CX - 0.5, 16.5 + b, hx2, hy2, 2.6, sp.tunic, 3);
      P.bias = 0;
      // A sword, sitting, lies across the knees.
      if (sp.armed && sit) blade(hx2 - 1, hy2 + 1, 9, -1.5);
      if (sp.holds && sit) held(P, sp.holds, hx2, hy2 + 1, 1, b, true);
      P.ell(hx2, hy2 + 1.3, 1.3 + fat, 1.3 + fat, sp.hand, 2, true);
    } else {
      const ax = CX - 0.5 + sw;
      P.seg(CX - 0.5, 16.5 + b, ax, 23 + b, 2.6, sp.tunic, 3);
      if (sp.armed) blade(ax, 24 + b, 8, 4);
      P.bias = 0;
      if (sp.holds) held(P, sp.holds, ax, 24.3 + b, 1, b, false);
      P.ell(ax, 24.3 + b, 1.3 + fat, 1.3 + fat, sp.hand, 2, true);
    }
    if (sp.mantle !== undefined) {
      P.bias = bias;
      P.rect(CX - 4.5, 14 + b, CX + 3, 19 + b, sp.mantle, 2, 1, 1);
      for (const [x, y] of [[-4.5, 19], [-2.5, 20], [-0.5, 19.5], [1.5, 20]]) P.rect(CX + x, y + b - 1, CX + x + 1.5, y + b, sp.mantle, 1);
      if (sp.scarf === undefined) P.rect(CX - 4 + hx, 13 + b, CX + 0 + hx, 14.5 + b, sp.mantle, 3);
    }
  } else {
    const front = dir === 'down';
    const hw = lo ? 4 : 3;
    const liftL = walk && f === 2 ? 2 : 0;
    const liftR = walk && f === 0 ? 2 : 0;
    const aL = walk ? [-1, 0, 1, 0][f] : 0;
    const aR = -aL;
    P.bias = bias;
    if (sp.slung && front) slung(P, CX, b, 0);
    // From in front, a full pack stands up behind the shoulders.
    if (sp.pack && sp.pack > 1 && front) P.rect(CX - 3.5 - sp.pack * 0.8, 15.5 - sp.pack * 1.2 + b, CX + 3.5 + sp.pack * 0.8, 24 + b, R.leather, 0, 1);
    if (sp.cloak !== undefined && front) P.rect(CX - 5, 16 + b, CX + 5, (sit || kneel ? 27 : 29) + b, sp.cloak, 0);
    if (sit && sp.dress) {
      // The skirt over the knees, and the boots under its hem.
      P.rect(CX - 3, G - 2, CX - 0.5, G, sp.boots, 1);
      P.rect(CX + 0.5, G - 2, CX + 3, G, sp.boots, 0);
      P.rect(CX - 5, 25 + b, CX + 5, G - 2, sp.tunic, 1, 3);
    } else if (kneel && sp.dress) {
      P.rect(CX - 6, 24 + b, CX + 6, G - 1, sp.tunic, 1, 3);
      P.rect(CX - 10, G - 3.4, CX + 10, G - 0.4, sp.tunic, 1, 4);
      P.rect(CX - 9, G - 1.2, CX + 9, G, sp.tunic, 0);
    } else if (sit) {
      // Shins down to the boots; the knees come forward over the hem.
      P.rect(CX - 4, 28 + b - 2, CX - 0.5, G - 3, sp.legs, 1);
      P.rect(CX + 0.5, 28 + b - 2, CX + 4, G - 3, sp.legs, 1, 1);
      P.rect(CX - 4.5, G - 3, CX - 0.5, G, sp.boots, 1);
      P.rect(CX + 0.5, G - 3, CX + 4.5, G, sp.boots, 0);
    } else if (kneel) {
      // Thighs straight down to knees on the ground; the feet are behind.
      P.rect(CX - hw, 26 + b - 2, CX - 0.5, G - 1, sp.legs, 1);
      P.rect(CX + 0.5, 26 + b - 2, CX + hw, G - 1, sp.legs, 1, 1);
      P.rect(CX - hw - 0.5, G - 2, CX + hw + 0.5, G - 1, sp.legs, 0);
    } else if (sp.dress) {
      P.rect(CX - 3, G - 2 - liftL, CX - 1, G - liftL, sp.boots, 1);
      P.rect(CX + 1, G - 2 - liftR, CX + 3, G - liftR, sp.boots, 0);
      P.rect(CX - 4, 25 + b, CX + 4, 31 + b, sp.tunic, 1, 2);
      P.rect(CX - 5, 31 + b, CX + 5, G - 2, sp.tunic, 1, 3);
      P.rect(CX - 5, G - 3, CX + 5, G - 2, sp.tunic, 0);
    } else {
      P.rect(CX - hw, 26 + b, CX, G - 3 - liftL, sp.legs, 1);
      P.rect(CX, 26 + b, CX + hw, G - 3 - liftR, sp.legs, 1, 1);
      P.rect(CX - 0.5, 29 + b, CX + 0.5, G - 3, sp.legs, 0);
      if (sp.rackets !== undefined)
        for (const [x, lift] of [[-3.2, liftL], [3.2, liftR]]) P.ell(CX + x, G - 0.8 - lift, 3.4, 1.7, sp.rackets, 2, true);
      P.rect(CX - 4, G - 3 - liftL, CX, G - liftL, sp.boots, 1);
      P.rect(CX, G - 3 - liftR, CX + 4, G - liftR, sp.boots, 0);
    }
    // torso
    P.rect(CX - 4, 15 + b, CX + 4, 25 + b, sp.tunic, 2, 2);
    if (!sp.dress) {
      P.rect(CX - 4, 25 + b, CX + 4, 28 + b - (sit || kneel ? 2 : 0), sp.tunic, 1, 2);
      if (sp.ragged) for (let k = -4; k < 4; k++) if (hash2(k, 3, 7) > 0.5) P.rect(CX + k, 28 + b, CX + k + 1, 30 + b, sp.tunic, 0);
    }
    if (sp.mail) mail(P, CX - 4, CX + 4, 15 + b, 27 + b - (sit || kneel ? 2 : 0), 2);
    P.rect(CX - 4, 23 + b, CX + 4, 24 + b, R.leather, 1);
    if (front && !lo) {
      P.bias = 0;
      P.rect(CX - 1, 23 + b, CX + 1, 24 + b, R.metal, 3);
      P.bias = bias;
    }
    if (sp.apron !== undefined && front) P.rect(CX - 2, 19 + b, CX + 2, sit || kneel ? 27 + b : G - 5, sp.apron, 2, 1);
    // Knees, forward over the lap.
    if (sit && !sp.dress && front) {
      P.rect(CX - 4, 26 + b, CX - 0.5, 28 + b, sp.legs, 2);
      P.rect(CX + 0.5, 26 + b, CX + 4, 28 + b, sp.legs, 2, 1);
    }
    if (sp.cloak !== undefined && !front) {
      P.rect(CX - 5, 15 + b, CX + 5, 30 + b, sp.cloak, 1, 2);
      P.rect(CX - 0.5, 19 + b, CX + 0.5, 30 + b, sp.cloak, 0);
    }
    if (sp.slung && !front) slung(P, CX, b, 0);
    if (sp.pack) {
      P.bias = 0;
      const w = 2.4 + sp.pack * 0.9;
      if (front) for (const x of [-2.5, 2]) P.rect(CX + x, 15 + b, CX + x + 1, 21 + b, R.leather, 1);
      else {
        P.rect(CX - w, 17 - sp.pack + b, CX + w, 22 + sp.pack + b, R.leather, 1, 1);
        P.rect(CX - w, 19 - sp.pack + b, CX + w, 20 - sp.pack + b, R.leather, 0);
        if (sp.pack > 2) P.rect(CX - w - 0.5, 12 + b, CX + w + 0.5, 14.5 + b, R.cream, 1, 1);
      }
      P.bias = bias;
    }
    // arms
    const swingArm = swing;
    if (sit || kneel) {
      // Hands on the knees; or, kneeling, reaching down in front, to lie flat on whatever is there.
      const end = sit ? 25 + b : G - 5;
      for (const [x0, tone] of [[CX - 6, 3], [CX + 4, 1]] as const) {
        const inward = x0 < CX ? 1 : -1;
        P.rect(x0, 15 + b, x0 + 2, 21 + b, sp.tunic, tone);
        P.rect(x0 + inward, 21 + b, x0 + 2 + inward, end, sp.tunic, tone);
        P.bias = 0;
        P.rect(x0 + inward * (kneel ? 2 : 1), end, x0 + 2 + inward * (kneel ? 2 : 1) + (kneel ? 1 : 0), end + 2, sp.hand, tone === 3 ? 2 : 1);
        P.bias = bias;
      }
      P.bias = 0;
      if (sit && front && sp.armed) blade(CX - 7, end + 1.5, 15, -1.5);
      if (sit && sp.holds && (front || sp.holds !== 'lamb')) held(P, sp.holds, CX + 4, end + 1, 0, b, true);
      P.bias = bias;
    } else {
    P.rect(CX - 6, 15 + b + aL, CX - 4, 23 + b + aL, sp.tunic, 3);
    P.bias = 0;
    P.rect(CX - 6 - fat, 23 + b + aL - fat, CX - 4, 25 + b + aL + fat, sp.hand, 2);
    P.bias = bias;
    }
    if (!swingArm && !sit && !kneel) {
      P.rect(CX + 4, 15 + b + aR, CX + 6, 23 + b + aR, sp.tunic, 1);
      if (sp.armed) blade(CX + 5, 24 + b + aR, 3, 9);
      P.bias = 0;
      if (sp.holds && (front || sp.holds !== 'lamb')) held(P, sp.holds, CX + 5, 24 + b + aR, 0, b, false);
      if (sp.holds === 'buckets') held(P, sp.holds, CX - 5, 24 + b + aL, 0, b, false);
      P.rect(CX + 4, 23 + b + aR - fat, CX + 6 + fat, 25 + b + aR + fat, sp.hand, 1);
      P.bias = bias;
    }
    if (sp.mantle !== undefined) {
      P.bias = bias;
      // Round over the shoulders, the fur ragged along its edge.
      P.ell(CX, 15.5 + b, 7, 4.6, sp.mantle, 1);
      P.ell(CX - 0.5, 15 + b, 6, 3.8, sp.mantle, 2);
      for (const x of [-5.5, -2.5, 0.5, 3.5]) P.rect(CX + x, 19.5 + b, CX + x + 1.5, 21 + b, sp.mantle, 1);
    }
    if (sp.collar !== undefined && sp.mantle === undefined) P.rect(CX - 5, 14 + b, CX + 5, 17 + b, sp.collar, 2, 3);
    if (sp.scarf !== undefined) {
      // Wound twice, high; the end hangs down the front, or down the back.
      P.bias = bias;
      P.rect(CX - 4.5, 13.5 + b, CX + 4.5, 17 + b, sp.scarf, 2, 2, 1);
      P.rect(CX - 4.5, 15 + b, CX + 4.5, 15.6 + b, sp.scarf, 1);
      const tx = front ? CX + 1 : CX - 3;
      P.rect(tx, 17 + b, tx + 2, 24 + b, sp.scarf, front ? 2 : 1, 1);
      P.rect(tx, 24 + b, tx + 0.8, 25.5 + b, sp.scarf, 1);
      P.rect(tx + 1.2, 24 + b, tx + 2, 25.5 + b, sp.scarf, 1);
    }
    // head
    P.bias = 0;
    if (front) {
      if (sp.collar === undefined) P.rect(CX - 1, 14 + b, CX + 1, 15 + b, sp.skin, 1);
      P.rect(CX - hw, 8 + b, CX + hw, 13 + b, sp.skin, 2, 1);
      P.rect(CX - 2, 13 + b, CX + 2, 14 + b, sp.skin, 2);
      if (!lo) {
        P.rect(CX - 2, 11 + b, CX - 1, 12 + b, eye[0], eye[1]);
        P.rect(CX + 1, 11 + b, CX + 2, 12 + b, eye[0], eye[1]);
      }
      if (sp.beard) P.rect(CX - 2, 12.5 + b, CX + 2, 15 + b, sp.hair, 1);
      if (sp.hairStyle === 'crown') {
        P.rect(CX - hw, 7 + b, CX + hw, 10 + b, R.metal, 1, 1);
        P.rect(CX - 3, 5 + b, CX - 2, 7 + b, R.metal, 2);
        P.rect(CX - 0.5, 4 + b, CX + 0.5, 7 + b, R.metal, 2);
        P.rect(CX + 2, 5 + b, CX + 3, 7 + b, R.metal, 2);
      } else {
        P.rect(CX - 2, 7 + b, CX + 2, 8 + b, sp.hair, 3);
        P.rect(CX - hw, 8 + b, CX + hw, 10 + b, sp.hair, 2, 1);
        if (!lo) P.rect(CX - 3, 10 + b, CX - 2, 11 + b, sp.hair, 1);
        if (sp.hairStyle === 'long') {
          P.rect(CX - 4, 9 + b, CX - 3, 17 + b, sp.hair, 1);
          P.rect(CX + 3, 9 + b, CX + 4, 17 + b, sp.hair, 0);
        }
      }
    } else {
      P.rect(CX - 2, 13 + b, CX + 2, 15 + b, sp.skin, 1);
      if (sp.hairStyle === 'crown') {
        P.rect(CX - hw, 7 + b, CX + hw, 13 + b, R.metal, 1, 2);
        P.rect(CX - 3, 5 + b, CX - 2, 7 + b, R.metal, 2);
        P.rect(CX - 0.5, 4 + b, CX + 0.5, 7 + b, R.metal, 2);
        P.rect(CX + 2, 5 + b, CX + 3, 7 + b, R.metal, 2);
      } else {
        P.rect(CX - 2, 7 + b, CX + 2, 8 + b, sp.hair, 3);
        P.rect(CX - hw, 8 + b, CX + hw, 13 + b, sp.hair, 2, 2);
        if (sp.hairStyle === 'long') P.rect(CX - 4, 9 + b, CX + 4, 18 + b, sp.hair, 1, 2);
      }
    }
    if (sp.hood !== undefined) {
      if (front) {
        P.rect(CX - 4, 6 + b, CX + 4, 9 + b, sp.hood, 2, 2, 1);
        P.rect(CX - 5, 8 + b, CX - 3, 16 + b, sp.hood, 2);
        P.rect(CX + 3, 8 + b, CX + 5, 16 + b, sp.hood, 1);
        P.rect(CX - 3, 8.6 + b, CX + 3, 9.6 + b, R.cream, 3);
        P.rect(CX - 3.4, 9.4 + b, CX - 2.6, 14.4 + b, R.cream, 3);
        P.rect(CX + 2.6, 9.4 + b, CX + 3.4, 14.4 + b, R.cream, 2);
      } else {
        P.rect(CX - 4, 6 + b, CX + 4, 9 + b, sp.hood, 2, 2, 1);
        P.rect(CX - 5, 8 + b, CX + 5, 16.5 + b, sp.hood, 1, 2, 1);
      }
    }
    if (swingArm) {
      const [ax, ay] = [[CX + 7, 11], [CX + 9, 17], [CX + 6.5, 24]][f];
      const [sx, sy] = [[1.5, -9.5], [7, -5], [2.5, 10]][f];
      P.bias = bias;
      P.seg(CX + 4.5, 16.5, ax, ay, 2.6, sp.tunic, front ? 2 : 1);
      strike(ax, ay, sx, sy);
      P.bias = 0;
      P.ell(ax, ay, 1.4 + fat, 1.4 + fat, sp.hand, 2, true);
    }
  }
  const out = sp.outline ?? (outlined ? ([R.ink, 0] as [number, number]) : null);
  return raster(P.shapes, act === 'swing' && (sp.holds === 'axe' || sp.holds === 'spear') ? HW + 14 : HW, HH + HEAD, xs, CX, G + HEAD, out, size);
}

const WW = 34;
const WH = 21;

/** `how` it is held: 1 with its head up and its jaws open, 2 with them shut on something, 3 right down on its haunches, to spring. */
function wolf(frame: number, xs: number, outlined: boolean, F: number = R.fur, size = 1, eyes: number = R.blond, how = 0): Sprite {
  const P = new Pose();
  const f = frame & 3;
  const a = [2.6, 0.8, -2.6, -0.8][f];
  const c = [-2.6, -0.8, 2.6, 0.8][f];
  const b = f & 1 ? -1 : 0;
  const g = 20;
  // How far down its shoulders are.
  const fore = b + (how === 3 ? 4 : 0);
  // far legs
  P.seg(21.5, 13 + fore, 21.5 - a + (how === 3 ? 4 : 0), g - 1, 2, F, 0);
  P.seg(9, 13 + b, 9 - c, g - 1, 2.2, F, 0);
  // tail: thick, carried low
  P.seg(6.5, 10.5 + b, 2.8, 15 + b + (f & 1), 3.6, F, 1);
  P.ell(2.6, 15.6 + b + (f & 1), 1.5, 1.5, F, 3, true);
  // body
  if (how === 3) P.seg(9, 11 + b, 20, 14.6 + b, 6.4, F, 2);
  else P.ell(14.5, 11.2 + b, 8, 3.3, F, 2);
  P.ell(9, 11.6 + b, 4, 3.7, F, 2);
  P.ell(20.5, 11.4 + fore, 4.6, 4.3 - (how === 3 ? 0.8 : 0), F, 2);
  if (how !== 3) P.ell(13.5, 8.6 + b, 7.5, 1.3, F, 1, true);
  if (xs >= 1 && how !== 3) P.ell(15, 13.8 + b, 5.5, 1.2, F, 3, true);
  // neck ruff and head, carried low and forward: up, with the jaws apart, or right down between its paws
  const h = b + [0, -2.6, 0.6, 5][how];
  const x = [0, -0.6, 1.4, -0.4][how];
  const gape = how === 1 ? 2.6 : 0;
  P.seg(22, 9.8 + fore, 26 + x, 8.6 + h, 5.6, F, 2);
  if (xs >= 1) P.seg(22.5, 12.5 + fore, 25 + x, 11.5 + h, 2.4, F, 3);
  P.ell(27 + x, 8 + h, 3, 2.6, F, 2);
  if (gape) {
    P.rect(28 + x, 9 + h, 31 + x, 11.6 + h, R.red, 1);
    P.rect(30.6 + x, 9.6 + h, 31.4 + x, 11 + h, R.white, 2);
  }
  P.rect(28.5 + x, 7.8 + h, 32.5 + x, (gape ? 9.6 : 10) + h, F, xs >= 1 ? 3 : 2);
  P.rect(28 + x, 10 + h + gape * 0.7, 31.5 + x, 10.8 + h + gape * 0.7, F, 1);
  P.rect(31.5 + x, 7.8 + h, 32.5 + x, 8.8 + h, R.ink, 0);
  // (Its ears go back when it means it.)
  P.seg(25.3 + x, 6 + h, (how ? 22.8 : 24.8) + x, (how ? 4.8 : 3.8) + h, 1.8, F, 1);
  P.seg(27.3 + x, 5.8 + h, (how ? 25.2 : 27.8) + x, (how ? 4.2 : 3.6) + h, 1.8, F, 3);
  if (xs >= 1) P.rect(27.5 + x, 6.8 + h, 28.5 + x, 7.8 + h, eyes, eyes === R.blond || eyes === R.fire ? 3 : 0);
  // near legs
  const paw = 20.5 + a + (how === 3 ? 5 : 0);
  P.seg(20.5, 13.5 + fore, paw, g - 1, 2.2, F, 2);
  P.rect(paw - 1, g - 1, paw + 2, g, F, 3);
  P.seg(10, 13.5 + b, 10 + c, g - 1, 2.4, F, 2);
  P.rect(10 + c - 1, g - 1, 10 + c + 2, g, F, 3);
  return raster(P.shapes, how ? WW + 4 : WW, WH, xs, 16, g, outlined ? [R.ink, 0] : null, size);
}

/** A stag: long legs, a high neck, and antlers. */
function deer(frame: number, F: number, size: number): Sprite {
  const P = new Pose();
  P.dy = 6;
  const f = frame & 3;
  const a = [2.4, 0.7, -2.4, -0.7][f];
  const c = [-2.4, -0.7, 2.4, 0.7][f];
  const b = f & 1 ? -0.7 : 0;
  const g = 23;
  // far legs
  P.seg(20.5, 12 + b, 20.5 - a, g - 1, 1.5, F, 0);
  P.seg(9.5, 12 + b, 9.5 - c, g - 1, 1.6, F, 0);
  // scut
  P.ell(5.6, 9 + b, 1.5, 1.6, R.cream, 3, true);
  // body
  P.ell(14.5, 10.4 + b, 8, 3.3, F, 2);
  P.ell(9, 10.6 + b, 3.8, 3.4, F, 2);
  P.ell(20, 10 + b, 4, 3.6, F, 2);
  P.ell(14.5, 12.8 + b, 5.5, 1.2, R.cream, 2, true);
  // neck, head and antlers
  P.seg(21.5, 9 + b, 25, 3.4 + b, 3.4, F, 2);
  P.ell(26.6, 2.6 + b, 2.5, 2, F, 2);
  P.rect(28.2, 2.2 + b, 31.4, 4.2 + b, F, 3);
  P.rect(30.6, 2.2 + b, 31.4, 3 + b, R.ink, 0);
  P.rect(27.2, 1.6 + b, 28, 2.4 + b, R.ink, 0);
  P.seg(24.8, 1.6 + b, 23.4, 0.6 + b, 1.4, F, 1);
  P.seg(25.6, 1 + b, 24.2, -4.6 + b, 1.1, R.cream, 2);
  P.seg(24.6, -2.4 + b, 22.4, -4.2 + b, 1, R.cream, 2);
  P.seg(26.2, 1 + b, 27.6, -4.4 + b, 1.1, R.cream, 3);
  P.seg(27, -2 + b, 29.2, -3.8 + b, 1, R.cream, 3);
  // near legs
  P.seg(19.5, 12.5 + b, 19.5 + a, g - 1, 1.7, F, 2);
  P.rect(19.5 + a - 0.8, g - 1, 19.5 + a + 1.4, g, R.ink, 0);
  P.seg(10.5, 12.5 + b, 10.5 + c, g - 1, 1.8, F, 2);
  P.rect(10.5 + c - 0.8, g - 1, 10.5 + c + 1.4, g, R.ink, 0);
  return raster(P.shapes, WW, 30, 1, 16, g + 6, [R.ink, 0], size);
}

/** A sheep in her winter wool: a cloud on four short dark legs, with a dark face at the front of it. */
function sheep(frame: number, F: number, size: number): Sprite {
  const P = new Pose();
  P.dy = 2;
  const f = frame & 3;
  const a = [1.6, 0.5, -1.6, -0.5][f];
  const b = f & 1 ? -0.5 : 0;
  const g = 15;
  // far legs
  P.seg(14, 10 + b, 14 - a, g - 0.5, 1.3, R.fur, 0);
  P.seg(6.5, 10 + b, 6.5 + a, g - 0.5, 1.3, R.fur, 0);
  // wool, in lumps
  P.ell(10, 7.2 + b, 7.4, 4.2, F, 2);
  P.ell(4.6, 7.4 + b, 3.4, 3.6, F, 2);
  P.ell(8, 4.4 + b, 3.2, 2, F, 3);
  P.ell(13, 4.6 + b, 3, 2, F, 3);
  P.ell(15, 7 + b, 3, 3.6, F, 2);
  P.ell(9.6, 10.2 + b, 6, 1.4, F, 1, true);
  // face and ear
  P.ell(18.6, 4.6 + b, 2, 2.4, R.fur, 1);
  P.rect(19, 5 + b, 21, 7 + b, R.fur, 1);
  P.seg(17.4, 3 + b, 15.8, 3.8 + b, 1.2, R.fur, 0);
  P.ell(17.6, 2.4 + b, 1.6, 1.1, F, 3);
  P.rect(19, 3.8 + b, 19.8, 4.6 + b, R.ink, 0);
  // near legs
  P.seg(13, 10.5 + b, 13 + a, g - 0.5, 1.5, R.fur, 1);
  P.seg(7.6, 10.5 + b, 7.6 - a, g - 0.5, 1.5, R.fur, 1);
  return raster(P.shapes, 24, 19, 1, 11, g + 2, [R.ink, 0], size);
}

/** A bear: the wolf's box, filled a good deal fuller. Meant to be drawn large. */
function bear(frame: number, F: number, size: number, blind?: number): Sprite {
  const P = new Pose();
  const f = frame & 3;
  const a = [2, 0.6, -2, -0.6][f];
  const c = [-2, -0.6, 2, 0.6][f];
  const b = f & 1 ? -0.6 : 0;
  const g = 20;
  // far legs
  P.seg(21, 13 + b, 21 - a, g - 1, 3.2, F, 0);
  P.seg(9.5, 13 + b, 9.5 - c, g - 1, 3.4, F, 0);
  // stub of a tail
  P.ell(5, 9.6 + b, 1.5, 1.4, F, 1, true);
  // body: a barrel, with a hump over the shoulders
  P.ell(14.5, 10.6 + b, 8.6, 4.7, F, 2);
  P.ell(9, 11 + b, 4.8, 4.7, F, 2);
  P.ell(20, 9.4 + b, 5.2, 5.2, F, 2);
  P.ell(14, 6.6 + b, 6.5, 1.1, F, 3, true);
  P.ell(14.5, 14.2 + b, 6, 1.2, F, 1, true);
  // neck and head, carried low
  P.seg(22.5, 10 + b, 26.4, 10.6 + b, 6.6, F, 2);
  P.ell(25.4, 7 + b, 1.4, 1.4, F, 1, true);
  P.ell(27.4, 10.2 + b, 3.5, 3.3, F, 2);
  P.ell(28.4, 7 + b, 1.4, 1.4, F, 3, true);
  P.rect(29.4, 10.2 + b, 32.6, 12.8 + b, F, 3);
  P.rect(29.4, 12.8 + b, 31.8, 13.5 + b, F, 1);
  P.rect(31.6, 10.2 + b, 32.6, 11.3 + b, R.ink, 0);
  P.rect(28.2, 9 + b, 29.1, 9.9 + b, blind ?? R.ink, blind === undefined ? 0 : 3);
  // An old scar, from the brow to the jaw, over an eye gone white.
  if (blind !== undefined) P.seg(27, 7.4 + b, 28.2, 8.8 + b, 0.9, blind, 2), P.seg(28.8, 10.2 + b, 30, 13 + b, 0.9, blind, 2);
  // near legs
  P.seg(20, 13.5 + b, 20 + a, g - 1, 3.5, F, 2);
  P.rect(20 + a - 1.6, g - 1, 20 + a + 2.6, g, F, 1);
  P.seg(10.5, 13.5 + b, 10.5 + c, g - 1, 3.7, F, 2);
  P.rect(10.5 + c - 1.6, g - 1, 10.5 + c + 2.6, g, F, 1);
  return raster(P.shapes, WW, WH, 1, 16, g, [R.ink, 0], size);
}

/**
 * A hare: sitting tight in its form (frame 0 of anything but a run), or running, in long bounds.
 * `F` is the coat; the ear tips are black, winter and summer.
 */
function hare(frame: number, run: boolean, F: number, size: number): Sprite {
  const P = new Pose();
  P.dy = 2;
  const g = 11;
  const tip = R.ink;
  if (!run) {
    // Crouched: a round back, the haunch tucked under, ears laid along the back or up.
    P.ell(6, 8.2, 4.8, 2.9, F, 2);
    P.ell(4.4, 8.6, 3.3, 2.5, F, 2);
    P.ell(10.6, 6.6, 2.4, 2.1, F, 2);
    P.rect(12.4, 6.6, 13.4, 7.6, F, 3);
    P.seg(10, 5.2, 8.2, 1.6, 1.3, F, 3);
    P.seg(10.8, 5, 10.2, 1.2, 1.2, F, 2);
    P.rect(7.8, 1, 8.8, 2, tip, 0);
    P.rect(9.8, 0.6, 10.8, 1.6, tip, 0);
    P.rect(11.3, 6, 12.1, 6.8, tip, 0);
    P.ell(1.6, 7.6, 1.1, 1.1, R.white, 2, true);
    P.rect(8.2, 10.4, 11.6, g, F, 1);
    return raster(P.shapes, 16, 14, 1, 7, g + 2, [R.ink, 0], size);
  }
  // Running: stretched out and gathered in turn.
  const f = frame & 3;
  const reach = [1, 0.5, 0, 0.5][f];
  const lift = [-1.4, -0.6, 0, -0.6][f];
  P.ell(7.4, 7.4 + lift, 4.6 + reach * 1.4, 2.5 - reach * 0.3, F, 2);
  P.ell(12.3 + reach, 5.6 + lift, 2.2, 1.9, F, 2);
  P.seg(11.4 + reach, 4.6 + lift, 8.6 + reach, 2.6 + lift, 1.2, F, 3);
  P.rect(8 + reach, 2.2 + lift, 9 + reach, 3.2 + lift, tip, 0);
  P.rect(13.2 + reach, 5 + lift, 14 + reach, 5.8 + lift, tip, 0);
  P.ell(2.4 - reach, 6.6 + lift, 1, 1, R.white, 2, true);
  // Hind legs thrown back, forelegs reaching, or all four gathered under.
  P.seg(4.4 - reach, 8.6 + lift, 1 - reach * 2, g - 0.5, 1.6, F, 1);
  P.seg(10.6 + reach, 8.4 + lift, 13.2 + reach * 2.6, g - 0.5, 1.2, F, 2);
  return raster(P.shapes, 18, 14, 1, 8, g + 2, [R.ink, 0], size);
}

/** A rat: a round back, a long face, a bare tail behind; up on its hind legs to strike. */
function rat(frame: number, act: Act, F: number, size: number, eyes: number): Sprite {
  const P = new Pose();
  const f = frame & 3;
  const walk = act === 'walk';
  const a = walk ? [2, 0.6, -2, -0.6][f] : 0;
  const b = walk && f & 1 ? -0.5 : 0;
  const g = 16;
  const pink = R.skin;
  // How far the front of it is lifted.
  const up = act === 'swing' ? [5, 2.4, 0.6, 0.6][f] : 0;
  // the tail, in two bends
  P.seg(9, 13.4 + b, 4.4, 14.6, 1.7, pink, 1);
  P.seg(4.4, 14.6, 0.6, 12.6 - (f & 1), 1.2, pink, 2);
  // far legs
  P.seg(18.5 + a * 0.6, 12.4 + b - up, 19 - a + up * 0.4, g - 1 - up, 1.2, pink, 0);
  P.seg(10.6, 13 + b, 10.6 + a, g - 1, 1.6, F, 0);
  // body: the haunch high, the shoulders low
  P.ell(11, 10.8 + b, 5, 4.6, F, 2);
  P.ell(15.6, 11.2 + b - up * 0.5, 5, 3.6, F, 2);
  P.ell(13.4, 13.8 + b - up * 0.2, 4.6, 1.2, F, 3, true);
  // head: long, coming to a point
  P.ell(20.6, 10.6 + b - up, 2.8, 2.4, F, 2);
  P.seg(21.6, 11 + b - up, 25.4, 12.2 + b - up, 2, F, 3);
  P.rect(25, 11.6 + b - up, 26, 12.6 + b - up, pink, 3);
  P.ell(19.4, 7.8 + b - up, 1.7, 1.8, pink, 1);
  P.rect(21.8, 9.6 + b - up, 22.7, 10.5 + b - up, eyes, eyes === R.ink ? 0 : 3);
  if (up > 1) P.rect(23.4, 13 + b - up, 24.6, 14.6 + b - up, R.white, 2);
  // near legs
  P.seg(17.6, 13 + b - up * 0.7, 18 + a + up * 0.6, g - 1 - up, 1.4, pink, 2);
  P.seg(11.4, 13.4 + b, 11.4 - a, g - 1, 2, F, 1);
  P.rect(10.6 - a, g - 1, 13.6 - a, g, pink, 2);
  return raster(P.shapes, 28, 18, 1, 14, g, [R.ink, 0], size);
}

/** A fox: slight, on long dark legs, with a brush longer than its body that carries a white tip. Frame 0 of a swing is the pounce. */
function fox(frame: number, act: Act, F: number, size: number): Sprite {
  const P = new Pose();
  const f = frame & 3;
  const walk = act === 'walk';
  const a = walk ? [2.2, 0.7, -2.2, -0.7][f] : 0;
  const c = walk ? [-2.2, -0.7, 2.2, 0.7][f] : 0;
  const b = walk && f & 1 ? -0.6 : 0;
  const g = 15;
  const L = R.brown;
  if (act === 'swing') {
    // The pounce: up in an arc, forefeet together and down, the brush streaming.
    P.seg(5, 4, 0.5, 6.5, 3, F, 2);
    P.ell(0.8, 6.8, 1.4, 1.2, R.white, 2, true);
    P.ell(11, 5.5, 6, 2.6, F, 2);
    P.ell(17, 7.6, 2.4, 2.1, F, 2);
    P.rect(18.6, 8, 21, 9.4, F, 3);
    P.rect(20.2, 8, 21, 8.8, R.ink, 0);
    P.seg(15.8, 6, 15.6, 3.6, 1.4, F, 3);
    P.seg(16, 9, 18.6, g - 1, 1.2, L, 1);
    P.seg(7, 7, 3.5, 10.5, 1.2, L, 1);
    return raster(P.shapes, 24, 18, 1, 12, g + 2, [R.ink, 0], size);
  }
  const low = act === 'kneel' ? 1.6 : 0;
  // far legs
  P.seg(16.5, 10 + b + low, 16.5 - a, g - 1, 1.2, L, 0);
  P.seg(7.5, 10 + b + low, 7.5 - c, g - 1, 1.3, L, 0);
  // the brush, long and low, white at the tip
  P.seg(5, 8 + b + low, 0.6, 11.4 + b, 3.4, F, 2);
  P.ell(0.8, 11.6 + b, 1.6, 1.4, R.white, 2, true);
  // body, slim
  P.ell(11.5, 8.6 + b + low, 6, 2.4, F, 2);
  P.ell(12, 9.8 + b + low, 3.4, 1, R.cream, 2, true);
  // head: up and pointed, the ears large
  P.seg(16.2, 7.6 + b + low, 18.6, 5.4 + b + low * 1.4, 2.6, F, 2);
  P.ell(19.4, 5.2 + b + low * 1.4, 1.9, 1.6, F, 2);
  P.rect(20.6, 5.4 + b + low * 1.4, 23, 6.6 + b + low * 1.4, F, 3);
  P.rect(22.2, 5.4 + b + low * 1.4, 23, 6.2 + b + low * 1.4, R.ink, 0);
  P.rect(19.8, 4.4 + b + low * 1.4, 20.6, 5.2 + b + low * 1.4, R.ink, 0);
  P.seg(18.6, 3.8 + b + low * 1.4, 18.2, 1.4 + b + low * 1.4, 1.5, F, 3);
  P.seg(19.8, 3.8 + b + low * 1.4, 20.2, 1.6 + b + low * 1.4, 1.4, F, 1);
  // near legs
  P.seg(15.6, 10.4 + b + low, 15.6 + a, g - 1, 1.3, L, 1);
  P.seg(8.4, 10.4 + b + low, 8.4 + c, g - 1, 1.4, L, 1);
  return raster(P.shapes, 24, 16, 1, 12, g, [R.ink, 0], size);
}

/**
 * A bird of the snow country: on the ground (idle), head down at something (kneel), or in the
 * air (walk, its wings up and down by turns). `F` is the body, `T` the tail and flight feathers.
 */
function bird(frame: number, act: Act, F: number, T: number, size: number): Sprite {
  const P = new Pose();
  P.dy = 3;
  const g = 9;
  if (act === 'walk' || act === 'swing') {
    const up = (frame & 1) === 0;
    P.seg(6, 5, up ? 3.2 : 3.6, up ? 0 : 9.4, 2.2, T, 1);
    P.ell(6.4, 5.4, 3.8, 1.8, F, 2);
    P.seg(2.8, 5.2, 0.2, 4.6, 1.8, T, 1);
    P.ell(10.2, 4.8, 1.7, 1.5, F, 2);
    P.rect(11.6, 4.6, 13, 5.4, R.ink, 0);
    P.seg(6.6, 5, up ? 8.4 : 8.2, up ? -0.4 : 9.8, 2.2, T, 3);
    return raster(P.shapes, 14, 15, 1, 7, g + 3, [R.ink, 0], size);
  }
  const peck = act === 'kneel' ? 2.2 : 0;
  P.seg(3.4, 5.6, 0.4, 4 + peck * 0.4, 2, T, 1);
  P.ell(5.8, 6.2, 3.6, 2.6, F, 2);
  P.ell(9 + peck * 0.3, 4 + peck, 1.8, 1.7, F, 2);
  P.rect(10.5 + peck * 0.3, 3.8 + peck, 12 + peck * 0.3, 4.6 + peck, R.ink, 0);
  P.rect(9.2 + peck * 0.3, 3.2 + peck, 10 + peck * 0.3, 4 + peck, R.ink, 0);
  P.seg(5.4, 8.4, 5.2, g, 0.8, R.ink, 0);
  P.seg(6.6, 8.4, 6.9, g, 0.8, R.ink, 0);
  return raster(P.shapes, 13, 13, 1, 6, g + 3, [R.ink, 0], size);
}

/** A beast lying down: the legs folded out of sight under it, the body on the snow. */
function lying(s: Sprite, legs: number): Sprite {
  const h = Math.max(1, s.h - legs);
  return { ...s, h, cells: s.cells.slice(0, h * s.w), oy: Math.max(1, s.oy - legs) };
}

// ---------------------------------------------------------------------------------------------

function resolve(c: CharSpec): HumanSpec {
  const bald = c.hairStyle === 'bald';
  const hood = c.hairStyle === 'hood';
  return {
    skin: R[c.skin],
    hair: bald ? R[c.skin] : hood ? R[c.cloak ?? c.tunic] : R[c.hair],
    hairStyle: c.hairStyle === 'crown' ? 'crown' : c.hairStyle === 'long' || hood ? 'long' : 'short',
    beard: c.beard,
    tunic: R[c.tunic],
    legs: R[c.legs],
    boots: R[c.boots],
    collar: c.collar && R[c.collar],
    cloak: c.cloak && R[c.cloak],
    scarf: c.scarf && R[c.scarf],
    mantle: c.mantle && R[c.mantle],
    hand: R[c.mitts ?? c.skin],
    mitts: !!c.mitts,
    hood: c.hood && R[c.hood],
    rackets: c.rackets && R[c.rackets],
    mail: c.mail,
    dress: c.dress,
    apron: c.apron && R[c.apron],
    eyes: c.eyes && [R[c.eyes], 3],
    hunch: c.hunch,
    pack: c.pack,
    armed: c.armed,
    holds: c.holds,
    slung: c.slung,
    bias: c.bias,
    outline: c.outline && [R[c.outline], 1],
    ragged: c.ragged,
  };
}

/** Lay a standing sprite on its side, for the fallen. */
function fallen(s: Sprite): Sprite {
  const w = s.h;
  const h = s.w;
  const cells = new Uint8Array(w * h);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) cells[x * w + (s.h - 1 - y)] = s.cells[y * s.w + x];
  // Trim empty rows below so the body rests on the foot line.
  let bottom = h - 1;
  while (bottom > 0 && !cells.subarray(bottom * w, bottom * w + w).some((c) => c)) bottom--;
  return { w, h, ox: w >> 1, oy: bottom + 1, cells };
}

/** Bodies that come later than the rest, by name (greatbeasts.ts). */
export const bodies: Record<string, (frame: number, act: Act, spec: CharSpec) => Sprite> = {};
/** Which of those are drawn breathing, stood still or asleep: four frames of it. */
export const breathes = new Set<string>();
/** Those that throw no shadow, being under the ice, and are seen only where there is ice to see them through. */
export const sunk = new Set<string>();
/** And those whose height is a matter of what they are about: what is written over them goes above wherever they have got to. */
export const rears = new Set<string>();

/** The sprite for a character in a pose. Callers cache the result. */
export function charSprite(spec: CharSpec, facing: Facing, act: Act, frame: number): Sprite {
  // A guard is the middle of a swing, held.
  const pose: Action = act === 'walk' ? 'walk' : act === 'swing' || act === 'block' ? 'swing' : act === 'sit' || act === 'kneel' ? act : 'idle';
  if (act === 'block') frame = 1;
  const size = spec.size ?? 1;
  const late = bodies[spec.body ?? ''];
  if (late) return late(frame, act, spec);
  if (spec.body === 'hare' || spec.body === 'fox' || spec.body === 'bird') {
    const s = spec.body === 'hare' ? hare(frame, act === 'walk', R[spec.skin], size) : spec.body === 'fox' ? fox(frame, act === 'dead' ? 'idle' : act, R[spec.skin], size) : bird(frame, act === 'dead' ? 'idle' : act, R[spec.skin], R[spec.hair], size);
    if (act !== 'dead') return s;
    const cells = new Uint8Array(s.cells.length);
    for (let y = 0; y < s.h; y++) cells.set(s.cells.subarray(y * s.w, (y + 1) * s.w), (s.h - 1 - y) * s.w);
    return { ...s, cells, oy: s.h - 2 };
  }
  if (spec.body === 'wolf' || spec.body === 'bear' || spec.body === 'deer' || spec.body === 'sheep' || spec.body === 'rat') {
    const f = act === 'walk' ? frame : 1;
    const s = spec.body === 'rat' ? rat(act === 'swing' ? frame : f, act, R[spec.skin], size, R[spec.eyes ?? 'ink']) : spec.body === 'bear' ? bear(f, R[spec.skin], size, spec.eyes && R[spec.eyes]) : spec.body === 'deer' ? deer(f, R[spec.skin], size) : spec.body === 'sheep' ? sheep(f, R[spec.skin], size) : wolf(f, 1, true, R[spec.skin], size, spec.eyes && R[spec.eyes], act === 'swing' ? (frame > 2 ? (frame === 3 ? 3 : 2) : frame ? 2 : 1) : 0);
    // Lying down, for the night or out of the wind: the legs folded under.
    if (act === 'sit') return lying(s, Math.round((spec.body === 'deer' ? 9 : 5) * size));
    if (act !== 'dead') return s;
    // A dead beast lies on its back, legs up.
    const cells = new Uint8Array(s.cells.length);
    for (let y = 0; y < s.h; y++) cells.set(s.cells.subarray(y * s.w, (y + 1) * s.w), (s.h - 1 - y) * s.w);
    return { ...s, cells, oy: s.h - 3 };
  }
  const s = human(resolve(spec), act === 'dead' ? 'side' : facing, frame, pose, 1, true, size);
  return act === 'dead' ? fallen(s) : s;
}
