// The countries beyond the first wall, one inside each march, and the great landmarks that stand in them.

import type { FrontierDef, GreatDef, RegionDef } from '../../engine/types';

export const countries: RegionDef[] = [
  {
    name: 'The Tall Woods', look: 'tall', odds: { pines: 58, deadwood: 10, open: 9, mere: 9, crags: 8 },
    ground: { pines: ['floor', 'floor', 'litter'] },
    into: 'The trees are bigger here. This is the edge of the Tall Woods.',
    greats: ['greatfir', 'stonehead', 'ruinfort'],
    names: {
      pines: {
        first: ['The Tall', 'The Dim', 'The Pillared', 'The Mossy', 'The Hushed', 'The Resin', 'The Woodpecker', 'The Marten', 'The Elk', 'The Green', 'The High', 'The Elder', 'The Straight', 'The Needle', 'The Capercaillie', 'The Lynx'],
        second: ['Timber', 'Aisle', 'Rows', 'Nave', 'Trunks', 'Dark', 'Roof', 'Columns', 'Colonnade', 'Masts', 'Shade'],
      },
    },
    // The trees keep the wind off, and most of what falls.
    bite: 0.85, sky: { wind: ['overcast', 70], blizzard: ['heavy', 100], heavy: ['snow', 50] },
    live: [{ kind: 'elk', in: { pines: 0.35, deadwood: 0.3, open: 0.2, mere: 0.3 }, n: [1, 2] }],
    opens: {
      pines: [
        'Trunks go up into the dark like the legs of something.', 'Great firs, a long way apart, and brown needles between them.', 'It is dim under here, and it smells of resin.',
        'The boughs meet overhead, and the snow has stayed up there with them.', 'One of the big trees has come down. It lies across half the wood.', 'Big trees. Your voice comes back from them a little late.',
        'A lane between two rows of trunks, as straight as if somebody had meant it.', 'Under these trees it might be any time of day.',
      ],
    },
  },
  {
    name: 'The Thousand Meres', look: 'broken', odds: { mere: 56, pines: 14, open: 16, deadwood: 6, crags: 6 },
    into: 'There is more ice than ground from here on. These are the Thousand Meres.',
    greats: ['iceship', 'greatfall', 'ruinfort'],
    names: {
      mere: {
        first: ['Eider', 'Pike', 'Sedge', 'Bittern', 'Rush', 'Long', 'Little', 'Crooked', 'Teal', 'Goose', 'Eel', 'Mist', 'Fog', 'Withy', 'Splinter', 'Smoke', 'Shallow', 'Nameless', 'Sister', 'Bent', 'Marsh', 'Swan', 'Perch', 'Alder', 'Cold'],
        second: ['Broad', 'Eye', 'Tarn', 'Neck', 'Reach', 'Holm', 'Arm', 'Sound', 'Bay', 'Lagoon', 'Skerry', 'Ford', 'Loop', 'Mirror', 'Ait'],
      },
    },
    // Wherever there is this much water, frozen or not, there is fog.
    bite: 1, sky: { overcast: ['fog', 55], snow: ['fog', 35], wind: ['fog', 25] },
    live: [{ kind: 'eider', in: { mere: 0.6, open: 0.15 }, n: [3, 6], hours: [0.94, 0.62] }],
    opens: {
      mere: [
        'Ice, then a spit of land you could jump across, then ice.', 'A mere, and past the end of it another.', 'Reeds, frozen stiff, and flat grey ice as far as they let you see.',
        'You are on ice again, and not sure when that happened.', 'Little humps of ground stand up out of the ice, each with its own tuft of grass.', 'A long mere, bent round the land like an arm.',
        'Black ice, and a whole forest of reeds shut up in it.', 'More ice. Something has left a line of small round holes along the edge.',
      ],
    },
  },
  {
    name: 'The Bare Fells', look: 'bare', odds: { open: 58, crags: 30, mere: 8, deadwood: 4 },
    ground: { open: ['moor', 'moor', 'ribbed'], crags: ['moor', 'stones'], ruin: ['moor', 'stones'], camp: ['moor'], steading: ['moor'], shrine: ['moor'] },
    into: 'The trees give up here, and the wind does not. These are the Bare Fells.',
    greats: ['rockarch', 'giantribs', 'ruinfort'],
    names: {
      open: {
        first: ['The Brown', 'The Scoured', 'The High', 'The Reindeer', 'The Plover', 'The Curlew', 'The Bald', 'The Rolling', 'The Loud', 'The Thin', 'The Upper', 'The Combed', 'The Kite', 'The Lichen', 'The Tussock', 'The Treeless', 'The Flayed', 'The Whistling'],
        second: ['Fell', 'Moor', 'Rigg', 'Heath', 'Brow', 'Back', 'Slope', 'Upland', 'Rise', 'Ridge', 'Down', 'Pasture', 'Swell', 'Common'],
      },
    },
    // Nothing stands between here and wherever the wind comes from.
    bite: 1.25, sky: { clear: ['wind', 45], overcast: ['wind', 55], fog: ['wind', 60], heavy: ['blizzard', 35] },
    herd: { kind: 'reindeer', feed: ['open'], shelter: ['crags', 'open'], odds: 0.4, n: [4, 6] },
    opens: {
      open: [
        'Bare fell, and the wind on it like a hand in your back.', 'Moor, brown and wide, with nothing on it to hide behind.', 'The ground goes up a little, and down a little, and does nothing else until the sky.',
        'Grass, laid flat, all pointing the same way.', 'A long bald hill, and another behind it.', 'You can see everything from here, and there is nothing to see.',
        'Stones and thin turf. The wind has taken anything that was loose.', 'High moor. Your cloak would like to be somewhere else.',
      ],
      crags: [
        'Rock comes up through the moor here, and the wind makes a noise in it.', 'Bare crags, with yellow lichen on the side away from the weather.', 'Tumbled rock. It is out of the wind on one side, and that is worth something.',
        'A knuckle of rock, standing up out of the turf.', 'Stones the size of carts, with grass between.',
      ],
    },
  },
  {
    name: 'The Cinder Country', look: 'black', odds: { open: 34, crags: 32, deadwood: 28, mere: 6 },
    ground: { open: ['ash', 'cinders'], crags: ['cinders', 'ash'], deadwood: ['ash', 'cinders'], mere: ['ash'], ruin: ['cinders', 'ash'], camp: ['ash'], steading: ['ash'], shrine: ['ash'] },
    into: 'The snow is grey here, and the ground under it is warm. This is the Cinder Country.',
    greats: ['kettle', 'glassspires', 'fallenstar'],
    names: {
      open: {
        first: ['The Grey', 'The Warm', 'The Cinder', 'The Ashen', 'The Smoking', 'The Sulphur', 'The Coal', 'The Breathing', 'The Burnt', 'The Scorched', 'The Black', 'The Sooty', 'The Ember', 'The Bitter'],
        second: ['Flat', 'Hearth', 'Grate', 'Pan', 'Apron', 'Plain', 'Drift', 'Bed', 'Floor', 'Waste', 'Field', 'Barrens'],
      },
      crags: {
        first: ['The Black', 'The Stacked', 'The Six-Sided', 'The Clinker', 'The Slag', 'The Charred', 'The Basalt', 'The Steaming', 'The Cooled', 'The Iron', 'The Chimney', 'The Kiln'],
        second: ['Posts', 'Pillars', 'Columns', 'Stacks', 'Steps', 'Organ', 'Palings', 'Fence', 'Bars', 'Cliff'],
      },
      deadwood: {
        first: ['The Charcoal', 'The Black', 'The Burnt', 'The Soot', 'The Cindered', 'The Smouldered', 'The Match', 'The Ember', 'The Scorched', 'The Singed'],
        second: ['Poles', 'Wood', 'Stumps', 'Spars', 'Copse', 'Trunks', 'Holt', 'Grove', 'Spindles', 'Uprights'],
      },
    },
    // The ground is warm, and a good deal of what falls never gets to it.
    bite: 0.65, sky: { snow: ['overcast', 70], heavy: ['fog', 60], blizzard: ['heavy', 60], wind: ['overcast', 30] },
    live: [{ kind: 'muskox', in: { open: 0.35, crags: 0.25, mere: 0.2 }, n: [2, 4] }],
    opens: {
      open: [
        'Grey ash, blown into long low waves.', 'A black plain. A thread of steam goes up out of it here and there.', 'Ash and cinders, and the sky the same colour.',
        'The ground is warm through your boots.', 'Nothing has grown here for a long time, though something has tried.', 'A flat of black grit, with a crack across it that breathes.',
      ],
      crags: [
        'Black rock, in columns, as neat as stacked logs.', 'Six-sided pillars, one against the next, some of them snapped off short.', 'A wall of black stone posts, and nobody set them there.',
        'Rock that ran once, and stopped. You can see which way it was going.', 'Black pillars. Steam comes out from between two of them.',
      ],
      deadwood: [
        'A burnt wood. It went all at once, and has stood ever since.', 'Black trunks, up to their knees in ash.', 'Charred trees, and not a sound, there being nothing left here to make one.',
        'A wood of black poles. Lean on one and it comes off on your hand.', 'What is left of a forest, which is the uprights.',
      ],
      mere: ['Ice, grey with ash, and thin at one end, where it steams.', 'A mere with a dirty lid of ice on it. It smells of eggs.', 'Grey ice. Something underneath is keeping it from being thick.'],
    },
  },
];


// The forts are not all built alike, nor held alike (engine/forts.ts).
const STOCKADE: Partial<GreatDef> = {
  shape: 'logfort', opens: 'Somebody has set a ring of whole trees on end here, sharpened them, and called it a fort.',
  look: 'Logs as thick as you are, with points on them, and a lookout on four legs behind. At one end they have begun to fall over.', far: 'a lookout on legs, over a row of sharp stakes',
};
const GATEHOUSE: Partial<GreatDef> = {
  shape: 'gatefort', opens: 'There was a wall here, a long one, and this was the gate in it. The gate has outlasted the wall.',
  look: 'Two square towers, shoulder to shoulder, with a black way in between them. One of them still has its top.', far: 'two towers side by side, one shorter than the other',
};
const BROCH: Partial<GreatDef> = {
  shape: 'broch', opens: 'A round tower stands here, as wide as it is tall, put up without mortar by somebody nobody remembers.',
  look: 'Flat stones, laid dry, thousands of them. Where a side has come down you can see that it is two walls, with a stair going up between.', far: 'a great round drum of stone with a bite out of it',
};
const GARRISON: Partial<GreatDef> = {
  keepers: 'dead',
  held: {
    bands: [['watchman'], ['watchman', 'watchbowman'], ['watchman', 'watchbowman'], ['watchman', 'watchbowman']],
    warn: '"Who comes?" There is no breath with it, in this cold.', left: 'Nobody is on the gate.',
  },
  more: [{ on: '^(?:take|get|pull|tear|burn)\\b.*\\b(?:flag|banner)\\b', say: 'It was a flag once. It is mostly the stitching now.' }],
};
const DEN: Partial<GreatDef> = {
  keepers: 'beasts',
  held: { bands: [['wolf'], ['wolf', 'wolf'], ['wolf', 'wolf'], ['wolf', 'wolf']], warn: 'Something in the gateway gets up. It had been lying with its chin on its paws.', left: 'The gateway is empty. You could go in.' },
  more: [{ on: '^(?:take|get|pull|tear|burn)\\b.*\\b(?:flag|banner)\\b', say: 'There is a pole. Something has had the flag for a bed.' }],
};
export const greats: Record<string, GreatDef> = {
  greatfir: {
    names: ['The Grandfather', "Crow's Ladder", 'The Long Fir', 'The Mast', 'Old Upright', 'The Green Tower'],
    afar: ['The Lookout', 'High Needle', 'The Only Child', 'Rook Tree', 'The Unfelled', 'Squirrel Road', 'The Long Climb', 'Stand Alone', 'The Flagpole', 'Old Resin'], kind: 'pines', nouns: ['greatfir', 'tree'],
    opens: 'One fir stands here with nothing else near it, because nothing else has had the light for a thousand years.',
    look: 'It goes up, and then it goes up again. The lowest boughs are as thick as other trees. Somebody has knocked pegs into the bark, a long time ago, all the way up.',
    far: 'a fir that stands up out of the wood like a mast', try: ['climb the great fir'],
    use: {
      on: '^(?:climb|scale|shin)\\b|^(?:go|get) up\\b', view: 9, time: 240,
      say: 'You go up by the pegs, and when they stop, by the boughs. At the top it sways, and you hold on, and look.',
      after: 'You could climb it in the dark. You would see the dark, from higher up.',
    },
    more: [
      { on: '^(?:chop|cut|fell|hack|burn)\\b', say: 'It would take you until spring, and then you would have to be somewhere else very quickly.' },
      { on: '^(?:hug|pet|embrace|kiss|cuddle)\\b', say: 'Your arms go about a tenth of the way round.' },
      { on: '^(?:shout|talk|speak|greet|say hello)\\b', say: 'You say good day to it. A little snow comes down, some while after.' },
    ],
  },
  stonehead: {
    names: ['The Sleeper', 'Stone Hob', 'The Old King', 'Heavy Head', 'The Dreamer', 'Mossbeard'],
    afar: ['Low Brow', 'The Listener', 'Cold Chin', 'The Heavy Sleeper', 'Grandmother Stone', 'The Unmoved', 'Snow Lashes', 'The Face', 'Old Patience', 'Half a King'], kind: 'open', nouns: ['stonehead'],
    opens: 'A head as big as a barn lies here, up to its mouth in the snow, with its eyes shut.',
    look: 'It is stone, and very old. One side of the brow is worn as smooth as a doorstep, by hands.',
    far: 'a great round stone with something like a face', try: ['lay a hand on the brow'],
    use: {
      on: '^(?:lay|put|place|rest|touch|pet|stroke|rub|feel|press)\\b.*\\b(?:head|brow|forehead|stone|statue|face|nose|hands?|it)\\b', every: 9600, mends: true, boon: ['might', 19200],
      say: 'The stone is warm. It breathes in, or the wind does.',
      note: 'For two days, whatever you hit will know about it.',
      after: 'The stone is warm. It has given you what it had for today.',
    },
    more: [
      { on: '^(?:wake|shout|yell|kick|hit|attack|knock)\\b', say: 'It does not wake. You find you are quite glad.' },
      { on: '^(?:talk|speak|ask|greet|say|whisper|sing)\\b', say: 'Nothing. But it is the kind of nothing that is listening.' },
      { on: '^climb\\b', say: 'You get as far as the ear, and think better of it.' },
    ],
  },
  greatfall: {
    names: ['The White Stair', "Winter's Beard", 'The Hung River', 'Stillfall', 'The Glass Door', 'Long Silence'],
    afar: ['The Stopped River', 'White Curtain', 'The Cold Harp', 'Candle Cliff', 'The Held Breath', 'Never Lands', 'The Frozen Shout', 'Glass Hair', 'The Slow Water', 'Hanging Winter'], kind: 'crags', nouns: ['waterfall'],
    opens: 'A whole river has stopped here on its way over a cliff.',
    look: 'Pillars and curtains of ice, taller than the masts of a ship. At the foot there is a gap in them, and it is dark behind.',
    far: 'a cliff with a white stripe down it', try: ['go in behind the ice'],
    use: {
      on: '^(?:go|look|get|squeeze|step|walk|crawl|slip|search|hide|climb)\\b.*\\b(?:behind|gap|through|inside|under|in|into)\\b|^enter\\b', every: 9600, time: 160, warms: 45, gives: [['rimeice', 2]],
      say: 'Behind the ice there is a dry place, green as the inside of a bottle, and no wind. You sit there until you can feel your feet.',
      after: 'You sit behind the ice for a while, out of the wind. The best of the rime has been had. It grows back in a day.',
    },
    more: [
      { on: '^(?:knock|tap|hit|ring|play|strike)\\b', say: 'It rings, a long way up. Something answers, lower down. You do not do it again.' },
      { on: '^(?:lick|taste|eat|kiss)\\b', say: 'You think about it. You think about standing here until spring by the tongue.' },
      { on: '^climb\\b', say: 'You get up about the height of a door, and come down it faster.' },
    ],
  },
  iceship: {
    names: ['The Wave Horse', 'The Late Ship', "Nobody's Keel", 'The Grey Goose', 'The Long Wait', 'Sea-Far'],
    afar: ['The Lost Oar', 'High and Dry', 'The Patient Sail', 'No Harbour', 'The Wrong Turn', 'Salt Memory', 'The Iced Prow', 'Forty Shields', 'The Stuck Swan', 'Come Spring'], kind: 'mere', nouns: ['ship'],
    opens: 'A longship stands in the ice here, a hundred miles from any sea.',
    look: 'Her sail is in ribbons and there is a hole in her side you could walk in by. The shields are still on the rail.',
    far: 'a mast, with rags on it', try: ['search the hold'],
    use: {
      on: '^(?:search|enter|board|loot|explore)\\b|^(?:go|get|look|climb|step)\\b.*\\b(?:in|into|inside|aboard|on|through|hold|below)\\b', time: 200, silver: 14, gives: [['nails', 3], ['cloth', 2]],
      say: 'You go in by the hole. She was a trader. Most of the cargo has gone to mice and weather, and some of it has not.',
      after: 'The hold is empty now, and out of the wind. You can hear the ice working at her.',
    },
    more: [
      { on: '^(?:sail|row|steer|launch|push)\\b', say: 'You take the steering oar and lean on it. She has waited a long time for that. She does not move.' },
      { on: '^(?:take|get|pull)\\b.*\\bshields?\\b', say: 'It comes away in your hand, and then it comes apart in your hand.' },
      { on: '^(?:climb|look)\\b.*\\b(?:mast|sail)\\b', say: 'The mast has stood this long because nobody has climbed it.' },
    ],
  },
  rockarch: {
    names: ['The Eye', "Wind's Door", 'The Bent Back', 'The Needle', 'Sky Gate', 'The Yoke'],
    afar: ['The Open Door', 'Stone Rainbow', 'The Handle', 'Wind Harp', 'The Giant\'s Knee', 'Daylight Hole', 'The Crooked Lintel', 'Through and Through', 'The Keyhole', 'Bow of Rock'], kind: 'open', nouns: ['arch', 'crag'],
    opens: 'The rock goes up here, and over, and comes down again on the other side, with nothing under it but wind.',
    look: 'Nobody built it. There are ledges up the near leg that a goat would call a staircase.',
    far: 'an arch of rock, with the sky in it', try: ['climb the arch'],
    use: {
      on: '^(?:climb|scale|scramble)\\b|^(?:go|get) up\\b', view: 9, time: 240,
      say: 'You go up the near leg on hands and knees, and the last of it on your stomach. There is a good deal of air on both sides.',
      after: 'Not in the dark. There is a wrong side to it.',
    },
    more: [
      { on: '^(?:go|walk|run|step|pass)\\b.*\\b(?:under|through|beneath)\\b', say: 'You walk through it. The wind on the other side is the same wind. You feel you ought to have been asked something.' },
      { on: '^(?:shout|yell|sing|call)\\b', say: 'The arch says it back, rather better.' },
    ],
  },
  giantribs: {
    names: ['The Ribs', "The Worm's Bed", 'Bone Hall', 'The Long Dead', 'The White Keel', 'Old Hunger'],
    afar: ['The Basket', 'Long Supper', 'The Empty Hull', 'Rib Road', 'The Pale Fence', 'Something\'s Grandfather', 'The Stave House', 'Tooth and Tail', 'The Picked Bones', 'Wind Flute'], kind: 'open', nouns: ['skull', 'bones', 'wyrm'],
    opens: 'Something lay down here and died, and it was longer than a hall.',
    look: 'The ribs meet over your head. The skull has teeth in it as long as your hand, and one or two of them are loose.',
    far: 'a row of white posts, bent over all one way', try: ['pull a tooth'],
    use: {
      on: '^(?:pull|take|get|draw|knock|break|pry|prise|yank|wrench|work)\\b.*\\b(?:tooth|teeth|fangs?)\\b', time: 60, gives: [['wormtooth', 1]],
      say: 'You put a foot against the jaw and pull. It comes out all at once, and you sit down in the snow.',
      after: 'The rest of them are in to stay.',
    },
    more: [
      { on: '^(?:look|examine|inspect)\\b.*\\b(?:tooth|teeth|fangs?)\\b', say: 'As long as your hand, and yellow. Two of them move when you touch them.' },
      { on: '^(?:go|walk|get|crawl|climb)\\b.*\\b(?:in|into|inside|through|along|mouth)\\b|^look (?:in|into|inside|through)\\b', say: 'You walk the length of it, from the tail to the teeth. It is a long walk, and you are glad to be going that way and not the other.' },
      { on: '^(?:count)\\b', say: 'Forty-one on this side. The other side is under the snow, and so are its legs, if it had them.' },
      { on: '^(?:talk|speak|greet|wake)\\b', say: 'You keep your voice down, all the same.' },
    ],
  },
  ruinfort: {
    names: ['Hold Hard', 'Greywatch', 'The Broken Tooth', 'Crow Hold', 'Last Muster', 'Cold Hearths'],
    afar: ['Nobody\'s Wall', 'Stand Fast', 'The Shut Gate', 'Rook Tower', 'The Long Watch', 'Half a Roof', 'Grim Corner', 'The Late Relief', 'Hungry Keep', 'Three Chimneys'], kind: 'open', nouns: ['fort', 'tower'],
    opens: 'A fort stood here once, and most of it still does.',
    look: 'One tower, a gate with half a door in it, and a wall coming down a stone at a time.',
    far: 'a broken tower', try: ['go in at the gate'],
    held: {
      bands: [['bandit'], ['bandit', 'archer'], ['bandit', 'archer'], ['bandit', 'archer']],
      warn: '"This is ours," somebody calls from the wall. "Walk round it."',
      left: 'The fort is empty. You could go in at the gate.',
    },
    use: {
      on: '^(?:go|walk|step|get|look)\\b.*\\b(?:in|into|inside|through)\\b|^(?:enter|search|loot|explore|raid)\\b', time: 100, silver: 40, gives: [['ironarrows', 6], ['potion', 2]], kit: ['mail', 'longsword', 'shield'],
      say: 'There is a dry room under the tower, and they kept what they had in it.',
      after: 'An empty room, a cold hearth, and somebody\'s other boot.',
    },
    more: [{ on: '^(?:take|get|pull|tear|burn)\\b.*\\b(?:flag|banner)\\b', say: 'It is a red blanket on a stick, and it has fleas.' }],
    forms: {
      Greywatch: GATEHOUSE, 'Crow Hold': STOCKADE, 'The Shut Gate': STOCKADE, 'Grim Corner': STOCKADE, 'Three Chimneys': BROCH,
      'Last Muster': { ...GATEHOUSE, ...GARRISON }, 'Stand Fast': { ...GATEHOUSE, ...GARRISON }, 'The Long Watch': { ...GATEHOUSE, ...GARRISON }, 'The Late Relief': GARRISON,
      'Cold Hearths': { ...BROCH, ...DEN }, 'Half a Roof': DEN, 'Hungry Keep': { ...BROCH, ...DEN },
    },
  },
  kettle: {
    names: ['The Kettle', 'Old Smoky', 'The Black Cook', 'Hob\'s Chimney', 'The Pot', 'Grumbler', 'The Cauldron'],
    afar: ['The Copper', 'Uncle Soot', 'The Slow Boil', 'The Lid', 'Hot Head', 'Mother Clinker', 'The Porridge Pot', 'Bad Temper', 'The Smoking Hat', 'Simmer'], kind: 'open', nouns: ['firehill', 'mountain', 'barrow', 'tarn'],
    opens: 'The hill here is on fire inside. It smokes at the top, and there is a hot pool at the foot of it.',
    look: 'Black rock, too warm for snow. Now and then it clears its throat.',
    hot: 110, far: 'a black hill with smoke coming out of it', try: ['bathe in the pool'],
    use: {
      on: '^(?:bathe|wash|swim|soak|paddle|dip|warm|bath|have a bath|take a bath)\\b|^(?:get|sit|step|climb|go|jump)\\b.*\\b(?:pool|water|bath)\\b', time: 240, every: 1, mends: true, warms: 100, boon: ['warm.until', 19200],
      say: 'You get in by inches, saying things as you go. After a while you stop saying them.',
      note: 'You are warm right through. It will last you two days.',
    },
    more: [
      { on: '^(?:cast|throw) .*\\b(?:frost|ice|cold)\\b.*\\b(?:hill|mountain|volcano|crater|slope|rock|rim)$|^(?:freeze|frost|chill|cool) ', say: 'It goes up the side of the hill as frost, and comes back down as steam. There is too much hill. There is not very much of your boots.' },
      { on: '^cast .*\\b(?:hill|mountain|volcano|crater|slope|rock|rim)$', say: 'The hill has seen fire before.' },
      { on: '^(?:climb|scale|walk up|go up|run up|clamber up)\\b', say: 'Your boots start to smoke before you are halfway up. If they were a good deal colder, you might get there.' },
      { on: '^(?:cook|boil|roast|fry)\\b', say: 'It would do an egg very well, if anybody out here kept hens.' },
      { on: '^(?:drink|taste)\\b', say: 'Eggs. Old ones.' },
    ],
  },
  fallenstar: {
    names: ['The Fallen Star', 'Hot Stone', "Heaven's Nail", 'The Dropped Coal', 'Star Pit', 'The Visitor'],
    afar: ['The Long Drop', 'Cinder Egg', 'The Uninvited', 'Sky Iron', 'The Dent', 'Warm Stone', 'Lost Lantern', 'The Thump', 'Moon\'s Tooth', 'The Late Arrival'], kind: 'open', nouns: ['fallenstar', 'sky', 'menhir'],
    opens: 'Something came down out of the sky here, and the ground has not got over it.',
    look: 'A lump of black iron as high as a house, split and still red in the cracks.',
    hot: 84, far: 'a glow on the ground, like a fire with no smoke to speak of', try: ['chip at the star'],
    use: {
      on: '^(?:chip|break|chop|hit|strike|take|hack|get|mine|knock|smash|pry|prise|attack|cut)\\b.*\\b(?:star|iron|lump|stone|piece|rock|bit|it)\\b', time: 120, gives: [['stariron', 1]],
      say: 'You hit it, and it rings, and you hit it where it rang. A piece as big as a loaf drops off. You carry it wrapped up, because it is still hot.',
      after: 'You hit it a few more times. It has given you all it is going to.',
    },
    more: [
      { on: '^(?:look|examine|inspect)\\b.*\\b(?:star|iron|lump|cracks?)\\b', say: 'A lump of black iron as high as a house, split and still red in the cracks.' },
      { on: '^wish\\b', say: 'You are supposed to do that while it is still falling.' },
      { on: '^(?:touch|pet|feel|hold|lick|hug)\\b', say: 'You take your glove off, hold your hand near it, and put your glove back on.' },
    ],
  },
  glassspires: {
    names: ['The Knives', 'Black Crown', 'The Splinters', "Night's Teeth", 'The Harp', 'Sharp Company'],
    afar: ['The Black Comb', 'Razor Wood', 'The Organ', 'Mind Your Hands', 'The Broken Panes', 'Dark Icicles', 'The Quills', 'Long Shadows', 'The Glass Thicket', 'Hush Your Boots'], kind: 'crags', nouns: ['spires', 'blackglass', 'pane'],
    opens: 'Blades of black glass stand up out of the ground here, higher than a house, and they hum.',
    look: 'You can see yourself in the flat of them, small and a long way in. The ground is all splinters.',
    far: 'something black and sharp, all points', try: ['take a splinter of glass'],
    use: {
      on: '^(?:take|get|break|pick|snap|chip|gather|collect|knock|hit|strike)\\b.*\\b(?:glass|splinters?|shards?|spires?|blades?)\\b', every: 9600, time: 60, gives: [['blackglass', 3]],
      say: 'You pick up the longest of them, and only cut yourself twice.',
      after: 'You have had the best of what is loose. They shed a few more every day.',
    },
    more: [
      { on: '^(?:play|tap|ring|sing|hum|listen)\\b', say: 'You hum the note back at them. They all stop. After a moment one of them starts again, a little flat.' },
      { on: '^climb\\b', say: 'You would arrive in slices.' },
    ],
  },
};

/** Words for what stands there. */
export const greatNouns: Record<string, string[]> = {
  greatfir: ['great fir', 'fir', 'giant fir'],
  stonehead: ['stone head', 'giant head', 'head', 'statue', 'forehead', 'face'],
  ship: ['longship', 'cargo', 'trader', 'boat', 'mast', 'sail', 'sails', 'oar', 'hull', 'shields'],
  skull: ['skulls', 'jaw', 'jaws', 'ribs', 'rib', 'worm'],
  fort: ['ruined fort', 'fortress', 'castle', 'broken tower'],
  firehill: ['volcano', 'fire hill', 'smoking hill', 'smoking mountain', 'hot pool', 'hot spring', 'crater'],
  fallenstar: ['fallen star', 'lump of iron', 'black iron', 'meteor'],
  spires: ['spire', 'glass spires', 'black spires', 'blades of glass', 'glass blades'],
};

/**
 * What else a place in any of the far countries can be called: after somebody, mostly, since somebody
 * once had it or was lost there, and nobody now knows anything about them but that.
 */
export const farNames: NonNullable<FrontierDef['farNames']> = {
  whose: [
    "Ketil's", "Arnora's", "Bolli's", "Yrsa's", "Kolbein's", "Old Skuli's", "Geirrid's", "Hrut's", "Steinvor's", "Ulfar's", "Bera's", "Fat Mord's", "Little Dag's", "Groa's",
    "Deaf Olaf's", "Jorunn's", "Hogni's", "Red Ari's", "Solveig's", "Thrain's", "Blind Orm's", "Aud's", "Two-Coat Toki's", "Sturla's", "Vigdis's", "Late Egil's", "Finna's", "Nobody's", "Tall Tosti's", "The Cooper's",
    "The Twins'", "Grandmother's", "Unlucky Leif's", "Ingolf's", "Hallgerd's", "Bald Brusi's", "Asvor's", "Grettir's Aunt's", "Thordis's", "Somebody's", "Odd's", "Osk's",
  ],
  second: {
    pines: ['Rafters', 'Eaves', 'Stems', 'Rookery', 'Ladders', 'Posts', 'Choir', 'Needles', 'Shadow', 'Cover', 'Props', 'Attic'],
    open: ['Acre', 'Level', 'Stretch', 'Length', 'Blank', 'Table', 'Span', 'Walk', 'Tether', 'Hat', 'Loss', 'Mistake'],
    mere: ['Ice', 'Basin', 'Glass', 'Bowl', 'Dish', 'Well', 'Lid', 'Ladle', 'Bath', 'Looking-Glass', 'Washing', 'Footbath'],
    crags: ['Rocks', 'Nose', 'Elbow', 'Ribs', 'Heap', 'Ledges', 'Shins', 'Spur', 'Chair', 'Anvil', 'Pile', 'Chin'],
    deadwood: ['Kindling', 'Sticks', 'Snags', 'Antlers', 'Brooms', 'Rakes', 'Fingers', 'Coat-Pegs', 'Matchwood', 'Hat-Stand', 'Candles', 'Toothpicks'],
    ruin: ['Folly', 'Corner', 'Chimney', 'Steps', 'Arch', 'Cellar', 'Yard', 'Doorstep', 'Bid', 'Gable', 'Larder', 'Regret'],
    camp: ['Den', 'Pot', 'Corner', 'Table', 'Ashes', 'Kettle', 'Share', 'Bolt-Hole', 'Lair', 'Doorstep', 'Hearth', 'Cut'],
    steading: ['Threshold', 'Doorstep', 'Latch', 'Rest', 'Roof', 'Chimney', 'Lodge', 'Corner', 'Luck', 'End', 'Bield', 'Place', 'Toft', 'House', 'Bargain', 'Prospect'],
    shrine: ['Candle', 'Table', 'Kin', 'Row', 'Council', 'Seat', 'Silence', 'Promise', 'Gathering', 'Quorum'],
  },
};
