// A home to claim (see HomeDef): what an empty steading in the wild becomes, for a player who makes
// it theirs. Only what is there to be seen: the fire, the wood, the bed, the roof, what hangs on
// the walls. Nothing happens here that the player does not do.

import type { HomeDef } from '../../engine/types';

/** Two days of fire in an armful of wood (a day is 9,600 ticks). */
const BURNS = 2 * 9600;

export const home: HomeDef = {
  name: 'Your Hut',
  burns: BURNS,
  text: {
    // Outside.
    claim: 'You put your shoulder to the drifted door until it gives, and stand in the doorway. One room: a cold hearth, a box bed, a broken stool, snow on the floor and sky in the roof. Whoever lived here took what they could carry and left the rest.\n\nIt will do. It is yours now: nobody else is going to come for it.',
    claimNote: 'This hut is yours, and on your map. Store things, keep a fire, sleep.',
    claimBusy: 'Not while something else thinks it is theirs.',
    claimHave: 'You have a hut already, %w. One fire is as many as anybody can keep in.',
    claimMine: 'It is yours already.',
    hutCold: 'Your hut: low, and tight, with the snow cleared from its door. No smoke. Nobody has lit the fire.',
    hutLit: 'Your hut, with smoke going up from the roof-hole, and the snow trodden to the door. From out here it looks like somebody lives in it.',
    // Inside.
    look: 'One room of logs, with a hearth at the back, a box bed in the corner, a chest at its foot, and a row of pegs on the wall.',
    lookLit: 'The fire is in, and the room is warm to the corners.',
    lookCold: 'The hearth is cold, and so is everything else: frost has crept along the logs.',
    hearthCold: 'A hearth of fieldstones, cold, with old ash in it. It would draw well, if anybody lit it.',
    hearthLit: 'Your fire, burning steadily in its hearth of fieldstones. It wants wood now and then, and nothing else.',
    bed: 'A box bed, built into the corner against the draughts, with a curtain that pulls across. The straw in it is dry.',
    chest: 'A plank chest at the foot of the bed. Whatever is put in it stays put.',
    stackNone: 'There is no wood stacked by the hearth. Wood has to be brought in from outside, an armful at a time.',
    stackOne: 'An armful of wood, stacked by the hearth.',
    stackMany: 'Wood stacked by the hearth, enough for a good many fires.',
    stackPut: 'You stack the wood by the hearth.',
    stackPutMany: 'You stack all %s armfuls by the hearth.',
    stackTake: 'You take an armful off the stack.',
    sweepVeth: 'VETH. The drift on the floor gets up all together and goes out under the door the way it came in. What is left is beaten earth, and it is dry. That is the quickest that anybody ever swept a house.',
    cloaks: 'Three cloaks on the pegs, left by whoever lived here. Two of them are more hole than cloak. The third would still keep the wind out.',
    cloaksLeft: 'Two old cloaks on the pegs, more hole than cloak. They keep the wall warm, and that is all they are good for.',
    cloakTake: 'You go through the cloaks on the pegs. Two of them come apart at the shoulder. The third is good grey wool, stiff with old smoke, and whoever left it is not coming back for it. You shake it out. It would go on over whatever else you wear.',
    window: 'A small window of four panes, frosted at the corners. Through it: snow, and the edge of the trees.',
    door: 'The door, out to the snow.',
    roof: 'Thatch on poles, black with old smoke.',
    roofDone: 'Thatch on poles, black with old smoke, and at one end a patch of new split wood laid under fresh thatch, where the sky used to show.',
    douse: 'You rake the fire apart and smother it with ash. The room goes grey.',
    sit: 'You sit by your own fire with your hands out to it.',
    sitCold: 'You sit on the cold floor in front of the cold hearth, and the cold comes up through you. Sitting is for when there is a fire.',
    already: 'There is one up already.',
    takeDown: 'You take down the %s.',
    workDone: 'That is done already.',
    rackNone: 'Nothing hangs up there but smoke, on its way out by the roof-hole. A rack for meat would go there: two armfuls of wood and a deer hide would make one.',
    rackEmpty: 'Your smoke rack, slung from the rafters, with nothing on it.',
    rackHung: 'Meat on the rack, darkening in the smoke. It is not done yet.',
    rackDone: 'Meat on the rack, gone dark and hard. It is done.',
    rackWant: 'You have nowhere to smoke it. A rack in the rafters would do: two armfuls of wood and a deer hide would make one.',
    workWant: 'You have nothing to do that with.',
    // The fire.
    light: 'You lay the fire, and strike the steel into the tinder. It catches, and the hearth draws, and the room begins to warm.',
    lightTorch: 'You lay the fire, and push the torch in under it. The pitch catches it, and the hearth draws, and the room begins to warm.',
    lightSpell: 'You lay the fire, and say the spell into it. It goes up all at once, and the hearth draws, and the room begins to warm.',
    lightNoWood: 'There is no wood to burn. Bring some in: an armful will do for a couple of days.',
    lightNoSpark: 'You have nothing to strike a light with: a flint, a torch, or the Flame spell.',
    lightTired: 'You know the spell for it, but not the strength for a spell just now.',
    feed: 'You put wood on the fire, a little at a time, so as not to smother it.',
    feedNone: 'There is no more wood to put on.',
    // The bed.
    sleepCold: 'Not in a cold hut. Light the fire first, or you will wake up stiff, if you wake up.',
    sleep: 'You bank the fire, pull the curtain across, and sleep in a bed of your own, under a roof of your own, until it is light. You wake whole, and warm through, and for a moment you do not know where you are; and then you do.',
    sleepDraught: 'You bank the fire, pull the curtain across, and sleep until it is light, with snow coming down through the roof at the far end and hissing in the fire. You wake whole and warm, all but your nose.',
    named: '"%s," you say, to the room. It is as good a name as any, and better than most. That is what it is called now, on your map, at least.',
  },
  fixtures: [
    { item: 'bearskin', props: [{ t: 'bearskin', x: 160, y: 126 }], put: 'You spread the bearskin on the floor before the hearth.', look: 'A bearskin lies before the hearth.', label: 'Lay it before the hearth', on: ['drop bearskin', 'use bearskin ground'] },
    { item: 'pelt', props: [{ t: 'pelts', x: 64, y: 132, h: 2 }], put: 'You lay the pelt by the bed, where your feet go in the morning.', look: 'Pelts are laid by the bed.', label: 'Lay it by the bed', on: ['drop pelt'] },
    { item: 'shield', props: [{ t: 'shield', x: 206, y: 66, r: 9 }], put: 'You hang the shield on the wall by the hearth.', look: 'A shield hangs on the wall.' },
    { item: 'spear', props: [{ t: 'arms', x: 96, y: 34, v: 'spear' }], put: 'You lay the spear across the wall above the pegs.', look: 'A boar-spear rests above the pegs.' },
    { item: 'sword', props: [{ t: 'arms', x: 119, y: 42, v: 'sword' }], put: 'You hang the sword on the wall by the hearth.', look: 'An iron sword hangs on the wall by the hearth.' },
    { item: 'longsword', props: [{ t: 'arms', x: 126, y: 38, v: 'longsword' }], put: 'You hang the longsword on the wall by the hearth.', look: 'A steel longsword hangs on the wall by the hearth.' },
    { item: 'bow', props: [{ t: 'arms', x: 252, y: 40, v: 'bow' }], put: 'You hang the bow by the door.', look: 'A bow hangs by the door.' },
    { item: 'hatchet', props: [{ t: 'arms', x: 262, y: 46, v: 'hatchet' }], put: 'You hang the hatchet by the door, handy.', look: 'A hatchet hangs by the door.' },
    { item: 'venison', props: [{ t: 'hang', x: 124, y: 22, h: 8, v: 'sausages' }], put: 'You hang the venison from the rafters, up in the smoke, to keep.', look: 'Venison hangs from the rafters in the smoke.' },
    { item: 'herb', props: [{ t: 'hang', x: 196, y: 22, h: 5, v: 'herbs' }], put: 'You hang the herbs up to dry.', look: 'Herbs hang up to dry.' },
  ],
  works: [
    {
      id: 'sweep', on: ['sweep', 'sweep *', 'take snow', 'dig snow', 'push snow', 'drop snow', 'chop snow'],
      done: 'You scoop and kick the drift back out of the door until you can see the floor, and the floor is earth, beaten hard, and dry under where the snow was.',
      before: [{ t: 'drift', x: 266, y: 112, w: 52, v: 'left' }],
      look: 'Snow has blown in under the door and lies across the floor in a drift.',
      lookDone: 'The floor is swept, down to the beaten earth.',
      tap: { nouns: ['snow'], x: 248, y: 112, line: 'sweep the snow out' },
    },
    {
      id: 'roof', on: ['temper roof', 'lash roof', 'use woodpile roof', 'use roof', 'close roof', 'climb roof', 'use hatchet roof', 'chop woodpile roof'], uses: 'firewood',
      done: 'You split an armful of wood thin, climb up, and lay it across the gap in the poles, and pull the old thatch over it and weight it down. It is not handsome. The sky stops coming in.',
      want: 'You would need wood to patch it with: an armful, split thin.',
      before: [{ t: 'roofhole', x: 220, y: 20, w: 22 }],
      look: 'At the window end the thatch has fallen in, and the sky shows through it, and snow comes down.',
      tap: { nouns: ['roof'], x: 220, y: 20, line: 'patch the roof' },
    },
    {
      id: 'stool', on: ['temper stool', 'lash stool', 'use stool'],
      done: 'You fit the loose leg back into the stool and knock it home with the heel of your hand. It wobbles. It will do to sit on by the fire.',
      before: [{ t: 'stool', x: 118, y: 144, v: 'broken' }],
      after: [{ t: 'stool', x: 118, y: 142 }],
      look: 'A stool lies on its side with a leg off it.',
      lookDone: 'A stool stands by the hearth.',
      tap: { nouns: ['stool'], x: 118, y: 142, line: 'fix the stool' },
    },
    // And what takes the stuff of more than one thing: a recipe each (see data/make.ts).
    { id: 'smokerack', on: ['hang rack', 'use rack', 'lash rack'], after: [{ t: 'smokerack', x: 124, y: 22, w: 38 }], lookDone: 'A smoke rack hangs from the rafters.' },
    { id: 'doorhide', on: ['hang doorhide', 'hang deerhide', 'hang deerhide *', 'use deerhide door', 'close door', 'use doorhide door'], after: [{ t: 'doorhide', x: 278, y: 98, w: 38, h: 62 }], lookDone: 'A deer hide hangs inside the door, and keeps the draught out.' },
    { id: 'furblanket', on: ['use furblanket', 'use pelt bed', 'use furblanket bed', 'use hareskin bed'], after: [{ t: 'furblanket', x: 44, y: 84, w: 34 }], lookDone: 'A blanket of wolf and hare is spread on the bed.' },
  ],
};
