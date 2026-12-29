// The fighting under the ground: who is down there, how they fight, and the rooms they are in. Every
// way down has two of these rooms, let in among the quieter ones (`between` in vaults.ts): one that
// is held, and further on the one that whoever is worst down there keeps for itself. More of them
// the harder the country overhead. What each of the four was keeping is in spoils.ts.
//
// What is not said, and is known. The stones the keepers laid on the barrow's dead were laid on a
// king as well, the first, and one stone was never going to be enough. The hounds in the mines are
// what became of the village's dogs, which nobody had the heart to put out at the last: they go up
// a crack in the hill at night to hunt, and have not needed eyes for a long time. The rats had next
// door's cellar first. And the watch under a tower was told to hold it until it was relieved.
//
//   {here}.slain   whoever kept the last of it is done with, one way or another

import type { Cond, EnemyDef, LayerDef, Rule, TemperDef, VaultPiece } from '../../engine/types';

const flag = (f: string): Cond => ({ flag: f });
const not = (c: Cond): Cond => ({ not: c });
const FLOOR = 98;
const SLAIN = flag('{here}.slain');
/** The winter has broken, and the dead have lain down. */
const RESTED = flag('winter.broken');

// =============================================================================================
// Who

const DEAD_LOOK = { skin: 'wight', hair: 'white', eyes: 'glow', outline: 'ice', ragged: true } as const;
const hound = { hair: 'white', hairStyle: 'short', tunic: 'white', legs: 'white', boots: 'white' } as const;
const rat = { hair: 'brown', hairStyle: 'short', tunic: 'brown', legs: 'brown', boots: 'brown' } as const;

export const depthEnemies: Record<string, EnemyDef> = {
  barrowwalker: {
    id: 'barrowwalker', name: 'barrow-walker', nouns: ['wight'], ai: 'wight', undead: true, hp: 25, dmg: 7, speed: 0.95,
    spec: { ...DEAD_LOOK, hairStyle: 'long', tunic: 'cream', legs: 'cream', boots: 'cream', cloak: 'cream', hunch: true, bias: -1 },
    look: 'One of the barrow\'s own, in what is left of its wrappings, with a dent in its chest the shape of a flat stone. It is not going north. It lives here.',
    under: ['One of the dead is standing among the bare shelves with its wrappings trailing. It has not heard you.', '%s are standing among the bare shelves with their wrappings trailing. They have not heard you.'],
    notice: 'The dead in the wrappings have heard you. They turn round.',
    strikes: 'The barrow-walker\'s hand comes down, as heavy as the stone was.',
    dead: 'One of the barrow\'s own, lying on its back again.',
    kills: 'They lay you on the shelf nearest the door, with your feet toward the way on, and somebody finds you a stone.',
    death: [{ gold: 5 }],
  },
  howeking: {
    id: 'howeking', firm: true, name: 'the howe-king', nouns: ['howeking', 'wight'], ai: 'wight', temper: 'king', undead: true, alone: true, sits: [], reach: 30, hp: 72, dmg: 8, speed: 0.85,
    spec: { ...DEAD_LOOK, hairStyle: 'crown', beard: true, tunic: 'purple', legs: 'rock', boots: 'leather', cloak: 'gold', collar: 'gold', armed: true, size: 1.3, bias: -1 },
    look: 'He was a big man, and they buried him in everything he had. There are two halves of a stone on the floor in front of him, each as much as four people could lift. He has his hand on the sword across his knees.',
    lookWhen: [{ if: [{ calm: false }], look: 'He was a big man, and they buried him in everything he had. He comes on without hurrying. He has people for that.' }],
    hail: 'He does not answer. He looks at you as if you had come about something, and he had already decided.',
    does: {
      bow: [{ say: 'You bow. He waits until you have finished. It is what he was used to.' }],
      pray: [{ say: 'You go down on one knee. He waits until you have finished. It is what he was used to.' }],
      thank: [{ say: 'You thank him for seeing you. It does not seem to be over.' }],
      else: [{ say: 'He looks at you as if you had come about something, and he had already decided.' }],
    },
    notice: 'The howe-king stands up out of his chair. It takes some time.',
    fell: '',
    strikes: 'The howe-king\'s sword. It was made for the sun, and it is as cold as a well.',
    kills: 'The howe-king sits down again. After a time you get up, and go and stand by the wall with the others, in case he should want anything.',
    phases: [
      { at: 0.66, do: [{ sound: 'fall' }, { note: 'He stamps on the floor, once. Somebody under it gets up.' }, { spawn: 'barrowwalker', x: 120, y: 128 }] },
      { at: 0.33, do: [{ sound: 'fall' }, { note: 'He stamps again, harder. Another of them comes out of the wall.' }, { spawn: 'barrowwalker', x: 176, y: 150 }] },
    ],
    death: [{ say: 'The howe-king goes down on one knee, and then on the other, and then he is only something that was put in the ground a long time ago.\n\nWhoever else had got up lies down again.' }, { run: 'keepings', arg: 'howeking' }],
  },
  palehound: {
    id: 'palehound', ear: true, leaves: 'meat', name: 'pale hound', nouns: ['palehound', 'dog'], ai: 'wolf', temper: 'hound', hp: 13, dmg: 5, speed: 2, run: 2.8,
    spec: { body: 'wolf', skin: 'white', eyes: 'white', ...hound },
    look: 'A hound, or it was once: white all over, long in the leg, with ears like a bat\'s and nothing behind its eyelids. It is not looking at you. It is listening to you.',
    under: ['A white hound is lying in the straw with its chin on its paws and its ears going. It has not made out where you are yet.', '%s are lying in the straw with their ears going. They have not made out where you are yet.'],
    notice: 'White heads come up out of the straw. No eyes in them. They have heard you.',
    strikes: 'A pale hound has your sleeve, and some of the arm in it.',
    dead: 'A white hound, dead. Round its neck the hair grows thin in a ring, though no collar has been there since its great-grandmother\'s day.',
    kills: 'They drag you down to the straw at the end, where it is warmest, and there is enough for everybody.',
    death: [{ chance: 0.35, do: [{ give: 'pelt', took: 'You take the pelt, such as it is.' }] }],
  },
  whitedam: {
    id: 'whitedam', ear: true, firm: true, name: 'the White Dam', nouns: ['whitedam', 'palehound', 'dog'], ai: 'wolf', temper: 'dam', alone: true, reach: 26, hp: 90, dmg: 10, speed: 1.5, run: 2.5,
    spec: { body: 'wolf', size: 1.75, skin: 'white', eyes: 'white', ...hound },
    look: 'The mother of all of them, as big as a calf, white as a root, and blind. Her ears turn by themselves, one and then the other, and wherever you put your foot down they are there before it.',
    does: {
      talk: [{ say: 'Both ears come round to you and stay there. It might have been better to say nothing.' }],
      pet: [{ say: 'You put a hand out, very slowly. She breathes in the whole of you, from the hand up. Somewhere a long way back in her there is a kitchen floor, and a voice. Then it is gone.' }],
      sing: [{ say: 'You sing, low, what you would sing to a dog. Her head goes over on one side. She lets you get to the end of the verse.' }],
      else: [{ say: 'Both ears come round to you and stay there. It might have been better to do nothing.' }],
    },
    notice: 'What you took for a heap of straw stands up, and goes on standing up.',
    fell: '',
    strikes: 'The White Dam\'s jaws shut on you.',
    kills: 'She stands over you with one ear down, making sure. Then she calls the others in to eat.',
    phases: [{ at: 0.5, do: [{ sound: 'howl' }, { note: 'She puts back her head and howls, and is answered from up the gallery.' }, { spawn: 'palehound', x: 84, y: 124 }, { spawn: 'palehound', x: 92, y: 148 }] }],
    death: [{ say: 'The White Dam goes down among the bones. Her ears move once, toward the way out, and are still.\n\nBehind where she lay, in the straw, are the things that belonged to whoever used to feed them.' }, { run: 'keepings', arg: 'whitedam' }],
  },
  rat: {
    id: 'rat', name: 'cellar rat', nouns: ['rat'], ai: 'wolf', temper: 'rat', hp: 7, dmg: 3, speed: 1.9, run: 2.4,
    spec: { body: 'rat', skin: 'brown', ...rat },
    look: 'A rat the size of a cat, sleek, and in no doubt about whose cellar it is.',
    under: ['A rat the size of a cat is washing its face in the middle of the floor. It has not troubled to look round.', '%s, each the size of a cat, are going about the floor on business of their own. They have not troubled to look round.'],
    notice: 'All the rats in the room stop, and look at you, and then come.',
    strikes: 'Teeth, somewhere about the ankle.',
    dead: 'A dead rat, a good deal longer than you would like.',
    kills: 'Nothing is wasted. By the end of the week there is not so much as a button.',
    death: [{ chance: 0.25, do: [{ gold: 4 }, { note: 'It had swallowed some silver.' }] }],
  },
  cellarer: {
    id: 'cellarer', firm: true, name: 'the Cellarer', nouns: ['cellarer', 'rat'], ai: 'melee', temper: 'cellarer', alone: true, reach: 30, hp: 78, dmg: 8, speed: 1.3, run: 2.2,
    spec: { body: 'rat', size: 2.6, skin: 'fur', ...rat, eyes: 'red' },
    look: 'A rat. There is no other word for it, though the word was made for something you could keep out with a cat. This one could keep out the cat, and the dog, and whoever came down to see about the noise. It has been at the flour.',
    does: {
      talk: [{ say: 'It stops chewing, and looks at you over what it has in its hands, like somebody interrupted at dinner.' }],
      give: [{ say: 'It takes it out of your hand, quite gently, and eats it, and looks to see what else you have. You are what else you have.' }],
      else: [{ say: 'It looks at you like somebody interrupted at dinner.' }],
    },
    notice: 'The heap at the back of the room puts down what it was eating, and turns round.',
    fell: '',
    strikes: 'The Cellarer has teeth like a pair of chisels.',
    kills: 'The Cellarer rolls you to the back wall, where it is cool, and puts you by for the winter.',
    phases: [{ at: 0.5, do: [{ sound: 'growl' }, { note: 'It shrieks. The walls are full of feet, and then the floor is.' }, { spawn: 'rat', x: 90, y: 118 }, { spawn: 'rat', x: 84, y: 146 }] }],
    death: [{ say: 'The Cellarer rolls over among the staves, a leg at a time, and that is the end of the housekeeping. You can hear the rest of them going, a long way off, behind the stones.\n\nIt had kept things. Under the nest is a heap of everything that ever shone, or smelled of dinner.' }, { run: 'keepings', arg: 'cellarer' }],
  },
  watchman: {
    id: 'watchman', name: 'dead watchman', nouns: ['watchman', 'wight'], ai: 'melee', temper: 'watch', undead: true, hp: 27, dmg: 7, speed: 1.05,
    spec: { ...DEAD_LOOK, hairStyle: 'short', tunic: 'metal', legs: 'rock', boots: 'rock', cloak: 'rock', mail: true, armed: true },
    look: 'A dead man in the mail of the watch, with frost in the rings of it. His sword is clean. Somebody has gone on cleaning it.',
    under: ['A dead man in mail is walking his beat, wall to wall, and turning smartly at the end of it. He has not seen you.', '%s in mail are walking their beat, wall to wall, and turning smartly at the end of it. They have not seen you.'],
    notice: 'The dead watch have seen you. You are not whoever they were expecting.',
    strikes: 'The dead watchman\'s sword. He was well taught.',
    dead: 'A dead watchman, off duty.',
    kills: 'The dead watchman reports it to nobody. The next watch is yours.',
    death: [{ gold: 6 }],
  },
  watchbowman: {
    id: 'watchbowman', name: 'dead bowman', nouns: ['watchman', 'wight'], ai: 'archer', temper: 'watchbow', firm: true, undead: true, hp: 15, dmg: 5, speed: 0.8,
    spec: { ...DEAD_LOOK, hairStyle: 'hood', tunic: 'metal', legs: 'rock', boots: 'rock', cloak: 'rock', holds: 'bow' },
    look: 'A dead bowman of the watch, at the far end of the room, with an arrow on the string. There is a pillar or two between you, if you should want one.',
    under: ['A dead bowman stands at the back of the room with an arrow on the string, watching the wrong door.', '%s stand at the back of the room with arrows on the string, watching the wrong door.'],
    notice: 'A bow creaks in the dark, at the far end of the room.',
    strikes: 'An arrow, from the dead bowman.',
    dead: 'A dead bowman, and the last of his arrows.',
    kills: 'The bowman walks over, and pulls out his arrow, and looks along it to see if it will do again.',
    death: [{ gold: 5 }],
  },
  serjeant: {
    id: 'serjeant', kin: 'watchman', name: 'dead serjeant', nouns: ['watchman', 'wight'], ai: 'melee', temper: 'watch', undead: true, reach: 26, hp: 52, dmg: 8, speed: 1.05,
    spec: { ...DEAD_LOOK, hairStyle: 'bald', beard: true, tunic: 'metal', legs: 'rock', boots: 'leather', cloak: 'red', mail: true, armed: true, holds: 'shield', size: 1.12 },
    look: 'A dead man with a bigger cloak than the others, and a bunch of keys. He looks at your boots first.',
    notice: 'The serjeant has seen you, and the state of your boots.',
    strikes: 'The dead serjeant\'s sword, by numbers.',
    dead: 'The serjeant, stood down.',
    kills: 'The dead serjeant has you put with the others who were late.',
    death: [{ gold: 20 }],
  },
  watchcaptain: {
    id: 'watchcaptain', firm: true, name: 'the watch-captain', nouns: ['watchcaptain', 'watchman', 'reaver', 'wight'], ai: 'melee', temper: 'captain', undead: true, alone: true, reach: 27, hp: 84, dmg: 9, speed: 1.15,
    spec: { ...DEAD_LOOK, hairStyle: 'short', beard: true, tunic: 'metal', legs: 'rock', boots: 'leather', cloak: 'blue', collar: 'fur', mail: true, armed: true, holds: 'shield', size: 1.22 },
    look: 'He has a table with a lamp on it that went out before your grandmother was born, and a chair, and he is not sitting in it. He is standing where he can see the stair. He has a sword, and a long shield with the paint gone.',
    hail: 'He looks past you, up the stair, to see how many of you there are. He looks a good deal longer than he needs to.',
    does: {
      bow: [{ say: 'You bow. He does not bow back. He is on duty.' }],
      else: [{ say: 'He looks past you, up the stair, to see if there is anybody else.' }],
    },
    notice: 'The watch-captain sets his shield on his arm, and comes round the table.',
    fell: '',
    strikes: 'The watch-captain\'s sword, exactly where you were not guarding.',
    kills: 'The watch-captain writes something down, or goes through the motions of it, and goes back to where he can see the stair.',
    phases: [{ at: 0.5, do: [{ sound: 'block' }, { note: 'His shield splits down the middle. He looks at it, and lets it fall.' }], spec: { holds: undefined } }],
    death: [{ say: 'The watch-captain goes down, and gets as far up again as his hands and knees, and looks past you at the stair, to see who has come to relieve him. Then he lies down.\n\nNobody else in the room is standing, either.' }, { run: 'keepings', arg: 'watchcaptain' }],
  },
};

// =============================================================================================
// How they fight. (See fight.ts for what makes a good line: 72 letters, with the longest name in.)

const TOLD = 'A guard is no use against that. Step out of its way.';

export const depthTempers: Record<string, TemperDef> = {
  king: {
    breaks: 'never', again: 0.3,
    moves: [
      { id: 'kingcut', sign: ['%a brings the sword round, level, one-handed.', '%a cuts at you as if at a branch in his way.'], answer: 'guard', wind: 14, dmg: 1, open: 14, odds: 3, miss: 'The old sword goes by.', taught: 'That one follows you round. Meet it with a guard.' },
      { id: 'kingcleave', sign: ['%a takes the sword in both hands, and lifts it.', '%a goes up on his toes, sword and all.'], answer: 'aside', wind: 19, dmg: 1.5, breaks: true, through: true, open: 36, odds: 2, miss: 'The sword goes into the floor, and he has to get it out again.', taught: TOLD },
      { id: 'kinghand', sign: ['%a holds out his hand, as if you should kiss the ring.'], answer: 'aside', wind: 18, dmg: 0.6, breaks: true, through: true, chill: 18, open: 34, odds: 1, miss: 'The hand closes on nothing. He looks into it.', taught: TOLD },
    ],
  },
  hound: {
    nerve: 3, breaks: 'runs', again: 0.3, noise: true,
    moves: [
      { id: 'houndsnap', sign: ['%a turns its ears on you, and snaps.', '%a comes in along the sound of your feet.'], answer: 'guard', wind: 9, dmg: 1, open: 8, odds: 3, miss: '%a bites where it heard you.' },
      { id: 'houndleap', sign: ['%a stops, and both its ears come forward.', '%a crouches, with its blind face lifted to you.'], answer: 'aside', wind: 14, dmg: 1.4, breaks: true, through: true, open: 30, odds: 2, dash: 74, from: 40, to: 70, miss: '%a jumps at where you were.', taught: TOLD },
    ],
  },
  dam: {
    breaks: 'never', again: 0.25,
    moves: [
      { id: 'dambite', sign: ['%a swings her head round at you, jaws wide.', '%a comes on, biting at every step.'], answer: 'guard', wind: 11, dmg: 1, open: 12, odds: 3, miss: 'Her teeth meet on nothing.' },
      { id: 'damlisten', sign: ['%a stops, one foot lifted. She has lost you.', '%a goes quite still, with only her ears going.'], answer: 'stand', wind: 22, dmg: 0, bluff: true, open: 34, odds: 3, from: 1, to: 96, miss: 'You do not breathe. She turns her head the wrong way.', taught: 'She cannot see. She heard you. When she listens, stand still.' },
      { id: 'damrush', sign: ['%a puts her head down, ears flat, pointed at you.', '%a digs in her back feet, straw flying.'], answer: 'aside', wind: 16, dmg: 1.4, breaks: true, through: true, open: 34, odds: 2, dash: 130, from: 44, to: 100, miss: '%a goes by, and goes on for some way.', taught: 'Nothing stops her but a pit-prop. Put one between you.' },
    ],
  },
  rat: {
    nerve: 2, breaks: 'runs', again: 0.2, noise: true,
    moves: [
      { id: 'ratnip', sign: ['%a darts at your boots.', '%a runs in under your guard, or means to.'], answer: 'guard', wind: 8, dmg: 1, open: 8, odds: 3, miss: '%a gets a mouthful of bootlace.' },
      { id: 'ratjump', sign: ['%a sits up on its hind legs, whiskers going.'], answer: 'aside', wind: 12, dmg: 1.4, breaks: true, through: true, open: 28, odds: 1, dash: 60, from: 30, to: 58, miss: '%a sails past your ear.', taught: TOLD },
    ],
  },
  cellarer: {
    breaks: 'never', again: 0.3,
    moves: [
      { id: 'cellarbite', sign: ['%a comes at you teeth first.', '%a snatches at you with both hands.'], answer: 'guard', wind: 11, dmg: 1, open: 12, odds: 3, miss: 'The teeth go by like a door shutting.' },
      { id: 'cellartail', sign: ['%a swings its whole back end about.', '%a looks over its shoulder, and the tail lifts.'], answer: 'aside', wind: 15, dmg: 1.1, breaks: true, through: true, open: 28, odds: 2, miss: 'The tail goes round like a rope at the quay.', taught: TOLD },
      { id: 'cellarcharge', sign: ['%a bunches up, nose down, like a sack of meal.', '%a scrabbles at the floor, getting its feet under it.'], answer: 'aside', wind: 15, dmg: 1.4, breaks: true, through: true, open: 34, odds: 3, dash: 140, from: 44, to: 110, miss: '%a cannot stop, and does not try to.', taught: 'It does not look where it is going. Give it something to hit.' },
    ],
  },
  watch: {
    breaks: 'never', again: 0.4,
    moves: [
      { id: 'watchcut', sign: ['%a cuts at you, by the book.', '%a steps in, point first, as he was shown.'], answer: 'guard', wind: 12, dmg: 1, open: 12, odds: 3, miss: 'His sword goes by.' },
      { id: 'watchheave', sign: ['%a lifts the sword over his head, both hands.'], answer: 'aside', wind: 17, dmg: 1.4, breaks: true, through: true, open: 32, odds: 2, miss: 'The sword rings on the flagstones.', taught: TOLD },
    ],
  },
  watchbow: { breaks: 'never', moves: [{ id: 'watchdraw', sign: ['%a draws, without any breath to hold.', 'A bow creaks, and bends.'], answer: 'guard', wind: 12, dmg: 1, open: 0, odds: 1, miss: 'The arrow goes by, and breaks on the wall.' }] },
  captain: {
    breaks: 'never', again: 0.4,
    moves: [
      { id: 'captaincut', sign: ['%a cuts low, and quick.', '%a comes in behind the point of his sword.'], answer: 'guard', wind: 11, dmg: 1, open: 12, odds: 3, miss: 'His sword goes by.' },
      { id: 'captainheave', sign: ['%a brings the sword down from the roof.', '%a lifts his sword as high as it goes.'], answer: 'aside', wind: 17, dmg: 1.5, breaks: true, through: true, open: 32, odds: 2, miss: 'The flagstones ring with it.', taught: TOLD },
      { id: 'captainshield', sign: ['%a sets his shield, and waits for you to try.', '%a stands behind his shield. He has all night.'], answer: 'stand', wind: 24, dmg: 0, bluff: true, turns: 'It rings on his shield, and he comes out from behind it.', open: 30, odds: 3, from: 1, to: 60, over: 0.5, miss: 'You wait. The shield comes down an inch, to see what you are at.', taught: 'He wants you to hit the shield. Wait, and he will look round it.' },
      { id: 'captainlunge', sign: ['%a drops his point, and leans.'], answer: 'aside', wind: 13, dmg: 1.4, breaks: true, through: true, open: 34, odds: 3, dash: 84, from: 32, to: 74, under: 0.5, miss: '%a goes past you, sword first.', taught: TOLD },
    ],
  },
};

// =============================================================================================
// Where

const BARROW = (seed: number): LayerDef[] => [{ t: 'barrowwall', floor: FLOOR, seed }, { t: 'rubblefloor', floor: FLOOR, seed: seed + 3 }];
const MINE = (seed: number, sets: number[]): LayerDef[] => [{ t: 'minewall', floor: FLOOR, seed, pts: [sets] }, { t: 'rubblefloor', floor: FLOOR, ramp: 'rock', seed: seed + 5 }];
const CELLAR: LayerDef[] = [{ t: 'cellarwall', floor: FLOOR }, { t: 'cellarfloor', floor: FLOOR }, { t: 'joists', y: 14 }];
const TOWER = (seed: number): LayerDef[] => [{ t: 'ribbedwall', floor: FLOOR, seed }, { t: 'flagstones', floor: FLOOR }];

/** What the dead were keeping can simply be taken, once they have lain down for good. */
const lying = (kind: string, noun: string, say: string): Rule[] => [
  { on: [`take ${noun}`, `open ${noun}`, 'take treasure', 'take chest', 'open chest', 'take sword', 'take shield'], if: [RESTED, not(SLAIN)], do: [{ say }, { run: 'keepings', arg: kind }] },
];
const post = 78;

/** The shelves the barrow's dead were on, before they threw off their stones. */
function risen(seed: number, shelves: number[]): VaultPiece {
  return {
    id: 'risen',
    look: 'A hall of shelves, and nobody on them. The stones that were laid on the dead here are on the floor, a good way out from the wall, as if they had been thrown there.',
    lookWhen: [{ if: [RESTED], look: 'A hall of shelves, with the stones that were laid on the dead lying about the floor. Everybody has gone back to bed. Here and there a wrapping has been pulled straight.' }],
    layers: BARROW(seed),
    props: [],
    when: [
      { if: [not(RESTED)], props: shelves.map((x, k) => ({ t: 'bier', x, y: FLOOR, w: 42, v: 'empty', seed: seed + k })) },
      { if: [RESTED], props: shelves.map((x, k) => ({ t: 'bier', x, y: FLOOR, w: 42, v: 'laid', seed: seed + k })) },
    ],
    spawns: [
      { id: 'a', kind: 'barrowwalker', x: 188, y: 122 },
      { id: 'b', kind: 'barrowwalker', x: 226, y: 146 },
      { id: 'c', kind: 'barrowwalker', x: 244, y: 120, from: 3 },
      { id: 'd', kind: 'rimewalker', x: 206, y: 154, from: 7 },
    ],
    things: [
      { id: 'stones', nouns: ['menhir', 'shelf'], x: shelves[0], y: 110, reach: 400, look: 'A flat stone, as much as a grown person can lift. There is a crack across it, and the mark of a hand in the dust underneath: pushing up.' },
    ],
    rules: [
      { on: ['take menhir', 'push menhir', 'open menhir'], do: [{ say: 'You could put them back. Nobody is lying under them to be kept down.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The dust gives up its prints: bare feet, from every shelf, going down to the way on, and kneeling there; and coming back.' }] },
    ],
  };
}

const seat: VaultPiece = {
  id: 'seat',
  look: 'A round chamber, higher than the rest, with the sun cut into the back wall as wide as a cartwheel. Under it is a chair made out of one stone. On the floor before the chair lies a slab as big as a door, broken in two.',
  layers: BARROW(71),
  props: [{ t: 'sunwheel', x: 160, y: 50, r: 22 }, { t: 'stoneseat', x: 214, y: 116 }, { t: 'halfslab', x: 124, y: 112 }],
  spawns: [{ id: 'king', kind: 'howeking', x: 214, y: 121, post, warn: 'The one in the chair lifts his head. He has been buried in a crown.', keeps: ['A dead man sits in the stone chair with a crown on and a sword over his knees. He is waiting to see what you will do.', '%s sit there.'] }],
  when: [{ if: [RESTED, not(SLAIN)], props: [{ t: 'treasure', x: 214, y: 128, r: 9 }] }],
  things: [
    { id: 'seat', nouns: ['throne'], x: 214, y: 120, reach: 400, look: 'A chair, cut out of one stone. The arms of it are worn into hollows by somebody\'s hands, and not all of the wear is old.', lookWhen: [{ if: [RESTED, not(SLAIN)], look: 'The chair is empty. There is dust on the seat of it, and gold thread in the dust. What he was buried with lies on the floor in front, as if he had stood up without thinking of it.' }], try: [], tryWhen: [{ if: [RESTED, not(SLAIN)], try: ['take the treasure'] }] },
    { id: 'slab', nouns: ['menhir', 'treasure'], x: 124, y: 114, reach: 400, look: 'It took four people to lay that on him, and they brought it a long way: there is no stone like it for miles. It is broken clean across, from below.' },
    { id: 'wheel', nouns: ['wheel'], x: 160, y: 108, reach: 400, look: 'The sun, as wide as a cartwheel, with every ray of it cut a finger deep. Somebody has gone round it since with a nail and scratched it out, badly, in a hurry.' },
  ],
  rules: [
    ...lying('howeking', 'treasure', 'Nobody minds. He let go of it when the winter broke, and it has been lying there since.'),
    { on: ['sit throne', 'sit'], do: [{ say: 'You sit down in it. Your feet do not reach the floor. You find you are thinking about who ought to be executed, and get up again.' }] },
    { on: 'sol', do: [{ say: 'SOL. Noon comes into the round room and finds the wheel, scratches and all, and for a moment there is a sun on the wall and a sun on the floor. This room was built for that. Nobody had been by to do it in a long time.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The stone of the chair goes clear, and it is solid all the way down. He did not sit in it when he was alive. It was made to look down on him.' }] },
  ],
};

function kennel(seed: number, sets: number[], prop: number): VaultPiece {
  return {
    id: 'kennel',
    look: 'The gallery widens here, dry underfoot, and somebody has been carrying straw into it. It is trodden into rings, and there are white hairs on everything. High in the rock is a crack with cold air coming down it, too narrow for you, and worn quite smooth.',
    layers: MINE(seed, sets),
    props: [{ t: 'pitprop', x: prop, y: 134 }, { t: 'straw', x: 206, y: 124, w: 40 }, { t: 'straw', x: 238, y: 148, w: 34 }],
    spawns: [
      { id: 'a', kind: 'palehound', x: 204, y: 124 },
      { id: 'b', kind: 'palehound', x: 238, y: 146 },
      { id: 'c', kind: 'palehound', x: 176, y: 152, from: 2 },
      { id: 'd', kind: 'palehound', x: 250, y: 122, from: 5 },
    ],
    things: [
      { id: 'straw', nouns: ['haystack', 'bed'], x: 206, y: 126, reach: 400, look: 'Heather and dry moss, brought down from above a mouthful at a time. In the middle of each ring it is warm.' },
      { id: 'crack', nouns: ['hole'], x: 150, y: 108, reach: 400, look: 'A crack going up through the hill to the outside. Something goes up it at night and comes down it before morning, and has been doing so for longer than you have been alive.' },
    ],
    rules: [
      { on: ['smell', 'smell air'], do: [{ say: 'Dog. A very great deal of dog.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The straw goes clear, and under the lowest of it, trodden flat, are a child\'s blanket, and a bowl with a name on it that is not a person\'s.' }] },
    ],
  };
}

const den: VaultPiece = {
  id: 'dam',
  look: 'An old working, cut wide where the seam was wide, with two pit-props left to hold up the middle of it. The floor is all straw and bones. Most of them are hare.',
  layers: MINE(77, [120]),
  props: [{ t: 'pitprop', x: 124, y: 126 }, { t: 'pitprop', x: 178, y: 150 }, { t: 'straw', x: 236, y: 128, w: 56 }, { t: 'bonepile', x: 256, y: 152 }],
  spawns: [{ id: 'dam', kind: 'whitedam', x: 234, y: 130, post, lies: true, warn: 'Down at the end of the working, in the straw, something is breathing.', keeps: ['At the far end there is a great white heap in the straw, with a breath going in and out of it, and two ears.', '%s lie in the straw.'] }],
  things: [
    { id: 'props', nouns: ['pillar', 'adit'], x: 124, y: 128, reach: 400, look: 'A pine trunk with the bark still on, wedged between the floor and the roof. There are tufts of white hair on it at the height of your chest, and it leans a little, as if something kept running into it.' },
    { id: 'bones', nouns: ['bones'], x: 256, y: 152, reach: 400, look: 'Hare, and ptarmigan, and part of a deer; and one boot.' },
  ],
  rules: [
    { on: ['push pillar', 'chop pillar', 'attack pillar', 'pull pillar'], do: [{ say: 'It is holding up the hill. You leave it to get on with that.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The rock goes clear round the crack in the roof, and you see it go up, bend after bend, to a place on the hill with stars over it.' }] },
  ],
};

function breach(layout: { a: number; b: number }): VaultPiece {
  return {
    id: 'breach',
    look: 'The wall has come down here, and not from this side. Next door had a cellar too, and through the gap you can see what has been done to it. The flagstones are covered in chaff and small black droppings, and the droppings are not as small as all that.',
    layers: CELLAR,
    props: [{ t: 'wallhole', x: 160, y: FLOOR }, { t: 'barrel', x: layout.a, y: 128 }, { t: 'barrel', x: layout.b, y: 148 }],
    spawns: [
      { id: 'a', kind: 'rat', x: 176, y: 118 },
      { id: 'b', kind: 'rat', x: 214, y: 130 },
      { id: 'c', kind: 'rat', x: 238, y: 150 },
      { id: 'd', kind: 'rat', x: 196, y: 154, from: 1 },
      { id: 'e', kind: 'rat', x: 248, y: 120, from: 3 },
      { id: 'f', kind: 'rat', x: 160, y: 142, from: 6 },
    ],
    things: [
      { id: 'gap', nouns: ['hole'], x: 160, y: 108, reach: 400, look: 'It has been gnawed. It is stone, and it has been gnawed. Beyond it there is not a thing left next door but hoops off the casks.' },
    ],
    rules: [
      { on: ['enter hole', 'climb hole'], do: [{ say: 'You put your head through. There is nothing left next door but hoops off the casks, and a smell. They finished there some time ago, and started here.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The stones go clear, and behind them, everywhere, are runs, as wide as your arm, up and down and round the whole of the cellar. The room is not so much a room as what is left between them.' }] },
    ],
  };
}

const larder: VaultPiece = {
  id: 'larder',
  look: 'This was the big store, and it has been moved into. Everything that could be opened has been, and what was in it is a nest, as high as your chest, of sacking and straw and somebody\'s good curtains. A few casks are still standing. At the far end, past all of it, the way on.',
  layers: CELLAR,
  props: [{ t: 'barrel', x: 118, y: 126 }, { t: 'barrel', x: 166, y: 146 }, { t: 'barrel', x: 128, y: 158 }, { t: 'nest', x: 224, y: 116 }],
  spawns: [{ id: 'cellarer', kind: 'cellarer', x: 224, y: 128, post, warn: 'The chewing at the back of the room has stopped.', keeps: ['Something is sitting on the nest with its back to you, eating, with a tail like a ship\'s rope lying out behind it.', '%s sit on the nest.'] }],
  things: [
    { id: 'nest', nouns: ['haystack', 'bed'], x: 224, y: 118, reach: 400, look: 'Sacking, straw, seed corn, a wedding shirt, and somebody\'s good curtains, all chewed soft. It has been made with a certain amount of care.' },
    { id: 'casks', nouns: ['barrel'], x: 118, y: 128, reach: 400, look: 'Salt pork, by the smell, or it was. The staves are gnawed half through, and the hoops are holding out of habit. It would not take much to go through one.' },
  ],
  rules: [
    { on: ['take haystack', 'open haystack', 'dig haystack', 'look haystack'], if: [SLAIN], do: [{ say: 'You had the best of it. The rest is spoons.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The nest goes clear, down to the floor. At the very bottom, under all the rest, as neat as you please, is a mouse-sized one, that somebody started with.' }] },
  ],
};

function mustering(seed: number, cover: [number, number]): VaultPiece {
  return {
    id: 'muster',
    dry: true,
    look: 'Where the watch turned out: a long bare room on two pillars, with racks along the wall for more spears than there are now. A path is worn in the flagstones, from one wall to the other and back.',
    lookWhen: [{ if: [RESTED], look: 'Where the watch turned out: a long bare room on two pillars. The watch sit along the foot of the wall in their mail, with their chins on their chests, like men who have been told they may.' }],
    layers: TOWER(seed),
    props: [{ t: 'pillar', x: cover[0], y: 128 }, { t: 'pillar', x: cover[1], y: 150 }, { t: 'spearrack', x: 160, y: FLOOR }],
    when: [{ if: [RESTED], props: [112, 206, 236].map((x) => ({ t: 'folk', x, y: FLOOR + 8, seed: 9, v: 'sit-up', lit: 0.85 })) }],
    spawns: [
      { id: 'a', kind: 'watchman', x: 190, y: 124 },
      { id: 'b', kind: 'watchbowman', x: 252, y: 142 },
      { id: 'c', kind: 'watchman', x: 214, y: 152, from: 2 },
      { id: 'd', kind: 'watchbowman', x: 250, y: 120, from: 6 },
    ],
    things: [
      { id: 'racks', nouns: ['pegs'], x: 160, y: 108, reach: 400, look: 'Racks for forty spears. There are three, and the shafts have gone to powder. Somebody has chalked a tally over them, spears out and spears in, and the last of it does not add up.' },
      { id: 'pillars', nouns: ['pillar'], x: cover[0], y: 130, reach: 400, look: 'As thick as a horse. On the side toward the stair it is chipped all over, at about the height of a head, where arrows have come off it.' },
    ],
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The flagstones go clear along the path, and it is worn a hand deep. You could have been told how many years that is, and it would not have said it so plainly.' }] },
    ],
  };
}

const captain: VaultPiece = {
  id: 'captain',
  dry: true,
  look: 'A long room up two steps, out of the way of any water. A table, a chair pushed in, a lamp gone dry, and a square of the wall cut all over with strokes: weeks, by the look of them, and after that months. There is one pillar, and the way on is behind it.',
  lookWhen: [{ if: [RESTED], look: 'A long room up two steps, out of the way of any water. A table, a lamp gone dry, and a wall cut all over with strokes. The chair has been pushed in. Whoever sat in it is not here any more, and there is no mail on the hook.' }],
  layers: TOWER(83),
  props: [{ t: 'pillar', x: 136, y: 134 }, { t: 'tally', x: 96, y: FLOOR }, { t: 'table', x: 214, y: 116, w: 44 }],
  when: [{ if: [RESTED, not(SLAIN)], props: [{ t: 'treasure', x: 180, y: 132, r: 7 }] }],
  spawns: [
    { id: 'captain', kind: 'watchcaptain', x: 226, y: 134, post, warn: 'A dead man in mail puts down a whetstone, and gives you his attention.', keeps: ['A dead man in a captain\'s cloak stands by the table, where he can see the stair, with a shield as long as his leg.', '%s stand by the table.'] },
    { id: 'bow', kind: 'watchbowman', x: 252, y: 150, from: 5, post },
  ],
  things: [
    { id: 'table', nouns: ['table', 'treasure'], x: 214, y: 118, reach: 400, look: 'A captain\'s table: a lamp, a cup, a whetstone, and a sheet of birch bark ruled in columns. The first page is names. After that it only says, in the same hand, over and over: NOT YET.', lookWhen: [{ if: [RESTED, not(SLAIN)], look: 'His arms are laid out on the floor before the table, cleaned, with the straps done up. He has written one more line on the bark: RELIEVED.' }], try: [], tryWhen: [{ if: [RESTED, not(SLAIN)], try: ['take the treasure'] }] },
    { id: 'strokes', nouns: ['inscription'], x: 96, y: 108, reach: 400, look: 'Strokes in sevens to begin with. Then somebody could not have been bothered with days, and later on with weeks.' },
    { id: 'pillar', nouns: ['pillar'], x: 136, y: 136, reach: 400, look: 'It holds up the tower. It would stop an arrow, or a captain.' },
  ],
  rules: [
    ...lying('watchcaptain', 'table', 'You take what is laid out for you. You find you have stood up straight to do it.'),
    { on: ['read table', 'read inscription'], do: [{ cmd: 'look table' }] },
    { on: 'orun', do: [{ say: 'ORUN. The strokes on the wall go down through the plaster, and there are older ones under them, in another hand. He was the second captain here. Nobody came for the first one either.' }] },
  ],
};

/** By the kind of vault, and in it by the names `between` gives them in vaults.ts. */
export const depths: Record<string, Record<string, VaultPiece>> = {
  barrow: { risen: risen(67, [92, 140, 188, 236]), risen2: risen(69, [100, 160, 220]), seat },
  mine: { kennel: kennel(73, [140, 268], 132), kennel2: kennel(75, [100, 230], 156), dam: den },
  cellar: { breach: breach({ a: 104, b: 132 }), breach2: breach({ a: 128, b: 100 }), larder },
  undercroft: { muster: mustering(79, [128, 172]), muster2: mustering(81, [152, 112]), captain },
};

/** What is heard in any room of each, for as long as the worst of it is still about. */
export const uneasy: Record<string, Rule> = Object.fromEntries(Object.entries({
  barrow: 'Nothing. Then, somewhere below in the stone, a foot is set down, and the other brought up to it. Then nothing.',
  mine: 'Water dripping, somewhere further in. Your own breath. And once, a long way down the gallery, claws.',
  cellar: 'Something small runs along behind the stones, and stops. A good many others stop after it.',
}).map(([kind, say]) => [kind, { on: ['listen', 'listen *'], if: [not(SLAIN), ...(kind === 'barrow' ? [not(RESTED)] : [])], do: [{ say }] } as Rule]));
