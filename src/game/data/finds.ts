// Things that may be met again and again out in the generated country: small problems made of
// the world's own rules, each to be solved more than one way. Ice melts for fire, for SOL's noon,
// and for an hour's work with a blade. VETH throws whatever it is said at, and does not do it
// gently. What ISKA holds stays where it is. A bow reaches what an arm does not. The quick ways
// are the runewords and spells; the slow ones need only patience, and a tool, and time.
//
// {here}, {purse}, {half}, {trinket} and {trinketName} are filled in where each one stands, and
// any other {word} from one of its variants, never the same one twice in a playthrough: see FindDef.

import { once } from '../../engine/glimpse';
import type { Cond, FindDef, Rule } from '../../engine/types';

const near = (id: string, d?: number): Cond => (d ? { near: id, d } : { near: id });
const flag = (f: string): Cond => ({ flag: f });
const not = (c: Cond): Cond => ({ not: c });
const knows = (k: string): Cond => ({ knows: k });
const QUIET: Cond = { quiet: true };
const BUSY: Cond = { quiet: false };
const THAW: Cond = { flag: 'winter.broken' };

// ---------------------------------------------------------------------------------------------
// A box frozen into ice.

/** Got out of its ice by somebody, or by the summer. */
const thawed: Cond = { any: [flag('{here}.thawed'), { thaw: 3 }] };
const burst = flag('{here}.burst');
const freed: Cond = { any: [thawed, burst] };
const opened = flag('{here}.box');

const MELT = ['melt chest', 'melt tarn', 'melt', 'melt chest *', 'melt tarn *', 'warm chest', 'warm tarn', 'warm', 'warm chest *', 'warm tarn *'];
const FLINT = ['light hearth', 'light', 'light tarn', 'light chest', 'use flint', 'use flint tarn', 'use flint chest', 'light hearth chest', 'light hearth tarn'];
const TORCH = ['use torch chest', 'use torch tarn', 'melt chest torch', 'melt tarn torch', 'light tarn torch', 'light chest torch', 'warm chest torch', 'warm tarn torch'];
// Cutting it out is a long job, and only somebody who says they mean to do it sets to.
const HACK = ['chop tarn', 'chop chest', 'chop', 'dig tarn', 'dig chest', 'take tarn', 'dig', 'chop tarn *', 'chop chest *', 'dig tarn *', 'dig chest *'];
const HIT = ['attack tarn', 'attack chest', 'attack tarn *', 'attack chest *'];
const OPEN = ['open chest', 'take chest'];

const icebox: FindDef = {
  id: 'icebox',
  biomes: ['pines', 'open', 'deadwood', 'crags', 'ruin', 'camp', 'mere'],
  odds: 0.08,
  purse: 14,
  seen: [
    'Something square is frozen into a hummock of ice at the foot of a drift.',
    'A lump of dirty ice lies here, as big as a barrel, with something square inside it.',
    'There is a hump of ice here with corners showing through it: a box, by the shape.',
    'Something has been frozen into a block of ice here, and it has straight sides.',
    'Under a skin of ice as thick as your arm there is a box, or something shaped like one.',
    'You nearly walk past it: a lump of ice with a lid in it.',
    'There is a corner of worked wood sticking out of the ice here, and the rest of it inside.',
  ],
  seenWhen: [
    { if: [opened, thawed], seen: 'A box stands open in a puddle of ice at the foot of a drift.' },
    { if: [thawed], seen: 'A box stands in a puddle of ice at the foot of a drift, thawed out.' },
    { if: [burst], seen: 'Bits of a box lie about in the snow at the foot of a drift.' },
  ],
  when: [
    { if: [not(freed)], prop: { t: 'icebox' } },
    { if: [thawed, not(opened)], prop: { t: 'icebox', v: 'thawed' } },
    { if: [thawed, opened], prop: { t: 'icebox', v: 'open' } },
    { if: [burst], prop: { t: 'icebox', v: 'broken' } },
  ],
  thing: {
    nouns: ['chest', 'tarn'],
    look: '{look}',
    lookWhen: [
      { if: [opened], look: 'The box stands open in a puddle that is already freezing again. You have had what was in it.' },
      { if: [thawed], look: 'The box, thawed out of its ice and standing in a puddle, steaming a little. The lid is free.' },
      { if: [flag('{here}.whole')], look: 'A box, put together again out of its own staves, and empty.' },
      { if: [burst], look: 'Staves, a lid and a band of iron, scattered over the snow with the ice they were frozen in. It was a box.' },
      { if: [THAW], look: '{look} The ice round it has gone soft and grey, and is running at the edges.' },
    ],
    knot: ['light a fire', 'hack at the ice'],
    try: ['open the box', 'hack at the ice'],
    tryWhen: [
      { if: [{ any: [opened, burst] }], try: [] },
      { if: [{ any: [thawed, THAW] }], try: ['open the box'] },
      { if: [{ has: 'flint' }], try: ['open the box', 'light a fire', 'hack at the ice'] },
    ],
  },
  rules: [
    // Opening it.
    { on: OPEN, if: [flag('{here}.whole')], do: [{ say: 'Empty. You have had what came back.' }] },
    { on: OPEN, if: [burst], do: [{ say: 'There is nothing left in it to take. There is not a great deal left of it.' }] },
    { on: OPEN, if: [opened], do: [{ say: 'Empty. You saw to that.' }] },
    {
      on: OPEN, if: [thawed, near('icebox')],
      do: [
        { set: '{here}.box' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 3, id: '{here}.box' },
        { say: 'The lid comes up stiffly. {inside}' },
        { chance: 0.4, do: [{ give: 'potion', took: 'And a red draught, wrapped in a stocking.' }] },
      ],
    },
    {
      on: OPEN, if: [THAW, not(freed), near('icebox')],
      do: [
        { set: '{here}.thawed' }, { set: '{here}.box' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 3, id: '{here}.box' },
        { say: 'The ice round the box is rotten with the thaw: it comes away in grey handfuls, and the lid comes up after it. {inside}' },
      ],
    },
    { on: OPEN, if: [near('icebox')], do: [{ say: 'It is frozen in to the hasp. A blade would be a good two hours at it, and come away the worse. Something warm would be quicker.' }] },
    { on: OPEN, do: [{ say: 'You are not close enough.' }] },

    // Fire, and noon.
    {
      on: 'cast flame', aim: { at: 'thaw the box', use: 'thaw', nouns: ['chest', 'tarn'] }, if: [not(freed), near('icebox', 120)],
      do: [{ set: '{here}.thawed' }, { say: 'The flame strikes the hummock and spreads over it like water. The ice slumps, and runs, and lets go; and there is the box, steaming, in a puddle.' }],
    },
    {
      on: 'sol', if: [not(freed), near('icebox', 140)],
      do: [{ set: '{here}.thawed' }, { say: 'SOL. For a moment it is noon, and noon in high summer: the hummock goes clear, then grey, then runs off the box in a hundred little streams. Then it is winter again, and the puddle is freezing round your boots.' }],
    },
    { on: [...MELT, ...FLINT, ...TORCH], if: [not(freed), near('icebox'), BUSY], do: [{ say: 'Not with that about.' }] },
    {
      on: TORCH, if: [not(freed), near('icebox'), { has: 'torch' }],
      do: [
        { run: 'pass', arg: 200 }, { set: '{here}.thawed' },
        { say: 'You light the torch and hold it to the ice. It hisses, and sweats, and gives way a finger\'s breadth at a time, and the torch is half burned down before the box comes loose. It does.' },
      ],
    },
    { on: MELT, if: [not(freed), near('icebox'), knows('flame')], do: [{ cmd: 'cast flame' }] },
    {
      on: [...MELT, ...FLINT], if: [not(freed), near('icebox'), { has: 'flint' }],
      do: [
        { run: 'pass', arg: 400 }, { set: '{here}.thawed' }, { set: 'hero.pose', to: 'sit' },
        { say: 'You scrape the snow from the lee of the box, break dead twigs small, and coax a fire out of them against the ice. It is most of an hour before the ice lets go, and you have to feed it the whole time; but it does.' },
      ],
    },
    { on: MELT, if: [not(freed), near('icebox')], do: [{ say: 'You have nothing to melt it with. A fire would do it, given time; so would a blade, given longer.' }] },

    // A blade, and a long time.
    { on: HIT, if: [not(freed), near('icebox')], do: [{ say: 'The ice does not notice. To cut the box out of it with a blade would be a good two hours\' work, and hard on the edge.' }] },
    { on: HACK, if: [not(freed), near('icebox'), BUSY], do: [{ say: 'Not with that about.' }] },
    {
      on: HACK, if: [not(freed), near('icebox')],
      do: [
        { run: 'pass', arg: 800 }, { run: 'practise', arg: 'blade=6' }, { set: '{here}.thawed' },
        { say: 'You set to with the edge of your blade. Ice flies; your arms ache; the light moves round the sky. It takes the best part of two hours, and the edge will want looking at, but in the end the box comes out of the hummock in one piece.' },
      ],
    },

    // The words.
    {
      on: 'veth', if: [not(freed), near('icebox', 90)],
      do: [
        { set: '{here}.burst' }, { run: 'spoils', arg: '{takeHalf}' }, { sound: 'take' }, { score: 3, id: '{here}.box' },
        { say: 'VETH. The hummock bursts like a dropped pot, and the box bursts with it: staves one way, lid another, and what was in it everywhere. You pick {half_} out of the snow. The rest is somewhere in the drift, and the drift is keeping it.' },
      ],
    },
    { on: 'veth', if: [not(freed), QUIET], do: [{ say: 'VETH. The snow jumps away from you in a ring. Over by the drift, the ice round the box hums like a struck bowl, and is still. The word was spent before it got there.' }] },
    { on: 'iska', if: [not(freed), near('icebox', 140)], do: [{ say: 'ISKA. The hummock creaks and whitens, and the box goes a little further into it. That was the wrong way.' }] },
    {
      on: 'cast mend', aim: { at: 'put the box together', use: 'box', nouns: ['chest'] }, if: [burst, not(flag('{here}.whole')), near('icebox', 120)],
      do: [
        { set: '{here}.whole' }, { run: 'spoils', arg: '{takeRest}' }, { sound: 'take' },
        { say: 'The staves get up out of the snow and find each other, and the iron goes round them. It is a box again, with a good deal of snow in it, and in the snow {rest_}.' },
      ],
    },
    { on: 'cast frost', aim: { at: 'freeze the box', use: '', nouns: ['chest', 'tarn'], quiet: true }, if: [not(freed), near('icebox', 140)], do: [{ say: 'The hummock creaks and whitens, and the box goes a little further into it. That was the wrong way.' }] },
    // What is left in it, once it is open.
    ...['boots', 'letter', 'shirt'].map((left): Rule => ({
      on: ['take', 'look', 'use', 'equip', 'open', 'read', 'drop', 'leave'].map((verb) => `${verb} ${left}`), if: [opened], do: [{ say: `{${left}}` }],
    })),
    { on: ['boots', 'letter', 'shirt'].flatMap((left) => ['take', 'look', 'open', 'read'].map((verb) => `${verb} ${left}`)), if: [not(opened), not(burst)], do: [{ say: 'Whatever is in the box, the ice has it, and the lid is shut on it.' }] },
    { on: ['read name', 'look name', 'read chest', 'read inscription', 'look inscription', 'read name *', 'look name *'], if: [opened], do: [{ say: '{name}' }] },
    { on: ['read name', 'look name', 'read chest', 'read inscription', 'look inscription', 'read name *', 'look name *'], if: [not(opened), not(burst)], do: [{ say: 'If there is a name on it, the ice has it. You would have to get the box out first.' }] },
    { on: 'orun', if: [not(opened), not(burst)], do: [{ say: 'ORUN. The ice goes clear as water, and the box with it. Inside: {orun}' }] },
    { on: 'orun', do: [{ say: 'ORUN. Nothing here is hiding any more. The box has told you all it had.' }] },
  ],
  variants: [
    {
      take: 'silver*{purse}', takeHalf: 'silver*{half}', half_: '{half} silver',
      look: 'A strongbox bound with iron, frozen into a hummock of grey ice. Meltwater ran over it in some thaw and set again, and now you can see the lid through a hand\'s depth of ice, and the lock, and that nobody has opened it.',
      inside: 'Packed in straw gone black: {purse} silver in a cloth bag, and under it a pair of children\'s boots, good ones, hardly worn. You take the silver. You leave the boots.',
      orun: 'a cloth bag, heavy at the bottom, and a pair of small boots.',
      name: 'There is no name on it anywhere, nor in the boots.',
      boots: 'You lift one of the boots out of the straw and turn it over. Somebody\'s child wore them one winter, no more, and they were packed away to keep for the next child, and the box was never come back for. They would fit nobody you know. You put it back beside the other one, and close the lid on them.',
    },
    {
      take: 'silver*{purse}', takeHalf: 'silver*{half}', half_: '{half} silver',
      look: 'A box the size of a lamb, roped round and frozen solid into a lump of old ice. Somebody set it down here in a thaw, meaning to come back for it before the frost. The frost came first.',
      inside: 'Inside: {purse} silver, a whetstone, and a letter that has been wet and frozen so many times that it is only a letter now.',
      orun: 'silver, a whetstone, and a folded letter. ORUN cannot read it for you.',
      name: 'There is no name on the box. There may be one in the letter, if anybody could read it.',
      letter: 'You unfold the letter as far as it will go, which is not far. The ink has run into the paper and frozen there, and whatever it said, it says it to nobody now. You fold it again and put it back in the box.',
    },
    {
      take: 'silver*{purse}', takeHalf: 'silver*{half}', half_: '{half} silver',
      look: 'A travelling chest of the kind that rides on a sledge, sunk to its hasp in a hummock of ice. There is a name burned into the lid. Through the ice it cannot be read.',
      inside: 'Inside, rolled in a good wool shirt with somebody\'s mother\'s stitching on it: {purse} silver. The name on the lid is RAFN. It means nothing to you, and you are sorry about that.',
      orun: 'a shirt, rolled tight round something heavy. The name on the lid is RAFN.',
      name: 'RAFN, burned into the lid with a hot iron, by somebody who took trouble over it. You say it over to yourself. You have not met anybody of that name, and nobody has asked you to look for one.',
      shirt: 'You hold the shirt up. Somebody\'s mother made it for somebody called Rafn, and stitched it well, and it was meant to be worn. You fold it back into the box along the creases it already has.',
    },
  ],
  // After those it is somebody's goods, set down on the road and frozen in: things to use.
  spares: [
    {
      look: 'A wooden crate, frozen into a hummock of grey ice. It is a small one, but it has sunk a long way into the ice under its own weight.',
      take: 'ore*2 silver*4', takeRest: 'ore', rest_: 'the other lump of iron-stone', takeHalf: 'ore', half_: 'a lump of iron-stone',
      inside: 'Two lumps of iron-stone, packed in straw, and 4 silver.', orun: 'iron-stone, two lumps, in straw.',
    },
    {
      look: 'A long flat box, frozen into a hummock of grey ice. A corner of hide has been shut in the lid.',
      take: 'deerhide feather', takeRest: 'deerhide', rest_: 'a deer hide', takeHalf: 'feather', half_: 'a bunch of feathers',
      inside: 'A deer hide, rolled up hair in, and a bunch of white feathers pushed down the middle of the roll.', orun: 'a hide, rolled, with feathers in the roll.',
    },
    {
      look: 'A fish box, frozen into a hummock of grey ice. You can smell what it was for, a little, even so.',
      take: 'char*3', takeRest: 'char', rest_: 'another char', takeHalf: 'char', half_: 'a char',
      inside: 'Three char, gutted and packed in salt. They are as good as the day they went in.', orun: 'fish, three of them, in salt.',
    },
    {
      look: 'A little box with a lid that slides, frozen into a hummock of grey ice.',
      take: 'crowberry*2 reed*2', takeRest: 'reed', rest_: 'the other reed root', takeHalf: 'reed', half_: 'a reed root',
      inside: 'Two twists of dried crowberries, and two reed roots tied together with a thread.', orun: 'dried berries, and roots tied with a thread.',
    },
    {
      look: 'A tool box, frozen into a hummock of grey ice. The handle is worn thin in the middle.',
      take: 'snare*2 tackle resin', takeRest: 'tackle', rest_: 'a hook and line', takeHalf: 'snare', half_: 'a snare',
      inside: 'Two snares, a hook and line wound on a stick, and a lump of pine resin.', orun: 'wire, a hook, and a lump of something yellow.',
    },
  ],
  spare: {
    take: 'silver*{purse}', takeRest: 'silver*{half}', rest_: 'the other {half} silver', takeHalf: 'silver*{half}', half_: '{half} silver',
    look: 'A wooden box, frozen into a hummock of grey ice. The lid is shut.',
    inside: 'Inside, under a wad of straw: {purse} silver.',
    orun: 'silver, and straw.',
    boots: 'There is nothing of the kind in the box.',
    letter: 'There is nothing of the kind in the box.',
    shirt: 'There is nothing of the kind in the box.',
    name: 'There is no name on it. Whoever it was knew whose it was.',
  },
};

// ---------------------------------------------------------------------------------------------
// A bundle hung high in a pine.

const down = flag('{here}.down');
const felled = flag('{here}.felled');
const got: Cond = { any: [down, felled] };
const REACH = ['take bundle', 'open bundle', 'take rope', 'pull rope', 'pull bundle', 'push tree', 'pull tree', 'attack tree', 'pet tree', 'jump', 'jump bundle'];

const bundle: FindDef = {
  id: 'bundle',
  biomes: ['pines', 'mere'],
  at: 'tree',
  odds: 0.08,
  purse: 8,
  seen: [
    'High on a bough of one of the pines, something hangs on a cord.',
    'Something on a cord is hanging in one of the pines, higher than you can reach.',
    'A bundle hangs from a bough of one of the pines, well up, turning on its cord.',
    'There is something tied up in one of the pines here, on a long cord.',
  ],
  seenWhen: [
    { if: [felled], seen: 'One of the pines lies along the snow beside its stump.' },
    { if: [down], seen: 'A cut cord hangs from a high bough of one of the pines.' },
  ],
  when: [
    { if: [not(got)], prop: { t: 'hungpine', h: 76 } },
    { if: [down], prop: { t: 'hungpine', h: 76, v: 'down' } },
    { if: [felled], prop: { t: 'hungpine', v: 'felled' } },
  ],
  thing: {
    nouns: ['bundle', 'rope'],
    reach: 40,
    look: '{look}',
    lookWhen: [
      { if: [felled], look: 'The pine lies where it fell, with the cord still tied to its bough. It was a good tree.' },
      { if: [down], look: 'A cord, hanging from a high bough, cut a hand\'s width above the knot. You have what was on the end of it.' },
    ],
    knot: ['shoot the bundle', 'chop down the tree'], clue: 'look',
    try: ['climb the tree'],
    tryWhen: [
      { if: [got], try: [] },
      { if: [{ has: 'bow' }, { has: 'hatchet' }], try: ['shoot the bundle', 'chop down the tree'] },
      { if: [{ has: 'bow' }], try: ['shoot the bundle', 'climb the tree'] },
      { if: [{ has: 'hatchet' }], try: ['chop down the tree', 'climb the tree'] },
    ],
  },
  rules: [
    { on: [...REACH, 'climb tree', 'climb bundle', 'climb rope', 'climb', 'shoot bundle', 'shoot rope', 'shoot tree', 'chop tree'], if: [got], do: [{ say: 'You have had what it had to give.' }] },
    {
      on: 'veth', if: [near('bundle', 100)],
      do: [
        { set: '{here}.down' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 3, id: '{here}.bundle' },
        { say: 'VETH. The pine takes the word like a blow from a ram. Every bough lets go of its snow at once, and down through it all comes the bundle, cord and all, and lands at your feet with a thump. {inside}' },
      ],
    },
    { on: 'veth', if: [QUIET], do: [{ say: 'VETH. The nearer pines shrug off their snow. Up the slope, the one with the bundle hardly stirs: the word was spent before it got there.' }] },
    {
      on: ['shoot bundle', 'shoot rope', 'shoot tree'], if: [{ has: 'bow' }, { skill: 'archery', min: 6 }],
      do: [
        { set: '{here}.down' }, { run: 'practise', arg: 'archery=10' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 3, id: '{here}.bundle' },
        { say: 'You nock, and draw, and wait for the bundle to stop turning. The arrow takes the cord a hand\'s width above the knot, and the bundle drops into the snow like a shot hare. {inside}' },
      ],
    },
    {
      on: ['shoot bundle', 'shoot rope', 'shoot tree'], if: [{ has: 'bow' }],
      do: [{ run: 'practise', arg: 'archery=6' }, { say: 'You loose, and miss the cord by a finger, and the arrow goes off into the trees. It is a thin cord, and a long way up. Your hand is steadier for trying, though.' }] },
    {
      on: ['climb tree', 'climb bundle', 'climb rope', 'climb'], if: [near('bundle')],
      do: [{ say: 'The trunk is cased in ice to the height of a man. You get a little way up it, and come down again, all at once, on your back.' }],
    },
    { on: 'chop tree', if: [near('bundle'), BUSY], do: [{ say: 'Not with that about.' }] },
    {
      on: 'chop tree', if: [near('bundle'), { has: 'hatchet' }],
      do: [
        { run: 'pass', arg: 400 }, { set: '{here}.felled' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 3, id: '{here}.bundle' },
        { say: 'It is a long hour\'s work with the hatchet, and the pine comes down slower than you would like and faster than you are ready for. The bundle comes down with it. {inside}' },
      ],
    },
    { on: 'chop tree', if: [near('bundle')], do: [{ say: 'With that? You would be all day, and the blade would never forgive you. A hatchet would do it.' }] },
    { on: REACH, if: [near('bundle')], do: [{ say: 'It is twice your height above the snow, and the cord is tied off round the trunk under a fist of ice. You shake the tree instead. Snow comes down, on you. The bundle stays where it is, turning gently.' }] },
    { on: [...REACH, 'climb tree', 'chop tree'], do: [{ say: 'You are not close enough.' }] },
    { on: 'orun', if: [not(got)], do: [{ say: 'ORUN. The hide goes thin as the horn of a lantern: inside, {holds}. {orun}' }] },
  ],
  variants: [
    {
      take: 'venison silver*{purse}', holds: 'a haunch of meat frozen hard as wood, and a purse',
      look: 'A bundle of oiled hide hangs from a pine bough, twice your height above the snow, on a cord: the way a hunter hangs meat where wolves cannot reach it. Snow has built a little roof on it. Nobody has come back to take it down.',
      inside: 'In it, wrapped in hide: a haunch of venison, frozen hard, and a purse with {purse} silver in it.',
      orun: 'Whoever hung it meant to be back by dark.',
    },
    {
      take: 'venison silver*{purse}', holds: 'a haunch of meat frozen hard as wood, and a purse',
      look: 'Somebody has hung a sack from a high bough here, on a long cord tied off round the trunk. The knot is frozen into a lump of ice the size of a fist, and the sack turns a little in the wind, as if it were looking for whoever tied it.',
      inside: 'In the sack: a haunch of venison, frozen as hard as a log, and wrapped up in the middle of it, where a thief would not look, {purse} silver.',
      orun: 'Under the snow at the foot of the tree, a pair of snowshoes stand propped together. Whoever left them did not go far without them.',
    },
  ],
  spares: [
    {
      look: 'A roll of hide hangs from a high bough here on a cord, twice your height above the snow, to keep it from the foxes.',
      take: 'deerhide venison', holds: 'a deer hide, and the best of the deer', orun: '',
      inside: 'A deer hide, with a haunch of the deer rolled up in it, frozen hard.',
    },
    {
      look: 'A bag of netting hangs from a high bough here on a cord, twice your height above the snow, with something white in it.',
      take: 'hare*2 snare', holds: 'two hares, in their winter white, and a loop of wire', orun: '',
      inside: 'Two hares, frozen stiff, and the snare that took them.',
    },
    {
      look: 'A bundle of grey fur hangs from a high bough here on a cord, twice your height above the snow.',
      take: 'pelt*2 resin', holds: 'two pelts, folded, and something yellow and sticky', orun: '',
      inside: 'Two wolf pelts, scraped and folded, with a lump of pine resin wrapped up in them.',
    },
    {
      look: 'A brace of birds hangs from a high bough here on a cord, twice your height above the snow, tied up in a cloth.',
      take: 'ptarmigan*2 feather', holds: 'two ptarmigan, and the feathers of a third', orun: '',
      inside: 'Two ptarmigan, frozen, and a bunch of feathers tied with a thread.',
    },
  ],
  spare: {
    take: 'venison silver*{purse}', holds: 'a haunch of meat frozen hard as wood, and a purse',
    look: 'A bundle hangs from a high bough here on a cord, twice your height above the snow.',
    inside: 'In it: a haunch of venison, frozen hard, and {purse} silver.',
    orun: '',
  },
};

// ---------------------------------------------------------------------------------------------
// A sledge under the ice of a mere.

const held = flag('{here}.held');
const taken = flag('{here}.got');
const up: Cond = { not: { due: '{here}.up' } };
const under: Cond = { due: '{here}.up' };
const BOX = ['take chest', 'open chest', 'take sledge', 'open sledge', 'pull sledge', 'pull chest'];
const BREAK = ['attack tarn', 'chop tarn', 'dig tarn', 'attack sledge', 'chop sledge', 'chop hole', 'attack hole', 'dig hole', 'take tarn', 'open tarn', 'dig', 'attack tarn *', 'chop tarn *', 'dig tarn *'];
const FREEZE = ['freeze', 'freeze *', 'freeze * *'];

const sunk: FindDef = {
  id: 'sunk',
  biomes: ['mere'],
  at: 'ice',
  odds: 0.3,
  purse: 22,
  seen: [
    'Out on the ice, something dark lies under it.',
    'There is a dark shape under the ice, some way out.',
    'Something is lying on the bottom, dark, under the ice.',
    'Under the ice, out from the shore, is something that is not a rock.',
  ],
  seenWhen: [
    { if: [taken], seen: 'Out on the mere is a patch of new white ice, the shape of a hole.' },
    { if: [held], seen: 'Out on the mere, a box sits frozen into a patch of new white ice.' },
    { if: [up], seen: 'Out on the mere there is a hole in the ice, and something afloat in it.' },
  ],
  when: [
    { if: [taken], prop: { t: 'sunken', v: 'gone' } },
    { if: [not(taken), held], prop: { t: 'sunken', v: 'held' } },
    { if: [not(taken), not(held), up], prop: { t: 'sunken', v: 'up' } },
    { if: [not(taken), not(held), under], prop: { t: 'sunken', v: 'under' } },
  ],
  thing: {
    nouns: ['sledge', 'chest', 'hole'],
    reach: 38,
    look: '{look}',
    lookWhen: [
      { if: [taken], look: 'New ice, white and smooth, over a hole that was yours. The sledge is still down there. It can keep the rest.' },
      { if: [held], look: 'The box, frozen fast into new white ice with its lid clear of it, like a loaf in a pan. It is not going anywhere now, and neither is anything in it.' },
      { if: [up], look: 'A box, lashed to a broken sledge-rail, turning slowly in a hole of black water among plates of broken ice. It is low in the water, and getting lower.' },
    ],
    knot: ['break the ice'],
    try: ['break the ice'],
    tryWhen: [
      { if: [taken], try: [] },
      { if: [held], try: ['open the box'] },
      { if: [up], try: ['grab the box'] },
    ],
  },
  rules: [
    { on: [...BOX, ...BREAK], if: [taken], do: [{ say: 'You have had what was in it. The rest of the sledge can stay where it is.' }] },
    {
      on: BOX, if: [held, near('sunk')],
      do: [
        { set: '{here}.got' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 3, id: '{here}.sunk' },
        { say: 'You chip the lid free of the new ice and lift it. {inside}' },
        { chance: 0.4, do: [{ give: '{trinket}', took: 'And, wrapped in a scrap of oiled cloth at the bottom, {trinketName}.' }] },
      ],
    },
    {
      on: BOX, if: [up, near('sunk')],
      do: [
        { set: '{here}.got' }, { hurt: 12, why: 'You reached into a winter mere, and it kept you.' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 3, id: '{here}.sunk' },
        { say: 'You lie flat on the ice and reach in. The cold takes your arm to the shoulder, and then takes your breath, and you get your fingers under the rope at the very last. You haul the box out and lie there beside it a while, not thinking of anything. {inside}' },
      ],
    },
    { on: BOX, if: [near('sunk')], do: [{ say: 'It is under a forearm\'s depth of ice, and then a good deal of water. The ice would have to be got out of the way first.' }] },
    { on: BOX, do: [{ say: 'You are not close enough.' }] },
    {
      on: 'veth', if: [not(held), under, near('sunk', 100)],
      do: [
        { run: 'until', arg: '{here}.up=240' },
        { say: 'VETH. The ice over the shape bursts upward in plates, and black water heaves up after it. Something has torn loose down there: a box, lashed to a broken sledge-rail, comes up turning among the plates. It is already starting to go down again.' },
      ],
    },
    { on: 'veth', if: [not(held), under, QUIET], do: [{ say: 'VETH. The snow jumps away from you in a ring. Out on the mere, the ice booms, and holds. You were too far away.' }] },
    {
      on: 'iska', if: [not(held), up],
      do: [{ set: '{here}.held' }, { say: 'ISKA. The black water goes white, and stops. The plates freeze where they float, and the box with them, its lid clear of the new ice like a loaf in a pan. It is not going anywhere now.' }],
    },
    {
      on: 'cast frost', aim: { at: 'freeze the water round the box', use: 'water', nouns: ['tarn', 'chest'] }, if: [not(held), up, near('sunk', 140)],
      do: [{ set: '{here}.held' }, { say: 'You pour cold into the black water, and it goes white, and stops. The plates freeze where they float, and the box with them, its lid clear of the new ice like a loaf in a pan. It is not going anywhere now.' }],
    },
    { on: FREEZE, if: [not(held), near('sunk', 140), knows('word:iska')], do: [{ cmd: 'iska' }] },
    { on: FREEZE, if: [not(held), near('sunk', 140), knows('frost')], do: [{ cmd: 'cast frost' }] },
    { on: FREEZE, if: [not(held), near('sunk', 140), up], do: [{ say: 'You have nothing to freeze it with, and it is going down. Grab it, or let it go.' }] },
    { on: 'iska', if: [not(held), QUIET], do: [{ say: 'ISKA. The mere was frozen already. It creaks, and thickens a little over the dark shape, and keeps it.' }] },
    { on: BREAK, if: [not(held), under, near('sunk'), BUSY], do: [{ say: 'Not with that about.' }] },
    {
      on: BREAK, if: [not(held), under, near('sunk')],
      do: [
        { run: 'pass', arg: 400 }, { run: 'until', arg: '{here}.up=240' },
        { say: 'You set to the ice with your blade. It is most of an hour\'s work, and your arms are numb to the elbow, when the last blow goes through and black water wells up round your boots. Something comes up with it: a box, lashed to a sledge-rail, turning slowly. It is already starting to go down.' },
      ],
    },
    { on: ['swim', 'swim *', 'fish', 'fish *', 'drink tarn'], if: [near('sunk', 60)], do: [{ say: 'Not in this. You would not come up.' }] },
    { on: 'orun', if: [not(taken)], do: [{ say: 'ORUN. The ice goes clear, all the way down. A sledge lies on its side in the mud with its load still lashed to it, and the traces running out over the bottom to nothing. {orun}' }] },
  ],
  variants: [
    {
      take: 'silver*{purse}',
      look: 'Under the ice, a long way down where the water goes black, something lies on the bottom: square at one end and long at the other, with a curl to it like the runner of a sledge. The ice over it is as thick as your arm.',
      inside: 'Inside, dry as the day it was packed: {purse} silver, a horn spoon, and a child\'s wooden bird with one wing broken off and mended. You take the silver.',
      orun: 'Somebody crossed too early in the year.',
    },
    {
      take: 'silver*{purse}',
      look: 'There is a dark shape under the ice, lying askew on the bottom. Something about it is square. Something else about it is a runner, curled up at the front the way a sledge\'s is.',
      inside: 'Inside: {purse} silver in a leather bag, and a sealed letter with a name on it you do not know. You take the silver. The letter you put back.',
      orun: 'Whoever was in the traces got out, or did not.',
    },
  ],
  spares: [
    { take: 'ore*3 silver*6', look: 'There is a sledge under the ice here, lying on the bottom with a box lashed to it. It went down nose first, by the look of it, with something heavy aboard.', inside: 'Inside: three lumps of iron-stone, and 6 silver.', orun: '' },
    { take: 'smokedmeat*2 tackle silver*6', look: 'There is a small sledge under the ice here, lying on the bottom with a box lashed to it: somebody\'s fishing, and their dinner.', inside: 'Inside, tied up tight in a bladder and quite dry: two strips of smoked meat, a hook and line, and 6 silver.', orun: '' },
    { take: 'amber*2 silver*6', look: 'There is a sledge under the ice here, lying on the bottom with a box lashed to it, and one runner in the air.', inside: 'Inside: two pieces of amber, wrapped in moss, and 6 silver.', orun: '' },
  ],
  spare: {
    take: 'silver*{purse}',
    look: 'There is a sledge under the ice here, lying on the bottom with a box lashed to it.',
    inside: 'Inside: {purse} silver, wet and very cold.',
    orun: '',
  },
};

// ---------------------------------------------------------------------------------------------
// A hunter's store under a heap of stones.

const lifted = flag('{here}.lifted');
const LIFT = ['open cairn', 'take cairn', 'dig cairn', 'dig', 'push cairn', 'pull cairn', 'open chest', 'open menhir', 'take menhir', 'push menhir', 'pull menhir', 'dig menhir'];

const store: FindDef = {
  id: 'store',
  biomes: ['open', 'crags', 'ruin', 'pines'],
  odds: 0.16,
  seen: [
    'Somebody has heaped stones over something here, too carefully for it to be a grave.',
    'There is a heap of stones here, fitted together with some care.',
    'A low mound of stones stands here, a little too tidy to have fallen that way.',
    'Stones have been piled over something here, with small ones pushed into the gaps between the big ones.',
  ],
  seenWhen: [{ if: [lifted], seen: 'A heap of stones has been pulled apart here.' }],
  when: [
    { if: [not(lifted)], prop: { t: 'cairn' } },
    { if: [lifted], prop: { t: 'cairn', v: 'down' } },
  ],
  thing: {
    nouns: ['cairn', 'menhir'],
    look: '{look}',
    lookWhen: [{ if: [lifted], look: 'Stones, thrown about, with a hollow in the middle where something was kept. You have it.' }],
    knot: true, clue: 'look',
    try: ['lift the stones off'],
    tryWhen: [{ if: [lifted], try: [] }],
  },
  rules: [
    { on: LIFT, if: [lifted], do: [{ say: 'You have had what was under them.' }] },
    { on: LIFT, if: [near('store'), BUSY], do: [{ say: 'Not with that about.' }] },
    { on: LIFT, if: [near('store')], do: [{ run: 'pass', arg: 200 }, { set: '{here}.lifted' }, { run: 'spoils', arg: '{take}' }, { sound: 'take' }, { score: 2, id: '{here}.store' }, { say: 'You lift the stones off one at a time, which takes half an hour and most of the skin off your knuckles. {inside}' }] },
    { on: LIFT, do: [{ say: 'You are not close enough.' }] },
    { on: 'veth', if: [not(lifted), near('store', 90)], do: [{ set: '{here}.lifted' }, { run: 'spoils', arg: '{takeHalf}' }, { sound: 'take' }, { score: 2, id: '{here}.store' }, { say: 'VETH. The heap goes over like a kicked bucket. The stones have not been kind to what was under them, but you save {half_}.' }] },
    { on: 'iska', if: [not(lifted), near('store', 90)], do: [{ say: 'ISKA. Frost runs into the cracks between the stones and creaks there. They will come apart no easier for that.' }] },
    { on: 'orun', if: [not(lifted)], do: [{ say: 'ORUN. The stones go clear as water. Under them: {holds}.' }] },
    { on: 'orun', do: [{ say: 'ORUN. Nothing here is hiding any more.' }] },
  ],
  // The first of them met are somebody's books, put by out of the wet.
  variants: [
    { take: 'tomeFrost', takeHalf: 'tomeFrost', half_: 'a book, with a corner gone', holds: 'something square, wrapped in oiled cloth', inside: 'Under them, wrapped in oiled cloth, a book bound in pale hide, as cold as the stones.' },
    { take: 'tomeWard', takeHalf: 'tomeWard', half_: 'a book, with a dent in it', holds: 'something square, wrapped in a sheepskin', inside: 'Under them, rolled in a sheepskin that has seen better days, a book bound in grey iron-cloth.' },
  ],
  spares: [
    { take: 'hareskin*2 hare', takeHalf: 'hareskin', half_: 'a hareskin', holds: 'two skins and a hare', inside: 'Under them, two hareskins and a hare, frozen.' },
    { take: 'smokedmeat*2 feather', takeHalf: 'smokedmeat', half_: 'a strip of smoked meat', holds: 'meat, wrapped up, and feathers', inside: 'Under them, two strips of smoked meat in a cloth, and a bunch of feathers.' },
    { take: 'deerhide resin', takeHalf: 'resin', half_: 'a lump of resin', holds: 'a hide, folded small, and a lump of resin', inside: 'Under them, a deer hide folded small, and a lump of pine resin to go with it.' },
    { take: 'firewood*2 torch', takeHalf: 'firewood', half_: 'an armful of wood', holds: 'dry wood, and a torch', inside: 'Under them, two armfuls of split wood, bone dry, and a torch: a night\'s fire, for whoever was caught out here.' },
    { take: 'pelt snare*2', takeHalf: 'snare', half_: 'a snare', holds: 'a pelt, and two loops of wire', inside: 'Under them, a wolf pelt and two snares.' },
  ],
  spare: {
    look: 'A heap of stones, each as much as you could lift, fitted close so that a fox could not get its nose in: the way hunters put by what they cannot carry.',
    take: 'hareskin', takeHalf: 'hareskin', half_: 'a hareskin', holds: 'a hareskin', inside: 'Under them, a hareskin.',
  },
};

/** What a chest left out in the country may have in it, besides a little silver. */
export const stores: { give: [string, number][]; say: string }[] = [
  { give: [['ore', 2]], say: 'two lumps of iron-stone' },
  { give: [['deerhide', 1]], say: 'a deer hide, folded small' },
  { give: [['feather', 2]], say: 'two bunches of white feathers' },
  { give: [['smokedmeat', 2]], say: 'two strips of smoked meat in a cloth' },
  { give: [['resin', 2]], say: 'two lumps of pine resin' },
  { give: [['snare', 2]], say: 'two snares' },
  { give: [['crowberry', 2], ['reed', 1]], say: 'dried crowberries and a reed root' },
  { give: [['tackle', 1], ['torch', 1]], say: 'a hook and line, and a torch' },
];

export const finds: FindDef[] = [icebox, bundle, sunk, store];

// What a runeword does to the country, said where nothing else answers it and nothing hostile is
// about: by the kind of country drawn, then by the word.
export const wordSays: Record<string, Record<string, string[]>> = {
  pines: {
    veth: [
      'VETH. Every pine in front of you lets go of its snow at once' + once('word.jokes.pines', '.', ', with a sound like a long breath out, and stands there green and surprised.'),
      'VETH. The word goes in among the pines and knocks the snow off a dozen boughs.' + once('word.jokes.pines', '', ' Somewhere further in, something that was asleep is not any more.'),
    ],
    iska: [
      'ISKA. Frost runs up the trunks as fast as a squirrel, and stops at the first bough' + once('word.jokes.pines', '.', ', as if it had thought better of it.'),
      'ISKA. A pine that was letting go of its snow holds it, halfway down, in a little hanging cloud. Then lets it go.',
    ],
    sol: ['SOL. For a moment it is noon under the pines, and the snow on every bough goes soft and slides. It is a long, wet minute before the wood stops dripping on you.'],
  },
  open: {
    veth: [
      'VETH. The snow jumps away from you in a ring, and the wind' + once('word.jokes.open', '', ', glad of something to do,') + ' takes it the rest of the way.',
      'VETH. The word goes out over the open snow and finds nothing to push but the wind, which pushes back.',
    ],
    iska: ['ISKA. Frost runs out over the snow in a ring and crusts it' + once('word.jokes.open', '.', ', so that the next few steps you take sound like somebody eating an apple.')],
    sol: ['SOL. Noon, for a breath, over the whole fell: your shadow drops black and hard at your feet, and every crust of snow shines. Then it is winter again, and your eyes take a while to agree.'],
  },
  mere: {
    veth: ['VETH. The word skips out across the ice like a flat stone, and the whole mere booms under it, a long way down.' + once('word.jokes.mere', ' It holds.', ' It holds. Probably it holds.')],
    iska: ['ISKA. Out on the mere the ice groans, and goes whiter, and thicker. It was frozen already' + once('word.jokes.mere', '.', ', but it seems to appreciate the thought.')],
    sol: ['SOL. For a breath it is noon on the mere, and the whole sheet of ice lights up from underneath like a window. You can see a long way down.' + once('word.jokes.mere', '', ' Something down there turns away from the light.')],
  },
  ruin: {
    veth: ['VETH. ' + once('word.jokes.ruin', 'A loose stone comes down off the old wall.', 'A stone that has been thinking about falling off the old wall for a hundred years makes up its mind.')],
    iska: ['ISKA. Frost fills the old cut letters on every stone, white, so that for a moment you can see how much was written here. Then it fades, and you cannot.'],
    sol: ['SOL. For a breath it is noon in the ruin, and the shadows of walls that are no longer there lie across the snow, as sharp as the ones that are.'],
  },
  camp: {
    veth: ['VETH. A tent flaps once like a startled bird, and the dead fire puffs up a little cloud of old ash.'],
    iska: ['ISKA. The guy-ropes of the tents go stiff and white, and sing a little in the wind.'],
    sol: ['SOL. For a breath it is noon in the camp, and you can see where everybody slept by the shapes they left in the snow.'],
  },
  crags: {
    veth: [
      'VETH. The word hits the rock and comes back at you from three directions, a little smaller each time' + once('word.jokes.crags', '.', ', like a dog that has been told off.'),
      'VETH. Up on a ledge a little snow lets go, and then a little more, and for a long moment you watch to see whether the rest of the ledge will follow. It does not.',
    ],
    iska: ['ISKA. The trickles down the rock, which were ice already, go white.' + once('word.jokes.crags', '', ' Somewhere on a ledge, something small stops chewing.')],
    sol: ['SOL. For a breath it is noon among the crags, and every shadow you thought might have something in it has nothing in it. Then the shadows come back, and you are less sure.'],
  },
  deadwood: {
    veth: [
      'VETH. A dead tree leans, considers it, and comes down with a crack that goes round the hills and comes back.',
      'VETH. The dead trees rattle together like sticks in a bag, and are still.',
    ],
    iska: ['ISKA. Nothing here was moving. Nothing here has moved for a long time. The word goes looking for something to hold, and comes back empty.'],
    sol: ['SOL. For a breath it is noon in the dead wood, and for the space of that breath it looks like a wood that is only asleep.'],
  },
  shrine: {
    veth: ['VETH. The word reaches the ring of stones and stops there, the way wind stops at a wall. Not here, then.'],
    iska: ['ISKA. Frost runs out as far as the ring of stones, and no further. Inside the ring, the snow is untouched.'],
    sol: ['SOL. For a breath it is noon, and the stones of the ring throw their shadows inward, every one of them, to the cairn in the middle.'],
  },
  steading: {
    veth: ['VETH. The snow slides off the hut roof in one long piece and lands with a flump.' + once('word.jokes.steading', '', ' If anybody is in there, they know you are here now.')],
    iska: ['ISKA. The water-barrel by the hut, which was ice already, gives a sharp crack' + once('word.jokes.steading', '.', ', like a knuckle.')],
    sol: ['SOL. For a breath it is noon at the steading, and every icicle along the eaves drips at once.'],
  },
};
