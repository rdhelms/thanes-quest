import type { ColdDef, Cond, ItemDef, Rule } from '../../engine/types';

const DAY = 9600;

// The cold, out in the country. The whole winter is about fires that will not take and a cold that
// will not let go; out past the valley a fire still takes, and the cold gets in. It falls faster at
// night, in the wind (which blows harder the further out), and where nothing breaks it; trees and
// rocks break it, and what is worn keeps some of it off. A roof, the valley, a fire, the warm stone
// under the Giant's Table put it back. It costs what can be seen and mended, never a life, and it
// does not bite at all when the fights are gentle.

export const cold: ColdDef = {
  // Where the thaw has got to, it is over; above the snow line there is still a little of it.
  off: [{ thaw: 1 }],
  // Past the gate the story is being told, and the cold is in the telling of it.
  spare: [{ at: ['northgate', 'oldroad', 'windend', 'hanging', 'hollow'] }],
  rate: 0.032,
  shelter: { pines: 0.7, deadwood: 0.85, crags: 0.85, ruin: 0.8, camp: 0.95, steading: 0.9, shrine: 1, open: 1.15, mere: 1.25, pass: 1.1 },
  warmAt: ['dolmen'],
  home: 0.06,
  roof: 0.1,
  fire: 0.45,
  stages: [60, 25, 8],
  wood: { pine: 0.6, deadtree: 1, greatoak: 2, bole: 1.5 },
  most: 6,
  fuel: 'firewood',
  axe: 'hatchet',
  standing: 2,
  takes: 100,
  falls: DAY,
  fireNouns: ['hearth'],
  burns: 1600,
  flame: [{ run: 'kindle', arg: 'flame' }],
  words: {
    first: [
      'The cold has got in at your collar and your cuffs, and out here it only gets in further. A fire would see it off; or a roof, or the valley.',
      'You are cold through. Your legs have gone stiff, so you cannot step out as you did, and a blow would land the weaker. Make a fire, if there is wood about.',
      'You cannot feel your hands, or your feet, and every step comes slower. The cold will not kill you by itself. It will only leave you nothing to fight with. A fire, now.',
    ],
    chilled: ['The cold is in your fingers again.', 'Your breath has started to freeze on your collar.', 'The wind is finding the gaps in your clothes, one at a time.', 'Your feet have stopped telling you about the snow.'],
    cold: ['You are shaking, and cannot stop.', 'The cold is in your legs again. You cannot step out.', 'Your teeth have started knocking together. It is hard to think about anything else.'],
    numb: ['You cannot feel your hands.', 'Numb to the knees. Every step comes slower than the last.', 'Your fingers will not close properly on anything.'],
    up: ['You have stopped shaking.', 'The feeling comes back into your hands, and it hurts the way it does.', 'Your legs are your own again.'],
    warmed: ['Warm through, or near enough.', 'The cold lets go of you.', 'Warm again. You had forgotten what it was like.'],
    camp: 'Your fire: a ring of stones on ground kicked clear of snow, sticks laid crosswise, and a flame standing up out of them that does not lie down. Out here a fire still takes.',
    ashes: 'A ring of stones round grey ash, with the snow coming back over it. You made this fire. You were here.',
    gather: 'You knock the snow off a few dead boughs, break them to length and tie them up. It takes a quarter of an hour, and makes an armful.',
    gatherCut: 'You find a tree that died on its feet, take the limbs off it with the hatchet, and tie them up: an armful.',
    gatherTwo: 'You go round under the trees with the hatchet, and cut what is dead and sound into lengths. It takes a quarter of an hour, and makes two armfuls.',
    gatherLast: 'That is the last of the dead wood here.',
    gatherNone: 'There is no more dead wood under the trees here, and what is standing is green. The wind will bring down more in a day or two.',
    gatherBusy: 'Not with that about.',
    gatherPile: 'You knock the ice off the top of the pile and work an armful of split logs loose. You tie it up to carry.',
    deadfall: [
      [
        'Dead wood at the foot of the trees',
        'A snapped bough lies half buried',
        'Windfall: a top broken off in some old storm',
        'Under the nearest trunk, a litter of dead twigs and branches',
        'A dead limb hangs by its bark, ready to come down',
        'Fallen sticks poke up through the drift',
        'Grey dead wood, stripped of its bark by the weather',
        'A whole dead sapling, snapped off at the root',
      ],
      [
        'dry enough inside to burn',
        'and it would burn once the snow was knocked off it',
        'the sort Halla would send you out for',
        'enough for a fire, if you wanted one',
        'brittle with frost, and good for kindling',
        'light in the hand, and dry at the heart',
        'and nobody to say it is theirs',
        'that would catch if you gave it a spark',
      ],
    ],
  },
};

export const coldItems: Record<string, ItemDef> = {
  firewood: {
    id: 'firewood', weight: 3, name: 'armful of firewood', plural: 'armfuls of firewood', nouns: ['woodpile'], kind: 'misc', icon: 'firewood',
    look: 'Dead wood broken to length and tied up with a strap: one fire\'s worth, for somewhere there is none.',
    use: [{ cmd: 'light hearth' }],
  },
  muffler: {
    id: 'muffler', weight: 0, keep: 'Tova would know. Somehow, from the other end of the valley, she would know.', name: 'purple muffler', nouns: ['muffler'], kind: 'gear', slot: 'neck', warm: 20, wear: { scarf: 'purple' }, icon: 'muffler',
    look: "A muffler of purple wool, knitted by somebody of seven with more spirit than method. It has more edges than it should, and a hole in the middle that goes over your head, and Marta's muffler in every stitch. It is warmer than it looks.",
    don: [{ say: 'You put your head through the hole and wind the rest round your neck, twice, and tuck the end in.' }],
  },
};

/** Anything a fire could be made with: Halla's flint, a lit torch, or the Flame spell. */
const SPARK: Cond = { any: [{ has: 'flint' }, { has: 'torch' }, { knows: 'flame' }] };
const OUT: Cond[] = [{ open: true }, { afield: true }];

/** Every way of saying "make a fire" out here. */
const KINDLE = [
  'light hearth', 'light camp', 'light', 'light woodpile', 'light hearth woodpile', 'light woodpile hearth', 'light hearth flint', 'light woodpile flint',
  'use flint', 'use flint hearth', 'use flint woodpile', 'use woodpile', 'use woodpile hearth', 'give woodpile hearth', 'use torch hearth', 'light hearth torch', 'camp', 'camp *',
];

export const coldRules: Rule[] = [
  // Making a fire, and sitting by one.
  { on: KINDLE, if: OUT, do: [{ run: 'kindle' }] },
  { on: ['camp', 'camp *'], if: [{ not: { afield: true } }], do: [{ say: 'Not in the valley. There is a roof over a bed somewhere here, and none of them a long walk off. Fires in the open are for past the wall.' }] },
  { on: ['chop tree', 'chop woodpile', 'chop'], if: [...OUT, { near: 'deadfall', d: 400 }], do: [{ cmd: 'break a branch' }] },
  { on: ['look hearth'], if: [{ fire: true }, { not: { near: 'campfire', d: 80 } }], do: [{ say: 'A fire, and the snow round it gone to slush. It is warm here.' }] },
  { on: ['douse hearth', 'douse', 'attack hearth', 'use snow hearth', 'drop snow hearth'], if: [{ near: 'campfire', d: 60 }], do: [{ run: 'douseFire' }] },
  { on: ['douse hearth', 'douse'], do: [{ say: 'There is no fire of yours here to put out, and nobody would thank you for putting out theirs.' }] },
  // Waiting for an hour, or for the sky, is waiting until it comes: with the fire kept in, if there is one.
  { on: ['wait|sit|watch|camp daybreak'], if: [...OUT, { fire: true }, { calm: true }, { night: true }], do: [{ run: 'sleepOut' }] },
  { on: ['wait|sit|watch|camp daybreak'], if: [{ calm: true }], do: [{ run: 'waitTill', arg: 'day' }] },
  { on: ['wait|sit|watch|camp|sleep nightfall'], if: [{ calm: true }, { night: true }], do: [{ say: 'It is dark already.' }] },
  { on: ['wait|sit|watch|camp|sleep nightfall'], if: [{ calm: true }], do: [{ run: 'waitTill', arg: 'night' }] },
  { on: ['wait|sit|watch|camp clearsky'], if: [{ calm: true }], do: [{ run: 'waitTill', arg: 'clear' }] },
  // With something to sleep in, no fire is wanted.
  { on: ['sleep', 'sleep *', 'camp', 'use quilt', 'wait|sit|watch|camp daybreak'], if: [...OUT, { has: 'quilt' }, { not: { fire: true } }, { calm: true }, { night: true }], do: [{ run: 'sleepOut', arg: 'quilt' }] },
  { on: ['sleep quilt', 'use quilt', 'enter quilt'], if: [{ has: 'quilt' }, { not: { night: true } }], do: [{ say: 'It is for the night. In the day you would only be a warm person lying down.' }] },
  // Resting: by a fire, out here, a night can be slept through, or an hour sat out.
  { on: ['sleep', 'sleep *', 'wait', 'wait *'], if: [...OUT, { fire: true }, { calm: true }, { night: true }], do: [{ run: 'sleepOut' }] },
  { on: ['sleep', 'sleep *', 'wait', 'wait *'], if: [...OUT, { fire: true }, { calm: true }], do: [{ run: 'sitOut' }] },
  { on: ['sit', 'sit *', 'warm', 'warm *'], if: [{ fire: true }], do: [{ set: 'hero.pose', to: 'sit' }, { say: 'You sit down by the fire with your hands out to it, and turn them, and the warmth gets into them.' }] },
  // Small things to be done about it with nothing to burn.
  { on: ['rub', 'rub *', 'blow self', 'blow self *', 'warm', 'warm *'], if: [{ cold: 1 }], do: [{ run: 'chafe', arg: 'rub' }] },
  { on: ['stamp', 'stamp *'], if: [{ cold: 1 }], do: [{ run: 'chafe', arg: 'stamp' }] },
  { on: ['huddle', 'huddle *'], if: [...OUT, { cold: 1 }], do: [{ set: 'hero.pose', to: 'sit' }, { run: 'chafe', arg: 'huddle' }] },
  { on: ['rub', 'rub *', 'stamp', 'stamp *', 'blow self', 'huddle', 'huddle *'], if: [{ thaw: 1 }], do: [{ say: 'Out of habit. It is not cold any more, not like that.' }] },
  { on: ['rub', 'rub *', 'stamp', 'stamp *', 'blow self'], do: [{ say: 'You rub your hands and stamp your feet. They were warm enough already, but it is a hard habit to break this winter.' }] },
  { on: ['huddle', 'huddle *'], if: OUT, do: [{ set: 'hero.pose', to: 'sit' }, { say: 'You hunker down in the lee of whatever is nearest, with your back to the wind. The cold gets in more slowly, as long as you stay put.' }] },
  { on: ['huddle', 'huddle *'], do: [{ say: 'There is no wind in here to get out of.' }] },
  // Steel on flint is lighting a fire, however it is said.
  { on: ['attack flint'], do: [{ cmd: 'light fire' }] },
  { on: ['howcold', 'howcold *', 'look self'], do: [{ run: 'feelCold' }] },
];

/** What anybody asked about keeping warm says, in their own way. */
export const warmthTopics: Record<string, string | { if?: Cond[]; say: string }[]> = {
  halla: [
    { if: [{ not: { flag: 'hearth.lit' } }], say: `"Feed it a stick at a time and don't go to sleep." Halla does not take her eyes off the fire. "That's all there is to it. Nine days now."` },
    { say: `"Out there? Make your fire small and sit close to it. A big fire's for showing off, and it wants feeding all night." She ladles. "And eat something hot before you go. That's not advice, that's two silver."` },
  ],
  brekka: `"Wet's cold, and sweat's wet. So don't run, don't sit in the snow, and don't stop where the wind can find you: in among the trees it can't, and it hasn't the sense to look." She taps your chest with the knife. "And make your fire before you need it. When you need it, your hands won't."`,
  ivar: `"I walked through a night once, because I thought I could. It cost me two toes, and I never missed them as much as I minded being wrong." He flexes the bare hand. "A fire costs you an hour. Pay the hour."`,
  runa: `"The black stuff puts back what the cold takes out, and it stays put back half a day." Runa holds up three fingers. "Three frostcaps, and I'll brew you a bottle. Not two."`,
  toke: `"Back to a fire and face to a rock. Nothing comes at you out of a fire: not a wolf, not a bear. They give it room." He looks at his hand. "I'd a dog that slept across my feet. That's the other way."`,
  odd: `"Mail's cold. Iron drinks the heat out of you and doesn't give it back." Odd taps the shirt on its peg. "Fur over it. Iron doesn't care what's on top of it, and you will."`,
  marta: [
    { if: [{ flag: 'hearth.lit' }], say: `"Keep moving, keep out of the wind, and don't say that word out there unless you must. It takes the warmth with it, and it takes yours first." Marta folds her hands. "I'd know."` },
    { say: `"I have been cold for nine days," says Marta, without looking up. "Ask me something I don't know."` },
  ],
  fenn: `"Cold? You're a fool to be out in it, and a bigger one to say ISKA while you are. The word has to put the warmth somewhere, and it starts with whoever said it." Fenn sniffs. "The sun's name is the other way about, for a moment. Neither of them is a coat."`,
  gorm: `"Stand in among the ewes. That's what they're for, in a winter." Gorm considers. "That, and the cheese."`,
  sigga: [
    { if: [{ flag: 'hearth.lit' }], say: `"Bread, hot. That's my answer to everything, and it's never been wrong yet, only short of flour."` },
    { say: `"Ask me when there's an oven lit," says Sigga, and goes on shaping dough that will only freeze on the board.` },
  ],
  tova: `"Marta says put your hands in your armpits," says Tova. "I tried it. It works, but you can't do anything else."`,
  eyvind: `"You don't keep warm," says Eyvind. "Not out there. You get used to not being." He holds his hands to a fire that is not there. "I stood a winter in a gap in the wall. You get very used to it."`,
};

/** Who has a row for it in their talk menu: those who live out in it. */
export const warmthAsked = ['brekka', 'ivar', 'runa', 'halla'];
