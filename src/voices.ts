// Every sound in the game but its music, made from nothing: noise, filters, and things that ring.
// Each is worked out once as a list of samples, so that playing one costs a phone next to nothing,
// and so that it can be measured without a browser (see tools/listen.ts).

import { stream } from './engine/noise';

/** Samples a second. Nothing here is higher than this can hold. */
export const RATE = 22050;
/** How many samples what slides is held for between one working out and the next. */
const HOLD = 24;
const TURN = 4096;
/** One turn of a pure tone, looked up: worked out afresh each time, a howl would take a phone a quarter of a second. */
const SINE = Float32Array.from({ length: TURN }, (_, i) => Math.sin((2 * Math.PI * i) / TURN));
type Roll = () => number;
type Curve = number | ((u: number) => number);
const at = (c: Curve, u: number): number => (typeof c === 'number' ? c : c(u));
/** From one value to another and on, evenly spaced along the way. */
const via = (...xs: number[]) => (u: number): number => {
  const p = Math.min(0.9999, Math.max(0, u)) * (xs.length - 1);
  const i = Math.floor(p);
  return xs[i] + (xs[i + 1] - xs[i]) * (p - i);
};
/** Up fast and away: the shape of anything struck. `rise` is a share of the whole. */
const struck = (rise = 0.01, fall = 5) => (u: number): number => (u < rise ? u / rise : Math.exp((-fall * (u - rise)) / (1 - rise)));
/** Up, along, and down again. */
const swell = (rise: number, fall: number) => (u: number): number => Math.min(1, u / rise, (1 - u) / fall) ** 1.5;

/** A sound being made: things are added to it, each at its own moment. */
class Pad {
  readonly d: Float32Array;
  constructor(seconds: number, readonly roll: Roll) {
    this.d = new Float32Array(Math.ceil(seconds * RATE));
  }

  /** Add something to it, sample by sample. How loud it is, and whatever else slides, is worked out every so many samples and drawn straight between. */
  private each(t: number, len: number, env: (u: number) => number, f: (u: number, i: number) => number): this {
    const from = Math.floor(t * RATE);
    const n = Math.floor(len * RATE);
    const most = Math.min(n, this.d.length - from);
    let loud = env(0);
    let slope = 0;
    for (let i = 0; i < most; i++) {
      if (i % HOLD === 0) slope = (env(Math.min(1, (i + HOLD) / n)) - loud) / HOLD;
      this.d[from + i] += f(i / n, i) * loud;
      loud += slope;
    }
    return this;
  }

  /** A band of noise: breath, wind, snow, cloth. */
  hiss(t: number, len: number, freq: Curve, q: number, amp: number, env: (u: number) => number): this {
    let [a, b] = [0, 0];
    let g = 0;
    return this.each(t, len, env, (u, i) => {
      if (i % HOLD === 0) g = Math.tan((Math.PI * Math.min(RATE * 0.46, at(freq, u))) / RATE);
      const v = this.roll() * 2 - 1;
      const k = 1 / q;
      const h = (v - (g + k) * a - b) / (1 + g * (g + k));
      const band = g * h + a;
      a = g * h + band;
      const low = g * band + b;
      b = g * band + low;
      return band * k * amp;
    });
  }

  /** One pure tone, sliding if need be. */
  tone(t: number, len: number, freq: Curve, amp: number, env: (u: number) => number): this {
    let ph = 0;
    let by = 0;
    return this.each(t, len, env, (u, i) => {
      if (i % HOLD === 0) by = (TURN * at(freq, u)) / RATE;
      ph += by;
      return SINE[(ph | 0) & (TURN - 1)] * amp;
    });
  }

  /** Something hard that rings: each part of it as [how high, how loud, how many seconds it lasts]. */
  ring(t: number, amp: number, parts: [number, number, number][]): this {
    for (const [f, a, s] of parts) this.tone(t, s * 3, f * (0.995 + this.roll() * 0.01), a * amp, (u) => (u ? Math.exp(-4.8 * u) : 0));
    return this;
  }

  /** A throat: a rough buzz, through the shapes a mouth makes, as [how high, how narrow, how loud]. */
  throat(t: number, len: number, pitch: Curve, rough: number, amp: number, shapes: [Curve, number, number][], env: (u: number) => number): this {
    let ph = 0;
    let jit = 1;
    let by = 0;
    const st = shapes.map(([, q, a]) => ({ a: 0, b: 0, g: 0, k: 1 / q, loud: a / q }));
    return this.each(t, len, env, (u, i) => {
      if (i % HOLD === 0) {
        by = at(pitch, u) / RATE;
        shapes.forEach(([f], k) => (st[k].g = Math.tan((Math.PI * at(f, u)) / RATE)));
      }
      ph += by * jit;
      if (ph >= 1) {
        ph -= 1;
        jit = 1 + (this.roll() - 0.5) * rough;
      }
      const src = (1 - 2 * ph) * (1 - rough * 0.5) + (this.roll() * 2 - 1) * rough * (1 - ph);
      let out = 0;
      for (const s of st) {
        const h = (src - (s.g + s.k) * s.a - s.b) / (1 + s.g * (s.g + s.k));
        const band = s.g * h + s.a;
        s.a = s.g * h + band;
        const low = s.g * band + s.b;
        s.b = s.g * band + low;
        out += band * s.loud;
      }
      return out * amp;
    });
  }

  /** Something small breaking up under a weight: many tiny grains, close together. */
  grains(t: number, len: number, n: number, lo: number, hi: number, amp: number): this {
    for (let k = 0; k < n; k++) {
      const u = (k + this.roll()) / n;
      this.hiss(t + u * len, 0.008 + this.roll() * 0.016, lo + (hi - lo) * this.roll(), 1.6, amp * (0.35 + this.roll() * 0.65) * (1 - 0.5 * u), struck(0.12, 4));
    }
    return this;
  }

  /** The place it is in, for something heard a long way off or made to last. */
  echo(seconds: number, wet: number, dull = 0.5): this {
    const src = this.d.slice();
    [0.0297, 0.0371, 0.0411, 0.0437].forEach((s) => {
      const n = Math.floor(s * RATE);
      const line = new Float32Array(n);
      const back = 10 ** ((-3 * s) / seconds);
      let low = 0;
      for (let i = 0; i < src.length; i++) {
        const out = line[i % n];
        low += (out - low) * (1 - dull);
        line[i % n] = src[i] + low * back;
        this.d[i] += out * wet * 0.4;
      }
    });
    return this;
  }

  /** Take the top off it. */
  dull(freq: number): this {
    const k = 1 - Math.exp((-2 * Math.PI * freq) / RATE);
    let y = 0;
    for (let i = 0; i < this.d.length; i++) this.d[i] = y += (this.d[i] - y) * k;
    return this;
  }
}

interface Voice {
  /** How long it is, in seconds. */
  len: number;
  /** How loud at its loudest, 0 to 1. */
  peak: number;
  /** Heard once in a long while, if ever: made when it is wanted, and not before. */
  rare?: true;
  /** How many different ones to make of it. */
  n?: number;
  make: (p: Pad, k: number) => void;
}

const pluck = (p: Pad, t: number, f: number, amp = 1, s = 0.5): void => void p.ring(t, amp, [[f, 1, s], [f * 2, 0.35, s * 0.6], [f * 3.01, 0.12, s * 0.35]]);
const tune = (notes: [number, number][], s = 0.5) => (p: Pad): void => notes.forEach(([t, f]) => pluck(p, t, f, 1, s));
const step = (len: number, peak: number, make: Voice['make']): Voice => ({ len, peak, n: 4, make });
const howl = (p: Pad, t: number, len: number, high: number): void => {
  const f = (u: number): number => high * via(0.62, 0.94, 1.04, 1.02, 0.99, 0.97, 0.9, 0.66)(u) * (1 + 0.006 * Math.sin(u * len * 31));
  const env = swell(0.16, 0.34);
  p.tone(t, len, f, 1, env).tone(t, len, (u) => f(u) * 2, 0.34, env).tone(t, len, (u) => f(u) * 3, 0.13, env).tone(t, len, (u) => f(u) * 4, 0.05, env).hiss(t, len, (u) => f(u) * 2, 3, 0.12, env);
};
const blow = (p: Pad, t: number, amp: number): void => void p.ring(t, amp, [[1130, 1, 0.34], [2790, 0.6, 0.26], [4310, 0.3, 0.16], [5840, 0.16, 0.08]]).hiss(t, 0.02, 3200, 0.8, amp, struck(0.05, 6));

/** The sounds, by name. One with a dot in its name is a kind of the one before the dot, which stands in for any kind there is not. */
export const VOICES: Record<string, Voice> = {
  // ---- What the game says to the player
  take: { len: 0.24, peak: 0.24, n: 2, make: (p) => p.hiss(0, 0.12, via(900, 1900), 0.9, 1, swell(0.2, 0.7)).ring(0.07, 0.8, [[392, 1, 0.05], [784, 0.4, 0.03]]) },
  coin: { len: 0.5, peak: 0.2, n: 2, make: (p, k) => [0, 0.055, 0.13].slice(0, 2 + k).forEach((t) => p.ring(t, 1, [[2637 + p.roll() * 500, 1, 0.1], [4100 + p.roll() * 700, 0.6, 0.07], [6200, 0.3, 0.04]])) },
  score: { len: 1.5, peak: 0.2, make: tune([[0, 523], [0.09, 659], [0.18, 784], [0.27, 1047]], 0.36) },
  quest: { len: 1.9, peak: 0.24, make: tune([[0, 392], [0.13, 523], [0.27, 659]], 0.5) },
  level: { len: 2.4, peak: 0.26, make: tune([[0, 262], [0, 523], [0.11, 659], [0.22, 784], [0.33, 1047], [0.44, 1319]], 0.6) },
  win: { rare: true, len: 3.4, peak: 0.28, make: tune([[0, 262], [0, 523], [0.22, 659], [0.44, 784], [0.7, 1047], [0.7, 523], [0.7, 392]], 0.9) },
  death: { rare: true, len: 3.6, peak: 0.3, make: tune([[0, 392], [0.32, 370], [0.64, 349], [0.98, 330], [1.5, 262], [1.5, 131]], 0.8) },

  // ---- Feet
  'step.snow': step(0.2, 0.36, (p) => p.grains(0, 0.075, 9, 900, 3000, 1).grains(0.085, 0.06, 7, 1300, 3800, 0.55).hiss(0, 0.09, 260, 0.8, 0.9, struck(0.1, 5))),
  'step.slush': step(0.24, 0.32, (p) => p.hiss(0, 0.13, via(500, 1100, 700), 1.1, 1, swell(0.15, 0.7)).tone(0.07, 0.05, via(320, 760), 0.24, swell(0.2, 0.5)).grains(0.05, 0.1, 5, 700, 1800, 0.5)),
  'step.ice': step(0.22, 0.26, (p) => p.ring(0, 0.6, [[1740, 1, 0.025], [2930, 0.6, 0.02], [420, 0.7, 0.035]]).hiss(0.03, 0.1, via(3200, 4300), 1.2, 0.3, swell(0.3, 0.6))),
  'step.boards': step(0.24, 0.34, (p) => p.ring(0, 1, [[128 + p.roll() * 30, 0.7, 0.05], [316 + p.roll() * 40, 1, 0.04], [610, 0.5, 0.025]]).hiss(0, 0.03, 1300, 0.8, 0.8, struck(0.05, 5))),
  'step.stone': step(0.2, 0.3, (p) => p.hiss(0, 0.035, 1900, 0.9, 1, struck(0.05, 5)).ring(0, 0.5, [[310 + p.roll() * 50, 1, 0.03], [980, 0.4, 0.015]]).grains(0.03, 0.06, 4, 2000, 4000, 0.25)),
  'step.earth': step(0.18, 0.28, (p) => p.hiss(0, 0.08, 220, 0.8, 1, struck(0.08, 5)).grains(0.01, 0.06, 6, 500, 1500, 0.5)),
  'step.water': step(0.42, 0.34, (p) => { p.hiss(0, 0.3, via(1500, 800, 600), 0.8, 1, struck(0.05, 4)); for (let k = 0; k < 4; k++) p.tone(0.05 + p.roll() * 0.2, 0.05, via(500 + p.roll() * 300, 1100), 0.25, swell(0.2, 0.6)); }),
  'step.hoof': step(0.16, 0.34, (p) => p.hiss(0, 0.07, 190, 0.9, 1, struck(0.06, 5)).ring(0, 0.4, [[420 + p.roll() * 80, 1, 0.02]]).grains(0.02, 0.06, 5, 900, 2600, 0.5)),

  // ---- A fight
  swing: { len: 0.26, peak: 0.2, n: 3, make: (p) => p.hiss(0, 0.24, via(420, 1500, 700), 1.8, 1, swell(0.45, 0.5)) },
  heft: { len: 0.34, peak: 0.26, n: 2, make: (p) => p.hiss(0, 0.3, via(300, 520, 760), 1.6, 1, swell(0.6, 0.35)).grains(0, 0.12, 4, 700, 1500, 0.3) },
  hit: { len: 0.26, peak: 0.5, n: 3, make: (p) => p.tone(0, 0.16, via(210, 84, 62), 0.7, struck(0.03, 4)).hiss(0, 0.08, 800, 0.8, 2.4, struck(0.04, 5)) },
  'hit.hide': { len: 0.28, peak: 0.5, n: 3, make: (p) => p.tone(0, 0.18, via(190, 78, 58), 0.7, struck(0.03, 4)).hiss(0, 0.1, 520, 0.8, 2.6, struck(0.05, 5)) },
  'hit.cloth': { len: 0.34, peak: 0.5, n: 3, make: (p) => p.tone(0, 0.15, via(230, 96, 70), 0.7, struck(0.03, 4)).hiss(0, 0.07, 1000, 0.8, 2.2, struck(0.04, 5)).ring(0.005, 0.16, [[1870 + p.roll() * 200, 1, 0.05], [3020, 0.6, 0.04]]) },
  'hit.bone': { len: 0.32, peak: 0.5, n: 3, make: (p) => p.ring(0, 0.8, [[640 + p.roll() * 90, 1, 0.03], [1220, 0.7, 0.025], [1930, 0.4, 0.02]]).tone(0, 0.12, via(170, 80), 0.7, struck(0.03, 4)).grains(0.03, 0.14, 7, 1800, 4200, 0.5) },
  fall: { len: 0.7, peak: 0.42, n: 2, make: (p) => p.tone(0.05, 0.22, via(120, 58), 0.7, struck(0.05, 4)).hiss(0.04, 0.3, 440, 0.8, 2, struck(0.06, 4)).grains(0.06, 0.42, 22, 700, 2400, 0.7) },
  hurt: { len: 0.36, peak: 0.55, n: 2, make: (p) => p.tone(0, 0.2, via(170, 70, 54), 0.7, struck(0.02, 4)).hiss(0, 0.1, 600, 0.8, 2.4, struck(0.04, 5)).hiss(0.08, 0.22, via(900, 520), 1.6, 0.8, swell(0.2, 0.7)) },
  block: { len: 0.4, peak: 0.5, n: 3, make: (p) => p.ring(0, 1, [[172 + p.roll() * 16, 0.7, 0.07], [331, 1, 0.05], [560, 0.8, 0.035], [1240, 0.35, 0.02]]).hiss(0, 0.03, 1700, 0.8, 1.4, struck(0.04, 5)) },
  parry: { len: 1.3, peak: 0.44, n: 2, make: (p) => p.ring(0, 1, [[1246, 1, 0.24], [2093, 0.8, 0.2], [3320, 0.45, 0.13], [4430, 0.25, 0.08]]).hiss(0, 0.025, 2600, 0.8, 1.2, struck(0.03, 5)).hiss(0.03, 0.16, via(2400, 3600), 3, 0.25, swell(0.2, 0.7)) },
  loose: { len: 0.34, peak: 0.36, n: 2, make: (p) => p.ring(0, 1, [[196, 0.7, 0.05], [392, 1, 0.04], [598, 0.6, 0.03]]).hiss(0.01, 0.26, via(2200, 1300), 2.2, 0.5, swell(0.1, 0.8)) },
  draw: { len: 0.6, peak: 0.22, n: 2, make: (p) => p.throat(0, 0.55, via(34, 52, 88), 0.4, 1, [[430, 5, 1], [1050, 6, 0.6]], swell(0.2, 0.2)) },
  gather: { len: 0.7, peak: 0.24, make: (p) => p.hiss(0, 0.65, via(900, 1500, 3400), 4, 1, swell(0.7, 0.12)).hiss(0, 0.65, via(300, 700), 2, 0.6, swell(0.7, 0.12)) },
  growl: { len: 1.5, peak: 0.34, n: 3, make: (p, k) => p.throat(0, 1.4, via(46, 54 + k * 3, 50, 42), 0.55, 1, [[290, 2.5, 1], [640, 3, 0.9], [1150, 3, 0.3]], (u) => swell(0.2, 0.4)(u) * (0.72 + 0.28 * Math.sin(u * (38 + k * 7)))) },
  snarl: { len: 0.55, peak: 0.42, n: 2, make: (p) => p.throat(0, 0.48, via(64, 92, 120), 0.7, 1, [[via(420, 700), 2.5, 1], [via(1100, 1700), 3, 0.8], [2600, 3, 0.25]], swell(0.55, 0.2)) },

  // ---- Animals
  raven: { len: 0.95, peak: 0.34, n: 3, make: (p, k) => { for (let i = 0; i < 2 + (k & 1); i++) p.throat(i * 0.29, 0.21, via(176, 190, 150), 0.62, 1, [[via(1050, 1320, 1100), 3, 1], [2250, 4, 0.5], [620, 3, 0.35]], swell(0.12, 0.4)); } },
  'raven.far': { len: 2, peak: 0.24, n: 2, make: (p, k) => { for (let i = 0; i < 3 + k; i++) p.throat(i * 0.33, 0.2, via(180, 188, 156), 0.6, 1, [[1180, 3, 1], [660, 3, 0.4]], swell(0.12, 0.4)); p.echo(0.9, 0.5, 0.6).dull(1500); } },
  wings: { len: 0.75, peak: 0.34, n: 2, make: (p) => { for (let i = 0; i < 7; i++) p.hiss(i * (0.07 + i * 0.005), 0.075, via(420, 900), 1.2, 1 - i * 0.11, swell(0.35, 0.5)); } },
  fox: { len: 1.9, peak: 0.26, n: 2, make: (p, k) => { for (let i = 0; i < 3 + k; i++) p.throat(i * 0.36, 0.13, via(560, 700, 420), 0.42, 1, [[via(900, 1300, 800), 2.5, 1], [2300, 3, 0.35]], struck(0.14, 3)); p.echo(0.8, 0.3, 0.5); } },
  snort: { len: 0.45, peak: 0.36, n: 2, make: (p) => p.hiss(0, 0.32, via(1500, 900, 600), 1, 1, struck(0.07, 4)).throat(0, 0.12, 95, 0.7, 0.4, [[520, 2, 1]], struck(0.1, 3)) },
  sheep: { len: 1, peak: 0.24, n: 3, make: (p, k) => p.throat(0, 0.72 + k * 0.1, via(212 + k * 26, 236 + k * 26, 200 + k * 26), 0.2, 1, [[720, 3, 1], [1480, 4, 0.6], [2700, 4, 0.2]], (u) => swell(0.08, 0.3)(u) * (0.66 + 0.34 * Math.sin(u * 48))) },
  howl: { len: 5.2, peak: 0.34, n: 2, make: (p, k) => (howl(p, 0, 3.6 + k * 0.5, 452 + k * 46), void p.echo(1.7, 0.5, 0.55)) },
  'howl.far': { len: 5.6, peak: 0.3, n: 3, make: (p, k) => (howl(p, 0, 3.4 + k * 0.4, 430 + k * 38), void p.echo(2.4, 0.9, 0.7).dull(900)) },

  // ---- Things
  door: { len: 0.85, peak: 0.3, n: 2, make: (p) => p.ring(0, 0.5, [[640, 1, 0.02], [1500, 0.5, 0.012]]).throat(0.06, 0.42, via(38, 64, 50), 0.35, 0.55, [[380, 6, 1], [830, 7, 0.7], [1420, 7, 0.3]], swell(0.3, 0.3)).ring(0.52, 0.8, [[96, 0.8, 0.07], [187, 0.8, 0.05], [420, 0.7, 0.03], [760, 0.3, 0.015]]) },
  gate: { rare: true, len: 3.2, peak: 0.42, make: (p) => p.throat(0, 1.7, via(18, 30, 24, 34), 0.45, 0.9, [[210, 6, 1], [470, 7, 0.8], [960, 7, 0.4]], swell(0.2, 0.2)).ring(1.75, 1.3, [[58, 0.8, 0.26], [117, 0.8, 0.2], [233, 0.8, 0.12], [410, 0.7, 0.08], [720, 0.35, 0.04]]).echo(1.6, 0.6, 0.5) },
  kindle: { len: 1.2, peak: 0.3, make: (p) => { p.hiss(0, 0.05, 4200, 1.2, 1, struck(0.05, 5)).hiss(0.2, 0.05, 4600, 1.2, 1, struck(0.05, 5)).hiss(0.3, 0.85, via(300, 620, 420), 0.9, 0.7, swell(0.35, 0.5)); p.grains(0.4, 0.7, 14, 1200, 4000, 0.7); } },
  break: { len: 0.7, peak: 0.5, n: 2, make: (p) => p.ring(0, 1, [[210, 1, 0.05], [430, 0.7, 0.04], [910, 0.5, 0.02]]).hiss(0, 0.05, 1600, 0.8, 1.2, struck(0.03, 5)).grains(0.04, 0.4, 16, 700, 2800, 0.7) },
  'break.ice': { len: 1.1, peak: 0.44, n: 2, make: (p) => { p.hiss(0, 0.06, 2300, 0.8, 1, struck(0.03, 5)).tone(0, 0.2, via(150, 70), 0.7, struck(0.03, 4)); for (let k = 0; k < 9; k++) p.ring(0.02 + p.roll() * 0.45, 0.35, [[1500 + p.roll() * 2600, 1, 0.04]]); p.tone(0.05, 0.7, via(900, 260), 0.18, struck(0.02, 4)); } },
  part: { rare: true, len: 1.5, peak: 0.34, make: (p) => p.hiss(0, 1.3, via(380, 1300, 900, 500), 1, 1, swell(0.25, 0.6)).grains(0.1, 0.9, 30, 1800, 4800, 0.22) },
  snowfall: { rare: true, len: 6, peak: 0.5, make: (p) => p.hiss(0, 5.8, via(260, 640, 520, 400, 300, 240), 0.6, 1, swell(0.18, 0.75)).hiss(0, 5, via(900, 2200, 1500, 900), 0.8, 0.45, swell(0.2, 0.75)).tone(0.7, 1.2, via(70, 44), 0.5, struck(0.1, 4)) },
  bell: { rare: true, len: 9, peak: 0.46, make: (p) => void p.ring(0, 1, [[73.4, 1, 3.4], [146.8, 0.9, 3], [174.6, 0.5, 2.2], [220, 0.4, 1.8], [293.7, 0.7, 1.9], [440, 0.5, 1.4], [587, 0.34, 0.9], [881, 0.2, 0.5]]).hiss(0, 0.04, 700, 0.8, 0.5, struck(0.05, 5)).echo(4, 0.35, 0.6) },
  'bell.low': { rare: true, len: 5, peak: 0.4, make: (p) => void p.ring(0, 1, [[65.4, 1, 1.7], [130.8, 0.9, 1.4], [155.6, 0.45, 1], [261.6, 0.6, 0.9], [392, 0.45, 0.7], [523, 0.25, 0.4]]).echo(2.4, 0.3, 0.6) },
  drip: { len: 0.16, peak: 0.3, n: 4, make: (p, k) => p.tone(0, 0.07, via(820 + k * 170, 1500 + k * 210), 1, struck(0.06, 4)).hiss(0, 0.012, 3000, 1, 0.4, struck(0.1, 5)) },
  settle: { len: 1.8, peak: 0.34, n: 2, make: (p) => (p.hiss(0, 0.7, via(150, 90), 1, 1, struck(0.1, 4)), p.grains(0.05, 0.9, 6, 500, 1700, 0.45), void p.echo(1.4, 0.6, 0.6)) },
  anvil: { len: 3, peak: 0.26, n: 3, make: (p, k) => { for (let i = 0; i < 2 + k; i++) blow(p, i * 0.56, 1), blow(p, i * 0.56 + 0.19, 0.24); } },
  axe: { len: 0.9, peak: 0.36, n: 3, make: (p) => (p.ring(0, 1, [[360 + p.roll() * 60, 1, 0.035], [790, 0.7, 0.025], [1480, 0.3, 0.012]]).hiss(0, 0.025, 1500, 0.8, 0.9, struck(0.04, 5)), p.ring(0.31, 0.12, [[380, 1, 0.04], [800, 0.5, 0.03]]), void p.dull(3600)) },
  chisel: { len: 0.5, peak: 0.22, n: 3, make: (p, k) => { for (let i = 0; i <= k; i++) p.ring(i * 0.17, 1, [[2310 + p.roll() * 200, 1, 0.03], [3900, 0.5, 0.02], [620, 0.5, 0.015]]).hiss(i * 0.17, 0.02, 3000, 0.9, 0.7, struck(0.04, 5)); } },
  whisper: { len: 0.66, peak: 0.2, n: 3, make: (p, k) => p.hiss(0, 0.1, 1900, 2.5, 0.3, swell(0.3, 0.5)).hiss(0.07, 0.22, via(4600, 5400 + k * 200), 2.2, 1, swell(0.3, 0.4)).hiss(0.31, 0.03, 2100, 1.2, 1, struck(0.05, 5)).hiss(0.33, 0.2, 760, 3, 0.5, struck(0.1, 4)).hiss(0.33, 0.2, 1260, 4, 0.4, struck(0.1, 4)) },

  // ---- Magic: each sounds like what it does
  cast: { len: 0.9, peak: 0.34, make: (p) => p.hiss(0, 0.7, via(400, 1300, 800), 2, 1, swell(0.25, 0.6)) },
  'cast.flame': { len: 1, peak: 0.36, make: (p) => (p.hiss(0, 0.8, via(260, 900, 420), 0.9, 1, struck(0.14, 3.4)), void p.grains(0.08, 0.6, 18, 1200, 3800, 0.55)) },
  'cast.frost': { len: 1.1, peak: 0.34, make: (p) => { p.hiss(0, 0.6, via(1600, 3800, 2600), 2, 1, struck(0.15, 3.4)); for (let k = 0; k < 10; k++) p.ring(0.08 + p.roll() * 0.5, 0.3, [[2200 + p.roll() * 2800, 1, 0.05]]); } },
  'cast.heal': { len: 2.4, peak: 0.2, make: (p) => { for (const [t, f] of [[0, 293.7], [0.24, 440], [0.5, 587.3]]) p.tone(t, 1.7, f, 1, swell(0.2, 0.7)).tone(t, 1.6, f * 2, 0.2, swell(0.25, 0.7)); } },
  'cast.light': { len: 2, peak: 0.24, make: (p) => void p.ring(0, 1, [[880, 1, 0.5], [1320, 0.6, 0.42], [1760, 0.4, 0.34], [2640, 0.2, 0.22]]).tone(0, 1.2, 440, 0.4, swell(0.4, 0.5)) },
  'cast.ward': { len: 1.7, peak: 0.24, make: (p) => p.tone(0, 1.5, 146.8, 0.7, swell(0.12, 0.7)).tone(0, 1.5, 220.6, 0.7, swell(0.16, 0.7)).tone(0, 1.4, 330, 0.6, swell(0.2, 0.7)).tone(0, 1.3, 441, 0.3, swell(0.25, 0.7)).hiss(0, 0.5, via(500, 1100), 3, 0.6, swell(0.4, 0.5)) },
  word: { len: 2.8, peak: 0.4, make: (p) => { for (const [f, a] of [[110, 1], [164.8, 0.6], [220, 0.5]]) p.throat(0, 1.7, f, 0.05, a, [[480, 4, 1], [820, 5, 0.6], [2300, 6, 0.12]], swell(0.2, 0.55)); p.echo(1.8, 0.5, 0.5); } },
  // VETH: the air is hit, and goes.
  'word.push': { len: 1.7, peak: 0.5, make: (p) => (p.tone(0, 0.55, via(190, 66, 46, 40), 1, struck(0.02, 3.4)).tone(0, 0.3, via(380, 130), 0.45, struck(0.02, 4)).hiss(0, 0.9, via(300, 1500, 900, 400), 0.8, 1.1, struck(0.09, 3.6)), void p.echo(0.9, 0.3, 0.6)) },
  // ISKA: everything goes up into something thin and hard, and stops. There is nothing after it.
  'word.freeze': { len: 0.95, peak: 0.36, make: (p) => { p.hiss(0, 0.5, via(700, 2400, 5200), 3, 1, (u) => u ** 0.6 * (u > 0.97 ? (1 - u) / 0.03 : 1)); [1568, 2093, 2637, 3520].forEach((f, k) => p.tone(0.04 * k, 0.5 - 0.04 * k, f, 0.22, (u) => u * (u > 0.96 ? (1 - u) / 0.04 : 1))); p.ring(0.52, 0.5, [[3100, 1, 0.03]]).ring(0.68, 0.22, [[3900, 1, 0.025]]); } },
  // SOL: noon.
  'word.smite': { len: 3.4, peak: 0.38, make: (p) => { for (let k = 1; k <= 11; k++) p.tone(0, 3.2, 146.8 * k * (1 + (p.roll() - 0.5) * 0.002), 1 / k ** 0.85, (u) => Math.min(1, u / (0.03 + 0.012 * k)) ** 1.5 * Math.exp(-u * (2.2 + k * 0.45))); p.hiss(0, 0.8, via(900, 3600, 2400), 0.9, 0.5, swell(0.25, 0.7)); } },
  // ORUN: a hum that was there already, and what shows through it.
  'word.reveal': { len: 3.2, peak: 0.3, make: (p) => { p.tone(0, 2.8, 98, 0.7, swell(0.25, 0.5)).tone(0, 2.8, 98.9, 0.6, swell(0.25, 0.5)).tone(0, 2.8, 196.5, 0.6, swell(0.3, 0.5)).tone(0, 2.6, 294, 0.5, swell(0.35, 0.5)).tone(0, 2.6, 393.2, 0.35, swell(0.4, 0.5)); for (let k = 0; k < 12; k++) p.tone(0.3 + p.roll() * 1.5, 0.7, [784, 988, 1175, 1480, 1760][Math.floor(p.roll() * 5)], 0.2, swell(0.4, 0.5)); } },
};

/** The sound of this name, or the plainer one it is a kind of. */
export const voiceNamed = (id: string): string | null => (VOICES[id] ? id : VOICES[id.split('.')[0]] ? id.split('.')[0] : null);
export const variants = (id: string): number => VOICES[id].n ?? 1;

function seedOf(id: string, k: number): number {
  let h = 17 + k * 7919;
  for (const ch of id) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return h;
}

/** One of a sound's variants, worked out: as loud as it says, and starting and ending at nothing. */
export function render(id: string, k = 0): Float32Array {
  const v = VOICES[id];
  const p = new Pad(v.len, stream(seedOf(id, k)));
  v.make(p, k);
  const { d } = p;
  let top = 0;
  for (const x of d) if (Math.abs(x) > top) top = Math.abs(x);
  const g = v.peak / (top || 1);
  const out = Math.min(d.length, Math.floor(0.02 * RATE));
  for (let i = 0; i < d.length; i++) d[i] *= g * Math.min(1, (d.length - 1 - i) / out);
  return d;
}

// ---------------------------------------------------------------------------------------------
// What goes on all the while: a few seconds of it, that can be gone round for ever

const brown = (p: Pad): void => {
  let y = 0;
  for (let i = 0; i < p.d.length; i++) p.d[i] = y = y * 0.985 + (p.roll() * 2 - 1) * 0.1;
};
const white = (p: Pad): void => {
  for (let i = 0; i < p.d.length; i++) p.d[i] = p.roll() * 2 - 1;
};

export const LOOPS: Record<string, { len: number; make: (p: Pad) => void }> = {
  brown: { len: 5, make: brown },
  white: { len: 3, make: white },
  // A low flutter, and wood letting go: mostly small, now and then not, and never evenly.
  fire: { len: 9, make: (p) => {
    p.hiss(0, 9.4, (u) => 210 + 60 * Math.sin(u * 40), 0.8, 0.3, (u) => 0.75 + 0.25 * Math.sin(u * 88) * Math.sin(u * 31));
    for (let k = 0; k < 74; k++) {
      const t = p.roll() * 8.9;
      const big = p.roll() < 0.12;
      p.hiss(t, big ? 0.03 : 0.008 + p.roll() * 0.012, 900 + p.roll() * 3000, 1.4, (big ? 1.5 : 0.7) * (0.3 + p.roll() * 0.7), struck(0.08, 5));
      if (big) p.grains(t + 0.02, 0.12, 5, 1400, 4200, 0.6);
    }
  } },
  water: { len: 7, make: (p) => {
    p.hiss(0, 7.4, (u) => 520 + 130 * Math.sin(u * 44), 0.7, 0.8, (u) => 0.8 + 0.2 * Math.sin(u * 63 + 1)).hiss(0, 7.4, 1500, 0.8, 0.35, (u) => 0.75 + 0.25 * Math.sin(u * 101));
    for (let k = 0; k < 90; k++) {
      const f = 320 + p.roll() * 700;
      p.tone(p.roll() * 6.9, 0.03 + p.roll() * 0.05, via(f, f * 1.6), 0.16 * p.roll(), swell(0.2, 0.6));
    }
  } },
  // Under snow and ice, and in no hurry.
  trickle: { len: 8, make: (p) => {
    p.hiss(0, 8.4, 900, 0.9, 0.09, () => 1);
    for (let k = 0; k < 130; k++) {
      const f = 480 + p.roll() ** 2 * 1300;
      p.tone(p.roll() * 7.9, 0.03 + p.roll() * 0.06, via(f, f * (1.3 + p.roll() * 0.5)), 0.12 + 0.5 * p.roll() ** 3, swell(0.15, 0.7));
    }
  } },
  rain: { len: 5, make: (p) => {
    p.hiss(0, 5.4, 2400, 0.6, 0.35, () => 1);
    for (let k = 0; k < 420; k++) p.hiss(p.roll() * 4.95, 0.006 + p.roll() * 0.01, 1200 + p.roll() * 3600, 1.5, 0.3 + p.roll() * 0.7, struck(0.1, 5));
  } },
};

/** A loop, worked out: the end of it runs into the beginning, and it is as loud as every other (0.1 on the whole). */
export function loop(id: string): Float32Array {
  const L = LOOPS[id];
  const over = 0.4;
  const p = new Pad(L.len + over, stream(seedOf(id, 1)));
  L.make(p);
  const n = Math.floor(L.len * RATE);
  const m = Math.floor(over * RATE);
  const out = p.d.slice(0, n);
  // What was made in the last moment is laid over the first, one going as the other comes.
  for (let i = 0; i < m; i++) out[i] = out[i] * Math.sin((i / m) * Math.PI / 2) + p.d[n + i] * Math.cos((i / m) * Math.PI / 2);
  let sum = 0;
  let mean = 0;
  for (const x of out) mean += x / n;
  for (const x of out) sum += (x - mean) ** 2;
  const g = 0.1 / Math.sqrt(sum / n || 1);
  // Nothing in it jumps out by more than this: a crackle is a crackle, and not a shot.
  for (let i = 0; i < n; i++) out[i] = 0.5 * Math.tanh((out[i] - mean) * g * 2);
  return out;
}
