// What a new day brings: what has been done since yesterday is news by morning, and what was to be
// done at first light is done.

import type { Cond, DawnDef } from '../../engine/types';
import { ragnaDawn } from './ragna';

const marks = new Set<string>();

/**
 * A morning has broken since this was done: a flag, or (`since('quest:stores', 2)`) one that has got
 * so far. For whatever is said of "this morning", or of what somebody has done since, or has heard.
 */
export const since = (flag: string, n?: number): Cond => {
  const mark = n === undefined ? flag : `${flag}=${n}`;
  marks.add(mark);
  return { flag: `dawned.${mark}` };
};

export const dawn: DawnDef = { marks, events: [
  ...ragnaDawn,
  // The boy who was carried home is given the place that was kept swept, the morning after: "all of us".
  { if: [{ flag: 'boy.home' }, { not: { flag: 'boy.laid' } }, { not: { flag: 'thaw.home' } }, { at: ['hall', 'inn', 'village', 'barrow', 'farm', 'home_*'] }], do: [
    { set: 'boy.laid' }, { sound: 'quest' },
    { say: 'First light. They are out in the square before you are, all of Hollowmere, and nobody is talking. It takes every back there is to move the great stone, and yours is one of them.\n\nYou carry him in, under Tova\'s blanket, to the place that was kept swept. He weighs nothing.' },
  ] },
  { if: [{ flag: 'boy.home' }, { not: { flag: 'boy.laid' } }], trace: 'barrow', do: [{ set: 'boy.laid' }] },
  // The ground has gone soft, and the people the dead under the tree belong to are there to see to them.
  { if: [{ flag: 'winter.broken' }, since('tree.cut'), { not: { flag: 'tree.walked' } }, { not: { flag: 'tree.cold' } }, { not: { flag: 'tree.buried' } }, { kept: 'hangtree' }], trace: 'hangtree', do: [{ set: 'tree.buried' }] },
] };
