// Interiors: the Elder's hall, the inn, and the hermit's hut.

import type { Cond, Effect, RoomDef, Rule } from '../../../engine/types';
import { SHE_CAME } from '../cast';

const firstVisit = (id: string, points = 1): Rule => ({ enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }, { score: points, id: `seen.${id}` }] });

const FL = 96;
const LIT: Cond = { flag: 'hearth.lit' };
const COLD: Cond = { not: LIT };
/**
 * How far a story has got that is being told in the hall, a box at a time; never set but while it is.
 * 'flame': the fire has taken, and the girl has not breathed yet. 'wakes': she has. 'night': Marta
 * at the hearth, late, when everybody has gone home. 'supper': the Thane on the hearthstone, with the boy.
 */
const NOW = (now: string): Cond => ({ flag: 'hall.now', is: now });
/** The girl on her pallet before the hearth, and Marta on the stool beside it: until everybody has gone home, the night the fire takes. */
const ABED: Cond = { any: [COLD, NOW('flame'), NOW('wakes'), { flag: 'hall.feast' }] };
const MADE: Cond = { not: ABED };
/** Either feast: the night the hearth was lit, or the one held for the thaw. */
const FEAST: Cond = { any: [{ flag: 'hall.feast' }, { flag: 'hall.thaw' }] };
const NOFEAST: Cond = { not: FEAST };

/** Any dry wood will do: the log out of the square, or an armful carried in from anywhere. */
const LAY = ['use hearth', ...['log', 'woodpile'].flatMap((w) => [`use ${w}`, `use ${w} hearth`, `use hearth ${w}`, `give ${w} hearth`, `drop ${w} hearth`, `drop ${w}`, `use ${w} pallet`])];
const WOOD: Cond = { any: [{ has: 'log' }, { has: 'firewood' }] };
const STRIKE = ['use steel', 'use steel hearth', 'use steel log', 'use steel woodpile', 'light hearth', 'light', 'light log', 'light woodpile', 'light hearth woodpile', 'light woodpile hearth', 'use flint woodpile', 'use flint', 'use flint hearth', 'use flint log', 'light hearth flint', 'attack flint', 'light flint', 'light flint flint', 'light flint hearth', 'use hearth flint'];
const OFFER = ['give flint elder', 'give flint', 'use flint elder', 'equip flint elder', 'equip flint'];
const SIT = ['sit', 'sit bench', 'sit table', 'sit cup', 'use bench', 'sit door'];
/** Runa's bottle, set down where Marta can reach it without lifting her hand from the girl. */
const TABLED: Cond = { flag: 'hall.bottle' };
const PUT = [
  'use bottle table', 'drop bottle table', 'give bottle table', 'leave bottle table', 'drop bottle', 'leave bottle', 'use bottle',
  'use tonic table', 'drop tonic table', 'leave tonic table', 'drop tonic', 'use bottle pallet', 'drop bottle pallet',
  'use bottle bench', 'drop bottle bench', 'use bottle stool', 'use bottle elder', 'drop bottle elder', 'use bottle hearth',
];
const GIVE = ['give bottle', 'give bottle elder', 'give tonic elder'];
// What the Thane makes of it, kept in the journal: the girl cannot swallow, and nothing in that
// hall is going to warm her.
const NEWS = ' It is on the table now, at her elbow, and she has not touched it. The girl has not moved, and nothing would go down her in a hall that cold. There has been no fire on the hearth in front of her for nine days.';
const SET_DOWN = [{ lose: 'bottle' }, { set: 'hall.bottle' }, { set: 'hearth.news', to: NEWS }, { show: 'tabled' }, { sound: 'take' }];
const DRINK = ['drink cup', 'take cup', 'use cup', 'eat cup', 'drink table', 'take table', 'drink', 'drink ale'];

/** The Thane at the end of the bench nearest the door. Then who comes to him there: Halla with her jug, and Marta the length of the hall and back. */
const SEATED: Effect[] = [{ goto: 'hall', x: 64, y: 158, dir: 'up', stay: true }, { set: 'hero.pose', to: 'sit' }];
const JUG: Effect = { place: 'halla', x: 88, y: 168, dir: 'left' };
const COMES: Effect[] = [{ place: 'halla' }, { place: 'marta', x: 42, y: 162, dir: 'right' }];
const GOES: Effect[] = [{ place: 'marta' }];

/**
 * Fenn sells and takes back his books wherever he happens to be: in the corner of the inn while
 * the fires are out, on the shore of the tarn, or at home.
 */
export const fennRules: Rule[] = [
  { on: ['buy frost'], if: [{ near: 'fenn', d: 80 }, { any: [{ has: 'tomeFrost' }, { knows: 'frost' }] }], do: [{ say: '"You have had that one. Reading it twice won\'t make it colder."' }] },
  { on: ['buy frost'], if: [{ near: 'fenn', d: 80 }, { gold: 20 }], do: [{ gold: -20 }, { give: 'tomeFrost' }, { sound: 'take' }, { say: 'Twenty silver. Fenn produces a book bound in pale blue hide. It is cold to hold. "Frost. It slows what it strikes, and it isn\'t kind about it."' }] },
  { on: ['buy mend'], if: [{ near: 'fenn', d: 80 }, { any: [{ has: 'tomeMend' }, { knows: 'mend' }] }], do: [{ say: '"You have had that one already."' }] },
  { on: ['buy mend'], if: [{ near: 'fenn', d: 80 }, { gold: 15 }], do: [{ gold: -15 }, { give: 'tomeMend' }, { sound: 'take' }, { say: 'Fifteen silver for a small green book, soft with handling. "Mend. The only spell worth knowing, in the end."' }] },
  { on: ['buy ward'], if: [{ near: 'fenn', d: 80 }, { any: [{ has: 'tomeWard' }, { knows: 'ward' }] }], do: [{ say: '"You have had that one already."' }] },
  { on: ['buy ward'], if: [{ near: 'fenn', d: 80 }, { gold: 25 }], do: [{ gold: -25 }, { give: 'tomeWard' }, { sound: 'take' }, { say: 'Twenty-five silver. The book is bound in grey iron-cloth. "Ward. It halves what hits you, for a little while."' }] },
  { on: ['buy frost', 'buy mend', 'buy ward', 'buy tome', 'buy light', 'buy magic', 'learn magic'], if: [{ near: 'fenn', d: 80 }], do: [{ say: '"Books cost silver," says Fenn. "Mend is fifteen, Frost twenty, Ward twenty-five. Light I don\'t sell. Light I give, to people who do me a kindness."' }] },
  // A book read is a book that can go back on the shelf.
  {
    on: ['give tome', 'give tome fenn', 'sell tome', 'give shelf', 'give shelf fenn', 'use tome shelf', 'give tome shelf', 'drop tome shelf', 'store tome shelf'],
    if: [{ near: 'fenn', d: 80 }, { any: [{ has: 'tomeFlame' }, { has: 'tomeFrost' }, { has: 'tomeMend' }, { has: 'tomeLight' }, { has: 'tomeWard' }] }],
    do: [{ run: 'shelve' }],
  },
  // At the tarn he has been kneeling on the shore; he goes home.
  {
    on: ['give amulet', 'give amulet fenn', 'use amulet fenn'], if: [{ near: 'fenn', d: 80 }, { has: 'amulet' }, { at: ['tarn'] }],
    do: [{ lose: 'amulet' }, { give: 'tomeLight' }, { score: 2, id: 'errand.start' }, { score: 8, id: 'errand.done' }, { say: 'Fenn takes the amulet in both hands and says nothing for a while. "Forty years I\'ve looked at this from the shore, every morning," he says at last. "I\'d forgotten it was so small." He closes his hand on it. Then, briskly, as if you had caught him at something, he puts a slim white book in yours. "Light. You\'ll want it, in the dark places."' }, { place: 'fenn', x: 250, y: 122, dir: 'up' }, { say: 'He gets up off his knees, which takes some time, and goes up the bank to his hut with the amulet shut in his fist, and does not look back at the ice.', held: true }, { quest: 'errand', stage: 2 }, { muster: true }],
  },
  {
    on: ['give amulet', 'give amulet fenn', 'use amulet fenn'], if: [{ near: 'fenn', d: 80 }, { has: 'amulet' }],
    do: [{ lose: 'amulet' }, { give: 'tomeLight' }, { score: 2, id: 'errand.start' }, { score: 8, id: 'errand.done' }, { say: 'Fenn takes the amulet in both hands and says nothing for a while. "Forty years I\'ve looked at this from the shore, every morning," he says at last. "I\'d forgotten it was so small." He closes his hand on it. Then, briskly, as if you had caught him at something, he puts a slim white book in yours. "Light. You\'ll want it, in the dark places."' }, { quest: 'errand', stage: 2 }, { muster: true }],
  },
];

export const hall: RoomDef = {
  id: 'hall',
  music: 'hearth',
  // Until the word over the girl stops there is only the word.
  tuneless: [COLD, { not: { flag: 'marta.stopped' } }],
  name: "The Elder's Hall",
  look: "The Elder's hall is colder inside than the square was. Frost has grown on the inside of the walls in long white feathers, and the feathers all lean one way, the way grass leans in a stream: toward the hearth at the far end. There is no fire on it. In front of it is a pallet, and a woman on a stool beside the pallet. The long table is bare except for one cup, set at the end nearest the door.",
  lookWhen: [
    { if: [{ flag: 'hall.thaw' }], look: 'The hall is full of noise, and light, and the smell of a feast. Everybody in Hollowmere is at the long table, and the door has been opened and shut so often that the latch is warm. At the end of the table nearest the door there is a space on the bench, and a cup.' },
    { if: [{ flag: 'hall.feast' }], look: 'The hall is full, and warm, and loud. All of Hollowmere has come in, in its blankets, to stand in front of a fire that stays lit, and to have a look at whoever struck it. The frost has gone from the walls and left them wet. Nobody is in any hurry to go home.' },
    { if: [{ flag: 'marta.stopped' }, COLD], look: 'The cold has gone out of the hall, the way water goes out of a pool. The frost on the walls has gone soft at the edges. A fire is laid on the hearth. Marta has both hands on the girl, and her lips are still, and she is looking at you.' },
    { if: [COLD, TABLED], look: "The Elder's hall is colder inside than the square was. Frost has grown on the inside of the walls in long white feathers, all leaning toward the hearth at the far end. There is no fire on it. In front of it is a pallet, and a woman on a stool beside the pallet. On the long table there is one cup, at the end nearest the door, and Runa's bottle at the end nearest the pallet." },
    { if: [LIT], look: "A long hall hung with banners, and warm. The great hearth of river-stone is alight from end to end. There is a bed made up on either side of it: one for a girl of seven, and one, nearer the high seat, for you. At the end of the long table nearest the door stands one cup, filled and not touched." },
  ],
  scene: {
    kind: 'indoor', walkTop: 104, ambient: 0.5,
    layers: [{ t: 'interior', floor: FL, wall: 'log' }, { t: 'hallroof', y: 30 }],
    props: [
      { t: 'doorway', x: 60, y: FL },
      { t: 'banner', x: 92, y: 38, ramp: 'purple' },
      { t: 'banner', x: 228, y: 38, ramp: 'red' },
      { t: 'shield', x: 24, y: 56, r: 10, ramp: 'red' },
      { t: 'shield', x: 286, y: 40, r: 8, ramp: 'blue' },
      { t: 'highseat', x: 258, y: 110 },
      { t: 'bookcase', x: 298, y: FL, w: 30, h: 46, v: 'few' },
      { t: 'bench', x: 80, y: 156, w: 70 },
    ],
    when: [
      // Cold: frost on the walls, a pallet before the dead hearth, and a stool beside it.
      { if: [COLD, { not: { flag: 'hall.laid' } }], props: [{ t: 'greathearth', x: 160, y: FL, v: 'ash' }] },
      { if: [COLD, { flag: 'hall.laid' }], props: [{ t: 'greathearth', x: 160, y: FL, v: 'laid' }] },
      { if: [COLD, { not: { flag: 'marta.stopped' } }], props: [{ t: 'rime', x: 0, y: 1, w: FL, h: 30 }] },
      // She has stopped: the feathers go from the walls, and the girl's breath out of her.
      { if: [COLD, { flag: 'marta.stopped' }], props: [{ t: 'rime', x: 0, y: 1, w: 58, h: 30 }, { t: 'breath', x: 131, y: 104 }] },
      { if: [ABED], props: [{ t: 'stool', x: 186, y: 126 }] },
      { if: [{ any: [COLD, NOW('flame'), { flag: 'hall.feast' }] }], props: [{ t: 'bed', x: 150, y: 124, ramp: 'cream', v: 'sleeper' }] },
      { if: [NOW('wakes')], props: [{ t: 'bed', x: 150, y: 124, ramp: 'cream' }] },
      { if: [NOW('night')], props: [{ t: 'stool', x: 200, y: 119 }] },
      { if: [NOW('supper')], props: [{ t: 'gathered', x: 160, y: 111, w: 14 }] },
      // Lit: a bed on either side of it.
      {
        if: [LIT],
        props: [{ t: 'greathearth', x: 160, y: FL, lit: 1 }],
        lights: [{ x: 160, y: 92, r: 110, i: 1.3, kind: 'warm' }, { x: 112, y: 122, r: 34, i: 0.5, kind: 'warm' }],
      },
      { if: [MADE], props: [{ t: 'bench', x: 262, y: 160, w: 52, v: 'bed' }, { t: 'bed', x: 118, y: 127, ramp: 'cream' }] },
      { if: [ABED, NOFEAST], props: [{ t: 'longtable', x: 92, y: 142, w: 110, v: 'cold' }] },
      { if: [MADE, NOFEAST], props: [{ t: 'longtable', x: 92, y: 142, w: 110, v: 'cup' }] },
      { if: [FEAST], props: [{ t: 'longtable', x: 92, y: 142, w: 110, v: 'feast' }] },
      // The night the fire took, the rest of Hollowmere stands about in its blankets to look at it.
      { if: [{ flag: 'hall.feast' }], props: [{ t: 'folk', x: 182, y: 140, v: 'idle-up', seed: 0 }, { t: 'folk', x: 214, y: 162, v: 'idle-up', seed: 3 }, { t: 'folk', x: 124, y: 170, v: 'idle-up', seed: 4 }, { t: 'folk', x: 156, y: 176, v: 'idle-up', seed: 6 }, { t: 'folk', x: 94, y: 172, v: 'idle-up', seed: 2 }, { t: 'folk', x: 190, y: 178, v: 'idle-up', seed: 7 }, { t: 'folk', x: 300, y: 170, v: 'idle-left', seed: 5 }] },
      { if: [{ flag: 'hall.thaw' }], props: [{ t: 'stool', x: 158, y: 145 }] },
      // The feast for the thaw: everybody else in Hollowmere along the far side of the table, and
      // a couple more on their feet by the fire with a horn each, talking.
      {
        if: [{ flag: 'hall.thaw' }],
        props: [
          { t: 'folk', x: 127, y: 133, v: 'sit-down', seed: 1, lit: 0.97 }, { t: 'folk', x: 141, y: 133, v: 'sit-down', seed: 3, lit: 0.97 },
          { t: 'folk', x: 184, y: 134, v: 'idle-left', seed: 6, lit: 0.97 },
          { t: 'folk', x: 244, y: 128, v: 'idle-left', seed: 4, lit: 0.97 }, { t: 'folk', x: 230, y: 131, v: 'idle-right', seed: 7, lit: 0.97 },
        ],
      },
      { if: [{ flag: 'hall.rug' }], props: [{ t: 'bearskin', x: 254, y: 124 }] },
    ],
  },
  doors: [{ x0: 52, y0: 105, x1: 68, y1: 107, to: 'village', x: 69, y: 124, dir: 'down' }],
  zones: [{ id: 'leaving', x0: 40, y0: 105, x1: 80, y1: 114 }],
  npcs: [
    // By the pallet until the fire is lit; at the far end of the table for the thaw feast; otherwise by her hearth.
    { char: 'marta', x: 186, y: 127, dir: 'left', pose: 'sit', if: [ABED] },
    { char: 'marta', x: 222, y: 120, wander: [196, 118, 236, 128], if: [MADE, { not: { flag: 'hall.thaw' } }] },
    { char: 'marta', x: 216, y: 150, dir: 'left', if: [{ flag: 'hall.thaw' }] },
    // Sitting on the edge of her bed, in front of it.
    { char: 'tova', x: 112, y: 129, dir: 'down', pose: 'sit', if: [MADE] },
    // Sitting up on the pallet, the moment she has breathed in.
    { char: 'tova', x: 142, y: 126, dir: 'down', pose: 'sit', if: [NOW('wakes')] },
    { char: 'halla', x: 30, y: 130, dir: 'right', if: [{ flag: 'hall.feast' }] },
    { char: 'halla', x: 132, y: 160, dir: 'left', if: [{ flag: 'hall.thaw' }] },
    // The night the fire took, everybody stands to look at it; at the thaw feast they sit down to the table.
    { char: 'sigga', x: 144, y: 152, dir: 'up', if: [{ flag: 'hall.feast' }] },
    { char: 'odd', x: 132, y: 130, dir: 'left', pose: 'sit', if: [{ flag: 'hall.feast' }] },
    { char: 'gorm', x: 196, y: 152, dir: 'up', if: [{ flag: 'hall.feast' }] },
    { char: 'toke', x: 236, y: 140, dir: 'left', if: [{ flag: 'hall.feast' }] },
    { char: 'fenn', x: 272, y: 132, dir: 'left', if: [{ flag: 'hall.feast' }] },
    { char: 'sigga', x: 82, y: 154, dir: 'up', pose: 'sit', if: [{ flag: 'hall.thaw' }] },
    { char: 'odd', x: 96, y: 154, dir: 'up', pose: 'sit', if: [{ flag: 'hall.thaw' }] },
    { char: 'gorm', x: 110, y: 154, dir: 'up', pose: 'sit', if: [{ flag: 'hall.thaw' }] },
    { char: 'eyvind', x: 124, y: 154, dir: 'up', pose: 'sit', if: [{ flag: 'hall.thaw' }, { flag: 'thieves.farm' }] },
    { char: 'sigrun', x: 254, y: 134, dir: 'left', if: [{ flag: 'hall.thaw' }, { flag: 'thieves.farm' }] },
    { char: 'oda', x: 132, y: 128, dir: 'left', if: [{ flag: 'hall.thaw' }, { flag: 'thieves.farm' }] },
    { char: 'toke', x: 158, y: 146, dir: 'left', pose: 'sit', if: [{ flag: 'hall.thaw' }] },
    { char: 'fenn', x: 84, y: 133, dir: 'down', pose: 'sit', if: [{ flag: 'hall.thaw' }] },
    // Told what Marta kept, Ivar came down when the snow went off the road, and has the chair by her hearth.
    { char: 'ivar', x: 196, y: 118, dir: 'left', pose: 'sit', if: [{ flag: 'thaw.home' }, { flag: 'ivar.told' }] },
  ],
  things: [
    {
      id: 'hearth', nouns: ['hearth', 'ash'], x: 160, y: 106, reach: 60, knot: ['lay the log on the hearth'], clue: 'look', try: ['lay the log on the hearth', 'light fire'], tryWhen: [{ if: [LIT], try: [] }],
      look: 'A hearth you could roast an ox in. There is no fire on it, and the ash has long gone cold. The frost on the walls leans toward it from every side; or toward what is lying in front of it.',
      lookWhen: [
        { if: [LIT], look: 'A hearth you could roast an ox in, burning as if it had never stopped. You laid that fire.' },
        { if: [{ flag: 'hall.laid' }], look: 'A fire is laid on the hearth, as it should be laid: kindling, and a dry log across it. It wants a spark; and it wants the spark to be let live.' },
      ],
    },
    {
      id: 'pallet', nouns: ['tova', 'girl', 'pallet'], x: 152, y: 124, reach: 40,
      // Where Marta says to put the bottle is offered from beside her, too.
      try: [], tryWhen: [{ if: [COLD, { has: 'bottle' }], try: ['put the bottle on the table'] }],
      look: 'On the pallet, under what looks like every fur in Hollowmere, is a girl of about seven, lying on her back with her mouth a little open, as if she had been about to say something and had been interrupted. There is frost on her eyelashes. Nothing about her moves at all.',
      lookWhen: [{ if: [{ flag: 'hall.feast' }], look: 'Tova is asleep: properly asleep, with her mouth shut and her fists up by her face. The furs go up and down.' }, { if: [{ flag: 'marta.stopped' }], look: "Her breath has come out of her: a long thin thread of white, the end of the breath she began at midwinter. Her chest does not move. Marta's hand is on it." }],
    },
    {
      id: 'rime', nouns: ['rime', 'feather'], x: 160, y: 100, reach: 400, look: 'Frost, grown on the inside of the walls in long white feathers. The feathers all lean one way, the way grass leans in a stream: toward the pallet in front of the hearth.',
      lookWhen: [{ if: [{ flag: 'marta.stopped' }], look: 'The frost feathers have gone soft at the edges. One of them lets go of the wall while you watch.' }],
    },
    { id: 'stool', nouns: ['stool'], x: 196, y: 126, reach: 40, look: 'A three-legged stool, drawn up to the pallet, its feet in rings of clear board where the frost has grown round them. She has hardly been up off it.' },
    { id: 'throne', nouns: ['throne'], x: 258, y: 112, reach: 40, look: "The Elder's chair, carved with knotwork and capped with brass. Nobody but the Elder sits in it." },
    { id: 'banner', nouns: ['banner'], x: 160, y: 106, reach: 400, look: 'Two banners, purple and red, each with a gold lozenge: the mark of Hollowmere. They hang very still.' },
    {
      id: 'table', nouns: ['table'], x: 104, y: 144, reach: 44, look: 'A long table, bare except for one cup, set at the end nearest the door. Feasts were held here. The table remembers; you can tell by the stains.',
      try: [], tryWhen: [{ if: [COLD, { has: 'bottle' }], try: ['put the bottle on the table'] }],
      lookWhen: [
        { if: [COLD, TABLED], look: "A long table, bare except for one cup at the end nearest the door, and Runa's bottle at the end nearest the pallet. Feasts were held here. The table remembers; you can tell by the stains." },
        { if: [{ flag: 'hall.thaw' }], look: 'The long table is doing what it was built for: bread, broth, the first of Gorm\'s cheese, and everybody in Hollowmere on the benches. At the end nearest the door there is a space, and a cup in front of it.' },
        { if: [{ flag: 'hall.feast' }], look: 'Somebody has found a cask and somebody else has found the horns, and the long table is doing what it was built for. At the end nearest the door stands the one cup, with a clear space on the bench in front of it, even tonight.' },
      ],
    },
    // The cup that nobody drinks, and the end of the bench nearest the door. Both are offered
    // from the doorway; either walks over to the bench before it is done.
    {
      id: 'cup', nouns: ['cup'], x: 60, y: 142, reach: 70, try: ['drink from the cup'], tryWhen: [{ if: [{ not: { any: [{ flag: 'hall.thaw' }, { flag: 'home.cup' }] } }], try: [] }],
      look: 'A plain horn cup at the end of the long table nearest the door, with its ale frozen solid in it. Nobody sits on the bench in front of it.',
      lookWhen: [
        { if: [{ flag: 'home.cup' }], look: 'A plain horn cup at the end of the table, by the door, filled. Nobody moves it out of your way now.' },
        { if: [{ flag: 'hall.thaw' }], look: 'The cup that nobody drinks, filled to the brim.' },
        { if: [LIT], look: 'A plain horn cup at the end of the long table nearest the door, filled to the brim and not touched. Nobody sits on the bench in front of it.' },
      ],
    },
    {
      id: 'seat', nouns: ['bench'], x: 64, y: 158, reach: 96, try: ['sit down'], tryWhen: [{ if: [{ not: { any: [{ flag: 'hall.thaw' }, { flag: 'home.cup' }] } }], try: [] }],
      look: 'The end of the bench nearest the door: the first place anybody would sit, coming in. Nobody does. The wood is worn everywhere else.',
      lookWhen: [{ if: [{ flag: 'home.cup' }], look: 'The end of the bench nearest the door, where somebody coming in out of the cold would sit down first. It is your place.' }],
    },
    {
      id: 'tabled', nouns: ['bottle'], x: 138, y: 142, lift: 13, reach: 44, icon: 'stonebottle', hidden: true,
      look: "Runa's stone bottle, stopped, at the end of the table nearest the pallet, where Marta can reach it without lifting her hand from the furs.",
    },
    { id: 'shelf', nouns: ['shelf'], x: 296, y: 106, reach: 40, look: "The village's whole library: nine books, three of them about sheep." },
    { id: 'door', nouns: ['door'], x: 60, y: 106, reach: 400, look: 'The way out, back to the square.' },
    { id: 'bench', nouns: ['bed'], x: 262, y: 162, reach: 44, hidden: true, try: ['sleep'], look: "A bed made up for you beside the Elder's hearth, with a bearskin over it. On the other side of the fire is another, a good deal smaller. Nobody has said anything about either." },
  ],
  rules: [
    firstVisit('hall'),
    {
      enter: true, if: [COLD, { not: { flag: 'hall.sat' } }],
      do: [{ set: 'hall.sat' }, { say: 'Inside, the hall is colder than the square. Frost has grown on the walls in long white feathers, all leaning toward the hearth at the far end.' }, { goto: 'hall', x: 64, y: 158, dir: 'up', stay: true }, { set: 'hero.pose', to: 'sit' }, { say: 'You are so tired that you sit down at the first place you come to, the end of the bench by the door.\n\n"Not there," says the woman at the far end of the hall.' }, { set: 'hero.pose', to: false }, { say: 'You get up. She does not say why.' }],
    },
    {
      enter: true, if: [COLD, { quest: 'hearth', is: 3 }, { knows: 'word:iska' }, { not: { flag: 'hall.heard' } }],
      do: [{ set: 'hall.heard' }, { say: 'Marta is where you left her, on the stool, with her hand flat on the furs over the girl\'s chest. You stand inside the door and watch her lips move, and this time you hear what they say.\n\nYou know that word. Your fingers remember it.\n\nYou look at the frost feathers on the walls, all leaning toward the pallet. You look at the girl, who has not moved, or breathed, since you first saw her.' }],
    },
    {
      enter: true, if: [COLD, { quest: 'hearth', is: 3 }, { not: { knows: 'word:iska' } }, { not: { flag: 'hall.lips' } }],
      do: [{ set: 'hall.lips' }, { say: 'Marta is where you left her, on the stool, with her hand flat on the furs over the girl\'s chest. Her lips move. You are near enough, this time, to hear that it is a word, and the same word, over and over. It is not a word you know.' }],
    },
    { enter: true, if: [LIT], do: [{ hide: 'rime' }, { hide: 'tabled' }] },
    { enter: true, if: [MADE], do: [{ show: 'bench' }, { hide: 'pallet' }, { hide: 'stool' }] },
    { enter: true, if: [COLD, TABLED], do: [{ show: 'tabled' }] },
    {
      enter: true, if: [LIT, { knows: 'word:sol' }, { not: { flag: 'hall.wiped' } }, NOFEAST],
      do: [{ set: 'hall.wiped' }, { set: 'marta.unwound' }, { say: 'Marta does not look up from her mending.\n\n"Wipe your feet," she says.\n\nTova is sitting by the hearth with a lump of purple wool, which Marta is teaching her to knit, badly. It is Marta\'s own muffler, unravelled.' }],
    },
    {
      enter: true, if: [{ flag: 'hall.thaw' }, { not: { flag: 'home.door' } }],
      do: [{ set: 'home.door' }, { say: 'You open the door, and the cold goes in ahead of you.\n\n"Shut the door," says Marta, from the far end of the table, without looking up.\n\nYou shut it.' }],
    },

    // --- The hearth. A fire is laid; it will not take while she is holding the child still; she has to be asked to stop.
    {
      on: LAY, if: [COLD, { has: 'firewood' }, { not: { has: 'log' } }, { not: { flag: 'hall.laid' } }, { near: 'hearth', d: 70 }],
      do: [{ lose: 'firewood' }, { set: 'hall.laid' }, { set: 'hero.pose', to: 'kneel' }, { sound: 'take' }, { say: 'You kneel down at the cold hearth beside the pallet, and untie the wood you carried here, and lay a fire, carefully, the way it should be laid: the small stuff, and the split wood across it.\n\nMarta watches you do it.\n\n"It won\'t take," she says.' }],
    },
    {
      on: LAY, if: [COLD, { has: 'log' }, { not: { flag: 'hall.laid' } }, { near: 'hearth', d: 70 }],
      do: [{ lose: 'log' }, { set: 'hall.laid' }, { set: 'hero.pose', to: 'kneel' }, { sound: 'take' }, { say: 'You kneel down at the cold hearth beside the pallet, and lay a fire, carefully, the way it should be laid: the kindling you split, and the dry log across it.\n\nMarta watches you do it.\n\n"It won\'t take," she says.' }],
    },
    { on: LAY, if: [COLD, WOOD, { not: { flag: 'hall.laid' } }], do: [{ say: 'You are not close enough to the hearth.' }] },
    { on: LAY, if: [COLD, { flag: 'hall.laid' }], do: [{ say: 'It is laid, and laid properly. It wants a spark.' }] },
    { on: LAY, if: [COLD], do: [{ say: 'The hall wood is damp through, and white with frost. There is a pile of split pine out in the square.' }] },
    {
      on: STRIKE, if: [COLD, { flag: 'marta.stopped' }, { has: 'flint' }],
      do: [
        { goto: 'hall', x: 176, y: 108, dir: 'left', stay: true }, { set: 'hero.pose', to: 'kneel' }, { set: 'hearth.lit' }, { set: 'hall.now', to: 'flame' }, { hide: 'rime' }, { sound: 'take' },
        { say: 'You strike. The spark falls into the tinder and you bend and blow on it, and it smokes, and the smoke thickens, and a flame stands up out of it.\n\nIt does not lie down. It eats the kindling. It finds the log and climbs it.' },
        { say: 'The girl\'s chest does not move. Marta\'s hand is on it.' },
        { set: 'hall.now', to: 'wakes' }, { muster: true }, { lose: 'bottle' }, { hide: 'tabled' }, { set: 'hero.pose', to: false },
        { say: 'Then it moves.\n\nMarta has the bottle open before you have seen her reach for it. She tips the girl\'s head and puts the stuff in her mouth, and Tova swallows, and coughs, and screws her whole face up and cries, thin and furious. It is the best noise you have heard in this valley.' },
        { goto: 'hall', x: 200, y: 129, dir: 'left', stay: true }, { give: 'ring' }, { score: 25, id: 'hearth.done' },
        { say: 'Marta sits back on the stool and looks at the fire for a while. Then she works the brass ring off her finger, where it was loose, and takes your hand, and puts the ring on yours.\n\n"Thane of Hollowmere," she says.' },
        { set: 'hall.now', to: false }, { set: 'hall.feast' }, { muster: true }, { quest: 'hearth', stage: 5 },
        { win: 'Behind you the hall has filled up quietly. You did not hear them come: Odd first, and then all of them, in their blankets, crowded inside the door to see whether it would take. It roars.' },
        { note: 'The door is there when you have had enough.' },
      ],
    },
    { on: STRIKE, if: [COLD, { flag: 'marta.stopped' }], do: [{ say: 'You have nothing to strike a light with.' }] },
    {
      on: STRIKE, if: [COLD, { flag: 'hall.laid' }, { has: 'flint' }],
      do: [{ set: 'hall.tried' }, { flare: 'hearth' }, { say: 'You strike the steel. The spark falls into the tinder, and catches; and then the little flame lies down flat, as if a wind were pressing on it, and goes out without smoking.\n\n"It won\'t take," says Marta, "while I—" and does not finish.\n\nThe hall is very quiet.' }],
    },
    { on: STRIKE, if: [COLD, { has: 'flint' }, WOOD], do: [{ say: 'There is nothing on the hearth yet but ash long gone cold. The wood you brought wants laying on it first.' }] },
    { on: STRIKE, if: [COLD, { has: 'flint' }], do: [{ say: 'There is nothing on the hearth but ash long gone cold. A fire wants laying first: a log that is dry all through, and kindling split from it. There is a woodpile out in the square.' }] },
    { on: STRIKE, if: [COLD, { flag: 'halla.met' }], do: [{ say: 'You have nothing to strike a light with. Halla, at the inn, has a flint on a string round her neck.' }] },
    { on: STRIKE, if: [COLD], do: [{ say: 'You have nothing to strike a light with. Somebody in Hollowmere must have: there is one chimney smoking.' }] },
    { on: STRIKE, do: [{ say: 'It is burning beautifully. Leave it be.' }] },
    {
      on: OFFER, if: [COLD, { flag: 'marta.stopped' }], do: [{ say: 'She has stopped. It is for you to strike it now.' }],
    },
    // She said to put it on the table; a Thane who forgot does it now, before asking her to stop.
    {
      on: OFFER, if: [COLD, { has: 'bottle' }, { has: 'flint' }, { flag: 'hall.laid' }, { knows: 'word:iska' }, { quest: 'hearth', is: 3 }],
      do: [...SET_DOWN, { say: 'First you set the bottle on the table, at the end nearest the pallet, where she can reach it.' }, { cmd: 'give flint elder' }],
    },
    {
      on: OFFER, if: [COLD, { has: 'flint' }, { flag: 'hall.laid' }, { knows: 'word:iska' }, { quest: 'hearth', is: 3 }],
      do: [
        { say: 'You hold out Halla\'s flint to her. It is her hearth.\n\nShe does not take it. She keeps both her hands on the girl.\n\n"If I stop," says Marta, "she breathes out. She has been breathing out since midwinter. And there is no fire in here to breathe in by." She looks at the bottle, and at the kindling, and at you. "And if it doesn\'t catch?"' },
        { say: 'You have nothing to say to that. You came here with nothing. You strike the steel once, so that she can see the spark.\n\nShe looks at you for a long time. Then she looks down at Tova.\n\n"When I stop," she says. "Not before."' },
        { set: 'marta.stopped' }, { quest: 'hearth', stage: 4 }, { sound: 'word' },
        { say: 'She stops.\n\nThe cold goes out of the hall the way water goes out of a pool when a sluice is lifted. The frost feathers on the walls soften at the edges. Tova\'s breath comes out of her in a long thin thread of white, and goes on coming, longer than any breath you have seen.' },
      ],
    },
    { on: OFFER, if: [COLD, { has: 'flint' }, { flag: 'hall.laid' }, { knows: 'word:iska' }], do: [{ say: 'You hold out the flint to her. It is her hearth.\n\nShe does not take it. "If I stop, she breathes out," says Marta. "With the lung-cold on her, and nothing to put back what it has taken." She does not look at the flint, or at you. "Bring me the bottle."' }] },
    { on: OFFER, if: [COLD, { has: 'flint' }, { flag: 'hall.laid' }], do: [{ say: 'You hold out the flint. Marta looks at it, and at you. "It won\'t take," she says, and her lips go on moving. If you knew what they were saying, you think, you would know what you were asking of her.' }] },
    { on: OFFER, if: [COLD, { has: 'flint' }], do: [{ say: 'You hold out the flint. Marta looks at the hearth, where there is nothing but ash long gone cold, and then at you, and says nothing at all.' }] },
    { on: OFFER, if: [LIT, { has: 'flint' }], do: [{ say: '"It\'s Halla\'s," says Marta. "And she tells me she never wants to see it again."' }] },
    // Nobody walks out between her stopping and the spark.
    { zone: 'leaving', if: [{ flag: 'marta.stopped' }, COLD], do: [{ goto: 'hall', x: 120, y: 126, dir: 'right' }, { say: 'You have your hand on the door. Behind you Marta says nothing at all. You turn round.' }] },
    { on: ['close door', 'close'], if: [{ flag: 'hall.thaw' }], do: [{ say: 'You shut it. Marta does not look up; but she has stopped saying so.' }] },
    { on: ['close door', 'close'], do: [{ say: 'You shut the door. The cold stays out, for now.' }] },
    { on: ['eat', 'eat food', 'eat cheese', 'take food', 'eat table'], if: [FEAST], do: [{ say: 'Somebody puts bread in your hand before you have finished reaching for it, and somebody else fills your cup. You eat. Nobody asks you to pay for anything.' }] },
    // The bottle. Marta will not lift her hand from the girl to take it: it goes on the table, by her.
    { on: GIVE, if: [COLD, { has: 'bottle' }, { flag: 'marta.stopped' }], do: [{ say: 'Not yet. She has to breathe in first; and there is nothing in this hall to breathe in by.' }] },
    { on: ['give bottle tova', 'give bottle girl', 'use bottle tova', 'use bottle girl'], if: [COLD, { has: 'bottle' }], do: [{ say: 'You go down on one knee with the bottle. The girl\'s mouth is a little open. Nothing goes in, and nothing comes out.\n\n"She can\'t swallow," says Marta. "Put it on the table."' }] },
    { on: GIVE, if: [COLD, { has: 'bottle' }], do: [...SET_DOWN, { say: 'You hold out the bottle. Marta does not reach for it; she would have to take her hand off the furs. "On the table," she says. You set it on the end nearest the pallet, where she can reach it.\n\nThe girl has not moved. Behind her, the hearth is as cold as the snow in the square.' }] },
    { on: PUT, if: [COLD, { has: 'bottle' }], do: [...SET_DOWN, { say: 'You set the bottle on the end of the table nearest the pallet, where Marta can reach it without lifting her hand from the furs. Her eyes go to it once, and back to the girl.\n\nThe girl has not moved. Behind her, the hearth is as cold as the snow in the square.' }] },
    { on: ['take bottle', 'take bottle table', 'give bottle tova', 'give bottle girl', ...GIVE], if: [COLD, TABLED], do: [{ say: '"Leave it," says Marta. "I know where it is."' }] },
    { on: PUT, if: [COLD, TABLED], do: [{ say: 'It is on the table, at the end nearest the pallet, where she can reach it.' }] },
    { on: ['talk tova', 'talk girl', 'pet tova', 'pet girl', 'kiss tova', 'attack tova', 'push tova'], if: [{ flag: 'hall.feast' }], do: [{ say: 'Tova is asleep: properly asleep, with her mouth shut and her fists up by her face. Every so often somebody comes and looks at her breathing, and goes away again.' }] },
    { on: ['talk tova', 'talk girl', 'pet tova', 'pet girl', 'pet pallet', 'take tova', 'take girl', 'kiss tova'], if: [COLD], do: [{ say: 'You put out a hand. Marta\'s eyes come up, and you take it back. But you were near enough to know that there was no warmth coming off the child at all, and none going in.' }] },
    { on: ['talk elder'], if: [COLD, { flag: 'hall.laid' }, { not: { flag: 'marta.stopped' } }, { quest: 'hearth', is: 3 }, { knows: 'word:iska' }], do: [{ cmd: 'give flint elder' }] },
    // Words spoken in the hall while she is saying hers.
    { on: 'iska', if: [COLD], do: [{ set: 'hall.said' }, { say: 'ISKA. Across the hall Marta\'s head comes round as if you had called her by her name. The frost on the walls grows a finger\'s breadth while you watch.\n\n"Don\'t," says Marta. "Please. Not in here."' }] },
    { on: 'veth', if: [COLD], do: [{ say: 'VETH. The furs lift on the pallet, and Marta\'s free hand comes down on them like a lid. She looks at you. You find that you have nothing further to say.' }] },
    { on: ['veth', 'iska', 'sol'], do: [{ say: '"Not under this roof," says Marta, without turning round. "This roof has had enough of words."' }] },

    // --- The night the hearth is lit. Making for the door ends it: the hall empties, Marta has
    // something to hand over, and the Thane sleeps till morning, the morning everybody will talk about.
    {
      zone: 'leaving', if: [{ flag: 'hall.feast' }],
      do: [
        { set: 'hall.feast', to: false }, { show: 'bench' }, { hide: 'pallet' }, { hide: 'stool' }, { goto: 'hall', x: 226, y: 128, dir: 'left', stay: true }, { set: 'hall.now', to: 'night' }, { muster: true }, { place: 'marta', x: 200, y: 121, dir: 'down', pose: 'sit' }, { give: 'ember' }, { sound: 'quest' }, { veil: true },
        { say: 'Late that night, when the hall has emptied and the fire has settled into the kind of red that will last till morning, Marta rakes out one coal with the tongs and drops it into a little box of horn and shuts the lid.\n\n"A coal knows its own hearth," she says. "Breathe on that and it\'ll bring you back to this one, wherever you are. One, and what you can carry in your arms. Don\'t sneeze."\n\nYou hold the box in both hands. It is warm. As far as you know, nothing has ever been made to bring you back anywhere.\n\nYou turn the ring on your finger. It is worn smooth by a good many hands.\n\n"It\'s an old word, Thane," says Marta. "There hasn\'t been one in Hollowmere since before this hall was built. The Elder keeps a ring by for when there is." She looks at the fire. "The Elder before me gave me that ring and a broom, and took me up to the barrow, and showed me a place in it that was swept clean with nobody in it. She told me to keep it swept. She didn\'t know who for. I\'ve swept it forty years."' },
        { place: 'marta', x: 202, y: 124, dir: 'right' },
        { say: 'She stands up, and her knees crack.\n\n"You can have the ring," says Marta. "I\'ll keep the broom."' },
        { set: 'hall.now', to: false }, { muster: true }, { run: 'rest' }, { run: 'pass', arg: 'dawn' }, { run: 'goodBed' }, { run: 'pass', arg: 'dawn' }, { goto: 'hall', x: 236, y: 158, dir: 'left', stay: true }, { veil: true },
        { say: 'You sleep a day and a night without moving, and wake warm, which you had forgotten was possible.\n\nThere is smoke from every roof. Out in the square Odd\'s forge is roaring. In the bed on the other side of the hearth, Tova is awake, and watching you, and has plainly been waiting for you to wake up too.\n\nThere is frost on the inside of the shutters, all the same.' },
      ],
    },
    // --- The feast for the thaw, and the end of the bench nearest the door.
    {
      on: ['boy', 'kneeler'].flatMap((n) => [`talk ${n}`, `talk ${n} *`, `ask ${n}`, `ask ${n} *`, `look ${n}`]), if: [{ flag: 'hall.thaw' }, { flag: 'coal.given' }, { not: { flag: 'home.sat' } }],
      do: [{ say: 'You look along the benches. They are not at the table.\n\n"Sit down, Thane," says Marta, who has seen you looking.' }],
    },
    {
      on: SIT, if: [{ flag: 'hall.thaw' }, { flag: 'coal.given' }, { not: { flag: 'home.sat' } }, { near: 'seat', d: 30 }],
      do: [
        { set: 'home.sat' }, ...SEATED,
        { say: 'You are very tired, and you sit down at the first place you come to: the end of the bench nearest the door, where somebody coming in out of the cold would sit down first. In front of you is the cup, filled to the brim.' },
        JUG,
        { say: 'Halla is coming down the table with a jug. She sees you, and her hand goes out to the cup, to move it.\n\n"Leave it," says Marta.' },
        ...COMES, { give: 'ember' }, { gold: 80 }, { sound: 'quest' },
        { say: 'She has looked up now. She gets to her feet and comes the whole length of the hall, with the whole of Hollowmere watching her do it, and puts down two things by the cup. One is a purse, lumpy, as if a good many people had each put something different into it. The other is a little box of horn, warm to the touch.\n\n"It came back without you," says Marta Coldhand.' },
        // What became of the woman is told here, and not left to be asked after: the end card comes with the cup.
        { set: 'marta.told' }, { say: SHE_CAME },
        { say: '"Don\'t do that again."' },
        ...GOES, { say: 'She goes back to her place.' },
      ],
    },
    {
      on: SIT, if: [{ flag: 'hall.thaw' }, { flag: 'sol.said' }, { flag: 'boy.home' }, { not: { flag: 'home.sat' } }, { near: 'seat', d: 30 }],
      do: [
        { set: 'home.sat' }, ...SEATED,
        { say: 'You are very tired, and you sit down at the first place you come to: the end of the bench nearest the door. In front of you is the cup.' },
        JUG,
        { say: 'Halla is coming down the table with a jug. She sees you, and her hand goes out to the cup, from habit, and moves it out of your way, and sets a horn of ale down where it stood.' },
        ...COMES, { gold: 80 }, { sound: 'quest' },
        { say: 'Marta has looked up. She comes the whole length of the hall, and puts a purse down by your hand, lumpy, as if a good many people had each put something different into it.' },
        { say: '"We took him up, all of us," she says. "He has the place, under Tova\'s blanket. He weighed nothing." She straightens her back, which was straight already. "The winter\'s broken, Thane. Eat."' },
        ...GOES, { set: 'home.done' }, { set: 'marta.thaw' }, { heal: 10 }, { score: 5, id: 'thaw.marta' }, { quest: 'north', stage: 8 },
        { win: 'She goes back to her place.', end: true },
      ],
    },
    {
      on: SIT, if: [{ flag: 'hall.thaw' }, { flag: 'sol.said' }, { not: { flag: 'home.sat' } }, { near: 'seat', d: 30 }],
      do: [
        { set: 'home.sat' }, ...SEATED,
        { say: 'You are very tired, and you sit down at the first place you come to: the end of the bench nearest the door. In front of you is the cup.' },
        JUG,
        { say: 'Halla is coming down the table with a jug. She sees you, and her hand goes out to the cup, from habit, and moves it out of your way, and sets a horn of ale down where it stood.' },
        ...COMES, { gold: 80 }, { sound: 'quest' },
        { say: 'Marta has looked up. She comes the whole length of the hall, and puts a purse down by your hand, lumpy, as if a good many people had each put something different into it.' },
        { say: '"What was it?" she says. "Up there."\n\nYou tell her: the footprints, the hollow, the hands flat on the snow, the brass ring. You tell her what you said, and how she went off into the white with her hands over her face. Marta hears all of it standing up.\n\n"A ring like that one," she says at last. She looks at your hand. "Then I know a little more than I did about a broom." She straightens her back, which was straight already. "The winter\'s broken, Thane. Eat."' },
        ...GOES, { set: 'home.done' }, { set: 'marta.thaw' }, { heal: 10 }, { score: 5, id: 'thaw.marta' }, { quest: 'north', stage: 8 },
        { win: 'She goes back to her place.', end: true },
      ],
    },
    { on: SIT, if: [{ flag: 'home.sat' }, { flag: 'hall.thaw' }], do: [{ set: 'hero.pose', to: 'sit' }, { say: 'You are sitting. The cup is in front of you.' }] },
    { on: SIT, if: [{ flag: 'home.cup' }], do: [{ set: 'hero.pose', to: 'sit' }, { say: 'You sit down at the end of the bench nearest the door. It is your place. The cup has been filled.' }] },
    { on: SIT, if: [{ flag: 'marta.thaw' }], do: [{ set: 'hero.pose', to: 'sit' }, { say: 'You sit down at the end of the bench nearest the door. Nobody says anything. The cup has been set back where it always stands, a hand\'s breadth out of your reach.' }] },
    { on: ['sit throne'], do: [{ say: 'Marta looks at you. You discover you were only admiring the carving.' }] },
    { on: SIT, do: [{ say: '"Not there," says Marta.\n\nShe does not say why.' }] },
    {
      on: DRINK, if: [{ flag: 'hall.thaw' }, { flag: 'home.sat' }, { flag: 'coal.given' }, { not: { flag: 'home.cup' } }],
      do: [
        { set: 'home.cup' }, { set: 'home.done' }, { set: 'marta.thaw' }, { heal: 40 }, { score: 30, id: 'home.cup' }, { score: 5, id: 'thaw.marta' }, { quest: 'north', stage: 8 }, { sound: 'win' },
        { win: 'You pick up the cup that nobody drinks, and you drink it, all of it.\n\nThen Halla fills it again.', end: true },
      ],
    },
    { on: DRINK, if: [{ flag: 'hall.thaw' }, { not: { flag: 'home.sat' } }, { near: 'seat', d: 30 }], do: [{ cmd: 'sit bench' }] },
    { on: DRINK, if: [{ flag: 'home.cup' }], do: [{ heal: 6 }, { say: 'You drink. It is the best Halla has. By the time you have set the cup down, somebody has filled it.' }] },
    { on: DRINK, if: [LIT], do: [{ say: '"Not that one," says Marta, without turning round. "That one is for whoever it\'s for."' }] },
    { on: DRINK, do: [{ say: 'The ale is frozen solid in it. "And it\'s not for you," says Marta, without turning round. "It\'s not for anybody, so far as I was ever able to learn. Leave it be."' }] },
    // Once the feast for the thaw has had what it was held for, it goes on till morning, and ends when the Thane goes out.
    { zone: 'leaving', if: [{ flag: 'hall.thaw' }, { flag: 'home.done' }], do: [{ set: 'hall.thaw', to: false }, { run: 'pass', arg: 'light' }, { note: 'The last of them are going home. It is getting light.' }] },
    {
      on: 'orun',
      do: [{ say: 'ORUN. The table gives up its wear. Under the cup the board is worn into a shallow ring; and round it, fainter and fainter, one laid over another, are the rings of other cups on other tables, older than this one. Always in the same place: at the end nearest the door, where somebody coming in out of the cold would sit down first.' }],
    },
    {
      on: ['give bearskin elder', 'give bearskin', 'use bearskin', 'drop bearskin'], if: [LIT, { has: 'bearskin' }, { not: { flag: 'hall.rug' } }],
      do: [{ lose: 'bearskin' }, { set: 'hall.rug' }, { gold: 20 }, { heal: 10 }, { sound: 'take' }, { say: 'You unroll the white bearskin in front of the Elder\'s chair. Marta looks at it for a while. "My father had one of those," she says. "It went for boots, the winter I was nine." She puts her feet on it, experimentally, and her face does something it has not done in your hearing. "Twenty silver. Don\'t tell the smith what I paid; he\'ll want the same for nails."' }],
    },
    { on: ['sleep', 'sleep *'], if: [FEAST], do: [{ say: 'With all of Hollowmere round the bed? They would only watch.' }] },
    // Home before the thaw, the Thane sleeps until it comes: it is half a day behind, and one night is enough.
    {
      on: ['sleep', 'sleep *'], if: [LIT, { flag: 'winter.broken' }, { not: { flag: 'thaw.home' } }],
      do: [{ run: 'rest' }, { run: 'sleepTillThaw' }, { set: 'home.door' }, { say: 'You sleep in the bed by the Elder\'s hearth, a long time, and wake to a sound you do not know at first. It is water, dripping off the eaves.', held: true }, { run: 'thawComes' }],
    },
    { on: ['sleep', 'sleep *'], if: [LIT], do: [{ run: 'rest' }, { run: 'pass', arg: 'dawn' }, { run: 'goodBed' }, { say: 'You sleep in the bed by the Elder\'s hearth, and wake warm. On the other side of the fire somebody small is already awake, and has been waiting for you to be.' }] },
    { on: ['sleep', 'sleep *'], do: [{ say: 'Lie down in this hall and you would not get up. Even the frost in here is leaning away from where you are standing.' }] },
    { on: ['warm', 'warm *', 'sit hearth'], if: [LIT], do: [{ say: 'You stand in front of the fire and let it soak into you. It is a thing you could get used to.' }] },
    { on: ['read tome', 'take tome', 'look tome', 'read shelf'], do: [{ say: 'You open one at random. It is about sheep. So is the next.' }] },
  ],
};

/** Somebody on the inn's floor, wanting a house of their own. */
/** (Whoever is next to want one is out in the square by day: see world.ts.) */
const WAITS = (who: string): Cond[] => [LIT, { not: FEAST }, { settle: `waits:${who}` }, { any: [{ night: true }, { not: { settle: `asks:${who}` } }] }];
export const inn: RoomDef = {
  id: 'inn',
  music: 'hearth',
  name: 'The Kettle and Helm',
  look: 'The room is full of people: at the table, on the benches, on the floor, and every one of them turned toward the hearth. The fire is small, and it lies flat on its sticks as if a wind were pressing on it, though there is no wind. A woman on a stool beside it feeds it one stick at a time.',
  lookWhen: [{ if: [LIT], look: 'The inn: one room, a counter, a table, a bed in the corner that is let by the night. The fire burns without being begged to. It smells of ale, wet wool and bread, and of having been scrubbed.' }],
  // Whoever is still waiting for a roof (see data/settle.ts).
  lookParts: [
    { if: [...WAITS('hild')], look: 'A broad woman with a crook sits at the end of the table, with her things in a bundle under it.' },
    { if: [...WAITS('torunn')], look: 'A tall woman with an axe is standing where there is nothing to chop.' },
    { if: [...WAITS('dagny')], look: 'A small woman in a hood has the bit of floor next to the fire, and looks as if she has had it for some time.' },
  ],
  scene: {
    kind: 'indoor', walkTop: 104, ambient: 0.6,
    layers: [{ t: 'interior', floor: FL, wall: 'log' }, { t: 'boards', from: 22, floor: FL }, { t: 'joists', y: 18 }],
    props: [
      { t: 'boxbed', x: 31, y: FL, w: 58, h: 66 },
      { t: 'doorway', x: 160, y: FL },
      { t: 'pegs', x: 198, y: 46, w: 40 },
      { t: 'bookcase', x: 252, y: FL, w: 46, h: 52, v: 'bottles' },
      { t: 'caskrack', x: 298, y: FL },
      { t: 'hang', x: 66, y: 18, h: 3, v: 'sausages' },
      { t: 'hang', x: 138, y: 18, h: 4, v: 'onions' },
      { t: 'hang', x: 176, y: 18, h: 2, v: 'herbs' },
      { t: 'hang', x: 232, y: 18, h: 6, v: 'kettle' },
      { t: 'hang', x: 270, y: 18, h: 5, v: 'helm' },
      { t: 'counter', x: 250, y: 132, w: 92 },
      { t: 'barrel', x: 306, y: 114 },
      { t: 'longtable', x: 74, y: 146, w: 60 },
      { t: 'stool', x: 112, y: 152 },
      { t: 'stool', x: 36, y: 154 },
    ],
    lights: [{ x: 250, y: 104, r: 46, i: 0.45, kind: 'warm' }],
    when: [
      // The last fire in the valley, kept in by hand, with a stool before it; after the hearth is lit, a fire like any other.
      // The whole village round it, as near as they dare: on the floor with their backs to the room, on stools, at the table.
      {
        if: [COLD],
        props: [
          { t: 'fireplace', x: 104, y: FL, w: 50, v: 'inn' }, { t: 'stool', x: 128, y: 116 }, { t: 'stool', x: 61, y: 122 }, { t: 'bearskin', x: 92, y: 117, v: 'children' }, { t: 'bookstack', x: 287, y: 150, h: 4, seed: 11 },
          { t: 'folk', x: 66, y: 140, v: 'sit-up', seed: 0 }, { t: 'folk', x: 118, y: 141, v: 'sit-up', seed: 4 }, { t: 'folk', x: 236, y: 150, v: 'sit-left', seed: 3 }, { t: 'folk', x: 142, y: 126, v: 'sit-left', seed: 2 },
          { t: 'folk', x: 112, y: 154, v: 'sit-left', seed: 1 }, { t: 'folk', x: 36, y: 156, v: 'sit-right', seed: 5 },
          { t: 'bench', x: 74, y: 160, w: 50 }, { t: 'folk', x: 62, y: 162, v: 'sit-up', seed: 6 }, { t: 'folk', x: 86, y: 162, v: 'sit-up', seed: 7 },
        ],
        lights: [{ x: 104, y: 98, r: 56, i: 0.7, kind: 'warm' }],
      },
      { if: [LIT], props: [{ t: 'fireplace', x: 104, y: FL, w: 50, v: 'inn', lit: 1 }], lights: [{ x: 104, y: 98, r: 80, i: 1, kind: 'warm' }] },
    ],
  },
  doors: [{ x0: 152, y0: 105, x1: 168, y1: 107, to: 'village', x: 252, y: 120, dir: 'down' }],
  npcs: [
    { char: 'halla', x: 129, y: 118, dir: 'left', pose: 'sit', if: [COLD] },
    { char: 'halla', x: 250, y: 114, across: [250, 146], if: [LIT, { not: FEAST }] },
    { char: 'hild', x: 112, y: 154, dir: 'left', pose: 'sit', if: WAITS('hild') },
    { char: 'torunn', x: 192, y: 146, dir: 'left', if: WAITS('torunn') },
    { char: 'dagny', x: 138, y: 120, dir: 'left', pose: 'sit', if: WAITS('dagny') },
    { char: 'gorm', x: 62, y: 124, dir: 'right', pose: 'sit', if: [COLD] },
    { char: 'toke', x: 190, y: 128, dir: 'left', if: [COLD, { not: { flag: 'ash.home' } }] },
    // Down on the floor with her, once he has her back.
    { char: 'toke', x: 190, y: 128, dir: 'right', pose: 'sit', if: [COLD, { flag: 'ash.home' }] },
    { char: 'ash', x: 202, y: 130, dir: 'left', pose: 'sit', if: [COLD, { flag: 'ash.home' }] },
    // The three who took Gorm's grain, let in by the door, once Gorm has said they are his.
    { char: 'eyvind', x: 196, y: 112, dir: 'down', pose: 'sit', if: [COLD, { flag: 'thieves.farm' }] },
    { char: 'sigrun', x: 222, y: 114, dir: 'left', if: [COLD, { flag: 'thieves.farm' }] },
    { char: 'oda', x: 176, y: 152, dir: 'up', pose: 'sit', if: [COLD, { flag: 'thieves.farm' }] },
    { char: 'fenn', x: 286, y: 152, dir: 'left', pose: 'sit', if: [COLD] },
  ],
  things: [
    {
      id: 'hearth', nouns: ['hearth', 'ash'], x: 104, y: 106, reach: 40, look: 'A small fire, lying flat on its sticks as if a wind were on it. The woman on the stool beside it does not take her eyes off it.',
      lookWhen: [{ if: [LIT], look: 'A good fire, burning by itself like any other. Halla still looks at it every few minutes, out of habit, and then looks away again, pleased.' }],
    },
    { id: 'crowd', nouns: ['crowd'], x: 100, y: 136, reach: 400, hidden: true, look: 'Men, women and children, in all the clothes they own, with their faces to the fire.' },
    { id: 'children', nouns: ['girl', 'boy'], x: 92, y: 117, reach: 40, hidden: true, look: 'Two children, asleep in one coat, on a bearskin, as near the hearth as they were let. One of them has hold of the other\'s ear.' },
    { id: 'counter', nouns: ['counter', 'bar'], x: 250, y: 132, reach: 44, look: 'A plank counter, scrubbed white. Behind it: red draughts for the hurt, pitch torches for the dark, and ale for everything else.' },
    { id: 'barrel', nouns: ['barrel', 'ale'], x: 306, y: 116, reach: 40, look: 'The ale barrel, and a full one.' },
    { id: 'bed', nouns: ['bed'], x: 31, y: 106, reach: 40, look: 'A box bed with a red curtain and a fur blanket. Four silver a night, fleas at no extra charge.' },
    {
      id: 'chest', nouns: ['chest'], x: 44, y: 112, reach: 30, icon: 'chest', store: true, try: ['open chest'],
      look: "A plank chest at the foot of the bed, with a hasp and no lock, for lodgers' things.",
    },
    { id: 'table', nouns: ['table'], x: 74, y: 148, reach: 44, look: 'One table. The regulars carved their names in it. Several of the names have been crossed out.' },
    { id: 'bench', nouns: ['bench'], x: 130, y: 140, reach: 400, look: 'A long bench along the fire, worn pale where people sit. One of its four legs is newer than the other three, and a different wood.' },
    { id: 'shelf', nouns: ['shelf'], x: 252, y: 106, reach: 400, look: 'Bottles, crocks, and a row of red draughts with wax stoppers.' },
    { id: 'door', nouns: ['door'], x: 160, y: 106, reach: 400, look: 'The way out, back to the square.' },
  ],
  rules: [
    firstVisit('inn'),
    { enter: true, if: [COLD], do: [{ show: 'children' }, { show: 'crowd' }] },
    { enter: true, if: [LIT], do: [{ hide: 'children' }, { hide: 'crowd' }] },
    {
      enter: true, if: [LIT, { not: FEAST }, { settle: 'winter' }, { settle: 'waits:dagny' }, { settle: 'waits:torunn' }, { not: { flag: 'inn.floor' } }],
      do: [{ set: 'inn.floor' }, { say: '"Mind the bundles," says Halla. "I\'ve had three on my floor since the fires went, who came in out of the country, and there\'s nothing for them to go back to." She looks at the bundles, and then at you. "There\'s houses out there with nobody under them, only wanting a roof mended. I\'d like my floor back. Ask them where."' }],
    },
    { on: ['talk crowd', 'ask crowd', 'ask crowd *'], if: [COLD], do: [{ say: 'Nobody here is saying much. Talk lets the warm out.' }] },
    { on: ['talk girl', 'talk boy', 'pet girl', 'pet boy', 'take girl'], if: [COLD], do: [{ say: 'They are asleep, in the one coat. Let them be. It is the warmest either of them will be today.' }] },
    { on: ['warm', 'warm *'], if: [COLD], do: [{ say: 'You hold your hands out, from as far back as everybody else does. There is not much to be had. Nobody goes nearer: it would be taking it from the fire.' }] },
    { on: ['warm', 'warm *'], do: [{ say: 'You hold your hands to the fire until the feeling comes back into them, which hurts, and then stops hurting, which is better than anything.' }] },
    { on: 'iska', if: [COLD], do: [{ say: 'ISKA. Halla\'s fire goes down flat on its sticks like a dog that has been shouted at, and for a moment you think you have killed it. Halla is off her stool and between you and the hearth before you have shut your mouth. She does not say anything.\n\nIt is some time before anybody in the room breathes out. In the corner, the old man with the books is looking at you with great attention.' }] },
    { on: ['veth', 'iska', 'sol', 'orun'], do: [{ say: '"Not in here," says Halla, without turning round, in the voice of a woman who has put out a great many drunks. "Whatever that was. I have one fire and I\'m fond of it."' }] },
    { on: ['light hearth', 'light', 'use flint'], if: [COLD], do: [{ say: 'It is lit. That is the whole of what can be said for it, and Halla is the only one who goes near it.' }] },
    // The horn Halla pushed across the counter, the morning the wind changed.
    { on: ['drink', 'drink ale', 'take ale', 'drink cup'], if: [{ flag: 'halla.horn' }], do: [{ set: 'halla.horn', to: false }, { say: 'You drink it. It is not the thin stuff. Halla does not say where she has been keeping it.' }] },
    { on: ['buy potion'], if: [{ gold: 'halla.potion' }], do: [{ gold: '-halla.potion' }, { give: 'potion' }, { sound: 'take' }, { say: '{Price:halla.potion} silver. Halla hands you a red draught. "For when you\'re hurt, not when you\'re thirsty."' }] },
    { on: ['buy potion'], do: [{ say: '"{Price:halla.potion} silver for a draught," says Halla, "and you haven\'t got {price:halla.potion} silver."' }] },
    { on: ['buy torch'], if: [{ has: 'torch' }], do: [{ say: '"One torch is plenty."' }] },
    { on: ['buy torch'], if: [{ gold: 'halla.torch' }], do: [{ gold: '-halla.torch' }, { give: 'torch' }, { sound: 'take' }, { say: '{Price:halla.torch} silver for a pitch torch. "For the dark places," says Halla. "There are vaults out there, they say, under the old towers."' }, { note: 'Tip: LIGHT TORCH when you need to see.' }] },
    { on: ['buy torch'], do: [{ say: '"{Price:halla.torch} silver," says Halla. You do not have {price:halla.torch} silver.' }] },
    { on: ['buy food', 'eat food', 'eat'], if: [{ gold: 1 }], do: [{ gold: -1 }, { heal: 6 }, { say: 'One silver buys a bowl of something brown with barley in it. It is mostly hot, which just now is the best thing a food can be.' }] },
    { on: ['buy food', 'eat food'], do: [{ say: '"One silver for the stew," says Halla. "Smelling it is free."' }] },
    { on: ['buy ale', 'drink ale', 'buy'], if: [{ gold: 1 }], do: [{ gold: -1 }, { heal: 4 }, { say: 'One silver buys a horn of ale. It is thin, sour, and exactly what you needed.' }] },
    { on: ['buy ale', 'drink ale', 'buy'], do: [{ say: '"No silver, no ale," says Halla, not unkindly.' }] },
    { on: ['sell venison', 'give venison', 'give venison halla'], if: [{ has: 'venison' }], do: [{ lose: 'venison' }, { gold: '+halla.venison' }, { sound: 'take' }, { say: '"Venison!" Halla weighs the haunch in both hands as if it were a baby. "{Price:halla.venison} silver, and there\'ll be a proper stew tonight."' }] },
    { on: ['sell herb', 'give herb', 'give herb halla'], if: [{ has: 'herb' }], do: [{ lose: 'herb' }, { gold: '+halla.herb' }, { sound: 'take' }, { say: '"Frostcaps!" Halla has {price:halla.herb} silver out before you have finished unwrapping them. "That\'s the stew saved. Bring more."' }] },
    // While the fires are out Gorm is here, and so is where his grain comes home to.
    { on: ['give grain', 'give grain gorm', 'use grain', 'use grain gorm', 'drop grain'], if: [{ has: 'grain' }, { near: 'gorm' }], do: [{ cmd: 'talk to gorm' }] },
    { on: ['talk gorm'], if: [{ has: 'ewe' }, { near: 'gorm' }], do: [{ cmd: 'give sheep to gorm' }] },
    { on: ['give sheep', 'give sheep gorm', 'use sheep gorm'], if: [{ has: 'ewe' }, { near: 'gorm' }], do: [{ lose: 'ewe' }, { set: 'farm.stray' }, { gold: 9 }, { give: 'cheese' }, { sound: 'quest' }, { say: 'Gorm looks at her, and at you, and at her again, as if one of you might not be real. "Bryn," he says. "That\'s Bryn. She went through the fence the night they took the grain." He gets up, Halla or no Halla, and takes her out to the pen himself. When he comes back he gives you everything he has in his pockets, which is nine silver and the end of a cheese. "I can count to four again."' }] },
    { on: ['close door', 'close'], do: [{ say: 'You shut the door. The cold stays out, for now.' }] },
    { on: ['give flint halla', 'give flint'], if: [LIT, { has: 'flint' }], do: [{ say: '"Keep it," says Halla. "I never want to strike that thing again as long as I live."' }] },
    { on: ['sleep', 'sleep bed', 'buy bed', 'use bed'], if: [{ gold: 4 }], do: [{ gold: -4 }, { run: 'rest' }, { run: 'pass', arg: 'dawn' }, { run: 'goodBed' }, { say: 'Four silver. You sleep like a felled tree, under a fur that has opinions of its own. In the morning you are whole again, and only slightly bitten.' }] },
    { on: ['sleep', 'sleep bed', 'buy bed', 'use bed'], do: [{ say: '"Four silver for the bed," says Halla. "The floor is free, and so is the door."' }] },
    ...fennRules,
  ],
};

export const hut: RoomDef = {
  id: 'hut',
  music: 'hearth',
  name: "The Hermit's Hut",
  look: 'One room, mostly books, and as cold as the shore outside. The hearth is dead and swept. Whoever lives here has taken the books worth saving and gone where there is a fire.',
  lookWhen: [
    { if: [LIT, { quest: 'errand', is: 2 }], look: 'One snug room, mostly books. A fire burns in the hearth. Old Fenn keeps a table, a bed, and more shelves than walls; and by the window, on a nail, where the light gets at it, hangs a moonstone on a silver chain.' },
    { if: [LIT], look: 'One snug room, mostly books, with a fire in the hearth and nobody in front of it. Fenn keeps a table, a bed, and more shelves than walls. He is down on the shore.' },
  ],
  scene: {
    kind: 'indoor', walkTop: 104, ambient: 0.46,
    layers: [{ t: 'interior', floor: FL, wall: 'log' }, { t: 'earthfloor', floor: FL }, { t: 'thatchroof', y: 20 }],
    props: [
      { t: 'bookcase', x: 24, y: FL, w: 46, h: 76, v: 'deep', seed: 1 },
      { t: 'bookcase', x: 72, y: FL, w: 46, h: 76, v: 'deep', seed: 2 },
      { t: 'bookcase', x: 122, y: FL, w: 44, h: 76, v: 'deep', seed: 3 },
      { t: 'doorway', x: 262, y: FL },
      { t: 'bookcase', x: 298, y: FL, w: 44, h: 76, v: 'deep', seed: 4 },
      { t: 'hang', x: 228, y: 20, h: 2, v: 'herbs' },
      { t: 'hang', x: 258, y: 20, h: 6, v: 'herbs' },
      { t: 'bookstack', x: 48, y: 101, h: 4, seed: 6 },
      { t: 'bookstack', x: 102, y: 102, h: 6, seed: 7 },
      { t: 'bookstack', x: 214, y: 100, h: 3, seed: 8 },
      { t: 'bookstack', x: 290, y: 101, h: 5, seed: 9 },
      { t: 'rug', x: 176, y: 122, w: 34, h: 8 },
      { t: 'threshold', x: 262, y: 101, w: 30 },
      { t: 'longtable', x: 112, y: 142, w: 56, v: 'bare' },
      { t: 'writing', x: 98, y: 143 },
      { t: 'bed', x: 250, y: 160, ramp: 'blue' },
      { t: 'bookstack', x: 266, y: 161, r: 15, h: 3, seed: 3, v: 'on' },
    ],
    when: [
      { if: [{ night: false }], props: [{ t: 'hutwindow', x: 226, y: 62, w: 24, h: 26 }], lights: [{ x: 226, y: 48, r: 22, i: 0.35, kind: 'glow' }] },
      { if: [{ night: true }], props: [{ t: 'hutwindow', x: 226, y: 62, w: 24, h: 26, v: 'night' }] },
      // On the sill, so after the window.
      { if: [], props: [{ t: 'bookstack', x: 220, y: 62, h: 2, seed: 5, v: 'on' }] },
      { if: [COLD], props: [{ t: 'fireplace', x: 176, y: FL, w: 54, v: 'hut', lit: -1 }] },
      { if: [LIT], props: [{ t: 'fireplace', x: 176, y: FL, w: 54, v: 'hut', lit: 2 }], lights: [{ x: 176, y: 100, r: 96, i: 1.2, kind: 'warm' }, { x: 106, y: 122, r: 24, i: 0.35, kind: 'warm' }] },
      // After he has it back, his wife's amulet hangs on a nail by the window.
      { if: [{ quest: 'errand', is: 2 }], props: [{ t: 'amulet', x: 244, y: 38 }] },
    ],
  },
  doors: [{ x0: 254, y0: 105, x1: 270, y1: 107, to: 'tarn', x: 262, y: 116, dir: 'down' }],
  // He is at home only once he has stopped going down to the shore.
  npcs: [{ char: 'fenn', x: 196, y: 124, wander: [150, 120, 230, 132], if: [LIT, { quest: 'errand', is: 2 }, { not: FEAST }] }],
  things: [
    { id: 'tome', nouns: ['tome', 'flame'], x: 122, y: 143, lift: 16, reach: 34, icon: 'tome', take: 'tomeFlame', takeSay: 'You pick up the singed book. It leaves a black mark on the table.', look: 'A book with scorched edges lies open on the table.' },
    {
      id: 'hearth', nouns: ['hearth', 'ash'], x: 176, y: 106, reach: 40, look: 'A dead hearth, swept, with the ash in a bucket. Whoever lives here went out the same night as everybody else\'s fire did, and was tidy about it.',
      lookWhen: [{ if: [LIT], look: 'A proper fire, steady and hot, in a hearth that has plainly been told what is expected of it.' }],
    },
    { id: 'shelf', nouns: ['shelf'], x: 70, y: 106, reach: 50, look: 'Books two deep, in six scripts. Some have locks. One has teeth marks, from the inside.' },
    { id: 'table', nouns: ['table'], x: 112, y: 144, reach: 44, look: 'Ink, a candle stub, a mug, and whatever its owner was reading when the fire went out.' },
    { id: 'bed', nouns: ['bed'], x: 250, y: 162, reach: 40, look: "The hermit's bed. It does not look slept in. It looks read in." },
    { id: 'door', nouns: ['door'], x: 262, y: 106, reach: 400, look: 'The way out, back to the tarn.' },
  ],
  rules: [
    firstVisit('hut'),
    { on: 'sol', if: [{ near: 'fenn', d: 400 }], do: [{ say: 'SOL. For a moment it is noon among the shelves, and you can read the back of every book there is. Fenn has both hands over his face. "My eyes," he says, through them, "are old."' }] },
    { on: 'orun', do: [{ say: 'ORUN. The covers go clear, and the pages, all the way down, every book in the room at once. In the margins of nearly all of them, in the one small hand, somebody has written down where a stone is said to be, and drawn a line through it.' }] },
    { on: ['warm', 'warm *'], if: [LIT], do: [{ say: 'You warm yourself at the hermit\'s fire. It is a very good fire.' }] },
    { on: 'cast flame', aim: { at: 'light the hearth', use: '', nouns: ['ash'] }, if: [COLD, { near: 'hearth', d: 110 }, { not: { flag: 'hut.tried' } }], do: [{ set: 'hut.tried' }, { flare: 'hearth' }, { say: 'There is kindling in the basket, laid ready by somebody methodical. You say the spell into it, and it goes up at once. Then the flame lies down flat, and goes out. There was nothing the matter with the spell.' }] },
    { on: ['light hearth', 'light', 'use flint'], if: [COLD], do: [{ flare: 'hearth' }, { say: 'There is kindling in the basket, laid ready by somebody methodical. You strike a spark into it. The flame comes up, and lies down flat, and goes out.' }] },
    ...fennRules,
    { on: ['buy', 'buy *', 'learn'], if: [{ not: { near: 'fenn', d: 400 } }], do: [{ say: 'There is nobody here to sell you anything. The books look at you from the shelves.' }] },
    { on: ['sleep', 'sleep bed'], if: [{ near: 'fenn', d: 400 }], do: [{ say: '"That\'s my bed," says Fenn, "and I may want it some day."' }] },
    { on: ['sleep', 'sleep bed'], do: [{ say: 'It is somebody else\'s bed, and there are books in it.' }] },
  ],
};

