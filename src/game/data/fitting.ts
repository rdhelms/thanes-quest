// What the game says anywhere, to anything, was written for somebody standing in the snow. Here is what it
// says instead with a roof overhead (`inside`), a long way under the ground (`under`), and where the rock
// itself is burning, under the ground or over it (`hot`). A line is known by how it begins, as it is
// written, before the name of anything is put into it. Fetched with what is under the ground (under.ts).

import type { Content } from '../../engine/types';

export const fitting: NonNullable<Content['fitting']> = [
  // Snow, and there is none.
  ['You pack a good one, and look round', { inside: 'There is nothing in here to make one of.' }],
  ['You pack a handful of the snow', { inside: 'There is nothing in here to make one of.' }],
  ['You pack a snowball, look round', { inside: 'There is nothing in here to make one of.' }],
  // Waiting, sitting, and being about the place.
  ['Time passes. It is still cold.', { hot: 'Time passes. It is still hot.', under: 'Time passes, up there. Down here it is hard to tell.', inside: 'Time passes.' }],
  ['You sit down in the snow for a moment.', { hot: 'You sit down, and get up again, and find a cooler piece of it, and sit down on that.', under: 'You sit down on the stone with your back to the wall, and listen to yourself breathe for a while.', inside: 'You sit down on the floor for a moment, and look at the room from there.' }],
  ['You stand still, long enough to hear', { hot: 'You stand still, until the soles of your boots begin to have an opinion about it.', inside: 'You stand still, long enough to hear your own blood going round.' }],
  ['You are already going as fast', { hot: 'You are already going as fast as anybody should, over this.', under: 'You are already going as fast as is wise, down here.', inside: 'You are already going as fast as the furniture allows.' }],
  ['There is nowhere to hide that a wolf', {
    hot: 'You get down behind what there is, and it is hot, and you get up again. Nothing here sees very well. All of it feels the floor.',
    under: 'You stand in against the rock and keep still. It is dark enough to hide you from eyes. What lives down here mostly goes by its ears.',
    inside: 'You stand very still in a corner. It is a good corner, but you are not a small person.',
  }],
  ['You offer a few words to whoever', { hot: 'You offer a few words to whoever is listening. The fire seems to be.', under: 'You offer a few words to whoever is listening. They stay down here with you, and you feel a little better.', inside: 'You offer a few words to whoever is listening, and feel a little better.' }],
  ['Not out here in the snow.', { hot: 'Not here. You would wake up done on one side.' }],
  ['You sit down out of the wind for an hour', { hot: 'You sit down where it is warm for an hour, and get up mended a little, and dry.' }],
  ['You sit down by the fire with your hands out', { hot: 'You sit down as near to it as you can bear, and hold your hands out, and turn them, and the warmth gets into them.' }],
  // The voice.
  ['Your voice rolls off toward the mountains.', { hot: 'You shout. Something drops off the rock a good way off, and hisses.', under: 'Your voice goes off down the dark, a long way, and comes back sounding like somebody else.', inside: 'Your voice goes round the walls and comes back to you.' }],
  ['You say it. The cold air swallows', { inside: 'You say it, and the walls hear it. (To speak to someone, TALK TO them.)' , hot: 'You say it, and it is lost in the noise of the fire. (To speak to someone, TALK TO them.)' }],
  ['You swear at the cold.', { hot: 'You swear at the heat. It makes a change.', under: 'You swear at the dark. It has heard worse.', inside: 'You swear, under your breath. The walls do not mind.' }],
  // The nose, and the hands.
  ['Snow, and pine.', { hot: 'Struck flint, and hot iron, and a little of your own boots.', under: 'Stone, and old water, and air that has been down here longer than you have.', inside: 'Smoke, and wood, and whoever was here last.' }],
  ['You blow on your fingers. They stay cold.', { hot: 'You hold your hands out. It is all fire, one way and another, and the feeling comes back into them quickly, and then a little too quickly.', under: 'You blow on your fingers. It is out of the wind down here, and that is about all it is.', inside: 'You blow on your fingers. It is better in here than out there, at least.' }],
  ['You rub your hands and stamp your feet.', { hot: 'You rub your hands, out of habit. They were warm already. So is everything.' }],
  ['It helped the first time.', { hot: 'There is no need. You would do better to stand still, and let the place do it.' }],
  ['You try. Nothing comes of it but cold hands.', { hot: 'You try, and take your hand away again. It is hot.', under: 'You try. Nothing comes of it but dusty hands.', inside: 'You try. Nothing comes of it.' }],
  ['You take your glove to %s and brush', { hot: 'You take your glove off and hold your hand over %s, and put your glove back on.', inside: 'You take your glove to %s and brush a patch clear. It is a floor under there as well.' }],
  ['It is so cold that your hand sticks', { hot: 'You put your hand to it, and take it away faster.', under: 'Rough, and dry, and colder than you are.', inside: 'Rough, and dry, and quite solid.' }],
  ['You put your nose to %s. Cold, mostly.', { hot: 'You put your nose near %s, and have it warmed for you.', inside: 'You put your nose to %s. Dust, mostly.' }],
  ['You put a hand out into %s. Cold,', { hot: 'You put a hand out into %s. Hot, and then hotter.', inside: 'You put a hand out into %s. It is quite still.' }],
  ['You put your back to %s, out of the wind', { hot: 'You put your back to %s, and it is like leaning on an oven. You get your breath, and straighten up.', inside: 'You put your back to %s, and get your breath.' }],
  // Digging, and getting up things.
  ['You scrape about at %s with your hands', { hot: 'You scrape at %s with your hands until they are too hot to go on with. It does not come away.', inside: 'You scrape about at %s with your hands until they hurt. It is as solid as it looks.' }],
  ['You dig with your hands until they hurt.', { hot: 'You dig a little way, and it is hotter there. You leave it.', inside: 'You scrape at the floor until your hands hurt. It is laid on rock, or it is rock.' }],
  ['You find one hold, and then a second with ice', { hot: 'You find one hold, and let go of it, and blow on your hand.', inside: 'You find one hold, and then a second with nothing over it, and then the ground.' }],
  ['You stamp on %s. It is frozen', { hot: 'You stamp on %s. It rings, and a little red shows in a crack, and goes out.', inside: 'You stamp on %s. It takes no notice.' }],
  ['You thump %s with your heel. Frozen', { hot: 'You thump %s with your heel. It sounds hollow. You stop.', inside: 'You thump %s with your heel. Solid.' }],
  ['The ground is as hard as iron.', { hot: 'It would not stay buried here. It would cook.', inside: 'There is a floor in the way.' }],
  ['You dig in %s with your hands until you come to ground', { hot: 'You dig in %s with your hands until you come to ground, and the ground is as warm as a loaf. There is nothing there.' }],
  ['You hunker down in the lee', { hot: 'You hunker down where it is warmest, and stay put. There are worse seats in this country, and you have sat in most of them.' }],
  ['There is no wind in here to get out of.', { hot: 'It is not the wind you would want to get out of, in here.' }],
  ['You are cold, not mad.', { hot: 'You are a long way from home, but you are not mad.' }],
  // Fire and frost.
  ['You breathe on it until your lips', { hot: 'You breathe on it for a while. The place is doing the same thing, and doing it better.', inside: 'You breathe on it for a while. Nothing you carry is hot enough to do more than that.' }],
  ['It is frozen enough already.', { hot: 'It would be a start. You would need more cold than you have about you.', inside: 'It is quite cold enough in here.' }],
  ['Frost fills every crack in %s. It has', { hot: 'Frost runs over %s, and is steam before it has got to the end of it.' }],
  ['Frost feathers over %s, and creaks', { hot: 'It hisses on %s, and goes up as steam.' }],
  ['%S was hard already. Now it rings.', { hot: 'It hisses along %s, and a black skin comes up behind it, and splits.' }],
  ['The frost goes out of %s in a ring', { hot: 'You add a little to it. Nobody would notice.', inside: 'The flame goes out over %s in a ring, and is gone.' }],
  ['It goes up, and some time later', { inside: 'It goes up, and leaves a white patch where it stops, with a few flakes coming down off it.' }],
  ['Stone cold.', { hot: 'You put your hand as near as you dare, and then a little nearer, and take it back.' }],
  ['You strike a spark, and out here it would take.', { inside: 'You strike a spark, and look round. There is nothing in here you want burnt.' }],
  ['It blackens, and stinks, and goes out.', { hot: 'It blackens, and stinks, and curls up at one corner, and you take it back.', inside: 'It blackens, and stinks, and goes out.' }],
  ['You carve off strips and eat them half frozen', { hot: 'You carve off strips and hold them out on the point of your knife until they spit. It is the best meal you have had since you came north.', inside: 'You carve off strips and eat them as they are, the way hunters do. It is the best meal you have had since you came north.' }],
  // Whatever nothing else answers.
  ['You try. The snow goes on being snow.', { hot: 'You try. The fire goes on being fire.', under: 'You try. The dark goes on being dark.', inside: 'You try. The room goes on being a room.' }],
  ['A crow watches you do it', { hot: 'Something ticks, cooling, and says nothing.', under: 'Something drips, a long way off, and says nothing else.', inside: 'Nobody sees you do it, which is as well.' }],
  ['You wave it about over your head. Nothing out there', { inside: 'You wave it about over your head, and mind the ceiling.' }],
  ['VETH. The snow leaps off %s', { inside: 'VETH. Dust leaps out of every crack in %s. The stone stays where it is. It has been shouted at before.' }],
  ['VETH. The loose snow jumps off %s', { inside: 'VETH. The dust jumps off %s and lies down again a yard further on.' }],
  ['SOL. For a breath it is noon on %s. The snow', { inside: 'SOL. For a breath it is noon on %s, and every grain of the stone has a shadow.' }],
];
