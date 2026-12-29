// What the carriers bring with them (traders.ts), and the hound that can be had of one of them
// (hound.ts), as they are drawn: the pony and the goods stand in the picture, and the hound goes about in it.
//
// y is the foot line. Importing this file registers them with the rest of the library.

import { bodies, breathes, Pose, raster, type Sprite } from './doll';
import { hash2 } from './noise';
import { R, rampSize } from './palette';
import { PROPS } from './props';
import { line, type Scene } from './scene';
import type { Act, CharSpec, PropDef as P } from './types';

const INK: [number, number] = [R.ink, 0];

/** Rough hair: strands lighter and darker, down and back, over every part of the coat. */
function rough(s: Sprite, ramp: number, much: number): Sprite {
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const i = y * s.w + x;
    const c = s.cells[i] - 1;
    if (c < 0 || c >> 2 !== ramp) continue;
    const n = hash2(Math.floor(x + y * 0.7), Math.floor(y / 2), 41);
    s.cells[i] = 1 + ramp * 4 + Math.max(0, Math.min(3, (c & 3) + (n < much ? -1 : n > 1 - much * 0.8 ? 1 : 0)));
  }
  return s;
}

/**
 * The hound: a deerhound's build, all leg and rib, in a rough grey coat with a pale beard, and a red
 * collar. `cloak` is a pack on her back. She trots, and at a run goes out flat; sits up on her
 * haunches; and goes in with her jaws open.
 */
function hound(frame: number, act: Act, spec: CharSpec): Sprite {
  const p = new Pose();
  const F = R[spec.skin];
  const PALE = R[spec.hair];
  const f = frame & 3;
  const g = 24;
  const [run, sit, bite] = [act === 'walk', act === 'sit', act === 'swing'];
  p.dy = 1;
  // How far the legs are out, fore and hind, and how high she rides.
  const a = run ? [4.6, 1, -4, -0.8][f] : bite ? 5 : 0.6;
  const c = run ? [-4.4, -0.8, 4.6, 1][f] : bite ? -5 : 0.4;
  const b = run ? [-1.4, 0, -0.4, 0.4][f] : bite ? [-0.6, -3, -3.4, -1][f] : f === 1 ? 0.3 : 0;
  const wag = run ? [0, -1, 0, 1][f] : [-1.6, 0.6, 2, 0][f];
  // Sat up, all of her slopes: the haunch on the ground, the shoulder where it was.
  const hip = sit ? 7 : 0;
  if (!sit) {
    p.seg(22, 13 + b, 23 - a, g - 5 + b * 0.4, 1.7, F, 0), p.seg(23 - a, g - 5 + b * 0.4, 23.4 - a * 1.3, g - 1, 1.3, F, 0);
    p.seg(9, 12.5 + b, 7 - c, g - 6 + b * 0.4, 2.2, F, 0), p.seg(7 - c, g - 6 + b * 0.4, 8.6 - c * 1.3, g - 1, 1.3, F, 0);
  } else p.seg(22, 13, 22.8, g - 1, 1.6, F, 0);
  // Tail: long, low, and turned up at the end; level behind her at a run.
  if (sit) p.seg(6, g - 2.2, 1, g - 2 - Math.max(0, wag) * 0.7, 1.5, F, 1), p.seg(1, g - 2 - Math.max(0, wag) * 0.7, -0.4, g - 4.4 - wag, 1.1, F, 2);
  else if (run || bite) p.seg(6.6, 9.4 + b, 0.6, 9 + b + wag, 1.6, F, 1);
  else p.seg(6.4, 9.6 + b, 3, 15 + b, 1.6, F, 1), p.seg(3, 15 + b, 0.8 + wag * 0.4, 15.6 + b - wag * 0.4, 1.2, F, 2);
  // Body: deep in the chest, drawn up under the loin, and an arch to the back of it.
  p.ell(9.4, 11 + b + hip, sit ? 4.8 : 4, sit ? 5.2 : 3.6, F, 2);
  p.seg(10, 10 + b + hip * 0.8, 20, 10.4 + b, 5, F, 2);
  p.ell(20, 11.4 + b, 4.2, 4.4, F, 2);
  p.ell(20.6, 14.4 + b, 2.8, 1.5, PALE, 1, true);
  p.seg(9, 8 + b + hip * 0.9, 20, 7.6 + b, 1.2, F, 3);
  // Neck, long, with a collar on it; and the head, long and narrow, with a beard.
  const [hx, hy] = bite ? [3, 4.4] : run ? [1.6, 2.4] : sit ? [-1.4, -1.6] : [0, 0];
  p.seg(22, 9.4 + b, 26.4 + hx, 4.8 + b + hy, 3.6, F, 2);
  p.seg(23.2 + hx * 0.4, 5.8 + b + hy * 0.5, 25.4 + hx * 0.5, 9 + b + hy * 0.5, 1.3, R[spec.tunic], 2);
  p.ell(27.4 + hx, 3.8 + b + hy, 2.5, 2.1, F, 2);
  const gape = bite && f < 3 ? 2 : 0;
  p.seg(28.6 + hx, 4.4 + b + hy, 33 + hx, 5.2 + b + hy, 1.9, F, 3);
  if (gape) p.rect(29.4 + hx, 5.8 + b + hy, 33 + hx, 7.6 + b + hy, R.red, 1), p.rect(32 + hx, 5.8 + b + hy, 32.8 + hx, 7 + b + hy, R.white, 2);
  p.seg(28.6 + hx, 6.2 + b + hy + gape * 0.6, 32 + hx, 6.6 + b + hy + gape, 1.2, PALE, 2);
  p.seg(29.4 + hx, 7 + b + hy + gape * 0.8, 29 + hx, 8.6 + b + hy + gape, 1.1, PALE, 1);
  p.rect(33.2 + hx, 4.2 + b + hy, 34.4 + hx, 5.4 + b + hy, R.ink, 0);
  p.rect(28 + hx, 3 + b + hy, 28.9 + hx, 3.9 + b + hy, R.ink, 0);
  p.seg(28 + hx, 2 + b + hy, 29.4 + hx, 2.3 + b + hy, 0.8, PALE, 3);
  // Ear: back, small, and folded; it flies up at a run.
  p.seg(26.4 + hx, 2.8 + b + hy, 23.6 + hx, (run || bite ? 2.2 : 4.8) + b + hy, 1.7, F, 0);
  // What she carries, one bag to a side and a strap under.
  if (spec.cloak) {
    p.rect(13.4, 7 + b + hip * 0.5, 14.6, 14.6 + b + hip * 0.4, R[spec.cloak], 0);
    p.rect(10.8, 7.6 + b + hip * 0.6, 17.6, 13 + b + hip * 0.5, R[spec.cloak], 2, 1, 1);
    p.rect(10.4, 7 + b + hip * 0.6, 18, 9 + b + hip * 0.5, R[spec.cloak], 3);
    p.rect(13.8, 9 + b + hip * 0.5, 14.8, 10.4 + b + hip * 0.5, R.gold, 2);
  }
  // near legs
  if (sit) {
    p.ell(10, g - 4, 4, 3.4, F, 3), p.seg(10, g - 1.4, 15, g - 1.4, 1.7, F, 3);
    p.seg(20.6, 13, 21, g - 1, 1.9, F, 2), p.rect(20, g - 1, 23, g, F, 3);
  } else {
    p.seg(20.4, 13 + b, 21.4 + a, g - 5 + b * 0.4, 1.9, F, 2), p.seg(21.4 + a, g - 5 + b * 0.4, 21.4 + a * 1.3, g - 1, 1.5, F, 2);
    p.rect(20.6 + a * 1.3, g - 1, 23.4 + a * 1.3, g, F, 3);
    p.seg(9.6, 12.4 + b, 7.6 + c, g - 6 + b * 0.4, 2.9, F, 2), p.seg(7.6 + c, g - 6 + b * 0.4, 9 + c * 1.3, g - 1, 1.5, F, 2);
    p.rect(8.2 + c * 1.3, g - 1, 11 + c * 1.3, g, F, 3);
  }
  return rough(raster(p.shapes, 38, 27, 1, 17, g + 1, INK, spec.size ?? 1), F, 0.3);
}
bodies.hound = hound;
breathes.add('hound');

/** Put a posed figure into the picture as part of it, its foot at (x, y). */
function stood(sc: Scene, s: Sprite, x: number, y: number, flip: boolean): void {
  const left = x - (flip ? s.w - 1 - s.ox : s.ox);
  for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
    const c = s.cells[j * s.w + (flip ? s.w - 1 - i : i)];
    if (!c || y - s.oy + j > y) continue;
    const ramp = (c - 1) >> 2;
    const n = rampSize(ramp) - 1;
    sc.put(left + i, y - s.oy + j, ramp, n > 0 ? Math.round((((c - 1) & 3) / 3) * n) / n : 1, y);
  }
}

/** A fell pony in its winter coat, harnessed, with a load on it. `v` is the way it looks. */
function pony(sc: Scene, d: P): void {
  const p = new Pose();
  const [F, M] = [R.brown, R.ink];
  const g = 33;
  // far legs
  p.seg(27, 21, 27.6, g - 1, 2.6, F, 0), p.seg(10, 21, 9, g - 1, 2.8, F, 0);
  // tail, to the ground nearly
  p.seg(5, 13, 2.2, 20, 3, M, 1), p.seg(2.2, 20, 2.6, 28, 2.6, M, 0);
  // body: a barrel
  p.ell(10.6, 16, 6.4, 6.2, F, 2), p.ell(18, 16.8, 10, 6.4, F, 2), p.ell(26, 15.6, 5.8, 6, F, 2);
  p.ell(18, 21.8, 8, 1.5, F, 1, true);
  // neck and head, the mane falling over both
  p.seg(27, 13, 34, 5.4, 7, F, 2);
  p.ell(35, 4.8, 3.4, 3, F, 2), p.seg(36, 5.6, 40.4, 10.4, 4.2, F, 2), p.ell(40.6, 10.8, 2.2, 1.9, R.cream, 1);
  p.rect(41.2, 10, 42, 10.8, R.ink, 0), p.rect(36.6, 4.4, 37.6, 5.4, R.ink, 0);
  p.seg(33.6, 2.6, 33, -0.6, 1.8, F, 1), p.seg(35.6, 2.4, 36, -0.8, 1.8, F, 3);
  for (let k = 0; k < 7; k++) p.seg(34.6 - k * 1.5, 2.4 + k * 1.5, 32 - k * 1.4, 8 + k * 1.3, 2, M, k % 2);
  p.seg(35.4, 1.6, 38.2, 4.4, 2, M, 1);
  // icicles in its beard
  for (const [x, n] of [[38, 2.6], [39.6, 3.4]]) p.seg(x, 12.4, x, 12.4 + n, 0.7, R.ice, 3);
  // harness, and the load: a roll, a sack and a pan
  p.seg(31, 6.6, 36.8, 14, 1.4, R.red, 2);
  p.rect(12, 9.6, 23.6, 12, R.red, 2, 1), p.rect(11.4, 11.6, 24.2, 12.6, R.gold, 2);
  p.ell(14, 6, 4.4, 4, R.thatch, 2), p.ell(21, 6.4, 4, 3.6, R.blue, 2), p.seg(12, 3, 23, 3, 3, R.leather, 2);
  p.seg(17.6, 1.4, 17.6, 11, 1, R.wood, 1), p.ell(24.4, 11.6, 2.4, 2.4, R.metal, 2);
  p.seg(16.4, 12.4, 16.4, 22.4, 1.4, R.red, 1);
  // near legs, feathered at the heel
  p.seg(25.6, 20.5, 25.4, g - 2, 3, F, 2), p.ell(25.2, g - 2.6, 2.3, 2, M, 1), p.rect(23.6, g - 1.2, 27.6, g, R.ink, 0);
  p.seg(11.4, 20.5, 10.6, g - 2, 3.4, F, 2), p.ell(10.6, g - 2.6, 2.4, 2, M, 1), p.rect(9, g - 1.2, 13, g, R.ink, 0);
  p.dy = 0;
  const shapes = p.shapes.map((s) => ('cy' in s ? { ...s, cy: s.cy + 2 } : { ...s, y0: s.y0 + 2, y1: s.y1 + 2 }));
  const s = rough(raster(shapes, 45, g + 3, 1, 19, g + 2, INK, 1), F, 0.34);
  sc.blockRect(d.x - 17, d.y - 5, d.x + 18, d.y + 1);
  if (!sc.bare) stood(sc, s, d.x, d.y, d.v === 'left');
}

/** A cloth in the snow, with whatever each of them has to sell on it: `v` is whose it is. */
function wares(sc: Scene, d: P): void {
  if (sc.bare) return;
  const { x, y } = d;
  const [cloth, edge] = d.v === 'svala' ? [R.blue, R.gold] : d.v === 'botolf' ? [R.green, R.cream] : [R.red, R.metal];
  for (let dy = -8; dy <= 7; dy++) for (let dx = -26; dx <= 26; dx++) {
    const w = 23 + dy * 0.35;
    if (Math.abs(dx) > w) continue;
    const rim = Math.abs(dx) > w - 2 || dy === -8 || dy === 7;
    const fold = Math.sin(dx * 0.5 + dy * 0.3) * 0.08;
    sc.put(x + dx, y + dy, rim ? edge : cloth, (rim ? 0.7 : 0.46) + fold + (dy > 5 ? -0.16 : 0), 100);
  }
  const jar = (at: number, up: number, ramp: number): void => { for (let k = 0; k < 7; k++) for (let i = -2; i <= 2; i++) if (k < 5 || Math.abs(i) < 2) sc.put(x + at + i, y + up - k, ramp, 0.75 - 0.14 * (i + 2), y + up); };
  if (d.v === 'svala') {
    // Bolts of cloth, a brass tube on its stand, and jars.
    for (const [k, ramp] of [R.red, R.cream, R.green].entries()) for (let i = 0; i < 13; i++) for (let j = 0; j < 4; j++) sc.put(x - 19 + i, y + 3 - k * 4 - j, ramp, (i === 0 ? 0.3 : 0.76) - 0.14 * (3 - j), y + 4);
    line(sc, x + 2, y + 2, x + 14, y - 5, R.gold, 0.8, y + 3, 2.6), line(sc, x + 7, y - 1, x + 5, y + 5, R.wood, 0.5, y + 2, 1.4), line(sc, x + 8, y - 1, x + 11, y + 5, R.wood, 0.4, y + 2, 1.4);
    jar(18, 4, R.ice), jar(13, 6, R.ember);
  } else if (d.v === 'botolf') {
    // Bones, a row of collars, and a dog who has not been told that he is not for sale.
    for (const [a, b] of [[-18, -3], [-13, 1]]) line(sc, x + a, y + b, x + a + 7, y + b - 1, R.cream, 0.9, y + 2, 1.8), sc.put(x + a - 1, y + b - 1, R.cream, 1, y + 2), sc.put(x + a + 8, y + b - 2, R.cream, 1, y + 2);
    for (const [k, ramp] of [R.red, R.leather, R.metal].entries()) for (let t = 0; t < 14; t++) sc.put(x - 14 + k * 8 + Math.cos(t / 2.2) * 3, y + 5 + Math.sin(t / 2.2) * 1.6, ramp, 0.7, y + 5);
    stood(sc, hound(0, 'sit', { skin: 'brown', hair: 'cream', hairStyle: 'short', tunic: 'blue', legs: 'fur', boots: 'fur' }), x + 14, y + 3, true);
  } else {
    // Blades in a row, by size, and a coat of scales on a stand.
    for (let k = 0; k < 5; k++) {
      const [ax, len] = [x - 19 + k * 5, 6 + k * 1.6];
      line(sc, ax, y + 4, ax + 1.5, y + 4 - len, R.metal, 0.95, y + 4, 1.6), line(sc, ax - 1.5, y + 3, ax + 2, y + 3, R.gold, 0.7, y + 5, 1), sc.put(ax, y + 5, R.leather, 0.4, y + 5), sc.put(ax, y + 6, R.leather, 0.3, y + 5);
    }
    line(sc, x + 15, y + 5, x + 15, y - 14, R.wood, 0.5, y + 4, 2);
    for (let j = 0; j < 15; j++) { const w = j < 3 ? 7 : 5.4 + j * 0.12; for (let i = -Math.floor(w); i <= w; i++) sc.put(x + 15 + i, y - 13 + j, R.metal, (i + (j >> 1)) % 3 ? 0.62 - 0.03 * i : 0.96, y + 5); }
  }
}

Object.assign(PROPS, {
  pony: { draw: pony, shadow: (sc: Scene, d: P): void => sc.shadowEllipse(d.x + 2, d.y + 1, 20, 3) },
  wares: { draw: wares },
});
