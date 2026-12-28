// The robbers and the wolves of the far countries. Each country's are their own: what they carry, what
// they look like, and how they come at somebody (engine/farfights.ts puts them where a common one would
// have been). Under all that they are of the kind they are made from: they are robbed, paid, fed and
// smelt as that is, and leave what it leaves.

import type { Content, EnemyDef, TemperDef } from '../../engine/types';

type Look = 'tall' | 'broken' | 'bare' | 'black';
type Own = Partial<Omit<EnemyDef, 'spec'>> & { spec: Partial<EnemyDef['spec']> };

/** How much harder to bring down, and how much harder their blows, than one of the same kind nearer home. */
const HARDY: Record<string, [number, number]> = { bandit: [1.1, 0.95], archer: [1.1, 1], chief: [1.1, 1.05], wolf: [1.2, 1], tallwolf: [1.25, 1.15] };

const lands: Record<Look, Record<string, Own>> = {
  // The Tall Woods: axes, and a pack that takes turns.
  tall: {
    bandit: {
      name: 'axeman', temper: 'axe',
      spec: { holds: 'axe', armed: false, tunic: 'pine', cloak: undefined, mantle: 'chestnut', hair: 'ginger', hairStyle: 'long' },
      look: 'A broad man in bearskin and wood-chips, with a felling axe. He looks at everything as if deciding which way it will fall, and just now he is looking at you.',
      notice: 'A man with a felling axe has seen you. He spits on his hands.',
      strikes: "The axeman's axe finds you.",
      about: ['A man with a felling axe is standing about, and has not seen you.', '%s are standing about, and have not seen you.'],
      keeps: ['A man with a felling axe keeps to his own ground, and watches you.', '%s keep to their own ground, and watch you.'],
      dead: 'A broad man with sawdust in his beard, dead in the snow. Round his neck, on a thong, is a big iron door-key, worn bright with handling.',
      kills: 'The axeman stands back and looks at which way you fell. It was not the way he said.',
    },
    archer: { spec: { tunic: 'pine', cloak: 'pine' } },
    chief: {
      name: 'axe chief', temper: 'axe',
      spec: { holds: 'axe', armed: false, tunic: 'pine', cloak: 'chestnut', hair: 'ginger' },
      strikes: "The chief's axe.", kills: 'The chief cuts one more notch in the haft of the axe, and has to turn it round to find room.',
    },
    wolf: {
      name: 'timber wolf', temper: 'timberwolf',
      spec: { skin: 'earth', size: 1.12 },
      look: 'A long brown wolf, dark along the back. It keeps looking past you, to see that the others are where they should be.',
      notice: 'A big brown wolf stops, looks at you, and looks at somebody behind you.',
      strikes: 'A timber wolf has its teeth in you.',
      about: ['A timber wolf is going through the trees, and has not seen you.', '%s are going through the trees, and have not seen you.'],
    },
  },
  // The Thousand Meres: long pikes for the ice, and wolves that pull a person over.
  broken: {
    bandit: {
      name: 'pikeman', temper: 'pike', reach: 24,
      spec: { holds: 'spear', armed: false, tunic: 'blue', cloak: undefined, mantle: 'grey', hair: 'blond', hood: 'grey' },
      look: 'He stands a long way off, for somebody robbing you, and there is a pike for all of it. It was made for fish, and for finding out where the ice is thin.',
      notice: 'A man with a long pike is coming, and means to stop well short of you.',
      strikes: "The pikeman's point finds you.",
      about: ['A man with a long pike is prodding at the snow, and has not seen you.', '%s are standing about, and have not seen you.'],
      keeps: ['A man leaning on a long pike keeps to his own ground, and watches you.', '%s keep to their own ground, and watch you.'],
      dead: 'A long thin man, dead in the snow, with the pike under him. Round his neck, on a thong, is a big iron door-key, worn bright with handling.',
      kills: 'The pikeman prods you, twice, from where he is standing, and only then comes over.',
    },
    archer: { spec: { tunic: 'blue', cloak: 'grey' } },
    chief: {
      name: 'pike chief', temper: 'pike', reach: 27,
      spec: { holds: 'spear', armed: false, tunic: 'blue', cloak: 'white', hair: 'blond' },
      strikes: "The chief's pike.", kills: 'The chief leans on the pike, and waits to see if you are the kind that gets up again.',
    },
    wolf: {
      name: 'mere wolf', temper: 'merewolf',
      spec: { skin: 'rock', eyes: 'ice' },
      look: 'A wolf the grey of old ice, with wide feet, and frost in its coat to the shoulder. It is not looking at your throat. It is looking at your boots.',
      notice: 'A grey wolf gets up off the ice. It had been the ice, until then.',
      strikes: 'A mere wolf has its teeth in you.',
      about: ['A grey wolf is trotting along the edge of the ice, and has not seen you.', '%s are trotting along the edge of the ice, and have not seen you.'],
    },
  },
  // The Bare Fells: nothing to hide behind but what they have brought; and wolves with room to run.
  bare: {
    bandit: {
      name: 'shieldman', temper: 'shield',
      spec: { holds: 'shield', tunic: 'grey', cloak: undefined, mail: true, hair: 'grey', hood: 'leather' },
      look: 'You can see a shield, a pair of boots and a pair of eyes. The shield has been hit by a good many people, and is still here.',
      notice: 'A shield is coming across the snow at you, with somebody behind it.',
      strikes: 'The shieldman gets you round the edge of it.',
      about: ['A man with a long shield is sitting in the lee of it, and has not seen you.', '%s are standing about, and have not seen you.'],
      keeps: ['A man behind a long shield keeps to his own ground, and watches you over it.', '%s keep to their own ground, and watch you.'],
      dead: 'A man in patched mail, dead in the snow, with his shield on top of him like a lid. Round his neck, on a thong, is a big iron door-key, worn bright with handling.',
      kills: 'The shieldman puts the shield down over you. It is the nearest thing to manners you have met with out here.',
    },
    archer: { spec: { tunic: 'grey', cloak: 'stone' } },
    chief: {
      name: 'shield chief', temper: 'shield',
      spec: { holds: 'shield', tunic: 'purple', cloak: 'fur', mail: true, hair: 'grey' },
      strikes: 'The chief gets you round the edge of the shield.', kills: 'The chief wipes the shield with your cloak, and looks to see whether you have dented it.',
    },
    wolf: {
      name: 'fell wolf', temper: 'fellwolf', run: 3.1,
      spec: { skin: 'cream', size: 1.05 },
      look: 'The colour of old bone, long in the leg, and lean even for a wolf. It has all the room in the world here, and means to use it.',
      notice: 'A bone-coloured wolf a long way off stops, looks, and is not a long way off.',
      strikes: 'A fell wolf has its teeth in you.',
      about: ['A bone-coloured wolf is loping along the skyline, and has not seen you.', '%s are loping along the skyline, and have not seen you.'],
    },
  },
  // The Cinder Country: a knife in each hand, arrows alight, and wolves that lie in hot ash.
  black: {
    bandit: {
      name: 'knifeman', temper: 'knives', speed: 1.5,
      spec: { holds: 'knives', armed: false, tunic: 'ink', cloak: 'red', scarf: 'red', beard: false, hair: 'ink', skin: 'skin', bias: 0 },
      look: 'Soot to the eyes, a red rag over the rest, and a long knife in each hand. The hands do not keep still, and neither do the feet.',
      notice: 'Somebody with a red rag over their face has seen you, and has drawn a knife. And another knife.',
      strikes: "One of the knifeman's knives finds you.",
      about: ['Somebody with two knives is squatting by a crack in the ground, warming both, and has not seen you.', '%s are standing about, and have not seen you.'],
      keeps: ['Somebody with a knife in each hand keeps to their own ground, and watches you.', '%s keep to their own ground, and watch you.'],
      dead: 'A thin man, black to the elbows, dead in the ash. Round his neck, on a thong, is a big iron door-key, worn bright with handling.',
      kills: 'The knifeman goes through your pockets with both hands at once. It does not take long.',
    },
    archer: {
      name: 'fire-archer', throws: 'flame',
      spec: { tunic: 'ink', cloak: 'red', scarf: 'red' },
      look: 'A thin robber with a short bow and a smoking pot, who dips each arrow in the one before putting it to the other.',
      notice: 'Somebody with a bow has seen you, and is setting light to an arrow.',
      strikes: 'An arrow, and it is alight.',
    },
    chief: {
      name: 'knife chief', temper: 'knives',
      spec: { holds: 'knives', armed: false, tunic: 'red', cloak: 'ink', hair: 'ink', collar: undefined },
      strikes: "One of the chief's knives.", kills: 'The chief puts away one knife, and then, after a look at you, the other.',
    },
    wolf: {
      name: 'ash wolf', temper: 'ashwolf',
      spec: { skin: 'stone', eyes: 'fire' },
      look: 'Black, and singed about the edges. It sleeps in the warm ash, and there are cinders in its coat that have not gone out.',
      notice: 'Something black gets up out of the ash, and shakes itself, and there are sparks.',
      strikes: 'An ash wolf has its teeth in you.',
      about: ['A black wolf is nosing through the ash, and has not seen you.', '%s are nosing through the ash, and have not seen you.'],
    },
  },
};

/** What one of a land's own is called, of a common kind. */
export const ofKind = (look: string, kind: string): string => look + kind;

/** Every one of them, made from what each is one of. */
export function marauders(content: Content): Record<string, EnemyDef> {
  const out: Record<string, EnemyDef> = {};
  for (const [look, kinds] of Object.entries(lands))
    for (const [kind, own] of Object.entries(kinds)) {
      const of = content.enemies[kind];
      const id = ofKind(look, kind);
      const [hp, dmg] = HARDY[id] ?? HARDY[kind];
      out[id] = { ...of, ...own, id, kin: kind, hp: Math.round(of.hp * hp), dmg: of.dmg * dmg, spec: { ...of.spec, ...own.spec }, ...(of.ai === 'melee' ? { circles: true as const } : {}) };
    }
  return out;
}

const men = { nerve: 5, breaks: 'yields', demands: true } as const;
const pack = { nerve: 4, breaks: 'runs', noise: true } as const;
const snap: TemperDef['moves'][number] = {
  id: 'snap', sign: ['%a comes in low and quick, for your arm.', '%a darts at you, jaws open.', '%a comes round at your hip, teeth first.'],
  answer: 'guard', wind: 9, dmg: 1, open: 8, odds: 3, miss: '%a snaps at nothing.', taught: 'Quick as that, it turns with you. Meet it with a guard.',
};
const leap: TemperDef['moves'][number] = {
  id: 'leap', pose: 1, sign: ['%a stops dead, and sinks on its back legs.', '%a goes flat to the snow, its weight all behind.', '%a gathers itself, with its eyes on your throat.'],
  answer: 'aside', wind: 14, dmg: 1.4, breaks: true, through: true, open: 30, odds: 2, dash: 74, from: 40, to: 70,
  miss: '%a goes past your shoulder and lands badly.', taught: 'A guard is no use to anybody lying under a wolf. Step out of its way.',
};

export const marauderTempers: Record<string, TemperDef> = {
  axe: {
    ...men, again: 0.2,
    moves: [
      { id: 'haft', pose: 1, sign: ['%a jabs at you with the butt of the axe.', '%a brings the haft up, short, at your chin.'], answer: 'guard', wind: 10, dmg: 0.8, open: 10, odds: 3, miss: 'The haft goes by your ear.', taught: 'The other end of an axe is as quick as a knife. Meet it with a guard.' },
      { id: 'hook', pose: 1, sign: ['%a reaches the axe out, over the top of your guard.', '%a turns the axe over, beard side down, and leans out.'], answer: 'aside', wind: 14, dmg: 1, breaks: true, open: 24, odds: 2, miss: 'The axe hooks nothing, and pulls its owner after it.', taught: 'It hooked your guard down from the top. Step aside from an axe that reaches.' },
      { id: 'felling', sign: ['%a sets both feet, and swings right round, as if at a tree.', '%a picks out a place on you, and takes the axe right back.'], answer: 'aside', wind: 20, dmg: 1.6, breaks: true, through: true, open: 42, odds: 2, sound: 'fall', miss: 'The axe goes into the ground to the neck, and takes some getting out.', taught: 'That would have had a tree down. Be somewhere else when it lands.' },
    ],
  },
  pike: {
    ...men, again: 0.35,
    moves: [
      { id: 'butt', pose: 1, sign: ['%a shoves at you with the shaft, held across.', '%a shortens the pike, and jabs.'], answer: 'guard', wind: 11, dmg: 0.6, toss: true, open: 14, odds: 1, miss: 'The shaft pushes at nobody.', taught: 'That was only to get you back out to where the point is. Guard, and stay in close.' },
      { id: 'thrust', pose: 1, sign: ['%a lines the point up with you, from well out of reach.', '%a slides the back hand down the shaft, and looks along it.'], answer: 'aside', wind: 13, dmg: 1.35, breaks: true, through: true, open: 32, odds: 5, hold: 2, from: 28, to: 68, gap: 22, sound: 'swing', miss: 'The point goes by, and a long way on.', taught: 'A pike finds its way round a guard. Step aside, or get in past the point of it.' },
    ],
  },
  shield: {
    ...men, again: 0.45,
    moves: [
      { id: 'cut', pose: 1, sign: ['%a cuts at you, round the edge of the shield.', '%a steps in, point first.'], answer: 'guard', wind: 11, dmg: 1, open: 10, odds: 3, miss: 'The blade falls short.', taught: 'A short cut follows you round. Meet it with a guard.' },
      { id: 'shieldwall', pose: 2, sign: ['%a sets the shield down, and waits for you to try it.', '%a goes in behind the shield, all but the eyes.'], answer: 'stand', wind: 20, dmg: 0, bluff: true, turns: 'It rings on the shield, and the blade comes round the side.', open: 30, odds: 2, from: 1, to: 60, miss: 'You wait. %a looks out to see why, and there is your chance.', taught: 'Nobody gets anywhere hitting a shield. Wait, and they will look out.' },
      { id: 'shieldrun', sign: ['%a gets a shoulder in behind the shield, and leans.', '%a puts the shield up and the head down, and stamps.'], answer: 'aside', wind: 16, dmg: 1.4, breaks: true, through: true, toss: true, open: 36, odds: 2, dash: 100, from: 44, to: 92, miss: '%a goes by behind the shield, and cannot see where.', taught: 'There is a whole man behind that, running. Step out of the way of it.' },
    ],
  },
  knives: {
    ...men, again: 0.7,
    moves: [
      { id: 'slash', pose: 1, sign: ['One of the knives comes round, low and quick.', '%a flicks a knife at your wrist.', '%a feints with the left, and means the right.'], answer: 'guard', wind: 8, dmg: 0.8, open: 8, odds: 4, miss: 'The knife goes by, and the other one is not far behind.', taught: 'You will not step round a knife. Meet it with a guard, and then meet the other.' },
      { id: 'cross', sign: ['%a crosses the knives, and steps in under them.', '%a brings both knives up together, over the head.'], answer: 'aside', wind: 14, dmg: 1.4, breaks: true, open: 28, odds: 2, miss: 'Both knives meet, where you were.', taught: 'One knife can be guarded against, and two cannot. Step aside when they cross.' },
      { id: 'ashes', sign: ['%a stoops, and comes up with a fistful of hot ash.', '%a kicks up a boot full of embers, and swings the leg.'], answer: 'aside', wind: 14, dmg: 0.7, breaks: true, open: 26, odds: 1, hold: 3, from: 26, to: 60, sound: 'cast.flame', hits: 'You are full of hot ash, and cannot see for it.', miss: 'The ash goes by, and sets fire to nothing in particular.' },
    ],
  },
  // One goes, and as it lands the next is on its way.
  timberwolf: { ...pack, again: 0.45, moves: [snap, { ...leap, odds: 3 }] },
  merewolf: {
    ...pack, again: 0.4,
    moves: [
      snap,
      { id: 'drag', pose: 1, sign: ['%a drops, and goes for your heels.', '%a gets hold of the end of your cloak, and sets its feet.'], answer: 'aside', wind: 13, dmg: 0.8, breaks: true, toss: true, open: 26, odds: 3, miss: '%a gets a mouthful of snow.', taught: 'It had your feet out from under you. Step away when it goes low.' },
      leap,
    ],
  },
  fellwolf: {
    ...pack, again: 0.4,
    moves: [
      snap,
      { id: 'swerve', sign: ['%a runs straight at you, ears up and tail high.', '%a comes on at a gallop, ears up, all noise.'], answer: 'stand', wind: 16, dmg: 0, bluff: true, open: 24, odds: 2, from: 34, to: 110, miss: 'You stand. %a swerves off, and falls over its own feet.', taught: 'It wanted you to run. Ears up is only noise, and now it means it.' },
      { ...leap, id: 'longleap', sign: ['%a goes quiet, flat to the snow, a long way off.', '%a drops, ears back, and its back legs begin to tread.'], wind: 15, dmg: 1.5, open: 36, dash: 124, from: 46, to: 112, odds: 4, taught: 'That was further than any wolf ought to jump. Ears back means it: step aside.' },
    ],
  },
  ashwolf: {
    ...pack, again: 0.65,
    moves: [
      { ...snap, wind: 8 },
      { id: 'shake', sign: ['%a plants its feet and begins to shake, and glows.', '%a shakes itself from the nose back, and there are sparks.'], answer: 'aside', wind: 14, dmg: 0.9, breaks: true, through: true, open: 30, odds: 2, hold: 4, to: 46, sound: 'cast.flame', hits: 'There are cinders down your neck, and all of them are lit.', miss: 'The cinders go out in the snow, one at a time.', taught: 'What it shakes off is alight. Be out of the way before it gets to the tail.' },
      leap,
    ],
  },
};
