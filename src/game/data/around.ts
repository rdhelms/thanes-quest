// What people know of what is in front of them (engine/around.ts): their own house and what is in it,
// what they work with, whatever stands or lies where they are, and what has been built out there.
//
// Each row is a plain fact, true of the game as it stands, that whoever is asked puts in their own words
// (`here` and `mine`, in voices.ts). So it is written to follow "I think it's that", with no capital and
// no full stop. The first that fits is the one that is said.
//
//   words   what it answers to; #wood is anything of that kind (data/matter.ts) with no row of its own;
//           @place is the place they are standing in, or the one they live in, by its name
//   by      only here (@inn), or of somebody's (marta), or where one of a trade lives (fisher), or in a
//           house somebody has come to live in (settled), or where nobody does (nobody)
//   says    said of what is not theirs; `mine`, of what is
//   wears   only of somebody who has one on
//   far     known of from anywhere
//
//   %o whose it is ("Halla's")   %n who that is   %w the way there

import type { AroundDef, Cond } from '../../engine/types';

const f = (flag: string): Cond => ({ flag });
const no = (flag: string): Cond => ({ not: { flag } });
const season = (s: string): Cond[] => [{ country: `season:${s}` }];
const COLD = [no('hearth.lit')];
const LIT = [f('hearth.lit')];
const SNOW = [no('thaw.home')];

export const around: AroundDef = {
  // Whose home is where, for those who have always had one; and the things of their own trade.
  homes: {
    marta: { at: 'hall', tools: 'needle broom mending' },
    tova: { at: 'hall', tools: 'muffler snowman' },
    halla: { at: 'inn', tools: 'ale stew bowl counter' },
    odd: { at: 'village', tools: 'forge hammer anvil iron bellows nails charcoal' },
    sigga: { at: 'village', tools: 'oven bread dough flour' },
    liv: { at: 'village', tools: 'stall tally' },
    toke: { at: 'village', tools: 'bow arrows snares' },
    fenn: { at: 'hut', tools: 'books letters shelf quill' },
    gorm: { at: 'farm', tools: 'sheep barn field seed plough hay' },
    eyvind: { at: 'farm', tools: 'field hay sheep' },
    sigrun: { at: 'farm', tools: 'barn hay sheep' },
    oda: { at: 'farm', tools: 'barn sheep' },
    brekka: { at: 'wild_0_-3', tools: 'snares furs knife stool' },
    ivar: { at: 'wild_-3_-2', tools: 'glove fire' },
    runa: { at: 'wild_0_5', tools: 'herbs pot bottles moss' },
    girl: { at: 'village', tools: 'wall stick' },
    boy: { at: 'village', tools: 'boulder' },
    snorri: { at: '', tools: 'pack road' },
    una: { at: '', tools: 'hearth kindling' },
  },
  // Whose a room is, where it is one person's.
  owners: { hall: 'marta', inn: 'halla', hut: 'fenn', tarn: 'fenn', farm: 'gorm', 'wild_0_-3': 'brekka', 'wild_-3_-2': 'ivar', wild_0_5: 'runa' },
  // What there is in any house, to be asked about when they are away from it.
  house: 'bed door fire hearth house hut roof window',
  facts: [
    { words: '@place', says: "you're standing in it", mine: "you're standing in it, and it's where I live" },
    { words: '@home', mine: "it's %w, and it's where I live" },

    // Who is where, that somebody might ask after.
    { words: 'mourner', if: [f('bier.gone'), f('dawned.bier.buried')], far: true, says: "he's up at the barrow most days, sitting by his mother" },
    { words: 'mourner', if: [f('bier.gone'), { not: f('bier.buried') }], far: true, says: "he's at the ford, on the far bank, and he'll not come over in the dark" },
    { words: 'ragna', if: [f('bier.buried')], far: true, lies: 'barrow', says: "she's under the Toft stone, by the barrow door" },

    // Far off, or over everybody.
    { words: 'sea ocean', if: [f('seen.fartown')], far: true, says: "it's at the end of the Old Road, and it doesn't keep still. I had that from you" },
    { words: 'sea ocean', far: true, says: "it's a great deal of water, a long way off, and nobody here has been to look" },
    // (The boy has a way of answering for all of it at once.)
    { words: 'weather wind sky snow winter spring summer autumn', by: 'boy', far: true, says: '-' },
    { words: 'summer', if: season('summer'), far: true, says: "it's short, and there's more to do in it than there is of it" },
    { words: 'autumn', if: season('autumn'), far: true, says: "it's when you find out what sort of a summer you had" },
    { words: 'winter', if: season('winter'), far: true, says: "it's only a winter. It came when it should, and it'll go when it should" },
    { words: 'spring', if: season('spring'), far: true, says: "it's wet, and it's late, and nobody's complaining" },
    { words: 'bridge', far: true, says: "it's planks, on two trunks, and Odd nailed them" },

    // Beds, fires, doors: in anybody's house.
    { words: 'bed bunk blanket', by: '@inn', says: "it's four silver a night, and it has a curtain", mine: "it's four silver a night, and I air the blanket" },
    { words: 'bed pallet', by: '@hall', if: COLD, says: "that's where Tova is, and she's not woken", mine: 'she is in it, and I have not left it' },
    { words: 'bed pallet', by: '@hall', if: LIT, says: "there's one made up by the fire, and it's for you", mine: 'there is one made up by the fire, and it is for you' },
    { words: 'bed bunk blanket', by: '@hut', says: "it's Fenn's, and there are more books in it than Fenn", mine: 'it is an excellent place to read' },
    { words: 'bed bunk blanket', by: 'settled', says: "it's %o, and it's dry, now the roof is", mine: "it's dry, now the roof is" },
    { words: 'bed bunk blanket', says: "it's %o", mine: 'I get into it late, and out of it early' },
    { words: 'fire hearth ember coal', by: 'settled', if: [{ settle: 'lacks:wood' }], says: "it's low, and there isn't the wood to feed it", mine: "it's low, and there isn't the wood to feed it" },
    { words: 'fire hearth ember coal', by: 'settled', says: "it's the one you lit, and it hasn't been out since", mine: "it's the one you lit, and I've not let it out since" },
    { words: 'fire hearth ember coal', if: LIT, says: "it draws, and it's warm, and there was a while when it wasn't", mine: "it's lit, and I still look round to make sure of it" },
    { words: 'door doorway', by: 'settled', says: 'it shuts, and what more would you want of one', mine: "it shuts, and that's all I ever asked of one" },
    { words: 'door doorway', by: 'inn hall @village', says: "it's not locked, and it never is", mine: "it's not locked, and it never has been" },
    { words: 'door doorway', mine: "it's on the latch, and people knock", says: "it's on the latch" },
    { words: 'window', by: '@hut', says: "it's four panes, no two of them flat, and it looks on the tarn", mine: 'it is four panes, and I can see who is coming in time to look busy' },
    { words: 'roof hut house home', by: 'farm brekka ivar runa fenn', says: "it's %o, and it's stood a good many winters", mine: 'it has stood a good many winters, and me in it' },
    { words: 'roof house home', by: 'marta halla', says: "it's sound, and you'd hear about it if it weren't", mine: 'it is sound, and it had better stay so' },

    // The inn, and the hall.
    { words: 'barrel cask keg', by: '@inn', says: "it's the ale, and Halla draws it", mine: "it's the ale, and it's nearly full, and I water it" },
    { words: 'counter bar', by: '@inn', says: "it's scrubbed white, and there's nothing behind it you can't buy", mine: 'I scrub it every night, and it has never once said thank you' },
    { words: 'curtain', by: '@inn', says: "it's to keep the light off whoever's in the bed", mine: "it's to keep the light off whoever's in the bed, and them off the rest of us" },
    { words: 'chest', by: '@inn', says: "it's for lodgers' things, and there's no lock on it", mine: "it's for lodgers' things, and there's no lock on it, and nothing's gone from it yet" },
    { words: 'sausage sausages', says: "they're smoked, and Halla has counted them", mine: "they're smoked, and I've counted them" },
    { words: 'onion onions', says: "there's more string there than onions", mine: "there's more string there than onions, and it's a long time to the next" },
    { words: 'bearcloak cloaks pegs', by: '@inn', says: "they're hung up to dry, and you take home the one you came in", mine: "they're hung up to dry, and there's always one left over" },
    { words: 'table', by: '@inn', says: 'the regulars have cut their names in it, and some have been crossed out', mine: "the regulars have cut their names in it, and I know who crossed out whose" },
    { words: 'bench', by: '@inn', says: 'one of the legs is newer than the other three', mine: 'one of the legs is newer than the other three, and I know whose fault that is' },
    { words: 'bowl', by: 'halla', mine: "it's a clean one, and there's stew to go in it for a silver" },
    { words: 'potion draught draughts bottle bottles', by: '@inn', says: "they're red, they're Runa's, and Halla sells them", mine: "they're Runa's, and I sell them, and they do what she says they do" },
    { words: 'shelf', by: '@inn', says: "it's bottles and crocks, and the red draughts", mine: "it's bottles and crocks, and I know what's in all but one of them" },
    { words: 'crowd people', by: '@inn @hall', if: SNOW, says: "they came in to where there was a fire, and I'd have done the same", mine: "they came in to where there was a fire, and where else would they go" },
    { words: 'crowd people', says: "that's everybody, or near enough" },
    { words: 'throne chair', by: '@hall', says: "it's the Elder's, and nobody else sits in it", mine: 'it is the Elder\'s, and it is harder than it looks' },
    { words: 'banner banners', by: '@hall', says: "it's the mark of Hollowmere on them, the gold lozenge", mine: 'it is the mark of Hollowmere, and they want taking down and beating' },
    { words: 'shield', by: '@hall', says: "it's hung there so long that the paint has gone", mine: 'it has hung there so long that the paint has gone, and I would sooner that than have it down' },
    { words: 'shield', by: '@village', says: "it's red and white, under the grey" },
    { words: 'table', by: '@hall', says: 'there have been feasts on it, and you can still see where', mine: 'there have been feasts on it, and I can tell you who spilt what' },
    { words: 'bench', by: '@hall', says: 'you can see where people like to sit, by the wear', mine: 'it holds eleven, if nobody has their elbows out' },
    { words: 'shelf', by: '@hall', says: "it's nine books, and three of them are about sheep", mine: 'it is nine books, and three of them are about sheep' },
    { words: 'cup', by: '@hall', says: "it's been set out, and nobody sits there" },
    { words: 'needle mending sewing', by: 'marta', mine: 'there is always something with a hole in it' },
    { words: 'herb herbs', by: '@inn @hut', says: "they're up there to dry, out of the wet", mine: "they're up there to dry, out of the wet" },
    { words: 'muffler scarf', by: 'tova', mine: "it's purple, and it's warmer than it looks" },

    // The square.
    { words: 'well', if: COLD, says: "there's water at the bottom of it, and no getting a bucket to it" },
    { words: 'well', says: "it's running, and it's cold enough to hurt your teeth" },
    { words: 'bucket', if: COLD, says: "it's frozen to the rope, and the rope's frozen to the rest" },
    { words: 'bucket', says: "it goes down light and it comes up heavy" },
    { words: 'stall', says: "it's Liv's, and what's on it came in down the roads", mine: "it's a plank and an awning, and everything on it came in down the roads" },
    { words: 'tally', by: 'liv', mine: "it's what came in, and what went out, and it comes to the same in the end" },
    { words: 'snowman figure', by: 'tova', mine: "it's Marta. I'd have done the nose better" },
    { words: 'snowman figure', says: "it's meant for the Elder, and she knows it is", mine: 'I am told that it is a good likeness' },
    { words: 'hatchet', says: "it's for splitting wood, and it's to go back where it was" },
    { words: 'fence rail rails', by: '@village', says: "it's only there to show where the square stops" },
    { words: 'woodpile', by: '@village', if: COLD, says: "nobody's taken a log off it in nine days. There's nothing it would burn in" },
    { words: 'woodpile', by: '@village', says: "it's for whoever's cold, and it's going down again, as it should" },
    { words: 'boy', says: "he doesn't talk, but he's always got a stone for you" },
    { words: 'girl', by: '@village', says: "she's building something, and I'd not stand on it" },
    { words: 'forge anvil', by: '@village', says: "it's Odd's, and he likes you to ask first" },
    { words: 'oven dough bread', by: 'sigga', if: COLD, mine: "it's stone cold, and so is everything that ought to be in it" },
    { words: 'oven', by: 'sigga', mine: "it's hot from before it's light, and that's the best of the day" },
    { words: 'flour', by: 'sigga', if: [f('raised.wild_6_4')], mine: "it comes from your mill, and it's as soft as anything" },
    { words: 'flour', by: 'sigga', mine: "it's what's left of the last sack, so I shake the sack" },
    { words: 'hammer', by: 'odd', mine: "it's had two new handles, and it's the same hammer" },
    { words: 'nails', by: 'odd', mine: "they're the same price whether you hit them straight or not" },
    { words: 'bellows', by: 'odd', if: COLD, mine: "there's nothing for them to blow on" },
    { words: 'bellows', by: 'odd', mine: 'they want new leather, and they can have it when they stop working' },
    { words: 'charcoal', by: 'odd', if: [{ settle: 'trade:burner' }], mine: 'it comes in down the road by the sack, and it burns hotter than pine' },
    { words: 'charcoal', by: 'odd', mine: "nobody near here burns it any more, so it's pine, and it takes longer" },
    { words: 'snares bow arrows', by: 'toke', mine: 'they want looking at every day, and so I look at them' },

    // The tarn, and the farm.
    { words: 'shelf books', by: '@hut', says: "they're two deep, and some of them have locks on", mine: 'they are two deep, in six scripts, and some of the locks are for your protection' },
    { words: 'table', by: '@hut', says: "it's whatever Fenn was reading, and there's a table under it", mine: 'it is whatever I was reading, and there is a table under it' },
    { words: 'quill ink pen', says: "it's for writing, and most of what gets written gets crossed out", mine: 'more of what it writes is crossed out than left in, and that is as it should be' },
    { words: 'letters', by: 'fenn', mine: 'they are from people who disagree with me, and some of them are still alive' },
    { words: 'woodpile', by: '@tarn @hut', says: "it's birch and pine, and it's Fenn's", mine: 'it is birch and pine, up to the eaves, and it is the one thing I am never behind with' },
    { words: 'barrel', by: '@farm', says: "it had seed in it, and it's scraped down to the wood", mine: "it had seed in it, and it's scraped down to the wood" },
    { words: 'fence pen', by: '@farm', says: "it keeps the ewes in, when they've nowhere better to be", mine: "it's been mended with whatever there was, and it keeps the ewes in" },
    { words: 'haystack hay', by: '@farm', if: season('autumn'), says: "it's this year's, and it smells of it", mine: "it's this year's, and it smells of it" },
    { words: 'haystack hay', by: '@farm', if: season('summer'), says: "it's last year's, and there's more standing in the field", mine: "it's last year's, and there's more standing in the field" },
    { words: 'haystack hay', by: '@farm', says: 'it goes down faster than you would think ewes could eat', mine: "it goes down every day, and it's to last until there's grass" },
    { words: 'field fields', by: '@farm', if: season('spring'), says: "it's wet, and it's being sown", mine: "it's wet, and it's being sown" },
    { words: 'field fields', by: '@farm', if: season('summer'), says: "it's up, and it's green", mine: "it's up, and it's green, and I go and look at it" },
    { words: 'field fields', by: '@farm', if: season('autumn'), says: "it's cut", mine: "it's cut, and I can stop looking at the sky" },
    { words: 'field fields', by: '@farm', if: SNOW, says: "it's under there somewhere", mine: "it's under there somewhere, and it'll want ploughing when it comes up" },
    { words: 'field fields', by: '@farm', says: "it's bare, and it's resting", mine: "it's bare, and it's resting, and so should I be" },
    { words: 'plough plow', by: 'gorm', if: SNOW, mine: "there's no ploughing until the ground gives" },
    { words: 'plough plow', by: 'gorm', mine: "it's in the barn, and it's greased" },
    { words: 'barn', by: '@farm', says: "it's where the ewes go when it blows, and it leans a little", mine: 'the ewes go in there when it blows, and it has leaned like that since my father' },
    { words: 'bed', by: '@farm', mine: "it's straw, and it's under a roof", says: "it's straw" },

    // Up on the ridges, and what each trade has about it.
    { words: 'furs pelt pelts fur', by: 'brekka', mine: "they're scraped and stretched, and I'll look at yours if they've not got holes in" },
    { words: 'snares', by: 'brekka', mine: "I walk the line of them every morning, and it's hares mostly" },
    { words: 'glove', by: 'ivar', mine: "there's a hand in one of them" },
    { words: 'moss herbs pot bottles', by: 'runa', mine: "it's all got a use, and most of the uses are unpleasant" },
    { words: 'pack load', by: 'snorri', mine: "it goes to Hollowmere full, and it goes back full of something else" },
    { words: 'hearth kindling', by: 'una', mine: "it's swept, it's laid, and it's not to be poked by just anybody" },
    { words: 'sheep ewe ewes', by: 'herder', says: "they're %o, and they'll come if you stand still", mine: "they've all got names, and they all come to the wrong ones" },
    { words: 'fence pen hurdle', by: 'herder', says: "it's to keep the ewes in", mine: "it's to keep the ewes in, and they've not found the loose rail yet" },
    { words: 'deerhide hide hides pelt pelts making frame', by: 'hunter', says: "it's %o, and it's drying", mine: "it's scraped, and it wants a few days of wind" },
    { words: 'char fish rack', by: 'fisher', says: "they're %o, and they're split and hung to dry", mine: "they're split and hung, and the wind does the rest" },
    { words: 'log logs trunk', by: 'woodcutter', says: "they're %o, and they're waiting to be split", mine: "they're trimmed, and they're waiting to be split" },
    { words: 'charcoal barrow heap mound', by: 'burner', says: "it's %o. It's wood under turf, burning as slowly as it can", mine: "it's wood under turf, and it's to burn as slowly as I can make it" },
    { words: 'boulder menhir stone stones ore', by: 'stonecutter', says: "it's %o, and there's a square one inside it", mine: "it's half cut, and there's a square one inside it" },
    { words: 'cart barrow barrel', by: 'carter', says: "it's %o, and it goes down to Hollowmere full", mine: "it pulls to the left, and it goes down to Hollowmere full" },
    { words: 'cart barrel', by: 'keeper', says: "it's %o, and it came here full", mine: 'it came here full, and it can go for firewood when it likes' },
    { words: 'chain', says: "it was for stopping carts, and now it's for sitting on", mine: "it was for stopping carts, and now it's for sitting on" },
    { words: 'rota board', says: "it's the old tolls, and nobody pays them", mine: "it's the old tolls, and nobody pays them" },

    // What anybody has on.
    { words: 'apron', wears: 'apron', mine: "it's to keep one side of me clean, and it's losing" },
    { words: 'cloak', wears: 'cloak', mine: "it's been wet through more often than I have, and it's dried better" },
    { words: 'beard', wears: 'beard', mine: "it's warmer than a scarf, and I can't lose it" },

    // Whatever may stand anywhere.
    { words: 'woodpile', by: 'brekka ivar runa', says: "it's %o", mine: 'I split it myself, and it warms me twice' },
    { words: 'woodpile', by: 'nobody', says: "there's dead wood lying, and it's anybody's who'll pick it up" },
    { words: 'barrel', if: SNOW, says: "it's for water, and you've to break the top of it first", mine: "it's for water, and I've to break the top of it first" },
    { words: 'barrel', says: "it's for water, and the roof fills it", mine: "it's for water, and the roof fills it" },
    { words: 'fence rail rails', says: "somebody put it up to keep something in, and they're both gone" },
    { words: 'stool', says: "it's three legs, so it stands level on anything", mine: "it's three legs, so it stands level on anything" },
    { words: 'crowberry berry berries', says: 'you can eat them, and they want a frost on them first', mine: 'you can eat them, and they want a frost on them first' },
    { words: 'scarp', says: "it's sheer, and nobody's been up it. You go round by the gaps" },
    { words: 'chest', by: 'settled', says: "it was here before %n was, and whoever's it was hasn't asked for it", mine: "it was here before I was, and whoever's it was hasn't asked for it" },
    { words: 'carcass', says: "it was a deer, and something will be back for the rest of it" },
    { words: 'fox', says: 'it comes to see what there is, and goes off as if it had only been passing' },
    { words: 'cairn', says: "somebody piled it up, and everybody who goes by puts another on" },
    { words: 'tent', says: "it was put up by whoever was here before, and they left in a hurry" },
    { words: 'potion draught', says: "Runa makes them, and they're red, and they work" },

    // And anything else, by the kind of thing it is.
    { words: '#house', says: "it's %o", mine: "it's mine, and it keeps the weather out" },
    { words: '#house #stone #mound', says: 'it was here before anybody I know of' },
    { words: '#writing', says: "somebody took the trouble to cut it, so somebody meant it to be read" },
    { words: '#beast', says: "it's minding its own business, and so would I" },
    { words: '#plant', says: "it grows here, and it doesn't ask for much" },
    { words: '#vessel #cask', says: "it's to put things in, and there's nothing in it", mine: "it's to put things in" },
    { words: '#folk', says: "you'd do better to ask them than me" },
    { words: '#thing', says: "it's %o, and I'd ask %n", mine: "it's mine, and there's nothing the matter with it" },
    { words: '#thing', says: "it was here when I came, and it's nobody's that I know of" },
  ],
};
