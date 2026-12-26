// What each person cannot be doing at some times (Content.doing): Marta does not sew with the hand
// that is keeping a child alive, and nobody on a stool by the fire is wiping down the bar. What they
// say was written to be said for years; where a stage direction in it has one of these words, and the
// time is wrong for it, it is left out, and the rest is said as it stands.
// `npm run qa -- doing` puts everything to everybody at every stage of the story, and looks for more.

import type { Cond, Content } from '../../engine/types';

const COLD: Cond = { not: { flag: 'hearth.lit' } };
/** Everybody in the hall: the night the fire took, and the feast for the thaw. */
const FEAST: Cond = { any: [{ flag: 'hall.feast' }, { flag: 'hall.thaw' }] };

export const doing: NonNullable<Content['doing']> = {
  marta: [
    { if: [{ any: [COLD, FEAST] }], not: /\b(?:sews?|sewing|stitch|thread|needle|mending)\b/ },
    { if: [COLD], not: /\b(?:gets up|folds her hands|looks at the fire)\b/ },
  ],
  halla: [
    { if: [{ any: [COLD, FEAST] }], not: /\b(?:wip(?:es|ing)|leans on the counter|ladles?|with a jug)\b/ },
  ],
  odd: [
    { if: [{ any: [COLD, FEAST] }], not: /\b(?:hits the next one|on its peg|the iron|the forge|hammer|anvil)\b/ },
  ],
  sigga: [
    { if: [FEAST], not: /\b(?:dough|kneading|the board)\b/ },
  ],
  toke: [
    { if: [{ open: true }], not: /\bthe door\b/ },
    { if: [{ flag: 'toke.mended' }], not: /\b(?:the rag|bitten hand|the good one)\b/ },
  ],
  fenn: [
    { if: [{ not: { at: ['hut'] } }], not: /\b(?:the shelf|at the window)\b/ },
  ],
  oda: [
    { if: [{ not: { flag: 'winter.broken' } }], not: /\bworm\b/ },
  ],
  torunn: [
    { if: [{ at: ['inn'] }], not: /\banother log\b/ },
  ],
};
