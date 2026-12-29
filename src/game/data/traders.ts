// The carriers who come to the bell at a shelter, out past the first wall (engine/traders.ts): who they
// are, what each sells that nobody else does, and what is said. The things themselves are in jobgear.ts,
// with the rest of what can be carried. And the hound that one of them has with him (engine/hound.ts).
//
// Short, all of it: whoever reads this has a purse open.

import type { CharDef, Content, HoundDef, TradersDef } from '../../engine/types';

const chars: Record<string, CharDef> = {
  svala: {
    id: 'svala', name: 'Svala', nouns: ['svala', 'woman'],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'hood', tunic: 'red', legs: 'leather', boots: 'fur', cloak: 'gold', size: 1.06 },
    look: 'A broad woman in three coats and at least two hats, with a pencil behind each ear. She has already looked at your boots, and worked out what you paid for them.',
    talk: '"What do you need?" says Svala.',
  },
  botolf: {
    id: 'botolf', name: 'Botolf', nouns: ['botolf', 'man'],
    spec: { skin: 'skin', hair: 'grey', hairStyle: 'bald', beard: true, tunic: 'brown', legs: 'leather', boots: 'fur', cloak: 'fur', size: 1.1 },
    look: 'An old man with a beard you could lose a glove in. There is dog hair on him everywhere that there is not beard.',
    talk: 'Botolf nods.',
  },
  torvi: {
    id: 'torvi', name: 'Torvi', nouns: ['torvi', 'woman'],
    spec: { skin: 'skin', hair: 'ink', hairStyle: 'short', tunic: 'leather', legs: 'grey', boots: 'leather', cloak: 'blue', slung: true },
    look: 'A thin young woman with cropped hair, a bow on her back, and a bandage on each thumb. She tries every edge herself.',
    talk: '"Mind that," says Torvi. "It\'s sharp."',
  },
};

export const traders: TradersDef = {
  chars,
  who: [
    {
      id: 'svala',
      fine: [
        { item: 'farglass', cost: 160, pitch: '"Look through the small end," says Svala. "Everybody starts with the big end." Out of doors and by daylight, it puts the country round about on your map, from wherever you stand.', sold: '"Don\'t point it at the sun," says Svala, "or at anybody\'s window."' },
        { item: 'pocketcoat', cost: 280, pitch: '"Eleven pockets," says Svala, "and I\'ve only ever found ten." It is warm, it keeps the wind out, and you can carry a good deal more in it.', sold: 'Svala does up the top button for you, and steps back. "There. Now you look like somebody who pays."' },
      ],
      comes: [
        'Another bell answers yours, out in the trees. Then there is a pony, and behind the pony a woman in at least two hats, already undoing the ropes. "Svala," she says. "You rang, so you\'ve money. Come and look."',
        'Svala comes up behind her pony, talking. You think she began some way back. "And here you are," she finishes, "and here I am. Come and look."',
        '"I was only over the hill," says Svala, tying up the pony. "I\'m always only over the hill. It\'s a matter of having enough hills."',
      ],
      talk: [
        '"Botolf\'s got dogs, Torvi\'s got knives, and I\'ve got everything a person wants," says Svala. "Ring at another pole and you\'ll get one of them. You\'ll be sorry, and come back."',
        '"I had a shop once," says Svala. "It had a door. I sat behind it all day, and whoever I wanted to see was on the other side."',
        '"The pony\'s called Interest," says Svala. "He\'s slow, but he adds up."',
      ],
      ways: {
        way: '"There\'s a way down into the ground, %w of here," says Svala. "I sold a lamp to a man who went in. He said he\'d pay me when he came out." She puts it on your map.',
        sight: '"There\'s something to look at, %w," says Svala. "I don\'t say what it\'s for. I only say it\'s big." She puts it on your map.',
        beast: '"There\'s a dead elk %w of here," says Svala, "and I\'d like you to think about what does that to an elk." She puts it on your map. "It left tracks. You could lose a pony in them."',
      },
      words: {
        name: 'Svala', shrug: '"I couldn\'t tell you," says Svala. "I could sell you something, though."',
        haggle: '"Oh, good," says Svala, and rubs her hands. It takes some time, and both of you enjoy it. She takes a tenth off.',
        haggleOver: '"No, now you\'re just being rude," says Svala, and puts the tenth back on.',
      },
    },
    {
      id: 'botolf',
      fine: [
        { item: 'hound', cost: 350, pitch: 'There is a hound asleep on the load. It opens one eye. "She\'s not for everybody," says Botolf. She goes where you go, and into a fight ahead of you: she makes for whatever is about to strike.', sold: 'Botolf says something in her ear, for rather a long time. Then he lets go, and she comes and leans on your leg. "She likes you," he says. "Don\'t get used to it. She likes everybody."' },
        { item: 'houndpack', cost: 120, after: 'hound', pitch: 'Two bags and a strap, to go over a dog. "She\'d sooner be useful," says Botolf. You could carry a good deal more, with her to carry some of it.', sold: 'Botolf buckles it on, and she walks up and down in it to show everybody.' },
      ],
      comes: [
        'For some time nobody comes. Then the snow under the trees gets up and is dogs, five of them, and behind them an old man with a pony. "Botolf," he says. That seems to be all of it.',
        'The dogs come first, to see whether it is you. It is you. Botolf comes after them, with the pony.',
        'Botolf ties up the pony and nods to you. For him, this is a long speech.',
      ],
      talk: [
        'Botolf thinks. "Cold," he says.',
        '"Svala talks," says Botolf, after a while. "Torvi cuts herself. I\'ve got dogs."',
        'Botolf looks at the sky, and then at the biggest of the dogs, to see whether it agrees with him.',
      ],
      ways: {
        way: 'Botolf points %w, and then points down. He puts it on your map. "Dogs won\'t go in," he says.',
        sight: 'Botolf points %w. He holds a hand up over his head, as high as it will go, and then stands on the sledge and does it again. He puts it on your map.',
        beast: '"Lost a dog," says Botolf, and points %w. He puts a cross on your map, and presses rather hard. "There\'s tracks."',
      },
      words: {
        name: 'Botolf', shrug: 'Botolf thinks about it, for long enough that you wonder whether he heard. "No," he says.',
        haggle: 'Botolf looks at the dogs. The dogs look at you. One of them wags. He takes a tenth off.',
        haggleOver: 'The dogs have stopped wagging. The tenth goes back on.',
      },
    },
    {
      id: 'torvi',
      fine: [
        { item: 'sabre', cost: 420, pitch: '"It\'s from the south," says Torvi. "They fight in shirts there. It wants to be quick." It hits hard, and a swing of it takes hardly half the breath.', sold: '"That\'s how I did the left one," says Torvi, holding up a thumb.' },
        { item: 'hornbow', cost: 520, pitch: '"Horn, and sinew, and somebody\'s whole winter," says Torvi. No bow in this country strikes as hard.', sold: 'Torvi watches you draw it. "Other end up," she says.' },
        { item: 'scalecoat', cost: 640, pitch: '"Four hundred scales," says Torvi. "I counted. I sewed them." It turns more than any mail, and you can breathe in it.', sold: 'Torvi raps on your chest with her knuckles, twice, and seems satisfied.' },
      ],
      comes: [
        'You hear her before you see her. She clanks. "Torvi," says a thin young woman, stopping her pony with one hand. "If you want hats, you want Svala. This is the other sort of thing."',
        'Torvi comes up, clanking, with a new bandage on. "Don\'t ask," she says.',
        '"You\'re still alive," says Torvi, tying up the pony. "Good. The dead never buy anything twice."',
      ],
      talk: [
        '"I don\'t ask what it\'s for," says Torvi. "I ask how big it was, after."',
        '"Botolf says I ought to have a dog," says Torvi. "I\'ve got forty knives. What would the dog do?"',
        '"People go for the biggest one," says Torvi. "They swing it twice, and then they have to sit down. Buy the one you can swing nine times."',
      ],
      ways: {
        way: '"Hole in the ground, %w," says Torvi. "I sold four swords to people going in, and bought two back." She puts it on your map. "Not from the people."',
        sight: '"%W there\'s a thing you\'ll want to see," says Torvi. "I\'d take a rope." She puts it on your map.',
        beast: '"Something\'s killing elk %w," says Torvi. "Whole ones." She puts it on your map, and looks you over. "I could do you a price on a coat."',
      },
      words: {
        name: 'Torvi', shrug: '"Don\'t know," says Torvi. "Is it sharp?"',
        haggle: '"You\'ll only put it toward something blunt," says Torvi, and sighs. She takes a tenth off.',
        haggleOver: '"Twice," says Torvi. "That\'s nerve." She puts the tenth back on.',
      },
    },
  ],
  buys: { potion: 7, smokedmeat: 4, torch: 3, firewood: 3, cloth: 6, nails: 7, firepot: 18 },
  wants: ['pelt', 'deerhide', 'bearskin', 'amber', 'eiderdown', 'shedantler', 'blackglass', 'heartwood', 'foxpelt', 'ore'],
  purse: { holds: 240, day: 80 },
  tell: { way: 20, sight: 15, beast: 30 },
  ride: { base: 8, each: 3, pace: 90 },
  words: {
    box: '%t has %n silver to buy with.',
    buy: 'Buy supplies', sell: 'Sell', leave: 'Nothing for now',
    fine: 'See what is under the canvas', fineTitle: 'Three knots, and the canvas comes back.', fineLeft: 'The canvas comes back. There is only pony feed under it now.',
    take: 'Buy it', no: 'Leave it',
    tell: 'Ask the way to somewhere', tellTitle: 'The carriers go everywhere, and will tell you what they have seen, for silver.',
    way: 'A way underground', sight: 'Something worth seeing', beast: 'A great beast',
    wayShort: 'way down', sightShort: 'landmark', beastShort: 'beast',
    nothing: 'There is nothing of that kind near here that you have not been to.',
    ride: 'Be taken somewhere', rideTitle: 'There is room on the back of the sledge.', noRide: 'There is nowhere on your map that the carriers could take you to from here. You could ask them about somewhere.',
    rideTo: 'You pay %n silver and sit on the back with your feet hanging down. It takes %h. You are put down at %s.',
    noSilver: 'You have not got the silver.', noRoom: 'There is no room in your pack for that.',
    bought: 'You buy %s, for %n silver.', sold: 'You sell %s, for %n silver.',
    boxEmpty: 'There is not enough left in the purse to pay for it.',
    notSold: 'There is none of that on the sledge. There are %s.', notBought: 'That is not something the carriers have a use for.',
    far: 'Nobody has that in this country, so it fetches double.',
    wants: 'Wanted today, at three times the price: %s.',
    hear: 'You ring the bell. Presently somebody rings one back.',
    sulk: 'You ring the bell. Somebody rings one back, and then you hear it going away. The carriers have heard about you.',
    paid: '%t looks the load over, and counts %n silver into your hand.', paidLess: '%t looks the load over, and sighs, and counts %n silver into your hand.',
    here: '%t is here already.',
    pony: 'A small shaggy pony, in harness. It has icicles in its beard, and opinions.', petPony: 'The pony allows it. Then it goes through your pockets.',
    told: 'The carriers told you of it: %s, %w.', toldName: 'Somewhere you were told of',
    cloth: 'What the carriers have for sale, set out on a cloth in the snow.',
    onMap: 'It is marked on your map.',
    glass: 'You put it to your eye. Everything is suddenly much nearer, and has not noticed.', glassAgain: 'You have seen all there is to see from here.', glassFog: 'You put it to your eye, and look at some cloud, much nearer.', glassDark: 'You put it to your eye. It is a very good view of the dark.', glassIn: 'You get a very good view of the wall.', glassNear: 'You can see all there is of this country without it.',
    potWhere: 'There is nobody here to throw it at.', potLast: 'That was the last of the fire pots.', potSoon: 'Your arm is not back from the last one yet.',
  },
};

const coat = { skin: 'fur', hair: 'cream', hairStyle: 'short', tunic: 'red', legs: 'fur', boots: 'fur' } as const;
export const hound: HoundDef = {
  names: ['Bramble', 'Soot', 'Thistle', 'Duchess'],
  spec: { body: 'hound', ...coat },
  packed: { body: 'hound', ...coat, cloak: 'leather' },
  words: {
    called: 'the hound', name: 'Botolf says that she has been waiting for a name. You can type CALL HER and any name you like.',
    names: 'What will you call her?', named: '"%n," you say. Her ears go up. That will do, then.',
    look: '%N, your hound: long in the leg, rough in the coat, and grey as a wet afternoon. She is watching you, in case you do something interesting.',
    asIs: 'Just "the hound"',
    bites: '%N has it by the leg.', off: '%N goes in, all teeth.', bay: '%N will not go near that. She tells it what she thinks of it.',
    fed: 'You give %n %s. It does not touch the sides.', noFood: 'You have nothing that %n would call food.',
  },
  says: {
    pet: ['You scratch %n behind the ear. Her back leg goes by itself.', '%N leans on you until you nearly fall over.', 'You make a fuss of %n. She was hoping you would.'],
    good: ['%N knows.', '%N wags so hard that the back half of her nearly overtakes the front.'],
    sit: ['%N sits. She looks round to see who noticed.', '%N sits, very slowly, a bit at a time, in case you change your mind.'],
    stay: ['%N stays. You take two steps, and she is staying there too.'],
    fetch: ['You throw a stick. %N brings back a different stick, a better one.', 'You throw a stick. %N watches it go, and looks at you with sympathy, and fetches it.', 'You throw a snowball. %N spends some time looking for it.'],
    call: ['%N was here already. She comes a little nearer, to be polite.'],
    talk: ['You tell %n about it. She puts her head on one side, and then on the other.', '%N listens to all of it. It is more than most people do.'],
    howl: ['You howl. %N looks at you, embarrassed, and then joins in.'],
  },
};

export const traderFeats: NonNullable<Content['feats']> = [
  { id: 'hounded', name: 'Four More Feet', points: 10, if: [{ flag: 'bought.hound' }], did: 'You bought a hound of Botolf, or she let him think so.', shout: 'You\'ve got a DOG! Does she bite? Does she bite brothers?' },
  { id: 'canvas', name: 'Under Three Canvases', points: 25, if: ['farglass', 'pocketcoat', 'hound', 'houndpack', 'sabre', 'hornbow', 'scalecoat'].map((i) => ({ flag: `bought.${i}` })), did: 'You have bought everything the three carriers keep under the canvas.', shout: 'You bought all of it? What do they do now? Do they go home?' },
];
