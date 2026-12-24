// Things worth having done for their own sake, and what the player comes to be known as for them.
// Each says plainly beforehand how it is done, except the few that are secrets. Points for the
// stories themselves are given where they happen (`score`); these are counted beside them.

import type { Content } from '../../engine/types';

export const feats: Content['feats'] = [
  // The first hour
  { id: 'fire', name: 'Spark in the Snow', points: 5, if: [{ any: [{ flag: 'fire.made' }, { flag: 'slept.out' }] }], how: 'Make a fire out in the wild country.', did: 'You made a fire out in the wild country, where a fire still takes.' },
  { id: 'foe', name: 'First Blood', points: 5, count: { n: 1, flag: 'kills' }, how: 'Win a fight.', did: 'You won your first fight.' },
  { id: 'word', name: 'Say the Word', points: 5, count: { n: 1, of: 'words' }, how: 'Read a runeword from a standing stone.', did: 'You read a runeword from a standing stone, and it stayed with you.' },
  { id: 'perk', name: 'Practice Makes', points: 5, count: { n: 1, of: 'perks' }, how: 'Practise a skill until it earns you a perk.', did: 'You practised until it told.' },
  { id: 'story', name: 'As Good as Your Word', points: 5, count: { n: 1, of: 'quests' }, how: 'Finish something somebody asked of you.', did: 'You finished what somebody asked of you.' },
  { id: 'brew', name: 'Something in the Pot', points: 5, count: { n: 1, flag: 'brew.made' }, how: 'Brew a draught from what grows wild.', did: 'You brewed a draught, and it was the right colour.' },
  { id: 'deer', name: 'Venison', points: 5, if: [{ flag: 'deer.killed' }], how: 'Hunt a deer.', did: 'You hunted your own supper, and brought it down.' },
  { id: 'fish', name: 'Through the Ice', points: 5, count: { n: 1, under: 'fished.' }, how: 'Catch a fish.', did: 'You sat by a hole in the ice until something came up it.' },
  { id: 'night', name: 'Under the Stars', points: 5, if: [{ flag: 'slept.out' }], how: 'Sleep a night out in the wild by your own fire.', did: 'You slept out in the wild country, and woke up.' },
  // The country
  { id: 'places10', name: 'Wayfarer', points: 5, count: { n: 10, under: 'seen.' }, how: 'Find 10 places.', did: 'You have found 10 places.' },
  { id: 'places30', name: 'Pathfinder', points: 10, count: { n: 30, under: 'seen.' }, how: 'Find 30 places.', did: 'You have found 30 places.' },
  { id: 'places80', name: 'No Blank Left', points: 20, count: { n: 80, under: 'seen.' }, how: 'Find 80 places.', did: 'You have found 80 places.' },
  { id: 'wild', name: 'Quiet Feet', points: 10, count: { n: 5, under: 'wild.known.' }, how: 'Watch 5 kinds of wild animal without frightening them.', did: 'You have stood still long enough to know 5 kinds of wild animal.' },
  { id: 'words', name: 'Every Stone Read', points: 20, count: { n: 4, of: 'words' }, how: 'Learn all 4 runewords.', did: 'You know all 4 runewords.' },
  { id: 'bell', name: 'Bell Ringer', points: 10, if: [{ flag: 'bell.rung' }], how: 'Ring the Sunken Bell.', did: 'You rang the Sunken Bell, which had waited a long time to be answered.' },
  // Fighting, and what is learned by it
  { id: 'foes25', name: 'Hard to Kill', points: 10, count: { n: 25, flag: 'kills' }, how: 'Win 25 fights.', did: 'You have felled 25 foes.' },
  { id: 'foes100', name: 'Harder to Kill', points: 20, count: { n: 100, flag: 'kills' }, how: 'Win 100 fights.', did: 'You have felled 100 foes.' },
  { id: 'bear', name: 'The Greyback', points: 10, if: [{ quest: 'greyback', min: 2 }], how: 'Bring down the great grey bear that robs the traps in the wild.', did: 'You brought down the Greyback, who had robbed traps for six winters.' },
  { id: 'perks8', name: 'Many Trades', points: 20, count: { n: 8, of: 'perks' }, how: 'Earn 8 perks.', did: 'You have earned 8 perks.' },
  // Home, and people
  { id: 'home', name: 'A Roof of Your Own', points: 10, if: [{ flag: 'home.at' }], how: 'Claim an empty hut for your own.', did: 'You have a door of your own to shut.' },
  { id: 'works', name: 'Handy', points: 10, count: { n: 4, under: 'home.done.' }, how: 'Do 4 pieces of work on your own hut.', did: 'You have done 4 pieces of work on your own hut.' },
  { id: 'back1', name: 'A Light in the Window', points: 10, count: { n: 1, flag: 'back.n' }, how: 'Mend an empty house, and find somebody to live in it.', did: 'There is a light in a window that was dark.' },
  { id: 'back5', name: 'A Country Again', points: 20, count: { n: 5, flag: 'back.n' }, how: 'Bring people back to 5 empty houses.', did: 'There are people in 5 houses that were empty.' },
  { id: 'work5', name: "The Elder's Right Hand", points: 10, count: { n: 5, flag: 'bounty.n' }, how: 'Do 5 jobs for the Elder.', did: 'You have done 5 jobs for the Elder.' },
  { id: 'stories6', name: 'Everybody Knows You', points: 20, count: { n: 6, of: 'quests' }, how: 'Finish 6 stories.', did: 'You have finished 6 stories.' },
  // The main story
  { id: 'hearth', name: 'Thane of Hollowmere', points: 10, if: [{ flag: 'hearth.lit' }], how: "Finish The Cold Hearth.", did: "The Elder's hearth burns, and you are Thane of Hollowmere." },
  { id: 'winter', name: 'The End of Winter', points: 20, if: [{ flag: 'winter.broken' }], how: 'Finish Where the Wind Stops.', did: 'You ended the longest winter there ever was.' },
  // Found by those who look, and by those who type
  { id: 'ash', name: 'Good Girl', points: 10, secret: true, if: [{ flag: 'ash.home' }], how: '', did: 'You called a grey dog by her name in the pinewood, and brought her home to Toke.' },
  { id: 'horse', name: 'Somebody to Belong To', points: 5, secret: true, if: [{ flag: 'boy.horse' }], how: '', did: 'You carried a carved horse in from the snow, and found it somebody to belong to.' },
  { id: 'peace', name: 'Room at the Farm', points: 10, secret: true, if: [{ flag: 'thieves.farm' }], how: '', did: 'You brought three robbers a field instead of a fight.' },
  { id: 'cup', name: 'The Cup Nobody Drinks', points: 10, secret: true, if: [{ flag: 'home.cup' }], how: '', did: 'You drank it.' },
];

/** What the player is known as, by how much renown they have. */
export const renown: Content['renown'] = [
  { at: 0, title: 'A Stranger' },
  { at: 15, title: 'Noticed' },
  { at: 40, title: 'Spoken Of' },
  { at: 80, title: 'Trusted' },
  { at: 140, title: 'Well Known' },
  { at: 220, title: 'Honoured' },
  { at: 320, title: 'Renowned' },
  { at: 450, title: 'Sung Of' },
];
