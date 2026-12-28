// What lives in each of the far countries and in no other (engine/natives.ts says where, and what is odd
// about each; nativeart.ts draws them): a troll in the Tall Woods, a pike under the ice of the Thousand
// Meres, an eagle on the Bare Fells and a cinderback in the Cinder Country. They are in place of some of
// the wolves, the bears and the dead, and each has to be fought in its own way.

import type { Content, EnemyDef, NativesDef, TemperDef } from '../../engine/types';

export const natives: NativesDef = {
  kinds: {
    troll: { land: 'tall', in: ['pines', 'open', 'deadwood', 'crags'], none: 0.1 },
    pike: { land: 'broken', in: ['mere'], none: 0.2 },
    eagle: { land: 'bare', in: ['open', 'crags'], none: 0.06 },
    cinderback: { land: 'black', in: ['open', 'crags', 'deadwood'], none: 0.06 },
  },
  odds: { beasts: 0.8, dead: 0.45 },
  fewer: 0.25,
  heaps: [
    { look: 'A heap of things that do not belong together: a kettle, a cartwheel, one good boot, a sword. The rock beside it has a nose.', had: 'You go through the heap. There are {n} silver in the kettle. The rock does not say anything.', left: 'What is left of the heap is mostly boots.' },
    { look: 'A heap: four doors, a churn, half a boat, and a lot of spoons. The rock beside it has its elbow on one of the doors.', had: 'You lift the doors off one at a time. Somebody\'s purse is nailed to the back of the third, with {n} silver in it.', left: 'What is left of the heap is doors, and spoons.' },
    { look: 'Sledge runners, stacked by size, and everything that was on the sledges in a heap beside them. The rock by the heap has moss in its ears.', had: 'You go through what was on the sledges. There are {n} silver in a mitten.', left: 'What is left is runners, and one mitten.' },
    { look: 'Helmets, a couple of dozen, set out in rows in the snow with a stone in each. The rock at the end of the rows has a very large nose.', had: 'You tip the stones out. Under one of them, for some reason, are {n} silver.', left: 'Helmets, not in rows any more.' },
    { look: 'A heap of bells: sheep bells, sledge bells, and one that must have come off a boat. There is moss on the rock beside it, and not on the bells.', had: 'You go through it with one hand and hold the clappers with the other. There are {n} silver in the boat\'s bell. The rock has not moved.', left: 'What is left of the heap rings if you breathe on it.' },
  ],
  words: {
    wakes: 'It is dark, and the rock stands up.',
    light: 'The light gets to the troll. It stops where it is, and goes grey from the feet up.',
    rock: 'It is a rock. It has a nose, but it is a rock.',
    robbed: 'Something has followed you, for its kettle.',
    under: 'It is under a foot of ice.',
    flung: 'The word goes through the ice, and the pike comes up with it.',
    ashore: 'It does not leave the ice, and you have.',
    aloft: 'It is a long way over your head.',
    falls: 'The eagle forgets, for a moment, how it is done, and comes down.',
    hot: 'Your blade skids off the crust, and comes away smoking.',
    fed: 'The fire goes into it. It looks pleased.',
    cooled: 'The cinderback hisses, and goes dark all over. Its crust begins to crack.',
    spent: 'It has let it all out, and goes dark. Its crust begins to crack.',
    relit: 'The cracks in the cinderback light up again.',
  },
};

const hide = { hair: 'ink', hairStyle: 'short', tunic: 'ink', legs: 'ink', boots: 'ink' } as const;
const got = (kind: string, give: string, took: string, n = 1): EnemyDef['death'] => [{ give, took, n }, { run: 'nativeFell', arg: kind }];

export const nativeEnemies: Record<string, EnemyDef> = {
  troll: {
    id: 'troll', name: 'troll', nouns: ['troll'], ai: 'melee', temper: 'troll', reach: 56, girth: 12, fearless: true, firm: true, alone: true, hp: 80, dmg: 9, speed: 0.75, run: 1.1,
    spec: { body: 'troll', size: 3, skin: 'earth', ...hide },
    look: 'It is taller than a house, and there are two small fir trees growing on it. It has pulled up a bigger one to hit you with. The nose comes some way in front of the rest.',
    notice: 'A troll. It turns its nose toward you, and the rest of it follows.',
    about: ['A troll is going about in the dark, turning things over.', '%s are going about in the dark, turning things over.'],
    strikes: 'The troll hits you with a tree.', fell: 'It goes grey, from the feet up, and stops. It is a rock now, and will stay one.', dead: 'A troll, turned to stone.',
    kills: 'The troll hits you with the tree, and then looks about for where you have gone.',
    death: got('troll', 'trollknuckle', 'You knock a knuckle off it, to keep.'),
  },
  trollrock: {
    id: 'trollrock', name: 'mossy rock', nouns: ['trollrock', 'boulder'], ai: 'prey', alone: true, hp: 99, dmg: 0, speed: 0,
    spec: { body: 'troll', size: 3, skin: 'earth', ...hide },
    look: 'A rock, mossy on top, with two little firs on it and snow in its lap. It has a very large nose.',
    kills: '',
    about: ['There is a mossy rock here, sitting with its arms round its knees.', 'There are mossy rocks here, sitting with their arms round their knees.'],
    lookWhen: [{ if: [{ any: [{ flag: 'troll.lit' }, { flag: 'beat.troll' }] }], look: 'It is not a rock. You have met one of these standing up. It will be a rock until it is dark, and not a moment longer.' }],
    also: [
      { look: 'A rock with a ledge on it, and under the ledge two holes, side by side. There is hair in the holes.', about: ['A tall rock is here, lying along a bank with its chin on its hands.', 'Tall rocks are here, lying along a bank with their chins on their hands.'] },
      { look: 'A rock, grey, and green on the north side, like any other. A bird has nested on it, and has been let. Some way down is a nose.', about: ['There is a rock here, taller than the snow round it, that has been warm enough to melt a ring for itself.', 'There are rocks here, taller than the snow round them, and each has melted a ring for itself.'] },
      { look: 'It is the size of a house and the shape of somebody thinking. The snow has not lain on the nose.', about: ['A great rock stands here on its own, leaning a little, like somebody thinking.', 'Great rocks stand here, leaning a little, like people thinking.'] },
    ],
  },
  pike: {
    id: 'pike', name: 'black pike', nouns: ['pike'], ai: 'melee', temper: 'pike', reach: 40, girth: 22, fearless: true, firm: true, alone: true, hp: 30, dmg: 7.5, speed: 1.7, run: 2.3,
    spec: { body: 'pike', size: 1.6, skin: 'pine', ...hide },
    look: 'A pike, as long as a boat, and most of it mouth. It can only be got at when it comes up.',
    notice: 'Something long goes by under the ice, under your feet, and comes back.',
    about: ['Something as long as a boat is going up and down under the ice.', '%s are going up and down under the ice.'],
    keeps: ['Something as long as a boat is going up and down under the ice. It does not come where there is ground.', '%s are going up and down under the ice.'],
    strikes: 'The pike has you by the leg, and the water is very cold.', fell: 'The pike stops.', dead: 'The black pike, out on the ice, with its mouth open.',
    kills: 'The pike takes you down through the hole with it. It is dark there, and there is a good deal of room.',
    death: got('pike', 'pikejaw', 'You have the jaw off it. It has two hundred teeth, and they all point inward.'),
  },
  eagle: {
    id: 'eagle', name: 'fell eagle', nouns: ['eagle'], ai: 'melee', temper: 'eagle', reach: 30, girth: 6, fearless: true, firm: true, alone: true, hp: 26, dmg: 6, speed: 1.4, run: 2,
    spec: { body: 'eagle', size: 2.6, skin: 'chestnut', ...hide },
    look: 'An eagle, four paces from tip to tip. When its shadow stops, it is coming down. A blade is no use until it does.',
    notice: 'A shadow goes over you, and turns, and comes back.',
    warn: 'The eagle opens its wings over its kill, and looks at you along its beak.',
    keeps: ['A great eagle is standing on a kill, tearing at it.', '%s are standing on a kill.'],
    about: ['There is an eagle overhead, a very big one, going round.', '%s are going round overhead.'],
    strikes: 'It has both feet in your shoulders.', fell: 'The eagle comes down for good.', dead: 'The fell eagle, dead. It takes up more ground than it looks as if it should.',
    kills: 'The eagle takes you up with it a long way, and lets go.',
    death: got('eagle', 'pinion', 'You take the two longest feathers. Each of them is as long as your arm.', 2),
  },
  cinderback: {
    id: 'cinderback', name: 'cinderback', nouns: ['cinderback'], hot: true, ai: 'melee', temper: 'cinderback', reach: 50, girth: 30, fearless: true, firm: true, alone: true, hp: 52, dmg: 11, speed: 0.95, run: 1.7,
    spec: { body: 'cinderback', size: 2.4, skin: 'stone', ...hide },
    look: 'A beast the size of a cart, with black slag for a hide and a fire burning under it. While it burns, a blade skids off. When it has spat its fire out, the crust goes dark, and cracks.',
    notice: 'A heap of cinders gets up and shakes itself. It is lit from inside.',
    warn: 'The cinderback puts its head down, and the cracks in its back go from red to yellow.',
    keeps: ['A cinderback is lying in the warm ash. There is a fire going, in under its hide.', '%s are lying in the warm ash.'],
    about: ['A cinderback is nosing through the ash.', '%s are nosing through the ash.'],
    strikes: 'The cinderback has you, and it is like leaning on a stove.', fell: 'The cinderback goes out.', dead: 'A cinderback, gone out. You could take it for a heap of slag, if you did not look at the end with the horns.',
    kills: 'The cinderback walks over you. There is not enough left to bury, and it is warm.',
    death: got('cinderback', 'cinderheart', 'There is one coal in it still alight. You roll it out in the snow, and it stays alight.'),
  },
};

export const nativeTempers: Record<string, TemperDef> = {
  troll: {
    breaks: 'never', again: 0.1,
    moves: [
      { id: 'trollsweep', sign: ['%a draws the tree back, past its own ear.'], answer: 'guard', wind: 17, dmg: 1, open: 16, odds: 2, pose: 1, sound: 'swing', miss: 'The tree goes by.' },
      { id: 'trollsmash', sign: ['%a lifts the tree over its head, in both hands.', '%a heaves the tree up, and leans back after it.'], answer: 'aside', wind: 22, dmg: 1.7, breaks: true, through: true, open: 50, odds: 4, sound: 'fall', miss: 'The tree comes down where you were, and sticks. The troll pulls at it.', taught: 'No guard will stop a tree. When it goes up over its head, be somewhere else.' },
    ],
  },
  pike: {
    breaks: 'never',
    moves: [
      { id: 'pikeburst', sign: ['The ice goes dark beside you, and begins to crack.', 'The long shape stops, just there, and gets bigger.'], answer: 'aside', wind: 17, dmg: 1.4, breaks: true, through: true, open: 58, odds: 1, chill: 14, sound: 'fall', miss: 'It comes up through the ice where you were, and is left lying out on top of it.', taught: 'When the ice goes dark, step away from there.' },
    ],
  },
  eagle: {
    breaks: 'never',
    moves: [
      { id: 'eaglestoop', sign: ['The shadow stops.', '%a hangs there, and puts its feet down.'], answer: 'aside', wind: 15, dmg: 1.3, breaks: true, through: true, open: 52, odds: 1, dash: 150, from: 40, to: 135, miss: '%a hits the ground where you were, and has to get its wings in.', taught: 'When its shadow stops, it is coming. Step aside, or keep something tall between you.' },
    ],
  },
  cinderback: {
    breaks: 'never',
    moves: [
      { id: 'cinderbite', sign: ['%a swings its horns round at you.', '%a comes on with its mouth open.'], answer: 'guard', wind: 14, dmg: 0.9, open: 14, odds: 2, miss: 'The horns go by, and the heat after them.' },
      { id: 'cinderspit', sign: ['%a lifts its head, and its throat begins to glow.', 'Every crack in %n goes from red to yellow.'], answer: 'aside', wind: 19, dmg: 1.4, breaks: true, through: true, open: 60, odds: 5, hold: 8, pose: 1, sound: 'cast.flame', from: 30, to: 112, hits: 'You are full of cinders.', miss: 'The cinders go past you, and some of the ground goes with them.', taught: 'When it lights up, get out from in front of it. It has nothing left afterwards.' },
    ],
  },
};

export const nativePrices = { trollknuckle: 14, pikejaw: 12, pinion: 9, cinderheart: 15 };

export const nativeFeats: NonNullable<Content['feats']> = [
  { id: 'trolled', name: 'Out in the Sun', points: 15, if: [{ flag: 'troll.lit' }], did: 'You caught a troll in the light.', shout: 'You turned it into a rock? With the SUN? Can you do my brother?' },
  { id: 'natives', name: 'Local Knowledge', points: 30, if: Object.keys(natives.kinds).map((k) => ({ flag: `beat.${k}` })), did: 'You have got the better of a troll, a black pike, a fell eagle and a cinderback, each where it lives.', shout: 'A troll and a fish and a bird and a, a what? What is a cinderback? Is it nice?' },
];
