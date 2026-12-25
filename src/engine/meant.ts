// What a typed sentence says, weighed against what there is to tell (Content.tidings). A sentence is
// taken for a piece of news only where the news is what it says: most of its words have to be the
// news's own, and a word that a dozen other things are also told in ("dead", "north", a name) counts
// for less than one that only belongs to this. What somebody says will happen, or would, or has not,
// is not news of what has.

import type { Tiding, TidingsDef } from './types';

/** How something was put: about a thing ("about the gate"), or that it is so ("that the gate is open"). */
export type Form = 'about' | 'that';

const SMALL = new Set(
  ('a an the of to in at on by is are was were am has have had been be being that this these those about it its and or but so up out down off now again then yet still just all really very too also only even ' +
    'his her their my your our mine yours with for from there here they he she who how where why what which when i you we us me them him some any ' +
    'know knows knew heard hear saw see seen found find met meet think thought say says said tell told been gone got come came did do does done thing things something anything not never no nothing nobody none').split(' '),
);
/** The word without its endings, so that what is walking and what has walked are the same to a match. */
export const stem = (w: string): string => {
  const s = w.length > 4 ? w.replace(/(?:ings?|ers?|ed|es)$/, '') : w;
  const t = s.length > 2 ? s : w;
  return (t.length > 3 ? t.replace(/s$/, '') : t).replace(/([^aeiou])\1$/, '$1').replace(/y$/, 'i').replace(/(?<=..)e$/, '');
};
export const contentWords = (s: string): string[] => [...new Set(s.toLowerCase().replace(/[’']s\b/g, '').replace(/[’']/g, '').replace(/[^a-z ]+/g, ' ').split(' ').filter((w) => w && !SMALL.has(w)).map(stem))];

const UNSURE = /\b(?:will|would|wont|if|when|should|could|can|cant|must|might|may|shall|ought|wants?|needs?|going to|lets|please|hopes?|wish|wishes)\b/;
const NOT = /\b(?:not|never|no|nothing|nobody|none|isnt|arent|wasnt|werent|hasnt|havent|hadnt|didnt|doesnt|dont)\b/;
const flat = (s: string): string => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();

const seenIn = new WeakMap<TidingsDef, Map<string, number>>();
/** In how many different pieces of news a word is found. */
function shared(d: TidingsDef): Map<string, number> {
  let m = seenIn.get(d);
  if (!m) {
    m = new Map();
    for (const t of d.facts) for (const w of vocabulary(t)) m.set(w, (m.get(w) ?? 0) + 1);
    seenIn.set(d, m);
  }
  return m;
}
/** Whose the thing is that it tells of: "the smith's girl" is not about the smith. */
const owners = (t: Tiding): Set<string> => new Set([...`${t.words} ${t.row} ${t.is}`.matchAll(/(\w+)['’]s\b/g)].map((m) => stem(m[1].toLowerCase())).filter((w) => !contentWords(`${t.words} ${t.row}`.replace(/\w+['’]s\b/g, '')).includes(w)));
const vocabulary = (t: Tiding): Set<string> => new Set(contentWords(`${t.words} ${t.row} ${t.is}`));

/** What a word is worth in saying which piece of news is meant: 1 where only one has it, and less for each that shares it. */
export const weightOf = (d: TidingsDef, w: string): number => {
  const n = shared(d).get(w);
  return n ? Math.max(0.2, 1 / (1 + 0.35 * (n - 1))) : 0.9;
};

/** The sentence, with what it denies turned about: not dead is alive. */
const turned = (s: string): string => flat(s).replace(/\b(?:(?:is|are|was) )?(?:not|isnt|arent|never) (?:yet )?dead\b(?: yet)?/g, 'alive').replace(/\b(?:(?:is|are) )?(?:not|isnt|arent|no longer) alive\b/g, 'dead');

/** Whether a sentence says something is so, or only names a thing: "the gate" is a thing, however it was put. */
export const formOf = (link: string, what: string): Form => (/^(?:about|of|regarding)/.test(link) || contentWords(what).length < 2 ? 'about' : 'that');

/** How well a sentence says a piece of news: 0 for not at all. */
export function fits(d: TidingsDef, t: Tiding, text: string, form: Form): number {
  const said = turned(text);
  const news = flat(`${t.row} ${t.is}`);
  if ([t.row, t.is, t.whose?.you ?? t.is].some((s) => flat(s) === said || flat(s) === flat(text))) return 100;
  const typed = contentWords(said);
  if (!typed.length) return 0;
  if (form === 'that') {
    const maybe = UNSURE.exec(said);
    if (maybe && !news.includes(maybe[0])) return 0;
    // (What the headline of it denies; not that somebody "has not stopped talking".)
    if (NOT.test(said) && !NOT.test(flat(t.row))) return 0;
  }
  const has = vocabulary(t);
  const whose = owners(t);
  let [hit, all, hits, own] = [0, 0, 0, 0];
  for (const w of typed) {
    const n = weightOf(d, w);
    all += n;
    if (has.has(w)) (hit += n), hits++, (own += Number(whose.has(w)));
  }
  const cover = hit / all;
  if (!hits || cover < (form === 'that' ? 0.6 : 0.5) || (form === 'that' && (hits < 2 || hits === own))) return 0;
  return hit * (0.5 + cover / 2);
}
