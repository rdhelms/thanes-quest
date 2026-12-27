// The countries beyond the first wall, one inside each march, and the great landmarks that stand in them.

import type { GreatDef, RegionDef } from '../../engine/types';

export const countries: RegionDef[] = [
  {
    name: 'The Tall Woods', look: 'tall', odds: { pines: 58, deadwood: 10, open: 9, mere: 9, crags: 8 },
    ground: { pines: ['floor', 'floor', 'litter'] },
    into: 'The trees are bigger here. This is the edge of the Tall Woods.',
    greats: ['greatfir', 'stonehead', 'ruinfort'],
  },
  {
    name: 'The Thousand Meres', look: 'broken', odds: { mere: 56, pines: 14, open: 16, deadwood: 6, crags: 6 },
    into: 'There is more ice than ground from here on. These are the Thousand Meres.',
    greats: ['iceship', 'greatfall', 'ruinfort'],
  },
  {
    name: 'The Bare Fells', look: 'bare', odds: { open: 58, crags: 30, mere: 8, deadwood: 4 },
    ground: { open: ['moor', 'moor', 'ribbed'], crags: ['moor', 'stones'], ruin: ['moor', 'stones'], camp: ['moor'], steading: ['moor'], shrine: ['moor'] },
    into: 'The trees give up here, and the wind does not. These are the Bare Fells.',
    greats: ['rockarch', 'giantribs', 'ruinfort'],
  },
  {
    name: 'The Cinder Country', look: 'black', odds: { open: 34, crags: 32, deadwood: 28, mere: 6 },
    ground: { open: ['ash', 'cinders'], crags: ['cinders', 'ash'], deadwood: ['ash', 'cinders'], mere: ['ash'], ruin: ['cinders', 'ash'], camp: ['ash'], steading: ['ash'], shrine: ['ash'] },
    into: 'The snow is grey here, and the ground under it is warm. This is the Cinder Country.',
    greats: ['kettle', 'glassspires', 'fallenstar'],
  },
];

export const greats: Record<string, GreatDef> = {
  greatfir: {
    names: ['The Grandfather', "Crow's Ladder", 'The Long Fir', 'The Mast', 'Old Upright', 'The Green Tower'], kind: 'pines', nouns: ['tree', 'fir'],
    opens: 'One fir stands here with nothing else near it, because nothing else has had the light for a thousand years.',
    look: 'It goes up, and then it goes up again. The lowest boughs are as thick as other trees. Somebody has knocked pegs into the bark, a long time ago, all the way up.',
    far: 'a fir that stands up out of the wood like a mast', try: ['climb the great fir'],
  },
  stonehead: {
    names: ['The Sleeper', 'Stone Hob', 'The Old King', 'Heavy Head', 'The Dreamer', 'Mossbeard'], kind: 'open', nouns: ['head', 'statue'],
    opens: 'A head as big as a barn lies here, up to its mouth in the snow, with its eyes shut.',
    look: 'It is stone, and very old. One side of the brow is worn as smooth as a doorstep, by hands.',
    far: 'a great round stone with something like a face', try: ['lay a hand on the brow'],
  },
  greatfall: {
    names: ['The White Stair', "Winter's Beard", 'The Hung River', 'Stillfall', 'The Glass Door', 'Long Silence'], kind: 'crags', nouns: ['waterfall', 'ice'],
    opens: 'A whole river has stopped here on its way over a cliff.',
    look: 'Pillars and curtains of ice, taller than the masts of a ship. At the foot there is a gap in them, and it is dark behind.',
    far: 'a cliff with a white stripe down it', try: ['go in behind the ice'],
  },
  iceship: {
    names: ['The Wave Horse', 'The Late Ship', "Nobody's Keel", 'The Grey Goose', 'The Long Wait', 'Sea-Far'], kind: 'mere', nouns: ['ship', 'boat'],
    opens: 'A longship stands in the ice here, a hundred miles from any sea.',
    look: 'Her sail is in ribbons and there is a hole in her side you could walk in by. The shields are still on the rail.',
    far: 'a mast, with rags on it', try: ['search the hold'],
  },
  rockarch: {
    names: ['The Eye', "Wind's Door", 'The Bent Back', 'The Needle', 'Sky Gate', 'The Yoke'], kind: 'open', nouns: ['arch', 'crag'],
    opens: 'The rock goes up here, and over, and comes down again on the other side, with nothing under it but wind.',
    look: 'Nobody built it. There are ledges up the near leg that a goat would call a staircase.',
    far: 'an arch of rock, with the sky in it', try: ['climb the arch'],
  },
  giantribs: {
    names: ['The Ribs', "The Worm's Bed", 'Bone Hall', 'The Long Dead', 'The White Keel', 'Old Hunger'], kind: 'open', nouns: ['bones', 'skull'],
    opens: 'Something lay down here and died, and it was longer than a hall.',
    look: 'The ribs meet over your head. The skull has teeth in it as long as your hand, and one or two of them are loose.',
    far: 'a row of white posts, bent over all one way', try: ['pull a tooth'],
  },
  ruinfort: {
    names: ['Hold Hard', 'Greywatch', 'The Broken Tooth', 'Crow Hold', 'Last Muster', 'Cold Hearths'], kind: 'open', nouns: ['fort', 'tower'],
    opens: 'A fort stood here once, and most of it still does.',
    look: 'One tower, a gate with half a door in it, and a wall coming down a stone at a time.',
    far: 'a broken tower', try: ['go in at the gate'], held: true,
  },
  kettle: {
    names: ['The Kettle', 'Old Smoky', 'The Black Cook', 'Hob\'s Chimney', 'The Pot', 'Grumbler'], kind: 'open', nouns: ['hill', 'mountain'],
    opens: 'The hill here is on fire inside. It smokes at the top, and there is a hot pool at the foot of it.',
    look: 'Black rock, too warm for snow. Now and then it clears its throat.',
    far: 'a black hill with smoke coming out of it', try: ['bathe in the pool'],
  },
  fallenstar: {
    names: ['The Fallen Star', 'Hot Stone', "Heaven's Nail", 'The Dropped Coal', 'Star Pit', 'The Visitor'], kind: 'open', nouns: ['star', 'stone'],
    opens: 'Something came down out of the sky here, and the ground has not got over it.',
    look: 'A lump of black iron as high as a house, split and still red in the cracks.',
    far: 'a glow on the ground, like a fire with no smoke to speak of', try: ['chip at the star'],
  },
  glassspires: {
    names: ['The Knives', 'Black Crown', 'The Splinters', "Night's Teeth", 'The Harp', 'Sharp Company'], kind: 'crags', nouns: ['glass', 'spires'],
    opens: 'Blades of black glass stand up out of the ground here, higher than a house, and they hum.',
    look: 'You can see yourself in the flat of them, small and a long way in. The ground is all splinters.',
    far: 'something black and sharp, all points', try: ['take a splinter of glass'],
  },
};
