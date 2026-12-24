// The ways down: places under the ground, met now and then out in the country, each a short run
// of rooms put together from the pieces below (see VaultDef in engine/types.ts). Each kind has its
// own story, told only by what is down there. Its obstacles come out of the place, and give way
// to what the player already knows: the four words, the spells, a tool and time, fire, and care.
//
// What is not said, and is known: the barrow is older than the cold. The sun-people who built it
// laid their dead in it facing the way on, and cut the sun over the door. When the cold came and
// the dead began to get up, the folk who lived near it came down and laid a stone on every chest,
// and came back to lay them again, keeper after keeper; the last of them lay down on the floor of
// the bottom room with a stone of their own, and held it there. The mine was a working before the
// cold, and when the cold came a whole village went down into it, because under the ground it is
// never winter: they lived there for years, and children were born there who never saw the sun.
// When they died they got up and went north as far as they could, which was the rock at the end
// of the deepest gallery. The cellar was a household's, who put their winter down there and
// locked it, meaning to come back at the thaw; one of them came back, once, years later, and it
// was still cold. They wear the key round their neck, wherever they are.

import { once } from '../../engine/glimpse';
import type { Cond, Rule, VaultDef, VaultPiece } from '../../engine/types';

const flag = (f: string): Cond => ({ flag: f });
const not = (c: Cond): Cond => ({ not: c });
const near = (id: string, d?: number): Cond => (d ? { near: id, d } : { near: id });
const has = (id: string): Cond => ({ has: id });
const knows = (k: string): Cond => ({ knows: k });
const QUIET: Cond = { quiet: true };
const BUSY: Cond = { quiet: false };
const ARMED: Cond = { armed: true };
/** Said where something wants cutting and there is nothing to cut it with. */
const EDGELESS = 'Not with your bare hands. Something with an edge would do it, given time.';
const FLOOR = 98;

// =============================================================================================
// The barrow

const found = flag('{here}.found');
const opened = flag('{here}.open');

const barrowWay: VaultDef['way'] = {
  at: 'back', r: 58, door: [-6, 1, 6, 3], open: [opened],
  seen: 'A long low mound lies across the snow, too straight along the top for anything the wind made.',
  seenWhen: [
    { if: [opened], seen: 'A long low mound lies across the snow, and a door in its south end stands open on the dark.' },
    { if: [found], seen: 'A long low mound lies across the snow, with a door of three great stones in its south end, and a slab in the door.' },
  ],
  when: [
    { if: [not(found)], prop: { t: 'mound', w: 112, h: 40, v: 'drift' } },
    { if: [found, not(opened)], prop: { t: 'mound', w: 112, h: 40, v: 'shut' } },
    { if: [opened], prop: { t: 'mound', w: 112, h: 40, v: 'open' } },
  ],
  thing: {
    nouns: ['barrow', 'door'], reach: 56,
    look: 'A mound, long and low, snowed under and grown over, and too straight along the top for a drift. One end is higher than the other, and it is the south end, as if it were meant to face the sun.',
    lookWhen: [
      { if: [opened], look: 'A barrow: a long mound with a door in its south end, three great stones, two on end and one across. The slab that shut it lies inside, flat, where it fell. A passage goes down into the dark.' },
      { if: [found], look: 'A barrow: a long mound with a door in its south end, three great stones, two on end and one across. A slab fills the door, set in a groove top and bottom. It took a village to put it there.' },
    ],
    try: ['dig into the mound'],
    tryWhen: [
      { if: [opened], try: ['go into the barrow'] },
      { if: [found], try: ['push the slab'] },
    ],
  },
  rules: [
    // Finding the door.
    {
      on: 'orun', if: [not(found)],
      do: [{ set: '{here}.found' }, { say: 'ORUN. The snow on the mound goes clear as meltwater, and under it, at the south end, are three great stones, two on end and one across them, and a slab set in between: a door. The snow had kept it a long time.' }],
    },
    {
      on: 'veth', if: [not(found), near('barrow', 130)],
      do: [{ set: '{here}.found' }, { say: 'VETH. The snow jumps off the south end of the mound all in one piece and goes over in a cloud. Where it was: two great stones on end and a third across them, and a slab between. A door.' }],
    },
    {
      on: ['sol', 'cast flame'], aim: { at: 'melt the snow on the mound', use: 'thaw', nouns: ['snow'], quiet: true }, if: [not(found), near('barrow', 130)],
      do: [{ set: '{here}.found' }, { say: 'For a moment it is noon on the mound, and the snow slides off its south end all at once, like a cloth pulled off a table: a door of three great stones, with a slab in it.' }],
    },
    { on: ['dig barrow', 'dig', 'dig snow', 'dig door', 'dig ground'], if: [not(found), near('barrow', 80), BUSY], do: [{ say: 'Not with that about.' }] },
    {
      on: ['dig barrow', 'dig', 'dig snow', 'dig door', 'dig ground'], if: [not(found), near('barrow', 80)],
      do: [
        { run: 'pass', arg: 300 }, { set: '{here}.found' }, { set: 'hero.pose', to: 'kneel' },
        { say: 'You dig along the foot of the mound with your hands, a stretch at a time. It is the best part of an hour, and nothing but snow and frozen turf, until at the high end your fingers find stone cut square: a lintel. Under it, a door, with a slab in it.' },
      ],
    },
    { on: ['knock barrow', 'knock', 'listen barrow', 'listen'], if: [not(found), near('barrow', 80)], do: [{ say: 'Frozen turf, and under it something that is not turf. The high end, at the south, sounds different from the rest.' }] },
    // Opening it.
    {
      on: ['veth'], if: [found, not(opened), near('barrow', 130)],
      do: [{ set: '{here}.open' }, { sound: 'take' }, { say: 'VETH. The slab goes back into the barrow as if kicked, and falls flat inside, and the noise of it goes away down into the ground for a long time.' }],
    },
    { on: ['push door', 'pull door', 'open door', 'open barrow', 'push barrow', 'enter barrow', 'enter door', 'use hatchet door'], if: [found, not(opened), near('barrow', 80), BUSY], do: [{ say: 'Not with that about.' }] },
    {
      on: ['push door', 'pull door', 'open door', 'open barrow', 'push barrow', 'use hatchet door'], if: [found, not(opened), near('barrow', 80), has('hatchet')],
      do: [
        { run: 'pass', arg: 400 }, { set: '{here}.open' },
        { say: 'It does not move for pushing. So you cut a pine pole as thick as your arm with the hatchet, and work the end of it in behind the slab, and heave. It walks along its groove a finger\'s width at a time. It is most of an hour, and your shoulders will remember it, but there is a gap at the end of it that somebody can get through.' },
      ],
    },
    { on: ['push door', 'pull door', 'open door', 'open barrow', 'push barrow'], if: [found, not(opened), near('barrow', 80)], do: [{ say: 'It does not move for pushing. A lever would shift it, in time: a stout pole, and something to cut one with. Or a word that pushes.' }] },
    { on: ['attack door', 'chop door', 'attack barrow'], if: [found, not(opened)], do: [{ say: 'Stone. Anything you hit it with would lose.' }] },
    { on: ['enter barrow', 'enter door', 'climb barrow'], if: [found, not(opened)], do: [{ say: 'The slab fills the door from side to side. It has to be shifted first.' }] },
    { on: ['enter barrow', 'enter door', 'climb barrow'], if: [not(opened)], do: [{ say: 'There is no way into it that you can see.' }] },
    { on: 'orun', if: [found, not(opened)], do: [{ say: 'ORUN. The slab goes clear as ice. Behind it a passage of stones set on end goes down into the ground, and nothing moves in it.' }] },
    { on: 'orun', if: [opened], do: [{ say: 'ORUN. The mound goes clear as water, and under it, laid out one beyond another like the rooms of a house, are its chambers, going down: {rooms} of them.' }] },
  ],
};

// The rooms. The dead lie with their feet toward the way on, and the way on is always deeper.

const BARROW = (seed: number) => [{ t: 'barrowwall', floor: FLOOR, seed }, { t: 'rubblefloor', floor: FLOOR, seed: seed + 3 }];

const passage: VaultPiece = {
  id: 'passage',
  up: { t: 'portal', v: 'day' },
  look: 'A passage of great stones set on end, roofed with more, going down into the mound. The snow has blown in as far as the first stones and no further. Over the way on, a wheel is cut into the stone.',
  layers: BARROW(11),
  props: [{ t: 'sunwheel', x: 276, y: 30, r: 9 }],
  things: [
    { id: 'wheel', nouns: ['wheel'], x: 276, y: 108, reach: 400, look: 'Cut into the stone over the way on: a wheel of four spokes, in a ring of short strokes. ' + once('barrow', 'It is the sun.', 'It is the sun, drawn by somebody who expected to see it again.') },
    { id: 'stones', nouns: ['inscription', 'menhir'], x: 160, y: 108, reach: 400, look: 'Great stones set on end, flat ones laid in courses above them, and over everything the capstones, low enough to touch.' + once('barrow', '', ' Whoever built this was not in a hurry, and did not expect it to be in one.') },
  ],
  rules: [
    { on: ['look sky', 'read wheel', 'read sky', 'pet wheel'], do: [{ say: 'Cut into the stone over the way on: a wheel of four spokes, in a ring of short strokes. ' + once('barrow', 'It is the sun.', 'It is the sun, drawn by somebody who expected to see it again.') }] },
    { on: 'sol', do: [{ say: 'SOL. For a moment it is noon in the passage, and the wheel over the way on throws its shadow down the floor: a wheel of light, with a dark hub. ' + once('barrow', '', 'It was cut to be seen by that light, and not by a torch.') }] },
    { on: 'orun', do: [{ say: 'ORUN. Under the snow that has blown in, the dust of the floor gives up its prints: ' + once('barrow', 'old ones, going down and coming back up.', 'one pair of boots, going down heavy and coming back up light, and again, and again, more times than you can count. Somebody carried something down here, a great many times.') }] },
    { on: ['knock inscription', 'knock menhir', 'knock'], do: [{ say: 'Solid. The stones go back further than your knuckles can tell.' }] },
    { on: ['smell', 'smell air'], do: [{ say: 'Cold earth, and stone, and under them something old and dry and faint, like the inside of a chest nobody has opened.' }] },
  ],
};

/** The hall where the dead are laid: `laid` of them, the stones on their chests, and a shelf bare. */
function hall(id: string, seed: number, shelves: ('laid' | 'empty')[], older: boolean): VaultPiece {
  const xs = shelves.length === 3 ? [96, 156, 216] : [84, 132, 180, 228];
  const nLaid = shelves.filter((s) => s === 'laid').length;
  const nBare = shelves.length - nLaid;
  const COUNT = ['no', 'one', 'two', 'three', 'four'];
  const first = shelves.indexOf('laid');
  const fx = xs[first];
  const lifted = flag('{room}.lifted');
  const asked = flag('{room}.asked');
  const bare = nBare === 1 ? 'One shelf is bare, with its stone lying on the floor in front of it.' : `${COUNT[nBare][0].toUpperCase()}${COUNT[nBare].slice(1)} shelves are bare, each with its stone on the floor in front of it.`;
  const dead = `${COUNT[nLaid][0].toUpperCase()}${COUNT[nLaid].slice(1)} of the dead lie on stone shelves along the wall, on their backs, wrapped to the chin, with their feet toward the way on. On each chest is a flat stone, as much as a grown person can lift. ${bare}`;
  return {
    id,
    look: older
      ? `A lower hall, older than the one above it: the stones are rougher, and the marks on the shelves are worn almost smooth. ${dead}`
      : `A hall of the dead. ${dead}`,
    lookWhen: [{ if: [lifted], look: `A hall of the dead, with the dead on stone shelves along the wall, a flat stone on each chest; and the shelf nearest the way up bare now, with its stone on the floor where you put it.` }],
    layers: BARROW(seed),
    props: xs.map((x, k) => ({ t: 'bier', x, y: FLOOR, w: 42, v: k === first ? 'laid' : shelves[k], seed: seed + k })),
    when: [{ if: [lifted], props: [{ t: 'bier', x: fx, y: FLOOR, w: 42, v: 'empty', seed }] }],
    things: [
      {
        id: 'dead', nouns: ['wight', 'bones'], x: fx, y: 110, reach: 46, look: dead,
        try: ['lift the stone'], tryWhen: [{ if: [lifted], try: [] }],
        lookWhen: [{ if: [lifted], look: 'The dead lie on their shelves along the wall, each with a stone on its chest. The nearest shelf is bare: its dead got up, and is gone where they go.' }],
      },
      { id: 'stones', nouns: ['menhir'], x: fx, y: 110, reach: 400, look: 'Flat stones, one on every chest.' + once('barrow', '', ' They are not the barrow\'s stone. They are field stones and river stones, and one is half of a quern. They were brought down here one at a time from somewhere people lived.') },
      { id: 'marks', nouns: ['name', 'inscription', 'shelf'], x: 160, y: 110, reach: 400, look: older ? 'Marks along the front of each shelf, worn almost away: wheels and strokes. You cannot read any of it.' : 'Marks cut along the front of each shelf: wheels, and strokes, and wheels with strokes through them. Their names, perhaps. You cannot read a word of it.' },
    ],
    rules: [
      // What was buried with them is under the stones, and so are they. Lifting one is a choice, asked once.
      { on: ['open menhir', 'take menhir', 'push menhir', 'pull menhir', 'open bones', 'open wight', 'take bones'], if: [lifted], do: [{ say: 'The rest you leave as they are.' }] },
      { on: ['open menhir', 'take menhir', 'push menhir', 'pull menhir', 'open bones', 'open wight', 'take bones'], if: [not(asked), near('dead', 60)], do: [{ set: '{room}.asked' }, { say: 'You get your fingers under the nearest stone. It is heavy, and it was put there to be heavy, and under the folded hands beneath it something glints. Lift it, if you mean to.' }] },
      {
        on: ['open menhir', 'take menhir', 'push menhir', 'pull menhir', 'open bones', 'open wight', 'take bones'], if: [asked, near('dead', 60)],
        do: [
          { set: '{room}.lifted' }, { gold: 0.15 }, { sound: 'take' }, { score: 2, id: '{room}.lifted' },
          { say: 'You lift the stone off and set it down, and take the arm-ring from under the folded hands: {p15} silver in old metal. For a moment nothing. Then the hands unfold, and the dead sits up, and gets down off the shelf, and turns its face to the north wall.' },
          { spawn: 'wight', x: fx + 8, y: 114 },
        ],
      },
      { on: ['open menhir', 'take menhir', 'push menhir', 'pull menhir', 'open bones', 'open wight', 'take bones'], do: [{ say: 'You are not close enough.' }] },
      { on: ['look bones'], if: [not(lifted)], do: [{ say: 'Whatever was buried with them is under their hands, and their hands are under the stones.' }] },
      { on: ['read name', 'read inscription', 'read shelf'], do: [{ run: 'study', arg: 6 }, { say: older ? 'Wheels and strokes, worn almost smooth. You learn nothing from them except how old they are.' : 'Wheels, and strokes, and wheels with strokes through them. You trace them and understand none of it, except that the sun comes into it a great deal.' }] },
      { on: ['count wight', 'count bones', 'count menhir', 'count'], do: [{ say: `${COUNT[nLaid][0].toUpperCase()}${COUNT[nLaid].slice(1)} laid, and ${COUNT[nBare]} ${nBare === 1 ? 'shelf' : 'shelves'} bare.` }] },
      { on: 'orun', do: [{ say: 'ORUN. The dust of the floor gives up its prints: ' + once('barrow', 'bare feet, from the bare shelf, going toward the way on.', 'bare feet, from the bare shelf, going to the back wall and standing there a long while, and then going on, down, toward the way on.') }] },
      { on: 'sol', do: [{ say: 'SOL. Noon fills the hall for a moment, and under their stones every one of the laid dead turns its face away from it.' }] },
      { on: ['sleep', 'sleep shelf', 'sit shelf', 'sit'], do: [{ say: once('barrow', 'Not down here.', 'You could lie down on the bare shelf. It looks about your length. You decide not to find out anything further.') }] },
      { on: ['attack wight', 'attack bones'], if: [QUIET], do: [{ say: 'They are not doing anything. That is the whole idea.' }] },
      { on: ['pray', 'pray *'], do: [{ say: 'You stand a moment with your head bowed. It seems the thing to do here, and nobody says otherwise.' }] },
    ],
  };
}

const plate = flag('{room}.plate');
const plateSeen = flag('{room}.seen');
const floorHall: VaultPiece = {
  id: 'floor',
  look: 'A long chamber, flagged with stone, and the flags worn into a hollow path down the middle by a great many feet: all but one, near the way on, that nobody has worn at all. Pots stand in niches along the wall, empty.',
  lookWhen: [{ if: [plate], look: 'A long chamber, flagged with stone, the flags worn into a hollow path down the middle; and near the way on, one that nobody wore, because nobody was meant to. Pots stand in niches along the wall, empty.' }],
  layers: [{ t: 'barrowwall', floor: FLOOR, seed: 23 }, { t: 'flagstones', floor: FLOOR }],
  props: [{ t: 'niche', x: 92, y: 52, w: 26, h: 20 }, { t: 'niche', x: 150, y: 52, w: 26, h: 20 }, { t: 'flagstone', x: 238, y: 138 }],
  zones: [{ id: 'plate', x0: 226, y0: 117, x1: 252, y1: 168 }],
  things: [
    {
      id: 'flagstone', nouns: ['flagstone', 'ground'], x: 239, y: 136, reach: 74,
      look: 'One flagstone, sharp at the edges and pale, in a path where every other has been worn hollow by feet. Feet went round it. Nobody wears a path round a thing for no reason.',
      lookWhen: [{ if: [plate], look: 'The flagstone nobody wore. You know why now.' }],
      try: ['step round the flagstone'], tryWhen: [{ if: [plate], try: [] }],
    },
    { id: 'pots', nouns: ['niche', 'pot'], x: 120, y: 108, reach: 400, look: 'Pots in niches, stoppered once, and empty now. ' + once('barrow', 'They held food, once.', 'Whatever was in them was food, a long time ago, for somebody going a long way.') },
  ],
  rules: [
    { on: ['look flagstone', 'look ground', 'knock flagstone', 'knock ground', 'pet flagstone'], if: [not(plate), not(plateSeen)], do: [{ set: '{room}.seen' }, { say: 'One flagstone, sharp at the edges and pale, in a path where every other has been worn hollow. Feet went round it, for as long as there were feet. You will go round it too.' }] },
    { on: ['avoid flagstone', 'avoid', 'avoid ground'], if: [not(plate)], do: [{ set: '{room}.seen' }, { set: '{room}.plate' }, { say: 'You go round the pale flagstone the way the feet went, close along the wall, and nothing happens, which is what you wanted to happen.' }] },
    { on: ['avoid flagstone', 'avoid', 'avoid ground'], do: [{ say: 'You are past it.' }] },
    { zone: 'plate', if: [plateSeen, not(plate)], do: [{ set: '{room}.plate' }, { note: 'You step round the flagstone nobody wore.' }] },
    { zone: 'plate', if: [not(plate)], do: [{ set: '{room}.plate' }, { sound: 'hurt' }, { hurt: 8, why: 'A flagstone in a barrow, laid to be stepped on.' }, { say: 'The pale flagstone sinks a finger\'s width under your boot, and something old and sharp comes out of the wall at knee height, and goes back. It had been waiting a long time.' + once('barrow', '', ' It was laid there for whoever came down without being one of the ones who wore the path.') }] },
    { on: 'cast light', aim: { at: 'light the floor', use: 'floor', nouns: ['flagstone', 'ground'] }, if: [not(plate), not(plateSeen)], do: [{ set: '{room}.seen' }, { say: 'The light lies along the floor, and every flag throws a little shadow where feet have worn it. One, pale and sharp, throws none. Feet went round it.' }] },
    { on: 'cast frost', aim: { at: 'freeze the pale flagstone fast', use: 'hold', nouns: ['flagstone', 'ground'] }, if: [plateSeen, not(plate), near('flagstone', 130)], do: [{ set: '{room}.plate' }, { say: 'Frost runs into the crack all round the pale flagstone, and swells, and sets. You put a boot on it, with care. It might as well be part of the hill.' }] },
    { on: 'orun', if: [not(plate)], do: [{ set: '{room}.seen' }, { say: 'ORUN. The floor goes clear. The pale flagstone sits on a beam that runs into the wall, and in the wall at knee height is a slot, and a blade in the slot. Every other flag lies on earth.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The floor goes clear, and the slot in the wall, and the blade in it, at rest now. Nothing else here is hiding anything.' }] },
    { on: ['look niche', 'take niche', 'open niche'], do: [{ say: 'Pots in niches, stoppered once, and empty now. ' + once('barrow', 'They held food, once.', 'Whatever was in them was food, a long time ago, for somebody going a long way.') }] },
  ],
};

const named = flag('{here}.named');
/** Once nothing calls them north, the dead at the end of a place have sat down where they stood. */
const RESTED = flag('winter.broken');
const facing = (xs: number[], seed: number, dark: number): NonNullable<VaultPiece['when']> => [
  { if: [not(RESTED)], props: xs.map((x, k) => ({ t: 'facewall', x, y: FLOOR, seed: seed + k, lit: 0.95 - dark * k })) },
  { if: [RESTED], props: xs.map((x) => ({ t: 'folk', x, y: FLOOR + 8, seed: 9, v: 'sit-up', lit: 0.85 })) },
];
const LET_BE: Rule = { on: ['attack wight', 'push wight', 'pet wight', 'pull wight', 'talk wight', 'ask wight *', 'ask wight', 'call wight', 'shout'], if: [RESTED], do: [{ say: 'They have sat down, and they have earned it. You let them be.' }] };
const SOL_RESTED: Rule = { on: 'sol', if: [RESTED], do: [{ say: 'SOL. For a moment it is noon down here, on the dead sitting with their hands in their laps. Not one of them looks up.' }] };
const goods = flag('{here}.goods');
function keeperRoom(id: string, standing: number[]): VaultPiece {
  const COUNT = ['None', 'One', 'Two', 'Three'];
  const n = standing.length;
  const they = n === 1 ? 'One of the dead stands against the back wall with its face to the stone' : `${COUNT[n]} of the dead stand against the back wall with their faces to the stone`;
  const satDown = n === 1 ? 'One of the dead has sat down by the back wall, with its face to the stone and its hands in its lap' : `${COUNT[n]} of the dead have sat down by the back wall, with their faces to the stone and their hands in their laps`;
  return {
    id,
    look: `A round room, the last. On the floor in the middle somebody lies on their back with a stone on their chest, held there with both hands. In the back wall is a niche of grave-goods, and a column of names is cut beside the way up. ${they}, as close to it as ${n === 1 ? 'it' : 'they'} can get.`,
    lookWhen: [
      { if: [RESTED, goods], look: `A round room, the last. On the floor in the middle somebody lies on their back with a stone on their chest, held there with both hands. A column of names is cut beside the way up. ${satDown}.` },
      { if: [RESTED], look: `A round room, the last. On the floor in the middle somebody lies on their back with a stone on their chest, held there with both hands. In the back wall is a niche of grave-goods, and a column of names is cut beside the way up. ${satDown}.` },
      { if: [goods], look: `A round room, the last. On the floor in the middle somebody lies on their back with a stone on their chest, held there with both hands. A column of names is cut beside the way up. ${they}, as close to it as ${n === 1 ? 'it' : 'they'} can get.` },
    ],
    // A round room: the wall curving away, and the roof corbelled in over it.
    layers: [{ t: 'barrowwall', floor: FLOOR, seed: 37, round: 1 }, { t: 'rubblefloor', floor: FLOOR, seed: 40 }],
    props: [
      { t: 'names', x: 96, y: FLOOR },
      { t: 'tools', x: 86, y: 116 },
      { t: 'broom', x: 300, y: 118 },
      { t: 'niche', x: 226, y: 56, w: 30, h: 22 },
      { t: 'floorkeeper', x: 160, y: 146 },
    ],
    when: [...facing(standing, 1, 0.08), { if: [not(goods)], props: [{ t: 'treasure', x: 241, y: 82, r: 9 }] }],
    things: [
      { id: 'keeper', nouns: ['bones'], x: 160, y: 148, reach: 40, look: 'Somebody lies on the floor here, not on a shelf: wrapped like the others, with a flat stone on the chest like the others, and both their own hands on the stone, holding it there.' + once('barrow', '', ' There was nobody left to lay them on a shelf, or to lay the stone for them.') },
      { id: 'names', nouns: ['name', 'inscription'], x: 96, y: 110, reach: 400, try: ['read the names'], tryWhen: [{ if: [named], try: [] }, { if: [flag('{room}.read')], try: ['finish the name'] }], look: 'A column of names cut into the wall in letters you can read, each by a different hand, the oldest at the top: {k1}. {k2}. {k3}. Under them, the beginning of one more, {kpart}, and there the marks of the chisel stop. The rest of it is only scratched in, for the chisel to follow: {kname}.', lookWhen: [{ if: [named], look: 'A column of names cut into the wall, each by a different hand, the oldest at the top: {k1}. {k2}. {k3}. {kname}. The last is in your hand, and not well cut either.' }] },
      { id: 'tools', nouns: ['chisel'], x: 92, y: 118, reach: 40, look: 'A mallet and a chisel, laid down side by side under the names' + once('barrow', '.', ', the way somebody lays down tools they mean to pick up again.') },
      { id: 'broom', nouns: ['broom'], x: 300, y: 120, reach: 40, look: 'A broom of birch twigs, worn down to the binding, leaning in the corner.' + once('barrow', '', ' The floor of this room has been swept. A long time ago, but swept.') },
      { id: 'standing', nouns: ['wight'], x: standing[0] ?? 200, y: 108, reach: 400, look: `${they}, as close as ${n === 1 ? 'it' : 'they'} can get. ${n === 1 ? 'It does' : 'They do'} not turn. The back wall is the north wall.`, lookWhen: [{ if: [RESTED], look: `${satDown}. The back wall is the north wall. Whatever it was that ${n === 1 ? 'it' : 'they'} could hear through it has stopped.` }] },
      { id: 'goods', nouns: ['treasure', 'niche'], x: 241, y: 108, reach: 400, try: ['take the treasure'], look: 'In a niche in the back wall, what the first of them was buried with, before there were any stones: arm-rings, a cup, beads of amber, a heap of old silver gone black.', lookWhen: [{ if: [goods], look: 'The niche where the grave-goods were. You have them.' }], tryWhen: [{ if: [goods], try: [] }] },
    ],
    rules: [
      { on: ['take treasure', 'open treasure', 'take niche'], if: [goods], do: [{ say: 'You have had what was in it.' }] },
      {
        on: ['take treasure', 'open treasure', 'take niche'], if: [near('goods', 50)],
        do: [
          { set: '{here}.goods' }, { gold: 1 }, { sound: 'take' }, { score: 5, id: '{here}.goods' },
          { say: 'You take what the first of them was buried with: {purse} silver in old arm-rings and coin gone black. And among it, {trinketName}.' },
          { give: '{trinket}' },
          { chance: 0.5, do: [{ give: 'potion', took: 'And a red draught, put by for the road.' }] },
        ],
      },
      { on: ['take treasure', 'open treasure', 'take niche'], do: [{ say: 'You are not close enough.' }] },
      { on: ['read name', 'read inscription', 'count name'], do: [{ set: '{room}.read' }, { run: 'study', arg: 8 }, { cmd: 'look name' }] },
      { on: ['carve', 'carve name', 'carve inscription', 'chop name', 'use chisel', 'use chisel name', 'take chisel', 'use chisel inscription'], if: [named], do: [{ say: 'The name is finished. The tools are where they were.' }] },
      {
        on: ['carve', 'carve name', 'carve inscription', 'chop name', 'use chisel', 'use chisel name', 'take chisel', 'use chisel inscription'], if: [near('names', 60)],
        do: [{ set: '{here}.named' }, { score: 3, id: '{here}.named' }, { add: 'vaults.named', n: 1 }, { say: 'You take up the mallet and the chisel and finish the name: {kname}. It takes a while, and it is not good cutting either. You lay the tools down again side by side, the way you found them.' }] },
      { on: ['carve', 'carve name', 'carve inscription', 'chop name', 'use chisel', 'use chisel name', 'take chisel', 'use chisel inscription'], do: [{ say: 'You are not close enough.' }] },
      { on: ['sweep', 'sweep ground', 'use broom', 'take broom', 'sweep broom'], if: [near('broom', 60)], do: [{ set: '{here}.swept' }, { say: 'You take up the broom and sweep. The floor was clean already, more or less, and you sweep it anyway: round the one on the floor, and along the wall, and you put the broom back in its corner.' }] },
      { on: ['sweep', 'sweep ground', 'use broom', 'take broom', 'sweep broom'], do: [{ say: 'The broom is in the corner.' }] },
      { on: ['open bones', 'take menhir', 'open menhir', 'take bones', 'push menhir'], do: [{ say: 'Their hands are on it. You leave it where they put it.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The dust gives up what it knows. ' + once('barrow', 'One pair of feet went about this room for a long time, and stopped in the middle of it.', 'The floor of this room is worn in a ring, all the way round, by somebody walking it, round and round, for a long time. Then two marks in the middle, where somebody knelt; and the ring stops.') }] },
      SOL_RESTED,
      LET_BE,
      { on: 'sol', do: [{ say: 'SOL. Noon fills the round room. The dead at the back wall turn their faces from it, and stand so until it is gone, and then turn back. The one on the floor does not move at all.' }] },
      { on: ['talk wight', 'ask wight *', 'ask wight', 'call wight', 'shout'], do: [{ say: 'They do not answer. They are listening to the wall.' }] },
      { on: ['attack wight', 'push wight', 'pet wight', 'pull wight'], do: [{ say: 'It does not turn. None of them does. They are as near the north as they can get.' }] },
      { on: ['pray', 'pray *'], do: [{ say: 'You kneel a moment by the one on the floor.' + once('barrow', '', ' It seems the least you can do, and it is.') }] },
    ],
  };
}

const barrow: VaultDef = {
  id: 'barrow', biomes: ['open', 'deadwood', 'crags', 'pines'], odds: 0.05, mark: 'barrow',
  first: ['Long', 'Old', 'Low', 'Sun', 'Still', 'Laid', 'Quiet', 'Weighted'],
  second: ['Barrow', 'Howe', 'Mound', 'Long-Barrow'],
  purse: 40,
  variants: [
    { k1: 'GRIMA', k2: 'ULF', k3: 'THORA', kpart: 'AS', kname: 'ASTRID' },
    { k1: 'HROLF', k2: 'BERGLIOT', k3: 'SVEN', kpart: 'GUD', kname: 'GUDRUN' },
    { k1: 'KOLL', k2: 'THORDIS', k3: 'ARNE', kpart: 'HEL', kname: 'HELGA' },
    { k1: 'YNGVAR', k2: 'SOLVEIG', k3: 'TORE', kpart: 'SIG', kname: 'SIGNY' },
    { k1: 'AUD', k2: 'HALLBJORN', k3: 'ASA', kpart: 'TH', kname: 'THORKEL' },
    { k1: 'STEINAR', k2: 'RUNA', k3: 'EGIL', kpart: 'RAG', kname: 'RAGNHILD' },
    { k1: 'BERA', k2: 'KETIL', k3: 'GYDA', kpart: 'OD', kname: 'ODDVAR' },
    { k1: 'SKULI', k2: 'YRSA', k3: 'FINN', kpart: 'HER', kname: 'HERDIS' },
    { k1: 'DAGNY', k2: 'ORM', k3: 'JORUNN', kpart: 'VE', kname: 'VERMUND' },
  ],
  spare: { k1: 'OLAF', k2: 'INGA', k3: 'HALFDAN', kpart: 'GER', kname: 'GERD' },
  way: barrowWay,
  ends: { up: { t: 'portal' }, down: { t: 'portal' } },
  dress: [
    { at: 'roof', w: 14, prop: { t: 'roots', h: 22 } },
    { at: 'roof', w: 10, prop: { t: 'chink', h: 22, y1: 140 } },
    { at: 'wall', w: 16, prop: { t: 'pots' } },
    { at: 'wall', w: 16, prop: { t: 'rubble' } },
  ],
  steps: [
    { pieces: [passage] },
    { pieces: [hall('laid', 13, ['laid', 'laid', 'empty'], false), hall('laid', 17, ['laid', 'empty', 'laid', 'laid'], false)] },
    { chance: 0.6, pieces: [floorHall] },
    { chance: 0.4, pieces: [hall('older', 29, ['laid', 'laid', 'laid', 'empty'], true), hall('older', 31, ['laid', 'empty', 'laid'], true)] },
    { pieces: [keeperRoom('keeper', [202, 222]), keeperRoom('keeper', [212])] },
  ],
  rules: [
    { on: ['listen', 'listen *'], do: [{ say: 'Nothing. Then, a long way off in the stone, something like a stone settling. Then nothing.' }] },
    { on: ['dig', 'dig ground'], do: [{ say: 'Under the dust the floor is beaten earth, frozen, and under that, stone.' }] },
    { on: ['look sky'], do: [{ say: 'Capstones, low enough to touch. The sky is a long way up.' }] },
  ],
};

// =============================================================================================
// The mine

const unboarded = flag('{here}.open');
const mineWay: VaultDef['way'] = {
  at: 'back', r: 36, door: [-5, -3, 5, -1], open: [unboarded],
  seen: 'Against the foot of a little face of rock, two old timbers stand up out of the snow with a third across them, and boards nailed between.',
  seenWhen: [
    { if: [flag('{here}.burnt')], seen: 'Against the foot of a little face of rock, two old timbers stand up out of the snow with a third across them, charred, and the dark between them open.' },
    { if: [unboarded], seen: 'Against the foot of a little face of rock, two old timbers stand up out of the snow with a third across them, and the dark between them open.' },
  ],
  when: [
    { if: [not(unboarded)], prop: { t: 'adit', v: 'boarded' } },
    { if: [unboarded, not(flag('{here}.burnt'))], prop: { t: 'adit', v: 'burst' } },
    { if: [flag('{here}.burnt')], prop: { t: 'adit', v: 'burnt' } },
  ],
  thing: {
    nouns: ['adit', 'boards'], reach: 40,
    look: 'The mouth of an old working, going into the rock, framed with timbers and boarded across. The nails were driven from the inside: their points come through the boards toward you, bent over. The air that comes out between the boards is warmer than the air out here.',
    lookWhen: [{ if: [unboarded], look: 'The mouth of an old working, framed with timbers, going into the rock. The boards that shut it are gone. The air that comes out of it is warmer than the air out here.' }],
    try: ['chop the boards'],
    tryWhen: [{ if: [unboarded], try: ['go into the adit'] }, { if: [has('flint')], try: ['chop the boards', 'burn the boards'] }],
  },
  rules: [
    {
      on: 'veth', if: [not(unboarded), near('mine', 120)],
      do: [{ set: '{here}.open' }, { sound: 'take' }, { say: 'VETH. The boards go in all together with a noise like a felled tree, bar and all, and the dark behind them breathes out at you: warm. Warmer than out here.' }],
    },
    { on: ['chop boards', 'chop adit', 'attack boards', 'attack adit', 'open boards', 'open adit', 'pull boards', 'push boards', 'light boards', 'light adit', 'cast flame', 'use flint boards', 'enter adit'], if: [not(unboarded), near('mine', 70), BUSY], do: [{ say: 'Not with that about.' }] },
    {
      on: 'cast flame', aim: { at: 'burn the boards', use: 'burn' }, if: [not(unboarded), near('mine', 120)],
      do: [{ set: '{here}.open' }, { set: '{here}.burnt' }, { say: 'The flame takes the boards like dry kindling, which is what they are: they burn up and fall in, and the bar behind them with them, and the smoke goes into the rock and does not come out. Something in there draws.' }],
    },
    {
      on: ['light boards', 'light adit', 'use flint boards', 'use flint adit', 'light'], if: [not(unboarded), near('mine', 70), has('flint')],
      do: [{ run: 'pass', arg: 300 }, { set: '{here}.open' }, { set: '{here}.burnt' }, { say: 'You pile dead twigs against the boards and coax a fire up them. The wood is old and dry and takes well, and in the best part of an hour the boards have burned through and fallen in, and the bar behind them. The smoke goes into the rock, and does not come out. Something in there draws.' }],
    },
    {
      on: ['chop boards', 'chop adit', 'attack boards', 'attack adit', 'chop', 'use hatchet boards'], if: [not(unboarded), near('mine', 70), ARMED],
      do: [{ run: 'pass', arg: 400 }, { run: 'practise', arg: 'blade=4' }, { set: '{here}.open' }, { say: 'You set your edge to the boards. They are thick, and the nails are long, and there is a bar across them on the inside that takes as long as all the rest. It is most of an hour. Then they are in pieces in the snow, and the dark behind them breathes out at you: warm.' }],
    },
    { on: ['chop boards', 'chop adit', 'attack boards', 'attack adit', 'chop'], if: [not(unboarded), near('mine', 70)], do: [{ say: EDGELESS }] },
    { on: ['open boards', 'open adit', 'pull boards', 'push boards', 'enter adit'], if: [not(unboarded), near('mine', 70)], do: [{ say: 'Boarded from the inside, and barred. Something sharp would get through, in time; or something that burns; or a word that pushes.' }] },
    { on: ['knock boards', 'knock adit', 'knock'], if: [not(unboarded), near('mine', 70)], do: [{ say: 'You knock. The boards are thick and the nails are long. Nobody knocks back.' }] },
    { on: ['listen', 'listen adit', 'listen boards'], if: [near('mine', 70)], do: [{ say: 'Water, dripping, a long way in. And the air that comes out to you is warm.' }] },
    { on: 'orun', if: [not(unboarded)], do: [{ say: 'ORUN. The drift in front of the boards gives up its prints: ' + once('mine', 'old ones, going in. Behind', 'feet, a great many of them, big and small and smaller, going in. None coming out. Behind') + ' the boards a bar is still across the door, in brackets, on the inside.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The drift gives up its prints: ' + once('mine', 'old ones, going in, and yours.', 'feet, a great many, going in, and none coming out but yours.') }] },
  ],
};

const MINE = (seed: number, sets: number[]) => [{ t: 'minewall', floor: FLOOR, seed, pts: [sets] }, { t: 'rubblefloor', floor: FLOOR, ramp: 'rock', seed: seed + 5 }];

const aditRoom: VaultPiece = {
  id: 'adit',
  up: { t: 'aditframe', v: 'day' },
  look: 'An old working, going into the hill: rock walls cut by hand, and timbers holding up the roof. It is warmer than outside. Snowshoes hang on pegs, a sledge stands on its end, and the post by the way on is cut all over with strokes.',
  layers: MINE(41, [132, 236]),
  props: [{ t: 'tally', x: 253, y: FLOOR }, { t: 'pegs', x: 130, y: FLOOR }],
  things: [
    { id: 'tally', nouns: ['inscription'], x: 252, y: 108, reach: 44, try: ['read the tally'], look: 'Strokes cut into the post in rows of seven: days, and the rows weeks. A great many rows.' + once('mine', '', ' Partway down the hand changes, smaller and neater; and lower down it changes again, and the last row has three strokes in it.') },
    { id: 'gear', nouns: ['pegs', 'sledge'], x: 130, y: 108, reach: 400, look: 'Snowshoes hung on pegs, a good many pairs, big and small, and a sledge stood on end against the rock' + once('mine', '.', ': put away tidily, by people who meant to go out again when it was fit to.') },
    { id: 'air', nouns: ['air', 'weather'], x: 160, y: 120, reach: 400, look: 'Warmer down here than up there. Not warm; but it has not been winter down here for a long time. It never was.' },
  ],
  rules: [
    { on: ['read inscription', 'count inscription', 'count'], do: [{ say: 'Rows of seven, a great many of them. You count to a hundred and twenty rows and give up.' + once('mine', '', ' The hand changes twice. The last row has three strokes in it.') }] },
    { on: ['pet inscription', 'pet adit', 'knock inscription', 'knock adit', 'knock'], do: [{ say: 'The rock is not cold.' + once('mine', '', ' You had forgotten rock could be anything else.') }] },
    { on: ['smell', 'smell air'], do: [{ say: 'Old smoke, wet rock, and people, a long time ago.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The floor of the gallery gives up its prints: ' + once('mine', 'feet coming in, every size, a great many of them, and none going out.', 'feet coming in, every size, a great many of them, and none going out. And smaller prints that do not come in from the door at all, but start here, a few steps at a time: children\'s, walking for the first time.') }] },
  ],
};

const frozen = flag('{room}.frozen');
const planks = flag('{room}.planks');
const LEFT = near('up', 130);
const waterRoom: VaultPiece = {
  id: 'water',
  look: 'The gallery dips here, and the dip is full of water from wall to wall: black, and still, and not frozen. It is the first water you have seen since you came north that is not ice.',
  lookWhen: [{ if: [frozen], look: 'The gallery dips here, and the dip is ice from wall to wall, white, and creaking now and then as it settles.' }],
  layers: MINE(43, [70, 290]),
  props: [],
  when: [
    { if: [not(frozen)], props: [{ t: 'pool', x: 118, y: FLOOR, w: 94 }] },
    { if: [planks, not(frozen)], props: [{ t: 'sunkplanks', x: 118, y: 140, w: 94 }] },
    { if: [frozen], props: [{ t: 'pool', x: 118, y: FLOOR, w: 94, v: 'ice' }] },
  ],
  things: [
    {
      id: 'water', nouns: ['water', 'tarn'], x: 165, y: 132, reach: 400,
      look: 'Water across the floor from wall to wall, black and still. It is not frozen: down here it never was. You cannot see the bottom.',
      lookWhen: [{ if: [frozen], look: 'Ice from wall to wall, where the water was, white with cold. It holds.' }, { if: [planks], look: 'Water across the floor from wall to wall, black and still, and a hand under it, planks laid end to end on trestles from one side to the other.' }],
      try: ['wade through the water'], tryWhen: [{ if: [frozen], try: [] }],
    },
  ],
  rules: [
    {
      on: 'iska', if: [not(frozen)],
      do: [{ set: '{room}.frozen' }, { say: 'ISKA. The warmth goes out of the water all at once, and out of the air over it, and out of your fingers; and it is ice from wall to wall, white with it, creaking. It holds.' }],
    },
    {
      on: 'cast frost', aim: { at: 'freeze the water', use: 'water', nouns: ['tarn', 'water'] }, if: [not(frozen)],
      do: [{ set: '{room}.frozen' }, { say: 'The frost goes out over the water and the water takes it gladly, as if it had been waiting: it whitens from the edges in, and creaks, and is ice from wall to wall. It holds.' }],
    },
    { on: ['swim water', 'swim', 'swim tarn', 'enter water', 'enter tarn'], if: [frozen], do: [{ say: 'It is ice now. Walk across.' }] },
    { on: ['swim water', 'swim', 'swim tarn', 'enter water', 'enter tarn'], if: [BUSY], do: [{ say: 'Not with that about.' }] },
    { on: ['swim water', 'swim', 'swim tarn', 'enter water', 'enter tarn'], if: [planks, LEFT], do: [{ sound: 'hurt' }, { hurt: 3, why: 'The water in an old working.' }, { say: 'You find the planks with your feet and go over them knee-deep, slowly, one hand on the rock. It is cold enough to stop your heart for a beat, and then you are across.' }, { goto: '{room}', x: 236, y: 132, dir: 'right', stay: true }] },
    { on: ['swim water', 'swim', 'swim tarn', 'enter water', 'enter tarn'], if: [planks], do: [{ sound: 'hurt' }, { hurt: 3, why: 'The water in an old working.' }, { say: 'You find the planks with your feet and go over them knee-deep, slowly, one hand on the rock. It is cold enough to stop your heart for a beat, and then you are across.' }, { goto: '{room}', x: 96, y: 132, dir: 'left', stay: true }] },
    { on: ['swim water', 'swim', 'swim tarn', 'enter water', 'enter tarn'], if: [LEFT], do: [{ sound: 'hurt' }, { hurt: 10, why: 'The water in an old working.' }, { warm: -75 }, { say: 'You wade in. It is not frozen, and it is very nearly: it takes your breath and then your legs, and it is up to your chest in the middle. By the far side you are shaking so hard you can barely climb out.' }, { goto: '{room}', x: 236, y: 132, dir: 'right', stay: true }] },
    { on: ['swim water', 'swim', 'swim tarn', 'enter water', 'enter tarn'], do: [{ sound: 'hurt' }, { hurt: 10, why: 'The water in an old working.' }, { warm: -75 }, { say: 'You wade in. It is not frozen, and it is very nearly: it takes your breath and then your legs, and it is up to your chest in the middle. By the far side you are shaking so hard you can barely climb out.' }, { goto: '{room}', x: 96, y: 132, dir: 'left', stay: true }] },
    { on: ['drink water', 'drink tarn', 'drink'], if: [not(frozen)], do: [{ heal: 4 }, { say: 'You kneel at the edge and drink. It is not frozen, and it tastes of iron and of a long way down.' + once('mine', '', ' You had forgotten water could be like this.') }] },
    { on: 'orun', if: [not(frozen)], do: [{ set: '{room}.planks' }, { say: 'ORUN. The black water goes clear as air, to the bottom; and there, a hand under the surface, are planks laid end to end on trestles, from one side to the other. The water came up after they laid them.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The ice goes clear, and under it the planks they laid, on their trestles, from one side to the other.' }] },
    { on: 'sol', if: [not(frozen)], do: [{ set: '{room}.planks' }, { say: 'SOL. For a moment it is noon, and the water is a summer pond, green to the bottom, with planks laid along it on trestles a hand under the surface. Then it is black again.' }] },
    { on: 'veth', if: [not(frozen)], do: [{ say: 'VETH. The water heaves away up the gallery and comes back and slops over your boots, and is still again. Pushing it does not make there be less of it.' }] },
    { on: 'cast light', aim: { at: 'light the water', use: 'floor', nouns: ['tarn', 'water', 'ground'] }, if: [not(frozen), not(planks)], do: [{ set: '{room}.planks' }, { say: 'You hold the light down close to the water, and it goes in. A hand under the surface there are planks, laid end to end on trestles, from one side to the other.' }] },
    { on: 'cast flame', aim: { at: 'boil the water', use: '', nouns: ['tarn', 'water'], quiet: true }, if: [not(frozen)], do: [{ say: 'The flame hisses on the water and goes out.' }] },
    { on: ['fish', 'fish water'], do: [{ say: 'Nothing lives in it. Nothing ever has.' }] },
    { on: ['enter passage'], if: [not(frozen), LEFT], do: [{ say: 'The water is in the way, from wall to wall. There is no going round it: only through it, or over it, somehow.' }] },
    { on: ['leave', 'enter arch'], if: [not(frozen), not(LEFT)], do: [{ say: 'The water is between you and the way back up. There is no going round it: only through it again, or over it, somehow.' }] },
  ],
};

const lit = flag('{room}.lit');
const cache = flag('{room}.cache');
const cacheTaken = flag('{room}.taken');
const livingRoom: VaultPiece = {
  id: 'living',
  bright: [lit],
  look: 'Here the working opens out, and people lived in it: beds built into the rock, a hearth with a smoke-hole cut up through the roof, a table with stools, a cradle. Low on the wall, at the height of a child, pictures are scratched in the rock.',
  lookWhen: [{ if: [lit], look: 'Here the working opens out, and people lived in it: beds built into the rock, a hearth with a fire in it now, and the smoke going up its hole; a table with stools, a cradle. Low on the wall, at the height of a child, pictures are scratched in the rock.' }],
  layers: MINE(47, [300]),
  props: [
    { t: 'fireplace', x: 82, y: FLOOR, w: 44, v: 'hut', lit: -1 },
    { t: 'scratches', x: 150, y: FLOOR + 22 },
    { t: 'boxbed', x: 226, y: FLOOR, w: 42, h: 46, ramp: 'brown' },
    { t: 'table', x: 150, y: 142, w: 46 },
    { t: 'stool', x: 120, y: 146 },
    { t: 'stool', x: 182, y: 146 },
    { t: 'cradle', x: 104, y: 158 },
  ],
  when: [
    { if: [lit], props: [{ t: 'fireplace', x: 82, y: FLOOR, w: 44, v: 'hut', lit: 1 }], lights: [{ x: 82, y: 90, r: 120, i: 0.9, kind: 'warm' }] },
    { if: [cache, not(cacheTaken)], props: [{ t: 'niche', x: 248, y: 84, w: 12, h: 10 }] },
  ],
  things: [
    { id: 'beds', nouns: ['bed'], x: 226, y: 108, reach: 400, look: 'A bed built into the rock with doors to it, the way beds are built in a house that has to keep the cold out, and a good many places worn smooth along the wall where others were. Furs in it, gone to dust.' },
    {
      id: 'hearth', nouns: ['hearth', 'smoke'], x: 82, y: 108, reach: 400,
      look: 'A hearth against the rock, and the soot of it going up a hole cut in the roof: they burned what they could get down here, and the smoke went up the hole and out somewhere on the hill. Wood is stacked by it, dry.',
      lookWhen: [{ if: [lit], look: 'A fire in their hearth, and the smoke going up the hole in the roof as it used to. It is warm here. It is warm enough to sleep.' }],
      try: [], tryWhen: [{ if: [lit], try: ['sleep by the fire'] }, { if: [{ any: [has('flint'), has('torch')] }], try: ['light the hearth'] }],
    },
    { id: 'drawing', nouns: ['drawing', 'inscription'], x: 160, y: 108, reach: 400, try: ['look at the pictures'], look: 'Pictures scratched into the rock, low down, at the height of a child. A sun, as anybody draws one. A house, and a tree, carefully. Another sun.' + once('mine', ' More suns, each a little less like one.', ' Then the suns go strange: one with a face, one square, one with a door in it, one standing up on legs. Whoever drew those had never seen one. They had only been told.') },
    { id: 'cradle', nouns: ['sledge'], x: 104, y: 160, reach: 40, look: 'A cradle on rockers, with suns cut into the ends of it.' },
    { id: 'table', nouns: ['table', 'stool'], x: 150, y: 144, reach: 400, look: 'A table, with bowls on it turned upside down' + once('mine', '.', ', the way you leave them when you mean to come back to supper.') },
    { id: 'cache', nouns: ['chest', 'pack'], x: 254, y: 120, reach: 400, hidden: true, icon: 'chest', look: 'A hole behind a board the colour of the rock, low down by the bed, and a leather bag in it, heavy.', lookWhen: [{ if: [cacheTaken], look: 'The hole behind the board, empty now.' }], try: ['open the bag'], tryWhen: [{ if: [cacheTaken], try: [] }] },
  ],
  rules: [
    { on: ['light hearth', 'light', 'use flint', 'use flint hearth', 'use torch hearth', 'light hearth torch', 'cast flame', 'warm'], aim: { at: 'light the hearth', use: '', quiet: true }, if: [lit], do: [{ say: 'It is lit. Warm yourself; sleep, if you like. Nothing comes down here.' }] },
    { on: ['light hearth', 'light', 'use flint', 'use flint hearth', 'use torch hearth', 'light hearth torch', 'cast flame'], aim: { at: 'light the hearth', use: 'hearth' }, if: [near('hearth', 70), { any: [has('flint'), has('torch'), knows('flame')] }], do: [{ set: '{room}.lit' }, { sound: 'take' }, { say: 'The wood by the hearth is as dry as the day it came down, and it catches at once. The smoke finds its hole and goes up it' + once('mine', '.', ', as if it remembered the way.') + ' It is warm here; warm enough to sleep.' }] },
    { on: ['light hearth', 'light', 'use flint hearth'], if: [near('hearth', 70)], do: [{ say: 'The wood is dry and laid ready. You have nothing to light it with.' }] },
    { on: ['sleep', 'sleep bed', 'sleep hearth', 'wait', 'warm'], if: [lit, near('hearth', 120)], do: [{ run: 'pass', arg: 'dawn' }, { run: 'rest' }, { set: '{room}.lit', to: false }, { say: 'You sleep by their fire, in the warm, in the bed somebody made for it, and nothing comes. You wake whole. The fire is ash, and you lay the hearth again as you found it, for whoever is next.' }] },
    { on: ['sleep', 'sleep bed'], do: [{ say: 'The beds are dust, and the floor is rock, and you would be cold before you were asleep. A fire would make all the difference.' }] },
    { on: ['knock inscription', 'knock', 'knock bed', 'knock drawing', 'pet inscription'], if: [not(cache)], do: [{ set: '{room}.cache' }, { show: 'cache' }, { say: 'You go along the rock, knocking. By the bed it rings hollow: a board, the colour of the rock, and behind it a hole, and a leather bag in the hole.' }] },
    { on: 'orun', if: [not(cache)], do: [{ set: '{room}.cache' }, { show: 'cache' }, { say: 'ORUN. The wall by the bed goes clear: behind a board the colour of the rock is a hole, and a leather bag in it, heavy.' }] },
    { on: 'orun', do: [{ say: 'ORUN. Under the dust of the floor, ' + once('mine', 'old prints, round the table and the beds.', 'round the table, the prints of the people who sat at it, a great many times; and the little ones under it.') }] },
    { on: ['open chest', 'take chest', 'open pack', 'take pack'], if: [cacheTaken], do: [{ say: 'Empty. You saw to that.' }] },
    { on: ['open chest', 'take chest', 'open pack', 'take pack'], if: [cache, near('cache', 50)], do: [{ set: '{room}.taken' }, { gold: 0.25 }, { sound: 'take' }, { score: 2, id: '{room}.taken' }, { say: '{p25} silver, in a leather bag: worked out of the seam, and put by, for when they went up again.' }] },
    { on: ['read drawing', 'read inscription', 'pet drawing'], do: [{ cmd: 'look drawing' }] },
    { on: ['count bed', 'count'], do: [{ say: once('mine', 'One bed still in the rock, and the marks where others were.', 'One bed still in the rock, and the marks of a good many more along the wall where they were broken up for the fire, last of all.') }] },
    { on: ['sit', 'sit stool', 'sit table'], do: [{ say: 'You sit at their table a while, with the bowls turned over.' }] },
    { on: ['push sledge', 'pet sledge', 'use sledge'], do: [{ say: 'You rock the cradle with one finger. It goes on rocking a while after you stop.' }] },
  ],
};

const clear = flag('{room}.clear');
const dampRoom: VaultPiece = {
  id: 'damp',
  look: 'The gallery goes on down, lower and narrower, and the air in it lies still and heavy, as if it had settled there. Halfway along, a door of hide hangs in the mouth of a side passage.',
  lookWhen: [{ if: [clear], look: 'The gallery goes on down, lower and narrower. The air moves in it now, cold and clean, from somewhere above. Halfway along, the door of hide in the side passage is tied up out of the way.' }],
  layers: MINE(53, [110, 210]),
  props: [{ t: 'airdoor', x: 160, y: FLOOR }],
  when: [
    { if: [flag('{room}.tied')], props: [{ t: 'airdoor', x: 160, y: FLOOR, v: 'open' }] },
    { if: [flag('{room}.cage')], props: [{ t: 'cage', x: 248, y: 120 }] },
  ],
  // The way on is open, but nobody gets far down it until the air moves.
  on: { if: [clear], locked: 'You go on down the gallery, and halfway along your head starts to swim, and the light you carry shrinks and goes blue at the root. You come back up, quickly, and it is better. The air down there is wrong: it lies in the bottom of the working like water in a ditch.' },
  things: [
    { id: 'airdoor', nouns: ['door'], x: 160, y: 110, reach: 400, look: 'A door of hide on a frame, hung in the mouth of a side passage: not to keep anybody out, but to make the air go round. Shut, it sends all the air one way, and none of it this way.', lookWhen: [{ if: [flag('{room}.tied')], look: 'The door of hide, tied up out of the way. The air comes through.' }], try: ['open the door'], tryWhen: [{ if: [{ any: [clear, flag('{room}.tied')] }], try: [] }] },
    { id: 'air', nouns: ['air'], x: 240, y: 130, reach: 400, look: 'It looks like any other air. That is the trouble with it.', lookWhen: [{ if: [clear], look: 'Clean and cold, and moving.' }] },
    { id: 'cage', nouns: ['cage'], x: 248, y: 122, reach: 60, hidden: true, look: 'A little wicker cage, and in it a heap of yellow feathers. Somebody brought a bird down here to tell them when the air was wrong. It told them.' },
  ],
  rules: [
    { on: 'veth', if: [not(clear)], do: [{ set: '{room}.clear' }, { say: 'VETH. The word goes down the gallery like a slammed door, and the dead air goes ahead of it; and behind it, down from somewhere above, comes cold clean air, and the torch flame stands up straight.' }] },
    { on: ['open door', 'push door', 'pull door', 'use door', 'open air'], if: [not(clear), near('airdoor', 60), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: ['open door', 'push door', 'pull door', 'use door', 'open air'], if: [not(clear), near('airdoor', 60)], do: [{ run: 'pass', arg: 400 }, { set: '{room}.clear' }, { set: '{room}.tied' }, { set: 'hero.pose', to: 'sit' }, { say: 'You roll the hide up and tie it out of the way, and sit down to wait. For a long time nothing. Then a breath of cold comes out of the side passage, and another, and the air in the gallery begins to move. It is most of an hour before it is fit to go down.' }] },
    { on: ['open door', 'push door', 'pull door', 'use door'], if: [clear], do: [{ say: 'The air is moving. That was what it was for.' }] },
    { on: 'orun', if: [not(flag('{room}.cage'))], do: [{ set: '{room}.cage' }, { show: 'cage' }, { say: 'ORUN. At the foot of the gallery, under the dust, ' + once('mine', 'a little wicker cage, empty.', 'a little wicker cage, and in it a heap of yellow feathers.') }] },
    { on: 'orun', do: [{ say: 'ORUN. Nothing else here is hiding. The air never was: you just cannot see it.' }] },
    { on: ['smell', 'smell air'], if: [not(clear)], do: [{ say: 'It does not smell of anything. That is the trouble with it.' }] },
    { on: ['smell', 'smell air'], do: [{ say: 'Cold, and clean, and coming from somewhere above.' }] },
    { on: ['blow', 'blow air'], if: [not(clear)], do: [{ say: 'You blow. It makes no difference to a whole gallery of it. Something has to move all of it at once.' }] },
  ],
};

const cleared = flag('{room}.cleared');
const gap = flag('{room}.gap');
const fallRoom: VaultPiece = {
  id: 'fall',
  look: 'The roof has come down here, some time ago, and the rock fills the way on from floor to roof. A pick lies beside it, its haft worn pale by hands.',
  lookWhen: [{ if: [cleared], look: 'The roof came down here, some time ago. The rock lies heaped to one side of the way on now, and the way on is open.' }],
  layers: MINE(59, [150]),
  props: [],
  down: { t: 'aditframe' },
  when: [{ if: [not(cleared)], props: [{ t: 'fall', x: 276, y: FLOOR }] }, { if: [cleared], props: [{ t: 'fall', x: 276, y: FLOOR, v: 'cleared' }] }],
  on: { if: [{ any: [cleared] }], locked: 'Rock fills the way on, floor to roof.' },
  things: [
    {
      id: 'fall', nouns: ['boulder'], x: 246, y: 126, reach: 400,
      look: 'Fallen rock, from floor to roof, filling the way on. The roof over it is raw where it came from. A pick lies by it.',
      lookWhen: [{ if: [cleared], look: 'The fallen rock, heaped to one side. The way on is open.' }, { if: [gap], look: 'Fallen rock, from floor to roof, filling the way on; except at the very top, under the roof, where there is a gap a body could get through on its belly.' }],
      try: ['dig out the rocks'], tryWhen: [{ if: [cleared], try: [] }, { if: [gap], try: ['climb the rocks', 'dig out the rocks'] }],
    },
  ],
  rules: [
    { on: ['dig boulder', 'dig', 'take boulder', 'push boulder', 'pull boulder', 'chop boulder', 'use hatchet boulder'], if: [not(cleared), near('fall', 70), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: ['dig boulder', 'dig', 'take boulder', 'push boulder', 'pull boulder', 'chop boulder', 'use hatchet boulder'], if: [not(cleared), near('fall', 70)], do: [{ run: 'pass', arg: 800 }, { run: 'practise', arg: 'blade=4' }, { set: '{room}.cleared' }, { set: 'hero.pose', to: 'kneel' }, { say: 'You take up the pick. Somebody wore that haft pale, and it fits the hands. You work at the fall from the top down, and heap what comes away to one side. It is the best part of two hours, and you are sore all over at the end of it, but the way on is open.' }] },
    { on: 'veth', if: [not(cleared), near('fall', 120)], do: [{ set: '{room}.cleared' }, { sound: 'hurt' }, { hurt: 6, why: 'A word said at a roof that was only just holding.' }, { say: 'VETH. The fallen rock goes through the way on like a fist through a shutter; and the roof over it, which was only just holding, comes down after it, a good deal of it on you. When the dust settles the way on is open, and you are bleeding.' }] },
    { on: 'orun', if: [not(cleared), not(gap)], do: [{ set: '{room}.gap' }, { say: 'ORUN. The fall goes clear as smoke. At the very top, under the roof, there is a gap a body could get through on its belly; and beyond it the gallery goes on, down.' }] },
    { on: ['climb boulder', 'climb', 'enter gap', 'climb gap', 'hide boulder'], if: [gap, not(cleared)], do: [{ say: 'You climb the fall and worm through the gap at the top on your belly, with the roof on your back the whole way, and slide down the far side on a little avalanche of stones.' }, { goto: '{next}', x: 62, y: 128, dir: 'right' }] },
    { on: ['climb boulder', 'climb'], if: [not(cleared)], do: [{ say: 'You climb the fall. It goes all the way to the roof, and so do you, and there is nowhere to go from there.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The roof over the way on is raw, and settled. It will hold now. Probably.' }] },
  ],
};

const deepGoods = flag('{here}.goods');
function deepRoom(id: string, standing: number[]): VaultPiece {
  const COUNT = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  const n = standing.length;
  return {
    id,
    look: `The working ends here, at a seam of silver followed back into the rock as far as arms could reach. Baskets of ore stand by the face, ready to go up. At the end of the gallery, with their faces to the rock, the dead stand close together.`,
    lookWhen: [
      { if: [RESTED, deepGoods], look: 'The working ends here, at a seam of silver followed back into the rock as far as arms could reach. Baskets stand by the face, empty now. At the end of the gallery the dead have sat down, close together, with their faces to the rock.' },
      { if: [RESTED], look: 'The working ends here, at a seam of silver followed back into the rock as far as arms could reach. Baskets of ore stand by the face, ready to go up. At the end of the gallery the dead have sat down, close together, with their faces to the rock.' },
      { if: [deepGoods], look: 'The working ends here, at a seam of silver followed back into the rock as far as arms could reach. Baskets stand by the face, empty now. At the end of the gallery, with their faces to the rock, the dead stand close together.' },
    ],
    layers: MINE(61, [60]),
    props: [
      { t: 'seam', x: 116, y: FLOOR, w: 96 },
    ],
    when: [...facing(standing, 3, 0.05), { if: [not(deepGoods)], props: [{ t: 'baskets', x: 112, y: 150, r: 3 }] }],
    things: [
      { id: 'seam', nouns: ['seam', 'ore'], x: 116, y: 108, reach: 400, look: 'A seam of silver in the rock, followed back in a long scoop as far as arms could reach. It is not worked out. They stopped.', try: [], tryWhen: [{ if: [deepGoods, not(flag('{room}.worked'))], try: ['dig the seam'] }] },
      { id: 'baskets', nouns: ['treasure', 'pack', 'ore'], x: 112, y: 152, reach: 400, look: 'Baskets of broken ore set down by the face, ready to go up. Silver glints in the broken rock. Somebody has been through them since and picked out the best, and put it in a bag on top' + once('mine', '.', ', as if for whoever came.'), lookWhen: [{ if: [deepGoods], look: 'Baskets, emptied of the best of what was in them. You have it.' }], try: ['take the treasure'], tryWhen: [{ if: [deepGoods], try: [] }] },
      { id: 'dead', nouns: ['wight'], x: standing[Math.floor(n / 2)], y: 108, reach: 400, look: `${COUNT[n]} of them, standing close together at the end of the gallery with their faces to the rock, as near to it as they can get.${once('mine', '', ' Their clothes are the clothes of people who lived in the warm.')} They do not turn. The end of the gallery is its north end.`, lookWhen: [{ if: [RESTED], look: `${COUNT[n]} of them, sitting close together at the end of the gallery with their hands in their laps and their faces to the rock.` }] },
    ],
    rules: [
      { on: ['take treasure', 'open treasure', 'take work', 'take seam', 'take ore', 'take pack', 'open pack'], if: [deepGoods], do: [{ say: 'You have had the best of it. There is the seam, if you have two hours.' }] },
      {
        on: ['take treasure', 'open treasure', 'take work', 'take seam', 'take ore', 'take pack', 'open pack'], if: [near('baskets', 50)],
        do: [
          { set: '{here}.goods' }, { gold: 1 }, { sound: 'take' }, { score: 5, id: '{here}.goods' },
          { say: 'You take the bag from the top of the baskets: {purse} silver, picked out of the ore and beaten into rough bars. And at the bottom of the bag, {trinketName}.' },
          { give: '{trinket}' },
        ],
      },
      { on: ['take treasure', 'open treasure'], do: [{ say: 'You are not close enough.' }] },
      { on: ['dig seam', 'dig ore', 'chop seam', 'attack seam', 'dig'], if: [flag('{room}.worked')], do: [{ say: 'You have had what two hours will get out of it. It goes on into the rock, further than anybody will follow it now.' }] },
      { on: ['dig seam', 'dig ore', 'chop seam', 'attack seam', 'dig'], if: [BUSY], do: [{ say: 'Not with that about.' }] },
      { on: ['dig seam', 'dig ore', 'chop seam', 'attack seam', 'dig'], if: [near('seam', 70)], do: [{ run: 'pass', arg: 800 }, { set: '{room}.worked' }, { gold: 0.3 }, { sound: 'take' }, { say: 'There is a pick by the baskets. You work the seam the way they did, by the light you brought, with the dead at the end of the gallery, who do not turn. It is two hours, and what comes out of it is {p30} silver, and an ache in both arms.' }] },
      { on: ['dig seam', 'dig ore', 'chop seam', 'attack seam'], do: [{ say: 'You are not close enough.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The dust of the floor gives up their prints: ' + once('mine', 'each pair coming straight here from the way up, and stopping at the rock.', 'one pair at a time, over years, each coming straight here from the way up, and stopping at the rock. None going back.') }] },
      SOL_RESTED,
      LET_BE,
      { on: 'sol', do: [{ say: 'SOL. For a moment it is noon at the end of the working, and the dead turn their faces from it, every one, and stand so with their eyes shut until it is gone. Then they turn back to the rock.' }] },
      { on: ['talk wight', 'ask wight *', 'ask wight', 'call wight', 'shout'], do: [{ say: 'They do not answer. One of them is no taller than your belt.' }] },
      { on: ['attack wight', 'push wight', 'pet wight', 'pull wight'], do: [{ say: 'It does not turn. None of them does. They are as near the north as they can get.' }] },
      { on: ['count wight', 'count'], do: [{ say: `${COUNT[n]}.${once('mine', '', ' And the beds upstairs were for a good many more.')}` }] },
      { on: ['listen', 'listen wight'], do: [{ say: 'Nothing. They are not breathing; you knew that, and listened anyway.' }] },
    ],
  };
}

const mine: VaultDef = {
  id: 'mine', biomes: ['crags'], odds: 0.13, mark: 'crag',
  first: ['Old', 'Deep', 'Warm', 'Silver', 'Shut', 'Long', 'Low'],
  second: ['Working', 'Delving', 'Adit', 'Diggings', 'Mine'],
  purse: 46,
  way: mineWay,
  ends: { up: { t: 'aditframe' }, down: { t: 'aditframe' } },
  over: [{ t: 'veins', floor: FLOOR }],
  dress: [
    { at: 'wall', w: 8, prop: { t: 'lampniche' } },
    { at: 'wall', w: 18, prop: { t: 'gear' } },
    { at: 'wall', w: 10, prop: { t: 'spareprop' } },
    { at: 'floor', w: 14, prop: { t: 'drip' } },
  ],
  steps: [
    { pieces: [aditRoom] },
    { chance: 0.55, pieces: [waterRoom] },
    { pieces: [livingRoom] },
    { chance: 0.5, pieces: [dampRoom] },
    { chance: 0.5, pieces: [fallRoom] },
    { pieces: [deepRoom('deep', [196, 210, 224, 238, 252]), deepRoom('deep', [204, 218, 232, 246]), deepRoom('deep', [210, 224, 238])] },
  ],
  rules: [
    { on: ['listen', 'listen *'], do: [{ say: 'Water dripping, somewhere further in. Your own breath. Nothing else.' }] },
    { on: ['look sky'], do: [{ say: 'Rock, and timbers holding it up. The sky is a long way up, and some way off.' }] },
    { on: ['shout', 'call'], do: [{ say: 'Your voice goes away down the gallery and comes back smaller. Nobody else\'s does.' }] },
  ],
};

// =============================================================================================
// The cellar

const bared = flag('{here}.found');
const hatchOpen = flag('{here}.open');
const cellarWay: VaultDef['way'] = {
  at: 'spot', r: 30, door: [-8, -5, 8, -2], open: [hatchOpen],
  seen: 'Among the footings of a fallen house, the snow lies flatter and squarer in one place than anywhere else.',
  seenWhen: [
    { if: [hatchOpen], seen: 'Among the footings of a fallen house a hatch lies thrown back on the snow, and steps go down into the dark.' },
    { if: [bared], seen: 'Among the footings of a fallen house is a hatch of boards with an iron ring, frozen shut.' },
  ],
  when: [
    { if: [not(bared)], prop: { t: 'hatch', v: 'snow' } },
    { if: [bared, not(hatchOpen)], prop: { t: 'hatch', v: 'bare' } },
    { if: [hatchOpen], prop: { t: 'hatch', v: 'open' } },
  ],
  thing: {
    nouns: ['hatch'], reach: 40,
    look: 'A square of snow among the footings of a house, flatter than the snow round it, the way snow lies on boards.',
    lookWhen: [
      { if: [hatchOpen], look: 'A hatch, thrown back, and stone steps going down under where the house stood, into the dark.' },
      { if: [bared], look: 'A hatch of boards in the floor of the fallen house, with an iron ring in it, and ice in every crack. It is frozen into its frame.' },
    ],
    try: ['dig into the snow'],
    tryWhen: [
      { if: [hatchOpen], try: ['go through the hatch'] },
      { if: [bared, has('torch')], try: ['melt the hatch with the torch', 'chop the hatch'] },
      { if: [bared, has('flint')], try: ['light a fire', 'chop the hatch'] },
      { if: [bared], try: ['open the hatch', 'chop the hatch'] },
    ],
  },
  rules: [
    {
      on: ['dig hatch', 'dig snow', 'dig', 'dig ground', 'knock hatch', 'knock ground', 'knock', 'jump', 'jump hatch', 'take snow'], if: [not(bared), near('cellar', 60)],
      do: [{ set: '{here}.found' }, { say: 'The snow rings hollow under your boot: boards. You scrape them bare: a hatch in the floor of what was a house, with an iron ring in it, and ice in every crack.' }],
    },
    { on: 'orun', if: [not(hatchOpen)], do: [{ set: '{here}.found' }, { say: 'ORUN. The snow goes clear, and under it a hatch of boards with an iron ring; and under the hatch, steps going down, and casks, and the dark.' }] },
    { on: ['open hatch', 'pull hatch', 'take hatch', 'enter hatch'], if: [bared, not(hatchOpen), near('cellar', 60)], do: [{ say: 'Frozen into its frame. Something warm would free it; or a blade, given long enough; or a word that throws.' }] },
    { on: ['veth'], if: [bared, not(hatchOpen), near('cellar', 120)], do: [{ set: '{here}.open' }, { sound: 'take' }, { say: 'VETH. The hatch jumps out of its frame in a shower of ice, goes end over end, and lands on its back in the snow. Steps go down into the dark.' }] },
    { on: ['sol', 'cast flame'], aim: { at: 'thaw the hatch', use: 'thaw', nouns: ['tarn'] }, if: [bared, not(hatchOpen), near('cellar', 120)], do: [{ set: '{here}.open' }, { say: 'The ice in the cracks runs out of them like water out of a sieve, and steams. You take the ring and pull, and the hatch comes up, and steps go down into the dark.' }] },
    { on: ['light', 'light hatch', 'use flint', 'use flint hatch', 'melt hatch', 'warm hatch', 'use torch hatch', 'melt'], if: [bared, not(hatchOpen), near('cellar', 60), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: ['use torch hatch', 'light hatch torch', 'melt hatch torch', 'warm hatch torch'], if: [bared, not(hatchOpen), near('cellar', 60), has('torch')], do: [{ run: 'pass', arg: 200 }, { set: '{here}.open' }, { say: 'You light the torch and run it along the cracks. The ice hisses out of them a finger at a time, and in a while the ring will turn, and the hatch comes up. Steps go down into the dark.' }] },
    { on: ['light', 'light hatch', 'use flint', 'use flint hatch', 'melt hatch', 'warm hatch', 'melt'], if: [bared, not(hatchOpen), near('cellar', 60), has('flint')], do: [{ run: 'pass', arg: 400 }, { set: '{here}.open' }, { set: 'hero.pose', to: 'sit' }, { say: 'You build a small fire on the hatch, along the edge where the ice holds it, and feed it, and move it, and feed it. It is most of an hour, and the boards are scorched, but the ring turns, and the hatch comes up. Steps go down into the dark.' }] },
    { on: ['chop hatch', 'attack hatch', 'dig hatch'], if: [bared, not(hatchOpen), near('cellar', 60), { armed: false }], do: [{ say: EDGELESS }] },
    { on: ['chop hatch', 'attack hatch', 'dig hatch'], if: [bared, not(hatchOpen), near('cellar', 60)], do: [{ run: 'pass', arg: 600 }, { set: '{here}.open' }, { say: 'You cut the ice out of the cracks with the edge of your blade, all the way round, a finger at a time. It takes the best part of an hour and a half, and the edge will want seeing to. Then the ring turns, and the hatch comes up. Steps go down into the dark.' }] },
    { on: ['iska'], if: [bared, not(hatchOpen), near('cellar', 120)], do: [{ say: 'ISKA. The ice in the cracks goes white, and the hatch creaks, and is a little more shut than it was.' }] },
    { on: ['listen', 'listen hatch'], if: [near('cellar', 60)], do: [{ say: 'You put your ear to the snow. Nothing; but the nothing is the nothing of a room, not of the ground.' }] },
  ],
};

// Built as each household built it: the vault's own dice pick the stone, the floor and the rime.
const CELLAR = [{ t: 'cellarwall', floor: FLOOR }, { t: 'cellarfloor', floor: FLOOR }, { t: 'joists', y: 14 }];

const store: VaultPiece = {
  id: 'store',
  look: 'A cellar, stone-lined, under where a house stood: casks on a rack, crocks along the wall, sacks, all in good order. Somebody chalked on the beam over the way on.',
  layers: CELLAR,
  props: [{ t: 'caskrack', x: 116, y: FLOOR }, { t: 'barrel', x: 196, y: 134 }, { t: 'barrel', x: 212, y: 140 }, { t: 'barrel', x: 92, y: 150 }],
  things: [
    { id: 'stores', nouns: ['barrel', 'food', 'grain'], x: 150, y: 120, reach: 400, look: 'Casks on a rack, crocks along the wall, sacks: a winter\'s stores, put down here in good order. The salt fish has gone to leather. The seed corn is still good.' + once('cellar', '', ' Nobody came back for any of it.') },
    { id: 'chalk', nouns: ['inscription'], x: 276, y: 110, reach: 400, try: ['read the chalk'], look: 'Chalk on the beam over the way on, in one hand: {n1}, {n2}, {n3}, LITTLE {n4}; and under the names, BACK AT THAW.' + once('cellar', '', ' Under that, in another hand, a good deal later: CAME BACK. STILL COLD. {n2}.') },
  ],
  rules: [
    { on: ['read inscription', 'look inscription'], do: [{ say: 'Chalk on the beam over the way on, in one hand: {n1}, {n2}, {n3}, LITTLE {n4}; and under the names, BACK AT THAW.' + once('cellar', '', ' Under that, in another hand, a good deal later: CAME BACK. STILL COLD. {n2}.') }] },
    { on: ['eat food', 'eat barrel', 'eat', 'take food'], do: [{ say: 'The fish has gone to leather. You chew a piece anyway, for something to do, and wish you had not.' }] },
    { on: ['take barrel', 'take grain', 'open barrel'], do: [{ say: 'It is not yours. They are coming back for it.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The chalk on the beam goes clear, and under it older chalk shows: ' + once('cellar', 'a tally of casks and sacks, year by year.', 'marks on the doorpost, one over another, with names beside them. Children\'s heights, year after year; and then no more years.') }] },
    { on: ['count barrel', 'count'], do: [{ say: 'Eight casks, eleven crocks, five sacks. ' + once('cellar', 'A winter\'s worth.', 'A winter, if you were careful, for a household of four.') }] },
  ],
};

const houseRoom: VaultPiece = {
  id: 'house',
  look: 'Another cellar, and in it the house: beds carried down the steps in pieces and put together again, a table, a cradle. At the end, it was warmer down here than up there.',
  layers: CELLAR,
  props: [{ t: 'boxbed', x: 120, y: FLOOR, w: 48, h: 54, ramp: 'blue' }, { t: 'boxbed', x: 184, y: FLOOR, w: 40, h: 50, ramp: 'red' }, { t: 'table', x: 216, y: 144, w: 44 }, { t: 'stool', x: 190, y: 150 }, { t: 'cradle', x: 96, y: 150 }],
  things: [
    { id: 'beds', nouns: ['bed'], x: 150, y: 110, reach: 400, look: 'Two beds, carried down the steps in pieces and put together again down here, where it was warmer. There are furs in them still.' },
    { id: 'cradle', nouns: ['sledge'], x: 96, y: 152, reach: 40, look: 'A cradle on rockers' + once('cellar', ', empty.', ', with a rug folded in it, neatly.') },
    { id: 'table', nouns: ['table', 'stool'], x: 216, y: 146, reach: 400, look: 'A table' + once('cellar', ', bare.', ', with a bowl on it, and a spoon in the bowl, and nothing in the bowl.') },
  ],
  rules: [
    { on: ['sleep', 'sleep bed'], do: [{ say: 'You lie down in one of their beds.' + once('cellar', ' It is too short for you, and you get up again.', ' It is too short, and the furs smell of somebody. You get up again.') }] },
    { on: ['push sledge', 'pet sledge', 'use sledge'], do: [{ say: 'You rock the cradle with one finger, and stop it again.' + once('cellar', '', ' It seemed rude.') }] },
    { on: 'orun', do: [{ say: 'ORUN. The floor gives up its prints: ' + once('cellar', 'old ones, about the beds and the table.', 'four people, about the beds and the table, a great many times. The smallest prints are only ever beside the biggest.') }] },
  ],
};

const thawed = flag('{room}.thawed');
const spillRoom: VaultPiece = {
  id: 'spill',
  look: 'A long cellar, and across the floor of it a sheet of ice in ridges, from one side to the other, as water sets that ran and stopped running. Some thaw sent it down the steps, and the cold caught it here.',
  lookWhen: [{ if: [thawed], look: 'A long cellar, with a broad puddle across the floor where the ice was.' }],
  layers: CELLAR,
  props: [{ t: 'barrel', x: 70, y: 150 }],
  on: { if: [thawed], locked: 'The ice is in the way, from wall to wall, in ridges too steep and too slick to cross. It will have to be got rid of, or got through.' },
  when: [{ if: [not(thawed)], props: [{ t: 'spill', x: 132, y: FLOOR, w: 96 }] }, { if: [thawed], props: [{ t: 'spill', x: 132, y: FLOOR, w: 96, v: 'thawed' }] }],
  things: [
    {
      id: 'ice', nouns: ['tarn'], x: 180, y: 132, reach: 400,
      look: 'Ice across the floor in ridges, thick, and too steep and too slick to cross. It is old, and grey, and not going anywhere by itself.',
      lookWhen: [{ if: [thawed], look: 'A puddle, where the ice was. It will freeze again; but not today.' }],
      try: ['chop the ice'], tryWhen: [{ if: [thawed], try: [] }, { if: [has('torch')], try: ['melt the ice with the torch', 'chop the ice'] }, { if: [has('flint')], try: ['light a fire', 'chop the ice'] }],
    },
  ],
  rules: [
    { on: ['cast flame', 'sol'], aim: { at: 'melt the ice', use: 'thaw', nouns: ['tarn'] }, if: [not(thawed)], do: [{ set: '{room}.thawed' }, { say: 'For a moment the cellar is as warm as a kitchen, and the ice slumps, and runs, and is a puddle from wall to wall, steaming.' }] },
    { on: ['light', 'light tarn', 'use flint', 'use flint tarn', 'melt tarn', 'melt', 'warm tarn', 'use torch tarn', 'light tarn torch', 'melt tarn torch'], if: [not(thawed), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: ['use torch tarn', 'light tarn torch', 'melt tarn torch'], if: [not(thawed), has('torch')], do: [{ run: 'pass', arg: 300 }, { set: '{room}.thawed' }, { say: 'You hold the torch to the ice and walk it along, and the ice sweats and sags and gives way a finger at a time. The torch is burned to a stub before there is a way across; but there is.' }] },
    { on: ['light', 'light tarn', 'use flint', 'use flint tarn', 'melt tarn', 'melt', 'warm tarn'], if: [not(thawed), has('flint')], do: [{ run: 'pass', arg: 400 }, { set: '{room}.thawed' }, { set: 'hero.pose', to: 'sit' }, { say: 'You take staves from a broken cask and make a fire on the ice, and move it along as the ice gives under it. It is most of an hour, and the cellar fills with steam, but the ice goes to a puddle from wall to wall.' }] },
    { on: ['melt tarn', 'melt'], if: [not(thawed)], do: [{ say: 'You have nothing to melt it with. A fire would do it, given time.' }] },
    { on: ['chop tarn', 'attack tarn', 'dig tarn'], if: [not(thawed), { armed: false }], do: [{ say: EDGELESS }] },
    { on: ['chop tarn', 'attack tarn', 'dig tarn'], if: [not(thawed)], do: [{ run: 'pass', arg: 800 }, { set: '{room}.thawed' }, { say: 'You cut steps in it, one at a time, and then a path, ridge by ridge. It is two hours, and your arms ache, and the edge of your blade is not what it was; but there is a way across.' }] },
    { on: ['veth'], if: [not(thawed)], do: [{ say: 'VETH. The ice cracks from end to end with a noise like a shot, and stays exactly where it is, in more pieces.' }] },
    { on: ['iska', 'cast frost'], aim: { at: 'freeze the ice', use: '', quiet: true, nouns: ['tarn'] }, if: [not(thawed)], do: [{ say: 'The ice whitens, and creaks, and gets a finger thicker. That was the wrong way.' }] },
    { on: ['skate', 'skate tarn', 'enter tarn', 'climb tarn'], if: [not(thawed)], do: [{ sound: 'hurt' }, { hurt: 2, why: 'The ice in a cellar.' }, { say: 'You get one boot onto the first ridge, and then both, and then the back of your head. The ice does not want company.' }] },
    { on: 'orun', do: [{ say: 'ORUN. Under the ice, ' + once('cellar', 'sticks, and straw, and the hoop of a cask: what', 'a child\'s mitten, and a wooden spoon, and a good many silver pins: what') + ' the water brought down the steps with it.' }] },
  ],
};

const unlocked = flag('{here}.unlocked');
const doorRoom: VaultPiece = {
  id: 'door',
  look: 'A last cellar, small and dry, and at the end of it a door of oak banded with iron, locked, with a lock as big as your hand.',
  lookWhen: [{ if: [unlocked], look: 'A last cellar, small and dry, and at the end of it a door of oak banded with iron, standing open on the dark.' }],
  layers: CELLAR,
  props: [{ t: 'barrel', x: 110, y: 140 }, { t: 'stool', x: 200, y: 150 }],
  down: { t: 'irondoor' },
  when: [{ if: [unlocked], props: [{ t: 'irondoor', x: 276, y: FLOOR, v: 'open' }] }],
  on: { if: [unlocked], locked: 'The iron door is locked. Whoever has the key took it with them.' },
  things: [
    {
      id: 'door', nouns: ['door', 'lock'], x: 276, y: 110, reach: 400,
      look: 'A door of oak planks banded with iron, in an arch of stone, and shut with an iron lock as big as your hand. The keyhole is for a big plain key.',
      lookWhen: [{ if: [unlocked], look: 'The iron-banded door, standing open. Beyond it, the last room.' }, { if: [flag('reaver.key')], look: 'A door of oak planks banded with iron, in an arch of stone, and shut with an iron lock as big as your hand. The keyhole is the size and the shape of the keys reavers wear round their necks.' }],
      try: ['open the door', 'chop the lock'], tryWhen: [{ if: [unlocked], try: [] }],
    },
  ],
  rules: [
    { on: ['open door', 'open lock', 'push door', 'pull door', 'enter door'], if: [not(unlocked), near('door', 60)], do: [{ say: 'Locked. Whoever has the key took it with them. A blade would get round the lock, in time; or a word that opens things.' }] },
    { on: 'veth', if: [not(unlocked), near('door', 160)], do: [{ set: '{here}.unlocked' }, { sound: 'take' }, { say: 'VETH. The lock jumps in the door like something alive, and the bolt goes back with a bang, and the door swings in on the dark.' }] },
    { on: ['chop door', 'attack door', 'chop lock', 'attack lock', 'use hatchet door', 'use hatchet lock'], if: [not(unlocked), near('door', 60), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: ['chop door', 'attack door', 'chop lock', 'attack lock'], if: [not(unlocked), near('door', 60), { armed: false }], do: [{ say: EDGELESS }] },
    { on: ['chop door', 'attack door', 'chop lock', 'attack lock', 'use hatchet door', 'use hatchet lock'], if: [not(unlocked), near('door', 60)], do: [{ run: 'pass', arg: 600 }, { set: '{here}.unlocked' }, { say: 'You cut into the oak round the lock, a chip at a time. Good oak, and old, and it does not want to. It is the best part of an hour and a half before the lock comes away in your hand with a lump of door round it, and the door swings in on the dark.' }] },
    { on: ['knock door', 'knock'], if: [not(unlocked)], do: [{ say: 'You knock. Nobody answers. You were not expecting anybody to, and you find you had been listening all the same.' }] },
    { on: ['use key', 'use key door', 'use key lock', 'open door key'], if: [flag('reaver.key')], do: [{ say: 'You have no key. The one that fits this is on a thong round somebody\'s neck, out along some wall, worn bright with handling.' }] },
    { on: ['use key', 'use key door', 'use key lock', 'open door key'], do: [{ say: 'You have no key. Whoever has it took it with them.' }] },
    { on: 'orun', if: [not(unlocked)], do: [{ say: 'ORUN. The door goes clear as ice. On its far side, by the jamb, ' + once('cellar', 'is a plain nail.', 'is a nail where a key hung, and no key.') }] },
    { on: 'orun', do: [{ say: 'ORUN. By the jamb, on the inside, ' + once('cellar', 'a plain nail.', 'a nail where a key hung, and no key.') }] },
    { on: ['listen', 'listen door'], if: [not(unlocked)], do: [{ say: 'Nothing on the other side. A room\'s nothing.' }] },
  ],
};

const fire = flag('{here}.fire');
const box = flag('{here}.goods');
const keptRoom: VaultPiece = {
  id: 'kept',
  bright: [fire],
  look: 'The last room, the kept room: a hearth with a fire laid ready in it, a good chair beside it, a cradle, and the household\'s strongbox against the wall. Something is chalked on the hearthstone.',
  lookWhen: [{ if: [fire], look: 'The last room, the kept room: a fire burning in the hearth, a good chair beside it, a cradle, the household\'s strongbox against the wall. It is warm.' }],
  layers: CELLAR,
  props: [{ t: 'fireplace', x: 150, y: FLOOR, w: 52, lit: -1 }, { t: 'throne', x: 112, y: 126 }, { t: 'cradle', x: 200, y: 140 }],
  when: [{ if: [fire], props: [{ t: 'fireplace', x: 150, y: FLOOR, w: 52, lit: 1 }], lights: [{ x: 150, y: 90, r: 130, i: 1, kind: 'warm' }] }],
  things: [
    {
      id: 'hearth', nouns: ['hearth'], x: 150, y: 108, reach: 400,
      look: 'A hearth, swept, with a fire laid ready in it: kindling, and split logs on top, dry as the day they came down the steps.' + once('cellar', ' There are a few strokes of chalk on the hearthstone, rubbed out.', ' Chalked on the hearthstone: FOR WHOEVER IS FIRST BACK. LIGHT IT.'),
      lookWhen: [{ if: [fire], look: 'Their fire, burning, as it was laid to.' + once('cellar', '', ' FOR WHOEVER IS FIRST BACK, says the hearthstone.') + ' It is warm enough to sleep.' }],
      try: [], tryWhen: [{ if: [fire], try: ['sleep by the fire'] }, { if: [{ any: [has('flint'), has('torch')] }], try: ['light the fire'] }],
    },
    { id: 'chair', nouns: ['throne'], x: 112, y: 128, reach: 40, look: 'A good chair with arms, by the hearth' + once('cellar', '.', ': somebody\'s chair, that nobody else sat in.') },
    { id: 'cradle', nouns: ['sledge'], x: 200, y: 142, reach: 40, look: 'A cradle on rockers. Empty' + once('cellar', '.', ', and made up, with a little fur turned back.') },
    { id: 'box', nouns: ['chest'], x: 236, y: 150, reach: 400, icon: 'chest', look: 'The household\'s strongbox, iron-cornered, and not locked.' + once('cellar', '', ' Why would it be, down here, behind that door.'), lookWhen: [{ if: [box], look: 'The strongbox, open, and empty. You have it.' }], try: ['open the strongbox'], tryWhen: [{ if: [box], try: [] }] },
  ],
  rules: [
    { on: ['open chest', 'take chest'], if: [box], do: [{ say: 'Empty. You saw to that.' }] },
    {
      on: ['open chest', 'take chest'], if: [near('box', 50)],
      do: [
        { set: '{here}.goods' }, { gold: 1 }, { sound: 'take' }, { score: 5, id: '{here}.goods' },
        { say: 'The lid comes up easily. Inside: {purse} silver in a leather purse;' + once('cellar', ' and, wrapped in a cloth, {trinketName}.', ' a child\'s first shoes, tied together; and, wrapped in a cloth, {trinketName}. You take the silver and the cloth, and leave the shoes.') },
        { give: '{trinket}' },
      ],
    },
    { on: ['open chest', 'take chest'], do: [{ say: 'You are not close enough.' }] },
    { on: ['light hearth', 'light', 'use flint', 'use flint hearth', 'use torch hearth', 'light hearth torch', 'cast flame', 'warm'], aim: { at: 'light the hearth', use: '', quiet: true }, if: [fire], do: [{ say: once('cellar', 'It is lit.', 'It is lit. Somebody is back.') }] },
    { on: ['light hearth', 'light', 'use flint', 'use flint hearth', 'use torch hearth', 'light hearth torch', 'cast flame'], aim: { at: 'light the hearth', use: 'hearth' }, if: [near('hearth', 70), { any: [has('flint'), has('torch'), knows('flame')] }], do: [{ set: '{here}.fire' }, { set: '{here}.firstback' }, { score: 3, id: '{here}.firstback' }, { sound: 'take' }, { say: 'The kindling catches at the first spark' + once('cellar', '', ', as if it had been waiting,') + ' and the fire stands up through the logs and takes. The room is warm' + once('cellar', '.', ', the way it was meant to be when somebody came back to it.') }] },
    { on: ['light hearth', 'light'], if: [near('hearth', 70)], do: [{ say: 'It is laid ready. You have nothing to light it with.' }] },
    { on: ['read hearth', 'read hearthstone', 'look inscription', 'read inscription'], do: [{ say: once('cellar', 'A few strokes of chalk, rubbed out.', 'FOR WHOEVER IS FIRST BACK. LIGHT IT.') }] },
    { on: ['sleep', 'sleep throne', 'wait', 'sleep hearth'], if: [fire, near('hearth', 120)], do: [{ run: 'pass', arg: 'dawn' }, { run: 'rest' }, { set: '{here}.fire', to: false }, { say: 'You sleep in the good chair by their fire, warm, and nothing comes. In the morning the fire is ash. You sweep the hearth, and lay another fire, as you found it, for whoever is first back after you.' }] },
    { on: ['sit throne', 'sit'], do: [{ say: 'You sit in it. It is a good chair.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The ash under the laid fire gives up what it knows: ' + once('cellar', 'it is old, and cold a long time.', 'it has been lit once since the house was left. Somebody sat in the chair by it, one night, and put it out carefully in the morning, and swept the hearth, and laid it again.') }] },
    { on: ['push sledge', 'pet sledge', 'use sledge'], do: [{ say: 'You rock the cradle with one finger. It goes on rocking a while after you stop.' }] },
  ],
};

const cellar: VaultDef = {
  id: 'cellar', biomes: ['ruin'], odds: 0.3, mark: 'stone',
  first: ['Kept', 'Shut', 'Under', 'Dry', 'Last', 'Locked'],
  second: ['Cellar', 'Cellars', 'Undercroft', 'Store'],
  purse: 36,
  variants: [
    { n1: 'BJORN', n2: 'INGRID', n3: 'KARI', n4: 'TOFI' },
    { n1: 'ASGERD', n2: 'HAKON', n3: 'LIV', n4: 'ORMR' },
    { n1: 'GUNNAR', n2: 'ESA', n3: 'THORGRIM', n4: 'UNA' },
    { n1: 'RANNVEIG', n2: 'EINAR', n3: 'BRYNJA', n4: 'KOL' },
    { n1: 'SVEIN', n2: 'ALFHILD', n3: 'HERJOLF', n4: 'DIS' },
    { n1: 'THURA', n2: 'EYSTEIN', n3: 'GRO', n4: 'LEIF' },
    { n1: 'KNUT', n2: 'SAEUNN', n3: 'HEDIN', n4: 'YRI' },
    { n1: 'VIGDIS', n2: 'TORSTEIN', n3: 'UNN', n4: 'SKEGGI' },
  ],
  spare: { n1: 'HARALD', n2: 'GUNN', n3: 'ARI', n4: 'TOVE' },
  way: cellarWay,
  ends: { up: { t: 'arch', w: 30, h: 46, v: 'plain' }, down: { t: 'arch', w: 30, h: 46, v: 'plain' } },
  dress: [
    { at: 'roof', w: 18, prop: { t: 'herbs', h: 20 } },
    { at: 'wall', w: 24, prop: { t: 'crocks' } },
    { at: 'wall', w: 20, prop: { t: 'sacks' } },
  ],
  steps: [
    { pieces: [store] },
    { chance: 0.5, pieces: [houseRoom] },
    { chance: 0.5, pieces: [spillRoom] },
    { pieces: [doorRoom] },
    { pieces: [keptRoom] },
  ],
  rules: [
    { on: ['listen', 'listen *'], do: [{ say: 'Nothing. Snow settling on the hatch, a long way up. Nothing else.' }] },
    { on: ['look sky'], do: [{ say: 'Joists, and the boards of a floor nobody walks on any more.' }] },
  ],
};

export const vaults: VaultDef[] = [mine, cellar, barrow];

/** Rules nothing in a vault needs, gathered here so the game-wide list stays short. */
export const vaultRules: Rule[] = [];
