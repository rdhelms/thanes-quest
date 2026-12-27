// The country coming back (Content.settle). An empty hut that somebody has
// mended, stocked with wood and food and lit a fire in is seen a long way off, and people come to live
// in it: somebody with a trade, for whom that ground is good. A road is trodden from there to the
// village, by a way that nothing hostile keeps, and nothing hostile keeps it afterwards. What some have
// enough of (wood, food) goes along the roads to whoever is short of it, and what they make goes to a
// stall in the village; a place that wants for nothing grows. The player's own house can have people
// too, in a second hut beside it. While the winter holds only a few would come, to the few places
// that are near enough in: people who are in the valley already, and want a roof (SettleDef.winter).
//
// It is all in the flags, and all of it is to be seen: in the picture, on the map, and in what LOOK
// and the people themselves say. Nothing in this file goes backwards: what a year does to the people
// who have come, once the story is over, is in country.ts.
//
//   back.<room>.roof / wood / food / lit / come / laid.wood / laid.food / well / grown / pane
//   road.<room>   the sides its road goes out by ("ns")
//   back.n, back.trade.<trade>   how many places are lived in, and how many by each trade

import { deadwood, warm } from './cold';
import { pileAt, pileHere, takePile } from './matter';
import { plural } from './combat';
import { goodBed } from './goals';
import { gainSkill, sparing } from './growth';
import { claimRule, GO_IN, goInside, houseDoor, houseFlag, houseKey, houseLit, houseName, houses, mine, owned, parseHome, placeNow } from './home';
import { inWords, priceOf } from './price';
import { all, run } from './rules';
import { depthOf, edgeOf, homes, isPass, keeperAt, kindAt, lair, openingAt, parseWild, placeAt, roadOf, roomOf, sights, toward, wayTo, wildId, crossingAt } from './frontier';
import { mix } from './noise';
import { PH, PW } from './scene';
import type { Sim } from './sim';
import { settlerSays } from './settletalk';
import { putting, ways } from './voice';
import { skyNow, weatherOn } from './weather';
import type { Chore, Cond, Content, LayerDef, LookWhen, NpcDef, PropDef, RoomDef, Rule, SettleDef, SettleSite, SettleTrade, ThingDef, Want } from './types';
import { countryOf } from './works';

type Side = 'n' | 's' | 'e' | 'w';
const SIDES: Side[] = ['n', 'e', 's', 'w'];
const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const BACK: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
const WAY: Record<Side, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
const DAY = 9600;
/** How far out a road is looked for. */
const FAR = 14;

type Kind = 'hut' | 'camp' | 'stone' | 'home';
export type Step = 'roof' | 'wood' | 'food' | 'fire';

export interface Place extends SettleSite {
  id: string;
  x: number;
  y: number;
  kind: Kind;
}

export const listed = (parts: string[], and = 'and'): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${and} ${parts[parts.length - 1]}`);
const cap = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
export const count = (n: number): string => NUMBER[n] ?? String(n);

const def = (sim: Sim): SettleDef | undefined => sim.content.settle;
/** Has the country begun to come back? */
export const settling = (sim: Sim): boolean => !!def(sim) && all(sim, def(sim)!.if);

/** Does the winter still hold, so that only a few would live out there? */
export const wintry = (sim: Sim): boolean => !!def(sim)?.winter && !all(sim, def(sim)!.winter!.until);
/** Would anybody come to live at a place, as the season stands? */
const fit = (sim: Sim, p: Place): boolean => !wintry(sim) || def(sim)!.winter!.who.includes(p.who);
/** How much has to be put by before anybody would come. */
const stock = (sim: Sim, want: Want): number => def(sim)!.stock[want];
/** Is it no weather to set out in? */
const foul = (sim: Sim): boolean => wintry(sim) && weatherOn(sim) && (soonest(sim) ? ['blizzard'] : ['heavy', 'blizzard']).includes(skyNow(sim));
/** Has nobody come to live out there yet? The first of them has been watching for the smoke, and is there the same hour. */
const soonest = (sim: Sim): boolean => wintry(sim) && !Number(sim.state.flags['back.n'] ?? 0);
/** How long after a fire is lit whoever comes to it takes to get there. */
const takes = (sim: Sim): number => (soonest(sim) ? def(sim)!.first.comes : def(sim)!.comes);
/** What is said of a fire in winter with nobody at it yet: whether they are on the way, or wait for the morning, or for the weather. */
const winterWord = (sim: Sim, said: 'soon' | 'waiting'): string => def(sim)!.words[`${said}${foul(sim) ? 'Foul' : soonest(sim) ? (sim.daylight() < 1 ? 'Night' : 'First') : 'Winter'}`];

const flag = (id: string, what: string): string => `back.${id}.${what}`;
export const num = (sim: Sim, id: string, what: string): number => Number(sim.state.flags[flag(id, what)] ?? 0);

/** The place to be lived in on a cell, if it is one: the player's own house is one as well, wherever it is. */
export function placeOn(sim: Sim, id: string): Place | null {
  const s = def(sim);
  const at = parseWild(id);
  if (!s || !at) return null;
  const site = s.sites[at.join(',')];
  if (sim.state.flags['home.at'] === id) return { ...beside(s, site), id, x: at[0], y: at[1], kind: 'home' };
  // (A second house of the player's is theirs, and nobody is wanted in it.)
  return site && !owned(sim.state.flags, id) ? { ...site, id, x: at[0], y: at[1], kind: kindOf(sim.content, at[0], at[1]) } : null;
}

/** Who lives in the second hut at the player's own: one of the few at the inn, if it is the house they wanted. */
export const beside = (s: SettleDef, site?: SettleSite): SettleSite => (site && s.winter?.who.includes(site.who) ? site : s.home);

function kindOf(c: Content, x: number, y: number): Kind {
  const k = kindAt(c, x, y);
  return k === 'pass' ? 'stone' : k === 'camp' ? 'camp' : 'hut';
}

/** Every place that could be lived in, as things stand, the player's own among them. */
export function places(sim: Sim): Place[] {
  const s = def(sim);
  if (!s) return [];
  const f = sim.state.flags;
  const sites = sitesOf(sim.content, s);
  const home = f['home.at'];
  const out = sites.flatMap((p) => (p.id === home ? placeOn(sim, p.id)! : owned(f, p.id) ? [] : p));
  if (typeof home === 'string' && !sites.some((p) => p.id === home)) out.push(placeOn(sim, home)!);
  return out;
}
/** The places marked out to be lived in, worked out once: they are gone through a good deal. */
function sitesOf(c: Content, s: SettleDef): Place[] {
  const was = siteLists.get(s);
  if (was) return was;
  const list = Object.entries(s.sites).map(([k, site]): Place => {
    const [x, y] = k.split(',').map(Number);
    return { ...site, id: wildId(x, y), x, y, kind: kindOf(c, x, y) };
  });
  siteLists.set(s, list);
  return list;
}
const siteLists = new WeakMap<SettleDef, Place[]>();

/** The places somebody has come to live in, in the order they came. */
export function lived(sim: Sim): Place[] {
  return places(sim).filter((p) => num(sim, p.id, 'come')).sort((a, b) => num(sim, a.id, 'come') - num(sim, b.id, 'come'));
}

export const settled = (sim: Sim, id: string): boolean => num(sim, id, 'come') > 0;

/** An empty place the player has reason to come back to: they were told of it, have seen what it could be, or have mended its roof. */
export const marked = (sim: Sim, id: string): boolean => settling(sim) && !!placeOn(sim, id) && (!!num(sim, id, 'roof') || !!sim.state.flags[`told.${id}`] || sim.state.flags[`goal.${id}`] !== undefined);

/** What a place is called: the player's own by the name they gave it. */
function called(sim: Sim, p: Place): string {
  if (p.kind === 'home') return houseName(sim.content, sim.state.flags, p.id);
  return roomOf(sim.content, p.id)?.name ?? '';
}
/** The same, in the middle of a sentence. */
export const calledIn = (sim: Sim, p: Place): string => called(sim, p).replace(/^The /, 'the ').replace(/^Your /, 'your ');

export const nameOf = (sim: Sim, who: string): string => sim.content.chars[who]?.name.replace(/ the .*$/, '') ?? who;
const tradeOf = (sim: Sim, p: Place): SettleTrade => def(sim)!.trades[p.trade];

const lairs = new WeakMap<Content, Map<string, { if?: Cond[] }>>();
/** The place where something with a lair of its own is to be found, by its id. */
function lairAt(c: Content, id: string): { if?: Cond[] } | undefined {
  let at = lairs.get(c);
  if (!at) lairs.set(c, (at = new Map((c.frontier?.haunts ?? []).flatMap((h) => { const l = lair(c, h.kind); return l ? [[wildId(l[0], l[1]), h] as const] : []; }))));
  return at.get(id);
}
/** Is something about here now that the player has been sent to find? */
const sought = (sim: Sim, id: string): boolean => {
  if (sim.state.flags['bounty.room'] === id && !sim.state.flags['bounty.done']) return true;
  const h = lairAt(sim.content, id);
  return !!h && all(sim, h.if);
};

/** Is this somewhere nothing hostile will keep or cross: on a trodden road, or where somebody lives or is building? */
export function tamed(sim: Sim, id: string): boolean {
  const f = sim.state.flags;
  // Unless somebody has been sent there after what lives in it: a road does not move a bear that people are lying awake over.
  if (sought(sim, id)) return false;
  return !!f[`road.${id}`] || !!f[flag(id, 'roof')] || !!f[`raised.${id}`];
}

// ---------------------------------------------------------------------------------------------
// Bringing a place back

const foods = (sim: Sim): string[] => def(sim)!.food.filter((id) => (sim.p.inv[id] ?? 0) > 0);
const wood = (sim: Sim): number => sim.p.inv[sim.content.cold?.fuel ?? 'firewood'] ?? 0;
const spark = (sim: Sim): 'flint' | 'torch' | 'spell' | null =>
  sim.p.inv.flint ? 'flint' : sim.p.inv.torch ? 'torch' : sim.p.spells.includes('flame') && sim.p.mp >= (sim.content.spells.flame?.cost ?? 6) ? 'spell' : null;

const done = (sim: Sim, p: Place, step: Step): boolean => {
  if (step === 'roof') return !!num(sim, p.id, 'roof');
  if (step === 'fire') return !!num(sim, p.id, 'lit');
  return (step === 'wood' ? stacked(sim, p) : num(sim, p.id, step)) >= stock(sim, step);
};
/** Armfuls by the wall already: what has been put by, and the stack somebody left there, for as long as it is left. */
const stacked = (sim: Sim, p: Place): number => num(sim, p.id, 'wood') + (p.kind === 'hut' && pileAt(sim, p.id) ? 1 : 0);
/** Whatever was left here goes in with what is put by. */
function stackUp(sim: Sim, p: Place): void {
  if (p.kind !== 'hut' || !pileHere(sim)) return;
  takePile(sim);
  sim.state.flags[flag(p.id, 'wood')] = num(sim, p.id, 'wood') + 1;
}

/** Has a place all it needs for somebody to come: a roof, wood and food put by, and a fire to be seen by. */
export const ready = (sim: Sim, p: Place): boolean => (['roof', 'wood', 'food', 'fire'] as Step[]).every((step) => done(sim, p, step));

/** The place here that nobody lives in yet, and nobody is on the way to, with nothing hostile in it. */
function open(sim: Sim): Place | null {
  if (!settling(sim)) return null;
  const p = placeOn(sim, placeNow(sim));
  return p && !settled(sim, p.id) && fit(sim, p) && !ready(sim, p) ? p : null;
}
const quiet = (sim: Sim): boolean => all(sim, [{ quiet: true }]);

/** Could this be done here, now, with what the player has? */
function can(sim: Sim, p: Place, step: Step): boolean {
  if (done(sim, p, step) || !quiet(sim)) return false;
  if (step === 'roof') return wood(sim) >= poles(sim, p) && nailed(sim, p);
  if (!done(sim, p, 'roof')) return false;
  if (step === 'wood') return wood(sim) > 0;
  if (step === 'food') return foods(sim).length > 0;
  return (stacked(sim, p) > 0 || wood(sim) > 0) && !!spark(sim);
}

const armfuls = (n: number): string => `${count(n)} ${n === 1 ? 'armful' : 'armfuls'} of wood`;

/** The wood it takes to put a roof on a place, or to mend it. */
const poles = (sim: Sim, p: Place): number => sparing(sim, def(sim)!.roof[p.kind]);
/** Are there nails to be had for it, if it takes any? */
const nails = (sim: Sim, p: Place): string | null => (def(sim)!.nails.for.includes(p.kind) ? def(sim)!.nails.item : null);
const nailed = (sim: Sim, p: Place): boolean => !nails(sim, p) || (sim.p.inv[nails(sim, p)!] ?? 0) > 0;
/** All of what it takes, in words: "three armfuls of wood and a bag of nails". */
const timber = (sim: Sim, p: Place): string => listed([armfuls(poles(sim, p)), ...(nails(sim, p) ? [sim.named(nails(sim, p)!, 1)] : [])]);

/** What a place still wants, in words, before anybody would live in it. `spoken`: as somebody would put it, without the count. */
export function wants(sim: Sim, p: Place, spoken = false): string[] {
  const s = def(sim)!;
  const w = s.words;
  const out: string[] = [];
  if (spoken) return (['roof', 'wood', 'food', 'fire'] as Step[]).filter((k) => !done(sim, p, k)).map((k) => w[k === 'roof' ? `ask.roof.${p.kind}` : `ask.${k}`]);
  if (!done(sim, p, 'roof')) out.push(w[`want.${p.kind}`].replace('%s', timber(sim, p)));
  if (!done(sim, p, 'wood')) out.push(w['want.wood'].replace('%s', armfuls(stock(sim, 'wood') - stacked(sim, p))));
  if (!done(sim, p, 'food')) out.push(w['want.food']);
  if (!done(sim, p, 'fire')) out.push(w['want.fire']);
  return out;
}

/** "What does this place need?" */
export function needs(sim: Sim): void {
  const s = def(sim);
  const p = s && settling(sim) ? placeOn(sim, placeNow(sim)) : null;
  if (!s || !p) return sim.say(s?.words.nowhere ?? sim.text('nothingHere'));
  if (settled(sim, p.id)) return sim.say(state(sim, p));
  if (ready(sim, p)) return sim.say(waiting(sim, p));
  if (!fit(sim, p)) return sim.say(s.words[p.kind === 'home' ? 'unfitHome' : 'unfit']);
  if (!quiet(sim)) return sim.say(s.words.held);
  const w = s.words;
  // At the player's own door it is a second hut that is spoken of.
  const lead = p.kind === 'home' ? w.needsHome : w.needs;
  const from = !done(sim, p, 'roof') && !nailed(sim, p) ? ` ${w.nailsFrom}` : wood(sim) < poles(sim, p) && !done(sim, p, 'roof') ? ` ${w.woodFrom}` : done(sim, p, 'roof') && !done(sim, p, 'food') && !foods(sim).length ? ` ${w.foodFrom}` : '';
  // Whatever would keep people from getting here is worth knowing before the work and not after it.
  const r = route(sim, p);
  sim.say(`${lead.replace('%s', listed(wants(sim, p)))}${from}${r.path ? '' : ` ${r.why}`}`);
}

/** What is said of a place with its fire lit, before anybody has come: that they will, or why they cannot. */
function waiting(sim: Sim, p: Place): string {
  const w = def(sim)!.words;
  const r = route(sim, p);
  if (!r.path) return w.shut.replace('%s', r.why);
  return wintry(sim) ? winterWord(sim, 'waiting').replace(/%w/g, nameOf(sim, p.who)) : w.waiting;
}

/** Do one of the things a place needs, here. `arg`: which. */
/** Would the Mend spell put this roof right: with an armful less than by hand, no nails, and no time gone? */
export function mendable(sim: Sim): boolean {
  const p = placeOn(sim, placeNow(sim));
  return !!p && wood(sim) >= Math.max(1, poles(sim, p) - 1);
}

export function settleDo(sim: Sim, step: Step, by?: 'mend' | 'flame'): void {
  const s = def(sim)!;
  const w = s.words;
  const p = placeOn(sim, placeNow(sim));
  if (!p) return sim.say(w.nowhere);
  if (settled(sim, p.id)) return step === 'wood' || step === 'food' ? settleGive(sim, step) : sim.say(w.theirs);
  if (ready(sim, p)) return sim.say(waiting(sim, p));
  if (!fit(sim, p)) return sim.say(w[p.kind === 'home' ? 'unfitHome' : 'unfit']);
  if (!quiet(sim)) return sim.say(w.busy);
  if (done(sim, p, step)) return sim.say(w[`done.${step}`]);
  const f = sim.state.flags;
  const fuel = sim.content.cold?.fuel ?? 'firewood';
  if (step === 'roof') {
    const spell = by === 'mend';
    const n = spell ? Math.max(1, poles(sim, p) - 1) : poles(sim, p);
    const iron = spell ? null : nails(sim, p);
    if (spell && wood(sim) < n) return sim.say(sim.content.spellwork!.words.roofWood.replace('%s', armfuls(n)));
    if (!spell && (wood(sim) < n || !nailed(sim, p))) {
      const has = [...(wood(sim) ? [armfuls(wood(sim))] : []), ...(iron && nailed(sim, p) ? [sim.named(iron, 1)] : [])];
      return sim.say(`${w[`short.${p.kind}`].replace('%s', timber(sim, p))}${has.length ? ` ${w.have.replace('%s', listed(has))}` : ''}${nailed(sim, p) ? '' : ` ${w.nailsFrom}`}`);
    }
    sim.lose(fuel, n);
    if (iron) sim.lose(iron);
    if (!spell) gainSkill(sim, 'craft', p.kind === 'hut' ? 12 : 24);
    if (!spell) sim.passTime(p.kind === 'hut' ? s.mends : s.builds);
    f[flag(p.id, 'roof')] = sim.state.tick;
    // Whatever had come to a kill lying here goes when it is cleared.
    const off = new Set((sim.room.spawns ?? []).filter((sp) => sp.if && !all(sim, sp.if)).map((sp) => sp.id));
    sim.rs.actors = sim.rs.actors.filter((a) => !off.has(a.id));
    sim.sound('take');
    return sim.say(spell ? sim.content.spellwork!.uses['mend.roof'].say! : w[`did.${p.kind}`]);
  }
  if (!done(sim, p, 'roof')) return sim.say(w[`noroof.${p.kind}`]);
  // With the fire lit already, the last thing put by is what somebody has been waiting for.
  const put = (said: string): void => {
    if (done(sim, p, 'fire') && ready(sim, p)) f[flag(p.id, 'ready')] = sim.state.tick;
    sim.say(done(sim, p, 'fire') && ready(sim, p) ? `${said}\n\n${soon(sim, p)}` : said);
  };
  if (step === 'wood') {
    const n = Math.min(wood(sim), stock(sim, 'wood') - stacked(sim, p));
    if (!n) return sim.say(`${w.noWood}${deadwood(sim) ? ` ${w.fuelHere}` : ''}`);
    stackUp(sim, p);
    sim.lose(fuel, n);
    f[flag(p.id, 'wood')] = num(sim, p.id, 'wood') + n;
    sim.sound('take');
    return put(done(sim, p, 'wood') ? w['did.wood'] : w['did.woodSome'].replace('%s', armfuls(stock(sim, 'wood') - num(sim, p.id, 'wood'))));
  }
  if (step === 'food') {
    const id = foods(sim)[0];
    if (!id) return sim.say(`${w.noFood} ${w.foodFrom}`);
    sim.lose(id);
    f[flag(p.id, 'food')] = num(sim, p.id, 'food') + 1;
    f[flag(p.id, 'hung')] = id;
    sim.sound('take');
    return put(w['did.food'].replace('%s', sim.named(id, 1, true)));
  }
  // Whoever has mended a roof may sit under it by a fire: all it takes is something to burn, put by already or carried.
  const n = stacked(sim, p) ? 0 : Math.min(wood(sim), stock(sim, 'wood'));
  if (!stacked(sim, p) && !n) return sim.say(`${w.noFuel}${deadwood(sim) ? ` ${w.fuelHere}` : ''}`);
  const how = by === 'flame' ? 'spell' : spark(sim);
  if (!how) return sim.say(w.noSpark);
  // It is lit where the hearth is.
  if (p.kind !== 'home' && sim.state.room === p.id) goInside(sim, p.id);
  stackUp(sim, p);
  if (n) sim.lose(fuel, n), (f[flag(p.id, 'wood')] = n);
  if (how === 'torch') sim.lose('torch');
  if (how === 'spell') sim.p.mp -= sim.content.spells.flame?.cost ?? 6;
  f[flag(p.id, 'lit')] = sim.state.tick;
  sim.sound('quest');
  sim.say(`${n ? `${w['did.wood.first']} ` : ''}${w['did.fire']}\n\n${ready(sim, p) ? soon(sim, p) : w.litYet.replace('%s', listed(wants(sim, p)))}`);
}

/** What is said once a place has all it needs: who will come, and when; or why nobody can. */
function soon(sim: Sim, p: Place): string {
  const w = def(sim)!.words;
  const r = route(sim, p);
  return !r.path ? w.shut.replace('%s', r.why) : wintry(sim) ? winterWord(sim, 'soon').replace(/%w/g, nameOf(sim, p.who)) : w.soon;
}

/** Since when somebody could have been on the way to a place: from the fire, or from whatever was put by last after it. */
const since = (sim: Sim, p: Place): number => Math.max(num(sim, p.id, 'lit'), num(sim, p.id, 'ready'));

/** Is somebody on the way here, or only waiting for the light or the weather, so that they could be waited for? */
const expected = (sim: Sim): Place | null => {
  const p = settling(sim) ? placeOn(sim, placeNow(sim)) : null;
  return p && !settled(sim, p.id) && fit(sim, p) && ready(sim, p) && route(sim, p).path ? p : null;
};

/** Sit by the fire that was lit for them until whoever is coming has come: an hour, or a night, or as long as the weather keeps them. */
export function settleWait(sim: Sim): void {
  const w = def(sim)!.words;
  const p = expected(sim);
  if (!p) return sim.say(w.nobodyComing);
  if (!quiet(sim)) return sim.say(w.busy);
  if (p.kind !== 'home' && sim.state.room === p.id) goInside(sim, p.id);
  const from = sim.state.tick;
  while (!settled(sim, p.id) && sim.state.tick - from < 4 * DAY) {
    sim.passTime(100);
    const comes = sim.state.tick >= since(sim, p) + takes(sim) && sim.daylight() >= 1 && !foul(sim);
    if (comes) break;
  }
  warm(sim, 100);
  delete sim.state.flags[flag(p.id, 'tried')];
  sim.say(w.waited);
  // They are seen on the road the moment the clock next looks for them.
  sim.state.tick -= sim.state.tick % 20;
  settleTick(sim);
}

/** Wood or food given to people who are short of it: it sees them right for good. */
export function settleGive(sim: Sim, what: Want): void {
  const s = def(sim)!;
  const w = s.words;
  const p = placeOn(sim, placeNow(sim));
  if (!p || !settled(sim, p.id)) return sim.say(w.nowhere);
  const who = sim.content.chars[p.who].name;
  if (!lacking(sim, p.id).includes(what)) return sim.say(w[`enough.${what}`], who);
  const fuel = sim.content.cold?.fuel ?? 'firewood';
  const need = s.laid[what] - num(sim, p.id, `laid.${what}`);
  let gave = 0;
  if (what === 'wood') {
    gave = Math.min(need, wood(sim));
    if (gave) sim.lose(fuel, gave);
  } else while (gave < need && foods(sim).length) sim.lose((sim.state.flags[flag(p.id, 'gave')] = foods(sim)[0]) as string), gave++;
  if (!gave) return sim.say(w[what === 'wood' ? 'noWood' : 'noFood']);
  sim.state.flags[flag(p.id, `laid.${what}`)] = num(sim, p.id, `laid.${what}`) + gave;
  sim.sound('take');
  const left = need - gave;
  const still = what === 'wood' ? armfuls(left) : left === 1 ? w.oneMeal : w.meals.replace('%n', count(left));
  sim.say(putting(sim.content, p.who, left ? 'more' : 'full', { s: still.replace(' of wood', ''), g: w[`of.${what}`] })[0], who);
}

/** Silver for what people are short of: a load of it is sent for, and it sees them right for good. */
export function settlePay(sim: Sim): void {
  const w = def(sim)!.words;
  const p = placeOn(sim, placeNow(sim));
  if (!p || !settled(sim, p.id)) return sim.say(w.nowhere);
  const who = sim.content.chars[p.who].name;
  const what = lacking(sim, p.id)[0];
  if (!what) return sim.say(w['enough.silver'], who);
  const cost = priceOf(sim, def(sim)!.share);
  if (sim.p.gold < cost) return sim.say(w['short.silver'].replace('%d', inWords(cost)), who);
  sim.p.gold -= cost;
  sim.state.flags[flag(p.id, `laid.${what}`)] = def(sim)!.laid[what];
  gainSkill(sim, 'speech', 8);
  sim.sound('take');
  // (Not the stacking of it: it is not here yet.)
  const glad = putting(sim.content, p.who, 'full', { g: w[`of.${what}`] })[0];
  sim.say(`${w['gave.silver'].replace('%d', inWords(cost)).replaceAll('%g', w[`of.${what}`])} ${glad.slice(glad.indexOf('"'))}`, who);
}

/** A pane of glass set in the wall of a house that is lived in, for a light to stand behind. */
export function settlePane(sim: Sim): void {
  const s = def(sim)!;
  const w = s.words;
  const p = placeOn(sim, placeNow(sim));
  if (!p || !settled(sim, p.id)) return sim.say(w.paneNowhere);
  if (num(sim, p.id, 'pane')) return sim.say(w.paneDone);
  if (!(sim.p.inv[s.pane] > 0)) return sim.say(w.paneNone);
  sim.lose(s.pane);
  sim.state.flags[flag(p.id, 'pane')] = sim.state.tick;
  gainSkill(sim, 'craft', 10);
  sim.award(`pane.${p.id}`, 2);
  sim.sound('take');
  sim.say(w.paneSet.replace(/%w/g, nameOf(sim, p.who)));
}

/** The way to a lit window near enough to be seen through any weather: here, or on the next ground over ("north"). Null where there is none. */
export function windowNear(sim: Sim): string | null {
  const at = parseWild(sim.state.room);
  if (!at || !def(sim)) return null;
  // (One in a house of the player's own shows only while the fire is in.)
  const shows = (id: string): boolean => num(sim, id, 'pane') > 0 || (owned(sim.state.flags, id) && !!houseFlag(sim.state.flags, id, 'pane') && houseLit(sim, id));
  if (shows(sim.state.room)) return 'here';
  const side = SIDES.find((k) => shows(placeAt(sim.content, at[0] + STEP[k][0], at[1] + STEP[k][1])));
  return side ? WAY[side] : null;
}

/** The player has taken a house they had begun on for others as their own: what was put into it is theirs. */
export function settleKeep(sim: Sim, id: string): void {
  const f = sim.state.flags;
  const at = parseWild(id)!;
  const n = num(sim, id, 'wood');
  const mineOf = (what: string): string => houseKey(f, id, what);
  if (n) f[mineOf('wood')] = Number(f[mineOf('wood')] ?? 0) + n;
  if (num(sim, id, 'roof')) f[mineOf('done.roof')] = true;
  if (num(sim, id, 'food')) sim.give(def(sim)!.food.find((x) => sim.content.items[x])!, num(sim, id, 'food'));
  // (A hut built where there was none is still there because it was built.)
  for (const k of [...(kindOf(sim.content, at[0], at[1]) === 'hut' ? ['roof'] : []), 'wood', 'food', 'hung']) delete f[flag(id, k)];
  delete f[`goal.${id}`];
}

// ---------------------------------------------------------------------------------------------
// Roads

/**
 * The way people would come to a place: over open country and through passes that stand open, to the
 * nearest road there is, round anything that keeps its own ground. Ground the player has walked is
 * better known, and is taken for choice. If there is none, why not.
 */
function route(sim: Sim, p: Place): { path: string[]; why: '' } | { path: null; why: string } {
  const c = sim.content;
  const f = sim.state.flags;
  const seek = (strict: boolean, wide = strict): string[] | null => {
    const cost = new Map<string, number>([[p.id, 0]]);
    const from = new Map<string, string>();
    const queue = [p.id];
    const over = new Set<string>();
    while (queue.length) {
      queue.sort((a, b) => cost.get(a)! - cost.get(b)!);
      const at = queue.shift()!;
      if (over.has(at)) continue;
      over.add(at);
      const [x, y] = parseWild(at)!;
      if (at !== p.id && (kindAt(c, x, y) === 'valley' || f[`road.${at}`])) {
        const path = [at];
        while (from.has(path[0])) path.unshift(from.get(path[0])!);
        return path;
      }
      for (const side of SIDES) {
        const [nx, ny] = [x + STEP[side][0], y + STEP[side][1]];
        const to = placeAt(c, nx, ny);
        if (Math.max(Math.abs(nx), Math.abs(ny)) > FAR || !parseWild(to) || over.has(to)) continue;
        const edge = edgeOf(c, x, y, side);
        if (edge === 'wall' || (edge === 'pass' && !f[`pass.${isPass(c, x, y) ? at : to}`])) continue;
        if (strict && keeperAt(c, nx, ny) && sim.kept(to)) continue;
        // Nor past the lair of anything, whether or not it is known to be there, if there is any way round.
        if (wide && lairAt(c, to)) continue;
        // Nobody takes a road through water, or past somewhere with a tale to it, if there is another way.
        const awkward = kindAt(c, nx, ny) === 'mere' || sights(c).has(to) ? 1.5 : 0;
        const n = cost.get(at)! + (f[`seen.${to}`] || sim.state.rooms[to] ? 1 : 1.4) + awkward;
        if (n >= (cost.get(to) ?? Infinity)) continue;
        cost.set(to, n);
        from.set(to, at);
        queue.push(to);
      }
    }
    return null;
  };
  const path = seek(true) ?? seek(true, false);
  if (path) return { path, why: '' };
  const w = def(sim)!.words;
  const kept = seek(false)?.find((id) => id !== p.id && sim.kept(id));
  if (!kept) return { path: null, why: w.shutPass };
  const [x, y] = parseWild(kept)!;
  return { path: null, why: w.shutKept.replace('%n', roomOf(c, kept)!.name.replace(/^The /, 'the ')).replace('%s', wayTo(x - p.x, y - p.y)) };
}

const sideOf = (a: string, b: string): Side => {
  const [p, q] = [parseWild(a)!, parseWild(b)!];
  return SIDES.find((s) => p[0] + STEP[s][0] === q[0] && p[1] + STEP[s][1] === q[1])!;
};

/** Tread a road along a path of places next to each other. */
function tread(sim: Sim, path: string[]): void {
  const f = sim.state.flags;
  const add = (id: string, side: Side): void => {
    const was = String(f[`road.${id}`] ?? '');
    if (!was.includes(side)) f[`road.${id}`] = SIDES.filter((s) => was.includes(s) || s === side).join('');
  };
  for (let k = 1; k < path.length; k++) {
    add(path[k - 1], sideOf(path[k - 1], path[k]));
    add(path[k], sideOf(path[k], path[k - 1]));
  }
}

/** A road trodden to somewhere that people have begun to go, though nobody lives there; if there is a way, and it wants one. */
export function treadTo(sim: Sim, id: string): void {
  const at = parseWild(id);
  if (!at || sim.state.flags[`road.${id}`]) return;
  const { path } = route(sim, { id, x: at[0], y: at[1] } as Place);
  if (path) tread(sim, path);
}

/** The sides a road goes out of a place by. */
export const roadSides = (flags: Record<string, unknown>, id: string): Side[] => SIDES.filter((s) => String(flags[`road.${id}`] ?? '').includes(s));

/** Is this place on the roads: one of them, or in the village's own country? */
export function onRoads(sim: Sim, id: string): boolean {
  const at = parseWild(id);
  return !!sim.state.flags[`road.${id}`] || (!at ? depthOfRoom(sim, id) : kindAt(sim.content, at[0], at[1]) === 'valley');
}
function depthOfRoom(sim: Sim, id: string): boolean {
  const g = sim.content.frontier?.grid[id];
  return !!g && depthOf(sim.content, g[0], g[1]) === 0;
}

/** Where a road goes on to from here by one side: the first place anybody lives, or the village. */
function leadsTo(sim: Sim, id: string, side: Side): string {
  const c = sim.content;
  let at = id;
  const seen = new Set([id]);
  let ways: [string, Side][] = [[at, side]];
  while (ways.length) {
    const next: [string, Side][] = [];
    for (const [from, s] of ways) {
      const [x, y] = parseWild(from)!;
      at = placeAt(c, x + STEP[s][0], y + STEP[s][1]);
      if (seen.has(at)) continue;
      seen.add(at);
      const [u, v] = parseWild(at) ?? [0, 0];
      if (!parseWild(at) || kindAt(c, u, v) === 'valley') return def(sim)!.words.village;
      const p = placeOn(sim, at);
      if (p && settled(sim, at)) return calledIn(sim, p);
      for (const t of roadSides(sim.state.flags, at)) if (t !== BACK[s]) next.push([at, t]);
    }
    ways = next;
  }
  return def(sim)!.words.village;
}

/** What is to be seen of a road here: a sentence for LOOK, or nothing where there is none. */
export function roadSays(sim: Sim): string {
  const id = sim.state.room;
  const at = parseWild(id);
  const s = def(sim);
  if (!s || !at) return '';
  const sides = roadSides(sim.state.flags, id);
  if (!sides.length) return '';
  // Two ways to the same place are told together.
  const to = new Map<string, Side[]>();
  for (const side of sides) {
    const where = leadsTo(sim, id, side);
    to.set(where, [...(to.get(where) ?? []), side]);
  }
  return s.words.road.replace('%s', listed([...to].map(([where, by]) => `${listed(by.map((b) => WAY[b]))} to ${where}`)));
}

/** A clear spot by the road for a waymark: off the way, and off whatever stands here. */
export function clearSpot(room: RoomDef): [number, number] | null {
  const spots: [number, number][] = [[182, 128], [138, 128], [200, 127], [120, 127], [218, 128], [102, 128], [236, 128], [84, 128]];
  const props = [...room.scene.props, ...(room.scene.when ?? []).flatMap((w) => w.props ?? [])];
  const wide = (p: PropDef): [number, number] => (p.t === 'hall' ? [p.x - 14, p.x + (p.w ?? 60) + 14] : p.t === 'woodpile' ? [p.x - 4, p.x + 36] : p.t === 'scarp' ? [999, 999] : [p.x - (p.w ?? p.r ?? 16) / 2 - 8, p.x + (p.w ?? p.r ?? 16) / 2 + 8]);
  return spots.find(([x, y]) => !props.some((p) => p.y > y - 20 && p.y < y + 26 && x > wide(p)[0] && x < wide(p)[1])) ?? null;
}

/** What a road adds to the picture of a place out in the country. */
export function roadParts(sim: Sim, id: string): { props?: PropDef[]; layers?: LayerDef[] }[] {
  const at = parseWild(id);
  const sides = at && def(sim) ? roadSides(sim.state.flags, id) : [];
  if (!at || !sides.length) return [];
  const room = roomOf(sim.content, id)!;
  const top = room.scene.walkTop;
  const mid: [number, number] = [160, 138];
  const end: Record<Side, [number, number][]> = { n: [[164, 120], [158, top], [162, Math.max(top - 26, (room.scene.horizon ?? 60) + 6)]], s: [[156, 152], [160, PH + 6]], w: [[96, 140], [-8, 137]], e: [[224, 136], [PW + 8, 139]] };
  const layers: LayerDef[] = sides.map((s) => ({ t: 'road', w: 10, pts: [mid, ...end[s]] }));
  // To the door of whoever lives here.
  const yard = settled(sim, id) || placeOn(sim, id) ? doorstep(sim.content, id, placeOn(sim, id)?.kind === 'home') : null;
  if (yard) layers.push({ t: 'road', w: 7, pts: [mid, [(mid[0] + yard[0]) / 2, 135], yard] });
  const mark = !yard && (at[0] + at[1]) % 2 === 0 ? clearSpot(room) : null;
  return [{ layers, ...(mark ? { props: [{ t: 'waypost', x: mark[0], y: mark[1] }] } : {}) }];
}

/** The picture's key for its road. */
export const roadKey = (sim: Sim, id: string): string => (sim.state.flags[`road.${id}`] ? `=${sim.state.flags[`road.${id}`]}` : '');

/** On the valley's own paths, where they went already, for the new road to be told along with. */
function valleyRoad(sim: Sim): string {
  const at = parseWild(sim.state.room);
  return at && kindAt(sim.content, at[0], at[1]) === 'valley' ? `${roadOf(sim.content, at[0], at[1]).says} ` : '';
}

/** The road here, as a thing to be looked at and followed. */
export function settleThings(sim: Sim): ThingDef[] {
  const at = parseWild(sim.state.room);
  const says = `${valleyRoad(sim)}${roadSays(sim)}`;
  if (!at || !roadSays(sim)) return [];
  const out: ThingDef[] = [{ id: 'road', nouns: ['path'], x: 160, y: 138, reach: 400, look: says }];
  const mark = roadParts(sim, sim.state.room)[0]?.props?.[0];
  if (mark) out.push({ id: 'waypost', nouns: ['cairn', 'sign', 'banner'], x: mark.x, y: mark.y + 2, reach: 400, look: `${def(sim)!.words.waypost} ${says}` });
  return out;
}

/** Does the valley's own path run out of this side of here? A place made by hand has one wherever it can be left. */
const pathGoes = (c: Content, x: number, y: number, side: Side): boolean => kindAt(c, x, y) !== 'valley' || roadOf(c, x, y).ways.includes(side);

/** Which way a road goes on through the valley, from where it comes in to the village: along the roads that were always there. */
function valleyWay(c: Content, from: string): string[] {
  const seen = new Map<string, string | null>([[from, null]]);
  const queue = [from];
  const middle = placeAt(c, 0, 0);
  while (queue.length) {
    const at = queue.shift()!;
    if (at === middle) {
      const path: string[] = [];
      for (let p: string | null = at; p; p = seen.get(p) ?? null) path.push(p);
      return path;
    }
    const cell = gridOf(c, at);
    if (!cell) continue;
    for (const side of SIDES) {
      const [x, y] = [cell[0] + STEP[side][0], cell[1] + STEP[side][1]];
      const to = placeAt(c, x, y);
      if (seen.has(to) || depthOf(c, x, y) > 0 || !roomOf(c, at)?.exits?.[side]) continue;
      // Only where there is a path to be seen going.
      if (!pathGoes(c, cell[0], cell[1], side) || !pathGoes(c, x, y, BACK[side])) continue;
      seen.set(to, at);
      queue.push(to);
    }
  }
  return [];
}
const gridOf = (c: Content, id: string): [number, number] | null => c.frontier?.grid[id] ?? parseWild(id);

/** Every trodden road, for the map: each place on one, and the sides it goes out by, with the way on through the valley to the village. */
export function chartRoads(c: Content, flags: Record<string, unknown>): { x: number; y: number; sides: Side[] }[] {
  const out = new Map<string, Set<Side>>();
  const add = (id: string, side: Side): void => void (out.get(id) ?? out.set(id, new Set()).get(id)!).add(side);
  for (const k of Object.keys(flags)) {
    if (!k.startsWith('road.wild_')) continue;
    const id = k.slice(5);
    const [x, y] = parseWild(id)!;
    for (const s of roadSides(flags, id)) add(id, s);
    if (kindAt(c, x, y) !== 'valley') continue;
    const way = valleyWay(c, id);
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [gridOf(c, way[i - 1])!, gridOf(c, way[i])!];
      const side = SIDES.find((s) => a[0] + STEP[s][0] === b[0] && a[1] + STEP[s][1] === b[1])!;
      add(way[i - 1], side);
      add(way[i], BACK[side]);
    }
  }
  return [...out].map(([id, sides]) => ({ x: gridOf(c, id)![0], y: gridOf(c, id)![1], sides: [...sides] }));
}

/** How many places on it is from one place to another by road, the valley being all road; or null if no road goes there. */
export function byRoad(sim: Sim, from: [number, number], to: [number, number]): number | null {
  const c = sim.content;
  const f = sim.state.flags;
  const isOn = (x: number, y: number): boolean => depthOf(c, x, y) === 0 || !!f[`road.${wildId(x, y)}`];
  if (!isOn(...from) || !isOn(...to)) return null;
  const far = new Map<string, number>([[from.join(), 0]]);
  const queue = [from];
  while (queue.length) {
    const [x, y] = queue.shift()!;
    const n = far.get(`${x},${y}`)!;
    if (x === to[0] && y === to[1]) return n;
    const inside = depthOf(c, x, y) === 0;
    for (const s of SIDES) {
      const next: [number, number] = [x + STEP[s][0], y + STEP[s][1]];
      const trodden = roadSides(f, wildId(x, y)).includes(s);
      if (far.has(next.join()) || !isOn(...next) || !(trodden || (inside && depthOf(c, ...next) === 0))) continue;
      far.set(next.join(), n + 1);
      queue.push(next);
    }
  }
  return null;
}

/** The places passed through going by road from one to another, both among them; or null if no road goes there. */
export function roadBetween(sim: Sim, a: string, b: string): string[] | null {
  const c = sim.content;
  const from = new Map<string, string | null>([[a, null]]);
  const queue = [a];
  while (queue.length) {
    const at = queue.shift()!;
    if (at === b) {
      const path: string[] = [];
      for (let p: string | null = at; p; p = from.get(p) ?? null) path.unshift(p);
      return path;
    }
    const cell = gridOf(c, at);
    if (!cell) continue;
    const inside = depthOf(c, cell[0], cell[1]) === 0;
    for (const s of SIDES) {
      const [x, y] = [cell[0] + STEP[s][0], cell[1] + STEP[s][1]];
      const to = placeAt(c, x, y);
      if (from.has(to) || !(roadSides(sim.state.flags, at).includes(s) || (inside && depthOf(c, x, y) === 0 && !!roomOf(c, at)?.exits?.[s]))) continue;
      from.set(to, at);
      queue.push(to);
    }
  }
  return null;
}

/** "Follow the road": off along it, if it only goes one way from here, or else which ways there are. */
function follow(sim: Sim): void {
  const sides = roadSides(sim.state.flags, sim.state.room);
  const ways = valleyRoad(sim);
  if (sides.length > 1 || ways) return sim.say(ways + roadSays(sim));
  const top = sim.scene().walkTop;
  const [x, y] = { n: [160, top + 2], s: [160, PH - 2], w: [2, 138], e: [PW - 3, 138] }[sides[0]];
  sim.note(def(sim)!.words.followOne);
  sim.walk(x, y, undefined, sides[0]);
}

// ---------------------------------------------------------------------------------------------
// Who is short of what, and who sends it

/** Who keeps each place that is short of something in it: another place, by the roads, or the player, by hand. */
export function supply(sim: Sim): Map<string, Partial<Record<Want, string>>> {
  const s = def(sim)!;
  const list = lived(sim);
  // (Whoever never got their hay in has nothing to send anybody.)
  const left = new Map(list.map((p) => [p.id, tradeOf(sim, p).gives && !sim.state.flags[`poor.${p.id}`] ? s.loads : 0]));
  const out = new Map<string, Partial<Record<Want, string>>>();
  for (const p of list) {
    const got: Partial<Record<Want, string>> = {};
    for (const want of tradeOf(sim, p).lacks) {
      if (num(sim, p.id, `laid.${want}`) >= s.laid[want]) {
        got[want] = 'hand';
        continue;
      }
      const near = list
        .filter((q) => q.id !== p.id && tradeOf(sim, q).gives === want && left.get(q.id)!)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!near) continue;
      left.set(near.id, left.get(near.id)! - 1);
      got[want] = near.id;
    }
    out.set(p.id, got);
  }
  return out;
}

/** What a place is short of, and nobody sends it. */
export function lacking(sim: Sim, id: string): Want[] {
  const p = placeOn(sim, id);
  if (!p || !settled(sim, id)) return [];
  const got = supply(sim).get(id) ?? {};
  return tradeOf(sim, p).lacks.filter((w) => !got[w]);
}

// ---------------------------------------------------------------------------------------------
// Time going by

/** Each tick: whoever has seen a fire arrives, and a place that wants for nothing grows. */
export function settleTick(sim: Sim): void {
  const s = def(sim);
  if (!s || sim.state.tick % 20 || !settling(sim)) return;
  const f = sim.state.flags;
  const now = sim.state.tick;
  // The first time an empty place is seen with the winter over and nothing hostile in it, what it could be.
  const here = open(sim);
  if (here && here.kind !== 'home' && !num(sim, here.id, 'roof') && !f[`told.${here.id}`] && quiet(sim)) {
    f[`told.${here.id}`] = true;
    sim.note(sim.state.flags[`asked.${here.who}`] ? s.words['first.asked'].replace('%w', nameOf(sim, here.who)).replace('%s', listed(wants(sim, here))) : s.words[`first.${here.kind}${wintry(sim) ? '.winter' : ''}`]);
  }
  for (const p of places(sim)) {
    if (!num(sim, p.id, 'lit')) continue;
    if (!settled(sim, p.id)) {
      if (!ready(sim, p)) continue;
      // They travel by day, and come when there is light to see the smoke by.
      if (now < since(sim, p) + takes(sim) || sim.daylight() < 1 || now < num(sim, p.id, 'tried') || foul(sim)) continue;
      const r = route(sim, p);
      if (r.path) arrive(sim, p, r.path);
      else {
        if (!num(sim, p.id, 'tried')) sim.note(s.words.shutNote.replace('%s', calledIn(sim, p)));
        f[flag(p.id, 'tried')] = now + 600;
      }
      continue;
    }
    if (p.kind === 'home') tend(sim);
    // Nobody else comes to join them until the winter is over.
    if (num(sim, p.id, 'grown') || wintry(sim)) continue;
    if (lacking(sim, p.id).length) delete f[flag(p.id, 'well')];
    else if (!num(sim, p.id, 'well')) f[flag(p.id, 'well')] = now;
    else if (now - num(sim, p.id, 'well') >= s.grows) {
      f[flag(p.id, 'grown')] = now;
      if (placeNow(sim) === p.id) {
        come(sim, p, [p.kin]);
        sim.note(s.words.grewHere);
      }
    }
  }
}

/** Whoever lives beside the player's house keeps the fire in there, and the woodstack up. */
function tend(sim: Sim): void {
  const f = sim.state.flags;
  const now = sim.state.tick;
  if (Number(f['home.burns'] ?? 0) < now + DAY / 2) f['home.burns'] = now + DAY;
  if (now - num(sim, String(f['home.at']), 'chopped') < DAY) return;
  f[flag(String(f['home.at']), 'chopped')] = now;
  if (Number(f['home.wood'] ?? 0) < 6) f['home.wood'] = Number(f['home.wood'] ?? 0) + 1;
}

/** Somebody comes to an empty place without its having been made ready, and does it up themselves. False if there is no way there. */
export function moveIn(sim: Sim, id: string): boolean {
  const s = def(sim)!;
  const f = sim.state.flags;
  const p = placeOn(sim, id)!;
  f[flag(id, 'roof')] = sim.state.tick;
  const r = route(sim, p);
  if (!r.path) return delete f[flag(id, 'roof')], false;
  tread(sim, r.path);
  for (const k of ['lit', 'come']) f[flag(id, k)] = sim.state.tick;
  for (const k of ['wood', 'food'] as Want[]) f[flag(id, k)] = s.stock[k];
  f[flag(id, 'hung')] = s.food.find((x) => sim.content.items[x])!;
  delete f[`goal.${id}`];
  for (const k of ['back.n', `back.trade.${p.trade}`]) f[k] = Number(f[k] ?? 0) + 1;
  if (f[`back.trade.${p.trade}`] === 1) run(sim, (tradeOf(sim, p).first ?? []).filter((e) => !('note' in e)));
  return true;
}

/** The house is shut up: the fire out, and what was put by gone. */
export function moveOut(sim: Sim, id: string): void {
  const f = sim.state.flags;
  if (f[flag(id, 'grown')]) f[flag(id, 'were')] = f[flag(id, 'grown')];
  for (const k of ['come', 'lit', 'wood', 'food', 'grown', 'well', 'ready', 'tried', 'hung']) delete f[flag(id, k)];
}

/** Those who shut it up are back in it. */
export function moveBack(sim: Sim, id: string): void {
  const f = sim.state.flags;
  const s = def(sim)!;
  for (const k of ['lit', 'come']) f[flag(id, k)] = sim.state.tick;
  for (const k of ['wood', 'food'] as Want[]) f[flag(id, k)] = Math.max(num(sim, id, k), s.stock[k]);
  if (f[flag(id, 'were')]) f[flag(id, 'grown')] = f[flag(id, 'were')];
  delete f[flag(id, 'were')];
}

function arrive(sim: Sim, p: Place, path: string[]): void {
  const s = def(sim)!;
  const f = sim.state.flags;
  // Somebody who had shut it up for the winter has seen the smoke: they are only coming home.
  if (f[`shut.${p.id}`]) {
    delete f[`shut.${p.id}`];
    moveBack(sim, p.id);
    if (placeNow(sim) === p.id) come(sim, p, [p.who]);
    return sim.note(s.words[placeNow(sim) !== p.id ? 'home' : sim.state.room === p.id ? 'homeHere' : 'homeIn'].replace('%s', nameOf(sim, p.who)).replace('%p', calledIn(sim, p)));
  }
  const trade = tradeOf(sim, p);
  const first = !f[`back.trade.${p.trade}`];
  tread(sim, path);
  f[flag(p.id, 'come')] = sim.state.tick;
  delete f[`goal.${p.id}`];
  for (const k of ['back.n', `back.trade.${p.trade}`]) f[k] = Number(f[k] ?? 0) + 1;
  sim.award(`back.${f['back.n']}`, 5);
  sim.sound('quest');
  const who = sim.content.chars[p.who].name;
  if (placeNow(sim) === p.id) {
    come(sim, p, [p.who]);
    const within = sim.state.room === p.id ? '' : 'In';
    const said = s.words[within ? 'arrivesIn' : 'arrivesHere'].replace('%s', who);
    if (Number(f['back.n']) === 1) sim.say(p.who === s.first.who ? s.words[`arrivesFirst${within}`] : said);
    else sim.note(said);
  } else {
    sim.note(s.words.arrives.replace('%s', who).replace('%p', calledIn(sim, p)));
    // Not still on the floor at the inn, if that is where the player has just been told of it.
    if (sim.rs.actors.some((a) => a.id === `npc:${p.who}`)) sim.place(p.who);
  }
  if (first && trade.first) run(sim, trade.first);
}

/** Somebody walks in to where they live, by the road, while the player is there. */
function come(sim: Sim, p: Place, who: string[]): void {
  sim.muster();
  const side = roadSides(sim.state.flags, p.id)[0] ?? 'n';
  // Inside, it is in at the door that they come.
  const door = parseHome(sim.state.room) && sim.room.doors!.find((d) => d.out)!;
  const from: Record<Side, [number, number]> = { n: [160, sim.scene().walkTop + 4], s: [160, 160], w: [9, 138], e: [PW - 10, 138] };
  for (const id of who) {
    const a = sim.rs.actors.find((b) => b.id === `npc:${id}`);
    if (!a) continue;
    [a.tx, a.ty] = [a.x, a.y];
    [a.x, a.y] = door ? [(door.x0 + door.x1) / 2, door.y1 + 6] : from[side];
    a.wait = 0;
  }
}

/** A night under the roof of whoever lives here. */
export function settleSleep(sim: Sim): void {
  const w = def(sim)!.words;
  if (placeOn(sim, sim.state.room)?.kind !== 'home' && parseWild(sim.state.room)) goInside(sim, sim.state.room);
  const p = sim.p;
  const phase = ((sim.state.tick + DAY * 0.12) % DAY) / DAY;
  sim.passTime(Math.round((((0.01 - phase + 1) % 1) || 1) * DAY));
  [p.hp, p.mp, p.sp] = [p.maxHp, p.maxMp, p.maxSp];
  warm(sim, 100);
  if (settled(sim, placeNow(sim))) goodBed(sim);
  sim.say(settled(sim, placeNow(sim)) || sim.state.flags['home.at'] === sim.state.room ? w.slept : w.sleptAlone);
}

// ---------------------------------------------------------------------------------------------
// Telling

/** How a place does, in a sentence or two, as anybody could see it. */
function state(sim: Sim, p: Place): string {
  const w = def(sim)!.words;
  const short = lacking(sim, p.id);
  const who = nameOf(sim, p.who);
  const ails = countryOf(sim)?.ails(sim, p.id);
  if (ails) return ails.look;
  if (short.length) return w.isShort.replace('%w', who).replace('%s', listed(short.map((x) => w[`of.${x}`])));
  return (num(sim, p.id, 'grown') ? w.isGrown : w.isWell).replace('%w', who);
}

/** Has whoever is waiting for this house said that it is the one? */
const asked = (sim: Sim, p: Place): boolean => !!sim.state.flags[`asked.${p.who}`] && waitsFor(sim, p.who)?.id === p.id;
/** The houses that are being brought back, or have been asked for, with nobody in them yet. */
const begunOn = (sim: Sim): Place[] => places(sim).filter((p) => !settled(sim, p.id) && (num(sim, p.id, 'roof') || asked(sim, p)));
/** How far on it is, and what it still wants. */
function begunText(sim: Sim, p: Place): string {
  const w = def(sim)!.words;
  if (ready(sim, p)) return waiting(sim, p);
  return `${asked(sim, p) ? w.asked.replace(/%w/g, nameOf(sim, p.who)) : ''}${(num(sim, p.id, 'roof') ? w.begun : w.unbegun).replace('%s', listed(wants(sim, p)))}`;
}

/** The country, place by place: where there are people, how they do, and what has been begun. */
export function settleJournal(sim: Sim): string[] {
  const s = def(sim);
  if (!s || !settling(sim)) return [];
  const w = s.words;
  const here = lived(sim);
  const old = countryOf(sim)?.journal(sim) ?? [];
  const begun = begunOn(sim);
  if (!here.length && !begun.length) return old;
  const got = supply(sim);
  const out: string[] = [];
  for (const p of here) {
    const from = tradeOf(sim, p).lacks.flatMap((x) => {
      const by = got.get(p.id)?.[x];
      return by && by !== 'hand' ? [w[`sent.${x}`].replace('%s', nameOf(sim, placeOn(sim, by)!.who))] : [];
    });
    out.push(`${cap(called(sim, p))}: ${sim.content.chars[p.who].name}`, `  ${[state(sim, p), ...from].join(' ')}`, '');
  }
  for (const p of begun) out.push(cap(called(sim, p)), `  ${begunText(sim, p)}`, '');
  return [...out, ...old];
}

/** What a house short of wood or food is short of, in a sentence. */
export const shortOf = (sim: Sim, id: string): string => state(sim, placeOn(sim, id)!);

/** Every house that somebody has asked for, or that has been begun on, until they are in it. */
export function settleChores(sim: Sim): Chore[] {
  if (!def(sim) || !settling(sim)) return [];
  return begunOn(sim).map((p) => ({ id: `house:${p.id}`, name: def(sim)!.words[asked(sim, p) ? 'choreFor' : 'chore'].replace('%w', nameOf(sim, p.who)).replace('%p', calledIn(sim, p)), text: begunText(sim, p), at: p.id }));
}

/** The page of it, asked for by name. */
export function settlePage(sim: Sim): void {
  const w = def(sim)!.words;
  const lines = settleJournal(sim);
  sim.page(w.pageTitle, lines.length ? lines.slice(0, -1) : [!settling(sim) ? w.pageWinter : wintry(sim) ? w.pageCold : w.pageNone]);
}

/** Whoever lives here, or waits for a roof somewhere, only talked to: what is on their mind (see settletalk.ts). */
export function settleTalk(sim: Sim): void {
  const about = sim.rs.actors.filter((a) => a.kind === 'npc' && def(sim)!.talk.manner[a.ref]).sort((a, b) => Number(b.ref === sim.talking) - Number(a.ref === sim.talking) || Math.hypot(a.x - sim.p.x, a.y - sim.p.y) - Math.hypot(b.x - sim.p.x, b.y - sim.p.y))[0];
  const says = about && settlerSays(sim, about.ref, '');
  if (says) sim.say(says, sim.content.chars[about.ref].name);
}

/** Where the roads out of a place go: "north to Hollowmere and east to the Lee Croft". */
export function roadWays(sim: Sim, p: Place): string {
  return listed(roadSides(sim.state.flags, p.id).map((side) => `${WAY[side]} to ${leadsTo(sim, p.id, side)}`));
}

/** What whoever carries things along the roads says they have on them, which is what is truly going from one place to another. */
export function carrierSays(sim: Sim): void {
  const w = def(sim)!.words;
  const who = sim.content.chars[def(sim)!.carrier.who].name;
  const loads = [...supply(sim)].flatMap(([to, got]) => (Object.entries(got) as [Want, string][]).filter(([, by]) => by !== 'hand').map(([what, by]) => ({ what, by, to })));
  const day = Math.floor(sim.state.tick / DAY);
  if (!loads.length) return sim.say(w.carrierNone, who);
  const l = loads[(day + mix(...(parseWild(sim.state.room) ?? [0, 0]), 1303)) % loads.length];
  sim.say(w.carrier.replace('%g', w[`load.${l.what}`]).replace('%a', calledIn(sim, placeOn(sim, l.by)!)).replace('%b', calledIn(sim, placeOn(sim, l.to)!)), who);
}

/** The place somebody who is in the valley already is waiting to live in, until they do. */
export function waitsFor(sim: Sim, who: string): Place | null {
  const s = def(sim);
  if (!s?.winter?.who.includes(who) || !settling(sim)) return null;
  const p = places(sim).find((q) => q.who === who);
  return p && !settled(sim, p.id) ? p : null;
}

/** Whichever of the few in the valley is next to be found a roof, and has come out to say so: none while one is on their way already. */
export function asking(sim: Sim): string | null {
  const s = def(sim);
  if (!s?.winter || !settling(sim)) return null;
  const next = s.winter.who.find((who) => waitsFor(sim, who));
  return next && !ready(sim, waitsFor(sim, next)!) ? next : null;
}

/** Whoever is next says which house they want, once, and what is in the way of it. The first of them brings something for it. */
export function settleAsk(sim: Sim): void {
  const who = asking(sim);
  if (!who || sim.state.flags[`asked.${who}`]) return;
  const s = def(sim)!;
  const w = s.words;
  const p = waitsFor(sim, who)!;
  const name = sim.content.chars[who].name;
  sim.state.flags[`asked.${who}`] = true;
  if (who === s.first.who) {
    const kept = !p || p.kind === 'home' ? '' : keptBy(sim, p.id);
    const put = (t: string): string => t.replace('%p', calledIn(sim, p)).replace('%d', toward(p.x, p.y)).replace('%k', kept);
    sim.say(put(p.kind === 'home' ? w['asks.beside'] : `${w.asks}${kept ? w['asks.kept'] : ''}${w['asks.after']}`), name);
    for (const item of p.kind === 'home' ? s.first.beside : s.first.brings) sim.give(item);
    sim.sound('take');
  } else sim.say(`${w[`asks.${who}`]}\n\n${settlerSays(sim, who, 'settling')}`, name);
  markOne(sim, p);
}

/** What keeps a place, as it would be said in the middle of a sentence ("a wolf"), or nothing. */
export function keptBy(sim: Sim, id: string): string {
  const held = sim.kept(id) ? (roomOf(sim.content, id)!.spawns ?? []).filter((x) => x.post) : [];
  if (!held.length) return '';
  const name = plural(sim.content.enemies[held[0].kind].name, held.filter((x) => x.kind === held[0].kind).length);
  return name[0].toLowerCase() + name.slice(1);
}

/** Mark the nearest empty place on the map, for somebody told that there are some. */
export function settleMark(sim: Sim): void {
  const list = places(sim).filter((p) => (wintry(sim) ? fit(sim, p) : p.kind === 'hut') && !ready(sim, p)).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));
  markOne(sim, list[0]);
}

/** Mark the place somebody wants to live in, once they have said which it is. */
export function settleWants(sim: Sim, who: string): void {
  const p = waitsFor(sim, who);
  if (p && !ready(sim, p)) markOne(sim, p);
}

function markOne(sim: Sim, p: Place | undefined): void {
  if (!p || sim.state.flags[`goal.${p.id}`]) return;
  if (placeNow(sim) !== p.id) sim.state.flags[`goal.${p.id}`] = p.id;
  sim.note(def(sim)!.words.marked.replace('%s', called(sim, p)));
}

/** Lines about the country and the places in it that are not a verb and a noun. True if this was one, and is answered. */
export function settleLine(sim: Sim, line: string): boolean {
  if (!def(sim)) return false;
  const l = line.trim().toLowerCase().replace(/[?.!]+$/, '');
  if (/^(?:how|what)(?:'s|s| is| are| does| do)?\s+(?:about\s+)?(?:the\s+|my\s+|our\s+)?(?:country|land|countryside|settlers|settlements|steadings|people out there|places|roads)(?:\s+(?:doing|going|getting on|faring|coming on|look|like))?$|^(?:the\s+)?(?:country|settlers|settlements|steadings)$|^(?:show|list|see|check|read)\s+(?:me\s+)?(?:the\s+)?(?:country|settlers|settlements|steadings)$/.test(l)) {
    // Somebody here who has a view of it is asked; otherwise it is what the player knows.
    settlePage(sim);
    return true;
  }
  // The player's own roof is mended from inside; "mend" on its own is a word for healing.
  if (/^(?:mend|rethatch|re-thatch|fix|repair|patch)\s+(?:up\s+)?(?:the\s+|my\s+)?(?:roof|thatch|hole)\b/.test(l) && (parseHome(placeNow(sim)) || owned(sim.state.flags, sim.state.room))) {
    if (parseHome(sim.state.room)) run(sim, [{ cmd: 'close roof' }]);
    else sim.say(def(sim)!.words[houseFlag(sim.state.flags, sim.state.room, 'done.roof') ? 'done.roof' : 'mendInside']);
    return true;
  }
  if (!settling(sim)) return false;
  if (/^(?:follow|take|walk|go|keep to|stick to)(?: along| down| up| on)?\s+(?:the |this )?(?:road|path|track|way)(?: home)?$/.test(l) && roadSays(sim)) {
    follow(sim);
    return true;
  }
  const p = placeOn(sim, placeNow(sim));
  if (!p) return false;
  // "Pay Hild for what they need": silver sent for it.
  if (settled(sim, p.id) && /^(?:pay|buy|give silver)\b.*\b(?:need|needs|lack|lacks|want|wants|short of|missing)$/.test(l)) {
    settlePay(sim);
    return true;
  }
  if (/^what(?:'s|s| is| does| do| would| else)?\b.*\b(?:need|needs|needed|want|wants|wanted|wanting|missing|lack|lacks|left to do|to be done|to do)\b/.test(l) || /^(?:who (?:lives|is living|could live|would live) here|can anybody live here|could anybody live here)$/.test(l)) {
    needs(sim);
    return true;
  }
  // "Mend" is not a verb anywhere else: it is a word for healing.
  if (/^(?:mend|rethatch|re-thatch)\s+(?:the\s+|this\s+)?(?:roof|thatch|hut|house|hall|toll-?\s?house|hole)\b/.test(l) || /^(?:build|raise|put up|make|roof|construct)\s+(?:a\s+|the\s+|another\s+|this\s+)?(?:second\s+|new\s+)?(?:hut|house|roof|cabin|steading|toll-?\s?house|annexe?)\b/.test(l) || /^(?:put|get|lay)\s+(?:a|the|another|a new)\s+roof\b/.test(l)) {
    settleDo(sim, 'roof');
    return true;
  }
  // Wood or food put by the wall, under the eaves, or simply left here for whoever comes.
  const by = /^(?:put|leave|store|lay|hang|set|place|stack|pile)\s+(?:the |some |my |a |an )?(.+?)\s+(?:(?:by|against|beside|under|from|in|on|inside|at)\s+(?:the )?(?:second |other |new )?(?:eaves|wall|roof|hut|house|hall|door)|here|for (?:whoever|somebody|someone|them|the people|people|settlers)\b.*)(?:\s.*)?$/.exec(l);
  if (by && open(sim)) {
    if (/\b(?:wood|firewood|logs?|branches)$/.test(by[1])) return settleDo(sim, 'wood'), true;
    if (/^(?:food|meat)$/.test(by[1]) || foods(sim).some((id) => [sim.content.items[id].name, ...(sim.content.items[id].nouns ?? [])].some((n) => by[1].endsWith(n)))) return settleDo(sim, 'food'), true;
  }
  if (/^light\s+(?:up\s+)?(?:the |this )?(?:second |other |new )?(?:hut|house|hall|toll-?\s?house)$/.test(l) && open(sim)) return settleDo(sim, 'fire'), true;
  return false;
}

// ---------------------------------------------------------------------------------------------
// Conditions

export function settleTest(sim: Sim, what: string): boolean {
  const s = def(sim);
  if (!s || !settling(sim)) return false;
  const [key, arg] = what.split(':');
  const id = placeNow(sim);
  switch (key) {
    case 'on': return true;
    case 'winter': return wintry(sim);
    // Is this one of the few who are in the valley already, still waiting for a roof?
    case 'waits': return !!waitsFor(sim, arg);
    // Has one of them come out into the square to say which house they want (and not yet said it: `ask`)?
    case 'asks': return asking(sim) === arg;
    case 'ask': return !!asking(sim) && !sim.state.flags[`asked.${asking(sim)}`];
    // Is this the house one of them has asked for?
    case 'sought': return s.winter?.who.some((who) => waitsFor(sim, who)?.id === id && !!sim.state.flags[`asked.${who}`]) ?? false;
    case 'want': return !!open(sim) && quiet(sim);
    case 'kind': return placeOn(sim, id)?.kind === arg;
    case 'do': {
      const p = open(sim);
      return !!p && can(sim, p, arg as Step);
    }
    // Short of wood for what comes next here, with trees about to break it from.
    case 'short': {
      const p = open(sim);
      const next = !p ? 0 : !done(sim, p, 'roof') ? poles(sim, p) : stock(sim, 'wood') - stacked(sim, p);
      return quiet(sim) && wood(sim) < next && deadwood(sim) > 0;
    }
    case 'begun': return !!placeOn(sim, id) && num(sim, id, 'roof') > 0;
    case 'lit': return !!placeOn(sim, id) && num(sim, id, 'lit') > 0;
    // Everything done, and somebody to come: they can be waited for.
    case 'due': return !!expected(sim) && quiet(sim);
    case 'ready': return !!placeOn(sim, id) && ready(sim, placeOn(sim, id)!);
    case 'settled': return settled(sim, id);
    case 'lacks': return lacking(sim, id).includes(arg as Want);
    case 'pay': return lacking(sim, id).length > 0;
    case 'pane': return settled(sim, id) && !num(sim, id, 'pane');
    case 'give': return lacking(sim, id).includes(arg as Want) && (arg === 'wood' ? wood(sim) > 0 : foods(sim).length > 0);
    case 'road': return !!sim.state.flags[`road.${id}`];
    case 'trade': return !!sim.state.flags[`back.trade.${arg}`];
    case 'n': return Number(sim.state.flags['back.n'] ?? 0) >= Number(arg);
    case 'carrier': {
      const at = parseWild(id);
      return !!at && !!sim.state.flags[`road.${id}`] && !placeOn(sim, id) && sim.daylight() >= 1 && Number(sim.state.flags['back.n'] ?? 0) >= s.carrier.from && mix(at[0], at[1], Math.floor(sim.state.tick / DAY), 1307) % 4 === 0;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------------------------
// The places themselves

interface House { x: number; y: number; w: number }
interface Lay { house: House; yard: [number, number]; pile: [number, number]; people: [number, number][]; dir: 1 | -1 }

/** Where things go at a place: the house, what is kept about it, the wood, and where people stand. */
function lay(c: Content, X: number, Y: number, base: RoomDef, home = false): Lay | null {
  const kind = kindOf(c, X, Y);
  const all = [...base.scene.props, ...(base.scene.when ?? []).flatMap((w) => w.props ?? [])];
  let house: House;
  let yard: number;
  if (kind === 'stone') {
    const t = all.find((p) => p.t === 'tollhouse');
    if (!t) return null;
    return { house: { x: t.x - 28, y: t.y, w: 56 }, yard: [78, 112], pile: [t.x - 74, t.y + 2], people: [[226, 122], [96, 122]], dir: 1 };
  }
  if (kind === 'camp') {
    const tents = all.filter((p) => p.t === 'tent').sort((a, b) => (b.w ?? 0) - (a.w ?? 0));
    if (!tents.length) return null;
    const at = Math.max(48, Math.min(272, tents[0].x));
    const cx = at < 160 ? Math.min(at, 100) : Math.max(at, 220);
    house = { x: cx - 30, y: 122, w: 60 };
    const other = tents[1]?.x ?? 320 - cx;
    yard = Math.abs(other - cx) > 90 ? Math.max(52, Math.min(268, other)) : 320 - cx;
  } else {
    const hall = all.find((p) => p.t === 'hall');
    if (!hall) return null;
    const cx = hall.x + hall.w! / 2;
    if (home) {
      // The second hut stands across the way from the first, and what is kept, beside it.
      house = { x: Math.round(320 - cx) - 28, y: 121, w: 56 };
      const hx = house.x + 28;
      return { house, yard: [hx < 160 ? hx + 2 : hx - 2, 160], pile: hx < 160 ? [house.x - 40, 122] : [house.x + 62, 122], people: [[hx, 136], [hx < 160 ? hx + 44 : hx - 44, 138]], dir: hx < 160 ? 1 : -1 };
    }
    house = { x: hall.x, y: hall.y, w: hall.w! };
    yard = Math.round(320 - cx);
  }
  const cx = house.x + house.w / 2;
  const out = cx < 160 ? -1 : 1;
  const pile: [number, number] = out < 0 ? [house.x - 40, house.y + 9] : [house.x + house.w + 5, house.y + 9];
  return { house, yard: [yard, 121], pile, people: [[cx, 135], [cx < 160 ? yard - 34 : yard + 34, 134]], dir: out < 0 ? 1 : -1 };
}

/** The house at a place that people live at, as it is drawn, if it has a thatched roof. */
export function houseOf(c: Content, id: string): House | null {
  const at = parseWild(id);
  const room = roomOf(c, id);
  if (!room || (at && kindAt(c, at[0], at[1]) === 'pass')) return null;
  const hall = room.scene.props.find((p) => p.t === 'hall');
  return hall ? { x: hall.x, y: hall.y, w: hall.w! } : (at && lay(c, at[0], at[1], room)?.house) || null;
}

/** The step of the door of whoever lives at a place, for a road to come to. */
function doorstep(c: Content, id: string, home: boolean): [number, number] | null {
  const at = parseWild(id)!;
  const l = lay(c, at[0], at[1], roomOf(c, id)!, home);
  if (!l) return null;
  return kindOf(c, at[0], at[1]) === 'stone' ? [l.house.x + 21, l.house.y + 4] : [l.house.x + Math.round(l.house.w * 0.42) + 8, l.house.y + 3];
}

/**
 * What a place in the wild can become, added to it as it is made: the hut that could be built there or
 * mended, what is put by, whoever would come, and what they would keep. All of it waits on its flags.
 */
export function settlePass(c: Content, X: number, Y: number, room: RoomDef): RoomDef {
  const s = c.settle;
  if (!s) return room;
  const id = room.id;
  const kind = kindAt(c, X, Y);
  const site = s.sites[`${X},${Y}`];
  const theirs = Object.values(homes(c)).some(([x, y]) => x === X && y === Y);
  const claimable = kind === 'steading' && !theirs && !!c.frontier?.home && !!room.things?.some((t) => t.id === 'hut');
  if (!site && !claimable) {
    // Anywhere a road might be trodden, whoever carries things along it might be met.
    if (!kind || kind === 'valley' || kind === 'pass' || room.npcs?.length) return room;
    return { ...room, npcs: [{ char: s.carrier.who, x: 160, y: 137, wander: [130, 133, 190, 142], if: [{ settle: 'carrier' }] }] };
  }
  let out = room;
  if (site) out = bring(c, X, Y, out, site, [...s.if, ...(claimable ? [{ not: mine(id) }] : [])], false);
  if (claimable) out = bring(c, X, Y, out, beside(s, site), [...s.if, mine(id)], true);
  return out;
}

function bring(c: Content, X: number, Y: number, room: RoomDef, site: SettleSite, on: Cond[], home: boolean): RoomDef {
  const s = c.settle!;
  const w = s.words;
  const id = room.id;
  const kind: Kind = home ? 'home' : kindOf(c, X, Y);
  const l = lay(c, X, Y, room, home);
  if (!l) throw new Error(`settle: nowhere for a house at ${id}`);
  const trade = s.trades[site.trade];
  const is = (what: string, min = 1): Cond => ({ flag: flag(id, what), min });
  const [roof, food, lit, came, grown] = ['roof', 'food', 'lit', 'come', 'grown'].map((k) => [...on, is(k)]);
  const h = l.house;
  const fresh = kind === 'camp' || home;

  // --- The picture. Trees where a hut or a yard will be are felled for it.
  const under = (p: PropDef, x0: number, x1: number): boolean => ['pine', 'deadtree', 'boulder'].includes(p.t) && p.y > 100 && p.y < 150 && p.x > x0 - 8 && p.x < x1 + 8;
  const yardWide = trade.yard.t === 'handcart' ? 48 : 40;
  const cut = (p: PropDef): Cond[] | null =>
    fresh && under(p, h.x, h.x + h.w) ? [{ not: { any: [conj(roof)] } }] : !home && under(p, l.yard[0] - yardWide, l.yard[0] + yardWide) ? [{ not: { any: [conj(came)] } }] : null;
  const when = [...(room.scene.when ?? [])];
  // What hangs under the eaves is what was hung there.
  const cheeses: Cond = { any: s.food.filter((i) => c.items[i].nouns.includes('cheese')).map((i) => ({ flag: flag(id, 'hung'), is: i })) };
  const hung = (at: { x: number; y: number; w: number }) => [
    { if: [...food, { not: cheeses }], props: [{ t: 'eavemeat', ...at }] },
    { if: [...food, cheeses], props: [{ t: 'eavemeat', ...at, v: 'cheese' }] },
  ];
  let props = room.scene.props.filter((p) => {
    const gone = cut(p);
    if (gone) when.push({ if: gone, props: [p] });
    return !gone;
  });
  if (kind === 'camp') {
    // The tents come down, for what is in them.
    const tents = props.filter((p) => p.t === 'tent');
    props = props.filter((p) => p.t !== 'tent');
    when.push({ if: [{ not: conj(roof) }], props: tents });
  }
  if (kind === 'stone') when.push({ if: roof, props: [{ t: 'tollroof', x: h.x + 28, y: h.y, w: h.w }] }, { if: lit, props: [{ t: 'tollroof', x: h.x + 28, y: h.y, w: h.w, v: 'lit' }] });
  else {
    if (fresh) when.push({ if: roof, props: [{ t: 'hall', ...h, v: 'cold' }] });
    else when.push({ if: [...on, { not: is('roof') }], props: [{ t: 'roofgap', ...h }] }, { if: roof, props: [{ t: 'roofpatch', ...h }] });
    when.push(...hung(h), { if: lit, props: [{ t: 'roofsmoke', ...h }] });
  }
  if (kind === 'stone') when.push(...hung({ x: h.x + 24, y: h.y + 8, w: 60 }));
  when.push({ if: [...came, is('pane')], props: [{ t: 'litpane', ...(kind === 'stone' ? { x: h.x + 34, y: h.y, w: 0 } : h) }] });
  when.push({ if: [...on, is('wood')], props: [{ t: 'woodpile', x: l.pile[0], y: l.pile[1], v: 'dry' }] });
  when.push({ if: [...on, is('wood', s.stock.wood)], props: [{ t: 'woodpile', x: l.pile[0] + 5 * l.dir, y: l.pile[1] + 7, v: 'dry' }] });
  const yard = (v?: string): PropDef => ({ t: trade.yard.t, x: l.yard[0], y: l.yard[1], ...(v ? { v } : {}) });
  when.push({ if: [...came, { not: is('grown') }], props: [yard()] }, { if: grown, props: [yard('more')] });

  // --- What there is to be looked at.
  const houseLook = (k: string): string => (w[`house.${k}.${kind}`] ?? w[`house.${k}`]).replace('%w', who(c, site));
  const looks: LookWhen[] = [
    { if: came, look: houseLook('lived') },
    { if: lit, look: houseLook('lit') },
    { if: roof, look: houseLook('mended') },
  ];
  const things = [...(room.things ?? [])];
  const at = things.findIndex((t) => t.id === (kind === 'stone' ? 'house' : 'hut'));
  if (fresh || at < 0) things.unshift({ id: home ? 'annex' : 'newhut', nouns: ['newhut', 'hut', 'hall', 'door', 'roof', 'smoke'], x: h.x + h.w / 2, y: h.y + 4, reach: 400, look: houseLook('mended'), lookWhen: looks.slice(0, 2), if: roof });
  else {
    const hut = things[at];
    const ruin = w[`house.empty.${kind}`];
    things[at] = {
      ...hut,
      lookWhen: [...looks, ...(hut.lookWhen ?? []), ...(ruin ? [{ if: on, look: ruin }] : [])],
      // Once people are on their way, or here, it is not to be had.
      ...(hut.tryWhen ? { tryWhen: [{ if: lit, try: ['go inside'] }, { if: [{ settle: 'sought' }], try: ['go inside'] }, ...hut.tryWhen] } : {}),
    };
  }
  // What was killed here is cleared away, with whatever came to eat it and the prints of whatever did it.
  const cleared: Cond = { not: conj(roof) };
  for (const [k, t] of things.entries()) if (['kill', 'trail', 'remains'].includes(t.id)) things[k] = { ...t, if: [...(t.if ?? []), cleared] };
  const spawns = room.spawns?.map((sp) => (c.enemies[sp.kind]?.habit && room.things?.some((t) => t.id === 'kill') ? { ...sp, if: [...(sp.if ?? []), cleared] } : sp));
  for (const [k, w] of when.entries()) if (w.layers?.some((y) => y.t === 'prints')) when[k] = { ...w, if: [...w.if, cleared] };
  if (kind === 'camp') for (const [k, t] of things.entries()) if (t.id === 'tents') things[k] = { ...t, if: [{ not: conj(roof) }] };
  // A pile left here is only for the taking until there is wood put by for somebody.
  if (!home) for (const [k, t] of things.entries()) if (t.id === 'woodpile') things[k] = { ...t, if: [...(t.if ?? []), { not: is('wood') }] };
  things.push({ id: home ? 'annexyard' : 'yard', nouns: trade.yard.nouns, x: l.yard[0], y: l.yard[1] + 2, reach: 400, look: trade.yard.look, lookWhen: [{ if: grown, look: trade.yard.more }], if: came });
  things.push({ id: home ? 'annexpile' : 'putby', nouns: ['woodpile', 'venison'], x: l.pile[0] + 16, y: l.pile[1] + 2, reach: 400, look: w.woodby, lookWhen: [{ if: [is('food')], look: w.putby }], if: [...on, is('wood')] });

  things.push({ id: home ? 'annexpane' : 'litpane', nouns: ['pane'], x: h.x + h.w * 0.2, y: h.y + 2, reach: 400, look: w.paneLook, if: [...came, is('pane')] });

  // --- Who comes.
  const wander = ([x, y]: [number, number], r: number): [number, number, number, number] => [Math.max(24, x - r), y - 3, Math.min(296, x + r), y + 4];
  const npcs: NpcDef[] = [
    ...(room.npcs ?? []),
    { char: site.who, x: Math.round(l.people[0][0]), y: l.people[0][1], wander: wander(l.people[0], 18), if: [...came, { not: { country: `out:${site.who}` } }] },
    { char: site.kin, x: Math.round(l.people[1][0]), y: l.people[1][1], wander: wander(l.people[1], 14), if: grown },
  ];

  // --- What can be done.
  const foodNouns = foodsOf(c);
  const near: Cond = { near: site.who, d: 90 };
  const does = (step: Step): Rule['do'] => [{ run: 'settle', arg: step }];
  const rules: Rule[] = [
    { on: home ? ['temper newhut', 'lash newhut'] : ['temper roof', 'lash roof', 'use woodpile roof', 'close roof', 'temper hole', 'temper hole roof', 'temper hole hut', 'close hole', 'close hole roof', 'use woodpile hole', 'use woodpile hole roof', 'lash hole', 'lash hole roof', 'temper hut', 'temper hall', 'lash hut', 'light hut', 'light roof', ...(kind === 'camp' ? ['take tent', 'pull tent'] : [])], if: [...on, { not: lit.at(-1)! }], do: does('roof') },
    { on: ['store woodpile', 'drop woodpile hut', 'drop woodpile hall', 'drop woodpile door', 'use woodpile hut', 'give woodpile hut', 'store woodpile *'], if: [...on, { settle: 'want' }], do: does('wood') },
    { on: ['hang food', 'hang food *', 'store food', ...foodNouns.flatMap((n) => [`hang ${n}`, `hang ${n} *`, `store ${n}`, `store ${n} *`, `drop ${n} hut`, `use ${n} hut`])], if: [...on, { settle: 'want' }], do: does('food') },
    { on: ['light hearth hut', 'light hut hearth', 'light hearth hall', 'light hall hearth'], if: [...on, { settle: 'want' }, { not: conj(roof) }], do: does('fire') },
    // A fire here is for the hearth inside, once there is a roof over it.
    { on: ['light hearth', 'light hearth flint', 'light hearth torch', 'light', 'use flint', 'use flint hearth', 'use torch hearth', 'light hearth hut', 'light hut hearth', 'light hearth hall', 'light hall hearth', 'light newhut', 'light hearth newhut', 'light newhut hearth', 'cast flame hut', 'cast flame newhut'], if: [...on, { settle: 'want' }, is('roof')], do: does('fire') },
    ...(home ? [] : [
      { on: ['warm', 'warm *', 'sit hearth'], if: [...lit, { quiet: true }], do: [{ run: 'house', arg: 'in' }, { run: 'pass', arg: 300 }, { warm: 100 }, { run: 'house', arg: 'warmed' }] },
      // A hut that was built has the way in that any other has, and may be kept like one.
      ...(kind === 'hut' ? [] : [{ on: GO_IN, if: [...s.if, is('roof'), { quiet: true }], do: [{ run: 'house', arg: 'in' }] }, { ...claimRule, if: [...s.if, is('roof')] }]),
    ] as Rule[]),
    { on: ['wait person', `wait ${site.who}`, 'wait'], if: [{ settle: 'due' }], do: [{ run: 'settle', arg: 'wait' }] },
    { on: ['sleep', 'sleep *'], if: home ? [...came, near, { night: true }] : [...lit, { quiet: true }], do: [{ run: 'settle', arg: 'sleep' }] },
    ...household(c, site, came, grown),
    { on: ['take venison'], if: [...on, is('wood'), { near: home ? 'annexpile' : 'putby', d: 40 }], do: [{ say: w.leaveIt }] },
  ];

  const doors = [...(room.doors ?? [])];
  if (!home && kind !== 'hut' && c.frontier?.home) {
    const [dx, dy] = kind === 'stone' ? [h.x + 21, h.y] : [h.x + Math.round(h.w * 0.42) + 8, h.y];
    doors.push(houseDoor(c, X, Y, dx, dy, { if: [...s.if, is('roof'), { quiet: true }] }));
  }

  // --- How it is told. What was said of the place as it was gives way to what is there now; what lies round it is still said.
  const opening = crossingAt(c, X, Y)?.opening ?? openingAt(c, X, Y);
  const told = (state: 'mended' | 'lit' | 'lived' | 'grown', look: string): string => {
    const said = (w[`place.${state}.${kind}`] ?? w[`place.${state}`]).replace('%w', c.chars[site.who]?.name ?? '').replace('%t', state === 'grown' ? trade.seenMore : trade.seen);
    let text = look.replace(opening, said);
    if (room.printsSeen) text = text.replace(room.printsSeen, '');
    for (const [was, now] of site.swap ?? []) text = text.replace(was, now);
    return text;
  };
  const was = [...(room.lookWhen ?? []), { if: [] as Cond[], look: room.look }];
  const kept = was.filter((e) => e.look.includes(opening));
  const states: ['grown' | 'lived' | 'lit' | 'mended', Cond[]][] = [['grown', grown], ['lived', came], ['lit', lit], ['mended', roof]];
  // Beside the player's own hut, what is told of the place is the player's hut, and then the other.
  const yours = (text: string): string => (room.printsSeen ? text.replace(room.printsSeen, '') : text).replace(opening, w['place.yours']);
  const lookWhen: LookWhen[] = home ? [...kept.map((e) => ({ if: [...roof, ...e.if], look: yours(e.look) })), ...was.slice(0, -1)] : [...states.flatMap(([k, conds]) => kept.map((e) => ({ if: [...conds, ...e.if], look: told(k, e.look) }))), ...was.slice(0, -1)];
  const lookParts = [
    ...(room.lookParts ?? []),
    ...(home ? [{ if: [...came, { not: is('grown') }], look: w['place.lived.home'].replace('%w', who(c, site)) }, { if: grown, look: w['place.grown.home'].replace('%w', who(c, site)) }, { if: [...lit, { not: is('come') }], look: w['place.lit.home'] }, { if: [...roof, { not: is('lit') }], look: w['place.mended.home'] }] : []),
  ];
  return { ...room, scene: { ...room.scene, props, when }, things, npcs, doors, ...(spawns ? { spawns } : {}), rules: [...rules, ...(room.rules ?? [])], ...(lookWhen.length ? { lookWhen } : {}), ...(lookParts.length ? { lookParts } : {}) };
}

/** What can be said to those who live at a place, given to them and bought of them: in the yard, or in the house. */
function household(c: Content, site: SettleSite, came: Cond[], grown: Cond[]): Rule[] {
  const trade = c.settle!.trades[site.trade];
  const near: Cond = { near: site.who, d: 90 };
  const foodNouns = foodsOf(c);
  return [
    { on: ['thank', 'thank *'], if: [...came, near], do: [{ say: ways(c, site.who, 'thanked')[0] ?? '' }] },
    ...(site.kin ? [{ on: ['thank', 'thank *'], if: [...grown, { near: site.kin }], do: [{ say: ways(c, site.kin, 'thanked')[0] ?? '' }] }] : []),
    { on: ['give woodpile', `give woodpile *`, 'give * woodpile'], if: [...came, near], do: [{ run: 'settle', arg: 'give:wood' }] },
    { on: ['give food', 'give food *', ...foodNouns.flatMap((n) => [`give ${n}`, `give ${n} *`, `give * ${n}`])], if: [...came, near], do: [{ run: 'settle', arg: 'give:food' }] },
    { on: ['give work', 'give work *', 'give * work', 'buy woodpile *', 'buy food *'], if: [...came, near], do: [{ run: 'settle', arg: 'pay' }] },
    { on: ['give pane', 'give pane *', 'give * pane', 'use pane', 'use pane *', 'hang pane', 'hang pane *', 'drop pane *', 'store pane *', 'close pane *'], if: came, do: [{ run: 'settle', arg: 'pane' }] },
    // What they have to sell.
    ...(trade.sells ?? []).flatMap((t): Rule[] => [
      { on: t.on, if: [...came, near, ...(t.silver ? [{ gold: t.silver }] : [])], do: [...(t.silver ? [{ gold: -t.silver }] : []), { give: t.item, ...(t.n ? { n: t.n } : {}) }, { sound: 'take' }, { say: t.say }] },
      { on: t.on, if: [...came, near], do: [{ say: t.poor }] },
    ]),
  ];
}
const foodsOf = (c: Content): string[] => [...new Set(c.settle!.food.flatMap((i) => (c.items[i] ? [c.items[i].nouns[0]] : [])))];

/** The same, for the inside of the house at a place, with who is in it and what each does for a living; or null where nobody would live. */
export function lodgers(c: Content, X: number, Y: number): { site: SettleSite; rules: Rule[]; foods: string[] } | null {
  const site = c.settle?.sites[`${X},${Y}`];
  return site ? { site, rules: household(c, site, [{ house: 'theirs' }], [{ house: 'grown' }]), foods: foodsOf(c) } : null;
}

/** The house at a place as it is drawn from outside: a steading, a hut that was built, or a toll-house. */
export function houseAt(c: Content, id: string): (House & { stone: boolean; out: -1 | 1 }) | null {
  const at = parseWild(id);
  const room = at && roomOf(c, id);
  const l = room && lay(c, at[0], at[1], room);
  // (The far side of it is the side away from the middle of the picture.)
  return l ? { ...l.house, stone: kindOf(c, at[0], at[1]) === 'stone', out: l.house.x + l.house.w / 2 < 160 ? -1 : 1 } : null;
}

const who = (c: Content, site: SettleSite): string => c.chars[site.who]?.name.replace(/ the .*$/, '') ?? site.who;

/** Several conditions as one, to be denied together. */
function conj(conds: Cond[]): Cond {
  return { not: { any: conds.map((x): Cond => ({ not: x })) } };
}

