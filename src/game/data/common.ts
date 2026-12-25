// What anybody in Hollowmere would know, asked about something they had just mentioned and have nothing
// of their own to say about (see engine/asked.ts). Plain facts, true of the game as it stands: each is
// put by whoever says it in their own way (`plain`, in voices.ts), so it is written here to follow "I
// think it's that", with no full stop. And, for a thing that was only ever a manner of speaking, each
// person's way of saying so.

import type { CommonDef, Cond } from '../../engine/types';

const COLD: Cond = { not: { flag: 'hearth.lit' } };
const THAW: Cond = { flag: 'thaw.home' };
const CAME: Cond[] = [{ flag: 'coal.given' }, THAW];
const smiths = ['odd'];

export const common: CommonDef = {
  // With a child in her lap and a word to go on saying, Marta does not make conversation.
  hush: { marta: [COLD] },
  strangers: ['asgerd', 'bram', 'boy'],
  where: {
    hall: 'up at the hall', inn: 'at the inn', village: 'out in the square', hut: 'at the hut on the shore', farm: 'at the farm, east of here',
    tarn: 'down on the shore of the tarn', pinewood: 'in the pinewood, west of here', ford: 'down at the ford', ridge: 'up on the West Ridge', tower: 'at the watchtower', forge: 'at the forge', bakehouse: 'in the bakehouse', barn: 'in the barn, at the farm',
  },
  afar: ', back in the valley',
  facts: [
    // A name finished under a barrow, told to somebody.
    { words: 'astrid gudrun helga signy thorkel ragnhild oddvar herdis vermund gerd', if: [{ flag: 'vaults.named', min: 1 }], says: "it's nobody anybody here ever heard of, and it's as well that somebody went down", own: { marta: 'You say where the name was, and that it wanted finishing. Marta sews to the end of the seam. "And no one left to cut it," she says. "You did right."' } },
    // The woman, and her boy, and the coal that brought them.
    { words: 'kneeler woman mother boy child', if: CAME, says: "they're up at the barrow, the pair of them, with everybody else who belongs there", own: { tova: '"I saw the ring first," says Tova. "Before anybody. I\'d know a ring like that."' } },
    { words: 'ember coal box', if: [...CAME, { not: { has: 'ember' } }], says: 'it came back without you, and Marta has it' },
    // The hour, and the weather.
    { words: 'night dark dusk evening', if: [{ not: THAW }], says: "it comes down early, and it's colder than the day. Be under a roof for it, or by a fire" },
    { words: 'night dark dusk evening', says: 'the nights are getting shorter, but there are still things that only walk in the dark' },
    { words: 'winter', if: [COLD], says: "there's never been one like this" },
    { words: 'winter', if: [{ not: THAW }], says: "it ought to have turned by now, and it's getting colder" },
    { words: 'winter thaw spring', says: "it's over. You can hear water at night" },
    { words: 'weather wind air fog storm cloud', if: [COLD], says: "it hasn't dropped in nine days. It goes over the valley and round the doors" },
    { words: 'weather wind air fog storm sky cloud sun', says: '%sky, out past the valley. It goes over the top of us here, mostly' },
    { words: 'snow drift', if: [{ not: THAW }], says: 'it keeps the print of whatever went by, until more comes down on it' },
    { words: 'snow drift', says: "it's going, from the bottom up" },
    { words: 'light lantern lamp torch candle', says: "a torch is what you want. They're {price:halla.torch} silver at the inn", not: ['halla'] },
    // Houses.
    { words: 'door doorway threshold', says: 'you shut it, and the warm stays in' },
    { words: 'roof eaves thatch rafter', says: 'the roof goes first, in an empty house. An armful of wood, split thin, sees most of them right' },
    { words: 'chimney smoke', says: "where there's smoke there's somebody under it", after: true },
    { words: 'house hut cottage steading', if: [{ settle: 'on' }], says: 'there are empty ones all over that country. Mend the roof, put by wood and food, light a fire, and somebody would live there' },
    { words: 'house hut cottage steading', says: 'there are eleven roofs in Hollowmere, and a fire under one of them' },
    { words: 'home', says: "it's where you know which board creaks", after: true },
    { words: 'floor', if: [{ settle: 'waits:hild' }, { settle: 'waits:torunn' }], says: "there are people sleeping on Halla's, and they'd like one of their own", not: ['halla'] },
    { words: 'wall', says: "there's rock like a wall out there, past the near country, and you go through it at the gaps", after: true },
    { words: 'hearth fire flame coal ember', if: [COLD], says: "there's one, and it's at the inn. Nothing else will take", after: true },
    { words: 'hearth fire flame coal ember', says: 'flint and wood, out of the wind, and never in a storm', after: true },
    // The village and the ways out of it.
    { words: 'hall', says: "it's the big roof on the square. Go in, and wipe your feet", not: ['marta'], after: true },
    { words: 'inn kettle helm', says: 'one silver for the stew, and four for the bed', not: ['halla'], after: true },
    { words: 'inn floor table bench stool', if: [{ settle: 'waits:hild' }], says: "it's one room, and there are three people living on the floor of it" },
    { words: 'village hollowmere town', says: 'eleven roofs, a hall, an inn and a forge', after: true },
    { words: 'valley', says: "the river, the farm, the pinewood, and us. Past that it's nobody's", after: true },
    { words: 'ford river bank', says: "it's south, and you cross there for the watchtower", after: true },
    { words: 'tower watchtower', says: "it's south, over the ford, and it's older than the village", after: true },
    { words: 'farm field barn', says: "it's Gorm's, east of the village", not: ['gorm'], after: true },
    { words: 'shore', says: "it's down at the tarn, and Fenn's hut is on it", not: ['fenn'], after: true },
    { words: 'camp tent reaver raider bandit robber', says: "they camp where there's open ground, further out. Go round, or go ready", not: ['eyvind', 'sigrun', 'oda'], after: true },
    { words: 'magic spell sorcery book tome spellbook', if: [COLD], says: "that'd be Fenn, in the corner at the inn, with a sack of books", not: ['fenn', 'runa'], after: true },
    { words: 'magic spell sorcery book tome spellbook', place: 'tarn', says: "that'd be Fenn, up at the tarn. He has four hundred books", not: ['fenn', 'runa'], after: true },
    { words: 'dead bone', says: 'some of them walk, at night, further out', after: true },
    { words: 'barrow', says: "it's north, up the hill, and best left shut", after: true },
    { words: 'pinewood', says: "it's west. Good for firewood, and there are wolves in it", after: true },
    { words: 'tarn mere lake ice hole', says: "it'll bear you, mostly. You can cut a hole and fish", after: true },
    { words: 'water', says: "it isn't the wet that kills you, it's the walk home in it", after: true },
    {
      words: 'bell', place: 'bellmere', if: [{ not: { flag: 'seen.bellmere' } }],
      says: "it's on a mere, %way of here, stuck in the ice, or so they say",
      own: {
        marta: '"On a mere, %way of here. I have that from people who went to look at it, and came home without having touched it."',
        halla: '"%Way of here, on a mere. I had it from a trapper with four ales in him, and he paid for all four, so I half believe him."',
        sigga: '"It\'s on a mere, %way of here. As big as a hut, they say! I\'d want somebody to ring it. Wouldn\'t you?"',
        toke: '"%Way. On a mere. There\'s no game there, so I don\'t go."',
        gorm: '"%Way of here, they say, on a mere. I don\'t know what you\'d do with it. You\'d never get it home."',
        odd: '"It\'ll be bronze, if it\'s green. It\'s on a mere, %way of here, and it\'s still there because nobody can lift it."',
        fenn: '"It is on a mere, %way of here, and stands half out of the ice. I have two books that mention it, and where it is, is the only thing they agree on."',
        tova: '"It\'s %way of here, on a mere, and it\'s as big as a house. I asked if I could go. I can\'t go."',
        brekka: '"On a mere, %way of here. There\'s not a track on that ice, not a hare\'s. I took the hint."',
        ivar: '"%Way of here, on a mere. I saw it from the shore once. The ice ticked at me, and I said good day to it and went home."',
        runa: '"On a mere, %way of here. The ice is clear as glass close in to it. Clear ice is thin ice."',
        bram: '"%Way of here, and it\'s a proper mere. Water under it and everything. I\'d wait for that ice to thicken before I walked on it."',
      },
    },
    { words: 'bell', says: "you've been and stood in front of it, and I haven't", after: true },
    { words: 'gap gate', says: "it's where you get through the rock, and there's generally somebody in it, wanting something", after: true },
    { words: 'toll toll-house', if: [{ not: { flag: 'back.wild_3_6.come' } }], says: "it's down at the south gap, with no roof, and nobody's asked a toll there in years", after: true },
    { words: 'ridge crag cliff rock mountain hill', says: "you can't climb it. You go through at the gaps", after: true },
    { words: 'road path way', says: 'south over the ford, or north past the barrow. After that you find your own', after: true },
    { words: 'track print', says: 'the snow keeps them until more comes down. You can see what went by, and which way', after: true },
    { words: 'map', says: 'you go somewhere, and then you can draw it', after: true },
    { words: 'ground earth soil', if: [{ not: THAW }], says: "it's frozen, a foot down and more" },
    { words: 'ground earth soil mud', says: "it's soft, all of a sudden" },
    { words: 'stone boulder', says: "there's no shortage of it. If it's red and heavy there's iron in it", after: true },
    // What is about.
    { words: 'wood firewood log stick branch kindling tree pine twig', says: "wherever there are trees there's wood lying under them, and you don't need an axe", after: true },
    { words: 'bird crow raven', says: "when they fly low there's a storm coming", after: true },
    { words: 'bear', says: "it's bigger than you, and quicker than it looks. Go round", after: true },
    { words: 'deer stag hind', says: "they're out on the open ground by day, and in the trees at night", after: true },
    { words: 'hare', says: 'you find where it runs, and set a snare', after: true },
    { words: 'sheep ewe lamb', says: "Gorm's are the only ones in the valley", not: ['gorm'], after: true },
    { words: 'dog', says: "there's only the one, and she's Toke's. Ash, she's called", not: ['toke'], after: true },
    // Things, and who sees to them.
    { words: 'forge anvil smith iron steel hammer nail spear sword axe knife hook blade', says: "iron is Odd's business", not: smiths, after: true },
    { words: 'bow arrow', says: 'Toke would know. He has the string calluses', not: ['toke', 'brekka', 'ivar'], after: true },
    { words: 'book letter writing rune', says: "that's one for Fenn. He has more books than walls", not: ['fenn', 'runa', 'marta'], after: true },
    { words: 'draught bottle medicine', says: 'Runa makes them, and Halla sells the red ones, at {price:halla.potion} silver', not: ['runa', 'halla'], after: true },
    { words: 'pelt fur hide skin deerhide', says: 'Brekka buys them', not: ['brekka'], after: true },
    { words: 'charcoal', if: [{ not: { settle: 'trade:burner' } }], says: "it's wood, burnt slowly under turf, and Odd would work cheaper if anybody made it", not: smiths },
    { words: 'charcoal', says: 'it comes in by the sack, down the road, for Odd', not: smiths },
    { words: 'amber', says: "it turns up along the edges of the meres, and it's worth silver", after: true },
    { words: 'resin', says: 'it comes out of old pines, and it burns', after: true },
    { words: 'cheese', if: [{ settle: 'trade:herder' }], says: "it comes in down the road now, and it's on the stall", after: true },
    { words: 'meat venison food supper dinner stew', says: "there's stew at the inn for one silver, or whatever you catch yourself", not: ['halla'], after: true },
    { words: 'bread loaf dough oven', says: 'Sigga bakes, for all of us', not: ['sigga'], after: true },
    { words: 'ale beer cask', says: "it's one silver at the inn, and it's watered", not: ['halla'], after: true },
    { words: 'silver pay coin money', says: 'the Elder pays for work, and the rest is what you can sell', after: true },
  ],
  passing: {
    marta: ['"%T," says Marta. "I mentioned it. That does not mean there is more to be had."', '"I have told you what I know about %t," says Marta, "and it did not take long."'],
    halla: ['"That\'s all I\'ve got on %t," says Halla. "If I hear any more I\'ll charge you for it."', '"%T? You\'ve had the whole measure. I don\'t do seconds."'],
    sigga: ['"Oh, %t," says Sigga. "It only came into my head. Things do, when my hands are busy."', '"I don\'t know why I said that about %t," says Sigga. "It was true, though."'],
    toke: ['"%T." Toke thinks about it. "No," he says. "That was all."', '"%T?" says Toke. "I said more than I meant to already."'],
    gorm: ['"I don\'t know any more about %t than I said," says Gorm, "and I wasn\'t sure of that."', '"%T? Did I say that?" Gorm goes back over it. "I did. Well, that\'s all there was of it."'],
    odd: ['"%T. What about it?" says Odd. "I\'d said it and I\'d finished."', '"That\'s all there is to %t," says Odd. "If there was more I\'d have charged you."'],
    brekka: ['"You\'ve had %t," says Brekka. "Ask for something I haven\'t already given you."', '"%T," says Brekka. "I said it once. It\'s still the same."'],
    fenn: ['"%T? I could go on," says Fenn, "but I should be making it up."', '"On %t," says Fenn, "I have now said everything I know, and possibly a little more."'],
    runa: ['"That\'s all of %t," says Runa. "There isn\'t a root to it."', '"%T? It was only the end of a sentence," says Runa. "It had to end somewhere."'],
    ivar: ['"%T?" says Ivar. "I had one thing to say about that, and it\'s gone now. You heard it go."', '"That\'s as much of %t as I\'ve kept," says Ivar. "You lose the edges of things, at my age."'],
    tova: ['"I don\'t know," says Tova. "It was just %t."', '"%T?" says Tova. "I only said it because it was next."'],
    girl: ['"It\'s just %t," says the girl. "I\'m busy."'],
    boy: ['The boy looks as though he has said quite enough about %t already.'],
    eyvind: ['"%T?" says Eyvind. "I don\'t know. I just thought I\'d say it."'],
    sigrun: ['"%T," says Sigrun. "That was me finished talking about it."'],
    oda: ['Oda looks at her hands. "I only meant %t," she says.'],
    bram: ['"%T?" says Bram. "I hear myself say all sorts, out here. Don\'t mind it."'],
    liv: ['"%T? I haven\'t got it on the board," says Liv, "so I couldn\'t tell you."'],
    snorri: ['"%T," says Snorri. "I only carry it."'],
    asgerd: ['"%T," says Asgerd. "I\'ve told you, and I\'ve told the door. That\'s everybody."'],
    '*': ['"%T? I only mentioned it. There\'s no more to it than I said."'],
  },
};
