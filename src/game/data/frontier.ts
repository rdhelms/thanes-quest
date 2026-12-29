// The country beyond the map. These are the settings and the wording the engine's generator
// draws on; the screens themselves are made as the player walks into them.

import { countries, farNames, greats } from './countries';
import { since } from './days';
import { RAGNA_HOME, WAITING } from './ragna';
import { home } from './home';
import type { FrontierDef, SightDef } from '../../engine/types';
import { crossings } from './crossings';
import { finds, stores, wordSays } from './finds';
import { trails } from './trails';
import { once, parts } from '../../engine/glimpse';
import { vaults } from './vaults';

// Things written by hand that stand, once each, somewhere out in the generated country. Each has
// something to read, something to try, and something that only ORUN shows. All but the last are
// needed for nothing, and give no score: they are found, not earned. The last is where the Elder
// first sends a Thane to see to some reavers.
const near = (id: string) => ({ near: id });
const sights: SightDef[] = [
  {
    id: 'kettle', name: 'The Cold Camp', biomes: ['pines', 'deadwood', 'mere'], minDepth: 1,
    seen: 'Somebody camped here once: a ring of stones, long cold, with an iron kettle still hanging over it.',
    prop: { t: 'campfire', v: 'cold' },
    when: [{ if: [{ flag: 'sight.kettle' }], prop: { t: 'campfire', v: 'kettle' } }],
    thing: {
      nouns: ['hearth', 'ash', 'inn'], try: ['light fire'],
      look: 'A ring of blackened stones under a tripod of green sticks, and an iron kettle hanging from it with its lid frozen on. Whatever was in it is in it still.',
      lookWhen: [{ if: [{ flag: 'sight.kettle' }], look: 'The fire is burning down and the kettle is empty. You leave both as near as you can to how you found them, in case.' }],
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The snow gives up its footprints: one pair of boots, round and round the fire, and round again. Then one line of them goes straight off into the trees, long in the stride. None come back.' }] },
      { on: ['light hearth', 'light inn', 'use hearth', 'light', 'cast flame'], aim: { at: 'light the fire', use: '', quiet: true }, if: [{ flag: 'sight.kettle' }], do: [{ say: 'It is burning. Let it burn down by itself. Somebody may yet see the smoke.' }] },
      {
        on: ['light hearth', 'light inn', 'use hearth', 'light', 'cast flame'], aim: { at: 'light the fire', use: 'hearth' }, if: [near('kettle')],
        do: [{ set: 'sight.kettle' }, { heal: 20 }, { warm: 40 }, { sound: 'take' }, { say: 'The sticks catch at the first spark. You sit on your heels and wait, and after a while the kettle begins to tick, and then to sing. It is tea, black and stewed, and it tastes very old. You drink all of it, sitting where somebody sat to wait for it.' }],
      },
      { on: ['drink inn', 'open inn', 'drink'], if: [{ flag: 'sight.kettle' }], do: [{ say: 'Empty. You saw to that.' }] },
      { on: ['drink inn', 'open inn', 'drink'], do: [{ say: 'The lid is frozen on, and what is under it is a brown block of ice. It wants a fire.' }] },
      { on: ['take inn', 'take hearth'], do: [{ say: 'It belongs to whoever is coming back for it.' }] },
    ],
  },
  {
    id: 'fingerpost', name: 'The Fingerpost', biomes: ['open', 'pines'], minDepth: 1,
    seen: 'A signpost stands here, at a place where, to judge by the snow, no roads meet.',
    untrodden: true,
    prop: { t: 'signpost' },
    thing: { nouns: ['sign'], try: ['read sign'], look: 'An oak post with three arms, each cut to a point and carved deep. The names are worn, but they can still be read.' },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. Under the snow at the foot of the post lies a fourth arm, snapped off short. It says THE GATE. Under that, in the hand that carved all the rest: NO FURTHER.' }] },
      {
        on: ['read sign', 'pet sign'], if: [near('fingerpost'), { not: { flag: 'sight.fingerpost' } }],
        do: [{ set: 'sight.fingerpost' }, { run: 'study', arg: 12 }, { say: 'One arm says HOLLOWMERE, and points more or less the right way. One says THE FERRY, and points toward the sunrise. The third says ELDMARK, THREE DAYS. Under that somebody has cut, later and smaller: NOT ANY MORE.' }],
      },
      { on: ['read sign', 'pet sign'], if: [near('fingerpost')], do: [{ say: 'HOLLOWMERE. THE FERRY. ELDMARK, THREE DAYS; and under it, NOT ANY MORE.' }] },
      { on: ['read sign'], do: [{ say: 'You cannot make it out from here.' }] },
      { on: ['take sign', 'push sign', 'pull sign', 'attack sign'], do: [{ say: 'It is set deep, and it has pointed the same three ways for a long time. You leave it to its work.' }] },
    ],
  },
  {
    id: 'roadstone', name: 'The Road Stone', biomes: ['open', 'pines'], minDepth: 2, side: 'n',
    seen: 'A squared stone stands in the snow here, too regular to be a boulder.',
    prop: { t: 'stone', h: 22 },
    thing: { nouns: ['menhir'], try: ['read stone'], look: 'A waist-high stone, squared on four sides, with a single line cut down the face of it, like a road seen from a height. No number. No name.' },
    rules: [
      {
        on: 'orun', if: [{ flag: 'winter.broken' }],
        do: [{ say: "ORUN. The wet snow goes to glass, and under it is a road: flagged, straight as a rule, running north. And on it, many winters down, footprints: a woman's, long in the stride, and a child's beside them. Here the small ones are still keeping up. You know where they stop." }],
      },
      { on: 'orun', do: [{ say: "ORUN. The snow goes to glass, and under it is a road: flagged, straight as a rule, as wide as a cart, running north. And on it, many winters down, footprints: a woman's, long in the stride, and a child's beside them. Here the small ones are still keeping up, and still going straight." }] },
      {
        on: ['read menhir', 'pet menhir', 'read inscription'], if: [near('roadstone'), { not: { flag: 'sight.roadstone' } }],
        do: [{ set: 'sight.roadstone' }, { run: 'study', arg: 12 }, { say: 'You put your palm to the cut line. It is no rune, and it teaches you nothing. It only points along itself: south, toward the smoke of Hollowmere, and north, where nobody goes.' }],
      },
      { on: ['read menhir', 'pet menhir', 'read inscription'], if: [near('roadstone')], do: [{ say: 'A line, cut deep, pointing south and north. That is all it has to say.' }] },
      { on: ['read menhir', 'pet menhir', 'read inscription'], do: [{ say: 'You are not close enough.' }] },
    ],
  },
  {
    id: 'sledge', name: 'The Sledge', biomes: ['open', 'mere'], minDepth: 2,
    seen: 'A loaded sledge stands frozen into a drift, with nobody near it.',
    prop: { t: 'sledge' },
    thing: {
      nouns: ['sledge'], try: ['open sledge'], tryWhen: [{ if: [{ flag: 'sight.sledge' }], try: [] }],
      look: 'A sledge loaded for a long journey and then left: bedding, a churn, and a cradle lashed on top of all. The traces have been cut, not broken. Whatever pulled it was let go.',
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The drift clears like breath off glass. The runners come out of the east, from a long way off. From here three pairs of feet go on without the sledge, toward the valley: two large, and one small, very close between them. The tracks give out in the drifts.' }] },
      { on: ['look sledge', 'open sledge', 'take sledge', 'use sledge'], if: [{ flag: 'sight.sledge' }, near('sledge')], do: [{ say: 'You have been through it once. Once was enough.' }] },
      {
        on: ['look sledge', 'open sledge', 'take sledge', 'use sledge'], if: [near('sledge')],
        do: [{ set: 'sight.sledge' }, { gold: 8 }, { give: 'toyhorse' }, { sound: 'take' }, { say: 'You go through it, feeling like a thief. Blankets, frozen stiff. A churn with the butter still in it. In the cradle, under the quilt, a purse of eight silver, and a horse the length of your hand, carved from pine by somebody patient. One ear has been chewed. You take the silver. You take the horse, because it seems wrong to leave it out here by itself.' }],
      },
      { on: ['push sledge', 'pull sledge'], do: [{ say: 'It is frozen in to the runners. It is not going any further than this.' }] },
    ],
  },
  {
    id: 'watcher', name: 'The Watcher', biomes: ['open', 'crags'], minDepth: 3,
    seen: 'A man of snow stands alone here, facing the valley.',
    prop: { t: 'snowman', ramp: 'grey' },
    when: [{ if: [{ flag: 'watcher.hard' }], prop: { t: 'snowman', ramp: 'grey', v: 'ice' } }],
    thing: {
      nouns: ['snowman'], try: ['look snowman'],
      lookWhen: [{ if: [{ flag: 'watcher.hard' }], look: 'A man of snow, frozen as clear and hard as a bottle, with a strip of grey blanket at his neck. He is facing the valley. The weather can do what it likes.' }],
      look: 'A man of snow, built with care and built to last: packed hard, glazed with water, and mended more than once. He wears a strip of grey blanket at his neck, and he is facing the valley.',
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. At his feet, under the snow, five flat stones are laid in a row, each with a name scratched on it and none with a date. The ground under them is frozen hard, and has never been dug.' }] },
      { on: ['talk snowman', 'thank snowman'], do: [{ say: 'You say good day to him. It seems the least you can do. He goes on watching the valley.' }] },
      { on: ['attack snowman', 'push snowman', 'take snowman', 'pull snowman'], do: [{ say: 'You find you would as soon knock down a gravestone, without quite knowing why.' }] },
      { on: ['iska', 'cast frost'], aim: { at: 'freeze the man of snow', use: 'hold', nouns: ['snowman', 'snow'] }, if: [{ near: 'watcher', d: 120 }, { not: { flag: 'watcher.hard' } }], do: [{ set: 'watcher.hard' }, { say: 'The cold goes into him to the middle, and he creaks, and is clear and hard as a bottle. Whatever the weather does, he will be the last thing on this hill to go.' }] },
      { on: ['cast flame'], aim: { at: 'melt the man of snow', use: '', nouns: ['snowman'], quiet: true }, if: [{ near: 'watcher', d: 120 }], do: [{ say: 'You get as far as opening your mouth, and he goes on looking down at the valley, and you shut it again.' }] },
      { on: ['pet snowman', 'use snowman'], if: [near('watcher')], do: [{ say: 'There is a soft place at the shoulder where the last storm got at him. You pack it hard again, and wet it, and let it freeze. He will stand a while longer.' }] },
    ],
  },
  {
    id: 'fishhole', name: 'The Fishing Hole', biomes: ['mere'], minDepth: 1,
    seen: 'Somebody has cut a hole in the ice at the edge of the mere, and left a rod standing in it.',
    prop: { t: 'icehole' },
    thing: {
      nouns: ['hole'], try: ['pull rod'], tryWhen: [{ if: [{ flag: 'sight.fishhole' }], try: [] }],
      look: 'A hole the width of a bucket, cut through ice as thick as your arm is long, with a hazel rod wedged upright beside it and the line still down. It has skinned over. The rod bends a little, now and then, by itself.',
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The ice goes clear. The pike is there, a yard down, exactly as long as the boot, looking up at you. Behind it on the mud lies the other boot of the pair. A smaller pike is looking out of that one.' }] },
      { on: ['pull hole', 'take hole', 'use hole', 'fish', 'fish hole', 'pull'], if: [{ flag: 'sight.fishhole' }], do: [{ say: 'The line is down again and the hole is skinning over. The pike can have the rest of the winter.' }] },
      {
        on: ['pull hole', 'take hole', 'use hole', 'fish', 'fish hole', 'pull'], if: [near('fishhole')],
        do: [{ set: 'sight.fishhole' }, { gold: 4 }, { sound: 'take' }, { say: 'You break the skin of ice and haul. It comes up slowly, hand over hand, fighting like a wet blanket, and it is a boot. A good boot. There is a pike in it, which has plainly been living there, and which regards you with the outrage of a householder. You tip it back, and it takes the bait with it as it goes. In the toe of the boot, tied in a rag, are four silver. You feel you have been paid to go away.' }],
      },
      { on: ['swim', 'swim hole', 'enter hole', 'jump hole'], do: [{ say: 'It is the width of a bucket. You are not.' }] },
    ],
  },
  {
    id: 'stray', name: 'The Stray', biomes: ['open', 'crags', 'pines'], minDepth: 2,
    seen: 'There are sheep tracks in the snow here, a long way from any fold.',
    when: [{ if: [{ not: { flag: 'sight.stray' } }], prop: { t: 'sheep', seed: 3 } }],
    thing: {
      nouns: ['sheep'], try: ['pet sheep'],
      look: 'A ewe, thin, rimed with frost to the knees, and alive, against all sense. There is a mark burned into her fleece: a G in a ring. She is looking at you as if you were late.',
      lookWhen: [{ if: [{ flag: 'sight.stray' }], look: 'A trodden place in the snow where a sheep stood for longer than a sheep should have to.' }],
    },
    rules: [
      { on: 'orun', if: [{ not: { flag: 'sight.stray' } }], do: [{ say: 'ORUN. Her tracks unwind behind her across the snow: days of them, in a slow, stubborn spiral, and at the end of every turn she has stopped and stood facing the same way: toward the valley.' }] },
      { on: ['attack sheep', 'shoot sheep'], if: [{ not: { flag: 'sight.stray' } }], do: [{ say: 'She has come a long way through wolf country to get this far. You are not going to be the thing that stops her.' }] },
      {
        on: ['pet sheep', 'take sheep', 'use sheep', 'talk sheep', 'push sheep', 'pull sheep'], if: [{ not: { flag: 'sight.stray' } }, near('stray')],
        do: [{ set: 'sight.stray' }, { give: 'ewe' }, { sound: 'take' }, { say: 'You hold out a hand. She considers it, and you, and the alternative, which is more of this. Then she walks over and leans on your leg with her whole weight. It appears that you now have a sheep.' }],
      },
    ],
  },
  {
    id: 'sleeper', name: "The Sleeper's Hollow", biomes: ['crags', 'pines'], minDepth: 3,
    seen: 'There is a long hump under the snow here that the wind has not drifted the way it has drifted everything else.',
    when: [{ if: [{ not: { flag: 'sight.sleeper' } }], prop: { t: 'hump', v: 'bear' } }],
    thing: {
      nouns: ['hump'], try: ['listen to the hump'], reach: 40,
      look: 'A long, low hump of snow in the lee of the rocks. In the top of it is a hole the size of a fist, with frost furred all round the rim. As you watch, a little steam comes out. Then, after a long while, a little more.',
      lookWhen: [{ if: [{ flag: 'sight.sleeper' }], look: 'A trampled hollow, where something very large was asleep until you came along.' }],
    },
    rules: [
      { on: 'orun', if: [{ not: { flag: 'sight.sleeper' } }], do: [{ say: 'ORUN. The snow goes clear as water. It is a bear, as you had begun to think: white, enormous, nose under one paw. What you had not thought of is the two smaller humps tucked in against her, each about the size of a dog, each with its nose under one paw as well. You let the word go, very quietly.' }] },
      { on: ['listen', 'listen hump', 'smell hump'], if: [{ not: { flag: 'sight.sleeper' } }], do: [{ say: 'You bring your ear near the hole. Something very large is breathing in there, slowly, about four times a minute. It sounds contented. You would like to keep it that way.' }] },
      { on: ['pet hump'], if: [{ not: { flag: 'sight.sleeper' } }, near('sleeper')], do: [{ say: 'You pat the snow, gently. Nothing happens. You have patted a sleeping bear and lived, and nobody is ever going to believe you.' }] },
      {
        on: ['attack hump', 'push hump', 'dig hump', 'open hump', 'use hump', 'shout', 'shout hump', 'sing', 'jump hump', 'climb hump', 'enter hump'], if: [{ not: { flag: 'sight.sleeper' } }, near('sleeper')],
        do: [{ set: 'sight.sleeper' }, { spawn: 'bear', x: 22, y: -8 }, { sound: 'hurt' }, { say: 'This turns out to be a mistake that can be made exactly once. The hump stands up. It goes on standing up for some time. It is white, it is the size of a hay-wain, and until a moment ago it had no quarrel with anybody.' }],
      },
      { on: ['listen', 'listen hump', 'pet hump', 'attack hump', 'dig hump'], do: [{ say: 'There is nobody home, and you know why.' }] },
    ],
  },
  {
    id: 'shuthouse', name: 'The Shut House', biomes: ['open', 'pines'], minDepth: 2,
    seen: 'A house stands here by itself, drifted to the eaves, with no smoke at its roof.',
    untrodden: true,
    prop: { t: 'hall', w: 60, v: 'drifted' },
    when: [{ if: [{ flag: 'sight.shuthouse' }], prop: { t: 'hall', w: 60, v: 'ajar' } }],
    thing: {
      nouns: ['hall', 'door', 'man'], reach: 60, try: ['open door', 'sleep'],
      look: 'A turf-roofed house of logs, drifted to the eaves. The door is frozen into its frame: a skin of ice runs right round it, like the seal on a jar. No smoke, and no tracks but yours.',
      lookWhen: [{ if: [{ flag: 'sight.shuthouse' }], look: 'A turf-roofed house of logs, drifted to the eaves, with its door standing a hand open. Inside: one room, a cold hearth, a chair, and the man in the chair. His boots are side by side by the door.' }],
    },
    rules: [
      { on: 'orun', if: [{ flag: 'sight.shuthouse' }], do: [{ say: 'ORUN. Under the hearthstone there is a crock, and in the crock, as dry as the day it was put there, a double handful of seed corn. And on the lintel, inside, cut small with a knife: a tally, in fives. It stops at thirty-one.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The logs go thin as horn. There is one room in there, and a chair drawn up to a cold hearth, and somebody sitting in it who does not turn round.' }] },
      {
        on: 'veth', if: [near('shuthouse'), { not: { flag: 'sight.shuthouse' } }],
        do: [{ set: 'sight.shuthouse' }, { sound: 'door' }, { say: 'VETH. The ice round the door lets go all at once, like a held breath, and the door swings in.\n\nInside there is one room, a cold hearth, and a man in a chair in front of it, with his boots off and set side by side by the door, as a man sets them who has come in for the night. He has been dead a long time. Of all the dead you have met out here, he is the only one who has stayed where he sat down.' }],
      },
      { on: ['bury', 'bury *'], if: [{ flag: 'sight.shuthouse' }], do: [{ say: 'He is by his own hearth, in his own house. You leave him there.' }] },
      { on: ['sit', 'sit *'], if: [{ flag: 'sight.shuthouse' }, near('shuthouse')], do: [{ say: 'You sit on the floor for a while, across the hearth from him. He does not seem to mind the company.' }] },
      // Weighed before it is said, so that it costs nothing: from out here, the house would not hear it.
      { on: 'say veth', if: [{ not: { flag: 'sight.shuthouse' } }, { not: near('shuthouse') }], do: [{ say: 'You have the word ready, and stop. From out here the house would not hear it. You would need to be nearer the door.' }] },
      {
        on: ['sleep', 'sleep hall', 'enter hall', 'enter door', 'enter', 'open door'], if: [{ flag: 'sight.shuthouse' }, { quiet: true }, near('shuthouse')],
        do: [{ run: 'rest' }, { set: 'shuthouse.slept' }, { say: 'You sleep on his floor, out of the wind, with the door pushed to. He does not seem to mind the company. In the morning you are whole again. You set his boots straight, which they were already, and shut the door behind you as well as it will shut.' }],
      },
      { on: ['sleep', 'sleep hall', 'enter hall', 'enter door', 'enter'], if: [{ flag: 'sight.shuthouse' }], do: [{ say: 'Not with something at your heels, and not from over here.' }] },
      { on: ['open door', 'push door', 'pull door', 'knock door', 'enter hall', 'enter door', 'attack door', 'sleep', 'sleep hall'], do: [{ say: 'The door is frozen into its frame, all the way round. You put your shoulder to it, and then your boot. It has been shut a great deal longer than you have been pushing.' }, { note: 'It wants opening by something stronger than a shoulder.' }] },
      { on: ['take hall', 'light hearth', 'light'], if: [{ flag: 'sight.shuthouse' }], do: [{ say: 'There is wood laid on his hearth, and you have a flint. You leave it. It is his fire, and he let it go out.' }] },
    ],
  },
  {
    id: 'skates', name: 'The Skating Stake', biomes: ['mere'], minDepth: 2,
    seen: 'Somebody has driven a stake into the bank of the mere and hung a pair of skates on it.',
    prop: { t: 'post', v: 'skates' },
    thing: {
      nouns: ['skates'], try: ['skate'],
      look: "A pair of skates made from a horse's shin-bones, ground flat underneath and bored at each end for thongs, hanging from a nail in a stake at the edge of the ice. Cut into the stake, in letters a child could read: BORROW THEM. HANG THEM BACK.",
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The snow lifts off the mere like a sheet off a table, and the ice under it is written all over with skating: long sure curves, and loops, and figures of eight, and small wobbling lines that go nowhere much, and here and there a scuffed place where somebody sat down. They lie one under another, winter under winter, as deep as you can see. Every one of those people hung the skates back.' }] },
      { on: ['skate', 'skate skates', 'skate tarn', 'use skates', 'equip skates', 'take skates'], if: [{ flag: 'sight.skates' }, near('skates')], do: [{ say: 'You go round once more, with more style and less sitting down. It does not get any less good. You hang them back.' }] },
      {
        on: ['skate', 'skate skates', 'skate tarn', 'use skates', 'equip skates', 'take skates'], if: [near('skates')],
        do: [{ set: 'sight.skates' }, { heal: 10 }, { say: 'You strap them on over your boots and push off. For a long, bad moment you and the mere disagree about which way is up. Then you have it, and you go round, and round again, faster, arms out and the wind in your teeth, and for a while you are rather good at this, which is a pity, because there is nobody out here to see. Then you sit down hard, as everybody does in the end. You are warmer than you have been in days. You hang them back on the stake.' }],
      },
      { on: ['attack skates', 'drop skates'], do: [{ say: 'BORROW THEM, the stake says. HANG THEM BACK. It does not say anything about that, and you feel it would have.' }] },
    ],
  },
  {
    id: 'lamp', name: 'The Lamp Tree', biomes: ['deadwood'], minDepth: 2,
    seen: 'High in one of the dead trees, from a limb of its own, hangs a lantern.',
    prop: { t: 'deadtree', h: 58, seed: 7, v: 'lantern' },
    when: [{ if: [{ flag: 'sight.lamp' }], prop: { t: 'deadtree', h: 58, seed: 7, v: 'lamplit' } }],
    thing: {
      nouns: ['lamp', 'light'], try: ['light the lantern'],
      look: 'A horn lantern on an iron hook, hung from a limb higher than you can reach from the ground. It has been out a long time, and the stub of candle in it is the colour of old teeth. It hangs where it could be seen from a long way off.',
      lookWhen: [{ if: [{ flag: 'sight.lamp' }], look: 'The lantern is burning, high in the dead tree, where it shows over the drifts. It is not much of a light. It is a good deal more than none.' }],
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The grey bark goes thin as paper, and under it, running up the trunk, is a line of old nail-holes, each a hand above the one before. The lowest is at the height of your knee. The highest is the one the lantern hangs from now.' }] },
      { on: ['light lamp', 'light light', 'light tree', 'use lamp', 'use light', 'light', 'cast flame'], aim: { at: 'light the lamp', use: '', quiet: true }, if: [{ flag: 'sight.lamp' }], do: [{ say: 'It is burning. Leave it be. Whoever it was for, it can be seen a long way off again.' }] },
      {
        on: ['light lamp', 'light light', 'light tree', 'use lamp', 'use light', 'light', 'cast flame'], aim: { at: 'light the lamp', use: 'hearth' }, if: [near('lamp')],
        do: [{ set: 'sight.lamp' }, { sound: 'take' }, { say: 'You go up the trunk, which allows it under protest, and get the lantern open with one hand and a spark into it with the other. The stub catches. You climb down and stand back to look. It is not much of a light, but then it was never meant for you.' }],
      },
      { on: ['climb tree', 'climb lamp', 'climb light', 'climb'], if: [near('lamp')], do: [{ say: 'You go up as far as the lantern and look out over the drifts, the way it does. Nobody is coming. You climb down again.' }] },
      { on: ['take lamp', 'take light', 'pull lamp'], do: [{ say: 'You leave it where it can be seen. That was the whole idea of it.' }] },
    ],
  },
  {
    id: 'wishes', name: 'The Wishing Stones', biomes: ['shrine'], minDepth: 3,
    seen: 'Outside the ring somebody has heaped a second, smaller cairn, of flat stones with writing on them.',
    prop: { t: 'cairn', seed: 41 },
    thing: {
      nouns: ['wishes'], try: ['make a wish'],
      look: 'A knee-high heap of pebbles and flat stones, and every one has a few words scratched on it. They are wishes. The ones on top say LESS SNOW, and LESS SNOW, and A DOG, and LESS SNOW, and SPRING. ANY SPRING. I AM NOT FUSSY.',
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The heap goes clear as water to the frozen ground, and you can read every stone in it. Near the top they ask for less snow. Further down they ask for an early spring, and further still for a mild winter. At the very bottom, on stones worn nearly smooth, in an old way of cutting letters, they ask for a fine day for the wedding, and good weather for the hay.' }] },
      { on: ['wish', 'wish wishes', 'use wishes', 'give wishes'], if: [{ flag: 'sight.wishes' }, near('wishes')], do: [{ say: 'One stone each seems to be the custom. You have had yours.' }] },
      {
        on: ['wish', 'wish wishes', 'use wishes', 'give wishes'], if: [{ flag: 'winter.broken' }, near('wishes')],
        do: [{ set: 'sight.wishes' }, { say: 'You find a flat stone and begin to scratch LESS SNOW on it, out of habit, and then you stop. There is rain on the back of your hand. You turn the stone over, scratch THANK YOU on the other side instead, and set it on the top, that side up.' }],
      },
      {
        on: ['wish', 'wish wishes', 'use wishes', 'give wishes'], if: [near('wishes')],
        do: [{ set: 'sight.wishes' }, { say: 'You find a flat stone, scratch LESS SNOW on it with the point of your knife, and set it on the top with the others. It is what everybody else asked for. It seems only right to add your voice.' }],
      },
      { on: ['read wishes', 'read inscription'], if: [near('wishes')], do: [{ say: 'LESS SNOW. LESS SNOW. A DOG. LESS SNOW. SPRING. ANY SPRING. I AM NOT FUSSY. The ones further down are worn, and harder to make out.' }] },
      { on: ['take wishes', 'attack wishes', 'push wishes'], do: [{ say: 'You leave them be. They are not yours, and some of them may still be waiting.' }] },
    ],
  },
  {
    id: 'ferry', name: 'The Ferry Post', biomes: ['mere'], minDepth: 3, side: 'e',
    seen: 'A black post stands at the edge of the ice, with a horn hung on it by a cord.',
    prop: { t: 'post', v: 'horn' },
    thing: {
      nouns: ['ferry', 'ale', 'fence', 'sign', 'rope'], try: ['blow the horn'],
      look: "A post as thick as a man, black with old tar, with an iron ring for a mooring rope and a cow's horn hung beside it on a cord. Burned into the wood, in letters big enough to read from the far side of the water: BLOW FOR THE FERRY. There is no river here. There is the mere, frozen, and beyond it the east.",
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The ice goes clear as a window. A rope runs from the iron ring down into the water and away east along the bottom, straight as a rule, further than you can see. Below the post, on a short line, lies the ferry: a broad flat boat, sitting upright on the mud, made fast bow and stern as if for a crossing in the morning.' }] },
      { on: ['blow ale', 'blow ferry', 'use ale', 'use ferry'], if: [{ flag: 'sight.ferry' }, near('ferry')], do: [{ say: 'You blow again. The ice hears you out, politely.' }] },
      {
        on: ['blow ale', 'blow ferry', 'use ale', 'use ferry'], if: [near('ferry')],
        do: [{ set: 'sight.ferry' }, { say: 'You put the horn to your mouth and blow. It gives a long, low note that goes out across the ice and keeps on going for longer than seems likely. Then you wait, because that is what the post tells you to do. The ferry does not come. You had not really thought it would, and you find you are a little disappointed in it all the same.' }],
      },
      { on: ['take ale', 'take ferry', 'pull ferry', 'push ferry', 'pull rope', 'take rope'], do: [{ say: 'The horn belongs to the post, and the post has been standing here a good deal longer than you. Somebody may want the ferry yet.' }] },
      { on: ['read ferry', 'read sign', 'read inscription'], do: [{ say: 'BLOW FOR THE FERRY.' }] },
    ],
  },
  {
    id: 'rota', name: "The Reavers' Rota", biomes: ['camp'], minDepth: 4,
    seen: 'By the fire-pit a board is nailed to a post, and somebody has been writing on it.',
    prop: { t: 'signpost' },
    thing: {
      nouns: ['rota', 'sign'], try: ['read the board'],
      look: 'A split board nailed to a post, cut all over with names and duties in at least three hands, none of them good. Reavers, it turns out, keep a rota.',
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. Behind the tents, under a foot of snow, where somebody buried it in a hurry and then stamped on the place, lies a cooking-pot. Its bottom is burned clean through, and something black is welded to the inside of it that may once have been a stew. You now know why not Ulf.' }] },
      {
        on: ['read rota', 'read sign', 'read inscription'], if: [near('rota')],
        do: [{ say: 'WATCH: ULF. KETIL. ULF. GRIM. WOOD: KETIL. GRIM. ULF. KETIL. THE POT: GRIM. KETIL. GRIM. KETIL. NOT ULF. Under that, in a second hand: WHY NOT ULF. Under that, in a third, cut very deep: YOU KNOW WHY.' }],
      },
      { on: ['read rota', 'read sign', 'read inscription'], do: [{ say: 'You cannot make it out from here.' }] },
      { on: ['take rota', 'take sign', 'pull rota'], do: [{ say: 'You leave it where it is. Somebody has to keep them organised.' }] },
      { on: ['attack rota', 'attack sign'], do: [{ say: 'It has done nothing to you. It has done a great deal to Ulf.' }] },
    ],
  },
  {
    id: 'oven', name: 'The Bread Oven', biomes: ['ruin'], minDepth: 4,
    seen: 'Among the fallen stones one thing still stands whole: a domed oven of fired clay.',
    prop: { t: 'oven' },
    when: [{ if: [{ flag: 'sight.oven' }], prop: { t: 'oven', v: 'lit' } }],
    thing: {
      nouns: ['oven', 'food'], try: ['light the oven'],
      look: 'A bread oven as round as a beehive and as high as your chest, built of clay and fired as hard as a pot by years of use. Everything else that stood here has fallen down. The oven has not so much as cracked. There is a loaf inside it, and kindling laid ready at the back.',
      lookWhen: [{ if: [{ flag: 'sight.oven' }], look: 'The oven is lit and drawing well, and warmth comes out of its mouth like a slow breath. The loaf is still in there, minding its own business.' }],
    },
    rules: [
      { on: 'orun', do: [{ say: "ORUN. The snow goes to glass. Under it lie the floors of a dozen houses, set round the oven in a ring, every door facing it, and from every doorstep a path is worn into the stone, straight to the oven's mouth." }] },
      { on: ['light oven', 'light hearth', 'use oven', 'light', 'cast flame'], aim: { at: 'light the oven', use: '', quiet: true }, if: [{ flag: 'sight.oven' }], do: [{ say: 'It is lit. Stand by it a while. That is what it is for.' }] },
      {
        on: ['light oven', 'light hearth', 'use oven', 'light', 'cast flame'], aim: { at: 'light the oven', use: 'hearth' }, if: [near('oven')],
        do: [{ set: 'sight.oven' }, { heal: 15 }, { sound: 'take' }, { say: 'The kindling was laid a very long time ago and is as dry as paper. It catches at the first spark, the oven draws the way it was built to, and after a while warmth comes out of its mouth like a slow breath. You stand in front of it with your hands out, and are warm. You leave the loaf where it is.' }],
      },
      { on: ['warm', 'warm oven', 'sit oven'], if: [{ flag: 'sight.oven' }, near('oven')], do: [{ say: 'You stand by the oven until your fingers remember what they are for.' }] },
      { on: ['enter oven', 'climb oven'], do: [{ say: 'It was built for bread, and you are the wrong shape.' }] },
      { on: ['eat food', 'take food', 'eat oven'], do: [{ say: 'It has been bread for a long time, and stone for a good deal longer. You would need different teeth.' }] },
      { on: ['take oven', 'push oven', 'attack oven'], do: [{ say: 'It has outlasted everything else here. It can outlast you.' }] },
    ],
  },
  {
    id: 'lookout', name: 'The Lookout', biomes: ['crags'], minDepth: 5,
    seen: 'Iron pegs have been driven into the face of one crag, one above another, like the rungs of a ladder.',
    prop: { t: 'crag', w: 40, h: 64, seed: 17, v: 'pegs' },
    thing: {
      nouns: ['pegs'], try: ['climb the pegs'],
      look: 'A spur of grey rock with iron pegs hammered into its face a stride apart, all the way up to a ledge. The pegs are worn bright on top by hands and boots, and rusted underneath. Somebody climbed this often, and not for the exercise.',
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The snow on the ledge above blows clear, and the rock there is scratched all over with small pictures in rows: each one a roof, with a line of smoke going up from it. The first rows have twenty roofs. The last has eleven.' }] },
      {
        on: ['climb pegs', 'climb crag', 'climb', 'use pegs'], if: [{ country: 'raise:smokes:20' }, near('lookout')],
        do: [{ say: 'You go up the pegs and haul yourself onto the ledge, and count. There are eleven smokes at Hollowmere, close together. There is one at the edge of a wood, and one by a water, and two on the same hill; and you go on, with your finger out, until you have twenty. The rock you are leaning on is scratched all over, in rows. There is room under the last of them for one more row.' }],
      },
      {
        on: ['climb pegs', 'climb crag', 'climb', 'use pegs'], if: [{ flag: 'winter.broken' }, near('lookout')],
        do: [{ say: 'You go up the pegs, which are wet, and haul yourself onto the ledge. The whole country lies below you, going grey and brown at the edges, and at the far end of it is Hollowmere: eleven threads of smoke going up, and bending now, because there is a wind. You sit and look at it for a while before you climb down.' }],
      },
      {
        on: ['climb pegs', 'climb crag', 'climb', 'use pegs'], if: [{ flag: 'hearth.lit' }, near('lookout')],
        do: [{ say: 'You go up the pegs, which are colder than iron has any right to be, and haul yourself onto the ledge. The whole country you have crossed lies below you, white and folded, and at the far end of it, so small you nearly miss it, is Hollowmere, with smoke going straight up from all eleven of its roofs. It is a fine thing to see from a long way off. You sit and look at it for a while before you climb down.' }],
      },
      {
        on: ['climb pegs', 'climb crag', 'climb', 'use pegs'], if: [near('lookout')],
        do: [{ say: 'You go up the pegs, which are colder than iron has any right to be, and haul yourself onto the ledge. The whole country you have crossed lies below you, white and folded, and at the far end of it, so small you nearly miss it, one thread of smoke is going up. That is Hollowmere: one fire, and somebody keeping it in. You watch it for a while, to be sure, before you climb down.' }],
      },
      { on: ['take pegs', 'pull pegs'], do: [{ say: 'They were driven in to stay, and they have.' }] },
    ],
  },
  {
    id: 'door', name: 'The Door', biomes: ['open'], minDepth: 6,
    seen: 'A door stands by itself in the snow, shut, in a frame with no house round it.',
    prop: { t: 'doorway' },
    thing: {
      nouns: ['door', 'inscription'], try: ['knock on the door', 'open the door', 'read the notches'],
      look: 'Two oak posts and a lintel, set deep in the ground, with the door still hung between them on leather hinges, and shut. There is no house. There is no wall. On one post a row of notches climbs from knee height to shoulder height, with names cut beside them. You cannot tell which side was the inside.',
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. On the far side of the same post, low down, where a grown-up would have to kneel to see them, is a fourth row of notches, very close together. There is no name beside these, only a small scratched picture of a dog.' }] },
      { on: ['knock door', 'knock'], if: [near('door')], do: [{ say: 'You knock. It seems only polite. Nobody answers, as you knew nobody would, but you notice you were listening all the same.' }] },
      { on: ['open door', 'enter door', 'push door'], if: [{ flag: 'sight.door' }, near('door')], do: [{ say: 'In, and out again. It is the same snow on both sides.' }] },
      {
        on: ['open door', 'enter door', 'push door'], if: [near('door')],
        do: [{ set: 'sight.door' }, { say: 'You lift the latch, step through, and shut the door behind you. You are standing in the snow, exactly as cold as you were a moment ago, on the other side of nothing. You wipe your boots anyway.' }],
      },
      {
        on: ['read inscription', 'read door'], if: [near('door')],
        do: [{ say: "Three names, cut with a knife: EYVIND, SIGRUN, and LITTLE ODA. Their notches climb the post a hand at a time, a year at a time, LITTLE ODA's fastest of all. The last three were cut deeper than the rest, and all on the same day, by the look of them." }],
      },
      { on: ['read inscription', 'read door'], do: [{ say: 'You are not close enough to read it.' }] },
      { on: ['take door', 'attack door', 'close door'], do: [{ say: 'It is somebody\'s door, even now. You leave it shut, the way they did.' }] },
    ],
  },
  {
    id: 'pedlar', name: "The Pedlar's Cairn", biomes: ['open', 'pines', 'crags'], minDepth: 3,
    seen: 'A carrying-frame of bent ash leans against a cairn here, as if somebody had set it down to get their breath.',
    prop: { t: 'cairn', seed: 23 },
    when: [{ if: [{ not: { flag: 'sight.pedlar' } }], prop: { t: 'cairn', seed: 23, v: 'frame' } }],
    thing: {
      nouns: ['frame'], try: ['read the frame', 'take the frame'], tryWhen: [{ if: [{ flag: 'sight.pedlar' }], try: [] }],
      look: "A pedlar's frame: two uprights of ash, bent and pegged, with a shelf at the foot and straps of plaited hide worn dark by somebody's shoulders. It leans against a cairn of flat stones, waist high. There are words burned into the crossbar.",
      lookWhen: [{ if: [{ flag: 'sight.pedlar' }], look: 'A cairn of flat stones, waist high, with a pale stripe down one side where a frame leaned against it for a long time.' }],
    },
    rules: [
      { on: 'orun', do: [{ say: 'ORUN. The cairn goes clear as ice, and every flat stone in it has a word or two scratched on it, all in the same hand, the oldest at the bottom. BELLS. RED CLOTH. NEEDLES, THREE HUNDRED. THE GOOD KETTLE. A long way up, smaller: HER CHAIR. And on the top stone, last of all, the scratches hardly deeper than the frost: THE FRAME. I GO ON LIGHTER.' }] },
      {
        on: ['read frame', 'read inscription'], if: [near('pedlar')],
        do: [{ say: 'Burned into the crossbar, in careful capitals: ELDMARK TO THE COAST AND BACK, FORTY WINTERS. Under it, cut later and less carefully with a knife: TAKE IT, IF YOU HAVE FURTHER TO GO THAN I DO.' }],
      },
      { on: ['read frame', 'read inscription'], do: [{ say: 'You cannot make it out from here.' }] },
      { on: ['take frame', 'use frame', 'equip frame', 'pull frame'], if: [{ flag: 'sight.pedlar' }], do: [{ say: 'It is on your back already, where it was asked to go.' }] },
      {
        on: ['take frame', 'use frame', 'equip frame', 'pull frame'], if: [near('pedlar')],
        do: [{ set: 'sight.pedlar' }, { give: 'frame' }, { sound: 'take' }, { say: 'You lift it. It is lighter than it looks, the way good work is. You shrug the straps on, and the frame settles across your back as if it remembered the shape of one, and your pack rides up onto its shelf with room to spare. Somebody walked forty winters under this. You have some way to go yet.' }],
      },
    ],
  },  // The Elder's first errand in the wild: reavers camped too near Hollowmere. They are bringing
  // their dead home, and have sat a fortnight at the fire working out how to ask.
  {
    id: 'bier', name: 'Thorn Dell', biomes: ['camp'], minDepth: 1,
    seen: 'Among the tents a sledge stands with one long thing roped down on it, under a hide.',
    when: [{ if: [{ not: { flag: 'bier.gone' } }], prop: { t: 'sledge', v: 'bier' } }],
    life: [
      { id: 'mourner', kind: 'mourner', x: 22, y: -6, post: 40, if: [{ not: { flag: 'bier.gone' } }] },
      { id: 'bearer1', kind: 'bearer', x: -28, y: -8, post: 40, if: [{ not: { flag: 'bier.gone' } }] },
      { id: 'bearer2', kind: 'bearer', x: 4, y: -24, post: 40, if: [{ not: { flag: 'bier.gone' } }] },
    ],
    thing: {
      nouns: ['sledge', 'bones', 'ragna', 'mother', 'woman'], reach: 48, try: ['look at the sledge'],
      look: 'A sledge, and on it one long shape under a hide, roped down at the head, the middle and the feet. It is the length of a person. The old reaver keeps a hand on it.',
      lookWhen: [
        { if: [{ flag: 'bier.gone' }], look: 'Where the sledge stood, the snow is pressed flat, and its runners go away south toward Hollowmere, with three pairs of boots beside them.' },
        { if: [{ flag: 'bier.fought' }], look: 'The sledge, with its long load under the hide.' },
      ],
      tryWhen: [{ if: [{ any: [{ flag: 'bier.named' }, { flag: 'bier.gone' }] }], try: [] }],
    },
    rules: [
      { on: 'orun', if: [{ flag: 'bier.gone' }], do: [{ say: 'ORUN. The trodden snow gives up its marks: a fire, sat round for a long time, and a sledge, and three sets of boots going away beside it, south, slowly, as if nobody wanted to be the first to get there.' }] },
      { on: 'orun', do: [{ say: 'ORUN. The snow gives up the sledge-marks, back the way they came: out of the north, a long way, past the Hanging Tree without stopping. Two sets of boots pulling, the whole way, and a third walking beside with one hand on the load.' }] },
      // Afterwards, what they had roped to the sledge.
      {
        on: ['look sledge', 'look bones', 'look ragna', 'open sledge', 'take sledge', 'read sledge', 'look key', 'take key'], if: [{ quiet: true }, { flag: 'bier.fought' }, near('bier')],
        do: [{ set: 'bier.named' }, { set: 'bounty.news', to: ' On the sledge, under a hide, is an old woman, and a name cut into the crossbar: RAGNA, HOLLOWMERE.' }, { say: 'You lift the hide. An old woman, laid straight, with her hands put together, and her face to the south. Somebody has combed her hair. Round her neck, on a thong, is an iron door-key, like theirs.\n\nCut into the crossbar of the sledge, fresh, in careful capitals: RAGNA. HOLLOWMERE.' }],
      },
      { on: ['take sledge', 'pull sledge', 'push sledge', 'use sledge', 'take bones', 'open sledge'], if: [{ quiet: false }], do: [{ say: 'Not while the old reaver has his hand on it.' }] },
      // The first time anybody asks them anything.
      {
        on: ['talk bandit', 'talk reaver', 'ask bandit', 'ask reaver', 'ask bandit *', 'ask reaver *', 'talk'], if: [{ quiet: false }, { not: { flag: 'bier.asked' } }, { not: { flag: 'bier.fought' } }],
        do: [
          { set: 'bier.asked' },
          { set: 'bounty.news', to: ' The reavers there are bringing an old woman home on a sledge, to be buried in Hollowmere, where she was born. Her name was Ragna. Her son wants the Elder asked.' },
          { say: '"I can hear you from there," says the old reaver.\n\nYou say the Elder of Hollowmere wants them gone.\n\n"She\'ll have it." He does not take his hand off the sledge. "This is my mother. She was born in Hollowmere, and she\'s going home to be put with her own people, and not hung up on the oak with ours."\n\nThe two younger ones do not look at you. They look at the fire.\n\n"We\'ve sat a fortnight at this fire, working out how a reaver asks a village for anything. We\'d not got far." He nods at the spears. "We go in with those, they\'ll think we\'ve come for what reavers come for. We go in without them, we\'ll not come out. So we sit."\n\nHe looks straight at you. "Ask your Elder. Tell her the name was Ragna, and see what she says."' },
        ],
      },
      { on: ['talk bandit', 'talk reaver', 'ask bandit', 'ask reaver', 'ask bandit *', 'ask reaver *', 'talk'], if: [{ quiet: false }, { flag: 'bier.yes' }, { not: { flag: 'bier.fought' } }], do: [{ run: 'bierGo' }, { score: 5, id: 'bier.peace' }] },
      { on: ['talk bandit', 'talk reaver', 'ask bandit', 'ask reaver', 'ask bandit *', 'ask reaver *', 'talk'], if: [{ quiet: false }, { not: { flag: 'bier.fought' } }], do: [{ say: '"Ask her," says the old reaver. "We\'ll be here. We\'ve nowhere else to be."' }] },
    ],
  },
];

export const frontier: FrontierDef = {
  seed: 4127,
  countries,
  farNames,
  greats,
  // The valley: nine places, with a screen of road between each and the next.
  grid: {
    ridge: [-2, -2], barrow: [0, -2], tarn: [2, -2],
    pinewood: [-2, 0], village: [0, 0], farm: [2, 0],
    camp: [-2, 2], ford: [0, 2],
    // A morning beyond the valley's mouth, on the south road.
    tower: [0, 4],
    // Landmarks, far out. The Giant's Table is beyond the first wall.
    bellmere: [5, -1],
    hangtree: [0, -5],
    dolmen: [1, 8],
    // The gate in the north wall, and the road beyond it. Nothing else lies north of the wall.
    northgate: [0, -10], oldroad: [0, -11], windend: [0, -12], hanging: [0, -13], hollow: [0, -14],
    farroad: [0, -15], fartown: [0, -16],
  },
  // Seen from afar, on the horizon to the north: the Hanging Tree, the gate in the last wall, the
  // Giant's Table, and Hollowmere's smoke (one thread of it, until the hearth is lit).
  afar: [
    {
      at: 'hangtree', v: 'oak', reach: 5,
      look: [
        'Far off, {way}, a great dead tree stands up out of the country, dark against the snow.',
        'On the skyline, {way}, there is a tree with no leaves on it, and nothing near it half as tall.',
        'A long way off, {way}, one black tree stands up out of the snow with nothing else near it.',
      ],
      near: 'Not far off, {way}, a great dead oak stands over the country, black and bare. There is something in its branches.',
      nouns: ['deadtree'], seen: 'It is a long way off, {way}, and bigger than any tree has a right to be: black, and bare, and spread like a hand. Nothing else stands up out of the country near it. From here you cannot tell what, if anything, hangs in it.',
    },
    {
      at: 'northgate', v: 'gate', reach: 7, look: [
        'A long way north the last wall runs right across the world, and in it, two square towers.',
        'Two square towers stand up out of the last wall, {way}, with nothing on either side of them but rock.',
        'North, as far as you can see, is the last wall, and there is a gate in it: two towers, and a dark place between.',
        'The far wall is ruled across the north like the bottom line of a page. Two towers break it, {way}.',
        'There are two towers on the skyline, {way}, a good deal too square to be crags.',
        'Whoever built the two towers in the far wall, {way}, meant them to be seen from here.',
        'The last wall shuts off the north. The one way in it is {way}, between two towers.',
      ],
      nouns: ['lastwall'], seen: 'The wall is a grey line drawn across the north from one side of the world to the other, and the towers are two notches in it, {way}. Nothing moves along it that you can see. Nothing would be big enough, at this distance.',
    },
    {
      at: 'dolmen', v: 'dolmen', reach: 4, look: [
        'Away to the north something like a great stone table stands against the sky.',
        'On a bare rise, {way}, two stones hold up a third.',
        'Something flat-topped stands up {way}, much too big to be furniture and much too tidy to be a crag.',
        'There is a thing like a doorway on the skyline, {way}, with no house to it.',
        'Three stones stand against the sky, {way}, with daylight under the top one.',
      ],
      nouns: ['dolmen'], seen: 'Two stones standing and a third laid across them, {way}, as level as a board. It would be a very large table, or a very small house. Either way, somebody meant it to be seen from here.',
    },
    { at: 'village', v: 'smoke', reach: 4, if: [{ not: { flag: 'hearth.lit' } }], nouns: ['smoke'], seen: 'One grey thread of smoke, {way}, going straight up into the still air from where Hollowmere must be. One roof, out of eleven.' },
    { at: 'village', v: 'smokes', reach: 4, if: [{ flag: 'hearth.lit' }], nouns: ['smoke'], seen: 'Smoke from Hollowmere, {way}: a thread from every roof, leaning all together the way the wind leans them.' },
  ],
  // The barrow's mound closes off its north side; every other edge opens onto the valley's roads
  // or the country beyond.
  gates: {
    ridge: 'nsew', barrow: 'sew', tarn: 'nsew',
    pinewood: 'nsew', village: 'nsew', farm: 'nsew',
    camp: 'nsew', ford: 'nsew', tower: 'nsew',
    bellmere: 'nsew', hangtree: 'nsew', dolmen: 'nsew',
    // The gate's north side is its own road; the places beyond it open onto nothing but each other.
    northgate: 'sew', oldroad: '', windend: '', hanging: '', hollow: '', farroad: '', fartown: '',
  },
  valley: {
    reach: 2,
    odds: { pines: 4, open: 4, mere: 3 },
    music: 'valley',
    // The four roads into Hollowmere are too near its doors for wolves.
    quiet: 1,
    called: {
      village: 'Hollowmere', barrow: 'the barrow', tarn: 'the tarn', ridge: 'the ridge', pinewood: 'the pinewood',
      farm: "Gorm's farm", camp: 'the hollow', ford: 'the ford',
    },
    // Every road in the valley is somewhere in particular, to the people who walk it every day.
    roads: {
      '0,1': {
        look: 'The last of the road up from the ford, where the valley opens and the roofs come into sight. Wolf tracks cross the path now and then. They do not follow it.',
        layers: [{ t: 'prints', v: 'paws', seed: 31, pts: [[-4, 112], [120, 138], [326, 166]] }, { t: 'prints', v: 'paws', seed: 32, pts: [[326, 104], [210, 132], [-4, 150]] }],
        things: [{ nouns: ['tracks'], look: 'Big, splayed prints, coming down off the fell on one side and going back up on the other. Where they cross the path they cross it straight, without stopping, the way you would cross a yard that is not yours.' }],
      },
      '0,-1': {
        look: 'The path climbs gently from the village toward the barrow. It is kept wide, wider than a path needs to be, and two old stones stand one each side of it, the way people stand either side of a door.',
        things: [{ nouns: ['menhir'], look: 'Two grey stones, shoulder high, leaning a little toward each other across the path. Nothing is cut on either. Everybody who carries anybody up to the barrow goes between them.' }],
        props: [{ t: 'stone', x: 124, y: 114, h: 26, v: 'plain', seed: 41 }, { t: 'stone', x: 196, y: 114, h: 24, v: 'plain', seed: 42 }],
        orun: 'ORUN. Between the stones the ground gives up its prints, a hand deep, one on another: feet going up to the barrow, slowly and in step, and the same feet coming down again, not in step at all.',
      },
      '-1,0': {
        look: 'Open grazing west of the village, under the snow. The boulders beside the path are rubbed smooth at the height of a sheep, and a hurdle fence runs along below it, to keep the flock off the road in some summer when there was a flock.',
        props: [{ t: 'fence', x: 20, y: 168, x1: 130, y1: 170 }, { t: 'fence', x: 196, y: 170, x1: 300, y1: 168 }],
      },
      '1,0': {
        look: "Flat ground east of the village: Gorm's lower field, under the snow, with last summer's hay standing in it under a cap of ice. The path between the farm and the square has been walked so often that it has sunk below the drifts on either side.",
        things: [{ nouns: ['haystack'], look: 'A haystack, built round a pole and thatched against the weather, with a cap of ice on top. Somebody has been pulling hay from the bottom of it a forkful at a time, from the far side, where the village cannot see.' }],
        props: [{ t: 'haystack', x: 238, y: 118, seed: 43 }, { t: 'fence', x: 40, y: 116, x1: 120, y1: 114 }],
        orun: 'ORUN. The ground gives up its prints: one pair of boots, and big ones, from the farm to the far side of the haystack and home again, a great many times, and never once by the path.',
      },
      '-1,-2': {
        look: 'A sheltered hollow under the ridge, out of the wind, with the tumbled walls of an old sheepfold in it. The snow lies soft and deep here, and the path goes through it in a trench.',
        things: [{ nouns: ['inscription'], look: 'A fold for sheep, of dry stone, round, with a gap for a gate. The wall has come down on the windward side. On the lee side somebody has scratched a tally into a flat stone, in fives, and given up at forty-one.' }],
        props: [{ t: 'wall', x: 70, y: 118, w: 52, h: 14, seed: 44 }],
        orun: 'ORUN. The floor of the fold gives up its prints: sheep, coming in at the gap one at a time past somebody\'s boots. The boots are still standing there a good while after the last of the sheep.',
      },
      '1,-2': { look: 'The path from the barrow to the tarn goes round a frozen pond. There are old slide-marks on the ice, under this year\'s snow.' },
      '-2,-1': { look: 'The west side of the valley, where the pines come down off the ridge to meet the path. The snow under them is speckled with fallen needles.' },
      '2,-1': { look: "The way down from the tarn to Gorm's farm, steep in places. Somebody has cut steps in the worst of it with a spade, and the snow has filled them in again." },
      '-2,1': {
        look: "The path south from the pinewood. Something heavy has been dragged along it on runners, and the snow has not quite covered the marks.",
        things: [{ nouns: ['tracks'], look: "Two long grooves, a sledge's width apart, along the path and off it into the trees. Whoever dragged it went slowly, and rested often: there are places where the grooves stop, and the snow beside them is trodden flat by somebody standing still." }],
        layers: [{ t: 'prints', v: 'runners', seed: 45, pts: [[150, 204], [158, 160], [140, 130], [60, 112], [-4, 108]] }],
      },
      '2,1': { look: "A pond below Gorm's farm. The path comes down to it from the farm." },
      '-1,2': { look: 'A rise of rough ground west of the ford, cut into square steps where somebody digs peat.' },
      '1,2': { look: 'The path from the ford comes in here among the pines.' },
      '-1,-1': { look: 'A frozen pond in the middle of the valley, its edges trodden into ruts by cattle in some softer season.' },
      '1,-1': { look: 'Close pines between the barrow and the tarn. The paths are cut back through them every summer, and every summer the trees come in again.' },
      '-1,1': { look: 'The pines grow thick here, and the paths go between them as best they can.' },
      '1,1': {
        look: 'Open ground east of the ford, with a boulder in it, bigger than a hut. Footholds are worn into one side of it, at the height of a child.',
        props: [{ t: 'boulder', x: 236, y: 120, r: 22, seed: 46 }],
      },
    },
  },
  music: 'wild',
  calm: 'haven',
  under: 'barrow',
  odds: { pines: 26, open: 12, mere: 10, ruin: 10, camp: 9, crags: 11, deadwood: 9, shrine: 6, steading: 7 },
  life: {
    pines: [['wolf', 'wolf', 'wolf'], ['wolf', 'wolf', 'bear'], ['bear', 'wolf', 'wolf', 'bear']],
    open: [['wolf', 'wolf'], ['wolf', 'bear'], ['bear', 'rimewalker']],
    mere: [['wolf', 'wolf'], ['wolf', 'wolf', 'bear']],
    // The living and the dead do not keep company: a ruin holds one or the other.
    ruin: [['bandit', 'archer'], ['wight', 'wight'], ['wight', 'rimewalker', 'wight']],
    camp: [['bandit', 'archer', 'bandit'], ['bandit', 'archer', 'chief'], ['chief', 'archer', 'bandit', 'archer']],
    crags: [['wolf', 'bear'], ['wolf', 'bear'], ['bear', 'rimewalker', 'bear']],
    deadwood: [['wight'], ['wight', 'wight'], ['rimewalker', 'wight', 'wight']],
    shrine: [[]],
    // Nothing hunts on the valley's roads, by day or by night: it is the one place nothing follows anybody into.
    valley: [[]],
    // What walks in any country after dark.
    night: [['wight'], ['wight'], ['rimewalker', 'wight', 'rimewalker']],
    crypt: [['wight'], ['wight', 'wight'], ['wight', 'rimewalker', 'wight']],
    steading: [['wolf', 'wolf'], ['bandit', 'archer'], ['bandit', 'chief', 'archer']],
  },
  lifeToo: {
    pines: [['wolf', 'wolf', 'wolf', 'wolf'], ['bear'], ['rimewalker', 'rimewalker'], ['bear', 'bear'], ['wolf', 'wolf', 'wolf']],
    open: [['wolf', 'wolf', 'wolf', 'wolf'], ['rimewalker', 'rimewalker', 'rimewalker'], ['bear', 'wolf', 'wolf'], ['rimewalker'], ['bear', 'bear']],
    mere: [['bear'], ['wolf', 'wolf', 'wolf'], ['rimewalker', 'rimewalker']],
    ruin: [['bandit', 'archer', 'chief'], ['rimewalker', 'rimewalker'], ['wight', 'wight', 'wight', 'wight'], ['archer', 'archer', 'bandit']],
    camp: [['chief', 'bandit', 'bandit'], ['bandit', 'archer', 'bandit', 'archer'], ['chief', 'archer', 'archer'], ['chief', 'chief', 'archer']],
    crags: [['bear', 'bear'], ['wolf', 'wolf', 'wolf', 'bear'], ['rimewalker', 'rimewalker'], ['bear'], ['wolf', 'wolf', 'wolf', 'wolf']],
    deadwood: [['wight', 'wight', 'wight', 'wight'], ['rimewalker', 'rimewalker'], ['wight', 'rimewalker'], ['rimewalker', 'rimewalker', 'rimewalker']],
    steading: [['wolf', 'wolf', 'wolf'], ['bear', 'bear'], ['archer', 'archer', 'bandit']],
  },
  folk: ['brekka', 'ivar', 'runa'],
  // Runa lives out past the old watchtower: the next screen down the south road is her steading.
  // The screen before the watchtower is open fell, so that the first tower on that road is the old one.
  folkPast: { runa: 'tower' },
  // Told what Marta kept, Ivar goes down to Hollowmere when the snow lets him, and sits by her hearth.
  folkAway: { ivar: [{ flag: 'thaw.home' }, { flag: 'ivar.told' }] },
  kinds: { '0,5': 'steading', '0,3': 'open' },
  // The second wall is the last on its north side: it runs on without end, and has one gate.
  northWall: 10,
  haunts: [{ kind: 'greyback', near: 'brekka', biome: 'crags', if: [{ quest: 'greyback', is: 1 }] }],
  herb: 'herb',
  // What lives out here keeps to its own ground, and says so before it comes to blows: go round,
  // and it lets you by.
  keep: {
    kill: [
      'A wolf looks up from a kill and lowers its head at you, with its lips back off its teeth. It is not hunting: it is keeping what it has. Go round, and it will let you go.',
      'Wolves at a kill, out on the snow. Every head has come up and every eye is on you, and nothing has moved yet. Keep your distance, and they will keep theirs.',
      'A wolf stands up off a kill and growls, a long way down in its chest. It means: this is mine. It does not mean: come here.',
    ],
    den: [
      'A snow bear is standing in the snow ahead, the colour of the drifts, with its head low and its eyes on you. It does not come. This is its ground, and it would rather not have to. Go round it.',
      'Something white and the size of a cart lifts its head and looks at you: a snow bear, on ground it has made its own. It does not come, but it keeps its eyes on you. Give it room, and go round.',
    ],
    camp: [
      'A reaver by the tents puts his hand on his sword. "Go round," he calls. "Or come on, and we\'ll see what you\'ve got."',
      // A line that speaks of a bow is said only where one of them has one.
      '"That\'s our fire," calls one of them by it, "and that\'s near enough to it." Nobody stirs. Nobody needs to: the one with the bow has an arrow on the string, and it is pointing at you. Go round.',
    ],
    roof: [
      '"This roof\'s ours," one of them calls across the snow, "and we\'re not sharing it." Keep your distance, and they will keep theirs.',
    ],
    ruin: [
      '"Far enough," calls one of them among the stones. "There\'s nothing here for you but what we\'d put in you." Go round, and they will let you.',
    ],
  },
  game: { pines: 'deer', open: 'deer', mere: 'deer' },
  rareGame: { kind: 'whitehart', odds: 0.12, minDepth: 3, unless: { flag: 'hart.killed' } },
  trinkets: ['token', 'torc', 'hearthstone', 'brooch', 'harefoot'],
  sights,
  home,
  vaults,
  finds,
  stores,
  trails,
  wordSays,
  // Near home, a good deal of the country has nothing in it but snow and quiet; far out, very
  // little does. A reaver camp is never empty.
  quiet: {
    odds: { pines: 0.8, open: 0.85, mere: 0.8, crags: 0.7, ruin: 0.5, camp: 0, deadwood: 0.45, steading: 0.3 },
    far: 0.5,
    farDepth: 14,
    music: 'valley',
    // The living keep away from where the dead walk by night: round the Giant's Table, open snow.
    round: ['dolmen'],
  },
  // What is killed out there stays dead for two days and nights before something else moves in.
  respawn: 19200,
  // Between the first wall and the last, on the way to the gate, is the road the dead walk, all of
  // them going north. The living keep out of their way: a few of the dead, now and then, and
  // nothing else.
  // When the winter breaks, near half of those who had been living off the road go home.
  gone: {
    if: [{ flag: 'winter.broken' }], odds: 0.45,
    look: 'A camp with nobody in it. The fire has gone to ash and the tents hang open. Whoever was here has gone, all together, and taken only what they could carry.',
  },
  deadRoad: { side: 'n', from: 6, to: 10, life: [['wight']], quiet: 0.6, most: 2 },
  // Walls of rock round the valley's country, one beyond another, each crossed only at a pass that
  // somebody holds. The first stands a long day's walking out: past every place with a name.
  marches: {
    rings: [6, 10, 15, 21, 28, 36, 45],
    passes: 2,
    // Tougher by steps. Inside the first wall, nothing is harder than the passes through it, and
    // two to a place at most; between it and the second, three to a place at most and nothing of the toughest kind (the walking
    // frost comes out only at the Giant's Table by night); beyond the second, anything.
    within: [1, 1],
    crowd: [2, 3],
    // The level somebody with the gear to go with it holds their own at, inside each wall and past the last.
    fit: [1, 7, 13, 17, 21, 25, 32, 38],
    // Inside the first wall every beast lets by whoever goes round it. Past it, a few come hunting; far out, most.
    hunts: [0, 0.3, 0.4, 0.5, 0.6, 0.65],
    crossings,
    holds: [
      {
        id: 'reavers',
        thaw: {
          if: [{ flag: 'winter.broken' }],
          say: ['Nobody holds the gap now. Their fire is out, and their tracks go off in a line, the way people walk who are going home.', 'The gap is empty. Whoever held it has gone, and put the fire out first.', 'Nobody asks you for anything. The reavers have packed up and gone, and the gap is only a gap.'],
        },
        life: [['bandit', 'archer', 'bandit'], ['chief', 'archer', 'bandit'], ['chief', 'archer', 'bandit', 'archer'], ['chief', 'chief', 'archer', 'archer']],
        first: ['Toll', 'Reaver', 'Ransom', "Robbers'", "Thieves'"],
        // Each line is one of several, so that no two passes in sight of each other say the same.
        look: [
          'A way goes %s through the wall here, and reavers hold it, with a fire at their backs.',
          'Reavers have made a camp in the mouth of the gap, and the way %s goes through the middle of it.',
          'A gap goes %s through the wall, and a band of reavers sits across it on their packs, waiting for somebody to come along with something.',
          'The way %s through the wall is held. Reavers have built a fire in the throat of it and hung a kettle over it, and they look like people who mean to be here a while.',
        ],
        beaten: [
          'A way goes %s through the wall here. Reavers held it, and their fire has been trodden out.',
          'The way %s through the wall is open. The reavers\' camp is trampled snow and a cold kettle.',
          'A gap goes %s through the wall. Nobody sits across it now.',
        ],
        mark: 'fire',
        held: [
          'The reavers are between you and the gap, and they are not moving aside: not for anything less than all your silver.',
          'Two of them step into your way, not hurrying. Nobody goes through without paying.',
          'They close up across the gap as you come, and the big one shakes his head. "Pay, or go round."',
        ],
        slip: [
          'You walk in among them, near enough to count their teeth, and not one of them so much as blinks. By the time the word lets go of them you are out of the far end of the gap, and what they shout after you does not follow you either.',
          'You go by them while the word holds them, close enough to take the kettle off their fire if you wanted to. Behind you, when it lets go, there is a great deal of shouting, and none of it comes after you.',
        ],
        open: ['The last of the reavers goes down, and the gap is open.', 'The last of them is down. Nobody holds the gap now.', 'The reavers are beaten, and the way through is yours.'],
        far: [
          'Somebody has a fire going at the foot of it, %s.',
          'Smoke goes up from the foot of it, %s, where somebody has made a camp.',
          'There are people in a gap in it, %s, sitting round a fire with their weapons by them.',
          'A kettle is steaming over a fire at the foot of it, %s, and there are men round it.',
        ],
        // What they hold it for is what anybody going through is carrying, and they will take it as a toll.
        toll: {
          on: ['buy toll', 'give toll', 'buy reaver', 'buy bandit', 'buy work', 'give work', 'give work reaver', 'give work bandit', 'buy toll reaver', 'buy toll bandit', 'give toll reaver', 'give toll bandit', 'buy work reaver', 'buy work bandit', 'buy gap', 'buy', 'ask toll', 'price', 'price *'],
          offer: 'pay the toll',
          keeper: 'tollman',
          ask: 'A hand comes out, palm up. "All of it. Every coin you have. Then you walk through, and we never saw you." You have %n silver.',
          short: '"%o." He does not look at it. He is looking at your purse, and he has a good eye. "You\'ve %n in there. All of it, or go round."',
          paid: 'You put your purse in the hand. It is weighed without being opened, and a head jerks at the gap. "Go on, then. Nobody comes back through to pay twice." They take up their things and go off along the foot of the wall, to wait somewhere else for somebody else.',
          broke: 'They make you turn out your pack, and there is nothing in it at all. "Nothing," says the big one. "Then you\'re no use to us, and you\'re not going through." He thinks. "Go round."',
          brokeHas: 'They make you turn out your pack: %g. The big one stirs it with his boot. "We can\'t eat any of that, and nobody out here buys it. Silver, or go round."',
          // Talked to rather than paid. Only one thing gets anybody through for nothing: having
          // carried one of their own home.
          answers: [
            { on: ['ask reaver ragna', 'ask bandit ragna', 'ask reaver sledge', 'ask bandit sledge'], if: RAGNA_HOME, free: true, say: 'At the name the hand that was out for your purse goes down.\n\n"Toft," says one of the others. "That\'s the old man\'s mother. From Thorn Dell. They walked her in at the ford, and half the village came out and carried stones for her." He looks at you a while. "That was you."\n\nNobody says anything else. Then the big one jerks his head at the gap. "Go on through. Keep your silver. And if anybody asks, you paid." They take up their things and go off along the foot of the wall, without looking back.' },
            { on: ['ask reaver ragna', 'ask bandit ragna', 'ask reaver sledge', 'ask bandit sledge'], if: WAITING, free: true, say: 'At the name the hand that was out for your purse goes down. "They\'re taking her home?" Nobody says anything for a while. Then the big one jerks his head at the gap. "Go on through. Keep your silver." They take up their things and go off along the foot of the wall.' },
            { on: ['ask reaver ragna', 'ask bandit ragna', 'ask reaver sledge', 'ask bandit sledge'], if: [since('bier.fought')], say: 'At the name the hand closes. "We heard about the sledge at Thorn Dell," he says. "All of it. And be glad all of it is all we want."' },
            { on: ['ask reaver ragna', 'ask bandit ragna'], say: '"Never heard of her." The hand stays where it is.' },
            { on: ['ask reaver key', 'ask bandit key', 'ask reaver eldmark', 'ask bandit eldmark', 'ask reaver door', 'ask bandit door'], say: 'His hand goes to the iron key on the thong at his neck, the way a tongue goes to a sore tooth. "Eldmark," he says. "It still turns. There\'s nothing on the other side of it worth the walk." The hand comes out again, palm up. "All of it."' },
            { on: ['ask reaver gorm', 'ask bandit gorm', 'ask reaver grain', 'ask bandit grain'], if: [{ flag: 'thieves.farm' }], say: '"The farmer took them in? For halves?" He looks at the others, and something goes across his face and is put away again. "Then he\'s a fool, and they\'re lucky. We had a field. The cold came and sat down in it." The hand comes out again. "All of it."' },
            { on: ['ask reaver gorm', 'ask bandit gorm', 'ask reaver grain', 'ask bandit grain', 'ask reaver village', 'ask bandit village', 'ask reaver thane', 'ask bandit thane'], say: '"Hollowmere." He says it as if it were a long word. "There\'s a farmer there with three ewes and one fire. We\'ve all got a story like his." The hand comes out again. "All of it."' },
            { on: ['give ring reaver', 'give ring bandit', 'give ring'], if: [{ has: 'ring' }], say: 'He looks at the ring a long while, and does not touch it. "Thane," he says, the way you say the name of somebody who has died. "We had one of those, once, at home. Brass is no good to me." The hand comes out again. "The silver."' },
            { on: ['give ring reaver', 'give ring bandit', 'give ring'], say: 'He looks at your bare hand, and then at your purse. "Silver," he says.' },
            { on: ['haggle', 'haggle reaver', 'haggle bandit', 'haggle toll', 'haggle work', 'haggle reaver toll', 'haggle bandit toll'], say: '"Half?" He looks round at the others, and they laugh, not unkindly. "Half gets you halfway through the gap. We tried haggling with the cold, once. All of it."' },
            { on: ['give * reaver', 'give * bandit'], say: 'He does not look at it. "Silver," he says.' },
          ],
        },
      },
      {
        id: 'pack',
        life: [['wolf', 'wolf', 'wolf'], ['wolf', 'wolf', 'wolf', 'wolf'], ['wolf', 'wolf', 'wolf', 'wolf', 'wolf'], ['wolf', 'wolf', 'wolf', 'wolf', 'wolf']],
        first: ['Wolf', 'Grey', 'Fang', 'Howling', 'Den'],
        look: [
          'A narrow gap goes %s through the wall here, and something has made its den in the throat of it. The snow is trodden flat and spotted with old blood, and there are bones. Whatever goes through the wall this way has to go by that den, and whatever lives in it has learned so.',
          'The way %s through the wall is a crack in the rock, no wider than a cart, and a pack lies up in it. They have learned that whatever crosses the wall here comes this way, and they wait for it.',
          'A gap goes %s through the wall, and it stinks of wolf. The snow in the mouth of it is churned, and there are bones in the drifts, gnawed white.',
        ],
        beaten: [
          'A narrow gap goes %s through the wall here. Something denned in the throat of it, and nothing does now. There are bones.',
          'The crack goes %s through the wall, and nothing waits in it now but bones.',
          'The gap goes %s through the wall. It still smells of wolf, and that is all.',
        ],
        mark: 'bones',
        held: [
          'They will not let you by. Every time you make for the gap, something with teeth is there first. Nothing on two legs is quicker than a wolf, while the wolf can move.',
          'The pack closes up across the gap as you come, heads low. There is no way past them that does not go through them.',
        ],
        slip: [
          'You walk through between them. The nearest of them follows you with its eyes, and nothing else of it can. As you come out of the far end of the gap the word lets go of them, and behind you something howls, and is answered. Nothing comes after you. They keep the gap; they do not keep you.',
          'You go up the gap through the middle of the pack while the word holds them, so close that you could put a hand on a grey back. When it lets go you are through, and they are left snapping at the place where you were.',
        ],
        // Got to with none of them in reach, or none that is any use for the moment.
        outrun: [
          'You are into the gap with nothing on your heels but noise, and you do not stop running until it is all behind you. They keep the gap. They do not keep you.',
          'You go up the gap with your cloak in one hand and your teeth shut. Something snaps, a long way too late. When you look back they are standing in the mouth of it, watching you go.',
        ],
        how: 'You could beat them, or throw them enough meat, or stop them for long enough to get clear of them.',
        open: ['Nothing is left alive in the gap. The way through the wall is open.', 'The last of the pack is down, and the gap is open.'],
        far: [
          'Something howls at the foot of it, %s, and is answered.',
          'There are wolves in a gap in it, %s: you can see them moving.',
          'Ravens are going up and down over a gap in it, %s, the way they do over a den.',
        ],
      },
    ],
  },
  text: {
    deadRoad: [
      'Many feet have crossed this snow, slowly, every one of them going the same way: north. None of the tracks comes back.',
      'A broad trail has been trodden through the snow here by a great many people walking one behind another. It goes north, and nobody has come back down it.',
      'The snow is scuffed into a trail by feet that dragged. It runs north. Nothing on it is going the other way.',
      'Tracks cross the snow here, a few at a time and a great many altogether, and every one of them points north.',
      'The way north has been walked flat here by people who did not lift their feet.',
      'Rag, and frozen leather, and a button: they have been walking north through here for a long time.',
      'A furrow goes north through the snow, as wide as a cart, worn by people in no hurry.',
      'North again, the same as before: all those feet, and not a heel mark pointing back.',
      'You cross the way the dead go. It is easy walking, and you do not care for it.',
      'There is a road here that nobody made: only feet, year on year, all of them north.',
      'Here and there beside the trodden way lies a thing somebody dropped, and did not stop for. The way goes north.',
    ],
    deadTrack: [
      'Boots, and feet bound up in rags, and bare feet: a great many of them, and some of them small. Every one is going north. Not one comes back.',
      'You follow the tracks north a while.' + once('deadtrack', ' They do not turn aside for anything.', ' They do not turn aside for anything, not for a drift or a rock or a fallen tree; they go over it, or through it, and on.'),
    ],
    wallDead: {
      seen: 'At the foot of the wall the dead are standing, close together, with their faces to the rock, the way people wait at a door that has not been opened yet. None of them turns round.',
      restedSeen: 'At the foot of the wall the dead have sat down where they stood, with their faces to the rock, like people at the end of a long wait who have been told they need not wait any more.',
      look: 'Men and women, old and young, in the clothes they died in, with frost in their hair. Every one of them stands with its face to the wall, as near to it as it can get, as if the rock were a door.' + once('walldead', '', ' You walk the length of them. Not one of them turns its head.') + ' Whatever they came here for, they are nearer to it than they are to you.',
      rested: 'They have sat down at the foot of the wall where they stood, with their faces to the rock and their hands in their laps. The frost is going out of their hair. They do not look as if they mean to get up again.',
      nouns: ['wight'],
      seed: 9,
      on: ['attack wight', 'push wight', 'pull wight', 'take wight', 'talk wight', 'pet wight', 'shout', 'shout wight'],
      // The sun's name, said along the wall.
      word: 'sol',
      said: 'SOL. For a moment it is noon along the foot of the wall, and the dead lean into the rock as if the light were a wind at their backs. When the word has gone, they are standing as they stood.',
      saidRested: 'SOL. The light lies along the wall for a moment, on a row of the dead sitting with their hands in their laps. Not one of them looks up.',
      tried: 'You take the nearest of them by the shoulder and try to turn it round. It is like trying to turn a post. When you let go, it is facing the rock again, as near to it as it can get.',
      restedTry: 'They have sat down, and they have earned it. You let them be.',
    },
    deadRestSeen: [
      'One of the dead has sat down here, at the side of the way, facing north, and does not get up as you pass.',
      'One of the dead is sitting here with its hands in its lap and its face to the north. It lets you go by.',
      'A dead walker has stopped here and sat down, and is not going to walk any further.',
      'Somebody long dead is sitting here, looking north. They do not turn round.',
    ],
    deadRest: 'One of the dead, sitting where it stopped, with its back against a drift and its face to the north: the way it was going. It does not get up.' + once('deadrest', '', ' It has the look of somebody who walked a long way to hear a thing, and has heard it.'),
    deadRestNouns: ['wight'],
    pines: {
      first: ['The Hollow', 'The Crowding', 'The Silent', 'The Leaning', 'The Black', 'The Winter', 'The Listening', 'The Wolf', 'The Hare', 'The Owl', 'The Deep', 'The Fox', 'The Raven', 'The Snow-Bent', 'The Long'],
      second: ['Pines', 'Wood', 'Stand', 'Thicket', 'Boughs', 'Firs', 'Holt', 'Grove', 'Shaw', 'Brake'],
      look: [
        'Pines on every side, their lower boughs bowed to the snow.',
        'A stand of old firs. The snow under them is pocked where their loads have fallen.',
        'Pines, close together, and dark between the trunks.',
        'Pinewood. Under the trees the snow is shallow and full of needles; between them it is up to the knee.',
        'Tall pines, standing well apart. The wind gets in among them, and the whole wood creaks.',
        'A wood of young firs, all of a height, with black stumps among them.',
        'Old firs, hung with long grey lichen.',
        'Pines' + once('squirrel', ', with the husks of their cones scattered over the snow under them.', ', with the husks of their cones scattered over the snow under them, and small tracks running from trunk to trunk. A squirrel has been busy here.'),
      ],
      lookFar: [
        'Tall dark firs. It is a good deal quieter in here than outside.',
        'Thin black pines, growing closer together than they should.',
        'Big pines, older than anything in the valley, with a long way between them.',
        'Firs, thick overhead. Very little light gets down between them.',
        'Pinewood, with a smell of resin, and a bough creaking somewhere out of sight.',
      ],
    },
    open: {
      first: ['The White', 'The Long', 'The Bare', 'The Wind-Cut', 'The Empty', 'The Far', 'The Crow', 'The Blind', 'The Hungry', 'The Wide'],
      second: ['Reach', 'Fell', 'Field', 'Shoulder', 'Waste', 'Mile', 'Lea', 'Flat', 'Moor'],
      look: [
        'Open snow, scoured into ridges by the wind. There is nowhere to hide here.',
        'A wide white fell under a wide sky.',
        'Bare ground, drifted smooth, with mountains a long way off.',
        'A long slope of snow with the wind going over it, lifting the loose snow and laying it down again a little further on.',
        'A shallow bowl of snow among low hills, so quiet that you can hear the snow settle.',
        'Moorland under the snow. Here and there a tuft of dead heather pokes through.',
        'High open ground, where the country goes on in folds, white on white, further than you would want to walk.',
      ],
      lookFar: [
        'Open fell, and a wind with nothing in its way.',
        'A wide empty moor. Whatever is out here can see you as well as you can see it.',
        'High bare ground. Your own breath is the loudest thing on it.',
        'Broad flat country, with one low ridge after another beyond it.',
        'Rough open ground, all humps and hollows, where you lose sight of your own feet.',
      ],
    },
    mere: {
      first: ['Greywater', 'Stillwater', 'Reedglass', 'Crow', 'Hollow', 'Blind', 'Heron', 'Otter', 'Black', 'Lost', 'Moon'],
      second: ['Mere', 'Pool', 'Flash', 'Water', 'Lough', 'Sump'],
      look: [
        'A pond lies frozen in a dip of the ground.',
        'Ice, milky as a blind eye, with no tracks at its edge.',
        'A small frozen water, drifted over at the edges. It creaks to itself now and then.',
        'A mere frozen clear. Bubbles hang in the ice a hand down, like beads.',
        'A pool in a hollow of the land. The ice booms once as you come near, deep down, and then is quiet.',
        'A mere, frozen hard and swept bare by the wind.' + once('mere.lines', '', ' Something has scratched long curving lines across it, going round and round.'),
      ],
      lookFar: [
        'Black ice, with cracks running through it like the veins in a leaf.',
        'A wide pool, iced over from shore to shore, and dark underneath.',
        'A mere under thick ice. Now and then it groans, and is answered from the far shore.',
      ],
    },
    ruin: {
      first: ['The Broken', 'The Old', 'The Leaning', 'The Forgotten', 'The Crow-Kept', 'The Last', 'The Fallen', 'The Grey'],
      second: ['Watch', 'Stones', 'Ward', 'Marker', 'Teeth', 'Vigil'],
      look: [
        'Dressed stone, squared and fitted, sticking up out of the snow.' + once('ruin.cut', '', ' Whoever cut it took a great deal of trouble.'),
        'Something was built here once. What is left of it stands knee-deep in the snow.',
        'Fallen stonework, half under the snow. Whoever built here meant to stay.',
        'A ruin. The frost has been taking it apart a stone at a time, and has most of the way still to go.',
      ],
      lookFar: [
        'Old squared stones, too heavy for anybody to have stolen.',
        'Somebody had a stronghold here. The weather has it now.',
        'Broken stonework, with lichen in every joint of it.',
      ],
    },
    camp: {
      first: ["Cutpurse", "Reaver's", 'Ash', "Wolf's-Head", 'Smoke', "Thief's", "Raider's", 'Bone', "Crow's"],
      second: ['Hollow', 'Camp', 'Rest', 'Fire', 'Dell'],
      look: [
        'A camp in a fold of the ground: hide tents, a fire, and the smell of people who have not washed in a long while.',
        'Tents, a fire pit, gnawed bones.' + once('camp.eat', '', ' Whoever lives here does not grow what they eat.'),
        'A rough camp. Its owners heard you coming a long way off.',
        'Tents pitched in the lee of the ground, with the fire between them kept high.',
      ],
      lookFar: [
        'A camp, with the tents set close together, and somebody always looking out.',
        'A big smoky fire, and round it tents patched with whatever came to hand.',
        'Tents and a fire. Somebody has been here long enough to wear paths between them.',
      ],
    },
    crags: {
      first: ['The Grey', 'The Split', 'The Raven', 'The Frost-Bit', 'The Hungry', 'The Bare', 'The Bear', 'The Eagle', 'The Broken', 'The High'],
      second: ['Crags', 'Teeth', 'Tor', 'Scar', 'Knuckles', 'Shelf', 'Stair', 'Jaw'],
      look: [
        'Bare rock breaks out of the snow here in grey teeth, taller than a house. The wind has scoured the ground between them.',
        'Crags. Their ledges hold a little snow and a great many shadows, any one of which might have something in it.',
        'The ground rises into split and tumbled rock, and something has made a den in it: you can smell it.',
        'Rocks stand up out of the snow' + once('crag.fist', ' in a row.', ' like the knuckles of a buried fist.'),
        'A tumble of grey rock, split by the frost into blocks as square as if they had been cut. Ice hangs in the cracks.',
        'Crags, and the wind going through the gaps between them in two notes, one high and one low.',
      ],
      lookFar: [
        'Black rock, piled up in shelves, with a line of shadow under each.',
        'Sharp grey rocks, close together. You could lose somebody among them.',
        'Rocks lie about here where they came down from the heights, the big ones furthest.',
      ],
    },
    deadwood: {
      first: ['The Dead', 'The Drowned', 'The Ashen', 'The Bone', 'The Hanging', 'The Pale', 'The Grey', 'The Burnt', 'The Whispering', 'The Widow'],
      second: ['Wood', 'Stand', 'Copse', 'Trees', 'Thicket', 'Grove', 'Holt'],
      look: [
        'Every tree here is dead: bare trunks, bare limbs, bark gone grey. Nothing sings in them.',
        'A wood that died standing. The snow lies on the branches in thin lines, like chalk on a slate.',
        'Dead trees, and no sound in them at all.',
        'Dead trees, stripped of their bark by the wind and worn smooth, like wood the sea has had.',
        'Trees that died all at once, by the look of them, and are still standing.',
      ],
      lookFar: [
        'Dead trunks, grey as bone, with nothing growing between them.',
        'A dead wood. The branches click together when the wind blows.',
        'Bare dead trees. There is not a nest in any of them.',
      ],
    },
    shrine: {
      first: ['The Quiet', 'The Old', 'The Kept', 'The Listening', 'The Still', 'The Grey', 'The Silent', 'The Watching'],
      second: ['Ring', 'Stones', 'Circle', 'Hallow', 'Moot'],
      look: [
        'A ring of low stones stands here with a cairn in its midst. The snow inside the ring is unmarked. Nothing has crossed it but you.',
        'Standing stones in a rough circle. The wind drops as you come near, the way talk stops in a room.',
        'Somebody raised these stones and heaped that cairn' + once('shrine.sprig', '.', ', and somebody still comes: there is a sprig of pine laid on top, fresh.'),
        'A ring of stones on a rise, each about the height of a sitting man, with a cairn in the middle. People leave things here.',
      ],
      lookFar: [
        'Old stones in a ring, sunk deep, and a cairn that people have been adding to for a long time.',
      ],
    },
    steading: {
      first: ["Trapper's", 'The Lone', 'The Last', 'Smoke-Hole', 'The Lee', 'The High', 'The Cold', 'The Far'],
      second: ['Steading', 'Croft', 'Hut', 'Hold', 'Garth'],
      look: [
        'A single hut of logs stands here, a long way from any other roof, with a woodpile against its wall.',
        'One hut, one woodpile, one barrel' + once('hut.built', ', and nothing else for a long way.', ': all that somebody thought worth building, this far out.'),
        'A steading, small and stubborn, where the path gives out.',
      ],
      lookFar: [
        'A log hut stands here on its own. It is a long walk to the next one.',
        'A hut, low and square, with its back to the wind.',
      ],
    },
    pass: {
      first: ['Wind', 'High'],
      second: ['Gap', 'Hause', 'Nick', 'Gate', 'Pass', 'Notch', 'Throat'],
      look: [
        'The wall is broken here, and the snow in the gap has been packed hard by traffic.',
        'A cold wind comes through the gap in the wall without ever stopping, the way water goes through a sluice.',
        'There is a gap in the wall here no wider than a cart, with rock on both hands of it. A shout in it would come back to you off the stone.',
      ],
    },
    scarp: [
      'To the %s the land goes up in a wall of grey rock, sheer and glazed with ice, higher than the tallest pine.',
      'The wall of rock closes off the %s, grey and sheer, with ice hanging down its face.',
      'To the %s is the wall, as it has been for miles.',
      'The wall stands to the %s, too steep to hold snow.',
    ],
    scarpGap: 'A gap goes through it to the %s.',
    scarpWay: 'There is a gap through it %s.',
    scarpRound: ' The nearest way through it is %s.',
    scarpGate: 'Two towers stand in it, %s.',
    scarpLook: 'Grey rock, sheer, glazed with ice where meltwater has run down it and frozen. It runs on out of sight both ways, and you can see no way up it.',
    scarpLookPass: 'Grey rock, sheer, glazed with ice where meltwater has run down it and frozen. It runs on out of sight both ways.',
    scarpClimb: 'You get a hand on the rock, and then a foot, and then the ice decides the matter for you. You sit in the snow at the bottom of it and think kindly of passes.',
    followed: 'What saw you back there has come on after you, following your track.',
    shaken: 'Whatever was after you stops short of this place, and after a while it turns away.',
    deadTurn: 'Behind you, the dead have stopped coming. They stand a while where your track goes, and then they turn north again, the way they were going before you crossed it.',
    valley: {
      first: ['The Low', 'The Long', "Drovers'", "Shepherd's", 'The Sledge', 'Alder', 'Rowan', 'Birch', 'The Peat', "Hayward's", 'The Common'],
      second: ['Lane', 'Way', 'Track', 'Bottom', 'Brow', 'Holm', 'Path', 'Road'],
      look: [
        'A stretch of the valley between one place and the next. The snow is trodden into a path by boots and sledge-runners, all of them on their way somewhere else.',
        'Nobody lives here, but everybody passes through. The path is wide and packed hard, the way paths are that are walked every day.',
        'Quiet country between places with names. Wolf tracks cross the path now and then. They do not follow it.',
        'The valley floor, drifted deep on either side of a beaten path. The wind has been at the drifts, and somebody has been at the path with a shovel since.',
      ],
      snow: [
        'Trodden flat on the path and knee-deep either side of it.',
        'Snow, marked with boots, runners and the odd hoof, all going one way or the other along the path.',
      ],
      sky: [
        'The mountains round the valley, the same ones Hollowmere has looked at for as long as there has been a Hollowmere.',
        'A low sky over the valley, with more snow in it.',
      ],
      trees: [
        'Pines, heavy with snow.',
        'Dark boughs, white loads, and now and then the thump of one letting go.',
      ],
    },
    road: 'The path runs %s.',
    crossroads: 'Two paths cross here. %s.',
    crypt: {
      first: ['The Low', 'The Sealed', 'The Cold', 'The Forgotten', 'The Drowned', 'The Nameless'],
      second: ['Vault', 'Crypt', 'Undercroft', 'Cellar', 'Hollow'],
      look: [
        'A vault under the old tower, and older than the tower. Niches line the wall. Something is heaped in the far corner, and a rune cut in the wall gives a little green light. At the back a stair goes on down.',
        'The stair comes down into a low chamber of coffins and dust, and goes on down out of the back of it.' + once('crypt', '', ' Whoever built the tower built it on top of this, and knew what they were sitting on.'),
        'A burial vault. The air has not moved in a long time' + once('crypt', '.', ', and resents being asked to.') + ' Grave-goods glint at the far end, under a rune that glows like rot; and short of them a stair goes on down.',
      ],
    },
    snow: [
      'Snow, to the knee and deeper in the drifts. It squeaks underfoot.',
      'Clean snow, and small tracks across it going about their own affairs.',
      'The crust holds for one step in three. The other two, you go in to the shin.',
    ],
    sky: [
      'Mountains you have no names for, under a low grey sky.',
      'The peaks out here are sharper, as if nobody had got round to wearing them down.',
      'A long way off, a line of white summits. They do not get any closer.',
    ],
    trees: [
      'Pines, heavy with snow.',
      'Big old pines, with no axe-marks on any of them.',
      'Dark boughs, white loads, and now and then the thump of one letting go.',
    ],
    unfit: ['What lives past this wall is a match for you, and a little over. Go through ready for it, or come back stronger.', 'The tracks in the mouth of the gap were made by nothing you have ever fought, and beaten. You are not up to the country past this wall. Come back stronger.'],
    fellUnfit: 'You were a long way out past what you are up to yet. Come back stronger.',
    deep: [
      'The tracks in the snow on this side of the wall are bigger.',
      'There is less to hear on this side of the wall.',
      'On this side of the wall the wind has a longer run at you.',
      'The hills are further apart on this side of the wall.',
      'Nobody comes to this side of the wall for firewood.',
    ],
    pond: 'A pond, frozen over.',
    boulders: 'Boulders under caps of snow, where the ice left them.',
    trodden: 'A path trodden into the snow.' + once('path.made', '', ' Whoever made it comes this way more than once.'),
    woodpile: 'Split logs, stacked against the wall.',
    woodpileLeft: 'Split logs, stacked against the wall' + once('woodpile.left', '.', ' by somebody who did not stay to burn them.'),
    barrel: 'A water barrel, frozen solid.',
    tower: 'A tower with its top broken off.' + once('tower.guarded', '', ' Whoever it guarded against has long since stopped coming, or arrived.'),
    stones: 'Old stones' + once('stones.reason', ', set upright, with a rune cut in each.', ', set upright by someone with a reason, and a rune cut in each.') + ' None of them is a word you know.',
    leave: {
      ask: parts(
        ['"To go?" They look at each other. ', '"Go? What, from here?" Nobody gets up. ', 'They talk it over among themselves, not very quietly. ', '"Is that all you came for?" Somebody laughs. ', 'Nobody speaks for a while. Then one of them shrugs. '],
        ['"%D silver, and it\'s yours.', '"Make it %d silver, and you can have it.', '"%D. Silver, and counted out.', '"For %d silver, we were never here.'],
        [' One snowdrift\'s much like another."', ' It was only ever somewhere to sit down."', ' There\'s nobody left round here to rob, anyway."', ' We don\'t get attached."', ' It lets the wind in on three sides."', ' You\'ll be sorry you asked, when you\'ve slept here."', ' The mice go with it."'],
      ),
      askOne: parts(
        ['"To go?" He thinks about it. ', '"Go? What, from here?" He looks about him. ', 'He rubs his chin for some time. ', '"Is that all you came for?" He nearly laughs. ', 'He says nothing for a while. Then he shrugs. '],
        ['"%D silver, and it\'s yours.', '"Make it %d silver, and you can have it.', '"%D. Silver, and counted out.', '"For %d silver, I was never here.'],
        [' One snowdrift\'s much like another."', ' It was only ever somewhere to sit down."', ' There\'s nobody left round here to rob, anyway."', ' I don\'t get attached."', ' It lets the wind in on three sides."', ' You\'ll be sorry you asked, when you\'ve slept here."', ' The mice go with it."'],
      ),
      short: '"%D silver," you are told again, "and you\'ve not got it."',
      paid: parts(
        ['You put down %d silver where they can see it, and stand back. '],
        ['It is counted twice. ', 'One of them bites a coin, out of habit. ', 'It is shared out on the spot, with some argument. '],
        ['Then they pick up what they can carry and go off over the snow, and do not look round.', 'They have done this before: they are packed before you have put your purse away, and gone.', 'Then they are gone, and they have left the pot.', 'They go off a few at a time, and the last of them lifts a hand, not very high.'],
      ),
      paidOne: parts(
        ['You put down %d silver where he can see it, and stand back. '],
        ['He counts it twice. ', 'He bites a coin, out of habit. ', 'He puts it away in three different places. '],
        ['Then he picks up what he can carry and goes off over the snow, and does not look round.', 'He has done this before: he is packed before you have put your purse away, and gone.', 'Then he is gone, and he has left the pot.', 'He goes off, and a good way out he lifts a hand, not very high.'],
      ),
      nobody: 'There is nobody here who would take silver to go.',
      threat: 'You say what is going to happen if this place is not empty by dark. It is heard out with some interest. "He did it better," somebody says, "the last one." Silver, now, might be another matter.',
      lured: 'You throw %s out as far as you can, past them. One of them gets up, and has it, and is off with it; and then they are all off after it. They will be back, but not before tomorrow.',
      luredOne: 'You throw %s out as far as you can. The wolf looks at it, and at you, and goes after it, and keeps going with it. It will be back, but not before tomorrow.',
      luredBear: 'You throw %s out as far as you can. The bear looks at it, and at you, and goes after it in its own time, and lies down over it a good way off. It will be back, but not before tomorrow.',
      luredWanted: 'Unless it comes back to a fire. No beast will lie down where there has been one.',
      nothing: 'There is nothing here to throw meat to.',
      noMeat: 'You have no meat to throw.',
    },
    campQuiet: [
      'A camp with nobody in it. The fire is burning down, the tents hang open, and what was left lying about is there for the snow to cover.',
      'An empty camp. The tents are sagging already, with nobody to beat them clear.',
      'Tents, and nobody in them. A pot stands by the fire with something frozen to the bottom of it.',
      'There was a camp here, and there still is, but for the people.',
      'Nobody is left in this camp. One tent flap goes on slapping.',
      'A deserted camp: a fire nobody is feeding, a boot with no fellow, and hides hung up to dry for no one.',
      'Nobody has stayed to say whose camp this is: some tents, a fire, and a smell of wet hide.',
    ],
    tents: 'A rough camp: hide tents, a fire pit, and a heap of other people\'s things.',
    crag: 'Grey rock, split by frost into blocks and blades.' + once('crag.ledge', '', ' High up, a ledge is littered with small bones.'),
    deadtrees: 'Dead, every one. The bark comes away in your hand like wet paper, and there is frost under it.',
    shrineLook: 'A ring of weathered stones around a cairn. Small things have been left on it' + once('shrine.left', ' over the years.', ' over the years: a bead, a bent coin, a twist of wool.'),
    shrineFar: 'You say a few words. From here the stones do not seem to hear them.',
    hutLived: 'A hut, low and tight, with smoke at the roof-hole.',
    hutEmpty: [
      'A hut with snow drifted against the door. Nobody has lit a fire here this winter. Somebody has been in since, though.',
      'A hut half under the snow, its roof sagging at one end. No smoke, and no tracks to the door but the wind\'s.',
      'An empty hut, shut up against the cold. The woodpile by its wall has not been touched since the first snow.',
    ],
    hutDoorLived: 'You put your head in. One room, one bed, a great many skins, and a smell of smoke and tallow. Its owner would rather talk out here.',
    hutKnock: 'You knock, and stand and listen. Nobody comes. The door moves a little under your knuckles: it is not fast.',
    hutDoorEmpty: parts(
      ['Nobody lives here. There are heights cut in the doorpost, with a name to each, and the lowest was cut last.', 'Nobody lives here. Whoever it was raked out the hearth before they went.', 'Nobody lives here. The bed was made before it was left.', 'Nobody lives here. There is a paler patch on the wall where something used to hang.', 'Nobody lives here. The peg that barred the door is lying behind it.', 'Nobody lives here. Somebody has scratched the days on the wall by the bed, in sevens, and stopped in the middle of one.', 'Nobody lives here. A name was burnt into the beam over the hearth, once, and the soot has nearly had it.', 'Nobody lives here. A string is tied across the corner by the hearth, for drying things on.', 'Nobody lives here. Three names are cut in the side of the bed, and one of them has been cut out again.', 'Nobody lives here. There is a child\'s boat on the sill, with a feather for a sail.', 'Nobody lives here. The floor by the hearth is worn to a hollow, where somebody always stood.'],
      ['', ' Mice have had the straw.', ' It smells of old smoke, and of nobody.', ' There is one cup on the sill, upside down.', ' The latch still works.', ' Nothing has been broken.', ' It is very quiet.'],
      ['', once('hut.in', '', ' They took what they could carry.'), ' It would not take much.', ' The hearth looks sound.'],
    ),
    waymark: [once('waymark', 'A waymark: flat stones piled chest-high, with an arrow scratched on the top one, pointing %s.',
      'A waymark: flat stones piled chest-high, with a rag on a stick. An arrow scratched on the top stone points %s. Under it someone has cut a small kettle, or possibly a helmet.',
      'A waymark: a cairn of flat stones as high as your chest, and a stick in the top of it with a rag tied on, gone grey. On the top stone an arrow is scratched, pointing %s, and beside it what might be a kettle, or a helmet.',
      'Somebody has piled flat stones into a waymark here, chest-high, and stuck a stick in it with a strip of rag the wind has nearly had. The top stone has an arrow cut in it, pointing %s, and under the arrow a little helmet. Or a kettle. Whoever cut it was cold.',
    )],
    chest: [once('chest', 'A small iron-bound chest, half drifted over.',
      'A small chest, half drifted over. Somebody meant to come back for it.',
      'A small iron-bound chest, sunk to its lid in the snow. Whoever left it here left it in a hurry, or meant it to look that way.',
      'A chest with its hasp frozen shut, under a skin of old snow. It has been here a winter at least.',
      'A small chest, wedged in under a lip of snow, out of the wind. Somebody took that much trouble over it, and then no more.',
    )],
    chestOpen: [once('chest.in', 'You break the frozen hasp. Inside: %s silver.',
      'You break the frozen hasp. Inside, %s silver in a rotted purse.',
      'The hasp gives at the second blow. Inside, wrapped in a scrap of oilcloth: %s silver.',
      'You lever the lid up. Inside there is %s silver, loose, and a smell of old leather.',
      'It takes a while to get open. Somebody packed it carefully: %s silver, in a stocking with the toe knotted.',
    )],
    chestKept: [once('chest.kept', 'Their chest: iron-bound, with the snow kicked off it.',
      'Their chest: iron-bound, with the snow kicked off it and the hasp worn bright with opening.',
      'A small chest, put where whoever has the camp can see it, with the snow kicked off it.',
    )],
    chestKeptOpen: [once('chest.kept.in', 'You break the hasp. Inside: %s silver.',
      'You break the hasp. Inside, %s silver in a purse that somebody else made, and somebody else again filled.',
      'Inside, folded into somebody\'s good cloak: %s silver. Nobody here came by any of it honestly.',
    )],
    chestEmpty: 'Empty. You saw to that.',
    chestGoods: 'You break the hasp and lift the lid. Inside: %g, and %s silver.',
    herb: [
      'Frostcaps: small pale mushrooms pushing up through the snow where the ground is sheltered. Halla puts them in her stew, when she can get them.',
      'A cluster of frostcaps, pale as the snow they are pushing up through, in the lee where the wind cannot get at them. Halla will want them for the stew.',
      'Frostcaps, three or four of them, small and pale, keeping close to the ground where it is sheltered. They would not look like much in a bowl, but Halla swears by them.',
    ],
    herbTake: 'You pick the frostcaps and fold them into a rag. They smell of cold earth.',
    bones: [once('bones', 'Old bones, in what is left of a coat, with a pack beside them.',
      'Somebody sat down here to rest and never got up. The snow has kept them tidy. A pack lies under one arm.',
      'Bones, in what is left of a coat, with their back to a drift as if it were a wall. Whoever it was stopped for a breath and is still taking it. Their pack is beside them, strap and all.',
      'Somebody lay down here on their side, knees up, the way you lie down by a fire. There was no fire. Their pack is still under their head.',
    )],
    bonesSearch: 'You ease the pack free, with an apology. Inside: %s silver, ' + once('bones.pack', 'and nothing else worth having.', 'a flint, and a letter the damp has made unreadable. You leave the flint and the letter.'),
    bonesEmpty: 'You have taken what there was. Let them rest.',
    hold: [
      '%s stands in the throat of the gap, and does not come out of it to meet you. It does not need to.',
      '%s stand across the throat of the gap, and do not come out of it to meet you. They do not need to.',
    ],
    noTracks: 'No prints here worth the reading: only your own, and the wind\'s.',
    // Small things' prints, which go nowhere in particular. Whatever else crosses the snow is on a trail (see trails.ts).
    prints: {
      hare: [
        once('hare', 'A hare\'s prints, in fours, a long bound apart.',
          'A hare\'s prints, in fours, a long bound apart: something going somewhere in a hurry, and in no doubt about where.',
          'Hare tracks, looping back on themselves twice, the way a hare does when it thinks it is being followed. Perhaps it was.',
        ),
      ],
      owl: [
        'A hare\'s prints, in fours, a long bound apart, going hard across the open snow.' + once('owl', ' In the middle of it they stop, and the snow either side is brushed smooth.', ' In the middle of it they stop. Either side of the last print the snow is brushed in two long fans, like the strokes of a broom. Nothing goes on from there.'),
      ],
    },
    theirAsh: 'A ring of stones round grey ash. Nobody has fed it today.',
    denKeeps: ['%s keeps to its own ground, and watches you.', '%s keep to their own ground together, and watch you. Nothing has come at you yet.'],
    kill: 'What is left of a red deer, opened up and frozen stiff, with the snow round it trodden pink. Whatever killed it has been at it a day or two, and means to be at it a day or two more.',
    killTake: 'You go down on one knee by the carcass and work fast, with one ear on the trees, and come away with a haunch: frozen hard, and whole, and nobody else\'s now.',
    killTaken: 'There is nothing left on it worth taking. You saw to that.',
    killBusy: 'Not with them at your back.',
    den: 'Bones, dragged in under the overhang and cracked: deer, mostly. Among them a traveller\'s pack' + once('den', '.', ', with the strap still buckled, and a boot.'),
    denSearch: 'You work the pack free of the bones, quickly. Inside' + once('den', ': {purse} silver.', ', under a loaf frozen to stone: {purse} silver in a stocking. The boot you leave where it is.'),
    denEmpty: 'Bones, and an empty pack.' + once('den', '', ' And a boot.') + ' Leave them.',
    wall: 'A length of wall, mortared once, now held up mostly by habit. The courses are dressed and close.' + once('wall.laid', '', ' Whoever laid them did not mean it to be a ruin.'),
    pillars: 'Drums of grey stone, notched round and round with a tally that goes on longer than seems reasonable.',
    stairBelow: 'The stair is behind you, under the arch. That is the only way out, and it goes up.',
    waymarkStone: 'You find a flat stone and set it on top, as others have.',
    shrineGive: 'You put one silver down on the cairn with the rest of it. It looks at home there.',
    shrineTake: 'You leave the offerings where they lie. Some debts are not worth taking on.',
    firstStep: 'You are off the edge of every map but your own, which fills in as you go.',
    stair: 'In the doorway a stair goes down under it, into the dark.',
    stairWalk: 'The stair goes down into the dark under the tower. Walk in at the doorway, if you are going, and take a light.',
    cryptTreasure: 'Grave-goods, heaped where they were left: arm-rings, a cup, coin gone green with age.',
    cryptTake: 'You take what will carry: %s silver in old coin and hack-silver. It is very cold to the touch.',
    cryptTrinket: 'Among the coin your fingers close on something that is not coin: %s.',
    cryptWake: 'The last coin is hardly in your pack when stone grinds on stone behind you. The lids are moving.',
    cryptTrap: 'A flagstone sinks a finger\'s width under your boot, and something old and sharp comes out of the wall at knee height.' + once('crypt', '', ' It has been waiting a very long time to do that, and it has lost none of its enthusiasm.'),
    cryptTaken: 'You have had the best of it. The rest is too heavy, or too closely watched.',
    cryptRune: 'A rune cut into the wall, giving a faint green light. It is not one of the great words. It is a name, perhaps, or a warning.',
    cryptRead: 'You trace the rune, and it gives up a little of what it knows: not a word of power, only a glimpse of how such words are made. You understand the old tongue a shade better than you did.',
    cryptReadAgain: 'It has nothing more to tell you.',
    cryptHeavy: 'The lid weighs more than you do.',
    cryptCoffins: 'Stone coffins and burial niches.',
    cryptWayOut: 'The stair back up to the snow.',
    cryptDeeper: 'Another arch, and a stair going on down. Whoever laid the dead here did not cut it: the steps are square, and wide enough to carry something heavy up, and hardly worn.',
    stairBoth: 'One stair is behind you, and goes up to the snow. The other goes on down.',
    cryptTrapSeen: 'ORUN. The dark gives up its shapes. One flagstone by the far wall sits a finger\'s width proud of the others, and in the wall beside it, at knee height, is a slot that was not cut for a candle.',
    cryptOrun: 'ORUN. The dark gives up its shapes, and none of them is hiding anything. The dead are where they were put. Whatever is down here is not keeping secrets; only grave-goods.',
    placeOrun: {
      shrine: 'ORUN. The ground gives up its prints. Outside the ring go boots and bare feet, in every direction. Not one of the bare feet has ever come inside. The boots do: up to the cairn, and away again, a pair at a time.',
      waymark: 'ORUN. The ground gives up its prints: one pair of boots after another, and winters between them. Each has come as far as the cairn, and gone about looking for a flat stone, and come back with it, and gone off the way the arrow points.',
      camp: 'ORUN. The ground gives up its prints: boots, going out from the fire to the %w, a few at a time and light, and coming home to it a good deal heavier.',
      tower: 'ORUN. The foot of the tower goes clear as ice, and there is the stair, going down under it into the hill: %n floors of it, one below another. There is a good deal more of this tower under the ground than there ever was on top.',
      stones: 'ORUN. The ground goes clear as far down as the footings. They run on under you, squared and close, a long way out past anything that is still standing.',
    },
    cryptTrapStep: 'You step round the flagstone that sits proud of the others.',
    cryptLid: 'VETH. The lid of the nearer coffin shoots off its end and breaks on the floor like a dropped plate. Inside, somebody lies with their hands folded on a heap of old silver. You take it: %s silver. Then the hands unfold.',
    cryptLidDone: 'VETH. The broken lid rocks on the floor, and is still. The coffin has nothing more to give, and nobody left in it to give it.',
  },
};

