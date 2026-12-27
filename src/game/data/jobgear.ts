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
  loadsledge: ['loaded sledge', 'loaded sled', 'laden sledge'],
  boar: ['great boar', 'pig', 'hog'], icebear: ['white bear', 'ice bear', 'polar bear'], redwyrm: ['red dragon'], palewyrm: ['white dragon', 'pale dragon'], lion: ['snow lion', 'cat', 'big cat', 'snow leopard', 'leopard'], wyrm: ['dragon', 'black dragon', 'great wyrm', 'drake'],
  boarhead: ['boars head', "boar's head", 'great boars head', 'tusks', 'tusk'], icebearhead: ['bears head', "bear's head", 'white bears head', 'white bear hide'], lionhead: ['lions head', "lion's head", 'snow lions head', 'lion skin', 'lion hide'], redwyrmhead: ['red dragons head', "red dragon's head", 'red dragon head'], palewyrmhead: ['white dragons head', "white dragon's head", 'white dragon head', 'pale dragon head'], wyrmhead: ['black dragons head', "black dragon's head", 'wyrms head', "wyrm's head", 'dragons head', 'dragon head'],
  tuskhelm: ['tusk helmet', 'boar tusk helmet', 'tusk helm', 'boar helmet'], icecloak: ['white bear cloak', 'white cloak'], lionboots: ['lion boots', 'lion foot boots', 'pair of lion foot boots'], redscaleshield: ['red scale shield', 'red shield', 'red dragon shield', 'red dragon scale shield'], palescaleshield: ['white scale shield', 'white shield', 'white dragon shield', 'white dragon scale shield'], scaleshield: ['black dragon scale shield', 'scale shield', 'wyrm scale shield', 'wyrm shield', 'dragon shield', 'dragon scale shield'],
};

export const jobRecipes: MakeDef['recipes'] = [
  { id: 'tuskhelm', label: 'A boar-tusk helmet', names: ['boar tusk helmet', 'tusk helmet', 'tusk helm', 'helmet', 'helm'], of: { boarhead: 1, deerhide: 1 }, why: 'It turns more than iron does, it is warm, and your breath comes back sooner in it.', done: 'You split the tusks into plates and sew them on, row over row. It takes both of them.' },
  { id: 'icecloak', label: 'A white bear cloak', names: ['white bear cloak', 'white cloak', 'cloak'], of: { icebearhead: 1, cloth: 1 }, why: 'Nothing is warmer, and bears do not know you from one of their own.', done: 'You line the hide with the cloth, and leave the paws on, for fastening.' },
  { id: 'lionboots', label: 'Lion-foot boots', names: ['lion foot boots', 'lion boots', 'boots'], of: { lionhead: 1, deerhide: 1 }, why: 'They do all that hide boots and snowshoes do, together.', done: 'You use the feet as they are. They were good feet.' },
  ...DRAGONS.map(([k, colour]) => ({ id: `${k}scaleshield`, label: `A ${colour} scale shield`, names: [`${colour} dragon scale shield`, `${colour} scale shield`, `${colour} dragon shield`, 'dragon scale shield', 'scale shield', 'dragon shield', 'shield'], of: { [`${k}wyrmhead`]: 1, firewood: 1 }, why: 'No other shield turns as much.', done: 'You lay the scales like slates, from the bottom up.' })),
];
