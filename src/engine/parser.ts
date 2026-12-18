// Turns a typed line into a verb and nouns, using word groups from the game's vocabulary.

import type { VocabDef } from './types';

export type Parsed =
  | { ok: true; verb: string; nouns: string[] }
  | { ok: false; why: 'empty' }
  | { ok: false; why: 'unknown'; word: string }
  | { ok: false; why: 'noverb'; nouns: string[] };

const MAX_PHRASE = 6;

export class Parser {
  private verbs = new Map<string, string>();
  private nouns = new Map<string, string>();
  private ignore: Set<string>;

  constructor(vocab: VocabDef) {
    this.ignore = new Set(vocab.ignore);
    for (const [id, words] of Object.entries(vocab.verbs)) for (const w of [id, ...words]) this.verbs.set(w, id);
    this.addNouns(vocab.nouns);
  }

  addNouns(groups: Record<string, string[]>): void {
    for (const [id, words] of Object.entries(groups)) for (const w of [id, ...words]) this.nouns.set(w, id);
  }

  /** Is this one of the little words passed over in a line ("the", "at", "great")? */
  ignored(word: string): boolean {
    return this.ignore.has(word);
  }

  hasVerb(id: string): boolean {
    return [...this.verbs.values()].includes(id);
  }

  /** The verb a word or phrase stands for, if it is one. */
  verbOf(phrase: string): string | undefined {
    return this.verbs.get(phrase);
  }

  hasNoun(id: string): boolean {
    return [...this.nouns.values()].includes(id);
  }

  /** Is this one word the plural of a thing: "pelts", "swords", "draughts"? */
  plural(word: string): boolean {
    const w = word.toLowerCase();
    if (!/s$/.test(w) || this.verbs.has(w) || this.ignore.has(w)) return false;
    const one = [w.replace(/es$/, ''), w.replace(/s$/, '')].filter((s) => s !== w).map((s) => this.nouns.get(s)).find(Boolean);
    return !!one && (this.nouns.get(w) ?? one) === one && w !== one;
  }

  /**
   * The things a line mentions, whatever else is in it: words the game does not know and words
   * that do things are passed over. For a question, where only what it is about matters.
   */
  nounsIn(line: string): string[] {
    const words = line.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(' ').map((w) => w.replace(/'s$/, '').replace(/^'+|'+$/g, '')).filter(Boolean);
    const nouns: string[] = [];
    for (let i = 0; i < words.length; ) {
      let n = Math.min(MAX_PHRASE, words.length - i);
      for (; n >= 1; n--) {
        const phrase = words.slice(i, i + n).join(' ');
        const noun = this.nouns.get(phrase) ?? (n === 1 && !this.ignore.has(phrase) ? this.nouns.get(phrase.replace(/s$/, '')) ?? this.nouns.get(phrase.replace(/es$/, '')) : undefined);
        if (noun) {
          nouns.push(noun);
          break;
        }
      }
      i += Math.max(1, n);
    }
    return nouns;
  }

  /** How many words, from `i`, the longest known phrase there takes up (0 if none). */
  private reach(words: string[], i: number): number {
    for (let n = Math.min(MAX_PHRASE, words.length - i); n >= 1; n--) {
      const phrase = words.slice(i, i + n).join(' ');
      if (this.nouns.has(phrase) || this.verbs.has(phrase)) return n;
    }
    return 0;
  }

  parse(line: string): Parsed {
    const words = line
      .toLowerCase()
      .replace(/[^a-z0-9' ]+/g, ' ')
      .split(' ')
      // "Runa's tonic" is read as "runa tonic".
      .map((w) => w.replace(/'s$/, '').replace(/^'+|'+$/g, ''))
      .filter(Boolean);
    if (!words.length) return { ok: false, why: 'empty' };

    let verb = '';
    const nouns: string[] = [];
    let i = 0;
    while (i < words.length) {
      // A little word that begins a phrase ("the dead") gives way to a longer phrase just after it
      // ("the dead tree" is a dead tree, not the dead and a tree).
      if (this.ignore.has(words[i]) && this.reach(words, i + 1) > this.reach(words, i) - 1) {
        i++;
        continue;
      }
      let hit = false;
      // Longest phrase first, so "pick up" beats "pick".
      for (let n = Math.min(MAX_PHRASE, words.length - i); n >= 1 && !hit; n--) {
        const phrase = words.slice(i, i + n).join(' ');
        // The verb usually comes first, but need not: "have my sword tempered".
        const asVerb = !verb ? this.verbs.get(phrase) : undefined;
        // A plain plural of a known thing is that thing: "crowns", "candles".
        const asNoun = this.nouns.get(phrase) ?? (n === 1 && !this.verbs.has(phrase) && !this.ignore.has(phrase) ? this.nouns.get(phrase.replace(/s$/, '')) ?? this.nouns.get(phrase.replace(/es$/, '')) : undefined);
        if (asVerb) verb = asVerb;
        else if (asNoun) nouns.push(asNoun);
        else continue;
        i += n;
        hit = true;
      }
      if (hit) continue;
      if (!this.ignore.has(words[i])) return { ok: false, why: 'unknown', word: words[i] };
      i++;
    }
    if (!verb) return nouns.length ? { ok: false, why: 'noverb', nouns } : { ok: false, why: 'empty' };
    return { ok: true, verb, nouns };
  }
}

/**
 * Does a parsed command match a pattern such as "open door", "ask elder *" or "take torch|brand"?
 * The pattern must account for every noun typed; * stands for any one noun.
 */
export function matches(pattern: string, verb: string, nouns: string[]): boolean {
  const parts = pattern.split(' ').filter(Boolean);
  if (parts.length !== nouns.length + 1) return false;
  const fits = (part: string, word: string): boolean => part === '*' || part.split('|').includes(word);
  return fits(parts[0], verb) && nouns.every((n, i) => fits(parts[i + 1], n));
}
