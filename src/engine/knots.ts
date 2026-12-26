// What a button must not give away. An offer says what the hero can plainly see to do; where the
// thing to do is the answer to something (which spell opens the ice, that the drain can be cleared),
// it is kept back (`knot`), and what is offered is to look at the thing. Whoever has looked, and
// would sooner be told, can Think it over, and then the buttons say it. So nobody who only taps is
// ever stuck, and nobody is told what they did not ask. Typing it, or trying the spell, always works.
// `npm run qa -- gives` lists every offer there is, and fails on any that nobody has judged.

import { all } from './rules';
import type { Sim } from './sim';
import { aimsOf, type Aim } from './spellwork';
import type { Content, ThingDef } from './types';

const released = (sim: Sim, line: string): boolean => !!sim.rs.thought?.includes(line);

/** Is this offer the answer to something, and still kept back? */
const kept = (sim: Sim, t: ThingDef, line: string): boolean => (t.knot === true || !!t.knot?.includes(line)) && !released(sim, line);

/** The line a button would have for a spell at something here. */
export const aimLine = (id: string, a: Aim): string => `cast ${id} at ${a.word}`;

/** Uses that only light a fire: no secret anywhere, unless the fire itself is the answer (`knot`). */
export const LIGHTS = ['hearth', 'fire'];

/** Uses that show what nobody could see was there to be shown. */
const UNSEEN = new Set(['flame.snow', 'light.tracks']);

/**
 * May a button say that a spell would do this here? What it does anywhere, to the hero or to a fire,
 * is no secret; what it does to a thing that is in the way is, until the spell has once been used so.
 */
export const plainAim = (sim: Sim, id: string, a: Aim): boolean =>
  !(a.here || UNSEEN.has(`${id}.${a.use}`)) || (!!a.use && !!sim.state.flags[`cast.${id}.${a.use}`]) || released(sim, aimLine(id, a));

/** What is to be tried on a thing, as the buttons have it: what is plain, and whether anything is kept back. */
export function triesOn(sim: Sim, t: ThingDef): { lines: string[]; held: string[] } {
  const every = sim.triesOf(t);
  if (!t.knot || (t.clue === 'look' ? eyed(sim, t) : t.clue && all(sim, t.clue))) return { lines: every, held: [] };
  return { lines: every.filter((l) => !kept(sim, t, l)), held: every.filter((l) => kept(sim, t, l)) };
}

/** Is an offer that goes with no one thing (Content.offers) kept back? Not once what points to it is known. */
export const offerHeld = (sim: Sim, o: NonNullable<Content['offers']>[number]): boolean => !!o.knot && !released(sim, o.say) && !(o.knot.length && all(sim, o.knot)) && !(o.seen && sim.rs.eyed?.includes(o.seen));

/** Has the player looked at this, here? */
export const eyed = (sim: Sim, t: ThingDef): boolean => !!sim.rs.eyed?.includes(t.id);

/** What a button to look at it calls it: the word its own line has for it ("wade through the water"), if it answers to that. */
const called = (sim: Sim, t: ThingDef, lines: string[]): string =>
  lines.flatMap((l) => l.split(' ').slice(1).reverse()).find((w) => t.nouns.includes(sim.parser.nounOf(w) ?? '')) ?? t.nouns[0];

/** Everything here that is kept back: what is to be looked at first, and what thinking it over would bring to mind. */
export function musings(sim: Sim): { look: { t: ThingDef; word: string }[]; lines: string[] } {
  const look: { t: ThingDef; word: string }[] = [];
  const lines: string[] = [];
  const { p } = sim;
  const spells = p.spells.flatMap((id) => aimsOf(sim, id).filter((a) => a.offer && a.here && !plainAim(sim, id, a)).map((a) => ({ line: aimLine(id, a), nouns: a.nouns })));
  // In the dark nothing can be looked at: what the hand finds can only be thought over.
  const dark = sim.isDark();
  const things = sim.things().filter((t) => !dark || t.felt);
  for (const t of things) {
    if (Math.hypot(p.x - t.x, (p.y - t.y) * 2) > (t.reach ?? 30)) continue;
    const held = [...triesOn(sim, t).held, ...spells.filter((s) => s.nouns.some((n) => t.nouns.includes(n))).map((s) => s.line)];
    if (!held.length) continue;
    if (dark || eyed(sim, t)) lines.push(...held);
    else look.push({ t, word: called(sim, t, held) });
  }
  if (dark) return { look, lines };
  // What goes with no one thing there is to be looked at.
  lines.push(...spells.filter((s) => !s.nouns.some((n) => things.some((t) => t.nouns.includes(n)))).map((s) => s.line));
  lines.push(...(sim.content.offers ?? []).filter((o) => all(sim, o.if) && offerHeld(sim, o)).map((o) => o.say));
  return { look, lines: [...new Set(lines)] };
}

/** Something here has been looked at (or read, or listened to): whatever answers to one of these words. */
export function eye(sim: Sim, nouns: string[]): void {
  for (const t of sim.things()) if (t.nouns.some((n) => nouns.includes(n)) && !eyed(sim, t)) (sim.rs.eyed ??= []).push(t.id);
}

/** The player has thought it over: these are offered from now on. */
export function release(sim: Sim, lines: string[]): void {
  sim.rs.thought = [...new Set([...(sim.rs.thought ?? []), ...lines])];
}
