// QA tool: how often the country between places repeats itself to somebody walking through it.
//
//   npm run qa -- repeats            straight walks over the country, east to west and north to south
//   NEXT=12 npm run qa -- repeats    how many screens on it still counts as the same thing again (12)
//   VERBOSE=1                        the sentences and the pictures met again most often
//
// For each screen of a walk: which sentences of its LOOK, and of a look at the hills, the trees and
// the snow, have been read already in the last few screens; whether its picture is one of theirs over
// again (compared as somebody glancing at it would, by where the light and dark and the colours are,
// with nothing alive in it); and whether it sounds the same.

import { heard } from '../src/engine/heard';
import { edgeOf, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { PALETTE, sceneColour } from '../src/engine/palette';
import { PH, PW } from '../src/engine/scene';
import { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

/** What each measure may be at most, in the hundred. */
export const TARGET = { look: 3, hills: 12, trees: 12, snow: 12, picture: 6 };
/** Two pictures nearer than this, in the mean over their blocks, are the same picture to a glance. */
const SAME = 0.07;
/** The blocks a picture is glanced at in: this many across it, and as many down. */
const [ACROSS, DOWN] = [4, 12];

export interface Place { id: string; look: string[]; hills: string[]; trees: string[]; snow: string[]; blocks: Float32Array; sound: string }

const sentences = (t: string): string[] => t.split(/(?<=[.!?]["”]?)\s+/).map((s) => s.trim()).filter((s) => s.length > 18);

function told(sim: Sim, line: string): string {
  sim.drain();
  sim.step([{ t: 'say', line }]);
  return sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
}

/** A picture as a glance has it: the mean colour of each block of it. */
export function glance(sim: Sim): Float32Array {
  const sc = sim.scene();
  const out = new Float32Array(ACROSS * DOWN * 3);
  const [w, h] = [PW / ACROSS, PH / DOWN];
  for (let y = 0; y < PH; y++)
    for (let x = 0; x < PW; x++) {
      const i = y * PW + x;
      const c = PALETTE[sceneColour(sc.ramp[i], sc.shade[i], x, y)];
      const at = (Math.floor(y / h) * ACROSS + Math.floor(x / w)) * 3;
      for (let k = 0; k < 3; k++) out[at + k] += c[k] / 255 / (w * h);
    }
  return out;
}
export const apart = (a: Float32Array, b: Float32Array): number => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length;

const SKY = new Set(Object.values(content.weather!.kinds).flatMap((k) => [...k.look, ...(k.lookNight ?? [])]).concat(Object.values(content.weather!.words).flat().map(String)).flatMap((t) => sentences(t)));

export function place(x: number, y: number, flags: Record<string, boolean | number | string> = {}): Place {
  const id = wildId(x, y);
  const sim = new Sim(content, { behaviours });
  Object.assign(sim.state.flags, { 'sky.is': 'clear', ...flags });
  sim.enterRoom(id, 160, 140);
  sim.rs.actors = [];
  const say = (line: string): string[] => sentences(told(sim, line)).filter((s) => !SKY.has(s));
  const h = heard(sim);
  const step = (v: number): number => Math.round(v * 4);
  return {
    id, look: say('look'), hills: say('look at mountains'), trees: say('look at trees'), snow: say('look at snow'), blocks: glance(sim),
    sound: [step(h.trees), step(h.fire.vol), step(h.water.vol), step(h.wind), ...(sim.room.hears ?? []).map((d) => d.s)].join(' '),
  };
}

/** Straight walks through the country, a few rows and columns apart, from ring 3 out to `far`. */
export function walks(far = 14): [number, number][][] {
  const out: [number, number][][] = [];
  const open = ([x, y]: [number, number]): boolean => Math.max(Math.abs(x), Math.abs(y)) > 2 && roomOf(content, wildId(x, y))?.id === wildId(x, y) && !!parseWild(wildId(x, y));
  for (const k of [-9, -5, 4, 7, 12]) {
    out.push(Array.from({ length: 2 * far + 1 }, (_, i): [number, number] => [i - far, k]).filter(open));
    if (k !== -9) out.push(Array.from({ length: far + 9 }, (_, i): [number, number] => [k, i - 8]).filter(open));
  }
  return out;
}

export function repeats(next: number, far = 14): { places: number; look: number; hills: number; trees: number; snow: number; picture: number; sound: number; nearest: number; worst: [string, number][]; twins: string[] } {
  const made = new Map<string, Place>();
  const sum = { look: [0, 0], hills: [0, 0], trees: [0, 0], snow: [0, 0], picture: [0, 0], sound: [0, 0] };
  const again = new Map<string, number>();
  const twins: string[] = [];
  let nearest = 0;
  for (const walk of walks(far)) {
    const steps = walk.map(([x, y]) => made.get(`${x},${y}`) ?? made.set(`${x},${y}`, place(x, y)).get(`${x},${y}`)!);
    steps.forEach((p, i) => {
      const before = steps.slice(Math.max(0, i - next), i);
      if (!before.length) return;
      for (const part of ['look', 'hills', 'trees', 'snow'] as const) {
        const read = new Set(before.flatMap((b) => b[part]));
        for (const s of p[part]) {
          sum[part][1]++;
          if (read.has(s) && !walled(p.id, s)) sum[part][0]++, again.set(`${part}: ${s}`, (again.get(`${part}: ${s}`) ?? 0) + 1);
        }
      }
      const d = before.map((b) => apart(b.blocks, p.blocks));
      const least = Math.min(...d);
      nearest += least;
      sum.picture[1]++;
      if (least < SAME) sum.picture[0]++, twins.push(`${least.toFixed(3)} ${before[d.indexOf(least)].id} ${p.id}`);
      sum.sound[1]++;
      if (before.some((b) => b.sound === p.sound)) sum.sound[0]++;
    });
  }
  const share = ([n, all]: number[]): number => (100 * n) / Math.max(1, all);
  return {
    places: made.size, look: share(sum.look), hills: share(sum.hills), trees: share(sum.trees), snow: share(sum.snow), picture: share(sum.picture), sound: share(sum.sound),
    nearest: nearest / Math.max(1, sum.picture[1]), worst: [...again].sort((a, b) => b[1] - a[1]), twins,
  };
}
/** The wall of a march is one wall, and is told of all along it. */
const walled = (id: string, s: string): boolean => {
  const [x, y] = parseWild(id)!;
  return (['n', 's', 'e', 'w'] as const).some((w) => edgeOf(content, x, y, w) !== 'open') && /\bwall\b|\bfoot of it\b|\bgap in it\b/.test(s);
};

export function repeatsReport(): void {
  const next = Number(process.env.NEXT ?? 12);
  const r = repeats(next);
  console.log(`${r.places} places walked through. Met again within ${next} screens:`);
  const row = (what: string, v: number, most?: number): void => console.log(`  ${what.padEnd(34)}${v.toFixed(1).padStart(6)}%${most === undefined ? '' : `  (at most ${most}%)${v > most ? '  OVER' : ''}`}`);
  row('a sentence of LOOK', r.look, TARGET.look);
  row('of a look at the hills', r.hills, TARGET.hills);
  row('of a look at the trees', r.trees, TARGET.trees);
  row('of a look at the snow', r.snow, TARGET.snow);
  row('a picture', r.picture, TARGET.picture);
  row('what is heard', r.sound);
  console.log(`  The nearest of the last ${next} pictures is ${(100 * r.nearest).toFixed(1)}% different, on the whole (under ${(100 * SAME).toFixed(0)}% is the same to a glance).`);
  if (process.env.VERBOSE) console.log([...r.worst.slice(0, 60).map(([s, n]) => `${String(n).padStart(4)}  ${s}`), ...r.twins.sort().slice(0, 40)].join('\n'));
}
