// The jobs there are to do in the far country (engine/jobs.ts deals them out, and jobart.ts and
// greatbeasts.ts draw them): a great beast to be tracked to where it lies, a sledge to be hauled from
// one of the carriers' shelters to another, a pass that has been taken back. Nobody gives them: they
// are come upon. A line is as much as any of them says.

import type { Cond, Content, EnemyDef, HomeFixture, JobsDef, TemperDef, Tiding } from '../../engine/types';

const DAY = 9600;
/** The dragons: to the south, the east and the west. */
const WYRMS = ['wyrm', 'redwyrm', 'palewyrm'] as const;
const felled = (kind: string): Cond => ({ flag: `felled.${kind}` });

export const jobs: JobsDef = {
  beasts: {
    boar: { land: 'tall', name: 'The great boar', prints: 'cloven, and as long as your forearm', head: 'boarhead', sign: 'Something with tusks has been at the trees here, higher up than you can reach.', says: { stirs: 'It is asleep. Its feet are running.', turns: 'It has stopped, and turned round. It will not be doing either of those again.', runs: 'It goes through the middle of everything there is, %w, bleeding.', felled: 'You take its head. The tusks catch on things.' } },
    icebear: { land: 'broken', name: 'The white bear', prints: 'a bear\'s, and you could sit down in one', head: 'icebearhead', sign: 'There is a hole in the snow here, the shape of something asleep, with room in it for a cart.', says: { stirs: 'It is asleep, with one paw over its nose. You could sit in the paw.', turns: 'It has sat down. It gets up again when it sees who it is.', runs: 'It gets up off the snow all at once, and goes %w, and the snow is red where it was.', felled: 'You take its head. You had not thought a head could weigh that.' } },
    lion: { land: 'bare', name: 'The snow lion', prints: 'a cat\'s, and as wide as a shield', head: 'lionhead', sign: 'Something has sharpened its claws on the rock here, and the rock has had the worst of it.' },
    redwyrm: { land: 'black', side: 'e', post: 74, name: 'The red dragon', prints: 'clawed, with the snow melted out of every one', head: 'redwyrmhead', sign: 'Something long has been by here, and has set light to a tree with one end of itself.', says: { asleep: '%s is asleep here, in a ring, with its chin on its own tail.', stirs: 'Smoke goes up, and stops, and goes up. That is it breathing.', turns: 'It has gone round a rock three times, and put its head on top. It is looking at you.', stands: '%s is here, wound round a rock, looking at you.', runs: 'It goes %w like a river in a hurry, and some of the fire goes out of it on the way.', felled: 'You take its head. You have to stop twice to get your arms round it.' } },
    palewyrm: { land: 'black', side: 'w', post: 74, name: 'The white dragon', prints: 'clawed, with clear ice in the bottom of every one', head: 'palewyrmhead', sign: 'Everything on one side of here has ice on it a hand thick, and it was not the wind.', says: { asleep: '%s is asleep here. You took it for a drift.', stirs: 'The drift breathes out, and everything near it goes white.', turns: 'It came down where it could, and it is not going up again. It can still turn its head.', stands: '%s is down here, with one wing under it, watching the way you came.', runs: 'It opens its wings, and one of them is torn. It goes up all the same, and away %w, low, and not very straight.', felled: 'You take its head. You have to stop twice to get your arms round it.' } },
    wyrm: { land: 'black', post: 74, name: 'The black dragon', prints: 'clawed, with the snow melted out of every one', head: 'wyrmhead', sign: 'There is a black stripe across the snow here, a cart wide, and it is still warm.', says: { asleep: '%s is asleep here, and the snow has melted in a ring round it.', stirs: 'Smoke goes up, and stops, and goes up. That is it breathing.', turns: 'It came down where it could, and it is not going up again. It can still turn its head.', stands: '%s is down here, with one wing under it, watching the way you came.', runs: 'It opens its wings, and one of them is torn. It goes up all the same, and away %w, low, and not very straight.', felled: 'You take its head. You have to stop twice to get your arms round it.' } },
  },
  hunt: {
    kill: 'An elk, or a good half of one. Whatever ate the rest left prints: %p. They go %w.',
    killOld: 'An elk, frozen hard. The crows have finished it.',
    found: 'Something very big has made a kill here. Its prints go %w.',
    task: 'It is a killer of elk, and its head would fetch a price. The prints were going %w.',
    taskLost: 'Its prints stop on bare rock. It will have come off the rock somewhere next to there.',
    taskDen: 'You know where it lies. It was asleep.',
    taskHurt: 'It is hurt, and went off %w to lie up. It will not be long getting over it.',
    taskHere: 'It is hurt, and it is here.',
    prints: 'The prints are %p. They go %w.',
    near: 'They are fresh. It is not far ahead.',
    lost: 'The prints go up onto bare rock, and stop.',
    cast: 'You go round the edge of the rock, bent double, until you find where it came down. It went %w.',
    knew: 'There is a claw-mark on the rock, and another. It went %w.',
    bloodLook: 'The prints are a long way apart now, and there is blood in them. They go %w.',
    denLook: 'The snow here is trodden flat, and there are bones in it. Nothing smaller comes near.',
    bayLook: 'There is blood on the snow, and nowhere further for it to go.',
    done: 'The prints end here, and so did it.',
    runs: 'It has had enough. It breaks off, and goes %w, bleeding.',
    healed: 'You have left it too long. It will have slept off what you did to it, and gone home.',
    follow: 'You follow the prints.',
    busy: 'Not with that about.',
    asleep: '%s is asleep here. It has not heard you.',
    stirs: 'It is asleep. One ear is not.',
    stands: '%s is here, with its back to something, waiting for you.',
    turns: 'It has gone as far as it is going.',
    felled: 'You take its head. It fills your arms.',
    spared: 'You lower your hands, and go back a step, and then another. It puts its head down on the snow, and goes on looking at you.',
  },
  heads: {
    folk: ['They make room for the head first, and then for you.', 'Somebody whistles, two notes, going down.', 'Everybody has a look at what you are carrying, and then at how many of you there are.'],
    folkDragon: ['Whoever was talking is not talking now.', 'Somebody starts counting the teeth, out loud, and stops.', 'Everybody looks at the head, and then at you, and then at the sky.'],
    camp: ['They have seen what you are carrying. One of them moves his stool back.', 'The talk round the fire stops, and starts again lower.'],
    campDragon: ['They have seen what you are carrying. Nobody gets up.', 'A spoon goes into the fire, and nobody goes in after it.'],
    shown: ['%n walks all the way round it, and does not touch it.', '%n puts a hand up beside one of the teeth, for the size, and takes it away again.', '%n looks at it for some time. "And the rest of it?"'],
    shownCamp: ['You hold it up. They look at it, and at you, and stay where they are.'],
    shownDragon: ['You hold it up. It is quiet enough to hear the fire. "I was going anyway," says somebody.'],
  },
  goods: {
    glass: { name: 'window glass', cloth: 'blue', pay: 1.3, catch: 'If you are hit, some of it breaks.', gives: { gold: 14 }, opened: 'You sell the glass to nobody, there being nobody here. There is silver packed in with it.', robbers: 0.3 },
    fish: { name: 'smoked fish', cloth: 'thatch', pay: 1.1, catch: 'It wants to be there within the day, and wolves can smell it.', gives: { smokedmeat: 5 }, opened: 'You help yourself to the fish. It is good fish.', robbers: 0.5, wolves: true, spoils: DAY },
    iron: { name: 'bar iron', cloth: 'leather', pay: 1.5, catch: 'It is heavy, and slow going.', gives: { ore: 4 }, opened: 'You help yourself to the iron, or as much as you can carry.', robbers: 0.3, heavy: true },
    furs: { name: 'furs', cloth: 'fur', pay: 1.3, catch: 'Everybody wants furs, and some of them have swords.', gives: { pelt: 5 }, opened: 'You help yourself to the furs.', robbers: 0.7 },
  },
  haul: {
    base: 10, each: 4, band: 0.35, back: 2 * DAY, sulk: 5 * DAY,
    look: 'A carriers\' shelter: a roof, a bench, a bell and an iron box. They leave a load at one, and somebody hauls it to the next.',
    lookLoad: 'A carriers\' shelter. There is a loaded sledge by it, waiting for somebody to haul it on.',
    lookDue: 'A carriers\' shelter. It is where your load is for: there is the bell, to say that it has come.',
    name: 'A sledge to haul',
    pole: 'There is a painted pole %w of here, red and white, with a bell on it.',
    found: 'There is a loaded sledge at the shelter here. The carriers pay whoever hauls it on.',
    sledge: 'A loaded sledge, roped down.',
    menu: 'It is %g, for %s, %w. There is %n silver in it for whoever hauls it there. %c',
    take: 'Haul it',
    open: 'Open it, and help yourself',
    leave: 'Leave it',
    taken: 'You put the rope over your shoulder and lean on it. The sledge thinks about it, and comes. It is on your map where it is to go.',
    out: 'You have a load out already, for %s.',
    give: 'Give the other one up',
    given: 'You will not be going back for it. Somebody will.',
    opened: 'Word of that will get about.',
    sulking: 'There is no load here, and somebody has turned the bench over. The carriers have heard about you.',
    none: 'There is no load here at present. There will be, in a day or two.',
    drop: 'You let go of the rope.',
    up: 'You take up the rope again.',
    task: 'Take the sledge of %g to %s, %w, and ring the bell there. %c',
    taskLeft: 'You left the sledge of %g here. It is for %s.',
    rung: 'You ring the bell. Presently there is %n silver in the box, and no sledge.',
    rungLess: 'You ring the bell. Somebody looks the load over, and sighs. There is %n silver in the box.',
    rungFor: 'You ring the bell. It is a good bell.',
    wants: 'The sledge is for here, but you have not got it with you.',
    broke: 'Something breaks, in the load.',
    stale: 'The fish has begun to smell like fish.',
    trouble: 'Somebody has been waiting for a sledge to come by.',
    wolves: 'Something has smelled the fish.',
    ride: 'Not with a sledge on a rope. It must be walked.',
    names: ['Red Pole', 'Long Bench', 'Three Bells', 'Crow Pole', 'Cold Kettle', 'Half Way', 'Lost Mitten', 'Old Rope', 'Windward', 'Short Commons', 'Lantern Post', 'Two Boots', 'Broken Runner', 'Empty Chair', 'Last Loaf', 'Blue Door'],
    shelter: '%s Shelter',
  },
  fell: {
    every: 3 * DAY, near: 9, toll: 12, holds: 48, chest: 24,
    smoke: 'There is smoke over the pass %w, black and in no hurry. Somebody has taken it back.',
    name: 'A pass retaken',
    task: 'Reavers have the pass you opened. They will have been taking a toll at it, and somebody could take that.',
    look: 'The way %w. There are reavers in it again.',
    won: 'The pass is yours again. They had %n silver in their box, and now you have. You put up a flag, and leave the box out.',
    box: 'The toll-box, with your flag over it. People who go by put something in.',
    empty: 'You take %n silver out of the box.',
    none: 'There is nothing in it yet.',
  },
};

const hide = { hairStyle: 'short', legs: 'fur', boots: 'fur' } as const;
/** What comes of any of them being brought low: it goes off to somewhere it can put its back to. */
const away: EnemyDef['phases'] = [{ at: 0.45, do: [{ run: 'beastRuns' }] }];
const beast = { firm: true, alone: true, phases: away, fell: '', death: [{ run: 'beastFelled' }] } as const;

export const jobEnemies: Record<string, EnemyDef> = {
  boar: {
    ...beast, death: [...beast.death], id: 'boar', name: 'great boar', nouns: ['boar'], ai: 'melee', temper: 'boar', reach: 30, hp: 62, dmg: 9, speed: 1.3, run: 2.6,
    spec: { body: 'boar', size: 1.8, skin: 'chestnut', hair: 'brown', tunic: 'chestnut', ...hide },
    look: 'A boar the size of a hay-cart, with tusks like the handles of a plough. It looks at you with one small eye, and then with the other.',
    notice: 'The boar gets up, back end first, and there is a great deal of it.',
    strikes: 'The boar has a tusk in under your guard.', dead: 'The great boar, dead. It takes up most of the clearing.',
    kills: 'The boar goes over you, and then comes back to see if there was anything it missed.',
  },
  icebear: {
    ...beast, death: [...beast.death], id: 'icebear', name: 'white bear', nouns: ['icebear', 'bear'], ai: 'melee', temper: 'icebear', reach: 34, hp: 78, dmg: 10, speed: 1.1, run: 2.3,
    spec: { body: 'icebear', size: 1.9, skin: 'cream', hair: 'cream', tunic: 'cream', ...hide },
    look: 'White, all but the nose, and so big that you had taken the back half of it for a hill.',
    notice: 'A snowbank opens one eye, and gets up.',
    strikes: 'The white bear has you, briefly.', dead: 'The white bear, dead. Already it looks like somewhere snow has drifted.',
    kills: 'The white bear puts you under the ice, for later.',
  },
  lion: {
    ...beast, death: [...beast.death], id: 'lion', name: 'snow lion', nouns: ['lion'], ai: 'wolf', temper: 'lion', reach: 28, hp: 64, dmg: 11, speed: 1.8, run: 2.9,
    spec: { body: 'lion', size: 1.75, skin: 'fur', hair: 'fur', tunic: 'fur', ...hide },
    look: 'Grey, spotted, and as long as a boat, with a tail as long again. It has not decided about you.',
    notice: 'What you took for a ledge stretches, a leg at a time, and drops to the ground without a sound.',
    strikes: 'The lion is on you, and off again.', dead: 'The snow lion, dead. It is still looking at you.',
    kills: 'The lion carries you up to a ledge, where nobody will disturb either of you.',
  },
  wyrm: {
    ...beast, death: [...beast.death], id: 'wyrm', name: 'black dragon', nouns: ['wyrm'], hot: true, ai: 'melee', temper: 'wyrm', reach: 74, girth: 40, scales: 0.6, fearless: true, glances: ['The arrow skids off its scales. It would take a better archer to drive one in.', 'It breaks on the scales, and runs off them. It would take stronger magic than yours.'], hp: 130, dmg: 10, speed: 1, run: 2.8,
    spec: { body: 'wyrm', size: 4.4, skin: 'stone', hair: 'stone', tunic: 'stone', ...hide },
    look: 'Black, winged, and as long as a barn. There is a fire in it: you can see it, between the scales, and all the way up its throat.',
    notice: 'What you took for a ridge of black rock breathes in.',
    strikes: 'The dragon closes its mouth on you, and it is hot in there.', dead: 'The dragon, dead. It is going out, from the tail end.',
    kills: 'The dragon eats you, and then the boots, which it had been saving.',
  },
};
// The other two of them are to the east and to the west, and are the same size.
jobEnemies.redwyrm = {
  ...jobEnemies.wyrm, id: 'redwyrm', name: 'red dragon', nouns: ['redwyrm', 'wyrm'], temper: 'redwyrm', speed: 1.2,
  spec: { ...jobEnemies.wyrm.spec, body: 'redwyrm' },
  look: 'Red, and no wings, and a great deal of it. It has antlers, and its mane is on fire. This does not seem to be a difficulty.',
  notice: 'What you took for a grass fire picks itself up, a leg at a time.',
  dead: 'The red dragon, dead. Its mane has gone out.',
};
jobEnemies.palewyrm = {
  ...jobEnemies.wyrm, hot: undefined, id: 'palewyrm', name: 'white dragon', nouns: ['palewyrm', 'wyrm'], temper: 'palewyrm',
  spec: { ...jobEnemies.wyrm.spec, body: 'palewyrm' },
  look: 'White, on two legs and the knuckles of its wings. There is a light in it too, but it is blue, and you are colder for looking at it.',
  notice: 'What you took for a snowdrift unfolds a wing, and leans on it.',
  strikes: 'The dragon closes its mouth on you, and it is very cold in there.', dead: 'The white dragon, dead. There is frost on it already.',
};

const TOLD = 'It goes through a guard. Step aside when it winds up.';
export const jobTempers: Record<string, TemperDef> = {
  boar: {
    breaks: 'never', again: 0.2,
    moves: [
      { id: 'boarhook', sign: ['%a drops its head, and hooks upward.', '%a swings its tusks round at you.'], answer: 'guard', wind: 12, dmg: 1, open: 13, odds: 3, miss: 'The tusks go by.' },
      { id: 'boarcharge', sign: ['%a paws the snow back, twice.', '%a puts its head down, and grunts.'], answer: 'aside', wind: 16, dmg: 1.5, breaks: true, through: true, open: 38, odds: 4, dash: 150, from: 40, to: 130, miss: '%a goes by like a cart downhill, and is some time stopping.', taught: 'It cannot turn. Step aside, or put a tree in its way.' },
    ],
  },
  icebear: {
    breaks: 'never', again: 0.35,
    moves: [
      { id: 'icebearpaw', sign: ['%a lifts a paw.', '%a leans in, mouth open.'], answer: 'guard', wind: 13, dmg: 1, open: 12, odds: 3, miss: 'The paw goes by, and the wind of it.' },
      { id: 'icebeardrop', sign: ['%a goes up on its hind legs, and blots out the sky.'], answer: 'aside', wind: 19, dmg: 1.6, breaks: true, through: true, open: 38, odds: 2, miss: '%a comes down where you were. The ground jumps.', taught: TOLD },
      { id: 'icebearshow', sign: ['%a stands, and roars, and does not come on.'], answer: 'stand', wind: 24, dmg: 0, bluff: true, open: 32, odds: 2, from: 20, to: 110, over: 0.5, miss: 'You stand there. It had not planned for that.', taught: 'It is all noise. Stand still, and it does not know what to do.' },
    ],
  },
  lion: {
    breaks: 'never', again: 0.45,
    moves: [
      { id: 'lionrake', sign: ['%a flicks out a paw, claws and all.', '%a comes in low.'], answer: 'guard', wind: 10, dmg: 0.9, open: 11, odds: 3, miss: 'The claws go by.' },
      { id: 'lionleap', sign: ['%a sinks down, and its back end begins to sway.', '%a goes flat to the snow.'], answer: 'aside', wind: 14, dmg: 1.4, breaks: true, through: true, open: 34, odds: 4, dash: 130, from: 36, to: 125, miss: '%a goes over you, and lands looking the wrong way.', taught: 'When its back end sways, it is about to jump. Be somewhere else.' },
    ],
  },
  wyrm: {
    breaks: 'never', again: 0.2,
    moves: [
      { id: 'wyrmbite', sign: ['%a draws back its neck.', '%a opens its mouth, and there is a light on in there.'], answer: 'guard', wind: 14, dmg: 1, open: 14, odds: 3, hold: 3, miss: 'Its teeth meet where you were. Sparks come out.' },
      { id: 'wyrmtail', toss: true, sign: ['%a looks along itself, and the far end lifts.'], answer: 'aside', wind: 17, dmg: 1.3, breaks: true, through: true, open: 32, odds: 2, hold: 5, pose: 2, sound: 'swing', hits: 'The far end of the dragon arrives, and you go some way with it.', miss: 'The tail goes by, and takes the top off a drift.', taught: TOLD },
      { id: 'wyrmbreath', sign: ['%a breathes in, and goes on breathing in.'], answer: 'aside', wind: 21, dmg: 1.6, breaks: true, through: true, open: 40, odds: 4, hold: 12, back: true, gap: 80, pose: 1, sound: 'cast.flame', hits: 'The fire goes over you. You had hair there, a moment ago.', from: 60, to: 134, miss: 'The snow where you stood is gone, and so is some of the ground.', taught: 'When it breathes in, get out of the way, or get in under its chin.' },
    ],
  },
};

{
  const [bite, tail, breath] = jobTempers.wyrm.moves;
  jobTempers.redwyrm = { ...jobTempers.wyrm, moves: [bite, { ...tail, odds: 4 }, { ...breath, odds: 3 }] };
  jobTempers.palewyrm = { ...jobTempers.wyrm, moves: [{ ...bite, miss: 'Its teeth meet where you were. Bits of ice come out.' }, tail, { ...breath, id: 'palewyrmbreath', sound: 'cast.frost', hits: 'It breathes on you. Your clothes go stiff, and then you do.', miss: 'Where you stood there is a good deal of ice.' }] };
}

/** Their heads, on a wall of the hero's. */
export const jobFixtures: HomeFixture[] = (['boar', 'icebear', 'lion', ...WYRMS] as const).map((v, k) => ({
  item: `${v}head`, props: [{ t: 'shield_trophy', x: [170, 124, 88, 170, 124, 88][k], y: [42, 40, 41, 42, 40, 41][k], v }],
  put: 'You hang the head on the wall. Its eyes follow you about the room.',
  look: `The head of a ${jobEnemies[v].name} looks down from the wall.`,
}));
/** What the carriers give for one, at a stall. */
export const headPrices = { boarhead: 30, icebearhead: 30, lionhead: 30, wyrmhead: 60, redwyrmhead: 60, palewyrmhead: 60 };

export const jobFeats: NonNullable<Content['feats']> = [
  { id: 'greatbeast', name: 'Bigger Than Me', points: 15, if: [{ any: ['boar', 'icebear', 'lion', ...WYRMS].map(felled) }], did: 'You tracked a great beast to where it lay, and brought it down.', shout: 'They got a big one! As big as a house! Did it bite you? Did it?' },
  { id: 'greatbeasts', name: 'Four Heads', points: 40, if: [...['boar', 'icebear', 'lion'].map(felled), { any: WYRMS.map(felled) }], did: 'You have brought down a great beast in every one of the four far countries.', shout: 'All four of them! What do you feed the heads?' },
  { id: 'dragons', name: 'Black, Red and White', points: 50, if: WYRMS.map(felled), did: 'You have brought down all three of the dragons: the black to the south, the red to the east, and the white to the west.', shout: 'There are no more dragons! Are there? Go and look!' },
  { id: 'hauled', name: 'Beast of Burden', points: 10, if: [{ flag: 'hauled' }], did: 'You hauled a sledge from one of the carriers\' shelters to another.', shout: 'You pulled a sledge? By yourself? Can I get on it next time?' },
  { id: 'hauledten', name: 'The Long Rope', points: 25, if: [], count: { flag: 'hauled', n: 10 }, did: 'You have brought in ten loads for the carriers.', shout: 'That\'s ten sledges! I counted! I had to use the other hand!' },
  { id: 'tookback', name: 'Once More, Then', points: 15, if: [{ flag: 'tookback' }], did: 'You took back a pass that had been taken back from you.', shout: 'They took it, and you took it back! Will they take it back again?' },
];

/** News that goes with the hero from now on. */
export const jobTidings: Tiding[] = [
  { id: 'dragon', row: 'You killed a dragon', words: 'dragon wyrm dead killed head teeth fire', if: [{ any: WYRMS.map(felled) }], is: 'there is a dragon dead, out in the burnt country, and it was you', bent: 'there is one dragon fewer, and nobody can say who did it', feel: 'wonder', cares: '#village #steads #farm #folk #wall #reavers' },
  { id: 'greatbeast', row: 'You brought down a great beast', words: 'boar bear lion beast great head dead killed tusks', if: [{ any: ['boar', 'icebear', 'lion'].map(felled) }], is: 'you tracked a beast as big as a barn, and brought it down', feel: 'wonder', cares: '#village #steads #farm #folk #reavers' },
];
