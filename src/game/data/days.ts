// What a new day brings: what has been done since yesterday is news by morning, and what was to be
// done at first light is done.

import type { Cond, DawnDef, Effect, Rule } from '../../engine/types';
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

/** Hollowmere, where the boy was carried home to, and where his place is. */
const HOMES = { at: ['hall', 'inn', 'village', 'barrow', 'farm', 'home_*'] };
const UNLAID: Cond[] = [{ flag: 'boy.home' }, { not: { flag: 'boy.laid' } }];
const layHim = (how: string): Effect[] => [
  { big: true }, { set: 'boy.laid' }, { sound: 'quest' },
  { say: `${how} It takes every back there is to move the great stone, and yours is one of them.\n\nYou carry him in, under Tova's blanket, to the place that was kept swept. He weighs nothing.` },
];
/** "All of us", Marta said: whoever carried him home and was away that morning has been waited for, whatever the hour. */
export const boyWaits: Rule = { enter: true, if: [...UNLAID, since('boy.home'), HOMES], do: layHim('They have waited. Marta would not have it done without whoever carried him home. They come out as you come in, all of Hollowmere, and nobody is talking.') };

export const dawn: DawnDef = { marks, events: [
  ...ragnaDawn,
  // The boy who was carried home is given the place that was kept swept, the morning after: "all of us".
  { if: [...UNLAID, HOMES], promised: 'boy.laid', do: layHim('First light. They are out in the square before you are, all of Hollowmere, and nobody is talking.') },
  { if: [...UNLAID, { at: ['hut', 'tarn', 'ford', 'ridge', 'pinewood', 'oldroad'] }], do: [{ note: 'It is first light. In Hollowmere they will not take the boy up without you.' }] },
  // The ground has gone soft, and the people the dead under the tree belong to are there to see to them.
  { if: [{ flag: 'winter.broken' }, since('tree.cut'), { not: { flag: 'tree.walked' } }, { not: { flag: 'tree.cold' } }, { not: { flag: 'tree.buried' } }, { kept: 'hangtree' }], trace: 'hangtree', do: [{ set: 'tree.buried' }] },
] };
