// The eight outdoor screens of the valley, with a screen of road between each and the next (the
// roads are generated: see `valley` in data/frontier.ts), and the old watchtower, which stands
// two screens south of the ford, beyond the valley's mouth:
//
//   ridge      ·  barrow     ·  tarn
//      ·       ·     ·       ·    ·
//   pinewood   ·  village    ·  farm
//      ·       ·     ·       ·    ·
//   camp       ·  ford       ·    ·
//                    ·
//                  tower
//
// None has an exit to another; each opens onto the roads round it through its gates.

import { ragnaBarrow, ragnaFord, WAITING } from '../ragna';
import type { Cond, Effect, LayerDef, RoomDef, Rule, ThingDef } from '../../../engine/types';
import { STALL, stallRules, stallScene, stallThing } from '../settle';
import { backdrop, fordScene } from './ford';
import { fennRules } from './inside';

const LIT: Cond = { flag: 'hearth.lit' };
const COLD: Cond = { not: LIT };
/** The thaw has reached Hollowmere. */
const THAW: Cond = { flag: 'thaw.home' };
/** The snow has gone, or is going: in the spring the winter broke in, and in every year after it, until it snows again. */
const RUNS: Cond = { thaw: 1 };
/** Open water: summer and autumn. */
const OPEN: Cond = { thaw: 3 };
const SEASON = (s: 'summer' | 'autumn' | 'winter'): Cond => ({ country: `season:${s}` });
/** Everybody is up at the hall: the night the hearth was lit, or the feast for the thaw. */
const FEAST: Cond = { any: [{ flag: 'hall.feast' }, { flag: 'hall.thaw' }] };
const HOME: Cond = { not: FEAST };

const scenery = (snow: string, sky: string): ThingDef[] => [
  { id: 'snow', nouns: ['snow', 'ground'], x: 160, y: 140, reach: 400, look: snow },
  { id: 'mountains', nouns: ['mountain', 'sky'], x: 160, y: 100, reach: 400, look: sky },
];

const firstVisit = (id: string, points = 2): Rule => ({ enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }, { score: points, id: `seen.${id}` }] });

// ---------------------------------------------------------------------------------------------

export const ford: RoomDef = {
  id: 'ford',
  mark: 'water',
  music: 'valley',
  name: 'The River Ford',
  look: 'A black river runs between banks of ice, too fast to freeze and too cold to cross. A plank bridge leads north, toward the one thread of smoke. A signpost leans beside the path.',
  lookWhen: [
    { if: WAITING, look: 'A plank bridge leads north over black water, toward the smoke of eleven roofs. On this side of it three reavers stand by a sledge, and do not cross.' },
    { if: [RUNS], look: 'A black river runs loud between banks of rotten ice, with whole plates of it going down on the flood. A plank bridge leads north, toward the smoke of eleven roofs. A signpost leans beside the path.' },
    { if: [LIT], look: 'A black river runs between banks of ice, too fast to freeze and too cold to cross. A plank bridge leads north, toward the smoke of eleven roofs. A signpost leans beside the path.' },
  ],
  scene: {
    ...fordScene,
    when: [
      ...fordScene.when!,
      ...ragnaFord.when,
      { if: [SEASON('summer')], props: [{ t: 'onriver', x: 0, y: 126, h: 36, v: 'low' }] },
      { if: [SEASON('autumn')], props: [{ t: 'onriver', x: 0, y: 126, h: 36, v: 'leaves' }] },
    ],
  },
  npcs: ragnaFord.npcs,
  things: [
    { id: 'river', nouns: ['river', 'water'], x: 160, y: 126, reach: 400, look: 'Fast, black and loud. Plates of ice ride it like cargo.' },
    { id: 'bridge', nouns: ['bridge'], x: 160, y: 126, reach: 400, look: 'Split logs laid over two trunks. Whoever built it did not trust it either: there are handrails.' },
    { id: 'sign', nouns: ['sign'], x: 196, y: 158, reach: 34, try: ['read sign'], look: 'It reads: HOLLOWMERE, north. Below, in a different hand: "Everywhere else: at your own risk."' },
    { id: 'trees', nouns: ['tree'], x: 160, y: 100, reach: 400, look: 'Pines on both banks, leaning in as if to watch you try the bridge.' },
    { id: 'rock', nouns: ['boulder'], x: 100, y: 160, reach: 400, look: 'A grey rock with a cap of snow, worn smooth on top by everybody who has sat on it to get their boots off before the bridge.' },
    {
      id: 'smoke', nouns: ['smoke'], x: 160, y: 60, reach: 400, sight: 'village', look: 'One grey thread over the trees to the north, going straight up. Somebody up there has a fire.',
      lookWhen: [{ if: [{ flag: 'winter.broken' }], look: 'Smoke over the trees to the north, from a good many roofs, and bending: there is a wind.' }, { if: [{ flag: 'hearth.lit' }], look: 'Smoke over the trees to the north, from every roof in Hollowmere, going straight up.' }],
    },
    ...ragnaFord.things,
    ...scenery('The snow on the bank is crusted hard. Your boots break through at every step.', 'The mountains north of here have a look of unfinished business.'),
  ],
  rules: [
    ...ragnaFord.rules,
    {
      enter: true, if: [{ has: 'bottle' }, { not: { flag: 'ford.wolves' } }],
      do: [{ set: 'ford.wolves' }, { say: 'Something has come after you on the way back, a good way behind and out of sight, at the distance wolves keep. Here, at the lip of the valley, it stops. When you look round there is nothing to be seen but the trees.' }],
    },
    { on: ['read sign'], if: [{ near: 'sign' }], do: [{ say: 'HOLLOWMERE, north. Below, in a different hand: "Everywhere else: at your own risk."' }, { score: 1, id: 'sign' }] },
    { on: ['read sign'], do: [{ say: 'You cannot make it out from here.' }] },
    { on: ['swim', 'swim river', 'enter river', 'jump river', 'swim water', 'enter water'], do: [{ die: 'You wade in. The river takes the breath out of you, then the feet from under you, then the rest. You are found in the spring, a long way downstream, looking surprised.' }] },
    { on: ['drink water', 'drink river'], do: [{ say: 'You cup a handful from the bank. It is so cold your teeth ring.' }] },
    { on: ['jump bridge', 'climb bridge'], do: [{ die: 'You vault the handrail, to prove a point nobody was arguing. The river accepts the point, and you, and keeps both.' }] },
    { on: ['fish', 'fish river'], do: [{ say: 'You watch the water for a while. Something silver watches you back, and is not fooled.' }] },
    { on: 'iska', do: [{ say: 'ISKA. Ice runs out across the black water from both banks at once, and for three heartbeats the river is still. Then it shrugs, the way a horse shrugs off a fly, and the ice goes away downstream in plates. Some things are too busy to freeze.' }] },
    { on: 'veth', do: [{ say: 'VETH. The word skips across the river like a flat stone and knocks the snow off a pine on the far bank. The bridge creaks, to remind you that it is listening too.' }] },
    { on: 'orun', if: [{ not: { flag: 'orun.ford' } }], do: [{ set: 'orun.ford' }, { gold: 8 }, { sound: 'take' }, { say: 'ORUN. The river goes on being a river; but under the bridge, wedged between the two trunks where no eye would ever fall, something shows itself: a purse, dropped by somebody crossing in a hurry a long time ago. Eight silver, gone black. You fish it out with a stick.' }] },
    { on: 'orun', do: [{ say: 'ORUN. Nothing here is hiding from you any longer. The river never was.' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

export const village: RoomDef = {
  id: 'village',
  mark: 'village',
  music: 'village',
  name: 'Hollowmere',
  look: "Eleven roofs round a square, and smoke from only one: a house on the east side with a painted sign. On the west side a long hall squats under a hat of snow, with no smoke at all and a man sitting on its step. A woman in three shawls is stamping her feet in the square beside a board of dough. Nothing here smells of anything.",
  lookWhen: [
    { if: [{ flag: 'hall.thaw' }], look: "Hollowmere, with a drip at every eave. Snow slides off the thatch in long soft slabs and lands with a thump. In the square stands a figure made of the last good snow, with a very straight back and a scrap of purple wool at its neck. There is nobody about. There is noise coming from the hall, and light, and the smell of a feast." },
    { if: [{ flag: 'hall.feast' }], look: "Hollowmere, at night, with every door standing open and nobody at home. They are all up at the Elder's hall, where there is a light in the smoke-hole for the first time in nine days." },
    { if: [RUNS], look: "Hollowmere, with smoke at every roof and a drip at every eave. The snow has drawn back from the doors and left the square brown and wet. The Elder's hall is to the west, the inn east of it. The forge is roaring, the well-rope is running, and two children are building something out of the last good snow." },
    { if: [{ flag: 'hearth.lit' }], look: "Hollowmere, with smoke standing straight up from every roof. The Elder's hall is to the west, the inn east of it; between them the smith's forge is roaring, and people look up as you pass and nod. Somebody has swept the snow from the well." },
  ],
  lookParts: [
    { if: [LIT, HOME, { night: false }, { settle: 'asks:hild' }], look: 'A broad woman with a crook is standing about in the square with a bundle at her feet, looking south.' },
    { if: [LIT, HOME, { night: false }, { settle: 'asks:torunn' }], look: 'A tall woman with an axe is standing about in the square, with nothing to chop.' },
    { if: [LIT, HOME, { night: false }, { settle: 'asks:dagny' }], look: 'A small woman in a hood is standing as near the forge as she can get.' },
    { if: [STALL], look: 'By the forge there is a stall with a striped awning, for what comes in down the roads.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 70, walkTop: 92,
    layers: [
      ...backdrop(70, 3),
      { t: 'path', w: 13, pts: [[160, 172], [160, 150], [120, 134], [72, 120]] },
      { t: 'path', w: 11, pts: [[160, 150], [210, 130], [250, 116]] },
      { t: 'path', w: 10, pts: [[210, 130], [280, 138], [326, 140]] },
      { t: 'path', w: 10, pts: [[120, 134], [50, 136], [-6, 134]] },
      { t: 'path', w: 9, pts: [[160, 150], [166, 118], [168, 92]] },
      { t: 'tufts', count: 40, seed: 90 },
    ],
    props: [
      { t: 'pine', x: 137, y: 96, h: 46, seed: 5, v: 'birch' },
      { t: 'pine', x: 150, y: 93, h: 48, seed: 2 },
      { t: 'pine', x: 184, y: 96, h: 56, seed: 3 },
      { t: 'pine', x: 314, y: 98, h: 64, seed: 7 },
      // The inn's fire never went out. (The Elder's hall is drawn below, cold or lit.)
      { t: 'hall', x: 204, y: 112, w: 96 },
      { t: 'signpost', x: 236, y: 117 },
      { t: 'woodpile', x: 130, y: 117 },
      { t: 'well', x: 196, y: 152 },
      { t: 'anvil', x: 104, y: 152 },
      { t: 'barrel', x: 86, y: 150 },
      { t: 'boulder', x: 290, y: 156, r: 8, seed: 23 },
      { t: 'fence', x: 8, y: 150, x1: 50, y1: 156 },
      { t: 'pine', x: 316, y: 186, h: 96, seed: 12 },
    ],
    when: [
      // The Elder's hall has no smoke at its roof and no light at its window until its hearth is lit.
      { if: [COLD], props: [{ t: 'hall', x: 14, y: 116, w: 112, v: 'cold' }] },
      // Once the hearths will hold a flame again, the smith's forge is alight and the hall has smoke at its roof.
      { if: [LIT], props: [{ t: 'brazier', x: 68, y: 150 }, { t: 'hall', x: 14, y: 116, w: 112 }] },
      { if: [{ not: STALL }], props: [{ t: 'boulder', x: 60, y: 162, r: 7, seed: 22 }] },
      // What comes down the roads, once people live out there again, is sold from a stall.
      ...stallScene,
      // When the winter breaks: wet thatch showing, the snow drawn back from the doors and the
      // well, and something being built out of what is left of it.
      // While the fires are out, Sigga's board of dough stands in the square.
      { if: [COLD], props: [{ t: 'table', x: 262, y: 160 }] },
      {
        if: [RUNS],
        props: [
          { t: 'hall', x: 14, y: 116, w: 112, v: 'thaw' },
          { t: 'hall', x: 204, y: 112, w: 96, v: 'thaw' },
          { t: 'snowman', x: 252, y: 166, ramp: 'purple' },
        ],
      },
      // The summer, and the autumn after it, as the words have them.
      {
        if: [SEASON('summer')],
        props: [
          { t: 'house', x: 14, y: 116, w: 112, v: 'summer' },
          { t: 'house', x: 204, y: 112, w: 96, v: 'summer' },
          { t: 'fowls', x: 124, y: 140, w: 34, h: 14, n: 2, seed: 3 },
          { t: 'fowls', x: 208, y: 143, w: 24, h: 8, n: 2, seed: 5 },
          { t: 'sticks', x: 288, y: 150 },
        ],
      },
      {
        if: [SEASON('autumn')],
        props: [
          { t: 'house', x: 14, y: 116, w: 112, v: 'autumn', lit: 1 },
          { t: 'house', x: 204, y: 112, w: 96, v: 'autumn' },
          { t: 'harvest', x: 172, y: 122 },
          { t: 'sticks', x: 288, y: 150, v: 'stack' },
        ],
      },
      // And built again, in a winter that is only a winter.
      { if: [{ country: 'season:winter' }], props: [{ t: 'snowman', x: 252, y: 166, ramp: 'purple' }] },
    ],
  },
  doors: [
    { x0: 61, y0: 117, x1: 77, y1: 119, to: 'hall', x: 60, y: 112, dir: 'down' },
    { x0: 244, y0: 113, x1: 260, y1: 115, to: 'inn', x: 160, y: 112, dir: 'down' },
  ],
  things: [
    {
      id: 'well', nouns: ['well', 'water'], x: 196, y: 154, reach: 36, look: 'A stone well with a little roof of its own. The water far below is black and perfectly still.',
      lookWhen: [{ if: [RUNS], look: 'A stone well with a little roof of its own. The water far below is black and moving, and the stones round the lip are wet from all the buckets that have come up today.' }],
    },
    {
      id: 'bucket', nouns: ['bucket', 'rope'], x: 196, y: 154, reach: 36, look: 'The bucket is frozen to the rope, and the rope to the windlass.',
      lookWhen: [{ if: [RUNS], look: 'The rope runs, and the bucket comes up full.' }],
    },
    {
      id: 'hall', nouns: ['hall', 'roof'], x: 69, y: 120, reach: 70, look: "A long hall of old logs under a deep roof, with crossed beams at each gable. There is no smoke at its roof. A man is sitting on the step.",
      lookWhen: [
        { if: [RUNS], look: "The Elder's hall, with the thatch showing dark and wet where the snow has slid off it, and water running from the eaves in a row of bright threads." },
        { if: [{ flag: 'hearth.lit' }], look: "The Elder's hall: old logs, a deep roof, and crossed beams at each gable. There is smoke at the roof again." },
      ],
    },
    {
      id: 'snowman', nouns: ['snowman'], x: 252, y: 164, reach: 34, hidden: true, look: 'A figure built out of the last good snow, with two stones for eyes, a very straight back, and a scrap of purple wool at its neck. It is the Elder.',
    },
    {
      id: 'inn', nouns: ['inn', 'sign'], x: 252, y: 116, reach: 70, look: 'An inn, by its sign, which shows a kettle or possibly a helmet. It is the one roof with smoke at it, and the snow is trodden to its door from every other door in the village.',
      lookWhen: [{ if: [LIT], look: 'The inn. The sign shows a kettle, or possibly a helmet. Either way it means "warm inside", which is no longer a boast.' }],
    },
    {
      id: 'dough', nouns: ['dough', 'table'], x: 262, y: 162, reach: 36, hidden: true,
      look: "A baker's board on two trestles, with eleven loaves' worth of dough on it, shaped, and gone hard and white as river stones. One is a good deal smaller than the rest.",
    },
    { id: 'door', nouns: ['door'], x: 69, y: 120, reach: 400, look: 'Two doors face the square: the hall to the west, the inn to the east. Neither is locked. Nobody here has anything left to steal.' },
    { id: 'shield', nouns: ['shield'], x: 36, y: 120, reach: 50, look: 'A painted shield hangs on the hall wall, red and white in quarters. The paint is old, and gone grey.' },
    { id: 'woodpile', nouns: ['woodpile'], x: 146, y: 120, reach: 34, try: ['take wood'], tryWhen: [{ if: [LIT], try: [] }, { if: [{ has: 'log' }], try: [] }], look: 'Split pine, stacked with care, and a chopping block. The snow lies on it unbroken. Nobody has taken a log from it in days.', lookWhen: [{ if: [LIT], look: 'Split pine, stacked with the care of someone expecting a long winter. It is going down fast, now, and nobody minds.' }] },
    { id: 'hatchet', nouns: ['hatchet'], x: 172, y: 122, reach: 30, icon: 'hatchet', take: 'hatchet', takeSay: 'You work the hatchet out of the frozen snow. It is yours now, in the way things become yours.', look: 'A hatchet left lying by the woodpile, half buried.' },
    {
      id: 'anvil', nouns: ['anvil', 'barrel', 'hearth', 'ash'], x: 104, y: 154, reach: 34, look: "A smith's anvil, set on a stump in the open, with a quenching barrel beside it frozen solid. Nobody is at either. There is nothing on the anvil, and the snow on it is old.",
      lookWhen: [{ if: [{ flag: 'hearth.lit' }], look: "The smith's anvil, ringing. The forge beside it is lit and has not been allowed to cool since. Odd feeds it like a man making up for lost time." }],
    },
    stallThing,
    {
      id: 'smoke', nouns: ['smoke'], x: 252, y: 116, reach: 400, look: "One grey thread, from the inn's roof and no other, going straight up.",
      lookWhen: [
        { if: [RUNS], look: 'Smoke from every roof, and bending now, because there is a wind.' },
        { if: [LIT], look: 'Good thick smoke from every roof, going straight up.' },
      ],
    },
    { id: 'trees', nouns: ['tree'], x: 170, y: 100, reach: 400, look: 'Pines, heavy with snow. They were here before the village and expect to be here after.' },
    { id: 'path', nouns: ['path'], x: 160, y: 150, reach: 400, look: 'Paths of trampled slush: south to the ford, west to the pinewood, east to the farm, and one going north that nobody seems to use.' },
    ...scenery('Snow. There is a great deal of it and more is expected.', 'White peaks under a hard blue sky. Somewhere up there the wind is practising.'),
  ],
  npcs: [
    { char: 'sigga', x: 236, y: 154, wander: [214, 150, 270, 162], if: [HOME] },
    // Kept indoors since autumn, and out at last.
    { char: 'girl', x: 240, y: 165, dir: 'right', if: [THAW, HOME] },
    { char: 'boy', x: 266, y: 164, dir: 'left', if: [THAW, HOME] },
    // On the hall step while his daughter lies inside; at his forge once it will light.
    { char: 'odd', x: 84, y: 121, dir: 'right', pose: 'sit', if: [COLD] },
    { char: 'odd', x: 124, y: 154, wander: [116, 152, 140, 158], if: [LIT, HOME] },
    // Whoever is next to want a roof (see data/settle.ts), by day.
    ...(['hild', 'torunn', 'dagny'] as const).map((char) => ({ char, x: 112, y: 134, wander: [106, 131, 126, 138] as [number, number, number, number], if: [LIT, HOME, { night: false }, { settle: `asks:${char}` }] as Cond[] })),
    { char: 'liv', x: 82, y: 164, wander: [78, 163, 90, 166], if: [STALL, HOME] },
  ],
  rules: [
    { on: ['smell', 'smell *'], if: [COLD], do: [{ say: 'You breathe in through your nose, and get nothing: no smoke, no bread, no beasts, no midden. Only cold.' }] },
    { on: ['take sword'], if: [COLD, { not: { has: 'sword' } }], do: [{ say: 'Odd has it put away out of the snow. Twenty-five silver, he says, left on the anvil.' }] },
    ...stallRules,
    firstVisit('village', 1),
    { enter: true, if: [LIT, HOME, STALL, { not: { flag: 'stall.seen' } }], do: [{ set: 'stall.seen' }, { say: 'There is a stall by the forge, with a striped awning, that was not there before.\n\n"Somebody comes back to a house out there, and then there\'s something new on my stall," says the woman behind it. "So keep on."' }] },
    { enter: true, if: [LIT, HOME, { night: false }, { settle: 'ask' }], do: [{ run: 'settle', arg: 'ask' }] },
    { enter: true, if: [COLD], do: [{ show: 'dough' }] },
    { enter: true, if: [LIT], do: [{ hide: 'dough' }] },
    { on: ['take dough', 'eat dough', 'take food', 'eat food'], if: [COLD], do: [{ say: 'You pick one up. It is as hard as a river stone, and as cold. You put it back on the board, in its place, with the others.' }] },
    { on: ['take woodpile', 'take log', 'chop woodpile', 'chop log'], if: [LIT], do: [{ say: 'There is a fire on every hearth in Hollowmere, and somebody whose job it is to feed each one. They would be offended.' }] },
    { on: ['take woodpile', 'take log', 'chop woodpile', 'chop log'], if: [{ flag: 'hall.laid' }], do: [{ say: 'The fire is laid. It does not want more wood. It wants letting live.' }] },
    // The hatchet by the pile (if it is still lying there) goes with whoever splits kindling with it: nobody else is going to.
    { on: ['take woodpile', 'take log', 'chop woodpile', 'chop log'], if: [{ not: { has: 'log' } }, { near: 'woodpile' }, { near: 'hatchet', d: 400 }], do: [{ hide: 'hatchet' }, { give: 'hatchet' }, { give: 'log' }, { sound: 'take' }, { say: 'There is a hatchet lying by the pile, half buried. You work it out of the frozen snow, go through the pile until you find a log that is dry all through, and split kindling off it on the block.\n\nYou keep the hatchet. It is yours now, in the way things become yours.' }, { score: 1, id: 'log' }] },
    { on: ['take woodpile', 'take log', 'chop woodpile', 'chop log'], if: [{ not: { has: 'log' } }, { near: 'woodpile' }], do: [{ give: 'log' }, { sound: 'take' }, { say: 'You go through the pile until you find a log that is dry all through, and you split kindling off it with the hatchet, on the block.' }, { score: 1, id: 'log' }] },
    { on: ['take woodpile', 'take log'], if: [{ has: 'log' }], do: [{ say: 'One dry log, and the kindling off it. It is enough to lay a fire with.' }] },
    { on: ['take woodpile', 'take log'], do: [{ say: 'You are not close enough.' }] },
    { on: ['knock door'], do: [{ say: 'Nothing in Hollowmere is locked. Nobody has anything left worth stealing, and everybody would know by supper.' }] },
    { on: ['drink water', 'drink well', 'take water', 'use well', 'use bucket', 'pull rope'], if: [RUNS], do: [{ say: 'You haul up a bucket and drink from your hands. It is so cold it makes your teeth ring, and it is the best thing you have ever tasted.' }, { heal: 3 }] },
    { on: ['drink water', 'drink well', 'take water', 'use well', 'use bucket', 'pull rope'], do: [{ say: 'The rope will not move and the bucket will not come up. Winter has the well and is not giving it back.' }] },
    { on: 'climb tree', do: [{ say: 'You get a boot on the lowest bough. It drops its entire load of snow down your neck, and you reconsider.' }] },
    { on: 'iska', if: [COLD], do: [{ say: 'ISKA. Nothing in the square was moving for the word to stop. But over the inn the one thread of smoke kinks in the middle, like a reed in a current, and is a long moment straightening.' }] },
    { on: 'iska', if: [FEAST], do: [{ say: 'ISKA. The noise from the hall stops dead, for as long as one word lasts. Then it starts up again, louder.' }] },
    { on: 'iska', do: [{ say: 'ISKA. Every head in the square turns. "We had enough of that at midwinter," says a voice, not quite under its breath. Nobody looks toward the hall as they say it.' }] },
    { on: 'veth', do: [{ say: 'VETH. Shutters bang, a dog starts up three roofs away, and the snow slides off the inn in one piece. You resolve to practise somewhere with fewer witnesses.' }] },
    { on: 'sol', if: [RUNS], do: [{ say: 'SOL. For the space of a breath it is noon in Hollowmere, and every eave runs at once.' }] },
    { on: 'sol', do: [{ say: 'SOL. For the space of a breath it is noon in Hollowmere: hard shadows, bright roofs, a child laughing out loud at it. Then it is winter again. But people stand a little straighter for a while afterwards.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The word shows you the village as it is, which is mostly as it looks. But tucked up under the gable-beam of the hall there is a bundle of rowan twigs bound with red thread, to keep ill luck off; and another over the inn door; and one, very small and very new, tied to the well-rope. Somebody here still believes. You find you are glad of it.' }] },
    { enter: true, if: [RUNS], do: [{ show: 'snowman' }] },
    // A horse found on a sledge a long way out, for somebody the right size for it.
    {
      on: ['give horse boy', 'give horse', 'give horse girl'], if: [{ has: 'toyhorse' }, { near: 'boy', d: 60 }],
      do: [{ lose: 'toyhorse' }, { set: 'boy.horse' }, { sound: 'take' }, { say: 'The boy takes the horse in both hands and examines the chewed ear with professional interest. "Somebody loved this," he says. He puts it inside his tunic, where it will be warm, and goes back to the eyes with one hand.' }],
    },
    { on: ['attack snowman', 'push snowman'], do: [{ say: 'You are Thane of Hollowmere. You find, slightly to your surprise, that this means you cannot.' }] },
    { on: ['use snowman', 'pet snowman', 'take snowman', 'take snow'], if: [RUNS, { not: SEASON('summer') }, { not: SEASON('autumn') }], do: [{ say: 'You roll a head for it. The girl inspects the head and pronounces it too small for the Elder, but about right for you. It goes on a second, shorter figure, which is stood at the Elder\'s elbow and given a stick to hold.' }] },
    { on: ['read sign', 'read inn'], do: [{ say: 'There are no letters on it, only a picture gone grey with weather: a kettle, or possibly a helmet. Whoever painted it was better at warm than at drawing. The Kettle and Helm, people call it, to be on the safe side.' }] },
    { on: ['wish', 'wish well'], if: [{ near: 'well' }], do: [{ say: 'You lean over the well and wish. Your wish goes a long way down and does not come back. Promising.' }] },
    { on: ['climb well', 'enter well', 'jump well'], do: [{ die: 'You climb into the well to see how deep it is. It is deeper than you are tall, colder than you are brave, and nobody is coming with a rope.' }] },
    { on: ['buy sword', 'buy'], if: [{ near: 'odd' }, { has: 'sword' }], do: [{ say: '"You have a sword. Use that one till it breaks," says Odd. "Then come back."' }] },
    { on: ['buy sword', 'buy'], if: [{ near: 'odd' }, { gold: 25 }], do: [{ gold: -25 }, { give: 'sword' }, { sound: 'take' }, { score: 3, id: 'sword' }, { say: 'Twenty-five silver for an iron sword. "It\'s not pretty," says Odd. "It\'s not meant to be."' }] },
    { on: ['buy sword', 'buy'], if: [{ near: 'odd' }], do: [{ say: '"The sword is twenty-five silver," says Odd, "and you don\'t have twenty-five silver."' }] },
    { on: ['buy shield'], if: [{ near: 'odd' }, { gold: 15 }, { not: { has: 'shield' } }], do: [{ gold: -15 }, { give: 'shield' }, { sound: 'take' }, { say: 'Fifteen silver buys you a round shield of limewood and hide. "Keep it between you and whatever wants you dead," says Odd.' }] },
    { on: ['buy shield'], if: [{ near: 'odd' }], do: [{ say: '"Fifteen silver for the shield. One to a customer."' }] },
    { on: ['buy longsword'], if: [{ near: 'odd' }, { has: 'longsword' }], do: [{ say: '"You are holding the only one I have made," says Odd.' }] },
    { on: ['buy longsword'], if: [{ near: 'odd' }, { gold: 60 }], do: [{ gold: -60 }, { give: 'longsword' }, { sound: 'take' }, { say: 'Sixty silver. Odd unwraps the longsword from an oiled cloth and holds it out hilt first. For once he looks you in the eye. "Do not chop wood with it."' }] },
    { on: ['buy longsword'], if: [{ near: 'odd' }], do: [{ say: '"Sixty silver for the steel," says Odd. "It took me a month. I will not take fifty-nine."' }] },
    { on: ['buy mail'], if: [{ near: 'odd' }, { has: 'mail' }], do: [{ say: '"One shirt is enough for one fool," says Odd.' }] },
    { on: ['buy mail'], if: [{ near: 'odd' }, { gold: 45 }], do: [{ gold: -45 }, { give: 'mail' }, { sound: 'take' }, { say: 'Forty-five silver buys a mail shirt that has plainly belonged to somebody else. "He did not die in it," says Odd. "He died out of it. Let that be a lesson."' }] },
    { on: ['buy mail'], if: [{ near: 'odd' }], do: [{ say: '"Forty-five silver for the mail."' }] },
    // "Bring me a blade and silver": a blade or mail brought to him, with the forge lit, is for tempering, not selling.
    { on: ['give mail odd', 'give bearcloak odd', 'use mail anvil'], if: [{ near: 'odd' }, { flag: 'hearth.lit' }], do: [{ cmd: 'temper mail' }] },
    { on: ['give sword odd', 'give longsword odd', 'give spear odd', 'give hatchet odd', 'use sword anvil', 'use longsword anvil'], if: [{ near: 'odd' }, { flag: 'hearth.lit' }], do: [{ cmd: 'temper' }] },
    // "Leave the silver on the anvil": the silver is for what he has put by.
    { on: ['use work anvil', 'drop work anvil', 'give work odd', 'give work', 'buy odd'], if: [{ near: 'odd' }, { not: { flag: 'hearth.lit' } }], do: [{ cmd: 'buy' }] },
    { on: ['temper mail', 'temper bearcloak'], if: [{ near: 'odd' }, { flag: 'hearth.lit' }], do: [{ run: 'temper', arg: 'armor' }] },
    { on: ['temper', 'temper *'], if: [{ near: 'odd' }, { flag: 'hearth.lit' }], do: [{ run: 'temper', arg: 'weapon' }] },
    { on: ['temper', 'temper *'], if: [{ near: 'odd' }], do: [{ say: '"With what fire?" says Odd. "You can\'t work it cold. You only break things."' }] },
    {
      on: ['give pelt sigga', 'give pelt'], if: [{ near: 'sigga' }, { has: 'pelt' }, { not: { flag: 'sigga.mittens' } }],
      do: [{ lose: 'pelt' }, { set: 'sigga.mittens' }, { run: 'mittens' }, { sound: 'take' }, { say: 'Sigga takes the pelt, turns it over, and looks at your hands, which are the colour of raw beef. "Come back before dark," she says. You do. She has made you a pair of mittens, fur inward, with the thumbs set so that you can still grip a hilt. "Do not thank me. I cannot stand to look at chilblains."' }, { note: 'Warm hands: you tire a little less quickly.' }],
    },
    { on: ['sell pelt', 'give pelt', 'give pelt odd'], if: [{ near: 'odd' }, { has: 'foxpelt' }, { not: { has: 'pelt' } }], do: [{ cmd: 'sell foxpelt' }] },
    { on: ['sell pelt', 'give pelt', 'give pelt odd'], if: [{ near: 'odd' }, { has: 'pelt' }], do: [{ lose: 'pelt' }, { gold: '+odd.pelt' }, { sound: 'take' }, { say: 'Odd turns the pelt over, grunts, and counts {price:odd.pelt} silver into your palm. "Bellows leather," he says. "If I ever need bellows again."' }] },
    { on: ['sell pelt'], if: [{ near: 'odd' }], do: [{ say: '"Bring me a pelt and I will give you {price:odd.pelt} silver for it," says Odd.' }] },
    { on: ['sell trinket', 'sell token', 'sell torc', 'sell hearthstone', 'sell brooch', 'sell harefoot', 'sell antlers'], if: [{ near: 'odd' }], do: [{ run: 'sellTrinket' }] },
    { on: ['sell bearskin', 'give bearskin'], if: [{ near: 'odd' }, { has: 'bearskin' }], do: [{ lose: 'bearskin' }, { gold: '+odd.bearskin' }, { sound: 'take' }, { say: 'Odd runs a thumb through the white fur and almost whistles. "{Price:odd.bearskin} silver. And I am not asking how."' }] },
    { on: ['sell bar', 'give bar', 'give bar odd'], if: [{ near: 'odd' }, { has: 'bar' }], do: [{ lose: 'bar' }, { gold: '+odd.bar' }, { sound: 'take' }, { say: 'Odd sets the bar on the anvil and hits it once, and listens. "That is old," he says. "That is good." He counts out {price:odd.bar} silver, and puts the bar somewhere behind him without looking round.' }] },
    { on: ['sell deerhide', 'sell hareskin'], if: [{ near: 'odd' }], do: [{ say: '"Wolf I take, and fox," says Odd, without putting the hammer down. "That wants somebody who can sew. Brekka, up at her steading."' }] },
    { on: ['sell bar'], if: [{ near: 'odd' }], do: [{ say: '"Old silver, in the bar? I would give {price:odd.bar} for one," says Odd. "You have not got one."' }] },
    // What Odd made he will buy back, for less than he sold it; what he did not make, he will not.
    { on: ['sell sword'], if: [{ near: 'odd' }, { has: 'sword' }], do: [{ run: 'buyBack', arg: 'sword=10' }] },
    { on: ['sell longsword', 'sell sword'], if: [{ near: 'odd' }, { has: 'longsword' }], do: [{ run: 'buyBack', arg: 'longsword=25' }] },
    { on: ['sell mail'], if: [{ near: 'odd' }, { has: 'mail' }], do: [{ run: 'buyBack', arg: 'mail=18' }] },
    { on: ['sell shield'], if: [{ near: 'odd' }, { has: 'shield' }], do: [{ run: 'buyBack', arg: 'shield=6' }] },
    { on: ['sell hatchet', 'give hatchet odd'], if: [{ near: 'odd' }, { has: 'hatchet' }], do: [{ say: '"If you mean the one from the woodpile, I never saw it, and I do not want it back," says Odd. "Leave it where you found it. Somebody has to split the kindling."' }] },
    { on: ['sell spear', 'sell bow', 'sell bearcloak', 'sell tome', 'sell flame', 'sell frost', 'sell mend', 'sell light', 'sell ward'], if: [{ near: 'odd' }], do: [{ say: '"I did not make it, and I do not buy what I did not make," says Odd. "Then I would have to know what it was worth."' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

/** The wolf and Toke's dog, told of together while they go about the pinewood. */
const PAIR: [string, string] = ['%s is nosing about under the pines, and has not seen you.', '%s are nosing about under the pines together, and have not seen you.'];

export const pinewood: RoomDef = {
  id: 'pinewood',
  mark: 'wood',
  music: 'wild',
  name: 'The Pinewood',
  look: 'Old pines crowd the path, boughs bent low with snow. It is very quiet here, in the way a held breath is quiet. The path forks: north uphill, south into shadow. Hollowmere lies east.',
  lookWhen: [
    { if: [{ not: { flag: 'pinewood.clear' } }, { not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }], look: 'Old pines crowd the path, boughs bent low with snow. Under them two grey shapes keep close together, the way a pair does: a wolf, and something smaller, with a collar on. The path forks: north uphill, south into shadow. Hollowmere lies east.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 62, walkTop: 96,
    layers: [
      { t: 'sky', horizon: 62 },
      { t: 'mountains', base: 66, height: 44, seed: 21, far: true },
      { t: 'treeline', y: 70, seed: 31, shade: 0.34, hmin: 8, hvar: 10, spacing: 6 },
      { t: 'snow', from: 68 },
      { t: 'treeline', y: 80, seed: 32, shade: 0.2, hmin: 12, hvar: 14, spacing: 8 },
      { t: 'path', w: 11, pts: [[326, 132], [250, 134], [190, 130]] },
      { t: 'path', w: 10, pts: [[190, 130], [170, 110], [160, 94]] },
      { t: 'path', w: 11, pts: [[190, 130], [150, 150], [140, 172]] },
      { t: 'tufts', count: 30, seed: 41 },
    ],
    props: [
      { t: 'pine', x: 22, y: 100, h: 78, seed: 41 },
      { t: 'pine', x: 62, y: 98, h: 60, seed: 42 },
      { t: 'pine', x: 104, y: 104, h: 88, seed: 43 },
      { t: 'pine', x: 206, y: 100, h: 70, seed: 45 },
      { t: 'pine', x: 248, y: 98, h: 58, seed: 46 },
      { t: 'pine', x: 290, y: 104, h: 86, seed: 47 },
      { t: 'pine', x: 60, y: 158, h: 96, seed: 49 },
      { t: 'pine', x: 236, y: 166, h: 104, seed: 50 },
      { t: 'boulder', x: 106, y: 150, r: 10, seed: 51 },
      { t: 'boulder', x: 300, y: 158, r: 8, seed: 52 },
      { t: 'pine', x: 8, y: 184, h: 108, seed: 53 },
      { t: 'pine', x: 312, y: 186, h: 96, seed: 54 },
    ],
  },
  // With everybody else at the inn until the hearth is lit; and up at the hall for a feast. His dog
  // lies across his feet, once she is home.
  npcs: [
    { char: 'toke', x: 276, y: 142, wander: [262, 138, 300, 150], if: [LIT, HOME] },
    { char: 'ash', x: 292, y: 156, wander: [270, 150, 306, 160], if: [LIT, HOME, { flag: 'ash.home' }] },
  ],
  // A wolf, and Toke's dog running with it, until the wood is cleared or she is called home.
  // They lie up where the path forks, so that whoever comes into the wood has them to deal with.
  spawns: [
    { id: 'wolf1', kind: 'wolf', x: 158, y: 120, respawn: 2400, if: [{ not: { flag: 'pinewood.clear' } }], about: PAIR },
    { id: 'wolf2', kind: 'ash', x: 190, y: 138, if: [{ not: { flag: 'ash.called' } }, { not: { flag: 'pinewood.clear' } }], about: PAIR },
  ],
  things: [
    { id: 'trees', nouns: ['tree'], x: 160, y: 110, reach: 400, look: 'Pines as far as you can see, which is not far. Something has scraped the bark off one, high up. Higher than you would like.' },
    {
      id: 'tracks', nouns: ['tracks'], x: 180, y: 132, reach: 400, look: 'Paw prints cross the path, two sets of them, going round and round under the trees. One set is a wolf\'s, each print as broad as your hand. The other is smaller, and the claws show less.',
      lookWhen: [{ if: [{ flag: 'pinewood.clear' }], look: 'Old paw prints under the trees, filling with snow. Nothing has made new ones.' }],
      // Whoever knows her name can call her by it.
      knot: ['call the dog'], clue: [{ flag: 'ash.named' }], try: [], tryWhen: [
        { if: [{ flag: 'ash.named' }, { flag: 'ash.tried' }, { not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }, { not: { flag: 'pinewood.clear' } }], try: ['call Ash'] },
        // (Until somebody has tried, the button is only for trying: whose dog she is is theirs to see.)
        { if: [{ not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }, { not: { flag: 'pinewood.clear' } }], try: ['call the dog'] },
      ],
    },
    { id: 'path', nouns: ['path'], x: 190, y: 130, reach: 400, look: 'East to the village. North, the path climbs toward a bare ridge. South, it drops into thicker trees, and somebody has been dragging things along it.' },
    { id: 'boulder', nouns: ['boulder'], x: 106, y: 150, reach: 50, look: 'A boulder the frost has split almost in two.' },
    ...scenery('Deep, clean, and marked with tracks that are not yours.', 'What little sky the trees allow is the colour of cold iron.'),
  ],
  rules: [
    firstVisit('pinewood'),
    { cleared: true, do: [{ set: 'pinewood.clear' }] },
    // What is lying up under the trees is plain to see, for whoever looks: one of them has a collar on.
    { enter: true, if: [{ not: { flag: 'ash.seen' } }, { flag: 'ash.named' }, { not: { flag: 'pinewood.clear' } }, { not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }], do: [{ set: 'ash.seen' }, { set: 'wolves.news', to: ' One of the two lying up in the pinewood is not a wolf, but a grey bitch with a collar on: Toke\'s Ash, by the look of her.' }] },
    { enter: true, if: [{ not: { flag: 'ash.seen' } }, { not: { flag: 'pinewood.clear' } }, { not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }], do: [{ set: 'ash.seen' }, { set: 'wolves.news', to: ' One of the two lying up in the pinewood is not a wolf, but a grey bitch with a collar of plaited leather.' }] },
    { on: 'climb tree', do: [{ say: 'The lowest boughs are well out of reach, and the bark is glazed with ice.' }] },
    { on: 'listen', if: [{ not: { flag: 'pinewood.clear' } }], do: [{ say: 'Wind in the needles. Under it, somewhere in the trees, something whines, like a dog shut out of a house.' }] },
    { on: 'listen', do: [{ say: 'Wind in the needles, and nothing under it.' }] },
    // Toke's dog answers to her name, and to nothing else.
    { on: ['call ash', 'say ash', 'shout ash', 'talk ash', 'sing ash', 'ask ash', 'ask dog ash', 'call dog ash', 'call wolf ash'], if: [{ not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }, { not: { flag: 'pinewood.clear' } }], do: [{ run: 'ashComes' }] },
    { on: ['call', 'call dog', 'call wolf', 'sing', 'talk dog', 'shout', 'shout dog', 'pet dog', 'give dog'], if: [{ not: { flag: 'ash.called' } }, { not: { flag: 'ash.dead' } }, { not: { flag: 'pinewood.clear' } }], do: [{ set: 'ash.tried' }, { say: 'The grey dog\'s ears come up at the sound of you. Then they go back down. Whatever she answers to, it is not that.' }] },
    { on: 'orun', if: [{ not: { flag: 'orun.pinewood' } }], do: [{ set: 'orun.pinewood' }, { give: 'venison' }, { sound: 'take' }, { say: 'ORUN. High in the fork of a pine, where you have walked past it a dozen times, a bundle hangs wrapped in bark: a hunter\'s cache, out of the reach of wolves. Smoked venison. Toke\'s, very likely. You take one piece and leave the rest, which is nearly honest.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The wood has no more secrets, or none it is willing to part with.' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

export const farm: RoomDef = {
  id: 'farm',
  mark: 'farm',
  music: 'valley',
  name: "Gorm's Farm",
  look: 'A low farmhouse, two haystacks and a pen of sheep that have seen better winters. The fields beyond are under a yard of snow. The village lies west; a track runs north to a frozen tarn. Nobody is here but the sheep.',
  lookWhen: [
    { if: [RUNS], look: 'A low farmhouse, two haystacks and a pen of sheep with their heads up. The snow on the fields has gone grey and soft, and at the furrows the brown is showing through. The village lies west; a track runs north to the tarn.' },
    { if: [LIT], look: 'A low farmhouse, two haystacks and a pen of sheep that have seen better winters. The fields beyond are under a yard of snow. The village lies west; a track runs north to a frozen tarn.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 68, walkTop: 90,
    layers: [
      ...backdrop(68, 51),
      { t: 'path', w: 11, pts: [[-6, 138], [70, 140], [150, 132], [228, 116]] },
      { t: 'path', w: 9, pts: [[150, 132], [176, 110], [180, 90]] },
      { t: 'path', w: 10, pts: [[150, 132], [170, 152], [176, 172]] },
      { t: 'tufts', count: 36, seed: 52 },
    ],
    props: [
      { t: 'pine', x: 300, y: 98, h: 66, seed: 61 },
      { t: 'pine', x: 20, y: 96, h: 54, seed: 62 },
      { t: 'hall', x: 196, y: 112, w: 78, v: 'cold' },
      { t: 'barrel', x: 284, y: 114 },
      { t: 'haystack', x: 110, y: 110, r: 15 },
      { t: 'haystack', x: 138, y: 116, r: 11 },
      { t: 'fence', x: 30, y: 122, x1: 96, y1: 120 },
      { t: 'fence', x: 28, y: 160, x1: 104, y1: 160 },
      { t: 'fence', x: 96, y: 122, x1: 106, y1: 158 },
      { t: 'sheep', x: 52, y: 142, seed: 1 },
      { t: 'sheep', x: 76, y: 134, seed: 2 },
      { t: 'sheep', x: 70, y: 152, seed: 4 },
      { t: 'boulder', x: 250, y: 156, r: 8, seed: 63 },
      { t: 'pine', x: 310, y: 184, h: 92, seed: 64 },
    ],
    when: [
      { if: [{ flag: 'hearth.lit' }], props: [{ t: 'hall', x: 196, y: 112, w: 78, v: 'smoke' }] },
      // A fourth ewe, if somebody has brought her home out of the wild.
      { if: [{ flag: 'farm.stray' }], props: [{ t: 'sheep', x: 96, y: 146, seed: 7 }] },
      // The thaw: the south field going soft, as Gorm says.
      {
        if: [RUNS],
        props: [
          { t: 'hall', x: 196, y: 112, w: 78, v: 'thaw' },
        ],
      },
      { if: [SEASON('summer')], props: [{ t: 'barley', x: 190, y: 172, w: 126, h: 14 }] },
      { if: [SEASON('autumn')], props: [{ t: 'barley', x: 190, y: 172, w: 126, h: 18, v: 'stubble' }, { t: 'fowls', x: 206, y: 160, w: 80, h: 6, n: 3, v: 'geese', seed: 4 }] },
    ],
  },
  // Gorm, and once they have come to him, the three who took his grain.
  npcs: [
    { char: 'gorm', x: 168, y: 142, wander: [140, 136, 200, 150], if: [LIT, HOME] },
    { char: 'eyvind', x: 250, y: 150, wander: [226, 142, 290, 162], if: [LIT, HOME, { flag: 'thieves.farm' }] },
    { char: 'sigrun', x: 112, y: 168, wander: [100, 164, 150, 172], if: [LIT, HOME, { flag: 'thieves.farm' }] },
    { char: 'oda', x: 70, y: 166, wander: [40, 164, 96, 170], if: [LIT, HOME, { flag: 'thieves.farm' }] },
  ],
  things: [
    {
      id: 'sheep', nouns: ['sheep'], x: 100, y: 142, reach: 60, look: 'Three ewes, huddled together and chewing at nothing. They regard you without hope.',
      lookWhen: [
        { if: [THAW, { flag: 'farm.stray' }], look: 'Four ewes, with their heads up. The fourth stands a little apart, as one who has seen the world.' },
        { if: [THAW], look: 'Three ewes, with their heads up.' },
        { if: [{ flag: 'farm.stray' }], look: 'Four ewes. Three of them are huddled together. The fourth stands a little apart, as one who has seen the world.' },
      ],
    },
    { id: 'fence', nouns: ['fence'], x: 100, y: 142, reach: 60, look: 'A sheep pen, mended many times with whatever was to hand.' },
    { id: 'hay', nouns: ['haystack'], x: 124, y: 118, reach: 40, look: 'Two haystacks under caps of snow. The smaller one has been pulled at; winter is eating into the stores.' },
    { id: 'house', nouns: ['hall', 'door', 'roof'], x: 236, y: 116, reach: 60, look: "Gorm's farmhouse. The door is shut and the chimney is cold.", lookWhen: [{ if: [LIT], look: "Gorm's farmhouse, with smoke at the roof again." }] },
    { id: 'barrel', nouns: ['barrel'], x: 284, y: 116, reach: 34, look: 'An empty seed barrel, scraped down to the wood.' },
    { id: 'trees', nouns: ['tree'], x: 300, y: 100, reach: 400, look: 'A few pines at the edge of the fields, keeping their distance.' },
    ...scenery('Somewhere under this are fields. You will have to take that on trust.', 'The sky is wide out here, and none of it is warm.'),
  ],
  rules: [
    firstVisit('farm'),
    { on: ['pet sheep', 'kiss sheep', 'take sheep'], do: [{ say: 'The nearest ewe leans on you with her whole weight, sighs, and goes back to staring at the snow.' }] },
    { on: ['attack sheep'], do: [{ say: 'Gorm has little enough left. You leave his sheep alone.' }] },
    { on: ['give sheep', 'give sheep gorm', 'use sheep gorm'], if: [{ has: 'ewe' }, { near: 'gorm' }], do: [{ cmd: 'talk to gorm' }] },
    // Handing the sack over is the same as coming up and saying so.
    { on: ['give grain', 'give grain gorm', 'use grain', 'use grain gorm', 'drop grain'], if: [{ has: 'grain' }, { near: 'gorm' }], do: [{ cmd: 'talk to gorm' }] },
    { on: ['give grain', 'give grain gorm', 'use grain', 'use grain gorm'], if: [{ has: 'grain' }], do: [{ say: 'You are not close enough.' }] },
    { on: 'orun', do: [{ say: 'ORUN. For a moment you can see through the snow as if it were glass: the furrows of the east field, a lost ploughshare, and, three paces from the corner of the house, a crock with a lid on it. Gorm\'s savings, such as they are. You look somewhere else, quite hard, until the word wears off.' }] },
    {
      on: ['give herb sheep', 'give sheep herb', 'use herb sheep', 'give herb'], if: [{ near: 'sheep', d: 70 }, { has: 'herb' }, { not: { flag: 'farm.ewe' } }],
      do: [{ lose: 'herb' }, { set: 'farm.ewe' }, { gold: 6 }, { sound: 'take' }, { say: 'You hold the frostcaps out through the rails. The nearest ewe considers them, and you, with the weariness of a creature that has been disappointed before; and then eats them with the first real enthusiasm you have seen in Hollowmere. She gets up to look for more. Where she was lying, pressed into the straw, is a little purse with six silver in it. She does not appear to want it.' }],
    },
    { on: ['open door', 'knock door', 'enter hall', 'enter door'], if: [{ near: 'gorm', d: 400 }], do: [{ say: 'Nobody is home. Gorm is out here, with the sheep.' }] },
    { on: ['open door', 'knock door', 'enter hall', 'enter door'], do: [{ say: 'It is shut, and nobody answers.' }] },
    { on: ['look haystack', 'take haystack'], if: [{ near: 'hay' }, { not: { flag: 'farm.hay' } }], do: [{ set: 'farm.hay' }, { gold: 2 }, { sound: 'take' }, { say: 'You push an arm into the hay, on the theory that people hide things in haystacks. Two silver, tied in a rag. Somebody\'s rainy day. You look round for Gorm, and then you do not look round for Gorm.' }] },
    { on: ['sleep haystack', 'enter haystack', 'climb haystack', 'jump haystack'], do: [{ say: 'You burrow in for a moment. It is warm, it is scratchy, and a ewe is watching you with open contempt.' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

/** The snow stopped in the air, for as long as it is told of; and let go again. */
const STOPPED: Effect = { set: 'stilled', to: 1e12 };
const FALLING: Effect = { set: 'stilled', to: 0 };

export const tower: RoomDef = {
  id: 'tower',
  mark: 'tower',
  name: 'The Old Watchtower',
  look: "A broken tower on a hill over the south road, like a snapped tooth. Beside it stands a stone as tall as a man, with a rune cut deep in its face. Somebody has made camp in the lee of the tower wall, and their fire is burning well. The camper is on his feet with a bow, watching you along the road.",
  lookWhen: [{ if: [{ quiet: true }], look: "A broken tower on a hill over the south road, like a snapped tooth. Beside it stands a stone as tall as a man, with a rune cut deep in its face. Somebody has made camp in the lee of the tower wall, and their fire is burning well." }],
  scene: {
    kind: 'outdoor', horizon: 64, walkTop: 90,
    layers: [...backdrop(64, 81), { t: 'path', w: 10, pts: [[-6, 140], [80, 144], [170, 136], [216, 124]] }, { t: 'path', w: 9, pts: [[170, 136], [160, 110], [164, 90]] }, { t: 'path', w: 9, pts: [[170, 136], [164, 160], [160, 172]] }, { t: 'tufts', count: 28, seed: 82 }],
    props: [
      { t: 'tower', x: 222, y: 120, w: 52, h: 114, seed: 5 },
      { t: 'boulder', x: 262, y: 128, r: 9, seed: 83 },
      { t: 'boulder', x: 276, y: 136, r: 6, seed: 84 },
      { t: 'boulder', x: 184, y: 126, r: 6, seed: 85 },
      { t: 'campfire', x: 244, y: 146, v: 'kettle' },
      { t: 'pine', x: 30, y: 98, h: 64, seed: 86 },
      { t: 'pine', x: 300, y: 96, h: 56, seed: 87 },
      { t: 'pine', x: 20, y: 184, h: 90, seed: 88 },
      { t: 'pine', x: 304, y: 186, h: 96, seed: 89 },
    ],
    when: [
      { if: [{ not: { knows: 'word:iska' } }], props: [{ t: 'stone', x: 100, y: 132, h: 48, v: 'b', seed: 3 }] },
      { if: [{ knows: 'word:iska' }], props: [{ t: 'stone', x: 100, y: 132, h: 48, v: 'b', seed: 3, lit: 1 }] },
      // A fire of your own, by the stone, for as long as nobody says the word over it.
      { if: [{ flag: 'tower.fire' }], props: [{ t: 'campfire', x: 126, y: 146, v: 'kettle' }] },
    ],
  },
  // He keeps his fire and leaves the road alone: only somebody who comes up to his camp, or goes for him, is shot at.
  spawns: [{ id: 'lookout', kind: 'lookout', x: 270, y: 150, post: 60 }],
  things: [
    { id: 'tower', nouns: ['tower', 'door'], x: 222, y: 124, reach: 50, look: 'It watched this road once. Now the top third lies around its feet and snow has drifted into the doorway.' },
    { id: 'stone', nouns: ['menhir', 'rune'], x: 100, y: 134, reach: 34, try: ['read rune'], look: 'A stone as tall as a man, leaning as if listening, with one rune cut deep in its face. Frost has gathered in the cut and nowhere else. Somebody has worn a hollow in the turf in front of it, a long time ago, about the size of two children sitting.' },
    {
      id: 'heather', nouns: ['heather'], x: 126, y: 148, reach: 30, try: ['light fire'],
      look: 'Dead heather, brown and dry, standing out of the snow in the lee of the stone. A handful of it would make tinder.',
      lookWhen: [{ if: [{ flag: 'tower.fire' }], look: 'Your fire: a handful of heather and some dead pine, burning as if it had never heard of any difficulty.' }],
    },
    { id: 'camp', nouns: ['camp', 'hearth', 'ash'], x: 244, y: 148, reach: 34, look: "Somebody's camp in the lee of the tower wall: a bedroll, a pot, a heap of other people's packs, slit open and emptied, and a fire of pine knots, burning well. It is the first fire you have seen in this country that was not being begged to live." },
    { id: 'cache', nouns: ['chest'], x: 150, y: 156, reach: 26, try: ['open chest'], tryWhen: [{ if: [{ flag: 'tower.looted' }], try: [] }], icon: 'chest', hidden: true, look: 'A small iron-bound chest that was not there a moment ago. Or was, and you could not see it.', lookWhen: [{ if: [{ flag: 'tower.looted' }], look: 'Empty now, apart from the note.' }] },
    { id: 'rubble', nouns: ['boulder'], x: 262, y: 130, reach: 50, look: 'Fallen blocks, each cut square by somebody who expected them to stay up.' },
    { id: 'trees', nouns: ['tree'], x: 30, y: 100, reach: 400, look: 'The pines keep back from the tower. Trees remember things.' },
    ...scenery('Trampled around the tower. Somebody has been living here.', 'The sky to the south is the colour of the road you came by.'),
  ],
  rules: [
    firstVisit('tower'),
    {
      on: ['read menhir', 'read rune', 'pet menhir', 'pet rune', 'look rune'], if: [{ near: 'stone' }, { not: { knows: 'word:iska' } }],
      do: [{ teach: 'word:iska' }, { run: 'study', arg: 30 }, { sound: 'word' }, { score: 8, id: 'word.iska' }, { say: 'You put your hand on the stone, and read it.\n\nYou do not learn the word so much as find it already in your mouth. It is ISKA: stillness. Said, it holds whatever is near you, for as long as you hold still yourself.' }, { note: 'Tip: ISKA is on the buttons now. It can be typed, too.' }],
    },
    { on: ['read menhir', 'read rune', 'pet menhir', 'pet rune'], if: [{ near: 'stone' }], do: [{ say: 'The rune glows faintly now. It has given you what it had.' }] },
    { on: ['read menhir', 'read rune', 'pet menhir', 'pet rune'], do: [{ say: 'You are not close enough.' }] },
    // Out here a fire lights. And then there is what the word does to it.
    { on: ['light hearth', 'light heather', 'light', 'use flint', 'use flint heather', 'light camp'], if: [{ flag: 'tower.fire' }], do: [{ say: 'It is burning. You hold your hands over it. You had forgotten that a fire gives something back.' }] },
    {
      on: ['light hearth', 'light heather', 'light', 'use flint', 'use flint heather', 'light camp'], if: [{ has: 'flint' }],
      do: [{ set: 'tower.fire' }, { heal: 10 }, { sound: 'take' }, { say: 'You strike a spark into a handful of dead heather, and it catches as if it had been waiting all its life to. You hold your hands over it.' }],
    },
    {
      on: 'cast flame', aim: { at: 'light the dead heather', use: 'fire', nouns: ['hearth', 'camp'] }, if: [{ not: { flag: 'tower.fire' } }],
      do: [{ set: 'tower.fire' }, { heal: 10 }, { say: 'You say the spell into a handful of dead heather, and it catches as if it had been waiting all its life to. You hold your hands over it.' }],
    },
    { on: ['light hearth', 'light heather', 'light camp'], do: [{ say: 'You have nothing to strike a light with. But somebody has: there is a fire in the lee of the tower wall, burning as fires are supposed to.' }] },
    {
      on: 'iska', if: [{ flag: 'tower.fire' }],
      do: [{ set: 'tower.still' }, STOPPED, { say: 'ISKA.\n\nThe falling snow stops. It does not land: each flake stops where it is, and hangs in the air like seed in a jar. You put out a hand, and the flakes do not move aside for it. They are as fixed as nails.' }, { set: 'tower.fire', to: false }, { say: 'Your fire lies down flat and goes out without smoking, and the warmth goes out of your fingers as if somebody had drawn it out on a thread.' }, FALLING, { say: 'Then the snow begins to fall again.\n\nYou try to say the word again, and it will not come. Your tongue is slow and thick with it. You will have to wait.' }],
    },
    {
      on: 'iska',
      do: [{ set: 'tower.still' }, STOPPED, { say: 'ISKA.\n\nThe falling snow stops. It does not land: each flake stops where it is, and hangs in the air like seed in a jar. You put out a hand, and the flakes do not move aside for it. They are as fixed as nails. Over by the tower wall the campfire lies down flat on its sticks, and the warmth goes out of your fingers as if somebody had drawn it out on a thread.' }, FALLING, { say: 'Then the snow begins to fall again, and the campfire picks itself up.\n\nYou try to say the word again, and it will not come. Your tongue is slow and thick with it. You will have to wait.' }],
    },
    { on: ['warm', 'warm *'], do: [{ say: 'You hold your hands to the fire. It is the first time since you came over the pass that you have been warm on one side.' }] },
    { on: ['enter tower', 'enter door', 'climb tower', 'open door'], do: [{ say: 'The stair fell in a hundred years ago. There is nothing inside but snow, bird bones and a great deal of sky.' }] },
    { on: 'orun', if: [{ not: { flag: 'tower.cache' } }], do: [{ set: 'tower.cache' }, { show: 'cache' }, { score: 6, id: 'cache' }, { say: 'ORUN. The word goes out of you like breath on glass, and the world shows its seams. By the path, half in the snow, a chest stands where nothing stood.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The turf in front of the stone gives up who wore the hollow in it: two children, side by side, day after day, all of one winter, with their faces to the rune.' }] },
    { on: ['open chest', 'take chest', 'look chest'], if: [{ flag: 'tower.cache' }, { not: { flag: 'tower.looted' } }, { near: 'cache' }], do: [{ set: 'tower.looted' }, { gold: 40 }, { give: 'potion', n: 2 }, { sound: 'take' }, { say: "Inside: forty silver, two red draughts, and a note. \"If you can read this you can see what is hidden, so you don't need my advice. Take the money.\"" }] },
    { on: ['open chest', 'take chest'], if: [{ flag: 'tower.looted' }], do: [{ say: 'Empty now, apart from the note.' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

/** What the three have to say about the sack, by a cold fire or by one that has been lit for them. */
const sackSaid = (lit: boolean): string => `${lit ? '"Say it, then," says the big man, to the fire.' : '"Say it from there," says the big man. He has not got up, and you are not sure he can.'}\n\nHe has seen you looking at the sack on the lid of the chest.\n\n"The farmer's." He nods at it. "Tied the way he tied it. We've not had a grain of it." ${lit ? 'The woman with the bow has put it down across her knees, and listens.' : 'Behind him the woman with the bow has not lowered it, and the youngest has not let go of the knife.'} "It's seed. You don't eat seed. You put it in the ground, and if you're lucky you get a year out of it."\n\n${lit ? 'He puts a stick on the fire, and looks to see that it takes.' : 'He looks at the fire, which is not burning, and has not been.'} "There's land going begging south of the wall, they say, where it's not so cold yet. We'll sow it there, when the snow lets us, and pay him back out of the first harvest, if there is one, and if he's anywhere we can find him. Tell him that."\n\n"And tell him we're sorry Sigrun laughed," says the youngest. "She laughs when she's frightened."\n\n"I wasn't frightened," says the woman with the bow.`;

export const camp: RoomDef = {
  id: 'camp',
  mark: 'camp',
  name: 'The Bandit Camp',
  look: 'Two hide tents and a dead fire in a hollow among the pines, and three people keeping close round the fire as if it were lit. Sacks and barrels are piled by a chest, most of them stamped with other people\'s marks. The path climbs north to the pinewood and runs east to the ford.',
  lookWhen: [
    { if: [{ flag: 'camp.fire' }, { not: { flag: 'thieves.farm' } }, { quiet: false }], look: 'Two hide tents and a fire in a hollow among the pines, burning, with three people as close round it as they can get without being in it. Sacks and barrels are piled by a chest, most of them stamped with other people\'s marks. The path climbs north to the pinewood and runs east to the ford.' },
    { if: [{ flag: 'hearth.lit' }, { not: { flag: 'camp.fire' } }, { not: { flag: 'thieves.farm' } }, { quiet: false }], look: 'Two hide tents and a dead fire in a hollow among the pines, and three people keeping close round the fire as if it were lit. The sticks in it have been laid and relaid until they are half charcoal; whatever they struck sparks with is gone, and they have stopped trying. Sacks and barrels are piled by a chest, most of them stamped with other people\'s marks. The path climbs north to the pinewood and runs east to the ford.' },
    { if: [{ flag: 'thieves.farm' }, { flag: 'camp.fire' }], look: 'Two hide tents, left standing, and a fire in a hollow among the pines, burning low, with nobody round it. Whoever camped here has gone, and left what was not theirs, and banked the fire before they went. The path climbs north to the pinewood and runs east to the ford.' },
    { if: [{ flag: 'thieves.farm' }], look: 'Two hide tents, left standing, and a dead fire in a hollow among the pines. Whoever camped here has gone, and left what was not theirs. The path climbs north to the pinewood and runs east to the ford.' },
    { if: [{ quiet: true }, { flag: 'camp.fire' }], look: 'Two hide tents and a fire in a hollow among the pines, still burning, with nobody left to sit at it. Sacks and barrels are piled by a chest, most of them stamped with other people\'s marks. The path climbs north to the pinewood and runs east to the ford.' },
    { if: [{ quiet: true }], look: 'Two hide tents and a dead fire in a hollow among the pines. Sacks and barrels are piled by a chest, most of them stamped with other people\'s marks. The path climbs north to the pinewood and runs east to the ford.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 60, walkTop: 92,
    layers: [
      { t: 'sky', horizon: 60 },
      { t: 'mountains', base: 64, height: 40, seed: 91, far: true },
      { t: 'treeline', y: 68, seed: 92, shade: 0.34, hmin: 8, hvar: 10, spacing: 6 },
      { t: 'snow', from: 66 },
      { t: 'treeline', y: 78, seed: 93, shade: 0.2, hmin: 12, hvar: 14, spacing: 8 },
      { t: 'path', w: 10, pts: [[326, 140], [240, 142], [170, 134]] },
      { t: 'path', w: 10, pts: [[170, 134], [150, 110], [144, 90]] },
      { t: 'tufts', count: 24, seed: 94 },
    ],
    props: [
      { t: 'pine', x: 20, y: 100, h: 76, seed: 95 },
      { t: 'pine', x: 196, y: 98, h: 62, seed: 96 },
      { t: 'pine', x: 240, y: 102, h: 80, seed: 97 },
      { t: 'pine', x: 296, y: 100, h: 68, seed: 98 },
      { t: 'tent', x: 70, y: 124, w: 50 },
      { t: 'tent', x: 126, y: 116, w: 40 },
      { t: 'barrel', x: 40, y: 146 },
      { t: 'barrel', x: 30, y: 152 },
      { t: 'fence', x: 180, y: 160, x1: 250, y1: 162 },
      { t: 'pine', x: 8, y: 186, h: 100, seed: 99 },
      { t: 'pine', x: 310, y: 186, h: 94, seed: 100 },
    ],
    when: [
      // Inside the valley, where nothing burns while the hearths are out; and nobody has lit it
      // since, unless the Thane does, for the three by it.
      { if: [{ not: { flag: 'camp.fire' } }], props: [{ t: 'campfire', x: 104, y: 144, v: 'cold' }] },
      { if: [{ flag: 'camp.fire' }], props: [{ t: 'campfire', x: 104, y: 144, v: 'kettle' }] },
    ],
  },
  // Three of them, keeping to their cold fire, until they go up to Gorm's.
  spawns: [
    { id: 'bandit1', kind: 'eyvind', x: 96, y: 150, post: 46, if: [{ not: { flag: 'thieves.farm' } }] },
    { id: 'bandit2', kind: 'oda', x: 130, y: 140, post: 46, if: [{ not: { flag: 'thieves.farm' } }] },
    { id: 'bandit3', kind: 'sigrun', x: 56, y: 140, post: 46, if: [{ not: { flag: 'thieves.farm' } }] },
  ],
  things: [
    { id: 'chest', nouns: ['chest'], x: 56, y: 158, reach: 30, try: ['open chest'], tryWhen: [{ if: [{ flag: 'camp.looted' }], try: [] }], icon: 'chest', look: 'An iron-bound chest, lid down. Whatever the bandits thought worth locking up is in there.' },
    { id: 'tents', nouns: ['tent'], x: 80, y: 126, reach: 60, look: 'Hide tents, stinking of smoke and wet dog. Nobody has aired them since autumn.' },
    {
      id: 'fire', nouns: ['hearth', 'ash'], x: 104, y: 146, reach: 40, look: 'A ring of stones, and sticks charred black at the ends, lit over and over and never caught. Snow has filled the kettle over it.',
      lookWhen: [{ if: [{ flag: 'camp.fire' }], look: 'Their fire, burning, with the kettle over it beginning to tick. The sticks were laid and relaid so often they were half charcoal before you came.' }],
    },
    { id: 'barrels', nouns: ['barrel'], x: 36, y: 152, reach: 40, look: 'Barrels and sacks with other people\'s marks burned into them, every one of them empty. There is nothing left in this camp to eat. Somebody has been boiling bark: there are strips of it in the snow, chewed and spat out.' },
    {
      id: 'sack', nouns: ['grain'], x: 58, y: 150, reach: 40, icon: 'sack',
      look: 'On the lid of the chest, apart from everything else, sits a sack with a G in a ring burned into it. It is still tied at the neck, with a farmer\'s knot. Nobody has untied it.',
      lookWhen: [{ if: [{ quiet: true }], look: 'Gorm\'s sack, on the lid of the chest, with the G in a ring burned into it. It is still tied at the neck, with a farmer\'s knot, the way it was tied when it was taken.' }],
    },
    { id: 'trees', nouns: ['tree'], x: 240, y: 104, reach: 400, look: 'Thick pines all around. A good place not to be found.' },
    ...scenery('Trodden hard around the fire, and yellow behind the tents.', 'Pine-tops and a grey sky. Nobody would see a camp in this hollow until they were in it.'),
  ],
  rules: [
    firstVisit('camp'),
    // Asked to sit down, somebody may.
    { on: ['sit', 'sit *', 'warm', 'warm *', 'use hearth'], if: [{ flag: 'camp.fire' }, { quiet: false }, { not: { flag: 'camp.sat' } }], do: [{ goto: 'camp', x: 104, y: 160, dir: 'up', stay: true }, { set: 'camp.sat' }, { set: 'hero.pose', to: 'sit' }, { warm: 30 }, { say: 'You sit at their fire. Nobody tells you not to. The youngest moves up to make room, and the big man watches the kettle, and nobody says anything for a long time, and it is warm.' }] },
    { on: ['sit', 'sit *', 'warm', 'warm *', 'use hearth'], if: [{ flag: 'camp.fire' }, { quiet: false }], do: [{ goto: 'camp', x: 104, y: 160, dir: 'up', stay: true }, { set: 'hero.pose', to: 'sit' }, { warm: 30 }, { say: 'You take your place at the fire again. It has got to be your place, somehow. The youngest pushes the kettle round so that the spout is your way.' }] },
    { on: ['sit', 'sit hearth', 'sit bandit', 'sit camp', 'use hearth'], if: [{ quiet: false }], do: [{ say: '"Not at our fire," says the big man. "There\'s no fire. Sit somewhere else."' }] },
    // A fire for the three by the cold one: it will not take in the valley until the hearths are lit.
    { on: ['light hearth', 'light', 'use flint hearth', 'use flint', 'give flint bandit', 'give flint reaver', 'give flint man', 'warm bandit'], if: [{ flag: 'thieves.farm' }, { flag: 'camp.fire' }], do: [{ say: 'It is burning already. There is nobody left here to sit by it.' }] },
    { on: ['light hearth', 'light', 'use flint hearth', 'use flint', 'give flint bandit', 'give flint reaver', 'give flint man', 'warm bandit', 'warm'], if: [{ flag: 'thieves.farm' }, { has: 'flint' }], do: [{ say: 'You could light it. There is nobody left here to sit by it.' }] },
    { on: ['light hearth', 'light', 'use flint hearth', 'use flint', 'give flint bandit', 'give flint reaver', 'give flint man', 'warm bandit', 'warm'], if: [{ flag: 'camp.fire' }], do: [{ say: 'It is burning. The three of them are not about to let it go out.' }] },
    {
      on: ['light hearth', 'light', 'use flint hearth', 'use flint', 'give flint bandit', 'give flint reaver', 'give flint man', 'warm bandit', 'warm'], if: [{ has: 'flint' }, { flag: 'hearth.lit' }, { quiet: false }],
      do: [
        { set: 'camp.fire' },
        // Which is how they come to know it.
        { set: 'word.t.eyvind|lit' }, { set: 'word.t.sigrun|lit' }, { set: 'word.t.oda|lit' },
        { say: 'You go down on one knee at their dead fire, with the arrow on you the whole time, and strike Halla\'s steel. It catches, and stands up, and stays.\n\nNobody says anything. The youngest puts her hands out to it first. Then the woman with the bow lets the string down a little, and holds one hand out to the flames, and keeps the other on the bow.\n\n"They burn again in the valley, then," says the big man. "We heard a hammer, two nights back, and thought we\'d dreamed it." He looks at you over the fire. "It doesn\'t change what we owe the farmer. But I\'ll sit by it."' },
      ],
    },
    {
      on: 'cast flame', aim: { at: 'light their fire', use: 'fire', nouns: ['hearth', 'camp', 'ash'] }, if: [{ flag: 'hearth.lit' }, { quiet: false }, { not: { flag: 'camp.fire' } }, { not: { flag: 'thieves.farm' } }],
      do: [
        { set: 'camp.fire' },
        // Which is how they come to know it.
        { set: 'word.t.eyvind|lit' }, { set: 'word.t.sigrun|lit' }, { set: 'word.t.oda|lit' },
        { say: 'You go down on one knee at their dead fire, with the arrow on you the whole time, and say the spell into it, very quietly. It catches, and stands up, and stays.\n\nNobody says anything. The youngest puts her hands out to it first. Then the woman with the bow lets the string down a little, and holds one hand out to the flames, and keeps the other on the bow.\n\n"They burn again in the valley, then," says the big man. "We heard a hammer, two nights back, and thought we\'d dreamed it." He looks at you over the fire. "It doesn\'t change what we owe the farmer. But I\'ll sit by it."' },
      ],
    },
    { on: ['light hearth', 'light', 'use flint hearth', 'use flint', 'give flint bandit', 'give flint reaver', 'give flint man', 'warm bandit', 'warm'], if: [{ has: 'flint' }, { quiet: false }], do: [{ flare: 'hearth' }, { say: 'You strike a spark into their laid fire. It catches, and lies down flat, and goes out, the way every fire in the valley does.\n\n"Every night," says the big man, not unkindly. "Every night the same."' }] },
    // What the three will say from where they sit, once they have said why they are here.
    { on: ['ask bandit key', 'ask reaver key', 'ask man key', 'ask person key', 'ask key'], if: [{ quiet: false }, { flag: 'thieves.heard' }], do: [{ say: '"It\'s to our door, at home." The big man closes his hand over it. "There\'s a door. That\'s about all there is, now."' }] },
    { on: ['ask bandit eldmark', 'ask reaver eldmark', 'ask person eldmark', 'ask eldmark'], if: [{ quiet: false }, { flag: 'thieves.heard' }], do: [{ say: '"Past Eldmark, and smaller," says the big man. "You\'ll not have heard of it. Nobody will, now."' }] },
    { on: ['ask bandit village', 'ask reaver village', 'ask person village', 'ask village'], if: [{ quiet: false }, { flag: 'thieves.heard' }], do: [{ say: '"We watched it from up on the pass a week before we came down," says the big man. "One chimney smoking, out of eleven. We thought there was nobody left down there to mind." He does not look at you when he says it.' }] },
    // Silver is the obvious offer, and it is the wrong one: what they want is not for sale.
    { on: ['give work bandit', 'give work reaver', 'give work person', 'give work man', 'give work', 'buy grain', 'buy grain bandit', 'buy bandit'], if: [{ quiet: false }, { not: { flag: 'stores.offer' } }], do: [{ say: 'The big man looks at the silver, and does not take it.\n\n"And buy what with it? There\'s nobody selling seed this side of spring, and nobody selling ground at all." He looks at the sack by the chest. "It\'s ground we want. Silver won\'t grow."' }] },
    { on: ['ask bandit gorm', 'ask reaver gorm', 'ask person gorm', 'ask gorm'], if: [{ quiet: false }, { flag: 'thieves.heard' }], do: [{ say: '"The farmer came out to us in his shirt, with a fire-iron," says the big man. "I\'d have done the same in his place." The woman with the bow looks at the snow.' }] },
    { on: ['ask bandit name', 'ask reaver name', 'ask person name', 'ask name'], if: [{ quiet: false }, { flag: 'thieves.heard' }], do: [{ say: '"Eyvind," says the big man, after a while, as if the name were something he had to fetch from a long way off. "That\'s Sigrun, with the bow. The young one\'s Oda."' }] },
    { on: ['ask bandit hearth', 'ask reaver hearth', 'ask person hearth', 'ask hearth', 'ask person hearth village', 'ask bandit hearth village', 'ask hearth village'], if: [{ quiet: false }, { flag: 'hearth.lit' }, { not: { flag: 'camp.fire' } }], do: [{ say: 'You tell them the fires in Hollowmere burn again.\n\n"We heard a hammer," says the big man, "two nights back. We thought we\'d dreamed it." He looks at the dead sticks in front of him, and then at your belt, where the flint is.' }] },
    { on: ['ask bandit hearth', 'ask reaver hearth', 'ask person hearth', 'ask hearth', 'ask man hearth', 'ask girl hearth', 'ask sigga hearth'], if: [{ quiet: false }, { flag: 'camp.fire' }], do: [{ say: '"It\'s warm," says the youngest, as if somebody might argue with her. The big man says nothing. He has not taken his hands from it since it caught.' }] },
    { on: ['ask bandit hearth', 'ask reaver hearth', 'ask person hearth', 'ask hearth', 'ask person hearth village', 'ask bandit hearth village', 'ask hearth village'], if: [{ quiet: false }, { not: { flag: 'hearth.lit' } }], do: [{ say: '"It won\'t take," says the big man. "We\'ve tried it every night. It lies down, like a dog that\'s been told to."' }] },
    // Somebody who stops to talk is told what the sack is for; and, once Gorm has an answer, given it to carry.
    { on: ['talk bandit', 'talk', 'talk person', 'ask bandit', 'ask bandit *', 'talk man', 'give bandit', 'ask bandit grain', 'talk camper', 'talk reaver', 'ask reaver', 'ask reaver *', 'talk sigga', 'talk girl', 'ask person', 'ask person *'], if: [{ quiet: false }, { flag: 'stores.offer' }], do: [{ run: 'thievesGo' }, { score: 5, id: 'stores.peace' }] },
    ...[true, false].map((lit): Rule => ({
      on: ['talk bandit', 'talk', 'talk person', 'ask bandit', 'ask bandit *', 'talk man', 'ask bandit grain', 'talk camper', 'talk reaver', 'ask reaver', 'ask reaver *', 'talk sigga', 'talk girl', 'ask person', 'ask person *'], if: [{ quiet: false }, { not: { flag: 'thieves.heard' } }, lit ? { flag: 'camp.fire' } : { not: { flag: 'camp.fire' } }],
      do: [
        { set: 'thieves.heard' },
        { set: 'stores.news', to: ' They have not opened the sack. It is seed, the big man says, and you do not eat seed: they mean to sow it south of the wall, and pay Gorm out of the first harvest, if there is one.' },
        { say: sackSaid(lit) },
      ],
    })),
    { on: ['talk bandit', 'talk', 'talk person', 'ask bandit', 'ask bandit *', 'talk man', 'ask bandit grain', 'talk camper', 'talk reaver', 'ask reaver', 'ask reaver *', 'talk sigga', 'talk girl', 'ask person', 'ask person *'], if: [{ quiet: false }], do: [{ say: '"You\'ve had our answer," says the big man. "Take it to him, or don\'t. It comes to the same for him, this spring."' }] },
    { on: ['open chest', 'take chest', 'take grain', 'look chest'], if: [{ flag: 'camp.looted' }], do: [{ say: 'The chest is empty. You were thorough.' }] },
    // What the three leave behind them is other people's, and nobody is left to argue.
    { on: ['open chest', 'take chest'], if: [{ quiet: true }, { near: 'chest' }, { flag: 'thieves.farm' }], do: [{ set: 'camp.looted' }, { gold: 20 }, { give: 'potion' }, { sound: 'take' }, { score: 6, id: 'camp.chest' }, { say: 'You lift the lid. Twenty silver, and a red draught somebody was saving. None of it was theirs, and they have left all of it.' }] },
    { on: ['open chest', 'take chest', 'take grain'], if: [{ quiet: true }, { near: 'chest' }], do: [{ set: 'camp.looted' }, { hide: 'sack' }, { give: 'grain' }, { gold: 20 }, { give: 'potion' }, { sound: 'take' }, { score: 6, id: 'camp.chest' }, { set: 'stores.news', to: ' You have the sack. Gorm will want it.' }, { say: 'You take Gorm\'s sack off the lid and kick the lid up. Twenty silver, and a red draught somebody was saving. All yours now, or at least nobody is left to argue.' }] },
    { on: ['open chest', 'take chest', 'take grain'], if: [{ quiet: true }], do: [{ say: 'You are not close enough.' }] },
    { on: ['open chest', 'take chest', 'take grain'], do: [{ say: 'Its owners are still very much here, and they have noticed you looking.' }] },
    { on: 'orun', if: [{ quiet: true }, { flag: 'thieves.farm' }], do: [{ say: 'ORUN. Under the flap of the nearer tent the ground has been dug and filled in again. Whatever was buried there has been taken up.' }] },
    { on: 'orun', if: [{ quiet: true }, { not: { flag: 'orun.camp' } }], do: [{ set: 'orun.camp' }, { gold: 12 }, { sound: 'take' }, { say: 'ORUN. Under the flap of the nearer tent the ground has been dug and stamped flat again. One of the three was keeping something from the other two: twelve silver in a sock, buried a hand deep. You take it, sock and all.' }] },
    { on: 'orun', if: [{ quiet: false }], do: [{ say: 'ORUN. Under the flap of the nearer tent, the ground has been dug and stamped flat again. Whatever is there will keep. The three by the fire have not taken their eyes off you.' }] },
    { on: 'orun', do: [{ say: 'ORUN. Under the flap of the nearer tent there is a hole a hand deep, about the size of a sock. Nobody has been back to it but you.' }] },
    { on: ['enter tent', 'sleep tent', 'look tent'], do: [{ say: 'You put your head in. Three bedrolls, laid close together for the warmth, and a smell you will be some time forgetting.' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

export const ridge: RoomDef = {
  id: 'ridge',
  mark: 'stone',
  name: 'The West Ridge',
  look: 'A bare ridge above the trees, scoured by wind. A standing stone crowns it, leaning into the weather, with one rune cut into its face. The pinewood lies below to the south; to the east the ridge runs toward a great mound.',
  scene: {
    kind: 'outdoor', horizon: 78, walkTop: 98,
    layers: [
      { t: 'sky', horizon: 78 },
      { t: 'mountains', base: 82, height: 76, seed: 101, far: true },
      { t: 'mountains', base: 86, height: 50, seed: 102 },
      { t: 'snow', from: 84 },
      { t: 'path', w: 9, pts: [[150, 172], [156, 150], [152, 132]] },
      { t: 'path', w: 9, pts: [[156, 150], [240, 140], [326, 136]] },
      { t: 'tufts', count: 14, seed: 103 },
    ],
    props: [
      { t: 'boulder', x: 60, y: 120, r: 12, seed: 104 },
      { t: 'boulder', x: 84, y: 128, r: 7, seed: 105 },
      { t: 'boulder', x: 250, y: 112, r: 10, seed: 106 },
      { t: 'boulder', x: 290, y: 158, r: 9, seed: 107 },
      { t: 'pine', x: 20, y: 184, h: 70, seed: 108 },
      { t: 'pine', x: 300, y: 104, h: 40, seed: 109 },
    ],
    when: [
      { if: [{ not: { knows: 'word:veth' } }], props: [{ t: 'stone', x: 152, y: 126, h: 58, v: 'a', seed: 2 }] },
      { if: [{ knows: 'word:veth' }], props: [{ t: 'stone', x: 152, y: 126, h: 58, v: 'a', seed: 2, lit: 1 }] },
    ],
  },
  // A wolf keeps a kill up here, off the path, and warns anybody who comes too near it.
  spawns: [
    {
      id: 'wolf3', kind: 'wolf', x: 236, y: 116, respawn: 19200, post: 32,
      warn: 'Up among the boulders a wolf lifts its head from a kill, and lowers it again at you, lips back. It is keeping what it has. Stay on the path, and it will let you.',
      keeps: ['Up among the boulders, off the path, a wolf stands over a kill and watches you.', 'Up among the boulders, off the path, %s stand over a kill and watch you.'],
    },
  ],
  things: [
    { id: 'stone', nouns: ['menhir', 'rune'], x: 152, y: 128, reach: 36, try: ['read rune'], look: 'Twice your height, and so weathered that its edges have gone round. One rune is cut into the face. The wind seems to go around it.' },
    { id: 'rocks', nouns: ['boulder'], x: 60, y: 122, reach: 60, look: 'Scoured grey rock, swept bare on the windward side.' },
    { id: 'trees', nouns: ['tree'], x: 160, y: 160, reach: 400, look: 'The pinewood is below you now, a dark sea with snow on it.' },
    ...scenery('The wind has packed it hard as a floor.', 'From up here you can see the whole valley: the village, the river, the dark mound to the east. It looks small enough to save.'),
  ],
  rules: [
    firstVisit('ridge'),
    { on: ['read menhir', 'read rune', 'pet menhir', 'pet rune', 'look rune'], if: [{ near: 'stone' }, { not: { knows: 'word:veth' } }], do: [{ teach: 'word:veth' }, { set: 'veth.where', to: '' }, { set: 'goal.veth', to: false }, { run: 'study', arg: 30 }, { sound: 'word' }, { score: 10, id: 'word.veth' }, { say: 'You lay your palm on the rune. The stone hums, the wind drops, and a word is standing in your mind as if it had always been there: VETH. Open. Away. Make room.' }, { note: 'Tip: VETH is on the buttons now. It can be typed, too.' }] },
    { on: ['read menhir', 'read rune', 'pet menhir', 'pet rune'], if: [{ near: 'stone' }], do: [{ say: 'The rune glows faintly now. It has given you what it had.' }] },
    { on: ['read menhir', 'read rune', 'pet menhir', 'pet rune'], do: [{ say: 'You are not close enough.' }] },
    { on: 'orun', if: [{ not: { flag: 'orun.ridge' } }], do: [{ set: 'orun.ridge' }, { gold: 5 }, { run: 'study', arg: 20 }, { sound: 'take' }, { say: 'ORUN. At the foot of the standing stone the packed snow turns clear, and under it lie the things people have left here, one layer under another: beads, a bone comb, coins worn smooth as river pebbles. You take five of the coins. You leave the comb.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The stone has been seen through already, and seems to resent it.' }] },
    { on: ['push menhir', 'climb menhir', 'pull menhir'], do: [{ say: 'It has stood here a very long time. It is not going to start taking suggestions now.' }] },
    { on: ['jump', 'jump mountain'], do: [{ die: 'You take a running jump off the windward side to see how far down it goes. The answer is: far enough. The crows are grateful.' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

/** The woman with the ring came home by the coal, and Hollowmere has carried her up here. */
const CAME: Cond[] = [{ flag: 'coal.given' }, THAW];
/** Or the boy was carried home alone, and has been given the place that was kept swept. */
const LAID: Cond[] = [{ flag: 'boy.laid' }];
const boyLaid = <T extends { if: Cond[] }>(came: T): T => ({ ...came, if: LAID });

export const barrow: RoomDef = {
  id: 'barrow',
  mark: 'barrow',
  music: 'barrow',
  name: 'The Barrow',
  shut: { n: "The barrow's mound stands in the way, and nobody walks over the heads of the dead." },
  look: 'A great mound fills the north, too regular to be a hill: the barrow, where Hollowmere puts its dead. A great stone stands across its door. The snow in front of it has been trodden by one pair of boots, going up and coming back. The village lies south. To the west the ground climbs to a bare ridge with a standing stone on the top of it.',
  lookWhen: [
    { if: CAME, look: 'A great mound fills the north: the barrow, where Hollowmere puts its dead. The great stone across its door has been moved, and set back, not long ago, and the snow in front of it has been trodden into slush by a great many feet. The village lies south. To the west the ground climbs to a bare ridge with a standing stone on the top of it.' },
    { if: LAID, look: 'A great mound fills the north: the barrow, where Hollowmere puts its dead. The great stone across its door has been moved, and set back, not long ago, and the snow in front of it has been trodden into slush by a great many feet. The village lies south. To the west the ground climbs to a bare ridge with a standing stone on the top of it.' },
    { if: [RUNS], look: 'A great mound fills the north: the barrow, where Hollowmere puts its dead. A great stone stands across its door. The snow in front of it has gone to slush, with one pair of boot-prints in it, going up and coming back. The village lies south. To the west the ground climbs to a bare ridge with a standing stone on the top of it.' },
    { if: [{ flag: 'bier.buried' }], look: 'A great mound fills the north, too regular to be a hill: the barrow, where Hollowmere puts its dead. A great stone stands across its door. Beside the left-hand door-stone is a new cairn, and the snow round it has been trodden by a great many feet. The village lies south. To the west the ground climbs to a bare ridge with a standing stone on the top of it.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 66, walkTop: 118,
    layers: [...backdrop(66, 111, false), { t: 'path', w: 10, pts: [[166, 172], [160, 140], [160, 120]] }, { t: 'tufts', count: 8, seed: 112 }],
    props: [
      { t: 'mound', x: 160, y: 116, w: 250, h: 78 },
      { t: 'stone', x: 96, y: 136, h: 30, v: 'c', seed: 7 },
      { t: 'stone', x: 226, y: 138, h: 34, v: 'b', seed: 8 },
      { t: 'boulder', x: 40, y: 152, r: 8, seed: 113 },
      { t: 'boulder', x: 280, y: 156, r: 10, seed: 114 },
    ],
    when: [
      { if: [...CAME, RUNS], props: [{ t: 'melt', x: 160, y: 140, w: 70, h: 30, seed: 4 }] },
      { if: [...LAID, RUNS], props: [{ t: 'melt', x: 160, y: 140, w: 70, h: 30, seed: 4 }] },
      // Ragna Toft, under the stone of her own people, outside the door.
      { if: [{ flag: 'bier.buried' }], props: [{ t: 'cairn', x: 70, y: 152, seed: 31, v: 'grave' }] },
      { if: [{ flag: 'bier.gone' }, { flag: 'bier.buried' }], props: [{ t: 'doorkey', x: 76, y: 153 }] },
      ...ragnaBarrow.when,
    ],
  },
  npcs: ragnaBarrow.npcs,
  things: [
    {
      id: 'door', nouns: ['door', 'rune'], x: 160, y: 120, reach: 34, try: ['push the door'], look: 'A single slab between two uprights, under a lintel as long as a boat, with one rune cut deep in it, like a name, and the frost in the cut shining. All Hollowmere has to lean on it together to move it. They come up and do that spring and autumn, and when there is somebody to carry in.',
      lookWhen: [{ if: CAME, look: 'The great stone has been moved, and set back, not long ago: the frost is broken all round its edge, and there are the marks of rollers in the slush.' }].flatMap((v) => [v, boyLaid(v)]),
    },
    { id: 'mound', nouns: ['barrow'], x: 160, y: 120, reach: 400, look: 'A barrow: a hill somebody built, to put people in. Forty generations of Hollowmere are under it, the Elder says, and room kept for the rest.' },
    { id: 'ridgestone', nouns: ['menhir'], x: 20, y: 100, reach: 400, look: 'Off to the west, above the pines, a bare ridge, and on the top of it a single standing stone, leaning into the weather. The path to it goes west from here.' },
    {
      id: 'prints', nouns: ['tracks'], x: 162, y: 140, reach: 60, look: "One pair of boots, narrow, with a long stride for their size: up to the door and back again, not very long ago. Beside them, all the way, the snow is scuffed, as if something light had been carried bristles-down.",
      lookWhen: [{ if: CAME, look: 'A great many feet, large and small, all of Hollowmere\'s, going up together and coming back in ones and twos. And the ruts of a sledge.' }].flatMap((v) => [v, boyLaid(v)]),
    },
    {
      id: 'stones', nouns: ['menhir', 'cairn', 'ragna', 'key'], x: 90, y: 140, reach: 60, tryWhen: [{ if: [{ flag: 'bier.buried' }], try: ['look at the cairn'] }], look: 'Two smaller stones flank the path like door-wardens, each with a rune cut in it. They are not words you could learn. They have the look of names.',
      lookWhen: [
        { if: [{ flag: 'bier.gone' }, { flag: 'bier.buried' }], look: 'Two smaller stones flank the path like door-wardens, each with a rune cut in it, like names. At the foot of the left-hand one is a new cairn of field stones, long enough for somebody lying down, outside the door. An iron door-key hangs on a thong from the top stone.' },
        { if: [{ flag: 'bier.buried' }], look: 'Two smaller stones flank the path like door-wardens, each with a rune cut in it, like names. At the foot of the left-hand one is a new cairn of field stones, long enough for somebody lying down, outside the door.' },
      ],
    },
    ...scenery('Clean snow, on a place where nobody comes without a reason.', 'Even the sky seems to keep its distance from this place.'),
  ],
  rules: [
    { on: ['read rune', 'read door', 'pet rune', 'pet door', 'read menhir', 'pet menhir'], do: [{ say: 'You trace it with a finger. It is cold enough to hurt, and it gives you nothing: it is not a word of power, or not one meant for the living. Whoever cut it was speaking to whoever lies behind the door.' }] },
    firstVisit('barrow'),
    {
      on: 'orun', if: [...CAME, { not: { flag: 'barrow.looked' } }],
      do: [{ set: 'barrow.looked' }, { sound: 'quest' }, { score: 5, id: 'barrow.looked' }, { say: 'You stand at the door and say ORUN.\n\nThe place that was kept swept is not empty any more. A woman lies in it with a brass ring on her hand, and a small boy in the crook of her arm, and over both of them a child\'s blanket you have seen before, on a pallet by the Elder\'s hearth. They look like people who have come in from a long way off, and lain down, and are not going anywhere in the morning.' }],
    },
    { on: 'orun', if: CAME, do: [{ say: 'ORUN. They are as they were: the woman with the ring, the boy in the crook of her arm, the blanket. The floor has been swept round them.' }] },
    { on: 'orun', if: LAID, do: [{ say: 'ORUN. The great stone goes thin as horn, and the dark behind it gives up its shapes: Hollowmere\'s dead, row on row of them, laid with their feet to the door. In the place that was kept swept lies a small boy, with a child\'s blanket over him that you have seen before, on a pallet by the Elder\'s hearth. There is room beside him, swept clean.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The great stone goes thin as horn, and the dark behind it gives up its shapes: Hollowmere\'s dead, row on row of them, laid with their feet to the door. And one place among them, swept clean, with nobody in it.' }] },
    { on: 'veth', if: [{ near: 'door', d: 200 }], do: [{ run: 'mound', arg: 'veth' }] },
    { on: 'veth', do: [{ say: 'The word goes out across the snow and is lost.' }] },
    { on: ['take key', 'take cairn', 'open cairn'], if: [{ flag: 'bier.buried' }], do: [{ say: 'It was left for her. You leave it.' }] },
    { on: ['knock door', 'knock barrow'], do: [{ say: 'You knock on the slab, and stand and listen. It is thick, and nobody comes.' }] },
    { on: ['open door', 'push door', 'pull door', 'open barrow', 'push barrow', 'enter barrow', 'enter door'], do: [{ run: 'mound', arg: 'push' }] },
    { on: ['follow tracks', 'look tracks'], if: [{ near: 'prints', d: 80 }, { not: RUNS }], do: [{ say: 'Up to the door, and back. Whoever it was stood a while in front of the stone, with the heels together. And then, by the scuffing, swept the step.' }] },
    { on: ['dig', 'dig *'], if: [{ flag: 'winter.broken' }], do: [{ say: 'The ground would take a spade by now. Nobody has asked for one here: there is a barrow, and room in it.' }] },
    { on: ['dig', 'dig *'], do: [{ say: 'The ground here is hard as iron, a spade\'s depth and a spear\'s depth and deeper. That is why Hollowmere has a barrow. Nobody further out has one, and nobody further out stays buried.' }] },
  ],
};

// ---------------------------------------------------------------------------------------------

export const tarn: RoomDef = {
  id: 'tarn',
  mark: 'mere',
  music: 'valley',
  name: 'The Frozen Tarn',
  look: "A mountain lake, frozen grey-green from shore to shore. A hermit's hut stands on the far bank, shut, with no smoke at its roof. Out in the middle of the ice something small glints. The barrow lies west, the farm south.",
  lookWhen: [
    { if: [LIT, { quest: 'errand', max: 1 }], look: "A mountain lake, frozen grey-green from shore to shore. A hermit's hut stands on the far bank with smoke at its roof; and its owner is not in it. He is on his knees on the shore, in the snow, looking out at the ice, where something small glints. The barrow lies west, the farm south." },
    { if: [LIT], look: "A mountain lake, frozen grey-green from shore to shore. A hermit's hut stands on the far bank with smoke at its roof. There is the print of two knees in the snow at the edge of the ice, and nobody in it. The barrow lies west, the farm south." },
  ],
  scene: {
    kind: 'outdoor', horizon: 66, walkTop: 90,
    layers: [...backdrop(66, 121), { t: 'ice', x: 124, y: 136, rx: 96, ry: 22 }, { t: 'path', w: 9, pts: [[260, 172], [262, 140], [256, 114]] }, { t: 'tufts', count: 16, seed: 122 }],
    props: [
      { t: 'hall', x: 222, y: 108, w: 76, v: 'cold' },
      { t: 'woodpile', x: 190, y: 109 },
      { t: 'pine', x: 30, y: 100, h: 66, seed: 123 },
      { t: 'pine', x: 70, y: 96, h: 50, seed: 124 },
      { t: 'pine', x: 150, y: 98, h: 58, seed: 125 },
      { t: 'boulder', x: 296, y: 150, r: 9, seed: 126 },
      { t: 'pine', x: 312, y: 186, h: 92, seed: 127 },
    ],
    when: [{ if: [LIT], props: [{ t: 'hall', x: 222, y: 108, w: 76, v: 'smoke' }] }],
  },
  doors: [{ x0: 254, y0: 109, x1: 270, y1: 111, to: 'hut', x: 262, y: 112, dir: 'down' }],
  // Every morning for forty years, until he has back what he was looking at.
  npcs: [{ char: 'fenn', x: 196, y: 146, dir: 'left', pose: 'kneel', if: [LIT, { quest: 'errand', max: 1 }, { not: FEAST }] }],
  zones: [{ id: 'thin', x0: 84, y0: 128, x1: 164, y1: 144 }],
  things: [
    // The amulet's reach stays inside the thin ice: from the very edge of it, it is still a hand too far.
    { id: 'ice', nouns: ['tarn'], x: 124, y: 136, reach: 400, look: 'Grey-green ice, clouded at the edges and almost clear in the middle, where it is thinnest. You can see dark water moving under it.' },
    { id: 'amulet', nouns: ['amulet'], x: 124, y: 137, reach: 14, icon: 'amulet', take: 'amulet', takeSay: 'You kneel on the hardened ice and chip the amulet free with numb fingers. The stone in it is warm, which makes no sense at all.', look: 'Something on a chain, frozen into the surface out in the middle. It catches the light like an eye.' },
    { id: 'hut', nouns: ['hut', 'door', 'smoke'], x: 262, y: 114, reach: 400, look: "A hermit's hut, low and sound, with a tidy woodpile, and no smoke. Whoever lives here has gone where everybody has gone.", lookWhen: [{ if: [LIT], look: "A hermit's hut, low and sound, with a tidy woodpile and steady smoke." }] },
    { id: 'woodpile', nouns: ['woodpile'], x: 206, y: 112, reach: 34, look: 'Birch and pine, stacked to the eaves. Somebody here is not worried about winter.' },
    { id: 'trees', nouns: ['tree'], x: 70, y: 100, reach: 400, look: 'Pines along the far shore, reflected in nothing.' },
    ...scenery('Blown thin over the ice, so the lake shows through like a bruise.', 'Peaks all round, leaning over the tarn as if looking at their reflections.'),
  ],
  rules: [
    firstVisit('tarn'),
    { zone: 'thin', if: [{ not: { flag: 'tarn.frozen' } }, { not: OPEN }], do: [{ die: 'The ice says one word, which is CRACK, and you are through it. The water is so cold it feels like being struck. The hole freezes over again by evening, tidy as a healed wound.' }] },
    // Summer and autumn: no ice, and water gone down until it can be waded.
    { zone: 'thin', if: [OPEN, { not: { flag: 'tarn.waded' } }], do: [{ set: 'tarn.waded' }, { say: 'It comes to your waist and no further. The bottom is small round stones, and every one of them is colder than the last.' }] },
    { on: ['swim', 'swim tarn', 'enter tarn'], if: [OPEN], do: [{ goto: 'tarn', x: 124, y: 146, dir: 'up', stay: true }, { say: 'You wade out until it is at your belt, and stop there a while to let your legs get used to the idea. They do not.' }] },
    { on: ['drink tarn', 'drink'], if: [OPEN], do: [{ say: 'You drink out of your hands. It tastes of stones, and it makes your teeth ache.' }] },
    { on: 'iska', if: [OPEN], do: [{ say: 'ISKA. A skin of ice runs out from the shore, thinks about the sun, and goes back to being water.' }] },
    { on: ['cast frost', 'cast tarn', 'freeze', 'freeze tarn'], if: [OPEN], do: [{ say: 'There is too much of it, and it is the wrong time of year. The cold goes in and is lost.' }] },
    { on: ['skate', 'skate tarn'], if: [OPEN], do: [{ say: 'It is water. You would want to come back in the winter.' }] },
    { on: ['fish', 'fish tarn'], if: [OPEN], do: [{ say: 'You stand and watch for one. Small things jump, further out, and nothing that would feed anybody.' }] },
    { on: 'orun', if: [OPEN], do: [{ say: 'ORUN. The water clears to the bottom. Out past the middle, where it goes down into the dark, there is a shape that might be a drift of weed, and might be a woman\'s shawl. You let the word go.' }] },
    // The walk out to it stops at the thin ice: say why, not just that it is too far.
    { on: 'take amulet', if: [{ not: { flag: 'tarn.frozen' } }, { not: OPEN }], do: [{ say: 'It is out in the middle, where the ice is clear as glass and nearly as thin. You can see the water moving under it.' }] },
    { on: 'iska', if: [{ flag: 'tarn.frozen' }], do: [{ say: 'The tarn is already frozen as hard as it can freeze. It creaks at you reproachfully.' }] },
    { on: 'iska', do: [{ set: 'tarn.frozen' }, { score: 5, id: 'tarn.frozen' }, { say: 'ISKA. The word leaves your mouth as frost. Out on the tarn the ice groans, whitens, and thickens from shore to shore with a sound like a slow door closing. It would bear a horse now.' }] },
    { on: ['cast frost', 'cast tarn'], aim: { at: 'thicken the ice', use: 'water', nouns: ['tarn', 'ground'] }, if: [{ knows: 'frost' }, { not: { flag: 'tarn.frozen' } }], do: [{ set: 'tarn.frozen' }, { score: 5, id: 'tarn.frozen' }, { say: 'You pour cold into cold. The ice groans, whitens, and thickens from shore to shore. It would bear a horse now.' }] },
    { on: ['take woodpile', 'take log'], if: [LIT], do: [{ say: '"I counted those," says Fenn, from wherever he is. You leave the pile alone.' }] },
    { on: ['take woodpile', 'take log'], do: [{ say: 'Birch, and frozen into one piece. It is somebody else\'s winter, stacked. You leave it.' }] },
    ...fennRules,
    { on: 'orun', do: [{ say: 'ORUN. The ice clears like a window being wiped. Far down, where the water is black, there is a shape that might be a drift of weed, and might be a woman\'s shawl. Near the shore, pressed into the ice itself, is the print of a man\'s two knees, worn there by forty winters of kneeling in the same place. You let the word go.' }] },
    { on: ['freeze', 'freeze tarn'], if: [{ flag: 'tarn.frozen' }], do: [{ say: 'It is frozen as hard as it will go.' }] },
    { on: ['freeze', 'freeze tarn'], if: [{ knows: 'word:iska' }], do: [{ say: 'You know a word for that. Say it.' }] },
    { on: ['freeze', 'freeze tarn'], do: [{ say: 'With what? You would need a word for winter itself, or a spell of frost.' }] },
    { on: ['skate', 'skate tarn', 'attack tarn', 'fish', 'fish tarn', 'jump tarn'], if: [{ flag: 'tarn.frozen' }], do: [{ say: 'The ice is like stone now. It does not so much as creak.' }] },
    { on: ['skate', 'skate tarn', 'attack tarn', 'jump tarn'], do: [{ die: 'You take a run at it. The ice bears you for three glorious heartbeats, out to where it is clear as glass, and then it does not bear you at all.' }] },
    { on: ['fish', 'fish tarn'], do: [{ say: 'You would have to cut a hole first, and the only part thin enough to cut is the part that would not hold you.' }] },
    { on: ['swim', 'swim tarn', 'drink tarn', 'dig tarn'], do: [{ say: 'It is ice, all the way to the edges. Getting into the water would take real effort, or one careless step out in the middle.' }] },
  ],
};

