// Faces, seen close to: a portrait of whoever is speaking, made as the figures in the picture are,
// out of a few numbers and nothing drawn by hand. A face is a head of some width and length, hair,
// brows, eyes, a nose, a mouth and perhaps a beard, over the clothes its owner is seen in; and a mood,
// which moves the brows, the lids and the corners of the mouth.
//
// It is a part of the game that comes by itself, after the words (src/parts.ts). Whose face is which,
// and what mood they are in, is in src/game/data/faces.ts.

import { bayer4, clamp, hash2, vnoise } from './noise';
import { R, rampSize, sceneColour } from './palette';
import type { RampName } from './palette';

export const FW = 48;
export const FH = 56;

/** How somebody is, as it shows. `plain` is nothing in particular. */
export type Mood = 'plain' | 'warm' | 'glad' | 'grief' | 'worn' | 'worry' | 'stern' | 'numb' | 'wild' | 'asleep';

export interface FaceSpec {
  /** Half the width of the head at the cheekbones, half the width of the jaw, and the rows from the crown to the chin. */
  wide: number;
  jaw: number;
  long: number;
  /** How square the chin is: 0 a point, 1 a spade. */
  chin?: number;
  skin?: RampName;
  /** Lighter (over 0) or more weathered. */
  tone?: number;
  hair: RampName;
  /** Lighter or darker hair than its ramp's own middle. */
  hairTone?: number;
  style: 'short' | 'long' | 'loose' | 'plaits' | 'crown' | 'knot' | 'bald' | 'fringe' | 'wild' | 'crop' | 'mop';
  /** The brows: how thick (0 to 3) and their colour, if it is not the hair's. */
  brow?: number;
  browRamp?: RampName;
  /** The colour of the eyes, how large (0 small, 1, 2 a child's), how far apart, and how heavy the lids. */
  eyes?: RampName;
  eyeSize?: number;
  gap?: number;
  lids?: number;
  nose?: 'plain' | 'broad' | 'hook' | 'long' | 'button';
  /** Half the width of the mouth. */
  mouth?: number;
  lips?: number;
  beard?: 'stubble' | 'short' | 'full' | 'long' | 'whiskers';
  beardRamp?: RampName;
  /** The lines in it: 0 none, 1 a few, 2 many, 3 all of them. */
  age?: number;
  /** Bones that show: cheeks gone in. */
  gaunt?: number;
  marks?: Mark[];
  /** What is worn, taken from the figure where it is left out. */
  tunic?: RampName;
  collar?: RampName;
  cloak?: RampName;
  apron?: RampName;
  /** Bibbed and strapped as a smith's is, over the shoulders. */
  hood?: RampName;
  scarf?: RampName;
  mantle?: RampName;
  /** So many shawls, one over another. */
  shawls?: number;
  dress?: boolean;
  /** Somebody small: the shoulders narrower, and lower in the picture. */
  small?: number;
  big?: number;
  /** Where they look when it is not at the player: -1 to the left, 1 to the right. */
  looks?: number;
  /** White and blind. */
  blind?: boolean;
}

export type Mark = 'freckles' | 'soot' | 'flour' | 'scar' | 'rime' | 'frost' | 'black' | 'straw' | 'key' | 'smudge' | 'flush' | 'chapped' | 'red-eyed' | 'grey' | 'sprig' | 'chain' | 'dust' | 'tear' | 'bark' | 'tally' | 'lamb' | 'patches';

/** Where the face is seen: by a fire, under the sky, after dark, or under the ground. */
export type Behind = 'fire' | 'room' | 'day' | 'night' | 'dark';

class Sheet {
  ramp = new Uint8Array(FW * FH);
  tone = new Float32Array(FW * FH);
  put(x: number, y: number, ramp: number, tone: number): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || x >= FW || y < 0 || y >= FH) return;
    this.ramp[y * FW + x] = ramp;
    this.tone[y * FW + x] = clamp(tone, 0, 1);
  }
  /** Make what is there darker or lighter. */
  dim(x: number, y: number, by: number): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x >= 0 && x < FW && y >= 0 && y < FH) this.tone[y * FW + x] = clamp(this.tone[y * FW + x] + by, 0, 1);
  }
  is(x: number, y: number): number {
    return x < 0 || x >= FW || y < 0 || y >= FH ? -1 : this.ramp[Math.floor(y) * FW + Math.floor(x)];
  }
  /** Every point of a shape: `inside` gives the tone, or nothing. */
  fill(ramp: number, inside: (x: number, y: number) => number | null): void {
    for (let y = 0; y < FH; y++)
      for (let x = 0; x < FW; x++) {
        const t = inside(x + 0.5, y + 0.5);
        if (t !== null) this.put(x, y, ramp, t);
      }
  }
  ell(cx: number, cy: number, rx: number, ry: number, ramp: number, tone: number, round = 0.25): void {
    this.fill(ramp, (x, y) => {
      const [u, v] = [(x - cx) / rx, (y - cy) / ry];
      return u * u + v * v > 1 ? null : tone - round * (u * 0.6 + v * 0.7);
    });
  }
  line(x0: number, y0: number, x1: number, y1: number, wide: number, ramp: number, tone: number): void {
    const [dx, dy] = [x1 - x0, y1 - y0];
    this.fill(ramp, (x, y) => {
      const t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1));
      return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) <= wide / 2 ? tone : null;
    });
  }
  /** Small things set down point by point: each letter of `key` is a colour, a space nothing. */
  stamp(x: number, y: number, rows: string[], key: Record<string, [number, number]>, flip = false): void {
    rows.forEach((row, j) => [...row].forEach((c, i) => key[c] && this.put(flip ? x + row.length - 1 - i : x + i, y + j, ...key[c])));
  }
}

/** What each mood does: the inner end of the brow up (over 0) or down, the whole of it, the lids, and the corners of the mouth. */
const MOODS: Record<Mood, { inner: number; brow: number; lid: number; mouth: number; lines?: number }> = {
  plain: { inner: 0, brow: 0, lid: 0, mouth: 0 },
  warm: { inner: 0, brow: -0.4, lid: 0.3, mouth: 1 },
  glad: { inner: 0, brow: -0.8, lid: 0, mouth: 2 },
  grief: { inner: 2, brow: 0, lid: 0.6, mouth: -2, lines: 1 },
  worn: { inner: 0.8, brow: 0.3, lid: 1, mouth: -0.6, lines: 1 },
  worry: { inner: 1.6, brow: -0.6, lid: 0, mouth: -1 },
  stern: { inner: -1.6, brow: 0.6, lid: 0.5, mouth: -0.6 },
  numb: { inner: 0.4, brow: 0, lid: 0.9, mouth: -0.8 },
  wild: { inner: 1, brow: -1.6, lid: -1, mouth: -0.4 },
  asleep: { inner: 0, brow: 0, lid: 3, mouth: 0 },
};

/** Skin and hair have more steps to them close to than on a figure across the square. */
const CLOSE: Partial<Record<RampName, RampName>> = { skin: 'flesh', brown: 'chestnut', red: 'ginger' };

/**
 * A grin, and a child's: the corners a row up, one band of teeth, the red under it, and the lower lip.
 * It is set down whole. A curve worked out at this size comes out as fangs, or as a face on a button.
 */
const GRIN = ['o       o', ' dTTTTTd ', '  drrrd  ', '   lll   '];
const SMALL_GRIN = ['o     o', 'dTTTTTd', ' drrrd ', '  lll  '];

const has = (s: FaceSpec, m: Mark): boolean => !!s.marks?.includes(m);

/** A tone at a whole step of its ramp. A lip in two reds by turns, as anything between two steps is laid down, looks like a row of teeth. */
const flat = (ramp: number, tone: number): number => { const n = rampSize(ramp) - 1; return n ? Math.round(clamp(tone) * n) / n : 0; };

/** A portrait, as colours of the palette, FW by FH. */
export function portrait(s: FaceSpec, mood: Mood = 'plain', behind: Behind = 'room', seed = 1): Uint8Array {
  const S = new Sheet();
  const m = MOODS[mood];
  const near = (ramp: RampName): number => R[CLOSE[ramp] ?? ramp];
  const skin = near(s.skin ?? 'flesh');
  const light = 0.74 + (s.tone ?? 0) * 0.1;
  const small = s.small ?? 0;
  const cx = 24;
  const top = 11 + small * 7;
  const chin = top + s.long;
  const eyeY = Math.round(top + s.long * (small ? 0.58 : 0.52));
  const age = s.age ?? 0;
  const hair = near(s.hair);
  const HT = s.hairTone ?? 0;

  // --- what is behind them
  S.fill(R.stoneW, (x, y) => 0.36 - 0.2 * Math.hypot((x - 14) / 40, (y - 16) / 46) + 0.05 * (vnoise(x * 0.2, y * 0.9, 5) - 0.5));
  if (behind === 'fire') S.fill(R.stoneW, (x, y) => 0.62 - 0.44 * Math.hypot((x - 4) / 40, (y - 34) / 46));
  if (behind === 'day') S.fill(R.sky, (x, y) => 0.3 + 0.55 * (y / FH) + 0.1 * (vnoise(x * 0.07, y * 0.2, 3) > 0.6 ? 1 : 0));
  if (behind === 'night') S.fill(R.water, (x, y) => (hash2(x | 0, y | 0, 77) > 0.988 ? 1 : 0.02 + 0.2 * (y / FH)));
  if (behind === 'dark') S.fill(R.stone, (x, y) => 0.3 - 0.24 * Math.hypot((x - 14) / 40, (y - 20) / 46));

  /** Half the width of the head at a row. */
  const half = (y: number): number => {
    const t = (y - top) / s.long;
    if (t < 0 || t > 1) return -1;
    if (t < 0.42) return s.wide * Math.sqrt(1 - ((0.42 - t) / 0.46) ** 2 * 0.98);
    if (t < 0.72) return s.wide + (s.jaw - s.wide) * ((t - 0.42) / 0.3) ** 1.6;
    const k = (t - 0.72) / 0.28;
    const spade = s.chin ?? 0.5;
    return s.jaw * (1 - k ** (1.8 + spade * 2.6)) ** (0.75 - spade * 0.2) + 0.5;
  };

  /** A tone for hair at a point: strands, along the way it is combed. */
  const strand = (x: number, y: number, along: number, lit: number): number => clamp(0.42 + HT + lit + 0.34 * (vnoise(along * 0.9, (x + y) * 0.09, seed) - 0.5) + (hash2(Math.floor(along * 1.3), 3, seed) - 0.5) * 0.2);
  const greyed = (x: number, y: number, along: number): boolean => has(s, 'grey') && vnoise(along * 0.5 + (x > cx ? 31 : 0), 2.5, seed + 9) > 0.7 && hash2(x | 0, y | 0, 4) > 0.2;
  const tress = (x: number, y: number, along: number, lit: number): void => {
    const g = greyed(x, y, along);
    S.put(x, y, g ? R.grey : hair, strand(x, y, along, lit) + (g ? 0.1 : 0));
  };

  // --- the hair that falls behind
  const down = { long: 1, loose: 1.12, wild: 1.2, plaits: 0, short: 0, crown: 0, knot: 0, bald: 0, fringe: 0, crop: 0, mop: 0.5 }[s.style];
  if (down) {
    const foot = s.style === 'mop' ? chin - 4 : Math.min(FH, chin + 12);
    for (let y = top - 2; y < foot; y++)
      for (let x = 0; x < FW; x++) {
        const t = (y - top) / (s.long + 10);
        const w = (s.wide + 2.6 * down + (s.style === 'wild' ? 2.4 * vnoise(y * 0.35, x < cx ? 1 : 2, seed) : 0)) * (t < 0.3 ? Math.sqrt(clamp(1 - ((0.3 - t) / 0.38) ** 2)) : 1 + (down - 1) * (t - 0.3));
        if (Math.abs(x + 0.5 - cx) <= w) tress(x, y, x * 1.4 + Math.sin(y * 0.25) * (s.style === 'wild' ? 2 : 0.8), x > cx ? -0.26 : -0.12);
      }
  }
  if (s.style === 'knot') S.ell(cx + 1, top - 2, 6, 5, hair, 0.45 + HT, 0.4);

  // --- the shoulders, and what is on them
  const sh = (s.big ?? 0) * 3 - small * 6;
  const yoke = chin + (small ? 5 : 6);
  const body = (ramp: number, tone: number, out: number, up: number, tear = 0): void =>
    S.fill(ramp, (x, y) => {
      const d = Math.abs(x - cx);
      const edge = yoke - up + Math.max(0, d - 5) ** 1.5 * (0.16 - out * 0.01) + (tear ? tear * vnoise(x * 0.7, 1, seed + 4) : 0);
      if (y < edge || d > 19 + sh + out) return null;
      return tone + 0.1 * (vnoise(x * 0.5, y * 0.16, seed + 2) - 0.5) - (x > cx ? 0.13 : 0) - (y - edge < 1 ? -0.14 : 0) - d * 0.004;
    });
  // The neck.
  const neck = Math.min(s.jaw * 0.86, 5 + (s.big ?? 0) * 1.8 + (s.jaw - 7) * 0.4 - small);
  S.fill(skin, (x, y) => (Math.abs(x - cx) < neck && y > chin - 6 && y < yoke + 8 ? light - 0.4 - (x > cx ? 0.12 : 0) - (y < chin + 2.4 ? 0.14 : 0) : null));
  if (s.cloak && !s.hood) body(R[s.cloak], 0.34, 3, 1.5);
  body(R[s.tunic ?? 'grey'], 0.48, 0, 0);
  // The opening of it: round on a dress, a slit on a shirt.
  if (s.dress) S.fill(skin, (x, y) => (((x - cx) / 6) ** 2 + ((y - yoke) / 5) ** 2 < 1 && y > yoke - 2 ? light - 0.26 - (x > cx ? 0.12 : 0) : null));
  else S.line(cx, yoke, cx, yoke + 5, 1.6, skin, light - 0.36);
  if (s.apron)
    for (const k of [-1, 1]) {
      S.line(cx + k * 8.5, yoke - 1, cx + k * 6.5, FH, 3.4, R[s.apron], k < 0 ? 0.62 : 0.42);
      S.fill(R[s.apron], (x, y) => (y > FH - 4 && Math.abs(x - cx) < 9 ? (x > cx ? 0.46 : 0.6) : null));
    }
  if (s.cloak && !s.hood) for (const k of [-1, 1]) S.fill(R[s.cloak], (x, y) => { const d = (x - cx) * k; return d > 8 + (y - yoke) * 0.12 && d < 24 && y > yoke - 3 + Math.max(0, d - 9) ** 1.4 * 0.16 ? 0.5 - (k > 0 ? 0.16 : 0) + 0.2 * (vnoise(x * 0.5, y * 0.12, seed + 8) - 0.5) : null; });
  const fur = (ramp: number, up: number, thick: number, tone: number): void => {
    const patch = [R.fur, R.leather, R.cream, R.grey, R.brown];
    S.fill(ramp, (x, y) => {
      const d = Math.abs(x - cx);
      const mid = yoke - up + Math.max(0, d - 4) ** 1.35 * 0.2;
      const rag = 1.6 * hash2(x | 0, 7, seed);
      if (d > 20 + sh || y < mid - rag || y > mid + thick + rag || d < 2.5 - (y - mid) * 0.2) return null;
      return tone + 0.34 * (hash2(x | 0, (y / 1.6) | 0, seed + 3) - 0.5) - (x > cx ? 0.14 : 0) - (y - mid) * 0.02;
    });
    // (Made of several animals.)
    if (has(s, 'patches')) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (S.is(x, y) === ramp && y > yoke - up - 2) S.ramp[y * FW + x] = patch[Math.floor(hash2(Math.floor((x + (y > yoke + 5 ? 4 : 0) + y * 0.3) / 7), y > yoke + 5 ? 1 : 2, 21) * 5)];
  };
  if (s.mantle) fur(R[s.mantle], 2, 9, 0.5);
  if (s.collar) {
    if (s.collar === 'fur' || s.collar === 'white' || s.collar === 'snow') fur(R[s.collar], 3, 6, 0.55);
    else S.fill(R[s.collar], (x, y) => { const d = Math.abs(x - cx); return y > yoke - 3.5 + d * 0.22 && y < yoke + 0.6 + d * 0.3 && d < 9 ? 0.62 - (x > cx ? 0.2 : 0) + (y < yoke - 2.6 + d * 0.22 ? 0.2 : 0) : null; });
  }
  // Shawls, crossed over the breast, the last on top.
  const wool = [R.grey, R.red, R.earth];
  for (let k = 0; k < (s.shawls ?? 0); k++)
    S.fill(wool[k], (x, y) => {
      const d = x - cx;
      const a = Math.abs(d);
      const edge = yoke - 2 + k * 2.6 + Math.max(0, a - 6) ** 1.4 * 0.14;
      const open = 7 - k * 1.2 - (y - yoke) * (d < 0 ? 0.6 : 0.36);
      if (y < edge || a < open || a > 21 + sh) return null;
      return 0.54 + ((x * 0.5 + y) % 4 < 1 ? -0.14 : 0) - (d > 0 ? 0.16 : 0) + (y < edge + 1.2 ? 0.18 : 0);
    });

  // (Inside a hood it is dark.)
  if (s.hood) S.fill(R[s.hood], (x, y) => (Math.abs(x - cx) < s.wide + 4 && y > top + 6 && y < yoke && S.is(x, y) !== skin ? 0.1 : null));

  // --- the head
  const ears = s.style !== 'long' && s.style !== 'loose' && s.style !== 'wild' && !s.hood;
  if (ears)
    for (const k of [-1, 1]) S.ell(cx + k * (s.wide + 0.4), eyeY + 3, 2.2, 3.8 + age * 0.3, skin, light - (k > 0 ? 0.3 : 0.1), 0.3);
  const hollow = s.gaunt ?? 0;
  S.fill(skin, (x, y) => {
    const h = half(y);
    const d = x - cx;
    if (h < 0 || Math.abs(d) > h) return null;
    const u = d / h;
    const v = (y - top) / s.long;
    // The light comes from the left and above; the far side of the face goes away from it.
    let t = light + 0.1 - 0.12 * Math.abs(u) ** 3 - (u > 0.42 ? (u - 0.42) * 0.52 : 0) - (v > 0.84 ? (v - 0.84) * 1.1 : 0);
    // The sockets of the eyes, and under the cheekbones where there is not much on them.
    const e = Math.hypot((Math.abs(d) - 5) / 4.4, (y - eyeY) / 3.4);
    if (e < 1) t -= (0.13 + 0.05 * age * 0.6 + 0.06 * hollow) * (1 - e) + 0.03;
    const c = Math.hypot((Math.abs(d) - s.wide * 0.74) / 3.4, (y - eyeY - 10) / 5.4);
    if (c < 1) t -= (0.07 + 0.13 * hollow) * (1 - c * 0.7);
    const apple = Math.hypot((Math.abs(d) - 6.4) / 3.6, (y - eyeY - 5.6) / 2.8);
    if (apple < 1) t += 0.07 * (1 - apple);
    return t;
  });

  // --- the nose
  const noseY = eyeY + Math.round(s.long * (small ? 0.17 : 0.23));
  const nose = s.nose ?? 'plain';
  const nw = { plain: 2, broad: 3.4, hook: 2.4, long: 2, button: 1.8 }[nose];
  const noseEnd = noseY + (nose === 'long' || nose === 'hook' ? 1 : 0);
  if (nose !== 'button') for (let y = eyeY + 1; y < noseEnd; y++) {
    const out = (y - eyeY) / (noseEnd - eyeY);
    const at = cx + 0.6 + out * nw * 0.7 + (nose === 'hook' && Math.abs(out - 0.35) < 0.2 ? 0.8 : 0);
    S.dim(at, y, -0.15 - out * 0.05);
    S.dim(at + 1, y, -0.08);
    S.dim(cx - 1, y, 0.07 + out * 0.03);
  }
  S.ell(cx, noseEnd - 0.4, nw + 0.5, nose === 'broad' ? 2.4 : 1.9, skin, light + 0.12, 0.22);
  for (let x = -Math.ceil(nw); x <= Math.ceil(nw); x++) S.put(cx + x - 0.5, noseEnd + 1.6, skin, Math.abs(x) >= nw - 0.6 ? light - 0.34 : Math.abs(x) >= 1 ? 0.12 : light - 0.26);
  if (nose === 'hook') S.put(cx - 0.5, noseEnd + 2, skin, light - 0.3);

  // --- lines
  const crease = (x: number, y: number, by = 0.16): void => S.dim(x, y, -by);
  if (age) {
    for (const k of [-1, 1]) {
      // From the nose to the corners of the mouth.
      for (let i = 0; i < 5 + age; i++) crease(cx + k * (nw + 2 + i * 0.5), noseEnd + 0.5 + i, 0.08 + age * 0.035);
      if (age > 1) for (let i = 0; i < 5; i++) crease(cx + k * (3 + i), eyeY + 4 + (i === 0 || i === 4 ? -1 : 0), 0.1 + age * 0.03);
      if (age > 1) for (const [i, j] of [[9.6, -1], [10.2, -2], [9.6, 1], [10.2, 2]]) crease(cx + k * i, eyeY + j, 0.13);
      if (age > 2) for (let i = 0; i < 6; i++) crease(cx + k * (s.wide * 0.72 - i * 0.2), noseEnd + 1 + i, 0.14);
    }
    if (age > 1 || m.lines) for (let r = 0; r < Math.min(3, age); r++) for (let x = -5 + r; x <= 5 - r; x++) if (hash2(x, r, seed) > 0.16) crease(cx + x, eyeY - 8 - r * 2 + (Math.abs(x) > 3 ? 1 : 0), 0.09 + age * 0.02);
  }

  // --- the eyes
  const big = s.eyeSize ?? 1;
  const gap = s.gap ?? 5;
  const iris: [number, number] = [R[!s.eyes || s.eyes === 'brown' ? 'leather' : s.eyes], !s.eyes || s.eyes === 'brown' ? 1 : 0.55];
  const lid = m.lid > 2 ? 3 : Math.min(mood === 'glad' ? 0.4 : 1.4, m.lid + (s.lids ?? 0) * 0.5);
  const red = has(s, 'red-eyed') || mood === 'grief';
  for (const k of [-1, 1]) {
    const ex = cx + k * gap - 0.5;
    const w = big === 2 ? 3 : big ? 2.5 : 2;
    const [x0, x1] = [Math.round(ex - w + 0.01), Math.round(ex + w)];
    const look = Math.round((s.looks ?? 0) * 1);
    const dark = light - (k > 0 ? 0.08 : 0);
    if (lid >= 1.5) {
      // Shut: a line, turned down.
      for (let x = x0; x <= x1; x++) S.put(x, eyeY + (x === x0 || x === x1 ? 0 : 1), skin, 0.08);
      for (let x = x0; x <= x1; x++) S.dim(x, eyeY - 1, 0.06);
    } else {
      const tall = (big === 2 ? 4 : 3) - (lid >= 0.8 ? 1 : 0) + (lid < -0.5 ? 1 : 0);
      const y0 = eyeY + (lid >= 0.8 ? 0 : -1) - (lid < -0.5 ? 1 : 0) - (big === 2 ? 1 : 0);
      for (let y = y0; y < y0 + tall; y++)
        for (let x = x0; x <= x1; x++) {
          const corner = (y === y0 + tall - 1 || (y === y0 && tall > 2)) && (x === x0 || x === x1);
          if (!corner) S.put(x, y, red ? R.cream : R.white, (red ? 0.6 : 0.78) - (k > 0 ? 0.12 : 0) - (y === y0 ? 0.24 : 0));
        }
      if (s.blind) for (let y = y0; y < y0 + tall; y++) for (let x = x0 + 1; x < x1; x++) S.put(x, y, R.ice, 0.9);
      else {
        const ix = Math.round(ex) + look;
        for (let y = y0; y < y0 + tall; y++) {
          for (let x = big === 2 ? x0 + 1 + Math.max(0, look) : ix - 1; x <= (big === 2 ? x1 - 1 + Math.min(0, look) : ix + 1); x++) if (x >= x0 && x <= x1) S.put(x, y, iris[0], iris[1] - (y === y0 ? 0.3 : 0) - (x === ix - 1 ? 0 : 0.1));
          S.put(ix, y, R.ink, 0);
          if (big === 2) S.put(ix - 1, y, R.ink, 0);
        }
        // The light in it.
        S.put(ix - 1, y0 + (tall > 2 && big !== 2 ? 1 : 0), big === 2 ? R.white : iris[0], big === 2 ? 1 : 1);
      }
      // The upper lid, and its lashes at the outer end.
      for (let x = x0; x <= x1; x++) S.put(x, y0 - 1 + (x === x0 || x === x1 ? (tall > 2 ? 1 : 0) : 0), skin, lid > 0.4 || age > 1 ? 0.14 : 0.06);
      if (s.lids || lid > 0.7) for (let x = x0; x <= x1; x++) S.dim(x, y0 - 2, -0.13);
      for (let x = x0 + 1; x < x1; x++) S.put(x, y0 + tall, red ? R.blush : skin, red ? 0.1 : dark - 0.2);
      if (mood === 'glad' || mood === 'warm') for (let x = x0; x <= x1; x++) S.dim(x, y0 + tall + 1, 0.06);
    }
    // The bags of nights gone without.
    if (mood === 'worn' || mood === 'grief' || mood === 'numb') for (let x = x0; x <= x1; x++) S.dim(x, eyeY + 3 + (x === x0 || x === x1 ? -1 : 0), mood === 'worn' ? -0.2 : -0.12);
    // --- the brow
    const thick = s.brow ?? 1;
    const br = near(s.browRamp ?? s.hair);
    const [inX, outX] = [cx + k * (gap - 3) - 0.5, cx + k * (gap + 3.6 + thick * 0.2) - 0.5];
    const by = eyeY - 4 - (big === 2 ? 1 : 0) + m.brow;
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const y = by - m.inner * (1 - t) + (t > 0.7 ? (t - 0.7) * 3.4 : 0) + (m.inner < 0 ? 0 : -Math.sin(t * Math.PI) * 0.5);
      const x = inX + (outX - inX) * t;
      const n = thick < 1 ? 1 : thick > 2 ? (t > 0.85 ? 2 : 3) : thick > 1 ? (t > 0.7 ? 1 : 2) : 1;
      for (let j = 0; j < n; j++) S.put(x, y + j - (n > 2 ? 1 : 0), br, (thick < 1 ? 0.55 : 0.36) + HT + (j ? -0.14 : 0.06) + (br === R.white || br === R.cream ? 0.3 : 0));
    }
    if (m.inner < -1) S.dim(cx + k * 1.4 - 0.5, eyeY - 3, -0.24), S.dim(cx + k * 1.4 - 0.5, eyeY - 4, -0.2);
  }

  // --- the mouth
  const my = Math.round(noseEnd + (chin - noseEnd) * 0.46);
  const mw = s.mouth ?? 4;
  const lips = s.lips ?? 1;
  const wide = mood === 'stern' || mood === 'numb' ? mw - 0.5 : mw;
  // (All but straight: it is only the very ends that go up, or down.)
  const curl = (x: number): number => (m.mouth > 0 ? (Math.abs(x) > wide - 1 ? -1 : 0) : Math.abs(x) > wide - 1.6 ? Math.min(1, -m.mouth) : 0);
  const grin = new Set<number>();
  if (mood === 'glad') {
    const rows = s.small ? SMALL_GRIN : GRIN;
    const key: Record<string, [number, number]> = { d: [skin, 0.1], o: [skin, 0.3], l: lips > 1 ? [R.blush, flat(R.blush, 0.34)] : [skin, flat(skin, light - 0.2)], T: [R.cream, 0.86], r: [R.blush, 0.02] };
    const x0 = Math.floor(cx - 0.5) - (rows[0].length - 1) / 2, y0 = my - 1;
    S.stamp(x0, y0, rows, key);
    rows.forEach((r, y) => [...r].forEach((c, x) => c !== ' ' && grin.add((y0 + y) * FW + x0 + x)));
    // It is in the cheeks that it shows, too: lifted, with a fold from the nose round each.
    for (const k of [-1, 1]) {
      const from = nw + 1.6, to = (rows[0].length - 1) / 2 + 1.6, n = my - 1 - noseEnd;
      for (let i = 0; i <= n; i++) crease(cx + k * (from + (to - from) * Math.sin((i / n) * Math.PI / 2)) - 0.5, noseEnd + i, 0.12);
      for (let y = -1; y <= 1; y++) for (let x = -2; x <= 2; x++) if (Math.abs(x) + Math.abs(y) < 3) S.dim(cx + k * (gap + 1.2) + x - 0.5, noseEnd - 1 + y, 0.08);
    }
  } else
    for (let x = -Math.floor(wide); x <= Math.floor(wide); x++) {
      const y = my + curl(x);
      const end = Math.abs(x) > wide - 1;
      S.put(cx + x - 0.5, y, skin, flat(skin, end ? (mood === 'warm' ? 0.24 : 0.4) : lips > 1 ? 0.28 : 0.16));
      // (Under the straight of it only: under a corner it would hang there like a tooth.)
      if (lips && Math.abs(x) < wide - (m.mouth < 0 ? 1.6 : 1)) S.put(cx + x - 0.5, y + 1, lips > 1 ? R.blush : skin, flat(lips > 1 ? R.blush : skin, lips > 1 ? 0.3 : light - 0.2));
      if (Math.abs(x) < wide - 1.6) S.dim(cx + x - 0.5, y + 3, -0.12);
    }
  // Less of a smile folds the cheeks, too.
  if (mood === 'warm' && !s.small) for (const k of [-1, 1]) for (let i = 0; i < 4; i++) crease(cx + k * (wide + 1.4 + (i > 0 && i < 3 ? 0.6 : 0)), my - 3 + i, 0.14);
  if (mood === 'grief' || mood === 'worry') for (const k of [-1, 1]) crease(cx + k * (wide + 0.6), my + 2, 0.18);

  // --- the beard
  const by = noseEnd + 2;
  const bd = near(s.beardRamp ?? s.hair);
  const kind = s.beard;
  if (kind) {
    const len = { stubble: 0, short: 2, full: 7, long: 30, whiskers: 3 }[kind];
    const lip = (x: number): number => my + curl(x);
    for (let y = eyeY + 3; y < Math.min(FH, chin + len + 1); y++)
      for (let x = 0; x < FW; x++) {
        const d = x + 0.5 - cx;
        const a = Math.abs(d);
        const h = y <= chin ? half(Math.min(y + 0.5, chin - s.long * 0.08)) + (kind === 'stubble' ? 0 : 0.8) : (s.jaw + 0.4) * (len > 20 ? 1 - (y - chin) / 60 : Math.sqrt(clamp(1 - ((y - chin) / (len + 1)) ** 2)));
        if (a > h) continue;
        // It leaves the cheeks clear, and the mouth.
        const line = by - 1.5 + (kind === 'whiskers' ? 2 : 0) - Math.max(0, a - 5) * 1.5 + (a < 5 ? (a < 1 ? 1 : 0) : 0);
        if (y < line && a < h - 1.6) continue;
        if (y < eyeY + 5 && a < h - 1.4) continue;
        const l = lip(d);
        if (mood === 'glad' ? grin.has(y * FW + x) : a < wide - 0.4 && y >= Math.floor(l) && y <= Math.floor(l) + 1) continue;
        if (kind === 'whiskers' && a < wide + 0.4 && y < l) continue;
        if (kind === 'stubble') {
          if ((x + y * 2) % 3 === 0 || hash2(x, y, seed) > 0.6) S.dim(x, y, -0.15);
          else S.dim(x, y, -0.05);
          continue;
        }
        const part = Math.abs(d) < 0.6 && y > chin ? -0.12 : 0;
        const along = d * 1.5 + (d > 0 ? 1 : -1) * Math.max(0, chin - y) * 0.5 + Math.sin(y * 0.4) * 0.5;
        const g = greyed(x, y, along);
        const deep = y < l && a < wide + 2 ? 0.05 : -0.05;
        S.put(x, y, g ? R.grey : bd, strand(x, y, along, (d > h * 0.35 ? -0.18 : 0.04) + part + deep) + (g ? 0.2 : 0) + (s.beardRamp ? -HT : 0));
      }
  }

  // --- the hair on the brow
  const line = top + s.long * 0.2;
  const cap = (upTo: (d: number) => number, out: number, along: (x: number, y: number) => number): void => {
    for (let y = top - 5; y < chin; y++)
      for (let x = 0; x < FW; x++) {
        const d = x + 0.5 - cx;
        const t = (y - top) / s.long;
        const w = t < 0.4 ? (s.wide + out) * Math.sqrt(clamp(1 - ((0.4 - t) / (0.44 + out * 0.035)) ** 2)) : half(y) + out * 0.6;
        if (Math.abs(d) > w || y > upTo(d)) continue;
        tress(x, y, along(x, y), (d > 4 ? -0.16 : 0.08) + (t < 0.06 ? 0.08 : 0) - (y > upTo(d) - 1.2 ? 0.12 : 0));
      }
  };
  const st = s.style;
  const [W, side] = [s.wide, (d: number): number => Math.abs(d) / s.wide];
  // Combed from a parting down either side.
  const parted = (d: number): number => line - 1 + side(d) ** 2.2 * (eyeY - line + 3) + (Math.abs(d) < 1.2 ? -3 : 0);
  if (st === 'long') cap((d) => (side(d) > 0.84 ? chin + 2 : parted(d)), 2, (x, y) => (Math.abs(x + 0.5 - cx) - (y - top) * 0.45) * 1.3 + (x < cx ? 40 : 0));
  if (st === 'loose' || st === 'wild') cap((d) => (side(d) > 0.86 ? chin + 2 : line + 1 + side(d + 2) ** 1.8 * (eyeY - line + 2) + 1.6 * vnoise(d * 0.7, 3, seed)), st === 'wild' ? 3.4 : 2.6, (x, y) => (x + (y - top) * (x < cx + 3 ? 0.55 : -0.5)) * 1.2);
  if (st === 'crown' || st === 'knot') cap((d) => (side(d) > 0.9 ? eyeY - 1 : line + (st === 'knot' ? 1.4 : -0.4) + side(d) ** 2.4 * 6 + (Math.abs(d) < 0.8 ? -2.6 : 0)), 1.2, (x, y) => (Math.abs(x + 0.5 - cx) + (y - top) * 0.2) * 1.6);
  if (st === 'plaits') cap((d) => (side(d) > 0.88 ? eyeY + 4 : parted(d) - 1), 1.8, (x, y) => (Math.abs(x + 0.5 - cx) - (y - top) * 0.5) * 1.4);
  if (st === 'short') cap((d) => (side(d) > 0.88 ? eyeY + 2 : line + 0.5 + 1.6 * vnoise(d * 0.6, 5, seed) - (d > 2 ? 1 : 0)), 1.6, (x, y) => (x - (y - top) * 0.7) * 1.3);
  if (st === 'crop') cap((d) => (side(d) > 0.9 ? eyeY : line - 1.5 + (Math.abs(d) > W * 0.62 ? -2 : 0)), 0.8, (x, y) => (x * 1.7 + y * 0.9));
  if (st === 'mop') cap((d) => (side(d) > 0.8 ? eyeY + 5 : line + 3.5 + 2.6 * vnoise(d * 0.8, 9, seed)), 2.6, (x, y) => (x + Math.sin(y * 0.6) * 1.6) * 1.2);
  if (st === 'fringe' || st === 'bald') {
    // Nothing on top but the light.
    S.ell(cx - 4, top + 5, 3.4, 1.8, skin, light + 0.28, 0);
    if (st === 'fringe') for (const k of [-1, 1]) for (let y = eyeY - 7; y < eyeY + 7; y++) for (let i = 0; i < 4.6; i++) { const x = cx + k * (half(y) - 0.6 + i - 0.9 * hash2(y, k, seed)); if (i < 3.4 + 1.4 * Math.sin((y - eyeY) * 0.5)) tress(x, y, y * 1.2 + i, k > 0 ? -0.16 : 0.1); }
  }
  // Plaits: down in front of the shoulders, or wound round the head.
  const plait = (x0: number, y0: number, x1: number, y1: number, fat: number): void => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.4));
    for (let i = 0; i <= n; i++) {
      const [x, y] = [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n];
      S.ell(x + (i & 1 ? 0.7 : -0.7), y, fat, 1.9, hair, 0.52 + HT - (x > cx ? 0.12 : 0), 0.5);
      if (has(s, 'grey') && i % 3 === 1) S.put(x, y, R.grey, 0.8);
    }
  };
  if (st === 'plaits') for (const k of [-1, 1]) plait(cx + k * (W + 1), eyeY + 6, cx + k * (W + 0.4), Math.min(FH - 1, chin + 13), 2.3);
  if (st === 'crown') for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.06 + (0.88 * i) / 12); S.ell(cx + Math.cos(a) * (W + 0.4), top + 9 + Math.sin(a) * 10.4, 2.1, 1.9, hair, 0.56 + HT - (i > 7 ? 0.16 : 0) + (i & 1 ? 0.08 : -0.06), 0.5); }

  // --- a hood, up
  if (s.hood) {
    const H = R[s.hood];
    S.fill(H, (x, y) => {
      const d = x - cx;
      const a = Math.abs(d);
      const out = y < top + 12 ? (W + 6) * Math.sqrt(clamp(1 - ((top + 12 - y) / 19) ** 2)) : W + 6 + (y - top - 12) * 0.16;
      const inn = y < top + 11 ? (W + 0.4) * Math.sqrt(clamp(1 - ((top + 11 - y) / 9.4) ** 2)) : W + 0.6 - Math.max(0, y - eyeY - 6) * 0.42;
      if (a > out || (a < inn && y < chin + 5 - a * 0.1)) return null;
      const rim = a < inn + 1.6;
      return (rim ? 0.68 : 0.46) - (d > 0 ? 0.16 : 0) + 0.18 * (vnoise(x * 0.4, y * 0.13, seed + 6) - 0.5) - (a > out - 1.4 ? 0.12 : 0);
    });
    // Its shadow, on the brow.
    for (let x = -W; x <= W; x++) for (let y = top; y < eyeY - 3; y++) if ([skin, hair].includes(S.is(cx + x, y))) S.dim(cx + x, y, -0.16 * (1 - (y - top) / (eyeY - 3 - top)) - 0.05);
  }
  if (s.scarf) S.fill(R[s.scarf], (x, y) => {
    const d = Math.abs(x - cx);
    const up = chin - 2.5 + (1 - (d / (s.jaw + 4)) ** 2) * 2.4;
    if (d > s.jaw + 4.5 || y < up || y > yoke + 4 - d * 0.1) return null;
    return 0.62 - (x > cx ? 0.2 : 0) - ((y - up) % 4 < 1 ? 0.24 : 0) + 0.1 * hash2(x | 0, y | 0, 5);
  });

  // --- whatever else shows
  const spot = (n: number, box: [number, number, number, number], draw: (x: number, y: number, i: number) => void): void => {
    for (let i = 0; i < n; i++) {
      const [x, y] = [box[0] + hash2(i, 1, seed + 40) * (box[2] - box[0]), box[1] + hash2(i, 2, seed + 40) * (box[3] - box[1])];
      draw(x, y, i);
    }
  };
  const face: [number, number, number, number] = [cx - W + 1, eyeY + 2, cx + W - 1, my + 4];
  const onSkin = (x: number, y: number, f: () => void): void => void (S.is(x, y) === skin && f());
  if (has(s, 'freckles')) spot(22, [cx - 9, eyeY + 3, cx + 9, noseEnd + 2], (x, y) => onSkin(x, y, () => S.dim(x, y, -0.15)));
  if (has(s, 'soot')) for (const [x, y, r] of [[cx - 8, eyeY + 7, 2.6], [cx + 5, top + 6, 3]]) S.fill(skin, (u, v) => { const i = (v | 0) * FW + (u | 0); return Math.hypot(u - x, (v - y) * 1.5) < r && S.ramp[i] === skin && hash2(u | 0, v | 0, 9) > 0.2 ? S.tone[i] - 0.3 : null; });
  if (has(s, 'dust')) spot(120, [cx - W, top, cx + W, FH], (x, y) => { if (S.is(x, y) === skin || S.is(x, y) === bd) S.put(x, y, R.grey, 0.75); });
  if (has(s, 'smudge')) for (let i = 0; i < 4; i++) S.dim(cx + 5 + i, eyeY + 7 + (i >> 1), -0.2);
  if (has(s, 'flour')) for (const [x, y] of [[-8, 6], [-7, 6], [-6, 7], [-7, 7], [-8, 8], [-5, 6], [3, -11], [4, -11], [4, -10]]) onSkin(cx + x, eyeY + y, () => S.put(cx + x, eyeY + y, R.cream, 0.95));
  if (has(s, 'flush') || has(s, 'chapped')) {
    for (let y = eyeY + 3; y < eyeY + 9; y++) for (let x = 0; x < FW; x++) { const a = Math.hypot((Math.abs(x + 0.5 - cx) - 7) / 3.4, (y - eyeY - 5.6) / 2.6); if (a < 1 && S.is(x, y) === skin && bayer4(x, y) < 1.1 - a * 0.9) S.put(x, y, R.blush, 0.95 - (x > cx ? 0.3 : 0)); }
    if (has(s, 'chapped')) for (let x = -2; x <= 2; x++) for (let y = 0; y < 2; y++) S.put(cx + x - 0.5, noseEnd - y, R.blush, 0.75 - (x > 0 ? 0.35 : 0));
  }
  if (has(s, 'scar')) for (let i = 0; i < 9; i++) S.put(cx + 7 - (i >> 2), eyeY + 2 + i, skin, i & 1 ? 0.9 : 0.62);
  // Charcoal, over all of it but the eyes.
  if (has(s, 'black')) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (S.is(x, y) === skin && vnoise(x * 0.3, y * 0.3, seed + 5) > 0.5) S.put(x, y, R.stone, S.tone[y * FW + x] * 0.62);
  if (has(s, 'rime') || has(s, 'frost'))
    for (const k of [-1, 1]) for (let i = 0; i < 7; i++) if (hash2(i, k, 8) > 0.25) S.put(cx + k * (gap - 2 + i) - 0.5, eyeY - 5 + m.brow - (i < 2 ? m.inner * 0.6 : 0), R.snow, 1);
  if (has(s, 'frost')) for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const r = S.is(x, y); if ((r === hair || (s.cloak && r === R[s.cloak]) || (s.collar && r === R[s.collar])) && hash2(x, y, 33) > 0.82) S.put(x, y, R.snow, 0.95); }
  if (has(s, 'straw')) for (const [x, y, u, v] of s.beard ? [[cx - 7, chin - 2, cx - 3, chin + 2], [cx + 3, chin + 1, cx + 7, chin - 1]] : [[cx - 7, top + 1, cx - 2, top - 3], [cx + 4, top - 2, cx + 8, top + 2]]) S.line(x, y, u, v, 1.1, R.thatch, 0.95);
  if (has(s, 'bark')) for (const [x, y] of [[-6, 1], [-5, 2], [3, -1], [7, 3], [4, 0]]) S.put(cx + x, top + y, R.wood, 0.1), S.put(cx + x + 1, top + y, R.wood, 0.5);
  if (has(s, 'sprig')) { S.line(cx + W, eyeY - 1, cx + W + 3, eyeY - 9, 1.1, R.pine, 0.6); for (const [x, y] of [[1, -4], [4, -6], [1.4, -7], [4.6, -9], [2.6, -10]]) S.ell(cx + W + x, eyeY + y, 1.4, 1, R.grey, 0.8, 0.2); }
  if (has(s, 'key') || has(s, 'tally')) {
    for (const k of [-1, 1]) S.line(cx + k * 6, yoke - 2, cx, yoke + 5, 1, R.leather, 0.7);
    if (has(s, 'key')) S.ell(cx, yoke + 5.6, 2, 2, R.metal, 0.6, 0.3), S.put(cx, yoke + 5.5, R.ink, 0), S.line(cx, yoke + 7, cx, FH, 1.4, R.metal, 0.6), S.put(cx + 1, FH - 2, R.metal, 0.6);
    else S.line(cx, yoke + 5, cx, FH, 2.4, R.wood, 0.8), S.put(cx, yoke + 7, R.wood, 0.1), S.put(cx, yoke + 9, R.wood, 0.1);
  }
  if (has(s, 'chain')) for (let i = -7; i <= 7; i++) S.ell(cx + i * 1.7, yoke + 6 - (i * i) * 0.13, 1.2, 1.2, R.gold, i & 1 ? 0.7 : 0.45, 0.4);
  if (has(s, 'lamb')) { S.ell(cx + 8, FH - 4, 5, 4.6, R.cream, 0.8, 0.3); S.ell(cx + 5.4, FH - 3.4, 2.6, 2.2, R.cream, 0.4, 0.2); S.put(cx + 7, FH - 6, R.ink, 0); S.ell(cx + 11.4, FH - 6.6, 2.4, 1.2, R.cream, 0.5, 0.2); }
  if (has(s, 'tear')) for (const [x, y] of [[-6, 4], [-6, 5], [-6, 7]]) onSkin(cx + x, eyeY + y, () => S.put(cx + x, eyeY + y, R.ice, 1));

  // --- a line round the head where it would be lost
  const out = new Uint8Array(FW * FH);
  for (let y = 0, i = 0; y < FH; y++) for (let x = 0; x < FW; x++, i++) out[i] = sceneColour(S.ramp[i], Math.round(S.tone[i] * 24) / 24, x, y);
  return out;
}

