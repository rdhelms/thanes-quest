import { brewNouns } from '../../engine/brew';
import type { BrewDef, Cond, ItemDef, Rule } from '../../engine/types';

// What grows out in the country, and what it does brewed. Eight things grow wild, each in its own
// kind of country (and one only at night, and one only under the ground), and each does three
// things: the first is known by tasting it, the second by smelling it or asking Runa, the third only
// by brewing it with something that shares it. Two or three different things brewed in a pot at a
// fire make a draught of what two of them have in common. Frostcap and red moss make a red draught,
// as Runa has always said they do. Nothing brewed can kill anybody: the bad ones cost breath, a
// little health, or a little warmth.

export const brew: BrewDef = {
  pot: 'brewpot',
  regrow: 19200,
  known: { mend: 'potion' },
  // A few that go together better than they should.
  blends: {
    'hush+warm': { name: "hare's draught", boon: 'hare', ticks: 4800, does: 'lets you walk among the deer and the hares, who take you for something that eats grass', felt: 'You feel, for no reason, that nothing out here has anything to fear from you.' },
    'hush+keen': { name: "wolf's draught", boon: 'pack', ticks: 4800, does: 'makes wolves slow to mind you, as they are with their own', felt: 'You know which way the wind is without thinking about it, and stand so as not to be on it.' },
    'light+still': { name: 'clear draught', boon: 'clearhead', ticks: 4800, does: 'brings back your strength for spells twice as fast', felt: 'Your head is as clear as a cold morning. The spells you know stand in it in a row.' },
    'hush+keen+light': { name: "owl's draught", boon: 'owl', ticks: 4800, does: 'makes a night outdoors half as dark', felt: 'You find that you have not blinked for some time.' },
    'mend+still+wind': { name: 'long draught', mana: true, does: 'gives you back all your strength for spells at once', felt: 'It goes down, and goes on going down, and everything you had spent comes back up to meet it.' },
  },
  effects: {
    mend: {
      name: 'mending', heal: 20, taste: 0.4, does: 'closes a wound',
      felt: 'Your hurts ease, the way they would after a night in a bed.',
      smelt: 'Under that is something clean, like the smell of a wound that is going to heal.',
    },
    warm: {
      name: 'warmth', warm: 35, hold: 4800, taste: 0.1, does: 'keeps the cold out of you',
      wanted: [{ cold: 1 }, { due: 'warm.until' }],
      felt: 'Warmth spreads out from the middle of you into your hands and feet, and stays there.',
      smelt: 'Under that, faintly, it smells of a hearth you have been sitting by.',
    },
    wind: {
      name: 'wind', breath: 1, boon: 'wind', ticks: 4800, taste: 0.12, does: 'brings your breath back twice as fast, and takes you through drifts and storms without slowing',
      wanted: [{ sky: 'now:blizzard' }, { open: true }, { due: 'wind' }],
      felt: 'Your chest opens, and your breath comes deep and easy, and keeps coming.',
      smelt: 'Breathing it in, your chest goes wider than it was.',
    },
    still: {
      name: 'calm', boon: 'still', ticks: 4800, taste: 0.12, does: 'makes a runeword last longer',
      felt: 'Your heart slows, and your breath goes long and even. A word said now would be said for longer.',
      smelt: 'There is something slow under it, like a breath held and let go.',
    },
    hush: {
      name: 'hush', boon: 'hush', ticks: 4800, taste: 0.12, does: 'lets you pass close to beasts, reavers and whatever keeps a place without being heard',
      wanted: [{ quiet: false }, { calm: true }, { due: 'hush' }],
      felt: 'Your own steps go quiet in your ears, as if the snow were deeper than it is. Nothing will hear you coming until you are close.',
      smelt: 'Under that it smells of nothing at all, so much so that you find you are holding your breath to listen.',
    },
    keen: {
      name: 'scent', boon: 'keen', ticks: 4800, taste: 0.12, does: 'tells you what is over the next hill by the smell of it',
      felt: 'Your nose comes awake all at once: smoke, fur, frost and old blood, from every side.',
      smelt: 'One breath of it and you can smell your own hands, and the snow, and something a long way off.',
    },
    light: {
      name: 'sight', boon: 'light', also: 'clear', ticks: 4800, taste: 0.12, does: 'shows you the way in the dark under the ground, and through fog',
      wanted: [{ lit: false }],
      felt: 'Everything goes grey at the edges, and then clear, as if your eyes had been rinsed. The dark under the ground will be no darker than dusk, and a fog no thicker than breath.',
      smelt: 'It has a faint glimmer to its smell, if a smell can glimmer.',
    },
    sick: {
      name: 'bile', bad: true, heal: -4, breath: 0, taste: 0.5, does: 'turns your stomach',
      felt: 'Your stomach turns over, and goes on turning. It passes, and leaves you without a breath in your body.',
      smelt: 'Under that it smells of a cellar where something has gone off.',
    },
    chill: {
      name: 'chill', bad: true, warm: -25, taste: 0.4, does: 'chills you',
      felt: 'A cold goes through you from the inside, out to the ends of your fingers.',
      smelt: 'Under that it smells of the wind off a mere.',
    },
  },
  plants: {
    herb: {
      effects: ['mend', 'warm', 'still'], icon: 'frostcap', nouns: ['herb'],
      taste: 'It tastes of cold earth and old pennies.',
      smell: 'It smells of cold earth.',
      where: 'Frostcaps come up under the snow in the lee of trees and beside still water.',
      look: [[], []], took: '', here: ["frostcaps up under the snow", "a few frostcaps under a tree, out of the wind", "pale frostcaps pushing up through the snow"],
    },
    moss: {
      effects: ['wind', 'mend', 'sick'], icon: 'moss', nouns: ['moss'],
      taste: 'It is dry and gritty, and tastes of iron.',
      smell: 'It smells of iron and summer, the way the red draughts do.',
      where: 'Red moss grows on the north side of old stones.',
      look: [
        [
          'Red moss, the colour of rust, grows thick on the north side of an old stone',
          'The north face of a fallen stone is furred with red moss',
          'A cushion of red moss sits in the lee of a stone half sunk in the snow',
          'Red moss has crept over the shaded side of a standing stone',
          'Where the snow has slid off an old stone, there is red moss under it',
        ],
        [
          ', dry and bright as a coal.',
          ', the only colour for a mile.',
          ', the kind the red draughts are made from.',
          '; it comes away from the stone in one piece, like a pelt.',
          ', and nothing grows on the south side at all.',
        ],
      ],
      took: 'You peel a handful of red moss off the stone. The stone under it is pale, like skin under a bandage.',
      here: ["red moss on the stones", "red moss on the north side of a stone", "rust-red moss on an old stone"],
    },
    resin: {
      effects: ['warm', 'hush', 'sick'], icon: 'resin', nouns: ['resin'],
      taste: 'You chew a bead of it. It is bitter, and sticky, and it gets into your teeth.',
      smell: 'It smells of pine, strongly.',
      where: 'Resin weeps from pines where the bark is torn.',
      look: [
        [
          'A pine has wept resin down its bark where a branch tore away',
          'Where something has scored the bark of a pine, resin has run',
          'A broken pine stump has bled resin all down one side',
          'Amber resin has oozed from a split in a pine trunk',
          'A pine scarred by an old fall of snow has wept resin over the scar',
        ],
        [
          ' and set in yellow tears.',
          ', frozen hard in beads.',
          '; it smells of summer, even now.',
          ', gold against the dark bark.',
          ', thick enough to pick off with a nail.',
        ],
      ],
      took: 'You prise a few beads of resin off the bark with your nail. They are sticky again by the time they are in your hand.',
      here: ["beads of resin on a torn pine", "resin weeping from a pine", "amber resin on a pine where it is torn"],
    },
    lichen: {
      effects: ['keen', 'chill', 'hush'], icon: 'lichen', nouns: ['lichen'],
      taste: 'It is like chewing a dry sponge that has been left out in the frost.',
      smell: 'It smells of dry wood and the wind.',
      where: "Wolf's-beard hangs from dead trees.",
      look: [
        [
          'Grey-green lichen hangs in long beards from a dead branch',
          "Wolf's-beard, the grey lichen, hangs off the dead wood here",
          'A dead tree is bearded with lichen, grey-green and dry',
          'Lichen drips in grey strands from the lowest dead limbs',
          'A fallen bough is shaggy with grey lichen',
        ],
        [
          "; the trappers call it wolf's-beard.",
          ", like old men's whiskers.",
          ', stirring in the wind.',
          ', light as smoke.',
          ', dry enough to crackle.',
        ],
      ],
      took: 'You pull down a beard of lichen. It is dry and light, and weighs nothing at all.',
      here: ["wolf's-beard hanging from dead wood", "grey wolf's-beard on a dead tree", "wolf's-beard stirring on dead wood"],
    },
    crowberry: {
      effects: ['sick', 'keen', 'wind'], icon: 'berries', nouns: ['crowberry'],
      taste: 'They are sour enough to make your eyes water, and your stomach does not like them either.',
      smell: 'They smell sour and dark.',
      where: 'Crowberries grow low on open ground, where the wind blows the snow thin.',
      look: [
        [
          'Low crowberry grows here, where the wind has blown the ground half bare',
          'A mat of crowberry lies under a skin of snow',
          'Crowberries, black and frozen, grow on stems no higher than your boot',
          'In a hollow out of the wind, crowberry creeps over the ground',
          'Where a drift has blown away, there are crowberries',
        ],
        [
          ', the berries still on it.',
          ', the berries black and shining like beads.',
          '; the birds have left some.',
          ', frozen hard as shot.',
          ', more black berries than leaves.',
        ],
      ],
      took: 'You strip a handful of black berries off the stems. They are frozen hard, like shot.',
      here: ["crowberries, low on the snow", "black crowberries where the snow is thin", "crowberries showing through the snow"],
    },
    reed: {
      effects: ['still', 'chill', 'wind'], icon: 'reeds', nouns: ['reed'],
      taste: 'The root is crisp, and tastes of very cold water.',
      smell: 'It smells of mud under ice.',
      where: 'Reeds stand in the ice at the edges of meres.',
      look: [
        [
          'Reeds stand up out of the ice at the edge of the mere',
          'A stand of dead reeds is frozen in where it grew',
          'Pale reeds, stiff with frost, make a ragged line along the edge of the ice',
          'Where the ice meets the shore, reeds stand in a thick clump',
          'Dry reeds lean out over the ice',
        ],
        [
          ', rattling when the wind gets in among them.',
          ', the white roots showing under the ice.',
          ', the colour of old straw.',
          ', taller than you are.',
          ', each one with a cap of snow.',
        ],
      ],
      took: 'You break off a few reeds at the ice, and the white roots come up with them.',
      here: ["reeds standing in the ice", "reeds frozen into the ice", "dry reeds rattling in the ice"],
    },
    glowcap: {
      effects: ['light', 'still', 'sick'], icon: 'glowcap', nouns: ['glowcap'],
      taste: 'It tastes of a cellar.',
      smell: 'It smells of damp stone.',
      where: 'Glowcaps grow in the dark under the ground.',
      look: [
        [
          'Pale mushrooms grow in a crack of the floor',
          'A cluster of glowcaps grows where the damp comes through',
          'Glowcaps have come up in the dirt between two stones',
        ],
        [
          ', giving off a faint green light of their own, not enough to see by.',
          ', glimmering green.',
          ', each one lit from inside like a coal gone cold and green.',
        ],
      ],
      took: 'You pick the glowcaps. They go on glowing in your hand, fainter now.',
      here: ["glowcaps, faintly lit, in the dark", "glowcaps glimmering low down", "glowcaps giving off a little light"],
    },
    starwort: {
      effects: ['hush', 'light', 'keen'], icon: 'starwort', nouns: ['starwort'],
      taste: 'The petals taste of nothing, and then, a long while after, of honey.',
      smell: 'It has almost no smell, and you lean closer for it.',
      where: 'Starwort flowers on crags and by old stones, and only at night.',
      look: [
        [
          'A small white flower has opened on a stalk above the snow',
          'A few stalks of white starwort are open on the bare ground',
          'Starwort has opened in a crack of the rock',
          'White flowers no bigger than a fingernail stand open in the dark',
          'Pale starwort flowers stand up out of the snow',
        ],
        [
          ', as no flower should in winter.',
          ', pale as frost.',
          '; they open only at night.',
          ', and shut a little as you look at them.',
          ', each one like a star come down.',
        ],
      ],
      took: 'You pick the white flowers. By the time they are in your hand they have closed, like fists.',
      here: ["starwort open in the snow", "white starwort open on the snow", "starwort flowers, open to the night"],
    },
  },
  grow: [
    { item: 'moss', in: ['shrine'], chance: 0.6 },
    { item: 'moss', in: ['ruin'], chance: 0.35 },
    { item: 'resin', in: ['pines'], chance: 0.4 },
    { item: 'lichen', in: ['deadwood'], chance: 0.5 },
    { item: 'lichen', in: ['pines'], chance: 0.12 },
    { item: 'crowberry', in: ['open'], chance: 0.45 },
    { item: 'crowberry', in: ['steading'], chance: 0.25 },
    { item: 'reed', in: ['mere'], chance: 0.55 },
    { item: 'starwort', in: ['crags', 'shrine'], chance: 0.4, when: 'night' },
    { item: 'starwort', in: ['open'], chance: 0.15, when: 'night' },
  ],
  under: { item: 'glowcap', chance: 0.3 },
  words: {
    noFire: 'You need a fire to brew at: one of your own, or a hearth.',
    tasteFirst: 'You would have to pick some of the %s first.',
    fewer: 'Brewing wants two different things at least, and you have only the one kind with you.',
    same: 'More %s in the pot is only more %s. It is things that are not the same that do something to each other.',
    notCarried: 'You have no %s with you.',
    nothing: 'You brew the %s over the fire, and stir, and wait. What comes of it is grey, and smells of nothing, and does nothing: whatever is in them, they have nothing in common. It is hot, though, and you drink it for that.',
    made: 'You brew the %s over the fire, stirring, until it goes dark and smells of what it is, and pour it off: %d.',
    found: 'You can tell now what each of them brought to it (%s).',
    blended: 'And it has come out as more than what went into it: it %e.',
    blends: 'Draughts with a name of their own (%n of %m)',
    badMade: 'By the smell of it, some of it is not going to be pleasant.',
    learned: '(%p: %e. It is in your journal.)',
    pickFirst: 'Brew: what goes in first?',
    pickNext: 'The %s, and what with it?',
    pickThird: '%s. Brew them, or put in a third?',
    brewTwo: 'Brew these two',
    journal: 'What grows wild, and what it does',
    nothingOf: '%s: nothing in common.',
    recipes: 'Of what you carry, by what you know so far:',
    needs: { cold: 'warm', winter: 'warm', frost: 'warm', snow: 'wind', storm: 'wind', drifts: 'wind', walking: 'wind', breath: 'wind', 'long walk': 'wind', road: 'wind', dark: 'light', night: 'light', fog: 'light', wounds: 'mend', hurts: 'mend', quiet: 'hush', keepers: 'hush', wolves: 'hush', silence: 'hush' },
    noneFor: 'You do not know yet of any two things that make a draught of %e. Taste and smell what you pick, or ask Runa.',
    doesLine: 'It %s.',
    lasts: 'It will last %s.',
    known: 'What goes together',
    had: 'You look about for more %s, and find none. You have had what was here.',
    covered: 'You look about for %s, and find none: not in this weather.',
    noRecipes: 'Nothing you carry has anything in common with anything else, by what you know so far. Taste things, smell them, ask Runa, and brew them, to find out more.',
    firstPick: 'Runa buys anything that grows, and knows what it does. To find out for yourself, taste it or smell it, from your bag. Two different kinds brewed together over a fire make a draught, and Runa and Halla both sell a little pot to do it in.',
    firstBrew: 'Tip: what two things have in common is what the draught does, and brewing shows you which. The journal keeps what you have found out.',
    knownLine: 'Known: %s.',
    noneKnown: 'You do not know yet what it does. There are three things in it to find: a taste would tell you one, and a smell another.',
    oneLeft: 'There is one thing more to it, that brewing will show.',
    left: 'There are %n things more to it to find out.',
    about: ['You notice %s.', 'Growing here: %s.', 'Close by: %s.'],
    keen: {
      lead: 'On the wind:',
      none: 'Your nose is keen, and there is nothing on the wind but snow.',
      ways: {},
      kinds: {
        wolf: 'wolves', bear: 'bear', greyback: 'bear, a big one', deer: 'deer', whitehart: 'deer',
        bandit: 'men and woodsmoke', archer: 'men and woodsmoke', lookout: 'woodsmoke', chief: 'men and woodsmoke', treechief: 'men and woodsmoke',
        wight: 'something long dead', rimewalker: 'something long dead and colder than the snow',
      },
    },
  },
};

const plantItem = (id: string, name: string, look: string, plural?: string, one?: string): ItemDef => ({
  id, weight: 1, per: 4, name, nouns: brew.plants[id].nouns, kind: 'food', consumed: true, icon: brew.plants[id].icon, look, use: [], ...(plural ? { plural } : {}), ...(one ? { one } : {}),
});

export const brewItems: Record<string, ItemDef> = {
  brewpot: {
    id: 'brewpot', weight: 2, name: 'little iron pot', nouns: ['pot'], kind: 'misc', icon: 'pot',
    look: 'A little iron pot with a bail handle, black from a good many fires. With a fire under it, and two different things in it, it brews a draught.',
    use: [{ cmd: 'brew' }],
  },
  moss: plantItem('moss', 'red moss', 'A handful of red moss, peeled off a stone. It is the colour of rust, and dry as paper.', 'handfuls of red moss', 'handful of red moss'),
  resin: plantItem('resin', 'pine resin', 'A few beads of pine resin, amber and sticky.', 'beads of pine resin', 'bead of pine resin'),
  lichen: plantItem('lichen', "wolf's-beard", "A beard of grey-green lichen off a dead tree. It weighs nothing.", "beards of wolf's-beard", "beard of wolf's-beard"),
  crowberry: plantItem('crowberry', 'crowberries', 'A handful of black crowberries, frozen hard.', 'handfuls of crowberries', 'handful of crowberries'),
  reed: plantItem('reed', 'reed root', 'A few reeds with their white roots, broken off at the ice.', 'reed roots'),
  glowcap: plantItem('glowcap', 'glowcap', 'A pale mushroom that glows faintly green, even out of the dark.'),
  starwort: plantItem('starwort', 'starwort', 'A few white flowers, closed tight. They open only at night.'),
};

const RUNA: Cond = { near: 'runa', d: 400 };
const HALLA: Cond = { near: 'halla', d: 400 };
const PLANTS = ['moss', 'resin', 'lichen', 'crowberry', 'reed', 'glowcap', 'starwort'];

/** What Runa says of each thing that grows, asked: and what she says is then known. */
const runaOn: Record<string, { say: string; learn: string[] }> = {
  herb: { say: `"Frostcaps. They come up under the snow, in the lee of trees and beside still water, never in the open. {Price:runa.herb} silver, and I'll take as many as you bring." She turns one over. "They mend, and brewed right they'll warm you through. That's what the tonic is, and patience."`, learn: ['mend', 'warm'] },
  moss: { say: `"It grows on the north side of the old stones, and nowhere else. The Giant's Table is one. I'll not tell you the others. A woman has to keep something back." She relents a little. "It's what makes the draughts red, and what makes them mend."`, learn: ['mend'] },
  resin: { say: `"Pine tears. Chew it and you're warm for as long as you're chewing. Brewed with the right thing it takes the noise out of your feet, which is worth more."`, learn: ['warm', 'hush'] },
  lichen: { say: `"Wolf's-beard. The wolves don't grow it, whatever it's called. It sharpens a nose, and it'll put a cold in you if you're careless with it."`, learn: ['keen', 'chill'] },
  crowberry: { say: `"Crowberries. Eat a handful raw and you'll be sorry for an hour. Brewed with sense, they sharpen a nose." She sniffs. "Mine's sharp enough."`, learn: ['sick', 'keen'] },
  reed: { say: `"Reed root. It slows the heart, which is a good thing more often than you'd think. It'll chill you, too, so don't drink it out on the ice."`, learn: ['still', 'chill'] },
  glowcap: { say: `"Glowcaps? Where were you, to find those?" She does not wait to be told. "Under the ground. They'll show you the dark, and they'll steady you. I don't pick them. I don't like the places they grow."`, learn: ['light', 'still'] },
  starwort: { say: `"Starwort. It opens at night and shuts if you look at it too hard. It goes quiet in you, and brewed it'll show you the dark. Pick it in the dark, and go home quietly."`, learn: ['hush', 'light'] },
};

/**
 * The draughts Runa will teach for silver, one at a time, the first that is wanted first: against
 * the cold, for a long road, to go unheard, for the dark. Whatever has been found out already she
 * does not sell.
 */
const RECIPES: { does: string; of: [string, string]; label: string; short: string; say: string }[] = [
  { does: 'warm', of: ['herb', 'resin'], label: 'for the cold', short: '"There\'s one for the cold. {Price:runa.first} silver, and that\'s with the makings of it."', say: '"One frostcap, one bead of pine resin, over a fire. That\'s all it is. It\'ll keep the cold out of you for half a day." She puts one of each into your hand. "Those are to try it with."' },
  { does: 'wind', of: ['moss', 'reed'], label: 'for a long road', short: '"There\'s one for a long road. {Price:runa.recipe} silver."', say: '"Red moss off a stone, and reed root from the edge of a mere. You\'ll have breath for two, and you\'ll go through a drift like a plough." She sniffs. "You\'ll still have to walk it."' },
  { does: 'hush', of: ['resin', 'lichen'], label: 'to go unheard', short: '"There\'s one that takes the noise out of your feet. {Price:runa.recipe} silver."', say: '"Pine resin and wolf\'s-beard. Wolves won\'t hear you, nor men, nor the other things, unless you walk into them." She thinks about it. "Don\'t walk into them."' },
  { does: 'light', of: ['glowcap', 'starwort'], label: 'for the dark', short: '"There\'s one for the dark. {Price:runa.recipe} silver, and you\'ll have to go down into it for the glowcap."', say: '"A glowcap, from under the ground, and starwort, which you pick at night. One\'s no use without the other. You\'ll see in the dark, and in a fog."' },
];
/** Not known yet to go together. */
const wanted = (r: (typeof RECIPES)[number]): Cond => ({ any: r.of.map((id) => ({ not: { learnt: `${id}:${r.does}` } })) });
const known = (r: (typeof RECIPES)[number]): Cond[] => r.of.map((id) => ({ learnt: `${id}:${r.does}` }));
/** The one she would teach next: everything before it is known. */
const next = (k: number): Cond[] => [...RECIPES.slice(0, k).flatMap(known), wanted(RECIPES[k])];
const costs = (k: number): string => (k ? 'runa.recipe' : 'runa.first');
/** One of them paid for and told: the first with its makings, and a pot for whoever has none. */
const teach = (r: (typeof RECIPES)[number], k: number): Rule['do'] => [{ gold: `-${costs(k)}` }, ...(k ? [] : [{ run: 'potToo' }, ...r.of.map((id) => ({ give: id }))]), ...r.of.map((id) => ({ learn: `${id}:${r.does}` })), { sound: 'take' as const }, { say: r.say }, { note: `Tip: at a fire, BREW ${brewItems[r.of[0]]?.nouns[0].toUpperCase() ?? 'FROSTCAP'} AND ${brewItems[r.of[1]].nouns[0].toUpperCase()}. It is in your journal.` }];

/** Runa's say on brewing, on pots, and on each thing that grows; Halla's on brewing, pots and draughts. */
export const brewTopics: Record<string, Record<string, string | { if?: Cond[]; say: string; do?: Rule['do'] }[]>> = {
  runa: {
    brew: `"Two different things in a pot over a fire, and what they've both got in them is what you get. Not what either one does on its own: what they both do." She holds up two fingers, then a third. "Taste a thing and you'll know one thing about it. Smell it, if you've a nose, and you'll know another. The rest you find with a pot."`,
    tome: [
      { if: [{ any: [{ knows: 'mend' }, { has: 'tomeMend' }] }], say: `"I had the one, and you've got it. Fenn has the rest. Four hundred, and he's read them all twice, and he still walks about in this weather without a hat."` },
      { say: `"I've one of Fenn's. Mend. It's under the pot, where it does some good. {Price:runa.mend} silver, and I'll find a flat stone."` },
    ],
    shelf: [{ say: '', do: [{ cmd: 'ask runa about tome' }] }],
    pot: [
      { if: [{ has: 'brewpot' }], say: `"You've a pot. Scour it now and then. Not with snow; with sand, if you can find any."` },
      { say: `"I've two. The small one's four silver, and you'll scour it after."` },
    ],
    ...Object.fromEntries(Object.entries(runaOn).map(([id, r]) => [id, [{ say: r.say, do: [...r.learn.map((e) => ({ learn: `${id}:${e}` })), { set: `runa.told.${id}` }] }]])),
    recipe: [...RECIPES.map((r, k) => ({ if: next(k), say: r.short })), { say: `"You know all I'd sell you. The rest you find out with a pot, like anybody."` }],
    // What she makes of whatever has been picked that she has not been asked about.
    plant: [
      ...[...PLANTS, 'herb'].map((id) => ({ if: [{ has: id }, { not: { flag: `runa.told.${id}` } }], say: '', do: [{ cmd: `ask runa about ${brewItems[id]?.nouns[0] ?? 'herb'}` }] })),
      { say: `"Nothing you've got that I haven't told you about. The rest you find out with a pot, like anybody."` },
    ],
  },
  halla: {
    brew: `"In my kitchen? You'll not." Halla wipes the counter. "Out by your own fire, if you must, and bring me what comes of it. {Price:halla.brew} silver a flask, and I sell it on for {price:halla.potion}, and that's business."`,
    pot: [
      { if: [{ has: 'brewpot' }, { flag: 'pot.halla' }], say: `"You've one of mine. I know my pots."` },
      { if: [{ has: 'brewpot' }], say: `She looks at the pot hanging off your pack. "That's one of mine. Runa had it off me before you were born, and she's never paid for it either."` },
      { say: `"I've a spare. Four silver, and you'll never bring it back. Nobody does."` },
    ],
  },
};

/** Rows for Runa's and Halla's menus. */
export const brewMenus: Record<string, { label: string; say: string; if?: Cond[] }[]> = {
  runa: [
    { label: 'Buy a little pot (4 silver)', say: 'buy pot', if: [{ not: { has: 'brewpot' } }] },
    // The first has a pot in the price, for whoever has none.
    { label: 'Pot and recipe for cold ({cost:runa.first} silver)', say: 'buy recipe', if: [...next(0), { not: { has: 'brewpot' } }] },
    ...RECIPES.map((r, k) => ({ label: `Recipe ${r.label} ({cost:${costs(k)}} silver)`, say: 'buy recipe', if: [...next(k), ...(k ? [] : [{ has: 'brewpot' }])] })),
    { label: "Fenn's book of Mend ({cost:runa.mend} silver)", say: 'buy mend', if: [{ not: { any: [{ knows: 'mend' }, { has: 'tomeMend' }] } }] },
    { label: 'How brewing is done', say: 'ask runa about brew' },
    { label: "What she makes of what you picked", say: 'ask runa about plant', if: [{ any: [...PLANTS, 'herb'].map((id) => ({ has: id })) }] },
    { label: 'Sell your pickings ({cost:runa.plant} silver)', say: 'sell plant', if: [{ any: PLANTS.map((id) => ({ has: id })) }] },
  ],
  halla: [
    { label: 'Buy a little pot (4 silver)', say: 'buy pot', if: [{ not: { has: 'brewpot' } }] },
    { label: 'Sell a brewed draught ({cost:halla.brew} silver)', say: 'sell brew', if: [{ has: 'brew:*' }] },
  ],
};

// Any brewed draught, by any of its names.
const DRAUGHT = Object.keys(brewNouns(brew)).join('|');
export const brewRules: Rule[] = [
  // A pot, from either of them.
  { on: ['buy pot'], if: [{ has: 'brewpot' }], do: [{ say: 'You have a pot already. One is plenty to carry.' }] },
  { on: ['buy pot'], if: [RUNA, { gold: 4 }], do: [{ gold: -4 }, { give: 'brewpot' }, { sound: 'take' }, { say: 'Runa takes a little iron pot down off a nail, knocks something dried out of it, and hands it over. "Two different things in it, and a fire under it. Taste what you pick before you brew it, and don\'t eat anything that glows."' }, { note: 'Tip: at a fire, BREW two different things you have gathered.' }] },
  { on: ['buy pot'], if: [RUNA], do: [{ say: '"Four silver," says Runa. "I\'m fond of that pot."' }] },
  { on: ['buy pot'], if: [HALLA, { gold: 4 }], do: [{ gold: -4 }, { give: 'brewpot' }, { sound: 'take' }, { say: 'Halla fetches a little iron pot from the back, looks into it, and wipes it out with her apron before she hands it over. "Four silver. Brew outside."' }, { set: 'pot.halla' }, { note: 'Tip: at a fire, BREW two different things you have gathered.' }] },
  { on: ['buy pot'], if: [HALLA], do: [{ say: '"Four silver," says Halla. "It\'s a good pot."' }] },
  // Fenn's other book of Mend, which he lent her and she has no use for.
  { on: ['buy mend', 'buy tome', 'buy tome runa', 'buy mend runa'], if: [RUNA, { any: [{ knows: 'mend' }, { has: 'tomeMend' }] }], do: [{ say: '"You have it already," says Runa. "I only had the one."' }] },
  { on: ['buy mend', 'buy tome', 'buy tome runa', 'buy mend runa'], if: [RUNA, { gold: 'runa.mend' }], do: [{ gold: '-runa.mend' }, { give: 'tomeMend' }, { sound: 'take' }, { say: 'Runa takes a small green book from under a leg of the pot-stand, and the stand leans. "Fenn lent it me. I told him, I have moss for that." She blows the soot off it. "It does pots, too, he says. I never got so far as pots."' }] },
  { on: ['buy mend', 'buy tome', 'buy tome runa', 'buy mend runa'], if: [RUNA], do: [{ say: '"{Price:runa.mend} silver," says Runa. "It\'s holding my pot up."' }] },
  // What goes with what, for silver: from Runa, one at a time.
  ...RECIPES.flatMap((r, k): Rule[] => [
    { on: ['buy recipe', 'buy recipe runa'], if: [RUNA, ...next(k), { gold: costs(k) }], do: teach(r, k) },
    { on: ['buy recipe', 'buy recipe runa'], if: [RUNA, ...next(k)], do: [{ say: r.short }] },
  ]),
  { on: ['buy recipe', 'buy recipe runa'], if: [RUNA], do: [{ cmd: 'ask runa about recipe' }] },
  // Or the one that is asked for by what it does, in whatever order.
  ...RECIPES.flatMap((r, k): Rule[] => {
    const on = [`buy ${r.does}recipe`, `buy ${r.does}recipe runa`];
    return [
      { on, if: [RUNA, wanted(r), { gold: costs(k) }], do: teach(r, k) },
      { on, if: [RUNA, wanted(r)], do: [{ say: r.short }] },
      { on, if: [RUNA], do: [{ cmd: 'recipes' }] },
    ];
  }),
  // What has been picked, sold to the one who has a use for all of it.
  { on: ['sell plant'], if: [RUNA], do: [{ run: 'sellPicked' }] },
  { on: ['sell plant runa', 'give plant runa'], if: [RUNA], do: [{ run: 'sellPicked' }] },
  ...PLANTS.map((id): Rule => ({ on: [`sell ${brewItems[id].nouns[0]}`, `sell|give ${brewItems[id].nouns[0]} runa`], if: [RUNA, { has: id }], do: [{ lose: id }, { gold: '+runa.plant' }, { sound: 'take' }, { say: '"{Price:runa.plant} silver. I\'ll find a use for it, if you don\'t."' }] })),
  // A draught brewed, sold to the one who sells draughts.
  { on: [`sell ${DRAUGHT}`, `sell|give ${DRAUGHT} halla`, `give ${DRAUGHT}`], if: [HALLA, { has: 'brew:*' }], do: [{ run: 'sellBrew' }] },
  { on: ['sell brew', 'sell brew halla'], if: [HALLA], do: [{ say: '"Brew me one first," says Halla. "Then we\'ll talk."' }] },
];

export { RUNA, HALLA };
