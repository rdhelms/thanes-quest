// People answer for what they say (Content.common). Asked about something they have nothing particular
// to say of, but have only just mentioned, somebody gives the best there is, in this order: what anybody
// here would know (the night, the ford, where Odd is); something else they would say themselves that
// touches on it; and, failing that, that it was only something to say.

import { aroundSays } from './around';
import { cellOf, parseWild, homes, roomOf, toward } from './frontier';
import { all } from './rules';
import { calledIn, settleWants, waitsFor } from './settle';
import { settlerSays, settlerShrugs, skyWords } from './settletalk';
import { sendWord } from './tidings';
import { putting } from './voice';
import type { Sim } from './sim';
import type { CharDef, CommonFact, Topic } from './types';

const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
const singular = (w: string): string => w.replace(/(?<=..)s$/, '');
const same = (a: string, b: string): boolean => a === b || singular(a) === singular(b);
const escaped = (w: string): string => w.replace(/[^a-z' -]/gi, '');

const JOINS = /^(?:through|after|before|being|having|with|without|under|over|into|from|when|while|until|since|because|about|soaked|very|again|still|just)$/;
/** Has somebody here just said this word? */
export function mentioned(sim: Sim, word: string): boolean {
  const re = new RegExp(`\\b${escaped(singular(word))}(?:s|es)?\\b`, 'i');
  return word.length > 1 && sim.spoken.some((t) => [...t.matchAll(/"([^"]*)"/g)].some(([, q]) => re.test(q)));
}

/** What somebody would say of one thing or another, as things stand, where saying it does nothing else. */
function lineOf(sim: Sim, topic: Topic): string | null {
  if (typeof topic === 'string') return topic;
  const b = topic.find((x) => all(sim, x.if));
  return b && b.say && !b.do ? b.say : null;
}

/** Something else they would say themselves that has this in it, not said just now. */
function alsoSays(sim: Sim, def: CharDef, word: string): string | null {
  const re = new RegExp(`\\b${escaped(singular(word))}(?:s|es)?\\b`, 'i');
  let best: { text: string; at: number } | null = null;
  for (const topic of Object.values(def.topics ?? {})) {
    const text = lineOf(sim, topic);
    if (!text || sim.spoken.includes(text)) continue;
    const at = [...text.matchAll(/"([^"]*)"/g)].map((m) => ({ q: m[1], i: m.index! })).map(({ q, i }) => { const m = re.exec(q); return m ? i + m.index : Infinity; }).reduce((a, b) => Math.min(a, b), Infinity);
    if (at < Infinity && (!best || at < best.at)) best = { text, at };
  }
  return best?.text ?? null;
}

/** One of the ways somebody has of putting a thing, and the same one each time it is asked of the same thing. */
function puts(sim: Sim, who: string, key: string, of: string, fill: Record<string, string>): string | null {
  const all = putting(sim.content, who, key, fill);
  return all.length ? all[(tally(who) + tally(of)) % all.length] : null;
}

/** Where somebody is just now, as somebody else would say it, by the rooms people are to be found in: "at the inn", "at the Lee Croft, two ridges south". */
export function whereabouts(sim: Sim, id: string, asked: string): string | null {
  const c = sim.content;
  const common = c.common!;
  const name = c.chars[id].name.replace(/ the .*$/, '');
  // Nobody is told where to find "The boy".
  if (/^(the|a) /i.test(name)) return null;
  const at = (p: string): string | null => puts(sim, asked, 'where', id, { n: name, p });
  // Asked for in the same room, they are pointed at.
  if (sim.folk().some((n) => n.char === id && all(sim, n.if))) return puts(sim, asked, 'there', id, { n: name });
  for (const [room, where] of Object.entries(common.where))
    if (roomOf(c, room)?.npcs?.some((n) => n.char === id && all(sim, n.if))) return at(parseWild(sim.state.room) ? where.replace(/, .*$/, '') + common.afar : where);
  const home = homes(c)[id];
  const here = cellOf(c, sim.state.room);
  if (home && roomOf(c, `wild_${home[0]}_${home[1]}`)?.npcs?.some((n) => n.char === id && all(sim, n.if))) return at(`at ${roomOf(c, `wild_${home[0]}_${home[1]}`)!.name.replace(/^The /, 'the ')}, ${toward(home[0] - (here?.[0] ?? 0), home[1] - (here?.[1] ?? 0))}`);
  return null;
}

/** What somebody says when asked where another is; null where they are a stranger here, have something of their own to do about it, or cannot say. */
export function tellsWhere(sim: Sim, def: CharDef, id: string): string | null {
  const c = sim.content.common;
  if (!c || c.strangers.includes(def.id) || !c.passing[def.id] || sim.busy(def)) return null;
  const topic = def.topics?.[sim.content.chars[id].nouns[0]];
  if (Array.isArray(topic) && topic.some((t) => t.do && all(sim, t.if))) return null;
  return whereabouts(sim, id, def.id);
}

/** Where somebody the hero has met is to be found just now, as the hero would think of it ("at the inn"); null where that is not known, or they are here. */
export function whereIs(sim: Sim, id: string): string | null {
  const c = sim.content;
  if (!sim.met(id) || !c.common || /^(the|a) /i.test(c.chars[id].name) || sim.folk().some((n) => n.char === id && all(sim, n.if))) return null;
  for (const [room, where] of Object.entries(c.common.where))
    if (roomOf(c, room)?.npcs?.some((n) => n.char === id && all(sim, n.if))) return where.replace(/, .*$/, '');
  const home = homes(c)[id];
  if (!home || !roomOf(c, `wild_${home[0]}_${home[1]}`)?.npcs?.some((n) => n.char === id && all(sim, n.if))) return null;
  return `at ${roomOf(c, `wild_${home[0]}_${home[1]}`)!.name.replace(/^The /, 'the ')}`;
}

/** The name of the house somebody waits for, as they would say it. */
function wantedName(sim: Sim, who: string): string {
  const p = waitsFor(sim, who);
  return p ? calledIn(sim, p).replace(/^the /, '') : '\n';
}

/** The way to a place from here, as somebody would say it. */
function wayThere(sim: Sim, id: string): string {
  const from = cellOf(sim.content, sim.state.room);
  const to = cellOf(sim.content, id);
  return from && to ? toward(to[0] - from[0], to[1] - from[1]) : '';
}

/** Mark a place on the map, and say so. */
export function mark(sim: Sim, id: string): void {
  if (sim.state.flags[`goal.${id}`]) return;
  sim.state.flags[`goal.${id}`] = id;
  sim.note('The place is marked on your map.');
}

/** Somebody has said where a place is: it is marked on the map until it has been found. */
export function pointOut(sim: Sim, id: string): void {
  const f = sim.state.flags;
  if (f[`seen.${id}`] || f[`goal.${id}`]) return;
  mark(sim, id);
}

/** Somebody asked about something they have no answer of their own for. True if they had something to say to it after all. */
export function answerFor(sim: Sim, def: CharDef, word: string, phrase = word): boolean {
  const busy = sim.busy(def);
  if (busy) return sim.say(busy, def.name), true;
  const say = (text: string): true => (sim.say(text, def.name), true);
  const w = word.toLowerCase().replace(/'s$/, '');
  // (A dog has nothing to say to it, and shows as much.)
  if (!w || (def.spec.body && def.spec.body !== 'human')) return false;
  // What is theirs, or in front of them.
  const near = aroundSays(sim, def, w, phrase);
  if (near) return say(near);
  const theirs = settlerSays(sim, def.id, w) ?? settlerSays(sim, def.id, sim.parser.nounOf(w) ?? w);
  if (theirs) {
    say(theirs);
    // "Give my regards, if you go": then that is word to carry.
    if (/\bmy regards\b/.test(theirs)) sendWord(sim, def.id, sim.parser.nounOf(w) ?? w);
    // Whoever has said which house they want has it put on the map.
    if (theirs.includes(wantedName(sim, def.id))) settleWants(sim, def.id);
    return true;
  }
  const common = sim.content.common;
  if (!common) return false;
  const hush = common.hush?.[def.id];
  const ours = !(hush && all(sim, hush) && !mentioned(sim, w)) && !common.strangers.includes(def.id) && (!!common.passing[def.id] || !!settlerShrugs(sim, def.id, null));
  if (ours) {
    const person = Object.values(sim.content.chars).filter((ch) => ch.id !== def.id && ch.nouns[0] === (sim.parser.nounOf(w) ?? w) && ch.name.toLowerCase().includes(ch.nouns[0]));
    const at = person.length === 1 ? whereabouts(sim, person[0].id, def.id) : null;
    const fits = (f: CommonFact): boolean => f.words.split(' ').some((x) => same(x, w)) && !f.not?.includes(def.id) && all(sim, f.if);
    const fact = common.facts.find(fits);
    const way = fact?.place ? wayThere(sim, fact.place) : '';
    const told = fact && (fact.own?.[def.id]?.replace('%way', way).replace('%Way', way.replace(/^./, (l) => l.toUpperCase())) ?? puts(sim, def.id, 'plain', w, { f: fact.says.replace('%sky', skyWords(sim).now.replace(/^./, (c) => c.toLowerCase())).replace('%way', way) }));
    // (Asked at the place itself, it is no way off.)
    if (told && fact.place) return say(told.replace(/right here of here/i, (t) => t.slice(0, 10))), pointOut(sim, fact.place), true;
    const also = mentioned(sim, w) || fact ? alsoSays(sim, def, w) : null;
    if (also && (!told || fact.after)) return say(also);
    if (told) return say(told);
    if (at) return say(at);
  }
  const any = aroundSays(sim, def, w, phrase, true);
  if (any) return say(any);
  // It was only something to say. (A word that only holds others together is nothing to ask about.)
  if (!mentioned(sim, w) || JOINS.test(w)) return false;
  const name = sim.content.chars[sim.parser.nounOf(w) ?? '']?.name ?? '';
  const spelt = new RegExp(`"[^"]*\\w[^"]* (${escaped(w)})\\b`, 'i').exec(sim.spoken.join(' '))?.[1] ?? w;
  const thing = name.toLowerCase().startsWith(w) || /^[A-Z]/.test(spelt) ? spelt : `the ${w}`;
  const theirShrug = settlerShrugs(sim, def.id, thing);
  if (theirShrug) return say(theirShrug);
  const lines = common.passing[def.id] ?? common.passing['*'];
  return say(lines[(tally(def.id) + tally(w)) % lines.length].replaceAll('%t', thing).replaceAll('%T', thing[0].toUpperCase() + thing.slice(1)));
}
