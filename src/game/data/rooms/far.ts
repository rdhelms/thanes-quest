// Hand-made places far out in the wild: three landmarks, east, north and south.

import type { Cond, Effect, RoomDef } from '../../../engine/types';
import { brew } from '../brew';
import { RAGNA_HOME } from '../ragna';

const { moss } = brew.plants;

export const far = (hz: number, seed: number): RoomDef['scene']['layers'] => [
  { t: 'sky', horizon: hz },
  { t: 'mountains', base: hz + 3, height: 52, seed, far: true },
  { t: 'mountains', base: hz + 5, height: 28, seed: seed + 1 },
  { t: 'treeline', y: hz + 4, seed: seed + 2, shade: 0.34, hmin: 5, hvar: 6, spacing: 5 },
  { t: 'snow', from: hz + 4 },
];

export const bellmere: RoomDef = {
  id: 'bellmere',
  mark: 'bell',
  music: 'barrow',
  name: 'The Sunken Bell',
  look: 'A wide mere, frozen grey from shore to shore, and out in the middle of it the green shoulder of a great bronze bell, canted over and held fast in the ice. There was a village here once, or a ferry, or a chapel: something that wanted a bell. Only the bell is left. Nothing moves here, not even a wolf. Toward the middle the ice goes clear as glass, the way thin ice does.',
  scene: {
    kind: 'outdoor', horizon: 64, walkTop: 94,
    layers: [...far(64, 501), { t: 'ice', x: 160, y: 138, rx: 118, ry: 24 }, { t: 'tufts', count: 12, seed: 504 }],
    props: [
      { t: 'bell', x: 160, y: 137, r: 26 },
      { t: 'pine', x: 30, y: 104, h: 62, seed: 505 },
      { t: 'pine', x: 284, y: 102, h: 56, seed: 506 },
      { t: 'pine', x: 246, y: 100, h: 44, seed: 507 },
      { t: 'boulder', x: 24, y: 154, r: 8, seed: 508 },
      { t: 'boulder', x: 300, y: 160, r: 7, seed: 509 },
      { t: 'pine', x: 310, y: 186, h: 90, seed: 510 },
    ],
  },
  zones: [{ id: 'thin', x0: 104, y0: 127, x1: 216, y1: 149 }],
  things: [
    { id: 'ice', nouns: ['tarn', 'water'], x: 160, y: 138, reach: 400, look: 'Grey at the shore, and clearer toward the middle, where you can see down a long way. The bell goes on under the ice much further than it shows above. So do other shapes: a roof-tree, perhaps, and something like a wall.' },
    // Its reach stays inside the thin ice: the bell cannot be rung from the edge of it.
    { id: 'bell', nouns: ['bell', 'inscription'], x: 160, y: 140, reach: 18, try: ['ring bell', 'read bell'], look: 'Bronze gone green, as tall as a man where it stands clear of the ice, and at least as much again below. Letters a hand high are cast into the rim.' },
    { id: 'trees', nouns: ['tree'], x: 30, y: 106, reach: 400, look: 'A few pines along the shore. Their roots have lifted old dressed stones out of the ground.' },
    { id: 'snow', nouns: ['snow', 'ground'], x: 160, y: 160, reach: 400, look: 'Blown thin over the ice. Where it has drifted against the bell it has a green shine.' },
    { id: 'sky', nouns: ['sky', 'mountain'], x: 160, y: 100, reach: 400, look: 'A wide grey sky, with nothing in it to ring a bell for.' },
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.bellmere' } }], do: [{ set: 'seen.bellmere' }, { score: 5, id: 'seen.bellmere' }] },
    { zone: 'thin', if: [{ not: { flag: 'bell.frozen' } }], do: [{ die: 'You are a dozen paces out when the ice speaks, and it does not say anything you want to hear. The water under it is deep here, and the bell has been waiting a long time for company.' }] },
    { on: 'iska', if: [{ flag: 'bell.frozen' }], do: [{ say: 'The mere is as hard as it will go. Far below, something creaks.' }] },
    { on: 'orun', do: [{ say: "ORUN. The ice goes clear, all the way down. There are roofs under it: a street of them, ridge-poles and all, running to the bell's foot. Further out, where the mere is deepest, a line of small dark shapes lies along the bottom, evenly spaced, as people are spaced who cross ice roped together. The bell called them in. You let the word go, and are glad to." }] },
    { on: 'iska', do: [{ set: 'bell.frozen' }, { score: 3, id: 'bell.frozen' }, { say: 'ISKA. The word goes out across the mere as frost, and the ice whitens and thickens under it with a long groan. It would bear you now, out to the bell.' }] },
    { on: ['cast frost'], aim: { at: 'thicken the ice', use: 'water', nouns: ['tarn', 'ground'] }, if: [{ knows: 'frost' }, { not: { flag: 'bell.frozen' } }], do: [{ set: 'bell.frozen' }, { score: 3, id: 'bell.frozen' }, { say: 'You pour cold into cold. The ice groans, whitens, and thickens from shore to shore.' }] },
    { on: ['read bell', 'read inscription', 'look inscription'], if: [{ near: 'bell' }], do: [{ say: 'Cast into the rim, in letters a hand high: I CALLED THEM IN. I CALLED THEM HOME. I WAS NOT ANSWERED.' }] },
    { on: ['read bell', 'read inscription'], do: [{ say: 'There are letters on the rim, but you cannot make them out from the shore.' }] },
    { on: ['attack bell', 'push bell', 'pet bell', 'use bell', 'knock bell', 'veth'], if: [{ near: 'bell' }, { flag: 'bell.rung' }], do: [{ sound: 'bell.low' }, { say: 'It rings again, lower and shorter. It has said what it had to say.' }] },
    {
      on: ['attack bell', 'push bell', 'pet bell', 'use bell', 'knock bell', 'veth'], if: [{ near: 'bell' }],
      do: [
        { set: 'bell.rung' }, { sound: 'bell' }, { run: 'attune' }, { score: 10, id: 'bell.rung' },
        { say: 'You strike the bell. For a moment nothing happens, and you feel foolish. Then it speaks: one note, so deep that you feel it in the ice under your boots before you hear it. It goes out across the mere and the shore and the hills beyond, and it does not stop. Somewhere it is still going.\n\nPart of it stays. You can feel it settled behind your breastbone, where the words live, making room.' },
        { note: 'Your mana runs deeper than it did.' },
      ],
    },
    { on: ['attack bell', 'push bell', 'use bell', 'knock bell'], if: [{ flag: 'bell.frozen' }], do: [{ say: 'You are not quite near enough to strike it. The ice will bear you, right up to the rim.' }] },
    { on: ['attack bell', 'push bell', 'pet bell', 'use bell', 'knock bell'], do: [{ say: 'You put a foot forward, and the ice ticks, and a white line runs out from under your boot. It is thin all round the bell. It would have to be a good deal thicker before you could come close enough to strike it.' }] },
    { on: ['take bell', 'pull bell'], do: [{ say: 'It weighs as much as a house and it is frozen into a lake. You give it a tug anyway, for the look of the thing.' }] },
    { on: ['swim', 'swim tarn', 'skate', 'skate tarn', 'fish', 'fish tarn'], do: [{ say: 'Not here. Whatever this water holds, it has held it a long time, and it does not look inclined to share.' }] },
  ],
};

/** Once the winter has broken, the reavers under the tree keep nobody from it, unless they are set upon. */
const ROPES = ['chop rope', 'take rope', 'attack rope', 'pull rope', 'open rope', 'chop tree', 'chop', 'chop wight', 'chop bones', 'take wight', 'take bones', 'pull wight', 'pull bones', 'chop person', 'relieve wight'];
const THAW: Cond = { flag: 'winter.broken' };
const LET: Cond[] = [THAW, { calm: true }];
const NOT_LET: Cond = { any: [{ not: THAW }, { calm: false }] };
const CUT: Cond = { flag: 'tree.cut' };
/** The reavers' fire has gone out: they are gone, and a night has gone by, or the winter. */
const LONG: Cond = { any: [THAW, { flag: 'tree.walked' }] };
const OUT: Cond = { not: { any: [{ quiet: false }, { not: LONG }] } };
const OPEN = ['open chest', 'take chest', 'look chest', 'take work', 'take work *', 'take torc'];
const PUT_BACK = ['use work', 'use work *', 'drop work', 'give work', 'give work *', 'use torc', 'use torc *', 'drop torc', 'give torc', 'give torc *'];
const HOARD: Effect[] = [{ set: 'tree.looted' }, { gold: 70 }, { give: 'torc' }, { give: 'potion', n: 2 }, { sound: 'take' }, { score: 5, id: 'tree.looted' }];
/** Its owners are standing there, and mean no harm. */
const WATCHED: Cond[] = [{ quiet: false }, ...LET];

const UP_THERE = '"My mother\'s up there," says the big man in the fur cloak. "And Ketil\'s boy, and Orm, and the rest. Out here the ground won\'t take a spade, and if you leave them lying they get up and walk off north, and you never see them again." He has not taken his eyes off you. "Up there they stay where we can see them. Go round."';

export const hangtree: RoomDef = {
  id: 'hangtree',
  mark: 'oak',
  music: 'wild',
  name: 'The Hanging Tree',
  look: 'A dead oak the size of a hall stands alone on a rise, and from its boughs hang ropes: a dozen, more, each ending in a loop. Some of the loops are not empty. Reavers have pitched their tents under it, as close to it as they can get.',
  lookWhen: [
    { if: [{ flag: 'tree.buried' }], look: 'A dead oak the size of a hall stands alone on a rise, with cut ropes hanging from its boughs. Under it is a row of graves, with stones heaped on them, one to a name.' },
    { if: [THAW, { flag: 'tree.walked' }], look: 'A dead oak the size of a hall stands alone on a rise, with cut ropes hanging from its boughs, dripping. The ground under the names is soft and flat, and there is nobody lying on it. They went north.' },
    { if: [{ flag: 'winter.broken' }, { flag: 'tree.cut' }], look: 'A dead oak the size of a hall stands alone on a rise, with cut ropes hanging from its boughs, dripping. The dead you laid straight beneath it have sunk into the soft snow as if into a bed.' },
    { if: [THAW, { quiet: false }], look: 'A dead oak the size of a hall stands alone on a rise, and from its boughs hang ropes: a dozen, more, each ending in a loop. Some of the loops are not empty, but nothing in them is pulling to the north any more. Reavers have their tents under it.' },
    { if: [THAW], look: 'A dead oak the size of a hall stands alone on a rise, with ropes hanging from its boughs, and not all of them empty. The tents beneath it are empty, and the fire is out. The wind turns whatever is up there, a little, any way it likes.' },
    { if: [{ quiet: true }, { flag: 'tree.walked' }], look: 'A dead oak the size of a hall stands alone on a rise, with cut ropes hanging from its boughs. Under each name the snow is pressed flat in the shape of somebody lying straight, where you laid them; and from every one of those shapes a line of footprints goes away north. The tents are empty, and the fire is out.' },
    { if: [{ quiet: true }, { flag: 'tree.cut' }], look: 'A dead oak the size of a hall stands alone on a rise, with cut ropes hanging from its boughs. Under it, laid straight in the snow, are the dead you took down. The tents are empty, and the fire is going out.' },
    { if: [{ quiet: true }], look: 'A dead oak the size of a hall stands alone on a rise, with ropes hanging from its boughs, and not all of them empty. The tents beneath it are empty now, and the fire is going out. Nothing up there turns; there is not the wind for it.' },
  ],
  scene: {
    kind: 'outdoor', horizon: 62, walkTop: 96,
    layers: [...far(62, 521), { t: 'path', w: 10, pts: [[160, 172], [150, 148], [130, 134]] }, { t: 'tufts', count: 10, seed: 524 }],
    props: [
      { t: 'tent', x: 70, y: 122, w: 46 },
      { t: 'tent', x: 262, y: 120, w: 42 },
      { t: 'boulder', x: 230, y: 158, r: 8, seed: 525 },
      { t: 'barrel', x: 40, y: 150 },
      { t: 'pine', x: 12, y: 186, h: 92, seed: 526 },
      { t: 'pine', x: 308, y: 186, h: 96, seed: 527 },
    ],
    when: [
      // Their fire, for as long as there is anybody to keep it.
      { if: [OUT], props: [{ t: 'campfire', x: 110, y: 152, v: 'ash' }] },
      { if: [{ not: OUT }], props: [{ t: 'campfire', x: 110, y: 152 }] },
      { if: [{ not: { flag: 'tree.cut' } }], props: [{ t: 'greatoak', x: 174, y: 120, h: 110, w: 190, seed: 14, v: 'ropes' }] },
      // The dead you cut down, laid straight side by side.
      {
        if: [{ flag: 'tree.cut' }, { not: { flag: 'tree.walked' } }, { not: { flag: 'tree.buried' } }],
        props: [{ t: 'greatoak', x: 174, y: 120, h: 110, w: 190, seed: 14, v: 'cut' }, ...[0, 1, 2, 3].map((k) => ({ t: 'folk', x: 204 + (k % 2) * 3, y: 127 + k * 12, v: 'dead-right', seed: [0, 2, 7, 5][k] }))],
      },
      { if: [{ flag: 'tree.walked' }], props: [{ t: 'greatoak', x: 174, y: 120, h: 110, w: 190, seed: 14, v: 'cut' }] },
      // And buried, once the ground would take them.
      {
        if: [{ flag: 'tree.buried' }],
        props: [{ t: 'greatoak', x: 174, y: 120, h: 110, w: 190, seed: 14, v: 'cut' }, ...[0, 1, 2, 3].map((k) => ({ t: 'cairn', x: [118, 232, 212, 268][k], y: [132, 130, 150, 144][k], v: 'grave', seed: 531 + k }))],
      },
    ],
  },
  // They keep to the tree: whoever goes round it is let go round, and whoever comes up to it has
  // them to get past.
  spawns: [
    // Somebody walking in up the road from the south stands outside the ground they keep.
    { id: 'treechief', kind: 'treechief', x: 148, y: 130, level: 1, post: 50 },
    { id: 'treebandit', kind: 'treebandit', x: 204, y: 140, level: 1, post: 56 },
    { id: 'treearcher', kind: 'treearcher', x: 112, y: 134, level: 1, post: 56 },
  ],
  things: [
    { id: 'oak', nouns: ['tree', 'rope', 'name', 'inscription'], x: 174, y: 126, reach: 60, knot: ['cut the ropes', 'bury the dead'], clue: 'look', try: ['cut the ropes'], tryWhen: [{ if: [CUT, THAW, { not: { flag: 'tree.walked' } }, { not: { flag: 'tree.buried' } }], try: ['bury the dead'] }, { if: [CUT], try: [] }, { if: [{ quiet: false }, { not: THAW }], try: [] }], look: 'An oak, long dead and hard as iron. The ropes are newer. Some are very new. Over each one, somebody has cut a name into the bark, as deep as a knife will go: ASLAUG. ORM. HILD. KETIL\'S BOY. MOTHER. You do not look closely at what is in the loops; only closely enough to see that every one of them hangs facing the same way: north.',
      lookWhen: [{ if: [THAW, { not: CUT }], look: 'An oak, long dead and hard as iron. The ropes are newer. Over each one, somebody has cut a name into the bark, as deep as a knife will go: ASLAUG. ORM. HILD. KETIL\'S BOY. MOTHER. What is in the loops hangs straight down, like any weight on a rope.' }, { if: [{ flag: 'tree.cut' }], look: 'An oak, dead these hundred years and hard as iron, with a dozen cut ropes hanging from it, and a name cut into the bark over each. ASLAUG. ORM. HILD. KETIL\'S BOY. MOTHER. It is only a tree again.' }],
    },
    {
      id: 'laid', nouns: ['wight', 'bones', 'tracks'], x: 204, y: 144, reach: 60, hidden: true, look: 'The dead you cut down, laid straight in the snow, side by side, with their hands put together. All of them had been hanging with their faces to the north.',
      lookWhen: [
        { if: [{ flag: 'tree.buried' }], look: 'A row of graves under the tree, each below its name, with stones heaped on it.' },
        { if: [{ flag: 'tree.walked' }, THAW], look: 'There is nobody lying under the tree. You laid them here with their hands put together, and they got up and went north, and the thaw has had their tracks.' },
        { if: [{ flag: 'tree.walked' }], look: 'Only the shapes they left in the snow where you laid them, with their hands put together; and from each shape, the tracks of bare feet, going north.' },
        { if: [{ flag: 'winter.broken' }], look: 'The dead you laid straight have sunk into the soft snow as if into a bed. They do not look as if they mean to get up.' },
      ],
    },
    { id: 'tents', nouns: ['tent', 'hearth', 'ash', 'barrel'], x: 70, y: 126, reach: 400, look: 'Reavers\' tents, and a fire, and a barrel of something. They live here, under that. You wonder what it does to a man.', lookWhen: [
      { if: [OUT], look: 'Reavers\' tents, with nobody in them, and what their fire left, and a barrel of something. They lived here, under that.' },
      { if: [{ quiet: true }], look: 'Reavers\' tents, with nobody in them, and a fire going out, and a barrel of something. They lived here, under that.' },
    ] },
    { id: 'roots', nouns: ['ground', 'snow'], x: 174, y: 130, reach: 400, look: 'The snow is trodden hard all round the tree. Between two of the great roots it has been trodden, and then smoothed over again, by somebody who did not want it noticed.' },
    { id: 'hoard', nouns: ['chest'], x: 204, y: 134, reach: 28, icon: 'chest', hidden: true, try: ['open chest'], tryWhen: [{ if: [{ any: [{ flag: 'tree.looted' }, { flag: 'tree.returned' }] }], try: [] }], look: 'A chest, dug in between the roots and covered over. The reavers\' own share, kept from each other.' },
    { id: 'sky', nouns: ['sky', 'mountain', 'raven'], x: 160, y: 100, reach: 400, look: 'Crows, a great many, going round and round the top of the tree. They have learned that it bears fruit.', lookWhen: [{ if: [CUT], look: 'Crows, a great many, going round and round the top of the tree. There is nothing in it for them now.' }] },
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.hangtree' } }], do: [{ set: 'seen.hangtree' }, { score: 5, id: 'seen.hangtree' }] },
    { on: ['climb tree', 'climb rope', 'jump tree'], do: [{ die: 'You go up the nearest rope hand over hand, to prove that it can be done. It can. It is when you reach for a second rope to come down by that you learn what the loops are for, and how well they were tied.' }] },
    { on: ROPES, if: [{ quiet: false }, NOT_LET], do: [{ say: 'Its owners are standing between you and it, and they have noticed where you are looking.' }] },
    // The one whose son would not bring her here.
    { on: ['ask reaver ragna', 'ask bandit ragna'], if: [{ quiet: false }, ...RAGNA_HOME], do: [{ say: '"The old man\'s mother. He took her south, sooner than bring her here, and you let him in." The big man looks up into the boughs. "I called him a fool for it. Tell him I\'ve stopped. He\'ll be sitting by her."' }, { set: 'stopped.heard' }, { set: 'goal.reaver', to: 'barrow' }] },
    // Spoken to, the first time, or asked, the reavers say whose the dead are, and why they are up there.
    {
      on: ['talk reaver', 'talk bandit'], if: [{ quiet: false }, { not: THAW }, { not: { flag: 'tree.heard' } }],
      do: [{ set: 'tree.heard' }, { say: UP_THERE }],
    },
    {
      on: ['ask reaver *', 'ask bandit *', 'talk reaver tree', 'talk reaver wight'], if: [{ quiet: false }, ...LET, { not: CUT }],
      do: [{ say: '"My mother\'s up there," says the big man in the fur cloak. "And Ketil\'s boy, and Orm, and the rest. They pulled at those ropes night and day, to get north. Then one night they stopped." He looks up at them. "We put them there to keep them. Not one of us wants to be the first with a knife."' }],
    },
    {
      on: ['ask reaver *', 'ask bandit *', 'ask reaver', 'ask bandit', 'talk reaver tree', 'talk reaver wight'], if: [{ quiet: false }, { not: THAW }],
      do: [{ set: 'tree.heard' }, { say: UP_THERE }],
    },
    { on: ['read name', 'read inscription', 'read tree'], do: [{ say: 'ASLAUG. ORM. HILD. KETIL\'S BOY. MOTHER. And more, further up, cut by somebody who had to climb to do it.' }] },
    { enter: true, if: [{ flag: 'tree.cut' }], do: [{ show: 'laid' }] },
    { on: ['look bones', 'look wight'], if: [{ not: { flag: 'tree.cut' } }, THAW], do: [{ say: 'You do not look closely; only closely enough to see that they hang as anything hangs, and have stopped facing north.' }] },
    { on: ['look bones', 'look wight'], if: [{ not: { flag: 'tree.cut' } }], do: [{ say: 'You do not look closely; only closely enough to see that every one of them hangs facing the same way.' }] },
    { on: ROPES, if: [{ flag: 'tree.cut' }], do: [{ say: 'There is nothing left up there but rope.' }] },
    // Cut down while the dead still walk, they walk: by the time anybody comes back, they have gone north.
    { enter: true, if: [{ flag: 'tree.cold' }, { not: { flag: 'tree.walked' } }], do: [{ set: 'tree.walked' }] },
    { on: ROPES, if: [{ near: 'oak', d: 60 }, { not: { flag: 'winter.broken' } }], do: [{ set: 'tree.cut' }, { set: 'tree.cold' }, { show: 'laid' }, { score: 2, id: 'tree.ropes' }, { say: 'You cut the dead down, every one you can reach, and lay them straight in the snow under their names. It takes a long time. Nobody will thank you for it.\n\nAll of them had been hanging with their faces turned north, as if a wind had turned them; though there is no wind.' }] },
    {
      on: ROPES, if: [{ near: 'oak', d: 60 }, { quiet: false }],
      do: [{ set: 'tree.cut' }, { show: 'laid' }, { score: 2, id: 'tree.ropes' }, { say: '"Go on, then," says the big man in the fur cloak.\n\nYou cut, and they take the weight of each one as it comes, and lay it straight under its name. It takes a long time. When it comes to MOTHER, he puts the others aside, and carries her down by himself.' }],
    },
    { on: ROPES, if: [{ near: 'oak', d: 60 }], do: [{ set: 'tree.cut' }, { show: 'laid' }, { score: 2, id: 'tree.ropes' }, { say: 'You cut the dead down, every one you can reach, and lay them straight in the snow under their names. It takes a long time. Nobody is here to thank you for it.' }] },
    { on: ROPES, do: [{ say: 'You are not close enough.' }] },
    // Now that the ground will take them.
    { on: ['bury', 'bury *', 'dig wight', 'dig bones'], if: [{ flag: 'tree.buried' }], do: [{ say: 'It is done. There is a grave under every name.' }] },
    { on: ['bury', 'bury *'], if: [{ flag: 'tree.walked' }], do: [{ say: 'There is nobody here to bury. You laid them straight, and they got up and went north.' }] },
    { on: ['bury', 'bury *'], if: [{ not: THAW }], do: [{ say: 'The ground is as hard as the tree. No spade would go into it, as long as the winter holds.' }] },
    { on: ['bury', 'bury *'], if: [{ quiet: false }, NOT_LET], do: [{ say: 'Not with their owners coming at you.' }] },
    { on: ['bury', 'bury *'], if: [{ not: CUT }], do: [{ say: 'They would have to come down out of the tree first.' }] },
    {
      on: ['bury', 'bury *', 'dig wight', 'dig bones'], if: [{ quiet: false }],
      do: [{ set: 'tree.buried' }, { set: 'tree.dug' }, { sound: 'quest' }, { say: 'The ground takes a spade now. The reavers have two between them, and you dig, turn and turn about, until there is a grave under every name, and then you all carry stones.\n\n"That\'s her seen to," says the big man in the fur cloak, when it is done. He stays where he is, and the others go and see to the fire.' }],
    },
    { on: ['bury', 'bury *', 'dig wight', 'dig bones'], do: [{ set: 'tree.buried' }, { set: 'tree.dug' }, { sound: 'quest' }, { say: 'There is a spade by the tents, and the ground takes it now. You dig a grave under every name, and carry stones to heap on it. It takes a long time.' }] },
    { on: 'orun', if: [{ not: { flag: 'tree.cache' } }], do: [{ set: 'tree.cache' }, { show: 'hoard' }, { score: 4, id: 'tree.cache' }, { say: 'ORUN. The trodden place between the roots shows for what it is: a lid, with a hand\'s depth of snow over it.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The bark goes clear, and the names stand in the wood behind it, every one. The lowest were cut first. Whoever cut the rest had to climb.' }] },
    { on: ['dig', 'dig ground', 'dig snow', 'look ground'], if: [{ not: { flag: 'tree.cache' } }], do: [{ say: 'You scrape at the hard snow between the roots with your hands. Something is there, you are sure of it; but you cannot find the edge of it. It wants uncovering by better means than fingers.' }] },
    // Taken in front of the people it belongs to: they see it done, and it can be put back.
    { on: PUT_BACK, if: [...WATCHED, { flag: 'tree.looted' }, { has: 'torc' }, { gold: 70 }], do: [{ gold: -70 }, { lose: 'torc' }, { set: 'tree.looted', to: false }, { set: 'tree.returned' }, { sound: 'take' }, { say: 'You put it back, the leather bag and the torc, and lay the lid over it. The big man in the fur cloak has watched your hands the whole time. "Hm," he says.' }] },
    { on: PUT_BACK, if: [...WATCHED, { flag: 'tree.looted' }], do: [{ say: 'You have not got all of it to put back.' }] },
    { on: OPEN, if: [{ flag: 'tree.returned' }], do: [{ say: 'It is all there, where you put it back. You leave it.' }] },
    { on: OPEN, if: [{ flag: 'tree.looted' }, THAW], do: [{ say: 'Empty. You emptied it.' }] },
    { on: OPEN, if: [{ flag: 'tree.looted' }], do: [{ say: 'Empty. The reavers robbed the valley; you have robbed the reavers. The crows think this is very funny.' }] },
    { on: OPEN, if: [{ flag: 'tree.cache' }, { near: 'hoard' }, ...WATCHED, { not: { flag: 'tree.asked' } }], do: [{ set: 'tree.asked' }, { say: 'There is silver in it, seventy or so in a wet leather bag, and two red draughts, and an iron torc. Two steps away, the reavers have stopped talking. You have not taken anything yet.' }] },
    { on: OPEN, if: [{ flag: 'tree.cache' }, { near: 'hoard' }, ...WATCHED], do: [...HOARD, { say: 'You take the silver, and the draughts, and the torc, with their owners looking on. Nobody lifts a hand. The big man in the fur cloak turns his back, and goes and stands by the fire.' }] },
    { on: OPEN, if: [{ flag: 'tree.cache' }, { near: 'hoard' }], do: [...HOARD, { say: 'Seventy silver in a wet leather bag, two red draughts, and an iron torc with somebody else\'s hair still caught in the twist. You take all of it. You wash the torc in snow first.' }] },
  ],
};

// What LOOK says of the dead who come up to the Table by night.
const rapt: [string, string] = [
  'One of the dead stands at the edge of the rune\'s light with its face to it, and has not turned for you.',
  '%s stand at the edge of the rune\'s light with their faces to it, and have not turned for you.',
];

export const dolmen: RoomDef = {
  id: 'dolmen',
  // The rune shows after dark, until it has been read.
  waits: [{ for: 'night', if: [{ not: { knows: 'word:sol' } }] }],
  mark: 'table',
  music: 'wild',
  name: "The Giant's Table",
  look: "Two stones the height of a house, and a third laid across them like a lintel, stand alone on a bare rise. Whoever raised them was either very many or very large. There is no snow under the capstone at all.",
  lookWhen: [{ if: [{ night: true }], look: "Two stones the height of a house and a third laid across them, black against the stars. Under the capstone, where by day there was only bare rock, a rune has lit: dull red, like a coal seen through a hand." }],
  scene: {
    kind: 'outdoor', horizon: 70, walkTop: 100,
    layers: [...far(70, 541), { t: 'tufts', count: 8, seed: 544 }],
    props: [
      { t: 'boulder', x: 60, y: 150, r: 9, seed: 545 },
      { t: 'boulder', x: 262, y: 156, r: 7, seed: 546 },
      { t: 'stone', x: 40, y: 122, h: 30, v: 'c', seed: 547 },
      { t: 'stone', x: 286, y: 126, h: 34, v: 'a', seed: 548 },
      { t: 'pine', x: 308, y: 186, h: 88, seed: 549 },
    ],
    when: [
      // The rune shows after dark, and for good once it has been read.
      { if: [{ not: { knows: 'word:sol' } }, { night: false }], props: [{ t: 'dolmen', x: 160, y: 124, w: 116, h: 92, seed: 6 }] },
      { if: [{ any: [{ knows: 'word:sol' }, { night: true }] }], props: [{ t: 'dolmen', x: 160, y: 124, w: 116, h: 92, seed: 6, v: 'lit' }] },
    ],
  },
  spawns: [
    { id: 'tablewarden1', kind: 'rimewalker', x: 100, y: 160, level: 2, when: 'night', respawn: 4000, about: rapt },
    { id: 'tablewarden2', kind: 'wight', x: 222, y: 162, level: 2, when: 'night', respawn: 4000, about: rapt },
  ],
  // While the sun's name burns under the capstone, the dead come up the rise to the edge of its
  // light, and no nearer.
  ward: {
    x: 160, y: 130, r: 64, if: [{ any: [{ night: true }, { knows: 'word:sol' }] }],
    edge: 'The dead have come up the rise as far as the edge of the rune\'s light, and there they stop, with their faces to it, the way people stop at a door they have not been asked in at. Not one of them turns round.',
  },
  things: [
    { id: 'table', nouns: ['table', 'dolmen', 'menhir', 'boulder'], x: 160, y: 128, reach: 400, look: 'The capstone alone must weigh as much as the Elder\'s hall, and it lies up there as level as a board.', lookWhen: [{ if: [{ night: true }], look: 'The capstone alone must weigh as much as the Elder\'s hall. Under it, on the smooth face, a rune has lit: dull red, like a coal seen through a hand. Up close it might be read.' }] },
    {
      id: 'rune', nouns: ['rune', 'inscription', 'light'], x: 160, y: 130, reach: 36, try: ['read rune'], tryWhen: [{ if: [{ knows: 'word:sol' }], try: [] }],
      look: 'Under the capstone the rock has been cut back to make a smooth face, as if for a rune; but there is no rune on it. Lower down, scratched small and much later, in letters you can read: IT SHOWS ITSELF WHEN THE SUN IS GONE.',
      lookWhen: [{ if: [{ night: true }], look: 'A rune, alight on the smooth face under the capstone, like a coal seen through a hand. It was not there by day. Below it, the later scratching: IT SHOWS ITSELF WHEN THE SUN IS GONE.' }],
    },
    { id: 'stones', nouns: ['tree'], x: 40, y: 124, reach: 400, look: 'Nothing grows up here taller than moss. The two small stones on either side of the rise are the nearest thing to trees: markers, perhaps, to say that you have come far enough.' },
    // Where Runa has always got hers.
    { id: 'grow.moss', nouns: moss.nouns, x: 106, y: 119, reach: 34, icon: moss.icon, take: 'moss', takeSay: moss.took, look: 'Red moss, on the back of the western upright, where the sun never gets to it. Somebody has been peeling it for years, a strip at a time, and leaving the next strip to grow.', regrow: brew.regrow },
    { id: 'snow', nouns: ['snow', 'ground'], x: 160, y: 150, reach: 400, look: 'Wind-packed, except beneath the capstone, where the ground is bare and dry and oddly warm.' },
    { id: 'sky', nouns: ['sky', 'mountain'], x: 160, y: 100, reach: 400, look: 'From this rise you can see a very long way in every direction, and in every direction there is more of it.' },
  ],
  rules: [
    { enter: true, if: [{ not: { flag: 'seen.dolmen' } }], do: [{ set: 'seen.dolmen' }, { score: 5, id: 'seen.dolmen' }] },
    { on: ['read rune', 'pet rune', 'read inscription', 'pet inscription'], if: [{ knows: 'word:sol' }], do: [{ say: 'The rune burns on, whether the sun is up or not, now that it has been read. It has given you what it had.' }] },
    { on: ['read rune', 'pet rune', 'read inscription', 'pet inscription'], if: [{ not: { near: 'rune' } }], do: [{ say: 'You are not close enough.' }] },
    { on: ['read rune', 'pet rune', 'read inscription', 'pet inscription'], if: [{ night: false }], do: [{ say: 'You run your hand over the smooth face under the capstone. Bare rock. If there was ever a rune here, it is not here now. The scratching underneath says: IT SHOWS ITSELF WHEN THE SUN IS GONE.' }] },
    {
      on: ['read rune', 'pet rune', 'read inscription', 'pet inscription'],
      do: [
        { teach: 'word:sol' }, { run: 'study', arg: 40 }, { sound: 'word' }, { score: 10, id: 'word.sol' },
        { say: 'You lie on your back on the frozen ground and put your palm flat against it, and it is warm. It is the first warm stone you have touched since you came north.\n\nThe word is SOL, and it tastes like summer, which you do not remember ever having had.' },
        { quest: 'north', stage: 3 }, { set: 'goal.dolmen', to: false }, { set: 'goal.gate', to: 'northgate' }, { note: 'The gate in the north is marked on your map.' },
        { note: 'Tip: SOL is on the buttons now. It can be typed, too.' },
      ],
    },
    { on: ['climb table', 'climb menhir', 'climb boulder', 'climb'], do: [{ die: 'You get up one of the uprights by fingertips and bad judgement, and stand on the capstone, lord of all you survey. It is the wind that takes you off it. It is a very long way down, onto very old rock.' }] },
    { on: ['sit', 'sit table', 'sleep', 'wait'], if: [{ quiet: false }], do: [{ say: 'Not with that about.' }] },
    {
      on: ['sit', 'sit table', 'sleep', 'wait', 'wait|sit|watch|camp|sleep nightfall'], if: [{ night: false }, { not: { knows: 'word:sol' } }],
      do: [{ set: 'hero.pose', to: 'sit' }, { run: 'pass', arg: 'dusk' }, { say: 'You sit out of the wind, on rock worn smooth by everybody who has waited here before you. The sun goes down. The cold comes up out of the ground.\n\nOn the bare face under the capstone, something has begun to glow.' }],
    },
    { on: ['sit', 'sit table', 'sleep', 'wait'], do: [{ set: 'hero.pose', to: 'sit' }, { say: 'You sit a while under the capstone, out of the wind. It is a good place to wait for something. People have plainly waited here before: the rock is worn where they sat.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The bare rock under the capstone gives up everybody who ever waited on it, side by side, in the places they have worn: all of them with their backs to the one stone and their faces up.' }] },
    { on: ['push table', 'push menhir', 'pull table'], do: [{ say: 'You lean on it. It has stood through everything the sky could think of for longer than there have been people to lean on it.' }] },
  ],
};

