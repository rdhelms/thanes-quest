// The thaw (Content.thaw): once the winter has broken, how far spring has got in each part of the
// country. It is one number for a place, and everything out there asks for it: the picture (how
// much ground shows through the snow), the weather (rain where it was snow), the cold, the animals'
// coats, the keepers, and the words a place is described in.
//
//   0  winter still: nowhere has thawed yet, or this is high ground above the snow line
//   1  thawing: the snow soft and wet, and the first ground showing through it
//   2  more ground than snow, and water running everywhere
//
// It climbs: high ground is always a stage behind the low, and that is the snow line.

import { all } from './rules';
import { cellOf, depthOf, kindAt, parseWild } from './frontier';
import { clamp, fbm, hash2 } from './noise';
import { R } from './palette';
import { PH, PW, type Scene } from './scene';
import type { Sim } from './sim';
import type { ThawDef } from './types';

/** Has the winter broken at all? */
export function thawing(sim: Sim): boolean {
  const t = sim.content.thaw;
  return !!t && all(sim, t.begins);
}

/** The tick the winter broke at. */
export const thawedSince = (sim: Sim): number => Number(sim.state.flags[sim.content.thaw!.since] ?? 0);

/** How far the thaw has got in a place: 0 not at all, 1 begun, 2 well on. */
export function thawAt(sim: Sim, id = sim.state.room): number {
  const t = sim.content.thaw;
  if (!t || !thawing(sim)) return 0;
  const home = all(sim, t.home);
  const at = parseWild(id) ?? cellOf(sim.content, id);
  // The valley waits for the thaw to reach it; the country between is already running.
  if (at && depthOf(sim.content, at[0], at[1]) <= 0) return home ? 2 : 0;
  const since = sim.state.tick - thawedSince(sim);
  const low = since >= t.climbs ? 3 : home || since >= t.runs ? 2 : 1;
  const high = !!at && t.heights.includes(kindAt(sim.content, at[0], at[1]) ?? '');
  return Math.min(2, high ? low - 1 : low);
}

/** The stage a place's picture is drawn at: none indoors, or where a place has its own picture of the thaw. */
export function thawDrawn(sim: Sim, id: string, kind: string): number {
  const t = sim.content.thaw;
  return !t || kind !== 'outdoor' || t.own.includes(id) ? 0 : thawAt(sim, id);
}

/**
 * Words written for the winter, as they are once it has broken: each sentence the thaw makes
 * untrue has another to take its place (ThawDef.turns), whoever or whatever is telling it.
 */
export function thawed(sim: Sim, text: string): string {
  const t = sim.content.thaw;
  if (!t || !thawing(sim)) return text;
  // In a place whose words were written for the thaw, only the common scenery has to be turned.
  return turned(t, thawAt(sim), text, t.told.includes(sim.state.room) ? t.plain : undefined);
}

/** A winter text as it is said at a stage of the thaw. */
export function turned(t: ThawDef, stage: number, text: string, turns = [...t.plain, ...t.turns]): string {
  if (!stage) return text;
  for (const [was, one, two] of turns) {
    const now = stage > 1 ? two ?? one : one;
    if (typeof was === 'string') {
      if (text.includes(was)) text = text.split(was).join(now);
    } else text = text.replace(was, now);
  }
  return text;
}

/**
 * Lay the thaw over a picture that was made for winter. The ground shows through the snow in
 * patches, more of it as the thaw goes on; the snow goes from whatever it had lain on; and water
 * stands on the ice, which still bears. Far hills keep their snow: they are high.
 */
export function thawScene(sc: Scene, stage: number, seed: number, horizon = 60): void {
  if (!stage) return;
  const most = stage > 1 ? 0.6 : 0.43;
  const { ramp, shade, pri } = sc;
  // Snow lying on something (a bough, a roof, a rock) goes, and what is under it shows: the
  // nearest of the thing itself, downwards first. What is snow all through stays as a grey heap.
  const under = (x: number, y: number): number => {
    const own = pri[y * PW + x];
    for (let d = 1; d < 9; d++)
      for (const [dx, dy] of [[0, d], [d, 0], [-d, 0], [0, -d]]) {
        const [u, v] = [x + dx, y + dy];
        if (u < 0 || u >= PW || v < 0 || v >= PH) continue;
        const j = v * PW + u;
        if (pri[j] === own && ramp[j] !== R.snow && ramp[j] !== R.ice) return j;
      }
    return -1;
  };
  const was = ramp.slice();
  const lit = shade.slice();
  const off: [number, number][] = [];
  for (let y = 0; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      if (!pri[i] || (ramp[i] !== R.snow && ramp[i] !== R.ice)) continue;
      if (stage < 2 && fbm(x * 0.09, y * 0.12, seed + 3, 2) > 0.55) continue;
      off.push([i, under(x, y)]);
    }
  for (const [i, j] of off)
    if (j >= 0) [ramp[i], shade[i]] = [was[j], clamp(lit[j] * (0.92 + 0.2 * hash2(i % PW, (i / PW) | 0, seed)))];
    else shade[i] *= 0.88;
  // Beyond the ground that can be walked on, the country goes on to the foot of the hills: the same
  // patches there, flatter and fewer the further off they are.
  const land = sc.far;
  const top = land ? 0 : Math.min(sc.walkTop, Math.max(horizon, sc.walkTop - 44));
  for (let y = top; y < PH; y++) {
    const back = !land && y < sc.walkTop ? (sc.walkTop - y) / (sc.walkTop - top) : 0;
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      if (pri[i]) continue;
      // Where the country itself is drawn, it is known how far off each part of it is, and how high.
      const off = land ? land[i] : 0;
      if (land && y < sc.walkTop && (!off || off > 127)) continue;
      const far = off ? Math.min(1, off / 110) : back;
      const flat = 1 + 1.6 * far;
      const cover = most - 0.2 * far * far;
      const m = fbm(x * 0.21, y * 0.4, seed + 7, 3);
      if (ramp[i] === R.ice) {
        // Water on the ice, in long shallow pools.
        if (fbm(x * 0.035, y * 0.16, seed + 23, 3) < 0.4 + 0.04 * stage) [ramp[i], shade[i]] = [R.water, clamp(0.68 + 0.3 * m)];
        else shade[i] *= 0.9;
        continue;
      }
      if (ramp[i] !== R.snow) continue;
      const d = fbm(x * 0.03, y * 0.085 * flat, seed, 4);
      if (d >= cover) {
        // What is left has gone soft and a little grey.
        shade[i] *= d < cover + 0.03 ? 0.72 : 0.95;
        continue;
      }
      // Whatever shadow already lay on the snow lies on the ground as well.
      const l = clamp(shade[i] / 0.86, 0.5, 1);
      const grass = fbm(x * 0.05, y * 0.13 * flat, seed + 11, 2);
      const pool = fbm(x * 0.05, y * 0.15, seed + 19, 2);
      if (d > cover - 0.012) shade[i] = (0.5 + 0.16 * m) * l;
      else if (pool < 0.23 && !far) [ramp[i], shade[i]] = [R.water, 0.62 + 0.3 * m];
      else if (stage > 1 && grass > 0.66) [ramp[i], shade[i]] = [R.green, (0.5 + 0.4 * m) * l];
      else if (grass > (stage > 1 ? 0.36 : 0.46)) [ramp[i], shade[i]] = [R.thatch, (0.2 + 0.32 * m) * l];
      else [ramp[i], shade[i]] = [R.earth, (0.3 + 0.42 * m) * l];
    }
  }
}
