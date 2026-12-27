// The country as it is seen (land.ts says how it lies): hills and hollows, woods, water and walls,
// near ones in front of far, drawn looking north from the middle of a place.

import { DROP, FOCAL, SIGHT, type Prospect, viewFrom } from './land';
import { LAYERS } from './layers';
import { Near, NearFbm, clamp, fbm, hash2, vnoise } from './noise';
import { R } from './palette';
import { PH, PW, type Scene } from './scene';

/** What is told of each point of the country beyond the picture's own ground: how far off it is, in sixteenths of a cell, and whether it is high enough to keep its snow. */
export const HIGH = 128;

/** How many of what stand in a cell of each kind, as it is seen from another. */
const GROWS: Record<string, number> = { pines: 46, deadwood: 24, mere: 9, open: 3, crags: 5, camp: 12, ruin: 9, shrine: 7, steading: 10, pass: 3, valley: 16 };

/** How much higher than the country the wall of a march stands. */
const WALL = 1.9;

interface Item { u: number; v: number; t: string; s: number }

/** Everything standing in the country in view, the furthest first. */
function standing(p: Prospect): Item[] {
  const out: Item[] = [];
  const put = (u: number, v: number, t: string, s: number): void => {
    if (v > 0.62 && v < SIGHT && Math.abs(u) < v * 1.36 + 0.2) out.push({ u, v, t, s });
  };
  for (let y = 0; y <= SIGHT; y++)
    for (let x = -Math.ceil(y * 1.36 + 1.2); x <= Math.ceil(y * 1.36 + 1.2); x++) {
      if (!x && !y) continue;
      const kind = p.kind(x, y);
      const [cx, cy] = [p.X + x, p.Y - y];
      const seed = Math.floor(hash2(cx, cy, p.seed + 91) * 9000);
      const river = p.river(x, y);
      const look = p.look(x, y);
      const birch = kind !== 'valley' && vnoise(cx * 0.4 + 70, cy * 0.4 + 70, p.seed + 81);
      // The trees come in clumps, in a wood as much as out of one.
      const grows = (GROWS[kind] ?? 6) * (look === 'bare' ? 0 : look === 'black' && kind !== 'deadwood' ? 0.4 : look === 'broken' ? 1.4 : 1);
      for (let k = 0; k < grows; k++) {
        const [a, b] = [hash2(k, 1, seed) - 0.5, hash2(k, 2, seed) - 0.5];
        if (kind === 'mere' && Math.hypot(a, b) < 0.38) continue;
        if (kind === 'camp' && Math.hypot(a, b) < 0.24) continue;
        if (river && Math.min(Math.abs(a), Math.abs(b)) < 0.1) continue;
        const dead = kind === 'deadwood';
        put(x + a, y + b, look === 'black' ? 'burnt' : dead ? (birch && birch > 0.58 ? 'burnt' : 'dead') : birch && birch > (look === 'broken' ? 0.36 : 0.6) && k % 3 ? 'birch' : look === 'tall' && k % 3 ? 'tall' : 'fir', seed + k);
      }
      if (kind === 'crags') for (let k = 0; k < 7; k++) put(x + (hash2(k, 3, seed) - 0.5) * 0.8, y + (hash2(k, 4, seed) - 0.5) * 0.8, 'rock', seed + k);
      if (kind === 'shrine') for (let k = 0; k < 6; k++) put(x + Math.cos(k * 1.05) * 0.16, y + Math.sin(k * 1.05) * 0.12, 'stone', seed + k);
      if (kind === 'ruin') for (let k = 0; k < 5; k++) put(x - 0.2 + k * 0.09, y + (hash2(k, 5, seed) - 0.5) * 0.1, 'stump', seed + k);
      if (kind === 'steading') put(x + (seed % 2 ? 0.2 : -0.2), y, p.lived(x, y) ? 'home' : 'hut', seed);
    }
  return out.sort((a, b) => b.v - a.v);
}

function* land(sc: Scene, p: Prospect, hz: number): Generator<void> {
  if (sc.bare) return;
  const far = (sc.far ??= new Uint8Array(PW * PH));
  const eye = p.height(0, 0) + 1;
  const row = (h: number, v: number): number => hz + (DROP * (eye - h)) / v;
  const put = (x: number, y: number, ramp: number, shade: number, v: number, h: number): void => {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || x >= PW || y < 0 || y > sc.walkTop + 3) return;
    const i = y * PW + x;
    sc.ramp[i] = ramp;
    sc.shade[i] = clamp(shade);
    sc.pri[i] = 0;
    far[i] = Math.min(127, Math.max(1, Math.round(v * 15))) + (h > 2.4 ? HIGH : 0);
  };
  const stands = standing(p);
  yield;
  let next = 0;
  // Is this point on the water? Rivers run from the middle of one side of a cell, by its middle, to another.
  const wet = (u: number, v: number): boolean => {
    const x = Math.round(u);
    const y = Math.round(v);
    const a = u - x;
    const b = v - y;
    if (p.kind(x, y) === 'mere' && (a / 0.36) ** 2 + (b / 0.3) ** 2 < 1) return true;
    const r = p.river(x, y);
    if (!r) return false;
    const half = 0.055 + 0.03 * vnoise(u * 3 + 50, v * 3 + 50, 7);
    for (const s of [r.from, r.to]) {
      if (!s) continue;
      const f = p.ford(x, y, s);
      if (s === 'n' ? b >= -half && Math.abs(a - f * Math.min(1, b * 2)) < half : s === 's' ? b <= half && Math.abs(a - f * Math.min(1, -b * 2)) < half : s === 'e' ? a >= -half && Math.abs(b) < half : a <= half && Math.abs(b) < half) return true;
    }
    return false;
  };
  const rows: number[] = [];
  for (let v = SIGHT; v > 0.56; v *= 0.955) rows.push(v);
  // How high the ground is all along one row: asked at every few points, closer together the further off, and even between them.
  const at = (v: number): Float64Array => {
    const out = new Float64Array(PW + 1);
    const step = v > 3 ? 2 : 4;
    for (let x = 0; x <= PW; x += step) {
      out[x] = p.height(((x - PW / 2) / FOCAL) * v, v);
      for (let k = 1; x && k < step; k++) out[x - k] = out[x] + ((out[x - step] - out[x]) * k) / step;
    }
    return out;
  };
  const [grain, ledge, split, blow] = [new NearFbm(p.seed + 95, 2), new Near(p.seed + 96), new Near(p.seed + 97), new NearFbm(p.seed + 98, 2)];
  const highs: Float64Array[] = [];
  for (const v of rows) {
    highs.push(at(v));
    if (!(highs.length % 8)) yield;
  }
  // Where each row comes to up the picture, walls and all; and where all the rows nearer than it do, past which none of it shows.
  const walls = rows.map(() => new Float32Array(PW));
  const tops = rows.map(() => new Float64Array(PW));
  for (let i = 0; i < rows.length; i++) {
    for (let x = 0; x < PW; x++) {
      walls[i][x] = p.wall(((x - PW / 2) / FOCAL) * rows[i], rows[i]);
      tops[i][x] = row(highs[i][x] + walls[i][x] * WALL, rows[i]);
    }
    if (i % 8 === 7) yield;
  }
  const hides = rows.map(() => new Int16Array(PW));
  for (let i = rows.length - 1; i >= 0; i--) for (let x = 0; x < PW; x++) hides[i][x] = i + 1 < rows.length ? Math.min(hides[i + 1][x], Math.floor(tops[i + 1][x])) : sc.walkTop + 2;
  /** Where the row beyond came to, up the picture: a crest is where the next comes higher. */
  const beyond = new Float64Array(PW).fill(PH);
  for (let i = 0; i < rows.length; i++) {
    if (i % 4 === 3) yield;
    const v = rows[i];
    const nearer = i + 1 < rows.length ? rows[i + 1] : 0.5;
    const [now, above] = [highs[i], i ? highs[i - 1] : null];
    // The further off, the paler, and the less there is between light and dark.
    const air = clamp((v - 1) / SIGHT) ** 0.8;
    const wide = (v / FOCAL) * 1.6;
    for (let x = 0; x < PW; x++) {
      const u = ((x - PW / 2) / FOCAL) * v;
      const rock = walls[i][x];
      const h = now[x] + rock * WALL;
      const y0 = Math.floor(tops[i][x]);
      const y1 = Math.min(i + 1 < rows.length ? tops[i + 1][x] : sc.walkTop + 1, hides[i][x]);
      const crest = y0 < beyond[x];
      beyond[x] = y0;
      if (y1 < y0) continue;
      // Lit from the west, and a little darker where it falls away from the eye.
      const side = (now[Math.min(PW, x + 1)] - now[Math.max(0, x - 1)]) / wide;
      const fall = above ? (above[x] - now[x]) / (rows[i - 1] - v) : 0;
      const lit = clamp(0.8 + clamp(side * 0.07, -0.34, 0.2) + clamp(fall * 0.03, -0.16, 0.08), 0.3, 1);
      const on = !rock && wet(u, v);
      const look = p.look(Math.round(u), Math.round(v));
      const waste = look === 'bare' ? 1 : look === 'black' ? 2 : 0;
      const lies = waste ? blow.at((p.X + u) * 3 + 90, (p.Y - v) * 3 + 90) : 0;
      const bare = !rock && !on && p.kind(Math.round(u), Math.round(v)) === 'crags' && Math.abs(side) + Math.abs(fall) * 0.6 > 1.6;
      for (let y = Math.max(0, y0); y <= y1 && y <= sc.walkTop + 1; y++) {
        const n = grain.at(x * 0.24, y * 0.4);
        if (on) put(x, y, R.ice, 0.62 + 0.3 * n + 0.1 * air, v, h);
        else if (rock > 0.05 || bare) {
          // Snow along the top of it and on its ledges; the face of it split, and paler with the air between.
          if ((crest && y - y0 < 1 + n * 2) || ledge.at(x * 0.13, y * 0.42) > 0.7) put(x, y, R.snow, 0.6 + 0.35 * n, v, h);
          else put(x, y, R.rock, clamp((side > 0 ? 0.46 : 0.24) + (n - 0.5) * 0.5 - (Math.abs(split.at(x * 0.21 + y * 0.06, y * 0.05) - 0.5) < 0.05 ? 0.16 : 0) + air * 0.36), v, h);
        } else if (waste) {
          // Country that keeps less of its snow: brown moor, or black ground.
          const m = lies + (n - 0.5) * 0.5;
          const black = waste === 2;
          if (m > (black ? 0.62 : 0.5)) put(x, y, R.snow, (black ? 0.5 : 0.76) + 0.24 * n, v, h);
          else put(x, y, black ? R.fur : n > 0.6 ? R.chestnut : n > 0.46 ? R.leather : R.earth, clamp((black ? 0.2 : 0.3) + 0.3 * (lit - 0.6) + 0.3 * n + air * 0.34), v, h);
        } else put(x, y, R.snow, lit * (1 - air * 0.4) + 0.72 * air * 0.4 + (n - 0.5) * 0.1, v, h);
      }
    }
    while (next < stands.length && stands[next].v >= nearer) {
      const it = stands[next++];
      const x = PW / 2 + (it.u / it.v) * FOCAL;
      const h = p.height(it.u, it.v);
      // Whatever stands behind a nearer hill, all of it, is not drawn only to be drawn over.
      const [c, r] = [Math.round(x), Math.ceil(DROP / it.v)];
      let low = 0;
      for (const k of [c - r, c, c + r]) low = Math.max(low, hides[i][Math.max(0, Math.min(PW - 1, k))]);
      if (c < -r || c > PW + r || row(h, it.v) - 2 * r - 12 * +(it.t === 'home') > low + 2) continue;
      tree(it, x, row(h, it.v) + 1, h, air);
    }
  }

  function tree(it: Item, x: number, y: number, h: number, air: number): void {
    const px = (DROP / it.v) * (0.75 + 0.6 * hash2(it.s, 6, 3));
    const set = (dx: number, up: number, ramp: number, shade: number): void => put(x + dx, y - up, ramp, shade, it.v, h);
    if (it.t === 'fir' || it.t === 'tall') {
      const tall = Math.max(2, px * (it.t === 'tall' ? 2.1 : 1.15));
      for (let up = 0; up < tall; up++) {
        const half = (1 - up / tall) * tall * (it.t === 'tall' ? 0.2 : 0.3) * (0.75 + 0.4 * ((up * 0.45) % 1));
        for (let dx = -Math.round(half); dx <= half; dx++) {
          const n = hash2(dx + it.s, up, 5);
          if (n > 0.72 && dx < half * 0.5) set(dx, up, R.snow, 0.55 + 0.35 * n);
          else set(dx, up, R.pine, 0.12 + 0.18 * n + air * 0.34 + (dx < 0 ? 0.08 : 0));
        }
      }
    } else if (it.t === 'birch') {
      const tall = Math.max(2, px * 1.05);
      for (let up = 0; up < tall; up++) set(0, up, up % 4 === 3 ? R.wood : R.cream, up % 4 === 3 ? 0.3 : 0.6);
      // A bare crown: a brown haze of twigs.
      const r = tall * 0.32;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.hypot(dx, dy * 0.8) < r && hash2(dx + it.s, dy, 9) > 0.5) set(dx, tall * 0.76 + dy, R.earth, 0.34 + 0.4 * hash2(dx, dy, it.s) + air * 0.2);
    } else if (it.t === 'dead' || it.t === 'burnt') {
      const tall = Math.max(2, px * 1.05);
      const [ramp, dark] = it.t === 'dead' ? [R.wood, 0.34] : [R.ink, 0];
      for (let up = 0; up < tall; up++) {
        set(0, up, ramp, dark + air * 0.3);
        if (up > tall * 0.35 && up % 3 === it.s % 3) for (let k = 1; k < (tall - up) * 0.42 + 1; k++) set(it.s + up & 1 ? k : -k, up + k * 0.6, ramp, dark + 0.08 + air * 0.3);
      }
    } else if (it.t === 'home' || it.t === 'hut') {
      const w = Math.max(3, Math.round(px * 0.8));
      const wall = Math.max(1, Math.round(w * 0.35));
      for (let up = 0; up < wall; up++) for (let dx = -w; dx <= w; dx++) set(dx, up, R.wood, 0.24 + 0.1 * (up & 1) + air * 0.2);
      for (let up = 0; up < w * 0.7; up++) for (let dx = -w - 1 + up; dx <= w + 1 - up; dx++) set(dx, wall + up, R.snow, dx < 0 ? 0.92 : 0.62);
      if (it.t === 'home') for (let up = 0; up < 10 + px; up++) if (up % 3) set(w * 0.4 + Math.sin(up * 0.3) * 1.4, wall + w * 0.6 + up, R.grey, 0.5 + 0.4 * (up / (10 + px)));
    } else {
      // Rock, a standing stone, or the stump of a wall.
      const [w, tall] = it.t === 'rock' ? [px * 0.5, px * 0.7] : it.t === 'stone' ? [Math.max(0.6, px * 0.09), px * 0.5] : [Math.max(1, px * 0.2), px * (0.2 + 0.5 * hash2(it.s, 8, 2))];
      for (let up = 0; up < Math.max(2, tall); up++)
        for (let dx = -Math.round(w); dx <= w; dx++) {
          if (it.t === 'rock' && Math.abs(dx) / w + (up / tall) * (0.6 + 0.5 * hash2(dx >> 1, 1, it.s)) > 1) continue;
          const top = up > tall - 1.6;
          set(dx, up, top ? R.snow : R.rock, top ? 0.9 : (dx < 0 ? 0.46 : 0.26) + 0.14 * hash2(dx, up, it.s) + air * 0.4);
        }
    }
  }
}

/** What lies on the snow of a place, or shows through it. */
function* ground(sc: Scene, v: string, seed: number): Generator<void> {
  const top = sc.walkTop;
  const each = (paint: (x: number, y: number, i: number, t: number) => void): void => {
    for (let y = top; y < PH; y++) for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      if (sc.ramp[i] === R.snow && !sc.pri[i]) paint(x, y, i, (y - top) / (PH - top));
    }
  };
  // The whole of it lies a little to one side, or the other: light on it, or away from it.
  const [tilt, tone] = [(hash2(seed, 1, 3) - 0.5) * 0.26, (hash2(seed, 2, 3) - 0.6) * 0.2];
  const broad = new NearFbm(seed + 1, 2);
  each((x, y, i) => {
    sc.shade[i] = clamp(sc.shade[i] + tone + (tilt * (x - 160)) / 160 + (broad.at(x * 0.012, y * 0.05) - 0.5) * 0.34, 0.8);
  });
  yield;
  if (v === 'ribbed') {
    // Cut into ribs by the wind, all lying one way.
    const slant = hash2(seed, 3, 3) < 0.5 ? 0.35 : -0.35;
    const [bend, gaps] = [new Near(seed + 2), new Near(seed + 3)];
    each((x, y, i, t) => {
      const w = 5 + 9 * t;
      const at = (y + x * slant * 0.35 + (bend.at(x * 0.025, y * 0.06) - 0.5) * 16) / w;
      const f = at - Math.floor(at);
      if (gaps.at(x * 0.03 + Math.floor(at) * 3.7, Math.floor(at)) < 0.42) return;
      sc.shade[i] = clamp(sc.shade[i] + (f < 0.22 ? -0.32 + f : f > 0.8 ? 0.14 : 0));
    });
  } else if (v === 'drifts') {
    // Long banks, each with a sharp crest and a blue lee under it.
    for (let k = 0; k < 4; k++) {
      const [cx, cy] = [hash2(seed, k, 11) * PW, top + 10 + (k + hash2(seed, k, 12)) * 17];
      const [half, tall] = [50 + hash2(seed, k, 13) * 70, 5 + hash2(seed, k, 14) * 6 + k];
      const way = hash2(seed, k, 15) < 0.5 ? -1 : 1;
      each((x, y, i) => {
        const a = (x - cx) / half;
        if (Math.abs(a) >= 1) return;
        const crest = cy - tall * Math.cos(a * 1.57) + way * a * 6;
        const d = y - crest;
        if (d >= -2 && d < 0) sc.shade[i] = 1;
        else if (d >= 0 && d < tall * (1 - a * a)) sc.shade[i] = clamp(sc.shade[i] - 0.36 * (1 - d / (tall * (1 - a * a))));
      });
    }
  } else if (v === 'heath' || v === 'litter') {
    // Heather and turf where the wind has had the snow off; or needles, bark and cones under trees.
    const n = new NearFbm(seed + 4, 3);
    const most = v === 'heath' ? 0.4 : 0.36;
    const bend = new Near(seed + 8);
    each((x, y, i, t) => {
      const m = n.at((x + 34 * bend.at(x * 0.05, y * 0.09)) * 0.024, (y + 12 * bend.at(x * 0.04 + 9, y * 0.05)) * (0.1 - 0.03 * t));
      if (m > most) return;
      const g = hash2(x, y, seed);
      if (v === 'heath') {
        if (g < 0.96 - (most - m) * 4) return void (sc.shade[i] = clamp(sc.shade[i] - 0.08));
        [sc.ramp[i], sc.shade[i]] = [g > 0.95 ? R.thatch : R.earth, 0.3 + 0.5 * hash2(x, y, seed + 1)];
      } else if (g > 0.9) [sc.ramp[i], sc.shade[i]] = [R.wood, 0.3 + 0.4 * hash2(x, y, seed + 1)];
      else sc.shade[i] = clamp(sc.shade[i] - 0.1);
    });
  } else if (v === 'stones') {
    // Small rock, come down from somewhere, half in the snow.
    for (let k = 0; k < 60; k++) {
      const [x, y] = [hash2(k, 21, seed) * PW, top + 4 + hash2(k, 22, seed) ** 1.2 * (PH - top - 6)];
      if (fbm(x * 0.02, y * 0.05, seed + 5, 2) < 0.46) continue;
      const w = 1 + Math.round(hash2(k, 23, seed) * 3 * ((y - top) / (PH - top) + 0.4));
      for (let dy = 0; dy <= w >> 1; dy++) for (let dx = -w; dx <= w; dx++) {
        const i = Math.floor(y - dy) * PW + Math.floor(x + dx);
        if (Math.abs(dx) + dy * 2 > w + 1 || x + dx < 0 || x + dx >= PW || sc.ramp[i] !== R.snow || sc.pri[i]) continue;
        if (dy === w >> 1 && w > 2) sc.shade[i] = 0.98;
        else [sc.ramp[i], sc.shade[i]] = [R.rock, (dx < 0 ? 0.52 : 0.3) + 0.12 * hash2(dx, k, seed)];
      }
      sc.shadow(x + w, y + 1, 0.8);
    }
  } else if (v === 'crust') {
    // An icy crust, broken into plates.
    const [plates, cut] = [new Near(seed + 6), new Near(seed + 7)];
    each((x, y, i, t) => {
      const m = Math.abs(plates.at(x * (0.05 - 0.02 * t), y * (0.16 - 0.06 * t)) - 0.5);
      if (m < 0.02) sc.shade[i] = clamp(sc.shade[i] - 0.26);
      else if (m < 0.045) sc.shade[i] = 0.98;
      else if (cut.at(x * 0.03, y * 0.09) > 0.62) sc.shade[i] = clamp(sc.shade[i] - 0.09);
    });
  }
}

/** A river through a place, under ice that bears: from point to point, wider the nearer it is. */
function* stream(sc: Scene, pts: [number, number][], seed: number): Generator<void> {
  if (sc.bare || !pts.length) return;
  // Round the bend, not at a corner.
  const line: [number, number][] = [];
  if (pts.length === 2) for (let k = 0; k <= 80; k++) line.push([pts[0][0] + ((pts[1][0] - pts[0][0]) * k) / 80 + Math.sin(k * 0.12 + seed) * 6, pts[0][1] + ((pts[1][1] - pts[0][1]) * k) / 80]);
  else for (let k = 0; k <= 100; k++) {
    const t = k / 100;
    const at = (j: 0 | 1): number => (1 - t) ** 2 * pts[0][j] + 2 * t * (1 - t) * pts[1][j] + t * t * pts[2][j];
    line.push([at(0) + Math.sin(k * 0.1 + seed) * 6, at(1)]);
  }
  const top = sc.walkTop;
  const n = new NearFbm(seed + 1, 3);
  const cracks = new Near(seed + 2);
  const off = new Float32Array(PW * PH).fill(Infinity);
  for (const [a, b] of line)
    for (let y = Math.max(top, Math.floor(b - 18)); y < Math.min(PH, b + 18); y++)
      for (let x = Math.max(0, Math.floor(a - 42)); x < Math.min(PW, a + 42); x++) off[y * PW + x] = Math.min(off[y * PW + x], (x - a) ** 2 + ((y - b) * 2.3) ** 2);
  yield;
  for (let y = top; y < PH; y++) {
    if (y % 32 === 31) yield;
    const w = 11 + 13 * ((y - top) / (PH - top));
    for (let x = 0; x < PW; x++) {
      const d = off[y * PW + x];
      if (d > (w * 1.7) ** 2) continue;
      const m = n.at(x * 0.05, y * 0.13);
      const e = Math.sqrt(d) / (w * (0.8 + 0.5 * m));
      const i = y * PW + x;
      if (e >= 1.24) continue;
      // The bank, in shadow on the near side of the snow it is cut in.
      if (e >= 1) sc.put(x, y, R.snow, e < 1.1 ? 0.42 : 0.66);
      else if (m > 0.64) sc.shade[i] = clamp(sc.shade[i] - 0.04);
      else sc.put(x, y, R.ice, Math.abs(cracks.at(x * 0.06, y * 0.11) - 0.5) < 0.014 ? 0.98 : 0.42 + 0.5 * m);
    }
  }
}

Object.assign(LAYERS, {
  land: (sc, l, def) => {
    const view = viewFrom(String(l.from));
    return view ? land(sc, view, def.horizon ?? 60) : undefined;
  },
  ground: (sc, l) => ground(sc, String(l.v), Number(l.seed)),
  stream: (sc, l) => stream(sc, (l.pts ?? []) as [number, number][], Number(l.seed)),
} satisfies typeof LAYERS);
