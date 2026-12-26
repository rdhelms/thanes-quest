// What the list of a conversation shows. All that somebody can be asked, sold or given may be two
// dozen rows, and nobody reads that many with a village freezing round them. So a long list is
// folded: what matters now stays in sight, what is bought and sold goes under one row, and small
// talk, with whatever has been asked already and would get the same answer, goes under another.
// Nothing is taken away: each fold opens, and every row can still be typed.

import { all } from './rules';
import type { Sim } from './sim';

/** A row to choose: what it says, the line it sends, and whether it is only put on the typing line. */
export interface TalkRow { label: string; say: string; prefill?: true }
/** A row that opens others. */
export interface TalkFold { label: string; rows: TalkRow[] }

/** More rows than this (Farewell not counted) are folded. */
const LONG = 3;
const TRADE = /^(?:buy|sell|make|temper) /;
const topicOf = (say: string): string | undefined => /^ask \S+ about (.+)$/.exec(say)?.[1];

/** Which of somebody's answers to a thing stands now: asked again while it does, they only say the same. */
function answerNow(sim: Sim, id: string, topic: string): number {
  const t = sim.content.chars[id]?.topics?.[topic];
  return Array.isArray(t) ? t.findIndex((b) => all(sim, b.if)) : 0;
}

/** Remember that a row has been chosen, and what stood to be said to it then. */
export function chose(sim: Sim, id: string, say: string): void {
  const topic = topicOf(say);
  if (topic) sim.state.flags[`had.${id}.${topic}`] = answerNow(sim, id, topic);
}

/** The rows of a conversation, folded if there are too many of them to take in. `keep` are rows left where they were (their labels), so that a list does not close up under a thumb. */
export function talkRows(sim: Sim, id: string, keep: Set<string> = new Set()): (TalkRow | TalkFold)[] {
  const rows: TalkRow[] = (sim.content.chars[id]?.menu ?? []).filter((m) => all(sim, m.if));
  if (rows.length <= LONG) return rows;
  const small = sim.content.smalltalk ?? [];
  const idle = (r: TalkRow): boolean => {
    const topic = topicOf(r.say);
    if (!topic || keep.has(r.label)) return false;
    return small.includes(topic) || small.includes(`${id}.${topic}`) || sim.state.flags[`had.${id}.${topic}`] === answerNow(sim, id, topic);
  };
  const trade = rows.filter((r) => TRADE.test(r.say));
  const more = rows.filter(idle);
  const out: (TalkRow | TalkFold)[] = rows.filter((r) => !trade.includes(r) && !more.includes(r));
  // (A fold with one thing in it is only a longer way to it.)
  const fold = (of: TalkRow[], label: string): void => void (of.length > 1 ? out.push({ label: sim.text(label), rows: of }) : out.push(...of));
  fold(trade, 'talk.trade');
  fold(more, 'talk.more');
  return out;
}
