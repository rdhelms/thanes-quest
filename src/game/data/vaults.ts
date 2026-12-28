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
//
// This file is what can be met with above ground. The rooms themselves are in below.ts, which is
// fetched by itself (see src/game/under.ts).

import { once } from '../../engine/glimpse';
import type { Cond, Rule, VaultDef, VaultPiece } from '../../engine/types';

const flag = (f: string): Cond => ({ flag: f });
const not = (c: Cond): Cond => ({ not: c });
const near = (id: string, d?: number): Cond => (d ? { near: id, d } : { near: id });
const has = (id: string): Cond => ({ has: id });
/** Something big enough to break in with, rather than cut; and how that is said of a thing. */
const HEAVY: Cond = { any: [has('clawhammer'), has('anvilfist'), has('timbermaul')] };
const SWUNG = (...nouns: string[]): string[] => nouns.flatMap((n) => [`attack ${n}`, `chop ${n}`, `use hammer ${n}`]);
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
    knot: ['dig into the mound'],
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
    {
      on: ['push door', 'pull door', 'open door', 'open barrow', 'push barrow', 'use pickaxe door', 'use pickaxe barrow'], if: [found, not(opened), near('barrow', 80), has('pickaxe')],
      do: [
        { run: 'pass', arg: 200 }, { set: '{here}.open' },
        { say: 'You get the point of the pick in behind the slab, and lean on the haft. It walks along its groove a finger\'s width at a time, complaining, until there is a gap at the end of it that somebody can get through.' },
      ],
    },
    { on: ['push door', 'pull door', 'open door', 'open barrow', 'push barrow'], if: [found, not(opened), near('barrow', 80)], do: [{ say: 'It does not move for pushing. A lever would shift it, in time: a stout pole, and something to cut one with. Or a word that pushes.' }] },
    { on: SWUNG('door', 'barrow'), if: [found, not(opened), near('barrow', 80), HEAVY, BUSY], do: [{ say: 'Not with that about.' }] },
    { on: SWUNG('door', 'barrow'), if: [found, not(opened), near('barrow', 80), HEAVY], do: [{ run: 'pass', arg: 100 }, { set: '{here}.open' }, { sound: 'fall' }, { say: 'It is a good slab, and it has stood there a very long time, and it takes nine blows. At the ninth a corner of it comes away as big as a cartwheel, and leaves a gap that somebody can get through.' }] },
    { on: ['attack door', 'chop door', 'attack barrow'], if: [found, not(opened)], do: [{ say: 'Stone. Anything you hit it with would lose.' }] },
    { on: ['enter barrow', 'enter door', 'climb barrow'], if: [found, not(opened)], do: [{ say: 'The slab fills the door from side to side. It has to be shifted first.' }] },
    { on: ['enter barrow', 'enter door', 'climb barrow', 'open barrow', 'open door', 'push barrow', 'push door'], if: [not(opened)], do: [{ say: 'There is no way into it that you can see, for the snow. If there is a door it is under that, at the high end, to the south. It wants digging for.' }] },
    { on: 'orun', if: [found, not(opened)], do: [{ say: 'ORUN. The slab goes clear as ice. Behind it a passage of stones set on end goes down into the ground, and nothing moves in it.' }] },
    { on: 'orun', if: [opened], do: [{ say: 'ORUN. The mound goes clear as water, and under it, laid out one beyond another like the rooms of a house, are its chambers, going down: {rooms} of them.' }] },
  ],
};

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
  steps: [
    { pieces: ['passage'] },
    { pieces: ['laid', 'laid2'] },
    { chance: 0.6, pieces: ['floor'] },
    { chance: 0.4, pieces: ['older', 'older2'] },
    { pieces: ['keeper', 'keeper2'] },
  ],
  between: [{ pieces: ['risen', 'risen2'] }, { pieces: ['seat'] }],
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
    knot: ['chop the boards', 'burn the boards'], clue: 'look',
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

const mine: VaultDef = {
  id: 'mine', biomes: ['crags'], odds: 0.13, mark: 'crag',
  first: ['Old', 'Deep', 'Warm', 'Silver', 'Shut', 'Long', 'Low'],
  second: ['Working', 'Delving', 'Adit', 'Diggings', 'Mine'],
  purse: 46,
  way: mineWay,
  steps: [
    { pieces: ['adit'] },
    { chance: 0.55, pieces: ['water'] },
    { pieces: ['living'] },
    { chance: 0.5, pieces: ['damp'] },
    { chance: 0.5, pieces: ['fall'] },
    { pieces: ['deep', 'deep2', 'deep3'] },
  ],
  between: [{ pieces: ['kennel', 'kennel2'], before: ['damp', 'fall', 'deep', 'deep2', 'deep3'] }, { pieces: ['dam'] }],
};

// =============================================================================================
// The cellar

const bared = flag('{here}.found');
const hatchOpen = flag('{here}.open');
/** In the summer there is no snow to hide it under, and no ice to hold it shut. */
const dry: Cond = { thaw: 3 };
const cellarWay: VaultDef['way'] = {
  at: 'spot', r: 30, door: [-8, -5, 8, -2], open: [hatchOpen],
  seen: 'Among the footings of a fallen house, the snow lies flatter and squarer in one place than anywhere else.',
  seenWhen: [
    { if: [hatchOpen], seen: 'Among the footings of a fallen house a hatch lies thrown back on the snow, and steps go down into the dark.' },
    { if: [dry], seen: 'Among the footings of a fallen house is a hatch of boards with an iron ring.' },
    { if: [bared], seen: 'Among the footings of a fallen house is a hatch of boards with an iron ring, frozen shut.' },
  ],
  when: [
    { if: [not(bared), not(dry)], prop: { t: 'hatch', v: 'snow' } },
    { if: [{ any: [bared, dry] }, not(hatchOpen)], prop: { t: 'hatch', v: 'bare' } },
    { if: [hatchOpen], prop: { t: 'hatch', v: 'open' } },
  ],
  thing: {
    nouns: ['hatch'], reach: 40,
    look: 'A square of snow among the footings of a house, flatter than the snow round it, the way snow lies on boards.',
    lookWhen: [
      { if: [hatchOpen], look: 'A hatch, thrown back, and stone steps going down under where the house stood, into the dark.' },
      { if: [dry], look: 'A hatch of boards in the floor of the fallen house, with an iron ring in it, and grass in every crack.' },
      { if: [bared], look: 'A hatch of boards in the floor of the fallen house, with an iron ring in it, and ice in every crack. It is frozen into its frame.' },
    ],
    knot: ['dig into the snow', 'melt the hatch with the torch', 'chop the hatch', 'light a fire'],
    try: ['dig into the snow'],
    tryWhen: [
      { if: [hatchOpen], try: ['go through the hatch'] },
      { if: [dry], try: ['open the hatch'] },
      { if: [bared, has('torch')], try: ['melt the hatch with the torch', 'chop the hatch'] },
      { if: [bared, has('flint')], try: ['light a fire', 'chop the hatch'] },
      { if: [bared], try: ['open the hatch', 'chop the hatch'] },
    ],
  },
  rules: [
    { on: ['open hatch', 'pull hatch', 'take hatch', 'enter hatch', 'dig hatch', 'dig', 'chop hatch', 'attack hatch'], if: [dry, not(hatchOpen), near('cellar', 60)], do: [{ set: '{here}.found' }, { set: '{here}.open' }, { sound: 'take' }, { say: 'You pull the grass out of the cracks, take the ring in both hands, and lean back. The hatch comes up with a groan, and steps go down into the dark.' }] },
    { on: SWUNG('hatch', 'tarn'), if: [not(dry), not(hatchOpen), near('cellar', 60), HEAVY, BUSY], do: [{ say: 'Not with that about.' }] },
    { on: SWUNG('hatch', 'tarn'), if: [not(dry), not(hatchOpen), near('cellar', 60), HEAVY], do: [{ set: '{here}.found' }, { set: '{here}.open' }, { sound: 'break.ice' }, { say: 'You swing it up, and bring it down on the ring, once. The ice goes out of every crack at the same moment, and the hatch jumps in its frame like a lid on a pot. You take the ring and lean back. Steps go down into the dark.' }] },
    {
      on: ['dig hatch', 'dig snow', 'dig', 'dig ground', 'attack hatch', 'knock hatch', 'knock ground', 'knock', 'jump', 'jump hatch', 'take snow', 'open hatch', 'pull hatch', 'take hatch', 'enter hatch'], if: [not(bared), not(dry), near('cellar', 60)],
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
  steps: [
    { pieces: ['store'] },
    { chance: 0.5, pieces: ['house'] },
    { chance: 0.5, pieces: ['spill'] },
    { pieces: ['door'] },
    { pieces: ['kept'] },
  ],
  between: [{ pieces: ['breach', 'breach2'], before: ['door'] }, { pieces: ['larder'], before: ['door'] }],
};

// =============================================================================================
// Under the towers

/**
 * Below the vault that every ruined tower stands on. It has no way in of its own: the stair goes on
 * down out of that. Whoever built a tower here meant to be able to sit in it all winter, and what is
 * under it follows from that: water first, high up, where the melt off the hill could be led into
 * it; then the watch's own quarters; and lowest of all what they were guarding, under the water, so
 * that it could be drowned before it was taken. So the water is let down through every floor, by one
 * board, from the top; and where the hill has since fallen in, the air comes through as well.
 */
const undercroft: VaultDef = {
  id: 'undercroft', biomes: [], odds: 0,
  first: ['The Undercroft'], second: [''],
  purse: 30,
  steps: [
    { pieces: ['cistern'] },
    { chance: 0.6, pieces: ['den'] },
    { with: 'den', pieces: ['gallery'] },
    { chance: 0.55, pieces: ['guard'] },
    { pieces: ['hall'] },
    { pieces: ['strong', 'strong2'] },
  ],
  between: [{ pieces: ['muster', 'muster2'], before: ['hall'] }, { pieces: ['captain'] }],
  outlet: {
    piece: 'den', x: 166, open: [{ any: [flag('{room}.out'), flag('winter.broken')] }], prop: { t: 'burrow' },
    look: 'A hole low down by the foot of the tower, big enough to crawl through, with the dark in it and a smell of bear.',
  },
};

/** Past the first wall whoever built the towers dug down into something that was there before them, and a different thing in each country (deepfar.ts). */
const far = (id: string, land: string, first: string, quiet: string, held: string, last: string): VaultDef => ({
  id, land, biomes: [], odds: 0, first: [NAMES[id]], second: [''], purse: 38,
  steps: [{ pieces: [first] }, { chance: 0.75, pieces: [quiet] }, { pieces: [last] }],
  between: [{ pieces: [held, `${held}2`] }],
});
const NAMES: Record<string, string> = { rootway: 'The Rootway', drowned: 'The Drowned Hall', windstair: 'The Wind Stair', oldforge: 'The Old Forge' };

export const vaults: VaultDef[] = [
  mine, cellar, barrow, undercroft,
  far('rootway', 'tall', 'curtain', 'caps', 'runs', 'brood'),
  far('drowned', 'broken', 'thin', 'mill', 'shoal', 'deepwater'),
  far('windstair', 'bare', 'rib', 'ledge', 'loft', 'crown'),
  far('oldforge', 'black', 'channel', 'forge', 'casting', 'heart'),
];
