// Things that grow wild, and the draughts brewed from them (Content.brew). Each plant does three
// things, and only the first is plain to anybody who tastes it; the second can be smelt, or asked
// of somebody who knows. Two or three different plants brewed together at a fire, in a pot, make a
// draught of whatever two of them have in common, and show which of each one's effects those are.
// What has been found out is kept in the journal. Nothing here is ever fatal: a bad draught costs
// breath, a little health or a little warmth, and is said to.

import { plantShows } from './weather';
import { fireLow, warm } from './cold';
import { canPay, learnUse, pay } from './spellwork';
import { due, scentName } from './wildlife';
import { parseWild, roomOf } from './frontier';
import { gainSkill, hasPerk } from './growth';
import { all, run } from './rules';
import { DAY_LENGTH, type Sim } from './sim';
import type { BrewDef, ChoiceRow, Content, ItemDef } from './types';

/** The game's plants and draughts, if it has any. */
const def = (sim: Sim): BrewDef | undefined => sim.content.brew;

/** Is this item something that grows, to be brewed? */
export function isPlant(c: Content, id: string): boolean {
  return !!c.brew?.plants[id];
}

/** Is this item a draught brewed from them (one with a name of its own included)? */
export function isBrewed(c: Content, id: string): boolean {
  return id.startsWith('brew:') || Object.values(c.brew?.known ?? {}).includes(id);
}

/** The effects of a plant that have been found out, in the order it has them. */
export function knownOf(sim: Sim, plant: string): string[] {
  const p = def(sim)?.plants[plant];
  if (!p) return [];
  const got = String(sim.state.flags[`brew.k.${plant}`] ?? '').split(',');
  return p.effects.filter((e) => got.includes(e));
}

/** Find out one of a plant's effects. True if it was not known before. */
export function learn(sim: Sim, plant: string, effect: string): boolean {
  const p = def(sim)?.plants[plant];
  if (!p || !p.effects.includes(effect)) return false;
  const had = knownOf(sim, plant);
  if (had.includes(effect)) return false;
  sim.state.flags[`brew.k.${plant}`] = [...had, effect].join(',');
  return true;
}

/** What a draught of these plants would do: whatever two or more of them have in common, in the order the effects are listed. */
export function effectsOf(b: BrewDef, plants: string[]): string[] {
  return Object.keys(b.effects).filter((e) => plants.filter((p) => b.plants[p]?.effects.includes(e)).length >= 2);
}

/** Those of these effects that nobody would mind; or all of them, if there is no good in it at all. */
function wholesome(b: BrewDef, effects: string[]): string[] {
  const good = effects.filter((e) => !b.effects[e].bad);
  return good.length ? good : effects;
}

const key = (effects: string[]): string => [...effects].sort().join('+');

/** The item a draught of these effects is. */
export function draughtOf(b: BrewDef, effects: string[]): string {
  return b.known?.[key(effects)] ?? `brew:${key(effects)}`;
}

/** What more a draught of these effects does than they would, if it is one of those. */
const blendOf = (b: BrewDef, effects: string[]): NonNullable<BrewDef['blends']>[string] | undefined => b.blends?.[key(effects)];

const listed = (parts: string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/** The name of a draught of these effects. */
export function draughtName(b: BrewDef, effects: string[]): string {
  return blendOf(b, effects)?.name ?? plainName(b, effects);
}

/** What it is called by what is in it, whether or not it has a name of its own. */
const plainName = (b: BrewDef, effects: string[]): string => `draught of ${listed(Object.keys(b.effects).filter((e) => effects.includes(e)).map((e) => b.effects[e].name))}`;

/**
 * Every draught that can be brewed, as items: one for each set of effects that some two or three
 * plants have in common, except those that are an item of the game's own (a red draught, say).
 */
export function draughtItems(b: BrewDef): Record<string, ItemDef> {
  const plants = Object.keys(b.plants);
  const out: Record<string, ItemDef> = {};
  const add = (list: string[]): void => {
    const all = effectsOf(b, list);
    put(all);
    put(wholesome(b, all));
  };
  const put = (fx: string[]): void => {
    const id = draughtOf(b, fx);
    if (!fx.length || out[id] || b.known?.[key(fx)]) return;
    const names = fx.map((e) => b.effects[e].name);
    const wanted = fx.map((e) => b.effects[e]).find((e) => e.wanted);
    out[id] = {
      id, weight: 1, name: draughtName(b, fx), ...(/^draught /.test(draughtName(b, fx)) ? { plural: draughtName(b, fx).replace('draught', 'draughts') } : {}), short: `draught: ${Object.keys(b.effects).filter((e) => fx.includes(e)).map((e) => b.effects[e].name).join(', ')}`, nouns: [...new Set([ownNoun(b, fx), 'brew', ...fx.map((e) => `brew${e}`)])], kind: 'potion', consumed: true, icon: 'flask',
      look: `A stoppered flask of something you brewed yourself, for ${listed(names)}.`,
      use: [{ brewed: fx }],
      ...(wanted ? { offer: { label: `Drink the ${wanted.name} draught`, say: `drink ${ownNoun(b, fx)}`, if: wanted.wanted! } } : {}),
    };
  };
  for (let i = 0; i < plants.length; i++)
    for (let j = i + 1; j < plants.length; j++) {
      add([plants[i], plants[j]]);
      for (let k = j + 1; k < plants.length; k++) add([plants[i], plants[j], plants[k]]);
    }
  return out;
}

/** The word a draught of these effects, and no other, answers to. */
const ownNoun = (b: BrewDef, effects: string[]): string => `brew${Object.keys(b.effects).filter((e) => effects.includes(e)).join('')}`;

/** How a plant growing in one place looks there: never quite the same from one place to the next. */
export function plantLook(p: { look: [string[], string[]] }, k: number, j: number): string {
  const [a, b] = p.look;
  return `${a[k % a.length]}${b[j % b.length]}`;
}

/** Is a boon of this name on the player just now (a flag holding the tick it wears off)? */
export function boon(sim: Sim, name: string): boolean {
  return Number(sim.state.flags[name] ?? 0) > sim.state.tick;
}

/**
 * Do what these effects do, at this strength (a whole draught is 1; a taste of a plant, less).
 * Returns what is felt, in words, one sentence for each.
 */
export function apply(sim: Sim, effects: string[], strength = 1): string[] {
  const b = def(sim);
  if (!b) return [];
  const p = sim.p;
  const f = sim.state.flags;
  const said: string[] = [];
  const long = strength < 1 ? 1 : keeping(sim);
  const blend = strength < 1 ? undefined : blendOf(b, effects);
  for (const id of effects) {
    const e = b.effects[id];
    if (!e) continue;
    const s = strength < 1 ? e.taste ?? strength : 1;
    if (e.heal && e.heal > 0) run(sim, [{ heal: Math.round(e.heal * s) }]);
    else if (e.heal) p.hp = Math.max(1, p.hp + Math.round(e.heal * s));
    if (e.warm) warm(sim, Math.round(e.warm * s));
    if (e.hold) f['warm.until'] = Math.max(Number(f['warm.until'] ?? 0), sim.state.tick + Math.round(e.hold * s * long));
    if (e.breath !== undefined) p.sp = e.breath > 0 ? Math.min(p.maxSp, p.sp + p.maxSp * e.breath * s) : 0;
    for (const flag of [e.boon, e.also]) if (flag) f[flag] = Math.max(Number(f[flag] ?? 0), sim.state.tick + Math.round((e.ticks ?? 0) * s * long));
    said.push(e.felt);
  }
  // What some of them do together, and none of them does alone.
  if (blend) {
    if (blend.boon) f[blend.boon] = sim.state.tick + Math.round((blend.ticks ?? 0) * long);
    if (blend.mana) p.mp = p.maxMp;
    said.push(blend.felt);
  }
  return said;
}

/** How much longer than it might a draught lasts, from a hand that has brewed enough of them. */
const keeping = (sim: Sim): number => (hasPerk(sim, 'cleanhands') ? 1.5 : 1);

/** How long the longest of these effects lasts, in words; or nothing, if it is all done as it is drunk. */
function lasting(sim: Sim, effects: string[]): string {
  const b = def(sim)!;
  const days = (Math.max(0, ...effects.map((e) => b.effects[e].hold ?? b.effects[e].ticks ?? 0)) * keeping(sim)) / DAY_LENGTH;
  return !days ? '' : days < 0.4 ? 'a few hours' : days < 0.6 ? 'half a day' : days < 0.9 ? 'most of a day' : 'a day';
}

/** Drink a draught of these effects: done, and said in one go. */
export function drinkBrew(sim: Sim, effects: string[]): void {
  const felt = apply(sim, effects);
  if (felt.length) sim.say(felt.join(' '));
  const long = lasting(sim, effects);
  if (long) sim.note(def(sim)!.words.lasts.replace('%s', long));
  // A nose made keen says at once what it can smell.
  if (effects.some((e) => def(sim)?.effects[e]?.boon === 'keen')) {
    const s = scent(sim);
    if (s) sim.note(s);
  }
}

// ---------------------------------------------------------------------------------------------
// A keen nose

const SIDES: [string, string][] = [['n', 'north'], ['e', 'east'], ['s', 'south'], ['w', 'west']];

/** What lives in a room the player is not in, as things stand: by kind, how many. */
function livingIn(sim: Sim, id: string): Map<string, number> {
  const out = new Map<string, number>();
  const room = roomOf(sim.content, id);
  const rs = sim.state.rooms[id];
  for (const s of room?.spawns ?? []) {
    const e = sim.content.enemies[s.kind];
    if (!e || !all(sim, s.if)) continue;
    if (!due(sim, s)) continue;
    if (e.undead && sim.atRest()) continue;
    const fell = rs?.deadAt?.[s.id];
    if (rs?.dead.includes(s.id) && !(s.respawn && fell !== undefined && sim.state.tick - fell >= s.respawn)) continue;
    out.set(s.kind, (out.get(s.kind) ?? 0) + 1);
  }
  return out;
}

/** With a keen nose, out in the wild: the kinds of thing living in the screen on each side, for the picture's edges. */
export function scents(sim: Sim): { side: 'n' | 'e' | 's' | 'w'; kinds: string[] }[] {
  if (!def(sim) || !boon(sim, 'keen') || !parseWild(sim.state.room)) return [];
  return SIDES.flatMap(([side]) => {
    const to = sim.room.exits?.[side as 'n'];
    const kinds = to && parseWild(to) ? [...livingIn(sim, to).keys()] : [];
    return kinds.length ? [{ side: side as 'n', kinds }] : [];
  });
}

/** With a keen nose, out in the wild: what can be smelt in the screens on every side. Null where there is nothing to say. */
export function scent(sim: Sim): string | null {
  const b = def(sim);
  if (!b || !boon(sim, 'keen') || !parseWild(sim.state.room)) return null;
  const k = b.words.keen;
  const parts: string[] = [];
  for (const [side, way] of SIDES) {
    const to = sim.room.exits?.[side as 'n'];
    if (!to || !parseWild(to)) continue;
    const kinds = [...livingIn(sim, to).keys()].map((kind) => k.kinds[kind] ?? scentName(sim, kind) ?? sim.content.enemies[kind].name.replace(/^the /i, ''));
    if (kinds.length) parts.push(`${listed([...new Set(kinds)])} ${k.ways[way] ?? `to the ${way}`}`);
  }
  return parts.length ? `${k.lead} ${parts.join('; ')}.` : k.none;
}

// ---------------------------------------------------------------------------------------------
// Tasting, smelling and brewing

const name = (sim: Sim, id: string): string => sim.content.items[id]?.name ?? id;
const noun = (sim: Sim, id: string): string => sim.content.items[id]?.nouns[0] ?? id;

/** The plants carried, by item, in the order the game lists them. */
function carried(sim: Sim): string[] {
  const b = def(sim);
  return b ? Object.keys(b.plants).filter((id) => (sim.p.inv[id] ?? 0) > 0) : [];
}

/** The plant a noun names, carried or not. */
function plantNamed(sim: Sim, n: string): string | undefined {
  const b = def(sim);
  return b ? Object.keys(b.plants).find((id) => sim.content.items[id]?.nouns.includes(n)) : undefined;
}

/** Where a draught can be brewed: with the pot, at a fire. */
function canBrewHere(sim: Sim): boolean {
  return all(sim, [{ fire: true }]);
}

/** Can a draught be brewed here and now: a pot, a fire, and two different things to put in it? */
export function brewable(sim: Sim): boolean {
  const b = def(sim);
  return !!b && (sim.p.inv[b.pot] ?? 0) > 0 && canBrewHere(sim) && carried(sim).length >= 2;
}

/** A string's own number, for choosing among ways of saying a thing. */
const hashOf = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** LOOK's mention of what grows about, here and now (an empty string where nothing does). */
export function brewAbout(sim: Sim): string {
  const b = def(sim);
  if (!b) return '';
  // Said a little differently from one place to the next.
  const pick = <T>(xs: T[], salt: string): T => xs[hashOf(`${sim.state.room}:${salt}`) % xs.length];
  const seen = [...new Set(sim.things().filter((t) => t.take && b.plants[t.take]).map((t) => t.take!))].map((id) => pick(b.plants[id].here, id));
  return seen.length ? pick(b.words.about, 'about').replace('%s', listed(seen)) : '';
}

/** A pot and two different things to put in it: all that is wanting is a fire. */
export function brewKit(sim: Sim): boolean {
  const b = def(sim);
  return !!b && (sim.p.inv[b.pot] ?? 0) > 0 && carried(sim).length >= 2;
}

/** What brewing a draught is worth as practice, and finding out what is in a thing. */
const BREWED = 8;
const FOUND = 6;

/** Taste a plant: one is eaten, its first effect is felt (a little of it), and known. */
function taste(sim: Sim, plant: string): void {
  const b = def(sim)!;
  const p = b.plants[plant];
  sim.lose(plant);
  const first = p.effects[0];
  const fresh = learn(sim, plant, first);
  const felt = apply(sim, [first], 0.3);
  if (fresh) gainSkill(sim, 'brewing', FOUND);
  sim.say(`${p.taste} ${felt.join(' ')}${fresh ? ' ' + b.words.learned.replace('%p', cap(name(sim, plant))).replace('%e', b.effects[first].name) : ''}`);
}

/** Smell a plant: its second effect, in so many words, and known. */
function smell(sim: Sim, plant: string): void {
  const b = def(sim)!;
  const p = b.plants[plant];
  const second = p.effects[1];
  const fresh = learn(sim, plant, second);
  if (fresh) gainSkill(sim, 'brewing', FOUND);
  sim.say(`${p.smell} ${b.effects[second].smelt}${fresh ? ' ' + b.words.learned.replace('%p', cap(name(sim, plant))).replace('%e', b.effects[second].name) : ''}`);
}

/** Brew these plants, one of each, at a fire: a draught of what they share, or nothing. */
function brew(sim: Sim, plants: string[]): void {
  const b = def(sim)!;
  const w = b.words;
  // With no fire, the Flame spell will boil it, for whoever has the strength for it.
  const spell = !canBrewHere(sim);
  if (spell && !pay(sim, 'flame')) return;
  if (spell) learnUse(sim, 'flame.pot');
  const at = (t: string): string => (spell ? t.replace('over the fire', sim.content.spellwork!.words.byFlame) : t);
  for (const id of plants) sim.lose(id);
  const fx = effectsOf(b, plants);
  sim.sound('take');
  if (!fx.length) {
    const tried = new Set(String(sim.state.flags['brew.none'] ?? '').split(';').filter(Boolean));
    tried.add([...plants].sort().join(','));
    sim.state.flags['brew.none'] = [...tried].join(';');
    // It is hot water, all the same.
    warm(sim, 8);
    sim.say(at(w.nothing.replace('%s', listed(plants.map((id) => name(sim, id))))));
    return;
  }
  // Each of what went in is seen to have done its part.
  const found: string[] = [];
  for (const id of plants) {
    const fresh = fx.filter((e) => b.plants[id].effects.includes(e) && learn(sim, id, e));
    if (fresh.length) found.push(`${name(sim, id)}: ${listed(fresh.map((e) => b.effects[e].name))}`);
  }
  // A clean hand leaves what is bad in it at the bottom of the pot; and there are two flasks in a full one.
  const poured = hasPerk(sim, 'cleanhands') ? wholesome(b, fx) : fx;
  const item = draughtOf(b, poured);
  const flasks = hasPerk(sim, 'fullpot') ? 2 : 1;
  sim.give(item, flasks);
  sim.state.flags['brew.made'] = Number(sim.state.flags['brew.made'] ?? 0) + 1;
  const bad = poured.filter((e) => b.effects[e].bad);
  let said = w.made.replace('%s', listed(plants.map((id) => name(sim, id)))).replace('%d', flasks > 1 ? sim.named(item, flasks) : sim.named(item, 1));
  if (found.length) said += ' ' + w.found.replace('%s', found.join('; '));
  const blend = blendOf(b, poured);
  if (blend && !sim.state.flags[`brew.blend.${key(poured)}`]) {
    sim.state.flags[`brew.blend.${key(poured)}`] = true;
    said += ' ' + w.blended.replace('%e', blend.does);
  }
  if (bad.length) said += ' ' + w.badMade;
  sim.say(at(said));
  gainSkill(sim, 'brewing', BREWED + found.length * FOUND);
  if (!sim.state.flags['brew.first']) {
    sim.state.flags['brew.first'] = true;
    sim.tip(w.firstBrew);
  }
}

/** The list to choose from, for somebody brewing by tapping: what first, then what with it, then a third or not. */
function choices(sim: Sim, first?: string): { title: string; rows: ChoiceRow[] } {
  const b = def(sim)!;
  const w = b.words;
  const have = carried(sim);
  const count = (id: string): string => `${cap(name(sim, id))}${(sim.p.inv[id] ?? 0) > 1 ? ` (${sim.p.inv[id]})` : ''}`;
  // What two are known to share, said beside the second.
  const shared = (list: string[]): string => {
    const known = Object.keys(b.effects).filter((e) => list.filter((id) => knownOf(sim, id).includes(e)).length >= 2);
    return known.length ? `: ${known.map((e) => b.effects[e].name).join(', ')}` : '';
  };
  const second = (a: string): ChoiceRow[] =>
    have.filter((id) => id !== a).map((c2): ChoiceRow => {
      const pair = [a, c2];
      const line = `brew ${noun(sim, a)} ${noun(sim, c2)}`;
      const thirds = have.filter((id) => !pair.includes(id));
      if (!thirds.length) return { label: `${count(c2)}${shared(pair)}`, line };
      return {
        label: `${count(c2)}${shared(pair)}`,
        title: w.pickThird.replace('%s', listed(pair.map((id) => name(sim, id)))),
        rows: [{ label: w.brewTwo, line }, ...thirds.map((c3) => ({ label: `${count(c3)}${shared([...pair, c3])}`, line: `${line} ${noun(sim, c3)}` }))],
      };
    });
  if (first) return { title: w.pickNext.replace('%s', name(sim, first)), rows: second(first) };
  // What is known to go together comes first, by what it makes.
  const sure = pairs(sim, have).map(([a, c2, fx]): ChoiceRow => ({ label: `${cap(listed(fx.map((e) => b.effects[e].name)))}: ${name(sim, a)}, ${name(sim, c2)}`, line: `brew ${noun(sim, a)} ${noun(sim, c2)}` }));
  return { title: w.pickFirst, rows: [...sure, ...have.map((a) => ({ label: count(a), title: w.pickNext.replace('%s', name(sim, a)), rows: second(a) }))] };
}

/** The pairs of these plants known to have something in common that is worth having, and what. */
function pairs(sim: Sim, plants: string[]): [string, string, string[]][] {
  const b = def(sim)!;
  return plants.flatMap((a, i) =>
    plants.slice(i + 1).flatMap((c2): [string, string, string[]][] => {
      const fx = Object.keys(b.effects).filter((e) => knownOf(sim, a).includes(e) && knownOf(sim, c2).includes(e));
      return fx.length && !fx.some((e) => b.effects[e].bad) ? [[a, c2, fx]] : [];
    }),
  );
}

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** Say it, and that is the line answered. */
const said = (sim: Sim, text: string): true => (sim.say(text), true);

/**
 * A typed or chosen line that is about plants or brewing: tasting, smelling, brewing, or asking
 * what goes with what. True if it was answered here. `nouns` are what the line named.
 */
export function brewCommand(sim: Sim, verb: string, nouns: string[], afoot: string | null = null): boolean {
  const b = def(sim);
  if (!b) return false;
  const w = b.words;
  const named = nouns.map((n) => plantNamed(sim, n));
  if ((verb === 'eat' || verb === 'smell') && named.length === 1 && named[0]) {
    const plant = named[0];
    // Growing here: it can be smelt where it grows, but must be picked to be tasted.
    const growing = sim.things().some((t) => t.take === plant);
    if (!((sim.p.inv[plant] ?? 0) > 0)) {
      if (!growing) return false;
      if (verb === 'eat') return said(sim, w.tasteFirst.replace('%s', name(sim, plant)));
    }
    if (verb === 'eat') taste(sim, plant);
    else smell(sim, plant);
    return true;
  }
  if (verb === 'whatdoes' && named[0]) return said(sim, sim.lookOf(sim.content.items[named[0]]));
  if (verb === 'recipes') {
    sim.say(recipes(sim, named.find(Boolean)));
    return true;
  }
  if (verb !== 'brew') return false;
  // "Brew warmth", "brew a draught against the cold": by what it is for, of whatever is known to make it.
  const wanted = Object.keys(b.effects).find((e) => nouns.includes(`brew${e}`));
  if (wanted && (sim.p.inv[b.pot] ?? 0) > 0) {
    const ways = pairs(sim, Object.keys(b.plants)).filter(([, , fx]) => fx.includes(wanted)).sort((x, y) => x[2].length - y[2].length);
    const [a, c2] = ways.find(([x, y]) => (sim.p.inv[x] ?? 0) > 0 && (sim.p.inv[y] ?? 0) > 0) ?? ways[0] ?? [];
    if (!a || !c2) return said(sim, w.noneFor.replace('%e', b.effects[wanted].name));
    return brewCommand(sim, verb, [noun(sim, a), noun(sim, c2)], afoot && `brew ${noun(sim, a)} ${noun(sim, c2)}`);
  }
  // Something other than what grows named: the game's own rules have it (a tonic, say).
  if (nouns.some((n, i) => !named[i] && n !== 'pot' && n !== 'brew' && n !== 'potion')) return false;
  if (!((sim.p.inv[b.pot] ?? 0) > 0)) return false;
  if (!canBrewHere(sim)) {
    // A fire in sight is walked to first, and the line said again there.
    const flame = afoot && Number(sim.state.flags.stilled ?? 0) <= sim.state.tick ? sim.scene().flames.filter((f) => !f.flat).sort((a, b) => Math.hypot(a.x - sim.p.x, a.y - sim.p.y) - Math.hypot(b.x - sim.p.x, b.y - sim.p.y))[0] : undefined;
    if (flame && !fireLow(sim)) {
      sim.approach({ x: flame.x, y: Math.max(flame.y + 8, sim.scene().walkTop + 2), d: 40 }, afoot!);
      return true;
    }
    if (!canPay(sim, 'flame') || !sim.content.spellwork) return said(sim, w.noFire);
  }
  const plants = named.filter((x): x is string => !!x);
  const missing = plants.find((id) => !((sim.p.inv[id] ?? 0) > 0));
  if (missing) return said(sim, w.notCarried.replace('%s', name(sim, missing)));
  const kinds = [...new Set(plants)];
  if (kinds.length >= 2) {
    brew(sim, kinds.slice(0, 3));
    return true;
  }
  if (carried(sim).length < 2) return said(sim, kinds.length === 1 && (sim.p.inv[kinds[0]] ?? 0) > 1 ? w.same.replace(/%s/g, name(sim, kinds[0])) : w.fewer);
  const c = choices(sim, kinds[0]);
  sim.emit({ t: 'choose', title: c.title, rows: c.rows });
  return true;
}

/** What the hero knows will go together, among what is carried (or with one thing named). */
function recipes(sim: Sim, with_?: string): string {
  const b = def(sim)!;
  const have = carried(sim);
  const list = with_ ? [with_] : have;
  const out: string[] = [];
  for (const a of list)
    for (const c2 of have) {
      if (c2 === a || (!with_ && have.indexOf(c2) < have.indexOf(a))) continue;
      const fx = Object.keys(b.effects).filter((e) => knownOf(sim, a).includes(e) && knownOf(sim, c2).includes(e));
      if (fx.length) out.push(`${cap(name(sim, a))} and ${name(sim, c2)}: ${fx.map((e) => b.effects[e].name).join(', ')}.`);
    }
  return out.length ? `${b.words.recipes} ${out.join(' ')}` : b.words.noRecipes;
}

/** What is known of an item that grows, or was brewed: said after its own look. */
export function brewLook(sim: Sim, id: string): string {
  const b = def(sim);
  const p = b?.plants[id];
  const made = b && isBrewed(sim.content, id) ? sim.content.items[id]?.use?.flatMap((e) => ('brewed' in e ? e.brewed : [])) ?? [] : [];
  if (b && made.length) {
    const long = lasting(sim, made);
    const [spans, once] = [made.filter((e) => b.effects[e].hold ?? b.effects[e].ticks), made.filter((e) => !(b.effects[e].hold ?? b.effects[e].ticks))].map((list) => list.map((e) => b.effects[e].does));
    const more = blendOf(b, made);
    return b.words.doesLine.replace('%s', [...(more ? [more.does] : []), ...(once.length ? [listed(once)] : []), ...(spans.length ? [`${listed(spans)}, for ${long}`] : [])].join('; and it '));
  }
  if (!b || !p) return '';
  const k = knownOf(sim, id);
  const left = p.effects.length - k.length;
  const known = k.length ? b.words.knownLine.replace('%s', listed(k.map((e) => b.effects[e].name))) : b.words.noneKnown;
  return `${p.where} ${known}${left && k.length ? ' ' + (left === 1 ? b.words.oneLeft : b.words.left.replace('%n', ['', 'one', 'two', 'three'][left] ?? String(left))) : ''}`;
}

/** The journal's account of what has been found out, if anything has. */
export function brewJournal(sim: Sim): string[] {
  const b = def(sim);
  if (!b) return [];
  const lines: string[] = [];
  for (const [id, p] of Object.entries(b.plants)) {
    const k = knownOf(sim, id);
    if (!k.length && !sim.state.flags[`brew.seen.${id}`]) continue;
    const marks = p.effects.map((e) => (k.includes(e) ? b.effects[e].name : '?'));
    lines.push(`  ${cap(name(sim, id))}: ${marks.join(', ')}`);
  }
  const sure = pairs(sim, Object.keys(b.plants));
  if (sure.length) lines.push(b.words.known, ...sure.map(([a, c2, fx]) => `  ${cap(listed(fx.map((e) => b.effects[e].name)))}: ${name(sim, a)} and ${name(sim, c2)}`));
  const named = Object.entries(b.blends ?? {}).filter(([k]) => sim.state.flags[`brew.blend.${k}`]);
  if (named.length) lines.push(`${b.words.blends.replace('%n', String(named.length)).replace('%m', String(Object.keys(b.blends!).length))}`, ...named.map(([, x]) => `  ${cap(x.name)}: it ${x.does}`));
  const none = String(sim.state.flags['brew.none'] ?? '').split(';').filter(Boolean);
  for (const n of none) lines.push(`  ${b.words.nothingOf.replace('%s', cap(listed(n.split(',').map((id) => name(sim, id)))))}`);
  return lines.length ? [b.words.journal, ...lines, ''] : [];
}

/** A plant that was here a while ago and is not to be had now: picked, or lost under new snow or a clouded sky. */
export function plantMissing(sim: Sim, noun: string | undefined): string {
  const plant = noun && def(sim) ? plantNamed(sim, noun) : undefined;
  const t = plant && (sim.room.things ?? []).find((x) => x.take === plant);
  if (!t) return '';
  return (plantShows(sim, plant) ? def(sim)!.words.had : def(sim)!.words.covered).replace('%s', name(sim, plant));
}

/** Lines rewritten to be about brewing: "what does the resin do", "what can I brew". */
export function brewLine(sim: Sim, line: string): string {
  if (!def(sim)) return line;
  // "Drink hush": a brewed draught by what it does.
  const sip = /^\s*(?:drink|quaff|sip|swallow)\s+(?:the\s+|a\s+|my\s+|some\s+)?(.+?)\s*$/i.exec(line);
  const fx = sip && Object.keys(def(sim)!.effects).find((e) => def(sim)!.effects[e].name === sip[1].toLowerCase());
  if (fx) return `drink draught of ${def(sim)!.effects[fx].name}`;
  // "Brew warmth", "brew something against the cold": by what it is for.
  const make = /^\s*(?:brew|mix|make|boil|concoct)\s+(?:me\s+)?(?:up\s+)?(?:a\s+|some\s+|the\s+)?(?:(?:draught|brew|potion|something)\s+)?(?:(?:of|for|against)\s+)?(?:the\s+)?(.+?)\s*$/i.exec(line);
  const need = make && def(sim)!.words.needs[make[1].toLowerCase()];
  const sort = make && (Object.keys(def(sim)!.effects).find((e) => def(sim)!.effects[e].name === make[1].toLowerCase()) ?? need);
  if (sort) return `brew draught of ${def(sim)!.effects[sort].name}`;
  const what = /^\s*what(?:'s| is| are)?\s+(?:does|do|would|will|can|could)?\s*(?:the\s+|a\s+|an\s+|my\s+|this\s+|these\s+|that\s+)?(.+?)\s+(?:do|good for|for|used for|do for you|do to you)\s*\??\s*$/i.exec(line);
  if (what) {
    const ns = sim.parser.nounsIn(what[1]);
    // Something that grows, not carried and not growing here, is answered from what is known of it.
    const plant = ns.map((n) => plantNamed(sim, n)).find(Boolean);
    if (plant && !((sim.p.inv[plant] ?? 0) > 0) && !sim.things().some((t) => t.take === plant)) return `whatdoes ${what[1]}`;
    if (plant || ns.some((n) => n.startsWith('brew'))) return `look my ${what[1]}`;
  }
  // "Pull up the reeds", "cut some moss", "scrape off the resin": picking, however it is said.
  const pick = /^\s*(?:pull|cut|uproot|dig|gather|harvest|collect|forage|strip|break|scrape|peel|snap|prise|pry|tear|pluck)(?:\s+(?:up|off|out|down|loose))?\s+(.+?)\s*$/i.exec(line);
  if (pick && sim.parser.nounsIn(pick[1]).some((n) => { const p = plantNamed(sim, n); return !!p && sim.things().some((t) => t.take === p); })) return `take ${pick[1]}`;
  const goes = /^\s*what\s+(?:goes|go|mixes|brews|works)\s+with\s+(?:the\s+|my\s+)?(.+?)\s*\??\s*$/i.exec(line);
  if (goes) return `recipes ${goes[1]}`;
  if (/^\s*what\s+(?:can|could|should|shall)\s+i\s+(?:brew|make|mix)\b.*$/i.test(line)) return 'recipes';
  return line;
}

/** The first thing picked that can be brewed: what such things are for is said, once. */
export function brewPicked(sim: Sim, id: string): void {
  const b = def(sim);
  if (!b?.plants[id] || !b.words.firstPick || sim.state.flags['brew.picked']) return;
  sim.state.flags['brew.picked'] = true;
  sim.say(b.words.firstPick);
}

/** Each tick nothing; on coming into a room with a keen nose, what is about is said. */
export function brewEnter(sim: Sim): void {
  const s = scent(sim);
  if (s && s !== def(sim)?.words.keen.none) sim.note(s);
}

/** The effects a typed draught noun stands for, for the parser: "draught of warmth". */
export function brewNouns(b: BrewDef): Record<string, string[]> {
  const out: Record<string, string[]> = { brew: ['brews', 'brewed draught', 'brewed draughts', 'my brew', 'my draught', 'brewing', 'alchemy'] };
  for (const [id, e] of Object.entries(b.effects)) out[`brew${id}`] = [`draught of ${e.name}`, `draughts of ${e.name}`, `${e.name} draught`, `${e.name} draughts`];
  // Each draught by its whole name, too: "the draught of wind and hush".
  for (const it of Object.values(draughtItems(b))) {
    const own = it.nouns[0];
    const fx = it.use!.flatMap((e) => ('brewed' in e ? e.brewed : []));
    const said = plainName(b, fx).replace(/,/g, '');
    const named = blendOf(b, fx)?.name;
    out[own] = [...new Set([...(out[own] ?? []), said, said.replace(/^draught /, 'draughts '), ...(named ? [named, named.replace("'s ", ' '), named.replace("'s ", 's ')] : [])])];
  }
  return out;
}

