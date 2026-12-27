// Houses out in the wild that can be gone into, and made the player's own (see HomeDef and
// engine/home.ts): what is to be known of one from outside. What is behind the door is in house.ts.

import type { HomeDef } from '../../engine/types';

/** Two days of fire in an armful of wood (a day is 9,600 ticks). */
const BURNS = 2 * 9600;

export const home: HomeDef = {
  name: 'Your Hut',
  burns: BURNS,
  text: {
    enterBusy: 'Not while something else thinks it is theirs.',
    claim: 'You put your shoulder to the door and stand on the threshold. %i There is a box bed in the corner, and at the far end you can see the sky.\n\nIt will do. It is yours now: nobody else is going to come for it.',
    claimMore: 'You walk round it once, and put your hand flat on the door. It wants everything doing to it. It is yours now: nobody else is going to come for it.',
    claimIn: 'You walk round it once, and put your hand flat on the wall over the hearth. It wants everything doing to it. It is yours now: nobody else is going to come for it.',
    claimNote: 'This house is yours, and on your map. Store things, keep a fire, sleep, and do it up as you like.',
    claimBusy: 'Not while something else thinks it is theirs.',
    claimMine: 'It is yours already.',
    claimWanted: 'You have a house. There are people asleep on the floor of the inn at Hollowmere, and this is one of the few near enough in for them.',
    hutCold: 'Your hut: low, and tight, with the snow cleared from its door. No smoke. Nobody has lit the fire.',
    hutLit: 'Your hut, with smoke going up from the roof-hole, and the snow trodden to the door. From out here it looks like somebody lives in it.',
  },
};
