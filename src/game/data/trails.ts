// Trails across the snow, and what is made of them (see src/engine/trails.ts). Wolves, a bear or
// reavers going home to the ground they keep; and the people who fled the cold, going toward the
// valley, as far as the place where each of them put something down.
//
// {way} is the way the prints go, {from} the way they came; {count} and {Count} how many made
// them; {one|many} is said one way for one and the other for more; {goal} is the place the trail
// comes to, whose glimpses these are, wherever along it they are told.

import { once } from '../../engine/glimpse';
import type { TrailsDef } from '../../engine/types';

const OLD = [
  'A week old, or more.' + once('trail.old', '', ' Whoever made them is a long way off by now, one way or another.'),
  'They are old: a week at least, softened by the wind and glazed over.' + once('trail.old', '', ' Whatever made them is not coming back this way.'),
  'Old prints, a week or more, with a crust of ice in every one.' + once('trail.old', '', ' Whoever made them has long since got wherever they were going, or not.'),
];
const LOST = 'The old prints come in from the {from}, and here the drifts have them. Whatever they were coming to, the snow has it now.';
const BEHIND = [
  'Back the other way the wind has had them: this is as far back as they can be made out.',
  'Behind, the drifts have filled them in. This is as far back as they go.',
  'The other way, the snow has smoothed them over. Here is where they can first be made out.',
];

export const trails: TrailsDef = {
  odds: { beasts: 0.6, folk: 0.45, fled: 0.35 },
  most: 4,
  kinds: {
    wolf: {
      prints: ['paws'],
      seen: [
        'A line of wolf prints crosses the snow, going {way}.',
        'There are wolf prints here, strung out in a line to the {way}.',
        '{A wolf has|Wolves have} gone through here, and the prints head {way}.',
        'A wolf track runs through here, {way}, as straight as if it had been ruled.',
      ],
      read: [
        'Wolf prints, going {way} at an easy trot: {count} {wolf|wolves}, {by itself|single file, each set down in the last one\'s steps}. The prints are deep and lazy. {It has|They have} eaten well, and {is|are} going back to something.',
        'The wolf prints go on {way}. Here {it|one of them} stopped, and sat, and scratched, and went on.',
        'The wolf prints go on {way}, a little faster. {It knows|They know} where {it is|they are} going.',
      ],
      fresh: 'The edges are sharp, and nothing has fallen in them: they were made since the last snow.',
      old: 'They are old, though: rounded at the edges and half full of snow. Nothing has come back along them for a day or two.',
      start: BEHIND,
      near: 'They are not going much further. Whatever {it is|they are} going back to lies over the next rise, {way}.',
      endSeen: [
        'Wolf prints come in over the snow from the {from}, to the kill.',
        'Wolf prints from the {from} come as far as the kill, and stop.',
        'A wolf track comes in from the {from}, and ends at the kill.',
      ],
      end: 'The wolf prints come in from the {from} and go no further than the kill. This is what {it|they} kept coming back to.',
      follow: 'You follow the wolf prints {way}.',
      back: 'You follow the wolf prints back the way they came, {from}.',
      orun: 'ORUN. For a moment the prints fill with what made them: {a grey back|grey backs, one after another,} going {way} with {its head|their heads} low, in no hurry at all. Then they are only prints.',
      more: [
        { on: ['smell tracks'], say: 'Cold, and wolf. Mostly cold.' },
        { on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'You put your hand flat in one of the prints. There is room round it. These are not small wolves.' },
        { on: ['hide tracks', 'hide'], say: 'You walk a while in the wolf prints, setting your boots where they set their feet. It is very hard, and it makes nobody into a wolf.' },
      ],
    },
    bear: {
      prints: ['bear'],
      seen: [
        'A bear\'s prints cross the snow here, broad and far apart, going {way}.',
        'There are bear prints here, each as wide as a plate, going {way}.',
        'A bear\'s track goes through here, {way}, at a walk.',
        'Something heavy went by here, going {way}. The prints have claws.',
        'Bear prints go across from one side to the other here, {way}, and nothing else has walked near them.',
      ],
      read: [
        'Prints as broad as a platter, the hind foot set down in the fore, going {way} without hurry: {a bear|bears}. Every so often the snow is scraped flat where something was dragged, and set down, and taken up again.',
        'The bear prints go on {way}. Here {it|one of them} stood up on its hind legs to look about, and the prints of the hind feet are as deep as buckets.',
        'The bear prints go on {way}, and the drag-marks with them. Whatever {it is|they are} carrying, {it is|they are} taking it home.',
      ],
      fresh: 'The edges are sharp, and the snow in the bottom of them has not had time to glaze.',
      old: 'They are old, though: rounded, and glazed in the bottoms. Nothing has come back along them for a day or two.',
      start: BEHIND,
      company: 'Wolves have gone with it, in its prints and either side of them. A bear that eats well is worth following, if you are a wolf.',
      near: 'Home is not far: over the next rise, {way}.',
      endSeen: [
        'Broad bear prints come in from the {from}, to the den.',
        'Bear prints come in from the {from}, old ones under new ones, and all of them end at the den.',
        'From the {from} a bear\'s track comes straight in to the den.',
        'There is a track worn in to the den from the {from}, as wide as a bear.',
      ],
      end: 'The bear prints come in from the {from}, and everything that was dragged went the same way: in to where {it lies|they lie} up, among the bones of whatever was dragged home before.',
      follow: 'You follow the bear prints {way}, keeping well wide of them.',
      back: 'You follow the bear prints back the way they came, {from}.',
      orun: 'ORUN. The prints fill for a moment with the shape that made them: a great back, rolling, going {way} with something in its jaws, and a pack-strap trailing.',
      more: [
        { on: ['smell tracks'], say: 'Bear. Even through the cold.' },
        { on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'You set your boot in one of the prints. It fits, twice.' },
      ],
    },
    band: {
      prints: ['boots', 'boots', 'boots'],
      seen: [
        'Boot prints cross the snow here, going {way}: {one pair, heavy|{count} pairs, together}.',
        'There is a track of boot prints here, going {way}, {made by one person|trodden by several people}.',
        '{Somebody|A band of people} in heavy boots went through here. The prints go {way}.',
        'Heavy boot prints go through here, {way}, {all of one size|of several sizes}.',
      ],
      read: [
        'Boots: {one pair, heavy, walking as if the country were his|{count} pairs, heavy, walking together and not caring who sees}, going {way}.' + once('band', '', ' Things have been dropped and left: a crust, a strap, a bone gnawed white.'),
        'The boot prints go on {way}, trodden into a path. Beside them runs a smooth furrow, where a sack was dragged. Whatever was taken, it is going home with them.',
        'The boot prints go on {way}. Here {he|they}' + once('band', ' stopped, and went on.', ' stopped to argue, by the look of the trampling, and went on.'),
      ],
      fresh: 'The snow in the heel-marks is still loose. They came this way today.',
      old: 'The heel-marks are full of snow and glazed over, though. Nobody has come back along them for a day or two.',
      start: BEHIND,
      near: 'Wherever {he keeps|they keep} what {he takes|they take} is close: over the next rise, {way}. You could go round.',
      endSeen: [
        'Heavy boot prints come in from the {from}, trodden into a path.',
        'A path of boot prints comes in from the {from}.',
        'Boot prints come in from the {from}, a great many, going both ways.',
      ],
      end: 'The boot prints come in from the {from}, trodden into a path, to where {he keeps|they keep} what {he takes|they take}. Whatever was in the sack will be in that chest of theirs by now.',
      follow: 'You follow the boot prints {way}, keeping off the path they trod.',
      back: 'You follow the boot prints back the way they came, {from}.',
      orun: 'ORUN. The trodden snow gives up the rest: {a man with a sack over his shoulder|men with a sack between them}, going {way}, and the breath going up from one of them in gusts.' + once('band', '', ' He is singing.'),
      more: [
        { on: ['smell tracks'], say: 'Smoke and wet wool. They have had a fire, somewhere.' },
        { on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'Bigger boots than yours, and hobnailed.' + once('band', '', ' Somebody else\'s boots, very likely, to begin with.') },
      ],
    },

    // The people who fled the cold, by what each of them left behind.
    icebox: {
      prints: ['boots'],
      seen: [
        'Old boot prints, one pair, cross the snow here, going {way}.',
        'One pair of boots has gone {way} through here, a good while ago.',
        'The snow keeps a line of old boot prints, half filled in, going {way}.',
        'Somebody went by here alone, {way}, and the wind has nearly rubbed them out.',
        'A single line of old prints goes on {way}.',
      ],
      read: [
        'Boot prints, one pair, going {way}' + once('trail.icebox@{goal}', ', snowed into and blown over until they are only dimples.', ', snowed into and blown over until they are only dimples. Somebody in boots too big for them, by the long shuffling stride; stuffed with straw, by the shape of the heel.'),
        'The old prints go on {way}.' + once('trail.icebox@{goal}', ' The left foot goes in deeper than the right.', ' Every few steps they turn half round: whoever made them kept looking back. And the left foot goes in deeper than the right. They were carrying something heavy, on that side.'),
        'The old prints go on {way}.' + once('trail.icebox@{goal}', '', ' Here they stop, and stand a long time, and go on; and now it is the right foot that goes in deeper.'),
      ],
      old: OLD,
      start: BEHIND,
      near: 'The stride has got short, and slow. Whatever they are carrying, they will not carry it much further: {way}, over the next rise.',
      endSeen: 'Old boot prints come in from the {from}, to the drift.',
      end: 'The old prints come in from the {from}' + once('trail.icebox@{goal}', ' to the foot of the drift, and go off again, lighter.', ' and go round and round the drift, the way you go round a place you mean to find again. Then they go off, lighter, and quicker. They do not look back any more.'),
      lost: LOST,
      follow: 'You follow the old prints {way}, setting your own boots down beside them.',
      back: 'You follow the old prints back the way they came, {from}.',
      orun: 'ORUN. The dimples fill and sharpen until the prints are as clean as if they were made this morning.' + once('trail.icebox.orun', ' One pair of boots, going {way}.', ' The boots are a man\'s. The foot inside them, by the way the straw is pressed, is a girl\'s of twelve or thirteen.'),
      more: [
        { on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'You set your boot in one of the prints.' + once('trail.icebox.prints', ' It is about the size of yours.', ' There is room in it all round, and your feet are not small. Whoever was in these boots, theirs were.') },
      ],
    },
    bundle: {
      prints: ['boots', 'small'],
      seen: 'Old prints, one big pair and one small, cross the snow here, going {way}.',
      read: [
        'Old prints, nearly snowed over, going {way}: boots, one big pair and one small' + once('trail.bundle@{goal}', '.', ', the small ones taking two steps for every one of the others, and wandering off, and coming back.'),
        'The old prints go on {way}.' + once('trail.bundle@{goal}', ' Here the small ones stop.', ' Here the small ones stop, and the big ones go on alone, deeper than before. Somebody is carrying somebody.'),
        'The big prints go on {way}, alone, and deep.' + once('trail.bundle@{goal}', '', ' Once they go down on one knee, and get up again.'),
      ],
      old: OLD,
      start: BEHIND,
      near: 'They are not going much further: {way}, and not far.',
      endSeen: 'Old prints come in from the {from}, to the foot of a pine.',
      end: 'The old prints come in from the {from}, to the foot of the pine, and tread a ring round it.' + once('trail.bundle@{goal}', ' Here the small ones begin again, and both go on toward the valley.', ' Here the small ones begin again. Somebody hung up what they could not carry, out of the wolves\' reach, and the two of them went on together, slowly, toward the valley.'),
      lost: LOST,
      follow: 'You follow the old prints {way}.',
      back: 'You follow the old prints back the way they came, {from}.',
      orun: 'ORUN. The prints sharpen in the snow.' + once('trail.bundle.orun', ' One big pair and one small, going {way}.', ' Beside the small ones, all the way, runs a thin wavering groove: something dragged along by one leg. A doll, by the size of it.'),
      more: [
        { on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'You crouch and set your hand in one of the small prints.' + once('trail.bundle.prints', '', ' It covers it.') },
      ],
    },
    sunk: {
      prints: ['runners', 'boots'],
      seen: 'The grooves of a sledge\'s runners cross the snow here, going {way}, with old boot prints between them.',
      read: [
        'Two long grooves, a sledge\'s width apart, going {way}, and between them one pair of boots' + once('trail.sunk@{goal}', '.', ', leaning into it: the prints are nearly all toe. One person, pulling a load meant for two, or for a pony.'),
        'The grooves go on {way}.' + once('trail.sunk@{goal}', ' Here the sledge stood a while.', ' Here the sledge stood a long while, and the snow beside it is trodden flat where somebody walked up and down, up and down, deciding something.'),
        'The grooves go on {way}' + once('trail.sunk@{goal}', '.', ', straighter now, and the boot prints are further apart. Whatever it was, it has been decided.'),
      ],
      old: OLD,
      start: BEHIND,
      near: 'They are going down toward flat, open ground: {way}, and not far.',
      endSeen: 'The grooves of a sledge come in from the {from} and go out onto the ice.',
      end: 'The grooves come in from the {from} and go straight out onto the ice, a long way out, to where the ice is new. They do not come back.' + once('trail.sunk@{goal}', ' One pair of prints does.', ' One pair of prints does: running, and then walking, and then sitting down in the snow at the edge for a long time.'),
      lost: LOST,
      follow: 'You follow the grooves {way}.',
      back: 'You follow the grooves back the way they came, {from}.',
      orun: 'ORUN. The old grooves fill and sharpen, and the load shows in how deep they go: everything a household owned.' + once('trail.sunk.orun', '', ' The boots between them are a woman\'s, and in all this way they never once stop to rest.'),
      more: [
        { on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'You stand between the grooves and lean forward, as if into a harness.' + once('trail.sunk.prints', '', ' It is a long way to the valley, like that.') },
      ],
    },
  },
};
