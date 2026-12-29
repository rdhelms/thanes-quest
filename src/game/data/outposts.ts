// Outposts (engine/outposts.ts): a camp out past the first wall, claimed, and built up a piece at a time.
// What each piece takes and is for, what is said of it, and what can be bought and sold at a stall.
//
// Short, all of it: this is read by somebody with an armful of wood. Each piece of the four countries'
// own (`works`) is for something nothing else in the game does as well, so that where an outpost is matters.

import type { Content, OutpostDef } from '../../engine/types';

const DAY = 9600;

export const outposts: OutpostDef = {
  // What an outpost is called until it is given a name: in turn, by its country.
  names: {
    tall: ['Firgate', 'Longshadow', 'Resin Post', 'Owl Corner', 'Deepneedle', 'Sawpit'],
    broken: ['Reedholt', 'Wet Boots', 'Heron Post', 'Slipway', 'Pike End', 'Dry Socks'],
    bare: ['Windward', 'Stonecup', 'Hoof Post', 'Far Shelter', 'Leaning Rock', 'Nobody\'s Hill'],
    black: ['Cinderfoot', 'Warm Rock', 'Soot Post', 'Embergate', 'Black Kettle', 'Ashdoor'],
  },
  claim: { takes: 400, gives: [['firewood', 2], ['cloth', 1]] },
  pieces: [
    {
      id: 'hall', label: 'A house', named: 'the house', on: 'house|hut|hall|home|cabin|roof', of: { firewood: 4, nails: 1, pelt: 2 }, long: 1600,
      why: 'A bed, a hearth and a chest, behind a door that shuts.',
      done: 'It is nearly square, and the door shuts. You shut it twice, to be sure.',
      note: 'The house is yours. Go in to sleep, store things, and do it up.',
      look: 'Your house. The pelts on the roof keep the wind out and the smell in.',
    },
    {
      id: 'wall', label: 'A wall', named: 'the wall', on: 'walls?|palisade|fence|gate|stockade', of: { firewood: 6, nails: 2 }, long: 1600,
      why: 'Nobody comes in at night. Whatever is chasing you stops at the gate, and the beasts in the country round about give up hunting you.',
      done: 'You walk all the way along it, pushing. Nothing falls over.',
      note: 'With a wall up, nothing follows you in, and the beasts close by no longer hunt you.',
      look: 'Your wall. It would not stop an army, but no army has asked.',
    },
    {
      id: 'tower', label: 'A lookout', named: 'the lookout', on: 'look ?out|tower|platform|ladder|watch ?tower', of: { firewood: 4, nails: 1 }, long: 1200,
      why: 'From the top you can see the country for miles, and it goes on your map.',
      done: 'You climb it before the last nail is in, because you want to see.',
      look: 'Your lookout. The third rung is loose. You know about the third rung.',
    },
    {
      id: 'stall', label: 'A trading stall', named: 'the stall', on: '(?:trading |market )?(?:stall|shop|counter|trading post|store|box)', of: { firewood: 2, cloth: 1 }, silver: 20, long: 800,
      why: 'Carriers leave supplies here, and take what you want to sell. They will also carry you, to another stall of yours or to Hollowmere.',
      done: 'You put up the awning, set out the box, and drop twenty silver in it so that it does not look lonely.',
      note: 'You can buy, sell, and ride with the carriers here.',
      look: 'Your stall. There is a box for the silver, and so far everybody has been honest.',
    },
  ],
  works: {
    tall: {
      id: 'work', label: 'A fletcher\'s bench', named: 'the bench', on: '(?:fletcher\'?s? )?(?:bench|target)', of: { firewood: 3, heartwood: 1, feather: 1 }, long: 1200,
      why: 'Six iron arrows from it every day, for the asking.',
      done: 'You shoot at the target to try it out. You hit the bench.',
      look: 'A bench for making arrows, and a target for being honest about them.',
      use: { on: '^(?:work at|use|sit at|go to|try)\\b.*\\bbench\\b|^fletch\\b|^(?:make|cut|get|take) (?:some |the |iron |more |six )*arrows$', try: 'work at the bench', every: DAY, time: 400, gives: ['ironarrows', 6], say: 'You sit down with a knife and a bundle of straight ones, and get up with six arrows.', after: 'You have used up today\'s straight ones. The rest are bananas.' },
    },
    broken: {
      id: 'work', label: 'Fish racks', named: 'the fish racks', on: '(?:fish |drying )?racks?|fish', of: { firewood: 3, cloth: 1 }, long: 1200,
      why: 'Three fish from them every day, for the road.',
      done: 'You set the lines, hang up the racks, and stand back. A gull is already looking at them.',
      look: 'Racks of fish, drying in the wind. You can find your way home by them in the dark.',
      use: { on: '^(?:take|get|gather|collect|check|empty|see to|use|pick)\\b.*\\b(?:fish|racks?|lines?)\\b', try: 'take the fish', every: DAY, time: 100, gives: ['char', 3], say: 'You take down three fish. The gull takes the fourth, as agreed.', after: 'The racks are empty. Give the fish a chance.' },
    },
    bare: {
      id: 'work', label: 'A reindeer pen', named: 'the reindeer pen', on: '(?:rein ?deer )?pen|rein ?deer|paddock', of: { firewood: 3, shedantler: 2 }, long: 1200,
      why: 'Take a reindeer from it, and for two days a journey on the map takes half as long.',
      done: 'You leave the gate open and put down some moss. By evening there is a reindeer in it, looking as though it had thought of this itself.',
      look: 'A reindeer in a pen. It could step over the rail, and knows it.',
      use: { on: '^(?:take|harness|hitch|ride|borrow|saddle|lead|use|fetch|get)\\b.*\\brein ?deer\\b', try: 'harness the reindeer', every: DAY, time: 100, boon: ['reins.until', 2 * DAY], say: 'You hold out some moss, and it lets you put the harness on.', note: 'For two days, any journey you make on the map takes half the time.', after: 'It is harnessed already, and has been waiting for you.' },
    },
    black: {
      id: 'work', label: 'A hot bath', named: 'the bath', on: '(?:hot )?(?:bath|pool|tub|spring)', of: { firewood: 3, blackglass: 2 }, long: 1200,
      why: 'It makes you whole, and keeps you warm for two days.',
      done: 'You dig until the hole fills by itself, line it with black glass, and test it with one toe.',
      look: 'A hot bath, dug where the ground was doing most of the work already.',
      use: { on: '^(?:bathe|wash|soak|bath|have a bath|take a bath)\\b|^(?:get|sit|go|climb|step|jump) in(?:to)?\\b.*\\b(?:bath|pool|tub|water)\\b', try: 'take a bath', every: DAY / 4, time: 400, mends: true, warms: 100, boon: ['warm.until', 2 * DAY], say: 'You get in. An hour later you remember that there was something you were going to do.', note: 'You are whole, and will stay warm for two days.', after: 'You are still pink from the last one.' },
    },
  },
  // What supplies cost at a stall, and what the carriers give for things. What comes from one of the
  // countries fetches twice as much in any of the others.
  buys: { potion: 7, smokedmeat: 4, torch: 3, firewood: 3, nails: 7, cloth: 6 },
  sells: { pelt: 4, deerhide: 3, hareskin: 1, foxpelt: 3, bearskin: 10, venison: 3, char: 1, ore: 3, feather: 1, amber: 5, heartwood: 4, eiderdown: 3, shedantler: 4, blackglass: 4, stariron: 12, wormtooth: 10 },
  box: { holds: 80, day: 25 },
  ride: { base: 4, each: 1, pace: 90 },
  // Who comes in the night, by how far out it is, to an outpost with no wall.
  raid: [['bandit', 'archer'], ['bandit', 'archer', 'bandit'], ['bandit', 'archer', 'chief']],
  words: {
    moved: 'The walls of the far country do not run quite where you remember them. The passes you opened are open, and your outposts are on your map.',
    tip: 'Nobody holds this camp. You could claim it, and make an outpost of it.',
    keep: 'Somebody has this camp already, and they are looking at you.',
    held: 'Not while there is somebody in it.',
    noPlace: 'This is no place to hold: there is a cliff over it, and no room for a door.',
    tooNear: 'There is nothing to hold here. This is still home country.',
    claimed: 'You pull down the tents, keep the poles and the cloth, and build up the fire. Then you put a flag in, so that there is no mistake.',
    claimedFort: 'You sweep out the tower, light a fire in the yard, and put your flag up where theirs was. The walls are up already. That is the good thing about a fort.',
    claimedNote: 'This is your outpost: "%s". (To change that, type CALL IT and a name.) It is on your map, and you can journey to it.',
    already: 'It is yours already. There is a flag.',
    look: 'Your outpost. The fire is lit, and the flag is up.',
    flag: 'A green flag, with a gold sun on it. It snaps in the wind as if it had somewhere to be.',
    named: '"%s," you say, and the flag flaps once.',
    pick: 'What will you build? (A star is something you have everything for.)',
    all: 'It is all built. You could sit down.',
    want: 'Still wanted: %s.',
    takes: 'It takes %s.',
    in: 'Already put in: %s.',
    putIn: 'You peg out the ground for %p, and put in what you have: %s.',
    putMore: 'You put in %s.',
    nothing: 'You have nothing to put in.',
    goBuild: 'Build it',
    goPut: 'Put in what you have',
    from: 'Where would I find that?',
    send: 'Send for the rest, %n silver',
    sent: 'You pay the carriers %n silver, and they bring what was wanted.',
    leave: 'Leave it',
    built: 'You have that already.',
    first: 'Claim the place first, and then build on it.',
    busy: 'Not with that about.',
    dark: 'You climb up and look at the dark. There is a lot of it.',
    fog: 'You climb up, and look at the inside of a cloud.',
    climb: 'You climb up, holding on to your hat.',
    noHall: 'There is no house here yet. You could build one.',
    prints: 'There are bootprints all round the house this morning. They are not yours, and there is no wall to stop them coming back.',
    tried: 'In the night somebody tried the gate, swore at it, and went away.',
    raid: 'You wake in the dark. Somebody is outside, trying to be quiet and not being good at it. You get your boots on, and go out to them.',
    raidNote: 'A wall would keep them out.',
    box: 'There is %n silver in the box.',
    buy: 'Buy',
    sell: 'Sell',
    ride: 'Ride with a carrier',
    noStall: 'There is no stall here yet. You could build one.',
    notSold: 'The carriers do not bring that. They bring %s.',
    notBought: 'The carriers have no use for that.',
    noSilver: 'You have not got the silver.',
    bought: 'You take %s, and put %n silver in the box.',
    sold: 'You leave %s, and take %n silver out of the box.',
    boxEmpty: 'There is not enough in the box to pay for it. The carriers put more in every day.',
    far: 'Nobody has that in this country, so it fetches double.',
    noRoom: 'There is no room in your pack for that.',
    noRide: 'There is no other stall of yours to ride to.',
    rideTo: 'You pay %n silver and get up behind the carrier, who says nothing for %h, which suits you both. You are put down at %s.',
    listNone: 'You have no outposts. A camp out past the first wall can be claimed, once nobody is in it.',
    listEach: '%s, %w: %p.',
    listFire: 'a fire and a flag',
    whereTo: 'Ride where?',
    home: 'Hollowmere',
  },
};

/** From Hollowmere, a carrier can be ridden with to any stall there is. */
export const outpostOffers: NonNullable<Content['offers']> = [{ label: 'Ride with a carrier', say: 'ride with a carrier', if: [{ at: ['village'] }, { flag: 'outpost.stall' }, { calm: true }] }];

const LANDS = ['tall', 'broken', 'bare', 'black'];
export const outpostFeats: NonNullable<Content['feats']> = [
  { id: 'outpost', name: 'Flag in the Snow', points: 10, if: [{ any: LANDS.map((l) => ({ flag: `outpost.${l}` })) }], did: 'You claimed a camp out past the first wall, and made an outpost of it.', shout: 'They\'ve got a flag! It\'s got a sun on it! I want a flag!' },
  { id: 'outposts', name: 'Four Corners', points: 30, if: LANDS.map((l) => ({ flag: `outpost.${l}` })), did: 'You have an outpost in every one of the four far countries.', shout: 'They\'ve got four flags now! Four! I haven\'t even got one!' },
];
