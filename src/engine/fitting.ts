// What is said anywhere, to anything, said as it would be here: with a roof overhead, under the ground, or
// where the ground is on fire. The words are the content's (Content.fitting).

import { hotHere } from './cold';
import type { Sim } from './sim';
import type { Fit } from './types';

const DEEP = /^(?:crypt|vault)_/;

/** What sort of place this is to say anything in, the nearest to the mark first. In the snow, none of them. */
function sorts(sim: Sim): Fit[] {
  const hot: Fit[] = hotHere(sim) ? ['hot'] : [];
  if (sim.room.scene.kind === 'outdoor') return hot;
  return [...hot, ...(DEEP.test(sim.state.room) ? (['under'] as const) : []), 'inside'];
}

/** A stock line, as it is written, in the words for where the player is. */
export function fitted(sim: Sim, text: string): string {
  const row = sim.content.fitting?.find(([start]) => text.startsWith(start));
  if (!row) return text;
  const as = sorts(sim).find((k) => row[1][k]);
  return as ? row[1][as]! : text;
}
