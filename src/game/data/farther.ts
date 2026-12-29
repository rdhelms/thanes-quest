// What makes one far country's boxes, houses and robbers different from another's (see FartherDef):
// what people there had worth hiding, what is left behind in their houses, and what is called out by
// whoever has got there first. Things and places only. Fetched with what is under the ground (under.ts).

import type { FartherDef } from '../../engine/types';

export const farther: FartherDef = {
  goods: {
    tall: [
      { give: [['heartwood', 2]], say: 'two lengths of heartwood, oiled, and tied together with a good knot' },
      { give: [['trollknuckle', 1], ['potion', 1]], say: 'a knuckle as big as a loaf, wrapped in a great many cloths, and a red draught in case of the rest of it' },
      { give: [['pelt', 3], ['resin', 2]], say: 'three wolf pelts, and two lumps of resin to keep the moth out' },
      { give: [['ironarrows', 8], ['firearrows', 4]], say: 'twelve arrows, eight with iron on the end of them and four with pitch' },
      { give: [['bearskin', 1]], say: 'a bearskin, which has been folded by somebody very strong' },
      { give: [['glowcap', 3], ['potion', 2]], say: 'three glowcaps, pressed flat, and two red draughts' },
      { give: [['amber', 4]], say: 'four pieces of amber, each with half of something with legs in it' },
      { give: [['heartwood', 1], ['smokedmeat', 3]], say: 'a length of heartwood, and three strips of smoked meat rolled round it' },
      { give: [['hareskin', 4]], say: 'four hareskins, sewn together into something that was going to have sleeves' },
      { give: [['snare', 4], ['tackle', 1]], say: 'four snares, and a hook and line for anything they had missed' },
      { give: [['pelt', 1], ['nails', 2]], say: 'two bags of nails, rolled up in a wolf pelt to stop them talking' },
      { give: [['moss', 3], ['lichen', 2]], say: 'red moss and wolf\'s-beard, dried, sorted, and labelled in the wrong order' },
      { give: [['cloth', 2]], say: 'two lengths of green cloth, for somebody who had not wanted to be seen' },
      { give: [['glowcap', 2], ['torch', 2]], say: 'two torches and two glowcaps. Somebody did not trust the torches' },
    ],
    broken: [
      { give: [['eiderdown', 2]], say: 'eiderdown, a great deal more of it than seemed possible, and it goes on coming out' },
      { give: [['pikejaw', 1], ['tackle', 1]], say: 'the jaw of a black pike, and the hook it was caught on, bent straight' },
      { give: [['char', 4], ['cloth', 1]], say: 'four char in salt, and the good cloth they were wrapped in' },
      { give: [['quilt', 1]], say: 'an eiderdown quilt, rolled up as small as a loaf' },
      { give: [['rimeice', 2], ['potion', 1]], say: 'two pieces of rime ice that have never once thought of melting, and a red draught' },
      { give: [['amber', 4], ['tackle', 1]], say: 'four pieces of amber, drilled for sinkers, and a hook and line to go with them' },
      { give: [['cloth', 2], ['nails', 3]], say: 'two bolts of sailcloth and three bags of ship\'s nails' },
      { give: [['ironarrows', 6], ['eiderdown', 1]], say: 'six iron arrows, packed in eiderdown so as not to rattle' },
      { give: [['reed', 4], ['brewpot', 1]], say: 'a little iron pot, and four reed roots inside it, tied like asparagus' },
      { give: [['smokedmeat', 4]], say: 'four strips of smoked eel, if it is eel, in a reed basket' },
      { give: [['glowcap', 3]], say: 'three glowcaps, dried, in a stocking' },
      { give: [['feather', 4], ['ironarrows', 4]], say: 'four arrows, and enough goose feathers to make forty' },
      { give: [['nails', 4]], say: 'four bags of nails, greased, every one of them a different length' },
      { give: [['deerhide', 2], ['resin', 1]], say: 'two hides, cut to the shape of a very small boat, and the resin to seal it' },
    ],
    bare: [
      { give: [['stariron', 1]], say: 'one lump of iron the size of a fist, pitted all over like an orange, and too heavy to be from here' },
      { give: [['shedantler', 2]], say: 'two shed antlers, fitted together like spoons' },
      { give: [['pinion', 1], ['feather', 3]], say: 'the feather of a fell eagle, as long as your arm, and some smaller ones that look ashamed of themselves' },
      { give: [['starwort', 3], ['potion', 1]], say: 'three heads of starwort, dried, and a red draught' },
      { give: [['ironarrows', 12]], say: 'twelve iron arrows, every one of them straight' },
      { give: [['foxpelt', 1], ['mittens', 1]], say: 'a fox pelt, and a pair of fur mittens folded inside it' },
      { give: [['ore', 4]], say: 'four lumps of iron-stone, which explains the weight' },
      { give: [['wolfcloak', 1]], say: 'a wolfskin cloak, folded fur side in' },
      { give: [['firewood', 3]], say: 'three armfuls of firewood. Out here that is worth hiding' },
      { give: [['pelt', 2], ['hareskin', 2]], say: 'two wolf pelts and two hareskins, flat as paper' },
      { give: [['cloth', 1], ['snare', 2]], say: 'a length of grey felt, and two snares' },
      { give: [['ewecheese', 3]], say: 'three round cheeses, as hard as the box' },
      { give: [['shedantler', 1], ['tackle', 1]], say: 'a shed antler, half of it already made into fish-hooks' },
      { give: [['stariron', 1], ['nails', 1]], say: 'one lump of star-iron, and one bag of nails that has stuck itself to it' },
    ],
    black: [
      { give: [['blackglass', 4]], say: 'four pieces of black glass, and a glove to pick them up with that has seen better days' },
      { give: [['glassarrows', 8]], say: 'eight arrows headed with black glass, point down in a pot of ash' },
      { give: [['cinderheart', 1]], say: 'something the size of an egg, in a clay pot with a lid on. It is still warm' },
      { give: [['wormtooth', 1]], say: 'one tooth, as long as your hand' },
      { give: [['firearrows', 10]], say: 'ten fire arrows. The box is singed on the inside' },
      { give: [['potion', 3]], say: 'three red draughts, and the straw for a fourth' },
      { give: [['ore', 3], ['blackglass', 2]], say: 'three lumps of iron-stone and two pieces of black glass, rolled in a wet hide that is now a dry one' },
      { give: [['amber', 3], ['potion', 1]], say: 'three pieces of amber that have run together, and a red draught' },
      { give: [['nails', 3], ['ore', 1]], say: 'three bags of nails, still a little soft, and the lump the next ones were to come from' },
      { give: [['smokedmeat', 3], ['firearrows', 4]], say: 'three strips of meat, very well smoked, and four fire arrows, which may be how' },
      { give: [['firepot', 2]], say: 'two fire pots, packed in wool, by somebody with a steady hand' },
      { give: [['brewpot', 1], ['starwort', 2]], say: 'an iron pot, and two heads of starwort in it' },
      { give: [['cloth', 2]], say: 'two lengths of black cloth. They were not black to begin with' },
      { give: [['deerhide', 1], ['blackglass', 3]], say: 'three splinters of black glass, sewn into a deer hide by somebody who did it only once' },
    ],
    // What somebody was carrying, who could not carry it any further.
    fled: [
      { give: [['mittens', 1], ['smokedmeat', 2]], say: 'fur mittens, on a string to go through the sleeves, and two strips of smoked meat' },
      { give: [['cloth', 2]], say: 'a good dress, folded between two clean sheets' },
      { give: [['potion', 2]], say: 'two red draughts, and a spoon' },
      { give: [['quilt', 1]], say: 'a quilt, with a name sewn in each corner. They are four different names' },
      { give: [['ewecheese', 2]], say: 'two round cheeses, and the mould to make more' },
      { give: [['nails', 3]], say: 'three bags of nails, a latch, and two hinges: all you need for a house but the house' },
      { give: [['amberbead', 1]], say: 'a bead of amber on a thong, in a box, in a sock, in another sock' },
      { give: [['starwort', 3]], say: 'seeds, in twists of paper with a drawing on each, and what last year\'s came to, dried' },
      { give: [['tackle', 1], ['char', 3]], say: 'a hook and line, and three char that had met it' },
      { give: [['deerhide', 2]], say: 'two deer hides, chalked out for a pair of very small boots' },
    ],
  },
  boxes: {
    icebox: {
      fled: [
        'A small box, frozen into a hummock of grey ice, with a strap to go over one shoulder.',
        'A drawer, frozen into a hummock of grey ice. It is only the drawer. Somebody nailed a board over it, and ran.',
        'A child\'s toy chest, frozen into a hummock of grey ice, with a row of ducks painted round it. One of the ducks has a hat.',
        'A bread box, frozen into a hummock of grey ice, tied up with a belt.',
        'Half a cradle, with a lid pegged on, frozen into a hummock of grey ice.',
      ],
      tall: [
        'A box, frozen into a hummock of grey ice at the root of a tree. The tree has begun to grow round one corner of it.',
        'A long box, hollowed out of one log, frozen into a lump of old ice. There are needles all through the ice, like something set in glass.',
        'A chest with a bark lid, frozen into a hummock. Something with large hands has tried to get at it, and has left the marks of its nails, and gone away again.',
      ],
      broken: [
        'A fishing box, frozen into a hummock of clear green ice. You can read the maker\'s mark through it, if it is a mark, and not a weed.',
        'A sea-chest, with rope for handles, a hundred miles from any sea. The mere has come up over it once and set.',
        'A keg, on its side, in a hump of ice with bubbles in it. Every bubble is stopped half way up.',
      ],
      bare: [
        'A pack-saddle box, frozen to the bare rock under a skin of ice that the wind has polished until it shines.',
        'A box, with stones piled on the lid to keep it from blowing away. Then the ice came, and saw to that.',
        'A flat box under a hump of ice as clear as a window. All the snow has been blown off it. It must be visible for miles, to anybody with a reason to be here.',
      ],
      black: [
        'A box in a hummock of black ice. The ice is full of ash, in rings, one to a winter.',
        'An iron box, in a hump of ice as dark as a bottle. It was hot when it was put down: it has sunk in a hand deep, and then been frozen there.',
        'A clay-covered chest, stuck in grey ice. The ground on one side of it is warm. The ice is all on the other.',
      ],
    },
    bundle: {
      tall: ['A bundle, tied up in bark, hangs from a bough a good deal higher than anybody hangs things for fear of wolves. Something else, then.', 'A sack hangs from a pine bough on a chain. The chain has been bitten.'],
      broken: ['A net hangs from a pine bough with something rolled up in it, and small bells sewn round the edge, all of them frozen.', 'A bundle in sailcloth hangs from a pine bough, and is tied up there with a knot that only sailors do.'],
      bare: ['A bundle of hide hangs in the one pine for miles about, wound round and round the bough by the wind until the cord is as short as your hand.', 'A bundle hangs from a pine bough with a flat stone tied under it, to keep it from flying.'],
      black: ['A bundle hangs in a scorched pine, on a wire. There are the ends of two burnt cords beside it. Somebody learned.', 'A clay pot, slung in a net, hangs from the bough of a dead pine. Ash has settled on its lid like snow.'],
    },
    sunk: {
      tall: ['There is a log sledge under the ice here, on the bottom, with a box chained to it. It was a very big sledge. The ice was not thick enough for it, and somebody had to be the one to find that out.'],
      broken: ['There is a boat under the ice here, on the bottom, the right way up, with a box in it. A long black shape goes over it, slowly, and turns, and goes over it again.', 'There is a sledge under the ice here, and a box lashed to it, and another sledge a little further down, on the same line.'],
      bare: ['There is a sledge with a sail under the ice here, on the bottom, and a box lashed to it. It must have been going at a great rate.'],
      black: ['There is a cart under the ice here, on the bottom, and a box in it, and warm water coming up in a string of bubbles from under one wheel.'],
    },
    store: {
      tall: ['A heap of stones, each as much as you could lift. The top ones are a good deal bigger than that. Whoever put them there had help, or knuckles.', 'A heap of mossy stones between the roots of two trees, fitted close.'],
      broken: ['A heap of round stones, all from the bottom of the mere, on a shore with no other stones on it.', 'A heap of stones, with reeds stuffed in the cracks and frozen there.'],
      bare: ['A heap of flat stones, laid like the scales of a fish, so that the wind gets no purchase on it.', 'A heap of stones, each as much as you could lift, in a country that has nothing else. You very nearly took it for more of the same.'],
      black: ['A heap of black stones that ring when you touch them. The snow has melted off one side.', 'A heap of slag and stones, fitted close, and daubed with clay that has baked hard.'],
    },
  },
  greats: {
    iceship: [
      [['quilt', 1], ['cloth', 2], ['nails', 3]],
      [['ironarrows', 12], ['amber', 3], ['cloth', 1]],
      [['longsword', 1], ['potion', 2], ['cloth', 1]],
      [['eiderdown', 2], ['pelt', 3], ['nails', 2]],
      [['mail', 1], ['potion', 1], ['nails', 3]],
    ],
    ruinfort: [
      [['ironarrows', 6], ['potion', 2]],
      [['firearrows', 8], ['wolfcloak', 1]],
      [['ore', 4], ['potion', 1]],
      [['ironarrows', 12], ['smokedmeat', 3]],
    ],
  },
  dress: {
    tall: { of: 'floor', layer: 'planks', look: 'The floor is laid with split pine from end to end. There was no shortage of it.' },
    broken: { of: 'floor', layer: 'twigs', look: 'Reeds are strewn on the floor, a hand deep, as they are in every house by the meres.' },
    bare: { of: 'walls', layer: 'hangings', ramp: 'grey', look: 'Grey felt, with horses worked into it, hangs right round the walls to keep the wind out, and now and then it breathes.' },
    black: { of: 'walls', layer: 'boards', look: 'The walls are boarded, and every nail-head in them has been covered with clay, so as not to be touched when they are hot.' },
  },
  houses: {
    tall: [
      {
        form: 'stump', empty: 'The stump of a tree, as wide as a house, because it is one. There is a door in it. No smoke.',
        cold: 'Your stump: hollow, dry, and with a door that shuts. Nobody has lit the fire.', lit: 'Your stump, with smoke going up out of it. From a little way off the tree looks to be only resting.',
        walls: { look: 'The walls are all one piece, and have rings. Somebody has counted them as far as the bed, and written nine hundred, and stopped.' },
      },
      {
        form: 'aframe', empty: 'A house that is all roof, steep enough for the snow to give up on. Two carved heads look out from the top of it. One is a wolf. The other was going to be.',
        cold: 'Your house, all roof, with two carved heads at the top looking opposite ways. No smoke. Nobody has lit the fire.', lit: 'Your house, all roof, with smoke coming out between the two carved heads as if they had been talking.',
        walls: { look: 'The walls lean in until they meet. You can stand up in the middle, and you learn quickly where the middle is.' },
      },
      {
        form: 'loft', empty: 'A house with a bigger one on top of it, and a row of arches cut in that. Nothing that gnaws could get up there. Nothing has lit a fire, either.',
        cold: 'Your house, the top wider than the bottom, and dark behind all its arches. Nobody has lit the fire.', lit: 'Your house, with a light behind the arches upstairs, and smoke going up over the trees.',
        walls: { look: 'The logs are squared, and fit so well that there is no moss in them. A beam goes round halfway up, for whoever is overhead to stand on.' },
      },
    ],
    broken: [
      {
        form: 'boat', empty: 'A boat, upside down, on walls. It must have been a good boat once, to be worth living under. The snow is up to where its name would be.',
        cold: 'Your boat, upside down, with a door in it. No smoke. Nobody has lit the fire.', lit: 'Your boat, upside down, and smoking. A sailor would send for help.',
        walls: { look: 'It is a boat from inside, the ribs and all, and it ticks when the wind gets up, as if it had been put back in the water.' },
      },
      {
        form: 'reed', empty: 'A round house of reeds, in a cone, lifted over the door like an eyebrow. It looks surprised to see you. There is no smoke.',
        cold: 'Your house of reeds, round and tight. No smoke. Nobody has lit the fire.', lit: 'Your house of reeds, with smoke coming through the top of it, as it is meant to, and not through the rest.',
        walls: { look: 'The walls are reeds, bound in with rope, an arm thick. They whisper a little, all the time, about nothing.' },
      },
    ],
    bare: [
      {
        form: 'turf', empty: 'A hump in the ground, with a door in it. The wind goes over it without noticing. Nobody has lit a fire in there this winter.',
        cold: 'Your hump in the ground. The grass on the roof has come through the snow. Nobody has lit the fire.', lit: 'Your hump in the ground, with smoke coming out of it, and the snow gone thin on the roof where the fire is.',
      },
      {
        form: 'hive', empty: 'A house of stones and nothing else, each course a little further in than the last, until they met. It has no fire, no roof-beam, and no reason to fall down.',
        cold: 'Your house of stones. It will be here after you. Nobody has lit the fire.', lit: 'Your house of stones, with smoke coming out where the last one was left off.',
        walls: { look: 'The walls are stones, laid dry, and go in over your head a hand at a time until there is no more room to. Nothing is holding them up but each other.' },
      },
    ],
    black: [
      {
        form: 'pillars', empty: 'The black pillars stand close here, and somebody has found four with a room between them and put a door in the gap. There is no light in the cracks.',
        cold: 'Your house among the pillars. There is no light in the cracks of it. Nobody has lit the fire.', lit: 'Your house among the pillars, with firelight in the cracks. It looks as though the hill were about to do something.',
        walls: { look: 'The walls are black pillars, six-sided, every one, as if they had been ordered. They are warm to the hand.' },
      },
      {
        form: 'kiln', empty: 'A kiln, for pots, as tall as a tower and the shape of a bottle. The door is a house door. It has not been fired this winter, for pots or anything else.',
        cold: 'Your kiln, shaped like a bottle, with a door in it. Nobody has lit the fire.', lit: 'Your kiln, smoking from the neck. Anybody would think you were being baked.',
        walls: { look: 'The walls are brick, glazed all over where a thousand pots were fired, and in some lights you can see yourself in them, going up.' },
      },
    ],
  },
  huts: {
    tall: [
      {
        look: 'Glowcaps have come up through the floor in a ring, as if they were having a meeting.', props: [{ t: 'glowcaps', x: 206, y: 138, w: 40 }],
        nouns: ['glowcap'], x: 206, y: 138, thing: 'A ring of glowcaps, growing up through the beaten floor. The light of them moves about on the ceiling.', give: [['glowcap', 4]], took: 'You pick them, one after another, and the room gets darker by a glowcap at a time.',
      },
      {
        look: 'Wolf pelts lie in a heap by the bed.', props: [{ t: 'pelts', x: 236, y: 130, h: 3 }],
        nouns: ['pelt'], x: 236, y: 132, thing: 'Wolf pelts, stacked by the bed. They have been well cured, and nobody has come for them.', give: [['pelt', 3]], took: 'You roll up the pelts. There were three good ones. The one underneath belongs to the mice now.',
      },
      {
        look: 'A boar-spear hangs over the hearth, and there is a row of notches cut in the log under it, and one very deep notch at the end.', props: [{ t: 'arms', x: 170, y: 42, v: 'spear', z: 97 }],
        nouns: ['spear'], x: 170, y: 116, thing: 'A boar-spear, with a crosspiece, hung where a tall person could reach it in the dark.', give: [['spear', 1], ['heartwood', 1]], took: 'You lift down the spear. Behind it, on the same two pegs, is a length of heartwood that was going to be the next one.',
      },
      {
        look: 'Three kegs stand by the wall, and the whole house smells of pine.', props: [{ t: 'barrel', x: 232, y: 120 }, { t: 'barrel', x: 249, y: 124 }, { t: 'barrel', x: 240, y: 134 }],
        nouns: ['resin', 'barrel'], x: 238, y: 130, thing: 'Kegs of pine resin, yellow and hard as horn, with arrows stood in one of them up to the feathers.', give: [['firearrows', 6], ['resin', 3]], took: 'You break the arrows out, and three good lumps of resin come with them. The kegs you leave. They would take a horse, and a horse would have sense.',
      },
      {
        look: 'The floor is ankle deep in wood chips, and there is wood stacked by the bed.', props: [{ t: 'woodpile', x: 224, y: 120, seed: 5, v: 'dry' }],
        nouns: ['heartwood'], x: 238, y: 122, thing: 'Not firewood. Heartwood, split to one length, with a charcoal line down each piece where it was going to be a bow.', give: [['heartwood', 2]], took: 'Most of it has split along the line, and not where it was meant to. Two pieces have not. You take those.',
      },
    ],
    broken: [
      {
        look: 'Mussel shells are heaped along the wall as high as the bed.', props: [{ t: 'shellheap', x: 240, y: 134, w: 40 }],
        nouns: ['shell'], x: 236, y: 136, thing: 'Mussel shells, a winter\'s worth, all of them empty. Something yellow has rolled down between them.', give: [['amber', 3]], took: 'You go through the shells with both hands. Three pieces of amber, and a smell that you will have with you for a day or two.',
      },
      {
        look: 'Split fish hang from the rafters, as hard as boards.', props: [{ t: 'hang', x: 130, y: 22, h: 4, v: 'meat' }, { t: 'hang', x: 146, y: 22, h: 6, v: 'meat' }],
        nouns: ['char'], x: 146, y: 116, thing: 'Char, split and hung in the smoke, until the smoke stopped. The cold has done the rest.', give: [['char', 4]], took: 'You take down four of the fish. They knock together like firewood.',
      },
      {
        look: 'Two sacks stand by the wall, tied at the neck, and so light that they have moved about by themselves.', props: [{ t: 'sacks', x: 244, y: 130 }],
        nouns: ['eiderdown'], x: 240, y: 132, thing: 'Two sacks of eiderdown. You put a hand in one, and it is like putting your hand in nothing, and the nothing is warm.', give: [['eiderdown', 2]], took: 'You take the eiderdown. There is some in the air for a long time after.',
      },
      {
        look: 'Somebody has been cutting up a sail for rugs. One is down, and the rest of the sail is under it.', props: [{ t: 'rug', x: 206, y: 144, w: 26, h: 7 }],
        nouns: ['cloth'], x: 206, y: 142, thing: 'Good red sailcloth, a great deal of it, and a pair of shears frozen to the floor.', give: [['cloth', 3]], took: 'You roll up what has not been cut yet. It comes to three good lengths. The shears stay where they are.',
      },
      {
        look: 'A keg stands by the bed, with something\'s jaws propped open over it like a trap.', props: [{ t: 'barrel', x: 240, y: 122 }],
        nouns: ['pikejaw', 'barrel'], x: 240, y: 124, thing: 'The jaw of a black pike, set over the keg to keep people\'s hands out of it. There is nothing in the keg. It must have been a very good idea at the time.', give: [['pikejaw', 1], ['tackle', 2]], took: 'You take the jaw, carefully, from behind. Two hooks and their lines are hung on the teeth.',
      },
    ],
    bare: [
      {
        look: 'Half the bed is a nest. Something with wings has had this house since.', props: [{ t: 'pellets', x: 214, y: 136, w: 26 }],
        nouns: ['pellet'], x: 214, y: 138, thing: 'Grey pellets, each as big as a loaf, under the place where the nest comes over the edge of the bed; and feathers, some of them as long as your arm.', give: [['pinion', 1], ['feather', 3]], took: 'You leave the pellets, and go through the nest. One great pinion, and three good bunches of feathers.',
      },
      {
        look: 'A shield hangs over the hearth with a dent in the middle of it as big as a fist.', props: [{ t: 'shield', x: 170, y: 42, r: 9, z: 97 }],
        nouns: ['shield'], x: 170, y: 116, thing: 'A round shield. The dent has a little iron left in the bottom of it, black, and pitted like an orange.', give: [['shield', 1], ['stariron', 1]], took: 'You lift the shield down, and what made the dent drops out of the back of it, on your foot. It is star-iron. It has come a long way to do that.',
      },
      {
        look: 'Stones are piled against the door on the inside, and a quiver hangs over it.', props: [{ t: 'boulder', x: 112, y: 130, r: 8, seed: 7, ramp: 'stone' }, { t: 'arms', x: 88, y: 30, v: 'bow' }],
        nouns: ['bow'], x: 92, y: 118, thing: 'An old bow, cracked through by the frost, and a quiver hung beside it with the arrows still in.', give: [['ironarrows', 12]], took: 'The bow comes to pieces in your hand. The arrows are as good as the day they were made. Twelve of them, and iron on every one.',
      },
      {
        look: 'Fox pelts are laid along the foot of the wall, where the draught comes in.', props: [{ t: 'pelts', x: 232, y: 128, h: 2 }],
        nouns: ['foxpelt'], x: 232, y: 130, thing: 'Fox pelts, laid nose to tail along the bottom log to keep the wind out. They have not kept it out.', give: [['foxpelt', 2], ['feather', 2]], took: 'Two of them are as good as new. They were stuffed with feathers, and you have those as well. The wind comes in to see what you are doing.',
      },
      {
        look: 'White flowers hang from the rafters in bunches, dry, and turning a little.', props: [{ t: 'hang', x: 146, y: 22, h: 5, v: 'herbs' }, { t: 'hang', x: 132, y: 22, h: 4, v: 'herbs' }],
        nouns: ['starwort'], x: 142, y: 116, thing: 'Starwort, hung up to dry by somebody who knew to pick it on a clear night. It still has a little of the light in it.', give: [['starwort', 4]], took: 'You take down four heads that have not gone to dust.',
      },
    ],
    black: [
      {
        look: 'The hearth has been used for something hotter than soup, and what ran out of it has set on the floor.', props: [{ t: 'slagheap', x: 214, y: 138, w: 30 }],
        nouns: ['slag'], x: 214, y: 138, thing: 'Slag, in a tongue, from the hearth to the middle of the floor. There are good black splinters in it.', give: [['ore', 2], ['blackglass', 3]], took: 'You kick the slag apart. Two lumps of iron-stone that had not got round to melting, and three pieces of black glass.',
      },
      {
        look: 'A longsword hangs over the hearth, and everything else in the room has been turned to face the other way.', props: [{ t: 'arms', x: 170, y: 31, v: 'longsword', z: 97 }],
        nouns: ['longsword'], x: 170, y: 116, thing: 'A steel longsword, blued along one edge by a fire that was not in this hearth.', give: [['longsword', 1], ['potion', 1]], took: 'You take it down. There was a red draught on the ledge behind it, which is where you would keep one too.',
      },
      {
        look: 'A row of little clay pots stands along the wall, each with a stone on its lid.', props: [{ t: 'barrel', x: 236, y: 122 }, { t: 'barrel', x: 252, y: 126 }],
        nouns: ['pot'], x: 240, y: 128, thing: 'Clay pots, by the kegs, and a stone on every lid. One of the stones is warm.', give: [['cinderheart', 1], ['firearrows', 6]], took: 'Ash; ash; six fire arrows, points down; ash; and in the last one a cinder-heart, still going. You put its lid back on before you pick it up.',
      },
      {
        look: 'A black rock as big as a sheep stands in the middle of the floor, and the floor is burnt all round it. It did not come in by the door.', props: [{ t: 'boulder', x: 206, y: 144, r: 19, seed: 4, ramp: 'metal' }],
        nouns: ['boulder'], x: 206, y: 146, thing: 'It is glass right through. It has cracked in the cold, and there are pieces standing out from it that would come away in the hand.', give: [['blackglass', 4]], took: 'Four pieces come away. The rest of it says, in a small clear voice, that it would sooner stay as it is.',
      },
      {
        look: 'Meat hangs in the rafters, black, and as neat as washing.', props: [{ t: 'hang', x: 130, y: 22, h: 4, v: 'meat' }, { t: 'hang', x: 146, y: 22, h: 6, v: 'meat' }],
        nouns: ['smokedmeat'], x: 142, y: 116, thing: 'Smoked meat. Nobody has had to light a fire for it: the smoke comes up through the floor, and has been doing so ever since.', give: [['smokedmeat', 5]], took: 'You take down five strips. They taste of thunder.',
      },
    ],
  },
  keep: {
    roof: [
      '"Full up," says one of them from the doorway. "Try the next house. It\'s only nine miles." Go round, and they will let you.',
      '"We drew lots for the bed," one of them calls, "and we\'re not doing it again." Keep your distance, and they will keep theirs.',
      'There is smoke at the roof-hole, and swords leaning by the door. "It\'s a small house," says whoever is nearest to them. "It feels smaller all the time." Go round.',
      '"You can have the outside," says a voice, and there is some laughing. "All of that\'s yours. As much as you like." Keep to it, and nobody will stir.',
      'A reaver on the woodpile holds up a hand, flat, like somebody stopping a cart. He does not say anything. He does not take it down until you have started to go round.',
      '"Wipe your feet," says one of them, and picks up an axe. It does not seem to be an invitation. Go round.',
      '"Did you bring any food?" somebody calls. There is a wait. "Then no." Go by at a distance, and they will let you.',
      'They have seen you already, and gone to stand where they stand for this. It is done without a word. They have been here for some time. Go round, and they will sit down again.',
      '"That door," says one of them, pointing with a knife, "opens for us." He points out who he means. It does not take long, and you are not in it. Go round.',
      '"Nobody\'s home," says the reaver in the doorway. He thinks about it. "Nobody you\'d like." Keep your distance, and they will keep theirs.',
      'Somebody is singing in the house, not well, and stops. "Come any nearer," says the same voice, "and I\'ll start again." There is the sound of a sword being picked up. Go round.',
      '"We found it," calls one of them. "It was empty. It\'s not empty now." That appears to be the whole of the law on it. Go round, and they will let you.',
      'There is a line kicked in the snow, all the way round the house. A reaver is walking along it with a spear over his shoulder. He looks at you, and at the line. Stay on your side.',
    ],
    ruin: [
      '"Mind the wall," says one of them, sitting on it. "It falls on people. We help it." Go round, and it will not come to that.',
      'There are reavers among the stones, out of the wind, and one of them shakes his head at you, slowly, from side to side. Go round.',
      '"It\'s taken," calls a voice from behind the stones. "All of it. Even the bit with no roof." That is all of the bits. Keep your distance, and they will keep theirs.',
      '"There\'s treasure in here," says one of them. "We\'re it." Somebody groans. They all pick up their swords. Go round.',
      'Something knocks twice on stone, and is answered, twice, from the other side of the ruin. There are more of them than you can see. Go round, and you need not find out how many.',
      '"Lovely old place," says one of them. "Full of history. Do you want to be in it?" Go round, and they will let you.',
      'A reaver looks at you through what used to be a window, with his arms on the sill, like somebody at home. "Not today," he says. Go round.',
      '"One step," says somebody among the stones. "I\'ve a bet on it." Nobody says which way the bet goes. Keep your distance.',
      '"We don\'t want any," calls one of them, before you have said a word. Keep going, by the outside, and they will leave it at that.',
      'One of them is asleep in the open, and the rest are taking turns to drop snow on him. They all stop when they see you. Go round, and they will get back to it.',
      '"Who\'s that?" says a voice. "Nobody," says another. "Tell him to go round, then." "Go round!" It seems the best thing all about.',
    ],
    camp: [
      '"Fire\'s full," says the reaver nearest to you, without turning his head. There is a sword across his knees. Go round.',
      'They have a pot on, and all of them look at it, and then at you, and it is quite clear which they would sooner share. Go round, and nobody will get up.',
      '"Password," says one of them. He waits. "There isn\'t one," he says. "That\'s how we know." Go round.',
      'Nobody by the fire looks up. A knife goes into the log between the two of you, and stays there, shivering. It was a very good throw. Go round.',
      '"I\'d get up," says a reaver by the tents, "but I\'ve only just got warm. Don\'t make me." Keep your distance, and they will keep theirs.',
      '"You\'re letting the cold in," one of them calls. There is no door. There are no walls. There are a good many swords. Go round.',
      'One of them is asleep with his boots on. The others look at him, and at you, and put their fingers to their lips; and with the other hand they pick up their axes. Go round, quietly.',
      '"Friend or enemy?" calls one of them; and another says "We haven\'t got any friends, Orm," and there is a silence. "Go round, then," says Orm.',
      'There is a row of boots by the fire, drying, and a row of reavers behind them, in their socks, with their swords out. They would clearly rather not. Go round.',
      '"This is the last fire for a long way," says one of them. "We\'d know. We put out the others." Keep your distance, and they will keep theirs.',
    ],
  },
};
