// The ways through the first wall, each its own place: its own people, what they are there for,
// and the way past that comes out of that. Keyed by the pass's cell. Further out, the passes are
// held as the marches' `holds` have it.

import { since } from './days';
import { RAGNA_HOME, WAITING } from './ragna';
import type { CharDef, Cond, CrossingDef, EnemyDef, TollDef } from '../../engine/types';

const near = (id: string, d?: number): Cond => (d ? { near: id, d } : { near: id });
/** Anything a fire could be lit with. */
const SPARK: Cond = { any: [{ has: 'flint' }, { has: 'torch' }, { knows: 'flame' }] };
/** The room of a pass, from its cell ("-2,6"). */
const wild = (cell: string): string => `wild_${cell.replace(',', '_')}`;
const let_ = (cell: string): Cond => ({ flag: `let.${wild(cell)}` });
const open = (cell: string): Cond => ({ flag: `pass.${wild(cell)}` });
const shut = (id: string): Cond => ({ not: open(id) });

/** The winter has broken: whoever held a gap because of it has no more reason to. */
const BROKEN: Cond = { flag: 'winter.broken' };

/** What pays a toll, and how it is offered: as at any pass. */
const PAY = ['buy toll', 'give toll', 'buy reaver', 'buy bandit', 'buy toll reaver', 'buy toll bandit', 'give toll reaver', 'give toll bandit', 'buy gap', 'buy'];

const NAMED = ['ask reaver ragna', 'ask bandit ragna', 'ask reaver sledge', 'ask bandit sledge'];

/** Having carried one of their own home gets anybody through any gap held by reavers. Every Eldmark reaver has heard. */
const ragna = (said: string, going = '"They\'re taking her home?" Nobody says anything for a while. "Go on through, then. Keep your silver."'): TollDef['answers'] => [
  { on: NAMED, if: RAGNA_HOME, free: true, say: said },
  { on: NAMED, if: WAITING, free: true, say: going },
  { on: NAMED, if: [since('bier.fought')], say: '"We heard about the sledge at Thorn Dell." That is all anybody says, and nobody moves out of your way.' },
];

/** Folk of the passes, as foes: whoever speaks for the rest. */
export const crossingFoes: Record<string, Partial<EnemyDef> & { from: string }> = {
  // The toll-house.
  chainman: {
    from: 'tollman', name: 'reaver', sits: [],
    look: 'A broad man in a fur cloak, sitting on the toll-house chain as if it were a bench, with his sword across his knees. The chalk on the board behind him is in the same hand as the chalk on his sleeve.',
    warn: '"Far enough," says the man on the chain, without getting off it. "Read the board."',
    hail: '"Read the board," says the man on the chain. "The chalk, not the paint."',
    kills: 'The man on the chain takes what you had, and chalks it up on the board, under ALL OF IT.',
  },
  // Eldmark Nick.
  asgerd: {
    from: 'tollman', name: 'reaver', nouns: ['asgerd', 'reaver', 'bandit', 'woman'],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'long', tunic: 'grey', legs: 'leather', boots: 'fur', cloak: 'fur', collar: 'fur', armed: true, size: 1.02 },
    look: 'A tall woman with frost in her eyebrows and the look of somebody who has not slept lying down for a long time. An iron door-key hangs at her neck on a thong.',
    warn: '"Stop there," says the woman by the fire, and gets up. "Nobody goes up the nick who doesn\'t pay for it."',
    hail: '"Wood or silver," says the woman. "Silver doesn\'t burn, but there\'s a man at the Ferry who\'ll sell you wood for it."',
    strikes: 'The reaver woman\'s blade finds you.',
    kills: 'The reaver woman goes back to the fire, and puts another beam on it.',
  },
  // The ferry folk.
  ferryman: {
    from: 'tollman', name: 'ferryman', nouns: ['reaver', 'bandit', 'ferryman', 'bram'],
    spec: { skin: 'skin', hair: 'grey', hairStyle: 'short', beard: true, tunic: 'blue', legs: 'leather', boots: 'fur', cloak: 'leather', armed: true, size: 1.05 },
    look: 'A big grey man in oilskins gone stiff with frost, with hands cracked across every knuckle. He stands the way a man stands in a boat, even here.',
    warn: '"Fare first," calls the big grey man, and comes out of the tent. "Same as on the water."',
    hail: '"Fare\'s a penny," says the ferryman. "Always was."',
    strikes: 'The ferryman\'s cudgel catches you.',
    kills: 'The ferryman takes his penny off you, and leaves the rest. He is not a thief.',
  },
  // Tally Gap.
  reeve: {
    from: 'tollman', name: 'reeve', nouns: ['reaver', 'bandit', 'reeve'],
    look: 'A heavy man with a chain of office round his neck, over a fur cloak. The chain has nothing hung on it now, and he still wears it.',
    warn: '"Name, and silver," says the man with the chain round his neck, and gets up. "In that order. The old man writes it down."',
    hail: '"The old man writes it down," says the reeve. "Name, and silver. Eldmark always kept a good register."',
    kills: 'The reeve takes your silver. In the tent the old man writes it down.',
  },
  // Robbers' Gap.
  ulf: {
    from: 'tollman', name: 'reaver', nouns: ['reaver', 'bandit', 'ulf'], sits: [],
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'hood', beard: true, tunic: 'red', legs: 'leather', boots: 'fur', cloak: 'fur', collar: 'fur', size: 1.12, holds: 'cup' },
    look: 'The biggest man you have ever seen sitting on snow, with a horn cup in a hand like a shovel. He drinks from it as if it had done something to him.',
    warn: '"Toll," says the big man by the cask, without getting up. "Then sit down and have a cup. I\'m sick of their faces."',
    hail: '"All your silver," says the big man, "unless you\'re from Hollowmere."',
    kills: 'The big man sits back down by his cask, and looks at his cup, and does not drink from it.',
  },
};

// -------------------------------------------------------------------------------------------

const DROVERS = '-2,6';
const drovers: CrossingDef = {
  name: "Drovers' Notch",
  hold: 'pack',
  thaw: { if: [{ thaw: 1 }], say: 'The notch is empty. There are deer on the move again, and the wolves have gone after them.' },
  life: ['wolf', 'wolf', 'wolf'],
  lies: true,
  opening: 'An old drove road comes across the fell here between two walls of piled stones, and goes into a notch in the wall. At either side of the mouth of it is a ring of blackened fire-stones, and beside the road a standing stone is cut all over with strokes.',
  look: 'Wolves lie across the throat of the notch, chins on their paws, the way dogs wait at a gate. Whatever comes down the road to go %s has to go by them, and they know it.',
  let: 'The drove road goes %s through the notch, past the drovers\' fire. Nothing lies in the throat of it now.',
  beaten: 'The drove road goes %s through the notch. Nothing waits at the mouth of it now.',
  held: 'Every time you make for the notch a wolf is up and in your way, not hurrying. They have waited at this gate a long time, and they are good at it.',
  slip: 'You walk down the old road between them. They watch you go by with their chins on their paws, because that is all of them the word has left. As you come out of the far end, something howls behind you, short and puzzled.',
  open: 'The last of the wolves is down. Nothing waits at the drovers\' gate now.',
  far: 'An old road goes into a notch in it, %s, and grey shapes lie across the mouth of the notch.',
  mark: 'none',
  warn: 'A wolf lifts its head off its paws and looks at you, and does not get up. Not yet.',
  keeps: ['A wolf lies across the throat of the notch, chin on its paws, and watches you.', '%s lie across the throat of the notch, chins on their paws, and watch you.'],
  props: [
    { t: 'tallystone', x: 100, y: 104, h: 30 },
    // The drove road's walls, coming down either side of it to the throat of the notch.
    { t: 'dyke', x: 78, y: 100, x1: 136, y1: 111, h: 13, seed: 3, z: 170 },
    { t: 'dyke', x: 242, y: 100, x1: 184, y1: 111, h: 13, seed: 8, z: 170 },
  ],
  when: [
    { if: [{ not: let_(DROVERS) }], props: [{ t: 'campfire', x: 52, y: 112, v: 'ash' }, { t: 'campfire', x: 268, y: 112, v: 'ash' }] },
    { if: [let_(DROVERS)], props: [{ t: 'campfire', x: 52, y: 112 }, { t: 'campfire', x: 268, y: 112, v: 'ash' }] },
  ],
  things: [
    {
      id: 'rings', nouns: ['hearth', 'ash', 'woodpile'], x: 52, y: 114, reach: 34, knot: true, try: ['light the fire'],
      look: 'A ring of fire-blackened stones, as wide as a cartwheel, and beside it a stack of split wood under a flat stone, laid ready and never used. There is another ring like it on the other side of the road. The drovers kept a fire at each side of the notch, and brought their beasts through between them.',
      lookWhen: [{ if: [let_(DROVERS)], look: 'The drovers\' fire is burning in its ring, on wood they split and never burned.' }],
      tryWhen: [{ if: [let_(DROVERS)], try: [] }],
    },
    {
      id: 'tally', nouns: ['inscription', 'menhir'], x: 104, y: 106, reach: 30, try: ['read the tally'],
      look: 'A standing stone at the mouth of the notch, cut all over with strokes in rows.',
    },
  ],
  rules: [
    {
      on: ['light hearth', 'light', 'light woodpile', 'use flint', 'use flint hearth', 'use torch hearth', 'light hearth flint', 'cast flame', 'use woodpile'], aim: { at: 'light the fire', use: 'hearth', knot: true }, if: [shut(DROVERS), near('rings'), SPARK],
      do: [
        { run: 'letBy', arg: wild(DROVERS) }, { warm: 20 },
        { say: 'The wood under the stone is as dry as the day it was split, and it goes up at the first spark. The wolves get up. They look at the fire, not at you, and one by one they go off up a cleft in the side of the notch, the way their mothers must have taught them to, and their mothers\' mothers, when there were still droves to wait for. The road south is open.' },
      ],
    },
    { on: ['light hearth', 'light', 'light woodpile', 'use woodpile'], if: [shut(DROVERS), near('rings')], do: [{ say: 'The wood is there, and dry, and you have nothing to strike a light with.' }] },
    { on: ['light hearth', 'light', 'light woodpile', 'use woodpile'], if: [shut(DROVERS)], do: [{ say: 'The fire-ring is over by the road wall, out of the wolves\' way. Go to it.' }] },
    { on: ['take woodpile'], if: [near('rings')], do: [{ say: 'It was split for this ring, by somebody who meant to come back and light it. You leave it where it is.' }] },
    { on: ['read inscription', 'count inscription', 'read menhir', 'look inscription', 'count'], if: [near('tally')], do: [{ say: 'A row of strokes for every drove, cut by somebody counting the beasts through. The first rows run the width of your arms. Each one is shorter than the one above it. The last row has nine strokes in it, and below that the stone is clean.' }] },
    { on: ['carve inscription', 'carve menhir', 'carve'], if: [near('tally')], do: [{ say: 'You scratch one stroke under the nine with the point of a stone, for yourself. You are not a drove. It seems right anyway.' }, { set: 'drovers.carved' }] },
    { on: 'orun', do: [{ say: 'ORUN. Under the snow the road is trodden a foot deep: cattle and sheep and goats, going south through the notch, years of them. On top of all of them are the prints of wolves, lying down in the same places, winter after winter after winter.' }] },
  ],
};

// -------------------------------------------------------------------------------------------

const TOLLHOUSE = '3,6';
const tollhouse: CrossingDef = {
  name: 'The Toll-House',
  thaw: { if: [BROKEN], let: true, do: [{ set: 'tollhouse.wiped' }], say: 'Nobody is sitting on the chain, and the chain is down. On the board by the door somebody has wiped out the chalk with a sleeve.' },
  hold: 'reavers',
  opening: 'A toll-house stands at the mouth of the gap: four stone walls, roofless. Two posts stand across the road from it, to carry a chain, and a board is nailed up on the wall beside the door.',
  look: 'Reavers have the toll-house. Smoke goes up from the fire they keep inside the walls, and one of them sits on the chain. Whoever goes %s goes under that chain.',
  let: 'The chain is down in the snow, and the way %s is open. The toll-house is empty again.',
  beaten: 'The toll-house is empty, and the chain is down in the snow. The way %s is open.',
  held: 'The chain is up, and a reaver is sitting on it. You are not going under it without paying, and you are not going over it at all.',
  slip: 'You duck under the chain beside a man who cannot turn his head to see you do it. By the time the word lets go of them you are well down the far side, and the chain is swinging.',
  open: 'The last of the reavers goes down, and nobody is minding the toll-house.',
  far: 'There is a roofless house at the foot of it, %s, with smoke going up from inside the walls.',
  mark: 'none',
  keeps: ['A reaver keeps the chain across the road, and watches you.', '%s keep the chain across the road, and watch you.'],
  props: [{ t: 'post', x: 132, y: 124 }, { t: 'post', x: 188, y: 124 }],
  // Their fire is inside the walls, seen through the door, and its smoke goes up out of them.
  when: [
    { if: [shut(TOLLHOUSE)], props: [{ t: 'tollhouse', x: 250, y: 110, w: 56, seed: 4 }, { t: 'chain', x: 132, y: 124, x1: 188 }] },
    { if: [open(TOLLHOUSE)], props: [{ t: 'tollhouse', x: 250, y: 110, w: 56, seed: 4, v: 'cold' }, { t: 'chain', x: 132, y: 124, x1: 188, v: 'down' }] },
  ],
  things: [
    {
      id: 'board', nouns: ['rota', 'sign'], x: 261, y: 112, reach: 36, try: ['read the board'],
      look: 'A board nailed up beside the toll-house door, painted long ago, and chalked over since.',
    },
    { id: 'chain', nouns: ['chain', 'fence'], x: 160, y: 124, reach: 400, look: 'A chain as thick as your wrist, slung between two posts across the road, and sagging in the middle where people sit on it.', lookWhen: [{ if: [open(TOLLHOUSE)], look: 'The chain lies in the snow between its two posts.' }] },
    { id: 'house', nouns: ['hall', 'hut'], x: 252, y: 104, reach: 400, look: 'A toll-house, built of the same grey stone as the wall, square and plain. The roof has gone, and the door with it, and somebody has been burning the rafters.' },
  ],
  rules: [
    { on: ['enter hall', 'enter', 'enter door'], if: [shut(TOLLHOUSE)], do: [{ say: 'They have their fire in there, and nobody is asking you in to it.' }] },
    { on: ['enter hall', 'enter', 'enter door'], do: [{ say: 'You look in at the door. Four walls, no roof, and a black place on the floor where the fire was.' }] },
    { on: ['read rota', 'read sign', 'look rota', 'read inscription'], if: [near('board'), { flag: 'tollhouse.wiped' }], do: [{ say: 'Painted, in letters faded almost to nothing: A CART, TWO PENCE. A BEAST, A PENNY. A SOUL ON FOOT, NOTHING.\n\nThe chalk over it is a grey smear, where somebody wiped it off with a sleeve.' }] },
    { on: ['read rota', 'read sign', 'look rota', 'read inscription'], if: [near('board')], do: [{ say: 'Painted, in letters faded almost to nothing: A CART, TWO PENCE. A BEAST, A PENNY. A SOUL ON FOOT, NOTHING.\n\nAnd over all of it, in chalk, in letters a hand high: ALL OF IT.' }] },
    { on: ['read rota', 'read sign'], do: [{ say: 'You will have to go nearer. The paint is very faded.' }] },
    { on: ['take chain', 'pull chain', 'push chain', 'climb chain'], if: [shut(TOLLHOUSE)], do: [{ say: 'Somebody is sitting on it.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The road under the snow is worn into two ruts as deep as your knee, by carts at two pence, and between them a path worn smooth by souls on foot, for nothing.' }] },
  ],
  toll: {
    keeper: 'chainman',
    goods: ['pelt', 'bearskin', 'venison', 'potion', 'token', 'torc', 'brooch', 'harefoot', 'antlers'],
    ask: 'The man on the chain jerks his thumb at the chalk on the board. "All of it. That\'s %t. Then the chain comes down."',
    askGoods: 'The man on the chain jerks his thumb at the chalk on the board. "All of it. That\'s %t. There\'s a man at the Ferry who buys skins. Then the chain comes down."',
    paid: 'You hand it over. He counts it out on the post, and puts it away, and lets the chain down into the snow. "Mind the step," he says. Then, to the others: "Come on. Nobody else today." They take up their things and go off along the foot of the wall.',
    paidGoods: 'You hand it over, all of it. He looks it through without hurry, and ties it up in a bundle, and lets the chain down into the snow. "Mind the step," he says. They take up their things and go off along the foot of the wall.',
    broke: 'He turns out your pack, and it is empty. He looks at you, and at the board, for a long time. Then he wipes the chalk off it with his sleeve, so that the old paint shows, and reads it out as if it were a law he had just remembered. "A soul on foot, nothing." He lets the chain down. "Go on. Before I think about it."',
    brokeHas: 'He turns out your pack: %g. None of it is anything he can sell, and he puts it back. He looks at you, and at the board, for a long time. Then he wipes the chalk off it with his sleeve, so that the old paint shows, and reads it out as if it were a law he had just remembered. "A soul on foot, nothing." He lets the chain down. "Go on. Before I think about it."',
    brokeDo: [{ set: 'tollhouse.wiped' }, { set: 'tollhouse.free' }, { run: 'letBy', arg: wild(TOLLHOUSE) }],
    answers: [
      ...ragna('The hand that was out goes down. "The old man\'s mother," says somebody, from inside the walls. The man on the chain gets off it, and lets it down. "Go on," he says. "Nothing, for you."')!,
      { on: ['ask reaver rota', 'ask bandit rota', 'ask reaver sign', 'ask bandit sign', 'ask reaver hut', 'ask bandit hut', 'ask reaver hall'], say: '"My grandfather kept this house," he says. "Two pence a cart. He used to let people off." He looks at the chalk. "I don\'t."' },
      { on: ['ask reaver key', 'ask bandit key', 'ask reaver eldmark', 'ask bandit eldmark'], say: 'His hand goes to the key at his neck. "Eldmark took everybody in, once. Then there were too many of us to take in, and the cold came, and then there was no Eldmark." He holds out his hand. "All of it."' },
      { on: ['haggle', 'haggle reaver', 'haggle bandit', 'haggle toll'], say: 'He points at the chalk. "Haggle with that."' },
      { on: ['give * reaver', 'give * bandit'], say: '"All of it," he says, "not bits."' },
    ],
  },
};

// -------------------------------------------------------------------------------------------

const ELDMARK = '1,-6';
/** The ground has dried, and what is left of Eldmark has gone home, with the Thane looking on. */
const HOMEWARD: Cond = { flag: 'eldmark.home' };
const eldmark: CrossingDef = {
  name: 'Eldmark Nick',
  hold: 'reavers',
  thaw: {
    if: [BROKEN], let: true,
    say: '"Go on through," says the woman by the fire. "Keep your silver. They sat down, all of them, in one night, and I slept." She looks at the door on the sledge. "We\'ll not be burning that."',
  },
  life: ['bandit', 'bandit', 'archer'],
  bare: true,
  opening: 'The nick is bare rock with the wind coming down it. A sledge stands at the mouth of it, piled with house-timbers: beams, a lintel, a pair of doorposts with the marks of hinges on them. On top of all is a door, studded with iron.',
  look: 'Reavers hold the nick, round a fire of somebody\'s house. They feed it one beam at a time, and the door on the sledge they do not touch. Whoever goes %s goes past their fire.',
  let: 'The way %s through the nick is open. Asgerd sits by her fire. The others have gone to lie down out of the wind.',
  beaten: 'The way %s through the nick is open. Their fire is burning down, with the door still on the sledge.',
  held: 'The woman is on her feet, between you and the nick. "Wood or silver," she says. "Then you can go up there and get yourself killed."',
  slip: 'You walk up past their fire while the word holds them. The woman\'s eyes follow you, and nothing else of her can. As it lets go you hear her say, to nobody, "That\'s how they come through. Just like that."',
  open: 'The last of them goes down by the fire. Nobody puts another beam on it.',
  far: 'Black smoke goes up from the foot of it, %s, the way painted wood burns.',
  mark: 'none',
  keeps: ['A reaver stands between you and the nick, by the fire.', '%s stand between you and the nick, by the fire, and watch you.'],
  left: { if: [HOMEWARD], look: 'The way %s through the nick is open, and nobody sits by it. Where the sledge stood two ruts begin, and go down out of the nick and away east.' },
  when: [{ if: [{ not: HOMEWARD }], props: [{ t: 'timbers', x: 70, y: 146 }] }, { if: [HOMEWARD], props: [{ t: 'campfire', x: 214, y: 134, v: 'ash' }] }, { if: [{ not: HOMEWARD }, { any: [shut(ELDMARK), let_(ELDMARK)] }], props: [{ t: 'campfire', x: 214, y: 134 }] }, { if: [open(ELDMARK), { not: let_(ELDMARK) }], props: [{ t: 'campfire', x: 214, y: 134, v: 'ash' }] }],
  things: [
    {
      id: 'theirfire', nouns: ['hearth'], x: 214, y: 136, reach: 400, look: 'A fire of house-beams, painted once, burning with a black smoke. They feed it one beam at a time, and watch the snow below the nick while they do it.',
      lookWhen: [{ if: [HOMEWARD], look: 'Ash, and the nails out of a good many houses.' }],
      tryWhen: [{ if: [{ flag: 'eldmark.watch' }, shut(ELDMARK)], try: ['keep watch'] }],
    },
    { id: 'ruts', nouns: ['tracks'], x: 70, y: 150, reach: 400, if: [HOMEWARD], look: 'Two ruts, deep in the soft ground, and the prints of fourteen people pulling. They go down out of the nick and away east, and they do not stop anywhere that you can see.' },
    {
      id: 'timbers', if: [{ not: HOMEWARD }], nouns: ['sledge', 'door', 'adit'], x: 70, y: 146, reach: 40, try: ['look at the door'],
      look: 'House-timbers, roped down on a sledge: beams with the adze marks still on them, a lintel, doorposts with the hinge-marks. On top is a door of oak boards, studded with iron, and cut all over with names, every one in a different hand.',
    },
  ],
  rules: [
    { on: ['look door', 'read door', 'read inscription', 'look sledge', 'read name', 'look name', 'read name door', 'look name door'], if: [near('timbers')], do: [{ say: 'Names, cut into the oak with knives: hundreds of them, small and close, up to the height a child could reach and over the top of the lintel-rail. Some are cut deep and some are only scratched. At the bottom, newest, smallest: ASGERD, and under it, ASGERD\'S MOTHER, as if the one who cut it had not known her name.' }] },
    // Wood is wanted at this fire whether or not it is the toll.
    { on: ['give woodpile asgerd', 'give woodpile hearth', 'use woodpile', 'use|drop|store woodpile hearth|sledge', 'light woodpile', 'light hearth woodpile', 'feed hearth', 'feed hearth woodpile'], if: [let_(ELDMARK), { has: 'firewood' }, { not: BROKEN }], do: [{ lose: 'firewood' }, { set: 'eldmark.wood' }, { say: 'You put the wood down by the fire. Asgerd puts it on, all of it, and sits looking at it burn, and then at the door on the sledge, that will not have to go on tonight.' }] },
    { on: ['take door', 'push door', 'pull door', 'take sledge', 'push sledge'], do: [{ say: 'It is the last thing of Eldmark that is not ash, and they are sitting round it.' }] },
    { on: ['watch', 'watch *'], if: [shut(ELDMARK), { flag: 'eldmark.watch' }], do: [
      { say: 'You sit up with the fire. They are asleep before you have your hands out to it, all of them, sitting up, the way people sleep who have not lain down in a month.\n\nTwice in the night the dead come up out of the dark below the nick: slow, one behind another, not looking at the fire, or at you, going north. You do not wake anybody. You feed the fire, a beam at a time.' },
      { run: 'pass', arg: 'dawn' }, { run: 'letBy', arg: wild(ELDMARK) }, { warm: 60 }, { set: 'eldmark.watched' },
      { say: 'At first light the woman wakes, and looks at the fire, still burning, and at the door, still on the sledge, and at you. "Go on, then," she says. "Mind them up there."' },
    ] },
    { on: ['watch', 'watch *'], if: [shut(ELDMARK)], do: [{ say: 'Nobody has asked you to.' }] },
    { on: ['watch', 'watch *'], do: [{ say: 'You have done your night\'s watch here.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The snow of the nick shows its tracks: bare feet and boots and rag-bound feet, going north up it in the dark, a few at a time, for a long time. Beside the fire, small prints walk round and round the sledge, and stop, and go north with the rest.' }] },
  ],
  npcs: [{ char: 'asgerd', x: 236, y: 136, dir: 'left', pose: 'sit', if: [let_(ELDMARK), { not: HOMEWARD }] }],
  toll: {
    keeper: 'asgerd',
    goods: ['firewood'],
    instead: true,
    ask: '"Your silver," says the woman. "All of it. Silver doesn\'t burn, but there\'s a man at the Ferry who sells wood for it, when he\'s sober." You have %n silver.',
    askGoods: '"Is that wood?" The woman is on her feet. "Put it down here, and keep your silver. Silver doesn\'t burn." She is looking at %t as if it were a meal.',
    paid: 'She takes the purse and weighs it in her hand without opening it, and puts it inside her coat. "Go on, then," she says, and sits down by the fire again. "Mind the dead up there. They come up the nick after dark. Stand still and most of them go by."',
    paidGoods: 'You put the wood down by the fire. She puts it on, all of it, and sits looking at it burn, and then at the door on the sledge, that will not have to go on tonight. "Go on through," she says, without looking up. "Mind the dead. They come up the nick after dark. Stand still and most of them go by."',
    broke: '"No wood, and no silver." She looks at you properly for the first time: at the snow on you, and how far you have walked. Then she looks at the two behind her, grey in the face and swaying where they stand. "Then sit up with the fire tonight," she says, "so they can lie down. And go through at first light."',
    brokeHas: '"No wood, and no silver." She looks at what you have: %g. "None of that burns." Then she looks at the two behind her, grey in the face and swaying where they stand. "Sit up with the fire tonight," she says, "so they can lie down. And go through at first light."',
    brokeDo: [{ set: 'eldmark.watch' }, { note: 'You can keep watch by their fire tonight.' }],
    answers: [
      ...ragna('"Ragna of Thorn Dell," says the woman, slowly. "We heard. Half the village carried stones." She sits down again. "Go on up. Keep your silver."')!,
      { on: ['ask reaver door', 'ask bandit door', 'ask reaver eldmark', 'ask bandit eldmark', 'ask reaver key', 'ask bandit key', 'ask asgerd door', 'ask asgerd eldmark'], say: '"That\'s Eldmark," she says. "The door of the moot-hall. Every name in the town is on it." She puts a beam on the fire. "When the last beam\'s gone, we burn the door. Then there\'s no Eldmark." The hand comes out again. "Wood or silver."' },
      { on: ['ask reaver wight', 'ask bandit wight', 'ask asgerd wight'], say: '"They come up the nick after dark, going north," she says. "They don\'t stop. You don\'t stop them." She looks at the snow above the fire. "Wood or silver."' },
      { on: ['ask reaver village', 'ask bandit village', 'ask asgerd village'], say: '"Hollowmere." She looks at the door on the sledge, and not at you. "We had a village too." She holds out her hand. "Wood or silver."' },
      { on: ['give * reaver', 'give * bandit'], say: '"Wood," she says. "Or silver."' },
    ],
  },
};

// -------------------------------------------------------------------------------------------

const STAG = '-3,-6';
const stag: CrossingDef = {
  name: 'Stag Spring',
  thaw: { if: [{ thaw: 1 }], let: true, say: 'The ice has let go of the stag, and the wolves have had it. Water is running where they lay waiting.' },
  hold: 'pack',
  life: ['wolf', 'wolf', 'wolf', 'wolf'],
  opening: 'A spring comes out of the rock at the mouth of the gap, or did: it froze as it ran, in a long grey tongue of ice down over the stones.',
  look: 'There is a stag in the ice, and wolves lie up in the gap above it, thin as rakes, waiting for a thaw. Whatever goes %s has to go through them, and they are hungry enough to try anything.',
  let: 'The ice lies broken where the stag was. The gap goes %s, and the wolves are away up in the rocks with their meal.',
  beaten: 'There is a stag in the ice still. The gap goes %s, and nothing waits in it now.',
  held: 'The wolves are up as soon as you make for the gap, all of them, thin and quick and not afraid of you. They are past being afraid of anything.',
  slip: 'You walk up through the wolves while the word holds them. Every one of them follows you with its eyes, and then, as you go, looks back at the stag in the ice.',
  open: 'The last of the wolves is down by the spring. The gap is open.',
  far: 'Something howls at the foot of it, %s, thin and long, and nothing answers.',
  mark: 'none',
  warn: 'A wolf gets up in the gap and looks at you. It is all bones. It looks at you the way it looks at the stag.',
  keeps: ['A wolf lies in the gap, all bones, watching the spring and you.', '%s lie in the gap, all bones, watching the spring and you.'],
  // The spring's ice comes down from a cleft at the foot of the rock, by the gap, to where the stag is.
  props: [{ t: 'icetongue', x: 122, y: 104, x1: 82, y1: 146, z: 170 }],
  when: [{ if: [{ not: let_(STAG) }], props: [{ t: 'icestag', x: 76, y: 150 }] }, { if: [let_(STAG)], props: [{ t: 'icestag', x: 76, y: 150, v: 'free' }] }],
  things: [
    {
      id: 'spring', nouns: ['stag', 'tarn', 'carcass'], x: 80, y: 150, reach: 34, knot: true, try: ['break the ice'],
      look: 'A red stag, dead, frozen into the ice to the shoulders, as if it had come down to drink in some thaw and the frost had come back in the night and held it. Its head is up and its eyes are open. The ice round it is scored all over by claws that could not get it out.',
      lookWhen: [{ if: [let_(STAG)], look: 'The spring\'s ice lies broken in shards where the stag was. There is a trail across the snow from it, up into the rocks.' }],
      tryWhen: [{ if: [let_(STAG)], try: [] }],
    },
    {
      id: 'cleft', nouns: ['crag', 'hole'], x: 122, y: 106, reach: 60,
      look: 'A black cleft in the rock, as tall as you are, with icicles over it like teeth: it is where the spring comes out. It goes back about the length of an arm, and after that there is only room in it for ice.',
      lookWhen: [{ if: [{ thaw: 1 }], look: 'A black cleft in the rock, as tall as you are, with the spring running out of it. It goes back about the length of an arm, and after that there is only room in it for water.' }],
    },
  ],
  rules: [
    {
      on: ['attack tarn', 'attack stag', 'chop tarn', 'chop stag', 'dig tarn', 'dig stag', 'melt tarn', 'melt stag', 'take stag', 'pull stag', 'push tarn', 'cast flame', 'sol'], aim: { at: 'melt the ice', use: 'thaw', nouns: ['stag', 'tarn'] }, if: [shut(STAG), near('spring')],
      do: [
        { say: 'You go at the ice with your heels and with whatever you have, and it is a long hour\'s work, with the wolves watching every stroke. At last it gives with a crack like a branch, and the stag tips forward out of it onto the snow.' },
        { run: 'pass', arg: 400 }, { run: 'letBy', arg: wild(STAG) }, { set: 'stag.freed' },
        { say: 'You are a long way back from it before the first wolf comes down. Then they all come. They do not look at you at all. They drag it off up into the rocks between them, and the gap is empty.' },
      ],
    },
    { on: ['attack tarn', 'attack stag', 'chop tarn', 'melt tarn', 'take stag', 'pull stag'], if: [shut(STAG)], do: [{ say: 'You would have to be standing on the ice to get at it.' }] },
    { on: ['give venison wolf', 'drop venison', 'give venison'], if: [shut(STAG), { has: 'venison' }], do: [{ lose: 'venison' }, { say: 'You throw the meat up into the gap. It is gone before it lands, and the wolf that has it is gone with it, with two others after it. The rest look at you, and then down at the stag in the ice. One meal does not go far among so many.' }] },
    { on: ['enter crag', 'enter hole', 'climb crag', 'enter'], do: [{ say: 'You get your head and one shoulder into the cleft, and that is all of you that is going. It is as dark as a boot in there, and it smells of stone.' }] },
    { on: 'orun', if: [let_(STAG)], do: [{ say: 'ORUN. The spring is running, and there is nothing in it but water. Wolves have been down to drink.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The ice goes clear. Under the stag the spring is still running, a finger\'s width, where nothing can drink from it. Round the ice the snow is trodden into a ring by wolves walking round and round it.' }] },
  ],
};

// -------------------------------------------------------------------------------------------

const CARTER = '6,-5';
const carter: CrossingDef = {
  name: "Carter's Hause",
  hold: 'pack',
  life: ['wolf', 'wolf', 'wolf'],
  at: [[206, 164], [254, 168], [234, 158]],
  kept: {
    warn: 'A wolf lifts its head from the fish and shows you its teeth, without getting up. That is close enough.',
    keeps: ['A wolf lies among the spilled barrels, fat and idle, and watches you go by.', '%s lie among the spilled barrels, fat and idle, and watch you go by.'],
    post: 22,
  },
  opening: 'A cart lies on its side in the mouth of the hause, where it went over on the ice, and its load is spilled out across the snow: barrels, stove in, and fish frozen in silver heaps.',
  look: 'Wolves have the cart. They are fat, which is the strangest thing you have seen in a month, and they lie about among the fish and do not trouble to get up. The way %s goes past them, as long as it goes past them.',
  let: 'Wolves have the cart, fat and idle among the fish. The way %s goes on past them, and they let it, as long as it goes past.',
  beaten: 'The way %s goes past the overturned cart. Nothing is eating the fish now.',
  held: 'You keep your distance from the cart. The wolves keep theirs.',
  slip: 'You go by the cart while the word holds them.',
  open: 'The last of the wolves is dead among the fish.',
  far: 'There is a smell of fish on the wind, %s, which makes no sense at all out here.',
  mark: 'none',
  props: [{ t: 'cart', x: 216, y: 160 }, { t: 'stove', x: 266, y: 156 }, { t: 'stove', x: 196, y: 152 }],
  things: [
    { id: 'cart', nouns: ['cart', 'barrel'], x: 230, y: 156, reach: 400, look: 'A fish-cart, on its side, with one wheel in the air. THE FERRY is painted along the bed of it in letters that were red once. The shafts are empty, and the traces have been cut.' },
    { id: 'fish', nouns: ['herring'], x: 220, y: 164, reach: 400, look: 'Herring, salted and barrelled, and frozen now in heaps where the barrels burst. There is enough of it to feed a village through a winter, or a few wolves for ever.' },
  ],
  rules: [
    { on: ['take herring', 'eat herring', 'take barrel'], do: [{ say: 'It is frozen into heaps, and there are wolves lying on the heaps. You find you are not that hungry.' }] },
    { on: ['read cart', 'look cart'], do: [{ say: 'THE FERRY, along the side, in faded red. Under it, smaller: FISH. SALT. ASK.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The hause gives up its tracks: the cart coming in from the east, and going over on the ice. A pony\'s hooves and a man\'s boots go back east from it as fast as they can go, and nothing follows them. The wolves had all they wanted.' }] },
  ],
  toll: false,
};

// -------------------------------------------------------------------------------------------

const FERRY = '6,0';
const ferry: CrossingDef = {
  name: "Ferrymen's Gap",
  thaw: { if: [BROKEN], let: true, say: '"No fare," says the ferryman. He is standing on the landing with his head on one side. "Hear that? That\'s the mere, letting go. I\'ve a boat under there."' },
  hold: 'reavers',
  life: ['bandit', 'bandit', 'bandit'],
  opening: 'A tent of black tarred canvas stands at the mouth of the gap, with a stovepipe through the top of it and smoke coming out. In front of it the snow has been dug into a landing, square and flat, with steps cut down to it, the way you would dig one at a river.',
  look: 'The ferry folk hold the gap: three of them, in oilskins gone stiff with frost, with the look of people who used to be paid for something. Whoever goes %s goes down their steps and across their landing.',
  let: 'The way %s is open, across the landing. The ferryman is standing on it, waiting for the next passenger.',
  beaten: 'The tarred tent is cold, and the way %s is open across the landing.',
  held: '"Fare first," says the ferryman, and the others close up behind him. "Then you cross."',
  slip: 'You walk across the landing past the ferry folk while the word has them. When it lets go, behind you, the big one shouts, out of habit: "Mind the step!"',
  open: 'The last of the ferry folk goes down on the landing. Nobody minds the step.',
  far: 'Smoke comes up out of the snow at the foot of it, %s, as if somebody lived in a drift.',
  mark: 'none',
  keeps: ['One of the ferry folk stands on the landing, between you and the gap.', '%s stand about the landing, between you and the gap, and watch you.'],
  props: [{ t: 'landing', x: 232, y: 140, w: 64, h: 22 }, { t: 'post', x: 266, y: 131, v: 'horn' }],
  when: [{ if: [shut(FERRY)], props: [{ t: 'bigtent', x: 204, y: 112, v: 'tar' }] }, { if: [open(FERRY)], props: [{ t: 'bigtent', x: 204, y: 112, v: 'tarcold' }] }],
  things: [
    { id: 'landing', nouns: ['ferry', 'path'], x: 230, y: 140, reach: 400, look: 'A landing, dug square and flat in the snow, with steps cut down to it and a post at the corner to tie up to. There is no water within a day of here.' },
    { id: 'snowhouse', nouns: ['tent', 'hut'], x: 204, y: 108, reach: 400, tryWhen: [{ if: [{ flag: 'ferry.work' }, shut(FERRY)], try: ['dig the snow'] }], look: 'A tent of black tarred canvas, the ferry\'s own awning by the brass rings on it, pegged out over oars for poles, with a stovepipe through the top. The wind gets in under the edge of it where the snow is not banked up.' },
  ],
  rules: [
    { on: ['dig', 'dig *'], if: [shut(FERRY), { flag: 'ferry.work' }], do: [
      { say: 'They give you a shovel that was an oar once, cut down, and you bank the snow up round the tent where the wind gets under it, and pack it, and wet it from their kettle so that it freezes hard. It takes an hour, and it is a good bank when it is done. The ferryman walks round it, and kicks it, and nods.' },
      { run: 'pass', arg: 400 }, { run: 'letBy', arg: wild(FERRY) }, { set: 'ferry.worked' },
      { say: '"Passage worked," he says, and steps out of your way. "Mind the step."' },
    ] },
    { on: 'orun', do: [{ say: 'ORUN. Under the landing, a long way down, there is nothing but rock. But the footprints on it go up and down the steps, and stand, and go back, every day, as if somebody were watching for a boat.' }] },
  ],
  npcs: [{ char: 'bram', x: 236, y: 120, dir: 'left', if: [let_(FERRY)] }],
  toll: {
    keeper: 'ferryman',
    price: 1,
    ask: '"Fare\'s a penny," says the ferryman. "Always was. The mere\'s froze with the ferry in it, and everybody that used to cross the water crosses here now. Same fare." He holds out a hand cracked across every knuckle. You have %n silver.',
    paid: 'You put a penny in his hand. He bites it, which is habit, and drops it in a tin, which rattles, though not much. Then the others step out of your way. "Mind the step," he says. "She\'s icy on the far side."',
    broke: '"No penny?" He looks you up and down. "Nobody crosses free. Never have." He nods at the tent, where the wind gets in under the edge. "You can work your passage. Same as on the water."',
    brokeHas: '"No penny?" He looks at what you carry: %g. "I\'m a ferryman, not a pedlar. Nobody crosses free." He nods at the tent, where the wind gets in under the edge. "You can work your passage. Same as on the water."',
    brokeDo: [{ set: 'ferry.work' }, { note: 'You can work your passage: dig the snow into a bank round their tent.' }],
    answers: [
      ...ragna('"The old man\'s mother?" The ferryman looks at you a long while. "We\'d have carried her over for nothing," he says. "Go on. Mind the step."')!,
      { on: ['ask reaver ferry', 'ask bandit ferry', 'ask ferryman ferry', 'ask reaver tarn', 'ask ferryman tarn'], say: '"Froze one night with the ferry tied up at the post," he says. "Thick enough to walk on by morning, and the boat under it. I\'m not leaving the post for good. I\'m keeping my hand in." He holds the hand out. "A penny."' },
      { on: ['ask reaver cart', 'ask ferryman cart', 'ask reaver herring', 'ask ferryman herring'], say: '"Arne took the fish up to Eldmark the week the water went, because there\'d be no more till spring. Came back without the cart. Said wolves." He holds the hand out. "A penny."' },
      { on: ['haggle', 'haggle reaver', 'haggle ferryman', 'haggle toll'], say: '"It\'s a penny," he says, offended.' },
      { on: ['give * reaver', 'give * ferryman', 'give * bandit'], say: '"A penny," he says. "I\'m not a pedlar."' },
    ],
  },
};

// -------------------------------------------------------------------------------------------

const TALLY = '-6,-5';
const tally: CrossingDef = {
  name: 'Tally Gap',
  thaw: { if: [BROKEN], let: true, say: '"Go through," says the old man in the tent. "The reeve has gone to see what the road home is like. Nobody is paying." He dips the pen. "I have written that down too."' },
  hold: 'reavers',
  life: ['bandit', 'archer', 'bandit'],
  opening: 'A tent stands at the mouth of the gap, with its front tied back. Inside it, on a sledge for a table, a great book lies open, with a stone on each page to keep the wind from turning them.',
  look: 'Reavers hold the gap, and an old man sits in the tent with a pen, and does not look up. Whoever goes %s is written down first.',
  let: 'The way %s is open. In the tent the old man is still writing.',
  beaten: 'The way %s is open. The book lies open in the tent with the snow coming in on it.',
  held: '"Name first," says the man with the chain round his neck, and does not move out of your way.',
  slip: 'You walk past them while the word holds them. Behind you the old man\'s pen scratches, and stops, and he says to nobody: "Stranger. West. Paid nothing." It scratches again.',
  open: 'The last of them goes down. In the tent the old man writes it down.',
  far: 'There is a tent at the foot of it, %s, and somebody bent over something in the door of it.',
  mark: 'none',
  keeps: ['A reaver stands at the mouth of the gap, and watches you.', '%s stand at the mouth of the gap, and watch you.'],
  props: [{ t: 'bigtent', x: 150, y: 118, v: 'open' }, { t: 'ledger', x: 150, y: 135 }],
  things: [
    { id: 'book', nouns: ['tome'], x: 150, y: 134, reach: 44, try: ['read the book', 'write in the book'], look: 'A book as big as a door-step, bound in boards, lying open on a sledge in the tent.' },
  ],
  rules: [
    { on: ['read tome', 'look tome'], if: [near('book'), { flag: 'register.name' }], do: [{ run: 'register', arg: 'read' }] },
    { on: ['read tome', 'look tome'], if: [near('book')], do: [{ say: 'The register of Eldmark: births, marriages and deaths, a hundred and six people in a hand that gets older down the pages. Then a page with nothing on it but MOVED ON, and the date. The pages after that are not Eldmark at all. They are a list of everybody who has come through this gap, where from, and what they paid, and against some of them, OWES.' }] },
    { on: 'named', if: [near('book', 70)], do: [{ run: 'register', arg: 'named' }] },
    { on: ['write', 'write *'], if: [near('book', 70)], do: [{ run: 'register', arg: 'write' }] },
    { on: ['write', 'write *'], do: [{ say: 'The book is in the tent. You would have to be at it.' }] },
    { on: 'orun', do: [{ say: 'ORUN. Under the book, under the sledge, the snow keeps the shape of a hundred and six people sitting in rows, waiting to be counted, a long time ago. Then the rows get up and go west.' }] },
  ],
  npcs: [{ char: 'reckoner', x: 150, y: 128, dir: 'down', pose: 'sit' }],
  toll: {
    keeper: 'reeve',
    ask: '"Name, and all your silver," says the reeve. "The old man writes it down. Eldmark always kept a good register." You have %n silver.',
    paid: 'You hand over the silver. In the tent the old man writes, taking his time, and blots it, and turns the book round so that you can see: STRANGER. WEST. %t. PAID. The reeve jerks his head at the gap.',
    broke: '"Nothing?" says the reeve. In the tent the old man writes anyway, and turns the book round so that you can see: STRANGER. WEST. OWES.\n\n"Eldmark gives credit," says the old man. "Eldmark always gave credit." The reeve looks at him, and at you, and jerks his head at the gap.',
    brokeHas: '"No silver." The reeve looks at what you carry: %g. "We don\'t take goods. Eldmark was a town, not a market." In the tent the old man writes anyway, and turns the book round so that you can see: STRANGER. WEST. OWES.\n\n"Eldmark gives credit," says the old man. "Eldmark always gave credit." The reeve looks at him, and at you, and jerks his head at the gap.',
    brokeDo: [{ run: 'letBy', arg: wild(TALLY) }],
    answers: [
      ...ragna('The reeve takes the book from the old man and turns back a page, and runs his finger down it, and stops. "Ragna. Thorn Dell. Carried home." He looks up. "Go through. It\'s written down."')!,
      { on: ['ask reaver tome', 'ask bandit tome', 'ask reeve tome', 'ask reaver eldmark', 'ask reeve eldmark'], say: '"A hundred and six of us went out of Eldmark," says the reeve. "He has them all, and where they went, and who\'s dead. Somebody has to know." He holds out his hand. "Name, and silver."' },
      { on: ['haggle', 'haggle reaver', 'haggle reeve', 'haggle toll'], say: '"It\'s written down," he says. "I can\'t haggle with what\'s written down."' },
      { on: ['give * reaver', 'give * reeve', 'give * bandit'], say: '"Silver," he says. "The book doesn\'t have a column for anything else."' },
    ],
  },
};

// -------------------------------------------------------------------------------------------

const ROBBERS = '-6,3';
const robbers: CrossingDef = {
  name: "Robbers' Gap",
  // Ulf waits for somebody from Hollowmere, whatever the weather; once he has met one, he has no more to wait for.
  thaw: { if: [BROKEN, { quest: 'bench', min: 1 }], let: true, say: 'Nobody is at the table. The big man and the others have gone, and left the cask.' },
  hold: 'reavers',
  life: ['bandit', 'bandit', 'archer'],
  opening: 'Somebody has rolled a cask up here, all the way from the valley by the look of the track it has left, and stood it on end in the mouth of the gap for a table. There are seats round it cut out of the snow.',
  look: 'Reavers hold the gap round the cask, drinking out of horn cups and not enjoying it. Whoever goes %s has to go round their table.',
  let: 'The way %s goes round the cask, and nobody minds now. The reavers are gone into the rocks with their cups.',
  beaten: 'The way %s is open. The cask stands in the snow with nobody drinking from it.',
  held: 'The big man puts his cup down and gets up, and he keeps on getting up for longer than seems right. You are not going round the table.',
  slip: 'You go round the table while the word holds them, and on the way you notice that the big man\'s cup is still full.',
  open: 'The last of them goes down by the cask.',
  far: 'Somebody is singing at the foot of it, %s, badly, and stops.',
  mark: 'none',
  keeps: ['A reaver stands by the cask in the mouth of the gap, cup in hand, and watches you.', '%s stand about the cask in the mouth of the gap, cups in hand, and watch you.'],
  props: [
    { t: 'barrel', x: 92, y: 136 },
    // Seats cut out of the snow round it, and the track it left coming up from the valley.
    { t: 'snowseat', x: 72, y: 132, w: 14 }, { t: 'snowseat', x: 112, y: 134, w: 14 }, { t: 'snowseat', x: 94, y: 148, w: 16 },
    { t: 'rolled', x: 104, y: 140, x1: 324, y1: 150 },
  ],
  things: [
    { id: 'cask', nouns: ['barrel', 'ale'], x: 92, y: 136, reach: 400, knot: true, tryWhen: [{ if: [{ flag: `toll.${wild(ROBBERS)}` }, shut(ROBBERS)], try: ['ask about Hollowmere'] }], look: 'A cask with KETTLE AND HELM branded on the end of it. It sounds about a third full. It is the worst ale you have ever smelled, which means it is the second brewing, the one Halla sells to people she does not like.' },
  ],
  rules: [
    { on: ['smell barrel', 'smell ale', 'smell'], do: [{ say: 'Even from here you can smell it: the Kettle and Helm\'s second brewing, the one Halla sells to people she does not like.' }] },
    { on: ['drink barrel', 'drink ale', 'take ale', 'drink'], if: [near('cask')], do: [{ say: 'You put your nose over the bung, and take it away again. You know that ale. Halla sells it to people she does not like, at the same price as the good.' }] },
    { on: 'orun', do: [{ say: 'ORUN. The cask\'s track goes back east across the snow, mile after mile, and beside it one pair of very big boots, pushing. In one place the boots stop, and sit down, and get up again, and go on.' }] },
  ],
  toll: {
    keeper: 'ulf',
    ask: '"All your silver," says the big man, without getting up. "Unless you\'re from Hollowmere." You have %n silver.',
    paid: 'You hand it over. He weighs it, and puts it inside his shirt, and waves you round the table with his cup. "Mind the ale," he says. "It bites." They pick up the cask between them and go off into the rocks with it.',
    broke: '"Nothing?" He looks at you a while. "You\'ve come from the valley, though. Hollowmere." It is not a question.',
    brokeHas: '"Nothing?" He looks at what you carry: %g. "I\'ve no use for any of that." He looks at you a while. "You\'ve come from the valley, though. Hollowmere." It is not a question.',
    brokeDo: [{ cmd: 'ask reaver village' }],
    answers: [
      ...ragna('"Ragna," says the big man, and puts his cup down. "We drank to her. Go round. Keep your silver."')!,
      {
        on: ['ask * village', 'ask village', 'ask * halla', 'ask halla', 'ask * barrel', 'ask * ale', 'give flint *'], if: [{ not: { quest: 'bench', min: 1 } }],
        free: true, do: [{ quest: 'bench', stage: 1 }, { score: 2, id: 'bench.start' }],
        say: '"Hollowmere." He puts the cup down. "The Kettle and Helm. Halla." He looks at the cask, and then at the snow, and then at you. "I broke her bench. The long one by the fire. I sat on it, and it went, and I said things, and she put me out, and I took that with me." He nods at the cask. "Tell her Ulf is sorry about the bench. Tell her that, and go round, and keep your silver."',
      },
      { on: ['ask * village', 'ask * halla', 'ask village', 'ask halla'], if: [{ quest: 'bench', min: 2 }], free: true, say: '"You told her?" Ulf looks into his cup a long while. "Don\'t tell me what she said." He waves you round the table.' },
      { on: ['ask * village', 'ask * halla', 'ask village', 'ask halla'], free: true, say: '"You\'re the one going back to Hollowmere for me." Ulf waves you round the table. "Go on. Don\'t forget."' },
      { on: ['haggle', 'haggle reaver', 'haggle ulf', 'haggle toll'], say: '"Haggle with Halla," he says. "See how you get on."' },
      { on: ['give * reaver', 'give * ulf', 'give * bandit'], say: '"Silver," he says. "Or Hollowmere."' },
    ],
  },
};

/** Every way through the first wall, by the cell it is in. */
export const crossings: Record<string, CrossingDef> = {
  [DROVERS]: drovers,
  [TOLLHOUSE]: tollhouse,
  [ELDMARK]: eldmark,
  [STAG]: stag,
  [CARTER]: carter,
  [FERRY]: ferry,
  [TALLY]: tally,
  [ROBBERS]: robbers,
};

/** People met at the crossings once they have let the player by. */
export const crossingFolk: Record<string, CharDef> = {
  asgerd: {
    id: 'asgerd',
    name: 'Asgerd',
    nouns: ['asgerd', 'woman', 'reaver', 'bandit'],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'long', tunic: 'grey', legs: 'leather', boots: 'fur', cloak: 'fur', collar: 'fur' },
    look: 'A tall woman sitting by a fire of house-beams, with frost in her eyebrows and an iron key on a thong at her neck. The others have gone to lie down out of the wind.',
    talk: [
      {
        if: [BROKEN, { thaw: 2 }, since('winter.broken')],
        say: '"Dry," says Asgerd, and stamps on it, to show you. "Near enough." The others have the traces over their shoulders already. "We said we\'d not go without telling somebody. There\'s only you comes up here."\n\nThe sledge goes down out of the nick a yard at a time, and away east, with the door on top of it and every name in Eldmark the right way up. She walks behind, with her hand on it. She said it was three days.',
        do: [{ set: 'eldmark.home' }, { muster: true }, { sound: 'quest' }],
      },
      { if: [BROKEN], say: '"The sledge wants dry ground," says Asgerd. "Then we go home, and see what there is of it."' },
      { if: [{ flag: 'eldmark.watched' }], say: '"You sat up," says Asgerd. "Nobody\'s done that for us since we left." She puts a beam on. "Go on, if you\'re going. They come up after dark."' },
      { if: [{ flag: 'eldmark.wood' }], say: '"That\'s a beam we\'ve still got," says Asgerd. "Go on, if you\'re going."' },
      { if: [{ flag: `free.${wild(ELDMARK)}` }], say: '"Keep your silver," says Asgerd. "Go on, if you\'re going."' },
      { say: '"You paid," says Asgerd. "Go on, if you\'re going."' },
    ],
    topics: {
      door: [
        { if: [BROKEN], say: '"The moot-hall door. Every name in Eldmark is cut in it." She looks at it. "It\'s staying a door."' },
        { say: '"The moot-hall door. Every name in Eldmark is cut in it, and some that aren\'t in Eldmark any more." She does not look at it. "When the last beam\'s gone, we burn it."' },
      ],
      eldmark: '"Three days east, it was. Then the cold came, and the wood went, and we burned the houses one at a time, the empty ones first." She puts a beam on. "Then we came here, with what was left."',
      key: '"Our door." She closes her hand round the key at her neck. "It\'s on the sledge. I could open it. There\'s nothing on the other side."',
      wight: [
        { if: [BROKEN], say: '"They sat down." She puts a beam on. "My mother went up there, the first winter. I\'ll go and find where, when the others have slept."' },
        { say: '"They come up the nick after dark, going north," she says. "My mother went up it, the first winter, while we were asleep. That\'s why somebody sits up now."' },
      ],
      name: '"Asgerd."',
      village: [
        { if: [BROKEN], say: '"Hollowmere." She turns it over. "Three days, with dry roads. That\'s near enough to sell each other things."' },
        { say: '"Hollowmere." She looks at the door on the sledge, and not at you. "We were a village too. Villages don\'t take in villages. They take in people, one at a time, and the people stop being what they were." She puts a beam on. "When the last beam\'s gone, we\'ll see."' },
      ],
    },
    shrug: '"Ask the door," says Asgerd. "It knows more names than I do."',
    menu: [
      { label: 'Give her the wood', say: 'give firewood to asgerd', if: [{ has: 'firewood' }, { not: BROKEN }] },
      { label: 'The door', say: 'ask asgerd about door' },
      { label: 'The dead', say: 'ask asgerd about wight' },
    ],
  },
  bram: {
    id: 'bram',
    name: 'Bram',
    nouns: ['bram', 'ferryman'],
    spec: { skin: 'skin', hair: 'grey', hairStyle: 'short', beard: true, tunic: 'blue', legs: 'leather', boots: 'fur', cloak: 'leather' },
    look: 'A big grey ferryman in oilskins, standing on his landing in the snow the way a man stands in a boat.',
    talk: [
      { if: [BROKEN], say: '"Mind the step," says Bram. "She\'s wet."' },
      { say: '"Mind the step," says Bram. "She\'s icy on the far side."' },
    ],
    topics: {
      ferry: [{ if: [BROKEN], say: '"She\'s still under the ice, but the ice is talking. A week, and I\'ll have her up." He looks east. "Two, if I have to do it with this lot."' }, { say: '"Froze one night with the ferry tied up at the post. I\'ll have her up in the spring." He looks east. "If there\'s a spring."' }],
      cart: '"Arne\'s cart. He took the fish up to Eldmark the week the water went, and came back without it. Said wolves." Bram sniffs. "Said fat wolves, which I\'ve never heard of."',
      herring: '"Arne\'s cart. He took the fish up to Eldmark the week the water went, and came back without it. Said wolves." Bram sniffs. "Said fat wolves, which I\'ve never heard of."',
      name: '"Bram. Ferryman. Still."',
    },
    shrug: [{ if: [BROKEN], say: '"I only know the water," says Bram. "Ask me in a week."' }, { say: '"I only know the water," says Bram, "and there isn\'t any."' }],
    menu: [{ label: 'The ferry', say: 'ask bram about ferry' }, { label: 'The fish-cart', say: 'ask bram about cart' }],
  },
  reckoner: {
    id: 'reckoner',
    name: 'The old man',
    nouns: ['reckoner', 'man'],
    spec: { skin: 'skin', hair: 'white', hairStyle: 'short', beard: true, tunic: 'grey', legs: 'grey', boots: 'fur', cloak: 'grey', size: 0.92, holds: 'pen' },
    look: 'An old man in the door of the tent, in a coat made of two other coats, with a pen in his hand and ink on his fingers. He does not look up for long.',
    talk: [{ say: '"Name?" says the old man, with the pen ready. "Everybody has a name, for the book."' }],
    topics: {
      tome: '"Eldmark\'s register," says the old man. "Births, marriages, deaths, and who went where. A hundred and six of us went out of the town. I know where every one of them is." He dips the pen. "Nearly."',
      eldmark: '"I wrote the town down for forty years," he says. "Now I write down who comes through here. It\'s the same work. Somebody has to know."',
      name: '"That\'s for you to say," says the old man, and holds out the pen.',
    },
    shrug: '"I only know what\'s written down," says the old man.',
    menu: [
      { label: 'Write a name in the book...', say: 'write ', prefill: true },
      { label: 'The book', say: 'ask reckoner about tome' },
    ],
  },
};
