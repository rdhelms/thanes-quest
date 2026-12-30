// What there is only one of, out in the far country (engine/oddments.ts says where, and when; what can be
// had of them that can be had nowhere else is in oddgear.ts). Things, and what comes of trying them. Each
// is a picture first: something plainly out of place, that asks to be touched.

import type { Oddment, OddmentsDef } from '../../engine/oddments';
import type { Cond, Effect, Rule } from '../../engine/types';

const say = (text: string): Effect => ({ say: text });
const take: Effect = { sound: 'take' };
/** Every way of putting one of these verbs with one of these words. */
const all = (verbs: string, words: string): string[] => words.split(' ').flatMap((w) => verbs.split(' ').map((v) => `${v} ${w}`));
const on = (lines: string | string[], ...todo: Effect[]): Rule => ({ on: lines, do: todo });
const had = (id: string): Cond => ({ flag: `odd.had.${id}` });
const not = (c: Cond): Cond => ({ not: c });

const PAY = ['buy', 'buy bigspoon', 'buy stall', ...['honestybox', 'chest', 'stall'].flatMap((b) => [`use work ${b}`, `give work ${b}`]), 'use work'];

const PULL = [...all('take pull push equip open attack climb', 'hatchet'), 'pull'];

const wild: Oddment[] = [
  // ----- anywhere
  {
    id: 'well', props: [{ t: 'well', x: 0, y: 0 }],
    nouns: ['well', 'bucket', 'rope'], seen: 'There is a well here, with a hood on it and a rope going down. There is no village.',
    look: 'A good stone well, swept clear of snow, with nobody for miles to draw from it. The rope is pulled tight. Something on the end of it is steaming.',
    left: 'The bucket has gone back down by itself. Somebody will have to wash that dish.', try: 'pull up the bucket',
    on: all('pull take open use', 'bucket rope well'),
    do: [take, { heal: 40 }, { warm: 60 }, say('You pull up the bucket. There is no water in it. There is a covered dish, and it is hot. It is mutton and dumplings. You eat it standing up, and put the dish back.')],
    more: [on(['talk well', 'shout', 'shout *', 'call *', 'knock well'], say('You call hello down the well. After a while, somebody down there calls it back, and asks who it is.'))],
  },
  {
    id: 'digsign', props: [{ t: 'signpost', x: 0, y: 0 }], then: [{ t: 'signpost', x: 20, y: -4 }, { t: 'dughole', x: -8, y: 2, w: 34 }],
    nouns: ['sign', 'hole', 'ground'], seen: 'A signpost has been put up here, a long way from any road.',
    look: 'It says DIG.', left: 'A hole, and a sign. On the back of the sign it says THANK YOU.', try: 'dig',
    on: ['dig', ...all('dig', 'sign hole ground snow')],
    do: [{ run: 'pass', arg: 260 }, { gold: 45 }, take, say('You dig. At the depth of your knees there is a board that says GO ON. At the depth of your waist there is one that says NEARLY. At the depth of your chin there is a pot with 45 silver in it, and a board that says NOW PUT IT BACK HOW YOU FOUND IT.')],
    more: [on(['read sign'], say('It says DIG.'))],
  },
  {
    id: 'bench', props: [{ t: 'bench', x: 0, y: 0 }],
    nouns: ['bench'], seen: 'There is a bench here, facing the view.',
    look: 'A plain bench, with a line cut along the back of it: FOR BERA, WHO HATED THIS WALK, AND CAME EVERY TIME.',
    left: 'A plain bench, with a line cut along the back of it: FOR BERA, WHO HATED THIS WALK, AND CAME EVERY TIME.', try: 'sit on the bench',
    on: ['sit', 'sleep', ...all('sit sleep use', 'bench')],
    do: [{ run: 'pass', arg: 120 }, { heal: 60 }, { run: 'oddView' }],
    more: [on(['read bench', 'read inscription'], say('FOR BERA, WHO HATED THIS WALK, AND CAME EVERY TIME.'))],
  },
  {
    id: 'barrel', props: [{ t: 'barrel', x: 0, y: 0 }],
    nouns: ['barrel', 'badger'], seen: 'A barrel stands in the snow with its lid on. It moves a little, and stops when you look.',
    look: 'The lid has been hammered on from the outside. There is a scratching noise. It stops. So do you. It starts again.', left: 'An empty barrel, with claw marks all the way up the inside.', try: 'open the barrel',
    on: all('open attack push take', 'barrel'),
    do: [{ sound: 'hit' }, { hurt: 3, why: 'You let the badger out.' }, { gold: 24 }, say('You get your fingers under the lid. A badger comes out, and goes over your boots, your knee and your shoulder, in that order, and away. It had been asleep on 24 silver. That may be why it was put in there, or why it was so cross.')],
    more: [on(['knock barrel', 'listen', 'listen barrel'], say('You knock. The barrel growls.'))],
  },
  {
    id: 'table', props: [{ t: 'table', x: 0, y: 0, w: 34 }, { t: 'stool', x: -24, y: 3 }, { t: 'stool', x: 25, y: 3 }],
    nouns: ['table', 'food', 'stool'], seen: 'A table has been laid here for two, out in the open.',
    look: 'Two plates, two cups, two stools. One supper has been eaten. The other is not touched, and it is still hot.', left: 'Two plates, both clean. You did your half of it.', try: 'eat the supper',
    on: ['eat', 'sit', ...all('eat take sit', 'food table stool')],
    do: [{ heal: 60 }, { warm: 60 }, take, { give: 'potion' }, say('You sit down and eat it. It would have been rude not to. Under the plate, for whoever does the washing up, there is a red draught.')],
  },
  {
    id: 'chimney', props: [{ t: 'fireplace', x: 0, y: 0, w: 30, h: 60 }],
    nouns: ['hearth', 'smoke'], seen: 'A hearth and a chimney stand here, as high as a mast, and nothing else of the house.',
    look: 'A good hearth, laid with dry wood, and forty feet of chimney over it. Something up there turns round and round, slowly, on a hook.', left: 'A hearth and a chimney, and an empty hook.', try: 'climb the chimney',
    on: ['climb', ...all('climb enter open look take', 'smoke'), 'climb hearth', 'take food'],
    do: [{ give: 'smokedmeat', n: 5 }, { give: 'pricedgloves' }, take, say('You go up the inside of it on your elbows. On the hook is a side of bacon that was smoked for a long time and then forgotten. On a nail beside it, drying, is a pair of red gloves. You come down faster than you went up, and blacker.')],
  },
  {
    id: 'coffin', of: ['broken', 'bare'], props: [{ t: 'sarcophagus', x: -20, y: 0, w: 40 }],
    nouns: ['sarcophagus'], seen: 'A stone coffin lies here on top of the snow, with the lid off.',
    look: 'There is nobody in it, and there never has been. It is about your size. Somebody has begun to cut a name on the side, and got as far as the first letter, and it is yours.', left: 'It is still about your size.', try: 'lie down in it',
    on: ['sleep', 'enter', ...all('enter sleep look open take sit', 'sarcophagus')],
    do: [{ give: 'coffinring' }, take, say('You lie down in it, to see. It is a very good fit. There is something under your left hand, just where your left hand goes: a gold ring. You get out again with some care.')],
  },
  // ----- the tall forest
  {
    id: 'bed', of: ['tall'], props: [{ t: 'bed', x: 0, y: 0, w: 48 }],
    nouns: ['bed', 'pillow'], seen: 'There is a bed here, among the trees, made up, with the corner turned down.',
    look: 'Clean sheets, two pillows, and a red blanket with no snow on it. It has snowed on everything else.', left: 'The bed has made itself again, or somebody has.', try: 'sleep in the bed',
    on: ['sleep', ...all('sleep enter sit use', 'bed')],
    do: [{ veil: true }, { run: 'pass', arg: 1200 }, { heal: 999 }, { warm: 100 }, { give: 'quilt' }, say('You mean only to try it. When you wake you have never slept so well in your life, and there is a note pinned to the quilt: TAKE THIS ONE, I HAVE OTHERS.')],
    more: [on(all('look take', 'pillow'), say('You look under the pillow. There is a tooth under it. You put it back.'))],
  },
  {
    id: 'stump', of: ['tall'], props: [{ t: 'axestump', x: 0, y: 0 }], then: [{ t: 'axestump', x: 0, y: 0, v: 'bare' }],
    nouns: ['hatchet', 'tree'], seen: 'An axe stands in a stump here, with the snow trodden flat all round it.',
    look: 'It is in as far as the handle. A good many people have had a try at it, by the boot marks on the stump. It is not that it was driven so deep. It has frozen there.', left: 'A stump, with a slot in it.', try: ['pull the axe', 'light a fire'],
    on: ['veth', 'cast flame', 'cast flame hatchet', 'cast flame tree', ...PULL],
    do: [{ give: 'stumpaxe' }, take, say('The ice in the cut hisses, and runs, and the axe leans over on its own. You pick it up in one hand, and look round. There is never anybody there.')],
    more: [{ on: PULL, if: [not(had('stump')), { fire: false }], do: [say('You put one boot on the stump and pull until you see lights. It does not so much as creak. It wants a fire lit beside it, not pulling.')] }],
  },
  {
    id: 'books', of: ['tall'], props: [{ t: 'shelf', x: 0, y: 0, w: 36, h: 52 }],
    nouns: ['shelf'], seen: 'A bookcase stands against a tree here, full, with a little roof on it to keep off the snow.',
    look: 'Books, in order of height. There is a card: TAKE ONE, LEAVE ONE.', left: 'There is a gap, and beside it the card: TAKE ONE, LEAVE ONE. You have nothing on you that anybody would want to read.', try: 'take a book',
    on: [...all('take read open look', 'shelf tome'), 'read'],
    do: [{ give: 'readglass' }, { gold: 12 }, take, say('You take down HOW TO TELL ONE TREE FROM ANOTHER. It is hollow. In it is a reading-glass in a brass rim, and 12 silver. The one next to it is called WHERE IS MY READING-GLASS.')],
  },
  {
    id: 'snowmen', of: ['tall', 'bare'],
    props: [{ t: 'snowman', x: -30, y: -6, ramp: 'red' }, { t: 'snowman', x: 0, y: -10, ramp: 'green' }, { t: 'snowman', x: 30, y: -6, ramp: 'blue' }, { t: 'snowman', x: -18, y: 8, ramp: 'gold' }, { t: 'tallhat', x: 0, y: -34, z: -9 }],
    then: [{ t: 'snowman', x: -32, y: -2, ramp: 'red' }, { t: 'snowman', x: -4, y: -6, ramp: 'green' }, { t: 'snowman', x: 26, y: -2, ramp: 'blue' }, { t: 'snowman', x: -14, y: 11, ramp: 'gold' }],
    nouns: ['snowman', 'snowmen', 'tallhat', 'furhood'], seen: 'Four snowmen stand here in a ring, all facing in. There is a gap in it about as wide as you are.',
    look: 'They have been made with care, by somebody who had a lot of coal. The one at the back has a tall black hat on.', left: 'The snowmen are all facing you now. None of them has moved. The one at the back looks cold about the head.', try: 'take the hat',
    on: all('take equip', 'tallhat furhood snowman snowmen'),
    do: [{ give: 'tallhat' }, take, say('You reach across and lift the hat off. You look at it, for a moment, and when you look up all four of them are a little nearer.')],
    more: [on(['enter', 'sit', 'wait', ...all('enter sit', 'snowman snowmen gap')], say('You stand in the gap for a while. Nothing is said. It is quite companionable.'))],
  },
  // ----- the meres
  {
    id: 'stall', of: ['broken', 'tall'], props: [{ t: 'stall', x: 0, y: 0 }],
    nouns: ['stall', 'counter', 'honestybox', 'chest'], seen: 'There is a stall here with a striped awning, and nobody behind it.',
    look: 'It is all laid out, with a price on everything, and a box for the money. Most of it is turnips. There is one spoon, of iron, as long as your leg: 20 silver.', left: 'Turnips, and a box for the money.', try: 'buy the spoon',
    on: PAY,
    do: [{ gold: -20 }, { give: 'bigspoon' }, { give: 'potion', n: 2 }, take, say('You put 20 silver in the box. A little drawer comes out of the bottom of it with two red draughts in it, and a card: FOR PAYING.')],
    more: [
      { on: PAY, if: [not(had('stall')), not({ gold: 20 })], do: [say('You have not got 20 silver, and the box is made so that you can see how much goes in.')] },
      { on: all('take open', 'bigspoon stall honestybox chest'), if: [not(had('stall'))], do: [{ set: 'odd.had.stall' }, { give: 'bigspoon' }, { hurt: 6, why: 'You stole from a stall of turnips.' }, take, say('You take the spoon, and nobody says a word. Then the awning comes down on your head, poles and all. By the time you have got out from under it, it has gone up again.')] },
      on(all('take eat', 'turnip food'), say('They are only turnips.')),
    ],
  },
  {
    id: 'flag', of: ['broken', 'black'], props: [{ t: 'mineflag', x: 0, y: 0 }], then: [{ t: 'mineflag', x: 0, y: 0, v: 'pole' }],
    nouns: ['banner', 'flagcloak'], seen: 'A flag has been planted here, on nothing in particular.',
    look: 'It is a very good flag, red and gold. It says MINE. There are boot prints up to it, and boot prints going away, quite pleased with themselves.', left: 'A pole. It could be anybody\'s.', try: 'take down the flag',
    on: all('take pull climb', 'banner flagcloak'),
    do: [{ give: 'flagcloak' }, take, say('You take it down and put it round your shoulders. Now it says it about you.')],
  },
  {
    id: 'cage', of: ['broken', 'black'], props: [{ t: 'waypost', x: 0, y: 0 }, { t: 'cage', x: 0, y: -4 }], then: [{ t: 'waypost', x: 0, y: 0 }],
    nouns: ['cage'], seen: 'A birdcage hangs on a post here, with a yellow finch in it, singing.',
    look: 'The door of it is tied up with a bit of thread. The finch stops singing, and looks at the thread, and looks at you.', left: 'A post. A long way up, somebody is singing.', try: 'open the cage',
    on: ['open door', ...all('open take pull', 'cage')],
    do: [take, { run: 'oddFlown' }],
  },
  // ----- the high moor
  {
    id: 'throne', of: ['bare'], props: [{ t: 'throne', x: 0, y: 0 }],
    nouns: ['throne'], seen: 'A throne stands here on the bare ground, facing into the wind.',
    look: 'It is carved all over, and the arms are worn smooth. There is nothing in front of it but the country.', left: 'The throne is empty, and does not seem to mind.', try: 'sit on the throne',
    on: ['sit', ...all('sit use climb enter', 'throne')],
    do: [{ run: 'pass', arg: 60 }, { run: 'oddView' }, { gold: 30 }, say('You feel you ought to say something, so you say, "Very well." When you get up there is 30 silver on the seat. It is tribute, probably.')],
  },
  {
    id: 'kite', of: ['bare'], only: true, props: [{ t: 'kiterope', x: 0, y: 0 }], then: [],
    nouns: ['rope', 'kitecloak'], seen: 'A rope is pegged to the ground here, and goes straight up into the sky, as tight as a bowstring.',
    look: 'You follow it up until your neck hurts. It goes into a cloud. Every now and then something up there gives it a tug.', left: 'A peg, and a hole where a better peg was.', try: 'pull the rope',
    on: ['pull', ...all('pull take', 'rope kitecloak')],
    do: [{ run: 'pass', arg: 160 }, { give: 'kitecloak' }, take, say('You haul it in, hand over hand, for the better part of an hour. What comes down out of the cloud on the end of it is a kite the size of a door, made of good sailcloth. It would do for a cloak. It has frost on it, and a feather nobody could put a name to.')],
    more: [on(['climb', 'climb rope'], { hurt: 4, why: 'You climbed a rope into the sky.' }, say('You climb. At about the height of a house the wind changes its mind, and you come down again without using the rope.')), on(['chop rope', 'attack rope'], say('You would only be left with the bottom half.'))],
  },
  {
    id: 'coat', of: ['bare'], props: [{ t: 'icecoat', x: 0, y: 0 }], then: [],
    nouns: ['icecoat', 'houndcoat', 'man'], seen: 'Somebody in a long blue coat stands here with both arms out, not moving.',
    look: 'There is nobody in it. It was hung out wet, and froze, and the line has gone. It stands up very well on its own.', left: 'Two holes in the snow, where the hem was.', try: 'take the coat',
    on: all('take equip pull', 'icecoat houndcoat man'),
    do: [{ give: 'icecoat' }, take, say('You take it by the arms, as if you were going to dance, and lift it off the ground. It rings when you knock on it.')],
    more: [on(['talk', 'talk man', 'talk icecoat'], say('You wish it good day. It has its arms out as if it had been about to tell you how big the fish was.')), on(['dance', 'dance man', 'dance icecoat'], say('You go once round with it. It leads.'))],
  },
  // ----- the cinder country
  {
    id: 'bath', of: ['black'], only: true, hot: 60, props: [{ t: 'copperbath', x: 0, y: 0 }],
    nouns: ['bath', 'water'], seen: 'A copper bath stands here, full, with steam coming off it.',
    look: 'The ground under it is hot, and so is the water. There is a towel, folded, on a warm stone, and a piece of soap with somebody else\'s thumb in it.', left: 'The bath is still hot. You have left a ring round it.', try: 'climb into the bath',
    on: ['swim', ...all('climb enter take sit use swim sleep', 'bath water')],
    do: [{ veil: true }, { run: 'pass', arg: 300 }, { heal: 999 }, { warm: 100 }, { gold: 18 }, take, say('You get in. For some time you do not think about anything. When the water has gone the colour of the country, you get out, and are somebody else. There is 18 silver on the bottom, from other people\'s pockets.')],
    more: [on(['swim', ...all('climb enter take sit use swim sleep', 'bath water')], { heal: 999 }, { warm: 100 }, { run: 'pass', arg: 300 }, say('You get in again. It was not finished with you.'))].map((r) => ({ ...r, if: [had('bath')] })),
  },
  {
    id: 'hen', of: ['black'], only: true, props: [{ t: 'blackhen', x: 0, y: 0 }],
    nouns: ['hen', 'egg', 'eiderdown', 'raven'], seen: 'A black hen is sitting on a nest here, in the warm ash.',
    look: 'She looks at you as if you had come about the rent.', left: 'The hen looks at your shirt, where the egg is, and then at you.', try: 'take the egg',
    on: all('take open push', 'egg hen eiderdown raven'),
    do: [{ hurt: 2, why: 'You came between a hen and her egg.' }, { give: 'hotegg' }, take, say('You put a hand under her. She lets you get all the way there before she pecks it. You come away with one egg, black, as heavy as a hammer, and so hot that you have to keep changing hands.')],
    more: [on(all('pet', 'hen raven'), say('She allows it, once.')), on(['feed', ...all('feed talk', 'hen raven')], say('She makes a noise like a door.'))],
  },
  {
    id: 'anvil', of: ['black'], props: [{ t: 'anvil', x: 0, y: 0 }],
    nouns: ['anvil', 'shortsword', 'sword'], seen: 'An anvil stands out here in the open, with a sword lying across it.',
    look: 'It is a beautiful sword, all but the last inch, which is not there. The hammer has been put down beside it. Somebody was called away to dinner.', left: 'An anvil. It is waiting for the last inch.', try: 'take the sword',
    on: all('take equip pull', 'shortsword sword anvil'),
    do: [{ give: 'shortsword' }, take, say('You pick it up. It is the best sword you have ever held, as far as it goes.')],
    more: [on(['attack anvil', 'use hammer anvil', 'knock anvil'], say('You give the anvil a tap. Something a long way off gives one back.'))],
  },
  {
    id: 'gold', of: ['black'], only: true, props: [{ t: 'treasure', x: 0, y: 0 }], then: [],
    nouns: ['treasure', 'work', 'wishes'], seen: 'There is a heap of gold here, on the bare ground, with nothing guarding it.',
    look: 'It is a good deal of gold to leave lying about. The air over it shakes a little. The snow has gone for a yard all round.', left: 'A scorched place.', try: ['take the gold', 'put snow on the gold'],
    on: ['iska', 'cast frost', 'cast frost treasure', 'cast frost work', 'use snow', ...['treasure', 'work', 'wishes'].flatMap((w) => [`freeze ${w}`, `use snow ${w}`, `drop snow ${w}`, `cover ${w} snow`])],
    do: [{ gold: 85 }, take, say('It screams, and goes grey, and a cloud comes up off it that you could lose a cow in. When that has cleared, it turns out that it was never gold. It was silver, and very hot. There is 85 of it, not counting what has run together into a spoon.')],
    more: [{ on: all('take open pull push', 'treasure work wishes'), if: [not(had('gold'))], do: [{ hurt: 5, why: 'You picked up gold that was nearly melted.' }, say('You put your hand in it, and take it out again a good deal faster. It is as hot as a stove. It wants cooling down first.')] }],
  },
  {
    id: 'hand', of: ['black', 'broken'], props: [{ t: 'workbench', x: 0, y: 0 }],
    nouns: ['table', 'bench', 'ironhand'], seen: 'A workbench stands here, with an iron hand on it.',
    look: 'The hand is a left one, all small joints and pins, palm up. The tools for it are laid out in a row, and there is a line drawn round each of them, for when it is put back.', left: 'A bench, and a row of tools, and an outline of a hand.', try: 'take the iron hand',
    on: all('take equip clasp pet', 'ironhand table bench self').filter((l) => l !== 'take self' && l !== 'pet self' && l !== 'equip self').concat('clasp'),
    do: [{ give: 'ironhand' }, take, say('You take hold of it. It takes hold of you. It is a firm, friendly sort of grip, and after a minute it lets go, and you find that there is room in it for your own.')],
  },
];

const camps: Oddment[] = [
  {
    id: 'camp.boots', camp: true, props: [{ t: 'bootring', x: 0, y: 4 }],
    nouns: ['boots'], seen: 'Six pairs of boots stand here in a ring, toes in, with nobody in them.',
    look: 'They are good boots. The snow all round is quite smooth. Wherever they went, they went without them, and not on foot.', left: 'Six pairs of boots, a little further apart than they were.', try: 'go through the boots',
    on: all('enter take open push', 'boots'),
    do: [{ gold: 28 }, take, say('Everybody keeps something in the toe. It comes to 28 silver, a tooth, and a very small mouse, who was there first.')],
  },
  {
    id: 'camp.arrows', camp: true, props: [{ t: 'barrel', x: 14, y: -4 }, { t: 'stuckarrows', x: 0, y: 4 }],
    nouns: ['bow', 'barrel'], seen: 'There are arrows in everything here: the tents, the barrel, the pot. There are none in the trees.',
    look: 'Whoever was shooting did not miss once, and did not hit anybody. It must have been a very clear sort of message.', left: 'A camp full of small holes.', try: 'pull out the arrows',
    on: all('take pull', 'bow barrel'),
    do: [{ give: 'ironarrows', n: 14 }, take, say('You go round pulling them out. Fourteen are fit to use. One of them has a note tied to it: NEXT TIME WE WILL AIM.')],
  },
  {
    id: 'camp.soon', camp: true, props: [{ t: 'signpost', x: 0, y: 0 }],
    nouns: ['sign'], seen: 'Somebody has put up a sign by the ashes.',
    look: 'BACK SOON, it says. The snow is up to the B.', left: 'BACK SOON, it says.', try: 'dig under the sign',
    on: ['dig', ...all('dig take pull push', 'sign snow')],
    do: [{ gold: 34 }, take, say('Anybody who leaves a sign has left something under it. In this case it is 34 silver, and another sign. That one says OH, VERY FUNNY.')],
    more: [on(['read sign'], say('BACK SOON.'))],
  },
  {
    id: 'camp.sat', camp: true, props: [{ t: 'hollow', x: 0, y: 2, r: 26 }, { t: 'splinters', x: -14, y: 0 }],
    nouns: ['ground', 'tent', 'hole'], seen: 'One of the tents is flat, and so is the ground it is on. Something came here and sat down.',
    look: 'You could lie down in the hollow with your arms out, three of you. There is a second one beside it, a little smaller, where it put its hand to get up.', left: 'A flat tent, and a very large seat.', try: 'lift the flat tent',
    on: ['dig', ...all('dig lift open take push pull', 'tent hole ground')],
    do: [{ give: 'deerhide', n: 2 }, { gold: 16 }, take, say('It takes both hands to peel it up. Everything in it is a good deal thinner than it was. You save two hides, and 16 silver that has come out as large as plates.')],
  },
  {
    id: 'camp.cheese', camp: true, props: [{ t: 'handcart', x: 0, y: 0 }],
    nouns: ['cart', 'cheese'], seen: 'A cart is stuck here up to its axles, with one very large cheese in it.',
    look: 'The cheese is as big as the wheels. They got it this far. There are marks where they pushed, and marks where they sat down, and then only marks going away.', left: 'A cart, with a good deal of cheese in it yet.', try: 'cut some cheese',
    on: all('chop take eat attack open', 'cheese cart'),
    do: [{ heal: 30 }, { give: 'ewecheese', n: 4 }, take, say('You cut off as much as you can lift, and then cut that in half. It is an excellent cheese. You can see why they tried.')],
  },
  {
    id: 'camp.cage', camp: true, props: [{ t: 'sheeppen', x: -14, y: 0 }, { t: 'splinters', x: 26, y: 4 }],
    nouns: ['bar', 'trap', 'cage'], seen: 'They had caught something, and put it in a cage of logs. The logs have been bitten through, from inside.',
    look: 'The logs are as thick as your leg. There is grey hair caught on the ends of them, and it is a long way off the ground.', left: 'Bitten logs, and hair.', try: 'go through the cage',
    on: all('enter take open pull', 'bar trap cage'),
    do: [{ give: 'pelt', n: 2 }, { give: 'firewood', n: 2 }, take, say('It had been given two wolf pelts to sleep on. You have those, and an armful or two of the logs. They split where the teeth went in.')],
  },
  {
    id: 'camp.washing', camp: true, props: [{ t: 'washing', x: 0, y: 0 }], then: [{ t: 'post', x: -34, y: 0 }, { t: 'post', x: 34, y: 0 }],
    nouns: ['washing', 'shirt', 'rope'], seen: 'There is washing out on a line here, all of it frozen, with its arms up.',
    look: 'Three shirts, stiff as boards. From behind they look like three people who have been told to put their hands up. Perhaps that is what happened to the people.', left: 'Two posts, with nothing between them.', try: 'take the washing',
    on: all('take pull', 'washing shirt rope'),
    do: [{ give: 'cloth', n: 2 }, take, say('You take all three, under one arm, like planks.')],
  },
  {
    id: 'camp.stew', camp: true, props: [{ t: 'pots', x: 0, y: 2 }, { t: 'logpile', x: 26, y: 0 }],
    nouns: ['pot', 'food'], seen: 'They left in the middle of supper. There are bowls all over the snow, and a pot with the spoon standing up in it.',
    look: 'The spoon is frozen in upright. It is stew, or was going to be. On the lid, in charcoal, somebody has written a list of whose turn it was, and every name on it is crossed out but one.', left: 'A pot, with a hole in the stew where the spoon was.', try: 'pull out the spoon',
    on: ['pull', ...all('take pull eat open', 'pot food bigspoon')],
    do: [{ give: 'potion', n: 2 }, { gold: 9 }, take, say('You pull, and the whole supper comes out on the spoon in one piece, like a cake. Frozen into the bottom of it are two red draughts and 9 silver. It was not going to be a good supper.')],
  },
];

export const oddments: OddmentsDef = {
  list: [...wild, ...camps],
  odds: { tall: 76, broken: 56, bare: 46, black: 50 },
  words: {
    far: 'You are not close enough.', busy: 'Not with that about.',
    view: 'You sit, and look. From here you can make out %s. You mark it on your map.', noView: 'You sit, and look. From here you can see everything you have come through to get here.',
    flown: 'You pull the thread. The finch comes out, goes once round your head, and makes off %w, very straight, as if it knew where it was going. Over that way you can just make out %f. You mark it on your map.', stays: 'You pull the thread. The finch comes out, goes once round your head, and sits on it. Then it goes.',
  },
};
