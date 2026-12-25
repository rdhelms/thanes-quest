// How each person puts things (Content.voices): what is to be said comes from how things stand, and is
// worked out elsewhere (tidings.ts, settletalk.ts, country.ts, settle.ts); here it is put in the words
// of whoever is saying it.

import type { Content } from './types';

/** Every sentence begun with a capital, whatever was put at the front of it: not the "says" after a question, nor what follows on from a "...". */
export const cap = (s: string): string => s.replace(/(^\W*|(?:(?<!\.\.)\.|[!?]) "?|[.!?]" ")([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());

/** Everything somebody might say of a thing, or nothing if it is nothing they would ever have to say. */
export const ways = (content: Content, who: string, key: string): string[] => content.voices?.[who]?.says[key] ?? [];

/** The same, with what is told put into it: `fill` is the letters after the %, and what each stands for. */
export const putting = (content: Content, who: string, key: string, fill: Record<string, string> = {}): string[] =>
  ways(content, who, key).map((t) => cap(Object.entries(fill).reduce((a, [k, v]) => a.replaceAll(`%${k}`, v), t)));
