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
//
// Once the story is over the year goes on turning (Content.year), and the same number says how far
// round it has got: 3 is summer and 4 is autumn, everywhere; then it is 0 again, and snows, in the
// valley too; and the spring after that climbs as the first one did.

import { all } from './rules';
import { cellOf, depthOf, kindAt, parseWild } from './frontier';
import { clamp, fbm, hash2, vnoise } from './noise';
import { R } from './palette';
import { PH, PW, type Scene } from './scene';
import type { Sim } from './sim';
import type { PropDef, ThawDef, YearDef } from './types';

/** Has the winter broken at all? */
export function thawing(sim: Sim): boolean {
  const t = sim.content.thaw;
  return !!t && all(sim, t.begins);
}

/** The tick the winter broke at. */
export const thawedSince = (sim: Sim): number => Number(sim.state.flags[sim.content.thaw!.since] ?? 0);

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];
const DAY = 9600;

/** Where the year has got to since it began to turn: how many seasons have gone, which this is, and how many ticks of it. Null until it does. */
export function yearNow(sim: Sim, tick = sim.state.tick): { n: number; season: Season; into: number } | null {
  const y = sim.content.year;
  const from = y && sim.state.flags[y.from];
  if (typeof from !== 'number') return null;
  const long = y!.days * DAY;
  const past = Math.max(0, tick - from);
  const n = Math.floor(past / long);
  return { n, season: SEASONS[n % 4], into: past - n * long };
}

/** Is it a winter that has come round again, after the one the story ended? */
export const wintersAgain = (sim: Sim): boolean => yearNow(sim)?.season === 'winter';

/** How far the thaw has got in a place: 0 not at all, 1 begun, 2 well on; 3 in summer, and 4 in autumn. */
export function thawAt(sim: Sim, id = sim.state.room): number {
  const t = sim.content.thaw;
  if (!t || !thawing(sim)) return 0;
  const y = yearNow(sim);
  // (As far north as the winter came from, it is never more than spring.)
  if (y && t.told.includes(id)) return 2;
  if (y && y.season !== 'spring') return y.season === 'winter' ? 0 : y.season === 'summer' ? 3 : 4;
  // A spring that has come round again starts in the valley, and is as long climbing as the first was.
  if (y?.n) {
    const c = parseWild(id) ?? cellOf(sim.content, id);
    const low = y.into >= t.climbs ? 3 : y.into >= t.runs ? 2 : 1;
    return Math.min(2, c && t.heights.includes(kindAt(sim.content, c[0], c[1]) ?? '') ? low - 1 : low);
  }
  const home = all(sim, t.home);
  const at = parseWild(id) ?? cellOf(sim.content, id);
  // The valley waits for the thaw to reach it; the country between is already running.
  if (at && depthOf(sim.content, at[0], at[1]) <= 0) return home ? 2 : 0;
  const since = sim.state.tick - thawedSince(sim);
  const low = since >= t.climbs ? 3 : home || since >= t.runs ? 2 : 1;
  const high = !!at && t.heights.includes(kindAt(sim.content, at[0], at[1]) ?? '');
  return Math.min(2, high ? low - 1 : low);
}

/** The stage a place's picture is drawn at: never further gone than its words have it (ThawDef.drawn). */
export function thawDrawn(sim: Sim, id: string): number {
  const t = sim.content.thaw;
  if (!t) return 0;
  const at = thawAt(sim, id);
  return at > 2 ? at : Math.min(t.drawn[id] ?? 2, at);
}

/**
 * Words written for the winter, as they are once it has broken: each sentence the thaw makes
 * untrue has another to take its place (ThawDef.turns), whoever or whatever is telling it.
 */
export function thawed(sim: Sim, text: string): string {
  const t = sim.content.thaw;
  if (!t || !thawing(sim)) return text;
  const stage = thawAt(sim);
  // In a place whose words were written for the thaw, only the common scenery has to be turned.
  const spring = turned(t, Math.min(2, stage), text, t.told.includes(sim.state.room) ? t.plain : undefined);
  const y = yearNow(sim);
  return y && !t.told.includes(sim.state.room) ? seasoned(sim.content.year!.turns, y.season, spring) : spring;
}

/** The words of the thaw as they are said in the seasons after it: what is not so is said another way, or left out. */
export function seasoned(turns: YearDef['turns'], season: Season, text: string): string {
  const k = SEASONS.indexOf(season);
  if (!k) return text;
  for (const row of turns) {
    const now = row[k] as string | null | undefined;
    if (now === null || now === undefined) continue;
    const [was] = row;
    if (typeof was === 'string') {
      if (text.includes(was)) text = text.split(was).join(now);
    } else text = text.replace(was, now);
  }
  return text.replace(/  +/g, ' ').replace(/^ | $/g, '');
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

/** What each thing made for the winter is by the summer, where it is not only a matter of the snow going from it: a house nobody dug out, a man of snow. */
const LATE: Record<string, (p: PropDef, summer: boolean) => PropDef> = {
  hall: (p) => (p.v === 'cold' || p.v === 'smoke' ? p : { ...p, v: p.v === 'drifted' ? 'shut' : p.v === 'ajar' ? 'open' : 'dry' }),
  snowman: (p) => (p.v === 'ice' ? p : { ...p, t: 'remains' }),
  sheep: (p, summer) => (summer ? { ...p, v: 'shorn' } : p),
};

/** A thing as it is at a stage of the year. Indoors, that is the snow trodden in at the door, until there is none, and whatever is out of the window. */
export function inSeason(p: PropDef, stage: number, indoors: boolean): PropDef | null {
  if (!stage) return p;
  if (!indoors) return stage > 2 && LATE[p.t] ? LATE[p.t](p, stage < 4) : p;
  return p.t === 'threshold' ? null : p.t === 'doorway' ? { ...p, v: 'dry' } : p.t === 'hutwindow' && !p.v ? { ...p, v: stage < 3 ? 'thaw' : stage < 4 ? 'summer' : 'autumn' } : p;
}

/**
 * Lay the thaw over a picture that was made for winter. The ground shows through the snow in
 * patches, more of it as the thaw goes on; the snow goes from whatever it had lain on; and water
 * stands on the ice, which still bears. Far hills keep their snow: they are high.
 */
export function thawScene(sc: Scene, stage: number, seed: number, horizon = 60): void {
  if (!stage) return;
  // Summer and autumn: no snow anywhere but on the far hills, open water, and grass, green or gone over.
  const late = stage > 2;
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
  const roof = new Set(sc.roofs);
  for (let y = 0; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      if (!pri[i] || (ramp[i] !== R.snow && ramp[i] !== R.ice)) continue;
      if (stage === 1 && fbm(x * 0.09, y * 0.12, seed + 3, 2) > 0.55) continue;
      off.push([i, under(x, y)]);
    }
  for (const [i, j] of off)
    if (j >= 0) [ramp[i], shade[i]] = [was[j], clamp(lit[j] * (0.92 + 0.2 * hash2(i % PW, (i / PW) | 0, seed)))];
    else if (late && roof.has(i)) [ramp[i], shade[i]] = [R.thatch, clamp(0.3 + 0.4 * vnoise((i % PW) * 0.8, ((i / PW) | 0) * 0.12, 21))];
    // A heap of snow with nothing under it was a bank of turf all along.
    else if (late && pri[i] > 60) [ramp[i], shade[i]] = [was[i] === R.ice ? R.water : stage > 3 ? R.thatch : R.green, clamp(lit[i] * (stage > 3 ? 0.62 : 0.8))];
    else shade[i] *= 0.88;
  if (stage < 1) return;
  // Birches come into leaf, and turn.
  if (late) for (const i of sc.twigs) if (ramp[i] === R.earth) [ramp[i], shade[i]] = stage > 3 ? [R.gold, clamp(shade[i] * 0.95)] : [R.green, clamp(0.45 + shade[i])];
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
      if (land && y < sc.walkTop && (!off || off > (late ? 118 : 127))) continue;
      const far = off ? Math.min(1, off / 110) : back;
      const flat = 1 + 1.6 * far;
      const cover = most - 0.2 * far * far;
      const m = fbm(x * 0.21, y * 0.4, seed + 7, 3);
      if (late) {
        if (ramp[i] === R.ice) [ramp[i], shade[i]] = [R.water, clamp(0.5 + 0.34 * m + 0.18 * shade[i])];
        else if (ramp[i] === R.snow || ramp[i] === R.earth || ramp[i] === R.thatch || ramp[i] === R.green) {
          // Paths keep their earth, trodden as they are all year, with the grass coming in here and there at the edges.
          if (ramp[i] === R.earth && fbm(x * 0.21, y * 0.4, seed + 13, 3) < 0.7) {
            shade[i] = clamp(shade[i] * 0.9 + 0.12 * m + 0.05);
            continue;
          }
          const l = clamp(shade[i] / 0.86, 0.55, 1);
          const g = fbm(x * 0.045, y * 0.13 * flat, seed + 11, 3);
          const tuft = hash2(x, y, seed + 31) > 0.93 ? 0.16 : 0;
          if (stage < 4) {
            if (g < 0.3) [ramp[i], shade[i]] = [R.thatch, (0.24 + 0.4 * m) * l];
            else [ramp[i], shade[i]] = [R.green, clamp((0.42 + 0.44 * m + tuft - 0.1 * far) * l)];
          } else if (g < 0.27) [ramp[i], shade[i]] = [R.stoneW, clamp((0.44 + 0.3 * m) * l)];
          else if (g > 0.68) [ramp[i], shade[i]] = [R.green, clamp((0.36 + 0.3 * m) * l)];
          else [ramp[i], shade[i]] = [R.thatch, clamp((0.2 + 0.46 * m + tuft - 0.08 * far) * l)];
        }
        continue;
      }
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
