// What a finger could not have meant. An offer is one tap, and a tap can land on the wrong button;
// so one that would spend the last of something, or silver, or carry the player off somewhere, asks
// once before it is done. What it would do is found by doing it, on a copy of the game (as a price
// is: see price.ts), so nothing has to be marked by hand, and nothing new can be forgotten. A line
// that was typed was meant.

import { Sim } from './sim';
import type { ItemDef } from './types';

/** Walking, looking, talking and the like: these never cost more than they say. */
const PLAIN = /^(?:look|examine|read|talk|ask|map|go|leave|ready|cast|strike|guard|step aside|back away|stand your ground|watch|think|wait|sit|kneel|save|help|quests?|feats|follow)\b/;

/** The things of a sort: all the food there is, or this one thing. */
const like = (sim: Sim, it: ItemDef): string[] => (it.kind === 'food' ? Object.keys(sim.p.inv).filter((id) => sim.content.items[id]?.kind === 'food') : [it.id]);
const carried = (sim: Sim, ids: string[]): number => ids.reduce((n, id) => n + (sim.p.inv[id] ?? 0), 0);

/**
 * What to ask before this is done, if it is something to be asked about: it spends silver, the last
 * of the food, the only draught or key or story thing of its kind, or it is a long way back from
 * where it goes. `label` is what the button says: what is given up by name is no surprise, unless
 * there is no getting it back. `picked`: the thing was picked out of the bag, and is what is meant.
 */
export function sure(sim: Sim, line: string, label: string, picked = false): string | null {
  if (PLAIN.test(line)) return null;
  const was = sim.p;
  const copy = new Sim(sim.content, { saved: structuredClone(sim.state), behaviours: sim.behaviours, scenes: sim.shared });
  copy.drain();
  copy.step([{ t: 'say', line }]);
  if (copy.state.room !== sim.state.room) return sim.text('sure.away', copy.room.name.replace(/^The /, 'the '));
  const lost = Object.keys(was.inv).filter((id) => (copy.p.inv[id] ?? 0) < was.inv[id]);
  // What is only put down can be picked up again.
  const down = (id: string): boolean => (copy.rs.ground ?? []).filter((g) => g.item === id).length > (sim.rs.ground ?? []).filter((g) => g.item === id).length;
  for (const id of lost) {
    const it = sim.content.items[id];
    if (!it || down(id)) continue;
    if (it.dear) return it.dear;
    if (picked) continue;
    const last = carried(copy, like(copy, it)) === 0;
    if (it.kind === 'food' && last) return sim.text('sure.food', sim.named(id, 1, true));
    // (The common red draught is there to be drunk in a hurry.)
    if (last && (it.kind === 'key' || (it.kind === 'potion' && !it.nouns.includes('potion')))) return sim.text('sure.last', it.name);
    if (last && !it.nouns.some((n) => label.toLowerCase().includes(n)) && it.keep) return sim.text('sure.last', it.name);
  }
  const silver = was.gold - copy.p.gold;
  return silver > 0 ? sim.text('sure.silver', String(silver)).replace('%n', String(was.gold)) : null;
}
