// The country getting on by itself, once the story is over and the year goes round (Content.year).
//
// Some of it goes on before the end as well, from the time there are houses to be lived in again:
// people take chills, cut themselves, run out of iron and hides, and loads stand waiting on the weather
// (EARLY). A draught that does somebody good is learned by them, and after that they brew it for each other.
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
//   neighbours                how many times the player has seen to something for somebody
//   helped.<room>, poor.<room>, short.<room>, shut.<room>, owed.<room>
//   need.<room>.got / .for    how much of what is wanted has been given already; and what a load that is late is of
//   cold.<room>               the morning a load that never came was given up on, or a chill left to turn
//   taught.<kind>             the morning people learned from the player what to brew for it
//   country.news              what has happened that the player has not been told: "kind|room|day|who;"

import { mark } from './asked';
import { knownOf, learn } from './brew';
import { deadwood, warm } from './cold';
import { threat } from './combat';
import { cellOf, depthOf, keptAt, parseWild, placeAt, roomOf, wildId } from './frontier';
import { placeNow } from './home';
import { regarded } from './goals';
import { gainSkill, sparing } from './growth';
import { hash2, mix } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import { awayWords, comers, crosses, fretful, idleAt, litUp, marketDay, outWorking, plan, raiseArrived, raiseBack, raiseChores, raiseDawn, raiseDrawn, raiseJournal, raiseKey, raiseLine, raiseLook, raiseSays, raiseNews, raiseOffers, raiseParts, raiseTest, raiseThings, retell, smokes, spared, speaks, workers, type RaiseDef } from './raise';
import { all, run } from './rules';
import type { Scene } from './scene';
import { calledIn, clearSpot, houseOf, lacking, lived, moveBack, moveIn, moveOut, nameOf, placeOn, places, roadBetween, settled, settling, shortOf, supply, wintry } from './settle';
import { daybreaks, type Sim } from './sim';
import { brought, culled, dayOf, how as stocked, market, regrown, remark, shelves, stock, thin, thinNear, toldOf, type Good, type StoresDef } from './stores';
import { SEASONS, yearNow, type Season } from './thaw';
import type { ActorState, CharDef, Cond, Content, CountryWorks, Effect, LayerDef, NpcDef, PropDef, SkyKind, Want } from './types';
import { cap, ways } from './voice';
import { skyAt } from './weather';

const DAY = 9600;

export type Need = 'roof' | 'hay' | 'stack' | 'snow' | 'wolves' | 'ill' | 'stray' | 'chill' | 'cut' | 'breath' | 'nerves' | 'shy' | 'dark' | 'hides' | 'iron' | 'larder' | 'late';
/** What can come to people while the long winter still holds. */
const EARLY: Need[] = ['ill', 'chill', 'cut', 'breath', 'nerves', 'shy', 'dark', 'hides', 'iron', 'larder', 'late'];
/** Something of theirs that has got to be fetched from somewhere, and brought home. */
const FETCHED: Need[] = ['stray', 'late'];
/** What is wanted at a place: one of those, or what people out there can always run short of. */
type Wanting = Need | Want;
/** The two of them that people go to for news of what is wanted, and a sentence from each. */
type Told = Record<'marta' | 'halla', string>;
/** The ways of seeing to something that are not simply the work of it. */
type How = 'hand' | 'mend' | 'flame' | 'light' | 'veth' | 'sol' | 'iska' | 'orun' | 'draught' | 'goods';
const SPOKEN = ['veth', 'sol', 'iska', 'orun'] as const;

export interface NeedDef {
  /** Seen from the road, for LOOK; and looked at by any of these names. */
  look: string;
  seen?: RegExp;
  /** As each of those who hear everything tells of it, without its stop. (Whoever it has come to says it in their own words, their voice's `in.*`; and anybody else says only that they would look in there, their voice's `need`.) */
  told: Told;
  /** On the button, and what that types. */
  label: string;
  say: string;
  /** What it takes: armfuls of wood, and time. */
  wood?: number;
  takes: number;
  skill?: string;
  /** What a draught for it has to do (any one of these), and two plants that make one, as people tell it. */
  brew?: string | string[];
  cure?: [string, string];
  /** Things that would do, what each of them counts for, and how much is wanted in all. */
  goods?: Record<string, number>;
  worth?: number;
  /** Armfuls of wood that would do instead, on a fire. */
  fire?: number;
  /** What is told of it where people have learned from the player what to brew. */
  taught?: string[];
  /** What is told of doing it, by each way it can be done. */
  did: Partial<Record<How, string[]>>;
  /** Whoever it is seen to for goes straight to sleep: there are no thanks till morning. */
  sleeps?: true;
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
  /** What the village itself runs short of, or has the matter with it. `good`: which of its stores it goes by. */
  town: { id: string; who: string; need: Need; good?: Good; name: string; gives: string; look?: string; told?: Told; did?: Partial<Record<How, string>> }[];
  /** A load that is waiting on the weather, and the carrying of it. */
  load: { item: string; weight: number } & Record<'look' | 'took' | 'held' | 'has' | 'full' | 'lies', string>;
  /** Ground that has been hunted out. `bare`: with no snow on it. */
  thin: Record<'look' | 'bare' | 'note', string> & { told: string[] };
  /** Trades that keep sheep; and those with anything about the yard that a wolf would come down for. */
  sheep: string[];
  /** What a ewe is that has strayed, once she is led; and as she stands, out there. */
  ewe: { item: string; look: string; took: string };
  meat: string[];
  needs: Record<Need, NeedDef>;
  /** Running short, as it is told; and the end of it. */
  short: Record<Want, Told>;
  news: Record<'arrived' | 'shut' | 'back' | 'grown' | 'lambs' | 'taller', string[]>;
  /** What is said of each season as it comes in. */
  turns: Record<Season, string>;
  /** What else comes with a season, the first time it comes round. */
  comes: { season: Season; if: Cond[]; do: Effect[]; news?: string }[];
  /** Children, who grow. */
  young: string[];
  /** The draughts that do somebody ill some good. */
  draughts: string[];
  carries: { look: string; load: Record<Want, string> };
  /** The two who say outright what is wanted: how they begin. */
  tells: Told;
  words: Record<'asleep' | 'cure' | 'cureAlso' | 'cureClear' | 'cureBare' | 'cureMore' | 'whichSay' | 'whichAsk' | 'whichPlain' | 'whichStrong' | 'whichNone' | 'lastSay' | 'lastAsk' | 'lastAll' | 'lastHalf' | 'lastKeep' | 'halved' | 'keptBack' | 'easedLook' | 'strong' | 'noBrew' | 'noGoods' | 'more' | 'loadKeep' | 'sent' | 'sendNobody' | 'sendSilver' | 'gift' | 'noWood' | 'noDraught' | 'near' | 'nearby' | 'hasLoad' | 'hasEwe' | 'chore' | 'carrying' | 'leading' | 'freed' | 'marta' | 'martaNone' | 'martaMore' | 'page' | 'away' | 'keep' | 'led' | 'day' | 'since', string> & { nth: string[] };
}

let D: CountryDef;

export interface Hold {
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
  trade: string;
  /** In the village, and with only the one thing it could want. */
  town?: CountryDef['town'][number];
}
/** What the people of the old steadings do for a living. */
const OLD: Record<string, string> = { eyvind: 'herder', gorm: 'herder', brekka: 'hunter', ivar: 'hunter', runa: 'healer' };

const flagOf = (sim: Sim, k: string): string | number | boolean | undefined => sim.state.flags[k];
const num = (sim: Sim, k: string): number => Number(flagOf(sim, k) ?? 0);
const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
/** The tick a morning came at. */
const morning = (d: number): number => Math.ceil((d - 0.18) * DAY);
const on = (sim: Sim): boolean => typeof flagOf(sim, 'year.tick') === 'number';
/** Is it still the long winter, with houses in it to be lived in again? */
const early = (sim: Sim): boolean => !on(sim) && settling(sim) && wintry(sim);
/** Does anything come to anybody of a morning? */
const going = (sim: Sim): boolean => on(sim) || (typeof flagOf(sim, 'year.day') === 'number' && early(sim));

/** Everybody who lives out there, the old steadings and the new, as things stand this morning. */
export function holds(sim: Sim): Hold[] {
  const c = sim.content;
  const out: Hold[] = [];
  for (const s of D.steads) {
    const room = roomOf(c, s.id);
    const who = s.who.find((w) => room?.npcs?.some((n) => n.char === w && all(sim, n.if)));
    if (who) out.push({ id: s.id, who, at: cellOf(c, s.id)!, name: s.name ?? room!.name.replace(/^The /, 'the '), sheep: !!s.sheep, pens: !s.pens || all(sim, s.pens), meat: true, cuts: false, settled: false, gives: s.gives, trade: OLD[who] ?? '' });
  }
  for (const p of lived(sim)) {
    if (p.kind === 'home') continue;
    const trade = c.settle!.trades[p.trade];
    out.push({ id: p.id, who: p.who, at: [p.x, p.y], name: calledIn(sim, p), sheep: D.sheep.includes(p.trade), pens: true, meat: D.meat.includes(p.trade), cuts: trade.gives === 'wood', settled: true, gives: trade.sells?.[0]?.item, trade: p.trade });
  }
  return out;
}
/** What the village has the matter with it, as somebody there would be asked about it: none, where whoever it is is not at home. */
function townFolk(sim: Sim, t: CountryDef['town'][number]): Hold | null {
  const room = roomOf(sim.content, t.id);
  if (!room?.npcs?.some((n) => n.char === t.who && all(sim, n.if))) return null;
  return { id: t.id, who: t.who, at: cellOf(sim.content, t.id)!, name: t.name, sheep: false, pens: false, meat: false, cuts: false, settled: false, gives: t.gives, trade: '', town: t };
}
/** Those of the village that want something now. */
const inTown = (sim: Sim): Hold[] => D.town.filter((t) => flagOf(sim, `need.${t.id}`) === t.need).flatMap((t) => townFolk(sim, t) ?? []);
const holdAt = (sim: Sim, id = placeNow(sim)): Hold | undefined => holds(sim).find((h) => h.id === id) ?? inTown(sim).find((h) => h.id === id);
/** What is to be seen of it, and what is told, there. */
const lookOf = (sim: Sim, h: Hold, need: Need): string => `${h.town?.look ?? D.needs[need].look}${flagOf(sim, `need.${h.id}.eased`) ? ` ${D.words.easedLook}` : ''}`;
/** Troubles that go from one house to the next; and those a house that has been dosed well is safe from, for a while. */
const GOES_ROUND: Need[] = ['chill', 'ill', 'breath'];
const OF_THE_BODY: Need[] = [...GOES_ROUND, 'cut', 'nerves'];
const HALE = 24;
const hale = (sim: Sim, id: string, d: number): boolean => !!flagOf(sim, `hale.${id}`) && d - num(sim, `hale.${id}`) < HALE;
export const needOf = (sim: Sim, id: string): Need | null => (flagOf(sim, `need.${id}`) as Need | undefined) || null;

/** All that is wanted anywhere, the longest first. */
function wanted(sim: Sim): { h: Hold; what: Wanting; from: number }[] {
  const out: { h: Hold; what: Wanting; from: number }[] = [];
  for (const h of holds(sim)) {
    const need = needOf(sim, h.id);
    if (need) out.push({ h, what: need, from: num(sim, `need.${h.id}.from`) });
    else if (h.settled && num(sim, `short.${h.id}`)) out.push(...lacking(sim, h.id).slice(0, 1).map((what) => ({ h, what, from: num(sim, `short.${h.id}`) })));
  }
  for (const h of inTown(sim)) out.push({ h, what: h.town!.need, from: num(sim, `need.${h.id}.from`) });
  return out.sort((a, b) => a.from - b.from);
}

// ---------------------------------------------------------------------------------------------
// A morning

export function news(sim: Sim, kind: string, h: { id: string }, day: number, who = ''): void {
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
export const skies = (sim: Sim, d: number): SkyKind[] => {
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
      if (!(dx || dy) || depthOf(c, x, y) < 1 || !keptAt(c, x, y) || !sim.kept(id)) continue;
      const pack = roomOf(c, id)!.spawns!.filter((s) => s.post);
      if (!pack.every((s) => c.enemies[s.kind]?.spec.body === 'wolf')) continue;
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

export function begin(sim: Sim, h: Hold, need: Need, day: number, from?: string): void {
  const f = sim.state.flags;
  f[`need.${h.id}`] = need;
  f[`need.${h.id}.from`] = day;
  if (from) f[`need.${h.id}.den`] = from;
}
function end(sim: Sim, id: string): void {
  for (const k of ['', '.from', '.den', '.told', '.near', '.said', '.got', '.for', '.eased', '.caught']) delete sim.state.flags[`need.${id}${k}`];
  if (sim.state.flags[`goal.${id}`] && (settledOrStead(sim, id) || D.town.some((t) => t.id === id))) delete sim.state.flags[`goal.${id}`];
}
/** They have seen to it themselves. */
export function mended(sim: Sim, h: Hold, d: number): void {
  const need = needOf(sim, h.id)!;
  end(sim, h.id);
  sim.state.flags[`did.${need}.${h.id}`] = need === 'hay' || need === 'stack' ? (num(sim, 'year.n') >> 2) + 1 : d;
}
const settledOrStead = (sim: Sim, id: string): boolean => settled(sim, id) || D.steads.some((s) => s.id === id);

/** What this morning could bring, and to whom. */
function might(sim: Sim, d: number, list: Hold[], season: Season, n: number, into: number): [Hold, Need, string?][] {
  const out: [Hold, Need, string?][] = [];
  const night = skies(sim, d);
  const year = n >> 2;
  const wind = night.includes('wind') || night.includes('blizzard');
  const deep = season === 'winter' && (night.includes('heavy') || night.includes('blizzard'));
  const cold = season === 'winter' || season === 'autumn';
  const late = night.some((k) => k === 'wind' || k === 'heavy' || k === 'blizzard');
  const rested = (need: Need, h: Hold, days: number): boolean => !(OF_THE_BODY.includes(need) && hale(sim, h.id, d)) && (!flagOf(sim, `did.${need}.${h.id}`) || d - num(sim, `did.${need}.${h.id}`) > days);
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
    // Whoever cures other people sees to themselves.
    if (h.trade === 'healer') continue;
    const went = num(sim, `cold.${h.id}`);
    if (rested('chill', h, 8) && ((went && d - went < 5) || (cold && late && (h.settled ? lacking(sim, h.id).includes('wood') || h.trade === 'fisher' : true)))) out.push([h, 'chill']);
    if (went && d - went < 5 && !rested('chill', h, 8) && rested('ill', h, 12)) out.push([h, 'ill']);
    if (['woodcutter', 'stonecutter', 'hunter'].includes(h.trade) && rested('cut', h, 16)) out.push([h, 'cut']);
    if ((h.trade === 'burner' || (cold && h.trade === 'carter')) && rested('breath', h, 14)) out.push([h, 'breath']);
    if (rested('nerves', h, 16) && (d - num(sim, `did.wolves.${h.id}`) < 3 || h.trade === 'burner' || den(sim, h) || (on(sim) && fretful(sim, h)))) out.push([h, 'nerves']);
    if (h.trade === 'hunter' && (thinNear(sim, h.at) ? rested('shy', h, 4) : cold && late && rested('shy', h, 12))) out.push([h, 'shy']);
    if ((cold || night.includes('fog')) && ['fisher', 'carter', 'stonecutter', 'herder'].includes(h.trade) && stocked(sim, 'light') !== 'plenty' && rested('dark', h, 8)) out.push([h, 'dark']);
    if (cold && h.settled && rested('hides', h, 24)) out.push([h, 'hides']);
    if ((h.trade === 'woodcutter' || h.trade === 'stonecutter') && rested('iron', h, 18)) out.push([h, 'iron']);
    // Nobody set out in that: what was meant to be sent is standing where it was.
    const sent = late && h.settled && rested('late', h, 9) ? (Object.entries(supply(sim).get(h.id) ?? {}) as [Want, string][]).find(([, by]) => list.some((q) => q.id === by) && !needOf(sim, by)) : undefined;
    if (sent) out.push([h, 'late', `${sent[1]}|${sent[0]}`]);
  }
  return on(sim) ? out.filter(([h, need]) => !spared(sim, h, need)) : out.filter(([, need]) => EARLY.includes(need));
}

/** One morning, out there. */
function dawn(sim: Sim, d: number): void {
  const f = sim.state.flags;
  const c = sim.content;
  const y = on(sim) ? yearNow(sim, morning(d)) : { season: 'winter' as Season, n: 0, into: 0 };
  if (!y) return;
  const long = c.year!.days;
  const into = Math.floor(y.into / DAY);
  const seed = c.frontier!.seed;
  const fresh = on(sim) && num(sim, 'year.n') !== y.n;
  if (fresh) {
    f['year.n'] = y.n;
    turned(sim, d, y.season, y.n);
  }
  let list = holds(sim);

  // What has gone on long enough.
  for (const h of [...list, ...inTown(sim)]) {
    const need = needOf(sim, h.id);
    if (!need) continue;
    const def = D.needs[need];
    const gone = d - num(sim, `need.${h.id}.from`);
    if (flagOf(sim, `need.${h.id}.den`) === 'led') continue;
    // Half a flask does it in the end.
    const eased = num(sim, `need.${h.id}.eased`);
    if (eased) {
      if (d >= eased + 2) settle(sim, h, need, true);
      continue;
    }
    // What ails one house has a way of turning up in the next.
    if (GOES_ROUND.includes(need) && gone >= 1 && !h.town && !flagOf(sim, `need.${h.id}.caught`)) {
      f[`need.${h.id}.caught`] = true;
      const next = list.filter((q) => q.id !== h.id && !needOf(sim, q.id) && q.id !== sim.state.room && !hale(sim, q.id, d) && Math.hypot(q.at[0] - h.at[0], q.at[1] - h.at[1]) < 6).sort((a, b) => num(sim, `last.${a.id}`) - num(sim, `last.${b.id}`))[0];
      if (next && list.filter((q) => needOf(sim, q.id)).length < 4 && mix(tally(h.id), d, 13) % 3) {
        begin(sim, next, need, d);
        f[`need.${next.id}.caught`] = true;
        f[`last.${next.id}`] = d;
      }
    }
    // What the player once brewed for somebody, people can brew for each other, a morning later.
    if (def.taught && !h.town && gone >= Math.min(2, def.lasts) && num(sim, `taught.${need}`) && num(sim, `taught.${need}`) < d - 1) {
      end(sim, h.id);
      f[`did.${need}.${h.id}`] = d;
      news(sim, `${need}.taught`, h, d);
      continue;
    }
    if (gone < def.lasts) continue;
    const near = list.filter((q) => q.id !== h.id && !needOf(sim, q.id)).sort((a, b) => Math.hypot(a.at[0] - h.at[0], a.at[1] - h.at[1]) - Math.hypot(b.at[0] - h.at[0], b.at[1] - h.at[1]))[0];
    const by = near && !h.town && def.neighbour && Math.hypot(near.at[0] - h.at[0], near.at[1] - h.at[1]) < 7 ? near : null;
    // What was left alone goes on to something else: a load that never came to a chill, and a chill to a cough.
    if ((need === 'late' || need === 'chill') && !by) f[`cold.${h.id}`] = d;
    end(sim, h.id);
    f[`did.${need}.${h.id}`] = need === 'hay' || need === 'stack' ? (y.n >> 2) + 1 : d;
    if (need === 'hay') f[`poor.${h.id}`] = true;
    news(sim, `${need}.${by ? 'by' : 'over'}`, h, d, by?.who);
  }

  // What came down the roads to the village, and what it got through; and what that leaves it short of.
  const night = skies(sim, d);
  const foul = night.some((k) => k === 'heavy' || k === 'blizzard') || night.filter((k) => k === 'wind').length > 1;
  for (const [good, is] of market(sim, d, !on(sim) ? 'long' : y.season === 'winter' ? 'winter' : null, (id) => foul && !crosses(sim, id), (id) => !needOf(sim, id) && !f[`poor.${id}`] && !(on(sim) && idleAt(sim, list.find((h) => h.id === id), d)))) news(sim, `mart.${is}.${good}`, { id: 'mart' }, d);
  regrown(sim);
  for (const t of D.town) {
    const h = !flagOf(sim, `need.${t.id}`) && t.id !== sim.state.room ? townFolk(sim, t) : null;
    if (!h || (f[`did.${t.need}.${t.id}`] && d - num(sim, `did.${t.need}.${t.id}`) < 9)) continue;
    if (t.good ? stocked(sim, t.good) === 'low' : (y.season === 'winter' || y.season === 'spring') && mix(d, 5, seed, 7919) % 7 === 0) begin(sim, h, t.need, d);
  }

  // Short, with the snow back: for a while, and then for too long.
  if (on(sim) && y.season === 'winter')
    for (const h of list.filter((q) => q.settled)) {
      if (!lacking(sim, h.id).length) {
        delete f[`short.${h.id}`];
        continue;
      }
      f[`short.${h.id}`] ??= d;
      const days = d - num(sim, `short.${h.id}`);
      if (days >= 3 && placeNow(sim) !== h.id) {
        end(sim, h.id);
        moveOut(sim, h.id);
        f[`shut.${h.id}`] = d;
        delete f[`short.${h.id}`];
        news(sim, 'shut', h, d, h.who);
      } else if (days >= 2 && !needOf(sim, h.id)) begin(sim, h, 'ill', d);
    }
  // And the spring after, they are back.
  else if (on(sim) && y.season === 'spring' && into >= 1)
    for (const p of places(sim)) if (f[`shut.${p.id}`]) {
      delete f[`shut.${p.id}`];
      moveBack(sim, p.id);
      news(sim, 'back', p, d, p.who);
    }

  list = holds(sim);
  if (on(sim)) raiseDawn(sim, d, list, night, y.season, fresh);
  for (const h of list) if (h.settled && num(sim, `back.${h.id}.grown`) && !f[`grew.${h.id}`]) (f[`grew.${h.id}`] = true), news(sim, 'grown', h, d);

  // Something new: one thing in a morning at the most, and never more of them at once than could be answered.
  const roll = (k: number): number => mix(d, k, seed, 7919) / 4294967296;
  const open = list.filter((h) => needOf(sim, h.id)).length;
  if (open < (list.length > 6 ? 3 : 2) && roll(1) < (on(sim) ? 0.8 : 0.5)) {
    const all_ = might(sim, d, list, y.season, y.n, into);
    // Whoever has gone longest without anything is the likeliest, so that it goes round.
    const last = (h: Hold): number => num(sim, `last.${h.id}`);
    // Not the same trouble two mornings running, while there is any other to be had.
    const every = [...new Set(all_.map(([, k]) => k))];
    const kinds = every.length > 1 ? every.filter((k) => k !== f['year.kind']) : every;
    if (all_.length) {
      // Hay, and wood for the winter, are what a summer and an autumn are for.
      const due = kinds.find((k) => k === (into % 2 ? 'hay' : 'stack')) ?? (roll(4) < 0.6 ? kinds.find((k) => k === 'snow') : undefined);
      // Otherwise it is mostly whatever has been longest away.
      const away = (k: Need): number => num(sim, `last.${k}`);
      const kind = due ?? (roll(5) < 0.7 ? [...kinds].sort((a, b) => away(a) - away(b) || mix(tally(a), d, 9) - mix(tally(b), d, 9))[0] : kinds[Math.floor(roll(2) * kinds.length)]);
      const of = all_.filter(([, k]) => k === kind).sort((a, b) => last(a[0]) - last(b[0]) || mix(tally(a[0].id), d, 3) - mix(tally(b[0].id), d, 3));
      const [h, need, from] = of[0];
      f[`last.${h.id}`] = d;
      f['year.kind'] = kind;
      f[`last.${kind}`] = d;
      begin(sim, h, need, d, from?.split('|')[0]);
      if (need === 'late') f[`need.${h.id}.for`] = from!.split('|')[1];
      return;
    }
  }
  if (on(sim) && y.season === 'summer' && into >= 1 && into < long - 1 && num(sim, 'year.came') < (y.n >> 2) * 2 + 1 + (into > 2 ? 1 : 0) + comers(sim) + (regarded(sim, 'settle') ? 1 : 0)) comeAlong(sim, d);
}

/** Somebody with nowhere of their own takes an empty place, near a road, and does it up without being asked. */
function comeAlong(sim: Sim, d: number): void {
  const c = sim.content;
  if (!settling(sim)) return;
  const free = places(sim)
    .filter((p) => p.kind !== 'home' && !settled(sim, p.id) && !sim.state.flags[`back.${p.id}.roof`] && sim.state.room !== p.id && !sim.state.rooms[p.id]?.actors.length)
    // Beasts go up after the deer in the summer, and leave a house be; people who have taken one do not.
    .filter((p) => !sim.kept(p.id) || roomOf(c, p.id)!.spawns!.filter((s) => s.post).every((s) => ['wolf', 'bear'].includes(c.enemies[s.kind]?.spec.body ?? '')))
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
  if (!on(sim) && all(sim, year.if)) {
    f['year.tick'] = morning(today);
    f['year.day'] = today;
    return;
  }
  if (!on(sim) && !early(sim)) {
    // The long winter is over, and whatever it had brought anybody goes with it.
    if (flagOf(sim, 'year.day') === undefined) return;
    for (const k of Object.keys(f)) if (/^need\.[^.]+$/.test(k)) end(sim, k.slice(5));
    delete f['year.day'];
    return;
  }
  if (flagOf(sim, 'year.day') === undefined) return void (f['year.day'] = today);
  let d = num(sim, 'year.day');
  if (d < today) {
    // (A saga put by for a month is not told of every day of it.)
    d = Math.max(d, today - 60);
    const was = SEASONS[num(sim, 'year.n') % 4];
    while (d < today) dawn(sim, ++d);
    f['year.day'] = today;
    const now = yearNow(sim)?.season ?? was;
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
  // A load that nobody is waiting for any more.
  if (sim.p.inv[D.load.item] && !wanted(sim).some(({ h, what }) => what === 'late' && f[`need.${h.id}.den`] === 'led')) sim.lose(D.load.item), sim.note(D.load.lies);
  const here = sim.state.room;
  // (Whatever stood in the way of its being taken in may have gone.)
  if (f['country.at'] === here && (sim.p.inv[D.load.item] || sim.p.inv[D.ewe.item])) handOver(sim);
  if (f['country.at'] !== here) {
    f['country.at'] = here;
    arrived(sim);
  }
}

/**
 * What has been brought home is taken in: on coming to the door with it, or as soon as there is nothing
 * hostile about, or when it is held out by name. True if it was taken.
 */
function handOver(sim: Sim): boolean {
  const f = sim.state.flags;
  const id = sim.state.room;
  const need = needOf(sim, id);
  const item = need === 'stray' ? D.ewe.item : need === 'late' ? D.load.item : '';
  if (!item || !sim.p.inv[item] || flagOf(sim, `need.${id}.den`) !== 'led' || !holdAt(sim) || !all(sim, [{ quiet: true }])) return false;
  sim.lose(item);
  f[`need.${id}.den`] = 'home';
  see(sim, 'hand');
  f['country.brought'] = `${id}|${need}|${num(sim, 'year.day')}`;
  return true;
}

/** What anybody would beat on a pan for. Nobody does it for want of an axe-head. */
const PRESSING: Need[] = ['wolves', 'ill', 'chill', 'cut', 'breath', 'snow', 'roof'];

/** On coming to a place: what is there to be seen is not news any more; and what is wanted a ridge off can be heard. */
function arrived(sim: Sim): void {
  const f = sim.state.flags;
  const id = sim.state.room;
  known(sim, id);
  if (on(sim)) raiseArrived(sim);
  if (needOf(sim, id)) f[`need.${id}.told`] = true;
  if (handOver(sim)) return;
  const at = parseWild(id);
  if (!at || sim.room.scene.kind !== 'outdoor') return;
  for (const { h } of wanted(sim)) {
    if (h.town || f[`need.${h.id}.near`] || f[`need.${h.id}.told`] || Math.abs(h.at[0] - at[0]) + Math.abs(h.at[1] - at[1]) !== 1 || !needOf(sim, h.id)) continue;
    f[`need.${h.id}.near`] = true;
    f[`goal.${h.id}`] = h.id;
    return sim.note((PRESSING.includes(needOf(sim, h.id)!) ? D.words.near : D.words.nearby).replace('%p', h.name));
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
const costs = (sim: Sim, need: Need): number => ((D.needs[need].wood ?? D.needs[need].fire) ? sparing(sim, (D.needs[need].wood ?? D.needs[need].fire)!) : 0);
/** Is there more good in a draught than what is wanted of it? It keeps a whole house well, and is worth the telling. */
const strong = (need: Need, flask: string): boolean => !!D.needs[need].brew && flask.startsWith('brew:') && flask.includes('+');
/** Whatever is carried that would do for it, the plainest first: a draught of what is wanted, with no harm in it, before the red one; or one of a few. */
function flasks(sim: Sim, need: Need): string[] {
  const { brew } = D.needs[need];
  if (!brew) return anyDraught(sim);
  const bad = sim.content.brew!.effects;
  const does = [brew].flat();
  const made = Object.keys(sim.p.inv).filter((id) => sim.p.inv[id] > 0 && id.startsWith('brew:') && id.slice(5).split('+').some((e) => does.includes(e)) && !id.slice(5).split('+').some((e) => bad[e]?.bad));
  return [...made.sort((a, b) => Number(strong(need, a)) - Number(strong(need, b))), ...(does.includes('mend') && sim.p.inv.potion > 0 ? ['potion'] : [])];
}
const draught = (sim: Sim, need: Need): string | undefined => flasks(sim, need)[0];
/** The nearest of anybody else who is down with something that the same flask would see to. */
const alsoIll = (sim: Sim, h: Hold, flask: string): Hold | undefined =>
  [...holds(sim), ...inTown(sim)].filter((x) => x.id !== h.id && needOf(sim, x.id) && !flagOf(sim, `need.${x.id}.eased`) && flasks(sim, needOf(sim, x.id)!).includes(flask)).sort((a, b) => Math.hypot(a.at[0] - h.at[0], a.at[1] - h.at[1]) - Math.hypot(b.at[0] - h.at[0], b.at[1] - h.at[1]))[0];
/** Is there anything to settle before a flask is handed over: which of two sorts, or who is to have the last of it? If so it is asked. */
function whose(sim: Sim, h: Hold, need: Need, given?: string): boolean {
  const have = flasks(sim, need);
  const W = D.words;
  const sorts = [have.find((x) => !strong(need, x)), have.find((x) => strong(need, x))];
  if (!given && sorts[0] && sorts[1]) {
    sim.say(W.whichSay);
    sim.emit({ t: 'choose', title: W.whichAsk, rows: [...sorts.map((x, i) => ({ label: i ? W.whichStrong : W.whichPlain, line: `give them the ${sim.content.items[x!].name}` })), { label: W.whichNone, line: '' }] });
    return true;
  }
  const other = have.reduce((n, x) => n + sim.p.inv[x], 0) === 1 ? alsoIll(sim, h, have[0]) : undefined;
  if (!other) return false;
  heardOf(sim, other);
  const name = nameOf(sim, other.who).split(' ')[0];
  sim.say(fill(sim, W.lastSay, h).replaceAll('%o', name).replaceAll('%q', other.name));
  sim.emit({ t: 'choose', title: W.lastAsk, rows: [{ label: W.lastAll, line: 'give them all of it' }, { label: W.lastHalf, line: 'share it between the two houses' }, { label: W.lastKeep.replace('%o', name), line: `keep it for ${name}` }] });
  return true;
}
/** The last flask, gone halves on: both houses are easier for it, and neither is over it for a day or two. */
function halve(sim: Sim, h: Hold, other: Hold, flask: string): void {
  sim.lose(flask);
  for (const x of [h, other]) sim.state.flags[`need.${x.id}.eased`] = num(sim, 'year.day');
  sim.sound('take');
  sim.say(fill(sim, D.words.halved, h).replaceAll('%o', nameOf(sim, other.who).split(' ')[0]).replaceAll('%q', other.name));
  gainSkill(sim, 'speech', 6);
}
/** What is carried that they could use, and what each counts for: what is least use to anybody else first. */
const useful = (sim: Sim, need: Need): [string, number][] => Object.entries(D.needs[need].goods ?? {}).filter(([id]) => (sim.p.inv[id] ?? 0) - (sim.onPerson(id) ? 1 : 0) > 0).sort((a, b) => a[1] - b[1]);
const anyDraught = (sim: Sim): string[] => Object.keys(sim.p.inv).filter((id) => sim.p.inv[id] > 0 && D.draughts.some((x) => id === x || (x.endsWith('*') && id.startsWith(x.slice(0, -1)))));
const spelled = (sim: Sim, id: string): boolean => sim.p.spells.includes(id) && sim.p.mp >= (sim.content.spells[id]?.cost ?? 0);
const spark = (sim: Sim): boolean => !!sim.p.inv.flint || !!sim.p.inv.torch || spelled(sim, 'flame');

/** Can it be done here now, this way? */
function can(sim: Sim, need: Need, how: How): boolean {
  if (!D.needs[need].did[how] || !all(sim, [{ quiet: true }])) return false;
  // A ewe that is out is not to be got back from here.
  if (FETCHED.includes(need)) return flagOf(sim, `need.${placeNow(sim)}.den`) === 'home';
  if (how === 'goods') return useful(sim, need).length > 0;
  if (how === 'hand') return carried(sim) >= costs(sim, need) && (need !== 'wolves' || spark(sim));
  if (how === 'draught') return !!draught(sim, need);
  if ((SPOKEN as readonly string[]).includes(how)) return sim.p.words.includes(`word:${how}`);
  if (how === 'light') return spelled(sim, 'light');
  return spelled(sim, how as string) && (need !== 'roof' || carried(sim) > 0);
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
  f.neighbours = num(sim, 'neighbours') + 1;
  if (h.town?.good) for (const item of { food: ['venison', 'hare'], iron: ['ore'] }[h.town.good as string] ?? []) brought(sim, item);
  delete f[`cold.${h.id}`];
  delete f[`sour.${h.id}`];
  if (need === 'stack' && h.settled) {
    f[`stood.${h.id}`] = true;
    f[`back.${h.id}.laid.wood`] = sim.content.settle!.laid.wood;
  }
}

/** Do what is wanted here. True if there was anything, whether or not it could be done. */
function see(sim: Sim, how: How, given?: string, sure = false): boolean {
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  if (!h || !need) return false;
  const def = D.needs[need];
  if (!def.did[how]) return false;
  if (!all(sim, [{ quiet: true }])) return sim.say(sim.content.settle!.words.busy), true;
  if (!can(sim, need, how)) {
    if (FETCHED.includes(need)) return sim.say(fill(sim, def.look, h)), true;
    if (how === 'hand' && need === 'wolves' && carried(sim) >= costs(sim, need)) sim.say(sim.content.settle!.words.noSpark);
    else if (how === 'hand') sim.say(D.words.noWood.replace('%n', costs(sim, need) === 1 ? 'an armful' : 'two armfuls'));
    else if (how === 'draught') sim.say(def.brew ? D.words.noBrew.replace('%s', sim.content.brew!.effects[[def.brew].flat()[0]].does) : D.words.noDraught), cure(sim, need);
    else if (how === 'goods') sim.say(D.words.noGoods);
    else return false;
    return true;
  }
  if (how === 'draught' && !sure && whose(sim, h, need, given)) return true;
  if (how === 'hand' && costs(sim, need)) sim.lose(sim.content.cold?.fuel ?? 'firewood', costs(sim, need));
  if (how === 'mend' && need === 'roof') sim.lose(sim.content.cold?.fuel ?? 'firewood', 1);
  let more = '';
  if (how === 'draught') {
    const flask = given ?? draught(sim, need)!;
    if (alsoIll(sim, h, flask) && sim.p.inv[flask] === 1) sim.state.flags['gave.last'] = true;
    sim.lose(flask);
    if (strong(need, flask)) {
      if (def.taught) sim.state.flags[`taught.${need}`] ??= num(sim, 'year.day');
      sim.state.flags[`hale.${h.id}`] = num(sim, 'year.day');
      more = ` ${D.words.strong}`;
    }
  }
  if (how === 'goods') {
    // As much as is wanted, and no more; and if it is not enough, it is something.
    const got = `need.${h.id}.got`;
    const things = given ? useful(sim, need).filter(([id]) => id === given) : useful(sim, need);
    let n = num(sim, got);
    for (const [id, each] of things) while (n < def.worth! && (sim.p.inv[id] ?? 0) - (sim.onPerson(id) ? 1 : 0) > 0) sim.lose(id), (n += each);
    if (n < def.worth!) {
      sim.state.flags[got] = n;
      sim.sound('take');
      return sim.say(fill(sim, D.words.more, h)), true;
    }
  }
  if (how === 'mend' || how === 'flame' || how === 'light') sim.p.mp -= sim.content.spells[how].cost;
  if (how === 'hand') sim.passTime(def.takes);
  const said = fill(sim, h.town?.did?.[how] ?? turn(sim, `${need}.${how}`, def.did[how]!), h) + more;
  settle(sim, h, need, true);
  sim.sound('take');
  sim.muster();
  if (def.sleeps) sim.state.flags[`asleep.${h.who}`] = num(sim, 'year.day');
  if (!def.sleeps && sim.rs.actors.some((a) => a.id === `npc:${h.who}`)) sim.say(`${said}\n\n${thank(sim, h, def.goods)}`);
  else {
    sim.state.flags[`owed.${h.id}`] = true;
    sim.say(said);
  }
  if (how === 'hand' && def.skill) gainSkill(sim, def.skill, 10);
  gainSkill(sim, 'speech', 6);
  return true;
}

/** The next way of telling something that has several, so that the same is not told twice running. */
export function turn(sim: Sim, key: string, lines: string[]): string {
  const n = num(sim, `way.${key}`);
  sim.state.flags[`way.${key}`] = n + 1;
  return lines[n % lines.length];
}

/** Thanks, and whatever they have to give with it. */
function thank(sim: Sim, h: Hold, not: Record<string, number> = {}): string {
  const f = sim.state.flags;
  delete f[`owed.${h.id}`];
  // (Nobody is handed back what they have just brought.)
  const gift = h.gives && !(h.gives in not) && sim.fits(h.gives) ? h.gives : null;
  if (gift) sim.give(gift);
  return `${turn(sim, `thanks.${h.who}`, ways(sim.content, h.who, 'thanks'))}${gift ? ` ${D.words.gift.replace('%s', sim.named(gift, 1))}` : ''}`;
}

function fill(sim: Sim, text: string, h: Hold, by?: string): string {
  const den = flagOf(sim, `need.${h.id}.den`);
  const from = typeof den === 'string' ? roomOf(sim.content, den) : null;
  const to = typeof den === 'string' ? parseWild(den) : null;
  return cap(text.replaceAll('%w', nameOf(sim, h.who).split(' ')[0]).replaceAll('%p', h.name).replaceAll('%n', by ? nameOf(sim, by) : '').replaceAll('%e', to ? ['north', 'south', 'west', 'east'][to[1] < h.at[1] ? 0 : to[1] > h.at[1] ? 1 : to[0] < h.at[0] ? 2 : 3] : 'somewhere').replaceAll('%k', from ? from.name.replace(/^The /, 'the ') : 'the hills'));
}

// ---------------------------------------------------------------------------------------------
// Telling

const oneOf = (sim: Sim, who: string, lines: string[]): string => {
  const fresh = lines.filter((t) => !sim.spoken.some((s) => s.includes(t.slice(-24))));
  const from = fresh.length ? fresh : lines;
  return from[mix(tally(who), num(sim, 'year.day'), 11) % from.length];
};
/** Somebody tells of somebody else's trouble. Marta and Halla say what it is, once for each sort of trouble; everybody else, only that they would look in there. */
function passOn(sim: Sim, who: string, { h, what }: { h: Hold; what: Wanting }, frame?: string): string {
  const f = sim.state.flags;
  heardOf(sim, h);
  f[`passed.${who}`] = num(sim, 'year.day');
  const told = (h.town?.told ?? (what === 'wood' || what === 'food' ? D.short[what] : D.needs[what].told))[who as keyof Told];
  if (told && !f[`told.${who}.${what}`]) {
    f[`told.${who}.${what}`] = true;
    return (frame ?? D.tells[who as keyof Told]).replace('%F', () => fill(sim, told, h));
  }
  return fill(sim, oneOf(sim, who, ways(sim.content, who, 'need')).replaceAll('%n', '%w'), h);
}
/** Would they have had word of it: from the village, or from no more than a few ridges off? And they do not make a habit of passing it on. */
const hasWord = (sim: Sim, who: string, h: Hold): boolean => {
  const at = cellOf(sim.content, sim.state.room);
  const last = num(sim, `passed.${who}`);
  if (last && num(sim, 'year.day') - last < (D.tells[who as keyof Told] ? 3 : 10)) return false;
  return !parseWild(sim.state.room) || !at || Math.max(Math.abs(h.at[0] - at[0]), Math.abs(h.at[1] - at[1])) <= 4;
};

/** What a draught that is wanted has to do, what makes one as people say, and when that is to be had, for a player who knows of nothing that would do. */
function cure(sim: Sim, what: Wanting): void {
  const { brew, cure: pair } = what === 'wood' || what === 'food' ? ({} as Partial<NeedDef>) : D.needs[what];
  const b = sim.content.brew;
  if (!brew || !pair || !b) return;
  const does = [brew].flat();
  if (does.some((e) => Object.keys(b.plants).filter((p) => knownOf(sim, p).includes(e)).length > 1)) return;
  const e = does[0];
  const named = (id: string): string => sim.content.items[id].name;
  // (Any two of these would do it, and they do not all grow where, or when, the others do.)
  const also = Object.keys(b.plants).filter((p) => !pair.includes(p) && b.plants[p].effects.includes(e));
  if (![...pair, ...also].map((p) => learn(sim, p, e)).some(Boolean)) return;
  const W = D.words;
  const when = [...pair, ...also].flatMap((p) => {
    const need = sim.content.weather?.plants[p];
    return need === 'clear' ? W.cureClear.replace('%a', named(p)) : need === 'bare' ? W.cureBare.replace('%a', named(p)) : [];
  });
  sim.note([W.cure.replace('%s', b.effects[e].does).replace('%a', named(pair[0])).replace('%b', named(pair[1])), also.length ? W.cureAlso.replace('%s', also.map(named).join(' or ')) : '', ...when, W.cureMore].filter(Boolean).map(cap).join(' '));
}

/** Told of somewhere that wants something, it is on the map. */
function heardOf(sim: Sim, h: Hold): void {
  const f = sim.state.flags;
  f[`need.${h.id}.told`] = true;
  if (h.id !== placeNow(sim)) h.town ? (f[`goal.${h.id}`] = h.id) : mark(sim, h.id);
}

/** A thing that has happened, in words, or nothing if it is not so any more. */
function happened(sim: Sim, item: string): string | null {
  const [kind, id, , who] = item.split('|');
  if (kind === 'taller') return turn(sim, kind, D.news.taller);
  if (kind.startsWith('raise.') || kind.startsWith('size.')) return raiseNews(sim, kind, id, who);
  if (kind === 'thin') return thin(sim, id) ? turn(sim, kind, D.thin.told).replace('%p', roomOf(sim.content, id)!.name.replace(/^The /, 'the ')) : null;
  if (kind.startsWith('mart.')) {
    const [, is, good] = kind.split('.') as [string, 'low' | 'plenty', Good];
    return stocked(sim, good) === is ? turn(sim, kind, toldOf(good, is)) : null;
  }
  const p = placeOn(sim, id);
  const h = holds(sim).find((x) => x.id === id) ?? D.town.filter((t) => t.id === id && kind.startsWith(`${t.need}.`)).flatMap((t) => townFolk(sim, t) ?? [])[0] ?? (p && { id, who: p.who, at: [p.x, p.y] as [number, number], name: calledIn(sim, p), sheep: false, pens: false, meat: false, cuts: false, settled: false, trade: '' });
  if (!h) return null;
  const [need, how] = kind.split('.') as [Need, string | undefined];
  if (how) return fill(sim, turn(sim, kind, how === 'by' ? D.needs[need].neighbour! : how === 'taught' ? D.needs[need].taught! : how === 'yours' ? D.needs[need].yours : D.needs[need].over), h, who);
  if (kind === 'shut' && !flagOf(sim, `shut.${id}`)) return null;
  return fill(sim, turn(sim, kind, D.news[kind as keyof CountryDef['news']]), h, who);
}

/** What somebody has to say of all this, first thing, when they are spoken to. */
function greet(sim: Sim, def: CharDef): string | null {
  // The state somebody is in comes before any news, and how they have come on, or what they have on their back, after it.
  return remark(sim, def, true) ?? (going(sim) ? word(sim, def) : null) ?? remark(sim, def, false);
}
/** Their own trouble, what is wanted somewhere, or what has happened. */
function word(sim: Sim, def: CharDef): string | null {
  const f = sim.state.flags;
  const who = def.id;
  const road = walking(sim).find((w) => w.who === who && w.room === sim.state.room);
  if (road) return fill(sim, ways(sim.content, who, 'load')[0].replaceAll('%g', D.carries.load[road.want]).replaceAll('%b', road.to.name), road.from);
  const own = holdAt(sim) ?? D.town.filter((t) => t.id === sim.state.room && t.who === who).flatMap((t) => townFolk(sim, t) ?? [])[0];
  const mine = own?.who === who ? own : null;
  if (mine && f[`owed.${mine.id}`]) return thank(sim, mine);
  const day = num(sim, 'year.day');
  if (num(sim, `said.${who}`) === day) return null;
  // Their own trouble is told once, and is there to be seen after that.
  const own_ = mine && ownWord(sim, mine);
  if (own_) return (f[`said.${who}`] = day), own_;
  const frames = ways(sim.content, who, 'news');
  if (!frames.length) return null;
  // Word of a place takes a day to get about, and nobody brings somebody word of their own house.
  const want = wanted(sim).find(({ h, from }) => h.who !== who && h.id !== placeNow(sim) && !f[`need.${h.id}.told`] && from < day && hasWord(sim, who, h));
  const put = (t: string, F: string): string => t.replaceAll('%F', F).replaceAll('%w', def.name.replace(/ the .*$/, ''));
  if (want) {
    f[`said.${who}`] = day;
    return passOn(sim, who, want);
  }
  const built = on(sim) ? speaks(sim, who) : null;
  if (built) return (f[`said.${who}`] = day), built;
  if (f['country.also'] && !mine) {
    const text = String(f['country.also']);
    delete f['country.also'];
    f[`said.${who}`] = day;
    return put(oneOf(sim, who, frames), text);
  }
  for (const item of unsaid(sim)) {
    const [kind, id, on_, by] = item.split('|');
    if (by === who || mine?.id === id || (kind.endsWith('.yours') && Number(on_) >= day)) continue;
    const text = happened(sim, item);
    known(sim, id, kind);
    if (!text) continue;
    f[`said.${who}`] = day;
    return put(oneOf(sim, who, frames), text);
  }
  return null;
}

/** What somebody says of their own trouble, the first time they have that trouble; there is only the look of it after that. */
function ownWord(sim: Sim, h: Hold): string | null {
  const need = needOf(sim, h.id);
  const [line] = need ? ways(sim.content, h.who, `in.${need}`) : [];
  const f = sim.state.flags;
  if (!line || f[`need.${h.id}.said`] || f[`own.${h.who}.${need}`]) return null;
  f[`need.${h.id}.said`] = f[`own.${h.who}.${need}`] = true;
  cure(sim, need!);
  return fill(sim, line, h);
}

/** What word has got about of: whatever has been wanted since before this morning, the oldest first. */
const heard = (sim: Sim): ReturnType<typeof wanted> => wanted(sim).filter(({ from }) => from < num(sim, 'year.day'));

/** Somebody asked what people are saying: the oldest of it that has not been told yet, or else the oldest. */
function gossip(sim: Sim, who: string): void {
  const all_ = heard(sim);
  const first = all_.find(({ h }) => !flagOf(sim, `need.${h.id}.told`)) ?? all_[0];
  const def = sim.content.chars[who];
  if (!first || !def) return;
  sim.say(passOn(sim, who, first), def.name);
}

/** The Elder, asked for work once there is none but this. */
function marta(sim: Sim, who: string): void {
  const all_ = heard(sim);
  const first = all_.find(({ h }) => !flagOf(sim, `need.${h.id}.told`)) ?? all_[0];
  if (!first) return sim.say(D.words.martaNone, who);
  sim.say(passOn(sim, 'marta', first, D.words.marta) + (all_.length > 1 ? ` ${D.words.martaMore}` : ''), who);
}

/** What is to be seen here of any of it. */
function look(sim: Sim): string {
  const bare = parseWild(sim.state.room) && thin(sim, sim.state.room) ? D.thin[yearNow(sim)?.season === 'summer' || yearNow(sim)?.season === 'autumn' ? 'bare' : 'look'] : '';
  if (!going(sim)) return bare;
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  const out: string[] = [raiseLook(sim, sim.state.room), bare, ...shelves(sim, sim.state.room)].filter(Boolean);
  if (h && need) out.push(fill(sim, lookOf(sim, h, need), h));
  else if (h && outWorking(sim, h.who)) out.push(awayWords(sim, h.who)!);
  else if (h && walking(sim).some((w) => w.who === h.who)) out.push(D.words.away.replace('%w', nameOf(sim, h.who)));
  const e = ewe(sim, sim.state.room);
  if (e) out.push(D[e.is].look.replace('%p', holdAt(sim, e.h)?.name ?? ''));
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
      if (!from || !to || out.some((w) => w.who === from.who) || needOf(sim, from.id) || outWorking(sim, from.who) || mix(tally(by), tally(id), day, 17) % 2) continue;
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
const passing = (sim: Sim, id: string): NpcDef[] => (!on(sim) ? [] : settledOrStead(sim, id) ? [] : workers(sim, id).length ? workers(sim, id) : walking(sim).filter((w) => w.room === id).slice(0, 1).map((w) => ({ char: w.who, x: 196, y: 141, wander: [150, 136, 230, 145] as [number, number, number, number] })));

// ---------------------------------------------------------------------------------------------
// The picture

function parts(sim: Sim, id: string): { props?: PropDef[]; layers?: LayerDef[] }[] {
  if (!going(sim)) return [];
  const need = needOf(sim, id);
  const y = yearNow(sim) ?? { n: 0, season: 'winter' };
  const props: PropDef[] = [];
  const stands = ewe(sim, id);
  const there: PropDef[] = stands ? [stands.is === 'ewe' ? { t: 'sheep', x: stands.at[0], y: stands.at[1], seed: 3 } : { t: 'load', x: stands.at[0], y: stands.at[1] }] : [];
  if (there.length && (stands!.is === 'ewe' || !on(sim))) return [{ props: there }];
  props.push(...there);
  if (!on(sim)) return [];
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

/** A ewe that has strayed to here, or a load that is waiting here for the weather: whose it is and where it stands. */
function ewe(sim: Sim, id: string): { h: string; at: [number, number]; is: 'ewe' | 'load' } | null {
  if (!going(sim)) return null;
  const h = Object.keys(sim.state.flags).find((k) => k.endsWith('.den') && sim.state.flags[k] === id && FETCHED.includes(sim.state.flags[k.slice(0, -4)] as Need));
  const is = h && sim.state.flags[h.slice(0, -4)] === 'late' ? 'load' : 'ewe';
  const house = houseOf(sim.content, id);
  const at = h && (is === 'load' && house ? ([house.x + house.w + 16, house.y + 4] as [number, number]) : clearSpot(roomOf(sim.content, id)!));
  return h && at ? { h: h.slice(5, -4), at, is } : null;
}

/** She comes along, and is to be taken home. */
function lead(sim: Sim): boolean {
  const e = ewe(sim, sim.state.room);
  if (!e) return false;
  if (!all(sim, [{ quiet: true }])) return sim.say(sim.content.settle!.words.busy), true;
  if (e.is === 'load' && sim.p.inv[D.load.item]) return sim.say(D.load.has), true;
  if (e.is === 'load' && sim.load() + D.load.weight > sim.limit()) return sim.say(D.load.full), true;
  sim.state.flags[`need.${e.h}.den`] = 'led';
  sim.state.flags[`need.${e.h}.told`] = true;
  sim.state.flags[`goal.${e.h}`] = e.h;
  sim.give(D[e.is].item);
  sim.sound('take');
  if (e.is === 'load') sim.muster();
  sim.say(D[e.is].took.replaceAll('%p', holdAt(sim, e.h)!.name));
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

/** A load roped up to be carried: a fat bundle in sacking, with a smaller one lashed on top of it. */
function roped(sc: Scene, p: PropDef): void {
  const ball = (cx: number, base: number, rx: number, ry: number): void => {
    for (let py = 0; py <= ry * 2; py++)
      for (let dx = -rx; dx <= rx; dx++) {
        const v = (py - ry) / ry;
        // Flat underneath, where it stands.
        if ((dx / (rx + 0.5)) ** 2 + (v < 0 ? v * 0.8 : v) ** 2 > 1) continue;
        const rope = Math.abs(dx) === Math.round(rx * 0.45) || Math.abs(py - ry * 0.9) < 0.6;
        const y = base - py;
        sc.put(cx + dx, y, rope ? R.wood : R.cream, rope ? 0.3 : 0.5 + 0.16 * v - (0.16 * dx) / rx + 0.1 * hash2(cx + dx, y, 31), p.y);
      }
  };
  ball(p.x, p.y, 11, 7);
  ball(p.x - 1, p.y - 12, 7, 4);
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

const HOWS: How[] = ['draught', 'goods', 'hand', 'mend', 'flame', 'light', ...SPOKEN];
/** The plain way of doing it: what the button is for, and what "help" comes to. */
const plain = (def: NeedDef): How => (def.did.draught ? 'draught' : def.did.goods ? 'goods' : 'hand');

/** Typed at a place where something is wanted. True if this was about it, and is answered. */
function line(sim: Sim, typed: string): boolean {
  if (!going(sim)) return false;
  const l = typed.trim().toLowerCase().replace(/[?.!]+$/, '');
  if (/^(?:take|lead|get|catch|fetch|bring|call|pull|herd|drive|give \S+ (?:to|a)|come|coax|use rope on)\b.*\b(?:ewe|sheep)\b/.test(l) && ewe(sim, sim.state.room)?.is === 'ewe' && lead(sim)) return true;
  if (/^(?:take|get|carry|lift|pick up|shoulder|fetch|bring|deliver|haul|help with)\b.*\bload\b/.test(l) && ewe(sim, sim.state.room)?.is === 'load' && lead(sim)) return true;
  // Held out by name, or set down in the yard: it is taken, or it has been.
  const gives = /^(?:give|hand|deliver|offer|bring|return|show|leave|drop|put|set|unload|let)\b.*\b(load|bundle|ewe|sheep|sacks?|goods)\b/.exec(l);
  if (gives && !/\b(?:carry|take|help)\b/.test(l)) {
    if (handOver(sim)) return true;
    const [at_, was, day] = String(flagOf(sim, 'country.brought') ?? '').split('|');
    const kept = holdAt(sim) ?? holds(sim).find((x) => x.id === at_);
    if (kept && at_ === sim.state.room && num(sim, 'year.day') - Number(day) < 2 && !sim.p.inv[D.load.item] && !sim.p.inv[D.ewe.item] && /^(?:load|bundle|sacks?|goods)$/.test(gives[1]) === (was === 'late')) return sim.say(fill(sim, D.words[was === 'late' ? 'hasLoad' : 'hasEwe'], kept)), true;
  }
  if (raiseLine(sim, l)) return true;
  const sent = /^send\s+(?:my\s+)?(.+?)\s+(?:on\s+|down\s+|back\s+)?(?:to (?:the )?(?:inn|chest|hollowmere|village|halla)|home|on|down)$/.exec(l)?.[1];
  if (sent && sendDown(sim, sent)) return true;
  const load = ewe(sim, sim.state.room);
  if (load?.is === 'load' && /^(?:look(?: at)?|l|x|examine|inspect|check|read) (?:the )?(?:load|chalk)$/.test(l)) return sim.say(D.load.look.replace('%p', holdAt(sim, load.h)?.name ?? '')), true;
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  if (!h || !need) return false;
  const def = D.needs[need];
  if (def.did.draught && draught(sim, need)) {
    const named = flasks(sim, need).find((id) => l === `give them the ${sim.content.items[id]?.name.toLowerCase()}`);
    if (named) return see(sim, 'draught', named);
    if (/^(?:give|pour) (?:them |him |her )?(?:all|the whole) of it$/.test(l)) return see(sim, 'draught', undefined, true);
    const other = alsoIll(sim, h, draught(sim, need)!);
    if (other && /^(?:halve|split|share|divide|go halves)\b/.test(l) && can(sim, need, 'draught')) return halve(sim, h, other, draught(sim, need)!), true;
    if (other && /^keep (?:it|the (?:flask|draught|last))\b/.test(l)) return sim.say(fill(sim, D.words.keptBack, h).replaceAll('%o', nameOf(sim, other.who).split(' ')[0])), true;
  }
  if (/^(?:(?:say|speak|shout|whisper) )?(?:veth|sol|iska|orun)$/.test(l)) {
    const word = l.split(' ').pop() as How;
    return can(sim, need, word) && see(sim, word);
  }
  const at = /^(?:look(?: at)?|l|x|examine|inspect|check) (?:the |their |her |his )?([a-z ]+)$/.exec(l)?.[1];
  // Wanting to do it for them: what would help is something else.
  if (need === 'dark' && /\b(?:carry|take|deliver|go with|walk with|bring)\b.*\b(?:load|them|him|her|it|\w+)\b/.test(l) && (/\bload\b/.test(l) || l.includes(h.who)) && !/\b(?:light|torch|draught)\b/.test(l)) return sim.say(fill(sim, `${lookOf(sim, h, need)} ${D.words.page}`, h).replace('%s', def.label.replace(/ \(.*$/, '').replace(/^./, (ch) => ch.toLowerCase()))), true;
  if (at && def.seen?.test(at)) return sim.say(fill(sim, lookOf(sim, h, need), h)), true;
  // What they need is what is wrong.
  if (/^what(?:'s|s| is| does| do| would)?\b.*\b(?:need|needs|want|wants|wrong|matter|the trouble|to be done)\b/.test(l)) return sim.say(fill(sim, `${lookOf(sim, h, need)} ${D.words.page}`, h).replace('%s', def.label.replace(/ \(.*$/, '').replace(/^./, (ch) => ch.toLowerCase()))), true;
  const spell = /^(?:cast |use )?(mend|flame|light)\b(?: (?:at|on|over|the|her|his|their|[a-z' -]+))*$/.exec(l);
  // There is only the one thing here to cast it for.
  if (spell?.[1] === 'light' && def.did.light && (l !== 'light' || spelled(sim, 'light')) && can(sim, need, 'light')) return see(sim, 'light');
  if (spell && def.did[spell[1] as How] && sim.p.spells.includes(spell[1]) && (/^(?:cast|use) /.test(l) || spell[1] === 'flame' || !carried(sim) || need !== 'roof') && /\b(?:roof|thatch|hole|snow|drift|door|house|hut|them|him|her|people)\b|^(?:cast |use )?(?:mend|flame)$/.test(l + (l.includes(h.who) ? ' them' : '')) && can(sim, need, spell[1] as How)) return see(sim, spell[1] as How);
  if (/^(?:help|help out|lend a hand|give (?:them|him|her) a hand|help (?:them|him|her|the people|out here|with it|with that|with this))$/.test(l) || l === `help ${h.who}` || def.like.test(l)) {
    // Something held out by name is that, and nothing else; and what is no use to them is answered as it would be on any other day.
    const nouns = /^(?:give|offer|hand|bring|pour|hang|put|feed)\b/.test(l) ? sim.parser.nounsIn(l) : [];
    const meant = Object.keys(sim.p.inv).filter((id) => sim.p.inv[id] > 0 && sim.content.items[id]?.nouns.some((n) => nouns.includes(n)));
    const good = meant.find((id) => def.goods?.[id] && useful(sim, need).some(([x]) => x === id));
    if (good) return see(sim, 'goods', good);
    const flask = def.did.draught ? draught(sim, need) : undefined;
    if (flask && (!meant.length || meant.includes(flask))) return see(sim, 'draught');
    if (meant.length && !def.like.source.includes(meant[0]) && !/\b(?:help|draught)\b/.test(l)) return false;
    const hows = [plain(def), 'goods', 'light', 'hand'] as How[];
    return see(sim, hows.find((x) => can(sim, need, x)) ?? plain(def));
  }
  return false;
}

/** The country's own questions, for a condition: see CountryWorks. */
function test(sim: Sim, what: string): boolean {
  const [key, arg, how] = what.split(':');
  if (key === 'low' || key === 'plenty') return stocked(sim, arg as Good) === key;
  if (key === 'thin') return thin(sim, sim.state.room);
  if (!going(sim)) return false;
  if (key === 'ewe') return ewe(sim, sim.state.room)?.is === 'ewe' && all(sim, [{ quiet: true }]);
  if (key === 'load') return ewe(sim, sim.state.room)?.is === 'load' && !sim.p.inv[D.load.item] && all(sim, [{ quiet: true }]);
  if (key === 'need' || key === 'do' || key === 'short') return ask(sim, key, arg, how);
  if (!on(sim)) return false;
  if (key === 'on') return true;
  if (key === 'season') return yearNow(sim)!.season === arg;
  if (key === 'word') return heard(sim).length > 0;
  if (key === 'raise') return raiseTest(sim, arg, how);
  return key === 'out' && (outWorking(sim, arg) || walking(sim).some((w) => w.who === arg));
}

/** What is wanted here, and what could be done about it now. */
function ask(sim: Sim, key: string, arg: string | undefined, how: string | undefined): boolean {
  const h = holdAt(sim);
  const need = h && needOf(sim, h.id);
  if (key === 'need') return arg ? need === arg : !!need;
  if (key === 'do') return need === arg && can(sim, need as Need, how as How);
  // The wood for it could be broken here.
  if (key === 'short') return !!need && carried(sim) < costs(sim, need) && !!D.needs[need].did.hand && !HOWS.some((x) => can(sim, need, x)) && deadwood(sim) > 0 && all(sim, [{ quiet: true }]);
  return false;
}

/** Whoever lives here would send a thing down to the inn with the next of them to go: for nothing, for somebody who has been a help. */
function sends(sim: Sim): { who: string; silver: number } | null {
  const h = going(sim) ? holdAt(sim) : undefined;
  if (!h || h.town || !sim.rs.actors.some((a) => a.id === `npc:${h.who}`) || !all(sim, [{ quiet: true }])) return null;
  return { who: h.who, silver: flagOf(sim, `helped.${h.id}`) ? 0 : 2 };
}
function sendDown(sim: Sim, what: string): boolean {
  const by = sends(sim);
  const nouns = sim.parser.nounsIn(what);
  const { inv } = sim.p;
  const ids = Object.keys(inv).filter((id) => inv[id] > 0 && !sim.content.items[id]?.keep && sim.content.items[id]?.nouns.some((n) => nouns.includes(n)));
  if (!ids.length) return false;
  if (!by) return sim.say(D.words.sendNobody), true;
  if (sim.p.gold < by.silver) return sim.say(D.words.sendSilver.replace('%n', String(by.silver))), true;
  // (One word may do for more than one sort of thing: all of each is meant, but for what is in hand or worn.)
  const kept = ((sim.state.rooms.inn ??= { actors: [], gone: [], shown: [], dead: [], shots: [] }).stored ??= {});
  const names: string[] = [];
  for (const id of ids) {
    const n = inv[id] - (sim.onPerson(id) ? 1 : 0);
    if (n < 1) continue;
    names.push(sim.named(id, n, true));
    sim.lose(id, n);
    kept[id] = (kept[id] ?? 0) + n;
  }
  if (!names.length) return false;
  sim.p.gold -= by.silver;
  sim.sound('take');
  sim.say(D.words.sent.replace('%s', names.join(', ')).replace('%w', nameOf(sim, by.who)));
  return true;
}

/** What is on the buttons for it. */
function offers(): { label: string; say: string; if: Cond[] }[] {
  // (%l is what the thing itself is called.)
  const by: Partial<Record<How, [string, string]>> = { hand: ['Build up their fire (2 wood)', 'build up their fire'], goods: ['%l', 'give them what you have'], mend: ['%l with the Mend spell', 'cast mend'], flame: ['%l with Flame', 'cast flame'], light: ['%l with the Light spell', 'cast light'] };
  return (Object.keys(D.needs) as Need[]).flatMap((need) => {
    const def = D.needs[need];
    // (A ewe is brought home, and there is nothing to do there.)
    if (need === 'stray') return [{ label: def.label, say: def.say, if: [{ country: 'ewe' }] as Cond[] }];
    if (need === 'late') return [{ label: def.label, say: def.say, if: [{ country: 'load' }] as Cond[] }];
    const first = plain(def);
    return HOWS.filter((how) => def.did[how]).flatMap((how) => {
      if (how === first) return [{ label: def.label, say: def.say, if: [{ country: `do:${need}:${how}` }] as Cond[] }];
      const w = by[how];
      return w ? [{ label: w[0].replace('%l', def.label.replace(/ \(.*$/, '')), say: w[1], if: [{ country: `do:${need}:${how}` }, { not: { country: `do:${need}:${first}` } }] as Cond[] }] : [];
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
  return slept ? `${day} ${D.words.since}${raiseBack(sim)}` : `${sim.room.name}. ${day}`;
}

/** Set the country going, by a game's own words for it. */
export function works(content: Content, def: CountryDef, stores: StoresDef, raise: RaiseDef): CountryWorks {
  D = def;
  stock(stores);
  plan(raise);
  const { item, weight, laid: _, ...trunk } = raise.trunk;
  content.items[item] ??= { id: item, kind: 'misc', icon: 'woodpile', weight: 0, carry: -weight, ...trunk };
  content.items[def.load.item] ??= { id: def.load.item, weight: 0, carry: -def.load.weight, name: 'roped load', nouns: ['bundle'], kind: 'misc', icon: 'sack', keep: def.words.loadKeep, look: def.load.held };
  content.items[def.ewe.item] ??= { id: def.ewe.item, weight: 0, name: 'strayed ewe', nouns: ['sheep'], kind: 'misc', keep: def.words.keep, look: def.words.led };
  Object.assign(PROPS, { load: { draw: roped, shadow: (sc: Scene, p: PropDef): void => void sc.shadowEllipse(p.x + 2, p.y, 13, 3) }, doordrift: { draw: doordrift }, lamb: { draw: lamb, shadow: (sc: Scene, p: PropDef): void => void sc.shadowEllipse(p.x + 2, p.y + 1, 5, 1.6) } });
  // (Before the things that could be done anywhere: somebody is waiting for these.)
  content.offers = [...offers(), ...raiseOffers(), ...(content.offers ?? [])];
  return {
    tick,
    greet,
    look,
    parts: (sim, id) => [...parts(sim, id), ...raiseParts(sim, id)],
    retell,
    lit: litUp,
    things: (sim, id) => {
      const built = raiseThings(sim, id);
      const e = ewe(sim, id);
      if (e?.is === 'load') return [...built, { id: 'load', nouns: ['bundle'], x: e.at[0], y: e.at[1] + 1, reach: 400, look: D.load.look.replace('%p', holdAt(sim, e.h)?.name ?? ''), try: [D.needs.late.say] }];
      return e ? [...built, { id: 'strayed', nouns: ['sheep'], x: e.at[0], y: e.at[1] + 1, reach: 400, look: D.ewe.look.replace('%p', holdAt(sim, e.h)?.name ?? ''), try: [D.needs.stray.say] }] : built;
    },
    // One short, in the pen.
    drawn: (sim, id, p) => (p.t === 'sheeppen' && on(sim) && needOf(sim, id) === 'stray' ? { ...p, seed: 1 } : p.t === 'sheep' && p.seed === 4 && id === 'farm' && on(sim) && needOf(sim, id) === 'stray' ? null : raiseDrawn(sim, id, p)),
    passing,
    test,
    line,
    marta,
    gossip,
    key: (sim, id) => {
      if (!going(sim)) return '';
      const need = needOf(sim, id);
      const stands = ewe(sim, id);
      if (stands?.is === 'ewe') return `!ewe${raiseKey(sim, id)}`;
      return `${raiseKey(sim, id)}${stands ? '!load' : ''}${need ? `!${need}` : ''}${num(sim, `did.hay.${id}`) ? `~${flagOf(sim, `poor.${id}`) ? 'p' : ''}${num(sim, 'year.n')}` : ''}${num(sim, 'year.n') >= 4 ? `+${num(sim, 'year.n') % 4}` : ''}`;
    },
    ails: (sim, id) => {
      const h = going(sim) && needOf(sim, id) ? holdAt(sim, id) : undefined;
      return h ? { own: () => ownWord(sim, h), look: fill(sim, lookOf(sim, h, needOf(sim, id)!), h) } : null;
    },
    saysOfWork: raiseSays,
    thanks: (sim, who) => [...D.steads.map((s): [string, string[]] => [s.id, s.who]), ...D.town.map((t): [string, string[]] => [t.id, [t.who]])].some(([id, l]) => l.includes(who) && !!flagOf(sim, `helped.${id}`)),
    season: (sim, who) => (on(sim) ? ways(sim.content, who, yearNow(sim)!.season)[0] ?? null : null),
    back,
    sends,
    sold: (sim, item) => void brought(sim, item),
    felled: (sim, a) => {
      if (!parseWild(sim.state.room) || !culled(sim, a)) return;
      sim.note(D.thin.note);
      if (going(sim)) news(sim, 'thin', { id: sim.state.room }, num(sim, 'year.day'));
    },
    thin,
    shakes: (sim, who) => ['chill', 'ill'].includes(needOf(sim, placeNow(sim)) ?? '') && holdAt(sim)?.who === who && !holdAt(sim)?.town,
    built: raiseJournal,
    chores: (sim) => {
      if (!going(sim)) return [];
      return (on(sim) ? raiseChores(sim) : []).concat(wanted(sim).flatMap(({ h, what, from }) => {
        const [told, near] = ['told', 'near'].map((k) => !!flagOf(sim, `need.${h.id}.${k}`));
        if (!told && !near) return [];
        const den = String(flagOf(sim, `need.${h.id}.den`) ?? '');
        const led = den === 'led';
        const need = what === 'wood' || what === 'food' ? null : what;
        // What has strayed or been left is where it is, until it is brought along; and everything else is at the house.
        const at = told && need && FETCHED.includes(need) && parseWild(den) ? den : h.id;
        const text = led ? fill(sim, need === 'late' ? D.words.carrying : D.words.leading, h) : !told ? (need && PRESSING.includes(need) ? D.words.near : D.words.nearby).replace('%p', h.name) : need ? cap(fill(sim, lookOf(sim, h, need), h)) : shortOf(sim, h.id);
        return [{ id: `want:${h.id}:${what}:${from}`, name: D.words.chore.replace('%p', h.name), text, at }];
      }));
    },
    journal: (sim) => {
      if (!going(sim)) return [];
      return wanted(sim).filter(({ h }) => !h.settled && flagOf(sim, `need.${h.id}.told`)).flatMap(({ h }) => [cap(h.name), `  ${fill(sim, lookOf(sim, h, needOf(sim, h.id)!), h)}`, '']);
    },
  };
}
