// Who lives under the towers past the first wall, and how they fight: a kind of beast for each of the
// four far countries, and one of each kind that is a good deal bigger than the rest. They are drawn
// in engine/deepbeasts.ts; their rooms are in deepfar.ts; what the big ones keep is in spoils.ts.

import type { Content, EnemyDef, TemperDef } from '../../engine/types';

const hide = { hair: 'brown', hairStyle: 'short', tunic: 'brown', legs: 'brown', boots: 'brown' } as const;
const TOLD = 'A guard is no use against that. Step out of its way.';

export const farEnemies: Record<string, EnemyDef> = {
  borer: {
    id: 'borer', name: 'borer', nouns: ['borer'], ai: 'melee', temper: 'borer', fearless: true, hp: 27, dmg: 7, speed: 1, run: 1.7, reach: 26,
    spec: { body: 'borer', size: 1, skin: 'earth', ...hide },
    look: 'A beetle, as long as you are, with a pair of horns on it for going through trees. There are mushrooms growing on its back, and they are lit.',
    under: ['A beetle as long as you are is eating the wall. It has mushrooms on its back, and they are lit.', '%s, each as long as you are, are eating the wall. They have mushrooms on their backs, and the mushrooms are lit.'],
    notice: 'The chewing stops. Lights turn round in the dark.',
    strikes: 'The horns close on you, and you are briefly a tree.',
    dead: 'A borer, on its back. The lights on it are going out one at a time.',
    kills: 'They have no use for you. The mushrooms have.',
    death: [{ chance: 0.3, do: [{ give: 'glowcap', n: 2, took: 'You pick the glowcaps off its back.' }] }],
  },
  greatborer: {
    id: 'greatborer', firm: true, fearless: true, name: 'the Old Borer', nouns: ['greatborer', 'borer'], ai: 'melee', temper: 'greatborer', alone: true, reach: 46, girth: 16, hp: 92, dmg: 8.5, speed: 0.9, run: 1.8,
    spec: { body: 'borer', size: 2.6, skin: 'earth', ...hide },
    look: 'It is the size of a hay-cart, and has a small wood of its own growing on it. Every tunnel down here is as wide as it is, because it made them. The great roots are the only thing it has not got through yet.',
    notice: 'The hill of leaves at the end of the room gets up on six legs.',
    fell: '', strikes: 'The horns pick you up, and put you down somewhere else.',
    kills: 'The Old Borer goes back to its wall. It had only stopped for a moment.',
    phases: [{ at: 0.5, do: [{ sound: 'growl' }, { note: 'It drums on the floor with its horns, and something in the wall drums back.' }, { spawn: 'borer', x: 92, y: 124 }] }],
    death: [{ say: 'The Old Borer goes over on its back like a boat, and the lights on it go out, the little ones first.\n\nIt had been lying on something.' }, { run: 'keepings', arg: 'greatborer' }],
  },
  clawback: {
    id: 'clawback', name: 'clawback', nouns: ['clawback'], ai: 'melee', temper: 'clawback', fearless: true, hp: 30, dmg: 7, speed: 0.85, run: 1.3, reach: 28,
    spec: { body: 'clawback', size: 1, skin: 'water', ...hide },
    look: 'A crayfish, if a crayfish could look you in the eye standing up. It carries its claws in front of it like somebody bringing in two armfuls of firewood.',
    under: ['A crayfish as tall as you are is standing in the shells, opening mussels, one after another, with great patience.', '%s, crayfish as tall as you are, are standing in the shells, opening mussels, one after another, with great patience.'],
    notice: 'A mussel is put down, half open. The claws come up.',
    strikes: 'The claw shuts. Some of you was in it.',
    dead: 'A clawback, legs in the air. There is a smell of soup about it that you try not to think of.',
    kills: 'It turns you over, twice, looking for where you open.',
    death: [{ chance: 0.35, do: [{ gold: 9 }, { note: 'It had taken some silver for a mussel.' }] }],
  },
  greatclaw: {
    id: 'greatclaw', firm: true, fearless: true, name: 'the Millclaw', nouns: ['greatclaw', 'clawback'], ai: 'melee', temper: 'greatclaw', alone: true, reach: 48, girth: 16, hp: 98, dmg: 8.5, speed: 0.7, run: 1.1,
    spec: { body: 'clawback', size: 2.7, skin: 'water', ...hide },
    look: 'Each of its claws is the size of a millstone, and as heavy, and it shuts them in front of it like a pair of doors. There are pine poles about the floor that it has cut through, to see if it could.',
    notice: 'What you took for the far wall unfolds, and lifts two claws the size of millstones.',
    fell: '', strikes: 'The claw comes down on you like a mill starting.',
    kills: 'The Millclaw puts you with the mussels.',
    phases: [{ at: 0.5, do: [{ sound: 'block' }, { note: 'It clacks its claws together, twice. Somebody comes up out of the drain to see.' }, { spawn: 'clawback', x: 92, y: 124 }] }],
    death: [{ say: 'The Millclaw folds up, joint by joint, and the claws come down last, and the floor shakes.\n\nThere are things among the shells behind it that did not grow there.' }, { run: 'keepings', arg: 'greatclaw' }],
  },
  stairowl: {
    id: 'stairowl', name: 'stair owl', nouns: ['stairowl'], ai: 'wolf', temper: 'stairowl', hp: 23, dmg: 7, speed: 1.5, run: 2.3, reach: 28,
    spec: { body: 'owl', size: 1, skin: 'white', ...hide },
    look: 'A white owl that comes up to your shoulder. It is looking at you with the whole of its face. You have not heard it make any noise at all.',
    under: ['A white owl that would come up to your shoulder is standing against the wall with its back to you. Its head is not.', '%s that would come up to your shoulder are standing along the wall with their backs to you. Their heads are not.'],
    notice: 'White wings open. There is no sound to go with it.',
    strikes: 'Talons. You did not hear them.',
    dead: 'A white owl, very light for the size of it.',
    kills: 'They are quite quick about it, and they do not waste anything but the boots.',
    death: [{ chance: 0.4, do: [{ give: 'feather', took: 'You pick up a white feather as long as your arm.' }] }],
  },
  hush: {
    id: 'hush', firm: true, name: 'the Hush', nouns: ['hush', 'stairowl'], ai: 'wolf', temper: 'hush', alone: true, reach: 46, girth: 13, hp: 86, dmg: 9, speed: 1.3, run: 2.2,
    spec: { body: 'owl', size: 2.6, skin: 'white', ...hide },
    look: 'An owl as tall as a door, and as white as a sheet on a line. Where it is, there is no sound. You can see the wind moving the snow about its feet, and you cannot hear that either.',
    notice: 'The wind stops. No: it is still blowing. You have only stopped hearing it.',
    fell: '', strikes: 'It has you by the shoulder before you know it has moved.',
    kills: 'Nobody heard a thing.',
    phases: [{ at: 0.5, do: [{ run: 'snuff', arg: 'It beats its wings once, and your torch goes out.' }, { note: 'It turns its head right round, once. Another white face looks in at the top of the stair.' }, { spawn: 'stairowl', x: 92, y: 124 }] }],
    death: [{ say: 'The Hush folds down on to the floor like washing, and every sound in the place comes back at once: the wind, and the snow ticking on the rock, and you, breathing.\n\nThere is something on the ledge it kept.' }, { run: 'keepings', arg: 'hush' }],
  },
  clinker: {
    id: 'clinker', name: 'clinker', nouns: ['clinker'], ai: 'melee', hot: true, temper: 'clinker', fearless: true, hp: 33, dmg: 7.5, speed: 0.8, run: 1.2, reach: 28,
    spec: { body: 'clinker', size: 1, skin: 'rock', ...hide },
    look: 'What is raked out of a forge and thrown away, if it had got up and come back in. It has a light on inside, and it is not in a good temper.',
    under: ['A heap of slag in the shape of a man is standing at the hot end of the room, warming its back.', '%s, heaps of slag in the shape of men, are standing at the hot end of the room, warming their backs.'],
    notice: 'The slag heap turns round. There is a red line where a mouth would go.',
    strikes: 'It hits you with an arm that has not finished cooling.',
    dead: 'A heap of slag, going grey.',
    kills: 'They bank you up with ash, so that you will keep in.',
    death: [{ chance: 0.35, do: [{ give: 'ore', took: 'There is good iron in among the slag of it. You take a lump.' }] }],
  },
  greatclinker: {
    id: 'greatclinker', firm: true, fearless: true, name: 'the Walking Forge', nouns: ['greatclinker', 'clinker'], ai: 'melee', hot: true, temper: 'greatclinker', alone: true, reach: 48, girth: 16, hp: 104, dmg: 9, speed: 0.65, run: 1,
    spec: { body: 'clinker', size: 2.7, skin: 'rock', ...hide },
    look: 'It was a forge. It has a grate in its chest with the fire still in, and a chimney over one shoulder, and it has kept the anvil, on the end of its arm. Somebody left it lit, and it got tired of waiting.',
    notice: 'The hearth at the end of the room pulls its feet up out of the floor.',
    fell: '', strikes: 'The anvil. The whole of the anvil.',
    kills: 'You are drawn out, and turned, and drawn out again; but it was never any good with anything but iron.',
    phases: [{ at: 0.5, do: [{ sound: 'cast.flame' }, { note: 'The bars across its chest go white, and drop out. Something it was cooking gets up.' }, { spawn: 'clinker', x: 92, y: 124 }] }],
    death: [{ say: 'The fire in its chest goes from white to yellow, and from yellow to red, and it sits down against the wall it came out of, and is a forge.\n\nThere is work lying finished in the bottom of the hearth.' }, { run: 'keepings', arg: 'greatclinker' }, { run: 'forgeFell' }],
  },
};

export const farTempers: Record<string, TemperDef> = {
  borer: {
    breaks: 'never', again: 0.2,
    moves: [
      { id: 'borernip', sign: ['%a opens its horns, and reaches.', '%a clicks, twice, and snips at you.'], answer: 'guard', wind: 12, dmg: 1, open: 12, odds: 3, miss: 'The horns shut on nothing.' },
      { id: 'borerrush', sign: ['%a puts its horns down to the floor.', '%a scrapes with its back legs, and leans.'], answer: 'aside', wind: 15, dmg: 1.4, breaks: true, through: true, open: 34, odds: 2, dash: 90, from: 36, to: 84, miss: '%a goes by, and into whatever is behind you.', taught: 'It cannot turn once it is going. Step aside, or give it a root to hit.' },
    ],
  },
  greatborer: {
    breaks: 'never', again: 0.25,
    moves: [
      { id: 'greatnip', sign: ['%a swings its horns round at you.', '%a opens its horns as wide as a gate.'], answer: 'guard', wind: 13, dmg: 1, open: 14, odds: 3, miss: 'The gate shuts, and you are not in it.' },
      { id: 'greattoss', toss: true, sign: ['%a gets its horns down under you.'], answer: 'aside', wind: 17, dmg: 1.3, breaks: true, through: true, open: 32, odds: 2, miss: 'The horns come up with a good deal of floor on them.', taught: TOLD },
      { id: 'greatrush', sign: ['%a drums on the ground, and lowers its head.', '%a backs up, and every light on it brightens.'], answer: 'aside', wind: 18, dmg: 1.6, breaks: true, through: true, open: 44, odds: 3, dash: 150, from: 56, to: 130, miss: '%a goes by like a cart with nobody on it.', taught: 'Get one of the great roots between you. It has never got through those.' },
    ],
  },
  clawback: {
    breaks: 'never', again: 0.3,
    moves: [
      { id: 'clawsnap', sign: ['%a snaps at you with the near claw.', '%a reaches, as if for a mussel.'], answer: 'guard', wind: 11, dmg: 1, open: 12, odds: 3, pose: 0, miss: 'The claw shuts a hand from your face.' },
      { id: 'clawslam', sign: ['%a lifts a claw over its head.'], answer: 'aside', wind: 17, dmg: 1.4, breaks: true, through: true, open: 34, odds: 2, pose: 1, miss: 'The claw goes into the floor and sticks.', taught: TOLD },
    ],
  },
  greatclaw: {
    breaks: 'never', again: 0.3,
    moves: [
      { id: 'millsnap', sign: ['%a puts out a claw, open.', '%a snips at you, sideways.'], answer: 'guard', wind: 13, dmg: 1, open: 13, odds: 3, pose: 0, miss: 'The claw shuts, with a noise like a gate.' },
      { id: 'millslam', sign: ['%a lifts a claw to the roof. It takes some lifting.'], answer: 'aside', wind: 19, dmg: 1.6, breaks: true, through: true, open: 42, odds: 3, pose: 1, sound: 'fall', miss: 'The claw goes through the floor, and has to be got out again.', taught: TOLD },
      { id: 'millshut', sign: ['%a shuts its claws in front of it, like doors.', '%a goes in behind its claws, and waits.'], answer: 'stand', wind: 24, dmg: 0, bluff: true, turns: 'It rings on the shell, and a claw comes round the side.', open: 38, odds: 3, from: 1, to: 80, pose: 2, miss: 'You wait. One door opens a crack, and an eye comes out on a stalk.', taught: 'There is no getting in while the claws are shut. Wait. It will look.' },
    ],
  },
  stairowl: {
    nerve: 3, breaks: 'runs', again: 0.3,
    moves: [
      { id: 'owlstrike', sign: ['%a comes at you feet first.', '%a leans, and one foot opens.'], answer: 'guard', wind: 10, dmg: 1, open: 10, odds: 3, pose: 0, miss: 'The talons shut on air.' },
      { id: 'owlstoop', sign: ['%a goes up, without a sound.', '%a stands tall, and its wings go back.'], answer: 'aside', wind: 14, dmg: 1.4, breaks: true, through: true, open: 32, odds: 2, dash: 84, from: 40, to: 78, pose: 0, miss: '%a comes down where you were.', taught: TOLD },
    ],
  },
  hush: {
    breaks: 'never', again: 0.3,
    moves: [
      { id: 'hushstrike', sign: ['%a lifts one foot, and opens it.', '%a is suddenly a good deal nearer.'], answer: 'guard', wind: 11, dmg: 1, open: 12, odds: 3, pose: 0, miss: 'The foot closes. You were nearly in it.' },
      { id: 'hushgust', sign: ['%a opens its wings, wall to wall.'], answer: 'aside', wind: 18, dmg: 0.9, breaks: true, through: true, chill: 20, open: 34, odds: 2, pose: 1, sound: 'swing', miss: 'The wind of it goes by, and takes the snow off the floor.', taught: TOLD },
      { id: 'hushstare', sign: ['%a turns its face to you, and does not move.', '%a tips its head over on one side, listening.'], answer: 'stand', wind: 22, dmg: 0, bluff: true, open: 36, odds: 2, from: 1, to: 110, miss: 'You do not breathe. The great face turns away.', taught: 'It hunts by what moves. When it stares, stand still.' },
      { id: 'hushstoop', sign: ['%a goes up into the dark. The dark comes down.', '%a crouches, and its shadow gets bigger.'], answer: 'aside', wind: 16, dmg: 1.5, breaks: true, through: true, open: 40, odds: 3, dash: 140, from: 50, to: 120, pose: 0, miss: 'It strikes the rock where you were, and has to shake out its feet.', taught: TOLD },
    ],
  },
  clinker: {
    breaks: 'never', again: 0.25,
    moves: [
      { id: 'clinkhit', sign: ['%a swings an arm, and bits come off it.', '%a throws a fist at you, still red.'], answer: 'guard', wind: 13, dmg: 1, open: 13, odds: 3, pose: 2, miss: 'The arm goes by. You feel it on your face.' },
      { id: 'clinkheave', sign: ['%a lifts both arms, and the light in it grows.'], answer: 'aside', wind: 18, dmg: 1.5, breaks: true, through: true, open: 36, odds: 2, pose: 0, miss: 'It breaks a piece off itself on the floor.', taught: TOLD },
    ],
  },
  greatclinker: {
    breaks: 'never', again: 0.25,
    moves: [
      { id: 'forgehit', sign: ['%a swings the anvil across, low.', '%a pushes at you with the flat of the anvil.'], answer: 'guard', wind: 15, dmg: 1, open: 15, odds: 3, pose: 2, miss: 'The anvil goes by, and the air after it.' },
      { id: 'forgeslam', sign: ['%a lifts the anvil over its chimney.'], answer: 'aside', wind: 20, dmg: 1.6, breaks: true, through: true, open: 44, odds: 3, pose: 0, sound: 'fall', miss: 'The anvil hits the floor, and the floor rings.', taught: TOLD },
      { id: 'forgeblast', sign: ['%a breathes in, and the fire in its chest roars.', '%a opens the draught. The bars go yellow.'], answer: 'aside', wind: 20, dmg: 1.4, breaks: true, through: true, open: 42, odds: 3, hold: 9, from: 1, to: 96, pose: 1, sound: 'cast.flame', hits: 'The furnace door opens on you.', miss: 'The fire goes out along the floor, and you were not on that part of it.', taught: 'When it breathes in, get to one side of it. The fire only goes straight.' },
    ],
  },
};

export const farFeats: NonNullable<Content['feats']> = [
  { id: 'greatborer', name: 'Dead Wood', points: 15, if: [{ flag: 'slain.greatborer', min: 1 }], did: 'You beat the Old Borer, that had eaten its way under a whole forest.', shout: "It was a beetle! It was as big as a barn! It had mushrooms ON it!" },
  { id: 'greatclaw', name: 'Mind Your Fingers', points: 15, if: [{ flag: 'slain.greatclaw', min: 1 }], did: 'You beat the Millclaw, at the bottom of a lake, without getting your hair wet.', shout: 'They had a fight with a lobster! It was bigger than our house!' },
  { id: 'hush', name: 'A Word in Its Ear', points: 15, if: [{ flag: 'slain.hush', min: 1 }], did: 'You beat the Hush, which nobody has ever heard coming.', shout: "They fought an owl as tall as a door and it didn't make ANY noise and I'm not sleeping by the window!" },
  { id: 'greatclinker', name: 'Struck While Hot', points: 15, if: [{ flag: 'slain.greatclinker', min: 1 }], did: 'You put out the Walking Forge.', shout: 'It was a forge and it WALKED! Odd won\'t let me tell him about it!' },
  { id: 'farspoils', name: 'The Rest of the Set', points: 40, count: { n: 12, under: 'farspoil.' }, did: 'You have every one of the twelve things that are kept under the far countries.', shout: "They've got a horn that stops the wind. They've got a hammer made out of a lobster. I've got a stone." },
];
