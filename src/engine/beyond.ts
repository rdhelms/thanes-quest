// What lies over and under the picture. The picture is wider than it is tall; a phone held upright
// is the other way about, and shows the same place with more of its sky (or its roof) above and, if
// there is still height to spare, the ground running on toward the eye below, as far as it can be
// walked on (see `deep` in scene.ts).

import { Near, NearFbm, bayer4, clamp, fbm, hash2, vnoise } from './noise';
import { R, blendThreshold, sceneColour } from './palette';
import { PH, PW, type Scene } from './scene';
import type { SceneDef } from './types';

export interface Beyond {
  top: Uint8Array;
  /** What is left to draw of that. */
  sky?: Generator<void>;
  foot: Uint8Array;
  /** How many rows of the ground have been drawn so far. */
  rows: number;
  /** The rows over it again, as they look lost in some fog or storm. */
  lost?: { in: string; top: Uint8Array; done: boolean };
}

/** The scene's own pixel, blended as the picture blends it, its brightness times `dim`. */
function pixel(sc: Scene, i: number, x: number, y: number, dim = 1): number {
  if (sc.mix[i] > blendThreshold(x, y)) return sceneColour(sc.ramp2[i], sc.shade2[i] * dim, x, y);
  return sceneColour(sc.ramp[i], sc.shade[i] * dim, x, y);
}

/** How a log is lit from top to foot, one of the wall's and the great one that lies along the top of it. */
const LOG = [0.6, 0.54, 0.46, 0.38, 0.3, 0.16];
const BEAM = [0.2, 0.34, 0.46, 0.54, 0.6, 0.62, 0.6, 0.54, 0.44, 0.3, 0.14];

/** Rows folded back and forth over the first `n` of the picture, so that they run on from it without a seam. */
const fold = (d: number, n: number): number => (Math.floor(d / n) & 1 ? n - 1 - (d % n) : d % n);

/** All of `out` over the picture, a few rows at a time: the sky going on up, or a roof lost in its own dark. */
export function* above(sc: Scene, def: SceneDef, out: Uint8Array, grey: boolean): Generator<void> {
  const rows = out.length / PW;
  const outdoors = def.kind === 'outdoor';
  const hz = def.horizon ?? 70;
  const white = def.layers.some((l) => l.t === 'whiteout');
  // Whatever stands right up through the top of the picture: how far in from its nearer side each column of it is.
  const inside = new Int16Array(PW);
  // (The walls at the ends of a room, that are seen going away, go on up as the one between them does.)
  const ends = def.props.filter((p) => p.t === 'endwall');
  for (let x = 0; x < PW; x++) {
    if (!sc.pri[x] || ends.some((p) => (x - p.x) * p.lit! >= 0 && (x - p.x) * p.lit! <= p.w!)) continue;
    let k = 0;
    while (k < 60 && x - k >= 0 && x + k < PW && sc.pri[x - k] && sc.pri[x + k]) k++;
    inside[x] = k;
  }
  // How bright a white sky is along the top of the picture, to go on from; and what the wall indoors is made of.
  let [sum, n] = [0, 0];
  for (let x = 0; x < PW; x++) if (!sc.pri[x]) (sum += sc.shade[x]), n++;
  const pale = n ? sum / n : 0.5;
  const stone = def.layers.some((l) => l.t === 'stonewall' || (l.t === 'interior' && l.wall === 'stone'));
  const [cloud, haze, bough] = [new NearFbm(11, 4), new NearFbm(23, 2), new Near(3)];
  const row = new Float64Array(PW);
  for (let r = 0; r < rows; r++) {
    if (r % 8 === 7) yield;
    const y = r - rows;
    const d = -1 - y;
    // The same sky, deeper the higher it goes, with the same clouds drifting in it.
    const t = y / hz;
    const deep = clamp(0.1 + t * 0.07);
    if (outdoors) white ? haze.along(row, 3.1, 0.02, y * 0.05 + 40) : cloud.along(row, 7.3, 0.015, y * 0.08 + 1.7);
    for (let x = 0; x < PW; x++) {
      const i = r * PW + x;
      const by = y & 3;
      if (outdoors) {
        // A crag comes to a point, and so in the end does a bough.
        if (inside[x] && d < inside[x] * (sc.ramp[x] === R.wood ? 5 : 2.6) + 6 * bough.at(x * 0.3, 1) - 2) {
          out[i] = pixel(sc, fold(d, 14) * PW + x, x, by);
          continue;
        }
        if (white) {
          out[i] = sceneColour(R.snow, pale + (row[x] - 0.5) * 0.08 + 0.02 * t, x, by);
          continue;
        }
        const cl = row[x] - (0.6 - 0.07 * t);
        if (cl > 0) out[i] = sceneColour(R.snow, 0.7 + clamp(cl * 3.4, 0, 0.3), x, by);
        else out[i] = grey ? sceneColour(R.snow, 0.5 + 0.32 * (deep + clamp(cl + 0.05, 0, 0.05) * 2.4), x, by) : sceneColour(R.sky, deep + clamp(cl + 0.05, 0, 0.05) * 2.4, x, by);
        continue;
      }
      // Under a roof: a tie beam along the top of the wall, and the wall going on up into the dark.
      const lit = clamp((sc.light ? sc.light[4 * PW + x] : 0.8) * 1.1);
      const near = clamp(1 - d / 74);
      if (inside[x]) {
        // A chimney, or a post, goes on up.
        out[i] = pixel(sc, fold(d, 16) * PW + x, x, by, near * near * 0.95);
        continue;
      }
      let k: number;
      if (d < 11) k = BEAM[d] + (vnoise(x * 0.07, d * 0.9, 81) - 0.5) * 0.2;
      else if (stone) {
        const [bx, row] = [x + (Math.floor(d / 13) & 1 ? 13 : 0), Math.floor(d / 13)];
        k = bx % 26 === 0 || d % 13 === 0 ? 0.12 : 0.5 + 0.2 * (hash2(Math.floor(bx / 26), row, 5) - 0.5) + (fbm(x * 0.13, d * 0.13, 8, 3) - 0.5) * 0.22;
      } else k = LOG[5 - (d % 6)] + (vnoise(x * 0.4, Math.floor(d / 6) * 5.3, 71) - 0.5) * 0.14;
      // The beam keeps the light off whatever is just above it, and further up there is none.
      out[i] = sceneColour(stone ? R.stone : R.wood, clamp(k * (0.3 + 0.7 * lit) * (d < 11 ? 1 : near * near * (d < 15 ? 0.45 : 0.75))), x, by);
    }
  }
}

/** The rows from `from` up to `to` under the picture: the ground at its foot, running on. */
export function below(sc: Scene, def: SceneDef, out: Uint8Array, from: number, to: number): void {
  const last = (PH - 1) * PW;
  const indoors = def.kind === 'indoor';
  const floor = def.layers.find((l) => l.t === 'interior' || l.t === 'flagstones')?.floor;
  const fl = typeof floor === 'number' ? floor : 96;
  const [rise, drifts, clods] = [new NearFbm(31, 3), new Near(77), new NearFbm(9, 3)];
  const [snows, earths] = [new Float64Array(PW), new Float64Array(PW)];
  for (let y = from; y < to; y++) {
    const Y = PH + y;
    const drift = sc.drift(Y);
    rise.along(snows, 0, 0.013, Y * 0.05);
    clods.along(earths, 0, 0.16, Y * 0.32);
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      // (Past the walls of a room there is nothing, however far down.)
      if (indoors && sc.pri[last + x] === 255) {
        out[i] = pixel(sc, last + x, x, Y);
        continue;
      }
      // The skirts of a tree cut off by the foot of the picture, down to where it stands.
      if (sc.pri[last + x] > Y && y < 8) {
        out[i] = pixel(sc, last + x, x, Y);
        continue;
      }
      const lit = Math.min(1.3, sc.light ? sc.light[last + x] : 1);
      const gx = sc.under(x, Y, drift);
      const ramp = sc.ramp[last + gx];
      if (indoors && (ramp === R.wood || ramp === R.stone)) {
        // The same boards or flags as the floor's, wider as they come nearer.
        const t = (Y - fl) / (PH - fl);
        const wood = ramp === R.wood;
        const u = Math.pow(t, wood ? 0.75 : 0.72) * (wood ? 7 : 6);
        const row = Math.floor(u);
        const fu = u - row;
        const w = wood ? 70 : 38;
        const X = (x - 160) / (0.5 + 0.5 * t) + 1000 + hash2(row, 0, wood ? 72 : 9) * 60;
        const lx = X / w - Math.floor(X / w);
        let s = (wood ? 0.42 : 0.5) + 0.14 * (hash2(Math.floor(X / w), row, 73) - 0.5) + (vnoise(x * 0.6, Y * 0.25 + row * 9, 74) - 0.5) * 0.12;
        if (fu < 0.08 / (0.4 + t) || lx < 0.02) s = 0.14;
        out[i] = sceneColour(ramp, clamp(s * lit), x, Y);
      } else if (ramp === R.snow) {
        let s = 0.85 + 0.12 * snows[x];
        const d = drifts.at(x * 0.022 + Y * 0.012, Y * 0.12);
        if (d > 0.6) s -= (d - 0.6) * 0.8;
        if (hash2(x, Y, 5) > 0.993) s = 1;
        out[i] = sceneColour(R.snow, clamp(s * lit), x, Y);
      } else {
        // Trodden earth, and whatever else lies there: broken up as the path in the picture is.
        const m = earths[x];
        const base = sc.shade[last + gx];
        out[i] = ramp === R.earth && !indoors ? (m > 0.64 ? sceneColour(R.snow, (0.64 + 0.24 * m) * lit, x, Y) : sceneColour(R.earth, (0.34 + 0.55 * m) * lit, x, Y)) : sceneColour(ramp, clamp(base * (0.8 + 0.4 * m) * (0.96 + 0.08 * bayer4(x, Y))), x, Y);
      }
    }
  }
}
