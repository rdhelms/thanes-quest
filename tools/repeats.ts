// QA tool: how often the country between places repeats itself to somebody walking through it.
//
//   npm run qa -- repeats            straight walks over the country, east to west and north to south
//   NEXT=12 npm run qa -- repeats    how many screens on it still counts as the same thing again (12)
//   VERBOSE=1                        the sentences and the pictures met again most often
//
// For each screen of a walk: which sentences of its LOOK, and of a look at the hills, the trees and
// the snow, have been read already in the last few screens; whether its picture is one of theirs over
// again (compared as somebody glancing at it would, by where the light and dark and the colours are,
// with nothing alive in it); and whether it sounds the same. Then, of people: the lines written for
// two of them, and what two of them say word for word alike when the same thing is put to both
// (tools/shared.ts).

import { heard } from '../src/engine/heard';
import { edgeOf, kindAt, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { PALETTE, sceneColour } from '../src/engine/palette';
import { PH, PW } from '../src/engine/scene';
import { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { boardVoice, counted, nested, outOfVoice, saidTwice, shared } from './shared';
import { content } from '../src/game/content';
import '../src/game/all';

/** What each measure may be at most, in the hundred. */
export const TARGET = { look: 3, hills: 12, trees: 12, snow: 12, picture: 6, hut: 5, leave: 10, lines: 1, shared: 1, sky: 2 };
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

/**
 * What is met by going up to things: how often the inside of an empty hut, or what whoever keeps a
 * place says to being asked to leave it, is word for word what one of the last few was.
 */
export function calls(far = 14, last = 8): { huts: number; hut: number; camps: number; leave: number; twins: string[] } {
  const twins: string[] = [];
  const share = (all: [string, string][]): number => {
    let same = 0;
    all.forEach(([id, t], i) => {
      const at = all.slice(Math.max(0, i - last), i).find(([, u]) => u === t);
      if (at) same++, twins.push(`${at[0]} ${id}: ${t}`);
    });
    return (100 * same) / Math.max(1, all.length);
  };
  const huts: [string, string][] = [];
  const camps: [string, string][] = [];
  // Out from home, ring by ring, which is how they are come upon.
  const cells = Array.from({ length: (2 * far + 1) ** 2 }, (_, i): [number, number] => [(i % (2 * far + 1)) - far, Math.floor(i / (2 * far + 1)) - far]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  for (const [x, y] of cells) {
    const id = wildId(x, y);
    const room = roomOf(content, id);
    if (!room || room.id !== id || !parseWild(id)) continue;
    const kept = (room.spawns ?? []).some((s) => s.post && content.enemies[s.kind]?.leaves === 'silver');
    const empty = kindAt(content, x, y) === 'steading' && (room.rules ?? []).some((r) => JSON.stringify(r.on ?? '').includes('claim'));
    if (!kept && !empty) continue;
    const sim = new Sim(content, { behaviours });
    sim.enterRoom(id, 160, 140);
    // (As it is told, with any name or number in it left out.)
    const asked = kept ? told(sim, 'pay them to leave') : '';
    if (asked && asked !== content.frontier!.text.leave.nobody) camps.push([id, asked.replace(/\b(?:\w+(?:ty|teen)(?:-\w+)?|ten|eleven|twelve)\b(?= silver|\. Silver)/gi, 'N')]);
    sim.rs.actors = [];
    if (empty) huts.push([id, told(sim, 'open door')]);
  }
  return { huts: huts.length, hut: share(huts), camps: camps.length, leave: share(camps), twins };
}

/** Lines written once for each of two people, or twice for one: whoever hears the second has heard it before. */
export function sameLines(): { lines: number; same: string[] } {
  const by = new Map<string, Set<string>>();
  let lines = 0;
  const add = (who: string, t: unknown): void => {
    if (typeof t === 'string') {
      const said = t.trim();
      // (Short ones are how anybody talks.)
      if (said.length < 30) return;
      lines++;
      (by.get(said) ?? by.set(said, new Set()).get(said)!).add(who);
    } else if (Array.isArray(t)) t.forEach((b) => add(who, b));
    else if (t && typeof t === 'object' && 'say' in t) add(who, (t as { say: unknown }).say);
  };
  for (const c of Object.values(content.chars)) {
    for (const [k, t] of Object.entries(c.topics ?? {})) add(`${c.id}, of ${k}`, t);
    add(`${c.id}, talked to`, c.talk);
    add(`${c.id}, busy`, c.busy);
    for (const [k, t] of Object.entries(c.does ?? {})) add(`${c.id}, on ${k}`, t);
  }
  const people = (ways: Set<string>): number => new Set([...ways].map((w) => w.split(',')[0])).size;
  return { lines, same: [...by].filter(([, ways]) => people(ways) > 1 || [...ways].filter((w) => /, of|talked to/.test(w)).length > 2).map(([t, ways]) => `${[...ways].join('; ')}: ${t}`) };
}

/**
 * The weather, told over again: somebody walks on through the same weather, by day, and looks about
 * them on every screen. Of those looks, how many say of the sky what one of the last few said.
 */
export function skies(next = 12): number {
  let [same, looks] = [0, 0];
  for (const kind of ['clear', 'overcast', 'snow', 'fog'])
    for (const walk of walks(9).slice(0, 4)) {
      const sim = new Sim(content, { behaviours });
      sim.state.flags['sky.is'] = kind;
      const read: string[][] = [];
      for (const [x, y] of walk) {
        sim.state.tick = 2.2 * 9600;
        sim.enterRoom(wildId(x, y), 160, 140);
        sim.rs.actors = [];
        const sky = sentences(told(sim, 'look')).filter((s) => SKY.has(s));
        if (read.length) looks++, same += Number(read.slice(-next).some((r) => r.some((s) => sky.includes(s))));
        read.push(sky);
      }
    }
  return (100 * same) / Math.max(1, looks);
}

export function repeatsReport(next: number, verbose: boolean): void {
  const r = repeats(next);
  console.log(`${r.places} places walked through. Met again within ${next} screens:`);
  const row = (what: string, v: number, most?: number): void => console.log(`  ${what.padEnd(34)}${v.toFixed(1).padStart(6)}%${most === undefined ? '' : `  (at most ${most}%)${v > most ? '  OVER' : ''}`}`);
  row('a sentence of LOOK', r.look, TARGET.look);
  row('of a look at the hills', r.hills, TARGET.hills);
  row('of a look at the trees', r.trees, TARGET.trees);
  row('of a look at the snow', r.snow, TARGET.snow);
  row('a picture', r.picture, TARGET.picture);
  const c = calls();
  row(`inside one of ${c.huts} empty huts`, c.hut, TARGET.hut);
  row(`asked to go, at one of ${c.camps} camps`, c.leave, TARGET.leave);
  row('looks telling the same weather', skies(next), TARGET.sky);
  const l = sameLines();
  row(`one of ${l.lines} lines of somebody's`, (100 * l.same.length) / l.lines, TARGET.lines);
  const v = shared();
  const [whole, parts] = [(100 * v.whole.length) / v.replies, (100 * v.same.length) / v.sentences];
  row(`one of ${v.replies} replies, by another`, whole, TARGET.shared);
  row(`one of ${v.sentences} sentences in them`, parts, TARGET.shared);
  const off = outOfVoice();
  row('what is heard', r.sound);
  const board = [...boardVoice(), ...counted(v.by), ...nested(v.by), ...saidTwice()];
  console.log(`  ${board.length} wants read off a board, told in somebody else's words, or told twice${board.length ? `:\n${board.join('\n')}` : ''}`);
  if (off.length) console.log(`  ${off.length} lines not in the voice they are said in:\n${off.join('\n')}`);
  console.log(`  The nearest of the last ${next} pictures is ${(100 * r.nearest).toFixed(1)}% different, on the whole (under ${(100 * SAME).toFixed(0)}% is the same to a glance).`);
  if (verbose) console.log([...c.twins, ...l.same, ...v.whole, ...v.same].join('\n'));
  if (verbose) console.log([...r.worst.slice(0, 60).map(([s, n]) => `${String(n).padStart(4)}  ${s}`), ...r.twins.sort().slice(0, 40)].join('\n'));
}
