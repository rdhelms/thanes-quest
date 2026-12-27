// People answer for what is in front of them (Content.around). Asked about something that is here, or
// about their own house, what is in it, or what they work with, somebody says what is so of it. Whose it
// is, who lit the fire, what time of year it is and how far a work has got are all read off the world;
// what is said of it is a plain fact, put in the words of whoever says it (`here` and `mine`, in
// Content.voices). What they have words of their own for (their topics) comes before any of this.

import { cellOf, parseWild, roomOf, toward } from './frontier';
import { placeNow } from './home';
import { drawnThings } from './sim';
import { kindOf } from './matter';
import { all } from './rules';
import { nameOf, placeOn, places, settled } from './settle';
import type { Sim } from './sim';
import type { AroundFact, CharDef, CharSpec } from './types';
import { putting } from './voice';
import { countryOf } from './works';

const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
const plain = (s: string): string => s.toLowerCase().replace(/^the /, '').replace(/[^a-z ]/g, '');

/** Somewhere something could be: which room, whose it is, and what they do there. */
interface Spot { room: string; who: string; trade: string; settled: boolean }

function spot(sim: Sim, room: string): Spot {
  const p = placeOn(sim, room);
  const lived = !!p && settled(sim, room);
  return { room, who: lived ? p.who : sim.content.around!.owners[room] ?? '', trade: lived ? p.trade : '', settled: lived };
}

/** Where somebody lives: a house they came to, or the one they always had. '' for those with none. */
export function homeOf(sim: Sim, who: string): string {
  const here = placeOn(sim, placeNow(sim));
  if (here && settled(sim, here.id) && [here.who, here.kin].includes(who)) return here.id;
  return places(sim).find((p) => p.who === who && settled(sim, p.id))?.id ?? sim.content.around?.homes[who]?.at ?? '';
}

/** What is theirs to be asked about, wherever they are: what they work with, what any house has in it, and what is to be seen at their own. */
function theirsOf(sim: Sim, who: string, home: string): string[] {
  const a = sim.content.around!;
  const room = home ? roomOf(sim.content, home) : undefined;
  const p = home ? placeOn(sim, home) : null;
  const trade = p && settled(sim, home) ? sim.content.settle!.trades[p.trade] : null;
  return [...`${a.homes[who]?.tools ?? ''} ${home ? a.house : ''}`.split(' '), ...(room ? [...(room.things ?? []), ...drawnThings(sim.content, room)].filter((t) => !t.sight).flatMap((t) => t.nouns) : []), ...(trade ? [...trade.yard.nouns, ...(trade.sells ?? []).map((s) => s.item)] : [])];
}

/** Is a place somebody was asked about, by its name, the one they live in or are standing in? */
export const ownPlace = (sim: Sim, who: string, name: string): boolean => [homeOf(sim, who), sim.state.room].some((id) => !!id && plain(roomOf(sim.content, id)?.name ?? '') === plain(name));

/** What somebody says of a thing that is theirs, or in front of them; null if it is neither. `any`: the best that can be said of anything here, by the kind of thing it is. */
export function aroundSays(sim: Sim, def: CharDef, word: string, phrase = word, any = false): string | null {
  const a = sim.content.around;
  if (!a || !word || (def.spec.body && def.spec.body !== 'human')) return null;
  const noun = sim.parser.nounOf(phrase) ?? sim.parser.nounOf(word) ?? word;
  const names = new Set([word, noun, phrase, word.replace(/s$/, '')]);
  const say = (key: 'here' | 'mine' | 'plain', fact: string, at: Spot): string | null => {
    const [n, d] = [cellOf(sim.content, sim.state.room), cellOf(sim.content, at.room)];
    const way = n && d ? (parseWild(sim.state.room) ? toward(d[0] - n[0], d[1] - n[1]) : '') : '';
    const f = fact.replace('%o', at.who ? `${nameOf(sim, at.who)}'s` : '').replace('%n', at.who ? nameOf(sim, at.who) : '').replace('%w', way || (at.room === 'village' ? 'back that way' : sim.content.common?.where[at.room]) || 'just over there');
    // (Nobody looks at, or puts a hand on, what is not there; nor talks of a person as they would of a thing.)
    const put = (k: string): string[] => putting(sim.content, def.id, k, { f, t: `the ${word}` });
    const said = [...(key === 'mine' ? [] : put('plain')), ...(key === 'plain' ? [] : put(key))];
    if (!said.length) said.push(...put('here'));
    const fresh = said.filter((t) => !sim.spoken.includes(t));
    const from = fresh.length ? fresh : said;
    return from.length ? from[(tally(def.id) + tally(word)) % from.length] : null;
  };

  const here = spot(sim, placeNow(sim));
  const home = homeOf(sim, def.id);
  // Something being built, or built: whoever is at it, or has been, has words for it.
  const work = any ? null : countryOf(sim)?.saysOfWork(sim, def.id, `${phrase} ${word}`);
  if (work) return work.startsWith('"') ? work : say(sim.things().some((t) => t.nouns.includes(noun)) ? 'here' : 'plain', work, here);

  const thing = sim.things().find((t) => t.nouns.includes(noun) || t.nouns.includes(word));
  const body = sim.rs.actors.find((b) => b.act !== 'dead' && b.ref !== def.id && (b.kind === 'npc' ? sim.content.chars[b.ref] : sim.content.enemies[b.ref])?.nouns?.includes(noun));
  const kinds = new Set<string>();
  if (thing || body) for (let k: string | undefined = kindOf(sim, { word, noun, def: thing, alive: !!body }); k; k = sim.content.matter?.kinds[k].of) kinds.add(k);
  const kin = here.settled && home === here.room;
  const spots: { at: Spot; mine: boolean; near: boolean }[] = [];
  const named = plain(phrase) === plain(roomOf(sim.content, sim.state.room)?.name ?? '\n');
  if (thing || body || any || named) spots.push({ at: here, mine: here.who === def.id || kin, near: true });
  const theirs = home ? { ...spot(sim, home), who: kin ? here.who : def.id } : { ...here, who: def.id, trade: '', settled: false };
  const tools = theirsOf(sim, def.id, home);
  // (Asked about their own things when they are somewhere else, it is their own that are meant.)
  if (home !== here.room || !(thing || body)) spots.push({ at: theirs, mine: true, near: false });

  const fits = (x: AroundFact, s: (typeof spots)[number]): string | null => {
    const words = x.words.split(' ');
    if (any !== words[0].startsWith('#')) return null;
    if (x.wears ? !def.spec[x.wears as keyof CharSpec] : any ? !words.some((w) => kinds.has(w.slice(1))) : false) return null;
    if (words[0] === '@place' ? !(s.near || home === here.room) || plain(phrase) !== plain(roomOf(sim.content, sim.state.room)?.name ?? '\n') : words[0] === '@home' ? s.near || !home || plain(phrase) !== plain(roomOf(sim.content, home)?.name ?? '\n') : !any && !words.some((w) => names.has(w))) return null;
    const by = x.by?.split(' ');
    if (by && !by.some((b) => (b[0] === '@' ? s.at.room === b.slice(1) : b === 'settled' ? s.at.settled : b === 'nobody' ? !s.at.who : b === s.at.trade || b === s.at.who || b === s.at.room || (s.mine && b === def.id)))) return null;
    // What is neither here nor among the things that are theirs is not in front of them.
    if (!s.near && !x.wears && words[0][0] !== '@' && !(tools.some((t) => names.has(t)) || (!!by && by.some((b) => b === s.at.trade || b === def.id)) || x.far)) return null;
    if (x.if && !all(sim, x.if)) return null;
    const text = s.mine && x.mine ? x.mine : x.wears ? null : x.says;
    return !text || (/%[on]/.test(text) && (!s.at.who || s.at.who === def.id)) ? null : text;
  };
  for (const s of any ? spots.slice(0, 1) : spots) for (const x of a.facts) {
    const text = fits(x, s);
    if (text) return say(x.far || (!s.near && !x.wears) || (body && !thing) ? 'plain' : s.mine && text === x.mine ? 'mine' : 'here', text, s.at);
  }
  return null;
}

/** Is this theirs, so that being asked about it is being asked about their own? */
export function isTheirs(sim: Sim, def: CharDef, noun: string): boolean {
  const a = sim.content.around;
  const home = homeOf(sim, def.id);
  return !!a && `${a.homes[def.id]?.tools ?? ''} ${home ? a.house : ''}`.split(' ').some((w) => w === noun || sim.parser.nounOf(w) === noun);
}
