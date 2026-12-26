// The big scenes that are played out in the picture and not only told in boxes: while one of these
// is so, nothing earned, learned or explained is put over it, and no button is marked. A scene that
// is only told says so where it is told, with `{ big: true }`; and anything told in three boxes or
// more is taken for one.

import type { Content } from '../../engine/types';

export const big: Content['big'] = [
  // The hall while it is cold, the night its hearth is lit, and the feast until the cup is drunk.
  [{ at: ['hall'] }, { not: { flag: 'hearth.lit' } }],
  [{ at: ['hall'] }, { flag: 'hall.feast' }],
  [{ at: ['hall', 'village'] }, { flag: 'hall.thaw' }, { not: { flag: 'home.done' } }],
  // The Hanging Tree, with their dead still in it, and those who hung them there.
  [{ at: ['hangtree'] }, { quiet: false }],
  // The ford, with somebody standing there who has brought their dead.
  [{ at: ['ford'] }, { flag: 'bier.gone' }, { not: { flag: 'bier.buried' } }],
  // The guards at the gate, and everything past it until the walk home.
  [{ at: ['northgate'] }, { not: { flag: 'winter.broken' } }],
  [{ at: ['windend', 'hanging', 'hollow', 'farroad', 'fartown'] }, { not: { flag: 'hollow.left' } }],
];

/** What the quest says once the feast for the thaw is laid, after the thaw has reached Hollowmere (`north.news`). */
export const FEASTING = " There is a feast in the Elder's hall, and nobody has sat down in the place by the door.";

/** The last thing a story waits for the player to do: it is always the first thing offered. */
export const wanted: Content['wanted'] = [
  { if: [{ at: ['hall'] }, { not: { flag: 'hearth.lit' } }, { flag: 'marta.stopped' }], label: 'Strike the flint', line: 'light hearth', x: 160, y: 82, still: true },
  { if: [{ at: ['village'] }, { not: { flag: 'hearth.lit' } }, { flag: 'marta.stopped' }], label: 'Go back in to the hearth', line: 'enter hall', x: 69, y: 74 },
  { if: [{ at: ['ford'] }, { flag: 'bier.gone' }, { not: { flag: 'bier.buried' } }], label: 'Wait for first light', line: 'wait for first light', x: 256, y: 134 },
  { if: [{ at: ['village'] }, { flag: 'hall.thaw' }, { not: { flag: 'home.done' } }], label: 'Go in to the feast', line: 'enter hall', x: 69, y: 74 },
  { if: [{ at: ['hall'] }, { flag: 'hall.thaw' }, { not: { flag: 'home.done' } }, { not: { flag: 'home.sat' } }], label: 'Sit down at the table', line: 'sit down', x: 64, y: 134 },
  { if: [{ at: ['hall'] }, { flag: 'hall.thaw' }, { not: { flag: 'home.done' } }, { flag: 'home.sat' }], label: 'Drink from the cup', line: 'drink from the cup', x: 60, y: 130 },
];
