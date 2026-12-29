// What is under the towers past the first wall (`rootway`, `drowned`, `windstair` and `oldforge` in
// vaults.ts): one kind of place to each of the four far countries, laid out where the undercroft is
// laid out nearer home (tower.ts). In each there is something in the way that belongs to that country
// and gives to what the player knows, somewhere to stop, a room that is held, and the biggest of
// them at the bottom of it (deepfoes.ts). Drawn in engine/deeplands.ts.
//
//   {here}.slain   the biggest of them is done with
//   {here}.goods   what was lying in the quiet room has been taken

import type { Cond, LayerDef, Rule, VaultBelow, VaultPiece } from '../../engine/types';

const flag = (f: string): Cond => ({ flag: f });
const not = (c: Cond): Cond => ({ not: c });
const any = (...c: Cond[]): Cond => ({ any: c });
const near = (id: string, d?: number): Cond => (d ? { near: id, d } : { near: id });
const has = (id: string): Cond => ({ has: id });
const CALM: Cond = { calm: true };
const BUSY: Cond = { calm: false };
const SPARK = any(has('flint'), has('torch'), { knows: 'flame' });
const DAY: Cond = { night: false };
const FLOOR = 98;
const SLAIN = flag('{here}.slain');
const GOODS = flag('{here}.goods');
/** Which side of whatever lies across the floor the player is on: the side they came down on, or the far one. */
const NEAR_SIDE = near('up', 130);
const post = 84;

const ground = (wall: string, floor: string) => (seed: number): LayerDef[] => [{ t: wall, floor: FLOOR, seed }, { t: floor, floor: FLOOR, seed: seed + 3 }];
const ROOTS = ground('rootwall', 'rootfloor');
const ICE = ground('icewall', 'icefloor');
const WIND = ground('windwall', 'windfloor');
const SLAG = ground('slagwall', 'slagfloor');

const TOO_FAR: Rule['do'] = [{ say: 'You are not close enough.' }];
const NOT_NOW: Rule['do'] = [{ say: 'Not with that about.' }];
/** To the other side of what lies across the floor, whichever that is. */
const over = (lines: string[], cond: Cond[], first: Rule['do'], ends: [number, number], last: Rule['do'] = []): Rule[] => [
  { on: lines, if: [...cond, BUSY], do: NOT_NOW },
  { on: lines, if: [...cond, NEAR_SIDE], do: [...first, { goto: '{room}', x: ends[1], y: 134, dir: 'right', stay: true }, ...last] },
  { on: lines, if: cond, do: [...first, { goto: '{room}', x: ends[0], y: 134, dir: 'left', stay: true }, ...last] },
];
/** Something left lying where it can be got at: the vault's purse, and what is with it. */
const goods = (thing: string, lines: string[], if_: Cond[], say: string, more: Rule['do'], shut?: string): Rule[] => [
  { on: lines, if: [GOODS], do: [{ say: 'You have had what there was.' }] },
  ...(shut ? [{ on: lines, if: if_.map((c) => not(c)), do: [{ say: shut }] } as Rule] : []),
  { on: lines, if: [near(thing, 64), BUSY], do: NOT_NOW },
  { on: lines, if: [...if_, near(thing, 64)], do: [{ set: '{here}.goods' }, { gold: 1 }, { sound: 'take' }, { score: 5, id: '{here}.goods' }, { say }, ...more] },
  { on: lines, do: TOO_FAR },
];
const restful = (lines: string[], cond: Cond[], say: string): Rule[] => [
  { on: lines, if: [...cond, BUSY], do: NOT_NOW },
  { on: lines, if: cond, do: [{ run: 'pass', arg: 'dawn' }, { run: 'rest' }, { say }] },
];

// =============================================================================================
// The Tall Woods: down among the roots

const CUT = flag('{room}.cut');
const HACK = ['chop root', 'chop tree', 'attack root', 'use hatchet root', 'use sword root', 'chop', 'open root', 'attack tree', 'chop passage', 'open passage'];
const BURN = ['light root', 'use torch root', 'light root torch', 'use flint root', 'light tree'];

const curtain: VaultPiece = {
  id: 'curtain',
  look: 'The builders dug down, and met the trees coming the other way. There is more root than wall here, and most of what is holding up the roof is alive. At the far end the way on is grown over from top to bottom, as close as a basket.',
  lookWhen: [{ if: [CUT], look: 'There is more root than wall here, and most of what is holding up the roof is alive. At the far end there is a hole through the roots, with cut ends all round it.' }],
  layers: ROOTS(3),
  props: [{ t: 'greatroot', x: 156, y: 128 }, { t: 'glowcaps', x: 112, y: FLOOR, v: 'shelf', r: 6, h: 34, w: 18 }],
  lights: [{ x: 112, y: 84, r: 50, i: 0.5, kind: 'glow' }],
  when: [
    { if: [not(CUT)], props: [{ t: 'rootcurtain', x: 276, y: FLOOR + 6 }] },
    { if: [CUT], props: [{ t: 'rootcurtain', x: 276, y: FLOOR + 6, v: 'cut' }] },
  ],
  hums: [{ say: 'wood, creaking, a long way up.' }],
  on: { if: [CUT], locked: 'There are roots across it from top to bottom, as thick as your wrist and as close as a basket. You can get an arm through. It wants cutting, or burning.' },
  things: [
    {
      id: 'roots', nouns: ['root', 'tree'], x: 262, y: 110, reach: 60,
      look: 'Roots, as thick as your wrist, grown down over the way on. They are dry on the outside and wet within. There is air coming through them, and it smells of mushrooms.',
      lookWhen: [{ if: [CUT], look: 'Cut ends, dripping. They have already started to heal over.' }],
      knot: true, clue: 'look', try: [], tryWhen: [{ if: [CUT], try: [] }, { if: [{ armed: true }], try: ['cut the roots'] }, { if: [SPARK], try: ['burn the roots'] }],
    },
    { id: 'great', nouns: ['pillar'], x: 156, y: 130, reach: 400, look: 'As thick as a horse, and it goes on down through the floor. Put your hand flat on it, and you can feel the wind in the top of a tree you have never seen.' },
  ],
  rules: [
    { on: [...HACK, ...BURN], if: [CUT], do: [{ say: 'There is room enough for you. That was all you wanted.' }] },
    { on: [...HACK, ...BURN], if: [near('roots', 70), BUSY], do: NOT_NOW },
    { on: HACK, if: [near('roots', 70), has('hatchet')], do: [{ run: 'pass', arg: 80 }, { set: '{room}.cut' }, { sound: 'hit' }, { say: 'This is what a hatchet is for. A dozen strokes, and they hang down in a fringe, dripping, and there is a hole you can walk through with your back straight.' }] },
    { on: HACK, if: [near('roots', 70), { armed: true }], do: [{ run: 'pass', arg: 260 }, { set: '{room}.cut' }, { sound: 'hit' }, { say: 'It is no work for a sword, and the sword lets you know. But they part, one at a time, and at the end of it there is a hole you can get through sideways.' }] },
    { on: HACK, if: [near('roots', 70)], do: [{ say: 'Not with your bare hands. Something with an edge would do it, given time; or a flame.' }] },
    { on: BURN, if: [near('roots', 70), SPARK], do: [{ run: 'pass', arg: 120 }, { set: '{room}.cut' }, { hurt: 6, why: 'Smoke, and nowhere for it to go.' }, { say: 'They do not want to burn, and then they do. It all goes to smoke, and the smoke stays down here with you. When you have finished coughing there is a black hole where the roots were.' }] },
    { on: ['sol', 'cast flame'], aim: { at: 'burn the roots', use: 'burn', nouns: ['root'] }, if: [not(CUT), near('roots', 130)], do: [{ set: '{room}.cut' }, { say: 'The roots go white, and then they are ash in the shape of roots, and then they fall down. The way on is behind them.' }] },
    { on: 'veth', if: [not(CUT), near('roots', 150)], do: [{ set: '{room}.cut' }, { sound: 'hit' }, { say: 'VETH. The whole curtain goes back into the dark with its ends flying, like washing off a line.' }] },
    { on: 'iska', if: [not(CUT)], do: [{ say: 'ISKA. The sap stops in the roots, and they stand as stiff as iron. That is no help. After a while they are only roots again.' }] },
    { on: [...HACK, ...BURN], do: TOO_FAR },
    { on: 'orun', do: [{ say: 'ORUN. The earth goes clear, and there is the wood, from underneath: root over root over root, out of sight every way, and all of them holding on to one another.' }] },
  ],
};

const caps: VaultPiece = {
  id: 'caps',
  bright: [],
  look: 'A round place, and light enough to read by. The mushrooms have it. They stand up the walls in shelves and over the floor in crowds, some of them as high as your knee, and each one is lit, faintly, from inside. Somebody came down this far, once, and sat against the wall with their pack beside them.',
  layers: ROOTS(11),
  props: [
    { t: 'glowcaps', x: 100, y: FLOOR, v: 'shelf', r: 16, h: 66, w: 40, seed: 3 }, { t: 'glowcaps', x: 168, y: FLOOR, v: 'shelf', r: 20, h: 74, w: 56, seed: 5 }, { t: 'glowcaps', x: 232, y: FLOOR, v: 'shelf', r: 13, h: 52, w: 32, seed: 7 },
    { t: 'glowcaps', x: 124, y: 152, r: 12, w: 50, seed: 9 }, { t: 'glowcaps', x: 206, y: 116, r: 9, w: 36, seed: 11 }, { t: 'glowcaps', x: 270, y: 156, r: 11, w: 44, seed: 13 },
  ],
  lights: [{ x: 168, y: 70, r: 120, i: 0.85, kind: 'glow' }, { x: 96, y: 80, r: 80, i: 0.6, kind: 'glow' }, { x: 236, y: 110, r: 90, i: 0.65, kind: 'glow' }],
  when: [{ if: [not(GOODS)], props: [{ t: 'sacks', x: 206, y: FLOOR + 4 }] }],
  hums: [{ say: 'nothing; but it is a soft sort of nothing.' }],
  things: [
    { id: 'pack', nouns: ['pack', 'treasure'], x: 206, y: 110, reach: 64, look: 'A pack, with mushrooms growing out of it in a row along the top, like a hedge. Whatever they are living on, it is not the buckles.', lookWhen: [{ if: [GOODS], look: 'What is left of a pack. The mushrooms have the use of it now.' }], try: ['open the pack'], tryWhen: [{ if: [GOODS], try: [] }] },
    { id: 'glow', nouns: ['glowcap'], x: 124, y: 150, reach: 46, take: 'glowcap', regrow: 24000, icon: 'glowcap', look: 'Glowcaps, more than you have ever seen in one place, and bigger. They brighten a little when you lean over them.', takeSay: 'You pick a few of the best. The rest of them go dim, all together, and then make up their minds to forget it.' },
  ],
  rules: [
    ...goods('pack', ['open pack', 'take pack', 'take treasure', 'open treasure'], [], 'The leather comes apart in your hands. Inside is {purse} silver, quite clean, and very little else that anybody would still call by its name.', [{ give: 'potion', took: 'And a red draught, stopped with wax.' }]),
    ...restful(['sleep', 'sleep bed', 'sit', 'sleep glowcap'], [], 'You sit down where the moss is thickest, and it is very comfortable, and it is morning. Nothing came. There is a small mushroom on the toe of your boot, and you leave it there for now.'),
    { on: ['light glowcap', 'attack glowcap', 'chop glowcap'], do: [{ say: 'It goes off like a puffball, and all the others go dim at once. You feel you have been rude.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The ground goes clear, and it is all one mushroom. What you can see of it is the fruit. The rest runs out through the hill for a mile, as fine as hair.' }] },
  ],
};

function runs(seed: number, holes: [number, number], trunk: number): VaultPiece {
  return {
    id: 'runs',
    look: 'Tunnels come into this one from both sides, as round and as smooth as if they had been drilled, and the floor is deep in chewings. Everything here has been eaten but the great roots.',
    layers: ROOTS(seed),
    props: [{ t: 'borehole', x: holes[0], y: FLOOR, r: 15 }, { t: 'borehole', x: holes[1], y: FLOOR, r: 18 }, { t: 'greatroot', x: trunk, y: 136, v: 'back' }],
    spawns: [
      { id: 'a', kind: 'borer', x: 196, y: 120 },
      { id: 'b', kind: 'borer', x: 238, y: 144 },
      { id: 'c', kind: 'borer', x: 250, y: 116, from: 13 },
    ],
    things: [
      { id: 'holes', nouns: ['hole'], x: holes[0], y: 108, reach: 400, look: 'It goes in through earth, stone and root alike, and bends, and goes on. The sides are polished. Something of about your size goes along it often.' },
      { id: 'great', nouns: ['pillar', 'root', 'tree'], x: trunk, y: 138, reach: 400, look: 'One of the great roots. There are two rows of dents in it at the height of your chest, where something has run into it, more than once, and lost.' },
    ],
    rules: [
      { on: ['enter hole', 'climb hole'], do: [{ say: 'You get as far as your belt. It is a good tunnel, but it was made for somebody with more legs.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The earth goes clear, and the runs go through it like the holes in a cheese: up, and down, and round every one of the great roots, and never through one.' }] },
    ],
  };
}

const brood: VaultPiece = {
  id: 'brood',
  look: 'The biggest of the tunnels comes out here, and stops, at a wall made of nothing but great roots. The wall has been chewed for years and is winning. In front of it is a hill of dead leaves.',
  lookWhen: [{ if: [SLAIN], look: 'A wall of great roots, chewed for years, and still a wall. In front of it is a hill of dead leaves with a hollow in the top.' }],
  layers: ROOTS(23),
  props: [{ t: 'borehole', x: 150, y: FLOOR, r: 30 }, { t: 'greatroot', x: 88, y: 122 }, { t: 'greatroot', x: 134, y: 158, v: 'back' }, { t: 'mulch', x: 240, y: 134, w: 84 }, { t: 'glowcaps', x: 303, y: FLOOR, v: 'shelf', r: 10, h: 56, w: 24 }],
  lights: [{ x: 296, y: 80, r: 70, i: 0.6, kind: 'glow' }],
  spawns: [{ id: 'boss', kind: 'greatborer', x: 236, y: 134, post, if: [not(SLAIN)], warn: 'There are lights on that hill of leaves, and they have just moved.', keeps: ['At the far end is a hill of dead leaves with a wood of small lights growing on it. It is breathing.', '%s are there.'] }],
  things: [
    { id: 'great', nouns: ['pillar', 'root', 'tree'], x: 88, y: 126, reach: 400, look: 'As thick as a horse. It is about the only thing down here that has not been eaten.' },
    { id: 'leaves', nouns: ['bed', 'haystack'], x: 240, y: 136, reach: 400, look: 'Dead leaves, bark, and the wing-cases of a good many relations.' },
  ],
  rules: [{ on: 'orun', do: [{ say: 'ORUN. The wall of roots goes clear, and behind it there is another, and behind that another. It has perhaps nine hundred years to go.' }] }],
};

// =============================================================================================
// The Thousand Meres: a hall under a lake

const BROKEN = flag('{room}.broken');
const HARD = flag('{room}.hard');
const FELL_IN: Rule['do'] = [
  { set: '{room}.broken' }, { sound: 'fall' }, { hurt: 10, why: 'Thin ice, and black water.' }, { warm: -60 },
  { say: 'It says one word, quite loudly, and lets go of you. The water is so cold that it does not feel like water. You come up with your arms over the edge, and get the rest of you out after them, on the side you came from.' },
  { run: 'snuff', arg: 'Your torch has gone to the bottom, and out.' },
];

const thin: VaultPiece = {
  id: 'thin',
  look: 'A hall, with old carved pillars in it, and a lake on top. The ice has come down the walls as thick as your arm. Half way along, the floor has gone, and the lake has come up in the hole and skinned over: black, and clear, and not very thick. The way on is across it.',
  lookWhen: [
    { if: [HARD], look: 'A hall, with old carved pillars in it, and a lake on top. Half way along, the floor has gone, and the hole is full of ice, white right through. It would bear a horse.' },
    { if: [BROKEN], look: 'A hall, with old carved pillars in it, and a lake on top. Half way along, the floor has gone, and there is black water in the hole, with plates of ice turning on it. The way on is across it.' },
  ],
  layers: ICE(5),
  props: [{ t: 'lakepillar', x: 96, y: 124 }, { t: 'lakepillar', x: 232, y: 124 }],
  when: [
    { if: [HARD], props: [{ t: 'thinice', x: 164, y: FLOOR, w: 92, v: 'thick' }] },
    { if: [BROKEN, not(HARD)], props: [{ t: 'thinice', x: 164, y: FLOOR, w: 92, v: 'open' }] },
    { if: [not(BROKEN), not(HARD)], props: [{ t: 'thinice', x: 164, y: FLOOR, w: 92 }] },
  ],
  hums: [{ say: 'ice, thinking about it.' }],
  zones: [{ id: 'mid', x0: 150, y0: 100, x1: 178, y1: 168 }, { id: 'lip', x0: 118, y0: 100, x1: 132, y1: 168 }, { id: 'lip2', x0: 196, y0: 100, x1: 210, y1: 168 }],
  things: [
    {
      id: 'water', nouns: ['tarn', 'water'], x: 164, y: 134, reach: 400,
      look: 'You can see down through it. There is a good deal to see down through. White lines run across it from side to side, and when you put a foot on the edge there are more of them. Lying flat, a person might be spread thin enough.',
      lookWhen: [{ if: [HARD], look: 'White, and as thick as you are.' }, { if: [BROKEN], look: 'Black water, and plates of ice in it as big as tables, turning. None of them would hold you for longer than it takes to leave.' }],
      knot: true, clue: 'look', try: ['crawl across the ice'], tryWhen: [{ if: [HARD], try: [] }, { if: [BROKEN], try: ['jump across the ice', 'swim across'] }],
    },
    { id: 'pillars', nouns: ['pillar'], x: 96, y: 126, reach: 400, look: 'Waves are carved round it from the floor to the roof. Whoever carved them had stood and looked at water for a long time, and not at this kind.' },
  ],
  rules: [
    { zone: 'lip', if: [not(HARD), not(BROKEN), not(flag('{room}.told'))], do: [{ set: '{room}.told' }, { sound: 'hit' }, { note: 'The ice talks under your boots. A white line runs out ahead of you.' }] },
    { zone: 'lip2', if: [not(HARD), not(BROKEN), not(flag('{room}.told'))], do: [{ set: '{room}.told' }, { sound: 'hit' }, { note: 'The ice talks under your boots. A white line runs out ahead of you.' }] },
    { zone: 'mid', if: [not(HARD), not(BROKEN), NEAR_SIDE], do: [...FELL_IN, { goto: '{room}', x: 92, y: 138, dir: 'right', stay: true }] },
    { zone: 'mid', if: [not(HARD), not(BROKEN), not(NEAR_SIDE)], do: [...FELL_IN, { goto: '{room}', x: 236, y: 138, dir: 'left', stay: true }] },
    { on: 'iska', if: [not(HARD)], do: [{ set: '{room}.hard' }, { say: 'ISKA. It goes white from the edges in, with a noise like a door being bolted, and then another door, and another, all the way down.' }] },
    { on: 'cast frost', aim: { at: 'thicken the ice', use: 'water', nouns: ['tarn', 'water'] }, if: [not(HARD)], do: [{ set: '{room}.hard' }, { say: 'The black goes grey, and the grey goes white. You try it with one foot, and then with the other. It would bear a horse.' }] },
    { on: ['sol', 'cast flame', 'veth'], if: [not(HARD), not(BROKEN)], do: [{ set: '{room}.broken' }, { sound: 'fall' }, { say: 'It goes, from one side to the other, all at once. You were not standing on it, which is something.' }] },
    ...over(['enter tarn', 'enter water'], [HARD], [{ say: 'It is as good as a floor. You walk across.' }], [92, 236]),
    ...over(['enter tarn', 'enter water', 'climb tarn'], [not(BROKEN)], [{ run: 'pass', arg: 80 }, { warm: -12 }, { say: 'You lie down flat with your arms and legs out, like something dropped, and go across it an elbow at a time. It talks to you the whole way. You do not answer.' }], [92, 236]),
    ...over(['jump', 'jump tarn', 'jump water', 'enter tarn', 'enter water'], [BROKEN], [{ sound: 'fall' }, { hurt: 5, why: 'Black water, and a plate of ice.' }, { warm: -25 }, { say: 'You run at it. One plate, and it tips; two, and it sinks; and a third that is not there. You do the last of it to the waist.' }], [92, 236]),
    ...over(['swim', 'swim tarn', 'swim water'], [BROKEN], [{ sound: 'hurt' }, { hurt: 8, why: 'Black water, under a lake.' }, { warm: -70 }, { say: 'You go in, because there is nothing for it but to go in. Four strokes. You count them, so as to be thinking about something. You come out the far side unable to say your own name.' }], [92, 236], [{ run: 'snuff', arg: 'And your torch is out. You are holding a wet stick.' }]),
    { on: ['jump', 'jump tarn', 'swim', 'swim tarn', 'swim water'], do: [{ say: 'There is ice over it. That is the whole of the difficulty.' }] },
    { on: 'cast light', aim: { at: 'light the ice', use: 'floor', nouns: ['tarn', 'water', 'ground'] }, if: [not(flag('{room}.lit'))], do: [{ set: '{room}.lit' }, { say: 'The light goes down through the ice, and down, and there is a floor there, with a table on it, and the table is laid.' }] },
    { on: ['leave', 'enter arch'], if: [not(NEAR_SIDE), not(HARD)], do: [{ say: 'The ice is between you and the way back up. It will have to be crossed again, one way or another.' }] },
    { on: ['enter passage'], if: [NEAR_SIDE, not(HARD), not(BROKEN)], do: [{ say: 'The ice is in the way, from wall to wall, and it creaks when you look at it. You would want to spread yourself out, or make it thicker.' }] },
    { on: ['enter passage'], if: [NEAR_SIDE, not(HARD), BROKEN], do: [{ say: 'There is black water between you and it. You could freeze it, if you know how; or jump for it, from one plate of ice to the next; or swim.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The ice overhead goes clear, all of it, up and up, and you are standing at the bottom of a lake on a bright day, and a fish goes over.' }] },
  ],
};

const SHUT = flag('{room}.shut');
const GATE = ['turn wheel', 'pull sluice', 'push sluice', 'open sluice', 'close sluice', 'use sluice', 'pull wheel', 'push wheel', 'block wheel', 'use wheel', 'take sluice', 'pull bar', 'push bar'];

const mill: VaultPiece = {
  id: 'mill',
  look: 'There is a mill down here, of all things: a great wooden wheel, turning, in a slot in the wall, with an iron bar beside it. What turns it comes down the wall further along, in a sheet, and goes away through a grating. It has not stopped to freeze. Behind the sheet of water there is something dark, about the size of a cupboard.',
  lookWhen: [
    { if: [SHUT, GOODS], look: 'A mill under a lake, stopped. The wheel hangs dry in its slot. Further along the wall is an empty niche, dripping.' },
    { if: [SHUT], look: 'A mill under a lake, stopped. The wheel hangs dry in its slot. Further along the wall, where the water came down, is a niche, with something in it that shines.' },
  ],
  layers: ICE(13),
  props: [{ t: 'shellheap', x: 252, y: 156, w: 34 }],
  when: [
    { if: [not(SHUT)], props: [{ t: 'deepwheel', x: 134, y: FLOOR }, { t: 'weir', x: 216, y: FLOOR }] },
    { if: [SHUT, not(GOODS)], props: [{ t: 'deepwheel', x: 134, y: FLOOR, v: 'down' }, { t: 'weir', x: 216, y: FLOOR, v: 'gone' }] },
    { if: [SHUT, GOODS], props: [{ t: 'deepwheel', x: 134, y: FLOOR, v: 'down' }, { t: 'weir', x: 216, y: FLOOR, v: 'bare' }] },
  ],
  hums: [{ if: [SHUT], say: 'a drip; and the wheel, ticking, as it dries.' }, { say: 'water, and a wheel going round in it.', water: 0.8 }],
  things: [
    { id: 'gate', nouns: ['sluice', 'wheel', 'bar'], x: 88, y: 108, reach: 60, look: 'A wheel twice as high as you are, and nothing on the other end of it any more. Beside it an iron bar comes out of the wall, for letting the water on, or for taking it off.', lookWhen: [{ if: [SHUT], look: 'The bar is over, and the wheel has stopped.' }], knot: true, clue: 'look', try: ['pull the bar'] },
    { id: 'fall', nouns: ['waterfall', 'niche', 'water', 'treasure'], x: 216, y: 110, reach: 64, look: 'It comes down like a curtain, and there is a cupboard behind it, cut in the wall. You could put an arm in. You would get back what it felt like giving you.', lookWhen: [{ if: [GOODS], look: 'A niche in the wall, wet, and empty.' }, { if: [SHUT], look: 'A niche, cut in the wall where the water was. That is one way to keep a thing.' }], try: [], tryWhen: [{ if: [SHUT, not(GOODS)], try: ['take the treasure'] }] },
  ],
  rules: [
    { on: GATE, if: [near('gate', 64), BUSY], do: NOT_NOW },
    { on: GATE, if: [near('gate', 64), SHUT], do: [{ set: '{room}.shut', to: false }, { sound: 'fall' }, { say: 'You put the bar back. There is a pause while the water comes down from wherever it had got to, and then the wheel shivers, and remembers.' }] },
    { on: GATE, if: [near('gate', 64)], do: [{ set: '{room}.shut' }, { sound: 'fall' }, { say: 'You hang on the bar with your whole weight, and it goes over. The wheel turns once more, slower, and once more, and stops; and the sheet of water along the wall comes apart into strings, and drops, and nothing.' }] },
    { on: GATE, do: TOO_FAR },
    { on: 'iska', if: [not(SHUT)], do: [{ set: '{room}.shut' }, { say: 'ISKA. The water stops where it is, all the way up, and breaks under its own weight, and comes down in a heap. The wheel turns once more, out of habit.' }] },
    ...goods('fall', ['take treasure', 'open niche', 'take niche', 'look niche', 'enter niche', 'enter waterfall'], [SHUT], 'It is a stone box with no lid, and it has been rinsed for years: {purse} silver, bright as fish.', [{ give: 'amber', took: 'And a lump of amber, which the water has worn to an egg.' }], 'You put your arm in up to the shoulder, and the water takes it away again. Something would have to stop the water.'),
    { on: 'orun', do: [{ say: 'ORUN. The wall goes clear, and there is an axle through it as long as a ship, and on the other end of the axle, nothing. Somebody took the millstones, and left it running.' }] },
  ],
};

function shoal(seed: number, at: [number, number], heap: number): VaultPiece {
  return {
    id: 'shoal',
    look: 'The floor crunches. It is mussel shells, from wall to wall, blue and white, and in the heaps along the side of the room they come up to your waist. Somebody is fond of mussels.',
    layers: ICE(seed),
    props: [{ t: 'lakepillar', x: at[0], y: 124 }, { t: 'lakepillar', x: at[1], y: 150 }, { t: 'shellheap', x: heap, y: 114, w: 60 }, { t: 'shellheap', x: 250, y: 158, w: 46, seed: 3 }],
    spawns: [
      { id: 'a', kind: 'clawback', x: 200, y: 124 },
      { id: 'b', kind: 'clawback', x: 240, y: 142 },
      { id: 'c', kind: 'clawback', x: 252, y: 118, from: 13 },
    ],
    things: [
      { id: 'shells', nouns: ['shell'], x: heap, y: 116, reach: 400, look: 'Mussels, opened very neatly at the hinge, thousands of them. You try to do it to one with your thumbs, and cannot.' },
      { id: 'pillars', nouns: ['pillar'], x: at[0], y: 126, reach: 400, look: 'Carved with waves, and up to its knees in ice. It is holding up a lake. You are careful not to lean on it.' },
    ],
    rules: [
      { on: ['take shell', 'open shell'], do: [{ say: 'You go through a few heaps. All empty. Whoever did this does not leave any.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The heaps go clear, and there is no floor under them: only more shells, and older ones, a long way down.' }] },
    ],
  };
}

const deepwater: VaultPiece = {
  id: 'deepwater',
  look: 'The hall ends in the biggest room of it. The roof is all ice, and green, with the day a long way up in it. There are pine trunks lying about the floor, cut through as clean as cheese; and against the far wall a great deal of something, folded up.',
  lookWhen: [{ if: [SLAIN], look: 'The biggest room of the hall. The roof is all ice, and green, with the day a long way up in it. There are pine trunks lying about the floor, cut through as clean as cheese.' }],
  bright: [DAY],
  layers: ICE(29),
  props: [{ t: 'lakepillar', x: 96, y: 122 }, { t: 'lakepillar', x: 134, y: 156 }, { t: 'shellheap', x: 262, y: 116, w: 60 }],
  lights: [{ x: 190, y: 30, r: 120, i: 0.6, kind: 'day' }],
  spawns: [{ id: 'boss', kind: 'greatclaw', x: 236, y: 134, post, if: [not(SLAIN)], warn: 'Two eyes come out of the heap by the far wall, on stalks, and look at you separately.', keeps: ['Against the far wall something the size of a cottage is sitting among the shells with its claws folded.', '%s sit against the far wall.'] }],
  things: [
    { id: 'pillars', nouns: ['pillar'], x: 96, y: 124, reach: 400, look: 'There are nicks in it, all round, at the height of your neck. It was too thick to go through. It looks as though that was a disappointment.' },
    { id: 'shells', nouns: ['shell'], x: 262, y: 118, reach: 400, look: 'Mussels, and pike bones, and half an oar.' },
  ],
  rules: [{ on: 'orun', do: [{ say: 'ORUN. The roof goes clear, and there is the lake, and the ice on the lake, and on the ice, very small, a line of deer going over. They do not look down.' }] }],
};

// =============================================================================================
// The Bare Fells: a stair the wind made

const LULL = not({ due: '{room}.lull' });
const GUST = { due: '{room}.lull' } as Cond;
const BLOWN = (say: string): Rule['do'] => [{ sound: 'swing' }, { hurt: 5, why: 'The wind, and a long way to fall.' }, { say }];
const OFF = 'Two steps out, the wind puts a shoulder to you. You go down flat and hold on to the rock with your fingernails, and get back off it the way you came.';

const rib: VaultPiece = {
  id: 'rib',
  bright: [DAY],
  look: 'Nobody built this stair. The wind has come through the hill here for so long that it has made itself a road. The floor goes away, half way along, straight down, with one rib of rock left across it about as wide as your boots; and the wind has the use of that as well.',
  lookWhen: [{ if: [LULL], look: 'Half way along, the floor goes away, straight down, with one rib of rock left across it. For the moment the air is quite still. The snow on the rib is lying where it fell.' }],
  layers: WIND(7),
  props: [{ t: 'windslit', x: 98, y: FLOOR - 14, h: 58, w: 13 }, { t: 'windslit', x: 226, y: FLOOR - 26, h: 40, w: 10 }, { t: 'gulf', x: 164, y: FLOOR, w: 100, h: 134 }],
  when: [{ if: [DAY], lights: [{ x: 98, y: 60, r: 90, i: 0.6, kind: 'day' }, { x: 226, y: 54, r: 80, i: 0.5, kind: 'day' }] }],
  hums: [{ if: [LULL], say: 'nothing. It will not last.' }, { say: 'the wind, playing the whole hill like a pipe.' }],
  zones: [{ id: 'rib', x0: 122, y0: 126, x1: 206, y1: 142 }],
  things: [
    {
      id: 'rib', nouns: ['bridge'], x: 116, y: 134, reach: 400,
      look: 'A rib of rock, one stride wide, and polished. The wind comes in at the slits, crosses it from side to side, and drops: and then comes again. There are breaths in it. Or somebody who did not mind about their knees could go over on them.',
      knot: true, clue: 'look', try: ['wait', 'crawl across the bridge'], tryWhen: [{ if: [LULL], try: [] }],
    },
    { id: 'slits', nouns: ['window', 'hole'], x: 98, y: 108, reach: 400, look: 'A slit worn through to the outside, taller than you, with blown snow along the bottom of it. There is nothing out there but sky, and you are looking slightly down at it.' },
  ],
  rules: [
    { zone: 'rib', if: [GUST, NEAR_SIDE], do: [...BLOWN(OFF), { goto: '{room}', x: 98, y: 134, dir: 'right', stay: true }] },
    { zone: 'rib', if: [GUST, not(NEAR_SIDE)], do: [...BLOWN(OFF), { goto: '{room}', x: 230, y: 134, dir: 'left', stay: true }] },
    { on: ['wait', 'listen', 'listen weather', 'wait weather'], if: [GUST], do: [{ run: 'pass', arg: 30 }, { run: 'until', arg: '{room}.lull=420' }, { say: 'You stand with your back to the wall and count. It blows for as long as it takes to say a short prayer, and then it stops for breath. There. Now.' }] },
    { on: 'iska', do: [{ run: 'until', arg: '{room}.lull=2400' }, { say: 'ISKA. The wind stops with one foot in the air. The snow that was in it stays where it is, all the way across, like a curtain, and then comes quietly down.' }] },
    { on: 'cast ward', aim: { at: 'keep the wind off', use: 'wind', nouns: ['weather', 'air'] }, do: [{ run: 'until', arg: '{room}.lull=1600' }, { say: 'The air hardens round you, and the wind breaks on it and goes by on both sides, complaining.' }] },
    ...over(['enter bridge', 'climb bridge'], [LULL], [{ say: 'You walk across, not looking at anything but your boots.' }], [98, 230]),
    ...over(['enter bridge', 'climb bridge'], [], [{ run: 'pass', arg: 60 }, { warm: -15 }, { say: 'You go over on your hands and knees, and then, in the middle, on your stomach. The wind goes through your coat as if it were looking for something. It lets you by.' }], [98, 230]),
    { on: ['jump', 'jump bridge', 'jump hole'], do: [{ say: 'You drop a pebble in first, to see. You are still listening when you decide against it.' }] },
    { on: 'veth', if: [GUST], do: [{ say: 'VETH. The wind takes the word away from you and says it back, louder.' }] },
    { on: ['look window', 'enter window'], do: [{ cmd: 'look hole' }] },
    { on: 'orun', do: [{ say: 'ORUN. You see it: the wind, coming in at one side of the hill and going out at the other, and in the middle of it the rib, worn as thin as a wrist. It has another two hundred years in it, or so.' }] },
  ],
};

const RAKED = GOODS;
const SEARCH = ['look pellet', 'open pellet', 'take pellet', 'dig pellet', 'take treasure', 'look treasure', 'dig'];

const ledge: VaultPiece = {
  id: 'ledge',
  bright: [DAY],
  look: 'High on the wall is a ledge, white all down the front, with feathers stuck to it. Under that is a heap of grey pellets, each as big as a loaf: everything that somebody could not use, of everything they ate. A tall slit in the rock beside it lets in the sky.',
  layers: WIND(17),
  props: [{ t: 'roost', x: 170, y: FLOOR, w: 46, h: 56 }, { t: 'windslit', x: 244, y: FLOOR - 8, h: 64, w: 12 }, { t: 'windstack', x: 100, y: 122, h: 62 }],
  when: [
    { if: [not(RAKED)], props: [{ t: 'pellets', x: 170, y: 122, w: 60 }] },
    { if: [RAKED], props: [{ t: 'pellets', x: 170, y: 122, w: 60, v: 'searched' }] },
    { if: [DAY], lights: [{ x: 244, y: 66, r: 100, i: 0.65, kind: 'day' }] },
  ],
  hums: [{ say: 'the wind; and under it, something that is not making any noise, on purpose.' }],
  things: [
    { id: 'heap', nouns: ['pellet', 'treasure', 'bones'], x: 170, y: 124, reach: 64, look: 'Fur, and small bones, pressed together. Hare, mostly. One of them has a buckle in it.', lookWhen: [{ if: [RAKED], look: 'Pellets, pulled apart. You have been thorough.' }], try: ['search the pellets'], tryWhen: [{ if: [RAKED], try: [] }] },
    { id: 'ledge', nouns: ['shelf'], x: 170, y: 106, reach: 400, look: 'It is higher than you could reach with a spear. Something sits up there, and turns round, and goes nowhere, for days at a time.' },
    { id: 'slit', nouns: ['window', 'hole'], x: 244, y: 108, reach: 400, look: 'You put your face to it. There is the whole country, laid out white, as small as a cloth, and the shadow of the hill going over it. It would be a good place to be an owl.' },
  ],
  rules: [
    ...goods('heap', SEARCH, [], 'You pull them apart with two sticks, breathing through your mouth. Hare; hare; hare; and a purse. {purse} silver, only a little chewed.', [{ give: 'amber', took: 'And a lump of amber. It must have looked like an eye.' }]),
    { on: ['climb shelf', 'climb'], do: [{ say: 'The rock is worn as smooth as a plate. You get your chin level with your hands, and slide down again.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The rock goes clear behind the ledge, and there is a crack going up to the top of the fell, with stars in the end of it.' }] },
  ],
};

function loft(seed: number, stacks: [number, number], slit: number): VaultPiece {
  return {
    id: 'loft',
    bright: [DAY],
    look: 'The stair widens into a loft with the wind going round it. Three or four stacks of rock have been left standing, narrow in the middle, like people with their arms folded. There is white down in all the corners. Nothing here makes a sound but you.',
    layers: WIND(seed),
    props: [{ t: 'windslit', x: slit, y: FLOOR - 10, h: 60, w: 12 }, { t: 'windstack', x: stacks[0], y: 126, h: 80 }, { t: 'windstack', x: stacks[1], y: 154, h: 88 }],
    when: [{ if: [DAY], lights: [{ x: slit, y: 64, r: 100, i: 0.6, kind: 'day' }] }],
    spawns: [
      { id: 'a', kind: 'stairowl', x: 202, y: 120 },
      { id: 'b', kind: 'stairowl', x: 240, y: 146 },
      { id: 'c', kind: 'stairowl', x: 252, y: 118, from: 13 },
    ],
    things: [
      { id: 'stacks', nouns: ['pillar', 'menhir'], x: stacks[0], y: 128, reach: 400, look: 'The wind has nearly got through the waist of it. It would still stop anything that flew into it.' },
      { id: 'fluff', nouns: ['feather'], x: 120, y: 156, reach: 400, look: 'White down, blown into the corners. You breathe on it, and it gets up and goes away.' },
      { id: 'slit', nouns: ['window', 'hole'], x: slit, y: 108, reach: 400, look: 'Sky, and a good deal of it below you.' },
    ],
    rules: [{ on: 'orun', do: [{ say: 'ORUN. The rock goes clear. All the way up the stair, on every ledge, somebody is standing quite still.' }] }],
  };
}

const crown: VaultPiece = {
  id: 'crown',
  bright: [DAY],
  look: 'The wind made this room last, and took the most trouble over it. It is as round as a bell, open to the sky in two tall slits, and there are feathers on the floor as long as you are. You clap your hands, to hear what it does to the noise, and it does not do anything to it. There is no noise.',
  lookWhen: [{ if: [SLAIN], look: 'A room as round as a bell, open to the sky in two tall slits, with feathers on the floor as long as you are. The wind comes in at one slit and goes out at the other, humming.' }],
  layers: WIND(31),
  props: [{ t: 'windslit', x: 96, y: FLOOR - 8, h: 72, w: 14 }, { t: 'windslit', x: 206, y: FLOOR - 8, h: 74, w: 15 }, { t: 'roost', x: 270, y: FLOOR, w: 34, h: 60 }, { t: 'windstack', x: 92, y: 126, h: 84 }, { t: 'windstack', x: 134, y: 158, h: 92 }],
  when: [{ if: [DAY], lights: [{ x: 96, y: 60, r: 100, i: 0.6, kind: 'day' }, { x: 206, y: 60, r: 110, i: 0.7, kind: 'day' }] }],
  hums: [{ if: [SLAIN], say: 'the wind, going in at one side and out at the other.' }, { say: 'nothing. Not even the wind, and it is blowing.' }],
  spawns: [{ id: 'boss', kind: 'hush', x: 238, y: 134, post, if: [not(SLAIN)], warn: 'The tall white shape at the end of the room turns its head right round, and there is a face on it.', keeps: ['At the end of the room stands an owl as tall as a door, with its eyes shut.', '%s stand there.'] }],
  things: [
    { id: 'stacks', nouns: ['pillar', 'menhir'], x: 116, y: 130, reach: 400, look: 'There are grooves down one side of it, in fours. It sharpens them on this.' },
    { id: 'slits', nouns: ['window', 'hole'], x: 206, y: 108, reach: 400, look: 'Sky. It goes out by this one, at night, and you suppose that all over the fells it goes quiet.' },
    { id: 'feathers', nouns: ['feather'], x: 200, y: 150, reach: 400, look: 'White, barred with grey, and as long as you are. Swing one, and there is no swish.' },
  ],
  rules: [
    { on: ['shout', 'call', 'sing'], if: [not(SLAIN)], do: [{ say: 'You feel your throat do it. Nothing comes out that you can hear. Something at the end of the room heard.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The hill goes clear, and you can see down through the whole of the stair, turn under turn, and how you came up to the sky by going down.' }] },
  ],
};

// =============================================================================================
// The Cinder Country: a forge nobody let go out

const SLAB = flag('{room}.slab');
const CRUSTED = flag('{room}.crust');
const BRIDGED = any(SLAB, CRUSTED);
const TOPPLE = ['push pillar', 'pull pillar', 'attack pillar', 'open pillar', 'chop pillar', 'push menhir', 'use pillar', 'use pillar slag', 'use pickaxe pillar'];
const LEAP = ['jump', 'jump slag', 'enter slag', 'jump hearth'];

const channel: VaultPiece = {
  id: 'channel',
  bright: [],
  look: 'The rock here stands in black columns, like organ pipes, and it is hot to the hand. Across the middle of the floor, from the wall to the dark, goes a channel as wide as a cart, and what goes along the channel is melted stone. It is in no hurry. One of the columns on this side has come loose, and leans.',
  lookWhen: [
    { if: [SLAB], look: 'Black columns, hot to the hand. Across the middle of the floor goes a channel of melted stone, and across the channel lies one of the columns, with its edges glowing.' },
    { if: [CRUSTED], look: 'Black columns, hot to the hand. Across the middle of the floor goes a channel, crusted over black, with red showing in the cracks. It creaks as it cools.' },
  ],
  layers: SLAG(9),
  props: [{ t: 'slagheap', x: 246, y: 120, w: 26, h: 24 }],
  lights: [{ x: 164, y: 130, r: 130, i: 0.95, kind: 'warm' }, { x: 164, y: 80, r: 100, i: 0.5, kind: 'warm' }],
  when: [
    { if: [not(BRIDGED)], props: [{ t: 'molten', x: 164, y: FLOOR, w: 62 }] },
    { if: [SLAB], props: [{ t: 'molten', x: 164, y: FLOOR, w: 62, v: 'slab' }, { t: 'loosecolumn', x: 106, y: 112, v: 'gone' }] },
    { if: [CRUSTED, not(SLAB)], props: [{ t: 'molten', x: 164, y: FLOOR, w: 62, v: 'crust' }] },
    { if: [not(SLAB)], props: [{ t: 'loosecolumn', x: 106, y: 112 }] },
  ],
  hums: [{ if: [CRUSTED], say: 'rock, ticking as it cools.' }, { say: 'something thick, going by.' }],
  things: [
    { id: 'column', nouns: ['pillar', 'menhir'], x: 106, y: 116, reach: 50, look: 'One of the black columns, cracked through at the foot, and leaning out over the floor. It leans toward the channel. A good push would settle the matter.', lookWhen: [{ if: [SLAB], look: 'The stump of it. The rest is lying across the channel.' }], knot: true, clue: 'look', try: ['push the pillar'], tryWhen: [{ if: [SLAB], try: [] }] },
    { id: 'melt', nouns: ['slag', 'hearth', 'river'], x: 164, y: 134, reach: 400, look: 'Melted stone. Skins of black form on it, and wrinkle, and fold under. The heat comes off it like a hand on your chest. It is about as wide as you could jump, if you were frightened enough.', lookWhen: [{ if: [SLAB], look: 'The stone goes by under the column, and has not made up its mind to eat it.' }, { if: [CRUSTED], look: 'Black, and wrinkled like the skin on milk. It bears.' }], knot: true, try: ['jump across'], tryWhen: [{ if: [BRIDGED], try: [] }] },
  ],
  rules: [
    { enter: true, do: [{ warm: 60 }] },
    { on: TOPPLE, if: [SLAB], do: [{ say: 'It is where you want it.' }] },
    { on: TOPPLE, if: [near('column', 60), BUSY], do: NOT_NOW },
    { on: TOPPLE, if: [near('column', 60)], do: [{ run: 'pass', arg: 40 }, { set: '{room}.slab' }, { sound: 'fall' }, { say: 'You set your back against the wall and your boots against the column, and push. Nothing; and then grit; and then it goes over, slowly, with great dignity, and lies down across the channel from one side to the other.' }] },
    { on: TOPPLE, do: TOO_FAR },
    { on: 'veth', if: [not(SLAB)], do: [{ set: '{room}.slab' }, { sound: 'fall' }, { say: 'VETH. The loose column goes over as if it had been waiting to be asked, and lies down across the channel from one side to the other.' }] },
    { on: 'iska', if: [not(BRIDGED)], do: [{ set: '{room}.crust' }, { say: 'ISKA. The melted stone goes dull, and wrinkles, and stops. It is as black as the floor, and very nearly as hard. Steam comes off it, from somewhere.' }] },
    { on: 'cast frost', aim: { at: 'cool the molten rock', use: 'hold', nouns: ['slag', 'hearth'] }, if: [not(BRIDGED)], do: [{ set: '{room}.crust' }, { say: 'It spits, and goes dull, and a black skin closes over it from both sides and meets in the middle. You try it with a boot. It bears.' }] },
    ...over(LEAP, [BRIDGED], [{ say: 'There is no need. You walk across, not slowly.' }], [98, 232]),
    ...over(LEAP, [], [{ sound: 'hurt' }, { hurt: 14, why: 'Melted stone, and not quite enough of a run at it.' }, { warm: 80 }, { say: 'You take it at a run, and jump, and you are very nearly wide enough. You put your heel out in the ashes on the other side, and stand on one leg for a time.' }], [98, 232]),
    { on: ['swim', 'swim slag', 'take slag', 'drink slag', 'pet slag'], do: [{ say: 'No.' }] },
    { on: ['light torch slag', 'light torch', 'light torch hearth'], if: [has('torch')], do: [{ run: 'until', arg: 'torch=2400' }, { run: 'until', arg: 'light=2400' }, { say: 'You hold the torch out over it, and do not have to hold it very near.' }] },
    { on: ['leave', 'enter arch'], if: [not(NEAR_SIDE), not(BRIDGED)], do: [{ say: 'The channel is between you and the way back up.' }] },
    { on: ['enter passage'], if: [NEAR_SIDE, not(BRIDGED)], do: [{ say: 'There is melted stone between you and it, as wide as a cart. It wants something across it, or a skin on it. Or a good long run.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The rock goes clear, and the light nearly has your eyes out. It goes down, and down, and it is all like that. This is only where some of it got up as far as the floor.' }] },
  ],
};

const WORKED = flag('{room}.worked');
const WORK = ['temper', 'temper sword', 'temper *', 'use anvil', 'use hammer', 'attack anvil', 'use hearth', 'use hammer sword', 'use anvil sword'];

const forge: VaultPiece = {
  id: 'forge',
  bright: [],
  look: 'A smithy, and the biggest you were ever in. The hearth is cut out of the rock, as wide as a barn door, and it is alight; there is no telling what on. The anvil in front of it comes up to your ribs. The hammer has been put down on it, across the face, like a spoon across a bowl.',
  layers: SLAG(19),
  props: [{ t: 'deepforge', x: 168, y: FLOOR }, { t: 'deepanvil', x: 170, y: 134 }, { t: 'slagheap', x: 250, y: 118, w: 24, h: 22 }],
  lights: [{ x: 168, y: 86, r: 170, i: 1, kind: 'warm' }],
  hums: [{ say: 'a fire, breathing in and breathing out.' }],
  things: [
    { id: 'anvil', nouns: ['anvil', 'hammer'], x: 170, y: 138, reach: 60, look: 'It rings if you breathe near it. The hammer is too heavy to lift, and then it is not; it is only that you have to mean it. You could put a better edge on something here than Odd could, just once, before the fire has you out of the room.', lookWhen: [{ if: [WORKED], look: 'It is still warm where you were working.' }], try: ['use the anvil'], tryWhen: [{ if: [has('stariron'), not(flag('{room}.starred')), not(WORKED)], try: ['use the star-iron on the anvil', 'use the anvil'] }, { if: [has('stariron'), not(flag('{room}.starred'))], try: ['use the star-iron on the anvil'] }, { if: [WORKED], try: [] }] },
    { id: 'hearth', nouns: ['hearth'], x: 168, y: 108, reach: 90, look: 'You look for what it is burning, and there is nothing in it but fire. Nobody has let it go out. Or nobody has been able to put it out.', try: ['sleep by the fire'] },
    { id: 'bench', nouns: ['treasure', 'shelf', 'bench'], x: 250, y: 118, reach: 64, look: 'What was raked out, and tipped, and set hard. There is something in the side of it that is not slag.', lookWhen: [{ if: [GOODS], look: 'Slag, and the holes where the silver was.' }], try: ['take the treasure'], tryWhen: [{ if: [GOODS], try: [] }] },
  ],
  rules: [
    { enter: true, do: [{ warm: 100 }] },
    { on: ['take hammer', 'pull hammer', 'open hammer', 'push hammer', 'turn hammer'], if: [not(WORKED)], do: [{ say: 'It comes up off the anvil, if you mean it to. It wants something of yours under it, and then it wants bringing down. You put it back, for now.' }] },
    { on: WORK, if: [WORKED], do: [{ say: 'You have had one good heat out of it. You put your hand toward the hammer, and find that you would rather not.' }] },
    { on: WORK, if: [near('anvil', 70), BUSY], do: NOT_NOW },
    { on: WORK, if: [near('anvil', 70), { armed: true }], do: [{ run: 'handforge' }] },
    { on: WORK, if: [near('anvil', 70)], do: [{ say: 'You have nothing in your hand to work on. It wants a weapon.' }] },
    { on: WORK, do: TOO_FAR },
    ...goods('bench', ['take treasure', 'dig shelf', 'dig treasure', 'open treasure', 'dig'], [], 'It has run into the slag, and set there. You knock it out with the heel of your hand, a drop at a time: {purse} silver.', [{ give: 'ore', n: 2, took: 'And two lumps of good iron, which fall out by themselves.' }]),
    ...restful(['sleep', 'sleep hearth', 'sit', 'sit hearth'], [], 'You lie down as far from the hearth as you can get, which is not far, and sleep like a loaf. When you wake you are quite dry, for the first time in weeks.'),
    { on: ['douse hearth', 'veth', 'iska'], do: [{ say: 'The fire leans over, all of it, and looks at you, and stands up again.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The hearth goes clear to the back, and there is no back. It goes down.' }] },
  ],
};

function casting(seed: number, heaps: [number, number]): VaultPiece {
  return {
    id: 'casting',
    bright: [],
    look: 'This is where it was all tipped. Heaps of slag stand about the floor, taller than you, each run together and set, and some of them are still red inside. It is not easy to be sure which are only heaps.',
    layers: SLAG(seed),
    props: [{ t: 'slagheap', x: heaps[0], y: 126, w: 22, h: 44 }, { t: 'slagheap', x: heaps[1], y: 154, w: 24, h: 48 }],
    lights: [{ x: 230, y: 100, r: 130, i: 0.75, kind: 'warm' }, { x: 110, y: 120, r: 90, i: 0.5, kind: 'warm' }],
    spawns: [
      { id: 'a', kind: 'clinker', x: 204, y: 120 },
      { id: 'b', kind: 'clinker', x: 240, y: 144 },
      { id: 'c', kind: 'clinker', x: 254, y: 118, from: 13 },
    ],
    things: [
      { id: 'heaps', nouns: ['slag'], x: heaps[0], y: 128, reach: 400, look: 'Slag, run together and set. You knock on it. It is only a heap.' },
    ],
    rules: [
      { enter: true, do: [{ warm: 40 }] },
      { on: 'orun', do: [{ say: 'ORUN. The heaps go clear, and in the heart of each there is a coal. Some of them are out.' }] },
    ],
  };
}

const heart: VaultPiece = {
  id: 'heart',
  bright: [],
  look: 'The end of it is a hall of black columns with a red floor showing through the cracks. A hearth stands at the far side, with bars across, and a chimney; and it has been put in crooked, as if whoever built it had not known that a hearth has no need of feet.',
  lookWhen: [{ if: [SLAIN], look: 'A hall of black columns with a red floor showing through the cracks. A forge sits against the far wall with its knees up, going cold.' }],
  layers: SLAG(37),
  props: [{ t: 'slagheap', x: 114, y: 124, w: 20, h: 46 }, { t: 'slagheap', x: 166, y: 157, w: 22, h: 50 }],
  lights: [{ x: 240, y: 90, r: 150, i: 0.85, kind: 'warm' }, { x: 90, y: 130, r: 100, i: 0.55, kind: 'warm' }],
  spawns: [{ id: 'boss', kind: 'greatclinker', x: 238, y: 134, post, if: [not(SLAIN)], warn: 'The fire in the far hearth breathes in. So does the hearth.', keeps: ['At the far side stands a hearth as tall as a house, with the fire in, and an anvil hanging from the end of its arm.', '%s stand at the far side.'] }],
  things: [
    { id: 'heaps', nouns: ['slag', 'pillar'], x: 114, y: 126, reach: 400, look: 'Slag, as high as the roof of a cart. It would stop a good deal, and it would not mind the heat.' },
    { id: 'cracks', nouns: ['ground', 'flagstone'], x: 180, y: 140, reach: 400, look: 'Red, a long way down. You keep to the middles of the stones.' },
  ],
  rules: [{ enter: true, do: [{ warm: 60 }] }, { on: 'orun', do: [{ say: 'ORUN. The floor goes clear, and you are standing on the lid of a pot.' }] }],
};

// =============================================================================================

const listen = (say: string): Rule => ({ on: ['listen', 'listen *'], if: [not(SLAIN)], do: [{ say }] });
const STAIR = { up: { t: 'arch', w: 30, h: 46, v: 'plain' }, down: { t: 'stairdown' } };
const heard = (piece: VaultPiece): VaultPiece => ({ ...piece, rules: [...(piece.rules ?? []), { on: ['listen', 'listen *'], do: [{ run: 'listen' }] }] });

export const deepfar: Record<string, VaultBelow> = {
  rootway: {
    ends: STAIR,
    dress: [{ at: 'roof', w: 12, prop: { t: 'roots', h: 26 } }, { at: 'roof', w: 10, prop: { t: 'roots', h: 18 } }, { at: 'floor', w: 12, prop: { t: 'glowcaps', r: 4, w: 16 } }, { at: 'floor', w: 14, prop: { t: 'drip' } }],
    rules: [
      listen('Chewing, somewhere in the wall. It stops when you stop.'),
      { on: ['look sky'], do: [{ say: 'Roots. Whatever they belong to is a long way up, in the light.' }] },
      { on: ['dig', 'dig ground'], do: [{ say: 'Leaf-mould, and under it roots, and under those the roots of something else.' }] },
      { on: ['smell', 'smell air'], do: [{ say: 'Earth, and mushrooms.' }] },
    ],
    rooms: { curtain, caps, runs: heard(runs(31, [112, 250], 152)), runs2: heard(runs(37, [98, 214], 128)), brood: heard(brood) },
  },
  drowned: {
    ends: STAIR,
    dress: [{ at: 'floor', w: 14, prop: { t: 'drip' } }, { at: 'floor', w: 20, prop: { t: 'shellheap', w: 18 } }],
    rules: [
      listen('Clack. And after a while, from somewhere else, clack.'),
      { on: ['look sky'], do: [{ say: 'Ice, and over the ice a lake, and over the lake more ice. The sky is on top of that.' }] },
      { on: ['dig', 'dig ground'], do: [{ say: 'Old flagstones, with a glaze on them. The lake is under here as well as over it.' }] },
      { on: ['smell', 'smell air'], do: [{ say: 'Mud, and cold, and mussels.' }] },
    ],
    rooms: { thin, mill, shoal: heard(shoal(39, [128, 172], 210)), shoal2: heard(shoal(43, [156, 112], 222)), deepwater: heard(deepwater) },
  },
  windstair: {
    ends: STAIR,
    rules: [
      listen('You listen. There is the wind; and there is a place in the wind, moving about, where there is not.'),
      { on: ['look sky'], do: [{ say: 'Rock, in a hundred beds. The sky is at the side here, not over you.' }] },
      { on: ['dig', 'dig ground'], do: [{ say: 'Bare rock, scoured. Anything that could be moved has been.' }] },
      { on: ['smell', 'smell air'], do: [{ say: 'Snow, and stone, and very faintly, hare.' }] },
    ],
    rooms: { rib, ledge, loft: heard(loft(41, [124, 170], 218)), loft2: heard(loft(47, [152, 108], 206)), crown: heard(crown) },
  },
  oldforge: {
    ends: STAIR,
    rules: [
      listen('Iron on iron, a long way down. One stroke. You wait, and there is not another.'),
      { on: ['look sky'], do: [{ say: 'Black columns, going up into black. It is the first roof you have been under in this country that was warm.' }] },
      { on: ['dig', 'dig ground'], do: [{ say: 'You would not like what is under it.' }] },
      { on: ['smell', 'smell air'], do: [{ say: 'Hot iron, and struck flint.' }] },
    ],
    rooms: { channel, forge, casting: heard(casting(53, [132, 176])), casting2: heard(casting(59, [160, 116])), heart: heard(heart) },
  },
};
