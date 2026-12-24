// Whatever would hurt the player can be seen coming: against the snow, by day, at dusk and in the
// dark, in every weather. A white bear on night snow was once a warning mark over nothing.

import { describe, expect, it } from 'vitest';
import { HOURS, foes, seenIn, skies } from '../tools/seen';

describe('every foe can be seen', () => {
  for (const hour of HOURS)
    it(`against the snow at ${hour} of the day's round, in every weather`, () => {
      for (const sky of skies())
        for (const s of seenIn('wild_5_2', hour, sky, [60, 140])) {
          const where = `${s.foe} at ${s.at} in ${sky}`;
          expect(s.share, where).toBeGreaterThan(0.5);
          expect(s.px, where).toBeGreaterThan(100);
        }
    });

  it('covers the white bear and the dead', () => {
    expect(foes()).toEqual(expect.arrayContaining(['bear', 'wight', 'rimewalker', 'wolf']));
  });
});
