// What can be made of what the country gives (Content.make): clothes sewn at a fire out of skins,
// arrows, a few things for a house, and what the trapper and the smith will make for whoever
// brings them the stuff of it. There is nothing to learn first and no skill to it: anything in the
// pack that something could be made of says so, and says what is still wanting. What is made is
// kept small in number and does something of its own; none of it is needed by any story.

import { brewable } from './brew';
import { feed, fireNear } from './cold';
import { threat } from './combat';
import { countryAt } from './frontier';
import { gainSkill, hasPerk, sparing } from './growth';
import { hearthOf, houseFlag, houseIn, houseKey, houses, partOf } from './home';
import { mix, stream } from './noise';
import { all } from './rules';
import type { Sim } from './sim';
import type { ChoiceRow, Content, MakeDef, MakeRecipe, MakeStuff, ThingDef } from './types';

const def = (sim: Sim): MakeDef | undefined => sim.content.make;

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const listed = (parts: string[], and = 'and'): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${and} ${parts[parts.length - 1]}`);
/** Say it, and that is the line answered. */
const said = (sim: Sim, text: string): true => (sim.say(text), true);

/** Is the player in a house of their own? */
export const atHome = (sim: Sim): boolean => !!houseIn(sim);
/** At the bench in the workshop of one, where it can be seen to make things, and there is less to throw away. */
export const atBench = (sim: Sim): boolean => atHome(sim) && partOf(sim.state.room) === 'shop';

/** Something kept about the house that is meant by "home": and the same, set. */
const kept = (sim: Sim, what: string): number => Number((hearthOf(sim) && houseFlag(sim.state.flags, hearthOf(sim)!, what)) ?? 0);
const keep = (sim: Sim, what: string, to: number | boolean): void => void (sim.state.flags[houseKey(sim.state.flags, hearthOf(sim)!, what)] = to);

/** Work at home that has been done, by what it is. */
const built = (sim: Sim, work: string): boolean => !!hearthOf(sim) && !!houseFlag(sim.state.flags, hearthOf(sim)!, `done.${work}`);

/** How many of a thing there are to be used: not one that is worn; and at home, the wood on the stack too. */
function have(sim: Sim, item: string): number {
  const own = Math.max(0, (sim.p.inv[item] ?? 0) - (sim.onPerson(item) ? 1 : 0));
  return own + (item === sim.content.cold?.fuel && atHome(sim) ? kept(sim, 'wood') : 0);
}

/** Use up some of a thing: out of the pack first, then off the stack. */
export function spend(sim: Sim, item: string, n: number): void {
  const own = Math.min(n, sim.p.inv[item] ?? 0);
  if (own) sim.lose(item, own);
  if (own < n) keep(sim, 'wood', Math.max(0, kept(sim, 'wood') - (n - own)));
}

/** What a recipe takes: one less of whatever it takes two or more of, at a bench; or an armful less of wood, to a sparing hand. */
export const takes = (sim: Sim, r: MakeRecipe): Record<string, number> =>
  Object.fromEntries(Object.entries(r.of).map(([id, n]) => [id, n > 1 && !r.by && !r.work && atBench(sim) ? n - 1 : id === sim.content.cold?.fuel ? sparing(sim, n) : n]));

/** What a recipe still wants, by item: how many more of each. */
export const wanting = (sim: Sim, r: MakeRecipe): [string, number][] =>
  Object.entries(takes(sim, r)).map(([id, n]): [string, number] => [id, n - have(sim, id)]).filter(([, n]) => n > 0);

/** The things a recipe takes, in words: "2 hareskins and a deer hide". */
export const parts = (sim: Sim, r: MakeRecipe): string => listed(Object.entries(takes(sim, r)).map(([id, n]) => sim.named(id, n)));

/** Is it something to be worn and kept, and not used up? */
const keeps = (sim: Sim, r: MakeRecipe): boolean => ['gear', 'wrap', 'trinket', 'bow', 'weapon'].includes(sim.content.items[r.id]?.kind ?? '') || !!sim.content.items[r.id]?.carry || !!sim.content.items[r.id]?.bed;

/** Has it been made already, where one is all anybody wants? */
function got(sim: Sim, r: MakeRecipe): boolean {
  if (r.work) return built(sim, r.id);
  if (r.edge) return !!sim.p.temper?.rime;
  return keeps(sim, r) && (sim.p.inv[r.id] ?? 0) > 0;
}

/** Is this something that things are made of (firewood, which is for burning, only besides)? */
export function isStuff(c: Content, item: string): boolean {
  return item !== c.cold?.fuel && !!c.make?.recipes.some((r) => r.of[item]);
}

/** What of the pack could be made into something. */
const stuff = (sim: Sim): string[] => Object.keys(sim.p.inv).filter((id) => isStuff(sim.content, id) && have(sim, id) > 0);

/** The recipes something carried could go into (or one of these things, if any are given), the ones that want nothing first. */
function open(sim: Sim, of: string[] = stuff(sim)): MakeRecipe[] {
  const list = def(sim)!.recipes.filter((r) => of.some((id) => r.of[id]) && !got(sim, r) && !(r.work && !houses(sim.state.flags).length));
  return [...list].sort((a, b) => wanting(sim, a).length - wanting(sim, b).length);
}

/** Can things be made here and now: a fire, quiet, and something to make them of? */
export function makeHere(sim: Sim): boolean {
  return !!def(sim) && (atBench(sim) || fireNear(sim, undefined, true)) && open(sim).some((r) => !r.by && !wanting(sim, r).length);
}

// ---------------------------------------------------------------------------------------------
// Choosing

/** What a recipe is, does and takes, and what it still wants: the head of its own page. */
export function about(sim: Sim, r: MakeRecipe): string {
  const w = def(sim)!.words;
  const short = wanting(sim, r);
  const takes = `It takes ${parts(sim, r)}${r.by ? `, and ${r.by.silver} silver` : ''}.`;
  return `${r.label}. ${r.why} ${takes}${short.length ? ` ${w.want.replace('%s', listed(short.map(([id, n]) => sim.named(id, n))))}` : ''}`;
}

const who = (sim: Sim, r: MakeRecipe): string => sim.content.chars[r.by!.who]?.name.replace(/ .*/, '') ?? r.by!.who;

/** One recipe as a row of the list, with what can be done about it under it. */
function row(sim: Sim, r: MakeRecipe): ChoiceRow {
  const w = def(sim)!.words;
  const short = wanting(sim, r);
  const line = `make ${r.names[0]}`;
  const go: ChoiceRow[] = short.length
    ? [{ label: w.whereFrom, line: `where from ${short[0][0]}` }]
    : [{ label: r.by ? w.goBy.replace('%s', who(sim, r)) : r.work ? w.goWork : w.go, line }];
  return { label: `${r.label}${r.by ? ` (${who(sim, r)})` : ''}${short.length ? '' : ' *'}`, title: about(sim, r), rows: [...go, { label: w.notNow }] };
}

/** Put up the list of what could be made: of everything carried, or only of these things. */
function choose(sim: Sim, of?: string[]): true {
  const w = def(sim)!.words;
  const rows = open(sim, of).map((r) => row(sim, r));
  if (!of && brewable(sim)) rows.push({ label: w.brew, line: 'brew' });
  if (!rows.length) return said(sim, of?.length ? w.nothingWith.replace('%s', listed(of.map((id) => sim.named(id, 1, true)))) : w.nothing);
  sim.emit({ t: 'choose', title: of?.length === 1 ? w.pickOf.replace('%s', sim.named(of[0], 1, true)) : w.pick, rows });
  return true;
}

// ---------------------------------------------------------------------------------------------
// Making

/** Put on what has just been made, if nothing is worn there. True if it went on. */
function putOn(sim: Sim, id: string): boolean {
  const p = sim.p;
  const it = sim.content.items[id];
  if (it?.kind === 'gear' && it.slot && !p.gear?.[it.slot]) return (p.gear = { ...p.gear, [it.slot]: id }), true;
  if (it?.kind === 'wrap' && !p.wrap) return (p.wrap = id), true;
  return p.trinket === id;
}

/** Make one of these, if it can be made here and now; and if not, say what is wanting. */
function make(sim: Sim, r: MakeRecipe, line: string | null): true {
  const m = def(sim)!;
  const w = m.words;
  const p = sim.p;
  const f = sim.state.flags;
  if (got(sim, r)) return said(sim, r.work ? w.workDone : r.edge ? w.edgeDone : w.haveOne.replace('%s', sim.named(r.id, 1, true)));
  if (r.work && !houses(f).length) return said(sim, w.noHome);
  const short = wanting(sim, r);
  if (short.length) {
    const from = short.map(([id]) => w.from[id]).filter(Boolean)[0] ?? '';
    return said(sim, `It takes ${parts(sim, r)}${r.by ? `, and ${who(sim, r)} to make it` : ''}. ${w.want.replace('%s', listed(short.map(([id, n]) => sim.named(id, n))))}${from ? ` ${from}` : ''}${r.or ? ` ${r.or}` : ''}`);
  }
  if (r.by) {
    const by = r.by;
    const actor = sim.rs.actors.find((a) => a.kind === 'npc' && a.ref === by.who);
    if (!actor) return said(sim, w.notBy.replace(/%s/g, who(sim, r)).replace('%n', String(by.silver)));
    if (line && !sim.isNear(by.who, 60)) {
      sim.approach({ x: actor.x, y: actor.y, d: 44 }, line);
      return true;
    }
    const name = sim.content.chars[by.who]!.name;
    if (by.if && !all(sim, by.if)) return sim.say(by.not ?? w.busy, name), true;
    if (r.edge && sim.content.items[p.weapon ?? '']?.kind !== 'weapon') return sim.say(w.noBlade, name), true;
    if (p.gold < by.silver) return sim.say(by.short.replace('%n', String(by.silver)), name), true;
    p.gold -= by.silver;
  } else {
    if (sim.rs.actors.some((a) => threat(sim, a))) return said(sim, w.busy);
    if (r.work) {
      if (!atHome(sim)) return said(sim, w.notHome);
    } else if (!atBench(sim) && !fireNear(sim, undefined, true)) {
      // A fire in sight is walked to first, and the line said again there.
      const near = (x: number, y: number): number => Math.hypot(x - p.x, (y - p.y) * 2);
      const flame = line && Number(f.stilled ?? 0) <= sim.state.tick ? [...sim.scene().flames].sort((a, b) => near(a.x, a.y) - near(b.x, b.y))[0] : undefined;
      if (!flame) return said(sim, w.noFire);
      sim.approach({ x: flame.x, y: Math.max(flame.y + 8, sim.scene().walkTop + 2), d: 40 }, line!);
      return true;
    }
  }
  for (const [id, n] of Object.entries(takes(sim, r))) spend(sim, id, n);
  if (!r.by) {
    // An hour's work, by a fire that is kept in the while.
    feed(sim, sim.state.tick + m.time + 200);
    smokeSettle(sim);
    sim.passTime(atBench(sim) ? m.time / 2 : m.time);
    if (!r.work && !atBench(sim)) f['hero.pose'] = 'sit';
  }
  sim.sound('take');
  // What somebody else makes for the player is no practice.
  if (!r.by) gainSkill(sim, 'craft', r.work ? 20 : f[`made.${r.id}`] ? 8 : 14);
  f[`made.${r.id}`] = Number(f[`made.${r.id}`] ?? 0) + 1;
  sim.award(`made.${r.id}`, 2);
  if (r.work) {
    keep(sim, `done.${r.id}`, true);
    return said(sim, r.done);
  }
  if (r.edge) {
    p.temper = { weapon: 0, armor: 0, ...p.temper, rime: true };
    return said(sim, r.done);
  }
  // What is used up as it is used, a practised hand turns out two for one.
  const twice = !r.by && !keeps(sim, r) && hasPerk(sim, 'goodmeasure');
  sim.give(r.id, (r.n ?? 1) * (twice ? 2 : 1));
  let text = r.done + (twice ? ` ${w.twice}` : '');
  if (p.inv[r.id] && putOn(sim, r.id)) text += ` ${/^pair of /.test(sim.content.items[r.id].name) ? w.putonPair : w.puton}`;
  else if (sim.content.items[r.id]?.arrow && !p.nock && Object.keys(p.inv).some((id) => sim.content.items[id]?.kind === 'bow')) {
    p.nock = r.id;
    text += ` ${w.nocked}`;
  }
  return said(sim, text);
}

/** The same, asked for by a rule: by the recipe's id. */
export function makeById(sim: Sim, id: string): void {
  const r = def(sim)?.recipes.find((x) => x.id === id);
  if (r) make(sim, r, null);
}

// ---------------------------------------------------------------------------------------------
// Typed

const MAKE = 'make|craft|sew|stitch|fashion|knit|fletch|weave|carve|build|construct|assemble|create|forge|put together|sew up|make up';
/** Of those, the ones that say nothing else. ("Knit" is Tova's.) */
const CRAFT = /\b(?:craft|sew|stitch|fletch|weave|carve|forge) /;
/** Little words at the front of what is to be made, and what trails after it. */
const LEAD = /^(?:(?:me|myself|us|up|a|an|the|some|my|one|another|more|new|few|two|pair|couple|set|bundle|of|good|warm|proper|\d+)\s+)+/;
const TAIL = /\s+(?:please|now|here|for me|for myself|(?:at|by|over|beside|on) (?:the|this|my|a) (?:fire|hearth|campfire|forge))$/;

const plain = (s: string): string => {
  let t = s.toLowerCase().replace(/-/g, ' ').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  for (let was = ''; was !== t; ) (was = t), (t = t.replace(TAIL, ''));
  return t;
};

/** The recipes a phrase names: "a pair of fur mittens", "arrows" (which may be more than one). */
function namedBy(sim: Sim, phrase: string): MakeRecipe[] {
  const t = plain(phrase).replace(LEAD, '');
  if (!t) return [];
  let best = 0;
  let out: MakeRecipe[] = [];
  for (const r of def(sim)!.recipes)
    for (const n of r.names) {
      if (t !== n && !t.endsWith(` ${n}`)) continue;
      if (n.length > best) (best = n.length), (out = [r]);
      else if (n.length === best && !out.includes(r)) out.push(r);
    }
  return out;
}

/** The things carried that a phrase names and that something could be made of: "the hide" is any hide there is. */
function stuffNamed(sim: Sim, phrase: string): string[] {
  const nouns = sim.parser.nounsIn(phrase);
  const c = sim.content;
  // Its own name first; and only then a word it shares with others.
  const own = Object.keys(sim.p.inv).filter((id) => c.make!.recipes.some((r) => r.of[id]) && nouns.includes(c.items[id]?.nouns[0]));
  return own.length ? own : stuff(sim).filter((id) => c.items[id]?.nouns.some((n) => nouns.includes(n)));
}

const SOMETHING = /^(?:something|anything|things|a thing|stuff|clothes|clothing|gear|it|this|that|them|)(?: (?:warm|useful|warmer|better|to wear))?$/;

/**
 * A line about making things: "make mittens", "sew a hood from the fox pelt", "what can I make",
 * "what could the hide become", "ask Brekka to make a cloak". True if it was answered here; a line
 * that names nothing that can be made is left for whatever else MAKE and BUILD might mean.
 */
/** "Buy a cloak", of whoever is here to make one, is asking them to make it. */
export function orderLine(sim: Sim, line: string, afoot = false): boolean {
  const bought = def(sim) && /^(?:buy|order) (?:an? |the |some |my )?(.+?)(?: from (?:\w+))?$/.exec(plain(line));
  // (What somebody has ready made is bought, and not ordered.)
  const sold = (id: string): boolean => sim.content.rules.some((r) => [r.on].flat().includes(`buy ${sim.content.items[id]?.nouns[0] ?? id}`));
  const theirs = bought ? namedBy(sim, bought[1]).find((r) => r.by && !sold(r.id) && sim.rs.actors.some((a) => a.kind === 'npc' && a.ref === r.by!.who)) : undefined;
  return !!theirs && make(sim, theirs, afoot ? line : null);
}

export function makeLine(sim: Sim, line: string, afoot = false): boolean {
  const m = def(sim);
  if (!m) return false;
  const w = m.words;
  const t = plain(line);
  const again = afoot ? line : null;
  const from = /^where from (\w+)$/.exec(t);
  if (from && w.from[from[1]]) return (sim.state.flags[`sought.${from[1]}`] = true), said(sim, w.from[from[1]]);

  const what = /^what (?:else )?(?:can|could|should|shall|might|do) (?:i|we|you) (?:make|craft|sew|build|do)(?: (?:from|out of|of|with|using) (.+))?$/.exec(t);
  if (what || /^(?:recipes|crafting|craft|making|what can be made)$/.test(t)) {
    const of = what?.[1] && !/^(?:this|these|it|that|all this|all of this|what i have|what i've got|my things)$/.test(what[1]) ? what[1] : '';
    // "What can I do with the bones" is anybody's question; only what things are made of is answered here.
    if (of) {
      const ids = stuffNamed(sim, of);
      return ids.length ? choose(sim, ids) : /\bdo\b/.test(t) ? false : ofNothing(sim, of);
    }
    if (what && / do$/.test(t)) return false;
    return !stuff(sim).length && Object.keys(sim.content.brew?.plants ?? {}).some((id) => sim.p.inv[id]) ? false : choose(sim);
  }
  const become = /^what (?:can|could|would|might|will) (?:the |a |an |my |this |these |those )?(.+?) (?:become|be made into|be made in to|make|go into|be turned into|be used for|turn into)$/.exec(t) ?? /^what (?:can|could) be made (?:from|out of|of|with) (.+)$/.exec(t);
  if (become) {
    const ids = stuffNamed(sim, become[1]);
    return ids.length ? choose(sim, ids) : ofNothing(sim, become[1]);
  }
  // "Ask Odd for a rime edge" is asking him to make one: of him, and only for what is his to make.
  const wanted = /^ask (\w+) for (?:an? |the |some |my )?(.+)$/.exec(t);
  const his = wanted ? namedBy(sim, wanted[2]).find((r) => r.by && sim.content.chars[r.by.who]?.nouns.includes(sim.parser.nounsIn(wanted[1])[0])) : undefined;
  if (his) return make(sim, his, again);
  const into = /^(?:make|turn|sew|craft|cut|work|fashion) (.+?) into (.+)$/.exec(t) ?? /^use (.+?) to (?:make|craft|sew|build) (.+)$/.exec(t);
  const does = new RegExp(`^(?:(?:ask|get|have|tell) (?:\\w+) (?:to )?)?(?:please )?(?:${MAKE})(?: (.*))?$`).exec(t);
  if (!into && !does) return false;
  const [thing, of] = into ? [into[2], into[1]] : (does![1] ?? '').split(/(?:^|\s+)(?:from|out of|with|using)\s+|\s+of\s+(?=the |my |this |a )/, 2);
  const which = namedBy(sim, thing ?? '');
  if (!which.length) {
    // Words that are only ever about making are answered; "make" and "build" may be about something else.
    if (!SOMETHING.test((thing ?? '').trim())) return !!thing && CRAFT.test(t) && said(sim, w.unknown);
    // "Make something of it": of what is named, or of whatever there is.
    if (of && !/^(?:it|this|these|that|them)$/.test(of)) {
      const ids = stuffNamed(sim, of);
      return ids.length ? choose(sim, ids) : ofNothing(sim, of);
    }
    return choose(sim);
  }
  if (which.length === 1) return make(sim, which[0], again);
  // A name that does for more than one: the one there is the stuff for, or a choice.
  const ready = which.filter((r) => !wanting(sim, r).length);
  if (ready.length === 1) return make(sim, ready[0], again);
  sim.emit({ t: 'choose', title: w.pick, rows: which.map((r) => row(sim, r)) });
  return true;
}

/** Asked what could be made of a thing that is not carried, or that nothing is made of. */
function ofNothing(sim: Sim, phrase: string): boolean {
  const nouns = sim.parser.nounsIn(phrase);
  const m = def(sim)!;
  const id = Object.keys(sim.content.items).find((x) => nouns.includes(sim.content.items[x].nouns[0]) && m.recipes.some((r) => r.of[x]));
  if (!id) return false;
  sim.say(`${m.words.notCarried.replace('%s', sim.named(id, 1))} ${usesOf(sim, id)}${m.words.from[id] ? ` ${m.words.from[id]}` : ''}`);
  return true;
}

// ---------------------------------------------------------------------------------------------
// What is told of it

/** "It could go into fur mittens, a hood or hide boots." */
function usesOf(sim: Sim, id: string): string {
  const m = def(sim);
  const into = m?.recipes.filter((r) => r.of[id] && !got(sim, r) && !(r.work && !houses(sim.state.flags).length)) ?? [];
  return into.length ? m!.words.uses.replace('%s', listed(into.map((r) => r.label[0].toLowerCase() + r.label.slice(1)), 'or')) : '';
}

/** What of a thing carried, said after its own look: what it could be made into. */
export function makeLook(sim: Sim, id: string): string {
  return def(sim) && isStuff(sim.content, id) && (sim.p.inv[id] ?? 0) > 0 ? usesOf(sim, id) : '';
}

/** The first of anything that things are made of is told of as it is come by; and each is kept in the journal. */
export function makeGiven(sim: Sim, id: string): void {
  const m = def(sim);
  if (!m || !isStuff(sim.content, id)) return;
  const f = sim.state.flags;
  f[`make.seen.${id}`] = true;
  // What only grows is brewed as well, and says so for itself.
  if (f['make.first'] || sim.content.brew?.plants[id]) return;
  f['make.first'] = true;
  sim.note(m.words.first);
}

/** The journal's account of what can be made: of whatever has been come by so far. */
export function makeJournal(sim: Sim): string[] {
  const m = def(sim);
  if (!m) return [];
  const f = sim.state.flags;
  const known = m.recipes.filter((r) => Object.keys(r.of).some((id) => isStuff(sim.content, id) && !sim.content.brew?.plants[id] && f[`make.seen.${id}`]) && !(r.work && !houses(f).length));
  if (!known.length) return [];
  return [m.words.journal, ...known.map((r) => `  ${r.label}${r.by ? ` (${who(sim, r)}, ${r.by.silver} silver)` : ''}: ${parts(sim, r)}${f[`made.${r.id}`] ? ' - made' : ''}`), ''];
}

/** LOOK's mention of what lies about here to be made something of. */
export function makeAbout(sim: Sim): string {
  const m = def(sim);
  if (!m) return '';
  const seen = [...new Set(sim.things().filter((t) => t.id.startsWith('lie.')).map((t) => t.take!))];
  const said = seen.map((id) => {
    const s = [...m.lie, ...m.under].find((x) => x.item === id);
    return s ? s.here[[...sim.state.room].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % s.here.length] : '';
  });
  return said.filter(Boolean).join(' ');
}

/** Something that lay here once and is not to be had now: said why. */
export function makeMissing(sim: Sim, noun: string | undefined): string {
  const m = def(sim);
  const t = m && noun && (sim.room.things ?? []).find((x) => x.id.startsWith('lie.') && x.nouns.includes(noun));
  return t ? m!.words.gone[t.take!] ?? '' : '';
}

// ---------------------------------------------------------------------------------------------
// Where it lies

/** Room for one more thing: dice for a spot, and whether it will do. */
type Spot = (roll: () => number) => { x: number; y: number } | null;

function lay(c: Content, s: Omit<MakeStuff, 'in'>, roll: () => number, spot: Spot, id: string): ThingDef | null {
  const item = c.items[s.item];
  if (!item || roll() >= s.chance) return null;
  for (let k = 0; k < 14; k++) {
    const at = spot(roll);
    if (at) return { id, nouns: item.nouns, x: at.x, y: at.y, reach: 26, icon: s.icon, take: s.item, takeSay: s.took, look: s.look[Math.floor(roll() * s.look.length)], ...(s.regrow ? { regrow: s.regrow } : {}), ...(s.when ? { when: s.when } : {}) };
  }
  return null;
}

/** What lies about in a place in the wild, by dice of its own, added once all the rest of the place is there. */
export function lieAbout(c: Content, X: number, Y: number, kind: string | null, spot: Spot): ThingDef[] {
  const m = c.make;
  if (!m || !kind) return [];
  const roll = stream(mix(X, Y, c.frontier!.seed, 4801));
  const land = countryAt(c, X, Y)?.look;
  return m.lie.filter((s) => s.in.includes(kind) && (!s.land || s.land === land)).flatMap((s) => lay(c, s, roll, spot, `lie.${s.item}`) ?? []);
}

/** The same for a room under the ground: `k` how far down it is. */
export function lieUnder(c: Content, vault: string, X: number, Y: number, k: number, spot: Spot): ThingDef[] {
  const m = c.make;
  if (!m) return [];
  const roll = stream(mix(X, Y, c.frontier!.seed, 4817 + k * 13));
  return m.under.filter((s) => s.vault === vault).flatMap((s) => lay(c, s.first && k === 0 ? { ...s, chance: 2 } : s, roll, spot, `lie.${s.item}`) ?? []);
}

// ---------------------------------------------------------------------------------------------
// Meat in the smoke, at home

const rack = (sim: Sim): boolean => atHome(sim) && !!def(sim) && built(sim, def(sim)!.smoke.work);
const hung = (sim: Sim): number => kept(sim, 'smoke.n');

/** Bring the smoking up to date: it goes on only while the fire at home is in. Called before the fire is fed or put out. */
export function smokeSettle(sim: Sim): void {
  const f = sim.state.flags;
  if (!hung(sim)) return;
  const last = kept(sim, 'smoke.at');
  const burnt = Math.min(sim.state.tick, kept(sim, 'burns')) - last;
  if (burnt > 0) keep(sim, 'smoke.left', Math.max(0, kept(sim, 'smoke.left') - burnt));
  keep(sim, 'smoke.at', sim.state.tick);
}

/** How long the meat has still to hang, as things stand; 0 when it is done. */
function smokeLeft(sim: Sim): number {
  smokeSettle(sim);
  return kept(sim, 'smoke.left');
}

/** The meats carried that could be hung. */
const meats = (sim: Sim): string[] => Object.keys(def(sim)?.smoke.meats ?? {}).filter((id) => (sim.p.inv[id] ?? 0) > 0);

/** Hang meat in the smoke: all that is carried of it (or of one kind), as much as the rack will take. */
export function smokeHang(sim: Sim, only?: string): void {
  const m = def(sim)!;
  const w = m.words;
  const list = meats(sim).filter((id) => !only || id === only);
  if (!list.length) return sim.say(w.smokeNone);
  if (kept(sim, 'burns') <= sim.state.tick) return sim.say(w.smokeNoFire);
  // What is done already comes down before more goes up.
  if (hung(sim) && !smokeLeft(sim)) smokeTake(sim);
  let n = hung(sim);
  const put: string[] = [];
  for (const id of list) {
    let k = 0;
    while ((sim.p.inv[id] ?? 0) > 0 && n + m.smoke.meats[id] <= m.smoke.most) {
      sim.lose(id);
      n += m.smoke.meats[id];
      k++;
    }
    if (k) put.push(sim.named(id, k, true));
  }
  if (!put.length) return sim.say(w.smokeFull);
  keep(sim, 'smoke.n', n);
  keep(sim, 'smoke.left', m.smoke.time);
  keep(sim, 'smoke.at', sim.state.tick);
  sim.sound('take');
  sim.say(w.smokeHung.replace('%s', listed(put)));
}

/** Take the smoked meat down, if it is done. */
export function smokeTake(sim: Sim): void {
  const m = def(sim)!;
  const w = m.words;
  const n = hung(sim);
  if (!n) return sim.say(w.smokeEmpty);
  if (smokeLeft(sim)) return sim.say(kept(sim, 'burns') > sim.state.tick ? w.smokeNotYet : w.smokeOut);
  keep(sim, 'smoke.n', 0);
  sim.give(m.smoke.into, n);
  sim.sound('take');
  sim.award('home.smoked', 2);
  sim.say(w.smokeTaken.replace('%s', sim.named(m.smoke.into, n)));
}

/** The questions the rule language can ask of all this ({ make: … }). */
export function makeTest(sim: Sim, q: string): boolean {
  if (!def(sim)) return false;
  if (q === 'here') return makeHere(sim);
  // Something could be made by hand out of what is carried, given a fire.
  if (q === 'stuff') return open(sim).some((r) => !r.by && !r.work && !wanting(sim, r).length);
  if (q === 'meat') return rack(sim) && meats(sim).length > 0;
  if (q === 'hung') return hung(sim) > 0;
  if (q === 'smoked') return hung(sim) > 0 && smokeLeft(sim) === 0;
  // Everything there is to have one of these made: what a person's own list goes by.
  if (q.startsWith('ready:')) {
    const r = def(sim)!.recipes.find((x) => x.id === q.slice(6));
    return !!r && !got(sim, r) && !wanting(sim, r).length;
  }
  return false;
}
