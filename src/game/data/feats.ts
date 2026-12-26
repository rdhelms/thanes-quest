// Things worth having done for their own sake, and what the player comes to be known as for them.
// Nobody is told of these beforehand, or asked for more of anything: each is something the player
// did, found or thought of, remarked on once, afterwards. The name is a whole phrase, never one that
// trails off, and `did` says plainly what the player did, so that it makes sense read by itself a
// month later: what, to whom, and a joke only if there is room for one after that.
// What is solemn is left alone: burying the dead has none. Points for the stories themselves are
// given where they happen (`score`); these are counted beside them.

import type { Content } from '../../engine/types';

export const feats: Content['feats'] = [
  // The first hour
  { id: 'fire', name: 'Spark in the Snow', points: 5, if: [{ any: [{ flag: 'fire.made' }, { flag: 'slept.out' }] }], did: 'You lit a campfire out in the wild country.' },
  { id: 'word', name: 'Say the Word', points: 5, count: { n: 1, of: 'words' }, did: 'You learned your first runeword from a standing stone.' },
  { id: 'ash', name: 'Good Girl', points: 10, if: [{ flag: 'ash.home' }], did: 'You called a lost grey dog by her name, and brought her home to Toke.' },
  { id: 'peace', name: 'Room at the Farm', points: 10, if: [{ flag: 'thieves.farm' }], did: 'You found three hungry robbers a place on a farm instead of fighting them.' },
  { id: 'brew', name: 'Something in the Pot', points: 5, count: { n: 1, flag: 'brew.made' }, did: 'You brewed your first draught, and it was the right colour.' },
  { id: 'horse', name: 'A New Owner', points: 5, if: [{ flag: 'boy.horse' }], did: 'You found a carved wooden horse in the snow and gave it to the boy in the hall.' },
  { id: 'ewe', name: 'The Fourth Ewe', points: 5, if: [{ flag: 'farm.stray' }], did: "You found Gorm's lost ewe and walked her home. She has not thanked you." },
  { id: 'cache', name: 'Hidden Money', points: 5, if: [{ flag: 'tower.looted' }], did: 'You spoke a runeword to find a hidden chest, and took the silver inside.' },
  // Living out in it
  { id: 'night', name: 'Under the Stars', points: 5, if: [{ flag: 'slept.out' }], did: 'You slept out in the wild country, and woke up.' },
  { id: 'deer', name: 'Venison for Supper', points: 5, if: [{ flag: 'deer.killed' }], did: 'You hunted and killed a deer.' },
  { id: 'fish', name: 'Through the Ice', points: 5, count: { n: 1, under: 'fished.' }, did: 'You caught a fish through a hole in the ice.' },
  { id: 'wild', name: 'Quiet Feet', points: 10, count: { n: 5, under: 'wild.known.' }, did: 'You got close to five kinds of wild animal without frightening them.' },
  { id: 'hart', name: 'A Bow for the Hart', points: 10, if: [{ flag: 'hart.bowed' }, { not: { flag: 'hart.killed' } }], did: 'You bowed to the white hart. It may have bowed back.' },
  { id: 'fed', name: 'Dinner for a Bear', points: 10, if: [{ flag: 'greyback.fed' }], did: 'You fed the Greyback, the old bear who was robbing traps, instead of killing him.' },
  // Getting by some other way
  { id: 'letby', name: 'Safe Passage', points: 10, count: { n: 1, under: 'let.' }, did: 'Someone was guarding the way, and you got past without a fight.' },
  { id: 'slip', name: 'Under Their Noses', points: 10, if: [{ flag: 'slipped' }], did: 'You froze the guards where they stood, and walked past them.' },
  { id: 'left', name: 'Nobody Hurt', points: 10, count: { n: 1, under: 'left.' }, did: 'You got a whole camp to pack up and leave without a fight.' },
  { id: 'stag', name: 'A Favour for Wolves', points: 10, if: [{ flag: 'stag.freed' }], did: 'You broke a stag out of the ice for a hungry wolf pack, and they let you pass.' },
  { id: 'news', name: 'Bearer of News', points: 10, count: { n: 10, under: 'word.t.' }, did: 'You brought people ten pieces of news they had not heard.' },
  // Found off to one side
  { id: 'kettle', name: "Somebody Else's Tea", points: 5, if: [{ flag: 'sight.kettle' }], did: "You found a stranger's camp in the snow, lit the fire and drank the tea." },
  { id: 'skates', name: 'Skating Alone', points: 5, if: [{ flag: 'sight.skates' }], did: 'You put on an old pair of skates and went round a frozen lake.' },
  { id: 'door', name: 'Wipe Your Feet', points: 5, if: [{ flag: 'sight.door' }], did: 'You found a door standing in the snow with no house, and went through it anyway.' },
  { id: 'lamp', name: 'A Light in the Tree', points: 5, if: [{ flag: 'sight.lamp' }], did: 'You climbed a dead tree and lit the lantern somebody had hung there.' },
  { id: 'snowman', name: 'Built to Last', points: 5, if: [{ flag: 'watcher.hard' }], did: 'You froze a snowman solid, so that he will outlast the weather.' },
  { id: 'bell', name: 'Bell Ringer', points: 10, if: [{ flag: 'bell.rung' }], did: 'You rang the Sunken Bell.' },
  { id: 'keeper', name: 'The Last Name', points: 10, count: { n: 1, flag: 'vaults.named' }, did: 'You finished carving the last name on the wall of an old barrow.' },
  { id: 'tonic', name: 'Down in One', points: 5, if: [{ flag: 'tonic' }], did: "You drank Runa's tonic. It tasted like the bottom of a well." },
  // Home, and people
  { id: 'home', name: 'A Roof of Your Own', points: 10, if: [{ flag: 'home.at' }], did: 'You claimed an empty hut as your home. The roof has a hole in it.' },
  { id: 'called', name: 'Over the Door', points: 5, if: [{ flag: 'home.name' }], did: 'You gave your hut a name.' },
  { id: 'works', name: 'Handy with a Hammer', points: 10, count: { n: 4, under: 'home.done.' }, did: 'You finished four repairs on your own hut.' },
  { id: 'back1', name: 'A Light in the Window', points: 10, count: { n: 1, flag: 'back.n' }, did: 'You mended an empty house and found somebody to live in it.' },
  { id: 'back5', name: 'A Country Again', points: 20, count: { n: 5, flag: 'back.n' }, did: 'Five empty houses have people living in them again, thanks to you.' },
  { id: 'raised1', name: 'Something to Show for It', points: 15, count: { n: 1, under: 'raised.' }, did: 'You took up a great piece of building in the country, and saw it finished.' },
  { id: 'raised4', name: 'Written on the Map', points: 30, count: { n: 4, under: 'raised.' }, did: 'The bridge, the mill, the beacon and the drove road all stand, because of you.' },
  { id: 'market', name: 'Market Day', points: 15, if: [{ flag: 'market.seen' }], did: 'So many people live out in the country again that Hollowmere holds a market. You went to it.' },
  // The main story
  { id: 'hearth', name: 'Thane of Hollowmere', points: 10, if: [{ flag: 'hearth.lit' }], did: "You lit the Elder's hearth again, and were made Thane of Hollowmere." },
  { id: 'winter', name: 'The End of Winter', points: 20, if: [{ flag: 'winter.broken' }], did: 'You ended the longest winter there ever was.' },
  { id: 'cup', name: 'The Cup Nobody Drinks', points: 10, if: [{ flag: 'home.cup' }], did: 'Halla always pours one cup that nobody drinks. You drank it.' },

  // Given once, and no longer: counts of this and that. Whoever has one keeps it.
  { id: 'foe', old: true, name: 'First Blood', points: 5, did: 'You won your first fight.' },
  { id: 'perk', old: true, name: 'Practice Pays Off', points: 5, did: 'You practised a skill until it earned you a perk.' },
  { id: 'story', old: true, name: 'As Good as Your Word', points: 5, did: 'You finished a quest that somebody gave you.' },
  { id: 'places10', old: true, name: 'Wayfarer', points: 5, did: 'You found ten places.' },
  { id: 'places30', old: true, name: 'Pathfinder', points: 10, did: 'You found thirty places.' },
  { id: 'places80', old: true, name: 'Far and Wide', points: 20, did: 'You found eighty places.' },
  { id: 'words', old: true, name: 'Every Stone Read', points: 20, did: 'You learned all four runewords.' },
  { id: 'spells5', old: true, name: 'More Than One Use', points: 10, did: 'You found five different uses for your spells.' },
  { id: 'foes25', old: true, name: 'Hard to Kill', points: 10, did: 'You won twenty-five fights.' },
  { id: 'foes100', old: true, name: 'Harder to Kill', points: 20, did: 'You won a hundred fights.' },
  { id: 'bear', old: true, name: 'The Greyback', points: 10, did: 'You killed the Greyback, the great bear who had robbed traps for six winters.' },
  { id: 'perks8', old: true, name: 'Many Trades', points: 20, did: 'You earned eight perks.' },
  { id: 'work5', old: true, name: "The Elder's Right Hand", points: 10, did: 'You did five jobs for the Elder.' },
  { id: 'stories6', old: true, name: 'Everybody Knows You', points: 20, did: 'You finished six quests.' },
  { id: 'stones', old: true, name: 'Stones to Carry', points: 10, did: 'You helped to bury Ragna Toft, and carried a stone for her.' },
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
