import type { ThawDef } from '../../engine/types';

// The end of the winter, out in the country: when it begins, and how it goes. It runs down the low
// ground first and climbs after: the crags and the passes are a stage behind. What is said of the
// country then is in thawed.ts, which comes in a part of its own (src/game/spring.ts).

const DAY = 9600;

export const thaw: ThawDef = {
  begins: [{ flag: 'winter.broken' }],
  since: 'winter.tick',
  home: [{ flag: 'thaw.home' }],
  runs: DAY,
  climbs: 3 * DAY,
  heights: ['crags', 'pass'],
  // At home the words are of a thaw begun; far enough north, of snow gone soft, and still falling.
  drawn: { farm: 1, barrow: 1, northgate: 0.5, oldroad: 0.5, windend: 0.5, hanging: 0.5, hollow: 0.5, farroad: 0.5, fartown: 0.5 },
  // And there it is told as it is, whatever the time of year.
  told: ['northgate', 'oldroad', 'windend', 'hanging', 'hollow', 'farroad', 'fartown'],
  plain: [],
  turns: [],
};
