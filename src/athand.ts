// What a phone offers in words, and in what order: there is only room for the first two or three of
// them over the sword, and the rest are behind one more button.

import { fightOffers } from './engine/foes';
import type { Offer, Shell } from './engine/shell';

export interface AtHand {
  /** What can be done where the player stands, the most wanted first. */
  here: Offer[];
  /** The words of power and the spells, which have a button of their own. */
  magic: Offer[];
  /** Is this kept behind the button for the rest? Changing weapons is, where there is nothing about to use one on. */
  tucked: (o: Offer) => boolean;
  /** Is this a word with somebody who has something to ask, or what a story is waiting for? */
  asks: (o: Offer) => boolean;
}

export function atHand(shell: Shell): AtHand {
  const { sim } = shell;
  const all = shell.suggest();
  const spoken = new Set(sim.p.words.map((id) => Object.values(sim.content.words).find((w) => w.id === id)?.verb));
  const isMagic = (o: Offer): boolean => o.line === 'cast' || o.line.startsWith('cast ') || spoken.has(o.line);
  const asks = (o: Offer): boolean => !!o.wanted || o.line.startsWith('talk') && [...shell.askers].some((id) => sim.content.chars[id]?.nouns.some((n) => o.line.split(' ').includes(n)));
  // In a fight, what can be done about it comes first: out of the way of a blow before anything, and
  // then what suits just these foes, before what suits any.
  const fight = new Set(fightOffers(sim).map((o) => o.line));
  const inFight = (o: Offer): number => (o.line === 'step aside' ? 0 : o.line === 'stand your ground' ? 2 : o.line === 'back away' ? 3 : 1);
  // Looking round is always there to be done, so it goes last; the way out is next to it.
  const rank = (o: Offer): number => {
    if (fight.has(o.line)) return inFight(o);
    if (o.wanted) return 8;
    if (o.line === 'look') return 19;
    if (o.line === 'leave') return 17;
    if (o.line.startsWith('ready ')) return fight.size ? 9 : 18;
    if (o.begun) return 10.5;
    if (o.line.startsWith('talk')) return asks(o) ? 10 : 11;
    if (o.line.startsWith('take')) return 12;
    return o.line === 'go in' ? 13 : 14;
  };
  const quarry = sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead') || all.some((o) => o.line.startsWith('shoot '));
  return {
    // (The map and the draughts have buttons of their own too.)
    here: all.filter((o) => (fight.has(o.line) || !isMagic(o)) && o.line !== 'map' && o.line !== 'drink potion').sort((a, b) => rank(a) - rank(b)),
    magic: all.filter((o) => isMagic(o) && !fight.has(o.line)),
    tucked: (o) => o.line.startsWith('ready ') && !quarry,
    asks,
  };
}
