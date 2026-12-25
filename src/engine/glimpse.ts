// Glimpses: the small particular things the generated country lets the player see of somebody's
// life (a child's boots packed in straw, a name burned into a lid). The country is made of
// patterns, and a pattern may be met any number of times; but a glimpse seen twice was never a
// glimpse. So each is told of in one place in a playthrough, and anywhere else the same pattern
// turns up, something else is, or only what is plainly there.
//
// They are written into a text with `once`, and settled when the text is told: whichever place
// tells of one first keeps it, and says the same whenever it is asked again.

import type { Value } from './types';

const OPEN = '\u27e6';
const BAR = '\u00a6';
const SHUT = '\u27e7';
const ANY = new RegExp(`${OPEN}([^${OPEN}${SHUT}]*)${SHUT}`);

/**
 * One of these glimpses, whichever has not been told of anywhere else; or, when they all have,
 * `plain`. Texts with the same key are about the same thing: a place that has the second glimpse
 * under a key in one text has the second under it in every other. A key may name the place it
 * belongs to after an @, where that is not the room the player is in.
 */
export const once = (key: string, plain: string, ...glimpses: string[]): string => OPEN + [key, ...glimpses, plain].join(BAR) + SHUT;

/**
 * Sentences made up of parts, one of each: every part changes from each of them to the next, and
 * where the lists are of lengths with nothing in common, all the ways of putting them together come
 * round before any does again. (Neighbouring places are told from different lines of a list like this.)
 */
export const parts = (...lists: string[][]): string[] =>
  Array.from({ length: lists.reduce((n, l) => n * l.length, 1) }, (_, i) => lists.map((l) => l[i % l.length]).join(''));

/**
 * What fills in the words of a pattern that comes in several variants: every variant's, told as one
 * thing (see `once`), so that no two places are the same one.
 */
export function dealt(id: string, variants: Record<string, string>[] = [], spare: Record<string, string> = {}): Record<string, string> {
  const keys = [...new Set([...variants, spare].flatMap((v) => Object.keys(v)))];
  return Object.fromEntries(keys.map((k) => [k, once(`${id}.is`, spare[k] ?? '', ...variants.map((v) => v[k] ?? spare[k] ?? ''))]));
}

/** The place a room is part of: a vault, whichever of its rooms this is, or the room itself. */
const placeOf = (room: string): string => room.replace(/^(vault_-?\d+_-?\d+)_\d+$/, '$1');

const tally = (s: string): number => {
  let n = 7;
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
  return n;
};

/** A text as it is told in a room, with whatever glimpses it holds settled on. */
export function toldAt(text: string, room: string, flags: Record<string, Value>): string {
  if (!text.includes(OPEN)) return text;
  let out = text;
  for (let m = ANY.exec(out); m; m = ANY.exec(out)) {
    const [name, ...ways] = m[1].split(BAR);
    const [key, where] = name.split('@');
    const place = where ?? placeOf(room);
    const plain = ways.pop()!;
    const flag = (i: number): string => `told.${key}.${i}`;
    let at = ways.findIndex((_, i) => flags[flag(i)] === place);
    for (let k = 0; at < 0 && k < ways.length; k++) {
      const i = (tally(place) + k) % ways.length;
      if (!flags[flag(i)]) flags[flag((at = i))] = place;
    }
    out = out.slice(0, m.index) + (at < 0 ? plain : ways[at]) + out.slice(m.index + m[0].length);
  }
  return out.replace(/ {2,}/g, ' ').trim();
}

/** Every way a text may be told: with each glimpse in it, and without. For checking them all. */
export function tellings(text: string): string[] {
  const m = ANY.exec(text);
  if (!m) return [text.replace(/ {2,}/g, ' ').trim()];
  return m[1].split(BAR).slice(1).flatMap((way) => tellings(text.slice(0, m.index) + way + text.slice(m.index + m[0].length)));
}
