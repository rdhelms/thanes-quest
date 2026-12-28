// The houses of the far countries. A house there is what could be made of what there was: a stump with a
// door in it, an upturned boat, a heap of turf, a kiln that somebody stopped using for pots. Each stands
// where a log house would have (props.ts, `hall`), with its door in the same place, and is as wide: so
// whatever goes with a house (a hole in the roof, a pane, a way in) goes with these. Which it is, is `n`
// on the prop: its number in FORMS, and from 1, so that a house with none is the common kind.

import { countryAt, kindAt } from './frontier';
import { greatHands } from './greats';
import { LAYERS } from './layers';
import { clamp, fbm, hash2, mix, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import { smoke } from './steads';
import { eachOn } from './underart';
import type { Content, FarHouse, PropDef, RoomDef, ThingDef } from './types';

/** The house at a place, if it is one of these. */
const farHouse = (greatHands.house = (c: Content, X: number, Y: number): FarHouse | undefined => {
  const look = countryAt(c, X, Y)?.look;
  const list = look && kindAt(c, X, Y) === 'steading' ? c.frontier?.farther?.houses?.[look] : undefined;
  return list?.[mix(X, Y, c.frontier!.seed, 1231) % list.length];
});

// ---------------------------------------------------------------------------------------------
// How each is drawn

/** Where one stands (x its left side, y its foot, w its width), and how: with a fire in it, and under snow. */
interface At { x: number; y: number; w: number; cx: number; door: number; lit: boolean; snowy: boolean }
type Ink = [ramp: number, shade: number] | null | undefined;

function paint(sc: Scene, x0: number, x1: number, y0: number, y1: number, base: number, ink: (px: number, py: number) => Ink): void {
  for (let py = Math.floor(y0); py < y1; py++)
    for (let px = Math.floor(x0); px <= x1; px++) {
      const k = ink(px, py);
      if (!k) continue;
      sc.put(px, py, k[0], k[1], base);
      // (What snow lies on a house is what slides off it when the thaw comes.)
      if (k[0] === R.snow && base - py > 30 && py >= 0 && py < PH && px >= 0 && px < PW) sc.roofs.push(py * PW + px);
    }
}

/** A plank door, in a frame of whatever the house is made of; square, or round at the top. */
function doorway(sc: Scene, a: At, frame: number, shade: number, round = false): void {
  const [x0, w, h, y] = [a.door, 16, 32, a.y];
  const up = (px: number): number => (round ? h - 8 + 8 * Math.sqrt(Math.max(0, 1 - ((px - x0 - 7.5) / 8.5) ** 2)) : h);
  paint(sc, x0 - 3, x0 + w + 2, y - h - 4, y, y, (px, py) => {
    const [lx, ly] = [px - x0, y - py];
    const top = up(Math.max(x0, Math.min(x0 + w - 1, px)));
    if (ly > top + 3) return null;
    if (lx < 0 || lx >= w || ly > top) return [frame, (ly > top ? shade + 0.16 : lx < 0 ? shade + 0.1 : shade - 0.12) + 0.08 * (hash2(px >> 1, py >> 2, 31) - 0.5)];
    if (ly === 9 || ly === 24) return [R.metal, 0.3 + 0.14 * ((px + py) & 1)];
    return [R.wood, lx % 4 === 0 ? 0.1 : 0.25 + 0.07 * ((lx >> 2) & 1) + (hash2(px, py >> 2, 6) - 0.5) * 0.06];
  });
  for (const [dx, dy, s] of [[-4, 16, 0.85], [-5, 15, 0.6], [-3, 15, 0.6], [-4, 14, 0.6]]) sc.put(x0 + w + dx, y - dy, R.metal, s, y);
  paint(sc, x0 - 5, x0 + w + 4, y - 2, y + 2, y, (px, py) => [R.rock, py === y - 2 ? 0.8 : 0.5 + 0.12 * hash2(px >> 2, py, 9)]);
}

/** A little window with a light behind it, or none. */
function pane(sc: Scene, a: At, cx: number, up: number, r: number, frame: number): void {
  const cy = a.y - up;
  paint(sc, cx - r - 2, cx + r + 2, cy - r - 2, cy + r + 2, a.y, (px, py) => {
    const d = Math.hypot(px - cx, py - cy);
    if (d > r + 1.4) return null;
    if (d > r) return [frame, 0.62 - 0.03 * (px - cx + py - cy)];
    if (px === Math.round(cx) || py === Math.round(cy)) return [R.wood, 0.14];
    return a.lit ? [R.fire, 0.9 - 0.07 * d] : [R.ink, 0.1];
  });
}

/** Snow blown up against the foot of it. */
function banked(sc: Scene, a: At, from: number, to: number, deep = 3): void {
  if (!a.snowy) return;
  paint(sc, from, to, a.y - 9, a.y + 1, a.y, (px, py) => {
    if (px > a.door - 5 && px < a.door + 20) return null;
    const fall = clamp(Math.min(px - from, to - px) / 7);
    return a.y - py <= (1 + deep * vnoise(px * 0.15, 1, 8) * 1.6) * fall ? [R.snow, 0.82 + 0.14 * hash2(px, py, 3)] : null;
  });
}

interface Form {
  draw(sc: Scene, a: At): void;
  /** Where the smoke comes out, and where a hole in its roof is: so far across it (0 to 1), and so far up. */
  top: [number, number];
  gap: [number, number];
}

const FORMS: Record<string, Form> = {
  // What is left of a tree that was there before anybody was. They hollowed it out, and put a door in.
  stump: {
    top: [0.66, 84], gap: [0.3, 60],
    draw(sc, a) {
      const { x, y, w, cx } = a;
      const H = 62;
      const half = (up: number, px: number): number => w * 0.47 + 15 * Math.exp(-up / 8) * (0.55 + 0.9 * vnoise(px * 0.13, 2, 301));
      // Splinters at the back of it, where it broke.
      paint(sc, x, x + w, y - H - 22, y - H + 4, y, (px, py) => {
        const h = H + 3 + 17 * vnoise(px * 0.16, 5, 302) ** 1.5 * (1 - ((px - cx) / (w * 0.5)) ** 2) + (hash2(px >> 1, 1, 303) - 0.5) * 3;
        return y - py < h && Math.abs(px - cx) < w * 0.45 ? [R.wood, 0.5 + 0.3 * vnoise(px * 0.8, py * 0.06, 304) - 0.12 * ((px - cx) / w)] : null;
      });
      paint(sc, x - 16, x + w + 16, y - H, y, y, (px, py) => {
        const up = y - py;
        const hw = half(up, px);
        const u = (px - cx) / hw;
        if (Math.abs(u) > 1) return null;
        const rib = Math.abs(vnoise(px * 0.26 + fbm(px * 0.06, py * 0.05, 305, 2) * 2.4, py * 0.035, 306) - 0.5);
        const s = 0.5 - 0.26 * u - (rib < 0.07 ? 0.26 : 0) + (fbm(px * 0.3, py * 0.09, 307, 2) - 0.5) * 0.3 - 0.4 * clamp((Math.abs(u) - 0.86) / 0.14);
        const moss = u < 0.1 && fbm(px * 0.11, py * 0.06, 308, 2) > 0.56 && up < 46;
        return [moss ? R.pine : R.wood, moss ? 0.34 + 0.5 * s : s];
      });
      // The top of it, sawn as level as anybody could reach, and the rings.
      paint(sc, x, x + w, y - H - 6, y - H + 6, y, (px, py) => {
        const [dx, dy] = [(px - cx) / (w * 0.49), (py - y + H) / 5.5];
        const d = Math.hypot(dx, dy);
        if (d > 1 || dy < -0.35) return null;
        if (a.snowy) return [R.snow, d > 0.9 && dy > 0 ? 0.55 : 0.95 - 0.16 * dx];
        return [R.wood, 0.72 + 0.12 * Math.sin(d * 26)];
      });
      if (a.snowy) paint(sc, x, x + w, y - H + 1, y - H + 13, y, (px, py) => {
        const u = (px - cx) / (w * 0.48);
        if (Math.abs(u) > 0.98) return null;
        const hang = 5.5 * Math.sqrt(1 - u * u) + 6 * vnoise(px * 0.17, 3, 309) ** 1.6;
        return py - y + H < hang ? [R.snow, py - y + H > hang - 1.4 ? 0.5 : 0.93 - 0.2 * clamp(u)] : null;
      });
      chimney(sc, a, x + w * 0.66, 58, 80, 4);
      doorway(sc, a, R.wood, 0.72, true);
      pane(sc, a, x + w * 0.82, 27, 4, R.wood);
      banked(sc, a, x - 14, x + w + 14);
    },
  },
  // All roof: two walls of it, leant together, and a front put in.
  aframe: {
    top: [0.5, 84], gap: [0.73, 47],
    draw(sc, a) {
      const { y, w, cx } = a;
      const H = 78;
      const half = w * 0.5 + 9;
      paint(sc, cx - half - 6, cx + half + 6, y - H - 6, y, y, (px, py) => {
        const up = y - py;
        const edge = half * (1 - up / H);
        const d = Math.abs(px - cx) - edge;
        const left = px < cx;
        if (d > 5 || up > H + 5) return null;
        // The ends of the roof: a thick edge of bark and moss, and what snow stays on anything so steep.
        if (d > -3) {
          const snow = a.snowy && d > 1.2 && fbm(up * 0.07, left ? 1 : 7, 311, 2) > 0.36;
          if (snow) return [R.snow, left ? 0.95 : 0.66];
          const moss = vnoise(up * 0.2, left ? 3 : 9, 312) > 0.42;
          return [moss ? R.pine : R.wood, (left ? 0.66 : 0.42) - (d < -1.6 ? 0.24 : 0) + 0.2 * (hash2(px, py, 313) - 0.5)];
        }
        // The front: boards, on end, and a beam across it.
        if (up > 38 && up < 43) return [R.wood, up === 42 ? 0.82 : up === 39 ? 0.24 : 0.62];
        const plank = Math.floor((px - cx + 200) / 6);
        const seam = (Math.floor(px - cx) + 200) % 6 === 0;
        return [R.wood, (seam ? 0.16 : 0.42 + 0.16 * (hash2(plank, up > 40 ? 1 : 2, 314) - 0.5) + 0.12 * (vnoise(px * 0.9, py * 0.08, 315) - 0.5)) - (d > -7 ? 0.14 : 0)];
      });
      // Crossed at the top, and somebody has cut heads on them: one of them is a wolf, and the other was meant to be.
      for (const k of [-1, 1]) {
        line(sc, cx + k * 5, y - H + 9, cx - k * 7, y - H - 9, R.wood, k < 0 ? 0.5 : 0.36, y, 2.6);
        line(sc, cx - k * 7, y - H - 9, cx - k * 12, y - H - 8, R.wood, k < 0 ? 0.6 : 0.42, y, 2.4);
      }
      if (a.snowy) for (const k of [-1, 1]) for (let i = 0; i < 4; i++) sc.put(cx - k * (8 + i), y - H - 11 + (i > 2 ? 1 : 0), R.snow, 1, y);
      doorway(sc, a, R.wood, 0.7);
      pane(sc, a, cx, 51, 4, R.wood);
      banked(sc, a, cx - half - 8, cx + half + 8, 4);
    },
  },
  // A store below and a room over it, wider than what it stands on: nothing with a snout gets in at the bottom.
  loft: {
    top: [0.72, 88], gap: [0.7, 74],
    draw(sc, a) {
      const { x, y, w, cx } = a;
      const mid = y - 36;
      paint(sc, x + 5, x + w - 6, mid, y, y, (px, py) => {
        const ly = (py - mid) % 6;
        const end = px < x + 9 || px > x + w - 11;
        return [R.wood, ([0.6, 0.56, 0.48, 0.4, 0.3, 0.14][ly] + (vnoise(px * 0.4, ((py - mid) / 6) | 0, 321) - 0.5) * 0.18) * (end ? 0.8 : 1) * (py < mid + 7 ? 0.62 : 1)];
      });
      paint(sc, x - 5, x + w + 4, mid - 28, mid + 1, y, (px, py) => {
        const ly = mid - py;
        if (ly < 4 || ly > 24) return [R.wood, ly === 3 || ly === 27 ? 0.86 : ly === 0 ? 0.16 : 0.58];
        // A row of arches cut all along it, dark behind.
        const k = (((px - cx + 200) % 13) - 6) / 4.4;
        const arch = ly > 8 && ly < 13 + 7 * Math.sqrt(Math.max(0, 1 - k * k)) && Math.abs(k) < 1;
        if (arch) return a.lit && Math.abs(px - cx) < 20 ? [R.fire, 0.66 - 0.02 * Math.abs(px - cx)] : [R.ink, 0.12];
        return [R.wood, 0.5 + 0.14 * (hash2((px - cx + 200) / 13 | 0, 2, 322) - 0.5) + 0.12 * (vnoise(px * 0.8, py * 0.1, 323) - 0.5) - 0.1 * ((px - x) / w)];
      });
      chimney(sc, a, x + w * 0.72, 66, 84, 4);
      paint(sc, x - 16, x + w + 15, mid - 48, mid - 26, y, (px, py) => {
        const t = (py - mid + 48) / 21;
        const half = w * 0.36 + (w * 0.14 + 14) * t;
        const u = (px - cx) / half;
        if (Math.abs(u) > 1) return null;
        const rag = 0.76 + 0.4 * (fbm(px * 0.07, 2, 324, 2) - 0.5);
        if (a.snowy && t < rag) return [R.snow, t > rag - 0.07 ? 0.5 : t < 0.07 ? 1 : 0.92 - 0.24 * clamp(u) - 0.05 * t];
        return [R.wood, ((px + (((py / 4) | 0) % 2) * 3) % 6 === 0 || (py & 3) === 0 ? 0.16 : 0.36) + 0.1 * (hash2(px / 6 | 0, py >> 2, 325) - 0.5)];
      });
      doorway(sc, a, R.wood, 0.74, true);
      banked(sc, a, x, x + w);
    },
  },
  // Somebody's boat, the other way up.
  boat: {
    top: [0.34, 80], gap: [0.72, 50],
    draw(sc, a) {
      const { x, y, w, cx } = a;
      paint(sc, x + 1, x + w - 2, y - 36, y, y, (px, py) => {
        const seam = (px - x) % 7 === 0;
        return [R.grey, (seam ? 0.14 : 0.5 + 0.24 * (hash2(((px - x) / 7) | 0, 1, 331) - 0.5) + 0.2 * (vnoise(px * 0.8, py * 0.09, 332) - 0.5)) * (y - py > 27 ? 0.6 : 1) - 0.12 * ((px - x) / w)];
      });
      chimney(sc, a, x + w * 0.34, 60, 76, 3);
      const half = w * 0.5 + 15;
      paint(sc, cx - half - 1, cx + half + 1, y - 78, y - 26, y, (px, py) => {
        const u = (px - cx) / half;
        if (Math.abs(u) > 1) return null;
        const low = 33 + 3.5 * u * u * u * u;
        const high = low + 33 * (1 - Math.abs(u) ** 3.2);
        const up = y - py;
        const t = (up - low) / Math.max(1, high - low);
        if (t < 0 || up > high) return null;
        // The keel along the top, then the planks, each lapped over the one above it.
        if (up > high - 2.4) return a.snowy && Math.abs(u) < 0.9 ? [R.snow, 1 - 0.2 * clamp(u)] : [R.wood, 0.3];
        const rag = 0.55 + 0.34 * (fbm(px * 0.06, 4, 333, 2) - 0.5);
        if (a.snowy && t > rag && Math.abs(u) < 0.86) return [R.snow, t < rag + 0.06 ? 0.52 : 0.93 - 0.26 * clamp(u)];
        const lap = (t * 6) % 1;
        const rivet = lap > 0.4 && lap < 0.62 && Math.round(px) % 9 === 0;
        if (t < 0.09) return [R.wood, 0.7 - 0.12 * u];
        return rivet ? [R.metal, 0.62] : [R.leather, (lap < 0.2 ? 0.16 : 0.44 + 0.3 * lap) - 0.16 * u + 0.18 * (vnoise(px * 0.12, ((t * 6) | 0) * 3 + py * 0.2, 334) - 0.5)];
      });
      doorway(sc, a, R.grey, 0.62);
      pane(sc, a, x + w * 0.82, 18, 4, R.metal);
      banked(sc, a, x - 8, x + w + 8);
    },
  },
  // Reeds, all of it, in a cone down nearly to the ground, and lifted over the door like an eyebrow.
  reed: {
    top: [0.5, 86], gap: [0.68, 46],
    draw(sc, a) {
      const { x, y, w, cx } = a;
      const dc = a.door + 8;
      paint(sc, x + 3, x + w - 4, y - 38, y, y, (px, py) => {
        const [i, j] = [Math.floor((px - x) / 4), Math.floor((y - py) / 3)];
        return [R.wood, ((i + j) & 1 ? 0.54 : 0.3) + 0.12 * (hash2(i, j, 341) - 0.5) - (y - py > 18 ? 0.16 : 0) - 0.12 * ((px - x) / w)];
      });
      const half = w * 0.5 + 12;
      paint(sc, cx - half - 1, cx + half + 1, y - 84, y - 14, y, (px, py) => {
        const up = y - py;
        const brow = 17 * Math.exp(-(((px - dc) / 13) ** 4));
        const low = 21 + brow + 2.4 * (vnoise(px * 0.7, 1, 342) - 0.5) + (hash2(px, 0, 343) > 0.7 ? 1.6 : 0);
        const t = (82 - up) / 61;
        const hw = 1.5 + (half - 1.5) * Math.max(0, t) ** 0.88;
        const u = (px - cx) / hw;
        if (up < low || up > 82 || Math.abs(u) > 1) return null;
        const rag = 0.6 + 0.5 * (fbm(u * 2.4 + 5, 1, 344, 2) - 0.5);
        if (a.snowy && t < rag && t > 0.09) return [R.snow, t > rag - 0.05 ? 0.52 : 0.92 - 0.3 * clamp(u + 0.1)];
        // Bound round in three places with rope.
        const rope = Math.abs(t - 0.1) < 0.02 || Math.abs(t - 0.42) < 0.015 || Math.abs(t - 0.78) < 0.015;
        if (rope) return [R.leather, 0.5];
        return [R.thatch, 0.56 + 0.56 * (vnoise(u * 34, up * 0.05, 345) - 0.5) - 0.24 * u - (up < low + 3 ? 0.3 : 0)];
      });
      doorway(sc, a, R.wood, 0.6);
      banked(sc, a, x - 4, x + w + 4);
    },
  },
  // A hump in the ground. It has a door.
  turf: {
    top: [0.62, 66], gap: [0.8, 40],
    draw(sc, a) {
      const { x, y, w, cx } = a;
      const dc = a.door + 8;
      const half = w * 0.5 + 18;
      const H = 56;
      paint(sc, cx - half, cx + half, y - H - 7, y, y, (px, py) => {
        const u = (px - cx) / half;
        const top = H * Math.max(0, 1 - Math.abs(u) ** 2.5) ** 0.72 + 3 * (vnoise(px * 0.12, 1, 351) - 0.5);
        const up = y - py;
        const blade = !a.snowy || vnoise(px * 0.09, 7, 352) > 0.5 ? 4 * hash2(px, 3, 353) ** 2 : 0;
        if (up > top + blade || (up > top && top < 6)) return null;
        // The front of it round the door, laid in flat stones.
        const face = Math.hypot((px - dc) / 22, (up - 16) / 26);
        if (face < 1 && up < top - 5) {
          const row = Math.floor(up / 5);
          const joint = up % 5 === 0 || Math.floor(px + row * 5.3 + 3 * hash2(row, 1, 354)) % 10 === 0;
          return [R.rock, joint ? 0.14 : 0.46 + 0.26 * (hash2(row, Math.floor((px + row * 5.3) / 10), 355) - 0.5) - 0.1 * ((px - dc) / 22) - (up > 34 ? 0.12 : 0)];
        }
        if (face < 1.12 && up < top - 4) return [R.earth, 0.18];
        const depth = top - up;
        const snow = a.snowy && fbm(px * 0.055, py * 0.09, 356, 3) + 0.16 * (1 - depth / H) > 0.5;
        if (snow && depth >= 0) return [R.snow, 0.9 - 0.34 * clamp(u + 0.15) - 0.1 * (up < 14 ? 1 : 0) + 0.08 * (vnoise(px * 0.1, py * 0.2, 357) - 0.5)];
        const grass = vnoise(px * 0.8, py * 0.22, 358);
        return [grass > 0.36 ? R.thatch : R.earth, 0.34 + 0.34 * (grass - 0.3) - 0.2 * u - (depth < 0 ? 0.1 : 0)];
      });
      chimney(sc, a, x + w * 0.62, 50, 62, 5);
      doorway(sc, a, R.rock, 0.7);
      pane(sc, a, x + w * 0.86, 21, 3, R.rock);
      banked(sc, a, cx - half + 2, cx + half - 2, 2);
    },
  },
  // Stones and nothing else, each a little further in than the one under it, until they met.
  hive: {
    top: [0.5, 80], gap: [0.7, 44],
    draw(sc, a) {
      const { y, w, cx } = a;
      const H = 75;
      const half = w * 0.5 + 5;
      paint(sc, cx - half - 2, cx + half + 2, y - H, y, y, (px, py) => {
        const up = y - py;
        const row = Math.floor(up / 5);
        const hw = half * Math.max(0, 1 - (row * 5 / (H + 4)) ** 2.3) ** 0.62 + (hash2(row, 2, 361) - 0.5) * 2;
        const u = (px - cx) / hw;
        if (Math.abs(u) > 1) return null;
        const next = half * Math.max(0, 1 - ((row + 1) * 5 / (H + 4)) ** 2.3) ** 0.62;
        // What shows of the top of each course has snow on it.
        const ledge = up % 5 >= 3 && Math.abs(px - cx) > next - 1.5 - 5 * vnoise(px * 0.2, row, 362);
        if (a.snowy && (ledge || row > 11 && fbm(px * 0.1, row, 363, 2) > 0.4)) return [R.snow, u < 0.2 ? 0.96 : 0.7];
        const wide = 9 - 3 * (row / 15);
        const at = (px - cx) / (0.55 + 0.45 * Math.sqrt(1 - u * u * 0.8)) + row * 4.7 + 300;
        if (up % 5 === 0 || Math.floor(at) % Math.round(wide) === 0) return [R.rock, 0.12];
        return [R.rock, 0.54 - 0.24 * u + 0.28 * (hash2(row, Math.floor(at / Math.round(wide)), 364) - 0.5) + 0.1 * (up % 5 === 4 ? 1 : 0)];
      });
      doorway(sc, a, R.rock, 0.66);
      // One long stone over the door, that took a good many people.
      paint(sc, a.door - 8, a.door + 24, y - 40, y - 33, y, (px, py) => [R.rock, (py === y - 40 ? 0.9 : py === y - 34 ? 0.3 : 0.64) + 0.12 * (vnoise(px * 0.3, py * 0.5, 365) - 0.5)]);
      if (a.snowy) paint(sc, a.door - 7, a.door + 23, y - 42, y - 39, y, (px) => [R.snow, hash2(px, 1, 366) > 0.2 ? 0.97 : 0.7]);
      banked(sc, a, cx - half - 6, cx + half + 6);
    },
  },
  // The black pillars came up out of the ground like this. All it wanted was a door.
  pillars: {
    top: [0.6, 82], gap: [0.74, 46],
    draw(sc, a) {
      const { x, y, w, cx } = a;
      for (const back of [1, 0])
        for (let k = -1; k <= Math.ceil((w + 12) / 8); k++) {
          const px0 = x - 6 + k * 8 + back * 4;
          const u = (px0 + 4 - cx) / (w * 0.5 + 10);
          if (Math.abs(u) > 1.02) continue;
          const h = (back ? 76 : 58) - 30 * Math.abs(u) ** 2.4 + 14 * (hash2(k, back, 371) - 0.5);
          paint(sc, px0, px0 + 7, y - h - 2, y - (back ? 20 : 0), y, (px, py) => {
            const lx = px - px0;
            const up = y - py;
            if (up > h - (lx < 2 || lx > 5 ? 0 : 0) || (up > h - 1 && (lx === 0 || lx === 7))) return null;
            // Three faces to be seen of the six, and the top.
            if (up > h - 3) return a.snowy && hash2(k, 5, 372) > 0.35 ? [R.snow, 0.8 - 0.14 * back] : [R.stone, 0.95];
            const crack = (up + Math.floor(20 * hash2(k, 7, 373))) % 17 === 0;
            return [R.stone, (crack ? 0.1 : lx < 2 ? 0.74 : lx < 6 ? 0.5 : 0.2) - (back ? 0.16 : 0) - 0.1 * u + 0.14 * (vnoise(px * 0.5, py * 0.12, 374) - 0.5)];
          });
        }
      doorway(sc, a, R.stone, 0.74);
      paint(sc, a.door - 7, a.door + 22, y - 39, y - 33, y, (px, py) => [R.stone, py === y - 39 ? 1 : 0.7 - 0.05 * (py - y + 39) + 0.1 * (vnoise(px * 0.3, py, 375) - 0.5)]);
      // The cracks in it let the light out, when there is one; and the ground is warm here in any case.
      for (const [f, u0, u1] of [[0.12, 14, 26], [0.86, 12, 30]]) for (let up = u0; up < u1; up++) sc.put(x + w * f, y - up, a.lit ? R.fire : R.ink, a.lit ? 0.72 : 0.1, y);
      ashes(sc, a, x - 8, x + w + 8);
    },
  },
  // It was built to bake pots in. It is still the shape of one.
  kiln: {
    top: [0.5, 92], gap: [0.74, 36],
    draw(sc, a) {
      const { y, w, cx } = a;
      const H = 88;
      const half = (up: number): number => {
        const belly = w * 0.5 + 4;
        if (up < 26) return belly - 3 * ((26 - up) / 26) ** 2;
        const t = clamp((up - 26) / 34);
        return belly + (9 - belly) * (t * t * (3 - 2 * t)) + (up > H - 5 ? 2.5 : 0);
      };
      paint(sc, cx - w * 0.5 - 6, cx + w * 0.5 + 6, y - H, y, y, (px, py) => {
        const up = y - py;
        const hw = half(up);
        const u = (px - cx) / hw;
        if (Math.abs(u) > 1) return null;
        if (a.snowy && up > 27 && up < 52 && u < 0.86 && fbm(px * 0.08, py * 0.16, 381, 2) + 0.3 * vnoise(up * 0.4, 1, 382) > 0.74) return [R.snow, 0.8 - 0.3 * clamp(u + 0.3)];
        // Iron round the neck of it, and round the middle, to keep it from getting any fatter.
        if ((up > 23 && up < 26 && Math.abs(px - a.door - 8) > 12) || (up > 64 && up < 67)) return [R.metal, 0.5 - 0.3 * u];
        const row = Math.floor(up / 4);
        const at = Math.asin(clamp(u * 0.98, -1, 1)) * hw * 0.8 + (row & 1) * 4 + 200;
        const soot = 0.3 * clamp((up - 52) / 30) + 0.24 * fbm(px * 0.06, py * 0.05, 383, 2);
        if (up % 4 === 0 || Math.floor(at) % 8 === 0) return [R.stoneW, 0.12];
        return [R.stoneW, 0.66 - 0.26 * u - soot + 0.2 * (hash2(row, Math.floor(at / 8), 384) - 0.5)];
      });
      doorway(sc, a, R.stoneW, 0.72, true);
      pane(sc, a, cx + w * 0.34, 18, 3, R.metal);
      ashes(sc, a, cx - w * 0.5 - 8, cx + w * 0.5 + 8);
    },
  },
};

/** Stones up from the roof, for the smoke. */
function chimney(sc: Scene, a: At, cx: number, from: number, to: number, half: number): void {
  paint(sc, cx - half, cx + half, a.y - to, a.y - from, a.y, (px, py) => {
    const up = a.y - py;
    if (a.snowy && up > to - 2) return [R.snow, px < cx + 1 ? 1 : 0.72];
    const row = Math.floor(up / 4);
    return [R.rock, up % 4 === 0 || Math.floor(px + row * 3) % 6 === 0 ? 0.16 : 0.52 - 0.05 * (px - cx) + 0.2 * (hash2(row, Math.floor((px + row * 3) / 6), 391) - 0.5)];
  });
}

/** Ash, where another house would have snow. */
function ashes(sc: Scene, a: At, from: number, to: number): void {
  paint(sc, from, to, a.y - 7, a.y + 1, a.y, (px, py) => {
    if (px > a.door - 5 && px < a.door + 20) return null;
    const fall = clamp(Math.min(px - from, to - px) / 7);
    return a.y - py <= (1 + 4 * vnoise(px * 0.15, 1, 8)) * fall ? [R.stone, 0.62 + 0.2 * hash2(px, py, 392)] : null;
  });
}

const NAMES = Object.keys(FORMS);
const formOf = (p: PropDef): Form | undefined => FORMS[NAMES[(p.n ?? 0) - 1]];

// ---------------------------------------------------------------------------------------------
// In place of the common one

const hall = PROPS.hall;
PROPS.hall = {
  ...hall,
  draw(sc, p, def) {
    const form = formOf(p);
    if (!form) return hall.draw(sc, p, def);
    const w = p.w!;
    const smokes = !p.v || p.v === 'smoke' || p.v === 'thaw' || p.v === 'dry';
    if (p.v !== 'smoke') {
      form.draw(sc, { x: p.x, y: p.y, w, cx: p.x + w / 2, door: p.x + Math.round(w * 0.42), lit: smokes, snowy: !['thaw', 'dry', 'open', 'shut'].includes(p.v ?? '') });
      sc.blockRect(p.x - 3, p.y - 7, p.x + w + 3, p.y + 1);
    }
    if (smokes) smoke(sc, p.x + w * form.top[0], p.y - form.top[1] + 4, 30, p.v === 'thaw' || p.v === 'dry' ? 0.9 : 0.08);
  },
};
/** Something of a house's own that is drawn where the common one has it, put where this one does: `f` across it, `up` from the ground. */
const shifted = (t: string, spot: (form: Form) => [number, number], f: number, high: (w: number) => number): void => {
  const was = PROPS[t];
  PROPS[t] = {
    ...was,
    draw(sc, p, def) {
      const form = formOf(p);
      if (!form) return was.draw(sc, p, def);
      const w = p.w ?? 64;
      const [at, up] = spot(form);
      was.draw(sc, { ...p, x: Math.round(p.x + w * (at - f)), y: Math.round(p.y + high(w) - up) }, def);
    },
  };
};
shifted('roofgap', (f) => f.gap, 0.7, (w) => 40 + Math.min(50, w * 0.45) * 0.42);
shifted('roofpatch', (f) => f.gap, 0.7, (w) => 40 + Math.min(50, w * 0.45) * 0.42);
shifted('roofsmoke', (f) => [f.top[0], f.top[1] - 4], 0.5, (w) => 38 + Math.min(50, Math.round(w * 0.45)));

const OF_IT = ['hall', 'roofgap', 'roofpatch', 'roofsmoke', 'litpane', 'eavemeat'];
const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  const it = farHouse(c, X, Y);
  return it ? housed(def, it) : def;
};
function housed(def: RoomDef, it: FarHouse): RoomDef {
  const n = NAMES.indexOf(it.form) + 1;
  const own = (p: PropDef): PropDef => (OF_IT.includes(p.t) ? { ...p, n } : p);
  const thing = (t: ThingDef): ThingDef => (t.id !== 'hut' || !t.try ? t : { ...t, look: it.empty, lookWhen: t.lookWhen?.map((w, k) => ({ ...w, look: k ? it.cold : it.lit })) });
  return {
    ...def,
    things: def.things?.map(thing),
    scene: { ...def.scene, props: def.scene.props.map(own), ...(def.scene.when ? { when: def.scene.when.map((w) => (w.props ? { ...w, props: w.props.map(own) } : w)) } : {}) },
  };
}

// ---------------------------------------------------------------------------------------------
// And inside, the walls are the other side of the same thing

const WALLS: Record<string, (px: number, py: number, fl: number) => [number, number]> = {
  // Wood all of one piece, with the marks of the adze going round it.
  stump: (px, py) => {
    const ring = Math.sin(py * 0.16 + 1.8 * fbm(px * 0.012, py * 0.03, 401, 2) * 3 + ((px - 160) / 160) ** 2 * 3);
    return [R.wood, 0.42 + 0.1 * ring + 0.24 * (vnoise(px * 0.16, py * 0.5, 402) - 0.5) - 0.12 * Math.abs((px - 160) / 160)];
  },
  // The roof comes down to the floor on both sides, and is boards.
  aframe: (px, py, fl) => {
    const lean = Math.abs(px - 160) - (py - 24) * 0.6 - 70;
    if (Math.abs(lean) < 3) return [R.wood, 0.74];
    if (lean > 0) return [R.wood, Math.floor(lean) % 9 === 0 ? 0.1 : 0.3 + 0.08 * (hash2(lean / 9 | 0, 1, 403) - 0.5)];
    return [R.wood, px % 8 === 0 ? 0.16 : 0.46 + 0.14 * (hash2(px >> 3, 1, 404) - 0.5) - (py > fl - 5 ? 0.1 : 0)];
  },
  loft: (px, py) => (py > 44 && py < 49 ? [R.wood, 0.72 - 0.1 * (py - 44)] : [R.wood, py % 7 === 0 ? 0.14 : 0.44 + 0.02 * (7 - (py % 7)) + 0.16 * (vnoise(px * 0.3, (py / 7) | 0, 405) - 0.5)]),
  // Ribs, and planks lapped over them, and the pitch still in the seams.
  boat: (px, py) => {
    const bow = (py + 9 * ((px - 160) / 160) ** 2) % 11;
    const rib = Math.abs(((px + 14) % 44) - 22);
    if (rib < 4) return [R.wood, 0.62 - 0.07 * rib];
    return [R.leather, (bow < 1.4 ? 0.1 : 0.46 + 0.02 * bow) - (rib < 6 ? 0.14 : 0) + 0.16 * (vnoise(px * 0.1, py * 0.4, 406) - 0.5)];
  },
  reed: (px, py) => {
    const rope = py % 22 === 6 || py % 22 === 7;
    return rope ? [R.leather, 0.5 + 0.14 * (px & 1)] : [R.thatch, 0.4 + 0.4 * (vnoise(px * 0.7, py * 0.03, 407) - 0.5) - (py % 22 === 8 ? 0.14 : 0)];
  },
  hive: (px, py) => {
    const row = Math.floor(py / 7);
    const at = px + row * 9.3;
    return [R.rock, py % 7 === 0 || Math.floor(at) % 17 === 0 ? 0.1 : 0.42 + 0.24 * (hash2(row, Math.floor(at / 17), 408) - 0.5) + (py % 7 === 6 ? -0.1 : 0) + 0.1 * (vnoise(px * 0.3, py * 0.3, 409) - 0.5)];
  },
  pillars: (px, py) => {
    const lx = px % 14;
    const crack = (py + Math.floor(40 * hash2((px / 14) | 0, 1, 410))) % 31 === 0;
    return [R.stone, crack ? 0.12 : (lx < 4 ? 0.72 : lx < 11 ? 0.5 : 0.24) + 0.1 * (vnoise(px * 0.4, py * 0.1, 411) - 0.5)];
  },
  kiln: (px, py) => {
    const row = Math.floor(py / 5);
    const at = px + (row & 1) * 6;
    return [R.stoneW, py % 5 === 0 || at % 12 === 0 ? 0.16 : 0.54 - 0.3 * clamp((60 - py) / 50) + 0.2 * (hash2(row, Math.floor(at / 12), 412) - 0.5)];
  },
};
LAYERS.farwall = (sc, l) => {
  const wall = WALLS[String(l.v)];
  const fl = Number(l.floor);
  for (let py = Number(l.from); py < fl; py++) for (let px = 0; px < PW; px++) sc.put(px, py, ...wall(px, py, fl));
};
PROPS.endfar = {
  draw(sc, p) {
    const wall = WALLS[p.v!];
    eachOn(p, (x, y, { v, far, dim, foot }) => {
      const [ramp, shade] = wall(100 + Math.round(far * 92), 24 + Math.round(v * 72), 96);
      sc.put(x, y, ramp, shade * dim, foot);
    });
  },
};
