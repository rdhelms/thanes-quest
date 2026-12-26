import type { FaceSpec } from '../../engine/face';
import type { FaceDef } from '../../engine/faces';
import type { Cond } from '../../engine/types';

const LIT: Cond = { flag: 'hearth.lit' };
const COLD: Cond = { not: LIT };
const THAW: Cond = { flag: 'thaw.home' };
/** The hall full, on the night the hearth is lit or the night of the thaw. */
const FEAST: Cond = { any: [{ flag: 'hall.feast' }, { flag: 'hall.thaw' }] };
const DOG: Cond = { flag: 'ash.home' };

/**
 * The faces of the people a player comes to know, by their ids, and what is different about them while
 * something holds: every one that holds counts, in order. What is not said of a face is taken from the
 * figure (its CharSpec), and what is not said there from its id, so that anybody at all has one, and the
 * same one every time. `qa -- faces` holds these to what LOOK says.
 */
export const faces: Record<string, FaceDef> = {
  // --- those a player talks to most
  marta: {
    face: { wide: 10.2, jaw: 7.4, long: 33, chin: 0.45, skin: 'wan', tone: 0.8, style: 'crown', hair: 'white', hairTone: -0.02, brow: 1, browRamp: 'grey', eyes: 'blue', lids: 0.6, nose: 'long', mouth: 3.6, lips: 0, age: 2, gaunt: 0.8 },
    now: [
      { if: [COLD], mood: 'worn' },
      { if: [COLD, { flag: 'marta.stopped' }], mood: 'wild' },
      { if: [LIT], face: { gaunt: 0.6, lids: 0.3 } },
      { if: [THAW], mood: 'warm' },
    ],
  },
  odd: {
    face: { wide: 12.4, jaw: 11, long: 29, chin: 1, style: 'bald', beard: 'full', brow: 3, eyes: 'brown', nose: 'broad', mouth: 4, age: 1, big: 1.6, hairTone: 0.1 },
    now: [{ if: [COLD], mood: 'numb', face: { looks: 1 } }, { if: [LIT], marks: ['soot'] }, { if: [FEAST], mood: 'warm' }],
  },
  halla: {
    face: { wide: 12.8, jaw: 11.2, long: 28, chin: 0.7, tone: 0.5, style: 'plaits', hairTone: 0.08, brow: 1, browRamp: 'brown', eyes: 'blue', nose: 'button', mouth: 4.4, lips: 2, big: 1.4, age: 0 },
    now: [{ if: [COLD], mood: 'worn', marks: ['red-eyed'] }, { if: [LIT], mood: 'warm', marks: ['flush'] }],
  },
  fenn: {
    face: { wide: 10.4, jaw: 7.4, long: 31, chin: 0.4, skin: 'wan', tone: 0.2, style: 'fringe', hairTone: 0.14, beard: 'long', brow: 3, eyes: 'ice', eyeSize: 0, lids: 1, nose: 'hook', mouth: 3.4, lips: 0, age: 3, gaunt: 0.7 },
    now: [{ if: [{ quest: 'errand', max: 1 }, LIT], mood: 'worry' }],
  },
  toke: {
    face: { wide: 9.8, jaw: 7, long: 31, chin: 0.4, tone: -0.4, style: 'short', beard: 'short', brow: 2, eyes: 'green', nose: 'long', mouth: 3.6, lips: 0, gaunt: 1, age: 1 },
    now: [
      // (He is watching the door, or the trees, and not you.)
      { if: [{ not: DOG }], mood: 'worry', face: { looks: 1 } },
      { if: [{ not: DOG }, { quest: 'wolves', is: 2 }], mood: 'numb', face: { looks: 0 } },
      { if: [LIT, { not: DOG }, { quest: 'wolves', is: 2 }], mood: 'plain', face: { looks: 1 } },
      { if: [DOG], face: { gaunt: 0.7 } },
      { if: [DOG, { not: { flag: 'dawned.ash.home' } }], mood: 'warm' },
      { if: [DOG, THAW], mood: 'warm' },
    ],
  },
  tova: {
    face: { wide: 11.8, jaw: 8.4, long: 27, chin: 0.3, tone: 0.8, style: 'loose', hairTone: 0.06, brow: 0, eyes: 'brown', eyeSize: 2, nose: 'button', mouth: 3, lips: 2, small: 1, marks: ['freckles'] },
    now: [{ if: [{ flag: 'winter.broken' }], mood: 'warm' }],
  },
  runa: {
    face: { wide: 10.6, jaw: 7.4, long: 27, chin: 0.2, tone: -0.2, style: 'knot', hairTone: 0, brow: 1, eyes: 'ink', nose: 'plain', mouth: 3.8, lips: 0, age: 2, marks: ['grey', 'smudge', 'sprig'] },
  },
  sigga: {
    face: { wide: 11.6, jaw: 8.8, long: 27, chin: 0.4, tone: 0.5, style: 'long', hairTone: 0, brow: 1, eyes: 'brown', nose: 'button', mouth: 4.2, lips: 2, age: 0 },
    now: [
      { if: [COLD], mood: 'worry', marks: ['chapped'], face: { shawls: 3 } },
      { if: [LIT], marks: ['flush', 'flour'], face: { shawls: 2 } },
      { if: [THAW], mood: 'warm', face: { shawls: 1 } },
    ],
  },
  gorm: {
    face: { wide: 12.6, jaw: 11.4, long: 31, chin: 0.9, tone: 0.1, style: 'short', hairTone: -0.04, beard: 'full', brow: 2, eyes: 'blue', eyeSize: 0, lids: 1, nose: 'broad', mouth: 4.4, big: 1.8, age: 1, marks: ['flush'] },
    now: [
      { if: [COLD], mood: 'numb' },
      { if: [LIT, { quest: 'stores', max: 1 }, { not: { flag: 'thieves.farm' } }], mood: 'stern' },
      { if: [{ any: [{ quest: 'stores', is: 2 }, { flag: 'thieves.farm' }] }], marks: ['straw'] },
      { if: [THAW, { any: [{ quest: 'stores', is: 2 }, { flag: 'thieves.farm' }] }], mood: 'warm' },
    ],
  },
  brekka: {
    face: { wide: 10.6, jaw: 8.2, long: 29, chin: 0.6, tone: -0.7, style: 'wild', hairTone: 0.1, brow: 2, eyes: 'green', eyeSize: 0, lids: 0.6, nose: 'plain', mouth: 4.4, lips: 1, age: 1, gaunt: 0.5, marks: ['freckles', 'scar', 'patches'] },
  },

  // --- the rest of Hollowmere, and those who come to it
  girl: { face: { small: 1, eyeSize: 2, style: 'plaits', wide: 11.4, jaw: 8, long: 27, tone: 0.6, eyes: 'blue', lips: 2, brow: 1, marks: ['flush'] }, now: [{ if: [{ not: THAW }], mood: 'stern' }] },
  boy: { face: { small: 1, eyeSize: 2, style: 'mop', wide: 11.8, jaw: 8.8, long: 25, tone: 0.6, eyes: 'green', lips: 1, brow: 1, marks: ['flush', 'freckles'] } },
  // The three from under the pinewood: he and his sister have the one wide face between them.
  eyvind: { face: { wide: 12.6, jaw: 10.4, long: 30, chin: 0.8, eyes: 'blue', nose: 'broad', beard: 'full', gaunt: 0.9, age: 1, brow: 2, big: 1.4, marks: ['key'] }, now: [{ if: [LIT], face: { gaunt: 0.5 } }] },
  sigrun: { face: { wide: 12.4, jaw: 9.8, long: 29, chin: 0.7, eyes: 'blue', nose: 'plain', style: 'plaits', gaunt: 0.6, age: 0, brow: 2, lids: 0.5 } },
  oda: { face: { wide: 10.6, jaw: 7.4, long: 27, chin: 0.2, eyes: 'blue', nose: 'button', style: 'mop', brow: 1, lips: 2, marks: ['straw', 'freckles'] } },
  ivar: { face: { wide: 10, jaw: 7.4, long: 32, chin: 0.5, tone: -0.6, style: 'short', beard: 'short', eyes: 'grey', lids: 0.8, nose: 'hook', brow: 2, age: 3, gaunt: 1.1 }, now: [{ if: [{ quest: 'message', is: 3 }], mood: 'warm' }] },
  bram: { face: { wide: 12.6, jaw: 10.8, long: 30, chin: 0.9, tone: -0.5, style: 'crop', beard: 'whiskers', eyes: 'blue', lids: 0.8, nose: 'broad', brow: 3, age: 2, big: 1.6 } },

  // --- up the north road
  asgerd: { face: { wide: 10.8, jaw: 8.6, long: 32, chin: 0.7, tone: -0.2, style: 'plaits', eyes: 'ice', nose: 'long', brow: 2, age: 1, gaunt: 0.8, lids: 0.6, marks: ['rime', 'key'] }, now: [{ if: [{ thaw: 1 }], without: ['rime'] }] },
  // (She might be any age.)
  kneeler: { face: { wide: 10.6, jaw: 7.6, long: 30, chin: 0.4, skin: 'wan', tone: 0.6, style: 'loose', brow: 1, nose: 'plain', lips: 0, age: 0, gaunt: 0.9, blind: true, marks: ['frost'] }, now: [{ if: [], mood: 'numb' }] },
  reckoner: { face: { wide: 10.4, jaw: 7.6, long: 30, chin: 0.4, style: 'fringe', beard: 'short', eyes: 'brown', eyeSize: 0, lids: 1.4, nose: 'long', brow: 2, age: 3, gaunt: 0.7 } },
  mournerman: { face: { wide: 11.6, jaw: 9.4, long: 31, chin: 0.8, tone: -0.5, style: 'long', beard: 'full', eyes: 'blue', nose: 'broad', brow: 3, age: 2, gaunt: 0.5, big: 1, marks: ['key'] }, now: [{ if: [], mood: 'numb' }, { if: [{ flag: 'bier.gone' }, { flag: 'bier.buried' }], without: ['key'], mood: 'worn' }] },
  bearerman: { face: { wide: 11.8, jaw: 9.8, long: 30, chin: 0.8, tone: -0.3, beard: 'full', eyes: 'brown', nose: 'broad', brow: 2, age: 1, big: 0.8 }, now: [{ if: [], mood: 'numb' }] },

  // --- the settlers
  hild: { face: { wide: 12.6, jaw: 10.8, long: 28, chin: 0.7, tone: 0.1, style: 'plaits', eyes: 'green', nose: 'button', lips: 1, age: 1, big: 1.2, marks: ['freckles', 'flush'] } },
  bersi: { face: { wide: 12.8, jaw: 11.2, long: 30, chin: 0.9, style: 'mop', beard: 'full', eyes: 'blue', lids: 1, nose: 'broad', brow: 2, big: 1.8, age: 0, marks: ['straw'] } },
  signy: { face: { wide: 10, jaw: 7.4, long: 30, chin: 0.4, tone: -0.4, style: 'knot', eyes: 'green', nose: 'long', gaunt: 0.9, lids: 0.5, brow: 1 } },
  sten: { face: { wide: 11, jaw: 8.6, long: 30, tone: -0.4, style: 'crop', beard: 'short', eyes: 'ink', nose: 'plain', brow: 2, age: 1, marks: ['black'] } },
  dagny: { face: { wide: 10.6, jaw: 7.8, long: 26, tone: 0, eyes: 'brown', nose: 'button', lips: 1, brow: 2, marks: ['soot', 'smudge'] } },
  frode: { face: { wide: 10.6, jaw: 8, long: 30, style: 'mop', eyes: 'blue', nose: 'long', brow: 1, age: 0 } },
  thora: { face: { wide: 10.8, jaw: 8, long: 29, tone: -0.3, style: 'knot', eyes: 'blue', nose: 'hook', brow: 1, age: 3, lips: 0, gaunt: 0.6 } },
  torunn: { face: { wide: 10.8, jaw: 8.8, long: 32, chin: 0.7, style: 'plaits', eyes: 'grey', nose: 'plain', brow: 1, age: 0, marks: ['bark'] } },
  steinar: { face: { wide: 11.6, jaw: 9.8, long: 30, chin: 0.9, style: 'bald', beard: 'short', eyes: 'blue', nose: 'broad', brow: 2, age: 1, marks: ['dust'] } },
  leif: { face: { wide: 9.8, jaw: 6.8, long: 31, chin: 0.3, style: 'mop', eyes: 'blue', nose: 'long', brow: 1, gaunt: 1.1, marks: ['freckles'] } },
  gudrun: { face: { wide: 12.4, jaw: 11.4, long: 27, chin: 1, style: 'crop', eyes: 'grey', nose: 'broad', brow: 2, age: 2, big: 1.4 } },
  egil: { face: { wide: 10.8, jaw: 8.6, long: 31, tone: -0.9, style: 'long', beard: 'short', eyes: 'brown', nose: 'hook', brow: 3, age: 1 } },
  knut: { face: { wide: 13.2, jaw: 12, long: 26, chin: 1, style: 'short', beard: 'full', eyes: 'brown', nose: 'broad', brow: 3, big: 2 } },
  ingrid: { face: { wide: 11, jaw: 8, long: 28, tone: 0.5, style: 'loose', eyes: 'blue', nose: 'button', lips: 2, brow: 0, age: 0, marks: ['lamb'] } },
  yrsa: { face: { wide: 11.2, jaw: 9, long: 29, tone: -0.8, eyes: 'green', nose: 'broad', brow: 2, age: 2, marks: ['chapped'] } },
  una: { face: { wide: 11, jaw: 8.8, long: 29, chin: 0.7, style: 'knot', eyes: 'blue', nose: 'plain', brow: 1, age: 2 } },
  settlerlad: { face: { wide: 10.6, jaw: 8, long: 28, style: 'mop', eyes: 'blue', nose: 'button', brow: 1, age: 0, marks: ['flush'] } },
  settlerlass: { face: { wide: 10.8, jaw: 7.8, long: 28, style: 'plaits', eyes: 'brown', nose: 'button', lips: 2, brow: 1, age: 0 } },
  settlerold: { face: { wide: 10.8, jaw: 8.2, long: 30, style: 'fringe', beard: 'full', eyes: 'blue', nose: 'broad', brow: 2, age: 3 } },
  liv: { face: { wide: 10.6, jaw: 7.8, long: 28, tone: 0.4, style: 'crown', eyes: 'brown', nose: 'plain', lips: 2, brow: 1, age: 0, marks: ['tally'] } },
  snorri: { face: { wide: 11.4, jaw: 9, long: 29, tone: -0.4, style: 'short', beard: 'whiskers', eyes: 'brown', lids: 1, nose: 'broad', brow: 2, age: 1 } },
};

/** What anybody who is up against the player looks like: not pleased. */
export const FOE: Partial<FaceSpec> = { brow: 2, lids: 0.6, gaunt: 0.5, age: 1 };
