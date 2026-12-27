// QA tool: is anything to be had for nothing? A material is come by honestly if it runs out where it
// is taken, or takes time to come by, or costs something. This stands in every kind of place, says
// everything that is offered there and everything that can be said to what is there, over and over,
// and then each thing that gave something followed by each other line, over and over (take the wood,
// stack it, take the wood); and lists whatever goes on giving.
//
//   npm run qa -- honest dir       (ONLY=<room,...>, PART=1/4, VERBOSE=1 for everything that gives at all)

import { roomOf, wildId, kindAt } from '../src/engine/frontier';
import { hostile } from '../src/engine/combat';
import { Shell } from '../src/engine/shell';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { raise } from '../src/game/data/raise';
import '../src/game/all';
import { finished } from './finished';

declare const process: { env: Record<string, string | undefined> };
type Sums = Record<string, number>;

/** What is counted as owned: carried, lying here, in the chest here, and put by anywhere that keeps count of it. */
function owned(sh: Shell): Sums {
  const { sim } = sh;
  const out: Sums = { silver: sim.p.gold };
  const add = (id: string, n: number): void => void (out[id] = (out[id] ?? 0) + n);
  for (const [id, n] of Object.entries(sim.p.inv)) add(id, n);
  for (const g of sim.rs.ground ?? []) add(g.item, g.n);
  for (const [id, n] of Object.entries(sim.rs.stored ?? {})) add(id, n);
  for (const [k, v] of Object.entries(sim.state.flags)) if (/^(?:home|house\.\w[-\w]*)\.wood$|^back\..*\.(?:wood|food|laid\.\w+)$|^raise\.\w+\.(?:stone|timber|iron|hide|pitch|wood)$/.test(k)) add(/wood/.test(k) ? 'firewood' : k.split('.').pop()!, Number(v));
  // What is put up in a house of the player's, or stands on its shelf.
  for (const [k, v] of Object.entries(sim.state.flags)) {
    const m = /^(?:home|house\.[-\w]+)\.(?:has\.(\w+)|shelf\.\d)$/.exec(k);
    if (m && v) add(m[1] ?? String(v), 1);
  }
  return out;
}

/** Say it, where it is to be done: whoever would have to walk over to it is there at once. */
function say(sh: Shell, line: string): void {
  const { sim } = sh;
  sim.p.hp = sim.p.maxHp;
  for (let go = 0; go < 3; go++) {
    sim.step([{ t: 'say', line }]);
    const over = sim.drain().find((e) => e.t === 'approach');
    if (over?.t !== 'approach') return;
    [sim.p.x, sim.p.y] = [over.x, over.y];
  }
}

export interface Free { room: string; state: string; lines: string[]; what: string; each: number; ticks: number }

const VERBS = ['take', 'attack', 'open', 'search', 'chop', 'use', 'gather'];
const ALWAYS = ['gather wood', 'take wood', 'break a branch', 'chop wood', 'stack wood by the wall', 'drop the wood', 'take logs', 'light a fire', 'put out the fire', 'dig stone', 'fell a tree', 'put down what you have for it', 'claim the hut', 'follow the trail', 'fish', 'check the snare', 'set a snare', 'say veth', 'say orun', 'say iska', 'cast mend', 'take everything', 'send for a cart of stuff', 'take wood from the woodpile', 'put the potion on the shelf', 'take the potion off the shelf', 'hang the shield', 'take the shield', 'take the potion', 'claim the house', 'build a bedroom', 'make a table', 'take table', 'take a cloak'];
// More goes than there is of anything in one place.
const TIMES = 10;
const KEEP = /^(?:weapon|bow|shield|armor|gear)$/;

export function honest(states: { name: string; state: GameState }[], how: { only?: string[]; part?: number; parts?: number; aloud?: boolean } = {}): Free[] {
  const found: Free[] = [];
  const mem = new Map<string, string>();
  const sh = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
  // One of each kind of place near in, and one further out, and every place made by hand.
  const seen: Record<string, number> = {};
  const wild: string[] = [];
  for (let r = 1; r < 9; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const k = Math.max(Math.abs(x), Math.abs(y)) === r ? kindAt(content, x, y) : null;
    const room = k && k !== 'valley' ? roomOf(content, wildId(x, y)) : null;
    if (!room) continue;
    const sort = `${k}${(room.things ?? []).map((t) => t.id).filter((t) => !/^(?:trees|boulders|scarp|prints)$/.test(t)).sort()}`;
    if ((seen[sort] = (seen[sort] ?? 0) + 1) <= 1) wild.push(room.id);
  }
  const rooms = (how.only ?? [...Object.keys(content.rooms), ...wild, 'home_1_1', 'home_-7_-6', 'home_-7_-6_back', 'home_-7_-6_shop', 'home_-3_7', 'home_1_3', ...raise.works.map((w) => w.room).filter((r) => !content.rooms[r] && !wild.includes(r))]).filter((_, i) => i % (how.parts ?? 1) === (how.part ?? 1) - 1);
  const told = new Set<string>();
  for (const s of states) for (const id of rooms) {
    if (!roomOf(content, id)) continue;
    const fresh = JSON.stringify(s.state);
    const start = (): void => {
      sh.sim.adopt(JSON.parse(fresh));
      sh.modals = [];
      Object.assign(sh.sim.state.flags, { gentle: true });
      Object.assign(sh.sim.p, { gold: 200, maxHp: 500, hp: 500 });
      // An empty pack, and a big one, so that it is never the pack that puts a stop to it.
      for (const k of Object.keys(sh.sim.p.inv)) if (!KEEP.test(content.items[k]?.kind ?? '')) delete sh.sim.p.inv[k];
      Object.assign(sh.sim.p.inv, { trappack: 1, flint: 1, tackle: 1, hatchet: 1, pickaxe: 1 });
      sh.sim.enterRoom(id, 160, 140);
      // Nothing about to put a stop to it.
      sh.sim.rs.actors = sh.sim.rs.actors.filter((a) => a.kind === 'npc' || !hostile(sh.sim, a));
      sh.sim.drain();
    };
    /** What there is more of after every single go of it, and nothing less of; how much each time, and how long it takes. */
    const goes = (lines: string[], times: number): [string, number, number] | null => {
      start();
      let was = owned(sh);
      const t0 = sh.sim.state.tick;
      let more: string[] | null = null;
      const first = was;
      // (A pack that is full gives no more, whatever there is.)
      for (let k = 0; k < times; k++) {
        for (const l of lines) say(sh, l);
        if (sh.sim.state.room !== id) return null;
        const now = owned(sh);
        if (Object.keys(was).some((i) => (now[i] ?? 0) < was[i])) return null;
        const up = Object.keys(now).filter((i) => now[i] > (was[i] ?? 0));
        more = more ? more.filter((i) => up.includes(i)) : up;
        if (!more.length) return null;
        was = now;
      }
      return [more![0], (was[more![0]] - (first[more![0]] ?? 0)) / times, Math.round((sh.sim.state.tick - t0) / times)];
    };
    start();
    const nouns = [...new Set(sh.sim.things().flatMap((t) => t.nouns.slice(0, 1)))];
    const offers = sh.suggest().map((o) => o.line);
    const people = sh.sim.rs.actors.filter((a) => a.kind === 'npc').length > 0;
    const trade = people ? Object.values(content.items).flatMap((i) => [`buy ${i.nouns[0]}`, `sell ${i.nouns[0]}`]) : [];
    const lines = [...new Set([...offers, ...ALWAYS, ...nouns.flatMap((n) => VERBS.map((v) => `${v} ${n}`)), ...trade])];
    // Which of them give anything, and which change anything: nothing else could make a round of it.
    const giving: string[] = [];
    const doing: string[] = [];
    // (Some things change with every line said.)
    const before = { ...sh.sim.state.flags };
    for (const l of ['sing', 'look', 'take the moon', 'look at the sky']) say(sh, l);
    const idle = new Set([...Object.keys(sh.sim.state.flags).filter((k) => sh.sim.state.flags[k] !== before[k]), 'hero.pose']);
    start();
    const mark = (): string => JSON.stringify([owned(sh), Object.entries(sh.sim.state.flags).filter(([k]) => !idle.has(k)), sh.sim.rs.gone, sh.sim.rs.broken, sh.sim.rs.shown]);
    let [was, at] = [owned(sh), mark()];
    // (Two lines that come to the same thing are one.)
    const done = new Set<string>();
    for (const l of lines) {
      say(sh, l);
      const then = `${sh.sim.state.room}${mark()}`;
      if (then === `${id}${at}`) continue;
      if (done.has(then)) { start(); continue; }
      done.add(then);
      const now = owned(sh);
      if (Object.keys(now).some((i) => now[i] > (was[i] ?? 0)) || Object.keys(was).some((i) => (now[i] ?? 0) < was[i])) giving.push(l);
      doing.push(l);
      start(), (was = owned(sh)), (at = mark());
    }
    const note = (ls: string[], r: [string, number, number] | null): void => {
      if (!r) return;
      const key = `${id.replace(/-?\d+/g, '#')}|${ls.join('|')}|${r[0]}`;
      if (told.has(key)) return;
      told.add(key);
      if (how.aloud) console.log(`${s.name} ${id}: ${ls.join(' then ')}: ${r}`);
      found.push({ room: id, state: s.name, lines: ls, what: r[0], each: r[1], ticks: r[2] });
    };
    const endless = new Map(giving.map((l) => [l, goes([l], TIMES)]));
    for (const [l, r] of endless) note([l], r);
    // (What gives by itself gives with anything before or after it.)
    for (const l of giving) if (!endless.get(l)) for (const m of doing) if (m !== l && !endless.get(m) && !trade.includes(m)) note([l, m], goes([l, m], TIMES));
    // And what is given up and got back with something over.
    for (const l of giving.filter((x) => trade.includes(x) && x.startsWith('buy'))) {
      start();
      const before = sh.sim.p.gold;
      say(sh, l);
      if (sh.sim.p.gold < before) for (const m of trade.filter((x) => x.startsWith('sell') && doing.includes(x))) note([l, m], goes([l, m], 2));
    }
  }
  return found;
}

export function honestReport(states: { name: string; state: GameState }[]): number {
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  const found = honest(states, { only: process.env.ONLY?.split(','), part, parts, aloud: !!process.env.VERBOSE });
  // An hour is 400 ticks. What takes less than ten minutes each time is not work.
  const free = found.filter((f) => f.ticks / f.each < 60);
  for (const f of found) console.log(`  ${free.includes(f) ? 'FREE ' : 'slow '} ${f.state} ${f.room}: ${f.lines.map((l) => `"${l}"`).join(' then ')}: ${f.each} ${f.what} each time, ${f.ticks} ticks`);
  console.log(`honest: ${found.length} things that never run out, ${free.length} of them for nothing.`);
  return free.length;
}

/** Besides the saves: a home of one's own, a country lived in, and works begun in it. */
export function lately(): { name: string; state: GameState }[] {
  const kept = (n: number): GameState => {
    const sh = finished(9);
    const { sim } = sh;
    Object.assign(sim.p, { hp: 60 });
    sim.p.words.push(...['veth', 'sol', 'iska', 'orun'].map((w) => `word:${w}`).filter((w) => !sim.p.words.includes(w)));
    Object.assign(sim.state.flags, { 'home.at': 'wild_1_1', 'home.wood': 4, 'home.done.sweep': true });
    if (n) for (const w of raise.works) {
      sim.state.flags[`pass.${w.room}`] = sim.state.flags[`seen.${w.room}`] = true;
      Object.assign(sim.state.flags, { [`raise.${w.id}`]: 1, [`raise.${w.id}.asked`]: '', [`raise.${w.id}.at`]: n - 1, ...Object.fromEntries([0, 1, 2, 3].map((k) => [`raise.${w.id}.w${k}`, 0])) });
    }
    return JSON.parse(JSON.stringify(sim.state));
  };
  // Two houses of the player's, one of them built on to and full of things, and one that somebody has come to.
  const houses = kept(0);
  const [first, more, theirs] = ['wild_-7_-6', 'wild_-3_7', 'wild_1_3'];
  Object.assign(houses.flags, {
    'home.at': first, 'home.burns': 1e9, 'home.back': 2, 'home.shop': 2, 'home.shelf': true, 'home.shelf.0': 'potion', 'home.has.shield': 'backwall', 'home.has.venison': true, 'home.done.smokerack': true,
    [`house.${more}.mine`]: true, [`house.${more}.wood`]: 5, [`house.${more}.has.shield`]: true,
    ...Object.fromEntries(['roof', 'lit', 'come', 'grown'].map((k) => [`back.${theirs}.${k}`, 1])), [`back.${theirs}.wood`]: 3, [`back.${theirs}.food`]: 3,
  });
  return [{ name: 'houses', state: houses }, { name: 'home', state: kept(0) }, { name: 'works', state: kept(1) }, { name: 'works3', state: kept(3) }];
}
