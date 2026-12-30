// What happens to a typed line. Order: the room's own rules, then the standard behaviour of
// things, characters and items, then the game-wide rules, then a dry fallback.

import { full, over, roadText, shelf } from './pack';
import { aroundSays, isTheirs, ownPlace } from './around';
import { castCold, stage as coldStage, treesHere } from './cold';
import { brewAbout, brewable, plantMissing, brewCommand, brewJournal, brewLine, isPlant, brewPicked } from './brew';
import { isStuff, makeAbout, makeJournal, makeLine, orderLine, makeMissing } from './make';
import { doing, doingWords, wildAbout, wildCommand, wildJournal, wildLine } from './wildlife';
import { levelNeed, practiseOnce } from './growth';
import { atPeace, coming, grounds, hostile, keeping, playerAttack, plural as foes } from './combat';
import { beyond, cellOf, firstStep, nameAt, parseWild, passBetween, roomOf, wayTo, wildId } from './frontier';
import { holds, houseFlag, houseIn, houseName, houses, indoorsOf } from './home';
import { journey, journeyBar } from './journey';
import { cast, invoke, touched } from './magic';
import { brokenAbout, kindOf, matter, type Subject } from './matter';
import { aliases, matches } from './parser';
import { featsPage, fresh, goalsPage, look, renown, rewardLine } from './goals';
import { all, fire, questKey, might, reach, run, speak, test } from './rules';
import { leaveLine } from './leave';
import { plainly } from './plainly';
import { fitted } from './fitting';
import { thawed } from './thaw';
import { calledBy, fightLine, givenUp, isMan } from './foes';
import { tradeLine } from './price';
import { PW, footOf } from './scene';
import { DAY_LENGTH, type Sim, type Spot } from './sim';
import type { ActorState, CharDef, Content, EnemyDef, ItemDef, Rule, ThingDef, Topic } from './types';
import { answerFor, tellsWhere, whereabouts, whereIs } from './asked';
import { eye, musings, release, triesOn } from './knots';
import { aimsOf, castAtThing, chooseAim, chooseSpell, glow, harden, learnUse, pay, spellLine, spellNotes, spellPage } from './spellwork';
import { roadSays, settleJournal, settleLine } from './settle';
import { settlerSays, settlerShrugs } from './settletalk';
import { nearestGround, reachable } from './walk';
import { greatHands } from './greats';
import { landAbout, landLine, landLook, landWay } from './outlook';
import { askedNews, greeted, tellLine, hasToSay, takenIn } from './tidings';
import { putting, ways } from './voice';
import { auroraUp, rareAbout, rareLine } from './rare';
import { filled, seenFrom, skyLook, skylineLost, skyRead, skyTime } from './weather';
import { countryOf } from './works';

type Target =
  | { k: 'thing'; def: ThingDef }
  | { k: 'char'; def: CharDef; actor: ActorState }
  | { k: 'enemy'; def: EnemyDef; actor: ActorState }
  | { k: 'item'; def: ItemDef };

/**
 * What a noun refers to right now: something in the room, someone in it, or something carried.
 * With `mine`, something carried comes first: the draught in the pack, not the one on the floor.
 */
function find(sim: Sim, noun: string, mine = false): Target | null {
  const c = sim.content;
  if (mine) {
    const own = carriedItem(sim, noun);
    if (own) return own;
  }
  // Somebody a pronoun was taken to mean ("her", "him") is that one, whoever else the word fits.
  const pinned = pins.get(noun);
  if (pinned && sim.rs.actors.includes(pinned)) {
    const def = pinned.kind === 'npc' ? c.chars[pinned.ref] : undefined;
    if (def) return { k: 'char', def, actor: pinned };
    const foe = c.enemies[pinned.ref];
    if (foe) return { k: 'enemy', def: foe, actor: pinned };
  }
  // A dog at heel is looked at before the collar on her neck or the snow under her.
  const own = carriedItem(sim, noun);
  if (own?.k === 'item' && own.def.follows) return own;
  // Somebody here by name (Ash, the dog) comes before a thing of that name (the ash on the hearth).
  const byName = sim.rs.actors.find((a) => a.kind === 'npc' && c.chars[a.ref]?.name.toLowerCase() === noun);
  if (byName) return { k: 'char', def: c.chars[byName.ref], actor: byName };
  const thing = sim.things().find((t) => t.nouns.includes(noun));
  if (thing) return { k: 'thing', def: thing };
  // Of several people a word fits ("the man"), the nearest.
  const near = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
  const npcs = sim.rs.actors.filter((a) => a.kind === 'npc').sort((a, b) => near(a) - near(b));
  // (But called by what they are, "the pike chief", "the archer", that one before whoever is nearer.)
  const called = (a: ActorState): number => Number(calledBy(c.enemies[a.ref], typedNow));
  const rest = sim.rs.actors.filter((a) => a.kind !== 'npc').sort((a, b) => called(b) - called(a) || near(a) - near(b));
  for (const actor of [...npcs, ...rest]) {
    if (actor.kind === 'npc') {
      const def = c.chars[actor.ref];
      if (def?.nouns.includes(noun)) return { k: 'char', def, actor };
    } else {
      const def = c.enemies[actor.ref];
      if (def?.nouns.includes(noun) && actor.act !== 'dead' && !((actor.ai.lag ?? 0) > 0)) return { k: 'enemy', def, actor };
    }
  }
  return carriedItem(sim, noun);
}

/** Whatever lies dead here that answers to a noun ("the body" is the nearest of them). */
function fallen(sim: Sim, noun: string): EnemyDef | null {
  let best: EnemyDef | null = null;
  let bd = Infinity;
  for (const actor of sim.rs.actors) {
    const def = actor.kind === 'enemy' && actor.act === 'dead' ? sim.content.enemies[actor.ref] : undefined;
    if (!def || !(def.nouns.includes(noun) || ['bones', 'wight', 'reaver'].includes(noun))) continue;
    const d = Math.hypot(sim.p.x - actor.x, sim.p.y - actor.y);
    if (d < bd) [best, bd] = [def, d];
  }
  return best;
}

/** Something carried that answers to a noun. */
function carriedItem(sim: Sim, noun: string): Target | null {
  const c = sim.content;
  const carried = Object.keys(sim.p.inv)
    .map((id) => c.items[id])
    .filter((it) => it?.nouns.includes(noun));
  // With several books in the pack, "the tome" means the one not yet read.
  const knows = (id: string): boolean => sim.p.spells.includes(id) || sim.p.words.includes(id);
  // Of several the word fits, the one called what was typed: "the greyback cloak" is not the grey wool one.
  const called = (it: ItemDef): number => it.name.toLowerCase().split(/[^a-z']+/).filter((w) => w !== noun && (typedNow.includes(w.replace(/'s$/, '')) || typedNow.includes(`${w}s`))).length;
  const most = Math.max(0, ...carried.map(called));
  const named = most ? carried.filter((it) => called(it) === most) : carried;
  const item = named.find((it) => it.use?.some((e) => 'teach' in e && !knows(e.teach))) ?? named[0];
  return item ? { k: 'item', def: item } : null;
}

/** Whoever here answers to every word of a name: the reaver chief, among reavers. */
function fitsAll(sim: Sim, nouns: string[]): Target | null {
  const near = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
  for (const actor of [...sim.rs.actors].sort((a, b) => near(a) - near(b))) {
    const def = actor.kind === 'npc' ? undefined : sim.content.enemies[actor.ref];
    const ch = actor.kind === 'npc' ? sim.content.chars[actor.ref] : undefined;
    if (ch && nouns.every((n) => ch.nouns.includes(n))) return { k: 'char', def: ch, actor };
    if (def && actor.act !== 'dead' && nouns.every((n) => def.nouns.includes(n) || def.name.toLowerCase().split(' ').includes(n))) return { k: 'enemy', def, actor };
  }
  return null;
}

function nearestChar(sim: Sim): { def: CharDef; actor: ActorState } | null {
  let best: { def: CharDef; actor: ActorState } | null = null;
  let bd = Infinity;
  for (const actor of sim.rs.actors) {
    const def = sim.content.chars[actor.ref];
    if (actor.kind !== 'npc' || !def) continue;
    const d = Math.hypot(sim.p.x - actor.x, (sim.p.y - actor.y) * 2);
    if (d < bd) {
      bd = d;
      best = { def, actor };
    }
  }
  return best;
}

/**
 * What is carried, one row per kind of thing: its name, how many, and whether it is in hand or
 * worn; and what it all weighs in the pack (nothing, for what is in hand or worn, or a story's).
 */
export function bagRows(sim: Sim): { id: string; label: string; weight: number }[] {
  const p = sim.p;
  const c = sim.content;
  return Object.entries(p.inv)
    .filter(([, n]) => n > 0)
    // (What is on the hero, then what is for the road, then what is to be made with or sold.)
    .sort(([a], [b]) => shelf(sim, a) - shelf(sim, b))
    .map(([id, n]) => {
      const it = c.items[id];
      const worn = p.weapon === id || p.shield === id ? ' (in hand)' : sim.wearing().includes(id) ? ' (worn)' : p.nock === id ? ' (ready)' : '';
      // A smith's work shows as a number after the name.
      const temper = p.weapon === id ? p.temper?.weapon : p.armor === id ? p.temper?.armor : 0;
      const weight = sim.bulk(id, n - (sim.onPerson(id) ? 1 : 0));
      return { id, label: `${it?.short ?? it?.name ?? id}${temper ? ` +${temper}` : ''}${p.weapon === id && it?.kind === 'weapon' && p.temper?.rime ? ', rimed' : ''}${n > 1 ? ` x${n}` : ''}${worn}`, weight };
    });
}

/** How full the pack is, as the bag shows it: "34/40". */
export function loadText(sim: Sim): string {
  const limit = sim.limit();
  return limit === Infinity ? String(sim.load()) : `${sim.load()}/${limit}`;
}

/** A row of the bag: the name on the left and the weight in a column on the right. */
export function weighed(label: string, weight: number | null, width = 33): string {
  const w = weight ? String(weight) : '';
  const room = width - Math.max(3, w.length) - 1;
  const name = label.length > room ? label.slice(0, room - 1) + '.' : label;
  return w ? `${name.padEnd(room)} ${w.padStart(Math.max(3, w.length))}` : name;
}

export function inventoryPage(sim: Sim): { title: string; lines: string[] } {
  const lines = bagRows(sim).map((r) => weighed(r.label, r.weight));
  if (!lines.length) lines.push(sim.text('emptyHanded'));
  lines.push('', roadText(sim), `Load: ${loadText(sim)}`, `Silver: ${sim.p.gold}`);
  return { title: 'You are carrying:', lines };
}

/** The room's store, if it has one: the chest where things are kept. */
export function storeHere(sim: Sim): ThingDef | undefined {
  return sim.things().find((t) => t.store);
}

/** What is kept in the room's store, one row per kind. */
export function storedRows(sim: Sim): { id: string; label: string; weight: number; n: number }[] {
  return Object.entries(sim.rs.stored ?? {})
    .filter(([id, n]) => n > 0 && sim.content.items[id])
    .map(([id, n]) => ({ id, n, label: `${sim.content.items[id].name}${n > 1 ? ` x${n}` : ''}`, weight: sim.bulk(id, n) }));
}

/** What lies on the ground here, one row per kind. */
export function groundRows(sim: Sim): { id: string; label: string; weight: number; n: number }[] {
  return (sim.rs.ground ?? [])
    .filter((g) => g.n > 0 && sim.content.items[g.item])
    .map((g) => ({ id: g.item, n: g.n, label: `${sim.content.items[g.item].name}${g.n > 1 ? ` x${g.n}` : ''}`, weight: sim.bulk(g.item, g.n) }));
}

/** How many a command means: a number, or every one there is. */
type Qty = number | 'all';

/** Verbs whose noun means something carried before anything lying about. */
const MINE = ['use', 'drink', 'read', 'eat', 'equip', 'unequip', 'drop', 'store', 'weigh'];

/** Something kept in the room's store that answers to a noun: its id, or undefined if there is none. */
function keptItem(sim: Sim, noun: string): string | undefined {
  return storedRows(sim).find((r) => sim.content.items[r.id].nouns.includes(noun))?.id;
}

/** Take things out of the room's store, as many as are asked for and the pack will hold. */
function takeFromStore(sim: Sim, id: string, qty: Qty): void {
  const kept = sim.rs.stored!;
  const want = qty === 'all' ? kept[id] : Math.min(qty, kept[id]);
  // Something that goes straight into the hand fits even in a full pack.
  const room = sim.space(id);
  const got = Math.min(want, room > 0 ? room : sim.fits(id) ? 1 : 0);
  if (got <= 0) {
    full(sim, id);
    return;
  }
  kept[id] -= got;
  if (kept[id] <= 0) delete kept[id];
  sim.give(id, got);
  sim.sound('take');
  sim.say(sim.text(got < want ? 'tookSome' : 'taken', sim.named(id, got)).replace('%n', sim.named(id, want - got)));
}

/** What the room's store holds, in a sentence. */
function storeText(sim: Sim): string {
  const rows = storedRows(sim);
  return rows.length ? sim.text('storeHolds', rows.map((r) => sim.named(r.id, r.n)).join(', ')) : sim.text('storeEmpty');
}

/** What a thing weighs, in a sentence, and how full the pack is. */
function weighText(sim: Sim, id: string): string {
  const it = sim.content.items[id];
  const n = sim.p.inv[id] ?? 0;
  const each = sim.weight(id);
  const load = sim.text('loadIs').replace('%l', String(sim.load())).replace('%m', String(sim.limit()));
  if (it?.keep) return `${sim.text('weighsKept', sim.named(id, 1, true))} ${load}`;
  const what = each === 0 ? sim.text('weighsNothing', cap(sim.named(id, 1, true))) : n > 1 && !sim.onPerson(id) ? sim.text('weighsEach', String(each)).replace('%n', String(sim.bulk(id, n))).replace('%t', cap(sim.named(id, n, true))) : sim.text('weighs', cap(sim.named(id, 1, true))).replace('%w', String(each));
  return `${what}${sim.onPerson(id) && n === 1 ? ' ' + sim.text('weighsWorn') : ''} ${load}`;
}

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** A word that, typed after a verb, means this carried thing and not something else in sight or in the pack. */
export function itemNoun(sim: Sim, id: string): string {
  const nouns = sim.content.items[id]?.nouns ?? [id];
  const means = (word: string): boolean => {
    const r = sim.parser.parse(`look ${word}`);
    const t = r.ok && r.nouns.length === 1 ? carriedItem(sim, r.nouns[0]) : null;
    return t?.k === 'item' && t.def.id === id;
  };
  return nouns.find(means) ?? nouns[0];
}

/**
 * What can be done with something carried, each as the line a player could type for it: drink a
 * draught, eat food, read a book, use what has a use, ready or put on what is for holding or wearing.
 */
export function itemActions(sim: Sim, id: string): { label: string; line: string }[] {
  const p = sim.p;
  const it = sim.content.items[id];
  if (!it || !(p.inv[id] > 0)) return [];
  const noun = itemNoun(sim, id);
  const out: { label: string; line: string }[] = [];
  const can = (verb: string): boolean => !!it.use && USE_VERBS[verb].includes(it.kind);
  if (it.kind === 'potion' && can('drink')) out.push({ label: 'Drink', line: `drink ${noun}` });
  else if (it.kind === 'food' && can('eat')) out.push({ label: isPlant(sim.content, id) ? 'Taste' : 'Eat', line: `eat ${noun}` });
  else if (it.kind === 'tome' && can('read')) out.push({ label: 'Read', line: `read ${noun}` });
  else if (can('use')) out.push({ label: 'Use', line: `use ${noun}` });
  if (isPlant(sim.content, id)) out.push({ label: 'Smell', line: `smell ${noun}` });
  // Something that grows, with a pot and a fire and something else to put in with it.
  if (isPlant(sim.content, id) && brewable(sim)) out.push({ label: 'Brew with it', line: `brew ${noun}` });
  if (it.kind === 'weapon' || it.kind === 'bow' || it.kind === 'shield') {
    const held = p.weapon === id || p.shield === id;
    out.push(held ? { label: 'Put away', line: `unequip ${noun}` } : { label: 'Ready', line: `equip ${noun}` });
  } else if (it.kind === 'armor' || it.kind === 'trinket' || it.kind === 'wrap' || it.kind === 'gear') {
    out.push(sim.onPerson(id) ? { label: 'Take off', line: `unequip ${noun}` } : { label: 'Wear', line: `equip ${noun}` });
  } else if (it.kind === 'arrows') out.push(p.nock === id ? { label: 'Use plain arrows', line: `unequip ${noun}` } : { label: 'Ready for the bow', line: `equip ${noun}` });
  if (isStuff(sim.content, id)) out.push({ label: 'What could it make?', line: `make something from ${noun}` });
  // What this place in particular has a use for.
  for (const a of sim.room.itemActs ?? []) if (a.item === id && all(sim, a.if ?? [])) out.push({ label: a.label, line: a.line });
  // Anything but what a story needs can be put down, or put away somewhere safe.
  if (!it.keep) {
    const many = p.inv[id] > 1;
    const store = storeHere(sim);
    if (store) {
      const into = `${store.nouns[0]}`;
      out.push({ label: `Put in the ${into}`, line: `put ${noun} in ${into}` });
      if (many) out.push({ label: `Put them all in the ${into}`, line: `put all ${noun} in ${into}` });
    }
    // Somebody who lives out here would see it down to the chest at the inn.
    const by = countryOf(sim)?.sends(sim);
    if (by && !sim.onPerson(id)) out.push({ label: `Send ${many ? 'them' : 'it'} to the inn${by.silver ? ` (${by.silver} silver)` : ''}`, line: `send all ${noun} to the inn` });
    out.push({ label: 'Drop', line: `drop ${noun}` });
    if (many) out.push({ label: 'Drop them all', line: `drop all ${noun}` });
  }
  return out;
}

/** What the player has learned of the country, and who lives in it. What there is to do in it is under Quests (see goals.ts). */
export function journalPage(sim: Sim): { title: string; lines: string[] } {
  const lines: string[] = [];
  // What has been built that will outlast whoever built it; and who lives out in the country again, and how they do.
  lines.push(...(countryOf(sim)?.built(sim) ?? []), ...settleJournal(sim));
  // What has been found out about what grows wild, and what came of brewing it.
  const brewed = brewJournal(sim);
  if (brewed.length) lines.push(...brewed);
  // What can be made of what has been come by.
  lines.push(...makeJournal(sim));
  // And what has been watched of what lives wild, and where snares are set.
  const wild = wildJournal(sim);
  if (wild.length) lines.push(...wild);
  if (!lines.length) lines.push(sim.text('noNotes'));
  return { title: 'Journal', lines };
}

/** A line of the character sheet that heads a section, and a break to a new box. */
export const PAGE_BREAK = '\f';

/**
 * The character sheet: who you are now (health, mana, stamina, the day), what you have practised
 * (skills, and the perk each is working towards), what that has earned, and what you have to show
 * for it. `heads` are the lines that head a section.
 */
export function skillsPage(sim: Sim): { title: string; lines: string[]; heads: number[] } {
  const p = sim.p;
  const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
  // Two columns in a box 34 wide: a label and value on the left, another on the right.
  const pair = (a: string, av: string, b: string, bv: string): string => `${a.padEnd(8)} ${av.padEnd(8)}${b.padEnd(8)} ${bv}`;
  const of = (v: number, max: number): string => `${Math.ceil(v)}/${max}`;
  const lines: string[] = [];
  const heads: number[] = [];
  const head = (text: string): void => void (heads.push(lines.length), lines.push(text));
  lines.push(
    pair('Level', String(p.level), 'Renown', String(renown(sim).points)),
    pair('Health', of(p.hp, p.maxHp), 'Mana', of(p.mp, p.maxMp)),
    pair('Stamina', of(p.sp, p.maxSp), 'Day', String(Math.floor(sim.state.tick / DAY_LENGTH) + 1)),
    '',
    sim.text('growth'),
    '',
    sim.text('nextLevel').replace('%n', String(Math.floor((100 * p.xp) / levelNeed(p.level)))).replace('%l', String(p.level + 1)),
    PAGE_BREAK,
  );
  head(`${'Skill'.padEnd(12)}  Next perk`);
  for (const [id, s] of Object.entries(p.skills)) {
    // What practice will earn next, so there is something to aim at.
    const next = sim.content.perks.filter((k) => k.skill === id && k.lv > s.lv).sort((a, b) => a.lv - b.lv)[0];
    lines.push(`${cap(id).padEnd(9)}${String(s.lv).padStart(3)}  ${next ? `${next.name} at ${next.lv}` : '-'}`);
  }
  lines.push(PAGE_BREAK);
  const perks = sim.content.perks.filter((k) => (p.skills[k.skill]?.lv ?? 0) >= k.lv);
  head('Perks');
  lines.push(...(perks.length ? perks.map((k) => `  ${k.name}: ${k.text}`) : ['  None yet: practice earns them.']), '');
  // (The heading of it is the first line.)
  const [title, ...moves] = greatHands.sheet?.(sim) ?? [];
  if (title) head(title), lines.push(...moves, '');
  if (p.spells.length) {
    head('Spells');
    lines.push(...(sim.content.spellwork ? spellNotes(sim) : p.spells.map((id) => sim.content.spells[id]?.name ?? id)).map((t) => `  ${t}`), '');
  }
  if (p.words.length) {
    head('Runewords');
    lines.push('  ' + p.words.map((w) => w.replace('word:', '').toUpperCase()).join(', '), '');
  }
  head('Travels');
  const places = Object.keys(sim.state.flags).filter((k) => k.startsWith('seen.')).length;
  lines.push(`  Places found ${String(places).padStart(6)}`, `  Foes felled  ${String(Number(sim.state.flags.kills ?? 0)).padStart(6)}`);
  return { title: 'Character', lines, heads };
}

const DIRS: Record<string, 'n' | 's' | 'e' | 'w'> = { north: 'n', south: 's', east: 'e', west: 'w' };

/** What lies one way from here, and a reminder of how to get there. */
function wayText(sim: Sim, dir: string): string {
  const to = sim.room.exits?.[DIRS[dir]];
  return to ? sim.text('wayTo', dir).replace('%r', wayName(sim, to, DIRS[dir])) : sim.noWay(DIRS[dir]);
}

/**
 * Set out for a place seen on the skyline: a picture nearer to it, round whatever stands between, and
 * by the nearest gap if that is a wall of rock. What it was called is kept, so that the same words go on toward it from a hollow it cannot be seen from.
 */
function setOut(sim: Sim, place: string, asked: string): boolean {
  const c = sim.content;
  const [from, to] = [cellOf(c, sim.state.room), cellOf(c, place)];
  if (!from || !to) return false;
  sim.state.flags.bound = place;
  sim.state.flags['bound.for'] = asked;
  const side = firstStep(c, from, to);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  return goWay(sim, Object.keys(DIRS).find((w) => DIRS[w] === side) ?? (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'west' : 'east') : dy < 0 ? 'north' : 'south'));
}

/**
 * Walk off one side of the picture, as a click at that edge would: at the nearest place on it
 * that can be walked to from here.
 */
function goWay(sim: Sim, dir: string): boolean {
  const side = DIRS[dir];
  if (!sim.room.exits?.[side]) {
    sim.say(sim.noWay(side));
    return true;
  }
  const sc = sim.scene();
  const p = sim.p;
  // Never by way of a door: walking north past the inn is not going into it.
  const doors = (sim.room.doors ?? []).filter((d) => !(p.x >= d.x0 && p.x <= d.x1 && p.y >= d.y0 && p.y <= d.y1));
  const door = (x: number, y: number): boolean => doors.some((d) => x >= d.x0 - 2 && x <= d.x1 + 2 && y >= d.y0 - 2 && y <= d.y1 + 2);
  // Nor over ground that somebody is keeping, if there is a way that goes round it.
  const kept = grounds(sim);
  let seen = reachable(sc, p.x, p.y, (x, y) => door(x, y) || kept.some((g) => g.has(x, y)));
  let best = null as [number, number] | null;
  // Not in the very corner, if there is anywhere else: a long step there goes off the wrong side.
  const far = (x: number, y: number): number => Math.hypot(x - p.x, (y - p.y) * 2) + ((side === 'n' || side === 's') && (x < 14 || x > PW - 15) ? 60 : 0) + ((side === 'e' || side === 'w') && (y < sc.walkTop + 8 || y > footOf() - 10) ? 60 : 0);
  const consider = (x: number, y: number): void => {
    if (!seen[y * PW + x]) return;
    if (!best || far(x, y) < far(...best)) best = [x, y];
  };
  const along = (): void => {
    if (side === 'n' || side === 's') for (let x = 7; x < PW - 7; x++) consider(x, side === 'n' ? sc.walkTop + 1 : footOf() - 3);
    else for (let y = sc.walkTop + 1; y < footOf() - 2; y++) consider(side === 'w' ? 7 : PW - 8, y);
  };
  along();
  if (!best && kept.length) {
    seen = reachable(sc, p.x, p.y, door);
    along();
    // Through the middle of them is not to be walked by accident.
    const theirs = kept.find((g) => !g.foe.id.includes(':hold'));
    if (best && theirs && sim.minded(theirs.foe, `go ${dir}`)) return true;
  }
  const found = best as [number, number] | null;
  if (!found) {
    sim.say(sim.text('wayTo', dir).replace('%r', wayName(sim, sim.room.exits[side]!, side)));
    return true;
  }
  const [x, y] = found;
  // Aimed just past the edge, so the walk carries on off it.
  sim.walk(x, y, undefined, side);
  return true;
}

/** The doors there are to be seen here, by their place in the room's list: open, or shut and said to be. */
function doorsHere(sim: Sim): number[] {
  return (sim.room.doors ?? []).flatMap((d, i) => (all(sim, d.if) || d.locked ? [i] : []));
}

/**
 * Go in at a door: the one a word names (the place it leads to, or a thing that stands at it,
 * as "hall" names the hall's door from the square), or with no word, the only or nearest door.
 */
function goIn(sim: Sim, noun?: string): boolean {
  const doors = doorsHere(sim);
  if (!doors.length) return false;
  const all = sim.room.doors!;
  const mid = (i: number): [number, number] => [(all[i].x0 + all[i].x1) / 2, (all[i].y0 + all[i].y1) / 2];
  const p = sim.p;
  const near = (i: number): number => Math.hypot(mid(i)[0] - p.x, (mid(i)[1] - p.y) * 2);
  let pick: number[];
  if (!noun || noun === 'door') pick = doors;
  else {
    const at = sim.things().filter((t) => t.nouns.includes(noun));
    pick = doors.filter((i) => {
      const to = roomOf(sim.content, all[i].to);
      const words = (to?.name ?? '').toLowerCase().split(/[^a-z']+/);
      return all[i].to === noun || words.includes(noun) || at.some((t) => Math.abs(t.x - mid(i)[0]) <= 24 && Math.abs(t.y - mid(i)[1]) <= 12);
    });
  }
  if (!pick.length) return false;
  const i = pick.reduce((a, b) => (near(b) < near(a) ? b : a));
  sim.walk(...mid(i), i);
  return true;
}

/** Leave a place with a roof on by its way out; out of doors, say which ways there are. */
function goOut(sim: Sim): boolean {
  if (sim.room.scene.kind !== 'indoor') {
    sim.say(exitsText(sim));
    return true;
  }
  const doors = doorsHere(sim);
  const all = sim.room.doors!;
  // The way out is the door marked as the way back toward the sky, or the door to somewhere under it, or failing that the nearest.
  const marked = doors.filter((i) => all[i].out);
  const out = marked.length ? marked : doors.filter((i) => roomOf(sim.content, all[i].to)?.scene.kind !== 'indoor');
  const pick = out.length ? out : doors;
  if (!pick.length) {
    sim.say(exitsText(sim));
    return true;
  }
  const p = sim.p;
  const mid = (i: number): [number, number] => [(all[i].x0 + all[i].x1) / 2, (all[i].y0 + all[i].y1) / 2];
  const i = pick.reduce((a, b) => (Math.hypot(mid(b)[0] - p.x, mid(b)[1] - p.y) < Math.hypot(mid(a)[0] - p.x, mid(a)[1] - p.y) ? b : a));
  sim.walk(...mid(i), i);
  return true;
}

/** A neighbouring screen by name; a road is also told by where it is going. */
function wayName(sim: Sim, to: string, side: 'n' | 's' | 'e' | 'w'): string {
  const name = roomOf(sim.content, to)?.name ?? to;
  const on = beyond(sim.content, to, side);
  return on ? `${name}, the road to ${on}` : name;
}

/** Every way out of the room. */
function exitsText(sim: Sim): string {
  const room = sim.room;
  const parts = Object.entries(DIRS).flatMap(([name, side]) => {
    const to = room.exits?.[side];
    return to ? [`${name[0].toUpperCase()}${name.slice(1)}: ${wayName(sim, to, side)}.`] : [];
  });
  const doors = [...new Set((room.doors ?? []).map((d) => roomOf(sim.content, d.to)?.name ?? d.to))];
  if (doors.length) parts.push(`${doors.length > 1 ? 'Doors' : 'A door'} to: ${doors.join(', ')}.`);
  // Out in the wild, which way home lies is worth knowing.
  const at = parseWild(sim.state.room);
  const home = at ? ' ' + sim.text('homeWay', [at[1] > 0 ? 'north' : at[1] < 0 ? 'south' : '', at[0] > 0 ? 'west' : at[0] < 0 ? 'east' : ''].filter(Boolean).join('-')) : '';
  return `${room.name}. ${parts.join(' ') || 'There is no obvious way out.'}${home} ${sim.text('walkHint')}`;
}

const USE_VERBS: Record<string, ItemDef['kind'][]> = {
  use: ['misc', 'potion', 'tome', 'key', 'food'],
  drink: ['potion'],
  read: ['tome', 'misc'],
  eat: ['food'],
};

/**
 * Standard behaviour for common verbs. Returns false if the verb means nothing here. `afoot` is
 * the line as typed, when whoever sent it will walk the player over to what it names.
 */
/** What a noun was last typed as ("dead tree"), so that "it" is called what it was called. */
const calledNow = new Map<string, string>();

/** A noun as it was typed: the longest phrase of the line that is a name for it. */
function called(sim: Sim, noun: string): string {
  for (let n = Math.min(6, typedNow.length); n >= 1; n--)
    for (let i = typedNow.length - n; i >= 0; i--) {
      const phrase = typedNow.slice(i, i + n).join(' ');
      if (sim.parser.nounOf(phrase) !== noun) continue;
      calledNow.set(noun, phrase);
      return phrase;
    }
  return calledNow.get(noun) ?? sim.content.vocab.nouns[noun]?.find((w) => w.replace(/ /g, '') === noun) ?? noun;
}

/**
 * What a line is about, for the sake of what it is made of (see matter.ts): a thing here, a thing
 * carried, or only something the words of the place speak of. Nobody, and nothing with teeth.
 */
function subject(sim: Sim, noun: string, foes = false): Subject | null {
  if (sim.isDark()) return null;
  const word = called(sim, noun);
  const t = find(sim, noun);
  if (t?.k === 'char') return null;
  if (t?.k === 'enemy') return t.def.ai === 'prey' ? t.def.does ? null : { word, noun, alive: true } : foes ? { word, noun, alive: true, foe: true } : null;
  if (t?.k === 'thing') return { word, noun, def: t.def, laid: (inGround(sim, noun) && 'under') || (kindOf(sim, { word, noun, def: t.def }) === 'folk' && laidHere(sim, word)), absent: aName(sim, word) };
  if (t?.k === 'item') return t.def.follows ? null : { word, noun };
  const body = fallen(sim, noun);
  if (body) return { word, noun, body: body.id };
  // Wherever there are trees, there are sticks.
  if (treesHere(sim) && kindOf(sim, { word }) === 'firewood' && !/pile|stack/.test(word)) return { word, noun };
  const always = sim.content.matter?.always[sim.room.scene.kind === 'outdoor' ? 'open' : 'roofed'] ?? [];
  if (noun === 'self' || always.includes(noun) || always.includes(word)) return { word, noun };
  if (laidHere(sim, word)) return { word, noun, laid: inGround(sim, noun) ? 'under' : true };
  const said = described(sim, [word.split(' ').pop()!]);
  if (said && (Object.values(sim.content.chars).some((c) => c.nouns[0] === noun && c.name.toLowerCase().split(' ').includes(word)) || aName(sim, word))) return { word, noun, absent: true };
  if (said) return { word, noun, theirs: onPeople(sim).some((t) => t.includes(said)) };
  return null;
}

/** What a line is about, of the things it names: the first of them, unless the words run on ("the dead limbs"), when it is the last. */
function named(sim: Sim, nouns: string[], foes = false): Subject | null {
  if (nouns.length > 1) {
    const last = subject(sim, nouns[nouns.length - 1], foes);
    if (last && nouns.slice(0, -1).every((n, i) => typedNow.join(' ').includes(`${called(sim, n)} ${called(sim, nouns[i + 1])}`))) return last;
  }
  return nouns.map((n) => subject(sim, n, foes)).find(Boolean) ?? null;
}

/** Nouns that are asked for where there are none: a fire is lit by saying so. */
const ABOUT_FIRE = ['hearth', 'camp', 'woodpile', 'heather', 'torch', 'lamp', 'self'];

/** Kinds of thing that are answered from where one stands: nobody walks over to the sky. */
const FAR_OFF = ['sky', 'far', 'air', 'beast', 'folk', 'body', 'ground', 'snow'];

/** Walk over to something named, before anything is done to it. True if the line is waiting on that. */
function goTo(sim: Sim, s: Subject, line: string | null): boolean {
  if (!line || !s.def || FAR_OFF.includes(kindOf(sim, s))) return false;
  const d = s.def;
  const near = (d.reach ?? 30) < 200 ? d.reach ?? 30 : 40;
  if (sim.within(d.x, d.y, near)) return false;
  // A fire with somebody hostile sitting at it is nobody's to stroll up to: that is said, and nobody is walked onto a knife.
  const at = kindOf(sim, s) === 'fire' && sim.rs.actors.find((a) => hostile(sim, a) && keeping(sim, a) && !atPeace(sim, a) && Math.hypot(a.x - d.x, (a.y - d.y) * 2) < 90);
  if (at) return sim.say(sim.text(isMan(sim.content.enemies[at.ref]) || sim.content.enemies[at.ref].undead ? 'theirFire' : 'beastFire')), true;
  const [x, y] = nearestGround(sim.scene(), d.x, d.y + 4, 12);
  if (sim.within(x, y, 24)) return false;
  sim.approach({ x, y, d: 22 }, line);
  return true;
}

/**
 * What the words of the place say is written on a thing, when it is read: whatever here has a rule
 * for reading it, if that is what they speak of, or else the sentence that says so.
 */
function writingOn(sim: Sim, s: Subject, line: string | null): boolean {
  const writing = new RegExp(`\\b(${sim.content.matter!.writing.join('|')})\\b`, 'i');
  const head = s.word.split(' ').pop()!.replace(/s$/, '');
  const said = seenHere(sim).find(({ s: t }) => writing.test(t) && new RegExp(`\\b${head}`, 'i').test(t));
  if (!said) return false;
  // "Nothing is cut on either": that is an answer to it, and all there is.
  for (const t of sim.things()) if (writing.test(sim.lookOf(t))) for (const n of t.nouns) {
    const at = line ? reach(sim, sim.room.rules, 'read', [n]) : null;
    if (at) return sim.approach(at, line!), true;
    if (fire(sim, sim.room.rules, 'read', [n])) return true;
  }
  sim.told(said.of);
  sim.say(said.s);
  return true;
}

/** Answered by what the thing is made of, where nothing else has an answer (Content.matter). */
function byNature(sim: Sim, verb: string, nouns: string[], line: string | null, spoken?: Subject, foes = false): boolean {
  const m = sim.content.matter;
  if (!m || (!nouns.length && !spoken)) return false;
  let s: Subject | null = spoken ?? null;
  // "Use the flint on the tree", "hit the ice with the hammer": the one carried is what it is done with.
  const tool = nouns.length + (spoken ? 1 : 0) > 1 ? nouns.map((n) => carriedItem(sim, n)).find((t) => t?.k === 'item') : undefined;
  const with_ = tool?.k === 'item' ? tool.def : undefined;
  s ??= named(sim, nouns.filter((n) => !with_?.nouns.includes(n)), foes);
  if (!s) return false;
  if (s.theirs) return void sim.say(sim.text(verb === 'give' ? 'notCarried' : 'ontheirs')), true;
  if (with_ && verb === 'use') verb = m.tools[with_.id] ?? m.tools[with_.kind] ?? 'use';
  // Something lying there to be had is picked up before it is put on, or opened, or drunk.
  if (s.def?.take && ['equip', 'use', 'drink', 'eat', 'read'].includes(verb) && kindOf(sim, s) !== 'firewood') return void sim.say(sim.text('pickFirst')), true;
  if (verb === 'read' && writingOn(sim, s, line)) return true;
  if (goTo(sim, s, line)) return true;
  return matter(sim, verb, s, (noun) => goIn(sim, noun));
}

/** What a thing is called as it is put on or taken off: "the fur mittens", not "the pair of" them. */
const worn = (def: ItemDef): string => def.name.replace(/^pair of /, '');

/** Is this rule the last word on a line: does every pattern of it that fits, fit anything ("give * *")? */
function lastWord(r: Rule, verb: string, nouns: string[]): boolean {
  const on = (typeof r.on === 'string' ? [r.on] : r.on ?? []).filter((p) => matches(p, verb, nouns));
  return on.length > 0 && on.every((p) => p.split(' ').slice(1).every((w) => w === '*'));
}

/** The game's own rules for this in particular, and then what the thing is made of. */
function natural(sim: Sim, verb: string, nouns: string[], line: string | null): boolean {
  const specific = sim.content.rules.filter((x) => !lastWord(x, verb, nouns));
  const at = line ? reach(sim, specific, verb, nouns) : null;
  if (at) return sim.approach(at, line!), true;
  return fire(sim, specific, verb, nouns) || byNature(sim, verb, nouns, line);
}

function builtin(sim: Sim, verb: string, nouns: string[], afoot: string | null, qty: Qty = 1): boolean {
  const p = sim.p;
  // "Put the pelts in the chest" is keeping them there.
  if (verb === 'use' && nouns.length === 2 && storeHere(sim)?.nouns.includes(nouns[1])) verb = 'store';
  // "Drink", "eat", with only one kind of thing carried that would do: that one.
  if (!nouns.length && (verb === 'drink' || verb === 'eat')) {
    const fit = Object.keys(p.inv).filter((id) => (p.inv[id] ?? 0) > 0 && sim.content.items[id]?.use && USE_VERBS[verb].includes(sim.content.items[id].kind));
    if (fit.length === 1) nouns = [sim.content.items[fit[0]].nouns[0]];
  }
  const target = (verb === 'talk' && nouns.length > 1 && fitsAll(sim, nouns)) || (nouns.length ? find(sim, nouns[0], MINE.includes(verb)) : null);
  const needNear = (x: number, y: number, d: number, side: Spot | null = null): boolean => {
    if (sim.within(x, y, d) || (side && sim.within(side.x, side.y, side.d))) return true;
    if (afoot) sim.approach(side ?? { x, y, d }, afoot);
    else sim.say(sim.text('notClose'));
    return false;
  };

  switch (verb) {
    case 'look': {
      const someone = nouns[0] === 'person' ? nearestChar(sim) : null;
      const outside = sim.room.scene.kind === 'outdoor';
      if (sim.isDark()) sim.say(sim.text('dark'));
      else if (!nouns.length) sim.say([placeLook(sim), landAbout(sim), rareAbout(sim), skyLook(sim, ravensHere(sim)), brewAbout(sim), makeAbout(sim), brokenAbout(sim), ...whatIsAbout(sim), wildAbout(sim)].filter(Boolean).join(' '));
      else if (someone) sim.say(sim.lookOf(someone.def));
      else if (DIRS[nouns[0]]) sim.say([wayText(sim, nouns[0]), landWay(sim, DIRS[nouns[0]])].filter(Boolean).join(' '));
      // The hills, the trees, the ground, a river: the country's own, as it lies here.
      else if ((!target || (target.k === 'thing' && ['snow', 'sky', 'trees', 'stream'].includes(target.def.id))) && landLook(sim, nouns[0])) sim.say(landLook(sim, nouns[0]));
      // Out in the weather, the sky (and the wind, the fog, the storm) is the weather, and what it says is coming.
      else if (['sky', 'weather', 'fog', 'storm', 'forecast'].includes(nouns[0]) && skyRead(sim)) sim.say([nouns[0] === 'sky' && auroraUp(sim) ? rareAbout(sim) : '', auroraUp(sim) ? skyRead(sim)!.replace(sim.content.land!.words.say.auroraSome, '') : skyRead(sim)!].filter(Boolean).join(' '));
      // After dark the sky is a different thing to look at.
      else if (nouns[0] === 'sky' && outside && sim.daylight() < 0.4) sim.say(sim.text('nightSky'));
      else if (!target && fallen(sim, nouns[0])) sim.say(fallen(sim, nouns[0])!.dead ?? sim.text('deadFoe'));
      else if (!target && nouns[0] === 'self') return false;
      else if (!target) {
        const said = described(sim);
        if (said) sim.say(said);
        // Under a roof, the hut is what one is standing in.
        else if (!outside && ['hut', 'hall', 'inn'].includes(nouns[0])) sim.say(placeLook(sim));
        else if (!byNature(sim, 'look', nouns, null)) sim.say(plantMissing(sim, nouns[0]) || makeMissing(sim, nouns[0]) || sim.text('notHere'));
      } else if (target.k === 'enemy') {
        // A creature grown tougher than its kind looks it: fair warning, far from home.
        const lv = target.def.alone ? 0 : target.actor.ai.lv ?? 0;
        const how = lv >= 9 ? 'toughest' : lv >= 4 ? 'tougher' : lv >= 1 ? 'tough' : '';
        // Once a day of each kind is enough: after that it is known what they are like out here.
        const [told, today] = [`sized.${target.actor.ref}`, `${how}.${Math.floor(sim.state.tick / DAY_LENGTH)}`];
        // (Nothing is the like of which was never seen twice.)
        const had = String(sim.state.flags[told] ?? '');
        const size = had === today ? '' : how === 'toughest' && had.startsWith(how) ? 'tougher' : how;
        if (size) sim.state.flags[told] = today;
        // Said of a beast as "it", and of a person as a person.
        const person = !target.def.spec.body || target.def.spec.body === 'human';
        // An animal at something other than feeding is seen at whatever it is doing.
        const busy = target.def.habit && doing(target.actor) !== 'graze' ? doingWords(target.def, target.actor, sim.state.room)?.[0] : undefined;
        sim.say((busy ?? sim.lookOf(target.def)) + (size ? ' ' + sim.text(person && !target.def.undead ? `${size}One` : size) : ''));
      } else if (target.k === 'thing' && target.def.store) sim.say(`${sim.lookOf(target.def)} ${storeText(sim)}`);
      else if (target.k === 'thing' && (target.def.pile ?? 0) > 1) sim.say(`${sim.lookOf(target.def)} ${sim.text('pileOf', sim.named(target.def.take!, target.def.pile!))}`);
      else sim.say(sim.lookOf(target.def));
      return true;
    }
    case 'take': {
      const store = storeHere(sim);
      // "Take the pelts from the chest", or a thing that is only to be had from the chest.
      const kept = store && nouns.length && (nouns[1] ? store.nouns.includes(nouns[1]) : !target || target.k === 'item') ? keptItem(sim, nouns[0]) : null;
      if (store && kept !== null && (kept || nouns[1])) {
        if (!kept) sim.say(sim.text('notStored'));
        else if (needNear(store.x, store.y, store.reach ?? 30)) takeFromStore(sim, kept, qty);
      } else if (!nouns.length) sim.say(sim.text('takeWhat'));
      else if (!target) {
        if (!natural(sim, 'take', nouns, afoot)) sim.say(plantMissing(sim, nouns[0]) || makeMissing(sim, nouns[0]) || sim.text(forFuel(sim, nouns[0]) ? 'noWood' : 'notHere'));
      } else if (target.k === 'item') sim.say(plantMissing(sim, nouns[0]) || makeMissing(sim, nouns[0]) || sim.text(target.def.id === sim.content.cold?.fuel ? (treesHere(sim) ? 'haveWood' : 'noWood') : 'haveIt'));
      else if (target.k !== 'thing') {
        if (!personal(sim, 'take', nouns) && !byNature(sim, 'take', nouns, null, undefined, true)) sim.say(sim.text('takePerson'));
      }
      else if (!target.def.take) {
        if (!natural(sim, 'take', nouns, afoot)) sim.say(sim.text('cantTake'));
      }
      else if (needNear(target.def.x, target.def.y, target.def.reach ?? 30)) {
        const item = target.def.take;
        const want = target.def.pile ? (qty === 'all' ? target.def.pile : Math.min(qty, target.def.pile)) : 1;
        if (!sim.fits(item)) full(sim, item);
        else if (target.def.pile) {
          const got = sim.pickUp(item, want);
          sim.sound('take');
          sim.say(sim.text(got < want ? 'tookSome' : 'taken', sim.named(item, got)).replace('%n', sim.named(item, want - got)));
        } else {
          sim.give(item);
          sim.setThing(target.def.id, false);
          sim.sound('take');
          sim.say(target.def.takeSay ?? sim.text('taken', sim.content.items[item]?.name ?? ''));
          brewPicked(sim, item);
        }
      }
      return true;
    }
    case 'drop':
    case 'store': {
      // "Put the pelts in the chest" comes here as STORE; "drop pelts in chest" is the same.
      const store = storeHere(sim);
      const into = verb === 'store' || (nouns[1] !== undefined && sim.things().some((t) => t.nouns.includes(nouns[1])));
      const what = target?.k === 'item' ? target.def : null;
      const n = what ? Math.min(p.inv[what.id] ?? 0, qty === 'all' ? Infinity : qty) : 0;
      if (!nouns.length) sim.say(sim.text(qty === 'all' ? 'dropAll' : 'dropWhat'));
      else if (!what) sim.say(sim.text('notCarried'));
      else if (what.keep) sim.say(typeof what.keep === 'string' ? what.keep : sim.text('noDrop'));
      else if (into && !store) sim.say(sim.text('noStore'));
      else if (into && nouns[1] !== undefined && !store!.nouns.includes(nouns[1])) sim.say(sim.text('notAStore'));
      else if (!into || needNear(store!.x, store!.y, store!.reach ?? 30)) {
        // What is in hand or worn comes off first.
        if ((p.inv[what.id] ?? 0) - n < 1) {
          sim.takeOff(what.id);
        }
        sim.lose(what.id, n);
        if (into) {
          const kept = (sim.rs.stored ??= {});
          kept[what.id] = (kept[what.id] ?? 0) + n;
          sim.say(sim.text('stored', sim.named(what.id, n, true)).replace('%t', store!.nouns[0]));
        } else {
          // At the player's side, where it can be seen.
          sim.putDown(what.id, n, p.x + (p.dir === 'left' ? -14 : 14), p.y + 1);
          sim.say(sim.text('dropped', sim.named(what.id, n, true)));
        }
        sim.sound('take');
      }
      return true;
    }
    case 'weigh':
      if (!nouns.length || nouns[0] === 'pack') sim.say(sim.text('loadIs').replace('%l', String(sim.load())).replace('%m', String(sim.limit())));
      else if (target?.k === 'item') sim.say(weighText(sim, target.def.id));
      else if (target?.k === 'thing' && target.def.take) sim.say(sim.text('weighThere', sim.named(target.def.take, 1, true)).replace('%w', String(sim.weight(target.def.take))));
      else if (target?.k === 'thing' && target.def.store) sim.say(sim.text('weighStore'));
      else sim.say(target ? sim.text('weighWhat') : sim.text('notHere'));
      return true;
    case 'open':
      // A chest for keeping things in shows what is in it.
      if (target?.k === 'thing' && target.def.store) return sim.say(storeText(sim)), true;
      // Something with a door in it is opened by its door: whatever that takes is told, or it is gone in at.
      if (target?.k !== 'thing' || nouns.length !== 1) return false;
      if (nouns[0] !== 'door' && target.def.nouns.includes('door')) {
        const at = afoot ? reach(sim, sim.room.rules, 'open', ['door']) : null;
        if (at) return sim.approach(at, afoot!), true;
        if (fire(sim, sim.room.rules, 'open', ['door'])) return true;
      }
      return goIn(sim, nouns[0]);
    case 'talk':
    case 'ask': {
      // "the man", "someone": whoever is nearest.
      const anyone = nouns[0] === 'person';
      // Naming somebody who is elsewhere, as the one being addressed.
      const addressed = verb === 'talk' || (nouns.length > 1 && typedNow[1] !== 'about');
      const away = addressed && !target && Object.values(sim.content.chars).some((ch) => ch.nouns.includes(nouns[0]));
      if (verb === 'talk' && !target && nouns[0] && fallen(sim, nouns[0]) && byNature(sim, verb, nouns, null)) return true;
      const who = target?.k === 'char' ? target : anyone || !target || verb === 'ask' ? nearestChar(sim) : null;
      if (away) {
        // Somebody the line can only mean is said to be elsewhere, by name.
        const named = Object.values(sim.content.chars).filter((ch) => ch.nouns.includes(nouns[0]));
        sim.say(named.length === 1 && sim.content.text.personGone && !/^(the|an?) /i.test(named[0].name) ? sim.text('personGone', named[0].name) : sim.text('personAway'));
      }
      // Something at heel (a dog) has its say in the game's own rules.
      else if (target?.k === 'item' && target.def.follows) return false;
      else if (target && target.k !== 'char' && verb === 'talk') {
        if (target.k === 'thing' && subject(sim, nouns[0])?.laid && byNature(sim, 'talk', nouns, null)) return true;
        if (!(target.k === 'enemy' && !target.def.hail && (personal(sim, 'talk', nouns) || byNature(sim, 'talk', nouns, null)))) sim.say((target.k === 'enemy' && hailOf(sim, target.def)) || sim.text('talkThing'));
      }
      // Asking something that will not answer what it is asked: it answers as it would be spoken to.
      else if (!who && target?.k === 'enemy' && target.def.hail) enemyAnswers(sim, target.def, verb === 'ask' ? nouns.slice(1) : []);
      // Asking about something with nobody but one that would answer near enough to hear.
      else if (!who && verb === 'ask' && nouns.length && answerer(sim)) enemyAnswers(sim, answerer(sim)!, nouns);
      // Asking about something with nobody to ask: what the hero knows of it.
      else if (!who && verb === 'ask' && nouns.length) wonder(sim, nouns[nouns.length - 1]);
      else if (!who) sim.say(sim.text('talkNoOne'));
      else if (needNear(who.actor.x, who.actor.y, 48, sim.across(who.actor))) {
        const busy = verb === 'ask' ? sim.busy(who.def) : sim.asleep(who.def.id);
        if (busy) { sim.say(busy, who.def.name); return true; }
        // Whoever is spoken to is who answers, with others standing nearer or not.
        if (sim.talking !== who.def.id && sim.content.settle?.talk.manner[who.def.id]) sim.talking = who.def.id;
        // What they have heard since, or have to ask, comes before what they always say.
        if (verb === 'talk' && greeted(sim, who.def)) return sim.talked(who.def.id), true;
        const about = nouns.slice(target?.k === 'char' || anyone ? 1 : 0);
        // Asked about something that it is the hero who has seen, they are told of it.
        // (Unless it was meant for somebody who is not here, and is not for them to hear.)
        const meantFor = sim.parser.nounOf(/^\s*(?:please\s+)?tell\s+(?:old\s+|elder\s+)?(\S+)/i.exec(sim.typed)?.[1].toLowerCase() ?? '');
        const astray = !!meantFor && !who.def.nouns.includes(meantFor) && Object.values(sim.content.chars).some((c) => c.nouns.includes(meantFor));
        const own = /^\s*(?:please\s+)?ask\b/i.test(sim.typed) && about.length === 1 && isTheirs(sim, who.def, about[0]);
        if (verb === 'ask' && !sim.stated && !astray && !own && about.length && !about.some((n) => answers(sim, who.def, n)) && askedNews(sim, who.def, askedOf || (typedNow.includes('about') ? typedNow.slice(typedNow.lastIndexOf('about') + 1) : about).join(' '), who.actor)) return sim.talked(who.def.id), true;
        const topic = verb === 'ask' ? topicOf(sim, who.def, about) : undefined;
        const entry = topic ? who.def.topics?.[topic] : who.def.talk;
        // Asked about something nobody has a word for, they have nothing to say to it, and not what they say to being talked to.
        // (Told something that means nothing to them, they have heard it, unless there is something they were waiting to say.)
        const waiting = sim.stated === who.def.id && hasToSay(sim, who.def);
        const lost = verb === 'ask' && !topic && (!!askedOf || /\babout ./.test(typedNow.join(' ')) || (sim.stated === who.def.id && !waiting));
        if (verb === 'ask' && saysOfPlace(sim, who.def, entry)) return sim.talked(who.def.id), true;
        const said = entry && !lost ? speak(sim, entry, who.def.name) : false;
        // Something they have only just mentioned, or that anybody knows, gets an answer whether or not one was written for it.
        // (What is only said of the one who says it, or of whoever is told, is not a question about the weather.)
        if (!said && verb === 'ask' && !(sim.stated && OF_US.test(sim.typed)) && answerFor(sim, who.def, askedWord(sim, nouns, who.def.id in (sim.content.settle?.talk.manner ?? {})), askedPhrase())) return sim.talked(who.def.id), true;
        if (!said && !takenIn(sim, who.def) && !settledShrug(sim, who.def) && !(who.def.shrug && speak(sim, who.def.shrug, who.def.name))) sim.say(sim.text('shrug'), who.def.name);
        // Something new heard out of anybody is practice at getting it out of the next.
        if (said) practiseOnce(sim, `ask.${who.def.id}.${topic ?? 'talk'}`, 'speech', topic ? 3 : 5);
        if (said !== 'brief') sim.talked(who.def.id);
      }
      return true;
    }
    case 'inventory': {
      const pg = inventoryPage(sim);
      sim.page(pg.title, pg.lines);
      return true;
    }
    case 'journal': {
      const pg = journalPage(sim);
      sim.page(pg.title, pg.lines);
      return true;
    }
    case 'skills': {
      const pg = skillsPage(sim);
      sim.page(pg.title, pg.lines, pg.heads);
      look(sim, 'character');
      return true;
    }
    case 'use':
    case 'drink':
    case 'read':
    case 'eat': {
      if (!nouns.length) sim.say(sim.text('verbWhat', verb.replace(/^./, (c) => c.toUpperCase())));
      else if (!target) {
        // "Use the flint on the tree", with no flint.
        if (verb === 'use' && nouns.length === 2 && !subject(sim, nouns[0])) sim.say(sim.text('notCarried'));
        else if (!natural(sim, verb, nouns, afoot)) {
          // What is eaten, drunk or read out of the hand is not looked for in the snow.
          const kinds = Object.values(sim.content.items).filter((i) => i.nouns.includes(nouns[0]) && USE_VERBS[verb].includes(i.kind));
          sim.say(sim.text(verb !== 'use' && kinds.length ? 'notCarried' : 'notHere'));
        }
      }
      // Something carried, used on something here: "use the flint on the tree".
      else if (verb === 'use' && target.k === 'item' && nouns.length === 2 && !carriedItem(sim, nouns[1]) && natural(sim, verb, nouns, afoot)) return true;
      // Reading a stone, or drinking from a well, is the room's to answer, or the game's.
      else if (target.k !== 'item') return false;
      else if (!target.def.use || !USE_VERBS[verb].includes(target.def.kind)) sim.say(sim.text('cantUse'));
      // A draught that only mends is not poured into somebody with nothing to mend: kept, it is a life later.
      // (Warming as well as mending, it is drunk all the same by somebody the cold has got into.)
      else if (target.def.kind === 'potion' && target.def.consumed && p.hp >= p.maxHp && target.def.use.some((e) => 'heal' in e) && target.def.use.every((e) => 'heal' in e || 'say' in e || ('warm' in e && !coldStage(sim)))) sim.say(sim.text('notHurt'));
      else {
        const id = target.def.id;
        run(sim, target.def.use);
        if (target.def.consumed) sim.lose(id);
      }
      return true;
    }
    case 'equip': {
      if (!target || target.k !== 'item') {
        if (!natural(sim, 'equip', nouns, afoot) && !byNature(sim, 'equip', nouns, null, undefined, true)) sim.say(sim.text(nouns.length ? 'notCarried' : 'useWhat'));
      }
      else if (target.def.kind === 'weapon' || target.def.kind === 'bow') {
        if (p.weapon && p.weapon !== target.def.id) p.other = p.weapon;
        p.weapon = target.def.id;
        // In a fight it is said in passing, not in a box that stops everything.
        const said = `${sim.text('equipped', target.def.name)}${target.def.kind === 'bow' && !sim.state.flags['told.quiver'] ? `\n\n${sim.text('quiver')}` : ''}`;
        if (target.def.kind === 'bow') sim.state.flags['told.quiver'] = true;
        if (sim.rs.actors.some((a) => hostile(sim, a))) sim.note(said.replace('\n\n', ' '));
        else sim.say(said);
      } else if (target.def.kind === 'shield') {
        p.shield = target.def.id;
        sim.say(sim.text('equipped', target.def.name));
      } else if (['armor', 'trinket', 'wrap', 'gear'].includes(target.def.kind)) {
        const { def } = target;
        const off = sim.putOn(def.id);
        if (def.don) run(sim, def.don);
        else sim.say(sim.text(def.kind === 'armor' ? 'equipped' : def.kind === 'wrap' ? 'wrapped' : 'wearing', def.kind === 'armor' || def.kind === 'wrap' ? def.name : worn(def)));
        // One thing to each place: what had to come off for it is named, not left to be found out.
        if (off) sim.say(sim.text('cameOff', worn(sim.content.items[off])));
      } else if (target.def.kind === 'arrows') {
        const w = sim.content.make!.words;
        const bow = Object.keys(p.inv).some((id) => sim.content.items[id]?.kind === 'bow');
        if (bow) p.nock = target.def.id;
        sim.say((bow ? w.nock : w.nockNoBow).replace('%s', target.def.name));
      } else if (target.def.don) run(sim, target.def.don);
      else sim.say(sim.text('cantEquip'));
      return true;
    }
    case 'unequip':
      // Naming something worn takes off that one thing; otherwise the hands are emptied.
      if (target?.k === 'item' && sim.wearing().includes(target.def.id)) {
        sim.takeOff(target.def.id);
        sim.say(sim.text('tookOff', worn(target.def)));
      } else if (target?.k === 'item' && target.def.kind === 'arrows') {
        p.nock = null;
        sim.say(sim.content.make!.words.unnock.replace('%s', target.def.name));
      } else if (nouns.length && ![p.weapon, p.shield].some((id) => sim.content.items[id ?? '']?.nouns.includes(nouns[0]))) sim.say(sim.text('notOn'));
      else if (!p.weapon && !p.shield) sim.say(sim.text('handsEmpty'));
      else {
        p.weapon = p.shield = null;
        sim.say(sim.text('unequipped'));
      }
      return true;
    case 'swap': {
      // Blade for bow and back again, without having to name either.
      const carried = (id: string | null | undefined): id is string => !!id && (p.inv[id] ?? 0) > 0;
      const next = carried(p.other) ? p.other : Object.keys(p.inv).find((id) => id !== p.weapon && ['weapon', 'bow'].includes(sim.content.items[id]?.kind ?? ''));
      if (!next) sim.say(sim.text('noSwap'));
      else {
        p.other = p.weapon;
        p.weapon = next;
        const bow = sim.content.items[next].kind === 'bow' && !sim.state.flags['told.quiver'];
        if (bow) sim.state.flags['told.quiver'] = true;
        sim.note(`${sim.text('equipped', sim.content.items[next].name)}${bow ? ` ${sim.text('quiver')}` : ''}`);
      }
      return true;
    }
    case 'exits':
      sim.say(exitsText(sim));
      return true;
    case 'map':
      sim.showMap();
      return true;
    case 'quests':
      sim.page('Quests', goalsPage(sim), undefined, { of: 'quests', fresh: fresh(sim, 'quests') });
      look(sim, 'quests');
      return true;
    case 'feats':
      sim.page('Achievements', featsPage(sim), undefined, { of: 'feats', fresh: fresh(sim, 'feats') });
      look(sim, 'feats');
      return true;
    case 'deeds': {
      const done = (sim.content.deeds ?? []).filter((d) => !d.if || d.if.every((c) => test(sim, c))).map((d) => sim.fill(d.text));
      sim.page('Deeds', done.length ? done : [sim.text('noDeeds')]);
      return true;
    }
    case 'time': {
      const light = sim.daylight();
      const waning = sim.daylight() > 0 && light < 1 && ((sim.state.tick + DAY_LENGTH * 0.12) % DAY_LENGTH) / DAY_LENGTH < 0.8;
      sim.say([sim.text(light >= 1 ? 'timeDay' : light <= 0 ? 'timeNight' : waning ? 'timeDusk' : 'timeDawn'), skyTime(sim)].filter(Boolean).join(' '));
      return true;
    }
    case 'enter':
      if (DIRS[nouns[0]]) return goWay(sim, nouns[0]);
      return goIn(sim, nouns[0]);
    case 'approach': {
      if (DIRS[nouns[0]]) return goWay(sim, nouns[0]);
      if (nouns[0] && goIn(sim, nouns[0])) return true;
      // Going to somebody or something here is walking over to it.
      const t = nouns[0] ? find(sim, nouns[0]) : null;
      if (nouns[0] && !t) return absentee(sim, nouns) || (sim.say(sim.text('notHere')), true);
      // (What stands on the ground is walked to, however far off it can be seen from; the sky is not.)
      if (t?.k === 'thing' && ((t.def.reach ?? 30) < 200 || t.def.y > 90)) sim.walk(t.def.x, t.def.y + 4);
      else if (t?.k === 'char') sim.walk(t.actor.x + (sim.p.x < t.actor.x ? -16 : 16), t.actor.y);
      // (Nobody walks right up to something with teeth without meaning to.)
      else if (t?.k === 'enemy') sim.walk(t.actor.x + (sim.p.x < t.actor.x ? -34 : 34), t.actor.y);
      else return false;
      return true;
    }
    case 'leave':
      // "Leave the sword" is putting it down; "leave", or "leave the hut", is going out.
      if (nouns[0] && carriedItem(sim, nouns[0])) return builtin(sim, 'drop', nouns, afoot, qty);
      return goOut(sim);
    case 'think': {
      // A nudge: whatever the journal says is next.
      const open = Object.values(sim.content.quests)
        .map((q) => ({ q, stage: Number(sim.state.flags[questKey(q.id)] ?? 0) }))
        .filter(({ q, stage }) => stage > 0 && stage < q.done);
      const idle = (sim.content.hints ?? []).find((h) => !h.if || h.if.every((c) => test(sim, c)))?.text ?? sim.text('noHint');
      // Whoever has looked at what is in the way, and would sooner be told: what they might do about it, and that alone.
      const { look, lines } = musings(sim);
      if (lines.length) {
        release(sim, lines);
        return sim.say(`${sim.text('couldDo')} ${lines.map((l) => l.toUpperCase()).join(', ')}.`), true;
      }
      // And whatever is within arm's reach right now, as things that could be typed.
      const here: string[] = [];
      const who = nearestChar(sim);
      if (who && sim.within(who.actor.x, who.actor.y, 48)) here.push(`TALK TO ${who.def.nouns[0].toUpperCase()}`);
      for (const l of look) here.push(`LOOK AT THE ${l.word.toUpperCase()}`);
      if (!sim.isDark())
        for (const t of sim.things()) {
          if (!sim.within(t.x, t.y, t.reach ?? 30) || (t.reach ?? 30) > 100) continue;
          if (t.take) here.push(`TAKE ${t.nouns[0].toUpperCase()}`);
          for (const line of triesOn(sim, t).lines) here.push(line.toUpperCase());
        }
      const near = here.length ? `\n\n${sim.text('couldDo')} ${[...new Set(here)].slice(0, 4).join(', ')}.` : '';
      sim.say((open.length ? open.map(({ q, stage }) => `${q.name}: ${sim.fill(q.stages[stage])}`).join('\n\n') : idle) + near);
      return true;
    }
    case 'cast':
      cast(sim, nouns[0]);
      return true;
    case 'shoot': {
      const isBow = (id: string | null): boolean => !!id && sim.content.items[id]?.kind === 'bow';
      // Whoever says "shoot" with a bow on their back means that one: it is in the hand before the arrow is.
      const bow = isBow(p.weapon) ? p.weapon : Object.keys(p.inv).filter((id) => p.inv[id] > 0 && isBow(id)).sort((a, b) => (sim.content.items[b].power ?? 0) - (sim.content.items[a].power ?? 0))[0];
      if (!bow) return sim.say(sim.text('noBow')), true;
      // "Shoot the deer" is at a deer, whatever else is nearer; and with no deer here, at nothing.
      const named = (id: string): boolean => sim.content.enemies[id]?.nouns.includes(nouns[0]) ?? false;
      const at = sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && named(a.ref)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (!at && Object.keys(sim.content.enemies).some(named)) sim.say(sim.text('notHere'));
      else {
        if (p.weapon !== bow) {
          p.other = p.weapon ?? undefined;
          p.weapon = bow;
          sim.note(sim.text('equipped', sim.content.items[bow].name));
        }
        playerAttack(sim, at?.id);
      }
      return true;
    }
    case 'attack':
      // Typing it works too, though Ctrl is quicker.
      if (!sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead')) return false;
      // "Break the barrel", with nothing about but a hare: it is the barrel that is meant.
      if (nouns.length && target?.k !== 'enemy' && !sim.rs.actors.some((a) => hostile(sim, a) && !keeping(sim, a) && sim.within(a.x, a.y, 50))) return false;
      // A blow struck at something that far off is only air.
      if (target?.k === 'enemy' && nouns.length && !sim.within(target.actor.x, target.actor.y, 80) && sim.content.items[sim.p.weapon ?? '']?.kind !== 'bow') return sim.say(sim.text('notClose')), true;
      playerAttack(sim);
      return true;
    default:
      return false;
  }
}

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** Words that mean every one of a thing. */
const ALL = ['all', 'every', 'everything', 'both'];
/** Verbs that can be told how many. */
const COUNTED = ['take', 'drop', 'store', 'use'];

/** Verbs that can carry a runeword: "say veth". */
const SPEAKING = ['say', 'shout', 'talk', 'cast', 'sing'];

/** Debug commands, available only in dev builds. They start with a slash. */
function devCommand(sim: Sim, line: string): boolean {
  const [cmd, a, b] = line.trim().split(/\s+/);
  if (!cmd.startsWith('/')) return false;
  if (cmd === '/tp' && roomOf(sim.content, a)) {
    const sc = sim.scene(a);
    sim.enterRoom(a, 160, Math.round((sc.walkTop + 168) / 2));
    return true;
  }
  if (cmd === '/give' && sim.content.items[a]) {
    sim.give(a, Number(b) || 1);
    sim.say(`[dev] ${a}`);
    return true;
  }
  if (cmd === '/gold') {
    sim.p.gold = Number(a) || 0;
    return true;
  }
  if (cmd === '/set' && a) {
    sim.state.flags[a] = b === undefined ? true : isNaN(Number(b)) ? b : Number(b);
    sim.say(`[dev] ${a} = ${sim.state.flags[a]}`);
    return true;
  }
  if (cmd === '/teach' && a) {
    sim.teach(a);
    return true;
  }
  if (cmd === '/pos') {
    sim.say(`[dev] ${sim.state.room} ${sim.p.x},${sim.p.y}`);
    return true;
  }
  return false;
}

/** The words of the line being carried out, as typed: what LOOK falls back on to find what was meant. */
let typedNow: string[] = [];

/** How whoever is here looks, which is all that is known of what they carry and wear ("the key round his neck"). */
const onPeople = (sim: Sim): string[] =>
  sim.rs.actors.filter((a) => a.act !== 'dead').flatMap((a) => (a.kind === 'npc' ? sim.content.chars[a.ref] : sim.content.enemies[a.ref]) ?? []).map((d) => sim.lookOf(d));

/**
 * What the player can see here, in words: the place, whatever is about in it, and each thing in it,
 * a sentence at a time, each with the text it is from. Anything these name can be looked at, if only
 * as these say it.
 */
function seenHere(sim: Sim): { s: string; of: string }[] {
  if (sim.isDark()) return [];
  const texts = [sim.lookOf(sim.room), ...whatIsAbout(sim), ...sim.things().map((t) => sim.lookOf(t)), ...onPeople(sim), landAbout(sim), wildAbout(sim), ...sim.heard];
  return texts.flatMap((of) => sim.wouldTell(of).split(/(?<=[.!?]["”]?)\s+/).map((s) => ({ s: s.trim(), of }))).filter(({ s }) => s);
}

/**
 * A line naming something the place's words mention but nothing here answers to ("look at the
 * marks", "look at the dead tree"): the sentence that names it, which is all the hero knows of it.
 * The last word typed that is not a verb or a little word must be in it, as typed or as the parser
 * reads it; of several such sentences, the one naming most of what was typed.
 */
function described(sim: Sim, words = typedNow): string | null {
  // The verb the line begins with is not what is being looked for: "look at the fire" is about a fire.
  const lead = [3, 2, 1].find((n) => words.length > n && sim.parser.verbOf(words.slice(0, n).join(' '))) ?? 0;
  const verbish = new Set(['at', 'in', 'inside', 'around', 'under', 'behind', 'on', 'into', 'closer', 'again']);
  const content = words.slice(lead).filter((w) => !verbish.has(w) && !IGNORED(sim, w) && w.length > 1);
  if (!content.length) return null;
  const stem = (w: string): string => w.replace(/(ies)$/, 'y').replace(/(ches|shes|sses|xes)$/, (m) => m.slice(0, -2)).replace(/s$/, '');
  const has = (sentence: string, w: string): boolean => {
    const low = sentence.toLowerCase();
    if (new RegExp(`\\b${stem(w).replace(/[^a-z']/g, '')}(s|es|ies|ed)?\\b`).test(low.replace(/\byour \w+/g, 'your'))) return true;
    // The same thing by another of its names: "flag" for a rag on a stick, "pines" for a tree.
    const canon = sim.parser.nounsIn(w)[0];
    return !!canon && sim.parser.nounsIn(low.replace(/\byour \w+/g, 'your')).includes(canon);
  };
  const head = content[content.length - 1];
  let best: { s: string; of: string } | null = null;
  let score = 0;
  for (const one of seenHere(sim)) {
    if (!has(one.s, head)) continue;
    const n = content.filter((w) => has(one.s, w)).length;
    if (n > score) [best, score] = [one, n];
  }
  // Now it is told here, and so nowhere else (see engine/glimpse.ts).
  if (best) sim.told(best.of);
  return best?.s ?? null;
}
const IGNORED = (sim: Sim, w: string): boolean => sim.parser.ignored(w);

/** "The boots are", "the rock is". */
/** Is this a name, by how the words of the place have it: among names that are cut here, or never without its capital? */
function aName(sim: Sim, word: string): boolean {
  const w = word.toLowerCase().replace(/[^a-z']/g, '');
  if (w.length < 3) return false;
  const cap = w[0].toUpperCase() + w.slice(1);
  const texts = [...new Set(seenHere(sim).map(({ of }) => sim.wouldTell(of)))];
  if (texts.some((t) => /\bnames?\b/i.test(t) && new RegExp(`\\b${w.toUpperCase()}\\b`).test(t))) return true;
  return texts.some((t) => new RegExp(`[a-z,;] ${cap}\\b`).test(t)) && !texts.some((t) => new RegExp(`\\b${w}\\b`).test(t));
}

/** One of those everybody knew, where they are in the ground. */
const inGround = (sim: Sim, noun: string): boolean => !!sim.content.around?.facts.some((x) => x.lies === sim.state.room && x.words.split(' ').includes(noun) && all(sim, x.if));

/** Is this one of the dead who lie here, by name or for what they are? */
function laidHere(sim: Sim, word: string): boolean {
  const g = sim.content.grave?.laid;
  if (!g || sim.isDark()) return false;
  const last = word.toLowerCase().split(' ').pop()!;
  if (inGround(sim, sim.parser.nounOf(last) ?? last)) return true;
  if (!g.words.test(last) && !aName(sim, last)) return false;
  return g.said.test(sim.wouldTell(sim.lookOf(sim.room))) || sim.things().some((t) => g.said.test(sim.wouldTell(sim.lookOf(t))));
}

/**
 * The last word on something the place only speaks of. Somebody's name is never scenery; and where
 * nobody jokes, nothing else is called that either.
 */
function onlySpoken(sim: Sim, word: string): void {
  if (aName(sim, word)) return sim.say(sim.text('onlyName', word[0].toUpperCase() + word.slice(1)));
  sim.say(sim.content.grave?.when.some((c) => all(sim, c)) ? sim.text('sceneryGrave', word) : sim.text('scenery', isAre(word)));
}

/** Something carried, left for the dead: by whoever lies here, or on a cairn or a grave. */
function leftFor(sim: Sim, verb: string, nouns: string[], spoken?: Subject): boolean {
  if (!['use', 'give', 'drop', 'leave'].includes(verb) || nouns.length + (spoken ? 1 : 0) !== 2) return false;
  // ("Give the dead some bread" is "give some bread to the dead".)
  const at = Math.max(0, nouns.findIndex((n) => carriedItem(sim, n)));
  const what = carriedItem(sim, nouns[at]);
  const whom = spoken ?? subject(sim, nouns[1 - at]);
  if (!whom || !['laid', 'under', 'cairn', 'mound', 'dead'].includes(kindOf(sim, whom))) return false;
  if (what?.k !== 'item') return !!whom.laid && matter(sim, 'give', whom);
  // What has a use there is used ("use the torch on the barrow"), and what cannot be spared is kept.
  if (what.def.keep || (verb === 'use' && !/^\s*(?:leave|put|lay|set|place|hang)\b/i.test(typedNow.join(' ')))) return false;
  if ((sim.p.inv[what.def.id] ?? 0) <= 1) sim.takeOff(what.def.id);
  sim.lose(what.def.id, 1);
  sim.putDown(what.def.id, 1, sim.p.x + (sim.p.dir === 'left' ? -14 : 14), sim.p.y + 1);
  sim.say(sim.text(kindOf(sim, whom) === 'laid' ? 'leftForThem' : 'leftThere', sim.named(what.def.id, 1, true)));
  sim.sound('take');
  return true;
}

const isAre = (word: string): string => (/[^s]s$/.test(word) || /(ies|es)$/.test(word) ? `${word} are` : `${word} is`);

/** Does what the player can see or read here use this word? Then it is scenery, not nonsense. */
function mentioned(sim: Sim, word: string): boolean {
  if (word.length < 3 || sim.isDark()) return false;
  const stem = word.replace(/(es|s)$/, '');
  const texts = [sim.room.name, ...seenHere(sim).map(({ s }) => s)].join(' ').toLowerCase();
  return new RegExp(`\\b${stem}(s|es)?\\b`).test(texts);
}

/** Is the line a look of some kind, or a bare word? */
/**
 * What LOOK says of whatever is about, after the place itself: so that nothing in the picture that
 * can bite is left out of the words, whether it is going about its business, keeping its own ground,
 * or already coming. Several of a kind doing the same are told together.
 */
/** Lines about the weather: asked of whoever is near, or read off the sky; and a storm sat out. */
function skyLine(sim: Sim, line: string): string {
  if (!sim.content.weather) return line;
  if (/^\s*(?:wait|sit|hole up|hunker down|shelter|stay put|rest)\b.*\b(?:storm|blizzard|weather|gale|snow)\b.*(?:pass|over|out|stop|end|blow\w*|drop)?\s*[.!]*\s*$/i.test(line) && !/\b(?:fire|hour|dawn|morning|night)\b/i.test(line)) return 'wait storm';
  const asked =
    /^\s*(?:(?:what|how)(?:'s|s| is)\s+the\s+(?:weather|sky)(?:\s+(?:doing|like|going to do|going to be|up to|saying))?|(?:will|is|does)\s+it\s+(?:going\s+to\s+|look like\s+(?:it'll\s+)?)?(?:snow|storm|blow|clear|freeze|fog|stay\s+\w+|get\s+\w+)\b.*|(?:is|are)\s+(?:a|any|there\s+(?:a|any))\s+(?:storm|blizzard|snow|bad weather|weather)\s+coming.*|(?:read|watch|study|check)\s+the\s+(?:sky|weather|clouds|signs|wind)|what(?:'s| is)\s+coming|what\s+weather\s+is\s+coming|weather|forecast)\s*[?.!]*\s*$/i;
  // A question put about the weather itself: "will the storm end soon?", "when will it stop snowing?"
  const about =
    /^\s*(?:(?:will|is|has|does|did|won't)\s+(?:the|this)\s+(?:storm|blizzard|snow|wind|fog|weather|sky|gale|cloud)\b|(?:when|how long)\b.*\b(?:storm|blizzard|snow\w*|wind|fog|weather|blow\w*)\b).*\?*\s*$/i;
  if (!asked.test(line) && !about.test(line)) return line;
  const who = nearestChar(sim);
  if (who && sim.within(who.actor.x, who.actor.y, 90)) return `ask ${who.def.nouns[0]} about forecast`;
  return 'look sky';
}

/** The place as it looks just now: what stands far off on the skyline is lost in a fog or a storm. */
function placeLook(sim: Sim): string {
  let look = sim.lookOf(sim.room);
  if (sim.room.afar && skylineLost(sim)) look = look.replace(sim.room.afar, '');
  // Prints the new snow has filled are not there to be told of.
  if (sim.room.printsSeen && filled(sim)) look = look.replace(sim.room.printsSeen, '');
  const far = countryOf(sim);
  return `${far?.retell(sim, look) ?? look} ${far?.look(sim) ?? ''} ${roadSays(sim)}`.replace(/ {2,}/g, ' ').trim();
}

/** Are there ravens about here, to be seen flying low? */
function ravensHere(sim: Sim): boolean {
  const r = sim.content.wildlife?.ravens.kind;
  return !!r && sim.rs.actors.some((a) => a.ref === r && a.act !== 'dead' && !a.ai.gone);
}

function whatIsAbout(sim: Sim): string[] {
  const groups = new Map<string, { def: EnemyDef; n: number; how: 'about' | 'keeps' | 'coming'; keeps?: [string, string]; kinds: Map<string, number> }>();
  for (const a of sim.rs.actors) {
    const def = sim.content.enemies[a.ref];
    if (!def || a.kind !== 'enemy' || a.act === 'dead' || coming(a) || a.ai.gone) continue;
    // Lost in the fog or the snow is not to be seen.
    if (!seenFrom(sim, a.x, a.y)) continue;
    // Gone up out of sight is not about.
    if ((a.ai.alt ?? 0) >= 70) continue;
    // Whoever has had enough is told of as they are now.
    const done = a.ai.yield > 0 ? 'yields' : a.ai.bolt > 0 ? 'bolts' : a.ai.cow > 0 ? 'cowed' : '';
    if (done) {
      const text = sim.content.fight!.words.look[done].replace('%a', foes(def.name, 1).replace(/^An? /, 'The '));
      groups.set(`${a.id}:${done}`, { def, n: 1, how: 'about', keeps: [text, text], kinds: new Map([[def.name, 1]]) });
      continue;
    }
    const how = keeping(sim, a) ? 'keeps' : a.ai.seen && def.ai !== 'prey' ? 'coming' : 'about';
    const sp = (sim.room.spawns ?? []).find((x) => x.id === a.id);
    // An animal living its own life is told of at whatever it is doing.
    const keeps = how === 'keeps' ? (def.rests && atPeace(sim, a) ? def.rests : greatHands.unaware?.(sim, a) ?? sp?.keeps) : how === 'about' ? doingWords(def, a, sim.state.room) ?? sp?.about : undefined;
    // Those keeping ground together, in words of their own, are told of together, whatever their
    // kinds; and so are any two of whom the same words would be said (a reaver and the bigger
    // reaver who speaks for him), so that nothing is said twice over.
    const own = keeps ?? (how === 'keeps' ? def.keeps : how === 'about' ? sim.toldHere(def).about : undefined);
    const key = own ? `${how}:${own[0]}` : `${def.name}:${how}`;
    const g = groups.get(key) ?? groups.set(key, { def, n: 0, how, keeps, kinds: new Map() }).get(key)!;
    g.n++;
    g.kinds.set(def.name, (g.kinds.get(def.name) ?? 0) + 1);
  }
  return [...groups.values()].map(({ def, n, how, keeps, kinds }) => {
    const names = [...kinds].map(([name, k]) => foes(name, k));
    const many = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)!.replace(/^./, (c) => c.toLowerCase())}`.replace(/, ./g, (c) => c.toLowerCase()) : names[0];
    const own = keeps ?? (how === 'keeps' ? def.keeps : how === 'about' ? sim.toldHere(def).about : undefined);
    if (own) return n > 1 ? own[1].replace('%s', many) : own[0].replace('%s', many);
    const key = how === 'keeps' ? (n > 1 ? 'foesKeep' : 'foeKeeps') : how === 'coming' ? (n > 1 ? 'foesComing' : 'foeComing') : n > 1 ? 'foesAbout' : 'foeAbout';
    return sim.text(key, many);
  });
}

function looking(sim: Sim, line: string): boolean {
  const words = line.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(' ').filter(Boolean);
  const verb = sim.parser.verbOf(words.slice(0, 2).join(' ')) ?? sim.parser.verbOf(words[0] ?? '');
  return verb === 'look' || !verb;
}

/** A place's name as it might be typed: "the giant's table" and "Giants Table" are the same. */
const plain = (s: string): string =>
  s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z]+/g, ' ').trim().replace(/^the /, '');

/**
 * "Where is the tarn?", "go to the Giant's Table": a place the player knows of, somewhere other
 * than where they stand, is answered with the way to it, and the way through any wall between.
 * Anything named here (a door, a thing, a person) is left to the rest of the game.
 */
/**
 * A name given in the player's own words: "my name is Ada", "call me Ada", "write Ada in the book".
 * It is kept (flag `said.name`) and told to whatever here answers to "named"; if nothing does, the
 * line goes on to be read as any other.
 */
function nameGiven(sim: Sim, line: string, asked = false): boolean {
  const l = line.trim().replace(/^(?:say|tell\s+(?:the\s+)?[a-z]+)\s+(?:that\s+)?(?=(?:my name(?:'s|\s+is)|(?:to )?call me|i am called|i'm called)\s)/i, '').replace(/^to (?=call me)/i, '');
  const m =
    l.match(/^(?:my name(?:'s|\s+is)|call me|i am called|i'm called|they call me|you can call me)\s+(.+)$/i) ??
    l.match(/^(?:write|scrawl|sign)\s+(?:down\s+)?(?:my name\s+(?:as\s+|is\s+)?|the name\s+)?(.+?)(?:\s+(?:in|into|on)\s+(?:the\s+)?(?:book|register|ledger|page))?$/i);
  if (!m) return false;
  const words = m[1].replace(/[^A-Za-z' -]/g, ' ').trim().split(/\s+/).filter(Boolean);
  // "write in the book", "write my name", "sign here": not a name.
  if (!words.length || words.length > 3 || /^(?:in|on|into|the|a|an|my|it|here|there|name|down|book|register|me|nothing)$/i.test(words[0])) return false;
  const name = words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  if (name.length > 24) return false;
  sim.state.flags['said.name'] = name;
  sim.state.flags['said.how'] = /^(?:write|scrawl|sign)\b/i.test(l) ? 'written' : 'said';
  if (fire(sim, sim.room.rules, 'named', []) || fire(sim, sim.content.rules, 'named', [])) return true;
  // Said where nobody is asking for it: it is still said.
  if (asked || sim.state.flags['said.how'] !== 'said') return false;
  sim.say(`"${name}." You say it aloud, to see how it sounds. Nobody here asked.`);
  return true;
}

 /**
 * "Call it Wolfhold", "name the hut Kettlebottom": a name for a place, given where the place has
 * something to say to it (the player's own hut, say). Otherwise left to be read as anything else.
 */
function placeNamed(sim: Sim, line: string): boolean {
  const m = /^\s*(?:call|name)\s+(?:it|this|this place|the place|the hut|this hut|my hut|my home|home|the house|this house|my house)\s+(?:as\s+)?["']?([A-Za-z' -]+?)["']?\s*[.!]*$/i.exec(line);
  if (!m) return false;
  const words = m[1].trim().split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 4) return false;
  const name = words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  if (name.length > 24) return false;
  const flags = sim.state.flags;
  const was = [flags['said.name'], flags['said.how']] as const;
  flags['said.name'] = name;
  flags['said.how'] = 'called';
  if (fire(sim, sim.room.rules, 'named', [])) return true;
  if (was[0] === undefined) delete flags['said.name'];
  else flags['said.name'] = was[0];
  if (was[1] === undefined) delete flags['said.how'];
  else flags['said.how'] = was[1];
  return false;
}

function placeAsked(sim: Sim, line: string): boolean {
  // "Go home": to the player's own hut, once they have one.
  if (houses(sim.state.flags).length && /^\s*(?:go|walk|head|return|travel)\s+(?:back\s+)?home\s*[.!]*\s*$/i.test(line)) line = 'go to my hut';
  const m = /^\s*(?:where(?:'s|s| is| are| does| lies| lie)?|which way(?: is| to)?|what way(?: is| to)?|the way to|way to|go to|walk to|head to|head for|travel to|find|how do i get to|how to get to|take me to|lead me to|show me)\s+(.+?)\s*[?.!]*\s*$/i.exec(line);
  const f = sim.content.frontier;
  if (!m || !f) return false;
  const asked = plain(m[1]).replace(/ (lie|lies|from here)$/, '');
  if (!asked) return false;
  const c = sim.content;
  const flags = sim.state.flags;
  const goals = new Set(Object.entries(flags).flatMap(([k, v]) => ((k === 'goal' || k.startsWith('goal.')) && typeof v === 'string' ? [v] : [])));
  // What can be seen from here on the skyline is set out for, a picture at a time, whether or not it has a name yet.
  if (/^\s*(?:go|walk|head)\b/i.test(line)) {
    const it = sim.parser.parse(`look ${m[1]}`);
    const seen = it.ok && it.nouns[0] ? find(sim, it.nouns[0]) : null;
    if (seen?.k === 'thing' && seen.def.sight) return setOut(sim, seen.def.sight, asked);
    // Set out for, and gone behind a hill since: it is still where it was.
    if (!seen && flags['bound.for'] === asked && typeof flags.bound === 'string' && flags.bound !== sim.state.room) return setOut(sim, flags.bound, asked);
  }
  // Known: every place in the valley and the rooms within them, the old watchtower, anywhere
  // been, anywhere sent, and anywhere the journal names.
  const journal = ` ${plain(Object.values(c.quests).map((q) => q.stages[Number(flags[questKey(q.id)] ?? 0)] ?? '').join(' '))} `;
  const known = (id: string): boolean => {
    const at = cellOf(c, id);
    return !!at && (sim.state.rooms[id] !== undefined || goals.has(id) || !!flags[`told.${id}`] || (!parseWild(id) && !!c.rooms[id] && journal.includes(` ${plain(c.rooms[id].name)} `)) || (Math.max(Math.abs(at[0]), Math.abs(at[1])) <= (f.valley?.reach ?? 0) + 2 && !!(f.grid[id] || !parseWild(id))));
  };
  const places: [string, string[]][] = [];
  for (const [id, def] of Object.entries(c.rooms)) {
    const called = f.valley?.called[id];
    const words = plain(def.name).split(' ');
    places.push([id, [plain(def.name), id, ...(called ? [plain(called)] : []), ...(f.grid[id] && !['snow', 'stops'].includes(words[words.length - 1]) ? [words[words.length - 1]] : [])]]);
  }
  // The player's own hut, by whatever it is called.
  const own = holds(flags);
  // (One with a name of its own is that one, and "home" is the first there was.)
  for (const [k, home] of own.entries()) places.push([home, [plain(String(houseFlag(flags, home, 'name') ?? '')), ...(k ? [] : ['home', 'my home', 'my hut', 'hut', 'the hut', 'your hut', plain(c.frontier?.home?.name ?? '')])].filter(Boolean)]);
  // And anywhere the game has named in telling the way somewhere else.
  const told = Object.keys(flags).flatMap((k) => (k.startsWith('told.') && flags[k] ? [k.slice(5)] : []));
  for (const id of new Set([...Object.keys(sim.state.rooms), ...goals, ...told])) if (parseWild(id)) places.push([id, [plain(roomOf(c, id)?.name ?? '')]]);
  // What is under the ground is gone to by going to where its door is.
  for (const id of Object.keys(sim.state.rooms)) {
    const under = /^vault_(-?\d+)_(-?\d+)_\d+$/.exec(id);
    if (under) places.push([wildId(Number(under[1]), Number(under[2])), [plain(roomOf(c, id)?.name ?? '')]]);
  }
  const hit = places.find(([id, names]) => names.includes(asked) && known(id));
  if (!hit) return false;
  // Something of that name here is what is meant, unless the place was asked for by its whole
  // name: "the tree" is the one in front of you, "the Hanging Tree" is not.
  const here = sim.parser.parse(`look ${m[1]}`);
  if (here.ok && here.nouns[0] && find(sim, here.nouns[0]) && asked !== plain(roomOf(c, hit[0])?.name ?? '') && !(asked === hit[0] && here.nouns[0] !== asked)) return false;
  const [id] = hit;
  const from = cellOf(c, sim.state.room);
  const to = cellOf(c, id);
  if (!from || !to || id === sim.state.room) return false;
  // The player's own hut goes by the name they gave it.
  const def = own.includes(id) ? { ...roomOf(c, id)!, name: houseName(c, flags, id) || roomOf(c, id)!.name } : roomOf(c, id)!;
  const outer = f.grid[id] || parseWild(id) ? null : (Object.entries(f.grid).find(([, at]) => at[0] === to[0] && at[1] === to[1])?.[0] ?? wildId(to[0], to[1]));
  if (from[0] === to[0] && from[1] === to[1]) {
    // Close by: going there is the rest of the game's to do (out of a door, and over to another);
    // asking where it is gets told. From indoors, going somewhere else close by starts with the
    // way out.
    if (!/^\s*(where|which|what)/i.test(line)) return sim.room.scene.kind === 'indoor' && goOut(sim);
    sim.say(outer ? sim.text('placeBy', def.name).replace('%o', roomOf(c, outer)?.name ?? outer) : sim.text('placeOut', def.name));
    return true;
  }
  // Asked to go to a place with a name of its own, already been to, with the way open: the player
  // walks there, by the way they know, and the hours go by in a sentence.
  if (/^\s*(go|walk|head|travel|take me|lead me)\b/i.test(line) && !journeyBar(sim, id)) return journey(sim, id), true;
  const way = wayTo(to[0] - from[0], to[1] - from[1]);
  let said = outer ? sim.text('placeIn', def.name).replace('%o', roomOf(c, outer)?.name ?? outer).replace('%w', way) : sim.text('placeWay', def.name).replace('%w', way);
  const pass = passBetween(c, from, to) ?? passBetween(c, to, from);
  if (pass && !(pass[0] === from[0] && pass[1] === from[1])) {
    said += ' ' + sim.text('placeThrough', nameAt(c, pass[0], pass[1])).replace('%w', wayTo(pass[0] - from[0], pass[1] - from[1]));
    flags[`told.${wildId(pass[0], pass[1])}`] = true;
  }
  sim.say(said);
  return true;
}

const QUESTION = /^\s*(?:who|whom|whose|what|why|where|how|when|which)\b(?:'s|'re)?/i;

/**
 * A question put to nobody in particular: "who are the reavers?", "what do the dead want?". It is
 * asked of whoever is near enough to hear it, about the first thing it names that they have
 * something to say about; with nobody near, the hero answers it from what they have seen and been
 * told. A question the game already understands ("what time is it", "where am I") is left to it.
 */
function questionAsked(sim: Sim, line: string, afoot: boolean): boolean {
  if (!QUESTION.test(line) && !/\?\s*$/.test(line)) return false;
  const plainly = sim.parser.parse(line);
  const nouns = sim.parser.nounsIn(line.replace(QUESTION, ' '));
  const who = nearestChar(sim);
  const near = who && sim.within(who.actor.x, who.actor.y, 90) ? who : null;
  // "Why do the dead walk north?" is a question about the dead, though "walk north" is a command.
  const wondered = QUESTION.test(line) && nouns.some((n) => sim.content.wonder?.[n]);
  if (plainly.ok && plainly.verb !== 'exits' && plainly.verb !== 'ask' && (plainly.verb === 'look' || !wondered)) return false;
  // "Which way is home" is the way there; "where are the reavers" is a question about reavers.
  if (plainly.ok && plainly.verb === 'exits' && !nouns.some((n) => sim.content.wonder?.[n] || near?.def.topics?.[n])) return false;
  if (!nouns.length) {
    // "Who are you?", "what's this?": to somebody near, a word with them. "What does it want?",
    // with nobody near: the creature in view, if there is one, and otherwise the place.
    if (near) command(sim, `talk to ${near.def.nouns[0]}`, afoot);
    else {
      const it = sim.rs.actors.find((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]);
      const def = it && sim.content.enemies[it.ref];
      const noun = def?.nouns?.[0];
      // One that would answer, near enough to hear, is asked; anything else is wondered about.
      if (it && def?.hail && !def.undead && sim.within(it.x, it.y, 120)) command(sim, `talk to ${noun}`, afoot);
      else if (noun && sim.content.wonder?.[noun]) wonder(sim, noun);
      else command(sim, noun ? `look at ${noun}` : 'look', afoot);
    }
    return true;
  }
  const about = nouns.filter((n) => !near?.def.nouns.includes(n));
  const named = Object.values(sim.content.chars).find((ch) => nouns[0] !== about[0] && ch.nouns.includes(nouns[0]));
  if (near) {
    const topic = about.find((n) => near.def.topics?.[n]) ?? about[0] ?? 'name';
    command(sim, `ask ${near.def.nouns[0]} about ${topic}`, afoot);
    return true;
  }
  // "What is that rune?": something in view is looked at.
  if (about[0] && !sim.content.wonder?.[about[0]] && find(sim, about[0])) {
    command(sim, `look at ${about[0]}`, afoot);
    return true;
  }
  // Somebody named who is not here: what the hero knows of them, or that they would have to be asked.
  wonder(sim, about.find((n) => sim.content.wonder?.[n]) ?? (named ? named.nouns[0] : about[0] ?? nouns[0]));
  return true;
}

/** Whether somebody has something of their own to say about a thing, as things stand. */
/** Something that is not one of the people, but will talk: what it says to what it is asked. */
function enemyAnswers(sim: Sim, def: EnemyDef, nouns: string[]): void {
  const down = givenUp(sim, def);
  if (down) return sim.say(down);
  const asked = nouns.filter((n) => !def.nouns.includes(n));
  const topic = asked.find((n) => { const t = def.topics?.[n]; return !!t && (typeof t === 'string' || t.some((b) => all(sim, b.if))); });
  if (!(topic && speak(sim, def.topics![topic], def.name))) sim.say(hailOf(sim, def));
}

/** What one of the folk of the road says to being spoken to, as things stand. */
function hailOf(sim: Sim, def: EnemyDef): string {
  // One that has thrown down what it was holding has no more threats in it.
  const down = givenUp(sim, def);
  if (down) return down;
  const h = def.hail ?? '';
  if (typeof h === 'string' && def.hailMore) {
    const key = `hailed.${def.id}`;
    const n = Number(sim.state.flags[key] ?? 0);
    sim.state.flags[key] = n + 1;
    return n ? def.hailMore[(n - 1) % def.hailMore.length] : h;
  }
  return typeof h === 'string' ? h : h.find((b) => !b.if || all(sim, b.if))?.say ?? '';
}

/** The nearest living thing near enough to hear that would answer questions, if there is one. */
function answerer(sim: Sim): EnemyDef | undefined {
  const it = sim.rs.actors.find((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.topics && sim.within(a.x, a.y, 200));
  return it && sim.content.enemies[it.ref];
}

function answers(sim: Sim, def: CharDef, noun: string): boolean {
  const t = def.topics?.[noun];
  return (!!t && (typeof t === 'string' || t.some((b) => all(sim, b.if)))) || !!settlerSays(sim, def.id, noun);
}

/** The word something was asked about by, as it was typed; or the noun it came to, where it was not typed. */
function askedWord(sim: Sim, nouns: string[], settler: boolean): string {
  // "Why" is about the cold, to anybody but those who are looking for a roof, or have one.
  if (settler && typedNow.includes('why') && nouns[nouns.length - 1] === sim.parser.nounOf('why')) return 'why';
  if (nouns.includes('settling')) return 'settling';
  if (askedOf && nouns.length < 2) return askedOf.split(' ').pop()!;
  const at = typedNow.lastIndexOf('about');
  const typed = at < 0 ? '' : typedNow[typedNow.length - 1];
  return (at < typedNow.length - 1 && typed) || nouns[nouns.length - 1] || '';
}
/** People out in the country have ways of not knowing. */
function settledShrug(sim: Sim, def: CharDef): boolean {
  const says = settlerShrugs(sim, def.id, null);
  if (says) sim.say(says, def.name);
  return !!says;
}

/** "Ask Sigga about the zigzags": something the game has no word for, which somebody here has just said, or that anybody would know. */
function mentionAsked(sim: Sim, line: string): boolean {
  const m = ASKING.exec(line.toLowerCase().trim().replace(/[?.!]+$/, ''));
  if (!m) return false;
  const word = m[2].split(/\s+/).pop()!.replace(/[^a-z'-]/g, '');
  if (!word || sim.parser.nounOf(word)) return false;
  const by = m[1] ? sim.parser.nounsIn(m[1]).map((n) => find(sim, n)).find((t) => t?.k === 'char') : nearestChar(sim);
  if (!by || ('k' in by && by.k !== 'char') || !sim.within(by.actor.x, by.actor.y, 60) || !answerFor(sim, by.def as CharDef, word)) return false;
  sim.talked(by.def.id);
  return true;
}

/**
 * Which of the things a question names somebody is being asked about: the first they have
 * something to say about ("Odd's girl" is the girl, to somebody who knows her and not the
 * smith). Asked about themselves, it is their name.
 */
function topicOf(sim: Sim, def: CharDef, nouns: string[]): string | undefined {
  // "The woman", said to a woman, is never herself; nor is it any one of the others.
  const anybody = (n: string): boolean => Object.values(sim.content.chars).filter((ch) => ch.nouns.includes(n)).length > 1;
  let asked = nouns.map((n) => (def.nouns.includes(n) && !anybody(n) && !answers(sim, def, n) ? 'name' : n));
  // "The names on the door" are the door's, and not theirs.
  if (nouns.length > 1 && asked[0] === 'name' && nouns[0] === 'name' && asked.slice(1).some((n) => n !== 'name' && answers(sim, def, n))) asked = [...asked.slice(1), 'name'];
  // Somebody asked about by another of their names ("Ash", for the dog): whatever they would say of them.
  const also = asked.filter((n) => !anybody(n)).flatMap((n) => Object.values(sim.content.chars).find((ch) => ch.id !== def.id && ch.nouns.includes(n))?.nouns ?? []);
  const near = asked.flatMap((n) => sim.content.related?.[n] ?? []);
  return [...asked, ...also, ...near].find((n) => answers(sim, def, n)) ?? asked[0];
}

/** What a line the parser could not take word by word asked about, whole (see toldAbout). */
let askedOf = '';
/** All of what a question was about, as it was put. */
const askedPhrase = (): string => askedOf || plain(typedNow.slice(typedNow.lastIndexOf('about') + 1).join(' '));
/**
 * Asked about a place out in the country by the whole of its name ("the Shut House"), somebody with
 * nothing to say of that place says so, and not what they have to say of houses.
 */
function saysOfPlace(sim: Sim, who: CharDef, entry?: Topic): boolean {
  const name = askedPhrase();
  if (!name.includes(' ') || ownPlace(sim, who.id, name)) return false;
  const known = [...Object.keys(sim.state.rooms), ...Object.keys(sim.state.flags).flatMap((k) => (/^(goal|told)\./.test(k) ? [k.replace(/^\w+\./, '')] : []))];
  const id = known.find((k) => (!sim.content.rooms[k] || sim.content.frontier?.grid[k]) && plain(roomOf(sim.content, k)?.name ?? '') === name);
  const [from, to] = [cellOf(sim.content, sim.state.room), id && cellOf(sim.content, id)];
  if (!id || !from || !to || (from[0] === to[0] && from[1] === to[1])) return false;
  const live = Array.isArray(entry) ? entry.find((b) => all(sim, b.if)) : entry;
  const theirs = JSON.stringify(live ?? '').toLowerCase().replace(/'/g, '');
  if (theirs.includes(id) || theirs.includes(name.split(' ')[0])) return false;
  const way = wayTo(to[0] - from[0], to[1] - from[1]);
  const says = putting(sim.content, who.id, 'unbeen', { w: way })[0];
  if (!says) return false;
  sim.say(says, who.name);
  return true;
}

/** The words that matter in a row of a conversation menu, or in a line asking for one. */
const FILLER = new Set(['the', 'a', 'an', 'his', 'her', 'their', 'its', 'my', 'your', 'our', 'about', 'of', 'on', 'to', 'for', 'me', 'him', 'them', 'some', 'what', 'is', 'are', 'was', 'were', 'and', 'please', 'again', 'more', 'tell', 'say']);
function gist(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(' ')
    .map((w) => w.replace(/'s$/, '').replace(/'/g, ''))
    .filter((w) => w && !FILLER.has(w))
    .map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
}

/** Is this the word for what is gathered to burn? */
const forFuel = (sim: Sim, noun: string): boolean => sim.afield() && !!sim.content.items[sim.content.cold?.fuel ?? '']?.nouns.includes(noun);

const ASKING = /^(?:please\s+)?(?:ask|question|tell|talk to|talk with|speak to|speak with|chat with|chat to)\s+(?:(.+?)\s+)?(?:about|of|regarding)\s+(.+)$/;

/**
 * Whatever a conversation menu offers can be typed in its own words: "ask Marta about payment",
 * "tell Sigga about Odd's girl", or, to whoever is being talked to, just "the walking dead". A
 * line asking about part of a row's words ("ask Runa about the dead") does what the row does
 * only where they would otherwise have nothing of their own to say.
 */
let rowing = false;
function whereAsked(sim: Sim, line: string, afoot: boolean): boolean {
  const m = /^\s*where(?:'s|s| is| are)\s+(?!(?:i|we|this|here|the way|the exits?|the door)\b)(.+?)[?.! ]*$/i.exec(line);
  // "Look for Runa", where she is not, asks the same.
  const sought = m ? null : /^\s*(?:(?:look|search|hunt)\s+(?:around\s+)?for|find|seek)\s+(\w[\w' ]*?)[?.! ]*$/i.exec(line);
  if (sought) {
    const [n] = sim.parser.nounsIn(sought[1]);
    const ch = Object.values(sim.content.chars).filter((x) => x.nouns[0] === n && !/^(the|an?) /i.test(x.name));
    return ch.length === 1 && !find(sim, n) && ch[0].name.toLowerCase().includes(n) && whereAsked(sim, `where is ${n}`, afoot);
  }
  if (!m) return false;
  if (laidHere(sim, m[1])) return sim.say(sim.text('lieHere')), true;
  const nouns = sim.parser.nounsIn(m[1]).filter((n) => !DIRS[n]);
  const t = nouns.length ? find(sim, nouns[0]) : null;
  // What is here is pointed out by being looked at.
  if (t && t.k !== 'item') return command(sim, `look at ${m[1]}`, afoot), true;
  if (t) return command(sim, `look at my ${nouns[0]}`, afoot), true;
  const who = nouns.length ? Object.values(sim.content.chars).filter((ch) => ch.nouns[0] === nouns[0]) : [];
  const near = nearestChar(sim);
  const told = near && who.length === 1 && sim.within(near.actor.x, near.actor.y, 90) ? tellsWhere(sim, near.def, who[0].id) : null;
  if (told) return sim.say(told, near!.def.name), true;
  // Where somebody is that everybody could tell: out of whoever is by, or out of the player's own head.
  const fact = nouns.length ? sim.content.around?.facts.find((x) => x.far && x.says && x.words.split(' ').includes(nouns[0]) && all(sim, x.if)) : undefined;
  const says = fact && near && sim.within(near.actor.x, near.actor.y, 90) ? aroundSays(sim, near.def, nouns[0]) : null;
  if (says) return sim.say(says, near!.def.name), true;
  if (fact && !near) return sim.say(sim.text('factWhere').replace('%f', fact.says!)), true;
  if (nouns.length && near && sim.within(near.actor.x, near.actor.y, 90)) return command(sim, `ask ${near.def.nouns[0]} about ${nouns[0]}`, afoot), true;
  const at = who.length === 1 ? whereIs(sim, who[0].id) : null;
  sim.say(at ? sim.text('personWhere', who[0].name).replace('%p', at) : sim.text(who.length ? 'personLost' : 'whereNot'));
  return true;
}

function menuAsked(sim: Sim, line: string, afoot: boolean): boolean {
  // What a row stands for is carried out as it is, not matched against the rows again.
  if (rowing) return false;
  const s = line.toLowerCase().trim().replace(/[?.!]+$/, '');
  // ("Ask Hild which house she would want" as much as "about" it.)
  const m = ASKING.exec(s) ?? /^ask\s+(\S+)\s+((?:which|what|why|how|where|who|when)\s.+)$/.exec(s);
  let who: { def: CharDef; actor: ActorState } | null = null;
  if (m?.[1]) {
    for (const n of sim.parser.nounsIn(m[1])) {
      const t = find(sim, n);
      if (t?.k === 'char') {
        who = t;
        break;
      }
    }
  } else if (m) {
    const near = nearestChar(sim);
    who = near && sim.within(near.actor.x, near.actor.y, 60) ? near : null;
  } else if (sim.talking && sim.isNear(sim.talking, 60)) {
    const actor = sim.rs.actors.find((a) => a.kind === 'npc' && a.ref === sim.talking);
    const def = sim.content.chars[sim.talking];
    who = actor && def ? { def, actor } : null;
  }
  if (!who) return false;
  const bare = !m;
  // A line that is a command in its own right ("say iska", "buy the sword") is that command,
  // whatever menu row it happens to look like.
  // A line that begins "the" or "his" names something, and one word on its own is a topic, unless
  // it is one of the old words, which are only ever said.
  if (bare && !/^(?:the|a|an|his|her|their|its|my|your|our)\s/.test(s)) {
    const p = sim.parser.parse(s);
    const one = !/\s/.test(s);
    if (p.ok && p.verb !== 'ask' && p.verb !== 'talk' && (!one || sim.content.words[p.verb])) return false;
  }
  const want = gist(m ? m[2] : s);
  if (!want.length) return false;
  const rows = (who.def.menu ?? []).filter((r) => all(sim, r.if) && (bare || /^ask /.test(r.say)));
  const same = (a: string[], b: string[]): boolean => a.length === b.length && a.every((w) => b.includes(w));
  const exact = rows.find((r) => same(gist(sim.fill(r.label)), want));
  if (exact) return row(sim, exact.say, afoot);
  if (bare) return false;
  // The most of a row is that row; one word of it is only that, where they have something else to say to the word.
  const part = rows.find((row) => want.every((w) => gist(row.label).includes(w)));
  if (want.length < 3) {
    const r = sim.parser.parse(`ask ${m![2]}`);
    if (r.ok && r.nouns.some((n) => answers(sim, who!.def, n))) return false;
  }
  return !!part && row(sim, part.say, afoot);
}
/** Something told to somebody that is about the teller, or about them: "tell Odd my feet are cold". */
const OF_US = /^\s*(?:tell|inform|warn|let)\s+\S+(?:\s+know)?\s+(?:that\s+)?(?:i|i'm|im|i've|my|you|you're|your|we|we're)\s+(?!(?:am |'m )?(?:sorry|going|looking))/i;

/** Words put the same way, for comparing: "The cup on the table", and "the cup on the table?". */
const asTyped = (s: string): string => s.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9 ]+/g, '').replace(/\s+/g, ' ').trim();

/** A row off somebody's conversation menu, typed word for word: whoever is being talked to, or else the nearest who has it. */
function rowTyped(sim: Sim, line: string, afoot: boolean): boolean {
  if (rowing || !/\S\s+\S/.test(line)) return false;
  const near = sim.talking && sim.isNear(sim.talking, 60) ? sim.content.chars[sim.talking] : undefined;
  const off = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
  const by = sim.rs.actors.filter((a) => a.kind === 'npc' && sim.within(a.x, a.y, 90)).sort((a, b) => off(a) - off(b));
  const want = asTyped(line);
  for (const def of [near, ...by.map((a) => sim.content.chars[a.ref])]) {
    const r = def?.menu?.find((m) => asTyped(sim.fill(m.label)) === want && all(sim, m.if));
    if (r) return row(sim, r.say, afoot);
  }
  return false;
}

function row(sim: Sim, say: string, afoot: boolean): true {
  rowing = true;
  try {
    command(sim, say, afoot);
  } finally {
    rowing = false;
  }
  return true;
}

/**
 * "Tell Marta I can open the barrow", "ask Toke if Ash is all right": a line to somebody that
 * the parser cannot take word by word is a question about whatever it names.
 */
function toldAbout(sim: Sim, line: string, afoot: boolean): boolean {
  if (!/^\s*(?:please\s+)?(?:ask|tell|question)\b/i.test(line)) return false;
  // Told to somebody who lies here: that is not a question, and there is nobody to answer it.
  const to = /^\s*(?:please\s+)?(ask|tell)\s+(?:the\s+|old\s+)?([a-z]+)/i.exec(line);
  if (to && laidHere(sim, to[2]) && !['char', 'enemy'].includes(find(sim, sim.parser.nounOf(to[2].toLowerCase()) ?? to[2])?.k ?? '')) return sim.say(sim.text(to[1].toLowerCase() === 'ask' ? 'askedDead' : 'toldDead')), true;
  // (Ale that is dead flat has nothing to do with the dead.)
  const nouns = sim.parser.nounsIn(line.replace(/^\s*(?:please\s+)?(?:ask|tell|question)\b/i, ' ').replace(/\bdead(?= (?:flat|tired|drunk|slow|easy|calm|quiet|sure|certain|right|wrong|serious|cold|asleep|good|on|ahead|set|weight|end)\b)/gi, ' '));
  // To a beast at heel, whatever is asked or told is only being spoken to.
  const heel = !/^\s*(?:please\s+)?\w+\s+about\b/i.test(line) && Object.keys(sim.p.inv).some((id) => sim.p.inv[id] > 0 && sim.content.items[id]?.follows && sim.content.items[id].nouns.includes(nouns[0]));
  if (heel) return command(sim, `talk to ${nouns[0]}`, afoot), true;
  if (sim.parser.parse(line).ok) return false;
  if (!nouns.length) return false;
  // What is asked about is kept as it was typed ("why", "house"), if it is one word: see askedWord.
  const last = nouns[nouns.length - 1];
  const typed = line.toLowerCase().match(/[a-z'-]+/g)?.filter((w) => w !== last && sim.parser.nounOf(w) === last).pop();
  askedOf = plain(ASKING.exec(line.toLowerCase().trim())?.[2] ?? '');
  command(sim, `ask ${nouns.slice(0, -1).join(' ')} ${typed && nouns.length > 1 ? `about ${typed}` : last}`, afoot);
  askedOf = '';
  return true;
}

/** What the hero makes of something, with nobody to ask. */
export function wonder(sim: Sim, topic: string): void {
  const known = sim.content.wonder?.[topic];
  if (!(known && speak(sim, known))) sim.say(sim.text('wonderNot'));
}

// ---------------------------------------------------------------------------------------------
// People, as a typist names them: "her", "him", "the woman", "his mother", "take her hand".

/** Is a fight on: something here hostile and alive, or held by a word? */
function fighting(sim: Sim): boolean {
  return sim.rs.actors.some((a) => hostile(sim, a) && !keeping(sim, a) && sim.within(a.x, a.y, 260));
}

/** Somebody a line can be done to: one of the people, or one of the folk met on the road. */
type Who = { k: 'char'; def: CharDef; actor: ActorState } | { k: 'enemy'; def: EnemyDef; actor: ActorState };

/** Whom "her" and "him" were taken to mean in the line being carried out, by the noun put in their place. */
const pins = new Map<string, ActorState>();

/** Everybody here who could be meant by a word for a person, nearest first. */
function present(sim: Sim): Who[] {
  const near = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
  const out: Who[] = [];
  for (const actor of [...sim.rs.actors].sort((a, b) => near(a) - near(b))) {
    if (actor.kind === 'npc') {
      const def = sim.content.chars[actor.ref];
      if (def && (!def.spec.body || def.spec.body === 'human')) out.push({ k: 'char', def, actor });
    } else {
      const def = sim.content.enemies[actor.ref];
      if (def && actor.act !== 'dead' && !((actor.ai.lag ?? 0) > 0) && !def.undead && (!def.spec.body || def.spec.body === 'human')) out.push({ k: 'enemy', def, actor });
    }
  }
  return out;
}

/** Words for somebody, which a description may follow ("the man on the step"). */
const WHO_WORDS = 'woman|man|girl|boy|child|lad|lass|lady|fellow|reaver|robber|stranger|mother|guard|guards|hunter|smith|old man|old woman|camper|chief';
const SHE = ['woman', 'girl'];
const HE = ['man', 'boy'];

/** Whom "her" or "him" means here: whoever is being talked to, if they fit, and otherwise the nearest who does. */
function pronounFor(sim: Sim, she: boolean): Who | undefined {
  const fits = present(sim).filter((w) => w.def.nouns.some((n) => (she ? SHE : HE).includes(n)));
  return fits.find((w) => w.k === 'char' && w.def.id === sim.talking) ?? fits[0];
}

const BODY = String.raw`(?:(?:cold|frozen|little|small|thin|bare|raw|two|both|white|old)\s+)?(?:hands?|shoulders?|arms?|face|head|hair|cheeks?|brow|forehead|fingers|wrists?|paws?)`;
const OWNER = String.raw`((?:(?:the|his|her|their)\s+)?[a-z]+'s|her|his|their)`;
/** What doing something to somebody's hand or shoulder is, done to them. */
const HELD: Record<string, string> = {
  take: 'clasp', hold: 'clasp', grip: 'clasp', grasp: 'clasp', clasp: 'clasp', squeeze: 'clasp', press: 'clasp', shake: 'clasp',
  touch: 'pet', feel: 'pet', stroke: 'pet', pat: 'pet', smooth: 'pet', brush: 'pet',
  rub: 'warm', warm: 'warm', chafe: 'warm', blow: 'warm', breathe: 'warm',
  kiss: 'kiss', hug: 'kiss', cup: 'clasp', look: 'look', examine: 'look',
};
/** The word that comes after an object "her", never after a possessive one. */
const AFTER_HER = new Set(['to', 'with', 'the', 'a', 'an', 'my', 'some', 'that', 'she', 'about', 'for', 'again', 'up', 'down', 'in', 'on', 'by', 'beside', 'please', 'and', 'now', 'softly', 'gently', 'what', 'if', 'how', 'why', 'who', 'where', 'goodbye', 'farewell', 'this', 'your', 'go', 'stop', 'rest', 'sleep', 'home', 'off', 'from', 'at', 'close', 'tight', 'tightly', 'warm', 'awake', 'it', 'one', 'everything', 'something', 'all', 'is', 'can']);
const DOUBLE = /^(?:give|hand|offer|show|bring|tell|ask|pass|feed|teach|promise|lend|pour|read|sing|buy|get|make|throw|toss)\b/;

/**
 * A line as it names people, put into words the rules know: "take her hand" is holding her,
 * "put the boy in his mother's arms" is giving him to her, and "her" and "him" are whoever is
 * here that they can mean.
 */
function people(sim: Sim, line: string): string {
  let s = line.toLowerCase().replace(/[.!]+\s*$/, '').trim();
  const owner = (who: string): string => (who === 'his' ? 'him' : who === 'their' ? 'them' : who.replace(/'s$/, ''));
  // "Put the boy in her arms", "lay him in his mother's arms": giving him to her.
  s = s.replace(new RegExp(String.raw`^(?:put|lay|place|set|give|hand|pass)\s+(.+?)\s+(?:in|into|in to|to)\s+${OWNER}\s+(?:waiting\s+|open\s+)?arms?$`), (_, what: string, who: string) => `give ${what} to ${owner(who)}`);
  // "The woman on the stool", "the man by the fire", "the woman with the bow": the woman, the man.
  s = s.replace(new RegExp(String.raw`\b(${WHO_WORDS})\s+(?:on|in|by|at|with|under|beside|near|behind|in front of|from)\s+(?:(?:the|a|her|his|their)\s+)?[a-z-]+(?:\s+[a-z-]+)?(?='s\b|$|\s+(?:to|for|about|with)\b)`), '$1');
  // "The child", "the old man": whichever child is here, or whatever man, if the one the words
  // usually mean is not.
  const here = (phrase: string): boolean => sim.parser.nounsIn(phrase).some((n) => !!find(sim, n));
  if (/\b(?:child|kid)\b/.test(s) && !here('child')) s = s.replace(/\b(?:child|kid)\b/g, here('boy') ? 'boy' : 'child');
  s = s.replace(/\bold (man|woman)\b/g, (all_, who: string) => (here(all_) ? all_ : who));
  // "Hold Tova", "hold the boy": holding somebody, not taking something in hand.
  s = s.replace(/^hold\s+((?:the\s+)?[a-z]+)$/, (all_, who: string) => {
    const t = sim.parser.nounsIn(who).map((n) => find(sim, n))[0];
    return t && t.k !== 'item' && (t.k !== 'thing' || t.def.nouns.some((n) => [...SHE, ...HE, 'tova'].includes(n))) ? `hug ${who}` : all_;
  });
  // "Take her hand", "hold Tova's hand", "put a hand on his shoulder", "warm her hands in mine".
  s = s.replace(new RegExp(String.raw`^(\w+)\s+${OWNER}\s+${BODY}\b(.*)$`), (all_, verb: string, who: string, rest: string) => (HELD[verb] ? `${HELD[verb]} ${owner(who)}${/^\s*(?:in|with|between)\s+(?:mine|my own|my hands?)\s*$/.test(rest) ? '' : rest}` : all_));
  s = s.replace(new RegExp(String.raw`^(?:put|lay|rest|place)\s+(?:a|my)\s+hands?\s+on\s+${OWNER}\s*(?:${BODY})?$`), (_, who: string) => `pet ${owner(who)}`);
  // "Hold out my hand (to the dog)": offering it to be smelt, or taken.
  s = s.replace(/^(?:hold|reach|put|stretch)\s+out\s+(?:my|a|your|one)\s+hand(?:\s+(?:to|toward|towards|for)\s+(.+))?$/, (_, who?: string) => (who ? `pet ${who}` : 'pet'));
  // "Put the glove on his hand", "slip the ring on her finger": giving it to them.
  s = s.replace(new RegExp(String.raw`^(?:put|slip|pull|fit|place)\s+(.+?)\s+(?:on|onto|over)\s+${OWNER}\s+(?:${BODY}|finger)$`), (_, what: string, who: string) => `give ${what} to ${owner(who)}`);
  s = s.replace(/^(?:hold|take|clasp|grasp|squeeze)\s+hands\s+with\s+(.+)$/, 'clasp $1');
  // "The stranger", "somebody": whoever is nearest, where nobody here answers to it by name.
  s = s.replace(/\b(?:the\s+)?(?:stranger|person|someone|somebody|fellow)\b/, (all_) => {
    if (sim.parser.nounsIn(all_).some((n) => !!find(sim, n))) return all_;
    const who = present(sim)[0];
    if (!who) return all_;
    pins.set(who.def.nouns[0], who.actor);
    return who.def.nouns[0];
  });
  // "Her" and "him", where somebody here can be meant by them.
  const words = s.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w !== 'her' && w !== 'him') continue;
    const next = words[i + 1];
    const object = w === 'him' || next === undefined || AFTER_HER.has(next) || (DOUBLE.test(s) && i === 1);
    if (!object) continue;
    const who = pronounFor(sim, w === 'her');
    if (who) {
      const noun = who.def.nouns[0];
      pins.set(noun, who.actor);
      words[i] = noun;
      continue;
    }
    // Somebody who is not one of the people here, but lies in the picture: a child under the furs, a boy under the snow.
    const thing = sim.things().find((t) => t.nouns.some((n) => (w === 'her' ? SHE : HE).includes(n)));
    if (thing) words[i] = thing.nouns.find((n) => (w === 'her' ? SHE : HE).includes(n))!;
  }
  const out = words.join(' ');
  // A line nothing here changed is left as it was typed: a name told keeps its capital.
  return out === line.toLowerCase().replace(/[.!]+\s*$/, '').trim() ? line : out;
}

/** What a verb done to somebody falls back on, when they have nothing of their own for it. */
const KIN: Record<string, string> = { clasp: 'pet', kiss: 'pet', warm: 'pet', comfort: 'pet', cover: 'pet', wake: 'pet', bow: 'thank', toast: 'thank', aid: 'pet', feed: 'give' };
/** Verbs that, with nobody named, are done to whoever is nearest. */
const TO_NEAREST = ['give', 'thank', 'kiss', 'clasp', 'comfort', 'aid', 'bow', 'toast', 'wave'];

/**
 * Something done to somebody that nothing else answered: what they make of it, in their own
 * voice, if they have something to say to it as things stand.
 */
function personal(sim: Sim, verb: string, nouns: string[]): boolean {
  const people = nouns.map((n) => find(sim, n)).filter((t): t is Who => t?.k === 'char' || t?.k === 'enemy');
  // To give is to give to the last named ("give the boy to his mother"); anything else is done to the first.
  let who: Who | undefined = verb === 'give' ? people[people.length - 1] : people[0];
  // "The man", where there are several: the one who speaks for the rest, if he is about.
  if (who?.k === 'enemy' && !who.def.warn && !calledBy(who.def, typedNow)) {
    const noun = nouns.find((n) => who!.def.nouns?.includes(n)) ?? '';
    const near = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
    const other = [...sim.rs.actors]
      .filter((a) => a.kind !== 'npc' && a !== who!.actor && a.act !== 'dead' && sim.within(a.x, a.y, 200))
      .map((a) => ({ a, def: sim.content.enemies[a.ref] }))
      .filter((o) => o.def?.warn && o.def.does && o.def.nouns?.includes(noun))
      .sort((x, y) => near(x.a) - near(y.a))[0];
    if (other) who = { k: 'enemy', def: other.def, actor: other.a };
  }
  // Somebody named who is not here ("give the dog to Toke", at Runa's) is not whoever is nearest.
  if (!who && absentee(sim, nouns)) return true;
  if (!who && (TO_NEAREST.includes(verb) || (verb === 'pet' && !nouns.length))) {
    // Whoever is nearest, of the people here or anything else with something to say to it (a dog).
    const near = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
    // (A nod is seen across a room.)
    const by = [...sim.rs.actors].filter((a) => sim.within(a.x, a.y, ['bow', 'thank', 'toast'].includes(verb) ? 220 : 70)).sort((a, b) => near(a) - near(b));
    for (const actor of by) {
      const ch = actor.kind === 'npc' ? sim.content.chars[actor.ref] : undefined;
      const foe = actor.kind !== 'npc' && actor.act !== 'dead' ? sim.content.enemies[actor.ref] : undefined;
      if (ch && (ch.does || verb !== 'pet')) { who = { k: 'char', def: ch, actor }; break; }
      if (foe?.does) { who = { k: 'enemy', def: foe, actor }; break; }
    }
  }
  // On their knees with both hands up, nobody haggles.
  const down = who?.k === 'enemy' && !['look', 'attack', 'take'].includes(verb) ? givenUp(sim, who.def) : null;
  if (down) return sim.say(down), true;
  const d = who?.def.does;
  if (who?.k === 'char' && !d && verb === 'give') return sim.say(ways(sim.content, who.def.id, 'notwanted')[0] ?? sim.text('notWanted', who.def.name)), true;
  if (who?.k === 'char' && !d && verb === 'thank') {
    const says = ways(sim.content, who.def.id, 'thanked')[0];
    if (says) return sim.say(says, who.def.name), true;
  }
  if (!who || !d) return false;
  // Somebody busy (asleep, say) is let be, whatever is done.
  const busy = who.k === 'char' ? sim.busy(who.def) : undefined;
  if (busy) return void sim.say(busy, who.def.name), true;
  // Their own answer to the verb (done with this thing, or its kind of thing, before any other), or to its kin, or to anything, whichever has something to say as things stand.
  const own = verb === 'give' ? carriedItem(sim, nouns[0]) : null;
  const what = own?.k === 'item' ? own.def : undefined;
  for (const entry of [what && d[`give ${what.id}`], what && d[`give ${what.kind}`], d[verb], KIN[verb] ? d[KIN[verb]] : undefined, d.else]) if (entry && speak(sim, entry, who.def.name)) return true;
  return false;
}

/** Is somebody named who is not here? Says so, if they are. */
function absentee(sim: Sim, nouns: string[]): boolean {
  const absent = nouns.find((n) => !find(sim, n) && Object.values(sim.content.chars).some((ch) => ch.nouns[0] === n));
  if (!absent) return false;
  const named = Object.values(sim.content.chars).filter((ch) => ch.nouns[0] === absent);
  // "The man" is whatever man there is, and not the one person known only as a man.
  if (named.every((ch) => /^(the|an?) /i.test(ch.name))) return false;
  const at = named.length === 1 && sim.content.text.personWhere ? whereIs(sim, named[0].id) : null;
  sim.say(at ? sim.text('personWhere', named[0].name).replace('%p', at) : named.length === 1 && sim.content.text.personGone ? sim.text('personGone', named[0].name) : sim.text('personAway'));
  return true;
}

/** A game-wide rule that answers a verb whatever it is done to ("give * *", "sit *"): the last word on it. */
const catchAll = (r: Rule): boolean => {
  const on = typeof r.on === 'string' ? [r.on] : r.on;
  return !!on?.length && on.every((p) => p.split(' ').slice(1).every((w) => w === '*'));
};

/** Verbs whose game-wide answer, done to nothing in particular, is only a refusal. */
const REFUSED = new Set(['kiss', 'pet', 'clasp', 'comfort', 'cover', 'wake', 'feed', 'aid', 'bow', 'toast', 'play', 'thank', 'give', 'open', 'chop', 'attack', 'relieve', 'pray', 'sit', 'dance', 'jump', 'wish', 'curse', 'bye', 'melt', 'freeze', 'light', 'read', 'listen', 'smell', 'shout', 'warm', 'blow']);

/** The game's stock answers, which a place may put in its own words (see RoomDef.asides). */
const stockCache = new WeakMap<Content, RegExp[]>();
function stock(sim: Sim): RegExp[] {
  const c = sim.content;
  let res = stockCache.get(c);
  if (res) return res;
  // Not "the plates are only part of the scenery", which at least answers to what was named.
  const keys = ['cantTake', 'takePerson', 'talkThing', 'shrug', 'cantUse', 'nothingSpecial', 'talkNoOne', 'wonderNot'];
  const texts = [...keys.map((k) => c.text[k]).filter(Boolean), ...c.fallbacks];
  // Only what does nothing but say so ("Time passes" has passed the time), and only a refusal:
  // "Nobody here is buying" and "a red draught would do it" are worth hearing wherever they are said.
  for (const r of c.rules) {
    const on = typeof r.on === 'string' ? [r.on] : r.on ?? [];
    if (catchAll(r) && !r.if && REFUSED.has(on[0]?.split(' ')[0] ?? '') && r.do.every((e) => 'say' in e)) for (const e of r.do) if ('say' in e && typeof e.say === 'string') texts.push(e.say);
  }
  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[a-z]/g, '.*?');
  res = [...new Set(texts)].map((t) => new RegExp(`^${esc(t.trim())}$`, 's'));
  stockCache.set(c, res);
  return res;
}

/** Everything the game says that comes to no more than no: the stock answers, and what is said for a word or a thing it does not know. */
const refusedCache = new WeakMap<Content, RegExp[]>();
function refused(sim: Sim): RegExp[] {
  const c = sim.content;
  let res = refusedCache.get(c);
  if (res) return res;
  const keys = ['unknownWord', 'noVerb', 'notHere', 'scenery', 'notCarried', 'useWhat', 'verbWhat', 'personAway', 'personGone', 'notClose', 'notOn'];
  const last = c.rules.filter((r) => catchAll(r) && !r.if && r.do.every((e) => 'say' in e)).flatMap((r) => r.do.flatMap((e) => ('say' in e ? [e.say] : [])));
  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[a-z]/g, '.*?');
  res = [...stock(sim), ...[...keys.map((k) => c.text[k]).filter(Boolean), ...last].map((t) => new RegExp(`^${esc(t.trim())}$`, 's'))];
  refusedCache.set(c, res);
  return res;
}

/** Is this one of them, as it was written or as it is said since the thaw ("cold hands" are dirty ones by then)? */
function among(sim: Sim, lines: RegExp[], said: string): boolean {
  if (lines.some((r) => r.test(said))) return true;
  const { fallbacks, rules } = sim.content;
  return [...fallbacks, ...rules.flatMap((r) => (catchAll(r) && !r.if ? r.do.flatMap((e) => ('say' in e && typeof e.say === 'string' ? [e.say] : [])) : []))].some((t) => thawed(sim, fitted(sim, t)) === said && lines.some((r) => r.test(t)));
}

/** What the place says instead of a stock answer to a line tried in it, if it has words of its own. */
function aside(sim: Sim, line: string): string | undefined {
  const a = sim.room.asides?.find((x) => all(sim, x.if));
  if (!a?.say.length) return undefined;
  let h = 0;
  for (const ch of line) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return a.say[h % a.say.length];
}

/** Is this rule for something other than what a word was said to: does it want the player beside some other thing? */
function elsewhere(sim: Sim, r: Rule, to: Subject): boolean {
  const wants = (r.if ?? []).flatMap((c) => ('near' in c ? [c.near] : []));
  if (!wants.length) return false;
  const things = sim.room.things ?? [];
  return !wants.some((id) => id === to.def?.id || (to.noun && things.find((t) => t.id === id)?.nouns.includes(to.noun)) || !things.some((t) => t.id === id));
}

/** Is this rule only what the place always says to a word, with no mention of what it was said to? */
function passing(sim: Sim, r: Rule, to: Subject): boolean {
  if (!r.do.every((e) => 'say' in e) || !(r.if ?? []).every((c) => 'quiet' in c || 'life' in c)) return false;
  const text = r.do.map((e) => ('say' in e ? e.say : '')).join(' ').toLowerCase();
  if (to.noun && sim.parser.nounsIn(text).includes(to.noun)) return false;
  return !new RegExp(`\\b${to.word.split(' ').pop()!.replace(/(es|s)$/, '')}`).test(text);
}

/** Something here that a spell has a use at, though it is not a thing that can be looked at: a fog, say. */
function aimNamed(sim: Sim, spell: string, noun: string): Subject | null {
  return aimsOf(sim, spell).some((a) => a.nouns.includes(noun)) ? { word: called(sim, noun), noun } : null;
}

/**
 * A spell said at something: a creature, a person, or a thing here. False only where it is said at
 * oneself in the way it would be said at nothing ("cast mend on me").
 */
function castNamed(sim: Sim, spell: string, nouns: string[], spoken: Subject | undefined, line: string | null): boolean {
  const w = sim.content.spellwork;
  const kind = sim.content.spells[spell].kind;
  const targets = nouns.map((n) => find(sim, n)).filter((t) => t?.k === 'char' || t?.k === 'enemy');
  const alive = targets[0];
  if (!w) return false;
  if (alive?.k === 'enemy') {
    if (kind === 'bolt') return cast(sim, spell, alive.actor), true;
    if (kind === 'light') return false;
    return sim.say(sim.text(kind === 'heal' ? 'healOther' : 'wardOther')), true;
  }
  if (alive?.k === 'char') {
    // A place may have somebody in it who is meant by a healing.
    if (kind === 'heal' && fire(sim, sim.room.rules, 'heal', nouns)) return true;
    if (kind === 'light') return false;
    return sim.say(kind === 'heal' ? sim.text('healOther') : kind === 'ward' ? sim.text('wardOther') : w.words.person), true;
  }
  if (absentee(sim, nouns)) return true;
  if (nouns[0] === 'self' && kind !== 'bolt') return false;
  // In the dark there is nothing to be seen to say it at, but the dark.
  const s = spoken ?? named(sim, nouns) ?? aimNamed(sim, spell, nouns[0]) ?? (sim.isDark() ? { word: 'dark', noun: nouns[0] } : null);
  // (Meat that has just been eaten was spoken of, and is not here.)
  if (!s || (!s.def && s.noun && !find(sim, s.noun) && Object.values(sim.content.items).some((i) => i.kind === 'food' && i.nouns.includes(s.noun!)))) return sim.say(sim.text('notHere')), true;
  if (castAtThing(sim, spell, s, fighting(sim) ? null : line)) return true;
  // No use for it there: it is said all the same, and what the thing is made of answers.
  if (line && goTo(sim, s, line)) return true;
  if (kind === 'light' && sim.isDark()) return false;
  if (!pay(sim, spell)) return true;
  if (kind === 'light') glow(sim, true);
  if (kind === 'ward') harden(sim);
  if (kindOf(sim, s) === 'writing' && kind === 'light') learnUse(sim, 'light.read'), practiseOnce(sim, `lit.${sim.state.room}`, 'lore', 6);
  if (!matter(sim, `cast ${spell}`, s)) sim.say(sim.text('nothingSpecial', s.word));
  return true;
}

let depth = 0;
/** Whether the line being carried out was one that may be walked over for: what a rule or another line makes of it is too. */
let walking = false;

/**
 * Carry out a typed line. With `afoot`, a line that would only be told its object is too far
 * away asks to be walked there instead (see Sim.approach). Looking is always done from where
 * one stands.
 */
export function command(sim: Sim, line: string, afoot = false): void {
  const savedAliases = new Map(aliases);
  const savedPins = new Map(pins);
  const mark = depth === 0 ? sim.mark() : -1;
  const was = walking;
  walking = afoot = !sim.squint && (afoot || (depth > 0 && walking));
  if (!depth) sim.doing = line;
  depth++;
  try {
    carryOut(sim, line, afoot);
  } finally {
    depth--;
    walking = was;
    aliases.clear();
    for (const [k, v] of savedAliases) aliases.set(k, v);
    pins.clear();
    for (const [k, v] of savedPins) pins.set(k, v);
  }
  // A line that got nothing but a refusal, where there is something better to be said to it.
  if (mark >= 0 && sim.content.plain?.some((r) => r.last && r.like.test(line.toLowerCase().replace(/[.!?]+\s*$/, '').trim()))) {
    const said = sim.since(mark).filter((e): e is Extract<typeof e, { t: 'say' }> => e.t === 'say');
    if (said.length === 1 && among(sim, refused(sim), said[0].text.trim())) {
      const refusal = sim.cut(mark);
      const put = plainly(sim, line, true);
      if (put === line) for (const e of refusal) sim.emit(e);
      else if (put !== null) return command(sim, put, afoot);
      else return;
    }
  }
  // A stock answer, where the place has words of its own for what was tried, is put in them.
  if (mark >= 0 && sim.room.asides?.length) {
    const said = sim.since(mark).filter((e): e is Extract<typeof e, { t: 'say' }> => e.t === 'say');
    const re = stock(sim);
    // (A question is owned to have no answer here, rather than waved away.)
    const own = said.length === 1 && !PUT_TO.test(line) && among(sim, re, said[0].text.trim()) ? aside(sim, line) : undefined;
    if (own) {
      said[0].text = sim.told(own);
      delete said[0].who;
    }
  }
}

const PUT_TO = /^\s*(?:ask|what|who|whose|where|why|when|how|tell|say)\b/i;

/** Whether anything here has an answer to a thing being given: not only the last word on giving. */
const taken = (sim: Sim, said: string[]): Rule[] => [...(sim.room.rules ?? []), ...sim.content.rules].filter((r) => !catchAll(r) && (typeof r.on === 'string' ? [r.on] : r.on ?? []).some((p) => matches(p, 'give', said)) && might(sim, r));

/**
 * "Here are your pelts", "I've brought the frostcaps", "I have six wolf pelts", with somebody at hand
 * who asked for them: holding a thing out, however it is put. "Give them the word sol" is saying it.
 */
function heldOut(sim: Sim, line: string): string {
  const word = /^\s*(?:give|tell|say to|whisper to|shout to|shout at)\s+(.+?)\s+(?:(?:the|your|that|its|his)\s+)?(?:(?:pass|sun's\s+)?(?:word|name)\s+(?:is\s+)?)?"?([a-z]+)"?[.!]*\s*$/i.exec(line);
  const w = word && Object.values(sim.content.words).find((x) => x.verb === word[2].toLowerCase() && sim.p.words.includes(x.id));
  if (w && (/^(?:them|him|her|it|everyone|everybody)$/i.test(word[1]) ? !nearestChar(sim) || hostileHere(sim) : find(sim, sim.parser.nounsIn(word[1])[0] ?? '')?.k === 'enemy')) return `say ${w.verb}`;
  // Whatever has come in at the hero's heel is there for anybody to see, and speaks for itself.
  const of = /^\s*(?:tell|ask|show|talk to|speak to)\s+(\S+)\s+(?:about\s+|that\s+|the\s+)?(.+?)[.!?]*\s*$/i.exec(line);
  const heel = of && Object.keys(sim.p.inv).find((id) => sim.p.inv[id] > 0 && sim.content.items[id]?.follows && sim.parser.nounsIn(of[2]).some((n) => sim.content.items[id].nouns.includes(n)));
  const whose = heel && sim.parser.nounOf(of[1].toLowerCase());
  if (heel && whose && find(sim, whose)?.k === 'char' && sim.content.items[heel].nouns.some((n) => taken(sim, [n, whose]).length)) return `give ${itemNoun(sim, heel)} to ${of[1]}`;
  const held = /^\s*(?:(?:tell|say to)\s+(\S+)\s+(?:that\s+)?(?=i\b|i'))?(here(?:'s|\s+is|\s+are|,?\s+(?:have|take))|(?:look,?\s+)?i(?:'ve|\s+have)?\s+(?:brought|got|fetched|have|found)(?:\s+you)?|i've|i\s+have)\s+(?:(?:your|the|my|some|a|an|those|these|that|this)\s+)*(.+?)(?:\s+(?:for\s+you|here|back|you\s+(?:asked\s+for|wanted|lost)))*[.!]*\s*$/i.exec(line);
  if (!held) return line;
  // To whoever has a hand out for it: "here's your penny".
  if (/\b(?:silver|money|coins?|purse|penny|pennies|fare|toll)\b/i.test(held[3]) && hostileHere(sim)) return `give ${held[3]}`;
  const nouns = sim.parser.nounsIn(held[3]);
  typedNow = held[3].toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const it = nouns.map((n) => carriedItem(sim, n)).find((x) => x?.k === 'item');
  if (it?.k !== 'item') return line;
  // To whoever is waiting for such a thing, before whoever only stands nearer.
  const off = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
  const by = sim.rs.actors.filter((a) => a.kind === 'npc' && off(a) < 260).sort((a, b) => off(a) - off(b)).map((a) => sim.content.chars[a.ref]);
  const wants = (c: CharDef): boolean => it.def.nouns.some((n) => c.nouns.some((w) => taken(sim, [n, w]).length)) || !!c.does?.[`give ${it.def.id}`];
  const talking = by.find((c) => (held[1] ? c.nouns.includes(sim.parser.nounOf(held[1].toLowerCase()) ?? '') : c.id === sim.talking));
  // (Only having a thing is not offering it, unless it is what they are waiting for.)
  const who = (talking && wants(talking) ? talking : (held[1] ? undefined : by.find(wants))) ?? (/^here/i.test(held[2]) ? talking ?? by.find((c) => sim.isNear(c.id, 90)) : undefined);
  if (who) return `give ${itemNoun(sim, it.def.id)} to ${who.nouns[0]}`;
  return !held[1] && !by.length && it.def.nouns.some((n) => taken(sim, [n]).length) ? `give ${itemNoun(sim, it.def.id)}` : line;
}
const hostileHere = (sim: Sim): boolean => sim.rs.actors.some((a) => hostile(sim, a));

/** What is given, and then to whom, however it was said: "give Odd the ore", or "give the ore" with Odd at hand. */
function giving(sim: Sim, nouns: string[]): string[] {
  const person = (n: string): CharDef | EnemyDef | null => {
    const t = find(sim, n);
    return t?.k === 'char' || t?.k === 'enemy' ? t.def : null;
  };
  if (nouns.length === 2 && person(nouns[0]) && !person(nouns[1])) nouns = [nouns[1], nouns[0]];
  // The rules that would answer it said so, the last word on giving anything apart.
  const heard = (said: string[]): Rule[] => taken(sim, said);
  // "The hides", of a word that does for more than one sort: those that are carried.
  const mine = carriedItem(sim, nouns[0]);
  if (mine?.k === 'item' && mine.def.nouns[0] !== nouns[0] && !sim.p.inv[nouns[0]] && heard([mine.def.nouns[0], ...nouns.slice(1)]).length) nouns = [mine.def.nouns[0], ...nouns.slice(1)];
  const [what, to] = nouns;
  if (person(what) || heard(nouns).length) return nouns;
  if (nouns.length === 2) {
    // Somebody who takes such a thing when it is only held out takes it by name, too.
    const id = person(to)?.id;
    return id && heard([what]).some((r) => r.if?.some((c) => 'near' in c && c.near === id)) ? [what] : nouns;
  }
  if (nouns.length !== 1) return nouns;
  const off = (a: ActorState): number => Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2);
  const by = sim.rs.actors.filter((a) => a.kind === 'npc' && off(a) <= 70).sort((a, b) => off(a) - off(b))[0];
  const who = by && sim.content.chars[by.ref].nouns;
  // With nobody else by, it is held out to whoever is keeping their distance.
  const foe = by || !mine ? undefined : sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.hail && off(a) <= 260).sort((a, b) => off(a) - off(b))[0];
  if (foe) return [what, sim.content.enemies[foe.ref].nouns[0]];
  if (!who?.length) return nouns;
  aliases.set(who[0], who);
  return [what, who[0]];
}

/** "Leave the pelts and take the sword"; "take the sword anyway": what is done about a full pack (see pack.ts). */
function repacked(sim: Sim, line: string, afoot: boolean): boolean {
  const l = line.trim().replace(/[.!]+$/, '');
  // (To swap one thing for another is only that where the other lies on the ground: anywhere else it is a trade.)
  const lies = /^swap\s+(.+?)\s+for\s+(.+)$/i.exec(l);
  const down = groundRows(sim).flatMap((g) => sim.content.items[g.id].nouns);
  const swap = /^(?:leave|drop|put down)\s+(.+?)\s*(?:,|,?\s+and)\s+(?:then\s+)?((?:take|get|pick|buy|catch|gather|break|collect)\b.+)$/i.exec(l) ?? (lies && sim.parser.nounsIn(lies[2]).some((n) => down.includes(n)) ? lies : null);
  if (swap && sim.parser.nounsIn(swap[1]).some((n) => carriedItem(sim, n))) {
    command(sim, `drop ${swap[1]}`, false);
    command(sim, swap === lies ? `take ${swap[2]}` : swap[2], afoot);
    return true;
  }
  const all_ = /^((?:take|get|pick|catch|gather|break|collect|carry)\b.+?),?\s+(?:anyway|all the same|regardless)$/i.exec(l);
  if (!all_) return false;
  sim.heaving = true;
  try {
    command(sim, all_[1], afoot);
  } finally {
    sim.heaving = false;
  }
  if (over(sim)) sim.note(sim.text('overNow'));
  return true;
}

function carryOut(sim: Sim, line: string, afoot = false): void {
  // One of the hero's own fighting moves, in a fight, is that before it is anything else it might be taken for.
  if ((sim.dev && devCommand(sim, line)) || greatHands.move?.(sim, line)) return;
  // "Build a bedroom", "put the cup on the shelf", "hang the shield over the hearth": in a house of the player's, that is what is meant.
  const indoors = indoorsOf(sim.content);
  if (houseIn(sim) && indoors?.line(sim, line)) return;
  // Said another way than the game has it, or answered by the place, as people have been known to type it.
  const put = plainly(sim, line);
  if (put === null) return;
  line = people(sim, put);
  if (repacked(sim, line, afoot)) return;
  // "tell the guards they are relieved", "tell them to stand down": standing somebody down.
  line = line.replace(/^\s*(?:tell|order|command|say to|shout to|call to)\s+(.+?)\s+(?:(?:that\s+)?(?:they|you|he|she)\s*(?:are|is|'re)\s+|to\s+)(?:relieved|dismissed|free to go|stood down|stand down|go home|rest|be at ease|at ease)\b.*$/i, (_, who: string) => (/^(?:them|him|her|it|everyone|everybody|all of them)$/i.test(who) ? 'relieve' : `relieve ${who}`));
  // "Go south-west": there are four ways off a screen, and the line says which two to take.
  const diag = /^\s*(?:(?:go|walk|head|travel|run)\s+)?(?:to\s+the\s+)?(?:(north|south)[\s-]?(east|west)|(n|s)(e|w))(?:wards?)?[.!]*\s*$/i.exec(line);
  if (diag) {
    const full: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
    const [a, b] = diag[1] ? [diag[1].toLowerCase(), diag[2].toLowerCase()] : [full[diag[3].toLowerCase()], full[diag[4].toLowerCase()]];
    sim.say(sim.text('diagonal').replace(/%a/g, a).replace(/%b/g, b));
    return;
  }
  line = heldOut(sim, line);
  // "Sell Halla the hare" is selling it, and to her.
  line = line.replace(/^(\s*sell)\s+([a-z]+)\s+(?!to\b)(.+)$/i, (as, sell: string, who: string, what: string) => (nearestChar(sim) && find(sim, sim.parser.nounOf(who.toLowerCase()) ?? '')?.k === 'char' ? `${sell} ${what}` : as));
  // "Sell the bar of silver to Odd" is selling it, beside him.
  const deal = /^\s*sell\s+(.+?)\s+to\s+(?:the\s+|old\s+)?([a-z]+)[.!]*\s*$/i.exec(line);
  const buyer = deal && find(sim, sim.parser.nounOf(deal[2].toLowerCase()) ?? '');
  if (buyer?.k === 'char') {
    if (afoot && !sim.within(buyer.actor.x, buyer.actor.y, 40)) return void sim.approach({ x: buyer.actor.x + (sim.p.x < buyer.actor.x ? -16 : 16), y: buyer.actor.y, d: 22 }, line);
    line = `sell ${deal![1]}`;
  }
  if (nameGiven(sim, line) || placeNamed(sim, line)) return;
  // A row of a conversation, typed as it stands, is that row, whatever else the words might be.
  if (rowTyped(sim, line, afoot)) return;
  // "I'm from Hollowmere", "tell him we come from the valley": where the traveller is from is said
  // as it would be asked about, to whoever was named or whoever is about.
  line = line.replace(/^\s*(?:(?:tell|say to|answer)\s+(.+?)\s+)?(?:that\s+)?(?:i'm|im|i am|i come|i came|i've come|we're|we are|we come|we came)\s+(?:here\s+)?(?:from|out of)\s+(.+?)[.!]*\s*$/i, (_, who: string | undefined, said: string) => {
    const place = /^(?:the\s+)?valley$/i.test(said) ? 'hollowmere' : said;
    return who && !/^(?:them|him|her|it|everyone|everybody|all of them|you)$/i.test(who) ? `ask ${who} about ${place}` : `ask about ${place}`;
  });
  // "Pay them to leave", "throw the wolf some meat".
  if (leaveLine(sim, line)) return;
  // "Step aside", "shout at it", "let him go": a fight, by other ways than blows.
  if (fightLine(sim, line) || greatHands.pack?.(sim, line, afoot)) return;
  // "Tell Asgerd about the register", "say Ragna is buried", "give Dagny's regards to Hild".
  const told = tellLine(sim, line, afoot);
  if (told === null) return;
  line = told;
  // "Climb the great fir", "search the hold": about a landmark, where one stands.
  if (greatHands.line?.(sim, line, afoot)) return;
  // "Buy two draughts", "sell all the pelts".
  if (orderLine(sim, line, afoot) || tradeLine(sim, line, afoot)) return;
  // ...and said in the yard of one, or anywhere else.
  if (indoors?.line(sim, line)) return;
  // "How is the country doing?", "what does this place need?", "mend the roof", "follow the road".
  if (countryOf(sim)?.line(sim, line)) return;
  if (settleLine(sim, line)) return;
  // "Claim health": a reward for renown.
  if (rewardLine(sim, line)) return;
  // "Make mittens", "what can I make from the hide?": made of what the country gives.
  if (makeLine(sim, line, afoot)) return;
  // "What does the resin do?", "what goes with frostcaps?": asked of what the hero knows.
  line = brewLine(sim, line);
  // "Watch the herd", where one is going by a ridge off.
  const far = rareLine(sim, line);
  if (far === null) return;
  line = far;
  // "Where do the deer sleep?", "set a snare", "cut a hole in the ice": about the wild's animals.
  line = wildLine(sim, line);
  // "Look at the ridge", "climb the hill", "follow the river down", "where is the nearest mere?"
  const land = landLine(sim, line);
  if (land === null) return;
  line = land;
  // "Frost the river", "thaw the box", "light the floor": a spell, by what it does.
  line = spellLine(sim, line);
  const which = /^\s*(?:cast|use|say)\s+(?:the\s+)?(\w+)(?:\s+spell)?\s+(?:at|on|over|to)\s*$/i.exec(line)?.[1].toLowerCase();
  if (which && sim.p.spells.includes(which)) return chooseAim(sim, which);
  if (/^\s*cast(?:\s+(?:a\s+)?(?:spell|magic))?[.!]*\s*$/i.test(line) && sim.p.spells.length && sim.content.spellwork) return chooseSpell(sim);
  if (/^\s*(?:(?:my |list |show |show me |what are my |what )?(?:my )?(?:spells?|magic|spell ?book)|what (?:do|does|can|will) (?:my |the )?(?:spells?|flame|frost|light|mend|ward)(?: spells?)? do)[.?! ]*$/i.test(line) && sim.p.spells.length) return void sim.say(spellPage(sim));
  // "Will it snow?", "what's the weather doing?", "wait out the storm": about the weather.
  line = skyLine(sim, line);
  if (placeAsked(sim, line)) return;
  // Something asked of one person, who is not here, is not answered by another.
  const of = /^\s*(?:ask|tell)\s+([a-z]+)\s+\S/i.exec(line);
  const whom = of && sim.parser.nounOf(of[1].toLowerCase());
  if (whom && Object.values(sim.content.chars).some((ch) => ch.nouns[0] === whom && ch.name.toLowerCase().split(/[^a-z]+/).includes(whom)) && !find(sim, whom)) {
    // (Whoever is standing by may know where they are.)
    const by = nearestChar(sim);
    const who = Object.values(sim.content.chars).filter((ch) => ch.nouns[0] === whom);
    if (by && who.length === 1 && !whereIs(sim, who[0].id) && sim.content.common && whereabouts(sim, who[0].id, by.def.id) && sim.within(by.actor.x, by.actor.y, 90)) return command(sim, `ask ${by.def.nouns[0]} about ${whom}`, afoot);
    if (absentee(sim, [whom])) return;
  }
  if (whereAsked(sim, line, afoot)) return;
  if (menuAsked(sim, line, afoot)) return;
  if (questionAsked(sim, line, afoot)) return;
  if (mentionAsked(sim, line)) return;
  if (toldAbout(sim, line, afoot)) return;
  // "put the pelts down" is "put down the pelts" said the other way about.
  line = line.replace(/^\s*(put|set|lay)\s+(.+?)\s+down\s*$/i, '$1 down $2');
  // A pile is a thing, and to pile is a thing to do: "pile the wood by the fire".
  line = line.replace(/^\s*(?:pile|heap|stack)\s+(?!up\b)(.+?)\s+(on|onto|by|beside|in)\s/i, 'put $1 $2 ');
  typedNow = line.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).map((w) => w.replace(/'s$/, '').replace(/^'+|'+$/g, '')).filter(Boolean);
  let r = sim.parser.parse(line);
  // How many are meant, by somebody taking, dropping or putting away: "drop 3 pelts", "drop two
  // pelts", "drop all the pelts", "drop pelts". Anything else may use numbers as it likes.
  let qty: Qty = 1;
  const typed = line.toLowerCase().split(/[^a-z0-9']+/).filter(Boolean);
  const count = typed.findIndex((w) => /^\d+$/.test(w) || NUMBERS.includes(w));
  if (count >= 0) {
    const counted = sim.parser.parse(typed.filter((_, i) => i !== count).join(' '));
    if (counted.ok && COUNTED.includes(counted.verb)) {
      r = counted;
      qty = Math.max(1, /^\d+$/.test(typed[count]) ? Number(typed[count]) : NUMBERS.indexOf(typed[count]) + 1);
    }
    // ("Give Brekka six wolf pelts": how many she wants is hers to say.)
    else if (!r.ok && r.why === 'unknown' && r.word === typed[count]) r = counted;
  } else if (r.ok && COUNTED.includes(r.verb) && typed.some((w) => ALL.includes(w) || sim.parser.plural(w))) qty = 'all';
  // A word only the place's own words use ("the joists", "the old hook"): one that says which is
  // passed over, and one that says what is what the line is about, though nothing here is made of it.
  let spoken: Subject | undefined;
  if (!r.ok && r.why === 'unknown' && !looking(sim, line)) {
    const odd: string[] = [];
    let q = r as ReturnType<typeof sim.parser.parse>;
    let words = typedNow;
    while (!q.ok && q.why === 'unknown') {
      const { word } = q;
      odd.push(word);
      words = words.filter((w) => w !== word);
      q = sim.parser.parse(words.join(' '));
    }
    if (q.ok && odd.every((w) => mentioned(sim, w))) {
      const head = [...typedNow].reverse().find((w) => !sim.parser.ignored(w))!;
      // ("Give Herdis a hare" is about her, whichever of them is named last.)
      const dead = odd.find((w) => w !== head && laidHere(sim, w));
      if (dead && q.nouns.length) spoken = { word: dead, laid: true };
      else if (odd.includes(head)) spoken = { word: head, laid: laidHere(sim, head), absent: aName(sim, head) };
      r = q;
    }
  }
  if (!r.ok) {
    if (r.why === 'unknown') {
      // A word nobody knows, and nothing else, to somebody being talked to: a name, if they have anything to say to one.
      if (sim.talking && sim.isNear(sim.talking, 70) && /^\s*"?[a-z'-]{2,}(?:\s+[a-z'-]{2,})?"?[.!]?\s*$/i.test(line) && !sim.parser.nounsIn(line).length && nameGiven(sim, `my name is ${line.replace(/"/g, '').trim()}`, true)) return;
      const seen = looking(sim, line) ? described(sim) : null;
      if (!seen && mentioned(sim, r.word) && !looking(sim, line)) return onlySpoken(sim, r.word);
      sim.say(seen ?? sim.text(mentioned(sim, r.word) ? 'nothingSpecial' : 'unknownWord', r.word));
    }
    else if (r.why === 'noverb') {
      // To somebody being talked to, naming a thing is asking about it.
      const with_ = sim.talking && sim.isNear(sim.talking, 60) ? sim.content.chars[sim.talking] : undefined;
      if (DIRS[r.nouns[0]]) goWay(sim, r.nouns[0]);
      else if (with_) command(sim, `ask ${with_.nouns[0]} about ${r.nouns.join(' ')}`, afoot);
      // A thing here, named and no more, is looked at.
      else if (r.nouns.length === 1 && find(sim, r.nouns[0])) command(sim, `look at ${line.trim()}`, afoot);
      else sim.say(sim.text('noVerb'));
    }
    return;
  }
  // "It" is whatever was last named, in this room: "look at the box", then "open it".
  // A thing named twice over ("lay a fire in the hearth") is named once.
  // So is one thing named by two of its names ("the tally stone").
  const same = (a: string, b: string): boolean => {
    const x = find(sim, a);
    const y = find(sim, b);
    return !!x && !!y && x.k === 'thing' && y.k === 'thing' && x.def === y.def;
  };
  // (Asking somebody about themselves names them twice, and means to.)
  let nouns = r.nouns.filter((n, i) => i === 0 || r.verb === 'ask' || r.verb === 'tell' || (r.verb === 'cast' && i === 1) || (n !== r.nouns[i - 1] && !same(n, r.nouns[i - 1])));
  if (!nouns.length && !spoken && sim.it.length && typed.some((w) => w === 'it' || w === 'them')) nouns = sim.it;
  // "Take the wood", and then "put it on the fire".
  else if (nouns.length === 1 && sim.it.length === 1 && sim.it[0] !== nouns[0] && ['use', 'give', 'drop', 'store'].includes(r.verb) && typed[1] === 'it') nouns = [sim.it[0], nouns[0]];
  else if (nouns.length) sim.it = nouns.filter((n) => !DIRS[n]);
  let { verb } = r;
  // "Help Halla" is lending her a hand; "help" alone is how to play.
  if (verb === 'help' && nouns.length) verb = 'aid';
  // Somebody named by another of their names ("the woman", "his mother") answers rules written
  // for them by their own ("give ember kneeler").
  aliases.clear();
  for (const n of nouns) {
    const t = find(sim, n);
    if (t?.k === 'char' || t?.k === 'enemy') aliases.set(n, t.def.nouns);
  }
  // "Take the bottle to Marta" is giving it to her; "leave the silver on the anvil" is putting it there.
  if (verb === 'take' && nouns.length === 2 && carriedItem(sim, nouns[0]) && find(sim, nouns[1])?.k === 'char') verb = 'give';
  if (verb === 'leave' && nouns.length === 2) verb = 'use';
  // "Give Odd the ore" is "give the ore to Odd", and "give the ore" is that too, with Odd the one here to take it:
  // a rule for it need only be written the one way.
  if (verb === 'give') nouns = giving(sim, nouns);
  // "Look at my ring": the one carried, whatever else here answers to the word.
  if (verb === 'look' && nouns.length === 1 && typed.includes('my') && !sim.isDark()) {
    const own = carriedItem(sim, nouns[0]);
    if (own) return void sim.say(sim.lookOf(own.def));
  }
  if (['look', 'read', 'listen'].includes(verb) && !sim.isDark()) eye(sim, nouns);
  // A runeword does its work first; the room may then react to having heard it. It can be typed
  // bare ("veth") or spoken ("say veth", "shout veth").
  const words = Object.values(sim.content.words);
  // "Say veth to the box" is the word said, whatever it is said to.
  const word = words.find((w) => w.verb === verb) ?? (SPEAKING.includes(verb) && nouns.length ? words.find((w) => w.verb === nouns[0]) : undefined);
  if (word) {
    // What saying it here would mean can be weighed before it is said: a room may answer the
    // thought of it ("say sol"), and then the word stays unspoken and costs nothing.
    // In a fight a word is for the foe: whatever is lying about (a box in the ice) is passed over.
    let rules = fighting(sim) ? (sim.room.rules ?? []).filter((x) => !x.find) : sim.room.rules;
    // Said to something: "say veth to the door". It is that which answers, and not whatever else is near.
    const to = fighting(sim) && word.kind !== 'reveal' ? null : spoken ?? named(sim, nouns.filter((n) => n !== word.verb));
    const known = sim.p.words.includes(word.id) && !((sim.p.cd[word.id] ?? 0) > 0);
    if (to) {
      rules = rules?.filter((x) => !elsewhere(sim, x, to));
      // What the word would do to it is done from beside it.
      const at = afoot && known ? reach(sim, rules, 'say', [word.verb]) ?? reach(sim, rules, word.verb, []) : null;
      if (at) return sim.approach(at, line);
      if (known && goTo(sim, to, afoot ? line : null)) return;
    }
    if (sim.p.words.includes(word.id) && fire(sim, rules, 'say', [word.verb])) return;
    // Where the room has nothing to say to it, what the word did is said: in a box when nothing
    // is about to be held or struck by it, and in passing when something is.
    const spokenNow = invoke(sim, word);
    // What the place always says to the word gives way to what the thing it was said to makes of it.
    if (to) rules = rules?.filter((x) => !passing(sim, x, to));
    // Whatever the place says to it, what the word did to whatever is about is seen, and said.
    const calm = !sim.rs.actors.some((a) => hostile(sim, a)) && !sim.rs.shots.some((s) => s.held);
    const said = spokenNow && (fire(sim, rules, word.verb, []) || (!!to && matter(sim, word.verb, to)));
    // (Whoever it sent off for good has not only flinched.)
    if (said && touched && word.struck && sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead')) sim.note(word.struck);
    if (spokenNow && !said) {
      // An arrow on its way, stopped in the air, is said to have been.
      const arrow = sim.rs.shots.some((s) => s.held && s.from === 'enemy' && s.kind === 'arrow');
      if (calm && word.bare) sim.say(word.bare);
      // Nothing near enough for it to touch is not said to have been touched.
      else sim.note(`${(touched || arrow ? word.struck : word.bare) ?? word.struck ?? `${word.verb.toUpperCase()}!`}${arrow ? ` ${sim.text('arrowHeld')}` : ''}`);
    }
    return;
  }
  // A spell goes at whatever is named, and at nothing else.
  const spell = verb === 'cast' && nouns[0] && sim.content.spells[nouns[0]] ? nouns[0] : null;
  if (spell && !sim.p.spells.includes(spell)) return void sim.say(sim.text('noSpell'));
  if (spell && (spoken || nouns.length > 1) && castNamed(sim, spell, nouns.slice(1), spoken, afoot ? line : null)) return;
  // Something the place only speaks of has no rules of its own: what it is made of answers, or the game's last word on the verb.
  if (spoken) {
    if (leftFor(sim, r.verb, nouns, spoken)) return;
    if (byNature(sim, verb, nouns, null, spoken)) return;
    if (fire(sim, sim.content.rules.filter((x) => lastWord(x, verb, [spoken!.word])), verb, [spoken.word])) return;
    return onlySpoken(sim, spoken.word);
  }
  const walk = afoot && verb !== 'look';
  const nearer = (rules: typeof sim.room.rules): boolean => {
    const at = walk ? reach(sim, rules, verb, nouns) : null;
    if (at) sim.approach(at, line);
    return !!at;
  };
  // A spell is cast first, and then what it was cast at may answer it, as a runeword's
  // surroundings do: the cost is paid either way, and a spell that cannot be cast does nothing.
  // Somebody who names a spell across the picture is walked to whatever would answer it first.
  if (spell) {
    if (nearer(sim.room.rules)) return;
    // A healing is weighed before it is spent: a place may have somebody in it who is meant by it,
    // and it is only ever the one who says it who is healed.
    if (sim.content.spells[spell].kind === 'heal') {
      if (fire(sim, sim.room.rules, 'heal', nouns.slice(1).filter((n) => n !== 'self'))) return;
    }
    const rules = fighting(sim) ? (sim.room.rules ?? []).filter((x) => !x.find) : sim.room.rules;
    if (cast(sim, spell) && !fire(sim, rules, 'cast', [spell])) castCold(sim, spell);
    return;
  }
  // KNOCK, with a door here to knock on.
  if (verb === 'knock' && !nouns.length) {
    const at = sim.things().find((t) => t.nouns.includes('door') || t.nouns.includes('hut'));
    if (at) nouns = [at.nouns.includes('door') ? 'door' : 'hut'];
  }
  // Tasting, smelling and brewing what grows wild (Content.brew): the same wherever it is done.
  if (brewCommand(sim, verb, nouns, walk ? line : null)) return;
  // Something that stands here is followed for itself, whatever has become of the prints.
  if (verb === 'follow' && nouns.length && find(sim, nouns[0])?.k === 'enemy' && (personal(sim, verb, nouns) || byNature(sim, verb, nouns, null))) return;
  if (nearer(sim.room.rules) || fire(sim, sim.room.rules, verb, nouns)) return;
  // Something here would answer it, from nearer than the player can get. (A way on is walked to for itself.)
  if (sim.far && verb !== 'look' && verb !== 'enter' && reach(sim, sim.room.rules, verb, nouns)) return void sim.say(sim.text('cannotNear'));
  if (leftFor(sim, r.verb, nouns)) return;
  // Watching, snaring, fishing and the rest of what lives wild (Content.wildlife).
  if (wildCommand(sim, verb, nouns, walk ? line : null)) return;
  if (builtin(sim, verb, nouns, walk ? line : null, qty)) return;
  // The game's own rules for this, then what the person it is done to makes of it, and only then
  // the game's last word on the verb ("Nobody here wants it.").
  // A rule is the last word on this line where every pattern of it that fits the line fits anything ("give * *").
  // Between the two comes what the thing is made of.
  const last = (r: Rule): boolean => lastWord(r, verb, nouns);
  // "Pray", "say a few words", "close his eyes", over somebody who lies here; "kneel", before something wild that stands and looks.
  if (!nouns.length && ['pray', 'bury', 'cover', 'bow'].includes(verb)) {
    const near = sim.rs.actors.filter((a) => a.kind === 'enemy' && (a.act === 'dead' ? sim.within(a.x, a.y, 90) : verb !== 'bury' && (sim.content.enemies[a.ref]?.ai === 'prey' || !!sim.content.enemies[a.ref]?.does?.[verb]))).map((a) => ({ a, w: a.act !== 'dead' ? sim.content.enemies[a.ref].nouns[0] : sim.content.enemies[a.ref].undead ? 'bones' : 'body' }))[0];
    if (near && !sim.rs.actors.some((a) => a.kind === 'npc')) typedNow.push(near.w), (nouns = [sim.parser.nounOf(near.w) ?? near.w]);
  }
  // "Say the winter is over", with somebody there to say it to.
  const aloud = verb === 'say' && /^\s*say\s+(?:that\s+)?((?:\S+\s+){2,}\S+)\s*$/i.exec(line)?.[1];
  const hearer = aloud ? nearestChar(sim) : null;
  if (hearer && sim.within(hearer.actor.x, hearer.actor.y, 110)) return command(sim, `tell ${hearer.def.nouns[0]} that ${aloud}`, afoot);
  if (natural(sim, verb, nouns, walk ? line : null)) return;
  if (personal(sim, verb, nouns)) return;
  if (byNature(sim, verb, nouns, null, undefined, true)) return;
  // Something to be done to a thing that is not here at all.
  if (nouns.length && sim.content.matter?.kinds.thing.says[verb] && !ABOUT_FIRE.includes(nouns[0]) && !nouns.some((n) => find(sim, n))) return void sim.say(sim.text('notHere'));
  if (fire(sim, sim.content.rules.filter(last), verb, nouns)) return;
  const fb = sim.content.fallbacks;
  sim.say(fb[Math.floor(sim.rand() * fb.length)] ?? '...');
}
