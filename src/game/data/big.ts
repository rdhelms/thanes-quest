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
  // The ford, with somebody standing there who has brought their dead.
  [{ at: ['ford'] }, { flag: 'bier.gone' }, { not: { flag: 'bier.buried' } }],
  // The guards at the gate, and everything past it until the walk home.
  [{ at: ['northgate'] }, { not: { flag: 'winter.broken' } }],
  [{ at: ['windend', 'hanging', 'hollow'] }, { not: { flag: 'hollow.left' } }],
];
