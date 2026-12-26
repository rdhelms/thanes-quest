// Deterministic noise helpers. No Math.random anywhere: the same seed always draws the same picture.

export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A well-mixed whole number from a few others: for choosing things that must look unrelated. */
export function mix(...parts: number[]): number {
  let h = 0x9e3779b9;
  for (const p of parts) {
    h ^= p | 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

/** A stream of numbers in [0, 1) from a seed. */
export function stream(seed: number): () => number {
  let a = seed | 0;
  return () => {
    let t = (a = (a + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth value noise in [0, 1]. */
export function vnoise(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal noise in [0, 1]. */
export function fbm(x: number, y: number, seed = 0, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * vnoise(x * freq, y * freq, seed + i * 17);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

/**
 * The same smooth noise as `vnoise`, for looking up one point after another near the last: it keeps
 * the four corners of the cell it is in, which is most of the work. One is made for each place in
 * a painter that looks noise up, so that they do not turn each other out.
 */
export class Near {
  private xi = NaN;
  private yi = NaN;
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 0;
  constructor(private seed = 0) {}
  at(x: number, y: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    if (xi !== this.xi || yi !== this.yi) this.enter(xi, yi);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    return this.a + this.b * u + this.c * v + this.d * u * v;
  }
  /** Adds `amp` times the noise to each of a whole row of points, at `x0 + x * dx`, times `freq`, and `y`: what `at` would have said of each, for a third of the work. */
  along(row: Float64Array, amp: number, x0: number, dx: number, freq: number, y: number): void {
    const yi = Math.floor(y);
    const yf = y - yi;
    const v = yf * yf * (3 - 2 * yf);
    let cv = 0;
    for (let i = 0; i < row.length; i++) {
      const x = (i * dx + x0) * freq;
      const xi = Math.floor(x);
      if (xi !== this.xi || yi !== this.yi || !i) {
        if (xi !== this.xi || yi !== this.yi) this.enter(xi, yi);
        cv = this.c * v;
      }
      const xf = x - xi;
      const u = xf * xf * (3 - 2 * xf);
      row[i] += amp * (this.a + this.b * u + cv + this.d * u * v);
    }
  }
  /** The two corners on the right of the cell it is in, over and under: those on the left of the next, going along a row. */
  private over = 0;
  private under = 0;
  private enter(xi: number, yi: number): void {
    const next = xi === this.xi + 1 && yi === this.yi;
    const a = next ? this.over : hash2(xi, yi, this.seed);
    const c = next ? this.under : hash2(xi, yi + 1, this.seed);
    const b = (this.over = hash2(xi + 1, yi, this.seed));
    const d = (this.under = hash2(xi + 1, yi + 1, this.seed));
    this.xi = xi;
    this.yi = yi;
    this.a = a;
    this.b = b - a;
    this.c = c - a;
    this.d = a - b - c + d;
  }
}

/** The same fractal noise as `fbm`, for one point after another near the last (see Near). */
export class NearFbm {
  private octaves: Near[];
  constructor(seed = 0, octaves = 4) {
    this.octaves = Array.from({ length: octaves }, (_, i) => new Near(seed + i * 17));
  }
  at(x: number, y: number): number {
    let sum = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < this.octaves.length; i++) {
      sum += amp * this.octaves[i].at(x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    return sum / norm;
  }
  /** What `at(i * dx + x0, y)` is for each `i` of a whole row. */
  along(row: Float64Array, x0: number, dx: number, y: number): Float64Array {
    row.fill(0);
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < this.octaves.length; i++) {
      this.octaves[i].along(row, amp, x0, dx, freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2;
    }
    for (let i = 0; i < row.length; i++) row[i] /= norm;
    return row;
  }
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in (0, 1), 16 levels. */
export const bayer4 = (x: number, y: number): number => (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

const BAYER2 = [0, 2, 3, 1];
/** Ordered-dither rank 0..3 for a 2x2 cell. */
export const bayer2 = (x: number, y: number): number => BAYER2[(y & 1) * 2 + (x & 1)];

export const clamp = (v: number, lo = 0, hi = 1): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
