// The great beasts of the far country (jobs.ts says where they are), as they are drawn: one to each of
// the countries, each two or three times the length of the hero. And the carriers' sledge, which goes
// at the hero's heel as a led ewe does. They are posed as the other beasts are (doll.ts), and then their
// coats are gone over a hair at a time, which at this size a coat wants.

import { bodies, breathes, Pose, raster, type Sprite } from './doll';
import { palewyrm, redwyrm, wyrm } from './dragon';
import { hash2 } from './noise';
import { R } from './palette';
import type { Act, CharSpec } from './types';

const INK: [number, number] = [R.ink, 0];

/** Go over a coat: strands of it lighter and darker, lying the way it lies. `lie` is how far a strand runs back for each row down. */
function coat(s: Sprite, ramp: number, much: number, lie = 0.6, long = 3): Sprite {
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = y * s.w + x;
    const c = s.cells[i] - 1;
    if (c < 0 || c >> 2 !== ramp) continue;
    const n = hash2(Math.floor(x + y * lie), Math.floor(y / long), 77);
    const t = (c & 3) + (n < much ? -1 : n > 1 - much * 0.8 ? 1 : 0);
    s.cells[i] = 1 + ramp * 4 + Math.max(0, Math.min(3, t));
  }
  return s;
}
/** Marks on a coat: `on` says where, in the sprite's own pixels. */
function marked(s: Sprite, ramp: number, on: (x: number, y: number) => number | null): Sprite {
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = y * s.w + x;
    if (s.cells[i] && (s.cells[i] - 1) >> 2 === ramp) {
      const m = on(x, y);
      if (m !== null) s.cells[i] = m;
    }
  }
  return s;
}

/** Dead, or on its feet: what a pose comes to, once drawn. */
function laid(s: Sprite, act: Act): Sprite {
  if (act !== 'dead') return s;
  const cells = new Uint8Array(s.cells.length);
  for (let y = 0; y < s.h; y++) cells.set(s.cells.subarray(y * s.w, (y + 1) * s.w), (s.h - 1 - y) * s.w);
  return { ...s, cells, oy: s.h - 3 };
}
/** Its near legs, folded up at its sides as it lies: the haunch, and the feet out in front along the ground at `g`. */
function folded(P: Pose, fore: number, hind: number, g: number, F: number, r: number): void {
  P.ell(hind, g - r * 1.1, r * 1.25, r * 1.1, F, 2);
  P.seg(hind + 1, g - 1.3, hind + r * 1.7, g - 1.3, 2.4, F, 3);
  P.ell(fore, g - r * 0.95, r, r * 0.9, F, 2);
  P.seg(fore + 1, g - 1.3, fore + r * 2.1, g - 1.3, 2.4, F, 3);
}

/** Which way the legs are, and how far off the ground the body rides, in one frame of a walk. */
function gait(frame: number, act: Act, far = 2.4): { a: number; c: number; b: number } {
  const f = frame & 3;
  if (act !== 'walk') return { a: 0.7, c: 0.7, b: 0 };
  return { a: [far, far * 0.3, -far, -far * 0.3][f], c: [-far, -far * 0.3, far, far * 0.3][f], b: f & 1 ? -0.6 : 0 };
}
/** How far gathered up it is for a blow: drawn back first, and then let go. */
const drawn = (frame: number, act: Act): number => (act === 'swing' ? [1, 0.5, -1, -0.4][frame & 3] : 0);

/** The great boar of the Tall Woods: all shoulder, with a ridge of bristles, a head like a wedge and a pair of tusks. */
function boar(frame: number, act: Act, spec: CharSpec): Sprite {
  const P = new Pose();
  const F = R[spec.skin];
  const asleep = act === 'sit';
  const { a, c, b } = asleep ? { a: 0, c: 0, b: 5 } : gait(frame, act, 2);
  const d = drawn(frame, act);
  const g = 24;
  P.dy = 1;
  // far legs
  if (!asleep) {
    P.seg(22, 16 + b, 22 - a, g - 1, 2.6, F, 0);
    P.seg(9, 16 + b, 9 - c, g - 1, 2.6, F, 0);
  }
  // a bit of a tail
  P.seg(3.6, 11 + b, 1.8, 15 + b, 1, F, 0);
  P.ell(1.7, 15.6 + b, 0.9, 1.3, R.ink, 0, true);
  // the bristles, stood up all along the ridge of it
  for (let k = 0; k < 13; k++) {
    const x = 9 + k * 1.45;
    const top = 6.6 - 3.4 * Math.sin(Math.min(1, k / 9) * 1.5) + b;
    P.seg(x + 0.6, top + 3.6, x - 1.2, top - 1.7 - (k % 3) * 0.6, 1.2, k % 2 ? F : R.ink, k % 2 ? 1 : 0);
  }
  // body: narrow behind, and a great hump before
  P.ell(9, 12.4 + b, 6, 5.3, F, 1);
  P.ell(14, 11 + b, 7, 6, F, 1);
  P.ell(20.5, 10.6 + b, 7.6, 7.8, F, 2);
  P.ell(14.5, 16.4 + b, 7.5, 1.6, F, 0, true);
  // head: a wedge, carried low, and thrown up at the end of a blow
  const [hx, hy] = [-d * 1.6, d * 2.2];
  P.seg(24.5, 11.5 + b, 29 + hx, 14 + b + hy, 8.4, F, 2);
  P.seg(29 + hx, 14 + b + hy, 35 + hx, 17 + b + hy * 1.3, 5, F, 2);
  P.seg(29 + hx, 17.4 + b + hy, 34 + hx, 19 + b + hy * 1.3, 2.2, F, 0);
  P.ell(36.6 + hx, 17.2 + b + hy * 1.3, 1.5, 2.1, R.skin, 0);
  P.rect(36.6 + hx, 16.6 + b + hy * 1.3, 37.3 + hx, 17.4 + b + hy * 1.3, R.ink, 0);
  // ear, eye, and the paler bristle down the cheek
  P.seg(26 + hx * 0.6, 8.4 + b + hy * 0.7, 23.6 + hx * 0.6, 5 + b + hy * 0.7, 2.6, F, 0);
  P.ell(26.4 + hx, 15.6 + b + hy, 2.6, 2.4, F, 3, true);
  P.rect(29.6 + hx, 11.9 + b + hy, 30.6 + hx, 12.8 + b + hy, asleep ? R.ink : R.fire, asleep ? 0 : 2);
  // tusks
  P.seg(33 + hx, 19 + b + hy * 1.3, 35.6 + hx, 16.8 + b + hy * 1.3, 1.3, R.cream, 2);
  P.seg(35.6 + hx, 16.8 + b + hy * 1.3, 35.4 + hx, 13.6 + b + hy * 1.3, 1, R.white, 2);
  // near legs
  if (asleep) folded(P, 21, 9, g, F, 4);
  else {
    P.seg(21, 16.5 + b, 21 + a, g - 1.4, 3, F, 1);
    P.rect(21 + a - 1.2, g - 1.4, 21 + a + 1.9, g, R.ink, 0);
    P.seg(10, 16.5 + b, 10 + c, g - 1.4, 3, F, 1);
    P.rect(10 + c - 1.2, g - 1.4, 10 + c + 1.9, g, R.ink, 0);
  }
  const size = spec.size ?? 1;
  return laid(coat(raster(P.shapes, 41, 27, 1, 19, g + 1, INK, size), F, 0.34, -0.8, 3), act);
}

/** The white bear of the Thousand Meres: longer in the neck than a brown one, and rather longer in everything else. */
function icebear(frame: number, act: Act, spec: CharSpec): Sprite {
  const P = new Pose();
  const F = R[spec.skin];
  const asleep = act === 'sit';
  const { a, c, b } = asleep ? { a: 0, c: 0, b: 6 } : gait(frame, act, 2.4);
  const d = drawn(frame, act);
  const up = Math.max(0, d) * 5;
  const g = 25;
  // far legs
  if (!asleep) {
    P.seg(23, 15 + b - up * 0.5, 23.6 - a + up * 0.8, g - 1 - up * 1.4, 4, F, 0);
    P.seg(9, 16 + b, 8.6 - c, g - 1, 4.6, F, 0);
  }
  P.ell(3.4, 11.6 + b, 1.6, 1.6, F, 1, true);
  // body: high in the haunch, going down to the shoulder
  P.ell(9.6, 12.4 + b, 6.8, 6.4, F, 2);
  P.ell(16, 12.4 + b - up * 0.3, 8.6, 5.8, F, 2);
  P.ell(22, 12.4 + b - up * 0.6, 5.8, 5.8, F, 2);
  P.ell(14, 7.4 + b - up * 0.2, 7.5, 1.3, F, 3, true);
  P.ell(15.5, 17.2 + b - up * 0.2, 7.4, 1.4, F, 1, true);
  // neck, long; head, small and flat, and all nose
  const [hx, hy] = [-d * 0.8, -up + (d < 0 ? 1.4 : 0)];
  P.seg(24, 11 + b - up * 0.6, 31 + hx, 9.4 + b + hy, 6.6, F, 2);
  P.ell(32.6 + hx, 9 + b + hy, 3.3, 2.9, F, 2);
  P.seg(34 + hx, 9.6 + b + hy, 38 + hx, 10.8 + b + hy, 2.7, F, 3);
  P.seg(33.4 + hx, 12 + b + hy + Math.abs(d), 36.8 + hx, 12.5 + b + hy + Math.abs(d) * 1.4, 1.3, F, 1);
  if (d) P.seg(34.4 + hx, 11.4 + b + hy, 37.4 + hx, 12 + b + hy, 0.9, R.red, 1), P.rect(36.8 + hx, 11.6 + b + hy, 37.6 + hx, 12.7 + b + hy, R.white, 2);
  P.rect(38.4 + hx, 9.6 + b + hy, 39.6 + hx, 10.9 + b + hy, R.ink, 0);
  P.rect(34 + hx, 7.9 + b + hy, 34.9 + hx, 8.8 + b + hy, R.ink, 0);
  P.ell(30.6 + hx, 6.4 + b + hy, 1.3, 1.3, F, 1, true);
  // near legs, like the posts of a gate
  if (asleep) folded(P, 22, 9.6, g, F, 4.6);
  else {
    const [fx, fy] = [22 + a + up * 1.4, g - 1 - up * 1.9];
    P.seg(21.6, 15.5 + b - up * 0.5, fx, fy, 4.6, F, 2);
    P.ell(fx + 0.9, fy, 3, 1.4, F, 3, true);
    for (let k = 0; k < 3; k++) P.rect(fx + 1.2 + k * 1.1, fy + 0.3, fx + 1.8 + k * 1.1, fy + 1.3, R.ink, 0);
    P.seg(10.6, 15.6 + b, 10.4 + c, g - 1.4, 5.2, F, 2);
    P.rect(10.4 + c - 2.2, g - 1.8, 10.4 + c + 3.8, g, F, 3);
    for (let k = 0; k < 3; k++) P.rect(11.8 + c + k * 1.1, g - 1, 12.4 + c + k * 1.1, g, R.ink, 0);
  }
  const size = spec.size ?? 1;
  return laid(coat(raster(P.shapes, 42, 26, 1, 19, g, INK, size), F, 0.2, 0.7, 4), act);
}

/** The snow lion of the Bare Fells: long, low, grey as the stones it lies among, and a third of it tail. */
function lion(frame: number, act: Act, spec: CharSpec): Sprite {
  const P = new Pose();
  const F = R[spec.skin];
  const asleep = act === 'sit';
  const { a, c, b } = asleep ? { a: 0, c: 0, b: 6 } : gait(frame, act, 3);
  const d = drawn(frame, act);
  // Gathered for a spring, it goes down before and up behind.
  const low = Math.max(0, d) * 2.6;
  const out = Math.max(0, -d) * 2.4;
  const g = 23;
  // the tail, as thick as an arm the whole of its length
  const w = (frame & 1) * 0.8;
  P.seg(10.5, 10 + b - low * 0.4, 5.4, 14 + b, 3.2, F, 1);
  P.seg(5.4, 14 + b, 1.8, 12.6 + b - w, 3.2, F, 2);
  P.seg(1.8, 12.6 + b - w, 1.7, 8.6 + b - w * 2, 3, F, 2);
  P.ell(1.9, 7.4 + b - w * 2, 1.6, 1.8, R.ink, 0, true);
  // far legs
  if (!asleep) {
    P.seg(28, 14 + b + low, 28.6 - a + out * 2, g - 1 - out, 2.6, F, 0);
    P.seg(13, 14 + b, 12 - c, g - 1, 2.8, F, 0);
  }
  // body: slung between shoulder and haunch
  P.ell(13.6, 11.6 + b - low * 0.3, 5, 4.7, F, 2);
  P.ell(20.5, 12 + b + low * 0.4, 8, 3.8, F, 2);
  P.ell(27, 11.6 + b + low, 4.6, 4.7, F, 2);
  P.ell(20.5, 15.2 + b + low * 0.5, 7, 1.2, R.white, 2, true);
  // a ruff, a blunt head, small round ears
  const [hx, hy] = [out, low * 1.2];
  P.seg(28.6, 10.4 + b + low, 32 + hx, 8.6 + b + hy, 5.8, F, 3);
  P.ell(33.4 + hx, 8 + b + hy, 3.3, 3.1, F, 2);
  P.ell(36 + hx, 9.3 + b + hy, 1.9, 1.7, R.white, 2);
  P.rect(37.2 + hx, 8.2 + b + hy, 38.1 + hx, 9.1 + b + hy, R.skin, 0);
  P.seg(35.2 + hx, 10.6 + b + hy, 37.4 + hx, 10.6 + b + hy + Math.abs(d) * 0.8, 0.8, d ? R.red : R.ink, d ? 1 : 0);
  if (d) P.rect(36.8 + hx, 10.2 + b + hy, 37.5 + hx, 11.7 + b + hy, R.white, 2);
  P.rect(34.6 + hx, 6.9 + b + hy, 35.7 + hx, 7.8 + b + hy, asleep ? R.ink : R.gold, asleep ? 0 : 3);
  P.rect(35.2 + hx, 6.9 + b + hy, 35.7 + hx, 7.8 + b + hy, R.ink, 0);
  P.ell(31.4 + hx, 5.2 + b + hy, 1.4, 1.4, F, 1, true);
  P.ell(34 + hx, 4.9 + b + hy, 1.3, 1.3, F, 3, true);
  // near legs, with paws on them like snowshoes
  if (asleep) folded(P, 27, 13.4, g, F, 3.7);
  else {
    const [fx, fy] = [26.6 + a + out * 3, g - 1 - out * 1.4];
    P.seg(26.4, 14 + b + low, fx, fy, 3, F, 2);
    P.ell(fx + 1, fy + 0.2, 2.5, 1.1, F, 3, true);
    P.seg(14.6, 13.6 + b, 11.8 + c * 0.4, 17.6 + b, 4, F, 2);
    P.seg(11.8 + c * 0.4, 17.6 + b, 13.4 + c, g - 1.2, 2.6, F, 2);
    P.ell(14.4 + c, g - 0.9, 2.5, 1.1, F, 3, true);
  }
  const size = spec.size ?? 1;
  const s = coat(raster(P.shapes, 42, 24, 1, 20, g, INK, size), F, 0.14, 0.5, 3);
  // Rosettes: rings of darker fur, broken, in rows that do not quite keep line.
  const step = 4.6 * size;
  const half = Math.round(3.2 * size);
  marked(s, F, (x, y) => {
    const row = Math.floor(y / (step * 0.8));
    const [u, v] = [((x + row * step * 0.5) % step) / step - 0.5, ((y % (step * 0.8)) / (step * 0.8)) - 0.5];
    const col = Math.floor((x + row * step * 0.5) / step);
    const r = Math.hypot(u - 0.16 * (hash2(col, row, 5) - 0.5), v - 0.2 * (hash2(col, row, 6) - 0.5));
    if (x > 31.5 * size || y > 17.5 * size) return hash2(x >> 1, y >> 1, 9) > 0.86 ? 1 + R.ink * 4 + 1 : null;
    return r > 0.2 && r < 0.37 && hash2(x, y, half) > 0.12 && Math.abs(Math.atan2(v, u) - 1) > 0.7 ? 1 + F * 4 : null;
  });
  return laid(s, act);
}

/** The carriers' sledge, loaded: `tunic` is what the load is covered with. It is drawn from the side, the rope going forward. */
function sledge(_frame: number, _act: Act, spec: CharSpec): Sprite {
  const P = new Pose();
  const g = 20;
  const T = R[spec.tunic];
  P.seg(2, g - 1, 27, g - 1, 1.2, R.wood, 2);
  P.seg(27, g - 1, 30.4, g - 4.6, 1.2, R.wood, 3);
  for (const x of [5, 14, 23]) P.rect(x, g - 4.4, x + 1.2, g - 1, R.wood, 1);
  P.rect(2, g - 5.6, 27.4, g - 4.2, R.wood, 3);
  // the load, under its cover, lashed
  P.ell(8.6, g - 9.4, 6.4, 5.2, T, 2);
  P.ell(17, g - 10.4, 7.2, 6.2, T, 2);
  P.ell(23, g - 8.4, 4, 3.8, T, 2);
  P.rect(2.6, g - 8, 27, g - 5.2, T, 1);
  for (const x of [7, 13.4, 20]) P.seg(x, g - 5.4, x + 1.8, g - 16.4 + Math.abs(x - 15) * 0.32, 0.8, R.cream, 2);
  P.ell(14, g - 15.6, 4.6, 1.1, R.snow, 3, true);
  P.ell(7, g - 13.8, 2.8, 0.8, R.snow, 3, true);
  P.seg(30, g - 4.6, 37, g - 8, 0.7, R.cream, 1);
  return raster(P.shapes, 38, 22, 1, 17, g, INK, spec.size ?? 1);
}

const dragons = { wyrm, redwyrm, palewyrm };
Object.assign(bodies, { boar, icebear, lion, ...dragons, sledge });
for (const k of Object.keys(dragons)) breathes.add(k);
export const BEASTS = Object.keys(bodies);
