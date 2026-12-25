// The country getting on by itself, once the story is over and the year goes round (Content.year).
//
// Each morning something may come to somebody who lives out there, and always from how things are:
// a night of wind has a roof off, wolves that keep their own ground near by come down in the cold,
// hay wants getting in before the rain and wood before the winter, a door is snowed up, and where
// people have run short, somebody falls ill. The player may see to it, in whichever way they have;
// left alone, the neighbours do, or it mends, or it costs them something that comes of it later:
//
//   hay not got in    no cheese or meat to send down the road all winter, for whoever counted on it
//   wood not put by   short of it once the snow is back
//   short in winter   ill; and after that the house is shut up, and they are gone until the spring
//
// People also go along the roads with what they send each other, come to live in empty places in the
// summer, and grow. All of it is in the flags, and the pictures, LOOK and what people say are made
// from those. Whoever is spoken to first has heard what has happened since they last saw the player.
//
//   year.tick, year.day       when the year began to turn, and the last morning that has been seen to
//   need.<room>               what is wanted there ('roof', 'hay', 'stack', 'snow', 'wolves', 'ill', 'stray')
//   need.<room>.from / .den   since which morning; and whose ground the wolves come from, or where the ewe has got to
//   did.<kind>.<room>         the year the player last did it for them (hay, stack), or the morning
//   helped.<room>, poor.<room>, short.<room>, shut.<room>, owed.<room>
//   country.news              what has happened that the player has not been told: "kind|room|day|who;"

import { treesHere, warm } from './cold';
import { threat } from './combat';
import { cellOf, depthOf, keeperAt, parseWild, placeAt, roomOf, wayTo, wildId } from './frontier';
import { gainSkill, sparing } from './growth';
import { hash2, mix } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { all, run } from './rules';
import type { Scene } from './scene';
import { calledIn, clearSpot, houseOf, lacking, lived, moveBack, moveIn, moveOut, nameOf, placeOn, places, roadBetween, settled, settling, supply } from './settle';
import { daybreaks, type Sim } from './sim';
import { SEASONS, yearNow, type Season } from './thaw';
import type { CharDef, Cond, Content, CountryWorks, Effect, LayerDef, NpcDef, PropDef, SkyKind, Want } from './types';
import { skyAt } from './weather';

const DAY = 9600;

export type Need = 'roof' | 'hay' | 'stack' | 'snow' | 'wolves' | 'ill' | 'stray';
/** What is wanted at a place: one of those, or what people out there can always run short of. */
type Wanting = Need | Want;
type Manner = string;
/** The ways of seeing to something that are not simply the work of it. */
type How = 'hand' | 'mend' | 'flame' | 'veth' | 'sol' | 'draught';

export interface NeedDef {
  /** Seen from the road, for LOOK; and looked at by any of these names. */
  look: string;
  seen?: RegExp;
  /** As somebody else tells of it: sentences to choose from, without their stops. */
  told: string[];
  /** What whoever it has come to says of it, by their way of talking. */
  own: Record<Manner, string>;
  /** On the button, and what that types. */
  label: string;
  say: string;
  /** What it takes: armfuls of wood, and time. */
  wood?: number;
  takes: number;
  skill?: string;
  /** What is told of doing it, by each way it can be done. */
  did: Partial<Record<How, string[]>>;
  /** How many mornings it goes on, left alone. */
  lasts: number;
  /** What is told of it then: seen to by a neighbour (%n), or not. */
  neighbour?: string[];
  over: string[];
  /** And where it was the player who saw to it. */
  yours: string[];
  /** What anybody may type for it, besides the button's words. */
  like: RegExp;
}

export interface CountryDef {
  /** Those who have always lived out there. `who`: the first of them that is at home. `gives`: what they thank somebody with. */
  steads: { id: string; who: string[]; sheep?: boolean; pens?: Cond[]; name?: string; gives: string }[];
  /** Trades that keep sheep; and those with anything about the yard that a wolf would come down for. */
  sheep: string[];
  /** What a ewe is that has strayed, once she is led; and as she stands, out there. */
  ewe: { item: string; look: string; took: string };
  meat: string[];
  needs: Record<Need, NeedDef>;
  /** Running short, as it is told; and the end of it. */
  short: Record<Want, string[]>;
  news: Record<'arrived' | 'shut' | 'back' | 'grown' | 'lambs' | 'taller', string[]>;
  /** How people put what they have heard: %F the news, %d where that is. */
  frames: Record<Manner, { news: string[]; need: string[] }>;
  thanks: Record<Manner, string[]>;
  /** Asked about the time of the year. */
  season: Record<Manner, Record<Season, string>>;
  /** What is said of each season as it comes in. */
  turns: Record<Season, string>;
  /** What else comes with a season, the first time it comes round. */
  comes: { season: Season; if: Cond[]; do: Effect[]; news?: string }[];
  /** Children, who grow. */
  young: string[];
  /** The draughts that do somebody ill some good. */
  draughts: string[];
  carries: { look: string; load: Record<Want, string>; says: Record<Manner, string> };
  words: Record<'gift' | 'noWood' | 'noDraught' | 'near' | 'freed' | 'marta' | 'martaNone' | 'martaMore' | 'page' | 'away' | 'keep' | 'led' | 'day' | 'since', string> & { nth: string[] };
}

let D: CountryDef;

interface Hold {
  id: string;
  who: string;
  at: [number, number];
  name: string;
  sheep: boolean;
  /** Is there anything about for a wolf? */
  meat: boolean;
  /** Is there more than the one of them, for one to stray from? */
  pens: boolean;
  /** Do they cut wood for a living? */
  cuts: boolean;
  settled: boolean;
  gives?: string;
}

const flagOf = (sim: Sim, k: string): string | number | boolean | undefined => sim.state.flags[k];
const num = (sim: Sim, k: string): number => Number(flagOf(sim, k) ?? 0);
const cap = (s: string): string => s.replace(/(^\W*|[.!?]"? ")([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
const manner = (sim: Sim, who: string): Manner => {
  const m = sim.content.settle?.talk.manner[who] ?? sim.content.tidings?.manner[who] ?? 'dry';
  return D.frames[m] ? m : 'dry';
};
/** The tick a morning came at. */
const morning = (d: number): number => Math.ceil((d - 0.18) * DAY);
const on = (sim: Sim): boolean => typeof flagOf(sim, 'year.tick') === 'number';

/** Everybody who lives out there, the old steadings and the new, as things stand this morning. */
function holds(sim: Sim): Hold[] {
  const c = sim.content;
  const out: Hold[] = [];
  for (const s of D.steads) {
    const room = roomOf(c, s.id);
    const who = s.who.find((w) => room?.npcs?.some((n) => n.char === w && all(sim, n.if)));
    if (who) out.push({ id: s.id, who, at: cellOf(c, s.id)!, name: s.name ?? room!.name.replace(/^The /, 'the '), sheep: !!s.sheep, pens: !s.pens || all(sim, s.pens), meat: true, cuts: false, settled: false, gives: s.gives });
  }
  for (const p of lived(sim)) {
    if (p.kind === 'home') continue;
    const trade = c.settle!.trades[p.trade];
    out.push({ id: p.id, who: p.who, at: [p.x, p.y], name: calledIn(sim, p), sheep: D.sheep.includes(p.trade), pens: true, meat: D.meat.includes(p.trade), cuts: trade.gives === 'wood', settled: true, gives: trade.sells?.[0]?.item });
  }
  return out;
}
const holdAt = (sim: Sim, id = sim.state.room): Hold | undefined => holds(sim).find((h) => h.id === id);
const needOf = (sim: Sim, id: string): Need | null => (flagOf(sim, `need.${id}`) as Need | undefined) || null;

/** All that is wanted anywhere, the longest first. */
function wanted(sim: Sim): { h: Hold; what: Wanting; from: number }[] {
  const out: { h: Hold; what: Wanting; from: number }[] = [];
  for (const h of holds(sim)) {
    const need = needOf(sim, h.id);
    if (need) out.push({ h, what: need, from: num(sim, `need.${h.id}.from`) });
    else if (h.settled && num(sim, `short.${h.id}`)) out.push(...lacking(sim, h.id).slice(0, 1).map((what) => ({ h, what, from: num(sim, `short.${h.id}`) })));
  }
  return out.sort((a, b) => a.from - b.from);
}

// ---------------------------------------------------------------------------------------------
// A morning

function news(sim: Sim, kind: string, h: { id: string }, day: number, who = ''): void {
  const was = String(flagOf(sim, 'country.news') ?? '').split(';').filter(Boolean);
  // What is a week old is not news, and nobody keeps more than a few things to tell.
  sim.state.flags['country.news'] = [...was.filter((n) => day - Number(n.split('|')[2]) < 8 && !(n.startsWith(`${kind}|${h.id}|`))), `${kind}|${h.id}|${day}|${who}`].slice(-6).join(';');
}
const unsaid = (sim: Sim): string[] => String(flagOf(sim, 'country.news') ?? '').split(';').filter(Boolean);
/** What has been seen, or told, is no longer news. */
function known(sim: Sim, id: string, kind?: string): void {
  if (flagOf(sim, 'country.news')) sim.state.flags['country.news'] = unsaid(sim).filter((n) => n.split('|')[1] !== id || (kind && n.split('|')[0] !== kind)).join(';');
}

/** The skies there were in the day before a morning. */
const skies = (sim: Sim, d: number): SkyKind[] => {
  const slot = sim.content.weather!.slot;
  const out: SkyKind[] = [];
  for (let t = morning(d - 1); t < morning(d); t += slot) out.push(skyAt(sim, t));
  return out;
};

/** The ground wolves keep nearest to a place, if any do within two ridges of it. */
function den(sim: Sim, h: Hold): string | null {
  const c = sim.content;
  let best: [number, string] | null = null;
  for (let dx = -2; dx <= 2; dx++)
    for (let dy = -2; dy <= 2; dy++) {
      const [x, y] = [h.at[0] + dx, h.at[1] + dy];
      const id = wildId(x, y);
      if (!(dx || dy) || depthOf(c, x, y) < 1 || !keeperAt(c, x, y) || !sim.kept(id)) continue;
      const pack = roomOf(c, id)!.spawns!.filter((s) => s.post);
      if (!pack.every((s) => s.kind === 'wolf')) continue;
      const far = Math.hypot(dx, dy);
      if (!best || far < best[0]) best = [far, id];
    }
  return best?.[1] ?? null;
}

/** Where a ewe would get to: the next ground over, if nothing keeps it. */
function strayed(sim: Sim, h: Hold, d: number): string | null {
  const c = sim.content;
  const ways = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => [h.at[0] + dx, h.at[1] + dy]).filter(([x, y]) => {
    const id = wildId(x, y);
    const room = depthOf(c, x, y) > 0 && placeAt(c, x, y) === id ? roomOf(c, id) : null;
    return !!room && id !== sim.state.room && !room.spawns?.some((s) => s.post) && !placeOn(sim, id) && !settledOrStead(sim, id) && !!clearSpot(room);
  });
  return ways.length ? wildId(...(ways[mix(d, tally(h.id), 23) % ways.length] as [number, number])) : null;
}

const thatched = (sim: Sim, h: Hold): boolean => !!houseOf(sim.content, h.id);

function begin(sim: Sim, h: Hold, need: Need, day: number, from?: string): void {
  const f = sim.state.flags;
  f[`need.${h.id}`] = need;
  f[`need.${h.id}.from`] = day;
  if (from) f[`need.${h.id}.den`] = from;
}
function end(sim: Sim, id: string): void {
  for (const k of ['', '.from', '.den', '.told', '.near', '.said']) delete sim.state.flags[`need.${id}${k}`];
  if (sim.state.flags[`goal.${id}`] && settledOrStead(sim, id)) delete sim.state.flags[`goal.${id}`];
}
const settledOrStead = (sim: Sim, id: string): boolean => settled(sim, id) || D.steads.some((s) => s.id === id);

/** What this morning could bring, and to whom. */
function might(sim: Sim, d: number, list: Hold[], season: Season, n: number, into: number): [Hold, Need, string?][] {
  const out: [Hold, Need, string?][] = [];
  const night = skies(sim, d);
  const year = n >> 2;
  const wind = night.includes('wind') || night.includes('blizzard');
  const deep = season === 'winter' && (night.includes('heavy') || night.includes('blizzard'));
  const rested = (need: Need, h: Hold, days: number): boolean => !flagOf(sim, `did.${need}.${h.id}`) || d - num(sim, `did.${need}.${h.id}`) > days;
  for (const h of list) {
    if (needOf(sim, h.id)) continue;
    if (wind && thatched(sim, h) && rested('roof', h, 12)) out.push([h, 'roof']);
    if (deep && rested('snow', h, 3)) out.push([h, 'snow']);
    const from = season !== 'summer' && h.meat && rested('wolves', h, 14) ? den(sim, h) : null;
    if (from) out.push([h, 'wolves', from]);
    if (season === 'summer' && into >= 1 && into < 4 && h.sheep && num(sim, `did.hay.${h.id}`) <= year) out.push([h, 'hay']);
    const gone = season !== 'winter' && h.sheep && h.pens && rested('stray', h, 9) ? strayed(sim, h, d) : null;
    if (gone) out.push([h, 'stray', gone]);
    if (season === 'autumn' && !h.cuts && num(sim, `did.stack.${h.id}`) <= year) out.push([h, 'stack']);
  }
  return out;
}

/** One morning, out there. */
function dawn(sim: Sim, d: number): void {
  const f = sim.state.flags;
  const c = sim.content;
  const y = yearNow(sim, morning(d));
  if (!y) return;
  const long = c.year!.days;
  const into = Math.floor(y.into / DAY);
  const seed = c.frontier!.seed;
  if (num(sim, 'year.n') !== y.n) {
    f['year.n'] = y.n;
    turned(sim, d, y.season, y.n);
  }
  let list = holds(sim);

  // What has gone on long enough.
  for (const h of list) {
    const need = needOf(sim, h.id);
    if (!need) continue;
    if (d - num(sim, `need.${h.id}.from`) < D.needs[need].lasts || flagOf(sim, `need.${h.id}.den`) === 'led') continue;
    const near = list.filter((q) => q.id !== h.id && !needOf(sim, q.id)).sort((a, b) => Math.hypot(a.at[0] - h.at[0], a.at[1] - h.at[1]) - Math.hypot(b.at[0] - h.at[0], b.at[1] - h.at[1]))[0];
    const by = near && D.needs[need].neighbour && Math.hypot(near.at[0] - h.at[0], near.at[1] - h.at[1]) < 7 ? near : null;
    end(sim, h.id);
    f[`did.${need}.${h.id}`] = need === 'hay' || need === 'stack' ? (y.n >> 2) + 1 : d;
    if (need === 'hay') f[`poor.${h.id}`] = true;
    news(sim, `${need}.${by ? 'by' : 'over'}`, h, d, by?.who);
  }

  // Short, with the snow back: for a while, and then for too long.
  if (y.season === 'winter')
    for (const h of list.filter((q) => q.settled)) {
      if (!lacking(sim, h.id).length) {
        delete f[`short.${h.id}`];
        continue;
      }
      f[`short.${h.id}`] ??= d;
      const days = d - num(sim, `short.${h.id}`);
      if (days >= 3 && sim.state.room !== h.id) {
        end(sim, h.id);
        moveOut(sim, h.id);
        f[`shut.${h.id}`] = d;
        delete f[`short.${h.id}`];
        news(sim, 'shut', h, d, h.who);
      } else if (days >= 2 && !needOf(sim, h.id)) begin(sim, h, 'ill', d);
    }
  // And the spring after, they are back.
  else if (y.season === 'spring' && into >= 1)
    for (const p of places(sim)) if (f[`shut.${p.id}`]) {
      delete f[`shut.${p.id}`];
      moveBack(sim, p.id);
      news(sim, 'back', p, d, p.who);
    }

  list = holds(sim);
  for (const h of list) if (h.settled && num(sim, `back.${h.id}.grown`) && !f[`grew.${h.id}`]) (f[`grew.${h.id}`] = true), news(sim, 'grown', h, d);

  // Something new: one thing in a morning at the most, and never more of them at once than could be answered.
  const roll = (k: number): number => mix(d, k, seed, 7919) / 4294967296;
  const open = list.filter((h) => needOf(sim, h.id)).length;
  if (open < (list.length > 6 ? 3 : 2) && roll(1) < 0.75) {
    const all_ = might(sim, d, list, y.season, y.n, into);
    // Whoever has gone longest without anything is the likeliest, so that it goes round.
    const last = (h: Hold): number => num(sim, `last.${h.id}`);
    // Not the same trouble two mornings running, while there is any other to be had.
    const every = [...new Set(all_.map(([, k]) => k))];
    const kinds = every.length > 1 ? every.filter((k) => k !== f['year.kind']) : every;
    if (all_.length) {
      // Hay, and wood for the winter, are what a summer and an autumn are for.
      const due = kinds.find((k) => k === (into % 2 ? 'hay' : 'stack')) ?? (roll(4) < 0.6 ? kinds.find((k) => k === 'snow') : undefined);
      const kind = due ?? kinds[Math.floor(roll(2) * kinds.length)];
      const of = all_.filter(([, k]) => k === kind).sort((a, b) => last(a[0]) - last(b[0]) || mix(tally(a[0].id), d, 3) - mix(tally(b[0].id), d, 3));
      const [h, need, from] = of[0];
      f[`last.${h.id}`] = d;
      f['year.kind'] = kind;
      begin(sim, h, need, d, from);
      return;
    }
  }
  if (y.season === 'summer' && into >= 1 && into < long - 1 && num(sim, 'year.came') < (y.n >> 2) * 2 + 1 + (into > 2 ? 1 : 0)) comeAlong(sim, d);
}

/** Somebody with nowhere of their own takes an empty place, near a road, and does it up without being asked. */
function comeAlong(sim: Sim, d: number): void {
  const c = sim.content;
  if (!settling(sim)) return;
  const free = places(sim)
    .filter((p) => p.kind !== 'home' && !settled(sim, p.id) && !sim.state.flags[`back.${p.id}.roof`] && sim.state.room !== p.id && !sim.state.rooms[p.id]?.actors.length)
    // Beasts go up after the deer in the summer, and leave a house be; people who have taken one do not.
    .filter((p) => !sim.kept(p.id) || roomOf(c, p.id)!.spawns!.filter((s) => s.post).every((s) => ['wolf', 'bear'].includes(s.kind)))
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  for (const p of free)
    if (moveIn(sim, p.id)) {
      sim.state.flags['year.came'] = num(sim, 'year.came') + 1;
      return news(sim, 'arrived', p, d, p.who);
    }
}

/** A season has come in. */
function turned(sim: Sim, d: number, season: Season, n: number): void {
  const f = sim.state.flags;
  for (const e of D.comes) if (e.season === season && all(sim, e.if)) {
    run(sim, e.do);
    if (e.news) f['country.also'] = e.news;
  }
  if (season === 'summer') for (const k of Object.keys(f)) if (k.startsWith('poor.')) delete f[k];
  if (season === 'spring' && n) for (const h of holds(sim)) if (h.sheep && !f[`poor.${h.id}`]) news(sim, 'lambs', h, d);
  if (season === 'autumn') news(sim, 'taller', { id: 'village' }, d);
  // What was put by in the spring has been burned and eaten; whoever laid in more, or was helped to, has it.
  if (season === 'winter')
    for (const p of lived(sim)) {
      const year = (n >> 2) + 1;
      if (num(sim, `did.stack.${p.id}`) < year || !f[`stood.${p.id}`]) delete f[`back.${p.id}.laid.wood`];
      if (num(sim, `helped.${p.id}`) < year) delete f[`back.${p.id}.laid.food`];
    }
  for (const k of Object.keys(f)) if (season === 'spring' && k.startsWith('stood.')) delete f[k];
}

/** Every second of the game or so: the year begun, the mornings that have gone by, and what was near by and is gone. */
function tick(sim: Sim): void {
  const f = sim.state.flags;
  const year = sim.content.year!;
  const today = daybreaks(sim.state.tick);
  if (!on(sim)) {
    if (!all(sim, year.if)) return;
    f['year.tick'] = morning(today);
    f['year.day'] = today;
    return;
  }
  let d = num(sim, 'year.day');
  if (d < today) {
    // (A saga put by for a month is not told of every day of it.)
    d = Math.max(d, today - 60);
    const was = SEASONS[num(sim, 'year.n') % 4];
    while (d < today) dawn(sim, ++d);
    f['year.day'] = today;
    const now = yearNow(sim)!.season;
    if (now !== was && sim.room.scene.kind === 'outdoor') sim.note(D.turns[now]);
    grow(sim.content, num(sim, 'year.n'));
  }
  for (const h of holds(sim)) {
    const den = needOf(sim, h.id) === 'wolves' && String(f[`need.${h.id}.den`]);
    if (!den || sim.kept(den)) continue;
    // Whoever saw them off is owed for it, and need not have been asked.
    settle(sim, h, 'wolves', sim.state.room === den || !!sim.state.rooms[den]);
    f[`owed.${h.id}`] = true;
    if (sim.state.room === den) sim.note(D.words.freed.replace('%p', h.name));
  }
  const here = sim.state.room;
  if (f['country.at'] !== here) {
    f['country.at'] = here;
    arrived(sim);
  }
}

/** On coming to a place: what is there to be seen is not news any more; and what is wanted a ridge off can be heard. */
function arrived(sim: Sim): void {
  const f = sim.state.flags;
  const id = sim.state.room;
  known(sim, id);
  if (needOf(sim, id)) f[`need.${id}.told`] = true;
  // Whoever has been led home is home.
  if (needOf(sim, id) === 'stray' && sim.p.inv[D.ewe.item]) {
    sim.lose(D.ewe.item);
    f[`need.${id}.den`] = 'home';
    return void see(sim, 'hand');
  }
  const at = parseWild(id);
  if (!at || sim.room.scene.kind !== 'outdoor') return;
  for (const { h } of wanted(sim)) {
    if (f[`need.${h.id}.near`] || f[`need.${h.id}.told`] || Math.abs(h.at[0] - at[0]) + Math.abs(h.at[1] - at[1]) !== 1 || !needOf(sim, h.id)) continue;
    f[`need.${h.id}.near`] = true;
    return sim.note(D.words.near.replace('%p', h.name).replace('%d', ['west', 'east', 'north', 'south'][[[-1, 0], [1, 0], [0, -1], [0, 1]].findIndex(([x, y]) => h.at[0] - at[0] === x && h.at[1] - at[1] === y)]));
  }
}

const sizes = new WeakMap<object, number>();
/** The children are a little taller each season, until they are grown. */
function grow(c: Content, n: number): void {
  for (const id of D.young) {
    const spec = c.chars[id]?.spec;
    if (!spec) continue;
    if (!sizes.has(spec)) sizes.set(spec, spec.size ?? 1);
    spec.size = Math.min(1, sizes.get(spec)! * (1 + 0.02 * Math.min(n, 9)));
  }
}

// ---------------------------------------------------------------------------------------------
// Seeing to it

const carried = (sim: Sim): number => sim.p.inv[sim.content.cold?.fuel ?? 'firewood'] ?? 0;
const costs = (sim: Sim, need: Need): number => (D.needs[need].wood ? sparing(sim, D.needs[need].wood!) : 0);
const draught = (sim: Sim): string | undefined => Object.keys(sim.p.inv).find((id) => sim.p.inv[id] > 0 && D.draughts.some((x) => id === x || (x.endsWith('*') && id.startsWith(x.slice(0, -1)))));
const spelled = (sim: Sim, id: string): boolean => sim.p.spells.includes(id) && sim.p.mp >= (sim.content.spells[id]?.cost ?? 0);
const spark = (sim: Sim): boolean => !!sim.p.inv.flint || !!sim.p.inv.torch || spelled(sim, 'flame');

/** Can it be done here now, this way? */
function can(sim: Sim, need: Need, how: How): boolean {
  if (!D.needs[need].did[how] || !all(sim, [{ quiet: true }])) return false;
  // A ewe that is out is not to be got back from here.
  if (need === 'stray') return flagOf(sim, `need.${sim.state.room}.den`) === 'home';
  if (how === 'hand') return carried(sim) >= costs(sim, need) && (need !== 'wolves' || spark(sim));
  if (how === 'draught') return !!draught(sim);
  if (how === 'veth' || how === 'sol') return sim.p.words.includes(`word:${how}`);
  return spelled(sim, how) && (need !== 'roof' || carried(sim) > 0);
}

/** It is over, and by the player's doing. */
function settle(sim: Sim, h: Hold, need: Need, theirs: boolean): void {
  const f = sim.state.flags;
  const y = (num(sim, 'year.n') >> 2) + 1;
  end(sim, h.id);
  f[`did.${need}.${h.id}`] = need === 'hay' || need === 'stack' ? y : num(sim, 'year.day');
  if (!theirs) return;
  news(sim, `${need}.yours`, h, num(sim, 'year.day'), h.who);
  f[`helped.${h.id}`] = y;
  if (need === 'stack' && h.settled) {
    f[`stood.${h.id}`] = true;
    f[`back.${h.id}.laid.wood`] = sim.content.settle!.laid.wood;
  }
}

/** Do what is wanted here. True if there was anything, whether or not it could be done. */
function see(sim: Sim, how: How): boolean {
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  if (!h || !need) return false;
  const def = D.needs[need];
  if (!def.did[how]) return false;
  if (!all(sim, [{ quiet: true }])) return sim.say(sim.content.settle!.words.busy), true;
  if (!can(sim, need, how)) {
    if (need === 'stray') return sim.say(fill(sim, def.look, h)), true;
    if (how === 'hand' && need === 'wolves' && carried(sim) >= costs(sim, need)) sim.say(sim.content.settle!.words.noSpark);
    else if (how === 'hand') sim.say(D.words.noWood.replace('%n', costs(sim, need) === 1 ? 'an armful' : 'two armfuls'));
    else if (how === 'draught') sim.say(D.words.noDraught);
    else return false;
    return true;
  }
  if (how === 'hand' && costs(sim, need)) sim.lose(sim.content.cold?.fuel ?? 'firewood', costs(sim, need));
  if (how === 'mend' && need === 'roof') sim.lose(sim.content.cold?.fuel ?? 'firewood', 1);
  if (how === 'draught') sim.lose(draught(sim)!);
  if (how === 'mend' || how === 'flame') sim.p.mp -= sim.content.spells[how].cost;
  if (how === 'hand') sim.passTime(def.takes);
  const said = fill(sim, turn(sim, `${need}.${how}`, def.did[how]!), h);
  settle(sim, h, need, true);
  sim.sound('take');
  sim.muster();
  if (sim.rs.actors.some((a) => a.id === `npc:${h.who}`)) sim.say(`${said}\n\n${thank(sim, h)}`);
  else {
    sim.state.flags[`owed.${h.id}`] = true;
    sim.say(said);
  }
  if (how === 'hand' && def.skill) gainSkill(sim, def.skill, 10);
  gainSkill(sim, 'speech', 6);
  return true;
}

/** The next way of telling something that has several, so that the same is not told twice running. */
function turn(sim: Sim, key: string, lines: string[]): string {
  const n = num(sim, `way.${key}`);
  sim.state.flags[`way.${key}`] = n + 1;
  return lines[n % lines.length];
}

/** Thanks, and whatever they have to give with it. */
function thank(sim: Sim, h: Hold): string {
  const f = sim.state.flags;
  delete f[`owed.${h.id}`];
  const how = manner(sim, h.who);
  const gift = h.gives && sim.fits(h.gives) ? h.gives : null;
  if (gift) sim.give(gift);
  return `${turn(sim, `thanks.${how}`, D.thanks[how]).replaceAll('%w', nameOf(sim, h.who).split(' ')[0])}${gift ? ` ${D.words.gift.replace('%s', sim.named(gift, 1))}` : ''}`;
}

function fill(sim: Sim, text: string, h: Hold, by?: string): string {
  const den = flagOf(sim, `need.${h.id}.den`);
  const from = typeof den === 'string' ? roomOf(sim.content, den) : null;
  const to = typeof den === 'string' ? parseWild(den) : null;
  return cap(text.replaceAll('%w', nameOf(sim, h.who).split(' ')[0]).replaceAll('%p', h.name).replaceAll('%n', by ? nameOf(sim, by) : '').replaceAll('%e', to ? ['north', 'south', 'west', 'east'][to[1] < h.at[1] ? 0 : to[1] > h.at[1] ? 1 : to[0] < h.at[0] ? 2 : 3] : 'somewhere').replaceAll('%k', from ? from.name.replace(/^The /, 'the ') : 'the hills'));
}

// ---------------------------------------------------------------------------------------------
// Telling

const whereIs = (sim: Sim, h: { at: [number, number] }): string => {
  const [x, y] = cellOf(sim.content, sim.state.room) ?? [0, 0];
  return wayTo(h.at[0] - x, h.at[1] - y);
};
const oneOf = (sim: Sim, who: string, lines: string[]): string => {
  const fresh = lines.filter((t) => !sim.spoken.some((s) => s.includes(t.slice(-24))));
  const from = fresh.length ? fresh : lines;
  return from[mix(tally(who), num(sim, 'year.day'), 11) % from.length];
};
const tellingOf = (sim: Sim, h: Hold, what: Wanting): string => fill(sim, turn(sim, `told.${what}`, what === 'wood' || what === 'food' ? D.short[what] : D.needs[what].told), h);

/** Told of somewhere that wants something, it is on the map. */
function heardOf(sim: Sim, h: Hold): void {
  const f = sim.state.flags;
  f[`need.${h.id}.told`] = true;
  if (h.id !== sim.state.room) f[`goal.${h.id}`] = h.id;
}

/** A thing that has happened, in words, or nothing if it is not so any more. */
function happened(sim: Sim, item: string): string | null {
  const [kind, id, , who] = item.split('|');
  if (kind === 'taller') return turn(sim, kind, D.news.taller);
  const p = placeOn(sim, id);
  const h = holds(sim).find((x) => x.id === id) ?? (p && { id, who: p.who, at: [p.x, p.y] as [number, number], name: calledIn(sim, p), sheep: false, pens: false, meat: false, cuts: false, settled: false });
  if (!h) return null;
  const [need, how] = kind.split('.') as [Need, string | undefined];
  if (how) return fill(sim, turn(sim, kind, how === 'by' ? D.needs[need].neighbour! : how === 'yours' ? D.needs[need].yours : D.needs[need].over), h, who);
  if (kind === 'shut' && !flagOf(sim, `shut.${id}`)) return null;
  return fill(sim, turn(sim, kind, D.news[kind as keyof CountryDef['news']]), h, who);
}

/** What somebody has to say of all this, first thing, when they are spoken to. */
function greet(sim: Sim, def: CharDef): string | null {
  if (!on(sim)) return null;
  const f = sim.state.flags;
  const who = def.id;
  const road = walking(sim).find((w) => w.who === who && w.room === sim.state.room);
  if (road) return fill(sim, D.carries.says[manner(sim, who)].replaceAll('%g', D.carries.load[road.want]).replaceAll('%b', road.to.name), road.from);
  const own = holdAt(sim);
  const mine = own?.who === who ? own : null;
  if (mine && f[`owed.${mine.id}`]) return thank(sim, mine);
  const day = num(sim, 'year.day');
  if (num(sim, `said.${who}`) === day) return null;
  // Their own trouble is told once, and is there to be seen after that.
  if (mine && needOf(sim, mine.id) && !f[`need.${mine.id}.said`]) return (f[`said.${who}`] = day), (f[`need.${mine.id}.said`] = true), ownWord(sim, mine);
  if (!sim.content.tidings?.manner[who] && !sim.content.settle?.talk.manner[who]) return null;
  // Word of a place takes a day to get about, and nobody brings somebody word of their own house.
  const want = wanted(sim).find(({ h, from }) => h.who !== who && !f[`need.${h.id}.told`] && from < day);
  const frames = D.frames[manner(sim, who)];
  const put = (t: string, F: string, h?: Hold): string => framed(sim, def, t, F, h);
  if (want) {
    f[`said.${who}`] = day;
    heardOf(sim, want.h);
    return put(oneOf(sim, who, frames.need), tellingOf(sim, want.h, want.what), want.h);
  }
  if (f['country.also'] && !mine) {
    const text = String(f['country.also']);
    delete f['country.also'];
    f[`said.${who}`] = day;
    return put(oneOf(sim, who, frames.news), text);
  }
  for (const item of unsaid(sim)) {
    const [kind, id, on_, by] = item.split('|');
    if (by === who || mine?.id === id || (kind.endsWith('.yours') && Number(on_) >= day)) continue;
    const text = happened(sim, item);
    known(sim, id, kind);
    if (!text) continue;
    f[`said.${who}`] = day;
    return put(oneOf(sim, who, frames.news), text);
  }
  return null;
}

const framed = (sim: Sim, def: CharDef, t: string, F: string, h?: Hold): string => t.replaceAll('%F', F).replaceAll('%w', def.name.replace(/ the .*$/, '')).replaceAll('%d', h ? whereIs(sim, h) : '');

const ownWord = (sim: Sim, h: Hold): string => fill(sim, D.needs[needOf(sim, h.id)!].own[manner(sim, h.who)], h);

/** What word has got about of: whatever has been wanted since before this morning, the oldest first. */
const heard = (sim: Sim): ReturnType<typeof wanted> => wanted(sim).filter(({ from }) => from < num(sim, 'year.day'));

/** Somebody asked what people are saying: the oldest of it that has not been told yet, or else the oldest. */
function gossip(sim: Sim, who: string): void {
  const all_ = heard(sim);
  const first = all_.find(({ h }) => !flagOf(sim, `need.${h.id}.told`)) ?? all_[0];
  const def = sim.content.chars[who];
  if (!first || !def) return;
  heardOf(sim, first.h);
  sim.say(framed(sim, def, oneOf(sim, who, D.frames[manner(sim, who)].need), tellingOf(sim, first.h, first.what), first.h), def.name);
}

/** The Elder, asked for work once there is none but this. */
function marta(sim: Sim, who: string): void {
  const all_ = heard(sim);
  const first = all_.find(({ h }) => !flagOf(sim, `need.${h.id}.told`)) ?? all_[0];
  if (!first) return sim.say(D.words.martaNone, who);
  heardOf(sim, first.h);
  sim.say(D.words.marta.replace('%F', tellingOf(sim, first.h, first.what)).replace('%d', whereIs(sim, first.h)) + (all_.length > 1 ? ` ${D.words.martaMore}` : ''), who);
}

/** What is to be seen here of any of it. */
function look(sim: Sim): string {
  if (!on(sim)) return '';
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  const out: string[] = [];
  if (h && need) out.push(fill(sim, D.needs[need].look, h));
  else if (h && walking(sim).some((w) => w.who === h.who)) out.push(D.words.away.replace('%w', nameOf(sim, h.who)));
  const e = ewe(sim, sim.state.room);
  if (e) out.push(D.ewe.look.replace('%p', holdAt(sim, e.h)?.name ?? ''));
  for (const w of walking(sim)) if (w.room === sim.state.room && sim.rs.actors.some((a) => a.id === `npc:${w.who}`)) out.push(D.carries.look.replace('%w', nameOf(sim, w.who)).replace('%g', D.carries.load[w.want]).replace('%b', w.to.name));
  return out.join(' ');
}

// ---------------------------------------------------------------------------------------------
// The roads

interface Walk { who: string; room: string; want: Want; from: Hold; to: Hold }
const walks = new WeakMap<Sim, { key: string; all: Walk[] }>();
/** Who is out on the roads at this hour with something for somebody, and where they have got to: there by noon and home again before dark. */
function walking(sim: Sim): Walk[] {
  if (!on(sim)) return [];
  const t = sim.state.tick;
  const day = Math.floor(t / DAY + 0.12);
  const hour = t / DAY + 0.12 - day;
  if (hour < 0.12 || hour > 0.52) return [];
  const at = Math.floor(((hour - 0.12) / 0.4) * 24);
  const key = `${day}|${at}|${flagOf(sim, 'back.n')}|${flagOf(sim, 'year.day')}`;
  const was = walks.get(sim);
  if (was?.key === key) return was.all;
  const list = new Map(holds(sim).map((h) => [h.id, h]));
  const out: Walk[] = [];
  for (const [id, got] of supply(sim))
    for (const [want, by] of Object.entries(got) as [Want, string][]) {
      const [from, to] = [list.get(by), list.get(id)];
      if (!from || !to || out.some((w) => w.who === from.who) || needOf(sim, from.id) || mix(tally(by), tally(id), day, 17) % 2) continue;
      const path = roadBetween(sim, by, id);
      if (!path || path.length < 3) continue;
      const there = at < 12 ? at / 12 : 2 - at / 12;
      const room = path[Math.max(1, Math.min(path.length - 2, Math.floor(there * path.length)))];
      out.push({ who: from.who, room, want, from, to });
    }
  walks.set(sim, { key, all: out });
  return out;
}

/** Somebody met on the road, to stand in a place beside whoever is always there. */
const passing = (sim: Sim, id: string): NpcDef[] => (settledOrStead(sim, id) ? [] : walking(sim).filter((w) => w.room === id).slice(0, 1).map((w) => ({ char: w.who, x: 196, y: 141, wander: [150, 136, 230, 145] as [number, number, number, number] })));

// ---------------------------------------------------------------------------------------------
// The picture

function parts(sim: Sim, id: string): { props?: PropDef[]; layers?: LayerDef[] }[] {
  if (!on(sim)) return [];
  const need = needOf(sim, id);
  const y = yearNow(sim)!;
  const props: PropDef[] = [];
  const stands = ewe(sim, id);
  if (stands) return [{ props: [{ t: 'sheep', x: stands.at[0], y: stands.at[1], seed: 3 }] }];
  const h = houseOf(sim.content, id);
  const hold = holdAt(sim, id);
  if (!hold) return [];
  if (h && need === 'roof') props.push({ t: 'roofgap', x: h.x, y: h.y, w: h.w });
  if (h && need === 'snow') props.push({ t: 'doordrift', x: h.x, y: h.y, w: h.w });
  if (need === 'hay' && hold.settled) for (const [dx, dy] of [[0, 0], [22, 4], [44, -1]]) props.push({ t: 'haystack', x: 128 + dx, y: 119 + dy, r: 7 });
  if (hold.sheep && hold.settled && num(sim, `did.hay.${id}`) === (y.n >> 2) + 1 && !flagOf(sim, `poor.${id}`)) props.push({ t: 'haystack', x: 158, y: 117, r: 12 });
  if (hold.sheep && y.season === 'spring' && y.n && !flagOf(sim, `poor.${id}`)) {
    const pen = roomOf(sim.content, id)!.scene.when?.flatMap((w) => w.props ?? []).find((p) => p.t === 'sheeppen');
    for (const [x, seed] of pen ? [[pen.x - 46, 1], [pen.x + 46, -1]] : [[64, 1], [88, -1]]) props.push({ t: 'lamb', x, y: (pen?.y ?? 141) + 3 + 2 * seed, seed });
  }
  return props.length ? [{ props }] : [];
}

/** A ewe that has strayed to here, whose she is and where she stands. */
function ewe(sim: Sim, id: string): { h: string; at: [number, number] } | null {
  const h = on(sim) && Object.keys(sim.state.flags).find((k) => k.endsWith('.den') && sim.state.flags[k] === id && sim.state.flags[k.slice(0, -4)] === 'stray');
  const at = h && clearSpot(roomOf(sim.content, id)!);
  return h && at ? { h: h.slice(5, -4), at } : null;
}

/** She comes along, and is to be taken home. */
function lead(sim: Sim): boolean {
  const e = ewe(sim, sim.state.room);
  if (!e) return false;
  if (!all(sim, [{ quiet: true }])) return sim.say(sim.content.settle!.words.busy), true;
  sim.state.flags[`need.${e.h}.den`] = 'led';
  sim.state.flags[`need.${e.h}.told`] = true;
  sim.state.flags[`goal.${e.h}`] = e.h;
  sim.give(D.ewe.item);
  sim.sound('take');
  sim.say(D.ewe.took.replaceAll('%p', holdAt(sim, e.h)!.name));
  return true;
}

/** Snow drifted against the front of a house, to the latch of the door. */
function doordrift(sc: Scene, p: PropDef): void {
  const w = p.w ?? 64;
  const door = p.x + Math.round(w * 0.42) + 8;
  for (let x = p.x - 6; x <= p.x + w + 4; x++) {
    const top = 21 * Math.exp(-(((x - door) / (w * 0.3)) ** 2)) + 5 + 2 * Math.sin(x * 0.4);
    for (let k = 0; k < top; k++) sc.put(x, p.y + 3 - k, R.snow, 0.72 + 0.22 * (k / top) + (k > top - 2 ? 0.08 : 0), p.y + 3);
  }
}

/** Born this spring. */
function lamb(sc: Scene, p: PropDef): void {
  const { x, y } = p;
  const dir = (p.seed ?? 0) > 0 ? -1 : 1;
  for (const lx of [-3, 3]) for (let k = 1; k <= 3; k++) sc.put(x + lx, y - k, R.fur, 0.2, y);
  for (let py = y - 8; py <= y - 3; py++) for (let px = x - 5; px <= x + 5; px++) if (((px - x) / 4.8) ** 2 + ((py - (y - 5)) / 2.8) ** 2 < 1) sc.put(px, py, R.white, 0.96 - 0.03 * (px - x) - 0.06 * hash2(px, py, 97), y);
  for (let py = -9; py <= -6; py++) for (let px = 4; px <= 7; px++) sc.put(x + dir * px, y + py, R.fur, 0.3, y);
}

// ---------------------------------------------------------------------------------------------
// The words for it

const HOWS: How[] = ['hand', 'mend', 'flame', 'veth', 'sol', 'draught'];

/** Typed at a place where something is wanted. True if this was about it, and is answered. */
function line(sim: Sim, typed: string): boolean {
  if (!on(sim)) return false;
  const l = typed.trim().toLowerCase().replace(/[?.!]+$/, '');
  if (/^(?:take|lead|get|catch|fetch|bring|call|pull|herd|drive|give \S+ (?:to|a)|come|coax|use rope on)\b.*\b(?:ewe|sheep)\b/.test(l) && lead(sim)) return true;
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  if (!h || !need) return false;
  const def = D.needs[need];
  if (/^(?:veth|sol)$/.test(l) || /^(?:say|speak|shout) (?:veth|sol)$/.test(l)) {
    const word = l.slice(l.search(/veth|sol/)) as 'veth' | 'sol';
    return can(sim, need, word) && see(sim, word);
  }
  const at = /^(?:look(?: at)?|l|x|examine|inspect|check) (?:the |their |her |his )?([a-z ]+)$/.exec(l)?.[1];
  if (at && def.seen?.test(at)) return sim.say(fill(sim, def.look, h)), true;
  // What they need is what is wrong.
  if (/^what(?:'s|s| is| does| do| would)?\b.*\b(?:need|needs|want|wants|wrong|matter|the trouble|to be done)\b/.test(l)) return sim.say(fill(sim, `${def.look} ${D.words.page}`, h).replace('%s', def.label.replace(/ \(.*$/, '').replace(/^./, (ch) => ch.toLowerCase()))), true;
  const spell = /^(?:cast |use )?(mend|flame)\b(?: (?:at|on|over|the|her|his|their|[a-z' -]+))*$/.exec(l);
  if (spell && def.did[spell[1] as How] && sim.p.spells.includes(spell[1]) && (/^(?:cast|use) /.test(l) || spell[1] === 'flame' || !carried(sim) || need !== 'roof') && /\b(?:roof|thatch|hole|snow|drift|door|house|hut|them|him|her|people)\b|^(?:cast |use )?(?:mend|flame)$/.test(l + (l.includes(h.who) ? ' them' : '')) && can(sim, need, spell[1] as How)) return see(sim, spell[1] as How);
  if (/^(?:help|help out|lend a hand|give (?:them|him|her) a hand|help (?:them|him|her|the people|out here|with it|with that|with this))$/.test(l) || l === `help ${h.who}` || def.like.test(l)) return see(sim, def.did.hand ? 'hand' : 'draught');
  return false;
}

/** The country's own questions, for a condition: see CountryWorks. */
function test(sim: Sim, what: string): boolean {
  if (!on(sim)) return false;
  const [key, arg, how] = what.split(':');
  if (key === 'on') return true;
  if (key === 'season') return yearNow(sim)!.season === arg;
  if (key === 'word') return heard(sim).length > 0;
  if (key === 'ewe') return !!ewe(sim, sim.state.room) && all(sim, [{ quiet: true }]);
  if (key === 'out') return walking(sim).some((w) => w.who === arg);
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  if (key === 'need') return arg ? need === arg : !!need;
  if (key === 'do') return need === arg && can(sim, need as Need, how as How);
  // The wood for it could be broken here.
  if (key === 'short') return !!need && carried(sim) < costs(sim, need) && !!D.needs[need].did.hand && treesHere(sim) && all(sim, [{ quiet: true }]);
  return false;
}

/** What is on the buttons for it. */
function offers(): { label: string; say: string; if: Cond[] }[] {
  const by: Partial<Record<How, [string, string]>> = { mend: ['with the Mend spell', 'cast mend'], flame: ['with Flame', 'cast flame'] };
  return (Object.keys(D.needs) as Need[]).flatMap((need) => {
    const def = D.needs[need];
    // (A ewe is brought home, and there is nothing to do there.)
    if (need === 'stray') return [{ label: def.label, say: def.say, if: [{ country: 'ewe' }] as Cond[] }];
    const first = def.did.hand ? 'hand' : 'draught';
    return HOWS.filter((how) => def.did[how]).flatMap((how) => {
      if (how === first) return [{ label: def.label, say: def.say, if: [{ country: `do:${need}:${how}` }] as Cond[] }];
      const w = by[how];
      return w ? [{ label: `${def.label.replace(/ \(.*$/, '')} ${w[0]}`, say: w[1], if: [{ country: `do:${need}:${how}` }, { not: { country: `do:${need}:${first}` } }] as Cond[] }] : [];
    });
  }).concat([{ label: 'Break some wood', say: 'break a branch', if: [{ country: 'short' }] }]);
}

/** Somebody comes back to the game. What went on while they were gone is a morning like any other: found out by going, or by asking. */
function back(sim: Sim, night: boolean): string | null {
  if (!on(sim)) return null;
  const slept = night && !sim.p.dead && !sim.rs.actors.some((a) => threat(sim, a));
  if (slept) {
    sim.passTime(morning(daybreaks(sim.state.tick) + 1) + 400 - sim.state.tick);
    // (Wherever they were, it was not standing in the snow.)
    warm(sim, 100);
    sim.enterRoom(sim.state.room, sim.p.x, sim.p.y);
    tick(sim);
  }
  const y = yearNow(sim)!;
  const day = D.words.day.replace('%n', D.words.nth[Math.min(D.words.nth.length - 1, Math.floor(y.into / DAY))]).replace('%s', y.season);
  return slept ? `${day} ${D.words.since}` : `${sim.room.name}. ${day}`;
}

/** Set the country going, by a game's own words for it. */
export function works(content: Content, def: CountryDef): CountryWorks {
  D = def;
  content.items[def.ewe.item] ??= { id: def.ewe.item, weight: 0, name: 'strayed ewe', nouns: ['sheep'], kind: 'misc', keep: def.words.keep, look: def.words.led };
  Object.assign(PROPS, { doordrift: { draw: doordrift }, lamb: { draw: lamb, shadow: (sc: Scene, p: PropDef): void => void sc.shadowEllipse(p.x + 2, p.y + 1, 5, 1.6) } });
  content.offers = [...(content.offers ?? []), ...offers()];
  return {
    tick,
    greet,
    look,
    parts,
    things: (sim, id) => {
      const e = ewe(sim, id);
      return e ? [{ id: 'strayed', nouns: ['sheep'], x: e.at[0], y: e.at[1] + 1, reach: 400, look: D.ewe.look.replace('%p', holdAt(sim, e.h)?.name ?? ''), try: [D.needs.stray.say] }] : [];
    },
    // One short, in the pen.
    drawn: (sim, id, p) => (p.t === 'sheeppen' && on(sim) && needOf(sim, id) === 'stray' ? { ...p, seed: 1 } : p.t === 'sheep' && p.seed === 4 && id === 'farm' && on(sim) && needOf(sim, id) === 'stray' ? null : p),
    passing,
    test,
    line,
    marta,
    gossip,
    key: (sim, id) => {
      if (!on(sim)) return '';
      const need = needOf(sim, id);
      if (ewe(sim, id)) return '!ewe';
      return `${need ? `!${need}` : ''}${num(sim, `did.hay.${id}`) ? `~${flagOf(sim, `poor.${id}`) ? 'p' : ''}${num(sim, 'year.n')}` : ''}${num(sim, 'year.n') >= 4 ? `+${num(sim, 'year.n') % 4}` : ''}`;
    },
    ails: (sim, id) => {
      const h = on(sim) && needOf(sim, id) ? holdAt(sim, id) : undefined;
      return h ? { own: ownWord(sim, h), look: fill(sim, D.needs[needOf(sim, id)!].look, h) } : null;
    },
    season: (sim, who) => (on(sim) ? D.season[manner(sim, who)][yearNow(sim)!.season] : null),
    back,
    journal: (sim) => {
      if (!on(sim)) return [];
      return wanted(sim).filter(({ h }) => !h.settled && flagOf(sim, `need.${h.id}.told`)).flatMap(({ h, what }) => [cap(h.name), `  ${tellingOf(sim, h, what)}.`, '']);
    },
  };
}
