// What people know, and how they come to know it (Content.tidings).
//
// The player learns things by seeing, doing and being told, and can tell them: "tell Asgerd about the
// register", "say Ragna is buried", or the row for it in the conversation menu, which offers only what
// would matter to whoever is being spoken to. Whoever is told says something to it once, and from then
// on answers out of knowing it. They pass it on: word goes along the roads from one place somebody
// lives to the next, and slowly over open country, and may come to somebody a long way off a little
// changed, and be put to the player when they next call. And people send each other word by whoever
// is going that way.
//
// All of it is kept in flags: `word.f.<fact>` when the player learned it, `word.t.<who>|<fact>` when
// somebody was told, `word.c.<x,y>|<fact>` when it was first told at a place, `word.h.<who>|<fact>`
// that they have spoken of it since, and `word.m.<from>|<to>` how far a message has got (1 carried,
// 2 given, 3 answered for).

import { threat } from './combat';
import { beaten } from './foes';
import { cellOf, depthOf, keptAt, roomOf, wildId } from './frontier';
import { placeNow } from './home';
import { roomOfWho } from './goals';
import { gainSkill, practiseOnce } from './growth';
import { contentWords, fits, formOf, weightOf, type Form } from './meant';
import { mix } from './noise';
import { all, run } from './rules';
import { byRoad, calledIn, lived, nameOf, placeOn, settled } from './settle';
import { DAY_LENGTH, type Sim } from './sim';
import type { ActorState, CharDef, ChoiceRow, Chore, EnemyDef, Tiding, TidingsDef, Topic } from './types';
import { putting } from './voice';
import { countryOf } from './works';

/** Somebody who can be told things. */
interface Listener {
  /** Who they are, for remembering by: what one of a camp of reavers is told, they all are. */
  key: string;
  id: string;
  name: string;
  /** What they are called in the middle of a sentence. */
  called: string;
  noun: string;
  topics: Record<string, Topic>;
  actor?: ActorState;
  foe: boolean;
}

const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
const num = (sim: Sim, key: string): number => Number(sim.state.flags[key] ?? 0);
const now = (sim: Sim): number => sim.state.tick + 1;
const live = (sim: Sim, t: Topic | undefined): Exclude<Topic, string>[number] | undefined => (typeof t === 'string' ? { say: t } : t?.find((b) => all(sim, b.if)));

function person(sim: Sim, def: CharDef, actor?: ActorState): Listener {
  const name = nameOf(sim, def.id).replace(/^Elder |^Old /, '');
  return { key: def.id, id: def.id, name: def.name, called: name.replace(/^(The|An?) /, (s) => s.toLowerCase()), noun: def.nouns[0], topics: def.topics ?? {}, actor, foe: false };
}
function keeper(sim: Sim, def: EnemyDef, actor: ActorState): Listener {
  return { key: sim.content.chars[def.id] ? def.id : `@${sim.state.room}`, id: def.kin ?? def.id, name: def.name, called: `the ${def.name.replace(/^the /, '')}`, noun: def.nouns[0], topics: def.topics ?? {}, actor, foe: true };
}

/** Everybody here who could be told something, whoever is being talked with first, and then the nearest. */
function listeners(sim: Sim): Listener[] {
  // (Of those who keep a gap, the one who speaks for them.)
  const last = (a: ActorState): boolean => (sim.lastBy ? (a.kind === 'npc' ? sim.content.chars[a.ref] : sim.content.enemies[a.ref])?.name === sim.lastBy : a.kind === 'npc' && a.ref === sim.talking);
  const far = (a: ActorState): number => (last(a) && sim.within(a.x, a.y, 160) ? -1 : Math.hypot(sim.p.x - a.x, (sim.p.y - a.y) * 2) + (a.kind === 'npc' ? 0 : sim.content.enemies[a.ref]?.warn ? 1000 : 2000));
  return [...sim.rs.actors].sort((a, b) => far(a) - far(b)).flatMap((a) => {
    const ch = a.kind === 'npc' ? sim.content.chars[a.ref] : undefined;
    if (ch) return ch.id === 'kneeler' || ch.nouns.includes('dog') ? [] : [person(sim, ch, a)];
    const e = a.kind === 'enemy' && a.act !== 'dead' ? sim.content.enemies[a.ref] : undefined;
    return e && (e.hail || e.leaves === 'silver') && !e.undead && !threat(sim, a) && !beaten(a) ? [keeper(sim, e, a)] : [];
  });
}

const inList = (d: TidingsDef, list: string | undefined, id: string): boolean => !!list && list.split(' ').some((w) => w === id || (w[0] === '#' && inList(d, d.groups[w.slice(1)], id)));
const ownOf = (d: TidingsDef, who: Listener, fact: Tiding): Topic | undefined => d.own[who.id]?.[fact.id] ?? Object.entries(d.own).find(([g, own]) => g[0] === '#' && own[fact.id] && inList(d, g, who.id))?.[1][fact.id];
const cares = (d: TidingsDef, who: Listener, fact: Tiding): boolean => !!ownOf(d, who, fact) || inList(d, fact.cares, who.id);

// ---------------------------------------------------------------------------------------------
// What the player knows

/** Take note of whatever has become known, by being where it can be seen or by its being done. */
export function notice(sim: Sim): void {
  const f = sim.state.flags;
  for (const t of sim.content.tidings?.facts ?? []) if (!f[`word.f.${t.id}`] && all(sim, t.if)) f[`word.f.${t.id}`] = now(sim);
}

/** What has changed out in the country, for those it would matter to: who has come to live where, and what is gone from near them. */
function local(sim: Sim, who: Listener): Tiding[] {
  const d = sim.content.tidings!;
  const f = sim.state.flags;
  const here = placeOn(sim, placeNow(sim));
  const at = here && settled(sim, here.id) ? here : null;
  const out: Tiding[] = [];
  const add = (id: string, row: string, is: string, words: string, feel: Tiding['feel']): void => {
    f[`word.f.${id}`] ??= now(sim);
    out.push({ id, row, is, words: words.toLowerCase().replace(/[^a-z ]+/g, ' '), if: [], feel, cares: who.id });
  };
  if (who.foe) return out;
  const folk = !!sim.content.settle?.talk.manner[who.id];
  // A new neighbour is news to anybody within a morning's walk, and to whoever had them on her floor.
  for (const q of lived(sim)) {
    if (q.who === who.id || !sim.met(q.who) || q.id === at?.id) continue;
    if (!(at && folk ? Math.hypot(q.x - at.x, q.y - at.y) <= 4 && !byRoad(sim, [q.x, q.y], [at.x, at.y]) : inList(d, d.groups.hosts, who.id))) continue;
    const put = (s: string): string => s.replace('%n', nameOf(sim, q.who)).replace('%p', calledIn(sim, q));
    add(`home:${q.id}`, put(d.text.home), put(d.text.homeIs), `${nameOf(sim, q.who)} ${calledIn(sim, q)}`, 'good');
  }
  if (at && folk)
    for (let x = at.x - 2; x <= at.x + 2; x++)
      for (let y = at.y - 2; y <= at.y + 2; y++) {
        const id = wildId(x, y);
        if ((x === at.x && y === at.y) || depthOf(sim.content, x, y) < 1 || !(sim.state.rooms[id]?.dead.length || f[`left.${id}`]) || !keptAt(sim.content, x, y) || sim.kept(id)) continue;
        const name = roomOf(sim.content, id)!.name;
        const put = (s: string): string => s.replace('%p', name.replace(/^The /, 'the '));
        add(`clear:${id}`, put(d.text.clear), put(d.text.clearIs), `${name} clear gone safe empty`, 'use');
      }
  return out;
}

/** Is it their own business that is being told? */
const theirOwn = (sim: Sim, who: Listener, t: Tiding): boolean => !!t.whose && inList(sim.content.tidings!, t.whose.who, who.id);

/** Everything the player could tell of, as things stand; not of somebody's own doings, to them. */
function known(sim: Sim, who: Listener): Tiding[] {
  notice(sim);
  return [...sim.content.tidings!.facts.filter((t) => sim.state.flags[`word.f.${t.id}`] && !(t.over && all(sim, t.over)) && !(theirOwn(sim, who, t) && !t.whose!.you)), ...local(sim, who)];
}

// ---------------------------------------------------------------------------------------------
// What everybody else knows

/** How long word takes from one place to another: an hour or two by a road, for each ridge of it, and most of a day without one. */
function carried(sim: Sim, from: [number, number], to: [number, number]): number {
  const ridges = byRoad(sim, from, to);
  return ridges === null ? DAY_LENGTH * (1 + Math.hypot(from[0] - to[0], from[1] - to[1]) / 2) : (DAY_LENGTH * (1 + ridges)) / 8;
}

/** Whether word of something has got to somebody here by now without the player, and whether it was still the same when it did. */
function heard(sim: Sim, who: Listener, fact: Tiding): { bent: boolean } | null {
  const here = cellOf(sim.content, sim.state.room);
  if (!here) return null;
  const f = sim.state.flags;
  let best: { at: number; bent: boolean } | null = null;
  const from = (cell: [number, number], tick: number): void => {
    const long = carried(sim, cell, here);
    if (tick + long <= sim.state.tick && (!best || tick + long < best.at)) best = { at: tick + long, bent: !!fact.bent && long > DAY_LENGTH / 2 };
  };
  // What the village knew it has talked of ever since.
  if (inList(sim.content.tidings!, fact.knew, 'marta')) from([0, 0], num(sim, `word.f.${fact.id}`));
  const own = fact.from ? cellOf(sim.content, fact.from) : null;
  if (own) from(own, num(sim, `word.f.${fact.id}`));
  for (const [k, v] of Object.entries(f)) if (k.startsWith('word.c.') && k.endsWith(`|${fact.id}`)) from(k.slice(7, k.indexOf('|')).split(',').map(Number) as [number, number], Number(v));
  return who.foe ? null : best;
}

const wasTold = (sim: Sim, who: Listener, fact: Tiding): boolean => !!sim.state.flags[`word.t.${who.key}|${fact.id}`];
const spokenOf = (sim: Sim, who: Listener, fact: Tiding): number => num(sim, `word.h.${who.key}|${fact.id}`);
const knew = (sim: Sim, who: Listener, fact: Tiding): boolean => inList(sim.content.tidings!, fact.knew, who.id);

/** What is worth telling somebody: what matters to them and they do not know, or have got wrong. The newest first. */
function worth(sim: Sim, who: Listener): Tiding[] {
  const d = sim.content.tidings!;
  return known(sim, who)
    .filter((t) => cares(d, who, t) && !wasTold(sim, who, t) && !knew(sim, who, t) && !(spokenOf(sim, who, t) && !heard(sim, who, t)?.bent))
    .sort((a, b) => num(sim, `word.f.${b.id}`) - num(sim, `word.f.${a.id}`));
}

/** Is there anything to tell whoever is being spoken to, or whoever keeps the ground here? */
export function newsFor(sim: Sim, whom: 'person' | 'camp'): boolean {
  if (!sim.content.tidings) return false;
  const who = listeners(sim).find((l) => l.foe === (whom === 'camp') && (l.foe || l.id === sim.talking));
  return !!who && (letters(sim, who).length > 0 || worth(sim, who).length > 0);
}

// ---------------------------------------------------------------------------------------------
// Saying it

/** One way of putting something, in somebody's own voice: not the one just heard, and not the same one twice running. */
function put(sim: Sim, who: Listener, key: string, fill: Record<string, string> = {}): string {
  const n = num(sim, `word.n.${who.key}`);
  sim.state.flags[`word.n.${who.key}`] = n + 1;
  const lines = putting(sim.content, who.id, key, fill);
  const fresh = lines.filter((t) => !sim.spoken.some((s) => s.includes(t)));
  const other = lines.filter((t) => !sim.spoken[0]?.includes(t));
  const from = fresh.length ? fresh : other.length ? other : lines;
  return from[(mix(tally(who.id), tally(key), 3) + n) % from.length];
}
function said(sim: Sim, who: Listener, fact: Tiding): Record<string, string> {
  const we = theirOwn(sim, who, fact) ? fact.whose!.we : undefined;
  return { f: we ?? fact.is, b: we ?? fact.bent ?? fact.is, r: we ? we.replace(/,.*$/, '') : fact.row };
}

/** The flags a piece of news turns on: an answer that waits on one of them is an answer to the news. */
const turns = (fact: Tiding): string[] => [...JSON.stringify(fact.if).matchAll(/"(?:flag|quest|knows)":"([^"]+)"/g)].map((m) => m[1]);

/** What they would say if they were asked about a thing, by way of whatever other thing they would answer it as. */
function answerOf(sim: Sim, who: Listener, noun: string, deep = 0): Exclude<Topic, string>[number] | undefined {
  const b = live(sim, who.topics[noun]);
  const as = b && !b.say && deep < 3 ? b.do?.flatMap((e) => ('cmd' in e ? (/^ask \S+ about (\S+)$/.exec(e.cmd)?.[1] ?? []) : []))[0] : undefined;
  return as ? answerOf(sim, who, sim.parser.nounOf(as) ?? as, deep + 1) ?? b : b;
}

/** Has that been said here in the last little while? */
const justSaid = (sim: Sim, say: string): boolean => !!say && sim.spoken.some((t) => t.includes(sim.fill(say)));

/** What they are already written to say of it: the word to ask them about, if what they would answer now comes of the news, or moves a story on. */
function theirs(sim: Sim, who: Listener, fact: Tiding, again: boolean, keep = false): string | null {
  const own = ownOf(sim.content.tidings!, who, fact);
  const words = typeof own === 'string' && own[0] === '@' ? [own.slice(1)] : own ? [] : fact.words.split(' ').map((w) => sim.parser.nounOf(w) ?? w);
  const wait = turns(fact);
  for (const w of new Set(words)) {
    const b = who.topics[w] && live(sim, who.topics[w]);
    if (!b) continue;
    if (!own && !(Array.isArray(who.topics[w]) && wait.some((x) => JSON.stringify(b.if ?? []).includes(`"${x}"`)))) continue;
    // Said to them again, it is only put to them again if they have something else to say to it by now.
    const key = `word.a.${who.key}|${fact.id}`;
    if (again && (!b.do || sim.state.flags[key] === tally(b.say) || justSaid(sim, b.say))) return null;
    if (keep) sim.state.flags[key] = tally(b.say);
    return w;
  }
  return null;
}

function mark(sim: Sim, who: Listener, fact: Tiding): void {
  const f = sim.state.flags;
  f[`word.t.${who.key}|${fact.id}`] = now(sim);
  const cell = cellOf(sim.content, sim.state.room);
  if (cell) f[`word.c.${cell.join()}|${fact.id}`] ??= now(sim);
  practiseOnce(sim, `tell.${who.id}.${fact.id}`, 'speech', 4);
}

/** Tell somebody something. Returns a question to put to them instead, where they are written to answer to it. */
function tell(sim: Sim, who: Listener, fact: Tiding, twice = false): string | null {
  const d = sim.content.tidings!;
  const told = wasTold(sim, who, fact);
  const again = twice || told;
  const ask = theirs(sim, who, fact, again, true);
  if (ask) return mark(sim, who, fact), `ask ${who.noun} about ${ask}`;
  const opening = (knew(sim, who, fact) && fact.is.includes(who.called) ? d.text.was : d.text.tell).replace('%w', who.called).replace('%f', (theirOwn(sim, who, fact) && fact.whose!.you) || fact.is);
  const own = ownOf(d, who, fact);
  const b = own && (typeof own !== 'string' || own[0] !== '@') ? live(sim, own) : undefined;
  const had = heard(sim, who, fact);
  const spoke = spokenOf(sim, who, fact) > 0;
  let line: string;
  let treat = false;
  // (Told it three times running, they have nothing left to say of it. Asked of it a moment ago, they had known.)
  if (told && sim.spoken.filter((t) => t.startsWith(opening)).length > 1) return sim.say(put(sim, who, 'still'), who.name), null;
  if (again) line = put(sim, who, told ? 'told' : 'knew', said(sim, who, fact));
  else if (b?.say) line = b.say;
  else if (knew(sim, who, fact)) line = put(sim, who, 'knew', said(sim, who, fact));
  else if (!cares(d, who, fact)) line = put(sim, who, 'meh', said(sim, who, fact));
  else if (had && (spoke || had.bent)) line = put(sim, who, had.bent ? 'right' : 'knew', said(sim, who, fact));
  else line = put(sim, who, fact.feel, said(sim, who, fact));
  if (!again && !knew(sim, who, fact) && who.id === d.treat.who && fact.feel === 'good' && num(sim, 'word.treat') !== Math.floor(sim.state.tick / DAY_LENGTH) + 1) treat = true;
  mark(sim, who, fact);
  sim.say(`${opening}\n\n${line}${treat ? `\n\n${d.treat.say}` : ''}`, who.name);
  if (!again && b?.do) run(sim, b.do);
  if (treat) {
    sim.state.flags['word.treat'] = Math.floor(sim.state.tick / DAY_LENGTH) + 1;
    run(sim, d.treat.do);
  }
  return null;
}

/** The list of what there is to tell somebody. */
function offer(sim: Sim, who: Listener): void {
  const d = sim.content.tidings!;
  const rows: ChoiceRow[] = [
    ...letters(sim, who).map((from) => ({ label: d.text.regards.replace('%n', nameOf(sim, from)), line: `give ${who.noun} the word from ${from}` })),
    ...worth(sim, who).map((t) => ({ label: t.row, line: `tell ${who.noun} ${t.row.toLowerCase()}` })),
  ].slice(0, 8);
  if (rows.length) sim.emit({ t: 'choose', title: d.text.title.replace('%w', who.called), rows, who: who.name });
  else sim.say(d.text.nothing.replace('%w', who.called));
}

// ---------------------------------------------------------------------------------------------
// Word sent by the player

const letters = (sim: Sim, who: Listener): string[] => Object.entries(sim.state.flags).filter(([k, v]) => v === 1 && k.startsWith('word.m.') && k.endsWith(`|${who.key}`)).map(([k]) => k.slice(7, k.indexOf('|')));

/** Word that somebody has asked to have carried, until it is given. */
export function wordChores(sim: Sim): Chore[] {
  const t = sim.content.tidings?.text;
  if (!t) return [];
  const f = sim.state.flags;
  const owed = Object.keys(f).flatMap((k) => (f[k] === 1 && k.startsWith('word.m.') ? [k.slice(7).split('|')] : []));
  const asked = sim.content.tidings!.asked.filter((a) => {
    const fact = a.fact && sim.content.tidings!.facts.find((x) => x.id === a.fact);
    return all(sim, a.if ?? []) && (!fact || (!!f[`word.f.${fact.id}`] && !f[`word.t.${a.to}|${fact.id}`] && !(fact.over && all(sim, fact.over))));
  });
  // (Two who want the same one told are one thing to do.)
  const pairs = [...owed, ...asked.filter((a, i) => asked.findIndex((b) => b.to === a.to && b.fact === a.fact) === i).map((a) => [a.by, a.to, a.line])];
  return pairs.flatMap(([from, to, line]) => {
    const at = roomOfWho(sim, to);
    // (Of those who are nowhere to be found just now, nothing is asked.)
    return at || f[`word.m.${from}|${to}`] ? [{ id: `word.m.${from}|${to}`, name: t.chore.replace('%w', shortName(sim, to)), text: (line ? t.askedText.replace('%l', line) : t.choreText).replace('%n', shortName(sim, from)).replace('%w', shortName(sim, to)), ...(at ? { at } : {}) }] : [];
  });
}
const shortName = (sim: Sim, id: string): string => (sim.content.chars[id] ? person(sim, sim.content.chars[id]).called : nameOf(sim, id));

/** Somebody has asked for their word to be given to somebody else. */
export function sendWord(sim: Sim, from: string, to: string): void {
  if (sim.content.tidings) sim.state.flags[`word.m.${from}|${to}`] ||= 1;
}

/** Who somebody would send word to: whoever has the nearest house on the same road, or an old friend. */
function friendOf(sim: Sim, who: Listener): string | null {
  const here = placeOn(sim, placeNow(sim));
  const f = sim.state.flags;
  const free = (id: string | undefined): string | null => (id && !Object.keys(f).some((k) => k.startsWith(`word.m.${who.key}|`) && (Number(f[k]) < 3 || k.endsWith(`|${id}`))) ? id : null);
  if (!here || !settled(sim, here.id)) return free(sim.content.tidings!.sends[who.id]);
  if (here.who !== who.id) return null;
  const near = lived(sim).filter((q) => q.id !== here.id && !f[`word.m.${who.key}|${q.who}`]).sort((a, b) => Math.hypot(a.x - here.x, a.y - here.y) - Math.hypot(b.x - here.x, b.y - here.y));
  return free(near[0]?.who);
}

function give(sim: Sim, who: Listener, from: string): void {
  const d = sim.content.tidings!;
  const sender = person(sim, sim.content.chars[from]);
  sim.state.flags[`word.m.${from}|${who.key}`] = 2;
  const [word, got] = [put(sim, sender, 'word'), put(sim, who, 'got', { n: sender.called })];
  sim.say(`${d.text.give.replace('%w', who.called).replace('%n', sender.called).replace('%m', word.replace(/^./, (c) => c.toLowerCase()))}\n\n${got}`, who.name);
  gainSkill(sim, 'speech', 6);
}

// ---------------------------------------------------------------------------------------------
// Being talked to

/**
 * What somebody has to say first, before what they would always say: news that has come to them, how
 * the word they sent was taken, a message to carry; or, spoken to twice over about nothing new, what
 * they have made of what they know. True if there was something.
 */
export function greeted(sim: Sim, def: CharDef): boolean {
  const d = sim.content.tidings;
  if (!d) return false;
  const f = sim.state.flags;
  const b = live(sim, def.talk);
  if (!b || def.nouns.includes('dog') || def.id === 'kneeler') return false;
  const last = tally(b.say ?? '');
  const was = num(sim, `word.s.${def.id}`);
  const fresh = Math.abs(was) !== last;
  // Whatever moves a story on is said before any of it.
  if (fresh && b.do?.some((e) => !('run' in e))) return (f[`word.s.${def.id}`] = last), false;
  // Nor is anything else brought up in the middle of a feast.
  if (d.hush?.some((c) => all(sim, [c]))) return false;
  const who = person(sim, def);
  const say = (text: string): true => (sim.say(text, def.name), true);
  // What has been going on out in the country is the first thing anybody has to say, unless they have business.
  const word = b.do?.some((e) => 'run' in e && e.run !== 'settle') ? null : countryOf(sim)?.greet(sim, def);
  if (word) return say(word);
  const back = Object.entries(f).find(([k, v]) => v === 2 && k.startsWith(`word.m.${who.key}|`))?.[0];
  if (back) {
    f[back] = 3;
    const place = placeOn(sim, placeNow(sim));
    const gift = place && settled(sim, place.id) ? sim.content.settle!.trades[place.trade].sells?.[0]?.item : undefined;
    const fits = !!gift && sim.fits(gift);
    say(`${put(sim, who, 'back', { n: person(sim, sim.content.chars[back.slice(back.indexOf('|') + 1)]).called })}${fits ? `\n\n${d.text.gift.replace('%s', sim.named(gift, 1))}` : ''}`);
    if (fits) sim.give(gift);
    gainSkill(sim, 'speech', 12);
    return true;
  }
  // And so is whatever they have to say for themselves that they have not said yet, before what has come to them.
  if (fresh) return (f[`word.s.${def.id}`] = last), false;
  const day = Math.floor(sim.state.tick / DAY_LENGTH) + 1;
  if (num(sim, `word.d.${who.key}`) !== day) {
    f[`word.d.${who.key}`] = day;
    const to = day % 2 ? friendOf(sim, who) : null;
    if (to) {
      sendWord(sim, who.key, to);
      return say(put(sim, who, 'carry', { n: person(sim, sim.content.chars[to]).called }));
    }
    // (The latest first: what was done last week is what the road is full of.)
    const news = known(sim, who).filter((t) => cares(d, who, t) && !wasTold(sim, who, t) && !knew(sim, who, t) && !spokenOf(sim, who, t) && !theirs(sim, who, t, false) && heard(sim, who, t)).sort((a, b) => num(sim, `word.f.${b.id}`) - num(sim, `word.f.${a.id}`))[0];
    if (news) {
      f[`word.h.${who.key}|${news.id}`] = 1;
      const as = said(sim, who, news)[heard(sim, who, news)!.bent ? 'b' : 'f'];
      return say(put(sim, who, 'heard', { f: as }));
    }
  }
  // What they always say was said to the same person a moment ago.
  if (!b.say) return false;
  if (was !== last) return (f[`word.s.${def.id}`] = last), false;
  f[`word.s.${def.id}`] = -last;
  const mull = known(sim, who).filter((t) => cares(d, who, t) && wasTold(sim, who, t) && spokenOf(sim, who, t) < 2).pop();
  if (!mull) return say(put(sim, who, 'still'));
  f[`word.h.${who.key}|${mull.id}`] = 2;
  return say(put(sim, who, 'mull', said(sim, who, mull)));
}

// ---------------------------------------------------------------------------------------------
// Typed

/** What of the things that are known a line is telling, if any of them. */
function meant(sim: Sim, who: Listener, text: string, form: Form): Tiding | null {
  const d = sim.content.tidings!;
  let best: { t: Tiding; n: number } | null = null;
  for (const t of known(sim, who)) {
    const fit = fits(d, t, text, form);
    if (!fit) continue;
    // Of two it could be, the one that would be news, and of those the newest.
    // Asked about a thing, whatever they have words of their own for comes before whatever they have not.
    const n = fit * 10 + (cares(d, who, t) ? 4 : 0) + (wasTold(sim, who, t) ? 0 : 3) + (form === 'about' && ownOf(d, who, t) ? 6 : 0) + num(sim, `word.f.${t.id}`) / 1e8;
    if (!best || n > best.n) best = { t, n };
  }
  return best?.t ?? null;
}

/** Something they do not know and would want to, that asking them about a thing comes to telling them: it is the hero who has seen it. */
export function askedNews(sim: Sim, def: CharDef, what: string, actor?: ActorState): boolean {
  const d = sim.content.tidings;
  if (!d || sim.busy(def)) return false;
  const who = person(sim, def, actor);
  const fact = meant(sim, who, what, 'about');
  if (!fact || !cares(d, who, fact) || wasTold(sim, who, fact) || knew(sim, who, fact) || theirs(sim, who, fact, false)) return false;
  tell(sim, who, fact);
  return true;
}

/** Is there something they have been waiting to say, that moves a story on and has not been said? */
export function hasToSay(sim: Sim, def: CharDef): boolean {
  const b = live(sim, def.talk);
  return !!b?.do && Math.abs(num(sim, `word.s.${def.id}`)) !== tally(b.say) && !justSaid(sim, b.say);
}

/** Somebody told something they have nothing to say to: they have heard it, all the same. */
export function takenIn(sim: Sim, def: CharDef): boolean {
  if (!sim.content.tidings || sim.stated !== def.id) return false;
  sim.stated = null;
  sim.say(put(sim, person(sim, def), 'ack'), def.name);
  return true;
}

const PRONOUN = /^(?:them|him|her|it|everyone|everybody|all|all of them|people)$/;
/** Who of those here a phrase means: with nobody named, whoever was last spoken to, or stands nearest. */
function named(sim: Sim, phrase: string | undefined): Listener | undefined {
  const here = listeners(sim);
  if (!phrase || PRONOUN.test(phrase)) return here[0];
  const nouns = [phrase.replace(/^(?:the|old|elder)\s+/, ''), ...sim.parser.nounsIn(phrase)];
  return here.find((l) => nouns.some((n) => l.id === n || l.noun === n)) ?? here.find((l) => nouns.some((n) => (l.foe ? sim.content.enemies[l.id] : sim.content.chars[l.id]).nouns?.includes(n)));
}

/** What somebody says as the player takes their leave of them. */
export function goodbye(sim: Sim, id: string): string {
  const def = sim.content.chars[id];
  return sim.busy(def) ?? (sim.content.voices?.[id] ? put(sim, person(sim, def), 'bye') : '');
}

/**
 * A line that tells somebody something, or gives them somebody's word. Returns null if it was, and is
 * answered; otherwise the line to carry out: itself, or the question it comes to.
 */
export function tellLine(sim: Sim, line: string, afoot = false): string | null {
  const d = sim.content.tidings;
  if (!d) return line;
  // Manners: "say hello to Halla", "I'm sorry", "say goodbye".
  const polite = /^\s*(?:(?:say|i'm|i am|we're)\s+)?(?:so |very )*(?:(hello|hi|good (?:day|morning|evening))|(sorry|apologi[sz]e|beg (?:your )?pardon)|(goodbye|bye|farewell|good night))(?:\s+(?:(?:to|for)\s+)?(.+?))?[\s.!]*$/i.exec(line);
  if (polite) {
    const beast = polite[4] && !named(sim, polite[4]);
    const who = beast ? undefined : named(sim, polite[4]);
    if (polite[1]) return who || beast ? `talk to ${who ? who.noun : polite[4]}` : (sim.say(d.text.hello), null);
    if (beast) return polite[2] ? `thank ${polite[4]}` : line;
    // (Said to nobody by name, with nobody near enough to take it to themselves, it is said to the place.)
    if (!who || (!polite[4] && !(who.actor && sim.within(who.actor.x, who.actor.y, 160)))) return sim.say(d.text[polite[2] ? 'sorry' : 'bye']), null;
    const busy = who.foe ? undefined : sim.busy(sim.content.chars[who.id]);
    return sim.say(busy ?? put(sim, who, polite[2] ? 'sorry' : 'bye'), who.name), null;
  }
  // "Yes", "they did", to somebody who has just asked.
  if (/^\s*(?:(?:say )?(?:yes|yeah|aye|nod)|(?:yes,? )?(?:they|it|he|she) (?:did|was|were|is|are|has|have|had))[\s.!]*$/i.test(line) && sim.spoken[0]?.includes('?')) {
    const who = listeners(sim)[0];
    const fact = who && known(sim, who).find((t) => t.answers && wasTold(sim, who, d.facts.find((x) => x.id === t.answers)!) && !wasTold(sim, who, t) && cares(d, who, t));
    if (fact) {
      const ask = tell(sim, who, fact);
      return ask ?? (who.foe ? undefined : sim.talked(who.id), null);
    }
  }
  if (!/^\s*(?:tell|say|inform|let|give|pass|deliver|send|bring|share|warn|report|mention)\b/i.test(line)) return line;
  const l = line.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/[’]/g, "'");
  // Out of reach, they are walked up to first.
  const near = (who: Listener): boolean => {
    const a = who.actor!;
    const side = sim.across(a);
    if (who.foe || sim.within(a.x, a.y, 60) || (side && sim.within(side.x, side.y, side.d))) return true;
    if (afoot) sim.approach(side ?? { x: a.x, y: a.y, d: 48 }, line);
    else sim.say(sim.text('notClose'));
    return false;
  };
  const done = (who: Listener): null => (who.foe ? undefined : sim.talked(who.id), null);

  // "Give Dagny's regards to Hild", "tell Hild that Dagny sends her love", "give hild the word from dagny".
  if (/\b(?:regards|greetings?|message|love|hello|respects|best wishes|kind words?|word from|sends? word|sends? (?:his|her|their)|(?:asked|asks|asking) after|was asking|says? (?:hello|hi|good day))\b/.test(l)) {
    const who = listeners(sim).find((x) => letters(sim, x).some((from) => new RegExp(`\\b${from}\\b`).test(l))) ?? listeners(sim).find((x) => letters(sim, x).length);
    const from = who && (letters(sim, who).find((x) => new RegExp(`\\b${x}\\b`).test(l)) ?? letters(sim, who)[0]);
    if (who && from) return near(who) ? (give(sim, who, from), done(who)) : null;
    if (/^(?:give|pass|deliver|send|bring)\b/.test(l) && listeners(sim).length && !sim.parser.nounsIn(l).some((n) => sim.content.items[n])) return sim.say(d.text.none.replace('%w', listeners(sim)[0].called)), null;
    if (!/^(?:tell|say|let)\b/.test(l)) return line;
    // "Brekka asked after you", when nobody sent it: heard, and no more made of it.
    const told = /^(?:tell|let)\s+(\S+)\s.*\b(?:asked|asks|asking) after\b/.exec(l);
    const hears = told && named(sim, told[1]);
    if (hears && !hears.foe) return near(hears) ? (sim.say(put(sim, hears, 'ack'), hears.name), done(hears)) : null;
  }
  const news = /^(?:tell|share|give|bring)\s+(?:(.+?)\s+)?(?:something|anything|(?:the |your |my |some |any )?news|what (?:i|you|we)(?:'ve| have)? (?:seen|know|done|heard|did|saw)|what(?:'s| has)? happened|everything)(?:\s+(?:to|with)\s+(.+))?$/.exec(l) ?? /^tell(?:\s+((?:the |old |elder )?[a-z]+))?$/.exec(l);
  if (news) {
    const who = named(sim, news[1] ?? news[2]);
    return who ? (near(who) ? (offer(sim, who), done(who)) : null) : line;
  }
  let whom: string | undefined;
  let what: string | undefined;
  let link = 'that';
  const rest = String.raw`\s+(?:know\s+)?(?:(that|about|of|how|where|why)\s+)?(?!to\b)(.+)$`;
  let m: RegExpExecArray | null = null;
  // ("Elder" is Marta, and "the old man" is one man.)
  for (const who of [String.raw`\S+`, String.raw`(?:(?:the|old|elder) )+\S+`]) if (!what && (m = new RegExp(`^(?:tell|inform|warn|let)\\s+(${who})${rest}`).exec(l)) && named(sim, m[1])) (whom = m[1]), (link = m[2] ?? 'that'), (what = m[3]);
  if (what) m = null;
  else if ((m = /^(?:say|report|mention)\s+(?:to\s+(\S+)\s+)?(?:that\s+)?(.+?)(?:\s+to\s+(\S+(?:\s\S+)?))?$/.exec(l))) [whom, what] = [m[1] ?? m[3], m[2]];
  if (!what) return line;
  const who = named(sim, whom);
  if (!who) return line;
  // ("Tova is up and about" says that it is so, though it names nothing else.)
  const form = d.facts.some((t) => t.row.toLowerCase() === what) ? 'that' : formOf(link, what);
  // A word said to nobody in particular may be a word of power, or only a word.
  // Word sent to them by somebody, and that somebody named: it is that they are told.
  const owed = !who.foe && form === 'about' ? letters(sim, who).find((from) => new RegExp(`\\b${from}\\b`).test(what!)) : undefined;
  if (owed) return near(who) ? (give(sim, who, owed), done(who)) : null;
  const fact = form === 'about' && /^(?:say|report|mention)/.test(l) ? null : meant(sim, who, what, form);
  // They are told it, and have heard it, whether or not they have anything to say to it.
  if (form === 'that' && !who.foe && /^(?:tell|inform|warn|let)/.test(l)) sim.stated = who.id;
  const owns = sim.parser.nounsIn(what).flatMap((n) => answerOf(sim, who, n) ?? []);
  const just = owns.some((b) => justSaid(sim, b.say));
  // Their own doings are no news to them, and they are not asked who they are instead.
  const own = !fact && form === 'that' && !who.foe && d.facts.find((t) => sim.state.flags[`word.f.${t.id}`] && !(t.over && all(sim, t.over)) && theirOwn(sim, who, t) && fits(d, t, what!, form) > 0);
  if (own && !sim.busy(sim.content.chars[who.id])) {
    if (!near(who)) return null;
    const key = `word.t.${who.key}|${own.id}`;
    sim.say(put(sim, who, sim.state.flags[key] ? 'still' : 'ack'), who.name);
    sim.state.flags[key] ||= now(sim);
    return done(who);
  }
  if (!fact) return form === 'that' && just && !who.foe && near(who) ? (sim.say(put(sim, who, 'still'), who.name), done(who)) : line;
  // Nothing to them, or nothing new, and they have something of their own to say of whatever was named.
  const strong = contentWords(what).some((w) => weightOf(d, w) >= 0.35);
  // (Told in so many words a second time, they say that they have been told.)
  if ((!cares(d, who, fact) || (form === 'about' && (wasTold(sim, who, fact) || !strong))) && (!knew(sim, who, fact) || form === 'about') && owns.length && !just) {
    if (form === 'that') mark(sim, who, fact);
    return line;
  }
  const def = who.foe ? undefined : sim.content.chars[who.id];
  if (def && sim.busy(def)) return line;
  if (!near(who)) return null;
  const ask = tell(sim, who, fact, just);
  return ask ?? done(who);
}
