// What the country gives, and what can be made of it (see MakeDef and engine/make.ts). Skins from
// whatever is snared and hunted, feathers, iron-stone thrown aside in the old mines, rime-ice that
// grows only on a clear night, amber a wind has just thrown up on the shore of a mere. Each made
// thing does something of its own, in the cold, in a fight or at home, and none of it is needed by
// any story. There are no more of these than a player can keep in their head.

import { jobRecipes } from './jobgear';
import type { CharDef, Cond, ItemDef, MakeDef, Rule } from '../../engine/types';

const FORGE: Cond = { flag: 'hearth.lit' };

export const make: MakeDef = {
  // An hour.
  time: 400,
  recipes: [
    {
      id: 'mittens', label: 'Fur mittens', names: ['fur mittens', 'mittens', 'mitten', 'mitts', 'gloves', 'hareskin mittens'], of: { hareskin: 2 },
      why: 'They are warm, and cold hands in them strike as hard as warm ones.',
      done: 'You cut the skins round your own hands, fur in, and sew them with a thread pulled out of your cloak. They are not a pair to anybody but you.',
    },
    {
      id: 'furhood', label: 'A fox-fur hood', names: ['fox fur hood', 'fur hood', 'hood', 'hat', 'fur hat', 'cap', 'fur cap'], of: { foxpelt: 1 },
      why: 'It is warm, and it keeps half the wind out.',
      done: 'You fold the pelt over, sew it up the back, and leave the brush on to tie round your throat.',
    },
    {
      id: 'hideboots', label: 'Hide boots', names: ['hide boots', 'boots', 'shoes', 'fur boots', 'deerhide boots'], of: { deerhide: 1, hareskin: 1 },
      why: 'They are warm, and the cold cannot slow your legs in them.',
      done: 'You cut the hide double for the soles and single for the rest, and line them with the hare. They take a while to stop squeaking.',
    },
    {
      id: 'snowshoes', label: 'Snowshoes', names: ['snowshoes', 'snow shoes', 'snowshoe', 'rackets', 'snow rackets'], of: { deerhide: 1, firewood: 1 },
      why: 'You go faster over open country, and no storm costs you a step.',
      done: 'You bend two green sticks round over the fire, tie the ends, and lace the frames across with thongs cut from the hide.',
    },
    {
      id: 'snare', n: 2, label: 'Two snares', names: ['snares', 'snare', 'trap', 'traps', 'hare snare', 'hare snares'], of: { deerhide: 1 },
      why: 'Set one on the run of a hare and leave it through a night.',
      done: 'You cut the hide into one long thong, round and round, and make two snares of it, and whittle a peg for each.',
    },
    {
      id: 'torch', label: 'A torch', names: ['torch', 'torches', 'pitch torch', 'brand'], of: { firewood: 1, resin: 1 },
      why: 'It lights the dark under the ground, and starts a fire.',
      done: 'You split the end of a good stick, pack it with resin, and bind it round. That will burn.',
    },
    {
      id: 'firearrows', n: 6, label: 'Six fire arrows', names: ['fire arrows', 'fire arrow', 'burning arrows', 'flaming arrows', 'pitch arrows', 'arrows', 'arrow'], of: { feather: 1, resin: 1 },
      why: 'They strike a little harder, and a beast that one hits runs from it. Each is spent when it is shot.',
      done: 'You whittle six shafts, fletch them, and wrap each behind the head with moss and resin. They want only a spark.',
    },
    {
      id: 'amberbead', label: 'An amber bead', names: ['amber bead', 'bead', 'amber charm', 'amulet', 'necklace', 'pendant', 'charm'], of: { amber: 1, hareskin: 1 },
      why: 'Worn, it lets you say a word of power again a quarter sooner.',
      done: 'You bore the amber through with a hot nail and hang it on a thong cut from the skin. It is warm before you have it round your neck.',
    },
    {
      id: 'wolfcloak', label: 'A wolfskin cloak', names: ['wolfskin cloak', 'wolf cloak', 'cloak', 'wolf skin cloak', 'coat', 'wolfskin coat', 'fur cloak'], of: { pelt: 3, deerhide: 1 },
      by: { who: 'brekka', silver: 6, short: '"Six silver for the sewing," says Brekka. "The skins I can see you\'ve got."' },
      why: 'It is the warmest thing to wrap round you, and wolves do not know you from one of their own until you are close.',
      done: 'Brekka lays the three pelts edge to edge on the hide, moves one a finger\'s breadth, and sews. "There," she says, and puts it round you. "Now you smell like one of them."',
    },
    {
      id: 'ironarrows', n: 12, label: 'Twelve iron arrows', names: ['iron arrows', 'iron headed arrows', 'arrows', 'arrow', 'arrowheads', 'iron arrow'], of: { ore: 1, feather: 1 },
      by: { who: 'odd', silver: 4, if: [FORGE], not: '"With what fire?" says Odd.', short: '"Four silver," says Odd. "The stone\'s yours. The charcoal\'s mine."' },
      why: 'They strike half as hard again. Each is spent when it is shot.',
      done: 'Odd breaks the stone, feeds it to the forge, and draws a dozen heads out of what runs down. "Small work," he says. "I don\'t mind small work." The fletching he leaves to you.',
    },
    {
      id: 'nails', label: 'A bag of nails', names: ['nails', 'bag of nails', 'iron nails'], of: { ore: 1 },
      by: { who: 'odd', silver: 1, if: [FORGE], not: '"With what fire?" says Odd.', short: '"A silver for the charcoal," says Odd.' },
      why: 'A hut wants a bag of them to build.',
      or: 'Or Odd has them ready made, at {price:odd.nails} silver the bag.',
      done: 'Odd breaks the stone, runs it, and draws it out into rod, and cuts and heads the nails off the end of it one after another while he talks about something else.',
    },
    {
      id: 'rimeedge', edge: true, label: 'A rime edge', names: ['rime edge', 'rimed edge', 'frost edge', 'cold edge', 'rime blade', 'rimed blade', 'frost blade'], of: { rimeice: 2, ore: 1 },
      by: { who: 'odd', silver: 20, if: [FORGE], not: '"With what fire?" says Odd.', short: '"Twenty silver," says Odd. "I\'ve one quench to get it right."' },
      why: 'Whatever your blade cuts is slowed, as Frost would slow it. It is for good, on whatever blade you carry.',
      done: 'Odd lays new iron along the edge, brings it up to straw, and quenches it in the rime-ice, which does not melt. It screams. He holds it up and looks along it for some time. "I\'ll not do that twice," he says.',
    },
    // Of what only the countries beyond the wall have.
    {
      id: 'heartbow', label: 'A heartwood bow', names: ['heartwood bow', 'heart bow', 'heartbow', 'great bow'], of: { heartwood: 2, deerhide: 1 },
      why: 'Nothing you could buy shoots as hard.',
      done: 'You split the two staves, glue them back to back with what you boil off the hide, and scrape until it bends evenly. It takes both arms and a word or two to string it.',
    },
    {
      id: 'glassarrows', n: 8, label: 'Eight glass arrows', names: ['glass arrows', 'glass arrow', 'black glass arrows', 'black arrows', 'arrows', 'arrow'], of: { blackglass: 1, feather: 1 },
      why: 'They strike twice as hard as plain ones. Each is spent when it is shot.',
      done: 'You knock the splinter into eight smaller ones, bind them on, and suck your thumb.',
    },
    {
      id: 'quilt', label: 'An eiderdown quilt', names: ['eiderdown quilt', 'eider quilt', 'down quilt', 'quilt', 'eiderdown', 'sleeping bag', 'bedroll'], of: { eiderdown: 2, cloth: 1 },
      why: 'In it you can sleep a night out in the country without a fire.',
      done: 'You sew the cloth into a bag, stuff it, and sew it across in lines so that it stays stuffed. There is down in your eyebrows.',
    },
    {
      id: 'handsledge', label: 'A hand-sledge', names: ['hand sledge', 'handsledge', 'sledge', 'sled', 'toboggan'], of: { shedantler: 2, deerhide: 1, firewood: 1 },
      why: 'With it you can take a good deal more along.',
      done: 'Antler for the runners, sticks across, and thongs to hold it all together. You pull it once round the fire, and it follows you like a dog.',
    },
    {
      id: 'toothcharm', label: 'A worm\'s tooth, hung', names: ['worm tooth charm', 'worms tooth charm', 'tooth charm', 'tooth necklace', 'worms tooth', 'worm tooth'], of: { wormtooth: 1, deerhide: 1 },
      why: 'Worn, it makes you hit harder and get your breath back sooner.',
      done: 'You drill it at the thick end, which takes most of the hour, and hang it on a thong. It weighs on you. You stand differently.',
    },
    {
      id: 'starsword', label: 'A star-iron sword', names: ['star iron sword', 'star sword', 'starsword', 'star iron blade', 'star blade'], of: { stariron: 1, ore: 1 },
      by: { who: 'odd', silver: 40, if: [FORGE], not: '"With what fire?" says Odd.', short: '"Forty silver," says Odd. "I\'ll burn a week\'s charcoal on it."' },
      why: 'There is no better blade anywhere.',
      done: 'Odd turns the lump over for a long time before he puts it in the fire. It will not go red. It goes white, and then it lets him. When it is done he does not hand it to you at once.',
    },
    ...jobRecipes,
    {
      id: 'smokerack', work: true, label: 'A smoke rack', names: ['smoke rack', 'rack', 'drying rack', 'meat rack', 'smokehouse', 'smoker'], of: { firewood: 2, deerhide: 1 },
      why: 'Meat hung on it, with the fire in, comes down smoked after half a day: light to carry, and good against the cold.',
      done: 'You split the wood into poles, lash them with thongs cut from the hide, and hang the rack from the rafters, where the smoke goes by.',
    },
    {
      id: 'doorhide', work: true, label: 'A door-hide', names: ['door hide', 'door curtain', 'curtain', 'hide curtain', 'door hanging'], of: { deerhide: 2 },
      why: 'Hung inside the door, it keeps the warmth in, and wood on the fire lasts half as long again.',
      done: 'You sew the two hides together, lace them to a pole, and hang them inside the door. The draught along the floor stops.',
    },
    {
      id: 'furblanket', work: true, label: 'A fur blanket', names: ['fur blanket', 'blanket', 'bedding', 'fur bedding', 'furs'], of: { pelt: 2, hareskin: 2 },
      why: 'A night under it leaves you rested, and rested, you learn everything quicker for most of a day.',
      done: 'You sew the wolf pelts side by side, edge them with the hare, and spread the whole of it over the straw.',
    },
  ],
  lie: [
    {
      item: 'rimeice', in: ['crags', 'shrine', 'ruin'], chance: 0.85, when: 'night', regrow: 9600, icon: 'icicles',
      look: [
        'Rime-ice, grown on the bare stone in blades as long as a finger, blue in the starlight.',
        'A crust of rime-ice on the north side of the rock, all edges. It rings when it is touched.',
      ],
      took: 'You break the rime-ice off the stone in one piece. It does not melt in your hand.',
      here: ['There is rime-ice on the bare stone.', 'Rime-ice glitters on the rock.'],
    },
    {
      item: 'amber', in: ['mere'], chance: 0.8, regrow: 9600, icon: 'bead',
      look: [
        'A lump of amber, thrown up with the broken ice where the wind has scoured the shore.',
        'Something yellow in the scoured gravel at the edge of the ice: a piece of amber, as big as the end of a thumb.',
      ],
      took: 'You pick the amber out of the gravel. It weighs almost nothing.',
      here: ['Something yellow lies on the scoured shore.', 'There is a piece of amber in the gravel by the ice.'],
    },
    {
      item: 'heartwood', land: 'tall', in: ['pines', 'deadwood'], chance: 0.4, regrow: 28800, icon: 'firewood',
      look: ['A long splinter, out of the middle of one of the big trees, where lightning opened it. It is dark red, and rings when you knock on it.', 'The heart of a great fir, split out clean when it fell. It bends, and comes back.'],
      took: 'You work the splinter free. It is heavier than it ought to be.',
      here: ['A long dark splinter of heartwood lies under the trees.', 'There is heartwood here, where a big tree split.'],
    },
    {
      item: 'eiderdown', land: 'broken', in: ['mere'], chance: 0.45, regrow: 19200, icon: 'feather',
      look: ['Grey down, blown together along the edge of the ice. A handful of it weighs nothing, and warms your hand.', 'An old eider\'s nest, all down and no eggs.'],
      took: 'You gather up the down. Some of it stays gathered.',
      here: ['Down has blown together at the edge of the ice.', 'There is an old nest here, lined with down.'],
    },
    {
      item: 'shedantler', land: 'bare', in: ['open', 'crags'], chance: 0.35, regrow: 28800, icon: 'bones',
      look: ['A reindeer\'s antler, dropped. It is as long as your arm, and curved like a runner.', 'A shed antler, with the tips gnawed by mice.'],
      took: 'You pick up the antler and tie it across your pack.',
      here: ['A shed antler lies on the moor.', 'There is a reindeer\'s antler here, dropped.'],
    },
    {
      item: 'blackglass', land: 'black', in: ['open', 'crags', 'deadwood'], chance: 0.35, regrow: 19200, icon: 'lump',
      look: ['Black glass, in a lump, with an edge on it that you find with your thumb.', 'A splinter of black glass. You can see the sky in it.'],
      took: 'You wrap the glass in a rag before you put it away.',
      here: ['Something black shines in the ash.', 'There is black glass here, in the cinders.'],
    },
  ],
  under: [
    {
      item: 'ore', vault: 'mine', chance: 0.55, first: true, icon: 'lump',
      look: [
        'A lump of iron-stone, dark red, and heavier than it looks. They were after silver, and threw it aside.',
        'Iron-stone, kicked to one side of the working. Nobody down here wanted it. A smith would.',
      ],
      took: 'You put the iron-stone in your pack. You can feel it there.',
      here: ['There is iron-stone here, thrown aside.', 'Iron-stone lies against the wall.'],
    },
  ],
  smoke: { work: 'smokerack', meats: { venison: 3, hare: 1, ptarmigan: 1, char: 1 }, into: 'smokedmeat', time: 4800, most: 9 },
  home: { longer: 'doorhide', rested: 'furblanket' },
  words: {
    pick: 'What could be made of what you carry (* is ready to make):',
    pickOf: 'What could be made of %s (* is ready to make):',
    go: 'Make it (an hour)',
    goBy: 'Have %s make it',
    goWork: 'Do it (an hour)',
    notNow: 'Not now',
    whereFrom: 'Where would I get that?',
    brew: 'Brew a draught',
    want: 'You still want %s.',
    noFire: 'It wants a fire to work by, and an hour. Your hands would be no good without one.',
    busy: 'Not with that about.',
    nothing: 'You are carrying nothing that could be made into anything. Skins, hides and feathers are the start of most things.',
    nothingWith: 'You can think of nothing more to make of %s.',
    unknown: 'That is more than you know how to make.',
    notCarried: 'You are not carrying %s.',
    noHome: 'That is for a house, and you have none of your own.',
    notHome: 'That is for your own house, and wants doing there.',
    notBy: 'That is work for %s, who would want %n silver for it.',
    haveOne: 'You have %s already. One is enough.',
    workDone: 'That is done already.',
    edgeDone: 'There is rime in your edge already.',
    noBlade: '"Put a blade in your hand first," says Odd. "I\'ll not do it to the air."',
    puton: 'You put it on.',
    putonPair: 'You put them on.',
    twice: 'There is stuff enough left over for as many again, and you make them.',
    nocked: 'You put them where your hand will find them first.',
    uses: 'It could go into %s.',
    journal: 'Things that can be made:',
    first: 'That could be made into something. Look at it in your pack, by a fire.',
    from: {
      hareskin: 'A hare gives one: snared, shot, or taken by hand while ISKA holds it.',
      heartwood: 'Heartwood lies in the Tall Woods, where one of the big trees has split.',
      eiderdown: 'Eiders leave it along the ice in the Thousand Meres.',
      shedantler: 'Reindeer drop their antlers on the Bare Fells.',
      blackglass: 'Black glass lies about in the Cinder Country, and most of all under the spires of it.',
      stariron: 'Star-iron falls out of the sky, and not often. There is some in the Cinder Country.',
      wormtooth: 'There are old bones on the Bare Fells, with teeth in them.',
      trollknuckle: 'There are trolls in the Tall Woods. By day they are rocks.',
      pikejaw: 'There are black pike in the Thousand Meres, under the ice.',
      pinion: 'There are eagles on the Bare Fells big enough to have you.',
      cinderheart: 'There are cinderbacks in the Cinder Country, and there is a fire in each of them.',
      boarhead: 'There are great boars in the Tall Woods. Something so big leaves tracks.',
      icebearhead: 'There are white bears in the Thousand Meres. Something so big leaves tracks.',
      lionhead: 'There are snow lions on the Bare Fells. Something so big leaves tracks.',
      wyrmhead: 'There are black dragons in the Cinder Country, away to the south. Something so big leaves tracks.',
      redwyrmhead: 'There are red dragons in the Cinder Country, away to the east. Something so big leaves tracks.',
      palewyrmhead: 'There are white dragons in the Cinder Country, away to the west. Something so big leaves tracks.',
      feather: 'Ptarmigan give them. They feed in flocks on open snow, by day.',
      deerhide: 'A deer gives one, and Brekka sells them.',
      pelt: 'Wolves give them.',
      foxpelt: 'A fox gives one. They hunt where there are hares, late in the day and at night.',
      firewood: 'There is dead wood to be had under trees, an armful or two in a place.',
      resin: 'Resin weeps from pines where the bark is torn.',
      nails: 'Odd makes nails, at the forge in Hollowmere.',
      cloth: 'Halla sells it, at the inn in Hollowmere.',
      pane: 'Halla has glass, at the inn in Hollowmere.',
      ore: 'Iron-stone lies about in the old silver mines, in the crags. The miners had no use for it.',
      rimeice: 'Rime-ice grows on bare stone, on a clear night: at the crags, the old shrines and the ruins.',
      amber: 'Amber lies on the shore of a mere after a wind or a storm, until it is snowed over.',
    },
    gone: {
      rimeice: 'There is none here now. Rime-ice grows on a clear night, and is gone by morning.',
      amber: 'There is none here now. A wind or a storm throws amber up on the shore, and it does not lie there long.',
    },
    smokeNoFire: 'There is no smoke to hang it in. The fire has to be in.',
    smokeHung: 'You hang %s on the rack, up in the smoke. With the fire in, it will be done in half a day.',
    smokeFull: 'The rack has as much on it as it will take.',
    smokeNone: 'You have no meat to hang.',
    smokeEmpty: 'There is nothing on the rack.',
    smokeNotYet: 'It is not done yet. It wants longer in the smoke.',
    smokeOut: 'It is not done, and it will not get any further with the fire out.',
    smokeTaken: 'You take down %s, dark and hard and light. It would keep till summer.',
    rested: 'Under the furs you did not wake once. You feel ready for anything.',
    nockLast: 'That was the last of your %s. Toke\'s quiver still has its own.',
    nockNoBow: 'You have no bow to shoot the %s from.',
    nock: 'You move the %s to the front of the quiver. One goes with every shot at a foe, until they are gone.',
    unnock: 'You put the %s away, and go back to the plain ones.',
  },
};

export const makeItems: Record<string, ItemDef> = {
  // What the country gives.
  hareskin: { id: 'hareskin', weight: 1, icon: 'skin', name: 'hareskin', nouns: ['hareskin', 'pelt'], kind: 'misc', look: 'A white hareskin, soft, and thicker than it looks.' },
  feather: { id: 'feather', weight: 0, icon: 'feather', name: 'bunch of feathers', plural: 'bunches of feathers', nouns: ['feather'], kind: 'misc', look: 'White feathers off a ptarmigan, tied in a bunch.' },
  deerhide: { id: 'deerhide', weight: 3, icon: 'hide', name: 'deer hide', nouns: ['deerhide', 'pelt'], kind: 'misc', look: 'A red deer\'s hide, rolled up hair in. It is heavy, and it would wear for years.' },
  ore: { id: 'ore', weight: 4, icon: 'lump', name: 'lump of iron-stone', plural: 'lumps of iron-stone', nouns: ['ore'], kind: 'misc', look: 'Iron-stone, dark red and heavy. There is good iron in it, for whoever has a forge.' },
  rimeice: { id: 'rimeice', weight: 1, icon: 'icicles', name: 'blade of rime-ice', plural: 'blades of rime-ice', nouns: ['rimeice'], kind: 'misc', look: 'A blade of rime-ice, blue and sharp. It is not melting, in your pack or out of it.' },
  amber: { id: 'amber', weight: 0, icon: 'bead', name: 'piece of amber', plural: 'pieces of amber', nouns: ['amber'], kind: 'misc', look: 'A piece of amber the colour of honey, with something very small shut up in it.' },
  heartwood: { id: 'heartwood', weight: 3, icon: 'firewood', name: 'length of heartwood', plural: 'lengths of heartwood', nouns: ['heartwood'], kind: 'misc', look: 'Heartwood from a great fir, dark red and as long as you are. It bends, and comes back.' },
  eiderdown: { id: 'eiderdown', weight: 0, icon: 'feather', name: 'bundle of eiderdown', plural: 'bundles of eiderdown', nouns: ['eiderdown'], kind: 'misc', look: 'Eiderdown. It weighs nothing at all, and your hand is warm where you are holding it.' },
  shedantler: { id: 'shedantler', weight: 3, icon: 'bones', name: 'shed antler', nouns: ['shedantler'], kind: 'misc', look: 'A reindeer\'s antler, long and grey and curved. It would run well on snow.' },
  blackglass: { id: 'blackglass', weight: 1, icon: 'lump', name: 'splinter of black glass', plural: 'splinters of black glass', nouns: ['blackglass', 'pane'], kind: 'misc', look: 'Black glass, sharper than anything Odd ever made, and not half as patient.' },
  stariron: { id: 'stariron', weight: 6, icon: 'lump', name: 'lump of star-iron', plural: 'lumps of star-iron', nouns: ['stariron'], kind: 'misc', look: 'Iron that fell out of the sky. It is still a little warm. A smith would want to see this.' },
  wormtooth: { id: 'wormtooth', weight: 2, icon: 'bones', name: 'worm\'s tooth', plural: 'worm\'s teeth', nouns: ['wormtooth'], kind: 'misc', look: 'A tooth as long as your hand, yellow, and saw-edged down the back.' },
  // What is made.
  heartbow: { id: 'heartbow', weight: 5, icon: 'bow', name: 'heartwood bow', nouns: ['heartbow', 'bow'], kind: 'bow', power: 10, look: 'A bow of red heartwood, taller than you are. It hits twice as hard as Toke\'s.' },
  glassarrows: { id: 'glassarrows', weight: 0, icon: 'arrows', name: 'glass arrow', nouns: ['glassarrows'], kind: 'arrows', arrow: { power: 2 }, look: 'An arrow with a splinter of black glass for a head. It strikes twice as hard as a plain one, once.' },
  quilt: { id: 'quilt', weight: 2, icon: 'cloth', name: 'eiderdown quilt', nouns: ['quilt'], kind: 'misc', bed: true, look: 'A quilt stuffed with eiderdown, rolled up small. In it you can sleep a night out in the country without a fire.', offer: { label: 'Sleep in the quilt', say: 'sleep in the quilt', if: [{ open: true }, { afield: true }, { calm: true }, { night: true }] } },
  handsledge: { id: 'handsledge', weight: 0, keep: 'It is how you are carrying the rest of it.', icon: 'firewood', name: 'hand-sledge', nouns: ['handsledge'], kind: 'misc', carry: 30, look: 'A little sledge on antler runners. It comes along behind you, and carries what you cannot.' },
  toothcharm: { id: 'toothcharm', weight: 1, icon: 'amulet', name: 'worm\'s-tooth charm', nouns: ['toothcharm', 'trinket'], kind: 'trinket', mods: { dmg: 15, stamina: 20 }, look: 'A worm\'s tooth on a thong. Worn, it makes you hit harder and get your breath back sooner. Wolves look at it before they look at you.' },
  starsword: { id: 'starsword', weight: 7, icon: 'sword', name: 'star-iron sword', nouns: ['starsword', 'sword'], kind: 'weapon', power: 14, look: 'Dark iron, with a pattern in it like water going over stones. Odd made it, and has asked twice since whether you still have it.' },
  mittens: { id: 'mittens', weight: 1, icon: 'mittens', name: 'pair of fur mittens', plural: 'pairs of fur mittens', nouns: ['mittens', 'glove'], kind: 'gear', slot: 'hands', warm: 10, keeps: ['hands'], wear: { mitts: 'white' }, look: 'Hareskin mittens, fur in, cut big enough to go over anything. In them, cold hands strike as hard as warm ones.' },
  furhood: { id: 'furhood', weight: 1, icon: 'hood', name: 'fox-fur hood', nouns: ['furhood'], kind: 'gear', slot: 'head', warm: 12, keeps: ['wind'], wear: { hood: 'stoneW' }, look: 'A hood of fox fur, with the brush left on to tie it. It is warm, and keeps half the wind out.' },
  hideboots: { id: 'hideboots', weight: 2, icon: 'boots', name: 'pair of hide boots', plural: 'pairs of hide boots', nouns: ['hideboots', 'boots'], kind: 'gear', slot: 'feet', warm: 10, keeps: ['legs'], wear: { boots: 'cream' }, look: 'Deerhide boots lined with hare. However cold the rest of you gets, your legs will not slow in them.' },
  snowshoes: { id: 'snowshoes', weight: 3, icon: 'snowshoe', name: 'pair of snowshoes', plural: 'pairs of snowshoes', nouns: ['snowshoes'], kind: 'gear', slot: 'under', keeps: ['drifts'], wear: { rackets: 'wood' }, look: 'Two bent frames laced across with hide. On open country you go faster in them, and no storm costs you a step.' },
  amberbead: { id: 'amberbead', weight: 0, icon: 'bead', name: 'amber bead', nouns: ['amberbead', 'bead', 'trinket'], kind: 'trinket', warm: 5, mods: { words: 25 }, look: 'A piece of amber on a thong. Worn, it stays warm, and a word of power comes back to your tongue a quarter sooner.' },
  wolfcloak: { id: 'wolfcloak', weight: 5, icon: 'pelt', name: 'wolfskin cloak', nouns: ['wolfcloak', 'bearcloak'], kind: 'wrap', warm: 38, passes: 'wolf', wear: { cloak: 'fur', mantle: 'fur' }, look: 'Three wolf pelts on a deer hide, sewn by Brekka. Nothing is warmer to wrap round you, and a wolf will not know you from its own until you are close.' },
  firearrows: { id: 'firearrows', weight: 0, icon: 'arrows', name: 'fire arrow', nouns: ['firearrows'], kind: 'arrows', arrow: { power: 1.15, burns: true }, look: 'An arrow wrapped behind the head with moss and resin, to be lit as it is shot. A beast that one hits runs from it.' },
  ironarrows: { id: 'ironarrows', weight: 0, icon: 'arrows', name: 'iron arrow', nouns: ['ironarrows'], kind: 'arrows', arrow: { power: 1.5 }, look: 'An arrow with one of Odd\'s heads on it, narrow and heavy. It strikes half as hard again as a plain one.' },
  smokedmeat: { id: 'smokedmeat', weight: 1, icon: 'meat', name: 'strip of smoked meat', plural: 'strips of smoked meat', nouns: ['smokedmeat'], kind: 'food', consumed: true, look: 'Smoked meat, dark and hard and light. It puts back a good deal of health, and some warmth.', use: [{ heal: 14 }, { warm: 12 }, { say: 'You chew it as you go. It takes a while, and it warms you all the way down.' }] },
};

/** Words for what the country gives and what is made of it. */
export const makeNouns: Record<string, string[]> = {
  heartwood: ['heart wood', 'splinter of heartwood', 'length of heartwood', 'lengths of heartwood'],
  eiderdown: ['eider down', 'bundle of eiderdown', 'bundles of eiderdown', 'nest'],
  shedantler: ['shed antler', 'shed antlers', 'reindeer antler', 'reindeer antlers', 'dropped antler'],
  blackglass: ['black glass', 'splinter of black glass', 'splinters of black glass', 'splinter of glass', 'obsidian', 'glass splinter', 'glass splinters'],
  stariron: ['star iron', 'lump of star iron', 'lumps of star iron', 'meteorite', 'sky iron'],
  wormtooth: ['worms tooth', "worm's tooth", 'worm tooth', 'worms teeth', 'worm teeth'],
  heartbow: ['heartwood bow', 'red bow', 'long bow'],
  glassarrows: ['glass arrows', 'glass arrow', 'black arrows', 'black glass arrows'],
  quilt: ['eiderdown quilt', 'eider quilt', 'down quilt', 'sleeping bag', 'bedroll'],
  handsledge: ['hand sledge', 'little sledge'],
  toothcharm: ['tooth charm', 'worms tooth charm', 'worm tooth charm', 'tooth necklace'],
  starsword: ['star iron sword', 'star sword', 'star blade'],
  hareskin: ['hareskins', 'hare skin', 'hare skins', 'hare pelt', 'hare pelts', 'hare fur', 'rabbit skin', 'rabbit skins'],
  feather: ['feathers', 'bunch of feathers', 'ptarmigan feathers', 'fletching', 'fletchings'],
  deerhide: ['deer hide', 'deer hides', 'deerhides', 'deer skin', 'deer skins', 'deerskin', 'deerskins', 'stag hide', 'buckskin'],
  ore: ['ores', 'iron stone', 'ironstone', 'iron ore', 'lump of iron stone', 'lumps of iron stone', 'lump of ore', 'lumps of ore'],
  rimeice: ['rime ice', 'blade of rime ice', 'blades of rime ice', 'blade of rime', 'blades of rime'],
  amber: ['ambers', 'piece of amber', 'pieces of amber', 'lump of amber'],
  mittens: ['mitts', 'fur mittens', 'pair of mittens', 'pair of fur mittens', 'hareskin mittens'],
  furhood: ['hood', 'fur hood', 'fox fur hood', 'fox hood', 'hat', 'fur hat', 'cap'],
  hideboots: ['hide boots', 'fur boots', 'pair of hide boots', 'deerhide boots', 'shoes'],
  snowshoes: ['snowshoe', 'snow shoes', 'snow shoe', 'pair of snowshoes', 'rackets', 'snow rackets'],
  amberbead: ['amber bead', 'amber charm', 'amber pendant'],
  wolfcloak: ['wolfskin cloak', 'wolf cloak', 'wolf skin cloak', 'wolfskin'],
  firearrows: ['fire arrows', 'fire arrow', 'burning arrows', 'flaming arrows', 'pitch arrows'],
  ironarrows: ['iron arrows', 'iron arrow', 'iron headed arrows', 'iron headed arrow', 'arrowheads', 'arrowhead'],
  smokedmeat: ['smoked meat', 'strip of smoked meat', 'strips of smoked meat', 'dried meat', 'jerky', 'smoked venison'],
  rack: ['smoke rack', 'smokerack', 'drying rack', 'meat rack', 'smokehouse'],
  doorhide: ['door hide', 'door curtain', 'hide curtain'],
  furblanket: ['fur blanket', 'fur bedding'],
  rimeedge: ['rime edge', 'rimed edge', 'frost edge', 'cold edge'],
  making: ['making things', 'things to make', 'sewing', 'clothes', 'clothing', 'crafting', 'skins', 'hides'],
};

export const makeVerbs: Record<string, string[]> = { smoke: ['smoke dry'] };

const NEAR_BREKKA: Cond = { near: 'brekka' };

export const makeRules: Rule[] = [
  // She has more hides than she has room for.
  { on: ['buy deerhide', 'buy deerhide brekka', 'buy pelt'], if: [NEAR_BREKKA, { gold: 4 }], do: [{ gold: -4 }, { give: 'deerhide' }, { sound: 'take' }, { say: 'Brekka drags a deer hide off the pile and shakes the frost out of it. "Four silver. Mind the hole."' }] },
  { on: ['buy deerhide', 'buy deerhide brekka', 'buy pelt'], if: [NEAR_BREKKA], do: [{ say: '"Four silver for a deer hide," says Brekka. "I had to carry it home."' }] },
  // Offered what is better made something of, nobody buys it.
  { on: ['give deerhide', 'give deerhide brekka'], if: [NEAR_BREKKA, { has: 'deerhide', n: 4 }, { not: { has: 'trappack' } }], do: [{ cmd: 'ask brekka about pack' }] },
  { on: ['sell hareskin', 'sell deerhide', 'sell feather', 'sell amber', 'sell rimeice', 'give hareskin brekka', 'give deerhide brekka'], if: [NEAR_BREKKA], do: [{ say: '"Don\'t sell that," says Brekka. "Make something of it."' }] },
  { on: ['sell ore', 'sell rimeice', 'give ore', 'give rimeice', 'give ore odd', 'give rimeice odd'], if: [{ near: 'odd' }], do: [{ cmd: 'ask odd about ore' }] },
];

/** What those who work with skins and iron and weather have to say about it, in few words. */
export const makeTopics: Record<string, NonNullable<CharDef['topics']>> = {
  brekka: {
    making: '"Hare for your hands, fox for your head, deer for your feet." Brekka holds up a finger for each. "Any fool can sew by a fire. Bring me three wolf and a deer hide, and six silver, and I\'ll do you a cloak that a fool can\'t."',
    hareskin: [{ say: '', do: [{ cmd: 'ask brekka about making' }] }],
    deerhide: [{ say: '', do: [{ cmd: 'ask brekka about making' }] }],
    foxpelt: [{ say: '', do: [{ cmd: 'ask brekka about making' }] }],
    mittens: [{ say: '', do: [{ cmd: 'ask brekka about making' }] }],
    wolfcloak: '"Three wolf, a deer hide to back them, six silver. They\'ll take you for one of their own, till you\'re close enough for it not to matter."',
    snowshoes: '"A hide and two green sticks. I wouldn\'t cross the yard without mine."',
  },
  toke: {
    making: '"Don\'t sell a deer hide. Bend a stick, lace it across, and you\'ve snowshoes." Toke nods at the bow. "And keep your feathers. Feathers and pine resin make a fire arrow, and nothing on four legs will stand for one of those."',
    feather: [{ say: '', do: [{ cmd: 'ask toke about making' }] }],
    deerhide: [{ say: '', do: [{ cmd: 'ask toke about making' }] }],
    firearrows: [{ say: '', do: [{ cmd: 'ask toke about making' }] }],
    snowshoes: [{ say: '', do: [{ cmd: 'ask toke about making' }] }],
  },
  odd: {
    stariron: '"Where did that come from?" says Odd. You point up. He looks at the roof, and then at you. "Forty silver, and a lump of iron-stone to bring it along. I have only ever heard about it."',
    ore: [
      { if: [FORGE], say: '"Iron-stone. There\'s lumps of it lying about in the old silver diggings, and nobody ever carried any home." Odd holds out a hand for it. "One lump and a bunch of feathers, four silver: a dozen arrows. If you can find me rime-ice, two blades of it, I\'ll put a cold edge on that. Twenty."' },
      { say: '"Good stone, and no fire to put it in."' },
    ],
    making: [{ say: '', do: [{ cmd: 'ask odd about ore' }] }],
    rimeice: [{ say: '', do: [{ cmd: 'ask odd about ore' }] }],
    ironarrows: [{ say: '', do: [{ cmd: 'ask odd about ore' }] }],
    rimeedge: [{ say: '', do: [{ cmd: 'ask odd about ore' }] }],
  },
  halla: {
    amber: '"My mother had a bead of it. You find it on the shore of a mere the morning after a wind, she said, and you\'ve to be quick, before the snow." Halla wipes the counter. "She said it kept her tongue warm. I never knew what she meant."',
    making: [{ say: '', do: [{ cmd: 'ask halla about amber' }] }],
  },
  ivar: {
    rimeice: '"On a clear night the bare rock grows it: the crags, the old stones. It cuts." Ivar holds up his one hand. "It\'s gone by morning. So was I, generally."',
    making: [{ say: '', do: [{ cmd: 'ask ivar about rimeice' }] }],
  },
};

/** Rows for the menus of those who sell it, make it, or can say how. */
export const makeMenus: Record<string, { label: string; say: string; if?: Cond[] }[]> = {
  brekka: [
    { label: 'Buy a deer hide (4 silver)', say: 'buy deerhide' },
    { label: 'Make me a wolfskin cloak (6 silver)', say: 'make wolfskin cloak', if: [{ has: 'pelt' }, { not: { has: 'wolfcloak' } }] },
    { label: 'Making things of skins', say: 'ask brekka about making' },
  ],
  toke: [{ label: 'Making things of hides', say: 'ask toke about making' }],
  odd: [
    { label: 'Make iron arrows (4 silver)', say: 'make iron arrows', if: [FORGE, { has: 'ore' }] },
    { label: 'Make a star-iron sword (40 silver)', say: 'make star iron sword', if: [FORGE, { has: 'stariron' }] },
    { label: 'Put rime in my blade (20 silver)', say: 'make rime edge', if: [FORGE, { has: 'rimeice' }] },
    { label: 'Iron-stone, and what it is for', say: 'ask odd about ore', if: [FORGE] },
  ],
  halla: [{ label: 'Amber', say: 'ask halla about amber', if: [FORGE] }],
  ivar: [{ label: 'Rime-ice', say: 'ask ivar about rimeice' }],
};
