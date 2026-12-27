// What the jobs of the far country look like (jobs.ts says what they are): the prints of something
// very big, and blood with them once it is hurt; what it has killed; the shelters the carriers leave
// their sledges at; and the heads of the great beasts, hung on a wall. (The beasts themselves, and a
// sledge on its rope, are in greatbeasts.ts.)
//
// y is the foot line. Importing this file registers them with the rest of the library.

import { LAYERS } from './layers';
import { hash2, vnoise } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { PH, PW, line, type Scene } from './scene';
import type { PropDef as P } from './types';
import { aslant } from './underart';

/** Colour the snow itself, under whatever stands on it. */
function stain(sc: Scene, x: number, y: number, ramp: number, shade: number): void {
  const [px, py] = [Math.floor(x), Math.floor(y)];
  if (px >= 0 && px < PW && py > sc.walkTop && py < PH && !sc.pri[py * PW + px]) sc.put(px, py, ramp, shade);
}

/**
 * How deep a print is at `f` along it (forward is up to 11, the heel at -9) and `c` across it: 1 is the bottom
 * of it, 0 is not in it. Each is broad at the heel and comes to points in front, so that which way it was going
 * is seen at once.
 */
const PRINTS: Record<string, (f: number, c: number) => number> = {
  // Two halves of a hoof, each brought to a point, and the two small claws behind.
  boar: (f, c) => {
    const a = Math.abs(c);
    if (f > -5 && f < 10) return a > 0.9 && a < 0.9 + 5.4 * Math.min(1, (f + 6.5) / 3) * (f < 0 ? 1 : 1 - (f / 10) ** 1.5) ? 1 : 0;
    return (f + 8) ** 2 + (a - 3.6) ** 2 < 2.6 ? 1 : 0;
  },
  // A pad, four toes round the front of it, and a claw to each.
  paw: (f, c) => {
    if (((f + 4) / 4.8) ** 2 + (c / 5.6) ** 2 < 1) return 1;
    for (const [t, d] of [[2, -5.4], [4.6, -1.9], [4.6, 1.9], [2, 5.4]]) {
      if (((f - t) / 2.6) ** 2 + ((c - d) / 1.7) ** 2 < 1) return 1;
      if (f > t + 2 && f < t + 6.4 && Math.abs(c - d) < 0.95 * (1 - (f - t - 2) / 5)) return 0.9;
    }
    return 0;
  },
  // Three great toes out of one heel, close together and all of them forward.
  claw: (f, c) => {
    if (((f + 5) / 5) ** 2 + (c / 5) ** 2 < 1) return 1;
    for (const d of [-4.6, 0, 4.6]) if (f > -4 && f < (d ? 8 : 12) && Math.abs(c - (d * Math.min(1, (f + 5) / 7))) < 2.3 * (1 - (f + 4) / (d ? 14 : 18))) return 1;
    return 0;
  },
};

/**
 * Prints as long as a forearm, one side and then the other; and with `blood`, drops of it. `from` is how fresh
 * the first of them is: they are deeper the nearer they come to whatever made them. They are in snow wherever they go,
 * and are the colour of it, only deeper: where the ground is bare, a drift lies along the way they went. A wyrm's
 * have melted through to the wet earth.
 */
function greatPrints(sc: Scene, pts: [number, number][], seed: number, kind: string, blood: boolean, from: number): void {
  const shape = PRINTS[kind] ?? PRINTS.paw;
  // The ground is seen from low down: what is twenty long across the screen is ten going up it.
  const FLAT = 1.6;
  const whole = pts.slice(1).reduce((n, [x, y], k) => n + Math.hypot(x - pts[k][0], (y - pts[k][1]) * FLAT), 0) || 1;
  // The drift they are in, thin and ragged along its edges.
  const [ax, bx] = [Math.min(...pts.map((p) => p[0])) - 30, Math.max(...pts.map((p) => p[0])) + 30];
  for (let y = sc.walkTop + 1; y < PH; y++) for (let x = Math.max(0, Math.floor(ax)); x < Math.min(PW, bx); x++) {
    const under = sc.ramp[y * PW + x];
    if (under === R.snow || under === R.ice) continue;
    let off = Infinity;
    for (let s = 0; s + 1 < pts.length; s++) {
      const [[x0, y0], [x1, y1]] = [pts[s], pts[s + 1]];
      const [dx, dy] = [x1 - x0, (y1 - y0) * FLAT];
      const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * FLAT * dy) / (dx * dx + dy * dy || 1)));
      off = Math.min(off, Math.hypot(x - x0 - dx * u, (y - y0) * FLAT - dy * u));
    }
    const edge = 13 + 26 * (vnoise(x * 0.045, y * 0.12, seed) - 0.3) + 5 * (vnoise(x * 0.3, y * 0.5, seed + 1) - 0.5);
    if (off < edge) stain(sc, x, y, R.snow, 0.74 + 0.16 * Math.min(1, (edge - off) / 10) + 0.1 * (hash2(x, y, seed) - 0.5));
    else if (off < edge + 5 && hash2(x, y, seed) > 0.4 + (off - edge) * 0.12) stain(sc, x, y, R.snow, 0.62);
  }
  let gone = 0;
  let n = 0;
  for (let s = 0; s + 1 < pts.length; s++) {
    const [[x0, y0], [x1, y1]] = [pts[s], pts[s + 1]];
    const len = Math.hypot(x1 - x0, (y1 - y0) * FLAT) || 1;
    const [ux, uy] = [(x1 - x0) / len, ((y1 - y0) * FLAT) / len];
    const stride = len / Math.max(1, Math.round(len / 24));
    for (let t = stride * 0.6; t < len; t += stride, n++) {
      const side = n % 2 ? 7.5 : -7.5;
      const [x, y] = [x0 + ux * t - uy * side, y0 + (uy * t + ux * side) / FLAT];
      const fresh = from + (1 - from) * ((gone + t) / whole);
      for (let dy = -13; dy <= 13; dy++) for (let dx = -20; dx <= 20; dx++) {
        const f = dx * ux + dy * FLAT * uy;
        const c = -dx * uy + dy * FLAT * ux;
        const at = Math.floor(y + dy) * PW + Math.floor(x + dx);
        const under = sc.ramp[at];
        const snow = under === R.snow;
        const deep = shape(f, c);
        const own = sc.shade[at];
        // (The near wall of it is out of the light, and the far one in it.)
        const lip = !shape(f - uy * 1.8, c - ux * 1.8);
        const grit = 0.1 * (hash2(x + dx, y + dy, seed) - 0.5);
        if (deep) {
          if (snow && kind === 'ice') stain(sc, x + dx, y + dy, R.ice, (lip ? 0.95 : 0.5 - 0.2 * fresh) + grit);
          else if (snow && kind === 'claw') stain(sc, x + dx, y + dy, R.earth, (lip ? 0.05 : 0.34 - 0.16 * fresh) + grit);
          else if (snow) stain(sc, x + dx, y + dy, R.snow, 0.36 - 0.34 * fresh + (lip ? 0 : 0.16) + grit * 0.5);
          else stain(sc, x + dx, y + dy, under, (lip ? 0 : 0.2) + grit);
        } else if (shape(f - uy * 2, c - ux * 2)) stain(sc, x + dx, y + dy, under, snow ? 1 : own + 0.16);
        else if (kind === 'claw' && snow && shape(f * 0.86, c * 0.8)) stain(sc, x + dx, y + dy, R.snow, 0.5);
      }
      if (blood && hash2(n, s, seed) > 0.3) for (let q = 0; q < 12; q++) stain(sc, x + (hash2(q, n, seed) - 0.5) * 15, y + (hash2(n, q, seed + 1) - 0.5) * 8, R.red, 0.3 + 0.4 * hash2(q, n, 3));
    }
    gone += len;
  }
}
const plain = LAYERS.prints;
LAYERS.prints = (sc, l, def) => {
  const [v, kind] = String(l.v ?? '').split('.');
  if (v !== 'great' && v !== 'blood') return plain(sc, l, def);
  greatPrints(sc, l.pts as [number, number][], Number(l.seed ?? 7), { boar: 'boar', wyrm: 'claw', redwyrm: 'claw', palewyrm: 'ice' }[kind] ?? 'paw', v === 'blood', Number(l.from ?? 1));
};

/** An elk on its side, a good deal of it gone. */
function carcass(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 5;
  for (let dy = -9; dy <= 9; dy++) for (let dx = -34; dx <= 34; dx++) {
    const d = (dx / 33) ** 2 + (dy / 8.5) ** 2 + 0.9 * (vnoise(dx * 0.16, dy * 0.3, seed) - 0.5);
    if (d < 0.75) stain(sc, x + dx, y - 1 + dy, R.red, 0.2 + 0.34 * d + 0.2 * hash2(dx, dy, seed));
  }
  if (!sc.bare) {
    const lump = (cx: number, cy: number, rx: number, ry: number, ramp: number, s: number): void => {
      for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) {
        const d = (dx / (rx + 0.4)) ** 2 + (dy / (ry + 0.4)) ** 2;
        if (d < 1) sc.put(x + cx + dx, y + cy + dy, ramp, d > 0.82 ? 0.04 : s - 0.3 * (dy / ry) + 0.16 * (hash2((dx + dy) >> 1, dy, seed) - 0.5), y);
      }
    };
    // Its legs, out stiff; the haunch, and the barrel of it, opened.
    for (const [a, b, c, d] of [[-14, -3, -31, 1], [-12, -5, -28, -7], [13, -2, 27, 4]]) line(sc, x + a, y + b, x + c, y + d, R.brown, 0.6, y, 2.6);
    lump(-12, -7, 11, 7, R.chestnut, 0.62);
    lump(8, -6, 13, 6, R.chestnut, 0.5);
    lump(4, -6, 9, 4, R.red, 0.24);
    for (let k = 0; k < 6; k++) for (let t = 0; t < 10; t++) { const a = t / 9; sc.put(x - 3 + k * 3 + a * 2, y - 12 + 10 * a - 3 * Math.sin(a * 3.1), R.cream, 0.9 - 0.4 * a, y + 1); }
    // The neck, the head laid along the snow, and the antlers up out of it.
    line(sc, x + 18, y - 6, x + 27, y - 4, R.chestnut, 0.4, y, 5);
    lump(30, -3, 6, 3, R.chestnut, 0.5);
    sc.put(x + 31, y - 4, R.ink, 0, y + 1);
    for (const s of [0, 1]) {
      line(sc, x + 27 + s * 2, y - 6, x + 22 + s * 12, y - 20, R.cream, 0.5 + 0.2 * s, y, 1.8);
      for (const t of [0.4, 0.7, 1]) line(sc, x + 27 + s * 2 + (s * 10 - 5) * t, y - 6 - 14 * t, x + 27 + s * 2 + (s * 10 - 5) * t + (s ? 6 : -6), y - 12 - 13 * t, R.cream, 0.6, y, 1.2);
    }
  }
}

/** A lean-to of poles and turf by the way, with its open side to whoever is coming: a painted pole, a bell on it, and an iron box. `x` is its middle. */
function shelter(sc: Scene, p: P): void {
  const { x, y } = p;
  const seed = p.seed ?? 3;
  sc.blockRect(x - 30, y - 10, x + 31, y + 1);
  if (sc.bare) return;
  // Inside it: dark, with a bench along the back and straw down.
  for (let up = 0; up < 26; up++) for (let k = -26; k <= 26; k++) {
    const pole = ((k % 5) + 5) % 5;
    const bench = up > 7 && up < 11;
    const straw = up < 5 + 3 * vnoise(k * 0.2, 1, seed);
    sc.put(x + k, y - 6 - up, straw ? R.thatch : R.wood, straw ? 0.3 + 0.3 * hash2(k, up, seed) : bench ? (up === 10 ? 0.6 : 0.36) : pole === 0 ? 0.04 : 0.2 - 0.03 * pole, y - 3);
  }
  // Its ends, and its three front posts.
  for (const s of [-1, 1]) for (let d = 0; d < 7; d++) for (let up = 0; up < 27 + d; up++) sc.put(x + s * (26 + d * 0.5), y - 6 + d - up, R.wood, (s < 0 ? 0.62 : 0.34) - (up % 5 < 1 ? 0.2 : 0), y - 2);
  for (const k of [-29, 0, 29]) line(sc, x + k, y, x + k, y - 33, R.wood, k < 29 ? 0.7 : 0.5, y, 3.2);
  // The roof, sloping up to the front, with the winter on it.
  for (let d = 0; d < 13; d++) for (let k = -33; k <= 33; k++) {
    const at = x + k + (12 - d) * 0.3;
    const deep = 7 + 3.5 * (vnoise(at * 0.12, 2, seed) - 0.5);
    const snow = d < deep;
    sc.put(at, y - 44 + d, snow ? R.snow : R.thatch, snow ? 0.98 - 0.03 * d - (d > deep - 1.5 ? 0.22 : 0) : 0.34 + 0.3 * hash2(k, d, seed) - (d === 12 ? 0.24 : 0), y);
  }
  for (let k = -30; k <= 32; k += 1) { const n = Math.floor(5 * vnoise(k * 0.9, 7, seed) - 1.6); for (let d = 0; d < n; d++) sc.put(x + k, y - 31 + d, R.ice, 0.8 - 0.1 * d, y + 1); }
  // The pole, in its two colours so that it can be seen from a long way off, and the bell on its arm.
  const px = x + 41;
  for (let up = 0; up < 62; up++) for (let k = -1; k <= 1; k++) sc.put(px + k, y - up, Math.floor(up / 8) % 2 ? R.cream : R.red, (k < 0 ? 0.9 : k ? 0.4 : 0.66), y);
  for (let k = -2; k <= 2; k++) sc.put(px + k, y - 62, R.snow, 1, y), sc.put(px + k, y - 63, R.snow, 1, y);
  line(sc, px, y - 52, px + 13, y - 52, R.wood, 0.6, y, 2.2);
  line(sc, px, y - 44, px + 7, y - 52, R.wood, 0.4, y, 1.6);
  const HALF = [1, 2, 3, 3, 3.4, 3.6, 4, 5, 5.6];
  HALF.forEach((h, d) => { for (let k = -h; k <= h; k++) sc.put(px + 11 + k, y - 49 + d, R.gold, d === HALF.length - 1 ? 0.3 : 0.72 - 0.09 * k, y); });
  sc.put(px + 11, y - 40, R.metal, 0.4, y), sc.put(px + 11, y - 39, R.metal, 0.3, y);
  for (let d = 0; d < 14; d++) sc.put(px + 11 + Math.round(Math.sin(d * 0.3)), y - 38 + d, R.thatch, 0.8, y);
  // The box, on a post of its own.
  tollbox(sc, { ...p, x: x - 41 });
}

/** Flat bare rock, that nothing leaves a print on. */
function rockslab(sc: Scene, p: P): void {
  const [rx, ry, seed] = [(p.w ?? 70) / 2, (p.h ?? 22) / 2, p.seed ?? 1];
  for (let dy = -ry - 3; dy <= ry + 3; dy++) for (let dx = -rx - 6; dx <= rx + 6; dx++) {
    const d = (dx / rx) ** 2 + (dy / ry) ** 2 + 0.9 * (vnoise(dx * 0.1, dy * 0.22, seed) - 0.5);
    if (d > 1) continue;
    const crack = Math.abs(vnoise(dx * 0.05, dy * 0.16, seed + 2) - 0.5) < 0.035;
    stain(sc, p.x + dx, p.y + dy, R.rock, crack ? 0.16 : 0.5 + 0.3 * (vnoise(dx * 0.12, dy * 0.4, seed + 1) - 0.5) + (d > 0.84 ? (dy < 0 ? 0.2 : -0.2) : 0));
  }
}

/** An iron box on a post, with a slot in it. */
function tollbox(sc: Scene, p: P): void {
  const { x, y } = p;
  sc.blockRect(x - 4, y - 3, x + 5, y + 1);
  line(sc, x, y, x, y - 14, R.wood, 0.5, y, 2.6);
  for (let d = 0; d < 11; d++) for (let k = -7; k <= 7; k++) sc.put(x + k, y - 13 - d, R.metal, d === 10 ? 0.86 : k === -7 || d === 0 ? 0.2 : Math.abs(k) === 5 ? 0.66 : 0.44 - 0.012 * k, y);
  for (let k = -2; k <= 2; k++) sc.put(x + k, y - 19, R.ink, 0, y);
  for (let k = -8; k <= 8; k++) for (let d = 0; d < 2 + (Math.abs(k) < 5 ? 1 : 0); d++) sc.put(x + k, y - 24 - d, R.snow, d ? 1 : 0.8, y);
}

/** A loaded sledge standing by itself, its rope laid along the load. `v` is what is on it, by the colour of the cloth. */
function parked(sc: Scene, p: P): void {
  const { x, y } = p;
  const ramp = R[(p.ramp ?? 'leather') as keyof typeof R];
  sc.blockRect(x - 16, y - 5, x + 18, y + 1);
  if (sc.bare) return;
  for (let k = -17; k <= 19; k++) { const up = k > 13 ? (k - 13) ** 1.3 * 0.9 : 0; sc.put(x + k, y - up, R.wood, 0.8, y), sc.put(x + k, y - 1 - up, R.wood, 0.4, y); }
  for (const k of [-13, -4, 5, 12]) for (let d = 2; d < 5; d++) sc.put(x + k, y - d, R.wood, 0.5, y), sc.put(x + k + 1, y - d, R.wood, 0.24, y);
  for (let k = -16; k <= 15; k++) sc.put(x + k, y - 5, R.wood, 0.72, y), sc.put(x + k, y - 4, R.wood, 0.3, y);
  for (let k = -15; k <= 14; k++) {
    const top = 13 * Math.sqrt(Math.max(0, 1 - Math.abs(k / 16) ** 2.6)) + 1.6 * vnoise(k * 0.3, 1, p.seed ?? 4);
    for (let d = 0; d < top; d++) sc.put(x + k, y - 6 - d, d > top - 2 && k < 9 ? R.snow : ramp, d > top - 2 && k < 9 ? 0.96 : 0.28 + 0.4 * (d / 14) - 0.012 * k + 0.12 * (vnoise(k * 0.25, d * 0.3, 9) - 0.5), y);
    if ([-9, -1, 7].includes(k)) for (let d = 0; d < top; d++) sc.put(x + k + Math.round(d * 0.12), y - 6 - d, R.thatch, 0.86, y);
  }
}

/** The head of a great beast, on a board. `x` is its middle, and `y` that of the board. */
function trophy(sc: Scene, p: P): void {
  const { x, y } = p;
  const kind = p.v ?? 'boar';
  const wyrm = kind.endsWith('wyrm');
  const at = (dx: number, dy: number, ramp: number, s: number): void => sc.put(x + dx, y + dy, ramp, s, 98);
  for (let dy = -10; dy <= 11; dy++) for (let dx = -9; dx <= 9; dx++) if (Math.abs(dx) < 9.5 - Math.max(0, dy - 3) * 0.9) at(dx, dy, R.wood, dy === -10 || dx === -9 ? 0.86 : 0.4 + 0.1 * hash2(dx, dy >> 1, 5));
  const [fur, dark] = kind === 'boar' ? [R.chestnut, R.brown] : kind === 'icebear' ? [R.cream, R.stoneW] : kind === 'lion' ? [R.fur, R.ink] : kind === 'redwyrm' ? [R.red, R.ink] : kind === 'palewyrm' ? [R.ice, R.ink] : [R.stone, R.ink];
  const head = (rx: number, ry: number, cy: number, ramp: number, s: number): void => { for (let dy = -ry; dy <= ry; dy++) for (let dx = -rx; dx <= rx; dx++) { const d = (dx / (rx + 0.3)) ** 2 + (dy / (ry + 0.3)) ** 2; if (d < 1) at(dx, cy + dy, ramp, d > 0.8 ? 0.12 : s - 0.03 * dx - 0.04 * dy); } };
  // Ears, or horns; then the face, the muzzle, and the eyes.
  if (wyrm) for (const s of [-1, 1]) line(sc, x + s * 4, y - 7, x + s * 9, y - 17, R.cream, 0.6, 98, 2.4);
  else for (const s of [-1, 1]) for (let dy = 0; dy < 5; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) <= dy * 0.7) at(s * 6 + dx, -11 + dy + (kind === 'boar' ? -1 : 1), Math.abs(dx) > 1 ? dark : fur, 0.5);
  if (kind === 'boar') for (let k = -5; k <= 5; k++) for (let d = 0; d < 4; d++) at(k, -9 - ((k & 1) + d), R.ink, 0.1);
  head(7, 7, -2, fur, 0.72);
  head(wyrm ? 4 : 5, 4, 5, kind === 'boar' ? R.flesh : kind === 'lion' ? R.white : fur, kind === 'boar' ? 0.36 : 0.84);
  for (const s of [-1, 1]) at(s * 3, -3, kind === 'lion' ? R.gold : kind === 'palewyrm' ? R.glow : wyrm ? R.fire : R.ink, kind === 'lion' ? 0.8 : wyrm ? 0.6 : 0), at(s * 4, -3, dark, 0);
  for (const s of [-1, 0, 1]) at(s, 3, R.ink, 0);
  if (kind === 'lion') for (const [dx, dy] of [[-5, -5], [5, -5], [-2, -7], [2, -7], [-6, 0], [6, 0]]) at(dx, dy, R.ink, 0.1);
  if (kind === 'boar') for (const s of [-1, 1]) for (let d = 0; d < 6; d++) at(s * (5 + (d < 3 ? 1 : 0)), 7 - d, R.cream, 0.9);
  if (kind === 'icebear' || wyrm) for (const s of [-3, -1, 1, 3]) at(s, 8, R.cream, 1), at(s, 9, R.cream, 0.7);
}

Object.assign(PROPS, {
  carcass: { draw: carcass },
  rockslab: { draw: rockslab },
  tollbox: { draw: tollbox, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + 3, p.y + 1, 9, 2) },
  carriers: { draw: shelter, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + 8, p.y + 1, 38, 4) },
  parkedsledge: { draw: parked, shadow: (sc: Scene, p: P): void => sc.shadowEllipse(p.x + 3, p.y + 1, 21, 3) },
  shield_trophy: { draw: trophy },
  shield_trophy_end: { draw: aslant('shield_trophy') },
});
