// Lines as people type them (Content.plain). Every line the play testers ever typed is kept in
// tests/corpus, and typed again by `npm run qa -- corpus`; what the parser has no word for, or would
// take for something else, is put in words it knows here, or answered, before anything else reads it.

import { all, run } from './rules';
import type { Sim } from './sim';

const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

/**
 * The line in words the game knows; or null, where it has been answered. With `last`, those of them
 * that are only for what nothing else had an answer to.
 */
export function plainly(sim: Sim, line: string, last = false): string | null {
  const bare = (s: string): string => s.toLowerCase().replace(/[.!?]+\s*$/, '').replace(/\s+/g, ' ').trim();
  let l = bare(line);
  let out = line;
  // Where what is about goes by its ears, a thing thrown is a noise made on purpose (sense.ts).
  if (/^(?:throw|toss|chuck|hurl|fling|lob|roll) /.test(l) && sim.rs.actors.some((a) => a.act !== 'dead' && sim.content.enemies[a.ref]?.ear)) return out;
  for (const r of sim.content.plain ?? []) {
    if (!!r.last !== last) continue;
    const m = r.like.exec(l);
    if (!m || !all(sim, r.if)) continue;
    const fill = (text: string): string => text.replace(/\$(\d)/g, (_, n: string) => m[Number(n)] ?? '').replace(/\s+/g, ' ').trim();
    if (r.as !== undefined) {
      out = l = bare(fill(r.as));
      continue;
    }
    const say = Array.isArray(r.say) ? r.say[tally(l) % r.say.length] : r.say;
    if (say) sim.say(say.replace(/\$(\d)/g, (_, n: string) => m[Number(n)] ?? ''));
    if (r.do) run(sim, r.do);
    return null;
  }
  return out;
}
