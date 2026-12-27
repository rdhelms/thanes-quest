// How the countries beyond the first wall are drawn (FrontierDef.countries): what their ground is, what
// stands on it, and what hangs over it. (land.ts puts these into the pictures; vista.ts has the same
// country as it is seen from the next.)

import { LAYERS } from './layers';
import { Near, NearFbm, clamp, fbm, hash2, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { PH, PW, type Scene } from './scene';
import type { PropDef as P } from './types';

/** A trunk in the Tall Woods, too big to have a top: from the ground to the head of the picture. */
function trunk(sc: Scene, x: number, y: number, w: number, seed: number, base: number, dim = 0): void {
  const [bark, plate] = [new NearFbm(seed + 1, 2), new Near(seed + 2)];
  const lean = (hash2(seed, 4, 1) - 0.5) * 0.05;
  for (let py = 0; py <= y && py < PH; py++) {
    const up = y - py;
    const h = w * (1 - up * 0.0012) + w * 0.8 * Math.exp(-up / (w * 0.42));
    const cx = x + lean * up;
    for (let px = Math.floor(cx - h); px <= cx + h; px++) {
      const u = (px - cx) / h;
      if (up < 3 && Math.sin(px * 0.6 + seed) > 0.6 + up * 0.15) continue;
      const rib = Math.abs(plate.at(px * (3.2 / w) + bark.at(px * 0.06, py * 0.05) * 1.6, py * 0.04) - 0.5);
      const lit = (0.46 - 0.34 * u + (bark.at(px * 0.3, py * 0.1) - 0.5) * 0.3 - (rib < 0.06 ? 0.2 : 0)) * (1 - dim * 0.4) + dim * 0.12;
      const moss = u < -0.1 && bark.at(px * 0.13 + 40, py * 0.05) > 0.6;
      sc.put(px, py, moss ? R.pine : R.wood, moss ? 0.3 + lit * 0.5 : lit, base);
      if (up > 2 && up < 3 + w * 0.7 && bark.at(px * 0.24, 9) * w * 0.8 > up - 2) sc.put(px, py, R.snow, u < 0.1 ? 0.96 : 0.66, base);
    }
  }
}

function bole(sc: Scene, p: P): void {
  const w = p.w ?? 9;
  sc.blockEllipse(p.x, p.y - 1, w * 1.25, Math.max(2.5, w * 0.3));
  if (!sc.bare) trunk(sc, p.x, p.y, w, p.seed ?? 1, p.y);
}

/** The inside of the Tall Woods: trunk behind trunk, going off into the dim, and a roof of boughs over all of it. */
function* boles(sc: Scene, seed: number, thick: number): Generator<void> {
  if (sc.bare) return;
  const top = sc.walkTop;
  for (let row = 0; row < 2; row++) {
    const n = Math.round((row ? 6 : 11) * thick);
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.2 + 0.6 * hash2(k, row, seed)) / n) * PW;
      // The middle is left more open, to see the country through.
      if (Math.abs(x - 160) < (row ? 46 : 22)) continue;
      trunk(sc, x, top - 8 + row * 6 + 3 * hash2(k, 5, seed), (row ? 5 : 2.4) + (row ? 3 : 1.6) * hash2(k, 3, seed), seed + k * 3 + row, 0, row ? 0.5 : 1);
    }
    yield;
  }
  // The roof: dark boughs, hanging in fringes, with the snow on them seen from below only at the edges.
  const [low, n] = [new Near(seed + 7), new NearFbm(seed + 8, 3)];
  for (let x = 0; x < PW; x++) {
    const side = Math.abs(x - 160) / 160;
    const drop = 6 + (16 + 20 * side) * low.at(x * 0.028, 1) * thick + 10 * low.at(x * 0.13, 2);
    for (let y = 0; y < drop; y++) {
      const m = n.at(x * 0.13, y * 0.22);
      if (y > drop - 7 && hash2(x, y >> 1, seed) > 0.62) continue;
      sc.put(x, y, m > 0.66 && y > 4 ? R.snow : R.pine, m > 0.66 && y > 4 ? 0.5 + 0.4 * m : 0.06 + 0.34 * m, 0);
    }
  }
}

/** Ground that is not snow, or not all of it: `ash` and `cinders` in the Cinder Country, `moor` on the Bare Fells, `floor` under the Tall Woods. */
function* waste(sc: Scene, v: string, seed: number): Generator<void> {
  if (sc.bare) return;
  const top = sc.walkTop;
  const [n, fine, bend, crack] = [new NearFbm(seed + 4, 3), new NearFbm(seed + 5, 2), new Near(seed + 8), new Near(seed + 9)];
  // What the country beyond comes down to at the edge of the near ground (vista.ts), all along it: how much of it
  // is bare, and how light. The near ground takes up from there and only by degrees goes its own way, or
  // there would be a line ruled across the picture where the one stops and the other starts.
  const rows = [2, 3, 4, 5, 6, 7].map((k) => (top - k) * PW);
  const seen = (x: number, on: (i: number) => number): number => {
    let sum = 0, of = 0;
    for (let k = -7; k <= 7; k++) if (x + k >= 0 && x + k < PW) for (const r of rows) if (r >= 0 && !sc.pri[r + x + k]) (sum += on(r + x + k)), of++;
    return of ? sum / of : 0.5;
  };
  const [bald, light] = [new Float32Array(PW), new Float32Array(PW)];
  for (let x = 0; x < PW; x++) {
    bald[x] = seen(x, (i) => (sc.ramp[i] === R.snow || sc.ramp[i] === R.ice ? 0 : 1));
    light[x] = bald[x] ? seen(x, (i) => (sc.ramp[i] === R.snow || sc.ramp[i] === R.ice ? 0 : sc.shade[i])) / bald[x] : 0.4;
  }
  yield;
  const least = v === 'moor' ? 0.56 : v === 'floor' ? 0.5 : v === 'ash' ? 0.6 : 0.66;
  for (let y = Math.max(0, top - 24); y < PH; y++) {
    if (y % 32 === 31) yield;
    const t = clamp((y - top) / (PH - top));
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      if (sc.ramp[i] !== R.snow || sc.pri[i] || (y < top && (sc.far?.[i] ?? 0) > 12)) continue;
      const b = 34 * bend.at(x * 0.05, y * 0.09);
      const far = clamp(1 - (y - top - 1) / (16 + 14 * bend.at(x * 0.04, 7)));
      const own = n.at((x + b) * 0.02, (y + b * 0.3) * (0.085 - 0.025 * t));
      const m = own + (least + (0.5 - bald[x]) * 0.3 - own) * far * 0.9;
      const g = hash2(x, y, seed);
      const s = sc.shade[i];
      if (v === 'moor') {
        // Heather, old bracken and turf, with the snow lying in the furrows between.
        const f = fine.at(x * 0.12, y * 0.3);
        if (m + 0.26 * (f - 0.5) > 0.56) continue;
        const tall = f > 0.5;
        [sc.ramp[i], sc.shade[i]] = [g > 0.84 ? R.thatch : f > 0.6 && g > 0.42 ? R.chestnut : f > 0.5 ? R.leather : R.earth, clamp((tall ? 0.46 : 0.26) + 0.34 * g * f + (s - 0.8) * 0.5)];
        // Each tuft has snow on the shoulder of it.
        if (tall && g > 0.95) [sc.ramp[i], sc.shade[i]] = [R.snow, 0.8];
      } else if (v === 'floor') {
        // Needles, cones and bark, brown, wherever the roof keeps the snow off.
        if (m > 0.5) { sc.shade[i] = clamp(s - 0.12); continue; }
        if (g < 0.35 + (m - 0.4) * 2) { sc.shade[i] = clamp(s - 0.3); continue; }
        [sc.ramp[i], sc.shade[i]] = [g > 0.93 ? R.ginger : R.earth, 0.16 + 0.42 * fine.at(x * 0.2, y * 0.4)];
      } else {
        // Ash, lying in long waves over what snow there was; or the clinker itself, with the fire not quite out of it.
        const f = fine.at(x * 0.1, y * 0.24);
        const c = Math.abs(crack.at((x + b) * 0.045, y * 0.13) - 0.5);
        if (v === 'cinders' && c < 0.008 + 0.012 * t && m < 0.5) { [sc.ramp[i], sc.shade[i]] = [R.fire, 0.34 + 0.4 * g]; continue; }
        if (m > (v === 'ash' ? 0.6 : 0.66)) { sc.shade[i] = clamp(s - 0.24 - 0.1 * g); continue; }
        const edge = clamp((m - 0.5) * 6);
        const lies = (v === 'ash' ? 0.42 : 0.16) + 0.34 * (f - 0.3) + (s - 0.85) * 0.7 + 0.22 * edge + (c < 0.03 && v === 'cinders' ? -0.12 : 0) + 0.06 * g;
        [sc.ramp[i], sc.shade[i]] = [R.fur, clamp(lies + (light[x] + 0.2 * (f - 0.5) + 0.06 * g - lies) * far)];
      }
    }
  }
}

/** More water than land: ice from one side of the picture to the other, with humps of snow standing out of it, and reeds along every edge. */
function* flood(sc: Scene, seed: number, most: number): Generator<void> {
  if (sc.bare) return;
  const top = sc.walkTop;
  const [n, fine, crack, sheen] = [new NearFbm(seed + 1, 3), new NearFbm(seed + 2, 2), new Near(seed + 3), new Near(seed + 4)];
  const shore: [number, number][] = [];
  for (let y = top - 2; y < PH; y++) {
    if (y % 32 === 31) yield;
    const t = (y - top) / (PH - top);
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      if (sc.pri[i]) continue;
      const m = n.at(x * (0.017 - 0.004 * t), y * (0.075 - 0.03 * t)) + (fine.at(x * 0.09, y * 0.2) - 0.5) * 0.07;
      const d = most - m;
      if (d < -0.022) continue;
      if (d < 0) { sc.put(x, y, R.snow, 0.42); if (hash2(x, y, seed) > 0.93) shore.push([x, y]); continue; }
      if (d < 0.02) { sc.put(x, y, R.ice, 0.98); continue; }
      // Swept bare in the middle, dark over deep water, with old cracks healed white and the light lying in bars.
      let s = 0.62 - 1.5 * Math.min(0.26, d) + 0.3 * (fine.at(x * 0.03, y * 0.16) - 0.4) + (sheen.at(x * 0.012, y * 0.3) > 0.7 ? 0.22 : 0);
      const c = Math.abs(crack.at(x * (0.042 - 0.014 * t), y * (0.1 - 0.03 * t)) - 0.5);
      if (c < 0.011) s = 0.98;
      else if (c < 0.026) s -= 0.1;
      if (fine.at(x * 0.05 + 50, y * 0.24) > 0.66) sc.put(x, y, R.snow, 0.82);
      else sc.put(x, y, R.ice, s);
    }
  }
  yield;
  for (const [x, y] of shore) {
    if (vnoise(x * 0.03, y * 0.05, seed + 6) < 0.46) continue;
    const tall = 5 + ((y - top) / (PH - top)) * 13;
    for (let k = 0; k < 3; k++) {
      const [px, h, lean] = [x + (hash2(x, k, 1) - 0.5) * 6, tall * (0.6 + 0.6 * hash2(y, k, 2)), (hash2(x, k, 3) - 0.4) * 0.3];
      for (let up = 0; up < h; up++) sc.put(px + lean * up, y - up, k === 1 && up > h - 3 - tall * 0.1 ? R.brown : R.thatch, k === 1 && up > h - 3 - tall * 0.1 ? 0.5 : 0.25 + (0.5 * up) / h, 0);
    }
  }
}

/** Mist, lying along the low ground in bands: over whatever is far off, and thin across the near. */
function mist(sc: Scene, seed: number): void {
  if (sc.bare) return;
  const hz = sc.walkTop - 30;
  for (let y = hz - 8; y < sc.walkTop + 6; y++) for (let x = 0; x < PW; x++) {
    const i = y * PW + x;
    if (y < 0 || sc.pri[i]) continue;
    const a = fbm(x * 0.012 + seed, y * 0.12, seed, 3) * (1 - Math.abs(y - hz - 14) / 26);
    if (a > 0.3 && hash2(x, y, 5) < (a - 0.3) * 5.5) sc.put(x, y, R.snow, 0.74 + 0.2 * a, 0);
  }
}

/** Smoke standing up from here and there along the skyline, and the haze it makes. */
function fumes(sc: Scene, seed: number): void {
  if (sc.bare) return;
  const hz = sc.walkTop - 30;
  for (let y = 0; y < hz + 4; y++) for (let x = 0; x < PW; x++) {
    const a = fbm(x * 0.009 + seed, y * 0.045, seed + 3, 3) * (0.5 + 0.8 * (y / hz)) - 0.4;
    if (a > 0 && hash2(x, y, 7) < a * 3.4) sc.put(x, y, R.fur, 0.74 + 0.2 * a, 0);
  }
  for (let k = 0; k < 3; k++) {
    const x0 = 24 + 270 * hash2(k, 1, seed);
    const y0 = hz + 6 + 6 * hash2(k, 2, seed);
    const size = 0.5 + 0.7 * hash2(k, 3, seed);
    for (let up = 0; up < y0; up++) {
      const cx = x0 + up * 0.22 + Math.sin(up * 0.12 + k) * 2;
      const r = (1.6 + up * 0.13) * size;
      for (let dx = -r; dx <= r; dx++) if (hash2(Math.floor(cx + dx), up, k) > 0.12 + up * 0.009 + Math.abs(dx / r) * 0.3) sc.put(cx + dx, y0 - up, R.fur, 0.34 + 0.36 * hash2(up >> 1, k, 3) - 0.18 * (dx / r) + up * 0.003, 0);
    }
  }
}

/** Black columns, six-sided and close as organ pipes, broken off at whatever height they liked. */
function columns(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 1;
  const [w, h] = [p.w ?? 50, p.h ?? 50];
  sc.blockEllipse(x, y - 2, w * 0.48, Math.max(3, h * 0.07));
  if (sc.bare) return;
  const wide = 5;
  const n = Math.floor(w / wide);
  for (let row = 0; row < 2; row++) for (let k = 0; k <= n; k++) {
    const cx = x - w / 2 + k * wide + (row ? wide / 2 : 0);
    const u = (cx - x) / (w / 2);
    const tall = h * (1 - Math.abs(u) ** 2.2) * (0.62 + 0.38 * hash2(k, row, seed)) * (row ? 0.72 : 1);
    if (tall < 3 || Math.abs(u) > 1) continue;
    const foot = y - 3 + row * 3;
    for (let up = 0; up < tall; up++) for (let dx = 0; dx < wide; dx++) {
      const cap = up > tall - 2;
      const snow = cap && hash2(k, 3, seed) > 0.35;
      const joint = (up + Math.floor(5 * hash2(k, 4, seed))) % 11 === 0;
      sc.put(cx + dx - wide / 2, foot - up, snow ? R.snow : R.fur, snow ? 0.72 : cap ? 0.72 : (dx === 0 ? 0.56 : dx < 3 ? 0.36 : 0.12) + 0.1 * hash2(dx, up >> 2, seed + k) - (joint ? 0.14 : 0) - 0.1 * u, y);
    }
  }
  for (let k = 0; k < w / 3; k++) {
    const [px, r] = [x + (hash2(k, 5, seed) - 0.5) * w * 1.15, 1 + 2 * hash2(k, 6, seed)];
    for (let dy = -r; dy <= 0; dy++) for (let dx = -r; dx <= r; dx++) sc.put(px + dx, y + 1 + dy, R.fur, dx < 0 ? 0.5 : 0.2, y + 1);
  }
}

/** A crack in the ground with steam coming out of it, and yellow round the lip. */
function vent(sc: Scene, p: P): void {
  if (sc.bare) return;
  const { x, y } = p;
  const seed = p.seed ?? 1;
  for (let dx = -11; dx <= 11; dx++) {
    const cy = y + Math.round(1.6 * Math.sin(dx * 0.5 + seed));
    const half = 2.2 * (1 - (dx / 12) ** 2);
    for (let dy = -half - 1.4; dy <= half + 1; dy++) sc.put(x + dx, cy + dy, Math.abs(dy) > half ? R.gold : R.fire, Math.abs(dy) > half ? 0.3 + 0.5 * hash2(dx, 1, seed) : 0.16 + 0.4 * hash2(dx, 2, seed), 0);
  }
  for (let up = 0; up < 40; up++) for (let dx = -3 - up * 0.2; dx <= 3 + up * 0.2; dx++) {
    const px = x + dx + Math.sin(up * 0.2 + seed) * 3 + up * 0.12;
    if (hash2(Math.floor(px), up, seed) > 0.36 + up * 0.014) sc.put(px, y - up, R.snow, 0.72 + 0.2 * vnoise(px * 0.2, up * 0.2, seed), y);
  }
}

Object.assign(PROPS, {
  bole: { draw: bole, shadow: (sc, p) => sc.shadowEllipse(p.x + (p.w ?? 9) * 1.4, p.y + 1, (p.w ?? 9) * 2.6, 4) },
  columns: { draw: columns, shadow: (sc, p) => sc.shadowEllipse(p.x + 8, p.y, (p.w ?? 50) * 0.55, 5) },
  vent: { draw: vent },
} satisfies typeof PROPS);

Object.assign(LAYERS, {
  boles: (sc, l) => boles(sc, Number(l.seed), Number(l.thick ?? 1)),
  waste: (sc, l) => waste(sc, String(l.v), Number(l.seed)),
  flood: (sc, l) => flood(sc, Number(l.seed), Number(l.most)),
  mist: (sc, l) => mist(sc, Number(l.seed)),
  fumes: (sc, l) => fumes(sc, Number(l.seed)),
} satisfies typeof LAYERS);
