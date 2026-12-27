// The road north: the gate in the last wall, and what lies beyond it. Seven screens, one beyond
// another, each reached only from the one before:
//
//   fartown      the town with no smoke over it, and the end of the land
//   farroad      the last of the road
//   hollow       where she kneels
//   hanging      the hanging snow
//   windend      where the wind stops
//   oldroad      the stone nobody living has read
//   northgate    two towers, and the guards nobody came to relieve
//
// Past the gate nothing is generated: the wall it stands in runs on east and west without end
// (`northWall` in data/frontier.ts).

import type { Cond, RoomDef, ThingDef } from '../../../engine/types';
import { FEASTING } from '../big';
import { far } from './far';

/** The word has ended: the snow has come down, and there is weather again. */
const BROKEN: Cond = { flag: 'winter.broken' };
const HELD: Cond = { not: BROKEN };

/** The same white ground and white sky all the way: the mountains are behind, here. */
const waste = (hz: number, seed: number): RoomDef['scene']['layers'] => [{ t: 'whiteout', horizon: hz }, { t: 'mountains', base: hz + 3, height: 12, seed, far: true }, { t: 'snow', from: hz + 2 }];

/** Either side of the road, past the gate: there is nothing there to go to, and no ground to go to it over. */
const offRoad = 'Off the flags of the road there is no bottom to it. You go in to the thigh, and then deeper, and climb back.';
const offRoadHung: NonNullable<RoomDef['shut']>['e'] = [{ if: [HELD], text: 'Off the road the snow hangs as close as a wall, and every flake of it is as fixed as a nail. There is no going that way.' }, { text: 'Off the flags of the road there is no bottom to it. You go in to the thigh, and then deeper, and climb back.' }];

/** Nothing burns in the still country, and the coal will not wake. */
const noFire = (ids: string[]): RoomDef['rules'] => [
  { on: ['light', 'light *', 'use flint', 'use flint *', 'cast flame'], aim: { at: 'light a fire', use: '', nouns: ['hearth', 'woodpile', 'camp', 'torch', 'lamp', 'candle', 'self'], quiet: true }, if: [HELD], do: [{ say: 'Nothing will burn here. You strike the steel, and the sparks hang in the air like little red seeds, and go dark where they hang.' }] },
  { on: ['warm', 'warm *'], if: [HELD], do: [{ say: 'There is nothing here to be warm by, and there has not been for a very long time.' }] },
  { on: ['listen', 'listen *'], if: [HELD, { at: ids }], do: [{ say: 'Nothing. No wind. You can hear your own eyelids.' }] },
];

/** The dead who came up the road as far as the gate, standing along the foot of the wall on either side of it. */
const WALLDEAD: NonNullable<RoomDef['scene']['when']>[number]['props'] & object = [28, 41, 57, 66, 80, 241, 254, 263, 279, 292].map((x, k) => ({ t: 'folk', x, y: 121 + ((k * 3) % 5), v: 'idle-up', seed: 9 }));

const stillSky = (held: string, broken: string): ThingDef => ({ id: 'sky', nouns: ['sky', 'weather', 'mountain'], x: 160, y: 60, reach: 400, look: held, lookWhen: [{ if: [BROKEN], look: broken }] });

/** The guards had the ring and the word both, which is what they were waiting for; or only the word, in a game begun before they knew it for that. */
const RELIEVED: Cond = { flag: 'gate.relieved' };
export const northgate: RoomDef = {
  id: 'northgate',
  mark: 'gate',
  music: 'barrow',
  name: 'The Gate',
  look: 'The last wall you can see runs right across the north, and in the one gap in it stands a gate: two square towers, and no doors between them. In the gap, in a row, stand dead men in old mail of a make you have never seen. They are frost to the bone, and still at their posts. On either side of the towers, all along the foot of the wall, more of the dead are standing with their faces to the rock.',
  lookWhen: [
    { if: [BROKEN], look: 'Two square towers stand in the one gap in the north wall, and the road runs between them. The doors of the towers stand open. Inside, the dead guards are sitting with their backs against the stones, all in a row, like men at the end of a long watch. Along the foot of the wall the rest of the dead have sat down where they stood. There is a thin rain.' },
    { if: [RELIEVED], look: 'Two square towers stand in the one gap in the north wall, and the road between them is open. Four spears stand against the towers. Inside, in the dark, the guards have sat down. Along the foot of the wall on either side the dead still stand with their faces to the rock. Past the gate the old road goes on north, and there is no track on it.' },
    { if: [{ flag: 'gate.open' }], look: 'Two square towers stand in the one gap in the north wall, and the road between them is open. The guards have gone back into the dark of their towers. Along the foot of the wall on either side the dead still stand with their faces to the rock. Past the gate the old road goes on north, and there is no track on it.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 60, walkTop: 112,
    layers: [...far(60, 601), { t: 'path', w: 12, pts: [[160, 172], [160, 150], [156, 138], [96, 131], [20, 129]] }, { t: 'path', w: 9, pts: [[160, 146], [172, 137], [224, 131], [300, 129]] }, { t: 'tufts', count: 8, seed: 604 }],
    props: [
      { t: 'oldroad', x: 160, y: 142, h: 60, w: 26 },
      { t: 'scarp', x: 0, y: 0, v: 'n', w: 64, seed: 61 },
      { t: 'tower', x: 112, y: 122, w: 40, h: 96, seed: 62 },
      { t: 'tower', x: 208, y: 122, w: 40, h: 96, seed: 63 },
      { t: 'boulder', x: 52, y: 150, r: 9, seed: 605 },
      { t: 'boulder', x: 272, y: 156, r: 7, seed: 606 },
      { t: 'deadtree', x: 292, y: 140, h: 44, seed: 607 },
    ],
    // After the thaw, the guards are to be seen sitting just inside the doors, and the dead along
    // the wall sitting where they stood.
    when: [
      { if: [BROKEN], props: [{ t: 'folk', x: 113, y: 123, v: 'sit-down', seed: 8, lit: 0.55 }, { t: 'folk', x: 209, y: 123, v: 'sit-down', seed: 8, lit: 0.55 }, ...WALLDEAD.map((p) => ({ ...p, v: 'sit-up' }))] },
      { if: [HELD], props: WALLDEAD },
      { if: [RELIEVED], props: [{ t: 'spears', x: 95, y: 125 }, { t: 'spears', x: 222, y: 124 }] },
    ],
  },
  exits: { n: 'oldroad' },
  holds: { n: 'The dead guards close the way, shoulder to shoulder, with their spears up.' },
  spawns: [
    { id: 'guard1', kind: 'gateguard', x: 136, y: 128, level: 1, if: [{ not: { flag: 'gate.open' } }] },
    { id: 'guard2', kind: 'gateguard', x: 152, y: 132, level: 1, if: [{ not: { flag: 'gate.open' } }] },
    { id: 'guard3', kind: 'gateguard', x: 168, y: 132, level: 1, if: [{ not: { flag: 'gate.open' } }] },
    { id: 'guard4', kind: 'gateguard', x: 184, y: 128, level: 1, if: [{ not: { flag: 'gate.open' } }] },
  ],
  things: [
    {
      id: 'gate', nouns: ['gap', 'tower', 'door'], x: 160, y: 118, reach: 400, look: 'Two square towers of fitted stone, with a road between them and a dark doorway in the foot of each. Whoever built them built to last.',
      lookWhen: [{ if: [BROKEN], look: 'Two square towers of fitted stone. Their doors stand open, and water is running down the walls.' }],
    },
    {
      id: 'watch', nouns: ['guard'], x: 160, y: 124, reach: 400, hidden: true,
      look: 'They are inside the towers, in the dark, where the word sent them. You can see the shine of frost in there, in a row, and it does not move.',
      lookWhen: [
        { if: [BROKEN, RELIEVED], look: 'The dead guards are sitting with their backs against the stones, all in a row, with their hands open on their knees. Their spears are outside, where they left them for the next man.' },
        { if: [BROKEN], look: 'The dead guards are sitting with their backs against the stones, all in a row, with what is left of their spears across their knees, like men at the end of a long watch.' },
        { if: [RELIEVED], look: 'They are inside the towers, sitting in a row along the wall, with their hands open on their knees. One of them has taken his helmet off.' },
      ],
    },
    { id: 'wall', nouns: ['scarp', 'mountain'], x: 160, y: 100, reach: 400, look: 'Sheer rock, east and west as far as you can see, and nothing but this one gap in it. There is no other wall beyond it, only a sky of a different white.' },
    { id: 'snow', nouns: ['snow', 'ground', 'path'], x: 160, y: 150, reach: 400, look: 'The old road, under the snow, running up to the gate. A great many feet have come up it, and every track turns off short of the towers and goes along under the wall, east or west. Not one goes between them.' },
    {
      id: 'walldead', nouns: ['wight'], x: 52, y: 124, reach: 400,
      look: 'Men and women, old and young, in the clothes they died in, with frost in their hair. They came up the road as far as the towers, and no further, and stand along the foot of the wall with their faces to the rock, as near to it as they can get. Not one of them turns its head.',
      lookWhen: [{ if: [BROKEN], look: 'They have sat down along the foot of the wall where they stood, with their faces to the rock and their hands in their laps. The frost is going out of their hair.' }],
    },
    stillSky('North of the wall the sky is very white, and very even. Nothing moves in it. You can stand here and see where the wind stops.', 'There is weather over the wall: cloud, moving, and rain coming out of it.'),
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.northgate' } }], do: [{ set: 'seen.northgate' }, { score: 5, id: 'seen.northgate' }] },
    {
      enter: true, if: [{ not: { flag: 'gate.open' } }, { not: { flag: 'gate.met' } }, { not: { flag: 'goal.gate' } }],
      do: [{ set: 'gate.met' }, { say: 'There is a gate at the end of the road: two square towers in a gap in the last wall you can see, and between them, in a row, dead men in old mail. They are frost to the bone, and still at their posts, like men waiting to be relieved.\n\nWhen you come up the road they turn their heads all together to look at you, and lift what is left of their spears.' }],
    },
    {
      enter: true, if: [{ not: { flag: 'gate.open' } }, { not: { flag: 'gate.met' } }],
      do: [{ set: 'gate.met' }, { say: 'The gate is where Fenn said it would be: two square towers in a gap in the last wall you can see, and between them, in a row, dead men in old mail. They are frost to the bone, and still at their posts, like men waiting to be relieved.\n\nWhen you come up the road they turn their heads all together to look at you, and lift what is left of their spears.' }],
    },
    { on: 'orun', do: [{ say: "ORUN. The road goes clear, a long way down. On top it is trodden hard, by feet that come up to the towers and turn aside. Under all of those are two lines of prints that go straight on between them: a woman's, long in the stride, and a child's." }] },
    { enter: true, if: [{ flag: 'gate.open' }], do: [{ show: 'watch' }] },
    // The sun's name turns them; it does not relieve them. With the ring, it is the word whoever posted them stands them down with.
    {
      on: 'sol', if: [{ not: { flag: 'gate.open' } }, { not: { has: 'ring' } }],
      do: [
        { set: 'gate.asked' },
        { say: 'You say the sun\'s name.\n\nThey cannot bear it. They turn their faces from it, all together. And when the word has gone out of the air they turn them back, and are standing where they stood.\n\nThe nearest of them is looking at your hand. There is nothing on it.' },
      ],
    },
    {
      on: 'sol', if: [{ not: { flag: 'gate.open' } }],
      do: [
        { say: 'You say the sun\'s name.' },
        { set: 'gate.open' }, { set: 'gate.relieved' }, { run: 'guardsGo' }, { show: 'watch' }, { sound: 'gate' }, { score: 10, id: 'gate.open' }, { quest: 'north', stage: 4 },
        { say: 'They cannot bear it, and they stand there and bear it. The row shakes from one end to the other, and not one face turns away.\n\nThe nearest has his eyes on the ring. His jaw works, and out of him, in a voice like ice settling, comes the same word back: all of it. Then he stands his spear against the tower, upright, where the next man will find it.\n\nThe others stand theirs beside it. They go in out of the road, two to each tower, and you hear them sit down. The road between is open.' },
      ],
    },
    // A gate opened before the guards knew the word for what it was: it can still be said to them again.
    {
      on: ['sol', 'relieve', 'relieve guard', 'relieve wight', 'give ring', 'give ring guard', 'give ring wight', 'give ring gap'], if: [{ flag: 'gate.open' }, { not: RELIEVED }, { has: 'ring' }, { knows: 'word:sol' }, HELD],
      do: [{ set: 'gate.relieved' }, { say: 'You stand in the doorway, hold up the ring where they can see it, and say the sun\'s name again, quietly, the way you would to somebody you were letting go home.\n\nThey turn round from the wall. The nearest says the word back to you, all of it. They come out past you one at a time and stand their spears against the towers, and go in again, and sit down.' }],
    },
    // What the gate makes a person want to try. Only somebody who posted them could stand them down.
    { on: ['relieve', 'relieve guard', 'relieve wight', 'shout', 'shout guard', 'shout wight'], if: [BROKEN], do: [{ say: 'They are sitting down, with their spears across their knees. Nobody needs to tell them anything now.' }] },
    { on: ['give ring', 'give ring guard', 'give ring wight', 'give ring gap'], if: [{ has: 'ring' }, RELIEVED], do: [{ say: 'You hold it up in the doorway. The nearest looks at it, and goes on sitting. He has had his orders.' }] },
    { on: ['take spear', 'pull spear', 'use spear', 'attack spear'], if: [RELIEVED], do: [{ say: 'They have been left for the next man, and you are not the next man. You leave them where they stand.' }] },
    { on: ['relieve', 'relieve guard', 'relieve wight', 'shout', 'shout guard', 'shout wight'], if: [RELIEVED], do: [{ say: 'They have been told once, and it was enough.' }] },
    { on: ['relieve', 'relieve guard', 'relieve wight', 'shout', 'shout guard', 'shout wight'], if: [{ flag: 'gate.open' }], do: [{ say: 'They are in the dark of their towers, facing the wall. Whatever you tell them now, they are not listening for it.' }] },
    // The ring is what they are waiting for, and it is not enough by itself: whoever posted them
    // stood them down with a word as well.
    {
      on: ['give ring', 'give ring guard', 'give ring wight', 'give ring gap'], if: [{ has: 'ring' }, { not: { flag: 'gate.open' } }],
      do: [{ set: 'gate.shown' }, { say: 'You hold up your hand with the ring on it.\n\nEvery head in the row turns to it. The nearest of them comes a step out of the row and bends to it, close, the way a clerk looks at a seal. Then he straightens and looks at your face, and then at your mouth, and waits. When nothing comes he steps back into his place and lifts his spear.' }],
    },
    { on: ['give ring', 'give ring guard', 'give ring wight', 'give ring gap'], if: [{ has: 'ring' }, { flag: 'gate.open' }], do: [{ say: 'There is nobody left in the gap to hold it up to. They are in their towers, and have done with rings.' }] },
    { on: ['give * guard', 'give * wight'], if: [{ not: { flag: 'gate.open' } }], do: [{ say: 'He does not look at it. He is looking at your hand.' }] },
    { on: ['relieve', 'relieve guard', 'relieve wight', 'shout', 'shout guard', 'shout wight'], if: [{ has: 'ring' }, { flag: 'gate.shown' }], do: [{ say: 'You hold up the ring and tell them they are relieved. The nearest looks at it a long while. His jaw works, and a sound comes out of him like ice settling: the start of a word, as if he were waiting for you to say the rest of it. Then he lifts his spear again.' }] },
    { on: ['relieve', 'relieve guard', 'relieve wight', 'shout', 'shout guard', 'shout wight'], if: [{ has: 'ring' }], do: [{ say: 'You tell them they are relieved. The nearest looks at the ring on your hand, and lifts his spear all the same.' }] },
    { on: ['relieve', 'relieve guard', 'relieve wight', 'shout', 'shout guard', 'shout wight'], do: [{ say: 'You tell them they are relieved. They come on all the same.' }] },
    { on: 'sol', if: [BROKEN], do: [{ say: 'SOL. In the towers nobody stirs. They sit with their heads against the stone.' }] },
    { on: 'sol', if: [RELIEVED], do: [{ say: 'SOL. In the dark of the towers somebody says it back, under his breath, and nobody gets up.' }] },
    { on: 'sol', do: [{ say: 'SOL. In the dark of the towers there is a sound like a row of men turning their faces to the wall.' }] },
    { on: 'iska', if: [{ not: { flag: 'gate.open' } }], do: [{ say: 'ISKA. They stop where they stand; but they were not going anywhere. When the word lets go of them they are exactly as they were.' }] },
    { on: 'veth', if: [{ not: { flag: 'gate.open' } }], do: [{ say: 'VETH. It throws the nearest of them back a spear\'s length. They get up, without hurry, and walk back to their places in the row.' }] },
    { on: ['enter tower', 'enter door', 'open door', 'climb tower', 'knock door'], if: [BROKEN], do: [{ say: 'You stand in the doorway a moment. They are sitting in a row along the wall, and one of them has let his head go back against the stone. You do not go in.' }] },
    { on: ['open gap', 'push gap', 'open', 'push door'], if: [{ not: { flag: 'gate.open' } }], do: [{ say: 'There is no door in it to open. It is a gap, and they are what shuts it. It is they who would have to be got to stand aside.' }] },
    { on: ['enter tower', 'enter door', 'open door', 'climb tower', 'knock door'], do: [{ say: 'The doorways are dark, and what is in the dark belongs there. You stay on the road.' }] },
    { on: ['climb scarp', 'climb gap', 'climb'], do: [{ say: 'The rock is sheer and glazed with ice. There is no way up it. There is the gate.' }] },
    { on: ['attack wight', 'push wight', 'pull wight', 'take wight', 'talk wight', 'pet wight'], if: [BROKEN], do: [{ say: 'They have sat down, and they have earned it. You let them be.' }] },
    { on: ['attack wight', 'push wight', 'pull wight', 'take wight', 'talk wight', 'pet wight'], do: [{ say: 'You take the nearest of them by the shoulder and try to turn it round. It is like trying to turn a post. When you let go, it is facing the rock again, as near to it as it can get.' }] },
  ],
};

export const oldroad: RoomDef = {
  id: 'oldroad',
  mark: 'stone',
  music: 'barrow',
  name: 'The Old Road',
  look: 'Beyond the gate the old road runs on north, straight, under snow that nobody has trodden. At the side of it there is a stone, with a rune on it worn nearly smooth. The wall and its two towers are behind you. Ahead, the sky is white, and even, and very quiet.',
  lookWhen: [
    { if: [BROKEN], look: 'The old road runs north from the gate, under snow that is going grey and soft, with the flags showing through in places. At the side of it stands a stone with a worn rune. There is a wind, and it has rain in it.' },
    { if: [{ flag: 'road.prints' }], look: 'Beyond the gate the old road runs on north, straight. At the side of it there is a stone, with a rune on it worn nearly smooth. Under the snow of the road, many winters down, there are footprints: a woman\'s, and a child\'s. They go north.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 62, walkTop: 92,
    layers: [...waste(62, 611), { t: 'tufts', count: 6, seed: 614 }],
    props: [
      { t: 'boulder', x: 40, y: 150, r: 7, seed: 615 },
      { t: 'boulder', x: 286, y: 132, r: 9, seed: 616 },
      { t: 'deadtree', x: 60, y: 118, h: 40, seed: 617 },
    ],
    when: [
      { if: [HELD], props: [{ t: 'oldroad', x: 160, y: 208, h: 142 }] },
      { if: [BROKEN], props: [{ t: 'oldroad', x: 160, y: 208, h: 142, v: 'flags' }] },
      { if: [{ not: { knows: 'word:orun' } }], props: [{ t: 'stone', x: 214, y: 134, h: 42, v: 'a', seed: 9 }] },
      { if: [{ knows: 'word:orun' }], props: [{ t: 'stone', x: 214, y: 134, h: 42, v: 'a', seed: 9, lit: 1 }] },
      { if: [{ flag: 'road.prints' }, HELD], props: [{ t: 'prints', x: 138, y: 173, x1: 150, y1: 94, v: 'boots', seed: 7, lit: 3 }, { t: 'prints', x: 182, y: 173, x1: 170, y1: 94, v: 'small', seed: 8, lit: 2 }] },
    ],
  },
  exits: { s: 'northgate', n: 'windend' },
  shut: { e: offRoad, w: offRoad },
  haven: true,
  things: [
    { id: 'stone', nouns: ['menhir', 'rune'], x: 214, y: 136, reach: 34, try: ['read rune'], look: 'A standing stone at the side of the old road, with a rune on it worn nearly smooth by weather. There is no mark in the snow at its foot.' },
    {
      id: 'prints', nouns: ['tracks'], x: 160, y: 166, reach: 60, hidden: true,
      look: 'Footprints, under the snow of the road, many winters down. A woman\'s, long in the stride. And beside them, wandering from one side of the road to the other, as a child goes who has been walking a long time: a child\'s. They come up the road from the gate behind you, and go on north.',
      lookWhen: [{ if: [BROKEN], look: 'The thaw has let the old snow down, layer after layer, and the footprints are going with it. In a day they will be water.' }],
    },
    { id: 'road', nouns: ['path', 'snow', 'ground'], x: 160, y: 150, reach: 400, look: 'A road, flagged, by the feel of it underfoot, and as wide as a cart. It runs north as straight as a rule. Somebody meant people to go this way, once.' },
    { id: 'wall', nouns: ['scarp', 'gap', 'tower'], x: 160, y: 168, reach: 400, look: 'The wall and the two towers of the gate, behind you, seen from the side that nobody sees them from.' },
    stillSky('White, and even, from the wall to the edge of seeing. There is less wind here than there was at the gate. A little further on, by the look of it, there is none.', 'Cloud, low and grey, going south in a hurry.'),
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.oldroad' } }], do: [{ set: 'seen.oldroad' }, { score: 3, id: 'seen.oldroad' }] },
    { enter: true, if: [{ flag: 'road.prints' }], do: [{ show: 'prints' }] },
    {
      on: ['read menhir', 'read rune', 'pet menhir', 'pet rune', 'look rune'], if: [{ near: 'stone' }, { not: { knows: 'word:orun' } }],
      do: [
        { teach: 'word:orun' }, { run: 'study', arg: 40 }, { sound: 'word' }, { score: 10, id: 'word.orun' },
        { say: 'You read the worn rune, and stand in the road for a while with your hand on the stone, thinking about Fenn, and sixty years, and this on the far side of a gate he turned back from.\n\nThe word is ORUN. It shows what is hidden.' },
        { note: 'Tip: ORUN is on the buttons now. It can be typed, too.' },
      ],
    },
    { on: ['read menhir', 'read rune', 'pet menhir', 'pet rune'], if: [{ near: 'stone' }], do: [{ say: 'The rune glows faintly now. It has given you what it had.' }] },
    { on: ['read menhir', 'read rune', 'pet menhir', 'pet rune'], do: [{ say: 'You are not close enough.' }] },
    {
      on: 'orun', if: [{ not: { flag: 'road.prints' } }],
      do: [
        { say: 'You say it at the road.' },
        { set: 'road.prints' }, { show: 'prints' }, { score: 5, id: 'road.prints' }, { quest: 'north', stage: 5 },
        { say: 'The snow on the road thins like breath on cold glass. You can see down into it, layer under layer, a fine grey line between each winter\'s snow and the next, like the rings in a cut log; more of them than you can count. Under them all there are footprints. A woman\'s, long-strided, and beside them, wandering from side to side, a child\'s. They come up the road from the gate behind you and go on north, the way you are going.' },
      ],
    },
    { on: 'orun', do: [{ say: 'ORUN. The footprints are as they were: hers, long in the stride, and the small ones beside them, wandering. North.' }] },
    { on: ['follow tracks', 'follow'], if: [{ flag: 'road.prints' }], do: [{ say: 'They go north, up the middle of the road. So does the road.' }] },
    ...noFire(['oldroad'])!.slice(1, 2),
  ],
};

export const windend: RoomDef = {
  id: 'windend',
  mark: 'open',
  music: 'barrow',
  name: 'Where the Wind Stops',
  hung: 50,
  look: 'The wind has stopped. Here and there a flake of snow hangs in the air at the height of your face, fixed, so that you have to go round it. To the north they hang thicker, and thicker, until there is a wall of them. Beyond, at the very edge of seeing, there are towers, and the roofs of a town under the snow, and no smoke over any of it.',
  lookWhen: [
    { if: [BROKEN], look: 'Snow is coming down, big and wet and slow, and the wind is blowing it sideways. You walk out of the hanging country into wind. A long way north there are towers, and the roofs of a town, going grey as the snow slides off them.' },
    { if: [{ flag: 'still.path1' }], look: 'The wind has stopped. Flakes of snow hang in the air, fixed, each where it was. To the north they hang as thick as a wall; and through the wall goes a path as wide as you are, where a word pushed them aside. Beyond, at the very edge of seeing, there are towers, and the roofs of a town.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 58, walkTop: 86,
    layers: [...waste(58, 621), { t: 'tufts', count: 4, seed: 624 }],
    props: [
      { t: 'boulder', x: 70, y: 140, r: 8, seed: 625 },
      { t: 'deadtree', x: 262, y: 128, h: 46, seed: 626 },
    ],
    // Her footprints and the small ones beside them, going north; the town at the very edge of
    // seeing; and the snow, stopped, thickening north into a wall.
    when: [
      { if: [HELD], props: [{ t: 'town', x: 178, y: 59, w: 70, seed: 4 }, { t: 'prints', x: 150, y: 172, x1: 158, y1: 99, v: 'boots', seed: 3, lit: 2 }, { t: 'prints', x: 168, y: 172, x1: 163, y1: 99, v: 'small', seed: 4, lit: 2 }] },
      { if: [HELD, { not: { flag: 'still.path1' } }], props: [{ t: 'hangsnow', x: 0, y: 100, h: 100, v: 'wall', seed: 3 }] },
      { if: [HELD, { flag: 'still.path1' }], props: [{ t: 'hangsnow', x: 0, y: 100, h: 100, v: 'wall', w: 26, r: 60, seed: 3 }] },
      { if: [BROKEN], props: [{ t: 'town', x: 178, y: 59, w: 70, seed: 4, v: 'thaw' }] },
    ],
  },
  exits: { s: 'oldroad', n: 'hanging' },
  shut: { e: offRoadHung, w: offRoadHung },
  haven: true,
  zones: [{ id: 'curtain', x0: 0, y0: 86, x1: 320, y1: 100 }],
  things: [
    {
      id: 'flakes', nouns: ['snow'], x: 160, y: 110, reach: 400, look: 'Each flake hangs where it was when it stopped: not falling, not drifting. You put out a hand, and they do not move aside for it. They are as fixed as nails. To the north they are so thick that there is no going between them.',
      lookWhen: [
        { if: [BROKEN], look: 'Snow. It falls, and lands, and lies there, and after a while it melts. You stand and watch it do that for a long time.' },
        { if: [{ flag: 'still.path1' }], look: 'The path your word made stands open through the hanging snow, as wide as you are, its walls as fixed as the rest. It does not close.' },
      ],
    },
    { id: 'town', nouns: ['village', 'tower', 'roof'], x: 160, y: 60, reach: 400, sight: 'fartown', look: 'Towers, and the roofs of a town under the snow, a long way off. No smoke over any of it. The snow hangs over it, as it hangs here.', lookWhen: [{ if: [BROKEN], look: 'A town, a long way off, with the snow sliding from its roofs. There is still no smoke over it.' }] },
    { id: 'tracks', nouns: ['tracks', 'path', 'ground'], x: 160, y: 150, reach: 400, look: 'The footprints go on, north. They are nearer the top of the snow here. Less has fallen on them.', lookWhen: [{ if: [BROKEN], look: 'Wet snow, with your own prints in it and nobody else\'s.' }] },
    stillSky('White, and still. There is no weather in it at all.', 'Grey, and low, and moving. It is the best sky you have ever seen.'),
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.windend' } }], do: [{ set: 'seen.windend' }, { score: 3, id: 'seen.windend' }] },
    {
      enter: true, if: [HELD, { not: { flag: 'still.told' } }, { flag: 'tower.still' }],
      do: [{ set: 'still.told' }, { say: 'You know when you have come into it, because the wind stops.\n\nIt does not die down. It stops, the way the snow stopped at the watchtower. A little further on, the snow stops too, and hangs. At first it is only a few flakes here and there, fixed in the air at the height of your face, so that you have to go round them. Between them, a long way ahead, at the very edge of seeing, there are towers, and the roofs of a town under the snow, and no smoke over any of it.' }],
    },
    {
      enter: true, if: [HELD, { not: { flag: 'still.told' } }],
      do: [{ set: 'still.told' }, { say: 'You know when you have come into it, because the wind stops.\n\nIt does not die down. It stops. A little further on, the snow stops too, and hangs. At first it is only a few flakes here and there, fixed in the air at the height of your face, so that you have to go round them. Between them, a long way ahead, at the very edge of seeing, there are towers, and the roofs of a town under the snow, and no smoke over any of it.' }],
    },
    {
      enter: true, if: [BROKEN, { not: { flag: 'still.rain' } }],
      do: [{ set: 'still.rain' }, { say: 'You walk out of the hanging country into wind, and out of the wind into a thin rain. It is going south faster than you can walk.' }],
    },
    // Somebody who has not got the word that pushes is told where it is, and the map shows the way.
    { zone: 'curtain', if: [HELD, { not: { flag: 'still.path1' } }, { not: { knows: 'word:veth' } }], do: [{ goto: 'windend', x: 160, y: 112, dir: 'up' }, { say: 'Here the snow hangs as thick as a wall: a whole sky of it, stopped in the middle of falling. You put your shoulder to it. It does not give. Each flake is as fixed as a nail, and will not be gone round, and will not move aside.' }, { set: 'goal.veth', to: 'ridge' }, { note: 'VETH would push it aside. Its stone is on the West Ridge, marked on your map.' }] },
    { zone: 'curtain', if: [HELD, { not: { flag: 'still.path1' } }], do: [{ goto: 'windend', x: 160, y: 112, dir: 'up' }, { say: 'Here the snow hangs as thick as a wall: a whole sky of it, stopped in the middle of falling. You put your shoulder to it. It does not give. Each flake is as fixed as a nail, and will not be gone round, and will not move aside.' }, { note: 'It wants pushing aside by something stronger than a shoulder.' }] },
    {
      on: 'veth', if: [HELD, { not: { flag: 'still.path1' } }],
      do: [{ set: 'still.path1' }, { sound: 'part' }, { score: 3, id: 'still.path1' }, { say: 'You say VETH, and it pushes a path open through the hanging snow: the flakes go aside like a crowd, and stay where they are pushed. You can walk down it.' }],
    },
    { on: 'veth', if: [HELD], do: [{ say: 'VETH. The path is open already. The word goes down it, and you do not hear it come to anything.' }] },
    { on: 'iska', if: [HELD], do: [{ say: 'ISKA. You say it, and nothing changes. It is like pouring a cup of water into a lake. The warmth goes out of your hands just the same.' }] },
    { on: 'sol', if: [HELD], do: [{ say: 'SOL. For the length of the word there are shadows: yours, and ten thousand small ones, one under every hanging flake. Then they are gone, and nothing has moved.' }] },
    { on: 'orun', if: [HELD], do: [{ say: 'ORUN. The footprints show, a hand\'s depth under the snow here and no more: hers, and the small ones, which have begun to drag.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The wet snow goes clear, all the way down to the road. There are no footprints left in it but yours.' }] },
    { on: ['push snow', 'attack snow', 'take snow', 'pet snow'], if: [HELD], do: [{ say: 'You take hold of a flake between finger and thumb. It is like taking hold of a nail driven into the air. It does not come.' }] },
    ...noFire(['windend'])!,
  ],
};

export const hanging: RoomDef = {
  id: 'hanging',
  mark: 'open',
  music: 'barrow',
  // Her word, from the north, once there is a way through to it.
  hears: [{ s: 'whisper', x: 160, y: 40, every: [14, 14], vol: 0.3, half: 120, if: [HELD, { flag: 'still.path2' }] }],
  name: 'The Hanging Snow',
  hung: 420,
  look: 'It is all of it now: a whole sky of snow, stopped in the middle of falling, so thick that you cannot see your own feet. A raven hangs above you with its wings half open, at the top of a beat. The footprints go on. You are walking in a path as wide as you are, and it ends just ahead.',
  lookWhen: [
    { if: [BROKEN], look: 'Snow is falling: only falling, and a wind is taking it. Where the raven hung there is nothing but air. The footprints you followed are gone under it; your own are filling as you look.' },
    { if: [{ flag: 'still.path2' }], look: 'A whole sky of snow hangs round you, stopped, so thick that you cannot see your own feet; and through it, north, goes the path your word made. A raven hangs above you with its wings half open. From up the path comes a small dry sound, over and over, with no space at all between one and the next.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 54, walkTop: 86,
    layers: [...waste(54, 631)],
    props: [{ t: 'boulder', x: 250, y: 150, r: 7, seed: 635 }],
    // The raven at the top of its wingbeat; the town, nearer, through the snow; her prints going
    // on, deeper, and the small ones stopping.
    when: [
      { if: [HELD], props: [{ t: 'town', x: 150, y: 55, w: 88, seed: 4 }, { t: 'raven', x: 204, y: 40 }, { t: 'prints', x: 151, y: 173, x1: 158, y1: 99, v: 'boots', seed: 5, lit: 3 }, { t: 'prints', x: 168, y: 173, x1: 165, y1: 141, v: 'small', seed: 6, lit: 2 }] },
      { if: [HELD, { not: { flag: 'still.path2' } }], props: [{ t: 'hangsnow', x: 0, y: 100, h: 100, v: 'wall', seed: 5 }, { t: 'hangsnow', x: 0, y: 172, h: 60, w: 26, r: 56, seed: 6 }] },
      { if: [HELD, { flag: 'still.path2' }], props: [{ t: 'hangsnow', x: 0, y: 100, h: 100, v: 'wall', w: 26, r: 56, seed: 5 }, { t: 'hangsnow', x: 0, y: 172, h: 60, w: 26, r: 56, seed: 6 }] },
      { if: [BROKEN], props: [{ t: 'town', x: 150, y: 55, w: 88, seed: 4, v: 'thaw' }] },
    ],
  },
  exits: { s: 'windend', n: 'hollow' },
  shut: { e: offRoadHung, w: offRoadHung },
  haven: true,
  zones: [{ id: 'curtain', x0: 0, y0: 86, x1: 320, y1: 100 }],
  things: [
    {
      id: 'raven', nouns: ['raven'], x: 160, y: 70, reach: 400, look: 'A raven, hanging in the air above the road with its wings half open, at the top of a beat. One eye is toward you. It does not move.',
      lookWhen: [{ if: [BROKEN], look: 'Gone. It dropped out of the air when the snow did, and caught itself, and went off north, complaining.' }],
    },
    {
      id: 'tracks', nouns: ['tracks', 'path', 'ground'], x: 160, y: 140, reach: 400,
      look: 'The footprints are on top of the snow now, sharp at the edges, as if they had been made this morning. Here, a long way short of the town, the small ones stop. The large ones go on, deeper, as if she was carrying something.',
      lookWhen: [{ if: [BROKEN], look: 'Wet snow, falling into wet snow. Nothing is written in it but you.' }],
    },
    {
      id: 'flakes', nouns: ['snow'], x: 160, y: 110, reach: 400, look: 'It hangs so thick that the air is more snow than air. None of it is falling.',
      lookWhen: [{ if: [BROKEN], look: 'Snow. It comes down, and the wind takes it.' }],
    },
    { id: 'town', nouns: ['village', 'tower', 'roof'], x: 160, y: 55, reach: 400, sight: 'fartown', look: 'Nearer now, between one hanging flake and the next: towers, and roofs. There is still no smoke.' },
    stillSky('You cannot see it. There is only the snow, hanging, as far up as you can look.', 'There is a sky again. It is grey, and it is moving.'),
  ],
  rules: [
    // The walk home, the first time anybody leaves the hollow after the winter has broken: told, not walked.
    {
      enter: true, if: [BROKEN, { not: { flag: 'hollow.left' } }],
      do: [
        { set: 'hollow.left' }, { set: 'home.walked' }, { set: 'still.rain' }, { run: 'rest' },
        { set: 'thaw.home' }, { set: 'hall.thaw' }, { set: 'north.news', to: FEASTING },
        { say: 'Fourteen days, on foot. The thaw goes south ahead of you, and you follow it down, and every stream you walked over on the way up has to be waited for. All along the old road, and the roads after it, the dead are sitting at the side of the way, facing north, and not one of them gets up. The snow goes grey, and then goes to water.' },
        { goto: 'village', x: 160, y: 120, dir: 'down', said: 'At last you come over the lip of the valley, and down into Hollowmere. There is a noise coming from the hall.' },
      ],
    },
    { enter: true, if: [{ not: { flag: 'seen.hanging' } }], do: [{ set: 'seen.hanging' }, { score: 3, id: 'seen.hanging' }] },
    {
      enter: true, if: [HELD, { not: { flag: 'still.deep' } }],
      do: [{ set: 'still.deep' }, { say: 'Then it is all of it: a whole sky of snow, stopped in the middle of falling, so thick that you cannot see your own feet. A raven hangs above you with its wings half open, at the top of a beat.\n\nThe footprints go on, nearer the top of the snow now, and then on top of it, sharp at the edges, as if they had been made this morning. After a while, a long way short of the town, the small ones stop, and the large ones go on deeper, as if she was carrying something.' }],
    },
    { zone: 'curtain', if: [HELD, { not: { flag: 'still.path2' } }], do: [{ goto: 'hanging', x: 160, y: 112, dir: 'up' }, { say: 'The path your word made ends here, in a wall of hanging snow. It does not give. When your tongue is ready, you will have to say it again.' }] },
    {
      on: 'veth', if: [HELD, { not: { flag: 'still.path2' } }],
      do: [{ set: 'still.path2' }, { sound: 'part' }, { score: 3, id: 'still.path2' }, { say: 'VETH. The snow goes aside, and stays aside, and the path runs on north.\n\nThen you hear it, before you see anything: a small dry sound, over and over, like ice settling in a cold night, with no space at all between one and the next.' }],
    },
    { on: 'veth', if: [HELD], do: [{ say: 'VETH. The path is open. Up it, the small dry sound does not miss a beat.' }] },
    { on: 'iska', if: [HELD], do: [{ say: 'ISKA. Yours goes into the word that is already being said here, and is lost in it. The raven does not so much as settle a feather.' }] },
    { on: 'sol', if: [HELD], do: [{ say: 'SOL. For the length of the word the hanging snow is lit from inside, every flake of it, like a room full of candles. Then it is white again, and nothing has moved.' }] },
    { on: 'orun', if: [HELD], do: [{ say: 'ORUN. There is nothing hidden here. The prints are on the top of the snow, plain as writing: where the small ones stop, and the large ones sink.' }] },
    { on: ['listen', 'listen *'], if: [HELD, { flag: 'still.path2' }], do: [{ say: 'A small dry sound, over and over, like ice settling in a cold night, with no space at all between one and the next. It is a voice. It is saying one word.' }] },
    { on: ['take raven', 'pet raven', 'push raven', 'attack raven', 'talk raven'], if: [HELD], do: [{ say: 'It hangs a little higher than you can reach. Its eye does not follow you. It is looking at something a long way off, that you cannot see.' }] },
    { on: ['push snow', 'attack snow', 'take snow', 'pet snow'], if: [HELD], do: [{ say: 'It is like pushing at a wall of nails.' }] },
    ...noFire(['hanging'])!,
  ],
};

/** "The woman" here can only mean one person, and rules for her answer to it as well as to her own name. */
const her = (patterns: string[]): string[] => patterns.flatMap((p) => (p.includes('kneeler') ? [p, p.replace('kneeler', 'woman')] : [p]));

const GIVE = her(['give ember', 'give ember kneeler', 'use ember kneeler', 'drop ember', 'give ember boy']);
const TAKE = ['take boy', 'pull boy', 'open boy', 'pet boy', 'take boy ember', 'use ember boy'];

/**
 * How far an ending has been told, a box at a time; never set but while it is. The coal: the 'box' in
 * her hands, the word 'ends', the coal 'wakes', the boy in her 'arms'. The sun's name: she 'leaves';
 * and, afterwards, the boy 'lifted' by the Thane.
 */
const AT = (now: string): Cond => ({ flag: 'hollow.now', is: now });

export const hollow: RoomDef = {
  id: 'hollow',
  mark: 'open',
  music: 'barrow',
  hears: [{ s: 'whisper', x: 136, y: 126, every: [14, 14], vol: 0.4, half: 70, if: [HELD, { not: { flag: 'hollow.joined' } }] }],
  name: 'The Hollow',
  hung: 420,
  look: 'She is kneeling in a hollow in the snow. Frost has grown over her shoulders like a fur. Her hands are spread flat on the drift in front of her, and her lips are moving. All round, as far up as you can look, the snow hangs.',
  lookWhen: [
    { if: [BROKEN, { flag: 'coal.given' }, { flag: 'thaw.home' }], look: 'There is a shallow dip in the snow, gone soft at the edges, where somebody knelt. The new snow has nearly filled it.' },
    { if: [BROKEN, { flag: 'coal.given' }], look: 'There is a hollow in the snow, and the print of two knees, and you. Snow is falling into it. In a day there will be nothing here to show where anybody knelt.' },
    { if: [BROKEN, { flag: 'boy.home' }], look: 'There is a hollow in the snow, and the print of two knees, and a smaller hollow in front of them. Snow is falling into both.' },
    { if: [BROKEN], look: 'There is a hollow in the snow, and the print of two knees. In front of them a small boy lies curled on his side, with the snow coming down on him. He has finished his breath. A track goes off north into the white, where nobody is.' },
    { if: [{ flag: 'hollow.joined' }], look: 'You are kneeling beside her in the hollow. Her lips have stopped. She is looking at you, and at your hand, and at the ring on it. The snow still hangs, the whole sky of it, held up now by nothing but you. Your word is going.' },
    { if: [{ flag: 'hollow.seen' }], look: 'She is kneeling in a hollow in the snow, with her hands spread flat on the drift, and her lips moving. Under her hands, under the snow, a small boy lies curled on his side, facing her, with his breath hanging in front of his mouth: halfway out of him, and not finished.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 54, walkTop: 96,
    layers: [...waste(54, 641)],
    props: [{ t: 'boulder', x: 60, y: 150, r: 6, seed: 645 }],
    // The town she was taking him to, still a long way off. The hollow: the drift under her hands,
    // then (once the word has wiped it) the boy under it; after, what is left.
    when: [
      { if: [HELD], props: [{ t: 'town', x: 212, y: 55, w: 110, seed: 4 }] },
      { if: [HELD, { not: { flag: 'hollow.now' } }], props: [{ t: 'hands', x: 136, y: 129 }] },
      { if: [BROKEN], props: [{ t: 'town', x: 212, y: 55, w: 110, seed: 4, v: 'thaw' }] },
      { if: [HELD, { not: { flag: 'hollow.seen' } }], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'drift' }] },
      { if: [HELD, { flag: 'hollow.seen' }], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'window' }] },
      // The coal in her hands, a box at a time: the word ended and the boy still lying there; the coal
      // awake; and the boy gathered up off the snow. Then she is gone, and what is left is left.
      { if: [AT('box')], props: [{ t: 'coalbox', x: 136, y: 126, v: 'dull' }] },
      { if: [AT('ends')], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'boy' }, { t: 'coalbox', x: 136, y: 126, v: 'dull' }] },
      { if: [AT('wakes')], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'boy' }, { t: 'coalbox', x: 136, y: 126, v: 'awake' }] },
      { if: [AT('arms')], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'bare' }, { t: 'gathered', x: 136, y: 126 }, { t: 'coalbox', x: 136, y: 128, v: 'awake' }] },
      { if: [BROKEN, { flag: 'coal.given' }, { not: { flag: 'hollow.now' } }], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'empty' }] },
      { if: [AT('lifted')], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'both' }, { t: 'gathered', x: 152, y: 129, w: 14 }] },
      { if: [BROKEN, { flag: 'boy.home' }], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'both' }] },
      { if: [BROKEN, { not: { flag: 'coal.given' } }, { not: { flag: 'boy.home' } }, { not: { flag: 'hollow.now' } }], props: [{ t: 'hollow', x: 136, y: 128, w: 104, v: 'boy' }] },
      { if: [HELD, { not: { flag: 'hollow.wide' } }], props: [{ t: 'hangsnow', x: 0, y: 100, h: 100, seed: 7 }] },
      { if: [HELD, { flag: 'hollow.wide' }], props: [{ t: 'hangsnow', x: 0, y: 84, h: 84, seed: 7 }] },
    ],
  },
  exits: { s: 'hanging', n: 'farroad' },
  shut: { e: offRoadHung, w: offRoadHung },
  haven: true,
  zones: [{ id: 'away', x0: 0, y0: 160, x1: 320, y1: 172 }, { id: 'curtain', x0: 0, y0: 96, x1: 320, y1: 101 }],
  npcs: [{ char: 'kneeler', x: 136, y: 126, dir: 'down', pose: 'kneel', if: [{ any: [HELD, AT('ends'), AT('wakes'), AT('arms')] }] }],
  things: [
    {
      id: 'drift', nouns: ['snow', 'ground'], x: 136, y: 136, reach: 400, knot: ['give the coal to her'], try: ['kneel beside her'], tryWhen: [{ if: [{ flag: 'hollow.joined' }], try: ['give the coal to her'] }, { if: [{ flag: 'hero.pose' }], try: [] }], look: 'The drift under her hands. She has them on it the way you would put your hands on somebody\'s back, to feel them breathing.',
      lookWhen: [{ if: [{ flag: 'hollow.seen' }], look: 'The drift is clear as a window where the word wiped it. He is under it, curled on his side, facing her.' }],
    },
    // Once she has gone there is nothing to kneel beside, and nobody to give anything to.
    { id: 'fall', nouns: ['snow', 'ground'], x: 136, y: 136, reach: 400, hidden: true, look: 'Snow, falling into a hollow, and filling it.' },
    {
      id: 'boy', nouns: ['boy', 'breath'], x: 136, y: 132, reach: 40, hidden: true, knot: true, clue: 'look', try: ['take the boy'],
      look: 'A small boy, curled on his side under her hands, facing her, with his mouth a little open. In front of his lips, hanging in the air, is his breath: a small white cloud, halfway out of him, not finished.',
      lookWhen: [{ if: [BROKEN], look: 'A small boy, curled on his side in a hollow the snow is filling. He has finished his breath. He weighs nothing; you can see that from here.' }],
    },
    {
      id: 'ring', nouns: ['ring'], x: 136, y: 128, reach: 400, look: 'On one of her hands is a brass ring, old, and worn smooth.\n\nYou look at your own hand.',
      lookWhen: [{ if: [BROKEN], look: 'You turn the ring on your finger. It is old, and worn smooth by a good many hands.' }],
    },
    { id: 'town', nouns: ['village', 'tower', 'roof'], x: 160, y: 56, reach: 400, sight: 'fartown', look: 'The town is still a long way off: towers, and roofs under snow, and no smoke. Wherever she was taking him, it was there. She got this far.' },
    stillSky('Snow, hanging, as far up as there is anything.', 'Grey. Moving. And a raven in it, a long way north, going about its business.'),
  ],
  rules: [
    {
      enter: true, if: [HELD, { not: { flag: 'hollow.found' } }],
      do: [
        { set: 'hollow.found' }, { score: 5, id: 'hollow.found' }, { quest: 'north', stage: 6 },
        { say: 'She is kneeling in a hollow in the snow.\n\nShe might be any age. Frost has grown over her shoulders like a fur. Her eyes are open and white. Her hands are spread flat on the drift in front of her, the way you would put your hands on somebody\'s back to feel them breathing, and her lips are moving. She is saying ISKA, ISKA, ISKA, without a breath between.\n\nOn one of her hands is a brass ring.\n\nYou look at your own hand.' },
      ],
    },
    { enter: true, if: [{ any: [{ flag: 'hollow.seen' }, { flag: 'sol.said' }] }, { not: { flag: 'coal.given' } }, { not: { flag: 'boy.home' } }], do: [{ show: 'boy' }] },
    // What is under her hands.
    {
      on: 'orun', if: [HELD, { not: { flag: 'hollow.seen' } }],
      do: [{ set: 'hollow.seen' }, { show: 'boy' }, { score: 5, id: 'hollow.seen' }, { say: 'You say ORUN, and the drift in front of her clears like a window. Under her hands a small boy lies curled on his side, facing her, with his mouth a little open. In front of his lips, hanging in the air, is his breath: a small white cloud, halfway out of him, not finished.' }],
    },
    { on: 'orun', if: [HELD], do: [{ say: 'ORUN. He is as he was. So is she.' }] },
    { on: 'orun', do: [{ say: 'ORUN. There is nothing hidden here any more.' }] },

    // The sun's name. It is thought about before it is said; said twice, it is said.
    { on: 'say sol', if: [HELD, { flag: 'hollow.joined' }], do: [{ say: 'You have the sun\'s name on your tongue, and nobody left to say it to. She has stopped. She is looking at the ring.' }] },
    {
      on: 'say sol', if: [HELD, { not: { flag: 'hollow.sol' } }, { flag: 'hollow.seen' }],
      do: [{ set: 'hollow.sol' }, { say: 'You have the sun\'s name on your tongue. It is warm there, like a coal.\n\nYou know what it would do. She would not bear it, any more than the guards could. Her word would stop, and the winter with it: the snow would come down, and the wind would start. The boy would finish his breath out here, with nobody, and she would go off into the white the way the guards went from the gate.\n\nYou have not said it.' }],
    },
    {
      on: 'say sol', if: [HELD, { not: { flag: 'hollow.sol' } }],
      do: [{ set: 'hollow.sol' }, { say: 'You have the sun\'s name on your tongue. It is warm there, like a coal.\n\nYou know what it would do. She would not bear it, any more than the guards could. Her word would stop, and the winter with it: the snow would come down, and the wind would start. She would go off into the white the way the guards went from the gate, and leave whatever is under her hands out here, with nobody.\n\nYou have not said it.' }],
    },
    {
      on: 'sol', if: [HELD],
      do: [
        { say: 'You say the sun\'s name.' },
        { set: 'hollow.now', to: 'leaves' }, { place: 'kneeler', x: 176, y: 106, dir: 'up' },
        { say: 'She cannot bear it. Her lips stop. She takes her hands off the snow and puts them over her face, and goes off into the white like that, not fast, the way the guards went from the gate. She does not look back.' },
        { set: 'hollow.now', to: false }, { set: 'sol.said' }, { set: 'ember.ready', to: 0 }, { set: 'winter.broken' }, { set: 'goal.gate', to: false }, { run: 'winterBreaks' }, { hide: 'drift' }, { show: 'fall' }, { muster: true }, { show: 'boy' }, { quest: 'north', stage: 7 }, { sound: 'snowfall' },
        { say: 'All the snow in the sky comes down at once. It comes down with a sound like a long sigh, and the wind gets up under it and blows it sideways, and the raven drops out of the air, and catches itself, and flaps away north, complaining.\n\nIn the hollow, the breath finishes going out of the small boy who was under her hands. There is nobody with him but you.\n\nIn your pack the horn box has gone warm.' },
      ],
    },
    { on: 'sol', do: [{ say: 'SOL. Nobody is here to hear it. The sun is coming up anyway.' }] },

    // Her word, said with her.
    {
      on: 'iska', if: [HELD, { not: { flag: 'hollow.joined' } }, { flag: 'hollow.seen' }],
      do: [
        { set: 'hollow.joined' }, { score: 10, id: 'hollow.joined' }, { goto: 'hollow', x: 160, y: 130, dir: 'left' }, { set: 'hero.pose', to: 'kneel' },
        { say: 'You kneel down beside her in the snow.\n\nThen you say her word with her. You put your own ISKA into the cold beside hers, over the small boy under her hands, and feel it go out of you, and the warmth go after it: out of your hands, out of your feet, out of the middle of you, as if somebody were drawing it off on a thread. For the space of one word there are two people holding him.\n\nHer lips stop.\n\nThe silence afterward is larger than any you have ever heard. The snow still hangs, held up now by nothing but you: the whole sky of it, on one word. Slowly, with a sound like ice cracking on a pond in spring, she turns her head and looks at you, and at your hand, and at the ring on it.\n\nYou take out the horn box and open it, and the coal in it is as grey and dull as before, because you are holding something still. Your word is going. You feel it thin in your mouth like the last heat going out of a stone, and you know you cannot say it again, not for a long while, not in time.' },
      ],
    },
    {
      on: 'iska', if: [HELD, { not: { flag: 'hollow.joined' } }],
      do: [
        { set: 'hollow.joined' }, { score: 10, id: 'hollow.joined' }, { goto: 'hollow', x: 160, y: 130, dir: 'left' }, { set: 'hero.pose', to: 'kneel' },
        { say: 'You kneel down beside her in the snow.\n\nThen you say her word with her. You put your own ISKA into the cold beside hers, over whatever it is she has under her hands, and feel it go out of you, and the warmth go after it: out of your hands, out of your feet, out of the middle of you, as if somebody were drawing it off on a thread. For the space of one word there are two people holding it.\n\nHer lips stop.\n\nThe silence afterward is larger than any you have ever heard. The snow still hangs, held up now by nothing but you: the whole sky of it, on one word. Slowly, with a sound like ice cracking on a pond in spring, she turns her head and looks at you, and at your hand, and at the ring on it.\n\nYou take out the horn box and open it, and the coal in it is as grey and dull as before, because you are holding something still. Your word is going. You feel it thin in your mouth like the last heat going out of a stone, and you know you cannot say it again, not for a long while, not in time.' },
      ],
    },
    { on: 'iska', do: [{ say: 'ISKA. The snow that is falling in front of you stops, and hangs, for as long as one word lasts. Then it comes on down.' }] },

    // The coal: the way home. It takes one, and what one can carry.
    {
      on: GIVE, if: [HELD, { flag: 'hollow.joined' }, { has: 'ember' }],
      do: [
        { lose: 'ember' }, { set: 'hollow.now', to: 'box' },
        { say: 'You put the box into her hands.\n\nThe word ends.' },
        { set: 'coal.given' }, { set: 'winter.broken' }, { set: 'goal.gate', to: false }, { run: 'winterBreaks' }, { hide: 'drift' }, { show: 'fall' }, { set: 'hollow.now', to: 'ends' }, { sound: 'snowfall' },
        { say: 'All the snow in the sky comes down at once. It comes down with a sound like a long sigh, and the wind gets up under it and blows it sideways, and the raven drops out of the air, and catches itself, and flaps away north, complaining. The boy\'s breath finishes going out of him.' },
        { set: 'hollow.now', to: 'wakes' },
        { say: 'In her hands the coal wakes. It goes from grey to red to orange, and the smell comes up out of the box, peat and pine-smoke and broth and wet wool: the smell of a hall with a fire at one end and a door at the other. Something moves in her face.' },
        { set: 'hollow.now', to: 'arms' }, { hide: 'boy' },
        { say: 'And she gathers him up. Stiffly at first, and then not stiffly, she gets him into her arms, and holds him against her, and bends her head over the open box the way a woman bends over a hearth on a cold morning to blow it awake. She breathes on it.' },
        { set: 'hollow.now', to: false }, { muster: true }, { sound: 'win' },
        { say: 'Then there is a hollow in the snow in front of you, and the print of two knees, and you.' },
        { run: 'pass', arg: 'dawn' }, { score: 25, id: 'winter.coal' }, { quest: 'north', stage: 7 }, { set: 'hero.pose', to: false },
        { say: 'You did not say the sun\'s name. It comes up anyway.\n\nThe box is gone. You have the ring on your finger, and it is a very long way back on foot. You start walking.' },
      ],
    },
    { on: GIVE, if: [HELD, { has: 'ember' }], do: [{ say: 'You hold the box out to her. She does not look at it. Her hands are on the snow, and her lips are moving, and the coal in the box is as dull as an old eye.' }] },
    { on: ['use ember', 'blow ember', 'open ember', 'light ember', 'warm ember', 'pet ember'], if: [HELD, { flag: 'hollow.joined' }, { has: 'ember' }], do: [{ say: 'You have the box open in your hand. It is yours. It is the way back to the Elder\'s hearth, and the bed beside it, and a child who keeps trying to give you a name. It takes one, and what one can carry.\n\nYou look at her hands.' }] },
    // What the hero could do, and knows better than to.
    {
      on: TAKE, if: [HELD, { not: { flag: 'hollow.joined' } }, { flag: 'hollow.seen' }],
      do: [{ say: 'You could take him yourself. He would weigh nothing. You would breathe on the coal and be at the Elder\'s hearth with him in your arms, and she would kneel here with her hands on the empty snow, saying her word over nothing.\n\nYou take your hands back.' }],
    },
    { on: TAKE, if: [HELD, { flag: 'hollow.joined' }], do: [{ say: 'He is not yours to carry. She is looking at you. Her hands are empty, and yours have a box in them.' }] },
    // If the sun's name was said, he is left; and he can still be carried home.
    {
      on: TAKE, if: [{ flag: 'sol.said' }, { not: { flag: 'boy.home' } }, { has: 'ember' }, { near: 'boy', d: 60 }],
      do: [
        // Not a homecoming for "Wipe your feet": the hall's line for coming home by the coal is spent.
        { set: 'hollow.now', to: 'lifted' }, { goto: 'hollow', x: 152, y: 136, dir: 'down', stay: true },
        { say: 'You get him up out of the hollow. He weighs nothing. It takes one, and what one can carry. You open the horn box, and the coal in it is awake, and you breathe on it.' },
        { set: 'hollow.now', to: false }, { set: 'boy.home' }, { set: 'marta.asked' }, { set: 'hall.wiped' }, { hide: 'boy' }, { sound: 'word' }, { run: 'emberReady' },
        { set: 'hall.now', to: 'supper' }, { goto: 'hall', x: 160, y: 118, dir: 'down' }, { place: 'marta', x: 190, y: 122, dir: 'left' },
        { say: 'Then you are standing on the Elder\'s hearthstone, in the middle of supper, with a small boy in your arms. Marta is on her feet before the bowl she dropped has stopped rolling. She looks at the boy, and at you, and asks nothing yet. Tova, in the bed on the other side of the hearth, says: "He can have my blanket."' },
        { set: 'hall.now', to: false }, { muster: true }, { goto: 'hall', x: 160, y: 124, dir: 'right', stay: true }, { veil: true },
        { say: 'Later you tell Marta the rest: the footprints, the hollow, the hands flat on the snow, the brass ring; what you said, and how she went off into the white with her hands over her face.\n\n"A ring like that one," says Marta. She is quiet for a long time. "There\'s a place swept, up at the barrow, with nobody in it. He can have it. I\'ll go on sweeping the rest of it."' },
      ],
    },
    { on: ['use ember', 'blow ember', 'open ember', 'light ember', 'warm ember', 'pet ember'], if: [{ flag: 'sol.said' }, { not: { flag: 'boy.home' } }, { has: 'ember' }, { near: 'boy', d: 60 }], do: [{ say: 'You open the box. The coal is awake. It takes one, and what one can carry.\n\nYou look at the boy.' }] },
    { on: TAKE, if: [{ flag: 'sol.said' }, { not: { flag: 'boy.home' } }], do: [{ say: 'You get your hands under him. He weighs nothing. But it is a very long way home on foot, and snowing. You would need another way home than walking.' }] },
    // Other things people try.
    { on: her(['attack kneeler', 'push kneeler', 'pull kneeler']), if: [HELD], do: [{ say: 'No.' }] },
    { on: her(['pet kneeler', 'kiss kneeler', 'warm kneeler']), if: [HELD], do: [{ say: 'You put your hand on her shoulder, through the frost. There is no warmth coming off her at all, and none going in. You have felt that once before, in a hall, with a child under every fur in Hollowmere.' }] },
    { on: ['take ring', 'pet ring'], if: [HELD], do: [{ say: 'It is hers. It is like yours: brass, old, and worn smooth.' }] },
    { on: her(['give ring', 'give ring kneeler', 'use ring']), if: [HELD], do: [{ say: 'She has one already, on her hand, just like it. She does not look at yours.' }] },
    { on: ['listen', 'listen *'], if: [HELD, { not: { flag: 'hollow.joined' } }], do: [{ say: 'ISKA, ISKA, ISKA: a small dry sound, like ice settling in a cold night, with no space at all between one and the next.' }] },
    { on: ['listen', 'listen *'], if: [HELD], do: [{ say: 'Nothing. Not a sound anywhere, and you are the only thing holding it up.' }] },
    // The spell of mending: it is only ever for the one who says it, and that is found out here without wasting it.
    { on: ['heal', 'heal *'], if: [HELD, { flag: 'hollow.seen' }], do: [{ say: 'You get as far as the first of it. MEND puts back whoever says it, and there is no saying it for somebody else. And there is nothing on the boy to mend: no blood, no bruise. He is only cold, and has been for a very long time.' }] },
    { on: ['heal', 'heal *'], if: [HELD], do: [{ say: 'You get as far as the first of it, and stop. MEND puts back whoever says it. You are not the one here who wants it.' }] },
    { on: ['heal boy'], if: [{ not: { flag: 'coal.given' } }, { not: { flag: 'boy.home' } }], do: [{ say: 'MEND puts back whoever says it, and there is no saying it for somebody else. He wants what he wanted before: to be somewhere warm.' }] },
    { on: 'veth', if: [HELD], do: [{ set: 'hollow.wide' }, { say: 'VETH. The hanging snow goes back from the hollow a pace, and stays there. She does not look up.' }] },
    { on: her(['pray', 'sit', 'pray kneeler', 'sit kneeler']), if: [HELD, { not: { flag: 'hollow.joined' } }], do: [{ goto: 'hollow', x: 160, y: 130, dir: 'left', stay: true }, { set: 'hero.pose', to: 'kneel' }, { say: 'You kneel down beside her in the snow. She does not turn her head. Her hands are on the drift, and her lips are moving. You know the word. You are near enough, now, to say it with her.' }] },
    // Whoever comes back up here after the winter has broken has already walked home once (see The
    // Hanging Snow), unless they went on to the town first, and are only now on their way.
    { enter: true, if: [BROKEN], do: [{ hide: 'drift' }, { show: 'fall' }] },
    { enter: true, if: [BROKEN, { any: [{ flag: 'home.walked' }, { flag: 'boy.home' }, { flag: 'thaw.home' }] }], do: [{ set: 'hollow.left' }] },
    // The town can be seen from here, and is not to be got to while the snow hangs.
    { zone: 'curtain', if: [HELD, { flag: 'hollow.joined' }], do: [{ goto: 'hollow', x: 160, y: 130, dir: 'left' }, { set: 'hero.pose', to: 'kneel' }, { say: 'You are holding up the sky, and she is looking at you. You do not get up.' }] },
    { zone: 'curtain', if: [HELD], do: [{ goto: 'hollow', x: 176, y: 112, dir: 'up' }, { say: 'Past her there is no path. The snow hangs there from the ground to the top of the sky, and the town is on the other side of it. Nobody has got any further up this road than she has.' }] },
    // Nobody walks away from a sky they are holding up.
    { zone: 'away', if: [HELD, { flag: 'hollow.joined' }], do: [{ goto: 'hollow', x: 160, y: 130, dir: 'left' }, { set: 'hero.pose', to: 'kneel' }, { say: 'You are holding up the sky, and she is looking at you. You do not get up.' }] },
    ...noFire(['hollow'])!.slice(0, 2),
  ],
};


export const farroad: RoomDef = {
  id: 'farroad',
  mark: 'open',
  music: 'barrow',
  name: 'The Last of the Road',
  look: 'The old road runs on north, as straight as before, with the hollow behind you. The town stands at the end of it, near enough now to count: four towers, and forty roofs or more, and no smoke over one of them. The wind is in your face, and there is something in the smell of it that you cannot put a name to.',
  scene: {
    kind: 'outdoor', horizon: 56, walkTop: 92,
    layers: [{ t: 'whiteout', horizon: 56 }, { t: 'snow', from: 58 }, { t: 'tufts', count: 16, seed: 654 }],
    props: [
      { t: 'oldroad', x: 160, y: 208, h: 146, v: 'flags', seed: 3 },
      { t: 'town', x: 162, y: 62, w: 164, seed: 4, v: 'thaw' },
      { t: 'boulder', x: 48, y: 138, r: 8, seed: 655 },
      { t: 'boulder', x: 270, y: 152, r: 10, seed: 656 },
      { t: 'deadtree', x: 244, y: 116, h: 34, seed: 657 },
    ],
  },
  exits: { s: 'hollow', n: 'fartown' },
  shut: { e: offRoad, w: offRoad },
  haven: true,
  things: [
    { id: 'town', nouns: ['village', 'tower', 'roof', 'hut'], x: 160, y: 60, reach: 400, sight: 'fartown', look: 'Four square towers, and the roofs round them, low and close together with their backs to the wind. Nothing moves. It is another hour up the road, if that.' },
    { id: 'road', nouns: ['path', 'ground', 'snow'], x: 160, y: 150, reach: 400, look: 'The same flags, laid by the same people, as straight as a rule. There are no tracks on it but yours.' },
    { id: 'sky', nouns: ['sky', 'weather'], x: 160, y: 40, reach: 400, look: 'Cloud, low, and coming toward you. Under it, behind the town, there is a line as straight as a table\'s edge, and you do not know what it is.' },
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.farroad' } }], do: [{ set: 'seen.farroad' }] },
    { on: 'orun', do: [{ say: 'ORUN. The road shows, down to its flags, and nobody\'s foot is on any of it but yours. The two who were coming this way got as far as the hollow.' }] },
    { on: ['smell', 'smell *'], do: [{ say: 'Salt, and something green, and cold. It is like the smell of a pot that has had fish in it, and is as big as the sky.' }] },
  ],
};

export const fartown: RoomDef = {
  id: 'fartown',
  mark: 'tower',
  music: 'barrow',
  name: 'The Town With No Smoke',
  vocab: { sea: ['ocean', 'wave', 'waves', 'tide', 'surf'], quay: ['harbour', 'harbor', 'dock', 'docks', 'pier', 'wharf', 'jetty'], boat: ['boats', 'ship', 'ships'] },
  look: 'The road goes in between the houses, and stops at a stone quay. The doors of the town are shut, and nothing is trodden in front of any of them. Its towers stand over the roofs with nobody at the top. Past the quay there is no more country: only water, grey and moving, as far as there is anything to see.',
  scene: {
    kind: 'outdoor', horizon: 50, walkTop: 98,
    layers: [{ t: 'whiteout', horizon: 50 }, { t: 'snow', from: 92 }, { t: 'path', w: 16, pts: [[160, 204], [160, 150], [160, 120], [160, 98]] }, { t: 'tufts', count: 5, seed: 664 }],
    props: [
      { t: 'sea', x: 0, y: 50, h: 44, seed: 6 },
      { t: 'quay', x: 0, y: 95, seed: 6 },
      { t: 'tower', x: 80, y: 113, w: 32, h: 66, v: 'whole', seed: 662 },
      { t: 'tower', x: 226, y: 111, w: 28, h: 56, v: 'whole', seed: 663 },
      { t: 'hall', x: 0, y: 134, w: 62, v: 'cold' },
      { t: 'hall', x: 254, y: 138, w: 70, v: 'cold' },
    ],
  },
  exits: { s: 'farroad' },
  shut: {
    n: 'The quay stops, and so do you. It is water from here to the sky, and there is no boat.',
    e: 'The last house stands on the last of the rock, and the water comes round behind it.',
    w: 'The last house stands on the last of the rock, and the water comes round behind it.',
  },
  haven: true,
  things: [
    { id: 'house', nouns: ['hut', 'hall', 'door', 'village', 'roof', 'pane'], x: 60, y: 140, reach: 400, try: ['open a door'], look: 'Log houses, low, with their backs to the water. Every door is shut and on the latch, and none of them is locked.' },
    { id: 'tower', nouns: ['tower'], x: 82, y: 112, reach: 400, look: 'Square, and of fitted stone: whoever built the gate built this. The windows at the top look out over the water, and there is nobody in them.' },
    { id: 'sea', nouns: ['sea', 'water'], x: 160, y: 84, reach: 400, look: 'Water with no other side to it. It comes in against the stones, and goes out, and comes in, and nobody is making it. You had heard of the sea. You had thought it would keep stiller.' },
    { id: 'quay', nouns: ['quay', 'ring'], x: 116, y: 98, reach: 400, look: 'Fitted stone, worn hollow down the middle. Iron rings are let into the edge, as thick as your wrist, and nothing is tied to any of them.' },
    { id: 'ground', nouns: ['ground', 'path', 'snow'], x: 160, y: 150, reach: 400, look: 'The street, trodden hard by a great many people, and not lately. There are no tracks on it but yours.' },
    { id: 'sky', nouns: ['sky', 'weather'], x: 160, y: 30, reach: 400, look: 'There is more of it here than you have ever seen at once. It comes down to the water on every side but the one you came by.' },
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.fartown' } }], do: [{ set: 'seen.fartown' }, { say: 'The road goes in between the first houses, and there is no more road. There is a street, and a quay, and then there is the sea.\n\nNo dog barks. You stand at the end of the land with your hood blown back, and listen to it come in.' }] },
    { on: ['open hut', 'open hall', 'open door', 'enter hut', 'enter hall', 'enter door', 'enter', 'knock', 'knock hut', 'knock hall', 'knock door', 'enter village'], do: [{ say: 'You knock, and wait as long as is polite, and lift the latch. There is a table, and two benches pushed in under it, and a hearth swept clean. The pegs by the door are empty. You let the latch down again.' }] },
    { on: ['climb tower', 'enter tower', 'climb'], do: [{ say: 'The stair goes up in the dark to a room under the roof, with a window in each wall and a stool at one of them. From there you can see a good deal more water, and no more land. You come down again.' }] },
    { on: ['swim', 'enter sea', 'enter water', 'swim sea', 'swim water'], do: [{ say: 'It is a good deal colder than the tarn, and there is a good deal more of it. You stay on the stones.' }] },
    { on: ['drink sea', 'eat sea', 'drink water', 'drink'], do: [{ say: 'Salt. You spit it out. All that water, and nobody could drink a cup of it.' }] },
    { on: ['look boat', 'take boat', 'enter boat'], do: [{ say: 'There is not one: not at the rings, and not on the water, and not laid up in the street. Whoever had them has them still.' }] },
    { on: ['shout', 'shout *'], do: [{ say: 'It goes up the street and comes back by itself.' }] },
    { on: ['smell', 'smell *'], do: [{ say: 'Salt, and weed, and wet stone. No smoke, and no cooking, and no beasts. You had not known how much of the smell of a town was people.' }] },
    { on: ['listen', 'listen *'], do: [{ say: 'The water comes in, and goes out. Behind you a loose shutter knocks, twice, and then thinks better of it.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The wet goes off the flags like breath off a glass. They are worn, the way a doorstep is worn, and the wear runs from every door in the street to the edge of the quay.' }] },
    { on: 'sol', do: [{ say: 'SOL. For the length of the word there is a road of light on the water, going straight out from the quay. Then it is grey again.' }] },
    { on: 'iska', do: [{ say: 'ISKA. One wave stands against the quay with its edge curled over, clear as a window. The rest of the sea has not noticed. Then it falls.' }] },
    { on: 'veth', do: [{ say: 'VETH. A dent goes out across the water, and is filled, and there is nothing to show where it was.' }] },
  ],
};
