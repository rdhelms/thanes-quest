// The great landmarks of the far country (greats.ts says where they stand), as they are seen from
// close to: each as big as the picture will take, standing back to one side, with open ground before it.
//
// Rock, bone and carved stone are drawn as heights: say how far a thing stands out toward the eye at
// each point, and the light finds the shape of it.

import { Near, NearFbm, clamp, fbm, hash2, vnoise } from './noise';
import { R, isRamp } from './palette';
import { PROPS } from './props';
import { PH, PW, Scene, line } from './scene';
import { SKYLINE } from './still';
import type { PropDef as P } from './types';

type Skin = (px: number, py: number, lit: number, up: number) => [ramp: number, shade: number];

/** Paint a shape from its heights: `z` is how far it stands out at a point, or null where there is none of it. Lit from the upper left. */
function relief(sc: Scene, x0: number, y0: number, x1: number, y1: number, base: number, z: (x: number, y: number) => number | null, skin: Skin, soft = 1): void {
  if (sc.bare) return;
  const w = Math.ceil(x1 - x0) + 2;
  let above: (number | null)[] = Array.from({ length: w }, (_, i) => z(x0 + i, y0 - 1));
  for (let py = Math.max(0, Math.floor(y0)); py <= Math.min(PH - 1, y1); py++) {
    const row = Array.from({ length: w }, (_, i) => z(x0 + i, py));
    if (py === Math.max(0, Math.floor(y0))) above = Array.from({ length: w }, (_, i) => z(x0 + i, py - 1));
    for (let i = 0; i < w - 1; i++) {
      const here = row[i];
      if (here === null || here === undefined) continue;
      const left = i ? row[i - 1] : null;
      const over = above[i];
      const dx = left === null ? 1.6 : here - left;
      const dy = over === null || over === undefined ? 1.6 : here - over;
      // Falling away to the left and up is toward the light.
      const lit = clamp(0.44 + (0.26 * dx + 0.2 * dy) / soft);
      const [ramp, shade] = skin(Math.floor(x0 + i), py, lit, dy);
      sc.put(x0 + i, py, ramp, shade, base);
    }
    above = row;
  }
}

/** Old rock: grain, a few cracks, and snow lying wherever it is flat enough to. */
function weathered(seed: number, ramp = R.rock, snow = 1.05): Skin {
  const [grain, crack] = [new NearFbm(seed, 3), new Near(seed + 1)];
  return (x, y, lit, up) => {
    const n = grain.at(x * 0.16, y * 0.16);
    if (up > snow + (n - 0.5) * 1.6) return [R.snow, 0.72 + 0.3 * lit];
    const c = Math.abs(crack.at(x * 0.11 + y * 0.02, y * 0.05) - 0.5) < 0.022;
    return [ramp, lit * 0.86 + (n - 0.5) * 0.3 - (c ? 0.22 : 0)];
  };
}

/** Snow banked up against the foot of something wide. */
function bank(sc: Scene, x: number, y: number, half: number, tall: number, seed: number, ramp = R.snow): void {
  for (let px = Math.floor(x - half); px <= x + half; px++) {
    const a = (px - x) / half;
    const top = y - tall * (1 - a * a) * (0.45 + 0.75 * vnoise(px * 0.09, 3, seed));
    for (let py = Math.floor(top); py <= y; py++) sc.put(px, py, ramp, ramp === R.snow ? (py - top < 1.2 ? 1 : 0.9 - 0.22 * clamp((a + 0.3) * 0.8)) : 0.5 + 0.2 * hash2(px, py, seed), y);
  }
}

/** One bough of the great fir, hanging, with snow along the back of it. */
function bough(sc: Scene, x: number, y: number, way: number, len: number, deep: number, seed: number, base: number): void {
  for (let k = 0; k <= len; k++) {
    const t = k / len;
    const cy = y + deep * (0.2 * t + 0.95 * t * t) - 2.5 * Math.sin(t * 3);
    const thick = (1 - t * 0.72) * deep * 0.62 * (0.8 + 0.5 * hash2(k >> 1, 3, seed));
    for (let d = -1.5; d < thick; d++) {
      const n = hash2(k, Math.floor(d), seed);
      const snow = d < 0.6 + 1.6 * vnoise(k * 0.2, 5, seed);
      if (d > thick - 2 && n > 0.55) continue;
      sc.put(x + way * k, cy + d, snow ? R.snow : R.pine, snow ? (way < 0 ? 0.96 : 0.66) : (way < 0 ? 0.36 : 0.2) + 0.16 * n - 0.16 * (d / Math.max(1, thick)), base);
    }
  }
}

/** The great fir: a trunk as broad as a house, going up out of the picture. */
function greatfir(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  sc.blockEllipse(x, y - 1, 26, 5);
  if (sc.bare) return;
  const [bark, plate] = [new NearFbm(seed + 1, 3), new Near(seed + 2)];
  const half = (up: number): number => 17.5 - up * 0.05 + 20 * Math.exp(-up / 8);
  // The far side of the crown first, dark, behind the trunk.
  for (let k = 0; k < 9; k++) for (const way of [-1, 1]) bough(sc, x, y - 46 - k * 9.5 - (way > 0 ? 4 : 0), way, 40 + 12 * hash2(k, way, seed) - k * 1.4, 13, seed + k * 7 + way, y - 1);
  for (let py = 0; py <= y; py++) {
    const up = y - py;
    const h = half(up);
    for (let px = Math.floor(x - h); px <= x + h; px++) {
      const u = (px - x) / h;
      // Roots: the foot of it is split into toes.
      if (up < 4 && Math.sin(px * 0.36 + seed) > 0.62 + up * 0.13) continue;
      const rib = plate.at(px * 0.3 + bark.at(px * 0.05, py * 0.04) * 2.2, py * 0.035);
      const lit = 0.5 - 0.42 * u * Math.abs(u) - 0.12 * u + (bark.at(px * 0.3, py * 0.09) - 0.5) * 0.3 - (Math.abs(rib - 0.5) < 0.055 ? 0.24 : 0);
      const moss = u < -0.2 && bark.at(px * 0.11 + 40, py * 0.07) > 0.62;
      sc.put(px, py, moss ? R.pine : R.wood, moss ? 0.42 + lit * 0.5 : lit, y);
      if (up < 13 && up > 3 && bark.at(px * 0.2, 9) * 9 > up - 2) sc.put(px, py, R.snow, u < 0.1 ? 0.98 : 0.68, y);
    }
  }
  for (let k = 0; k < 11; k++) for (const way of [-1, 1]) {
    const up = 50 + k * 8 + (way > 0 ? 4 : 0) + 3 * hash2(k, 9, seed);
    bough(sc, x + way * half(up) * 0.62, y - up, way, 60 + 24 * hash2(k, way + 3, seed) - k * 1.6, 15 + 5 * hash2(k, 4, seed), seed + 90 + k * 5 + way, y);
  }
  // And a dead limb or two below the green, with beard-moss on them.
  for (const [way, up, len] of [[-1, 38, 26], [1, 32, 20]]) {
    line(sc, x + way * 11, y - up, x + way * (11 + len), y - up - 3, R.wood, way < 0 ? 0.42 : 0.24, y, 2.4);
    for (let k = 4; k < len; k += 2) if (hash2(k, up, seed) > 0.35) line(sc, x + way * (11 + k), y - up - 2, x + way * (11 + k), y - up + 2 + 6 * hash2(k, 2, seed), R.cream, 0.18, y, 1);
    line(sc, x + way * 12, y - up - 2, x + way * (11 + len), y - up - 5, R.snow, 0.96, y, 1);
  }
}

/** A giant's head in stone, sunk to the mouth, asleep. */
function stonehead(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  const [w, h] = [48, 88];
  sc.blockEllipse(x, y - 2, 46, 6);
  if (sc.bare) return;
  const lump = new NearFbm(seed + 3, 3);
  // Turned a little to the right, and leaning.
  const z = (px: number, py: number): number | null => {
    const v = (y - py) / h;
    const u = (px - x - v * 7 + 2) / w;
    const wide = v > 0.55 ? Math.sqrt(Math.max(0, 1 - ((v - 0.55) / 0.46) ** 2)) : 1 - 0.62 * (0.55 - v) ** 1.5;
    const e = u / wide;
    if (Math.abs(e) > 1 || v > 1.01) return null;
    let d = 34 * Math.sqrt(1 - e * e * 0.92) * (v > 0.55 ? 0.6 + 0.4 * wide : 1);
    const f = u - 0.12;
    // The brow, the sockets under it, a long nose, and a shut mouth.
    d += 6.5 * Math.exp(-(((v - 0.6) / 0.05) ** 2)) * (Math.abs(f) < 0.66 ? 1 : 0.3);
    for (const s of [-1, 1]) {
      const [ex, ey] = [(f - s * 0.33) / 0.22, (v - 0.5) / 0.075];
      d -= 9 * Math.exp(-(ex * ex + ey * ey));
      // The lid, round over the eye, with a line under it where it closes.
      const lid = ex * ex * 1.3 + ((v - 0.485) / 0.052) ** 2;
      if (lid < 1) d += 6.5 * Math.sqrt(1 - lid);
      if (Math.abs(ex) < 0.95 && Math.abs(v - 0.452 - 0.018 * ex * ex) < 0.009) d -= 4;
      // Cheekbones.
      d += 3 * Math.exp(-(((f - s * 0.46) / 0.2) ** 2 + ((v - 0.35) / 0.09) ** 2));
    }
    const nose = clamp((0.62 - v) / 0.34);
    if (v > 0.27 && v < 0.62) d += (4 + 13 * nose) * Math.exp(-((f / (0.075 + 0.075 * nose)) ** 2));
    if (Math.abs(f) < 0.36 && Math.abs(v - 0.165 + 0.03 * f * f) < 0.011) d -= 6;
    d += 3.4 * Math.exp(-(((v - 0.205) / 0.028) ** 2 + (f / 0.3) ** 2)) + 3 * Math.exp(-(((v - 0.12) / 0.03) ** 2 + (f / 0.26) ** 2));
    // Hair or a helmet, in ridges, above the brow and down the side.
    if (v > 0.68 + 0.05 * Math.cos(f * 5)) d += 1.6 + 1.4 * Math.sin(f * 34 + v * 6);
    // A split, from the crown down past one eye.
    if (Math.abs(u + 0.44 - 0.12 * v + 0.05 * Math.sin(v * 21)) < 0.014 && v > 0.34) d -= 7;
    return d + (lump.at(px * 0.12, py * 0.12) - 0.5) * 3.2;
  };
  const rock = weathered(seed, R.rock, 1.5);
  const lichen = new NearFbm(seed + 6, 2);
  relief(sc, x - w - 8, y - h - 2, x + w + 12, y, y, z, (px, py, lit, up) => {
    if (y - py > h * 0.93 - 7 * lichen.at(px * 0.07, 2) && px < x + 34) return [R.snow, 0.74 + 0.26 * lit];
    const got = rock(px, py, lit, up);
    return got[0] === R.rock && lichen.at(px * 0.13 + 30, py * 0.11) > 0.69 ? [R.wight, 0.3 + 0.6 * lit] : got;
  }, 1.5);
  bank(sc, x + 3, y + 2, w + 13, 13, seed);
}

/** A river's fall as high as the picture, frozen, down the face of a cliff, with the dark behind it showing at the foot. */
function greatfall(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  const [w, h] = [70, 112];
  sc.blockRect(x - 62, y - 9, x + 62, y);
  if (sc.bare) return;
  const [edge, ledge, bulk] = [new Near(seed + 1), new Near(seed + 2), new NearFbm(seed + 3, 3)];
  const top = (px: number): number => y - h * (1 - Math.abs((px - x) / w) ** 3.2) * (0.86 + 0.2 * edge.at(px * 0.07, 1)) + (Math.abs(px - x) < 17 ? 7 : 0);
  relief(sc, x - w, y - h - 8, x + w, y, y, (px, py) => {
    if (py < top(px)) return null;
    const step = ledge.at(px * 0.05, py * 0.09);
    return 34 * bulk.at(px * 0.045, py * 0.03) + 9 * step + 5 * edge.at(px * 0.16 + 30, py * 0.05);
  }, weathered(seed, R.rock, 2.9), 1.7);
  for (let px = Math.floor(x - w); px <= x + w; px++) for (let d = 0; d < 3 + 2 * edge.at(px * 0.3, 4); d++) if (top(px) < y - 3) sc.put(px, top(px) + d, R.snow, px < x + 20 ? 0.97 : 0.72, y);
  // The ice: pillars and curtains side by side, each round, each beginning and ending where it likes.
  if (p.v === 'run') return void water();
  const [cols, drip] = [new Near(seed + 7), new Near(seed + 8)];
  const lip = y - h + 15;
  /** Dark behind it, at the foot, where the curtain has broken away. */
  const hollow = (px: number, py: number): boolean => y - py < 25 - 14 * ((px - x - 5) / 11) ** 2 - 5 * drip.at(px * 0.6, 7) && Math.abs(px - x - 5) < 11;
  relief(sc, x - 40, lip - 5, x + 40, y + 1, y, (px, py) => {
    const t = (py - lip) / (y - lip);
    const half = 15 + 17 * clamp(t) ** 1.3 + (drip.at(py * 0.05, 3) - 0.5) * 7;
    const u = (px - x) / half;
    if (Math.abs(u) > 1 || py < lip - 4 * (1 - u * u)) return null;
    const wide = 6.5 + 3 * cols.at(Math.floor(px / 8), 2);
    const f = (((px - x + 200 + 3 * cols.at(py * 0.03, px * 0.02)) / wide) % 1) - 0.5;
    return 14 * Math.sqrt(1 - u * u * 0.8) + 7 * Math.sqrt(Math.max(0, 0.27 - f * f)) + 5 * cols.at(px * 0.14, py * 0.06) + 10 * t;
  }, (px, py, lit) => {
    if (hollow(px, py)) return [R.stone, 0.05 + 0.5 * clamp((y - py - 15) / 14)];
    return lit > 0.84 ? [R.snow, 0.95] : [R.ice, 0.1 + 0.95 * lit];
  }, 1.4);
  for (let k = 0; k < 13; k++) {
    const px = Math.round(x - 4 + k * 1.5);
    const len = 4 + 9 * hash2(k, 5, seed);
    line(sc, px, y - 25 + (k - 6) ** 2 * 0.3, px, y - 25 + (k - 6) ** 2 * 0.3 + len, R.ice, 0.9 - 0.4 * hash2(k, 6, seed), y, 1);
  }
  bank(sc, x - 34, y + 2, 32, 11, seed);
  bank(sc, x + 38, y + 2, 34, 13, seed + 1);

  function water(): void {
    const [ropes] = [new Near(seed + 7)];
    for (let py = y - h + 12; py <= y; py++) {
      const t = (py - y + h) / h;
      const half = 13 + 13 * t;
      for (let px = Math.floor(x - half); px <= x + half; px++) {
        const r = ropes.at(px * 0.5, py * 0.05);
        sc.put(px, py, r > 0.5 || py > y - 9 ? R.snow : R.water, r > 0.5 ? 0.95 : py > y - 9 ? 0.8 + 0.2 * r : 0.6 + 0.4 * r, y);
      }
    }
  }
}

/** A ship, a long way from any sea, frozen in as it went down by the stern. */
function iceship(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  sc.blockRect(x - 62, y - 8, x + 56, y);
  if (sc.bare) return;
  const grain = new NearFbm(seed + 1, 2);
  const L = 66;
  // The sheer of it: high at the stem (to the left), sunk at the stern; and tipped over toward the eye.
  const rail = (px: number): number => {
    const u = (px - x) / L;
    return y - 25 - 12 * u * u - 9 * -u - (u < -0.72 ? ((-u - 0.72) / 0.28) ** 2 * 26 : 0) - (u > 0.6 ? ((u - 0.6) / 0.34) ** 2 * 17 : 0);
  };
  // The mast, leaning, with its yard down on one side and what is left of the sail.
  const [mx, my, tx, ty] = [x + 4, y - 24, x + 27, y - 111];
  line(sc, mx, my, tx, ty, R.wood, 0.3, y - 1, 3.6);
  line(sc, mx - 1.4, my, tx - 1.4, ty, R.wood, 0.56, y - 1, 1.2);
  const [ax, ay, bx, by] = [x - 34, y - 72, x + 66, y - 90];
  line(sc, ax, ay, bx, by, R.wood, 0.34, y - 1, 2.6);
  line(sc, ax, ay - 2, bx, by - 2, R.snow, 0.96, y - 1, 1.2);
  for (let px = ax + 3; px < bx - 3; px++) {
    const t = (px - ax) / (bx - ax);
    const from = ay + (by - ay) * t + 1;
    // Torn into strips, the longest near the mast.
    const strip = hash2(Math.floor(px / 7), 3, seed);
    const drop = (10 + 34 * strip) * (1 - Math.abs(t - 0.45) * 0.9) - 5 * hash2(px, 5, seed);
    if (strip < 0.2) continue;
    for (let d = 0; d < drop; d++) {
      const fold = Math.sin(px * 0.5 + d * 0.05 + strip * 9);
      const red = Math.floor((px - ax) / 14) % 2 === 0;
      sc.put(px + d * 0.12, from + d, red ? R.red : R.cream, (red ? 0.5 : 0.62) + 0.2 * fold - 0.1 * (d / 40), y - 1);
    }
  }
  for (const [ex, ey] of [[x - 58, y - 56], [x + 60, y - 30], [x - 20, y - 30]]) line(sc, tx - 1, ty + 5, ex, ey, R.leather, 0.3, y - 1, 1);
  // The hull, plank over plank, bulging toward the eye.
  for (let px = Math.floor(x - L); px <= x + L - 4; px++) {
    const u = (px - x) / L;
    const top = rail(px);
    const foot = y + 1 - 3 * Math.abs(u) ** 3 - (u < -0.66 ? ((-u - 0.66) / 0.34) ** 2 * 40 : 0) - (u > 0.7 ? ((u - 0.7) / 0.24) ** 2 * 13 : 0);
    for (let py = Math.floor(top); py <= foot; py++) {
      const t = (py - top) / Math.max(1, y + 1 - top);
      const plank = (t * 6.2) % 1;
      const n = grain.at(px * 0.06, py * 0.5);
      // A hole stove in her side.
      const hole = ((px - x - 24) / 11) ** 2 + ((py - y + 14) / 8) ** 2 + (hash2(px >> 1, py >> 1, seed) - 0.5) * 0.7;
      if (hole < 1) sc.put(px, py, R.ink, 0, y);
      else if (t < 0.09) sc.put(px, py, R.wood, 0.72, y);
      else sc.put(px, py, R.wood, 0.62 - 0.4 * t - 0.12 * u + (n - 0.5) * 0.3 - (plank < 0.17 ? 0.26 : 0), y);
      if (py - top < 2.4 && hash2(px >> 2, 1, seed) > 0.22) sc.put(px, py - 2, R.snow, 0.96, y);
    }
    if (px % 11 === 0 && u > -0.62 && u < 0.86) {
      // Shields along the rail, those that are left.
      if (hash2(px, 2, seed) > 0.36) for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
        const r = Math.hypot(dx, dy);
        if (r > 5.2) continue;
        const face = px % 22 ? R.gold : R.blue;
        sc.put(px + dx, top + 5 + dy, r < 1.6 || r > 4.3 ? R.metal : dx * dy > 0 ? face : R.cream, 0.66 - 0.05 * (dx + dy), y);
      }
    }
  }
  // The stem, carried up and curled over into a beast's head.
  let [hx, hy] = [x - L + 3, rail(x - L) + 3];
  for (let k = 0; k < 24; k++) {
    const a = 1.72 + k * 0.03;
    hx += Math.cos(a) * 0.9, hy -= Math.sin(a) * 0.9;
    for (let d = -3; d <= 2; d++) sc.put(hx + d, hy, R.wood, d < -1 ? 0.68 : d < 1 ? 0.44 : 0.22, y);
  }
  for (let dy = -4; dy <= 4; dy++) for (let dx = -13; dx <= 4; dx++) {
    const jaw = dx < -2 && dy > 0 ? Math.abs(dy - 2.6) < 1.2 && dx > -10 : dy <= 1 && Math.abs(dy + 1.4) < 3.4 - (dx < 0 ? -dx * 0.13 : 0);
    if (jaw) sc.put(hx + dx, hy + dy, R.wood, dy < -2 ? 0.78 : 0.46, y);
  }
  sc.put(hx - 3, hy - 2, R.gold, 0.9, y), sc.put(hx - 2, hy - 2, R.gold, 0.6, y);
  line(sc, hx + 2, hy - 4, hx + 7, hy - 8, R.wood, 0.5, y, 1.6);
  line(sc, hx - 9, hy - 5, hx + 3, hy - 5, R.snow, 0.97, y, 1.2);
  // Ice, pushed up in slabs where it closed on her.
  for (let k = 0; k < 22; k++) {
    const px = x - 62 + k * 5.6 + 3 * hash2(k, 1, seed);
    const tall = 4 + 10 * hash2(k, 2, seed);
    const lean = (hash2(k, 3, seed) - 0.5) * 9;
    for (let up = -2; up < tall; up++) {
      const half = 4.4 * (1 - up / tall) + 0.6;
      for (let dx = -half; dx <= half; dx++) sc.put(px + dx + lean * (up / tall), y + 2 - up, up > tall - 2.2 ? R.snow : R.ice, up > tall - 2.2 ? 0.97 : dx < 0 ? 0.86 : 0.42, y + 2);
    }
  }
}

/** A bridge of rock that nobody built, with the sky under it. */
function rockarch(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  sc.blockEllipse(x - 46, y - 2, 22, 5);
  sc.blockEllipse(x + 48, y - 2, 18, 5);
  if (sc.bare) return;
  const [rough, bed, bulk] = [new NearFbm(seed + 1, 3), new Near(seed + 2), new NearFbm(seed + 4, 3)];
  const z = (px: number, py: number): number | null => {
    const [dx, up] = [px - x, y - py];
    const wob = (rough.at(px * 0.07, py * 0.07) - 0.5) * 17;
    const outer = (dx / 72) ** 2 + (up / 100) ** 2 + wob * 0.006;
    const inner = ((dx - 3) / 33) ** 2 + ((up + 4) / 71) ** 2 + wob * 0.012;
    if (inner < 1 || (outer > 1 && !(up < 26 && Math.abs(dx) < 73 + wob * 0.4)) || Math.abs(dx) > 76) return null;
    // Laid down in beds, some of them eaten back further than others.
    const b = bed.at(3, (py + px * 0.13) * 0.17);
    return 15 * Math.sqrt(clamp(Math.min(inner - 1, 1.2 - outer) * 2.2)) + 9 * b + 13 * bulk.at(px * 0.06, py * 0.05);
  };
  relief(sc, x - 78, y - 106, x + 78, y, y, z, weathered(seed, R.rock, 2.7), 1.9);
  for (let px = x - 76; px <= x + 76; px++) {
    let py = y - 106;
    while (py < y && z(px, py) === null) py++;
    if (py < y - 14) for (let d = 0; d < 3 + 3 * rough.at(px * 0.12, 3); d++) sc.put(px, py + d - 1, R.snow, px < x + 24 ? 0.98 : 0.72, y);
  }
  // Icicles in the shade under the span.
  for (let k = 0; k < 26; k++) {
    const px = x - 26 + k * 2.2;
    let py = y - 40;
    while (py > y - 100 && z(px, py) === null) py--;
    if (py < y - 44) line(sc, px, py + 1, px, py + 1 + 2 + 9 * hash2(k, 1, seed) ** 2, R.ice, 0.92, y, 1);
  }
  bank(sc, x - 48, y + 2, 32, 10, seed);
  bank(sc, x + 50, y + 2, 28, 12, seed + 1);
}

/** The bones of something that was longer than a hall, half out of the snow. */
function giantribs(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  sc.blockEllipse(x - 52, y - 1, 20, 5);
  for (let k = 0; k < 6; k++) sc.blockEllipse(x - 20 + k * 15, y - 1, 4, 3);
  if (sc.bare) return;
  const wear = new NearFbm(seed + 1, 2);
  const bone = (px: number, py: number, s: number, base: number): void => sc.put(px, py, R.cream, clamp(s * 0.92 + (wear.at(px * 0.2, py * 0.2) - 0.5) * 0.3), base);
  /** A rib, from the spine out, over and down into the snow. `near` for those on this side. */
  const rib = (k: number, near: boolean): void => {
    const tall = (near ? 88 : 80) - Math.abs(k - 1.7) ** 1.7 * 5.5;
    const cx = x - 23 + k * 15.5 + (near ? 0 : 9);
    const foot = near ? y + 1 : y - 7;
    const broken = near && k === 3 ? 0.62 : 1.02;
    for (let t = 0; t < broken; t += 0.004) {
      // Up out of the snow, bowed outward, and in again at the top to where the back was.
      const up = tall * Math.sin(t * 1.57);
      const px = cx + (near ? -1 : 1) * 11 * Math.sin(t * 2.6) + (near ? 7 : -2) * t;
      const w = 1.4 + 2.2 * (1 - t) * (0.6 + t) + (t > 0.94 ? 1 : 0);
      for (let d = -w; d <= w; d++) bone(px + d, foot - up, near ? 0.72 - 0.38 * (d / w) : 0.26 - 0.16 * (d / w), near ? y : y - 8);
      if (near && t > 0.75) sc.put(px - w * 0.3, foot - up - 1.4, R.snow, 0.98, y);
    }
  };
  for (let k = 0; k < 6; k++) rib(k, false);
  // The backbone, a joint at a time, going down into a drift behind.
  for (let k = 0; k < 13; k++) {
    const t = k / 12;
    const px = x - 34 + k * 8.6;
    const up = 90 - 5.5 * Math.abs(k - 4.2) ** 1.42;
    if (up < 6) continue;
    const r = 5.4 - 2.4 * t;
    for (let dy = -r - 6 * (1 - t); dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dy < -r ? Math.abs(dx) > 1.6 : dx * dx + dy * dy > r * r) continue;
      bone(px + dx, y - up + dy, 0.66 - 0.3 * (dx / r) - 0.24 * (dy / r), y - 1);
    }
    line(sc, px - 1, y - up - r - 6 * (1 - t), px + 1.5, y - up - r - 6 * (1 - t), R.snow, 0.98, y - 1, 1.4);
  }
  for (let k = 0; k < 6; k++) rib(k, true);
  // The skull, down on its jaw, looking out of the picture.
  const jaw = (px: number, py: number): number | null => {
    const [u, v] = [(px - x + 53) / 25, (y - py) / 35];
    const crown = v > 0.42 ? 1 - ((v - 0.42) / 0.58) ** 2 : 1;
    const half = Math.sqrt(Math.max(0, crown)) * (v < 0.42 ? 0.62 + 0.6 * v : 0.9);
    const e = (u + 0.12 * (1 - v)) / Math.max(0.01, half);
    if (Math.abs(e) > 1 || v < 0) return null;
    let d = 13 * Math.sqrt(1 - e * e);
    for (const s of [-0.42, 0.36]) d -= 15 * Math.exp(-(((u - s) / 0.17) ** 2 + ((v - 0.56) / 0.13) ** 2) * 1.5);
    d -= 11 * Math.exp(-(((u + 0.06) / 0.1) ** 2 + ((v - 0.31) / 0.1) ** 2));
    if (v < 0.15 && Math.sin(px * 1.15) > 0.35) d -= 6;
    return d;
  };
  relief(sc, x - 82, y - 37, x - 24, y + 1, y + 1, jaw, (px, py, lit, up) => (up > 1.55 && y - py > 26 ? [R.snow, 0.97] : [R.cream, lit * 1.05 - 0.1 + (wear.at(px * 0.2, py * 0.2) - 0.5) * 0.2]), 1.35);
  // Tusks, or horns.
  for (const s of [-1, 1]) for (let t = 0; t < 1; t += 0.012) {
    const [px, py] = [x - 53 + s * (11 + 25 * Math.sin(t * 2.1)), y - 12 - (s < 0 ? 0 : 4) - 27 * t * t + 9 * Math.sin(t * 3)];
    const w = 3.4 * (1 - t) + 0.6;
    for (let d = -w; d <= w; d++) bone(px, py + d, 0.8 - 0.34 * (d / w), y + 1);
  }
  bank(sc, x + 6, y + 3, 78, 9, seed);
}

/** Cut stone in courses, each a little unlike the next; and a stretch of wall of it, its top broken as it likes. */
function masonry(sc: Scene, y: number, seed: number) {
  const [grain, bite] = [new NearFbm(seed + 1, 3), new Near(seed + 2)];
  const course = (px: number, py: number, lit: number, foot = y): void => {
    const row = Math.floor(py / 6);
    const col = Math.floor((px + (row & 1 ? 5 : 0) + 3 * hash2(row, 1, seed)) / 11);
    const seam = py % 6 === 0 || Math.floor((px + (row & 1 ? 5 : 0) + 3 * hash2(row, 1, seed)) % 11) === 0;
    sc.put(px, py, R.rock, lit + (hash2(col, row, seed) - 0.5) * 0.2 + (grain.at(px * 0.2, py * 0.2) - 0.5) * 0.22 - (seam ? 0.2 : 0), foot);
  };
  const wall = (x0: number, x1: number, top: (px: number) => number, lit: (px: number) => number): void => {
    for (let px = Math.floor(x0); px <= x1; px++) {
      const t = top(px);
      for (let py = Math.floor(y - t); py <= y; py++) {
        if (py - (y - t) < 2 + 1.4 * bite.at(px * 0.3, 8)) sc.put(px, py, R.snow, lit(px) > 0.3 ? 0.97 : 0.68, y);
        else course(px, py, lit(px));
      }
    }
  };
  return { grain, bite, course, wall };
}
/** The way in, black under a round arch, and one leaf of the gate hanging in it. */
function gateway(sc: Scene, x: number, y: number, ramp = R.rock): void {
  for (let up = 0; up < 33; up++) {
    const half = up < 21 ? 10 : Math.sqrt(Math.max(0, 100 - (up - 21) ** 2 * 0.75));
    for (let dx = -half - 2.4; dx <= half + 2.4; dx++) sc.put(x + 2 + dx, y - up, Math.abs(dx) > half ? ramp : R.ink, Math.abs(dx) > half ? 0.72 - 0.02 * up + (dx > 0 ? -0.24 : 0) : 0, y);
  }
  for (let up = 1; up < 24; up++) for (let k = 0; k < 7; k++) sc.put(x - 7 + k - up * 0.06, y - up - k * 0.3, up === 6 || up === 18 ? R.metal : R.wood, up === 6 || up === 18 ? 0.3 : 0.42 - (k % 3 ? 0 : 0.2), y);
}
/** What flies over a place, if anybody has it: from the top of a wall, on a pole. */
function colours(sc: Scene, p: P, x: number, from: number, y: number): void {
  if (p.v !== 'held') return;
  const ramp = p.ramp && isRamp(p.ramp) ? R[p.ramp] : R.red;
  line(sc, x, from, x, from - 34, R.wood, 0.3, y, 1.8);
  for (let k = 0; k < 20; k++) for (let d = 0; d < 12 - (k > 13 ? (k - 13) * 1.2 : 0); d++) if (ramp === R.red || hash2(k, d, 5) > (k - 8) / 22) sc.put(x + 1 + k, from - 33 + d + Math.sin(k * 0.5) * 1.6, ramp, 0.42 + 0.3 * Math.sin(k * 0.5 + 1) - (d > 9 ? 0.2 : 0), y);
}
/** Where a wall has come down, at the low end of it. */
function rubble(sc: Scene, x: number, y: number, seed: number): void {
  for (let k = 0; k < 9; k++) {
    const [bx, r] = [x + 20 + k * 6.4, 2 + 4 * hash2(k, 7, seed)];
    for (let dy = -r; dy <= 0; dy++) for (let dx = -r; dx <= r; dx++) sc.put(bx + dx, y + 3 + dy + 2 * hash2(k, 8, seed), dy < -r + 1.6 ? R.snow : R.rock, dy < -r + 1.6 ? 0.95 : dx < 0 ? 0.52 : 0.3, y + 3);
  }
}
/** What stands in the way in any of them: all of it but the gate. */
function fortBlocks(sc: Scene, x: number, y: number): void {
  sc.blockRect(x - 68, y - 8, x - 9, y);
  sc.blockRect(x + 13, y - 8, x + 68, y);
  sc.blockRect(x - 9, y - 12, x + 13, y - 4);
}
const teeth = (px: number): number => (((Math.floor(px) % 12) + 12) % 12 < 7 ? 6 : 0);

/** What is left of a fort: a gate, a length of wall with its teeth out, and one tower open to the sky. */
function ruinfort(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  fortBlocks(sc, x, y);
  if (sc.bare) return;
  const { grain, bite, course, wall } = masonry(sc, y, seed);
  // The far wall, seen over the near one through the break.
  for (let px = x + 8; px < x + 58; px++) for (let py = Math.floor(y - 47 - 6 * bite.at(px * 0.1, 2)); py < y - 14; py++) sc.put(px, py, R.rock, 0.62 + (grain.at(px * 0.2, py * 0.2) - 0.5) * 0.2 - (py % 6 ? 0 : 0.1), y - 1);
  wall(x + 12, x + 68, (px) => 44 * clamp(1.02 - ((px - x - 12) / 56) * 0.85) + 9 * (bite.at(px * 0.13, 3) - 0.5) + (px < x + 26 ? teeth(px) : 0), () => 0.4);
  // The gatehouse, with the way in black under its arch.
  wall(x - 20, x + 20, (px) => 56 + teeth(px + 4) - (px > x + 9 ? 7 * bite.at(px * 0.3, 5) : 0), (px) => (px < x - 12 ? 0.58 : 0.44));
  gateway(sc, x, y);
  // The tower: round, its top fallen in, a window or two.
  for (let px = x - 68; px <= x - 20; px++) {
    const u = (px - x + 44) / 24;
    const top = 100 - 30 * clamp((u + 0.1) * 0.9) - 9 * bite.at(px * 0.18, 6) - (u > 0.35 ? 13 : 0);
    const lit = 0.56 - 0.4 * u;
    for (let py = Math.floor(y - top); py <= y; py++) {
      const edge = py - (y - top) < 2.6;
      if (edge) sc.put(px, py, R.snow, u < 0.3 ? 0.98 : 0.66, y);
      else course(px, py + Math.round(3 * u * u), lit);
      const band = Math.round(y - 60 + 2 * u * u);
      if (py === band || py === band + 1) sc.put(px, py, R.rock, lit + 0.22 - (py === band ? 0 : 0.36), y);
    }
  }
  for (const [wx, up] of [[-48, 72], [-39, 40]]) for (let k = 0; k < 11; k++) for (let dx = 0; dx < 3; dx++) sc.put(x + wx + dx, y - up + k, R.ink, 0, y);
  line(sc, x - 49, y - 62, x - 44, y - 62, R.snow, 0.98, y, 1.4);
  colours(sc, p, x + 12, y - 58, y);
  rubble(sc, x, y, seed);
  bank(sc, x - 46, y + 2, 34, 8, seed);
}

/** A stockade: whole trees set on end and sharpened, a lookout on legs behind them, and a gap where some have rotted through. */
function logfort(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  fortBlocks(sc, x, y);
  if (sc.bare) return;
  const bark = new NearFbm(seed + 1, 3);
  /** One trunk, on end: its foot, how tall, how thick, and how far it leans over at the top. */
  const trunk = (cx: number, foot: number, tall: number, w: number, lean = 0, dim = 0): void => {
    for (let up = 0; up <= tall; up++) {
      const point = Math.max(0, up - (tall - w * 1.9)) / (w * 1.9);
      const half = (w / 2) * (1 - point * 0.92);
      const mid = cx + lean * (up / tall) ** 2;
      for (let dx = Math.floor(-half); dx <= half; dx++) {
        const u = dx / Math.max(1, w / 2);
        const cut = point > 0;
        if (cut && up > tall - 3.5 && u < 0.4) sc.put(mid + dx, foot - up, R.snow, 0.97 - dim, foot);
        else sc.put(mid + dx, foot - up, cut ? R.cream : R.wood, (cut ? 0.42 : 0.4) - 0.2 * u - dim + (bark.at((mid + dx) * 0.5, up * 0.07) - 0.5) * 0.34, foot);
      }
    }
  };
  // The lookout, on four legs: a floor, a rail, and a roof of boughs with the snow on it.
  const [tx, ty] = [x - 44, y - 6];
  for (const [dx, d] of [[-15, 0.14], [13, 0.18], [-19, 0], [17, 0.06]]) line(sc, tx + dx, ty, tx + dx * 0.72, ty - 70, R.wood, 0.42 - d, ty, 3);
  line(sc, tx - 16, ty - 40, tx + 12, ty - 62, R.wood, 0.3, ty, 1.8), line(sc, tx + 15, ty - 40, tx - 12, ty - 62, R.wood, 0.36, ty, 1.8);
  for (let dx = -20; dx <= 20; dx++) for (let k = 0; k < 5; k++) sc.put(tx + dx, ty - 70 + k, R.wood, k ? 0.34 - 0.004 * dx : 0.62, ty);
  for (let dx = -18; dx <= 18; dx++) for (let k = 0; k < 14; k++) if (dx % 5 < 4 || k < 2) sc.put(tx + dx, ty - 84 + k, R.wood, (k < 2 ? 0.6 : 0.44) - 0.005 * dx - (k === 2 ? 0.2 : 0), ty);
  for (let dx = -14; dx <= 14; dx += 28) line(sc, tx + dx, ty - 84, tx + dx, ty - 98, R.wood, 0.36, ty, 2.2);
  for (let k = 0; k < 15; k++) {
    const half = 25 * (1 - k / 15.5);
    for (let dx = -half; dx <= half; dx++) sc.put(tx + dx, ty - 96 - k, k > 2 && dx < half * 0.6 ? R.snow : R.wood, k > 2 && dx < half * 0.6 ? 0.96 - 0.12 * (dx / 25) : 0.24, ty);
  }
  // The far side of it, over the near one, and then the near one, left and right of the gate.
  for (let k = 0; k < 15; k++) trunk(x - 60 + k * 8.2, y - 9, 40 + 7 * hash2(k, 4, seed), 7.4, 0, 0.16);
  for (let k = 0; k < 8; k++) trunk(x - 65 + k * 6.9, y, 46 + 9 * hash2(k, 1, seed), 7.6, 3 * (hash2(k, 2, seed) - 0.5));
  for (let k = 0; k < 8; k++) {
    // Down at that end they have gone at the foot, and lie as they fell.
    const gone = k > 4;
    trunk(x + 19 + k * 6.9, y, gone ? 26 - (k - 5) * 9 : 45 + 9 * hash2(k, 3, seed), 7.6, gone ? 5 + k : 2 * (hash2(k, 5, seed) - 0.5));
  }
  for (const [ax, ay, bx, by] of [[42, 1, 74, -6], [47, 4, 70, 3]]) {
    line(sc, x + ax, y + ay, x + bx, y + by, R.wood, 0.34, y + 4, 6);
    line(sc, x + ax, y + ay - 3, x + bx, y + by - 3, R.snow, 0.94, y + 4, 2);
  }
  // Two rails along it; and the gate, between two trunks bigger than the rest, with a skull over it.
  for (const up of [15, 34]) for (let px = x - 68; px < x + 48; px++) if (px < x - 11 || px > x + 15) for (let k = 0; k < 3; k++) sc.put(px, y - up + k, R.wood, k ? 0.2 : 0.56, y);
  for (let up = 0; up < 36; up++) for (let dx = -10; dx <= 10; dx++) sc.put(x + 2 + dx, y - up, R.ink, 0, y);
  for (let up = 1; up < 30; up++) for (let k = 0; k < 8; k++) sc.put(x - 7 + k - up * 0.05, y - up - k * 0.3, R.wood, up % 12 < 2 ? 0.24 : 0.46 - (k % 3 ? 0 : 0.2), y);
  trunk(x - 11, y, 62, 9.5), trunk(x + 15, y, 60, 9.5);
  for (let dx = -20; dx <= 24; dx++) for (let k = 0; k < 7; k++) sc.put(x + dx, y - 43 + k - dx * 0.03, k < 2 ? R.snow : R.wood, k < 2 ? 0.96 : 0.46 - 0.05 * k, y);
  for (let k = 0; k < 9; k++) for (let dx = -4 + k * 0.28; dx <= 4 - k * 0.28; dx++) sc.put(x + 2 + dx, y - 34 + k, Math.abs(Math.abs(dx) - 2) < 0.9 && k > 1 && k < 4 ? R.ink : R.cream, Math.abs(Math.abs(dx) - 2) < 0.9 && k > 1 && k < 4 ? 0 : 0.86 - 0.04 * dx, y);
  for (const s of [-1, 1]) for (let t = 0; t < 1; t += 0.05) sc.put(x + 2 + s * (4 + 9 * t), y - 33 - 8 * t * t + 2 * t, R.cream, 0.74, y), sc.put(x + 2 + s * (4 + 9 * t), y - 32 - 8 * t * t + 2 * t, R.cream, 0.5, y);
  colours(sc, p, x + 15, y - 58, y);
  bank(sc, x - 40, y + 2, 32, 7, seed), bank(sc, x + 40, y + 2, 22, 5, seed + 1);
}

/** A gatehouse, and hardly anything but: two square towers shoulder to shoulder with a way between them, and the wall they were the end of. */
function gatefort(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  fortBlocks(sc, x, y);
  if (sc.bare) return;
  const { bite, course, wall } = masonry(sc, y, seed);
  // The wall, going off from each side of it, lower the further it goes.
  wall(x + 38, x + 70, (px) => 40 * clamp(1 - ((px - x - 36) / 34) * 0.86) + 7 * (bite.at(px * 0.15, 3) - 0.5), () => 0.38);
  wall(x - 74, x - 34, (px) => 30 + 8 * bite.at(px * 0.11, 4) + (px > x - 58 ? teeth(px) : -6), () => 0.5);
  // Between the towers, set back, a bridge with a row of slots in it, and the gate below.
  wall(x - 14, x + 18, (px) => 64 + teeth(px + 2), () => 0.34);
  for (let k = 0; k < 4; k++) for (let up = 0; up < 9; up++) sc.put(x - 8 + k * 7, y - 46 - up, R.ink, 0, y);
  for (let px = x - 13; px <= x + 17; px++) for (let k = 0; k < 6; k++) sc.put(px, y - 58 + k * 0.4, R.rock, k ? 0.1 : 0.6, y);
  gateway(sc, x, y);
  // One of them has kept its top, and stands out over its own wall on a row of stone brackets. The other has not.
  const tower = (x0: number, x1: number, tall: number, whole: boolean): void => {
    const side = x1 - 8;
    for (let px = x0; px <= x1; px++) {
      const lit = px > side ? 0.2 : 0.56 - 0.1 * ((px - x0) / (x1 - x0));
      const top = whole ? tall : tall - 26 * clamp((px - x0) / (x1 - x0)) ** 1.6 - 8 * bite.at(px * 0.22, 9);
      for (let py = Math.floor(y - top); py <= y; py++) {
        if (!whole && py - (y - top) < 2.5) sc.put(px, py, R.snow, lit > 0.3 ? 0.97 : 0.66, y);
        else course(px, py, lit);
      }
    }
    for (const up of [30, 62]) for (let k = 0; k < 12; k++) for (let dx = 0; dx < 3; dx++) sc.put((x0 + side) / 2 + dx - 1, y - up - k, R.ink, 0, y);
    line(sc, (x0 + side) / 2 - 3, y - 28, (x0 + side) / 2 + 4, y - 28, R.snow, 0.98, y, 1.4), line(sc, (x0 + side) / 2 - 3, y - 60, (x0 + side) / 2 + 4, y - 60, R.snow, 0.98, y, 1.4);
    if (!whole) return;
    for (let px = x0 - 4; px <= x1 + 4; px++) {
      const lit = px > side + 2 ? 0.22 : 0.6;
      const up = tall + 12 + teeth(px + 1) * 1.3;
      for (let k = 0; k <= up - tall + 4; k++) sc.put(px, y - up + k, k < 2 ? R.snow : R.rock, k < 2 ? (lit > 0.3 ? 0.97 : 0.68) : lit + (hash2(px >> 3, (k + 40) >> 2, seed) - 0.5) * 0.18, y);
      if (((px - x0 + 40) % 8) < 4) for (let k = 0; k < 6; k++) sc.put(px, y - tall + 4 + k, R.rock, 0.42 - 0.05 * k, y);
      else for (let k = 0; k < 5; k++) sc.put(px, y - tall + 4 + k, R.rock, 0.06, y);
    }
  };
  tower(x - 44, x - 13, 84, true);
  tower(x + 17, x + 46, 78, false);
  colours(sc, p, x + 2, y - 66, y);
  rubble(sc, x + 6, y, seed);
  bank(sc, x - 56, y + 2, 26, 8, seed);
}

/** A round house of dry stone as big as a hill, two walls thick with a stair going up between them, and a bite out of one side. */
function broch(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  fortBlocks(sc, x, y);
  if (sc.bare) return;
  const [grain, bite] = [new NearFbm(seed + 1, 3), new Near(seed + 2)];
  const cx = x - 8;
  /** How far out the wall stands at a height, and how high it goes: down in steps on the side where it has fallen. */
  const half = (up: number): number => 58 - 0.2 * up + 0.0008 * up * up;
  const top = (u: number): number => (u < 0.12 ? 88 + 4 * bite.at(u * 9, 1) : 88 - 74 * clamp((u - 0.12) / 0.8) ** 0.8 + 8 * (bite.at(u * 12, 2) - 0.5));
  const slab = (px: number, py: number, u: number, lit: number): void => {
    // Flat stones with no mortar: thin, long, and no two courses the same.
    const row = Math.floor((py + 2 * u * u) / 4);
    const long = 8 + 7 * hash2(row, 3, seed);
    const along = (Math.asin(clamp(u * 0.5 + 0.5) * 2 - 1) * 58 + 200 + 9 * hash2(row, 4, seed)) / long;
    const seam = Math.floor(py + 2 * u * u) % 4 === 0 || along % 1 < 0.1;
    sc.put(px, py, R.rock, lit + (hash2(Math.floor(along), row, seed) - 0.5) * 0.24 + (grain.at(px * 0.2, py * 0.2) - 0.5) * 0.2 - (seam ? 0.17 : 0), y);
  };
  // The inside of the far wall, seen where the near one is down: ledges, and the dark ways between the two skins of it.
  for (let px = Math.floor(cx - 4); px <= cx + 50; px++) {
    const u = (px - cx) / 52;
    const t = 82 - 30 * clamp(u) ** 2 - 5 * bite.at(px * 0.2, 5);
    for (let py = Math.floor(y - t); py < y - 6; py++) {
      const up = y - py;
      const ledge = up % 22 < 3;
      const hole = up % 22 > 7 && up % 22 < 16 && (px - Math.floor(cx)) % 17 > 10;
      if (py - (y - t) < 2) sc.put(px, py, R.snow, 0.8, y - 2);
      else if (hole) sc.put(px, py, R.ink, 0.02, y - 2);
      else sc.put(px, py, R.rock, (ledge ? 0.5 : 0.24) + 0.12 * u + (hash2(px >> 3, py >> 2, seed) - 0.5) * 0.12, y - 2);
    }
  }
  for (let px = Math.floor(cx - 60); px <= cx + 60; px++) for (let py = Math.floor(y - 96); py <= y; py++) {
    const up = y - py;
    const u = (px - cx) / half(up);
    if (Math.abs(u) > 1 || up > top(u)) continue;
    const lit = 0.62 - 0.4 * u - 0.12 * u * u;
    if (top(u) - up < 2.6) sc.put(px, py, R.snow, u < 0.4 ? 0.98 : 0.7, y);
    // Broken through on the slant, both skins of it show, with a gap to walk in between.
    else if (u > 0.14 && top(u) - up < 10) sc.put(px, py, top(u) - up > 4.5 && top(u) - up < 7.5 ? R.ink : R.rock, top(u) - up > 4.5 && top(u) - up < 7.5 ? 0.04 : 0.66 - 0.3 * u, y);
    else slab(px, py, u, lit);
  }
  // Three slots, going round it as the stair does. The way in is low, under one long stone.
  for (const [dx, up] of [[-38, 34], [-24, 52], [-6, 68]]) for (let k = 0; k < 8; k++) for (let d = 0; d < 3; d++) sc.put(cx + dx + d, y - up - k, R.ink, 0, y);
  for (let up = 0; up < 27; up++) for (let dx = -10; dx <= 10; dx++) sc.put(x + 2 + dx * (1 - up * 0.008), y - up, R.ink, 0, y);
  for (let up = 0; up < 27; up++) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) sc.put(x + 2 + s * (10 + k - up * 0.08), y - up, R.rock, (s < 0 ? 0.74 : 0.36) - (up % 7 === 0 ? 0.25 : 0), y);
  for (let dx = -17; dx <= 17; dx++) for (let k = 0; k < 9 - Math.abs(dx) * 0.2; k++) sc.put(x + 2 + dx, y - 34 + k + Math.abs(dx) * 0.12, k < 2 ? R.snow : R.rock, k < 2 ? 0.98 : 0.66 - 0.05 * k - 0.006 * dx, y);
  colours(sc, p, cx - 14, y - 88, y);
  rubble(sc, x + 4, y, seed);
  bank(sc, x - 44, y + 2, 30, 9, seed);
}

/** A hill that smokes, black where nothing lies on it, with a hot pool at its foot. */
function kettle(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  sc.blockEllipse(x, y - 3, 62, 7);
  if (sc.bare) return;
  const [rough, crack] = [new NearFbm(seed + 1, 3), new Near(seed + 2)];
  const h = 84;
  const half = (up: number): number => 13 + 62 * (1 - clamp(up / h)) ** 1.5;
  // The smoke of it, first, going up behind and leaning.
  for (let k = 0; k < 50; k++) {
    const cy = y - h + 4 - k * 1.25;
    const cx = x + 4 + k * 0.5 + Math.sin(k * 0.2 + seed) * (1 + k * 0.05);
    const r = 8 + k * 0.5;
    for (let py = Math.floor(cy - r * 0.6); py <= cy + r * 0.6; py++) for (let px = Math.floor(cx - r); px <= cx + r; px++) {
      const d = Math.hypot((px - cx) / r, (py - cy) / (r * 0.6));
      const n = fbm(px * 0.08, py * 0.09, seed + 5, 3);
      if (d < 0.5 + n && hash2(px, py, 3) > 0.06 + k * 0.012) sc.put(px, py, R.fur, clamp(0.42 + n * 0.8 - 0.3 * ((px - cx) / r)), y - 2);
    }
  }
  relief(sc, x - 78, y - h - 2, x + 78, y, y, (px, py) => {
    const up = y - py;
    const u = (px - x) / (half(up) * (0.92 + 0.16 * rough.at(up * 0.12, px < x ? 1 : 9)));
    if (Math.abs(u) > 1 || up > h - 3 * rough.at(px * 0.2, 4)) return null;
    // Gullies, running down it and widening.
    return 30 * Math.sqrt(1 - u * u) + 12 * rough.at(u * 5 + 7, up * 0.02) + 5 * rough.at(px * 0.1, py * 0.1);
  }, (px, py, lit) => {
    const up = y - py;
    const c = Math.abs(crack.at(px * 0.09, py * 0.045) - 0.5);
    if (up > 34 && c < 0.016 + 0.0006 * (up - 34)) return [R.fire, 0.3 + (0.62 * (up - 30)) / h];
    if (up < 26 && rough.at(px * 0.06 + 20, py * 0.1) > 0.45 + up * 0.012) return [R.snow, 0.62 + 0.36 * lit];
    return [R.fur, lit * 0.72 - 0.04];
  }, 1.5);
  // The mouth, with the heat showing in it.
  for (let dy = -4; dy <= 3; dy++) for (let dx = -12; dx <= 12; dx++) {
    const d = Math.hypot(dx / 12.5, dy / 3.9);
    if (d < 1) sc.put(x + dx, y - h + 3 + dy, d > 0.74 ? R.fur : R.fire, d > 0.74 ? 0.16 : 0.85 - 0.5 * d + 0.2 * hash2(dx, dy, seed), y);
  }
  // The pool: hot, blue going to green, with a crust of yellow round it.
  const shore = new Near(seed + 4);
  for (let dy = -7; dy <= 7; dy++) for (let dx = -40; dx <= 40; dx++) {
    const d = Math.hypot(dx / 37, dy / 6.2) + (shore.at((x + dx) * 0.13, dy * 0.2) - 0.5) * 0.36;
    if (d < 1) sc.put(x + dx, y + 2 + dy, d > 0.84 ? R.gold : R.glow, d > 0.84 ? 0.5 + 0.4 * hash2(dx, dy, seed) : 0.86 - 0.62 * (0.84 - d) + 0.1 * Math.sin(dx * 0.3 + dy * 2), y + 1);
    else if (d < 1.2) sc.put(x + dx, y + 2 + dy, R.fur, 0.3 + 0.3 * hash2(dx, dy, seed), y + 1);
  }
  for (let k = 0; k < 6; k++) for (let up = 0; up < 26; up++) for (let dx = -3 - up * 0.18; dx <= 3 + up * 0.18; dx++) {
    const px = x - 30 + k * 12 + dx + Math.sin(up * 0.25 + k * 2) * 2.5;
    if (hash2(Math.floor(px), up, k) > 0.5 + up * 0.018) sc.put(px, y + 1 - up, R.snow, 0.8, y + 2);
  }
}

/** Where something came down: a pit, burnt out of the ground in rays, and it in the bottom, not yet cold. */
function fallenstar(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  sc.blockEllipse(x, y - 4, 24, 5);
  if (sc.bare) return;
  const [rough, crack, lumps] = [new NearFbm(seed + 1, 3), new Near(seed + 2), new NearFbm(seed + 3, 3)];
  // The rim, thrown up all round: its far side behind, its near side cut through toward the eye.
  relief(sc, x - 78, y - 44, x + 78, y - 6, y - 12, (px, py) => {
    const u = (px - x) / 74;
    const top = y - 21 - 21 * Math.sqrt(Math.max(0, 1 - u * u)) * (0.72 + 0.5 * rough.at(px * 0.1, 1));
    return Math.abs(u) > 1 || py < top ? null : 24 * rough.at(px * 0.07, py * 0.1) - (py - top) * 0.5;
  }, weathered(seed, R.fur, 2.4), 2);
  for (let py = y - 25; py < y + 12; py++) for (let px = Math.max(0, x - 80); px < Math.min(PW, x + 80); px++) {
    const [dx, dy] = [(px - x) / 66, (py - y + 5) / 16];
    const d = Math.hypot(dx, dy) + (rough.at(px * 0.09, py * 0.2) - 0.5) * 0.3;
    if (d > 1 || py < y - 21) continue;
    sc.put(px, py, d < 0.42 ? R.ink : R.fur, d < 0.42 ? 0 : 0.08 + 0.42 * d + 0.12 * hash2(px, py, seed), y - 11);
  }
  // What it threw out: clods and cinders, thinning as they go.
  for (let k = 0; k < 420; k++) {
    const [a, out] = [hash2(k, 1, seed) * Math.PI * 2, 0.9 + 1.1 * hash2(k, 2, seed) ** 2];
    const [px, py] = [Math.round(x + Math.cos(a) * 68 * out), Math.round(y - 4 + Math.sin(a) * 22 * out)];
    if (px < 0 || px >= PW || py < y - 8 || py >= PH || sc.pri[py * PW + px]) continue;
    const big = hash2(k, 3, seed) > 0.86 ? 2 : 1;
    for (let d = 0; d < big + 1; d++) sc.put(px + d, py, R.fur, 0.16 + 0.4 * hash2(k, 4, seed), 0), big > 1 && sc.put(px + d, py - 1, R.fur, 0.5, 0);
  }
  // It: iron, pitted like a cheese, taller than a man, and red in the cracks.
  const z = (px: number, py: number): number | null => {
    const [u, v] = [(px - x) / 25, (py - y + 27) / 27];
    const r = u * u + v * v + (lumps.at(px * 0.08, py * 0.08) - 0.5) * 0.7;
    if (r > 1 || py > y) return null;
    const pit = lumps.at(px * 0.21 + 60, py * 0.21);
    return 26 * Math.sqrt(1 - Math.max(0, r)) - (pit > 0.6 ? 6 * (pit - 0.6) * 10 : 0);
  };
  relief(sc, x - 32, y - 62, x + 32, y, y, z, (px, py, lit) => {
    const c = Math.abs(crack.at(px * 0.1 + 0.4 * lumps.at(px * 0.1, py * 0.1), py * 0.085) - 0.5);
    if (c < 0.035) return [R.fire, 0.86 - c * 12];
    if (c < 0.065) return [R.fire, 0.2];
    return [R.metal, 0.04 + lit * 0.74];
  }, 1.7);
  for (let up = 0; up < 40; up++) for (let dx = -16; dx <= 16; dx++) if (fbm((x + dx) * 0.13, (y - up) * 0.1, seed + 8, 2) > 0.56 + up * 0.004 + Math.abs(dx) * 0.006) if (hash2(dx, up, 1) > 0.4) sc.put(x + dx + up * 0.2, y - 52 - up, R.grey, 0.7 + 0.3 * hash2(dx, up, 2), y);
}

/** Black glass, stood up out of the ground in blades. */
function glassspires(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  sc.blockEllipse(x, y - 2, 56, 6);
  if (sc.bare) return;
  const blades = Array.from({ length: 15 }, (_, k) => ({
    x: x + (k - 7) * 7.6 + 5 * (hash2(k, 1, seed) - 0.5), h: (108 - Math.abs(k - 6.4) * 11) * (0.5 + 0.56 * hash2(k, 2, seed)), w: 6 + 6.5 * hash2(k, 3, seed), lean: (k - 7) * 1.9 + 9 * (hash2(k, 4, seed) - 0.5), y: y - 7 + 8 * hash2(k, 5, seed),
  })).sort((a, b) => a.y - b.y);
  const flaw = new Near(seed + 3);
  for (const b of blades) for (let up = 0; up < b.h; up++) {
    const t = up / b.h;
    const half = b.w * (t < 0.72 ? 1 - 0.32 * t : (1 - t) / 0.28 * 0.77);
    const cx = b.x + b.lean * t;
    // Three faces: one with the sky in it, one black, one between.
    for (let dx = Math.floor(-half); dx <= half; dx++) {
      const u = dx / Math.max(0.6, half);
      const chip = flaw.at((cx + dx) * 0.16 + up * 0.05, up * 0.11 + b.x);
      const edge = Math.abs(u + 0.3) < 0.9 / Math.max(1, half) * 1.1;
      if (edge) sc.put(cx + dx, b.y - up, R.ice, 0.95 - 0.35 * t, b.y);
      else if (u < -0.3) sc.put(cx + dx, b.y - up, chip > 0.6 ? R.ice : R.stone, chip > 0.6 ? 0.34 : 0.62 + 0.3 * chip, b.y);
      else sc.put(cx + dx, b.y - up, R.stone, u < 0.45 ? 0.05 + 0.18 * (chip > 0.63 ? 1.6 : 0.4) : 0.34 + 0.12 * chip, b.y);
    }
  }
  for (let k = 0; k < 34; k++) {
    const [px, py] = [x + (hash2(k, 7, seed) - 0.5) * 150, y + 1 + 9 * hash2(k, 8, seed)];
    for (let d = 0; d < 1 + 4 * hash2(k, 9, seed); d++) sc.put(px + d * 0.6, py - d, d % 3 ? R.stone : R.ice, d % 3 ? 0.1 : 0.9, py);
  }
}

const back = (draw: (sc: Scene, p: P) => void, rx: number, dx = 12): (typeof PROPS)[string] => ({ draw, shadow: (sc, p) => sc.shadowEllipse(p.x + dx, p.y + 2, rx, 6) });

Object.assign(PROPS, {
  greatfir: back(greatfir, 46), stonehead: back(stonehead, 62), greatfall: back(greatfall, 74, 6), iceship: back(iceship, 74, 4), rockarch: back(rockarch, 0),
  giantribs: back(giantribs, 74, 14), ruinfort: back(ruinfort, 74), logfort: back(logfort, 74), gatefort: back(gatefort, 74), broch: back(broch, 70), kettle: back(kettle, 0), fallenstar: back(fallenstar, 0), glassspires: back(glassspires, 62, 14),
} satisfies typeof PROPS);

// ---------------------------------------------------------------------------------------------
// The same, from a few cells off: a shape on the skyline, no taller than the hills will bear

/** A shape on the skyline from how wide it is at each height: `half` of it either side of `mid`, `u` going from 0 at the foot to 1 at the top. */
function shape(put: (px: number, py: number, shade?: number) => void, x: number, y: number, h: number, half: (u: number) => number, mid: (u: number) => number = () => 0): void {
  for (let k = 0; k <= h; k++) {
    const w = half(k / h);
    if (w > 0) for (let dx = Math.ceil(-w); dx <= w; dx++) put(Math.round(x + mid(k / h)) + dx, y - k);
  }
}
const size = (big: number, d: number): number => Math.round(big / d + 5);

Object.assign(SKYLINE, {
  greatfir: (put, x, y, d) => {
    const h = size(38, d);
    shape(put, x, y, h, (u) => (u < 0.14 ? 0.6 : (1 - u) * h * 0.24 * (0.65 + 0.5 * ((u * 5) % 1 < 0.5 ? 1 : 0.4))));
  },
  stonehead: (put, x, y, d) => {
    const h = size(15, d);
    // A brow, a nose, and a chin gone into the snow, lying back.
    shape(put, x, y, h, (u) => h * 0.75 * Math.sqrt(Math.max(0, 1 - u * u)));
    put(x + Math.round(h * 0.75) + 1, y - Math.round(h * 0.35)), put(x + Math.round(h * 0.75) + 1, y - Math.round(h * 0.25));
  },
  greatfall: (put, x, y, d) => {
    const h = size(24, d);
    shape(put, x, y, h, (u) => h * (0.85 - 0.18 * u));
    for (let k = 0; k <= h; k++) for (let dx = 0; dx < Math.max(2, h * 0.24); dx++) put(x - 1 + dx, y - k, 0.97);
  },
  iceship: (put, x, y, d) => {
    const h = size(26, d);
    const w = h * 0.62;
    // Hull, turned up at both ends; the mast, the yard, and what is left of the sail.
    for (let dx = Math.round(-w); dx <= w; dx++) for (let k = 0; k <= h * (0.14 + 0.26 * Math.abs(dx / w) ** 3); k++) put(x + dx, y - k);
    for (let k = 0; k <= h; k++) put(x, y - k), d < 3 && put(x + 1, y - k);
    for (let dx = Math.round(-h * 0.34); dx <= h * 0.34; dx++) {
      put(x + dx, y - Math.round(h * 0.9));
      for (let k = 0; k < h * 0.42 * vnoise(dx * 0.5, 2, 9) * 1.3; k++) put(x + dx, y - Math.round(h * 0.9) + k, 0.62);
    }
  },
  rockarch: (put, x, y, d) => {
    const h = size(24, d);
    for (let k = 0; k <= h; k++) for (let dx = -h; dx <= h; dx++) {
      const out = (dx / (h * 0.82)) ** 2 + (k / h) ** 2;
      if (out <= 1 && ((dx - h * 0.06) / (h * 0.5)) ** 2 + (k / (h * 0.68)) ** 2 >= 1) put(x + dx, y - k);
    }
  },
  giantribs: (put, x, y, d) => {
    const h = size(16, d);
    for (let n = -3; n <= 3; n++) for (let k = 0; k <= h * (1 - Math.abs(n) * 0.1); k++) put(Math.round(x + n * h * 0.34 + h * 0.3 * (k / h) ** 2), y - k);
  },
  ruinfort: (put, x, y, d) => {
    const h = size(26, d);
    const t = Math.max(2, Math.round(h * 0.18));
    // The tower, its top broken off on the slant; and the wall going down from it, with the gate.
    for (let dx = -t; dx <= t; dx++) for (let k = 0; k <= h * (0.94 - 0.2 * ((dx + t) / (2 * t))) + (dx & 1 ? 1 : 0); k++) if (!(dx === 0 && k > h * 0.6 && k < h * 0.7)) put(x + dx - Math.round(h * 0.4), y - k);
    for (let dx = 0; dx <= h; dx++) for (let k = 0; k <= h * (0.42 - 0.3 * (dx / h)) - (dx % 4 < 2 ? 0 : 1.5); k++) if (Math.abs(dx - h * 0.4) > h * 0.07 || k > h * 0.2) put(Math.round(x - h * 0.4 + t + dx), y - k);
  },
  logfort: (put, x, y, d) => {
    const h = size(22, d);
    // A lookout on its legs, with a hat of snow, over a row of points.
    for (let k = 0; k <= h; k++) for (const s of [-1, 1]) put(Math.round(x - h * 0.45 + s * h * 0.13 * (1.3 - 0.4 * (k / h))), y - k);
    for (let dx = -Math.round(h * 0.2); dx <= h * 0.2; dx++) for (let k = 0; k <= h * 0.2; k++) put(x - Math.round(h * 0.45) + dx, y - Math.round(h * 0.7) - k);
    shape(put, x - Math.round(h * 0.45), y - h, Math.round(h * 0.2), (u) => h * 0.27 * (1 - u));
    for (let dx = -Math.round(h * 0.75); dx <= h * 0.75; dx++) for (let k = 0; k <= h * 0.34 - (dx & 1 ? 1 : 0) - (dx > h * 0.5 ? (dx - h * 0.5) * 0.8 : 0); k++) put(x + dx, y - k);
  },
  gatefort: (put, x, y, d) => {
    const h = size(24, d);
    const w = Math.max(1, Math.round(h * 0.16));
    // Two towers, one of them short; and a hole between with the sky in the top of it.
    for (let k = 0; k <= h; k++) for (let dx = -w; dx <= w; dx++) {
      put(x - Math.round(h * 0.34) + dx, y - k);
      if (k <= h * 0.8 - (dx + w) * 0.7) put(x + Math.round(h * 0.34) + dx, y - k);
    }
    for (let dx = -w - 1; dx <= w + 1; dx++) for (let k = 0; k < Math.max(1, h * 0.1); k++) put(x - Math.round(h * 0.34) + dx, y - h - k);
    for (let dx = -Math.round(h * 0.34); dx <= h * 0.34; dx++) for (let k = Math.round(h * 0.3); k <= h * 0.58; k++) put(x + dx, y - k);
    for (let dx = Math.round(h * 0.34); dx <= h * 0.95; dx++) for (let k = 0; k <= h * (0.4 - 0.3 * (dx / h)); k++) put(x + dx, y - k);
  },
  broch: (put, x, y, d) => {
    const h = size(21, d);
    // A drum, narrower toward the top, with one shoulder gone.
    for (let k = 0; k <= h; k++) for (let dx = Math.round(-h * (0.62 - 0.12 * (k / h))); dx <= h * (0.62 - 0.12 * (k / h)); dx++) if (dx < h * 0.1 || k < h * (1 - 1.1 * (dx / h - 0.1))) put(x + dx, y - k);
  },
  kettle: (put, x, y, d) => {
    const h = size(20, d);
    shape(put, x, y, h, (u) => h * (1.25 - 1.02 * u));
    for (let k = 0; k < h * 1.2; k++) for (let dx = 0; dx <= 1 + k * 0.12; dx++) if (hash2(dx, k, 4) > 0.3) put(Math.round(x + k * 0.3 + Math.sin(k * 0.5) + dx), y - h - k, 0.8);
  },
  fallenstar: (put, x, y, d) => {
    const h = size(13, d);
    shape(put, x, y, h, (u) => h * 0.7 * Math.sqrt(Math.max(0, 1 - u * u)) * (u > 0.6 ? 0.8 : 1));
    for (let k = 2; k < h * 0.8; k += 2) put(x + (k % 3) - 1, y - k, 0.95);
  },
  glassspires: (put, x, y, d) => {
    const h = size(28, d);
    for (const [at, tall, lean] of [[-0.34, 0.6, -0.12], [-0.1, 1, 0.05], [0.16, 0.72, 0.14], [0.34, 0.42, 0.2]]) shape(put, x + at * h, y, Math.round(h * tall), (u) => h * 0.09 * (1 - u) + 0.2, (u) => u * lean * h);
  },
} satisfies typeof SKYLINE);
