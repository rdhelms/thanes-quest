// The grid: every thing named or drawn, by every plain verb and every runeword. What the world's
// words name or its picture draws should answer to its own nature wherever it is met, so what is
// counted here is every pair that gets nothing but a stock refusal: "You see nothing like that
// here", "only part of the scenery", "It is not yours, not loose, or not worth the trouble", or a
// word said to a thing that answers as if nothing had been named.
//
// Used by `qa -- nouns` (every place, by day) and `qa -- scenes` (the story's own scenes).

import { Sim } from '../src/engine/sim';
import { nearestGround } from '../src/engine/walk';
import type { Behaviour } from '../src/engine/sim';
import type { Content } from '../src/engine/types';
import type { Scene } from '../src/engine/scene';

/** Each line of the grid, %s being the thing. */
export const GRID: Record<string, string> = {
  look: 'look at the %s', take: 'take the %s', use: 'use the %s', burn: 'burn the %s', break: 'break the %s', read: 'read the %s',
  wear: 'put on the %s', touch: 'touch the %s', open: 'open the %s', push: 'push the %s',
  veth: 'say veth to the %s', iska: 'say iska to the %s', sol: 'say sol to the %s', orun: 'say orun to the %s',
};

/** What the game says when it has nothing to say. */
export function stockLines(c: Content): RegExp[] {
  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[a-z]/g, '.*?');
  const keys = ['notHere', 'cantTake', 'scenery', 'nothingSpecial', 'unknownWord', 'cantUse', 'notCarried', 'cantEquip', 'talkThing', 'takePerson', 'shrug', 'notClose', 'noVerb', 'personAway'];
  const texts = [...keys.map((k) => c.text[k]).filter(Boolean), ...c.fallbacks];
  for (const r of c.rules) {
    const on = typeof r.on === 'string' ? [r.on] : r.on ?? [];
    const wild = on.length > 0 && on.every((p) => p.split(' ').slice(1).every((w) => w === '*'));
    if (wild && !r.if && r.do.every((e) => 'say' in e)) for (const e of r.do) if ('say' in e) texts.push(e.say);
  }
  // A lit spark with nothing to say of what it was held to, and a word that found nothing it was said to.
  texts.push('You strike a spark, and out here it would take. But there is nothing here you want burnt.', 'You strike the steel into a pinch of dry moss. It catches. Then the little flame lies down flat, as if a wind were pressing on it, though there is no wind; and it goes out, without smoking.');
  for (const w of Object.values(c.words)) if (w.bare) texts.push(w.bare);
  return [...new Set(texts)].map((t) => new RegExp(`^${esc(t.trim())}$`, 's'));
}

/** Pictures built so far, shared by every game these tools set up. */
export const scenes = new Map<string, Scene>();

export interface GridCount { tried: number; bad: Map<string, Map<string, string[]>>; byVerb: Map<string, [number, number]> }
export const newGrid = (): GridCount => ({ tried: 0, bad: new Map(), byVerb: new Map(Object.keys(GRID).map((v) => [v, [0, 0]])) });

/** Try every line of the grid on each of these things, standing by it, each in a fresh copy of the game as it stands. */
export function tryGrid(c: Content, behaviours: Record<string, Behaviour>, from: Sim, phrases: Iterable<string>, count: GridCount, log?: (line: string) => void, skip: string[] = []): void {
  const stock = stockLines(c);
  const state = JSON.parse(JSON.stringify(from.state)) as typeof from.state;
  state.player.words = Object.values(c.words).map((w) => w.id);
  if (!state.player.inv.flint) state.player.inv.flint = 1;
  state.player.cd = {};
  const saved = JSON.stringify(state);
  const say = (line: string, phrase: string): string[] => {
    const s = new Sim(c, { saved: JSON.parse(saved), behaviours, scenes });
    for (const a of s.rs.actors) if (c.enemies[a.ref]?.ai !== 'prey') a.ai.calm = 1e6;
    const nouns = s.parser.nounsIn(phrase);
    const at = s.things().find((t) => nouns.includes(t.nouns[0])) ?? s.things().find((t) => t.nouns.some((n) => nouns.includes(n)));
    if (at) [s.p.x, s.p.y] = nearestGround(s.scene(), at.x, at.y + 4, 40);
    s.drain();
    s.step([{ t: 'say', line }]);
    return s.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : e.t === 'page' ? e.lines : e.t === 'walk' || e.t === 'approach' ? ['(walks to it)'] : []));
  };
  for (const phrase of phrases)
    for (const [verb, line] of Object.entries(GRID)) {
      if (skip.includes(verb)) continue;
      const said = say(line.replace('%s', phrase), phrase);
      count.tried++;
      const v = count.byVerb.get(verb)!;
      v[0]++;
      // A word said to a thing that gets what the word would get said to nothing has not been said to it:
      // unless what it gets is about the thing.
      // (Skill learnt by the way is no answer.) One thing said that is about it is enough.
      const bare = c.words[verb] ? say(verb, phrase) : [];
      const answers = said.filter((t) => !stock.some((r) => r.test(t.trim())) && !/^\w+ is now \d+\.$/.test(t) && !(bare.includes(t) && !mentions(c, t, phrase)));
      const failed = !answers.length;
      if (failed) {
        v[1]++;
        const of = count.bad.get(phrase) ?? count.bad.set(phrase, new Map()).get(phrase)!;
        (of.get(verb) ?? of.set(verb, []).get(verb)!).push(from.state.room);
      }
      log?.(`${failed ? 'x' : ' '} ${from.state.room}: ${line.replace('%s', phrase)} -> ${(answers[0] ?? said[0] ?? '(nothing)').replace(/\n+/g, ' / ').slice(0, 170)}`);
    }
}

/** Is a thing so called spoken of in this answer? */
function mentions(c: Content, said: string, phrase: string): boolean {
  const word = phrase.split(' ').pop()!.replace(/s$/, '');
  const id = Object.entries(c.vocab.nouns).find(([k, v]) => k === word || v.includes(word) || v.includes(`${word}s`));
  return [word, ...(id ? [id[0], ...id[1]] : [])].some((w) => new RegExp(`\\b${w}s?\\b`, 'i').test(said));
}

export function gridReport(g: GridCount, rows = 40): void {
  const refused = [...g.byVerb.values()].reduce((n, [, b]) => n + b, 0);
  console.log(`grid: ${g.tried} pairs of a thing and a verb or a word tried; ${refused} got only a stock refusal (${((100 * refused) / Math.max(1, g.tried)).toFixed(1)}%).`);
  console.log('  ' + [...g.byVerb].map(([v, [n, b]]) => `${v} ${b}/${n}`).join('  '));
  const worst = [...g.bad].map(([p, m]) => [p, [...m.values()].reduce((n, w) => n + w.length, 0), [...m.keys()].join(','), [...new Set([...m.values()].flat())].slice(0, 3).join(', ')] as const).sort((a, b) => b[1] - a[1]);
  for (const [p, n, verbs, where] of worst.slice(0, rows)) console.log(`  ${p.padEnd(22)} ${String(n).padStart(4)}  ${verbs}  (${where})`);
}
