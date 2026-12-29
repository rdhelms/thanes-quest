// QA tool: does any button give away the answer to something? Every offer there is, on every thing in
// every kind of place, is either something the hero can plainly see to do, or is kept back until the
// player has looked and thought it over (`knot`, src/engine/knots.ts). What is plain is listed below, by
// how the line goes: an offer that is neither has not been judged by anybody, and fails.
//
//   npm run qa -- gives       (VERBOSE=1 lists what is kept back)

import { roomOf, wildId } from '../src/engine/frontier';
import { LIGHTS, plainAim } from '../src/engine/knots';
import { Sim } from '../src/engine/sim';
import type { RoomDef, Rule } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

/** How far out the country is walked. */
const FAR = 13;

/** What is plain to anybody standing there: to read what is written, open what is shut, take what lies about. */
const PLAIN: RegExp[] = [
  /^(?:read|look at|open|take|grab|enter|go into|go through|crawl through) /,
  /^(?:sit|sleep|rest|drink|eat|ring|knock|pet|climb|kneel)\b/,
  // A fire is a fire, and wood is for it.
  /^(?:light|lay) (?:the |a )?(?:hearth|fire|log|dead heather)\b/,
];
/** Judged one at a time: each with why it gives nothing away. */
const JUDGED: [RegExp, string][] = [
  [/^wait\b/, 'the hour and the weather are there to be seen (the Table by night is kept back)'],
  [/^(?:watch|check the snare|take hare|take ptarmigan|fish|cook|cut a hole)\b/, 'the animal is in the picture, or the tackle is carried for it'],
  [/^(?:mend the roof|build a|put a roof|put the glass|gather wood|stack wood|hang food|what does this place need|claim|do up the house|go into the (?:bedroom|workshop)|sweep the snow|patch the roof|fix the stool|put something on the shelf|go inside|enter$)/, 'work on a house, which says itself what it wants'],
  [/^(?:give (?:them|meat)|lead the ewe|help with|fill the woodstack|dig out the door|build up their fire|break a branch|light (?:a fire against|their fire)|cast (?:mend|flame|light)$)/, 'what somebody has asked for, or stands there without'],
  [/^(?:follow|go deeper|push the (?:door|slab)|pray|make (?:a wish|something)|brew$|tell them the news|pay the toll|search)/, 'what the place is for'],
  [/^(?:claim the camp|build up the outpost|trade at the stall|work at the bench|take the fish|harness the reindeer|take a bath|ride with a carrier)$/, 'what an outpost is for, and what the player built there themselves'],
  [/^(?:see to the sledge|empty the toll box)$/, 'the sledge stands there roped, and the box is the player\'s own'],
  [/^(?:lay a hand on the brow|go in at the gate|go in behind the ice)$/, 'the look of the landmark says it: the brow worn by hands, the gate, the gap in the ice'],
  [/^(?:dig in the hole|go through the heap)$/, 'the hole is there with a bucket over it, and the heap by the fire'],
  [/^(?:buy the spoon|pull the axe|lie down in it|dig(?: under the sign)?|pull out the (?:spoon|arrows)|cut some cheese|lift the flat tent|pull up the bucket)$/, 'an oddity by the way: it looks like what is to be done with it, and what comes of it is not said'],
  [/^call Ash$/, 'only once she is named, and has been called to'],
  [/^put the bottle on the table$/, 'Marta says where to put it'],
  [/^(?:keep watch|dig the snow)$/, 'only once it has been asked for'],
  [/^(?:work on it|decide$|press on into the dark|ask for hands|put down what you have for it|dig stone|fell a tree|put meat in the pot|rope it down|empty the box|send for a cart|(?:set up|clear|leave|mend|send|put back|light|raise|fill|winter|stack wood for|build|open) .*(?:bridge|toll box|wheel|flour|basket|beacon|wall|beasts?|mill|drove road)\b)/, 'work the player has taken up, which says itself what it wants, or how it is to be used once it stands'],
  [/^(?:pull rod|blow the horn|skate|bathe|write in the book|listen to the hump|dig the seam|light the (?:lantern|lamp|oven)|look (?:cairn|snowman))\b/, 'the thing stands there to be used, and nothing hangs on it'],
];

/** Every place that differs from the others in what can be done there, nearest first. */
function places(): string[] {
  const sign = (r: RoomDef): string => JSON.stringify([(r.things ?? []).map((t) => [t.id, t.try, t.tryWhen, t.knot]), (r.rules ?? []).map((x) => x.aim)]);
  const out = new Map<string, string>();
  const cells = Array.from({ length: (2 * FAR + 1) ** 2 }, (_, i): [number, number] => [(i % (2 * FAR + 1)) - FAR, Math.floor(i / (2 * FAR + 1)) - FAR]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const under = cells.flatMap(([x, y]) => [`crypt_${x}_${y}`, ...[1, 2, 3, 4, 5].map((k) => `vault_${x}_${y}_${k}`)]);
  for (const id of [...Object.keys(content.rooms), ...cells.map(([x, y]) => wildId(x, y)), ...under]) {
    let r: RoomDef | undefined;
    try { r = roomOf(content, id); } catch { continue; }
    if (r && !out.has(sign(r))) out.set(sign(r), id);
  }
  return [...out.values()];
}

/** The offers there are, and those of them kept back; what nobody has judged. */
export function gives(): { offers: number; kept: string[]; wrong: string[] } {
  const seen = new Map<string, boolean>();
  const kept: string[] = [];
  const wrong: string[] = [];
  const judge = (where: string, line: string, held: boolean): void => {
    if (seen.has(line) && seen.get(line) === held) return;
    seen.set(line, held);
    if (held) kept.push(`${line} (${where})`);
    else if (![...PLAIN, ...JUDGED.map(([re]) => re)].some((p) => p.test(line))) wrong.push(`"${line}" is offered at once (${where})`);
  };
  const sim = new Sim(content, { behaviours });
  for (const id of places()) {
    const room = roomOf(content, id)!;
    for (const t of room.things ?? []) {
      const lines = new Set([...(t.try ?? []), ...(t.tryWhen ?? []).flatMap((w) => w.try)]);
      for (const line of lines) judge(`${id}, ${t.id}`, line, t.knot === true || !!t.knot?.includes(line));
      if (Array.isArray(t.knot)) for (const line of t.knot) if (!lines.has(line)) wrong.push(`"${line}" is kept back and never offered (${id}, ${t.id})`);
    }
    for (const r of (room.rules ?? []).filter((x): x is Rule & { aim: NonNullable<Rule['aim']> } => !!x.aim && !x.aim.quiet)) {
      const spell = [r.on].flat().map((o) => /^cast (\w+)/.exec(o ?? '')?.[1]).find(Boolean) ?? 'flame';
      const aim = { use: r.aim.use, label: r.aim.at, word: r.aim.at.split(' ').pop()!, nouns: [], offer: true, do: () => {}, ...(r.aim.knot || !LIGHTS.includes(r.aim.use) ? { here: true as const } : {}) };
      judge(id, plainAim(sim, spell, aim) ? r.aim.at : `${spell}: ${r.aim.at}`, !plainAim(sim, spell, aim));
    }
  }
  for (const o of content.offers ?? []) judge('anywhere', o.say, !!o.knot);
  return { offers: seen.size, kept, wrong };
}

export function givesReport(aloud = false): number {
  const { offers, kept, wrong } = gives();
  if (aloud) for (const k of kept) console.log(`  kept back: ${k}`);
  for (const w of wrong) console.log(`  gives: ${w}`);
  console.log(`gives: ${offers} offers, ${kept.length} kept back until thought over, ${wrong.length} that nobody has judged.`);
  return wrong.length;
}
