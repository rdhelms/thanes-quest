// What lives wild and is nobody's foe, and what can be done about it: watched, followed, read in
// the snow, hunted, snared, fished for under the ice, and sold (see engine/wildlife.ts).

import type { CharDef, Cond, EnemyDef, HabitDef, ItemDef, Rule, WildlifeDef } from '../../engine/types';

// The hours of the day, from first light: day runs to 0.58, dusk to 0.68, night to 0.92, then dawn.
const DAY: [number, number] = [0.97, 0.6];

export const deerHabit: HabitDef = {
  shy: 78,
  flock: true,
  doing: {
    rest: [
      'A red deer is lying up in the lee of the trees with its legs folded under it, chewing. Its head is up.',
      '%s are lying up in the lee of the trees with their legs folded under them, chewing. One of them always has its head up.',
    ],
    move: [
      'A red deer is on the move at a steady walk, the way deer go when they know where they are going.',
      '%s are on the move in single file, at the steady walk of animals that know where they are going.',
    ],
    flee: ['A red deer is bounding away with its white tail up.', '%s are bounding away with their white tails up.'],
    held: ['A red deer stands stopped in the middle of a step, as still as a carving, with frost on its breath.', '%s stand stopped in the middle of a step, as still as carvings, with frost on their breath.'],
  },
};

export const wildEnemies: Record<string, EnemyDef> = {
  hare: {
    id: 'hare', name: 'mountain hare', nouns: ['hare'], ai: 'prey', hp: 2, dmg: 0, speed: 2.9,
    spec: { body: 'hare', skin: 'white', hair: 'white', hairStyle: 'short', tunic: 'white', legs: 'white', boots: 'white' },
    specWhen: [{ if: [{ thaw: 2 }], spec: { skin: 'wood', hair: 'wood', tunic: 'wood', legs: 'wood', boots: 'wood' } }, { if: [{ thaw: 1 }], spec: { hair: 'wood', tunic: 'wood' } }],
    look: 'A mountain hare in its winter white, with black tips to its ears.',
    about: ['A hare is out on the snow, nibbling at whatever pokes through it.', '%s are out on the snow, nibbling at whatever pokes through it.'],
    kills: '',
    death: [{ give: 'hare', took: 'A hare, for the pot, and its skin.' }, { give: 'hareskin' }],
    habit: {
      shy: 34,
      caught: 'hare',
      doing: {
        rest: ['A hare sits tight in its form, white on white. Only the black tips of its ears give it away.', '%s sit tight in their forms, white on white. Only the black tips of their ears give them away.'],
        graze: [
          ['A hare is out on the snow, nibbling at whatever pokes through it.', '%s are out on the snow, nibbling at whatever pokes through it.'],
          ['A hare sits up on its haunches with its ears turning, and then goes back to the heather.', '%s are out feeding, and every so often one sits up on its haunches with its ears turning.'],
          ['A white hare is working along under the bushes, nipping off the twigs.', '%s are working along under the bushes, nipping off the twigs.'],
        ],
        flee: ['A hare is running for its life, jinking as it goes.', '%s are running for their lives, jinking as they go.'],
        move: ['A hare is lolloping along a run it knows.', '%s are lolloping along a run they know.'],
        held: ['A hare is stopped dead, ears flat, as still as a carving.', '%s are stopped dead, ears flat, as still as carvings.'],
      },
    },
  },
  ptarmigan: {
    id: 'ptarmigan', name: 'ptarmigan', nouns: ['ptarmigan'], ai: 'prey', hp: 2, dmg: 0, speed: 1,
    spec: { body: 'bird', skin: 'white', hair: 'ink', hairStyle: 'short', tunic: 'white', legs: 'white', boots: 'white' },
    specWhen: [{ if: [{ thaw: 2 }], spec: { skin: 'wood', tunic: 'wood' } }, { if: [{ thaw: 1 }], spec: { tunic: 'wood' } }],
    look: 'A ptarmigan in its winter white, plump as a loaf, with a black tail and a red comb over the eye.',
    about: ['A ptarmigan is picking about in the snow.', '%s are picking about in the snow.'],
    kills: '',
    death: [{ give: 'ptarmigan', took: 'A ptarmigan, and its feathers.' }, { give: 'feather' }],
    habit: {
      shy: 44,
      flies: true,
      flock: true,
      caught: 'ptarmigan',
      doing: {
        graze: [
          ['A ptarmigan, white but for its black tail, is picking about in the snow.', '%s, white but for their black tails, are picking about in the snow.'],
          ['A ptarmigan is pecking at the buds of something that pokes up through the snow, clucking to itself.', '%s are pecking at whatever pokes up through the snow, clucking to each other.'],
          ['A ptarmigan is walking about on the snow on its feathered feet, as if it owned it.', '%s are walking about on the snow on their feathered feet, as if they owned it.'],
        ],
        fly: ['A ptarmigan is up and away low over the snow, calling like a creaking gate.', '%s are up and away low over the snow, all calling at once like creaking gates.'],
        move: ['A ptarmigan is coming in low over the snow.', '%s are coming in low over the snow.'],
        dig: ['A ptarmigan is digging itself into the snow for the night, scratching and shuffling until only its back shows, and then not that.', '%s are digging themselves into the snow for the night, scratching and shuffling until only their backs show, and then not those.'],
        held: ['A ptarmigan hangs in the air with its wings half open, not moving them.', '%s hang in the air with their wings half open, not moving them.'],
      },
    },
  },
  fox: {
    id: 'fox', name: 'fox', nouns: ['fox'], ai: 'prey', hp: 4, dmg: 0, speed: 2.6,
    spec: { body: 'fox', skin: 'stoneW', hair: 'stoneW', hairStyle: 'short', tunic: 'stoneW', legs: 'brown', boots: 'brown' },
    look: 'A red fox in its winter coat, with a brush as long as itself and a white tip to it.',
    about: ['A fox is mousing: it stands with its head cocked at the snow, listening to something under it.', '%s are mousing, heads cocked at the snow, listening to something under it.'],
    kills: '',
    death: [{ give: 'foxpelt', took: 'You take the pelt.' }],
    habit: {
      shy: 64,
      hunts: 'hare',
      doing: {
        graze: [
          ['A fox is mousing: it stands with its head cocked at the snow, listening, and then jumps and comes down on it with both forefeet.', '%s are mousing, heads cocked at the snow, listening, and then jumping and coming down on it with both forefeet.'],
          ['A fox is nosing along the edge of the drifts, as if it had lost something there.', '%s are nosing along the edge of the drifts, as if they had lost something there.'],
        ],
        hunt: ['A fox is creeping up on a hare with its belly to the snow, a step at a time.', '%s are creeping up on a hare with their bellies to the snow.'],
        carry: ['A fox is trotting off with a hare in its jaws.', '%s are trotting off with a hare between them.'],
        flee: ['A fox is going, quick and low, with its brush straight out behind it.', '%s are going, quick and low, with their brushes straight out behind them.'],
        move: ['A fox is trotting along on business of its own.', '%s are trotting along on business of their own.'],
        held: ['A fox stands stopped with one forefoot lifted, as still as a carving.', '%s stand stopped with a forefoot lifted, as still as carvings.'],
      },
    },
  },
  raven: {
    id: 'raven', name: 'raven', nouns: ['raven'], ai: 'prey', hp: 3, dmg: 0, speed: 1,
    spec: { body: 'bird', size: 1.25, skin: 'stone', hair: 'stone', hairStyle: 'short', tunic: 'stone', legs: 'stone', boots: 'stone' },
    look: 'A raven, big and black and glossy, with a beak like a pick.',
    about: ['A raven is on the carcass, tearing at it, with an eye on you.', '%s are on the carcass, squabbling over it, with an eye on you.'],
    kills: '',
    habit: {
      shy: 50,
      flies: true,
      flock: true,
      doing: {
        graze: ['A raven is on the carcass, tearing at it, with an eye on you.', '%s are on the carcass, squabbling over it, with an eye on you.'],
        circle: ['A raven is going round and round overhead, waiting for you to go.', '%s are going round and round overhead, waiting for you to go.'],
        fly: ['A raven is going off over the trees, croaking.', '%s are going off over the trees, croaking.'],
        move: ['A raven is coming down out of the sky to the carcass.', '%s are coming down out of the sky to the carcass.'],
        held: ['A raven hangs in the air with its wings spread, as still as a carving.', '%s hang in the air with their wings spread, as still as carvings.'],
      },
    },
  },
  // What only one of the countries beyond the wall has (countries.ts).
  elk: {
    id: 'elk', name: 'elk', nouns: ['elk'], ai: 'prey', hp: 16, dmg: 0, speed: 2.3,
    spec: { body: 'deer', size: 1.5, skin: 'brown', hair: 'brown', hairStyle: 'short', tunic: 'brown', legs: 'brown', boots: 'brown' },
    look: 'An elk, as tall at the shoulder as a door, with a long sad face and moss hanging off its antlers.',
    about: ['An elk is stripping the bark off a tree, taller than you are.', '%s are stripping the bark off the trees, taller than you are.'],
    kills: '',
    death: [{ give: 'venison', n: 2, took: 'More meat than you can well carry, and the hide.' }, { give: 'deerhide', n: 2 }],
    habit: {
      shy: 60,
      doing: {
        flee: ['An elk is going off through the trees at a trot, in no great hurry, over things you would have to climb.', '%s are going off through the trees at a trot, over things you would have to climb.'],
        move: ['An elk is walking along by itself, putting its feet down like something on stilts.', '%s are walking along, putting their feet down like something on stilts.'],
        held: ['An elk stands stopped, with a strip of bark hanging out of its mouth.', '%s stand stopped, with bark hanging out of their mouths.'],
      },
    },
  },
  eider: {
    id: 'eider', name: 'eider', nouns: ['eider'], ai: 'prey', hp: 3, dmg: 0, speed: 1,
    spec: { body: 'bird', size: 1.35, skin: 'white', hair: 'ink', hairStyle: 'short', tunic: 'white', legs: 'white', boots: 'white' },
    look: 'An eider, black below and white above, as fat as a cushion, and sitting on the ice as if it were one.',
    about: ['An eider duck is sitting on the ice, talking to itself.', '%s are sitting about on the ice, saying "oo" to each other, like people being told something.'],
    kills: '',
    death: [{ give: 'eiderdown', took: 'A bird, and a great deal of down.' }, { give: 'feather' }],
    habit: {
      shy: 44,
      flies: true,
      flock: true,
      doing: {
        fly: ['An eider is off, low and heavy, all wings.', '%s are off, low and heavy, in a line.'],
        move: ['An eider is coming in low over the ice, with its feet out.', '%s are coming in low over the ice, with their feet out.'],
        held: ['An eider hangs in the air with its neck stuck out.', '%s hang in the air with their necks stuck out.'],
      },
    },
  },
  reindeer: {
    id: 'reindeer', name: 'reindeer', nouns: ['reindeer'], ai: 'prey', hp: 6, dmg: 0, speed: 2.6,
    spec: { body: 'deer', size: 1, skin: 'grey', hair: 'grey', hairStyle: 'short', tunic: 'grey', legs: 'grey', boots: 'grey' },
    look: 'A reindeer, grey as the weather, with feet like snowshoes. They click when it walks.',
    about: ['A reindeer is digging through to the moss with a forefoot.', '%s are digging through to the moss with their forefeet, and clicking as they walk.'],
    kills: '',
    death: [{ give: 'venison' }, { give: 'deerhide', took: 'Venison, and a thick grey hide.' }],
    habit: { ...deerHabit, shy: 70, doing: {
      rest: ['A reindeer is lying down with its back to the wind, chewing.', '%s are lying down with their backs to the wind, chewing.'],
      move: ['A reindeer is going by, clicking.', '%s are going by in a string, all clicking.'],
      flee: ['A reindeer is running with its head up and its legs out sideways.', '%s are running, all as one, like a cloth being pulled off a table.'],
      held: ['A reindeer stands stopped with one foot up.', '%s stand stopped, a whole herd of them, like something set out for a game.'],
    } },
  },
  muskox: {
    id: 'muskox', name: 'musk ox', nouns: ['muskox'], ai: 'prey', hp: 26, dmg: 0, speed: 1.7,
    spec: { body: 'sheep', size: 1.7, skin: 'brown', hair: 'brown', hairStyle: 'short', tunic: 'brown', legs: 'brown', boots: 'brown' },
    look: 'A musk ox: a haystack with a face. It has come here to stand on the warm ground.',
    about: ['A musk ox is standing on the warm ground, steaming.', '%s are standing on the warm ground with their heads together, steaming.'],
    kills: '',
    death: [{ give: 'venison', n: 3, took: 'Meat for a week, and as much hide as you can roll up.' }, { give: 'deerhide', n: 2 }],
    habit: {
      shy: 40,
      flock: true,
      doing: {
        flee: ['A musk ox is off, with its skirts flying.', '%s are off, shoulder to shoulder, with their skirts flying.'],
        move: ['A musk ox is walking along, sweeping the ash with its coat.', '%s are walking along, sweeping the ash with their coats.'],
        held: ['A musk ox stands stopped. It is not easy to tell.', '%s stand stopped. It is not easy to tell.'],
      },
    },
  },
};

export const wildItems: Record<string, ItemDef> = {
  hare: {
    id: 'hare', weight: 2, name: 'hare', nouns: ['hare'], kind: 'food', consumed: true, icon: 'pelt',
    look: 'A mountain hare, skinned, and frozen stiff. A meal, and not a large one. Better cooked, at a fire.',
    use: [{ heal: 8 }, { say: 'You eat what you can of it cold. It keeps you going.' }],
  },
  ptarmigan: {
    id: 'ptarmigan', weight: 1, name: 'ptarmigan', plural: 'ptarmigan', nouns: ['ptarmigan'], kind: 'food', consumed: true,
    look: 'A ptarmigan, plucked and plump, frozen hard. Better cooked, at a fire.',
    use: [{ heal: 6 }, { say: 'You eat it cold, a strip at a time. It is not much, but it is something.' }],
  },
  char: {
    id: 'char', weight: 2, name: 'char', plural: 'char', nouns: ['char'], kind: 'food', consumed: true,
    look: 'A char from under the ice, speckled red along the belly, and frozen as hard as a board. Better cooked, at a fire.',
    use: [{ heal: 10 }, { say: 'You shave it thin with your knife and eat it frozen, the way the fishers do. It tastes of cold water and nothing else, and it fills you.' }],
  },
  foxpelt: {
    id: 'foxpelt', weight: 2, icon: 'pelt', name: 'fox pelt', nouns: ['foxpelt'], kind: 'gear', slot: 'neck', warm: 12, wear: { scarf: 'stoneW' },
    look: 'A fox\'s winter pelt, red and thick, with the brush still on it. Brekka would give silver for it, and so would the smith. Worn round the neck, it keeps the wind off a little.',
    don: [{ say: 'You wind the fox pelt round your neck, brush and all. It keeps the wind off your throat.' }],
  },
  snare: {
    id: 'snare', weight: 1, name: 'snare', nouns: ['trap'], kind: 'misc',
    look: 'A loop on a twist of cord and a peg. Set across a hare\'s run and left through a night, it takes the hare.',
    offer: { label: 'Set a snare', say: 'set a snare', if: [{ wild: 'canSnare' }, { calm: true }] },
  },
  tackle: {
    id: 'tackle', weight: 1, name: 'hook and line', plural: 'hooks and lines', nouns: ['tackle'], kind: 'misc',
    look: 'A bone hook and a long line of twisted gut, wound on a stick. For fishing through the ice.',
  },
};

/** Who lives where, and when; herds; ravens; snares; fishing; and every word of it. */
export const wildlife: WildlifeDef = {
  live: [
    { kind: 'hare', in: { open: 0.35, pines: 0.3, deadwood: 0.3, steading: 0.3, shrine: 0.35, ruin: 0.2, crags: 0.15, mere: 0.25, valley: 0.3 }, n: [1, 2] },
    { kind: 'ptarmigan', in: { open: 0.35, crags: 0.4, mere: 0.2, shrine: 0.2, deadwood: 0.1, valley: 0.12 }, n: [3, 5], hours: [0.94, 0.62] },
    { kind: 'fox', with: 'hare', in: { open: 0.4, pines: 0.4, deadwood: 0.4, steading: 0.4, shrine: 0.3, ruin: 0.3, crags: 0.3, mere: 0.3, valley: 0.2 }, n: [1, 1], hours: [0.5, 0.12] },
  ],
  herd: { kind: 'deer', feed: ['open', 'mere'], shelter: ['pines'], odds: 0.5, n: [2, 4], day: DAY, night: [0.6, 0.97] },
  ravens: { kind: 'raven', n: [3, 5], hours: DAY },
  with: { hare: 'hareskin', ptarmigan: 'feather' },
  snare: { item: 'snare', takes: 'hare', robber: 'fox', wait: 1200, most: 6 },
  fish: { line: 'tackle', catch: 'char', cut: ['hatchet', 'spear'], open: 2400, hour: 400, odds: 0.6 },
  // Signs of what is not to be seen just now, told otherwise in one place than in the next.
  signs: {
    run: [
      'A narrow way is trodden here from bush to bush, no wider than a hand. Something small goes by it every night.',
      'There is a hare\'s run between the bushes, worn smooth.',
      'Something small has a path of its own through here, in under one bush and out from another.',
      'A line of little droppings goes from cover to cover: a hare keeps this way.',
      'Low down, the twigs have been bitten off clean, and a run no wider than your hand goes on past them.',
      'You could follow a hare\'s road here, if you were the size of a hare.',
      'A hare has been along here so often that it has made a gutter.',
      'Under the nearest bush there is a round hollow, the size of a hat, where a hare lies up, and a run going off from it.',
      'A thread of a path goes from one tussock to the next. Nothing bigger than a hare made it.',
      'Tufts of white fur are caught on a thorn, beside a run a hand wide.',
      'There is a run here, hare-wide, and a good deal used.',
      'Two hare runs meet here, and go off together under the scrub.',
      'The hares have a crossing here, bush to bush, by the shortest way.',
    ],
    fish: [
      'Where the wind has swept the snow off the ice, something long and dark goes by underneath, slowly, and is gone.',
      'A shadow slides along under the ice, stops, and slides back.',
      'Under a clear place in the ice there is a fish, hanging quite still, with its nose to the shore.',
      'Down in the ice there is a flick of something silver.',
      'Kneel, and shade your eyes, and you can see weed down there, and something going in and out of it.',
      'A string of bubbles is caught under the ice, and there is another one coming up to join it.',
      'Something bumps the ice from below, gently, and thinks again.',
    ],
    ravens: [
      'To the %w, ravens are going round and round over something.',
      'There are ravens up to the %w, a dozen of them, turning over one spot.',
      'You can see ravens to the %w, not going anywhere, only waiting.',
      'Black specks wheel over the country to the %w: ravens, and something dead under them.',
      'To the %w the ravens have found something.',
      'Ravens drop, one after another, out of the sky to the %w.',
      'To the %w there is a slow wheel of ravens.',
    ],
  },
  words: {
    herdFeedTracks: 'Deer have come and gone this way many times, on one trodden way going %w, toward %s: slots in pairs, a walking pace apart, the new over the old.',
    herdLieTracks: 'Deer have come and gone this way many times, on one trodden way coming in from the %w, from %s: slots in pairs, a walking pace apart, the new over the old.',
    orun: 'ORUN. The snow gives up what has crossed it since it last fell: %s.',
    'iska.hare': 'ISKA. The hare stops dead, ears flat, as still as a hare made of snow.',
    'iska.ptarmigan': 'ISKA. The ptarmigan stop where they are, one with its wings half open, and do not move again.',
    'iska.fox': 'ISKA. The fox stops with one forefoot lifted, as still as a carving of a fox.',
    'iska.deer': 'ISKA. The deer stop in the middle of a step, every one, and their breath hangs white in front of them.',
    'iska.elk': 'ISKA. The elk stops chewing.',
    'iska.eider': 'ISKA. The eiders stop, every one with its beak open, and it is suddenly very quiet.',
    'iska.reindeer': 'ISKA. The clicking stops.',
    'iska.muskox': 'ISKA. The musk oxen stop where they are, which is where they were.',
    'iska.raven': 'ISKA. The ravens stop in the air with their wings spread, and hang there like rags on a line.',
    iskaHole: 'ISKA. The black water in the hole goes white and still, and is ice again.',
    foxCaught: 'The fox comes down on the hare before it can get going, and that is that.',
    watchNotNow: 'There are none about just now. Their prints are, though: they come here, at their own hours.',
    watchFled: 'They are going, and they do not stop to be watched. Anything wild minds a walker more than it minds somebody standing still: keep still, and let them be.',
    watchNone: 'There is no %s here to watch.',
    watchNothing: 'There is nothing about to watch just now but the snow.',
    watchHerdFeed: 'You keep still and watch them a while. They work along the open ground with their heads down, and one of them always has its head up. They feed here by day; as the light goes they walk off %w, on their own trodden way, into %s, to lie up out of the wind for the night.',
    watchHerdLie: 'You keep still and watch them a while. They lie up here in the lee of the trees through the dark, out of the wind; and at first light they get up and go %w, on their own trodden way, to feed on %s.',
    whereHerdFeed: 'They feed here by day; as the light goes they walk off %w, on their own trodden way, into %s, and lie up there out of the wind for the night.',
    whereHerdLie: 'They lie up here at night, in the lee of the trees; at first light they go %w, on their own trodden way, to feed on %s.',
    herdFollow: 'You follow the deer\'s trodden way %w.',
    herdAge: 'New over old: the top prints were made since the last snow, and under them are other days\', and other days\' under those. They come this way every day.',
    whereLook: 'You could watch them, and find out. Their trodden way says they go somewhere at their own hours.',
    whereUnknown: 'You do not know yet. You would have to watch them a while.',
    whereAfar: 'You cannot see it from here.',
    whereHerd: 'The deer that feed on %f (%w) lie up at night in %s.',
    catchLoose: 'Not while it can move. It will not wait for you.',
    catchNo: 'You could. But it would wake up in your arms, and it would not thank you.',
    'catch.hare': 'You walk up to the hare and lift it, like a cup off a shelf. It never knew. The rest of what the word held feels it let go.',
    'catch.ptarmigan': 'You take the ptarmigan up, as you would a pear off a branch. It never knew. The rest of what the word held feels it let go.',
    'catch.fox': 'You could. But a fox held still is still a fox, and it would wake up in your arms.',
    'catch.deer': 'You put a hand on its neck. Under the frost its coat is warm, and you can feel its heart going. When the word lets go of it, it will be gone before it knows you were there.',
    'catch.elk': 'You would need another elk.',
    'catch.eider': 'You take one under your arm. It is all down and no bird. The rest of what the word held feels it let go, and so does this one.',
    'catch.reindeer': 'You put a hand on its neck. The coat is so thick that you cannot find the deer.',
    'catch.muskox': 'You get your arms about a third of the way round, and wonder what you had been going to do next.',
    'catch.raven': 'You leave it hanging there. Nobody eats raven, and nobody who has met one would care to.',
    snareNone: 'You have no snare. A hunter would: Toke, in Hollowmere, or Brekka, who makes them.',
    snareSet: 'You find a hare\'s run, a narrow way trodden into the snow from cover to cover, and set the snare across it on its peg, a fist above the snow. It wants leaving through a night.',
    snareNoRun: 'You set the snare, but you have seen no sign of hares here. You may be setting it for nothing.',
    snareMost: 'You have snares out in %n places already, and that is as many as anybody can walk round in a day. See to one of those first.',
    snareUp: 'You take the snare up again and coil it.',
    snareWait: 'Nothing in it yet. It wants leaving through a night.',
    snareCaught: 'There is a hare in the snare, frozen stiff. You work the loop off it, skin it, and coil the snare.',
    snareRobbed: 'The snare has been sprung, and there is nothing in it but a tuft of white fur. A fox\'s prints go round it twice, and away. You coil the snare.',
    snareEmpty: 'The snare is as you left it. Nothing has come this way. You coil it up again.',
    snareLook: 'Your snare, set across a hare\'s run on its peg.',
    snareLookCaught: 'Your snare, with a hare in it.',
    aboutSnare: 'Your snare is set here.',
    aboutSnareHare: 'There is a hare in your snare.',
    holeLook: 'A hole cut in the ice, a hand and a half across. The water in it is black and very still.',
    holeSkinned: 'A hole cut in the ice, skinned over again. A knock would open it.',
    holeOpen: 'There is a hole in the ice already, with black water in it.',
    cutNoTool: 'The ice is thick here. You would want a hatchet to it, or the word that breaks things.',
    cutBlade: 'You chop a hole in the ice, a hand\'s breadth at a time, until the black water wells up into it.',
    cutVeth: 'VETH. The ice cracks across with a sound like a tree going over, and a round plate of it lifts and tips aside. Black water underneath.',
    cutFlame: 'You hold the flame down to the ice until it runs, and then sinks, and then falls through. Black water wells up in the hole and steams.',
    cutAgain: 'You knock the skin of new ice off the hole. Black water again.',
    fishNoIce: 'There is no ice here to fish through.',
    fishNoWater: 'There is no water here to fish in.',
    cutNoIce: 'There is no ice on it to cut.',
    fishCatchOpen: 'You take your boots off, and wade out to your knees, and work the line for an hour with the water going round your legs. Then the line goes heavy: a char, fat and speckled red, and a good deal livelier than they are in the winter.',
    fishNoneOpen: 'You wade out to your knees and work the line for an hour. Nothing. Something jumps, further out, where you were an hour ago.',
    fishNoHole: 'You would have to get through the ice first.',
    fishNoLine: 'You have no hook and line. Halla keeps one at the inn in Hollowmere, and Brekka sells them.',
    fishCatch: 'You sit by the hole and work the line for an hour, and your hands go numb. Then the line goes heavy: a char, fat and speckled red, out onto the ice, where it stiffens almost at once.',
    fishNone: 'You sit by the hole for an hour and work the line. Nothing. The cold gets into you instead.',
    cookNoFire: 'You would want a fire for that.',
    cookNothing: 'You have nothing to cook.',
    'cook.hare': 'You roast the hare on a stick over the fire, and eat it hot. The warmth goes all the way down.',
    'cook.ptarmigan': 'You roast the ptarmigan over the fire, and eat it hot, bones and all. The warmth goes all the way down.',
    'cook.char': 'You lay the char on a hot stone at the edge of the fire until the skin crackles, and eat it hot. The warmth goes all the way down.',
    'cook.venison': 'You cut steaks off the haunch and sear them over the fire, and eat until you cannot. The warmth goes all the way down.',
    journal: 'What lives wild:',
    journalHerd: 'Deer feed on %f by day, and lie up at night in %s.',
    journalSnare: 'A snare set at %s (%w).',
    'scent.hare': 'hare',
    'scent.ptarmigan': 'ptarmigan',
    'scent.fox': 'fox',
    'scent.raven': 'carrion',
    'scent.deer': 'deer',
    'scent.elk': 'elk',
    'scent.eider': 'duck',
    'scent.reindeer': 'reindeer',
    'scent.muskox': 'musk',
  },
  watch: {
    elk: 'You stand still, and it goes on eating. It pulls a branch down, strips it from one end to the other, and lets it go. It looks at you once, over your head.',
    eider: 'You watch them a while. Every so often one of them pulls a beakful of down out of its own chest and tucks it under itself. There is loose down along the edge of the ice, for anybody who wants it.',
    reindeer: 'You watch them dig for moss. Some of them have only one antler, and one has none and looks the better for it. The rest are lying about on the moor somewhere.',
    muskox: 'You watch them stand. When the wind changes, they all turn round.',
    deer: 'You keep still and watch. They graze with their heads down, and one of them always has its head up. Deer keep two places, one to feed in by day and one to lie up in at night, and go between them by the same way.',
    hare: 'You stand stock still and watch it. It does not move a whisker. A hare sits out the day in its form, trusting its coat, and comes out at dusk to feed; and it goes the same ways every night. A snare set on its run would take it.',
    ptarmigan: 'They peck along, talking to each other in small clucks, and never stray far apart: if one goes, they all go. They trust their colour more than their wings. They feed by day; at dusk they dig themselves into the snow, and sleep under it.',
    fox: 'It hunts by ear: head cocked, quite still, and then a high leap and both forefeet down into the snow. Where there are hares, there is a fox, from late in the day and all through the night.',
    raven: 'They go where something has died, and they find it before anybody else. By day, wherever ravens are going round, there is a kill under them, and whatever made it is not far off.',
  },
  orun: {
    elk: 'an elk\'s great split prints, a long stride apart',
    eider: 'webbed feet, a great many, all going nowhere much',
    muskox: 'round prints as big as plates, close together, and the ash swept smooth behind them',
    herdFeed: 'deer, many times over, coming and going on one trodden way to the %w',
    herdLie: 'deer coming in from the %w at dusk and lying down together, and the hollows they left',
    hare: 'a hare\'s fours, round and round, all over the night\'s snow',
    ptarmigan: 'the stitching of birds\' feet, and hollows dug in the snow where they slept under it',
    fox: 'a fox\'s line, as straight as a thread, crossing the rest',
    raven: 'ravens\' feet, and the brush of their wings',
  },
  journal: {
    elk: 'Elk: in the Tall Woods, by ones and twos. Two hides and a lot of meat, if you can bring one down.',
    eider: 'Eiders: on the Thousand Meres, by day. They have the best down there is.',
    reindeer: 'Reindeer: on the Bare Fells, in herds. They shed their antlers there.',
    muskox: 'Musk oxen: in the Cinder Country, where the ground is warm. They take a good deal of killing.',
    deer: 'Red deer: feed in the open by day, lie up among the pines at night, and keep the same way between.',
    hare: 'Mountain hares: sit tight by day and feed by night, on the same runs. A snare on a run takes them.',
    ptarmigan: 'Ptarmigan: feed in flocks by day; if one goes, all go. At night they sleep under the snow.',
    fox: 'Foxes: hunt the hares, late in the day and through the night.',
    raven: 'Ravens: by day, wherever they are going round, something has been killed.',
  },
};

/** Standing with one of the people who live out in the wild, who buy what the country gives. */
const folk = (id: string): Cond => ({ near: id });

/** What each of them pays for what the country gives, in their own words; and what they will not take. */
const sales: { who: string; item: string; say: string }[] = [
  { who: 'brekka', item: 'foxpelt', say: 'Brekka blows into the fur to see the underwool. "Winter coat. {Price:brekka.foxpelt} silver. They come to my snares, the thieves; it\'s only fair."' },
  { who: 'brekka', item: 'char', say: '"Fish! Now that I haven\'t had since the leaves fell." Brekka gives you {price:brekka.char} silver for it.' },
  { who: 'brekka', item: 'ptarmigan', say: '"{Price:brekka.ptarmigan} silver. It\'ll go in the pot with the rest."' },
  { who: 'ivar', item: 'hare', say: '"Hare. I used to snare these by the dozen." Ivar gives you {price:ivar.hare} silver for it.' },
  { who: 'ivar', item: 'foxpelt', say: 'Ivar runs his thumb against the lie of the fur. "That\'s a good one. {Price:ivar.foxpelt} silver."' },
  { who: 'ivar', item: 'char', say: '"Char! Runa will want half." Ivar gives you {price:ivar.char} silver for it.' },
  { who: 'ivar', item: 'ptarmigan', say: 'Ivar weighs the bird in his hand. "{Price:ivar.ptarmigan} silver."' },
  { who: 'runa', item: 'hare', say: '"I\'ve been living on hare and mushrooms." Runa takes it anyway, and gives you {price:runa.hare} silver.' },
  { who: 'runa', item: 'foxpelt', say: 'Runa turns the pelt over and smells the inside of it. "Sound. {Price:runa.foxpelt} silver."' },
  { who: 'runa', item: 'char', say: '"Fish. Thank you." Runa gives you {price:runa.char} silver, and looks at it as if it were a draught.' },
  { who: 'runa', item: 'ptarmigan', say: '"{Price:runa.ptarmigan} silver, and I\'ll have the feathers off it before you\'re out of the door."' },
  { who: 'odd', item: 'foxpelt', say: 'Odd turns the pelt over. "Fox. {Price:odd.foxpelt} silver. Somebody will want a collar."' },
  { who: 'halla', item: 'hare', say: '"Hare, for the pot." Halla gives you {price:halla.hare} silver for it. "Bring me ten and I\'ll make a stew they\'ll talk about."' },
  { who: 'halla', item: 'ptarmigan', say: '"{Price:halla.ptarmigan} silver. It won\'t go far, but it\'ll go."' },
  { who: 'halla', item: 'char', say: '"Char!" Halla gives you {price:halla.char} silver for it. "Fried, with butter, if there were butter."' },
];

/** The nouns each sale answers to: the item's own, and the ways it might be typed. */
const NAMES: Record<string, string> = { hare: 'hare', ptarmigan: 'ptarmigan', char: 'char|herring', foxpelt: 'foxpelt' };

export const wildRules: Rule[] = [
  // Brekka will not have hare at any price.
  { on: ['sell hare', 'give hare', 'give hare brekka', 'give brekka hare'], if: [folk('brekka'), { has: 'hare' }], do: [{ say: '"Hare?" Brekka looks at it, and then at you. "I\'ve eaten nothing but hare since the leaves fell. Take it to Halla."' }] },
  // A fox pelt is a pelt, but the wolf's is the one meant by "sell pelt" when there is one of each.
  { on: ['sell pelt', 'give pelt'], if: [{ any: sales.map((s) => folk(s.who)) }, { has: 'foxpelt' }, { not: { has: 'pelt' } }], do: [{ cmd: 'sell foxpelt' }] },
  ...sales.map(
    (s): Rule => ({
      on: [`sell ${NAMES[s.item]}`, `give ${NAMES[s.item]}`, `give ${NAMES[s.item]} ${s.who}`, `give ${s.who} ${NAMES[s.item]}`],
      if: [folk(s.who), { has: s.item }],
      do: [{ lose: s.item }, { gold: `+${s.who}.${s.item}` }, { sound: 'take' }, { say: s.say }],
    }),
  ),
  // What she makes for the work: snares, and a hook and line.
  { on: ['buy trap', 'buy trap *'], if: [folk('brekka'), { gold: 2 }], do: [{ gold: -2 }, { give: 'snare' }, { sound: 'take' }, { say: 'Brekka takes down a snare from a bunch of them on a nail. "Two silver. Across the run, a fist off the snow, and come back in the morning. If a fox doesn\'t come first."' }] },
  { on: ['buy trap', 'buy trap *'], if: [folk('brekka')], do: [{ say: '"Two silver. I make them; I don\'t give them away."' }] },
  { on: ['buy tackle', 'buy inscription', 'buy herring', 'buy tackle *'], if: [folk('brekka'), { gold: 3 }], do: [{ gold: -3 }, { give: 'tackle' }, { sound: 'take' }, { say: 'Brekka finds you a bone hook and a hank of gut line, wound on a stick. "Three silver. Cut a hole on a mere, drop it down, and sit. Most of fishing is sitting. Most of it is cold."' }] },
  { on: ['buy tackle', 'buy inscription', 'buy herring', 'buy tackle *'], if: [folk('brekka')], do: [{ say: '"Three silver, for hook and line."' }] },
  // Nearer home: the hunter has a snare he cannot set with one hand, and the innkeeper a line nobody has wetted this winter.
  { on: ['buy tackle', 'buy inscription', 'buy herring', 'buy tackle *'], if: [folk('halla'), { flag: 'halla.line' }], do: [{ say: '"I\'d only the one," says Halla. "Brekka makes them, if you\'ve lost it."' }] },
  { on: ['buy tackle', 'buy inscription', 'buy herring', 'buy tackle *'], if: [folk('halla'), { gold: 3 }], do: [{ gold: -3 }, { give: 'tackle' }, { set: 'halla.line' }, { sound: 'take' }, { say: 'Halla feels along the shelf under the counter and comes up with a hook and a hank of line. "Three silver. The meres are full of char, and nobody\'s been out to one since the cold came. Cut a hole, and sit. I\'ll buy what you catch."' }] },
  { on: ['buy tackle', 'buy inscription', 'buy herring', 'buy tackle *'], if: [folk('halla')], do: [{ say: '"Three silver," says Halla, "and I\'ll buy back whatever you pull up with it."' }] },
  // Cooking with nothing to cook it on.
  { on: ['cook', 'cook *'], do: [{ say: 'You would want a fire for that, out in the country, and something to cook.' }] },
];

/** Brekka's rows for the trade, and the questions only she would answer. */
export const brekkaMenu = [
  { label: 'Buy a snare (2 silver)', say: 'buy snare' },
  { label: 'Buy a hook and line (3 silver)', say: 'buy tackle' },
  { label: 'Sell a fox pelt ({cost:brekka.foxpelt} silver)', say: 'sell foxpelt', if: [{ has: 'foxpelt' }] },
  { label: 'Sell a char ({cost:brekka.char} silver)', say: 'sell char', if: [{ has: 'char' }] },
  { label: 'Sell a ptarmigan ({cost:brekka.ptarmigan} silver)', say: 'sell ptarmigan', if: [{ has: 'ptarmigan' }] },
  { label: 'Snaring hares', say: 'ask brekka about hare' },
];
export const folkMenu = (who: string): { label: string; say: string; if?: Cond[] }[] =>
  sales.filter((s) => s.who === who && who !== 'brekka').map((s) => ({ label: `Sell ${s.item === 'foxpelt' ? 'a fox pelt' : s.item === 'char' ? 'a char' : `a ${s.item}`} ({cost:${s.who}.${s.item}} silver)`, say: `sell ${s.item}`, if: [{ has: s.item }] }));

/** Toke's and Halla's, about the same. */
export const tokeTopics: CharDef['topics'] = {
  trap: [
    { if: [{ flag: 'toke.mended' }, { not: { flag: 'toke.snare' } }], do: [{ give: 'snare' }, { set: 'toke.snare' }], say: '"Have mine. I\'ve gone back to the bow." Toke feels in his coat, and holds out a loop of wire on a peg. "Hares go the same way every night. Find the run, a narrow way trodden in the snow, and set it across. Then leave it a night. If you want more, Brekka makes them."' },
    { if: [{ not: { flag: 'toke.snare' } }], do: [{ give: 'snare' }, { set: 'toke.snare' }], say: '"It takes two hands to set one." Toke feels in his coat with the good one, and holds out a loop of wire on a peg. "Hares go the same way every night. Find the run, a narrow way trodden in the snow, and set it across. Then leave it a night. If you want more, Brekka makes them."' },
    { say: '"Across the run, a fist off the snow, and leave it a night. Brekka makes them, if you want more than the one."' },
  ],
  hare: [{ say: '', do: [{ cmd: 'ask toke about snare' }] }],
  brekka: [{ say: '"Brekka traps, up north, a long way past the last of the farms. She makes snares, and hook and line, and she\'ll buy a skin off you." Toke nods at your map. "The Last Steading. There, or near it."', do: [{ run: 'mark', arg: 'brekka' }] }],
  char: '"Under the ice, on any mere. I\'ve no patience for it. Halla has a line at the inn, if you do."',
  herring: [{ say: '', do: [{ cmd: 'ask toke about char' }] }],
  tackle: [{ say: '', do: [{ cmd: 'ask toke about char' }] }],
};
export const hallaTopics: CharDef['topics'] = {
  char: '"There\'s char under every mere out there. I\'ve a hook and line, if you want it: three silver. Bring me what you catch."',
  herring: [{ say: '', do: [{ cmd: 'ask halla about char' }] }],
  tackle: [{ say: '', do: [{ cmd: 'ask halla about char' }] }],
};
export const tokeMenu = [{ label: 'Snaring hares', say: 'ask toke about snare' }];
export const hallaMenu: { label: string; say: string; if?: Cond[] }[] = [{ label: 'Buy a hook and line (3 silver)', say: 'buy tackle', if: [{ flag: 'hearth.lit' }, { not: { flag: 'halla.line' } }] }];

export const brekkaTopics: Record<string, string> = {
  hare: '"They go the same way every night, like old men to the inn. Look for the run: a narrow way trodden into the snow from one bit of cover to the next. That\'s where the loop goes." She shows you the height with her hand. "Then go away and leave it be till morning."',
  fox: '"Where there\'s hares there\'s a fox, and where there\'s a fox there\'s a snare with nothing in it but a foot." She spits. "I take a fox when I can. The pelt pays for the snares."',
  char: '"Char, under the meres. Cut a hole, drop a line, and sit. It\'s cold work. Most of it is sitting."',
  stag: '"Deer keep two places: one to feed in, out in the open where they can see you coming, and one to lie up in, in the trees out of the wind. Find the way they walk between, and you\'ll find both."',
  raven: '"Ravens going round over the trees means something\'s dead under them. Wolves, as often as not, and still at it. I go and look. Carefully."',
};

/** The rows that offer what can be done here and now, as buttons. */
export const wildOffers: { label: string; say: string; if?: Cond[] }[] = [
  { label: 'Take the hare', say: 'take hare', if: [{ life: 'hare', held: true }] },
  { label: 'Take the bird', say: 'take ptarmigan', if: [{ life: 'ptarmigan', held: true }] },
  { label: 'Watch the deer', say: 'watch deer', if: [{ life: 'deer' }, { calm: true }] },
  { label: 'Watch the hare', say: 'watch hare', if: [{ life: 'hare' }, { calm: true }, { not: { life: 'hare', held: true } }] },
  { label: 'Watch the fox', say: 'watch fox', if: [{ life: 'fox' }, { calm: true }] },
  { label: 'Watch the birds', say: 'watch ptarmigan', if: [{ life: 'ptarmigan' }, { calm: true }] },
  { label: 'Watch the ravens', say: 'watch ravens', if: [{ life: 'raven' }, { calm: true }] },
  { label: 'See to the snare', say: 'check the snare', if: [{ wild: 'snared' }] },
  { label: 'Cut a hole in the ice', say: 'cut a hole in the ice', if: [{ wild: 'canChop' }, { has: 'tackle' }, { calm: true }] },
  { label: 'Break the ice', say: 'cut a hole in the ice', if: [{ wild: 'canVeth' }, { has: 'tackle' }, { calm: true }] },
  { label: 'Fish through the hole', say: 'fish', if: [{ wild: 'canFish' }, { not: { thaw: 3 } }, { calm: true }] },
  { label: 'Fish', say: 'fish', if: [{ wild: 'canFish' }, { thaw: 3 }, { calm: true }] },
  { label: 'Cook and eat {cooks}', say: 'cook', if: [{ fire: true }, { wild: 'meat' }, { calm: true }] },
];

/** Words for the animals, and for what is done with them. */
export const wildNouns: Record<string, string[]> = {
  elk: ['elks', 'moose', 'bull elk'],
  eider: ['eiders', 'eider duck', 'eider ducks', 'duck', 'ducks'],
  reindeer: ['reindeers', 'caribou'],
  muskox: ['musk ox', 'musk oxen', 'muskoxen', 'musk cow'],
  hare: ['hares', 'mountain hare', 'mountain hares', 'white hare', 'white hares', 'rabbit', 'rabbits', 'leveret'],
  fox: ['foxes', 'red fox', 'vixen', 'reynard'],
  ptarmigan: ['ptarmigans', 'grouse', 'snow grouse', 'willow grouse', 'snow bird', 'snow birds'],
  char: ['chars', 'arctic char', 'trout', 'catch'],
  foxpelt: ['fox pelt', 'fox pelts', 'fox skin', 'fox fur', 'foxskin', 'fox brush'],
  tackle: ['fishing line', 'hook and line', 'hooks and lines', 'fishing tackle', 'gut line', 'fishline', 'bone hook'],
};
export const wildVerbs: Record<string, string[]> = {
  catch: ['grab hold of', 'seize', 'snatch', 'scoop up', 'pluck out'],
  cook: ['roast', 'grill', 'fry', 'bake', 'cook up', 'sear', 'spit'],
  whereabouts: [],
  check: ['see to', 'check on'],
};
