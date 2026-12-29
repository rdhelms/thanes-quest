// What comes of the jobs in jobs.ts that can be carried: the heads of the great beasts, what is made of
// them, and a sledge on its rope; and what all of it, and the beasts, are called. This comes with the
// rest of what there is to carry, so that a game begun again with one of them in the bag knows what it is.

import type { ItemDef, MakeDef } from '../../engine/types';

const SELL = 'It would fetch 30 silver at a stall of the carriers\', or look well on a wall.';
export const jobItems: Record<string, ItemDef> = {
  boarhead: { id: 'boarhead', weight: 6, icon: 'pelt', name: "great boar's head", nouns: ['boarhead'], kind: 'misc', look: `The head of a great boar, tusks and all. ${SELL}` },
  icebearhead: { id: 'icebearhead', weight: 6, icon: 'pelt', name: "white bear's head", nouns: ['icebearhead'], kind: 'misc', look: `The head of a white bear, with the hide behind it. ${SELL}` },
  lionhead: { id: 'lionhead', weight: 6, icon: 'pelt', name: "snow lion's head", nouns: ['lionhead'], kind: 'misc', look: `The head of a snow lion, with the hide behind it. ${SELL}` },
  tuskhelm: { id: 'tuskhelm', weight: 2, icon: 'hood', name: 'boar-tusk helmet', nouns: ['tuskhelm'], kind: 'gear', slot: 'head', warm: 10, keeps: ['wind'], mods: { armor: 12, stamina: 20 }, wear: { hood: 'cream' }, look: 'Plates of tusk, sewn in rows on leather. It turns more of a blow than iron does, and it is warm, and nobody pushes in front of you.' },
  icecloak: { id: 'icecloak', weight: 6, icon: 'pelt', name: 'white bear cloak', nouns: ['icecloak'], kind: 'wrap', warm: 48, passes: 'bear', wear: { cloak: 'white', mantle: 'white' }, look: 'The whole of a white bear, less the bear. There is nothing warmer. Lie down in it and you would be taken for weather.' },
  lionboots: { id: 'lionboots', weight: 2, icon: 'boots', name: 'pair of lion-foot boots', plural: 'pairs of lion-foot boots', nouns: ['lionboots', 'boots'], kind: 'gear', slot: 'feet', warm: 14, keeps: ['legs', 'drifts'], wear: { boots: 'fur' }, look: 'Boots made out of a snow lion\'s feet, pads and all. You go over deep snow as if it were a floor, and make no noise about it.' },
  sledge: { id: 'sledge', weight: 0, icon: 'chest', name: 'loaded sledge', nouns: ['loadsledge'], kind: 'misc', keep: 'It is not yours to give away.', look: 'Somebody else\'s goods, on a rope.', follows: { body: 'sledge', size: 1, skin: 'leather', hair: 'brown', hairStyle: 'short', tunic: 'leather', legs: 'leather', boots: 'leather' }, offer: { label: 'Drop the rope', say: 'drop the rope', if: [{ calm: false }] } },
};

// What comes off what lives in one far country and no other (natives.ts), and what is made of it.
Object.assign(jobItems, {
  trollknuckle: { id: 'trollknuckle', weight: 2, icon: 'lump', name: "troll's knuckle", nouns: ['trollknuckle'], kind: 'misc', look: 'Grey stone, with a wart on it. It would fetch 14 silver at a stall of the carriers\', or go on the back of a glove.' },
  pikejaw: { id: 'pikejaw', weight: 3, icon: 'antler', name: "black pike's jaw", nouns: ['pikejaw'], kind: 'misc', look: 'As long as your arm, with two hundred teeth in it, all pointing inward. It would fetch 12 silver at a stall of the carriers\'.' },
  pinion: { id: 'pinion', weight: 1, icon: 'feather', name: "eagle's pinion", nouns: ['pinion'], kind: 'misc', look: 'A brown feather as long as your arm, with a pale bar across it.' },
  cinderheart: { id: 'cinderheart', weight: 1, icon: 'lump', name: 'live coal', nouns: ['cinderheart'], kind: 'misc', look: 'It is out of a cinderback, and it has not gone out. You carry it in the snow you found it in, which keeps melting.' },
  trollgloves: { id: 'trollgloves', weight: 4, icon: 'mittens', name: 'pair of troll gauntlets', plural: 'pairs of troll gauntlets', nouns: ['trollgloves', 'mittens'], kind: 'gear', slot: 'hands', warm: 10, keeps: ['hands'], mods: { dmg: 15, armor: 5 }, wear: { mitts: 'rock' }, look: 'Hide gauntlets, with a troll across the back of them. Whatever you hit, the troll hits it too.' },
  jawclub: { id: 'jawclub', weight: 6, icon: 'hatchet', name: 'pike-jaw club', nouns: ['jawclub'], kind: 'weapon', power: 12, mods: { open: 60 }, look: 'The jaw of a black pike on an ash pole. It does its best work on something that is not ready for it.' },
  eaglecloak: { id: 'eaglecloak', weight: 2, icon: 'pelt', name: 'eagle-feather cloak', nouns: ['eaglecloak'], kind: 'wrap', warm: 28, mods: { stamina: 45 }, wear: { cloak: 'chestnut', mantle: 'chestnut' }, look: 'Brown feathers, laid like slates. It weighs nothing at all, and your breath comes easier in it. You have tried jumping off things.' },
  coalcharm: { id: 'coalcharm', weight: 1, icon: 'amulet', name: 'coal in a cage', plural: 'coals in cages', nouns: ['coalcharm', 'trinket'], kind: 'trinket', warm: 30, mods: { regen: 10 }, look: 'A live coal in a little iron cage, on a thong. Worn under your shirt, it is as good as another coat, and small hurts mend sooner.' },
} satisfies Record<string, ItemDef>);

// What the carriers sell, out past the first wall, that nobody else does (traders.ts, and engine/traders.ts).
Object.assign(jobItems, {
  farglass: { id: 'farglass', weight: 1, icon: 'amulet', name: 'far-glass', plural: 'far-glasses', nouns: ['farglass'], kind: 'misc', use: [{ run: 'farglass' }], offer: { label: 'Use the far-glass', say: 'use the far-glass', if: [{ flag: 'glass.fresh' }, { calm: true }] }, look: 'A brass tube, with a glass at each end. Out of doors and by daylight, it puts the country round about on your map.' },
  pocketcoat: { id: 'pocketcoat', weight: 0, icon: 'pelt', name: 'coat of eleven pockets', plural: 'coats of eleven pockets', nouns: ['pocketcoat'], kind: 'wrap', warm: 38, keeps: ['wind'], carry: 20, keep: 'You would have to empty it first, and there is the eleventh pocket.', wear: { cloak: 'red', mantle: 'gold', collar: 'gold' }, look: 'Red wool, with gold braid, and pockets in it everywhere there could be one. You can carry a good deal more in it. You have found ten of them.' },
  firepot: { id: 'firepot', weight: 1, icon: 'potion', name: 'fire pot', nouns: ['firepot'], kind: 'misc', use: [{ run: 'firepot' }], look: 'A clay pot with a rag in the neck. Thrown at somebody, it bursts, and everything near them is on fire as well. Beasts do not stay for it.' },
  hound: { id: 'hound', weight: 0, keep: 'You look at her. She looks at you. You could no more do that than fly.', icon: 'pelt', name: 'hound', nouns: ['dog'], kind: 'misc', use: [{ run: 'houndPet' }], look: 'Your hound: long in the leg, rough in the coat, and grey as a wet afternoon. In a fight she makes for whatever is about to strike you.' },
  houndpack: { id: 'houndpack', weight: 0, keep: 'She is wearing it, and is proud of it.', icon: 'chest', name: "hound's pack", nouns: ['houndpack'], kind: 'misc', carry: 25, look: 'Two bags and a strap, on a dog. You can carry a good deal more, with her to carry some of it.' },
  sabre: { id: 'sabre', weight: 4, icon: 'sword', name: 'southern sabre', nouns: ['sabre', 'sword'], kind: 'weapon', power: 17, mods: { breath: -45 }, look: 'Thin, curved, and in a hurry. A swing of it takes hardly half the breath that another sword would.' },
  hornbow: { id: 'hornbow', weight: 4, icon: 'bow', name: 'horn bow', nouns: ['hornbow', 'bow'], kind: 'bow', power: 13, look: 'Horn on the inside, sinew on the outside, and it bends the wrong way until it is strung. No bow in the country strikes as hard.' },
  scalecoat: { id: 'scalecoat', weight: 14, icon: 'hide', name: 'coat of scales', plural: 'coats of scales', nouns: ['scalecoat', 'mail'], kind: 'armor', power: 38, mods: { stamina: 20 }, wear: { tunic: 'metal', mail: true, collar: 'gold' }, look: 'Four hundred little plates, each lying on the next like the scales of a fish. It moves when you do, and your breath comes easier in it than in mail.' },
} satisfies Record<string, ItemDef>);

// The dragons: what each is called, what its head is like, and what a shield of its scales is.
const DRAGONS = [
  ['', 'black', 'It is still warm, and may always be.', 'It is warm to the hand, and hisses if it is snowed on.'],
  ['red', 'red', 'The mane has gone out, but it is as well not to breathe on it.', 'It has a glow to it after dark, and moths come.'],
  ['pale', 'white', 'It is cold enough to hurt, and does not thaw.', 'It is cold right through, and standing it by a fire makes no difference to it.'],
];
for (const [k, colour, head, shield] of DRAGONS) {
  jobItems[`${k}wyrmhead`] = { id: `${k}wyrmhead`, weight: 6, icon: 'pelt', name: `${colour} dragon's head`, nouns: [`${k}wyrmhead`, 'wyrmhead'], kind: 'misc', look: `The head of a dragon. ${head} ${SELL.replace('30', '60')}` };
  jobItems[`${k}scaleshield`] = { id: `${k}scaleshield`, weight: 6, icon: 'shield', name: `${colour} scale shield`, nouns: [`${k}scaleshield`, 'scaleshield', 'shield'], kind: 'shield', power: 30, mods: { parry: 4 }, look: `Scales, laid like slates. No shield turns more. ${shield}` };
}

export const jobNouns: Record<string, string[]> = {
  troll: ['trolls', 'ogre', 'giant troll'], trollrock: ['mossy rock', 'troll rock'], trollheap: ['troll heap', 'trolls heap', "troll's heap", 'heap of things', 'cartwheel'], pike: ['black pike', 'giant pike', 'big fish'], eagle: ['fell eagle', 'giant eagle', 'great eagle', 'big bird'], cinderback: ['cinder back', 'cinder beast', 'slag beast'],
  trollknuckle: ['trolls knuckle', "troll's knuckle", 'troll knuckle', 'knuckle'], pikejaw: ['pikes jaw', "pike's jaw", 'pike jaw', 'black pikes jaw', "black pike's jaw"], pinion: ['eagles pinion', "eagle's pinion", 'eagle feather', 'eagle feathers', 'pinions', 'eagles feather'], cinderheart: ['live coal', 'cinder heart', 'cinderback coal'],
  trollgloves: ['troll gauntlets', 'pair of troll gauntlets', 'troll gloves', 'gauntlets'], jawclub: ['pike jaw club', 'pike-jaw club', 'jaw club'], eaglecloak: ['eagle feather cloak', 'eagle-feather cloak', 'eagle cloak', 'feather cloak'], coalcharm: ['coal in a cage', 'caged coal', 'coal charm'],
  farglass: ['far glass', 'far-glass', 'spyglass', 'spy glass', 'telescope', 'brass tube'], pocketcoat: ['coat of eleven pockets', 'eleven pockets', 'coat of pockets', 'pocket coat', 'red coat', 'pockets'], firepot: ['fire pot', 'fire pots', 'firepots', 'fire-pot', 'fire-pots', 'clay pot'],
  houndpack: ["hound's pack", 'hounds pack', 'hound pack', 'dog pack', "dog's pack", 'dogs pack'], sabre: ['southern sabre', 'saber', 'sabres', 'curved sword', 'southern sword'], hornbow: ['horn bow', 'horn bows'], scalecoat: ['coat of scales', 'scale coat', 'scale mail', 'scales coat'],
  svala: [], botolf: [], torvi: [], pony: ['ponies'],
  loadsledge: ['loaded sledge', 'loaded sled', 'laden sledge'],
  boar: ['great boar', 'pig', 'hog'], icebear: ['white bear', 'ice bear', 'polar bear'], redwyrm: ['red dragon'], palewyrm: ['white dragon', 'pale dragon'], lion: ['snow lion', 'cat', 'big cat', 'snow leopard', 'leopard'], wyrm: ['dragon', 'black dragon', 'great wyrm', 'drake'],
  boarhead: ['boars head', "boar's head", 'great boars head', 'tusks', 'tusk'], icebearhead: ['bears head', "bear's head", 'white bears head', 'white bear hide'], lionhead: ['lions head', "lion's head", 'snow lions head', 'lion skin', 'lion hide'], redwyrmhead: ['red dragons head', "red dragon's head", 'red dragon head'], palewyrmhead: ['white dragons head', "white dragon's head", 'white dragon head', 'pale dragon head'], wyrmhead: ['black dragons head', "black dragon's head", 'wyrms head', "wyrm's head", 'dragons head', 'dragon head'],
  tuskhelm: ['tusk helmet', 'boar tusk helmet', 'tusk helm', 'boar helmet'], icecloak: ['white bear cloak', 'white cloak'], lionboots: ['lion boots', 'lion foot boots', 'pair of lion foot boots'], redscaleshield: ['red scale shield', 'red shield', 'red dragon shield', 'red dragon scale shield'], palescaleshield: ['white scale shield', 'white shield', 'white dragon shield', 'white dragon scale shield'], scaleshield: ['black dragon scale shield', 'scale shield', 'wyrm scale shield', 'wyrm shield', 'dragon shield', 'dragon scale shield'],
};

export const jobRecipes: MakeDef['recipes'] = [
  { id: 'tuskhelm', label: 'A boar-tusk helmet', names: ['boar tusk helmet', 'tusk helmet', 'tusk helm', 'helmet', 'helm'], of: { boarhead: 1, deerhide: 1 }, why: 'It turns more than iron does, it is warm, and your breath comes back sooner in it.', done: 'You split the tusks into plates and sew them on, row over row. It takes both of them.' },
  { id: 'icecloak', label: 'A white bear cloak', names: ['white bear cloak', 'white cloak', 'cloak'], of: { icebearhead: 1, cloth: 1 }, why: 'Nothing is warmer, and bears do not know you from one of their own.', done: 'You line the hide with the cloth, and leave the paws on, for fastening.' },
  { id: 'lionboots', label: 'Lion-foot boots', names: ['lion foot boots', 'lion boots', 'boots'], of: { lionhead: 1, deerhide: 1 }, why: 'They do all that hide boots and snowshoes do, together.', done: 'You use the feet as they are. They were good feet.' },
  { id: 'trollgloves', label: 'Troll gauntlets', names: ['troll gauntlets', 'troll gloves', 'gauntlets', 'gloves'], of: { trollknuckle: 1, deerhide: 1 }, why: 'You hit harder in them, and they turn a blow.', done: 'You split the knuckle into four, and rivet it across the backs.' },
  { id: 'jawclub', label: 'A pike-jaw club', names: ['pike jaw club', 'pike-jaw club', 'jaw club', 'club'], of: { pikejaw: 1, firewood: 1 }, why: 'It strikes a good deal harder at anything staggered.', done: 'You lash the jaw to the best stick of the bundle, teeth outward. You check that they are outward.' },
  { id: 'eaglecloak', label: 'An eagle-feather cloak', names: ['eagle feather cloak', 'eagle-feather cloak', 'eagle cloak', 'feather cloak', 'cloak'], of: { pinion: 2, cloth: 1 }, why: 'It weighs next to nothing, and your breath comes easier in it.', done: 'You split the feathers down the quill, and split them again, and sew them on in rows.' },
  { id: 'coalcharm', label: 'A coal in a cage', names: ['coal in a cage', 'caged coal', 'coal charm', 'charm', 'amulet'], of: { cinderheart: 1, nails: 2 }, why: 'Worn, it is as warm as another coat, and hurts mend sooner.', done: 'You bend the nails round it while it is still telling you not to.' },
  ...DRAGONS.map(([k, colour]) => ({ id: `${k}scaleshield`, label: `A ${colour} scale shield`, names: [`${colour} dragon scale shield`, `${colour} scale shield`, `${colour} dragon shield`, 'dragon scale shield', 'scale shield', 'dragon shield', 'shield'], of: { [`${k}wyrmhead`]: 1, firewood: 1 }, why: 'No other shield turns as much.', done: 'You lay the scales like slates, from the bottom up.' })),
];
