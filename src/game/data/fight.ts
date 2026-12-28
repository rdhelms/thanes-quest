// How foes carry themselves in a fight, and what is said of it (engine/foes.ts). Everything a foe
// does shows first, in a line that says what its body is doing; what that means is for the player to
// read. A line is short enough to be seen whole under the picture: 72 letters with the name in it.
//
//   %a the foe, beginning a sentence   %n its bare name   %d a number   %s whatever else goes there

import type { FightDef } from '../../engine/types';

export const fight: FightDef = {
  tempers: {
    wolf: {
      nerve: 3, breaks: 'runs', again: 0.35,
      moves: [
        { id: 'snap', sign: ['%a comes in low and quick, for your arm.', '%a darts at you, jaws open.', '%a comes round at your hip, teeth first.'], answer: 'guard', wind: 9, dmg: 1, open: 8, odds: 3, miss: '%a snaps at nothing.', taught: 'Quick as that, it turns with you. Meet it with a guard.' },
        {
          id: 'leap', pose: 1, sign: ['%a stops dead, and sinks on its back legs.', '%a goes flat to the snow, its weight all behind.', '%a gathers itself, with its eyes on your throat.'], answer: 'aside', wind: 14, dmg: 1.4, breaks: true, through: true, open: 30, odds: 2, dash: 74, from: 40, to: 70,
          miss: '%a goes past your shoulder and lands badly.', taught: 'A guard is no use to anybody lying under a wolf. Step out of its way.',
        },
      ],
      noise: true,
    },
    bear: {
      nerve: 5, breaks: 'runs', again: 0.3,
      moves: [
        { id: 'swat', sign: ['%a lifts one paw.', '%a leans over you, and a shoulder drops.'], answer: 'guard', wind: 13, dmg: 1, open: 10, odds: 2, miss: 'The paw goes by with a wind of its own.' },
        {
          id: 'rear', sign: ['%a stands up on two legs and roars, ears up.', '%a blows and stamps, ears up, and comes no nearer.'], answer: 'stand', wind: 16, dmg: 0, bluff: true, open: 0, odds: 2, from: 34, to: 80, first: true,
          miss: 'You stand. %a drops to four feet and looks elsewhere.', taught: 'It was only noise. Now that you have run, it means it.',
        },
        {
          id: 'charge', sign: ['%a drops its head, ears flat. It makes no sound.', '%a has gone quiet. Head low, ears back.'], answer: 'aside', wind: 16, dmg: 1.35, breaks: true, through: true, open: 38, odds: 2, dash: 130, from: 50, to: 100,
          miss: '%a goes by like a cart downhill, and cannot stop.', taught: 'Nothing you can hold up stops a bear. Be somewhere else.',
        },
      ],
      noise: true,
    },
    blade: {
      nerve: 4, breaks: 'yields', demands: true, again: 0.45,
      moves: [
        { id: 'cut', pose: 1, sign: ['%a draws the blade back, shoulder high.', '%a steps in, point first.', '%a cuts at you, short and quick.'], answer: 'guard', wind: 12, dmg: 1, open: 10, odds: 3, miss: 'The blade falls short.', taught: 'A short cut follows you round. Meet it with a guard.' },
        {
          id: 'heave', sign: ['%a takes a grip with both hands, over the head.', '%a swings the blade right back, both feet planted.'], answer: 'aside', wind: 17, dmg: 1.5, breaks: true, through: true, open: 30, odds: 2,
          miss: 'The blow goes into the ground where you were.', taught: 'That one came down through your guard. Step aside from a blow like that.',
        },
      ],
    },
    bow: { nerve: 3, breaks: 'yields', demands: true, moves: [{ id: 'draw', sign: ['%a draws, and holds it on you.', 'The bow comes up, and bends.'], answer: 'guard', wind: 12, dmg: 1, open: 0, odds: 1, miss: 'The arrow goes by.' }] },
    dead: {
      breaks: 'never', again: 0.25,
      moves: [
        { id: 'blow', sign: ['%a lifts an arm, as slowly as a gate.', '%a swings from the shoulder, like somebody asleep.'], answer: 'guard', wind: 16, dmg: 1, open: 12, odds: 3, miss: 'The arm comes down on nothing.' },
        {
          id: 'grasp', sign: ['%a puts out both hands, open.', "%a reaches for you, as if you were a door."], answer: 'aside', wind: 18, dmg: 0.7, breaks: true, through: true, chill: 14, open: 34, odds: 2,
          miss: 'The hands close on the air, and stay there.', taught: 'It took hold round your guard, and the cold came in. Step aside from its hands.',
        },
      ],
    },
  },
  words: {
    waits: 'This fight pauses until you act: nothing moves until you do. (Settings can turn that off.)',
    how: 'Watch what they do before they strike. A raised guard turns a quick blow. A heavy one goes through it, so step aside.\n\nThe ! over them is white for a blow you have not met before. After that it is gold for one to guard against, red for one to step out of the way of, and grey for one that is all show, and wants only standing up to.\n\nMuch of what looks like a fight can be ended without one. If they come too hard, Settings can make fights gentler.',
    yours: 'Your move',
    quiet: 'There is nothing near enough to need that.',
    roused: { man: 'There is a shout, and the rest of them come at you.', beast: 'The rest of them are up, and coming.', dead: 'All the others turn round.' },
    turned: 'Too quick to step round: it turned with you. That is one for a guard.',
    noRoom: 'There is no room to step aside here.',
    short: 'You have no breath left to step far.',
    slips: 'Your boots go from under you on the ice, with all that on your back.',
    stands: 'You stand where you are, and breathe.',
    backs: 'You go back a step at a time, facing it.',
    letGo: '%a sits down, and watches you go.',
    crash: '%a hits the %s so hard that snow comes down.', crashUnder: '%a hits the %s so hard that the roof thinks about it.',
    slid: "%a's feet go out from under it on the ice.",
    slidMan: '%a goes down hard on the ice.',
    open: '%a is staggered. Strike now, and it counts for more.',
    again: 'That was only the first of two. Some of them come straight back with another.',
    between: 'They have you between them. Get your back to something.',
    bolts: { beast: '%a has had enough. It goes, and looks back once.', man: '%a runs for it.' },
    yields: '"Enough!" %a throws down the blade, hands up.',
    given: ['"Whatever you say," says %n, not moving. "I\'ve put it down. You saw me put it down."', '%a nods, quickly, and keeps both hands where you can see them.', '"Yes," says %n, before you have finished. "Yes. All right."'],
    gone: '%a is going, and does not turn round to answer.',
    yieldsBow: '"Enough!" %a drops the bow, hands up.',
    never: '%a looks at you, and does not kneel. They have heard about you.',
    cowed: 'The grey dog has stopped. She will not come on, and she will not go.',
    demand: ['"Silver," says %n. "On the ground. Then you can go."', '"Whatever you have," says %n, "we have less. Put it down."', '"That\'s a full pack," says %n. "Let\'s see it empty."'],
    demandKnown: '"That\'s the one who kills people with their hands up," says %n.',
    demandNamed: '"I know who that is," says %n, and takes half a step back. "Nobody said it would be you."',
    demandSpared: '"I know you," says %n. "You let them go. Put it down, and so will we."',
    gives: { all: 'You throw down %d silver. They count it, and step back.', none: 'You have no silver to give, and they can see it.' },
    shout: 'You shout, with everything you have in you.',
    shoutTwice: 'You shout again. They have heard that one.',
    shoutMan: '%a laughs.',
    shoutDead: 'There is nobody in there to hear it.',
    torch: 'You swing the lit torch in front of you. Nothing with fur will come past that.',
    torchDead: 'You swing the lit torch in front of you. The dead do not mind it.',
    torchNone: 'You have no torch.',
    torchOut: 'The torch gutters, and is out.',
    meat: { one: 'You throw %s wide of you. The nearest goes for it.', done: '%a takes it, and is gone with it.', none: 'You have no meat to throw.', man: 'Nobody here is that hungry.' },
    cover: 'You get your back to the %s.',
    stopped: { yours: 'It stops in the %s, short of them.', theirs: 'The arrow thuds into the %s beside you.' },
    coverNone: 'There is nothing here to put your back to.',
    dazzle: 'The light goes up in their faces, and they flinch from it.',
    slick: 'Frost runs out from your feet, and the ground goes to glass. Whatever comes at you fast will not stop.',
    ice: { none: 'You have no ice to throw.', hot: 'It goes off against %n like a pane of glass, and there is a good deal of steam.', cold: 'It breaks on %n, in a shower of blue splinters.' },
    pack: 'You let the pack fall, and what was in it. It will lie there.',
    packNone: 'There is nothing on your back worth dropping.',
    packUp: 'You gather it all up again, and shrug the pack onto your back.',
    packPart: 'You take up all you have room for. Still on the ground: %s.',
    packFull: 'There is no room on your back for any of it: %s.',
    packOn: 'Your pack is on your back.',
    packThere: 'Your pack is not here. You let it fall at %s.',
    spared: ['%a looks at you a moment longer, to be sure, and goes.', '%a gets up slowly, and goes off without turning round.'],
    purse: '%a holds it out at arm\'s length: %d silver, and a door-key. Then goes.',
    purseNone: '%a turns out an empty purse. Then goes, and leaves you a door-key.',
    struck: '%a still had both hands up.',
    handsUp: '%a has both hands up. (STRIKE THEM DOWN, if you mean it.)',
    look: { yields: '%a is on both knees in the snow, hands up, waiting to see what you are.', bolts: '%a is getting away from you as fast as it can.', cowed: 'The grey dog stands off among the trees with her head low. She is not looking at your throat now. She is looking at your hands.' },
    aside: '"Enough," says the one who does the talking. "It\'s only silver." They put up their blades and stand away from the gap.',
    passDriven: { wolf: 'What is left of the pack goes up over the rocks, and does not come back down. The way through is open.', man: 'There is nobody left standing in the gap to stop you. The way through is yours.' },
  },
};
