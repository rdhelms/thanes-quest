// The country coming back (see engine/settle.ts): which empty places can be lived in
// again, who comes to them, what they do there, and what everybody has to say about it. The people
// who come are named and described, and no more: what there is to them is the place they live in, the
// trade they keep, and what they are short of.

import { workSounds } from './sounds';
import { settleTalkDef } from './settletalk';
import type { CharDef, CharSpec, Cond, ItemDef, Rule, SettleDef, SettleTrade, Topic } from '../../engine/types';

const DAY = 9600;
const on = (what: string): Cond => ({ settle: what });

type Sale = NonNullable<SettleTrade['sells']>[number];
const sell = (item: string, silver: number, lines: string[], say: string, poor: string, n?: number): Sale => ({ item, silver, on: lines, say, poor, ...(n ? { n } : {}) });

const trades: SettleDef['trades'] = {
  herder: {
    name: 'herder', gives: 'food', lacks: ['wood'],
    yard: { t: 'sheeppen', nouns: ['sheep', 'fence'], look: 'One ewe, tied to a couple of hurdles that mean to be a pen.', more: 'A pen of split rails with three ewes in it, all facing out of the wind.' },
    seen: 'A ewe is tied to a hurdle in the yard.', seenMore: 'Ewes stand in a railed pen across the yard.',
    sells: [sell('ewecheese', 3, ['buy cheese', 'buy food', 'buy'], 'You buy a round of white cheese for three silver, wrapped in a dock leaf.', '"Three silver for a cheese."')],
    first: [{ note: 'There is ewes\' cheese on the stall in Hollowmere now, and better stew at the inn.' }],
  },
  hunter: {
    name: 'hunter', gives: 'food', lacks: ['wood'],
    yard: { t: 'hideframe', nouns: ['deerhide', 'pelt', 'making'], look: 'A deer hide, laced into a frame to dry.', more: 'Hides laced into frames to dry, one behind another, all scraped clean.' },
    seen: 'A hide is drying on a frame in the yard.', seenMore: 'Hides are drying on frames across the yard.',
    sells: [sell('smokedmeat', 2, ['buy smokedmeat', 'buy venison', 'buy food', 'buy'], 'Two silver buys a strip of smoked meat, dark and hard, off the line.', '"Two silver for smoked meat."')],
    first: [{ note: 'There is smoked meat on the stall in Hollowmere now.' }],
  },
  fisher: {
    name: 'fisher', gives: 'food', lacks: ['wood'],
    yard: { t: 'fishrack', nouns: ['char', 'rack'], look: 'A pole on two forked sticks, with split fish hung along it to dry.', more: 'Two long racks of split fish, drying in the wind.' },
    seen: 'Split fish hang on a pole in the yard.', seenMore: 'Racks of split fish stand drying across the yard.',
    sells: [sell('char', 2, ['buy char', 'buy herring', 'buy food', 'buy'], 'Two silver buys a char, out of the water this morning.', '"Two silver for a char."')],
    first: [{ note: 'There is fish on the stall in Hollowmere now, and better stew at the inn.' }],
  },
  woodcutter: {
    name: 'woodcutter', gives: 'wood', lacks: ['food'],
    yard: { t: 'logpile', nouns: ['log'], look: 'A few trunks, trimmed and laid side by side, with the axe left in one of them.', more: 'Trimmed trunks, stacked three high and chocked, and chips all over the snow.' },
    seen: 'Trimmed trunks lie in the yard.', seenMore: 'Trimmed trunks are stacked across the yard.',
    sells: [sell('firewood', 1, ['buy woodpile', 'buy log', 'buy'], 'One silver buys an armful of split pine, dry.', '"One silver an armful."')],
    first: [{ note: 'There is firewood on the stall in Hollowmere now.' }],
  },
  burner: {
    name: 'charcoal burner', gives: 'wood', lacks: ['food'],
    yard: { t: 'clampheap', nouns: ['charcoal', 'barrow'], look: 'A mound of turf, waist high, with wood burning slowly inside it and very little smoke.', more: 'Two turfed mounds, one smoking and one opened, with charcoal raked out of it into sacks.' },
    seen: 'A turfed mound smokes a little in the yard, with charcoal burning in it.', seenMore: 'Turfed mounds of charcoal smoke a little across the yard.',
    sells: [sell('torch', 2, ['buy torch', 'buy'], 'Two silver buys a torch, dipped in the pitch that runs out of the bottom of the mound.', '"Two silver for a torch."')],
    first: [{ run: 'settle', arg: 'charcoal' }, { note: 'Charcoal goes to Odd\'s forge in Hollowmere now. He tempers for ten silver less.' }],
  },
  stonecutter: {
    name: 'stonecutter', lacks: ['wood', 'food'],
    yard: { t: 'cutstone', nouns: ['boulder', 'menhir'], look: 'Three blocks of cut stone, and a fourth with the wedges still in it.', more: 'Cut stone, squared and stacked in courses, with the chippings swept to one side.' },
    seen: 'Cut stone lies in the yard.', seenMore: 'Cut stone is stacked in courses across the yard.',
    sells: [sell('ore', 2, ['buy ore', 'buy menhir', 'buy'], 'Two silver buys a lump of iron-stone, split out of the rest.', '"Two silver for iron-stone. The other sort\'s too heavy for you."')],
    first: [{ note: 'There is iron-stone on the stall in Hollowmere now.' }],
  },
  carter: {
    name: 'carter', lacks: ['wood', 'food'],
    yard: { t: 'handcart', nouns: ['cart', 'barrel'], look: 'A handcart with a keg on it, tipped forward onto its handles.', more: 'A handcart, loaded, and kegs and bales under a cloth beside it.' },
    seen: 'A handcart stands by the wall.', seenMore: 'A loaded handcart stands by the wall, with bales beside it.',
    sells: [sell('potion', 5, ['buy potion', 'buy'], 'Five silver buys a red draught. "Runa\'s. She lets me have them cheaper than she lets you."', '"Five silver for a draught."')],
    first: [{ note: 'Runa\'s draughts are on the stall in Hollowmere now, and Brekka pays a silver more for a wolf pelt.' }],
  },
  keeper: {
    name: 'neighbour', lacks: [],
    yard: { t: 'handcart', nouns: ['cart', 'barrel'], look: 'A handcart with a keg on it, tipped forward onto its handles.', more: 'A handcart, loaded, and kegs and bales under a cloth beside it.' },
    seen: '', seenMore: '',
  },
};

export const settle: SettleDef = {
  if: [{ flag: 'hearth.lit' }],
  // Before the thaw: those who came in out of the country when the fires went, and are on the floor of the inn.
  winter: { until: [{ flag: 'thaw.home' }], who: ['hild', 'torunn', 'dagny'] },
  first: { who: 'hild', brings: ['smokedmeat'], beside: ['nails', 'smokedmeat'], comes: 400 },
  talk: settleTalkDef,
  sites: {
    '1,3': { who: 'hild', kin: 'settlerlad', trade: 'herder' },
    '-1,4': { who: 'bersi', kin: 'settlerlass', trade: 'woodcutter' },
    '-2,4': { who: 'signy', kin: 'settlerold', trade: 'hunter' },
    '-3,5': { who: 'sten', kin: 'settlerlass', trade: 'burner' },
    '3,-4': { who: 'dagny', kin: 'settlerlad', trade: 'burner' },
    '-5,-6': { who: 'frode', kin: 'settlerlass', trade: 'herder' },
    '-3,6': { who: 'thora', kin: 'settlerlad', trade: 'fisher' },
    '2,-3': { who: 'torunn', kin: 'settlerold', trade: 'woodcutter' },
    '4,1': { who: 'steinar', kin: 'settlerlad', trade: 'stonecutter' },
    '5,5': { who: 'leif', kin: 'settlerlass', trade: 'fisher' },
    '4,-6': { who: 'gudrun', kin: 'settlerold', trade: 'stonecutter' },
    '6,1': { who: 'egil', kin: 'settlerlass', trade: 'hunter' },
    '-5,6': { who: 'knut', kin: 'settlerlad', trade: 'woodcutter' },
    '1,6': { who: 'ingrid', kin: 'settlerlad', trade: 'herder' },
    '3,6': { who: 'yrsa', kin: 'settlerold', trade: 'carter', swap: [['The toll-house is empty, and the chain', 'The chain'], [' The toll-house is empty again.', '']] },
  },
  home: { who: 'una', kin: 'settlerold', trade: 'keeper' },
  trades,
  food: ['char', 'hare', 'ptarmigan', 'smokedmeat', 'venison', 'ewecheese', 'cheese'],
  roof: { hut: 1, camp: 3, stone: 3, home: 3 },
  // Thatch can be tied down; whatever is built, or roofed from nothing, wants nailing.
  nails: { item: 'nails', for: ['camp', 'stone', 'home'] },
  pane: 'pane',
  share: 'settle.share',
  stock: { wood: 2, food: 1 },
  laid: { wood: 3, food: 2 },
  mends: 800,
  builds: 1600,
  comes: 2400,
  grows: DAY,
  loads: 2,
  carrier: { who: 'snorri', from: 2 },
  words: {
    village: 'Hollowmere',
    nowhere: 'There is no empty house here to do that to.',
    // What a place wants.
    needs: 'Somebody could live here again. It wants %s.',
    needsHome: 'There is room by your hut for another, and somebody to live in it. It wants %s.',
    'want.hut': 'its roof mended (%s)',
    'want.camp': 'a hut built (%s)',
    'want.stone': 'a roof put on (%s)',
    'want.home': 'building (%s)',
    'want.wood': '%s stacked by the wall',
    'want.food': 'something to eat hung under the eaves',
    'want.fire': 'a fire lit in it',
    'ask.roof.hut': 'its roof mended',
    'ask.roof.camp': 'a hut built',
    'ask.roof.stone': 'a roof put on',
    'ask.roof.home': 'building',
    'ask.wood': 'a good stack of wood',
    'ask.food': 'something to eat put by',
    'ask.fire': 'a fire lit, so I can see it',
    woodFrom: 'There is dead wood to be had under trees, an armful or two in a place.',
    nailsFrom: 'Odd makes nails, at the forge in Hollowmere.',
    foodFrom: 'Any meat, fish or cheese will do, and Halla sells smoked meat at the inn.',
    unfit: 'Somebody could live here, but not before the winter is over. Nobody would come out this far in it, and what you did would be under the snow by then. There are people at the inn in Hollowmere who would take a house nearer in.',
    unfitHome: 'There is room by your hut for another. But nobody will be coming up from the south to live in one until the winter is over.',
    mendInside: 'The hole is over the far end. You would mend it from inside.',
    // Whoever is next to want a roof, come out into the square to say so.
    asks: '"You\'re the one with the ring." A broad woman with a crook comes across the square to you, with all she owns in a bundle. "I\'m Hild. I\'ve been on Halla\'s floor since the fires went. There\'s a house standing empty at %p, %d of here, and it only wants its roof mended.',
    'asks.kept': ' And there\'s %k on the doorstep.',
    'asks.after': '"\n\nShe puts something wrapped in cloth into your hands. "That\'s meat, to hang under the eaves, so it looks lived in. Get a fire lit there, and I\'ll see the smoke."',
    'asks.beside': '"You\'re the one with the ring." A broad woman with a crook comes across the square to you, with all she owns in a bundle. "I\'m Hild. I\'ve been on Halla\'s floor since the fires went. I had a house picked out, and now I hear it\'s yours." She does not sound put out. "There\'s room beside %p for another."\n\nShe puts a bag of nails into your hands, and something wrapped in cloth on top of it. "And that\'s meat, to hang under the eaves. Get a fire lit there, and I\'ll see the smoke."',
    'asks.torunn': '"There\'s one off that floor," says Torunn. "I\'m next."',
    'asks.dagny': '"I\'ve the whole of Halla\'s floor to myself now," says Dagny. "I find I don\'t want it."',
    asked: '%w would live here. ',
    choreFor: 'A house for %w',
    chore: 'A light at %p',
    unbegun: 'It wants %s.',
    begun: 'You have begun on it. It still wants %s.',
    'first.asked': 'This is the house %w spoke of. It wants %s.',
    'first.hut': 'Nobody lives here now, but somebody could.',
    'first.hut.winter': 'Nobody lives here now, but somebody could. There are people at the inn who would.',
    'first.camp.winter': 'There is good ground here for a hut, now that nobody else wants it. There are people at the inn who would live in one.',
    'first.camp': 'There is good ground here for a hut, now that nobody else wants it.',
    'first.stone': 'Four good walls. With a roof on, somebody could live here.',
    marked: '%s is marked on your map.',
    // Doing it.
    held: 'It is not empty. It would have to be, before anybody else could live here.',
    busy: 'Not while there is something here that means you harm.',
    theirs: 'It is somebody else\'s roof now, and they are looking after it.',
    'done.roof': 'That is done. The roof is sound.',
    'done.wood': 'There is enough wood stacked here already.',
    'done.food': 'There is enough hung up here already.',
    'done.fire': 'The fire is lit.',
    'short.hut': 'It would take %s to mend the roof.',
    'short.camp': 'It would take %s to build a hut here.',
    'short.stone': 'It would take %s to put a roof on.',
    'short.home': 'It would take %s to build another hut beside yours.',
    have: 'You have %s.',
    'noroof.hut': 'The roof has a hole in it. That wants mending first, or it will all be wet by morning.',
    'noroof.camp': 'There is no hut here yet to put it in. That wants building first.',
    'noroof.stone': 'There is no roof on it. That wants seeing to first, or it will all be wet by morning.',
    'noroof.home': 'There is only your own hut here. Another wants building first.',
    'did.hut': 'You split an armful of wood thin, climb up, and lay it across the hole in the thatch. Then you pull the old thatch over it and tie it down. It takes two hours, and it will keep the weather out.',
    'did.camp': 'You pull down the tents, and spend half a day putting up a hut where they stood: logs notched at the corners, moss in the gaps, the rafters nailed, and the tent hides under the thatch. It is small and it is sound.',
    'did.stone': 'You lay poles from wall to wall, nail them down, and spend half a day covering them with brushwood and turf. The toll-house has a roof.',
    'did.home': 'You spend half a day putting up another hut, across the way from your own: logs notched at the corners, moss in the gaps, the rafters nailed, and thatch on top. It is small and it is sound.',
    'did.wood': 'You stack the wood by the wall, under the eaves, where it will stay dry. There is enough now to begin with.',
    'did.wood.first': 'You carry in the wood you have brought.',
    'did.woodSome': 'You stack the wood by the wall, under the eaves. It wants %s more.',
    'did.food': 'You hang %s under the eaves, too high for a fox.',
    'did.fire': 'You lay a fire in the hearth and light it. It draws, and in a while there is smoke going up from the roof.',
    noWood: 'You have no wood.',
    noFood: 'You have nothing to eat that would keep.',
    noSpark: 'You have nothing to light it with: a flint, a torch, or the Flame spell.',
    noFuel: 'There is nothing to burn in it. It wants an armful of wood first.',
    fuelHere: 'There is dead wood here, under the trees.',
    litYet: 'It is warm in there now. Before anybody could live in it, it still wants %s.',
    nobodyComing: 'There is nobody on the way here to wait for.',
    waited: 'You go in and sit by the fire, and get up now and then to look out at the door.',
    soon: 'That can be seen a long way off, and there are people looking for a roof. Somebody will come, in the next day or so.',
    soonWinter: 'That can be seen from the rise above Hollowmere, and %w has been watching for it. Expect somebody here by daylight, in the next day or so, if the weather allows.',
    soonFirst: 'That can be seen from the rise above Hollowmere, and %w has been watching for it. It is not far. If you wait a little, you will see %w come.',
    soonNight: 'That can be seen from the rise above Hollowmere, and %w has been watching for it. Expect %w at first light.',
    waitingFirst: 'The fire is lit and there is smoke at the roof. %w is on the way.',
    waitingNight: 'The fire is lit and there is smoke at the roof. %w will come at first light.',
    soonFoul: 'That could be seen from the rise above Hollowmere, if anything could. Nobody will set out in this. %w will come when it has blown over.',
    waitingWinter: 'The fire is lit and there is smoke at the roof. %w will come by daylight, in the next day or so.',
    waitingFoul: 'The fire is lit and there is smoke at the roof. Nobody will set out in this weather. %w will come when it has blown over.',
    waiting: 'The fire is lit and there is smoke at the roof. Somebody will come, in the next day or so.',
    shut: 'There is smoke at the roof. %s',
    shutKept: 'But nobody will bring a family past %n, %s of here, while there is somebody there who means them harm.',
    shutPass: 'But there is no way open between here and Hollowmere that people could bring a cart by.',
    shutNote: 'Nobody has been able to get through to %s yet.',
    taken: 'There are people on their way here, looking for that smoke. It is theirs.',
    // Somebody comes.
    arrives: '%s has come to live at %p. There is a road there now, and it is on your map.',
    home: '%s is home again at %p. They saw the smoke.',
    homeHere: '%s is coming up the road with a bundle, and home again. They have seen the smoke.',
    arrivesHere: 'Somebody is coming up the road with a pack: %s. They have seen the smoke.',
    arrivesFirst: 'Hild is coming up the road, with her crook and her bundle. She stops when she sees the roof, and looks at it for some time. Then she goes in, and comes out again without the bundle.',
    homeIn: 'The door opens, and it is %s, with a bundle, home again. They have seen the smoke.',
    arrivesIn: 'The door opens on somebody with a pack and snow to the knees: %s. They have seen the smoke.',
    arrivesFirstIn: 'The door opens, and Hild stands in it with her crook and her bundle. She looks up at the roof for some time. Then she puts the bundle down by the bed.',
    grewHere: 'Somebody else has come up the road to live here too.',
    sleptAlone: 'You bar the door, and sleep on the floor by the fire you lit. It is light when you wake, and you are whole.',
    slept: 'They make you up a bed by the fire, and ask for nothing. You sleep until it is light, and wake whole.',
    inside: 'You put your head in at the door. One room, a good fire, and somebody\'s blankets hung up to air. You leave them to it.',
    insideLit: 'Nobody answers. There is only the fire you lit, and four walls to keep it in. You sit by it until your fingers work.',
    insideMended: 'It is dry inside, and dark, and bare. The hearth is cold.',
    warmed: 'You go in, and they make room at the hearth and go on with what they were doing. You stay until your fingers work.',
    hung: 'You had left %f hanging under the eaves, for whoever came. It was found the first night.',
    leaveIt: 'It is there for whoever lives here. You leave it.',
    woodby: 'Wood, stacked and dry, for whoever comes.',
    putby: 'Wood, stacked and dry, and something to eat hung up over it.',
    // Giving.
    oneMeal: 'one meal',
    meals: '%n meals',
    'gave.silver': 'You count out %d silver, and a load of %g is to be sent up from the village.',
    'short.silver': 'It would take %d silver to have that sent up from the village, and you have not got it on you.',
    'enough.silver': 'They want for nothing here that silver would buy.',
    // A window.
    paneSet: 'You cut a square hole in the wall by the door, set the glass in it with moss and resin, and %w stands a lamp behind it. It will show from the next hill, whatever the weather is doing.',
    paneNowhere: 'It wants a house to go in, with somebody living there to put a light behind it.',
    paneDone: 'There is a window here already, and a lamp in it.',
    paneNone: 'You have no glass. Halla has some, at the inn.',
    paneLook: 'A little window of clear glass, with a lamp behind it.',
    'enough.wood': 'They have wood enough here. You keep yours.',
    'enough.food': 'They have food enough here. You keep yours.',
    // How they do.
    'of.wood': 'wood',
    'of.food': 'food',
    isShort: '%w is short of %s.',
    isWell: '%w wants for nothing.',
    isGrown: '%w wants for nothing, and more people have come.',
    'sent.wood': 'Wood comes from %s.',
    'sent.food': 'Food comes from %s.',
    // Roads.
    road: 'A trodden road goes %s.',
    waypost: 'A pole with two rags tied to it, set up in stones, so that the road can be found in snow.',
    followOne: 'You set off along the road.',
    carrier: '"%g," says Snorri, and shifts the pack. "From %a, for %b."',
    carrierNone: '"Nothing much on me today. Letters, if anybody could write." Snorri shifts the pack.',
    'load.wood': 'Wood',
    'load.food': 'Something to eat',
    // The places, as LOOK tells of them.
    'place.mended.hut': 'A lone hut, with its door shut and no smoke at its roof. Somebody has mended the thatch, and the somebody was you.',
    'place.lit.hut': 'A lone hut, with a sound roof and smoke going up from it. Nobody has come to live here yet.',
    'place.lived.hut': 'A hut with smoke at its roof, where %w lives. %t',
    'place.grown.hut': 'A steading with smoke at its roof, where %w lives, and not alone. %t',
    'place.mended.camp': 'Reavers camped here once. There is a hut on the place now, small and new, with no smoke at its roof.',
    'place.lit.camp': 'A small new hut stands where the reavers had their tents, with smoke going up from it. Nobody has come to live here yet.',
    'place.lived.camp': 'A small new hut stands where the reavers had their tents, with smoke at its roof. %w lives here. %t',
    'place.grown.camp': 'A steading stands where the reavers had their tents, with smoke at its roof. %w lives here, and not alone. %t',
    'place.mended.stone': 'A toll-house stands at the mouth of the gap, with a new roof on it of brushwood and turf, and no smoke.',
    'place.lit.stone': 'A toll-house stands at the mouth of the gap, with a new roof on it and smoke going up. Nobody has come to live here yet.',
    'place.lived.stone': 'A toll-house stands at the mouth of the gap, with a new roof on it and smoke going up. %w lives here. %t',
    'place.grown.stone': 'A toll-house stands at the mouth of the gap, with a new roof on it and smoke going up. %w lives here, and not alone. %t',
    'place.yours': 'Your hut stands here, with its woodpile against the wall.',
    'place.mended.home': 'Across the way from your hut there is another, small and new, with no smoke at its roof.',
    'place.lit.home': 'Across the way from your hut there is another, small and new, with smoke at its roof. Nobody has come to live in it yet.',
    'place.lived.home': 'Across the way from your hut is another, where %w lives, and keeps your fire in when you are away.',
    'place.grown.home': 'Across the way from your hut is another, where %w lives, and not alone. They keep your fire in when you are away.',
    // The house itself, looked at.
    'house.empty.stone': 'Four stone walls, sound as the day they were built, and no roof on them. With a roof, somebody could live there.',
    'house.mended': 'A low hut, with a sound roof and a shut door. There is no smoke. Nobody lives there yet.',
    'house.mended.stone': 'Four stone walls with a roof of brushwood and turf on them. There is no smoke. Nobody lives there yet.',
    'house.lit': 'A low hut, with smoke going up from the roof. Nobody lives there yet, but it looks as if somebody might.',
    'house.lit.stone': 'The toll-house, with a roof on and smoke going up. Nobody lives there yet, but it looks as if somebody might.',
    'house.lived': '%w\'s house: low and tight, with smoke at the roof and the snow trodden to the door.',
    'house.lived.stone': 'The toll-house, with %w living in it: smoke at the roof, and the snow trodden to the door. Nobody asks for a toll.',
    // The page of it.
    pageTitle: 'The country',
    pageNone: 'The winter is over, and there are empty houses all over the country. With a sound roof, some wood and food put by, and a fire lit in it, somebody would come and live in one.',
    pageCold: 'Nobody will go far out to live until the winter is over. But there are people sleeping on the floor of the inn, and there are empty places near enough in for them. With a sound roof, plenty of wood and something to eat put by, and a fire lit in it, one of them would come.',
    pageWinter: 'It is winter, and nobody lives out there who does not have to.',
  },
};

// ---------------------------------------------------------------------------------------------
// The people

const look = (skinned: Partial<CharSpec>): CharSpec => ({ skin: 'skin', hair: 'brown', hairStyle: 'short', tunic: 'grey', legs: 'leather', boots: 'fur', ...skinned });

/** What each trade says of its own work: a way of putting it for each of those who follow it. */
const WORK: Record<string, string[]> = {
  herder: [
    '"Ewes. Milk, and then cheese, and lambs when they feel like it. What we don\'t eat goes down the road."',
    '"I get up when they do. They get up early. The cheese is what I have to show for it."',
    '"It\'s sheep, for my sins. You count them out and you count them in, and in between there\'s cheese."',
  ],
  hunter: [
    '"Deer, mostly, and hare. The meat keeps, once it\'s smoked, and there\'s always somebody wants some."',
    '"I sit very still for a very long time. Then there\'s meat, or there isn\'t. What there is goes in the smoke."',
  ],
  fisher: [
    '"Char, out of the meres. I split them and the wind does the rest. They go down the road by the stringful."',
    '"A line, a hole, and nobody talking. You\'d be surprised what people will give for a dried fish in spring."',
  ],
  woodcutter: [
    '"I cut, and it goes down the road to whoever\'s cold."',
    '"Trees come down, logs go out. Somebody\'s always got a gap in a wall."',
    '"You\'re looking at it. If it\'s standing up, I\'ve not got to it yet."',
  ],
  burner: [
    '"You stack it, you turf it over, and then you sit up with it for three nights so that it doesn\'t catch. Odd takes all the charcoal I can make."',
    '"Charcoal. It\'s wood with the patience cooked into it. Three nights to a stack, and no sleep, and it all goes to Odd."',
  ],
  stonecutter: [
    '"Stone. For hearths, mostly. Everybody wants a hearth this year. There\'s iron in some of it, and that\'s worth more."',
    '"I hit it until it\'s square. If it goes red where I hit it there\'s iron in it, and that goes down to Odd by itself."',
  ],
  carter: ['"Whatever wants to be somewhere else. Runa\'s draughts, Brekka\'s furs. I take them through the gap and bring back what they\'re short of."'],
};
const said: Record<string, number> = {};
const workOf = (trade: string): string => WORK[trade][(said[trade] = (said[trade] ?? -1) + 1) % WORK[trade].length];

const HERE = on('settled');
/** What can be asked of somebody who lives out there: what they need, and what they know. */
const country = (who: string): NonNullable<CharDef['menu']> => [
  { label: 'How are you getting on?', say: `ask ${who} about settling`, if: [HERE] },
  { label: 'Give them wood', say: 'give wood', if: [on('give:wood')] },
  { label: 'Give them food', say: 'give food', if: [on('give:food')] },
  { label: 'Pay for what they lack ({cost:settle.share} silver)', say: 'give silver', if: [on('pay'), { gold: 'settle.share' }] },
  { label: 'What do you do here?', say: `ask ${who} about work`, if: [HERE] },
  { label: 'Have you seen anything about?', say: `ask ${who} about tracks`, if: [HERE] },
  { label: 'What will the weather do?', say: `ask ${who} about the weather`, if: [HERE] },
  { label: 'Who lives near?', say: `ask ${who} about neighbours`, if: [HERE] },
  { label: 'Where does the road go?', say: `ask ${who} about the road`, if: [HERE] },
];
/** And of somebody who is still waiting for a roof. */
const waiting = (who: string): NonNullable<CharDef['menu']> => [
  { label: 'Which house would you want?', say: `ask ${who} about the house`, if: [on(`waits:${who}`)] },
  { label: 'Why not wait for the thaw?', say: `ask ${who} about winter`, if: [on(`waits:${who}`), on('winter')] },
];

const run = (arg: string): Topic => [{ say: '', do: [{ run: 'settle', arg }] }];
/** Met for the first time out there, each has something of their own to say; after that, whatever is on their mind. */
const greet = (id: string, first: string): Topic => [{ if: [HERE, { not: { flag: `met.${id}` } }], say: first, do: [{ set: `met.${id}` }] }, { say: '', do: [{ run: 'settle', arg: 'talk' }] }];

const BUY: Record<string, { label: string; say: string }> = {
  ewecheese: { label: 'Buy a cheese', say: 'buy cheese' },
  smokedmeat: { label: 'Buy smoked meat', say: 'buy smoked meat' },
  char: { label: 'Buy a char', say: 'buy char' },
  firewood: { label: 'Buy an armful of wood', say: 'buy firewood' },
  torch: { label: 'Buy a torch', say: 'buy torch' },
  ore: { label: 'Buy iron-stone', say: 'buy iron-stone' },
  potion: { label: 'Buy a red draught', say: 'buy draught' },
};
const buying = (s: Sale, silver = s.silver): NonNullable<CharDef['menu']>[number] => ({ ...BUY[s.item], label: `${BUY[s.item].label} (${silver} silver)` });

function settler(id: string, name: string, nouns: string[], trade: string, spec: CharSpec, lookAt: string, talk: string): CharDef {
  return {
    id, name: `${name} the ${trades[trade].name}`, nouns: [id, ...nouns], spec, look: lookAt, talk: [{ if: [HERE, on('kind:home'), { not: { flag: `met.${id}` } }], say: '', do: [{ set: `met.${id}` }, { run: 'settle', arg: 'talk' }] }, ...(greet(id, talk) as Exclude<Topic, string>)],
    ...(workSounds[trade] ? { hears: workSounds[trade] } : {}),
    // Anything else they are asked about is answered from how things stand (settletalk.ts).
    topics: { work: workOf(trade), name: `"${name}."` },
    menu: [...(trades[trade].sells ?? []).map((s) => ({ ...buying(s), if: [HERE] })), ...waiting(id), ...country(id), { label: 'Ask for a bed for the night', say: 'sleep', if: [HERE, { night: true }] }],
    full: '"You\'ve no room for it."',
  };
}

const kin = (id: string, name: string, nouns: string[], spec: CharSpec, lookAt: string, talk: string): CharDef => ({
  id, name, nouns, spec, look: lookAt, talk: greet(id, talk),
  menu: [{ label: 'Who lives near?', say: `ask ${nouns[0]} about neighbours` }, { label: 'Have you seen anything about?', say: `ask ${nouns[0]} about tracks` }],
});

export const settlers: Record<string, CharDef> = Object.fromEntries(
  [
    settler('hild', 'Hild', ['woman'], 'herder', look({ hair: 'red', hairStyle: 'long', dress: true, tunic: 'green', legs: 'green', apron: 'cream' }), 'A broad woman with straw on her sleeves and a crook she mostly leans on.', '"You mended this roof, and it holds. Come in under it."'),
    settler('bersi', 'Bersi', ['man'], 'woodcutter', look({ hair: 'blond', beard: true, tunic: 'red' }), 'A big slow man with sawdust in his beard.', '"Good wood, this," says Bersi. "Nobody\'s touched it in years."'),
    settler('signy', 'Signy', ['woman'], 'hunter', look({ hair: 'brown', hairStyle: 'long', tunic: 'leather', mantle: 'fur' }), 'A lean woman in deerskin, who hears you some time before she looks round.', '"I heard you from the trees," says Signy. "You walk like a cow."'),
    settler('sten', 'Sten', ['man'], 'burner', look({ hair: 'grey', beard: true, tunic: 'ink' }), 'A man black to the elbows, with very white eyes.', '"Don\'t stand on the mound," says Sten. "People do."'),
    settler('dagny', 'Dagny', ['woman'], 'burner', look({ holds: 'rake', hair: 'ink', hairStyle: 'hood', tunic: 'grey' }), 'A small woman with a rake, smudged from the hood down.', '"Sit upwind," says Dagny. "You\'ll thank me."'),
    settler('frode', 'Frode', ['man'], 'herder', look({ hair: 'blond', tunic: 'blue', cloak: 'grey' }), 'A young man in a long grey cloak, counting under his breath.', '"Eleven," says Frode. "No. You\'ve made me lose it."'),
    settler('thora', 'Thora', ['woman'], 'fisher', look({ holds: 'knife', hair: 'grey', hairStyle: 'long', tunic: 'blue', dress: true, legs: 'blue' }), 'An old woman with a gutting knife and quick red hands.', '"Mind the scales," says Thora. "They get everywhere, and then they stay."'),
    settler('torunn', 'Torunn', ['woman'], 'woodcutter', look({ holds: 'axe', hair: 'blond', hairStyle: 'long', tunic: 'red', legs: 'leather' }), 'A tall woman with an axe over her shoulder and bark in her hair.', '"You\'re not standing where I\'m about to drop one," says Torunn, "are you? No. Good."'),
    settler('steinar', 'Steinar', ['man'], 'stonecutter', look({ hairStyle: 'bald', beard: true, tunic: 'cream' }), 'A bald man, grey all over with dust.', '"Speak up," says Steinar. "It\'s the hammering."'),
    settler('leif', 'Leif', ['man'], 'fisher', look({ hair: 'red', tunic: 'green', collar: 'fur' }), 'A thin red-haired man mending a line with his teeth.', '"They bite in the morning," says Leif, round the line, "and I don\'t like mornings."'),
    settler('gudrun', 'Gudrun', ['woman'], 'stonecutter', look({ hair: 'grey', hairStyle: 'short', tunic: 'leather', apron: 'leather' }), 'A square grey woman with a mallet through her belt.', '"It\'s good stone," says Gudrun. "It splits where you tell it."'),
    settler('egil', 'Egil', ['man'], 'hunter', look({ slung: true, hair: 'ink', beard: true, tunic: 'green', mantle: 'fur' }), 'A dark man with a bow on his back and burrs in his cloak.', '"There were deer here this morning," says Egil. "There aren\'t now."'),
    settler('knut', 'Knut', ['man'], 'woodcutter', look({ hair: 'brown', beard: true, tunic: 'blue' }), 'A short man, nearly as wide as his own woodpile.', '"Take a seat," says Knut. "They\'re all logs."'),
    settler('ingrid', 'Ingrid', ['woman'], 'herder', look({ holds: 'lamb', hair: 'blond', hairStyle: 'long', dress: true, tunic: 'purple', legs: 'purple', collar: 'fur' }), 'A young woman with a lamb inside her coat, looking out at the top.', '"She thinks I\'m her mother," says Ingrid. "I\'ve stopped arguing."'),
    settler('yrsa', 'Yrsa', ['woman'], 'carter', look({ hair: 'red', hairStyle: 'hood', tunic: 'red', cloak: 'leather' }), 'A weathered woman with a strap-mark across each shoulder.', '"No toll," says Yrsa, before you can ask. "Everybody asks."'),
    {
      id: 'una', name: 'Una', nouns: ['una', 'woman'], spec: look({ hair: 'grey', hairStyle: 'long', dress: true, tunic: 'blue', legs: 'blue', apron: 'cream' }),
      look: 'A grey-haired woman with her sleeves rolled, splitting kindling as if it had been rude to her.',
      talk: greet('una', '"Your fire\'s in," says Una. "I look at it when I look at mine."'),
      topics: { hearth: '"I put a stick on when I pass. It\'s no trouble."', woodpile: '"I split some for you when I split some for me. It\'s by your hearth."', work: '"I keep two fires in and an eye on the road."', name: '"Una."' },
      menu: [{ label: 'How are you getting on?', say: 'ask una about settling' }, { label: 'Your fire', say: 'ask una about fire' }, { label: 'Who lives near?', say: 'ask una about neighbours' }, { label: 'Where does the road go?', say: 'ask una about the road' }],
    } as CharDef,
    kin('settlerlad', 'A lad', ['boy'], look({ hair: 'blond', tunic: 'green' }), 'A lad of fifteen or so, given the heavy end of everything.', '"I came up the road the other day," says the lad. "It\'s a good road."'),
    kin('settlerlass', 'A young woman', ['woman'], look({ holds: 'buckets', hair: 'ink', hairStyle: 'long', tunic: 'red', dress: true, legs: 'red' }), 'A young woman with a bucket in each hand.', '"We heard there was a roof," says the young woman, "so we came."'),
    kin('settlerold', 'An old man', ['man'], look({ hair: 'grey', beard: true, tunic: 'grey', hunch: true }), 'An old man on an upturned bucket, watching other people work.', '"I\'m resting," says the old man. "I walked here."'),
    {
      id: 'liv', name: 'Liv', nouns: ['liv', 'woman'], spec: look({ hair: 'ink', hairStyle: 'long', dress: true, tunic: 'green', legs: 'green', collar: 'cream' }),
      look: 'A young woman behind the stall, with a tally-stick on a string round her neck.',
      talk: [
        { if: [{ flag: 'thaw.home' }, { not: { flag: 'liv.thaw' } }], do: [{ set: 'liv.thaw' }], say: '"It\'s mostly mud, now, the road," says Liv. "I\'m not complaining. Mud\'s only snow that\'s given up."' },
        { say: '"It all comes down the road," says Liv. "I only stand behind it."' },
      ],
      topics: {
        settling: [{ if: [on('n:4')], say: '"There\'s more every week. I\'ve run out of board."' }, { say: '"Somebody comes back to a house out there, and then there\'s something new on my stall."' }],
        work: '"I sell what they send. They get most of it. I get the draught round my ankles."', name: '"Liv."',
        path: '"North, south, all ways. You can see on your map where they go."',
      },
      shrug: '"If it\'s not on the board, I haven\'t got it," says Liv.',
      menu: [],
      full: '"You\'ve no room for it," says Liv.',
    } as CharDef,
    {
      id: 'snorri', name: 'Snorri', nouns: ['snorri', 'man'], spec: look({ hair: 'brown', beard: true, tunic: 'cream', cloak: 'leather', hunch: true }),
      look: 'A man under a pack nearly as big as he is, going along at the pace of somebody who does this every day.',
      talk: run('carrier'),
      topics: { settling: run('carrier'), work: run('carrier'), pack: run('carrier'), path: '"It goes where people live," says Snorri. "That\'s how you get a road."', name: '"Snorri."' },
      shrug: '"I only carry it," says Snorri.',
      menu: [{ label: 'What are you carrying?', say: 'ask snorri about the pack' }, { label: 'The road', say: 'ask snorri about the road' }],
    } as CharDef,
  ].map((ch) => [ch.id, ch]),
);

// ---------------------------------------------------------------------------------------------
// The stall in Hollowmere

/** Everybody whose trade sends something to the stall. */
const TRADES = ['fisher', 'herder', 'hunter', 'stonecutter', 'woodcutter', 'burner', 'carter'];
export const STALL: Cond = { any: TRADES.map((t) => on(`trade:${t}`)) };

/** What the stall asks: a silver less than going out for it is worth, for wood and the rest alike. */
const STALLED: Record<string, { silver: number; say: string }> = {
  fisher: { silver: 2, say: 'Two silver buys a char off the board.' },
  herder: { silver: 3, say: 'Three silver buys a round of white cheese.' },
  hunter: { silver: 2, say: 'Two silver buys a strip of smoked meat, off the hook under the awning.' },
  stonecutter: { silver: 2, say: 'Two silver buys a lump of iron-stone.' },
  woodcutter: { silver: 1, say: 'One silver buys an armful of split pine.' },
  burner: { silver: 2, say: 'Two silver buys a torch, black with good pitch.' },
  carter: { silver: 5, say: 'Five silver buys a red draught of Runa\'s.' },
};
settlers.liv.menu = [
  ...TRADES.map((t) => ({ ...buying(trades[t].sells![0], STALLED[t].silver), if: [on(`trade:${t}`)] })),
  { label: 'How is trade?', say: 'ask liv about settling' },
];

const AT_STALL: Record<string, [number, number, number]> = {
  fisher: [24, 151, 165], herder: [38, 151, 165], stonecutter: [55, 151, 165], hunter: [40, 130, 165], burner: [24, 166, 166], carter: [40, 166, 166], woodcutter: [58, 166, 166],
};
export const stallScene = [
  { if: [STALL], props: [{ t: 'stall', x: 42, y: 164 }] },
  ...TRADES.map((t) => ({ if: [on(`trade:${t}`)], props: [{ t: 'goods', v: t, x: AT_STALL[t][0], y: AT_STALL[t][1], z: AT_STALL[t][2] }] })),
];
const HAS: Record<string, string> = { fisher: 'dried fish', herder: 'white cheeses', hunter: 'smoked meat', stonecutter: 'iron-stone', woodcutter: 'firewood', burner: 'sacks of charcoal and a bundle of torches', carter: 'a keg of Runa\'s draughts' };
export const stallThing = {
  id: 'stall', nouns: ['stall'], x: 42, y: 166, reach: 400, if: [STALL], look: 'A stall, with a striped awning, for what comes down the roads.',
  lookParts: TRADES.map((t) => ({ if: [on(`trade:${t}`)], look: `There ${/^(a |smoked|iron|fire)/.test(HAS[t]) ? 'is' : 'are'} ${HAS[t]}.` })),
};
export const stallRules: Rule[] = TRADES.flatMap((t): Rule[] => {
  const s = trades[t].sells![0];
  const { silver, say } = STALLED[t];
  // "Buy", with nothing said, is asked of whoever sells one thing; the stall sells several.
  const lines = s.on.filter((l) => l !== 'buy' && l !== 'buy food');
  return [
    { on: lines, if: [on(`trade:${t}`), { near: 'liv' }, { gold: silver }], do: [{ gold: -silver }, { give: s.item }, { sound: 'take' }, { say }] },
    { on: lines, if: [on(`trade:${t}`), { near: 'liv' }], do: [{ say: `"That's ${['', 'one', 'two', 'three', 'four', 'five'][silver]} silver," says Liv, and waits.` }] },
  ];
});

// ---------------------------------------------------------------------------------------------
// What the country's coming back is to those who were here all along

const mark = { run: 'settle', arg: 'mark' } as const;
export const settleTopics: Record<string, CharDef['topics']> = {
  marta: {
    settling: [
      { if: [on('n:6')], say: '"I used to count eleven roofs, and stop." Marta looks north, through the wall. "I am told I shall have to learn some more numbers."' },
      { if: [on('n:3')], say: '"There were people at the door this morning whom I had never seen before," says Marta. "They wanted to know where to buy a goat. I was extremely pleased, and I hope I did not show it."' },
      { if: [on('n:2')], say: '"There are two lights out there, at night, where there was one." Marta folds her hands. "I go to the door to look. I tell Tova I am seeing to the latch."', do: [mark] },
      { if: [on('n:1')], say: '"There is a light out there that is not one of ours. I looked at it for some time." Marta folds her hands. "There are more houses than that one."', do: [mark] },
      { if: [on('winter')], say: '"Halla has three people on her floor who came in out of the country when the fires went." Marta looks at the fire. "They have nothing to go back to. There are houses standing empty that are nearer in than theirs were, and it is only ever the roof that has gone. Mend one, put by some wood and something to eat, and leave a fire lit. They will see it."', do: [mark] },
      { say: '"There were steadings all over that country when I was a girl. The houses are still there. It is the people who are not." Marta looks at the fire. "Mend a roof, put by some wood and something to eat, and leave a fire lit. Somebody will see it. Somebody always did."', do: [mark] },
    ],
  },
  halla: {
    settling: [
      { if: [on('n:6')], say: '"I had to turn a man away last night. No bed! In my inn!" Halla is not even slightly sorry about it.' },
      { if: [on('n:3')], say: '"I\'ve faces in here I don\'t know the names of. I\'d forgotten what that was like. I have to be polite."' },
      { if: [on('n:1')], say: '"I hear there\'s smoke out there again, and a road to it. They\'ll want ale." Halla is already counting horns. "Find them some neighbours."', do: [mark] },
      { if: [on('winter')], say: '"There\'s three on my floor who\'d take any roof they were given, and I\'d like my floor back." Halla points at them, one at a time, as if they were for sale. "Mend a hole, put by some wood and a bit of meat, and light a fire so as they can find it. Ask them. They\'ve each got a place in mind."', do: [mark] },
      { say: '"There\'s folk coming up from the south with everything they own on their backs, looking for a roof. And there\'s roofs, out there, with nobody under them." Halla shrugs. "They only want a hole mended, and a bit put by, and a fire lit so as they can find the place."', do: [mark] },
    ],
    smokedmeat: '"Smoked mutton. It keeps for ever, and it tastes like it. It\'s {price:halla.smokedmeat} silver."',
  },
  odd: {
    settling: [
      { if: [on('trade:burner')], say: '"Charcoal. Proper charcoal, by the sack." Odd very nearly smiles. "I\'ve taken ten silver off the tempering. Don\'t tell people I\'m soft."' },
      { if: [on('n:1')], say: '"Hinges. Everybody who moves into a house wants hinges." He does not sound sorry. "What I want is charcoal. I\'d work cheaper if somebody was burning it out there."' },
      { say: '"Empty houses are bad for trade," says Odd. "Nobody ever bought a hinge for one."' },
    ],
  },
  brekka: {
    settling: [
      { if: [on('trade:carter')], say: '"There\'s a woman with a cart at the toll-house, and she takes my furs down by the bale. So it\'s {price:brekka.pelt} for a wolf, now." Brekka sniffs. "I\'d got used to the quiet."' },
      { if: [on('n:3')], say: '"Smoke to the south. Smoke, everywhere you look. I\'ll have to start wearing a clean shirt."' },
      { say: '"If anybody kept a cart at the toll-house, down at the south gap, I could sell my furs instead of sitting on them. There\'s only the roof wants doing."' },
    ],
  },
  ivar: {
    settling: [
      { if: [on('n:3')], say: '"I counted three smokes from the rise, and none of them mine," says Ivar. "I counted again, because I liked it."' },
      { say: '"I\'ve walked past every empty house in this country, and looked in," says Ivar. "They\'re not as bad as all that. It\'s only ever the roof."' },
    ],
  },
  gorm: {
    settling: [
      { if: [{ any: [on('trade:herder')] }], say: '"There\'s somebody keeping ewes out there. Making cheese." Gorm thinks about it. "Is it good? No. Don\'t tell me."' },
      { if: [on('winter')], say: '"There\'s empty houses out past me. I look at them, some evenings, and count my own chimney." Gorm rubs his neck. "It\'s only the one. I still count it."' },
      { say: '"Folk keep stopping to ask if I know of a house. I say there\'s dozens. I say, bring a hammer."' },
    ],
  },
  sigga: {
    settling: [
      { if: [on('n:3')], say: '"Twenty loaves, this morning. Twenty! I\'ve had to borrow a board."' },
      { say: '"There\'s houses out there with good ovens in them, going cold," says Sigga. "It\'s a waste of an oven."' },
    ],
  },
  runa: {
    settling: [
      { if: [on('trade:carter')], say: '"She takes a dozen at a time, that carter, and brings the bottles back. Washed." Runa says it as if she had seen a dog count.' },
      { say: '"People make me nervous," says Runa. "But they do get ill, and that\'s a living."' },
    ],
  },
};
const LIVED: Cond = { flag: 'hearth.lit' };
/** Whose menu asks about it, and in what words. */
export const settleMenus: Record<string, NonNullable<CharDef['menu']>> = Object.fromEntries(
  Object.keys(settleTopics).map((who) => [who, [{ label: who === 'marta' || who === 'halla' ? 'The empty houses out there' : 'The people coming back', say: `ask ${who === 'marta' ? 'elder' : who} about the empty houses`, if: [LIVED, ...(who === 'marta' || who === 'halla' ? [] : [on('n:1')])] }]]),
);
settleMenus.halla.unshift({ label: 'Buy smoked meat ({cost:halla.smokedmeat} silver)', say: 'buy smoked meat', if: [LIVED] });

export const settleRules: Rule[] = [
  { on: ['buy smokedmeat'], if: [LIVED, { near: 'halla' }, { gold: 'halla.smokedmeat' }], do: [{ gold: '-halla.smokedmeat' }, { give: 'smokedmeat' }, { sound: 'take' }, { say: 'Halla unhooks a strip of smoked mutton from over the hearth. "{Price:halla.smokedmeat} silver. It\'ll outlast the pair of us."' }] },
  { on: ['buy smokedmeat'], if: [LIVED, { near: 'halla' }], do: [{ say: '"{Price:halla.smokedmeat} silver," says Halla, "or you can stand there and smell it."' }] },
  // Better stew, once somebody out there sends something to put in it.
  {
    on: ['buy food', 'eat food'], if: [{ near: 'halla' }, { any: [on('trade:fisher'), on('trade:herder')] }, { gold: 1 }],
    do: [{ gold: -1 }, { heal: 16 }, { say: 'One silver buys a bowl of stew, and there is something in it: you could stand a spoon up. "It all comes down the road now," says Halla. "I hardly have to lie about it."' }],
  },
  { on: ['sell pelt', 'give pelt', 'give pelt brekka'], if: [{ near: 'brekka' }, on('trade:carter'), { has: 'pelt' }], do: [{ lose: 'pelt' }, { gold: '+brekka.pelt' }, { sound: 'take' }, { say: '"{Price:brekka.pelt} silver," says Brekka. "It goes down on the cart now, with the rest."' }] },
];

/** The buttons for it, out in the country. */
export const settleOffers: { label: string; say: string; if?: Cond[]; fore?: true }[] = [
  { label: 'Set the glass in the wall', say: 'put the glass in the wall', if: [on('pane'), { has: 'pane' }] },
  { label: 'Mend the roof (1 wood)', say: 'mend the roof', if: [on('kind:hut'), on('do:roof')] },
  { label: 'Build a hut here (wood, nails)', say: 'build a hut', if: [on('kind:camp'), on('do:roof')] },
  { label: 'Put a roof on (wood, nails)', say: 'put a roof on', if: [on('kind:stone'), on('do:roof')] },
  { label: 'Build a second hut (wood, nails)', say: 'build a second hut', if: [on('kind:home'), on('do:roof')] },
  { label: 'Break some wood', say: 'break a branch', if: [on('short')] },
  { label: 'Stack wood by the wall', say: 'stack wood', if: [on('do:wood')] },
  { label: 'Hang food under the eaves', say: 'hang food', if: [on('do:food')] },
  { label: 'Light the fire in the hut', say: 'light the fire in the hut', if: [on('do:fire')] },
  { label: 'Go in and get warm', say: 'enter', if: [{ any: [on('lit'), on('settled')] }, { not: on('kind:home') }, { any: [{ cold: 1 }, { hurt: true }] }, { calm: true }] },
  { label: 'Wait for somebody to come', say: 'wait for somebody to come', if: [on('due')] },
  { label: 'Sleep in the hut', say: 'sleep', if: [on('lit'), { not: on('settled') }, { night: true }, { not: on('kind:home') }] },
  { label: 'What does this place need?', say: 'what does this place need', if: [on('want')] },
  // Under a roof: the player's own, done up as they like; and one that could be theirs.
  { label: 'Do up the house', say: 'do up the house', fore: true, if: [{ at: ['home_*'] }, { house: 'mine' }, { calm: true }] },
  { label: 'Claim this house', say: 'claim the house', fore: true, if: [{ at: ['home_*'] }, { not: { house: 'mine' } }, { not: { house: 'theirs' } }, { not: on('lit') }, { calm: true }] },
];

export const settleItems: Record<string, ItemDef> = {
  nails: { id: 'nails', weight: 1, name: 'bag of nails', plural: 'bags of nails', nouns: ['nails'], kind: 'misc', icon: 'sack', look: 'Square iron nails, a finger long, in a leather bag: enough for one roof.', use: [{ cmd: 'build a hut' }] },
  pickaxe: { id: 'pickaxe', weight: 5, name: 'pick', nouns: ['pickaxe'], kind: 'misc', icon: 'pickaxe', look: 'An iron pick with an ash haft, one end of the head a point and the other a blade. It gets stone out of ground that would sooner keep it.', use: [{ cmd: 'dig stone' }] },
  pane: { id: 'pane', weight: 2, name: 'pane of glass', plural: 'panes of glass', nouns: ['pane'], kind: 'misc', icon: 'pane', look: 'A pane of greenish glass, wrapped in straw. In the wall of a house where people live, with a lamp behind it, it would show through fog and storm.', use: [{ run: 'settle', arg: 'pane' }] },
  cloth: { id: 'cloth', weight: 1, name: 'length of cloth', plural: 'lengths of cloth', nouns: ['cloth'], kind: 'misc', icon: 'cloth', look: 'Undyed wool, close woven, with madder, woad and weld folded into it: enough for red, for blue, or, with two of them, green. It would make a curtain or a rug, or two of them would go round the walls of a house.', use: [{ run: 'house', arg: 'menu' }] },
  ewecheese: {
    id: 'ewecheese', weight: 1, name: 'round of white cheese', plural: 'rounds of white cheese', nouns: ['cheese'], kind: 'food', consumed: true, icon: 'cheese',
    look: 'A small white cheese, wrapped in a leaf.', use: [{ heal: 12 }, { say: 'It is soft and salt and tastes of grass, which you had forgotten about.' }],
  },
};

/** What goes into a house and is not to be had out there: nails, a pick and a hatchet from Odd, and glass from Halla. */
export const settleShop: Rule[] = [
  { on: ['buy nails', 'buy nails odd'], if: [{ near: 'odd', d: 400 }, { not: { flag: 'hearth.lit' } }], do: [{ say: '"With what fire?" says Odd.' }] },
  { on: ['buy nails', 'buy nails odd'], if: [{ near: 'odd', d: 400 }, { gold: 'odd.nails' }], do: [{ gold: '-odd.nails' }, { give: 'nails' }, { sound: 'take' }, { say: 'Odd counts nails into a bag, loses count, and puts in a handful more. "{Price:odd.nails} silver. That\'s a roof\'s worth."' }] },
  { on: ['buy nails', 'buy nails odd'], if: [{ near: 'odd', d: 400 }], do: [{ say: '"{Price:odd.nails} silver the bag," says Odd.' }] },
  ...[['pickaxe', 'pick', 'Odd takes a pick down from behind the door and knocks the head tight on the step.', 'Lift with your legs.'], ['hatchet', 'hatchet', 'Odd has a hatchet on the bench, and puts an edge on it while you wait.', 'Mind your shins.']].flatMap(([item, name, say, after]): Rule[] => [
    { on: [`buy ${item}`, `buy ${item} odd`], if: [{ near: 'odd', d: 400 }, { has: item }], do: [{ say: `"You've one there," says Odd. "It'll see you out."` }] },
    { on: [`buy ${item}`, `buy ${item} odd`], if: [{ near: 'odd', d: 400 }, { flag: 'hearth.lit' }, { gold: 'odd.tool' }], do: [{ gold: '-odd.tool' }, { give: item }, { sound: 'take' }, { say: `${say} "{Price:odd.tool} silver. ${after}"` }] },
    { on: [`buy ${item}`, `buy ${item} odd`], if: [{ near: 'odd', d: 400 }, { flag: 'hearth.lit' }], do: [{ say: `"{Price:odd.tool} silver, for the ${name}," says Odd.` }] },
  ]),
  { on: ['buy pane', 'buy pane halla'], if: [{ near: 'halla', d: 400 }, { gold: 'halla.pane' }], do: [{ gold: '-halla.pane' }, { give: 'pane' }, { sound: 'take' }, { say: 'Halla brings a pane of glass up from the cellar, wrapped in straw. "{Price:halla.pane} silver. Put a lamp behind it and you\'ll see it through anything. Don\'t sit on it."' }] },
  { on: ['buy cloth', 'buy cloth halla'], if: [{ near: 'halla', d: 400 }, { gold: 'halla.cloth' }], do: [{ gold: '-halla.cloth' }, { give: 'cloth' }, { sound: 'take' }, { say: 'Halla measures a length of wool against her arm, and folds a twist of madder, one of woad and one of weld into it. "{Price:halla.cloth} silver. Dye it in a pot you don\'t eat out of."' }] },
  { on: ['buy cloth', 'buy cloth halla'], if: [{ near: 'halla', d: 400 }], do: [{ say: '"{Price:halla.cloth} silver the length," says Halla.' }] },
  { on: ['buy pane', 'buy pane halla'], if: [{ near: 'halla', d: 400 }], do: [{ say: '"{Price:halla.pane} silver," says Halla. "It\'s glass, not ice."' }] },
];

export const settleNouns: Record<string, string[]> = {
  nails: ['bag of nails', 'nail', 'iron nails'],
  pickaxe: ['pick', 'iron pick', 'pick axe', 'mattock'],
  pane: ['glass', 'pane of glass', 'panes', 'panes of glass', 'window glass', 'window pane', 'lit window'],
  cloth: ['woollen cloth', 'length of cloth', 'lengths of cloth', 'length of wool', 'woollen', 'hangings'],
  settling: ['steadings', 'settlers', 'settler', 'settlement', 'settlements', 'empty house', 'empty houses', 'empty hut', 'empty huts', 'people coming back', 'people on the floor', 'people on your floor', 'your floor', 'living here', 'getting on', 'life here'],
  bedroom: ['bed room', 'bedchamber', 'back room'],
  workshop: ['work shop', 'workroom', 'lean to', 'lean-to', 'workbench'],
  newhut: ['second hut', 'other hut', 'new hut', 'second house', 'new house'],
  neighbours: ['neighbour', 'neighbors', 'neighbor', 'lives near', 'live near', 'living near', 'lives nearby', 'anybody near', 'anyone near', 'nearby'],
  stall: ['market', 'market stall', 'awning'],
  charcoal: ['clamp', 'charcoal mound', 'sacks of charcoal'],
  ...Object.fromEntries(Object.keys(settlers).filter((id) => !id.startsWith('settler')).map((id) => [id, []])),
  snorri: ['carrier'],
  yrsa: ['carter'],
};
