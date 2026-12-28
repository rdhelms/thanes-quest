// Dragons, which are too big and too much looked at to be put together out of the ovals and strokes the
// other beasts are (doll.ts). A dragon is made of tubes along curves, each lit as the round thing it is, and
// scaled along its length; of the skin of a wing stretched between its fingers; and of a head.

import type { Sprite } from './doll';
import { vnoise } from './noise';
import { R } from './palette';
import type { Act } from './types';

export type Pt = [x: number, y: number, r: number];
export type XY = [number, number];
export const cell = (ramp: number, tone: number): number => 1 + ramp * 4 + tone;
/** What a dragon is covered with, dark to light, out of whichever ramps have the colours. */
export type Ladder = number[];
export const LADDERS = {
  black: [cell(R.ink, 0), cell(R.stone, 0), cell(R.rock, 0), cell(R.stone, 1), cell(R.stone, 2), cell(R.rock, 1), cell(R.rock, 2), cell(R.grey, 3)],
  red: [cell(R.ink, 0), cell(R.fire, 0), cell(R.red, 0), cell(R.red, 1), cell(R.red, 2), cell(R.red, 3), cell(R.ginger, 3), cell(R.blush, 2)],
  pale: [cell(R.ink, 0), cell(R.stone, 2), cell(R.snow, 0), cell(R.moon, 0), cell(R.snow, 1), cell(R.moon, 1), cell(R.moon, 2), cell(R.white, 2)],
  fire: [cell(R.fire, 0), cell(R.red, 1), cell(R.red, 2), cell(R.fire, 1), cell(R.fire, 2), cell(R.gold, 3), cell(R.fire, 3)],
  cold: [cell(R.glow, 0), cell(R.glow, 1), cell(R.glow, 1), cell(R.glow, 2), cell(R.ice, 2), cell(R.glow, 3), cell(R.glow, 3)],
  gold: [cell(R.chestnut, 0), cell(R.gold, 0), cell(R.gold, 0), cell(R.gold, 1), cell(R.gold, 2), cell(R.gold, 3), cell(R.fire, 3)],
  skinred: [cell(R.ink, 0), cell(R.fire, 0), cell(R.red, 0), cell(R.red, 1), cell(R.red, 2), cell(R.fire, 1), cell(R.fire, 2)],
  skinblue: [cell(R.ink, 0), cell(R.blue, 0), cell(R.blue, 1), cell(R.blue, 2), cell(R.water, 2), cell(R.ice, 1), cell(R.glow, 3)],
  horn: [cell(R.ink, 0), cell(R.leather, 1), cell(R.earth, 1), cell(R.cream, 0), cell(R.cream, 1), cell(R.cream, 2)],
} satisfies Record<string, Ladder>;
const INK = cell(R.ink, 0);
/** What something is covered with, where that is not the same all over: by the spot, how light it is there, and which way up it is (-1 the top of it). */
export type Hide = (x: number, y: number, s: number, up: number) => [Ladder, number];

/** A smooth way through some points, a step to a pixel or so. */
function curve(pts: Pt[]): Pt[] {
  const out: Pt[] = [];
  const at = (i: number): Pt => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as Pt);
    }
  }
  return [...out, pts[pts.length - 1]];
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export class Beast {
  cells: Uint8Array;
  /** How far down everything is put, to leave room over it. */
  dy = 0;
  constructor(readonly w: number, readonly h: number) {
    this.cells = new Uint8Array(w * h);
  }
  /** Put a shade (0 to 1) of something at a pixel, two neighbours of its ladder mixed where it falls between. */
  put(x: number, y: number, l: Ladder, s: number): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const p = Math.max(0, Math.min(0.999, s)) * (l.length - 1);
    const i = Math.floor(p);
    this.cells[y * this.w + x] = l[i + ((p - i - 0.25) * 2 > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0)];
  }
  /** Draw a part from what says how light it is where (null where it isn't), with a dark line where it goes over another. */
  part(x0: number, y0: number, x1: number, y1: number, on: (x: number, y: number) => [Ladder, number] | null, line = true): void {
    const [a, b, c, d] = [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0 + this.dy)), Math.min(this.w - 1, Math.ceil(x1)), Math.min(this.h - 1, Math.ceil(y1 + this.dy))];
    const mine = new Set<number>();
    for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) {
      const m = on(x + 0.5, y + 0.5 - this.dy);
      if (m) mine.add(y * this.w + x), this.put(x, y, m[0], m[1]);
    }
    if (line) for (const i of mine) for (const j of [i - 1, i + 1, i - this.w, i + this.w]) if (!mine.has(j) && this.cells[j]) this.cells[j] = INK;
  }
  /**
   * A round length of dragon. `dim` is how much darker for being on the far side; `scale` how long its scales
   * are; `belly`, the plates along the underside of it, and how far up they come.
   */
  tube(pts: Pt[], l: Ladder, o: { dim?: number; scale?: number; belly?: Ladder; up?: number; under?: 1 | -1; rings?: number; line?: boolean; hot?: Ladder; hide?: Hide } = {}): Pt[] {
    const c = curve(pts);
    const far = Math.max(...c.map((p) => p[2])) + 1;
    const run: number[] = [0];
    for (let i = 1; i < c.length; i++) run.push(run[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    const xs = c.map((p) => p[0]), ys = c.map((p) => p[1]);
    this.part(Math.min(...xs) - far, Math.min(...ys) - far, Math.max(...xs) + far, Math.max(...ys) + far, (x, y) => {
      let best = -1, k = 0;
      for (let i = 0; i < c.length; i++) {
        const r = c[i][2];
        const q = 1 - ((x - c[i][0]) ** 2 + (y - c[i][1]) ** 2) / (r * r);
        if (q > best) (best = q), (k = i);
      }
      if (best < 0) return null;
      const [cx, cy, r] = c[k];
      const [nx, ny, nz] = [(x - cx) / r, (y - cy) / r, Math.sqrt(best)];
      const [p, q] = [c[Math.max(0, k - 1)], c[Math.min(c.length - 1, k + 1)]];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const side = ((q[0] - p[0]) * ny - (q[1] - p[1]) * nx) / len; // -1 along the back of it, 1 along the belly
      let s = 0.4 + 0.42 * (-0.45 * nx - 0.8 * ny) + 0.2 * (nz - 0.5) - (o.dim ?? 0);
      const u = run[k];
      const v = side * (o.under ?? 1);
      if (o.belly && v > (o.up ?? 0.45)) {
        const band = u % 5;
        return [o.belly, (o.dim ? 0.25 : 0.62) + 0.25 * nz - 0.3 * (v - 0.45) - (band < 1.2 ? 0.45 : band > 4 ? -0.12 : 0)];
      }
      if (o.rings) s += u % o.rings < 1 ? -0.22 : 0.03;
      if (o.scale) {
        const n = o.scale;
        const row = Math.floor((Math.asin(Math.max(-1, Math.min(1, v))) * r) / (n * 0.72) + 40);
        const inRow = ((Math.asin(Math.max(-1, Math.min(1, v))) * r) / (n * 0.72) + 40) % 1;
        const inLen = (u / n + (row & 1) * 0.5) % 1;
        const edge = Math.abs(inRow - 0.5) * 2;
        // Each is lit where it stands up, and dark where the next one goes over it.
        s += inLen > 0.8 - edge * 0.35 && inLen < 1.02 - edge * 0.25 ? -0.17 : inLen > 0.35 && inLen < 0.7 && edge < 0.6 ? 0.09 : 0;
        if (o.hot && v > 0.05 && inLen > 0.86 - edge * 0.3 && (Math.floor(u / n) * 7 + row * 5) % 4 === 0) return [o.hot, 0.55];
      }
      return o.hide ? o.hide(x, y, s, ny) : [l, s];
    }, o.line ?? true);
    return c;
  }
  /** A flat shape with straight sides, shaded by `s`. */
  poly(pts: XY[], on: (x: number, y: number) => [Ladder, number], line = true): void {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    this.part(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if (pts[i][1] > y !== pts[j][1] > y && x < ((pts[j][0] - pts[i][0]) * (y - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) inside = !inside;
      return inside ? on(x, y) : null;
    }, line);
  }
  /** Spines down the back of a length of it. */
  spines(c: Pt[], from: number, to: number, step: number, tall: (t: number) => number, l: Ladder, under: 1 | -1 = 1, dim = 0): void {
    for (let i = Math.floor(from * (c.length - 1)); i <= to * (c.length - 1); i += step) {
      const [p, q, m] = [c[Math.max(0, i - 1)], c[Math.min(c.length - 1, i + 1)], c[i]];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [tx, ty] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
      const [nx, ny] = [ty * under, -tx * under];
      const h = tall(i / (c.length - 1));
      const [bx, by] = [m[0] + nx * (m[2] - 1.5), m[1] + ny * (m[2] - 1.5)];
      const w = Math.min(3, 1 + h * 0.3);
      this.poly([[bx - tx * w, by - ty * w], [bx + tx * w, by + ty * w], [bx + nx * (h + 1.5) - tx * h * 0.75, by + ny * (h + 1.5) - ty * h * 0.75]], (x, y) => [l, 0.42 + (0.4 * ((x - bx) * nx + (y - by) * ny)) / (h + 2) - dim]);
    }
  }
  /** A wing: skin between the arm and the fingers, hung in scallops, lit through where the light is behind it. */
  wing(root: XY, elbow: XY, wrist: XY, tips: XY[], back: XY, bone: Ladder, skin: Ladder, dim = 0): void {
    const ribs: [XY, XY][] = tips.map((t) => [wrist, t]);
    ribs.push([elbow, back]);
    const bow = (a: XY, b: XY, into: XY, much: number): XY[] => [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((t) => {
      const k = Math.sin(t * Math.PI) * much;
      const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return [x + (into[0] - x) * k, y + (into[1] - y) * k];
    });
    for (let i = 0; i + 1 < ribs.length; i++) {
      const [[o0, a], [o1, b]] = [ribs[i], ribs[i + 1]];
      const inner: XY = [(o0[0] + o1[0]) / 2, (o0[1] + o1[1]) / 2];
      const [ax, ay, bx, by] = [a[0] - inner[0], a[1] - inner[1], b[0] - inner[0], b[1] - inner[1]];
      const t0 = Math.atan2(ay, ax);
      let span = Math.atan2(by, bx) - t0;
      if (span > Math.PI) span -= 2 * Math.PI;
      if (span < -Math.PI) span += 2 * Math.PI;
      const long = (Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2;
      this.poly([o0, ...bow(a, b, inner, 0.24), o1], (x, y) => {
        let t = Math.atan2(y - inner[1], x - inner[0]) - t0;
        if (t > Math.PI) t -= 2 * Math.PI;
        if (t < -Math.PI) t += 2 * Math.PI;
        const f = Math.max(0, Math.min(1, t / span));
        const out = Math.hypot(x - inner[0], y - inner[1]) / long;
        const vein = Math.abs(((f * 3 + out * 0.5) % 1) - 0.5) < 0.05 && out > 0.3 ? -0.1 : 0;
        return [skin, 0.24 + 0.36 * Math.sin(f * Math.PI) * (0.4 + out * 0.6) + 0.16 * (1 - f) + vein - dim];
      });
    }
    this.poly([root, elbow, back, [root[0] - 6, root[1] + 8]], () => [skin, 0.22 - dim]);
    for (const [k, [o, t]] of ribs.entries()) this.tube([[o[0], o[1], 1.9], [(o[0] + t[0]) / 2 + (k < tips.length ? 1 : 0), (o[1] + t[1]) / 2 - 1.5, 1.4], [t[0], t[1], 0.7]], bone, { dim, line: false });
    this.tube([[root[0], root[1], 5], [(root[0] + elbow[0]) / 2 - 1, (root[1] + elbow[1]) / 2, 4], [elbow[0], elbow[1], 3]], bone, { dim, scale: 3 });
    this.tube([[elbow[0], elbow[1], 3.2], [(wrist[0] + elbow[0]) / 2 - 1, (wrist[1] + elbow[1]) / 2, 2.4], [wrist[0], wrist[1], 2.2]], bone, { dim });
    this.tube([[wrist[0], wrist[1], 1.6], [wrist[0] + 4, wrist[1] - 2, 1.2], [wrist[0] + 6, wrist[1] + 1, 0.6]], LADDERS.horn, { dim, line: false });
  }
  /** A leg: from the shoulder or the haunch, to a bend, to the ankle, to the ground; and claws. */
  leg(a: Pt, b: Pt, c: Pt, foot: XY, l: Ladder, dim: number, scale: number, claw = 1): void {
    const [x, y] = foot;
    this.tube([b, c, [x - 1, y - 2.6, c[2] * 0.95]], l, { dim: dim + 0.04, scale });
    for (let k = 0; k < 3; k++) {
      const s = 3 + k * 2.6 * claw;
      this.tube([[x - 1, y - 2.6, 2.3 * claw], [x + s - 1, y - 1.9, 1.7 * claw]], l, { dim: dim + 0.02 * (2 - k), line: k > 0 });
      this.tube([[x + s, y - 1.9, 1.3 * claw], [x + s + 2.4 * claw, y - 0.9, 0.7]], LADDERS.horn, { dim: dim * 0.8 - 0.1, line: false });
    }
    this.tube([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], b], l, { dim, scale });
  }
  /** The line round the whole of it. */
  done(ox: number, oy: number): Sprite {
    const src = this.cells.slice();
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x;
      if (!src[i] && ((x && src[i - 1]) || (x < this.w - 1 && src[i + 1]) || (y && src[i - this.w]) || (y < this.h - 1 && src[i + this.w]))) this.cells[i] = INK;
    }
    return { w: this.w, h: this.h, ox, oy, cells: this.cells };
  }
}

interface Look { hide: Ladder; belly: Ladder; hot: Ladder; skin: Ladder }

/** A dragon's head, from where the neck comes into it, looking along `lean` (0 is level). */
function head(b: Beast, x: number, y: number, k: number, look: Look, o: { gape?: number; horns?: 'swept' | 'antler' | 'crown'; asleep?: boolean; beard?: boolean } = {}): void {
  const { hide, hot } = look;
  const H = LADDERS.horn;
  const g = (o.gape ?? 0.35) * k;
  const at = (u: number, v: number): XY => [x + u * k, y + v * k];
  const T = (pts: [number, number, number][], l: Ladder, q: Parameters<Beast['tube']>[2] = {}): void => void b.tube(pts.map(([u, v, r]) => [...at(u, v), r * k] as Pt), l, q);
  // the horn on the far side
  if (o.horns === 'antler') {
    T([[-1, -5, 1.1], [-5, -11, 1], [-6, -18, 0.8], [-3, -23, 0.5]], H, { dim: 0.25 });
    T([[-5.4, -14, 0.8], [-10, -17, 0.6], [-12, -21, 0.4]], H, { dim: 0.25, line: false });
  } else T([[-1, -4.6, 1.7], [-7, -8.4, 1.4], [-13, -9.4, 1], [-18, -7.6, 0.4]], H, { dim: 0.25, rings: 2.2 });
  // jaw, and what is behind the teeth
  T([[-2, 3.4, 2.6], [5, 5 + g * 0.8, 2.2], [12, 5.6 + g * 1.9, 1.6], [16.4, 5 + g * 2.5, 1]], hide, { dim: 0.12 });
  if (g > 0.2 && !o.asleep) b.poly([at(1, 1.4), at(16.4, 2.6), at(15.6, 4.6 + g * 2.1), at(8, 4.6 + g), at(1, 3)], (px) => [hot, 0.95 - (px - x) / (30 * k)], false);
  if (!o.asleep) for (let i = 0; i < 4; i++) {
    const u = 6 + i * 2.8;
    b.poly([at(u, 4 + (g * (0.8 + i * 0.5))), at(u + 1.5, 4 + (g * (0.9 + i * 0.5))), at(u + 1, 1.7 + g * (0.6 + i * 0.4))], () => [H, 0.95], false);
  }
  // the skull, and the snout drawn out of it
  T([[-3, 0.4, 4.6], [1.6, -1, 4.9], [6, -0.6, 3.7], [11, 0.4, 2.8], [15.6, 0.9, 2.5]], hide, { scale: 2.6 * k });
  T([[14.6, -0.9, 1.4], [17, -0.4, 1.5]], hide, { dim: -0.12, line: false });
  // teeth over the lip
  for (let i = 0; i < 5; i++) {
    const u = 5 + i * 2.6;
    const long = i === 4 ? 3.2 : i === 2 ? 2.6 : 1.8;
    if (!o.asleep || i % 2 === 0) b.poly([at(u, 2.4), at(u + 1.7, 2.6), at(u + 1, 2.4 + long)], () => [H, 0.98], false);
  }
  // a ridge of small horns down the nose, and spikes off the cheek
  for (let i = 0; i < 3; i++) b.poly([at(7 + i * 3, -3.2 + i * 0.7), at(9.4 + i * 3, -2.6 + i * 0.7), at(6.6 + i * 3, -5.6 + i * 1.1)], () => [hide, 0.72], false);
  for (const [u, v, l] of [[-2, 3.4, 6], [-3.6, 1, 7], [-0.5, 5.4, 4]]) b.poly([at(u + 1, v - 1.3), at(u + 1, v + 1.3), at(u - l, v + 1.6)], (px) => [H, 0.55 + (x + u * k - px) / (22 * k)]);
  // the brow, over an eye with a light in it
  const [ex, ey] = at(3.4, -1.7);
  if (o.asleep) b.poly([at(1.8, -1.4), at(6, -0.6), at(6, 0.1), at(1.8, -0.6)], () => [hide, 0], false);
  else {
    b.poly([at(1.4, -2.7), at(6.6, -1.1), at(5, 0.4), at(2, -0.2)], () => [hide, 0], false);
    b.part(ex - 0.2 * k, ey - 0.4 * k, ex + 2 * k, ey + 1.1 * k, (px, py) => ((px - ex - 0.9 * k) ** 2 + ((py - ey - 0.5 * k) * 1.5) ** 2 < (1.75 * k) ** 2 ? [hot, 0.92] : null), false);
    b.cells[Math.round(ey + 0.4 * k + b.dy) * b.w + Math.round(ex + 1.1 * k)] = INK;
  }
  T([[-0.6, -3.4, 1.7], [3, -3.2, 1.7], [7, -1.6, 1]], hide, { dim: -0.2 });
  b.poly([at(15.8, -0.5), at(17.4, -0.1), at(16.4, 0.7)], () => [hide, 0], false);
  // the near horn
  if (o.horns === 'antler') {
    T([[-1.6, -4, 1.7], [-7, -9, 1.5], [-10, -15.6, 1.2], [-8.6, -22, 0.6]], H);
    T([[-8.6, -12, 1.1], [-14.6, -13.6, 0.9], [-18.6, -18, 0.5]], H, { line: false });
    T([[-4.6, -7, 1], [-3, -11.6, 0.8], [0, -14.6, 0.4]], H, { line: false });
  } else {
    T([[-1.6, -3.6, 2.3], [-8, -6.4, 2], [-14.6, -6.6, 1.5], [-21, -3.4, 0.5]], H, { rings: 2.6 });
    if (o.horns === 'crown') T([[-2.6, -1.2, 1.6], [-8, -1.6, 1.3], [-14, 1, 0.5]], H, { rings: 2.6 });
  }
  if (o.beard) for (const [u, v, l] of [[6, 7, 6], [3, 6.4, 8], [0, 6, 7]]) b.poly([at(u - 1, v + g), at(u + 1.4, v + g), at(u - 3.4, v + l + g)], (_x, py) => [H, 0.8 - (py - y) / (40 * k)]);
}

const LOOKS: Record<string, Look> = {
  cinder: { hide: LADDERS.black, belly: LADDERS.fire, hot: LADDERS.fire, skin: LADDERS.skinred },
  long: { hide: LADDERS.red, belly: LADDERS.gold, hot: LADDERS.fire, skin: LADDERS.skinred },
  drift: { hide: LADDERS.pale, belly: LADDERS.cold, hot: LADDERS.cold, skin: LADDERS.skinblue },
};

/** Smoke, a puff at a time, going up from (x, y) as it is breathed out: drawn when the rest is done, with no line round it. */
function smokes(s: Sprite, x: number, y: number, frame: number): Sprite {
  for (let k = 0; k < 3; k++) {
    const t = k + (frame & 3) / 4;
    const [cx, cy, r] = [x + 3 * Math.sin(t * 2.4) + t * 1.4, y - t * 9, 2 + t * 1.8];
    for (let dy = -5; dy <= 5; dy++) for (let dx = -6; dx <= 6; dx++) {
      const [px, py] = [Math.round(cx + dx), Math.round(cy + dy)];
      const d = (dx * dx + dy * dy * 1.6) / (r * r);
      if (d < 1 && px >= 0 && px < s.w && py >= 0 && !s.cells[py * s.w + px] && (BAYER[(py & 3) * 4 + (px & 3)] + 0.5) / 16 < 1.3 - t * 0.3) s.cells[py * s.w + px] = cell(R.grey, dy < 0 ? 3 : 2);
    }
  }
  return s;
}

/** The breath of the pale one, faint to fierce. */
const COLD: Ladder = [cell(R.glow, 0), cell(R.glow, 1), cell(R.glow, 1), cell(R.glow, 2), cell(R.glow, 3), cell(R.ice, 3), cell(R.white, 2)];

/** Fire, out of a mouth at (x0, y0), down to the ground (y1) in front of it, and along that as far as x1. `t` is how it flickers. */
function jet(s: Sprite, x0: number, y0: number, x1: number, y1: number, t: number, l: Ladder): Sprite {
  // Where it meets the ground, and how much of it has gone by then.
  const mx = x0 + (y1 - y0) * 0.06;
  const down = Math.hypot(mx - x0, y1 - y0);
  const all = down + x1 + 12 - mx;
  const [ux, uy] = [(mx - x0) / down, (y1 - y0) / down];
  /** How hot it is, so far along it and so far off the middle of it. */
  const heat = (u: number, v: number, wide: number): number => {
    const lick = vnoise(u * 9 - t * 1.7, v * 0.16 + t, 41) + 0.5 * vnoise(u * 20 - t * 2.6, v * 0.4, 43) - 0.75;
    return 1.12 - Math.abs(v) / wide - 1.5 * Math.max(0, u - 0.78) + lick * (0.35 + u * 0.8);
  };
  for (let y = 0; y < s.h; y++) for (let x = Math.floor(x0); x < s.w; x++) {
    const a = (x - x0) * ux + (y - y0) * uy;
    let h = a >= 0 && a <= down + 4 ? heat(a / all, (y - y0) * ux - (x - x0) * uy, 2.5 + 15 * (a / all) ** 0.7) : 0;
    // Along the ground it stands up in flames, higher the further it has gone.
    if (x > mx - 24) h = Math.max(h, heat((down + x - mx) / all, y - y1, y > y1 ? 5 : (9 + 24 * Math.min(1, (x - mx + 24) / 34)) * (0.45 + 1.1 * vnoise(x * 0.17 - t * 3, t, 47))));
    if (h < 0.24) continue;
    const q = Math.max(0, Math.min(0.999, (h - 0.2) * 1.15)) * (l.length - 1);
    s.cells[y * s.w + x] = l[Math.floor(q) + ((q % 1 - 0.25) * 2 > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0)];
  }
  return s;
}

/**
 * The wyrm of the Cinder Country: black, winged, on four legs, with the fire showing through its chest. What it
 * does in a fight is drawn three frames to each thing (MoveDef.pose): gathering itself for it, doing it, and what
 * is left of that; first the bite, then the fire, then the tail. Standing, or asleep, it breathes.
 */
export function wyrm(frame: number, act: Act): Sprite {
  const L = LOOKS.cinder;
  const b = new Beast(272, 126);
  b.dy = 8;
  const g = 112;
  const f = frame & 3;
  const breath = act === 'idle' || act === 'sit' ? [0, 0.8, 1.4, 0.7][f] : 0;
  if (act === 'sit' || act === 'dead') {
    // Down along the ground, with its legs folded to its sides and its wings shut. The fire is out, in a dead one.
    const dead = act === 'dead';
    const [belly, hot] = dead ? [OUT, OUT] : [L.belly, L.hot];
    b.wing([100, 88], [112, 74 - breath], [96, 62 - breath], [[66, 66], [50, 76], [42, 88]], [70, 92], L.hide, L.skin, 0.16);
    const tail = b.tube([[58, 97, 12], [42, 102, 9.4], [26, 105, 7], [12, 104, 5], [4, 96, 3.4], [8, 88, 2.2], [15, 86, 1.4]], L.hide, { scale: 5, belly, up: 0.8, under: -1 });
    b.spines(tail, 0.02, 0.9, 6, (t) => 7.5 - t * 4, L.hide, -1);
    b.poly([[13, 88], [18, 77], [27, 81], [21, 85], [26, 92], [14, 89]], (x) => [L.hide, 0.3 + (x - 14) / 34]);
    const body = b.tube([[58, 98 - breath, 13], [74, 97 - breath, 13.4], [92, 96 - breath, 15.4], [102, 97, 13]], L.hide, { scale: 5.4, belly, up: 0.82, hot });
    b.spines(body, 0, 0.7, 7, () => 7, L.hide);
    const neck = b.tube([[100, 97, 13], [115, 101, 10], [128, 103, 8], [140, 102, 6.6]], L.hide, { scale: 4.4, belly, up: 0.62, hot });
    b.spines(neck, 0.1, 0.92, 6, (t) => 7 - t * 2, L.hide);
    b.leg([60, 98, 11.6], [74, 103, 7], [66, 107, 4.6], [72, g], L.hide, -0.04, 4.6);
    b.leg([98, 98, 9], [92, 106, 6], [104, 108, 4.4], [110, g], L.hide, -0.04, 4.6);
    head(b, 143, 102, 1.45, { ...L, hot }, { gape: dead ? 0.5 : 0, horns: 'crown', asleep: true });
    b.wing([92, 88], dead ? [80, 74] : [74, 72 - breath], dead ? [66, 92] : [100, 62 - breath], dead ? [[40, 84], [22, 94], [16, 106], [30, 112]] : [[52, 66 - breath], [32, 78], [24, 92], [34, 104]], dead ? [60, 108] : [54, 102], L.hide, L.skin);
    const s = b.done(84, g + b.dy);
    return dead ? s : smokes(s, 169, 98, f);
  }
  const w = blow(frame, act);
  const { bite, fire, lash, at } = w;
  // Its feet, in a walk: a corner of it at a time, and the wing going with it.
  const step = (k: number): [number, number] => (act === 'walk' ? STEP[(f + k) & 3] : [0, 0]);
  const bob = act === 'walk' && f & 1 ? -1.4 : 0;
  const low = (bite || fire) && at ? 3 : (bite || fire) ? -2 : 0;
  const on = (bite && at ? 5 : 0) + (lash && !at ? -4 : 0);
  const y = bob - breath * 0.6;
  // How far up its wings are.
  const up = act === 'walk' ? [0, 3, 6, 3][f] : act === 'swing' ? (at ? -4 : 8) : breath * 2.4;
  const legs = (near: boolean): void => {
    const dim = near ? -0.04 : 0.2;
    const [h, a] = near ? [step(0), step(2)] : [step(2), step(0)];
    const [hx, ax, r, d] = near ? [61, 98, 1, 0] : [69, 107, 0.77, -2];
    b.leg([hx, 75 + y, 10.6 * r], [hx + (near ? 12 : 16) + h[0] * 0.5, 90 + d + y * 0.5, 6 * r], [hx + (near ? -1 : 6) + h[0], 100 + d + h[1], 4.2 * r], [hx + (near ? 1 : 9) + h[0], g + d + h[1]], L.hide, dim, 4.4);
    b.leg([ax + on, 74 + y + low, 9.4 * r], [ax - (near ? 6 : 1) + a[0] * 0.5 + on, 90 + d + y * 0.5, 5.6 * r], [ax + (near ? -1 : 6) + a[0], 101 + d + a[1], 4 * r], [ax + (near ? 0 : 8) + a[0], g + d + a[1]], L.hide, dim, 4.4);
  };
  b.wing([98 + on, 62 + y + low], [106 + on, 40 - up * 0.4], [118 + on, 14 - up], [[92, 5 - up], [70, 10 - up], [62, 28 - up * 0.6]], [76, 54], L.hide, L.skin, 0.14);
  legs(false);
  const swish = act === 'walk' ? [0, 3, 0, -3][f] : 0;
  /** The tail: behind it; up, to be brought round; or brought round, along the ground in front of everything. */
  const tail = (pts: Pt[], tip: XY[]): void => {
    const under = lash && at ? 1 : -1;
    const c = b.tube(pts, L.hide, { scale: 5, belly: L.belly, up: 0.74, under });
    b.spines(c, 0.02, 0.9, 6, (t) => 7.5 - t * 4, L.hide, under);
    b.poly(tip, (x) => [L.hide, 0.3 + Math.abs(x - tip[0][0]) / 34]);
  };
  if (lash && !at) tail([[60, 72 + y, 11.4], [42, 70, 9], [24, 58, 7], [14, 40, 5], [18, 24, 3.6], [28, 18, 2.4], [35, 20, 1.4]], [[33, 18], [44, 14], [47, 24], [41, 22], [38, 29], [33, 21]]);
  else if (!lash) tail([[60, 72 + y, 11.4], [44, 84, 9], [28, 100, 7], [14, 100 - swish, 5], [6, 90 - swish, 3.6], [9, 79 - swish, 2.4], [16, 75 - swish, 1.4]], ([[14, 77], [20, 66], [28, 71], [22, 75], [27, 81], [15, 78]] as XY[]).map(([x, v]) => [x, v - swish]));
  const body = b.tube([[58, 70 + y, 11.6], [74, 68 + y, 11.6 + breath * 0.3], [92 + on, 67 + y + low, 14.6 + breath * 0.5], [101 + on, 64 + y + low, 13.6]], L.hide, { scale: 5.4, belly: L.belly, up: 0.7, hot: L.hot });
  b.spines(body, 0, 0.7, 7, () => 7, L.hide);
  // The neck: up, in a curve; drawn back; thrown out at whoever is there; or brought down level, for the fire.
  const nod = act === 'walk' ? [0, 1.5, 0, -1.5][f] : breath;
  const way: Pt[] = bite && at ? [[104, 67 + y, 13.8], [119, 66, 10.8], [131, 64, 8.6], [141, 65, 7.4], [150, 71, 6.6]]
    : fire && at ? [[99, 67 + y, 13.8], [114, 60, 11.2], [124, 48, 9.4], [131, 41, 8], [140, 43, 6.8]]
    : (bite || fire) ? [[99, 62 + y, 13.8], [110, 50, 11.4], [110, 36, 9.4], [105, 24, 8], [111, 14, 6.8]]
    : [[99, 64 + y, 13.8], [112, 55 + y, 10.8], [117, 42 + nod * 0.4, 8.6], [118, 29 + nod * 0.7, 7.4], [127, 21 + nod, 6.6]];
  const neck = b.tube(way, L.hide, { scale: 4.4, belly: L.belly, up: fire ? 0.1 : 0.3, hot: L.hot });
  b.spines(neck, 0.1, 0.92, 6, (t) => 7 - t * 2, L.hide);
  legs(true);
  const [hx, hy] = [way[4][0] + 2, way[4][1] - 1];
  head(b, hx, hy, 1.45, L, { gape: gapes(w, 0.9), horns: 'crown' });
  b.wing([88 + on, 64 + y + low], [76 + on, 38 - up * 0.4], [86 + on, 8 - up], [[54, 4 - up], [28, 16 - up], [18, 38 - up * 0.7], [26, 58 - up * 0.3]], [52, 66 + y], L.hide, L.skin);
  if (lash && at) tail(at === 1 ? [[58, 74 + y, 11.4], [66, 92, 9.4], [88, 103, 7.4], [114, 105, 5.6], [138, 100, 4], [154, 96, 2.6], [162, 97, 1.4]] : [[58, 74 + y, 11.4], [60, 92, 9.4], [74, 104, 7.4], [94, 107, 5.6], [114, 106, 4], [130, 102, 2.6], [138, 102, 1.4]], at === 1 ? [[160, 94], [172, 87], [178, 98], [170, 98], [168, 106], [160, 99]] : [[136, 99], [148, 92], [154, 103], [146, 103], [144, 111], [136, 104]]);
  const s = b.done(84, g + b.dy);
  // The fire goes out in front of it and down along the ground.
  return fire && at ? jet(s, hx + 21, hy + 7 + b.dy, hx + 84, g + b.dy - 5, at * 2.3, LADDERS.fire) : s;
}

/** Which of a dragon's ways of striking a frame of a swing is (MoveDef.pose), and whether it is gathering itself or doing it. */
const blow = (frame: number, act: Act): { bite: boolean; fire: boolean; lash: boolean; at: number } => {
  const move = act === 'swing' ? Math.floor(frame / 3) : -1;
  return { bite: move === 0, fire: move === 1, lash: move === 2, at: act === 'swing' ? frame % 3 : 0 };
};
/** Where a foot is, `k` frames into a walk. */
const STEP: XY[] = [[7, 0], [0, -4], [-7, 0], [0, 0]];
/** A dead one's fire, and what it lit: out. */
const OUT: Ladder = [cell(R.ink, 0), cell(R.stone, 0), cell(R.rock, 0), cell(R.rock, 0), cell(R.stone, 1), cell(R.stone, 2), cell(R.stone, 2)];
const gapes = (b: ReturnType<typeof blow>, still: number): number => ((b.bite && b.at !== 1) || (b.fire && b.at) ? 2.1 : b.bite ? 0.3 : b.fire ? 0.2 : still);

/** The red one: no wings, and no need of any. It is long, and goes in a wave, with antlers and a mane of fire. */
export function redwyrm(frame: number, act: Act): Sprite {
  const L = LOOKS.long;
  const b = new Beast(280, 134);
  b.dy = 34;
  const g = 98;
  const f = frame & 3;
  const [dead, asleep] = [act === 'dead', act === 'sit'];
  const down = dead || asleep;
  const w = blow(frame, act);
  const { bite, fire, lash, at } = w;
  // The wave that goes along it as it walks, and a slower one as it stands and breathes.
  const wave = (k: number): number => (act === 'walk' ? 4 * Math.sin(k * 1.1 - (f * Math.PI) / 2) : act === 'idle' || asleep ? 1.3 * Math.sin(k * 0.8 - (f * Math.PI) / 2) : 0);
  const foot = (k: number): XY => (act === 'walk' ? STEP[(f + k) & 3] : [0, 0]);
  const on = bite && at ? 6 : 0;
  const mane = dead ? OUT : LADDERS.fire;
  const back: Pt[] = down
    ? [[8, 74, 1], [6, 86, 2.6], [18, 92, 4.4], [32, 86, 6], [44, 84, 8], [58, 87, 10], [72, 88, 11], [86, 82, 11.4], [99, 80, 11.6], [113, 85, 11.8]]
    : [[7, 60, 1], [11, 71, 2.6], [22, 78, 4.4], [32, 66, 6], [44, 60, 8], [58, 68, 10], [72, 74, 11], [86, 62, 11.4], [99 + on * 0.5, 50, 11.6], [113 + on, 56, 11.8]];
  const neck: Pt[] = down ? [[126, 88, 11], [138, 89, 9.6], [149, 90, 8.2], [160, 88, 7.2], [168, 88, 6.4]]
    : bite && at ? [[126 + on, 60, 11.6], [140, 60, 10], [152, 58, 8.6], [162, 58, 7.4], [170, 63, 6.6]]
    : fire && at ? [[124, 60, 11.6], [137, 54, 10], [144, 43, 8.8], [150, 35, 7.8], [158, 36, 6.6]]
    : bite || fire ? [[124, 58, 11.8], [133, 46, 10.6], [130, 32, 9], [122, 20, 7.8], [128, 9, 6.6]]
    : [[124, 60, 11.4], [136, 52, 10], [139, 40, 8.6], [138, 30, 7.4], [144, 25, 6.4]];
  if (lash) {
    const [n, tail] = at ? [4, at === 1 ? [[176, 86, 1], [164, 90, 2.4], [146, 94, 4], [122, 93, 5.8], [96, 90, 7.4]] : [[150, 90, 1], [138, 93, 2.4], [120, 95, 4], [100, 94, 5.8], [82, 91, 7.4]]] : [4, [[34, 4, 1], [24, 8, 2.6], [18, 20, 4.2], [22, 36, 6], [36, 50, 8]]];
    back.splice(0, at ? n + 1 : n + 1, ...(tail as Pt[]));
  }
  const all: Pt[] = [...back.map(([x, y, r], k) => [x, y + (lash && at && k < 5 ? 0 : wave(k)), r] as Pt), ...neck.map(([x, y, r], k) => [x, y + wave(k + 10) * 0.7, r] as Pt)];
  if (!down) {
    const [h, a] = [foot(2), foot(0)];
    b.leg([122 + on, 66 + wave(10), 6.6], [118 + a[0] * 0.5 + on, 80, 4.6], [122 + a[0], 89 + a[1], 3.4], [124 + a[0], g - 2 + a[1]], L.hide, 0.2, 4);
    b.leg([58, 72 + wave(5), 7], [66 + h[0] * 0.5, 82, 4.8], [62 + h[0], 90 + h[1], 3.6], [66 + h[0], g - 2 + h[1]], L.hide, 0.2, 4);
  }
  /** The mane, along a length of it: fire, or near enough. `t0` and `t1` say what part of the whole that is. */
  const maned = (c: Pt[], t0: number, t1: number, under: 1 | -1 = 1): void => {
    for (let i = 3; i < c.length - 2; i += 4) {
      const [p, m, q] = [c[Math.max(0, i - 2)], c[i], c[Math.min(c.length - 1, i + 2)]];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [tx, ty] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
      const [nx, ny] = [ty * under, -tx * under];
      const t = t0 + ((t1 - t0) * i) / c.length;
      // (It is never still.)
      const h = 4 + 5 * t + (t > 0.72 ? 6 : 0) + ((i * 7 + f * 3) % 5) - 2;
      const [x, y] = [m[0] + nx * (m[2] - 1), m[1] + ny * (m[2] - 1)];
      b.poly([[x - tx * 3, y - ty * 3], [x + tx * 3, y + ty * 3], [x + nx * h * 0.6 - tx * h * 0.2, y + ny * h * 0.6 - ty * h * 0.2], [x + nx * h - tx * h * 0.9, y + ny * h - ty * h * 0.9]], (px, py) => [mane, 0.28 + (0.7 * ((px - x) * nx + (py - y) * ny)) / h], false);
    }
  };
  const belly = dead ? OUT : L.belly;
  const tuft = (x: number, y: number, lean: 1 | -1): void => b.poly([[x - 3, y + 3], [x + 3, y + 1], [x + 8 * lean, y - 9], [x + 2 * lean + (f & 1), y - 19], [x, y - 11], [x - 5 * lean, y - 14 + (f & 1) * 2]], (_x, py) => [mane, 1.1 - (py - y + 20) / 28]);
  const legs = (): void => {
    if (down) {
      b.leg([54, 88, 8.6], [66, 92, 5.6], [60, 95, 4], [66, g], L.hide, -0.04, 4.4);
      b.leg([116, 88, 8], [110, 94, 5.2], [121, 95, 3.8], [127, g], L.hide, -0.04, 4.4);
      return;
    }
    const [h, a] = [foot(0), foot(2)];
    b.leg([52, 72 + wave(5), 9], [60 + h[0] * 0.5, 83, 5.6], [50 + h[0], 91 + h[1], 4], [52 + h[0], g + h[1]], L.hide, -0.04, 4.4);
    b.leg([116 + on, 66 + wave(9), 8.6], [110 + a[0] * 0.5 + on, 80, 5.4], [115 + a[0], 90 + a[1], 3.8], [116 + a[0], g + a[1]], L.hide, -0.04, 4.4);
  };
  if (lash && at) {
    // The near half of it brought round in front of everything.
    const c = b.tube(all.slice(5), L.hide, { scale: 5, belly, up: 0.5 });
    maned(c, 0.4, 1);
    legs();
    const t = b.tube([...all.slice(0, 5), [70, 80, 9.4], [66, 72, 10.4]], L.hide, { scale: 5, belly, up: 0.6, under: -1 });
    maned(t, 0, 0.4, -1);
    tuft(all[0][0], all[0][1] + 2, 1);
  } else {
    maned(b.tube(all, L.hide, { scale: 5, belly, up: 0.5 }), 0, 1);
    tuft(all[0][0], all[0][1], 1);
    legs();
  }
  const [hx, hy] = [neck[4][0] + 3, neck[4][1] - 1 + wave(14) * 0.7];
  head(b, hx, hy, 1.4, dead ? { ...L, hot: OUT } : L, { gape: down ? (dead ? 0.5 : 0) : gapes(w, 0.7), horns: 'antler', beard: !down, asleep: down });
  const s = b.done(90, g + b.dy);
  if (asleep) return smokes(s, hx + 25, hy - 4 + b.dy, f);
  return fire && at ? jet(s, hx + 20, hy + 7 + b.dy, hx + 78, g + b.dy - 5, at * 2.3, LADDERS.fire) : s;
}

/** The pale one: on two legs and the knuckles of its wings, white as the snow, and what is in it is cold, and blue. */
export function palewyrm(frame: number, act: Act): Sprite {
  const L = LOOKS.drift;
  const b = new Beast(276, 126);
  b.dy = 18;
  const g = 102;
  const f = frame & 3;
  const [dead, asleep] = [act === 'dead', act === 'sit'];
  const w = blow(frame, act);
  const { bite, fire, lash, at } = w;
  const breath = act === 'idle' || asleep ? [0, 0.8, 1.4, 0.7][f] : 0;
  const cold = dead ? OUT : LADDERS.cold;
  const belly = dead ? OUT : L.belly;
  if (dead || asleep) {
    b.wing([104, 80], [112, 66 - breath], [98, 54 - breath], [[70, 56], [54, 66], [46, 78]], [74, 84], L.hide, L.skin, 0.16);
    const tail = b.tube([[58, 88, 11], [42, 93, 8.6], [26, 96, 6.4], [12, 94, 4.4], [4, 86, 2.6], [6, 78, 1.2]], L.hide, { scale: 5, belly, up: 0.8, under: -1 });
    b.spines(tail, 0.02, 0.96, 6, (t) => 9 - t * 5, cold, -1);
    const body = b.tube([[56, 88 - breath, 12.6], [74, 87 - breath, 13], [92, 86 - breath, 14.6], [102, 88, 12.4]], L.hide, { scale: 5.4, belly, up: 0.82, hot: dead ? OUT : L.hot });
    b.spines(body, 0, 0.8, 7, () => 10, cold);
    const neck = b.tube([[100, 88, 12.4], [115, 91, 9.6], [128, 93, 7.8], [140, 92, 6.4]], L.hide, { scale: 4.4, belly, up: 0.62, hot: dead ? OUT : L.hot });
    b.spines(neck, 0.1, 0.94, 6, (t) => 9 - t * 2, cold);
    b.leg([60, 88, 11.4], [74, 93, 7], [66, 97, 4.6], [72, g], L.hide, -0.04, 4.6);
    head(b, 143, 92, 1.45, dead ? { ...L, hot: OUT } : L, { gape: dead ? 0.5 : 0, horns: 'swept', asleep: true });
    // The near wing, shut, with the hand of it on the ground by its chin.
    if (dead) b.wing([96, 80], [88, 66], [72, 84], [[46, 78], [26, 86], [18, 97], [32, 102]], [62, 98], L.hide, L.skin);
    else b.wing([94, 80], [78, 62 - breath], [104, 52 - breath], [[56, 58 - breath], [36, 70], [28, 84], [38, 95]], [56, 93], L.hide, L.skin);
    const s = b.done(84, g + b.dy);
    return dead ? s : smokes(s, 169, 88, f);
  }
  const foot = (k: number): XY => (act === 'walk' ? STEP[(f + k) & 3] : [0, 0]);
  const y = (act === 'walk' && f & 1 ? -1.4 : 0) - breath * 0.6;
  const on = bite && at ? 6 : 0;
  const up = act === 'swing' ? (at ? -4 : 7) : act === 'walk' ? [0, 3, 5, 3][f] : breath * 2.4;
  const [near, far, hand] = [foot(0), foot(2), foot(2)];
  // the far wing, up
  b.wing([104 + on, 56 + y], [116 + on, 34 - up * 0.4], [132 + on, 10 - up], [[104, 2 - up], [80, 6 - up], [70, 24 - up * 0.6]], [84, 50], L.hide, L.skin, 0.12);
  b.leg([66, 70 + y, 9], [78 + far[0] * 0.5, 82, 5.6], [73 + far[0], 92 + far[1], 4], [78 + far[0], g - 2 + far[1]], L.hide, 0.2, 4);
  const tail = (pts: Pt[], under: 1 | -1): void => {
    const c = b.tube(pts, L.hide, { scale: 5, belly, up: 0.72, under });
    b.spines(c, 0.02, 0.96, 6, (t) => 9 - t * 5, cold, under);
  };
  const swish = act === 'walk' ? [0, 3, 0, -3][f] : breath;
  if (lash && !at) tail([[58, 68 + y, 11], [40, 64, 8.6], [24, 50, 6.4], [16, 32, 4.4], [22, 16, 2.6], [32, 12, 1.2]], -1);
  else if (!lash) tail([[58, 68 + y, 11], [42, 74, 8.6], [26, 86, 6.4], [12, 94 - swish * 0.5, 4.4], [3, 90 - swish, 2.6], [3, 82 - swish, 1.2]], -1);
  const body = b.tube([[56, 66 + y, 12.6], [74, 62 + y, 13], [92 + on, 62 + y, 15.4 + breath * 0.4], [102 + on, 60 + y, 13]], L.hide, { scale: 5.4, belly, up: 0.66, hot: L.hot });
  b.spines(body, 0, 0.8, 7, () => 10, cold);
  const nod = act === 'walk' ? [0, 1.5, 0, -1.5][f] : breath;
  const way: Pt[] = bite && at ? [[106, 60 + y, 13.4], [122, 60, 10.4], [136, 60, 8.4], [147, 62, 7.2], [156, 66, 6.4]]
    : fire && at ? [[100, 60 + y, 13.4], [115, 54, 10.8], [126, 43, 9], [134, 36, 7.8], [143, 37, 6.6]]
    : bite || fire ? [[100, 58 + y, 13.4], [112, 48, 11], [115, 34, 9], [111, 21, 7.6], [117, 11, 6.4]]
    : [[100, 60 + y, 13.4], [114, 56 + y, 10], [125, 46 + nod * 0.4, 8.2], [133, 38 + nod * 0.7, 7], [142, 38 + nod, 6.2]];
  const neck = b.tube(way, L.hide, { scale: 4.4, belly, up: fire ? 0.12 : 0.34, hot: L.hot });
  b.spines(neck, 0.1, 0.94, 6, (t) => 9 - t * 2, cold);
  b.leg([60, 72 + y, 12], [72 + near[0] * 0.5, 84, 7], [59 + near[0], 92 + near[1], 4.6], [61 + near[0], g + near[1]], L.hide, -0.04, 4.6);
  const [hx, hy] = [way[4][0] + 3, way[4][1] + 1];
  head(b, hx, hy, 1.45, L, { gape: gapes(w, 0.9), horns: 'swept' });
  // the near wing, folded, with its weight on the wrist of it
  const [px, py] = [106 + hand[0] + on, hand[1]];
  b.wing([96 + on, 58 + y], [86 + on * 0.6, 22 - up * 0.6], [px, g - 9 + py], [[70 + hand[0] * 0.6, 84 + py * 0.5], [52, 62 - up * 0.3], [44, 36 - up * 0.6]], [48, 14 - up], L.hide, L.skin);
  b.leg([px - 1, 88 + py, 3], [px, 92 + py, 3.4], [px, 96 + py, 3.4], [px + 1, g + py], L.hide, -0.06, 4);
  if (lash && at) tail(at === 1 ? [[56, 70 + y, 11], [64, 86, 9], [86, 95, 7], [112, 96, 5], [138, 91, 3.4], [160, 86, 1.4]] : [[56, 70 + y, 11], [60, 86, 9], [76, 96, 7], [96, 98, 5], [116, 97, 3.4], [136, 93, 1.4]], 1);
  const s = b.done(84, g + b.dy);
  return fire && at ? jet(s, hx + 21, hy + 7 + b.dy, hx + 82, g + b.dy - 5, at * 2.3, COLD) : s;
}
