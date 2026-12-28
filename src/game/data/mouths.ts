// The ways down out past the first wall, one kind to each of the four far countries, by the country's look:
// what stands over it in the open, and the first room of it, one of two (engine/mouths.ts puts them where
// they go, and engine/mouthart.ts draws them). Each room goes on down into what is under it (deepfar.ts).
// Every one of them has something in it to be had, somebody who minds, and a way of having it that they do not.
//
//   loot.{room}    what there was to be had has been had

import type { MouthDef, MouthRoom } from '../../engine/mouths';
import type { Cond, LayerDef, Rule } from '../../engine/types';

const flag = (f: string): Cond => ({ flag: f });
const not = (c: Cond): Cond => ({ not: c });
const near = (id: string, d: number): Cond => ({ near: id, d });
const any = (...c: Cond[]): Cond => ({ any: c });
const has = (id: string): Cond => ({ has: id });
const CALM: Cond = { calm: true };
const BUSY: Cond = { calm: false };
const DAY: Cond = { night: false };
const HAD = flag('loot.{room}');
const DONE = flag('{room}.done');
const FLOOR = 98;
const RESPAWN = 6000;

const TOO_FAR: Rule['do'] = [{ say: 'You are not close enough.' }];
const NOT_NOW: Rule['do'] = [{ say: 'Not with that about.' }];
const ground = (wall: string, floor: string, seed: number): LayerDef[] => [{ t: wall, floor: FLOOR, seed }, { t: floor, floor: FLOOR, seed: seed + 3 }];
const daylight = (x: number) => ({ if: [DAY], lights: [{ x, y: 66, r: 120, i: 0.8, kind: 'day' as const }] });

// =============================================================================================
// The Tall Woods: where a great tree has come down, and brought its roots up with it

const CUT_ROPE = ['chop rope', 'attack rope', 'use sword rope', 'use hatchet rope', 'chop'];

const bearhole: MouthRoom = {
  up: 78, down: 262,
  name: 'The Root-Hole',
  look: 'A hollow under the roots, as big as a barn, and dry. The daylight stops half way across it. Against the far wall the earth has dropped away into something older.',
  upLook: 'The way out: steps, kicked in the snow, and the sky.',
  downLook: 'The floor has fallen in here, and under it there is another, and it goes down.',
  bright: [DAY],
  layers: ground('rootwall', 'rootfloor', 51),
  props: [{ t: 'bedding', x: 172, y: 148, w: 74 }, { t: 'greatroot', x: 118, y: 122, v: 'back' }],
  when: [daylight(78), { if: [not(HAD)], props: [{ t: 'oldpack', x: 210, y: 154 }] }],
  spawns: [{
    id: 'sleeper', kind: 'bear', x: 170, y: 144, post: 26, lies: true, respawn: RESPAWN * 4,
    keeps: ['In the middle of the floor, on a bed of twigs, a white bear is asleep. One paw is on a pack.', '%s are asleep in the middle of the floor.'],
    warn: 'The bear breathes in, and does not breathe out.',
  }],
  things: [
    { id: 'pack', nouns: ['pack', 'treasure'], x: 206, y: 152, reach: 400, look: 'A trapper\'s pack. It is under the last inch of a very large paw.', lookWhen: [{ if: [HAD], look: 'A dent in the twigs, where a pack was.' }], try: ['take the pack'], tryWhen: [{ if: [HAD], try: [] }] },
    { id: 'bed', nouns: ['bed', 'heather'], x: 150, y: 150, reach: 400, look: 'Pine twigs, a cartload, flattened.' },
    { id: 'roots', nouns: ['root', 'tree', 'pillar'], x: 118, y: 112, reach: 400, look: 'The roots go up through the roof, and there the tree lies down, and they go nowhere.' },
  ],
  prize: {
    at: 'pack', d: 34, on: ['take pack', 'open pack', 'take treasure', 'open treasure', 'pull pack'],
    say: 'You ease it out from under, an inch at a time. In it: {purse} silver, and a very old cheese.',
    // It is let sleep only by somebody who takes the pack while it is held, or is past minding.
    then: [{ if: [not({ quiet: true }), CALM], do: [{ run: 'wakeMouth' }, { note: 'The paw closes on nothing, and the bear wakes up.' }] }],
    busy: false,
  },
  rules: [
    { on: ['smell', 'smell air'], do: [{ say: 'Bear.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The floor goes clear, and there is a good deal of nothing under it, with roots hanging down into that as well.' }] },
  ],
};

const hideout: MouthRoom = {
  up: 246, down: 74,
  name: 'The Windfall',
  look: 'Somebody lives in this one. There is a fire, a line with socks on it, and boards laid down against the wet. The back of it has fallen in, and they have pushed a box up against the place, and do not look as if they sleep well.',
  upLook: 'The way out: a ladder of roots, worn shiny, and the sky.',
  downLook: 'Where the back wall fell in. Air comes up it. Somebody has hung a pan on a string across it, to hear what comes.',
  bright: [],
  layers: ground('rootwall', 'rootfloor', 63),
  props: [{ t: 'campfire', x: 176, y: 132, v: 'lit' }, { t: 'bunks', x: 158, y: FLOOR }],
  lights: [{ x: 176, y: 118, r: 120, i: 0.9, kind: 'warm' }],
  when: [daylight(246), { if: [not(HAD)], props: [{ t: 'strongbox', x: 108, y: 128, w: 24 }] }, { if: [HAD], props: [{ t: 'strongbox', x: 108, y: 128, w: 24, v: 'open' }] }],
  spawns: [
    { id: 'a', kind: 'bandit', x: 196, y: 138, post: 62, respawn: RESPAWN, warn: '"Ours," says somebody by the fire, not getting up. "Hole and all. Go and find your own tree."', keeps: ['A reaver sits by the fire with a sword across the knees.', '%s sit round the fire with their swords across their knees.'] },
    { id: 'b', kind: 'archer', x: 140, y: 146, post: 62, respawn: RESPAWN },
    { id: 'c', kind: 'bandit', x: 150, y: 122, post: 62, respawn: RESPAWN, from: 6 },
  ],
  things: [
    { id: 'box', nouns: ['chest', 'treasure'], x: 108, y: 130, reach: 400, look: 'An iron-bound box, doing the work of a door.', lookWhen: [{ if: [HAD], look: 'The box, empty. It still does as a door.' }], try: ['open the box'], tryWhen: [{ if: [HAD], try: [] }] },
    { id: 'fire', nouns: ['hearth'], x: 176, y: 134, reach: 400, look: 'A good fire, and most of it is a chair.' },
  ],
  prize: { at: 'box', d: 40, on: ['open chest', 'take chest', 'open treasure', 'take treasure'], say: 'Other people\'s silver, {purse} of it, in other people\'s purses.', then: [{ do: [{ chance: 0.5, do: [{ give: 'potion', took: 'And a red draught, somebody else\'s.' }] }] }] },
  rules: [{ on: 'orun', do: [{ say: 'ORUN. The ground goes clear, and there are boots in it, coming and going, by the way out. There are none at all by the other.' }] }],
};

// =============================================================================================
// The Thousand Meres: the roof of a hall, sticking up out of a lake

const FALL: Rule['do'] = [{ set: '{room}.done' }, { sound: 'fall' }, { run: 'boatFalls', arg: 176 }];

const loft: MouthRoom = {
  up: 60, down: 268,
  name: 'The Drowned Loft',
  look: 'You are standing in the roof of a great hall, on the lake that filled it. A boat is slung from the tie-beams on two ropes, high up, out of the way of a flood that came a good deal higher.',
  lookWhen: [{ if: [DONE], look: 'You are standing in the roof of a great hall, on the lake that filled it. There is a boat in the middle of the floor, on its side, and two ropes swinging over it.' }],
  upLook: 'The loft door, and the snow.',
  downLook: 'A hole in the ice, where a stair used to come up into the loft. It still goes down.',
  layers: ground('loftwall', 'icefloor', 71),
  props: [{ t: 'hungnets', x: 250, y: FLOOR, w: 40 }],
  when: [daylight(60), { if: [not(DONE)], props: [{ t: 'slungboat', x: 176, y: 134 }] }, { if: [DONE], props: [{ t: 'slungboat', x: 176, y: 140, v: 'down' }] }],
  spawns: [
    { id: 'a', kind: 'wight', x: 164, y: 134, post: 40, lies: true, respawn: RESPAWN, keeps: ['Under the boat one of the dead is sitting, with its hands round its knees, waiting for the water to go down.', 'Under the boat %s are sitting, with their hands round their knees, waiting for the water to go down.'], warn: 'One of them under the boat turns its head.' },
    { id: 'b', kind: 'wight', x: 192, y: 146, post: 40, lies: true, respawn: RESPAWN },
    { id: 'c', kind: 'rimewalker', x: 216, y: 130, post: 40, lies: true, respawn: RESPAWN, from: 9 },
  ],
  things: [
    {
      id: 'rope', nouns: ['rope'], x: 104, y: 110, reach: 60,
      look: 'Both ropes come down the wall to one peg. They are holding up a boat, and whatever is in the boat; and they are not looking forward to the next winter.', lookWhen: [{ if: [DONE], look: 'Two cut ends, a long way up.' }],
      knot: true, clue: 'look', try: [], tryWhen: [{ if: [DONE], try: [] }, { if: [{ armed: true }], try: ['cut the rope'] }],
    },
    { id: 'boat', nouns: ['ship', 'treasure'], x: 176, y: 140, reach: 400, look: 'A lake boat, tarred black, hung up for the winter. Something in it has been stowed under canvas.', lookWhen: [{ if: [DONE, not(HAD)], look: 'A lake boat, on its side, with everything that was in it lying against the strakes.' }, { if: [HAD], look: 'A lake boat. It would float, if there were anywhere to float it.' }], tryWhen: [{ if: [DONE, not(HAD)], try: ['go through the boat'] }] },
  ],
  prize: {
    at: 'boat', d: 60, on: ['enter ship', 'open ship', 'take ship', 'take treasure', 'open treasure', 'climb ship'],
    if: [DONE], shut: 'It is hung up out of your reach, and the ropes would not bear you as well.',
    say: 'Under the canvas, packed for a journey: a net, a pair of oars, and {purse} silver.',
  },
  rules: [
    { on: CUT_ROPE, if: [DONE], do: [{ say: 'They have nothing left to hold.' }] },
    { on: CUT_ROPE, if: [near('rope', 60), { armed: true }], do: [...FALL, { say: 'You cut through at the peg. Both ropes go up the wall like rats. The boat comes down.' }] },
    { on: [...CUT_ROPE, 'pull rope', 'open rope'], if: [near('rope', 60)], do: [{ say: 'The knot froze before you were born. It wants an edge.' }] },
    { on: 'veth', if: [not(DONE)], do: [...FALL, { say: 'VETH. The boat swings out like a bell, and swings back, and the ropes decide that that will do.' }] },
    { on: ['sol', 'cast flame'], aim: { at: 'burn the ropes', use: 'burn', nouns: ['rope'] }, if: [not(DONE)], do: [...FALL, { say: 'The ropes go up in two bright lines. The boat does not.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The ice goes clear, and you are standing over a hall: a table laid, benches, a hearth, all green, a long way down.' }] },
    { on: ['climb rope', 'climb'], do: [{ say: 'They are holding up all they can already.' }] },
    { on: [...CUT_ROPE, 'pull rope', 'open rope'], do: TOO_FAR },
  ],
};

const MELT = ['melt tarn', 'chop tarn', 'attack tarn', 'open tarn', 'dig tarn', 'dig', 'use hatchet tarn', 'use sword tarn', 'chop chest', 'attack chest'];
const netloft: MouthRoom = {
  up: 248, down: 82,
  name: 'The Net Loft',
  look: 'The top of a drowned roof, and nets hung to dry from end to end of it. They froze as they hung, so that it is like going through a wood. The floor is ice, and very clear.',
  upLook: 'A gap in the gable, and the snow.',
  downLook: 'A hatch, and a ladder down through the ice in a shaft that something has kept open.',
  layers: ground('loftwall', 'icefloor', 83),
  props: [{ t: 'hungnets', x: 156, y: FLOOR, w: 88 }, { t: 'hungnets', x: 206, y: FLOOR, w: 40, seed: 3 }, { t: 'shellheap', x: 118, y: 152, w: 20 }],
  when: [daylight(248), { if: [not(DONE)], props: [{ t: 'underice', x: 168, y: 142 }] }, { if: [DONE], props: [{ t: 'underice', x: 168, y: 142, v: 'open' }] }],
  spawns: [
    { id: 'a', kind: 'clawback', x: 112, y: 122, post: 34, lies: true, respawn: RESPAWN, keeps: ['There is a big shell by the wall, tucked down, with its feelers folded.', '%s are tucked down by the wall, with their feelers folded.'], warn: 'A feeler unfolds.' },
    { id: 'b', kind: 'clawback', x: 122, y: 140, post: 34, lies: true, respawn: RESPAWN, from: 9 },
  ],
  things: [
    {
      id: 'chest', nouns: ['chest', 'treasure', 'tarn'], x: 168, y: 144, reach: 60, knot: true,
      look: 'A chest, an arm\'s length down, and as plain as if there were nothing over it. There is a foot of ice over it.', lookWhen: [{ if: [DONE, not(HAD)], look: 'A chest, in a hole full of black water.' }, { if: [HAD], look: 'A hole in the ice, skinning over.' }],
      try: ['chop the ice'], tryWhen: [{ if: [HAD], try: [] }, { if: [DONE], try: ['open the chest'] }],
    },
    { id: 'nets', nouns: ['net'], x: 206, y: 108, reach: 400, look: 'Stiff as fences. There is a fish in one, looking surprised.' },
  ],
  prize: { at: 'chest', d: 60, on: ['open chest', 'take chest', 'open treasure', 'take treasure'], if: [DONE], shut: 'There is a foot of ice over it. You could chop through that, if you do not mind the noise; or melt it.', say: 'You get it open under the water, by feel, and bring up {purse} silver with an arm you can no longer find.', then: [{ do: [{ warm: -12 }] }] },
  rules: [
    { on: [...MELT, 'sol', 'cast flame'], if: [DONE], do: [{ say: 'It is open.' }] },
    { on: ['sol', 'cast flame'], aim: { at: 'melt the ice', use: 'thaw', nouns: ['tarn', 'chest'] }, if: [near('chest', 120)], do: [{ set: '{room}.done' }, { say: 'The ice goes to water, and the water goes nowhere, and does it all without a sound.' }] },
    { on: MELT, if: [near('chest', 60), any(has('hatchet'), { armed: true })], do: [{ run: 'pass', arg: 60 }, { set: '{room}.done' }, { sound: 'break.ice' }, { run: 'wakeMouth' }, { say: 'You chop. It rings from one end of the lake to the other. By the time you are through, somebody is answering: clack, clack.' }] },
    { on: 'veth', if: [near('chest', 120)], do: [{ set: '{room}.done' }, { run: 'wakeMouth' }, { say: 'VETH. The ice goes across like a plate, with a noise like one. Over by the wall something unfolds.' }] },
    { on: MELT, if: [near('chest', 60)], do: [{ say: 'Not with your hands. It wants an edge, or a good deal of heat.' }] },
    { on: MELT, do: TOO_FAR },
    { on: 'orun', do: [{ say: 'ORUN. The ice goes clearer than it was. Under the chest is a stair, and under the stair a floor, and something with a great many legs is walking across it.' }] },
  ],
};

// =============================================================================================
// The Bare Fells: a hill split from top to bottom

const CLIMB = ['climb rope', 'climb', 'climb crag', 'take pack', 'open pack', 'take treasure', 'open treasure', 'pull rope'];
const crack: MouthRoom = {
  up: 64, down: 258,
  name: 'The Split Hill',
  look: 'The inside of the crack: two walls that nearly touch, and a crooked line of sky a very long way up. A rope hangs down out of the sky, past a ledge with a pack on it. Three men are standing in the ice.',
  lookWhen: [{ if: [DONE], look: 'The inside of the crack: two walls that nearly touch, a crooked line of sky a very long way up, and an old rope. There are three holes in the ice, the shape of men.' }, { if: [HAD], look: 'The inside of the crack: two walls that nearly touch, and a crooked line of sky a very long way up. A rope hangs down out of the sky, past an empty ledge. Three men are standing in the ice.' }],
  upLook: 'The way out: a slope of blown snow, and the wind.',
  downLook: 'The crack goes on down, and the wind goes with it.',
  bright: [DAY],
  layers: ground('windwall', 'windfloor', 91),
  props: [{ t: 'skyline', x: 118, y: FLOOR }],
  lights: [{ x: 118, y: 30, r: 90, i: 0.4, kind: 'glow' }],
  when: [daylight(118), { if: [not(HAD)], props: [{ t: 'ropeledge', x: 132, y: FLOOR }] }, { if: [HAD], props: [{ t: 'ropeledge', x: 132, y: FLOOR, v: 'bare' }] }, { if: [not(DONE)], props: [{ t: 'icemen', x: 198, y: FLOOR }] }, { if: [DONE], props: [{ t: 'icemen', x: 198, y: FLOOR, v: 'out' }] }],
  things: [
    {
      id: 'pack', nouns: ['rope', 'pack', 'treasure', 'crag'], x: 142, y: 110, reach: 50, knot: ['cut the rope'], clue: 'look',
      look: 'A good rope, and it would hold you. The bottom of it goes into the ice, where one of the three has it wound round his wrist, and he has not let go.',
      lookWhen: [{ if: [HAD], look: 'A rope, a ledge, and nothing on it.' }, { if: [any(flag('{room}.loose'), DONE)], look: 'A good rope, and it would hold you. The bottom end of it hangs free.' }],
      try: ['climb the rope'], tryWhen: [{ if: [HAD], try: [] }, { if: [{ armed: true }, not(flag('{room}.loose')), not(DONE)], try: ['climb the rope', 'cut the rope'] }],
    },
    { id: 'men', nouns: ['bones', 'tarn', 'wight'], x: 198, y: 110, reach: 400, look: 'Three of them, in a row, upright, as grey as the rock. They came here to get out of the wind.', lookWhen: [{ if: [DONE], look: 'Three hollows, with the marks of a coat in one of them.' }] },
  ],
  prize: {
    at: 'pack', d: 50, on: CLIMB,
    say: 'Hand over hand to the ledge, and there is the pack: {purse} silver, sewn into the lining where nobody would ever look, by somebody who then left it on a ledge.',
    then: [{ if: [not(flag('{room}.loose')), not(DONE)], do: [{ set: '{room}.done' }, { sound: 'break.ice' }, { run: 'iceMen', arg: 198 }, { note: 'The rope goes tight in the ice, and the ice goes, all in one piece.' }] }],
  },
  rules: [
    { on: CUT_ROPE, if: [any(HAD, DONE, flag('{room}.loose'))], do: [{ say: 'It is loose enough.' }] },
    { on: CUT_ROPE, if: [near('pack', 50), { armed: true }], do: [{ set: '{room}.loose' }, { say: 'You cut it off short, down by the ice. The end he has, he can keep.' }] },
    { on: [...CUT_ROPE], if: [near('pack', 50)], do: [{ say: 'It wants an edge.' }] },
    { on: CUT_ROPE, do: TOO_FAR },
    { on: ['chop tarn', 'attack tarn', 'melt tarn', 'attack bones', 'attack wight', 'open tarn', 'light tarn'], if: [not(DONE), near('men', 60)], do: [{ set: '{room}.done' }, { sound: 'break.ice' }, { run: 'iceMen', arg: 198 }, { say: 'It does not take much. They step down out of it one after another, like men off a boat.' }] },
    { on: ['sol', 'cast flame', 'veth'], if: [not(DONE)], do: [{ set: '{room}.done' }, { sound: 'break.ice' }, { run: 'iceMen', arg: 198 }, { say: 'The ice comes away from the wall. So do they.' }] },
    { on: 'iska', if: [not(DONE)], do: [{ say: 'ISKA. The ice thickens over the three of them, and goes white. That is the other way to do it.' }, { set: '{room}.loose' }] },
    { on: 'orun', do: [{ say: 'ORUN. The ice goes clear. All three have their eyes open, and one of them has hold of the rope.' }] },
  ],
};

const bonepit: MouthRoom = {
  up: 252, down: 94,
  name: 'The Deer Fall',
  look: 'What falls into the hill comes to rest here. There are the bones of more reindeer than you have seen alive, with their antlers still on, heaped to the height of your chest. The wolves have found out about it.',
  upLook: 'The way out: a ramp of old snow and older deer.',
  downLook: 'The crack goes on, down behind the bones.',
  bright: [DAY],
  layers: ground('windwall', 'windfloor', 103),
  props: [{ t: 'skyline', x: 200, y: FLOOR }, { t: 'boneheap', x: 148, y: 118, w: 46 }, { t: 'boneheap', x: 208, y: 158, w: 34, seed: 2 }],
  when: [daylight(200)],
  spawns: [
    { id: 'a', kind: 'wolf', x: 134, y: 136, post: 66, respawn: RESPAWN },
    { id: 'b', kind: 'wolf', x: 108, y: 146, post: 66, respawn: RESPAWN },
    { id: 'c', kind: 'wolf', x: 172, y: 142, post: 66, respawn: RESPAWN },
    { id: 'd', kind: 'wolf', x: 120, y: 124, post: 66, respawn: RESPAWN, from: 10 },
  ],
  things: [
    { id: 'bones', nouns: ['bones', 'treasure', 'antlers'], x: 148, y: 122, reach: 400, look: 'Reindeer, and more reindeer. Down among the ribs there is a saddle, and somebody still in it.', lookWhen: [{ if: [HAD], look: 'Reindeer, a saddle, and somebody you have already been through the pockets of.' }], try: ['go through the bones'], tryWhen: [{ if: [HAD], try: [] }] },
  ],
  prize: { at: 'bones', d: 56, on: ['enter bones', 'open bones', 'take bones', 'take treasure', 'dig bones', 'open treasure', 'dig'], say: 'He rode a reindeer into the hill, or it rode him. He has {purse} silver on him, and his boots on the wrong feet.' },
  rules: [
    ...['venison', 'hare'].map((meat): Rule => ({ on: ['feed wolf', `give ${meat} wolf`, `drop ${meat}`, `drop ${meat} wolf`, `drop wolf ${meat}`, `use ${meat} wolf`], if: [has(meat), CALM, not({ quiet: true })], do: [{ lose: meat }, { run: 'lullMouth', arg: 14 }, { say: 'You throw it as far as you can, and there is a short discussion. For a while they have no eyes for you.' }] })),
    { on: 'orun', do: [{ say: 'ORUN. The heap goes clear, and it is all legs. At the bottom of it is a saddle.' }] },
  ],
};

// =============================================================================================
// The Cinder Country: a chimney, and nothing under it but more chimney

const STOKE = ['feed hearth', 'use coals hearth', 'use ember hearth', 'use slag hearth', 'dig coals', 'dig slag', 'dig ember', 'light hearth', 'dig hearth', 'feed'];
const stokehole: MouthRoom = {
  up: 262, down: 72,
  name: 'The Stokehole',
  look: 'A stokehole, at the foot of the chimney. There is coal, and a shovel, and a grate as wide as a cart with a low red fire in it, and the dead are standing in front of it with their hands held out.',
  lookWhen: [{ if: [not({ due: '{room}.fed' })], look: 'A stokehole, with a fire roaring in it. The dead are standing as close to it as they can get, with their backs to everything else.' }, { if: [{ quiet: true }], look: 'A stokehole, at the foot of the chimney. There is coal, and a shovel, and a grate as wide as a cart with a low red fire in it, and nobody.' }],
  upLook: 'Iron rungs, and the stoke door over them, with the ash blowing past it.',
  downLook: 'Steps, going down under the grate. It is hotter that way.',
  bright: [],
  layers: ground('slagwall', 'slagfloor', 111),
  props: [{ t: 'coalbin', x: 214, y: 116 }],
  lights: [{ x: 148, y: 84, r: 150, i: 0.9, kind: 'warm' }],
  when: [{ if: [{ due: '{room}.fed' }], props: [{ t: 'stokefire', x: 148, y: FLOOR }] }, { if: [not({ due: '{room}.fed' })], props: [{ t: 'stokefire', x: 148, y: FLOOR, v: 'high' }] }, { if: [not(HAD)], props: [{ t: 'slagheap', x: 104, y: 150, w: 18, h: 12 }] }],
  spawns: [
    { id: 'a', kind: 'wight', x: 134, y: 116, post: 58, respawn: RESPAWN, keeps: ['One of the dead stands at the grate with its hands held out to it. They are not getting any warmer.', '%s stand at the grate with their hands held out to it. They are not getting any warmer.'], warn: 'One of them at the grate looks round, to see who has let the cold in.' },
    { id: 'b', kind: 'wight', x: 158, y: 118, post: 58, respawn: RESPAWN },
    { id: 'c', kind: 'wight', x: 146, y: 128, post: 58, respawn: RESPAWN, from: 9 },
  ],
  things: [
    { id: 'coal', nouns: ['coals', 'ember'], x: 214, y: 120, reach: 44, look: 'A bin of coal, with a shovel stood in it, and a groove worn in the handle by somebody\'s thumb. The fire could do with some.', try: ['feed the fire'], tryWhen: [{ if: [not({ due: '{room}.fed' })], try: [] }] },
    { id: 'fire', nouns: ['hearth', 'drain'], x: 148, y: 108, reach: 400, look: 'A bed of red coals behind bars. It has been let get low.' },
    { id: 'ash', nouns: ['ash', 'treasure'], x: 104, y: 150, reach: 50, look: 'The ash they raked out, in a heap. Something in it is shining.', lookWhen: [{ if: [HAD], look: 'Ash.' }], try: ['rake through the ash'], tryWhen: [{ if: [HAD], try: [] }] },
  ],
  prize: { at: 'ash', d: 46, on: ['dig ash', 'take ash', 'open ash', 'take treasure', 'open treasure'], say: 'Whatever was thrown on this fire, some of it had silver in it. It has run together into beads: {purse} worth.' },
  rules: [
    { on: STOKE, if: [not({ due: '{room}.fed' })], do: [{ say: 'It has all it can eat.' }] },
    { on: STOKE, if: [near('coal', 44), BUSY], do: NOT_NOW },
    { on: STOKE, if: [near('coal', 44)], do: [{ run: 'lullMouth', arg: 10 }, { run: 'stoked' }, { warm: 60 }, { sound: 'cast.flame' }, { say: 'A dozen shovelfuls, over their shoulders. The fire gets up. They lean in to it, all together, and you could walk past with a band playing.' }] },
    { on: STOKE, do: [{ say: 'The coal is in the bin, and so is the shovel.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The floor goes clear, and the chimney goes on down through it, flue after flue, and there is another fire at the bottom, and that one is not in a grate.' }] },
    { enter: true, do: [{ warm: 30 }] },
  ],
};

const HAUL = ['pull bellows', 'push bellows', 'use bellows', 'pull rope', 'blow bellows', 'pull adit', 'push adit', 'pull', 'push', 'climb rope'];
const bellows: MouthRoom = {
  up: 56, down: 276,
  name: 'The Bellows Room',
  look: 'A bellows fills most of the floor, as long as a boat, with a beam over it and a rope on the end of the beam. It is working by itself, very slowly. There is something in the snout of it: it rattles each time it breathes out.',
  lookWhen: [{ if: [DONE], look: 'A bellows fills most of the floor, as long as a boat, with a beam over it and a rope on the end of the beam. It is working by itself, very slowly.' }],
  upLook: 'Iron rungs, and the stoke door over them, with the ash blowing past it.',
  downLook: 'The way down to whatever it is the bellows are for.',
  layers: ground('slagwall', 'slagfloor', 127),
  props: [{ t: 'greatbellows', x: 172, y: 134 }],
  lights: [{ x: 104, y: 120, r: 70, i: 0.55, kind: 'warm' }, { x: 276, y: 80, r: 60, i: 0.5, kind: 'warm' }],
  when: [{ if: [DONE, not(HAD)], props: [{ t: 'oldpack', x: 100, y: 154 }] }],
  things: [
    { id: 'bellows', nouns: ['bellows', 'rope', 'adit'], x: 226, y: 138, reach: 56, knot: true, look: 'Oxhide, and a good many oxen. If somebody were to hang on that rope, it would breathe out a good deal harder than it does.', lookWhen: [{ if: [DONE], look: 'Oxhide, and a good many oxen, going slowly up and down.' }], try: ['pull the rope'], tryWhen: [{ if: [DONE], try: [] }] },
    { id: 'bag', nouns: ['treasure', 'pack'], x: 100, y: 154, reach: 400, look: 'A leather bag, blown inside out and most of the way back.', if: [DONE, not(HAD)], try: ['take the bag'] },
  ],
  prize: { at: 'bag', d: 46, on: ['take pack', 'open pack', 'take treasure', 'open treasure'], if: [DONE], shut: 'Whatever it is, it is stuck in the snout, and your arm will not go down there.', say: 'A smith\'s bag: {purse} silver, a file, and a note about the price of bellows.' },
  rules: [
    { on: HAUL, if: [DONE], do: [{ say: 'It breathes out. Nothing else comes.' }] },
    { on: HAUL, if: [near('bellows', 60)], do: [{ set: '{room}.done' }, { sound: 'fall' }, { run: 'upTheStair' }, { say: 'You hang on the rope with your feet off the floor. The bellows clear their throat, and a leather bag goes across the room and hits the wall. Then, from the stair, somebody comes up to see who is working.' }] },
    { on: 'veth', if: [not(DONE)], do: [{ set: '{room}.done' }, { say: 'VETH. The wind goes in at the wrong end, and has a look round, and comes out again with a leather bag. The bellows do not miss a breath.' }] },
    { on: HAUL, do: TOO_FAR },
    { on: 'orun', do: [{ say: 'ORUN. The leather goes clear, and there is nothing in it but breath. There is a bag stuck in the snout.' }] },
  ],
};

// =============================================================================================

export const mouths: Record<string, MouthDef> = {
  tall: {
    prop: 'rootplate', mark: 'mouth.tree', thing: 'hole', nouns: ['hole', 'root', 'tree', 'undercroft', 'door'],
    place: ['A great tree has come down here, and its roots have come up with it and stand on edge, higher than a house.', 'The biggest tree for a mile about is lying on its side, with a wheel of earth and roots stood up at the end of it.', 'One of the great trees has gone over, some winters back. What it was standing on has gone somewhere else.'],
    look: 'A wheel of earth and roots, with the stones still in it. Where they came out of the ground there is a hole, and warm air coming up it.',
    walk: 'The hole goes in under the roots, and down. Walk into it, if you are going, and take a light.',
    orun: 'ORUN. The ground goes clear under the roots, and there is a hollow, and under that %n more, one below another, with roots coming down into every one of them.',
    rooms: [bearhole, hideout],
  },
  broken: {
    prop: 'gable', mark: 'mouth.roof', thing: 'roof', nouns: ['roof', 'hatch', 'door', 'undercroft', 'hole'],
    place: ['The end of a roof stands up out of the ice here, with horses\' heads on the ridge of it. There is no house under it that you can see.', 'There was a hall here, and then there was a lake. The hall was the taller, by about a loft.', 'A gable, up to its eaves in a frozen mere.'],
    look: 'The end of a great hall, up to its eaves in the ice. There is a loft door in it, just the height of the snow.',
    walk: 'The loft door is open. Walk in at it, if you are going, and take a light.',
    orun: 'ORUN. The ice goes clear, and there is the rest of it, going down: %n floors, one under another, and fish going in and out at the windows.',
    rooms: [loft, netloft],
  },
  bare: {
    prop: 'cleft', mark: 'mouth.cleft', thing: 'chink', nouns: ['chink', 'gap', 'crag', 'hole', 'undercroft', 'door'],
    place: ['There is a hill of bare rock here, and it has been split from the top to the bottom, like a log. Snow is blowing out of it.', 'A knuckle of rock, with a crack down it wide enough to walk into. The wind goes in at the top, and comes out at the foot.', 'Something split this rock, a long time ago, and the two halves have not made it up.'],
    look: 'A crack, from the top of the rock to the bottom. It is wider at the foot, and it does not stop there.',
    walk: 'The crack goes in, and then it goes down. Walk into it, if you are going, and take a light.',
    orun: 'ORUN. The rock goes clear, and the crack runs down through it out of sight, with rooms strung along it like beads: %n of them.',
    rooms: [crack, bonepit],
  },
  black: {
    prop: 'stack', mark: 'mouth.stack', thing: 'smoke', nouns: ['smoke', 'door', 'hatch', 'oven', 'undercroft', 'hole'],
    place: ['A chimney stands by itself in the ash, with smoke going up from it, and no house.', 'There is a chimney here, and it is drawing. Whatever it is the chimney of is not to be seen.', 'Somebody built a chimney here, out in the ash, from the top down.'],
    look: 'Black stone, and hot to the hand. There is an iron stoke door in the foot of it, ajar, and rungs going down on the inside.',
    walk: 'There are rungs, inside the stoke door, going down. Walk in at it, if you are going.',
    orun: 'ORUN. The ash goes clear, and so does what is under it. The chimney goes down through %n rooms, one below another, and the fire is in the last.',
    rooms: [stokehole, bellows],
  },
};

/** What a hoard has in it now and then besides its silver. */
export const mouthWords = {
  trinket: 'And, at the bottom, something that is not silver: %s.',
  had: 'You have had what there was.',
  both: 'One way goes up to the open air. The other goes on down.',
  comes: 'Something comes up the stair.',
};
