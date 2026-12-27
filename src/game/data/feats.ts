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
  { id: 'ash', name: 'Good Girl', points: 10, if: [{ flag: 'ash.home' }], did: 'You called a lost grey dog by her name, and brought her home to Toke.', shout: 'They went out in the snow and shouted for a dog. And the dog came!' },
  { id: 'peace', name: 'Room at the Farm', points: 10, if: [{ flag: 'thieves.farm' }], did: 'You found three hungry robbers a place on a farm instead of fighting them.', shout: 'They found three robbers and gave them a job! On a farm!' },
  { id: 'horse', name: 'A New Owner', points: 5, if: [{ flag: 'boy.horse' }], did: 'You found a carved wooden horse in the snow and gave it to the boy in the hall.', shout: 'They gave him his horse back! It was in the snow the whole time!' },
  { id: 'ewe', name: 'The Fourth Ewe', points: 5, if: [{ flag: 'farm.stray' }], did: "You found Gorm's lost ewe and walked her home. She has not thanked you.", shout: 'They carried a sheep home! It bit them!' },
  { id: 'cache', name: 'Hidden Money', points: 5, if: [{ flag: 'tower.looted' }], did: 'You spoke a runeword to find a hidden chest, and took the silver inside.' },
  // Living out in it
  { id: 'fish', name: 'Through the Ice', points: 5, count: { n: 1, under: 'fished.' }, did: 'You caught a fish through a hole in the ice.', shout: 'They caught a fish through a hole! With their hands, my brother says!' },
  { id: 'wild', name: 'Quiet Feet', points: 10, count: { n: 5, under: 'wild.known.' }, did: 'You got close to five kinds of wild animal without frightening them.', shout: 'They can stand next to a hare! And it stays there!' },
  { id: 'hart', name: 'A Bow for the Hart', points: 10, if: [{ flag: 'hart.bowed' }, { not: { flag: 'hart.killed' } }], did: 'You bowed to the white hart. It may have bowed back.', shout: 'They bowed to a deer, and the deer bowed back!' },
  { id: 'fed', name: 'Dinner for a Bear', points: 10, if: [{ flag: 'greyback.fed' }], did: 'You fed the Greyback, the old bear who was robbing traps, instead of killing him.', shout: 'There was a bear, and they gave it their dinner!' },
  // Getting by some other way
  { id: 'letby', name: 'Safe Passage', points: 10, count: { n: 1, under: 'let.' }, did: 'Someone was guarding the way, and you got past without a fight.', shout: 'They walked right past them, and nobody hit anybody!' },
  { id: 'slip', name: 'Under Their Noses', points: 10, if: [{ flag: 'slipped' }], did: 'You froze the guards where they stood, and walked past them.', shout: 'They froze them! And walked round them! And they were still standing there!' },
  { id: 'left', name: 'Nobody Hurt', points: 10, count: { n: 1, under: 'left.' }, did: 'You got a whole camp to pack up and leave without a fight.', shout: 'They told a whole camp to go home. And it went!' },
  { id: 'stag', name: 'A Favour for Wolves', points: 10, if: [{ flag: 'stag.freed' }], did: 'You broke a stag out of the ice for a hungry wolf pack, and they let you pass.', shout: 'They pulled a stag out of the ice for some wolves!' },
  { id: 'news', name: 'Bearer of News', points: 10, count: { n: 10, under: 'word.t.' }, did: 'You brought people ten pieces of news they had not heard.' },
  // Fought for
  { id: 'foes25', name: 'Hard to Kill', points: 10, count: { n: 25, flag: 'foes.beaten' }, did: 'You have beaten twenty-five foes, one way or another.', shout: "They've beaten twenty-five of them! I'm on six, but they were geese!" },
  { id: 'foes100', name: 'Harder to Kill', points: 20, count: { n: 100, flag: 'foes.beaten' }, did: 'You have beaten a hundred foes. There were more of them than there are people in Hollowmere.', shout: 'A hundred! They beat a hundred!' },
  { id: 'howeking', name: 'Long Live the King', points: 10, count: { n: 1, flag: 'slain.howeking' }, did: 'You fought a dead king at the bottom of his own barrow, until he agreed to lie down.', shout: "They had a fight with a king! A dead one! And they won, and he's still dead!" },
  { id: 'whitedam', name: 'Mind the Dog', points: 10, count: { n: 1, flag: 'slain.whitedam' }, did: 'You fought the White Dam, the blind mother of the hounds, at the end of an old mine.', shout: "They fought a dog as big as a cow! And it couldn't see them!" },
  { id: 'cellarer', name: 'Pest Control', points: 10, count: { n: 1, flag: 'slain.cellarer' }, did: 'You went down into a cellar about some rats, and met the one in charge.', shout: 'There was a rat THIS big! In a cellar! And they fought it with a sword!' },
  { id: 'watchcaptain', name: 'Relieved of Duty', points: 10, count: { n: 1, flag: 'slain.watchcaptain' }, did: 'You beat the captain of a dead watch, who had held his tower long after anybody needed it.', shout: 'They told the dead soldiers they could go home!' },
  { id: 'deepest', name: 'Nobody Left Downstairs', points: 30, if: ['howeking', 'whitedam', 'cellarer', 'watchcaptain'].map((k) => ({ flag: `slain.${k}`, min: 1 })), did: 'You beat the king, the captain, the White Dam and the Cellarer: the worst of everything under the ground.' },
  { id: 'spoils', name: 'Not Sold in Shops', points: 30, count: { n: 12, under: 'spoil.' }, did: 'You have every one of the twelve things that were kept at the bottom of the dark.', shout: "They've got a sword and a shield and a hat, and another sword and another hat!" },
  // Found off to one side
  { id: 'kettle', name: "Somebody Else's Tea", points: 5, if: [{ flag: 'sight.kettle' }], did: "You found a stranger's camp in the snow, lit the fire and drank the tea." },
  { id: 'skates', name: 'Skating Alone', points: 5, if: [{ flag: 'sight.skates' }], did: 'You put on an old pair of skates and went round a frozen lake.', shout: 'They went skating all by themselves! With a sword on!' },
  { id: 'door', name: 'Wipe Your Feet', points: 5, if: [{ flag: 'sight.door' }], did: 'You found a door standing in the snow with no house, and went through it anyway.', shout: "There's a door with no house, and they knocked!" },
  { id: 'lamp', name: 'A Light in the Tree', points: 5, if: [{ flag: 'sight.lamp' }], did: 'You climbed a dead tree and lit the lantern somebody had hung there.' },
  { id: 'snowman', name: 'Built to Last', points: 5, if: [{ flag: 'watcher.hard' }], did: 'You froze a snowman solid, so that he will outlast the weather.', shout: "They made a snowman that can't melt! I want one!" },
  { id: 'bell', name: 'Bell Ringer', points: 10, if: [{ flag: 'bell.rung' }], did: 'You rang the Sunken Bell.', shout: 'It was them who rang it! I heard it in bed!' },
  { id: 'keeper', name: 'The Last Name', points: 10, count: { n: 1, flag: 'vaults.named' }, did: 'You finished carving the last name on the wall of an old barrow.' },
  { id: 'tonic', name: 'Down in One', points: 5, if: [{ flag: 'tonic' }], did: "You drank Runa's tonic. It tasted like the bottom of a well.", shout: "They drank Runa's tonic! All of it!" },
  // Home, and people
  { id: 'last', name: 'The Last Drop', points: 10, if: [{ flag: 'gave.last' }], did: 'Two houses were ill and you had one flask. You chose, and gave it away.', shout: "They only had one bottle! And they gave it away! I'd have drunk it!" },
  { id: 'home', name: 'A Roof of Your Own', points: 10, if: [{ house: 'any' }], did: 'You have a house of your own, a long way from anybody who would mend it for you.', shout: 'They live in a house in the snow! All by themselves! On purpose!' },
  { id: 'called', name: 'Over the Door', points: 5, if: [{ flag: 'home.name' }], did: 'You gave your hut a name.' },
  { id: 'back1', name: 'A Light in the Window', points: 10, count: { n: 1, flag: 'back.n' }, did: 'You mended an empty house and found somebody to live in it.', shout: "There's a light over there where nobody lives! Somebody lives there!" },
  { id: 'back5', name: 'A Country Again', points: 20, count: { n: 5, flag: 'back.n' }, did: 'Five empty houses have people living in them again, thanks to you.', shout: "There's five more houses! I counted! I can count to five!" },
  { id: 'raised1', name: 'Something to Show for It', points: 15, count: { n: 1, under: 'raised.' }, did: 'You took up a great piece of building in the country, and saw it finished.', shout: "They built it! The big thing! I'm going to go and stand on it!" },
  { id: 'raised4', name: 'Written on the Map', points: 30, count: { n: 4, under: 'raised.' }, did: 'The bridge, the mill, the beacon and the drove road all stand, because of you.', shout: "They built all of them! There's nothing left for me to build!" },
  { id: 'market', name: 'Market Day', points: 15, if: [{ flag: 'market.seen' }], did: 'So many people live out in the country again that Hollowmere holds a market. You went to it.' },
  // The main story
  { id: 'hearth', name: 'Thane of Hollowmere', points: 10, if: [{ flag: 'hearth.lit' }], did: "You lit the Elder's hearth again, and were made Thane of Hollowmere." },
  { id: 'winter', name: 'The End of Winter', points: 20, if: [{ flag: 'winter.broken' }], did: 'You ended the longest winter there ever was.', shout: "They made it stop! They made the winter stop! I've got wet feet!" },
  { id: 'cup', name: 'The Cup Nobody Drinks', points: 10, if: [{ flag: 'home.cup' }], did: 'Halla always pours one cup that nobody drinks. You drank it.', shout: "They drank the cup! You're not meant to drink the cup!" },

  // Given once, and no longer: counts of this and that, and what everybody does in their first hour. Whoever has one keeps it.
  { id: 'word', old: true, name: 'Say the Word', points: 5, did: 'You learned your first runeword from a standing stone.' },
  { id: 'brew', old: true, name: 'Something in the Pot', points: 5, did: 'You brewed your first draught, and it was the right colour.' },
  { id: 'night', old: true, name: 'Under the Stars', points: 5, did: 'You slept out in the wild country, and woke up.' },
  { id: 'deer', old: true, name: 'Venison for Supper', points: 5, did: 'You hunted and killed a deer.' },
  { id: 'fire', old: true, name: 'Spark in the Snow', points: 5, did: 'You lit a campfire out in the wild country.' },
  { id: 'works', old: true, name: 'Handy with a Hammer', points: 10, did: 'You finished four repairs on your own hut.' },
  { id: 'foe', old: true, name: 'First Blood', points: 5, did: 'You won your first fight.' },
  { id: 'perk', old: true, name: 'Practice Pays Off', points: 5, did: 'You practised a skill until it earned you a perk.' },
  { id: 'story', old: true, name: 'As Good as Your Word', points: 5, did: 'You finished a quest that somebody gave you.' },
  { id: 'places10', old: true, name: 'Wayfarer', points: 5, did: 'You found ten places.' },
  { id: 'places30', old: true, name: 'Pathfinder', points: 10, did: 'You found thirty places.' },
  { id: 'places80', old: true, name: 'Far and Wide', points: 20, did: 'You found eighty places.' },
  { id: 'words', old: true, name: 'Every Stone Read', points: 20, did: 'You learned all four runewords.' },
  { id: 'spells5', old: true, name: 'More Than One Use', points: 10, did: 'You found five different uses for your spells.' },
  { id: 'bear', old: true, name: 'The Greyback', points: 10, did: 'You killed the Greyback, the great bear who had robbed traps for six winters.' },
  { id: 'perks8', old: true, name: 'Many Trades', points: 20, did: 'You earned eight perks.' },
  { id: 'work5', old: true, name: "The Elder's Right Hand", points: 10, did: 'You did five jobs for the Elder.' },
  { id: 'stories6', old: true, name: 'Everybody Knows You', points: 20, did: 'You finished six quests.' },
  { id: 'stones', old: true, name: 'Stones to Carry', points: 10, did: 'You helped to bury Ragna Toft, and carried a stone for her.' },
];

/** What the player is known as, by how much renown they have. */
export const renown: Content['renown'] = [
  { at: 0, title: 'A Stranger' },
  { at: 15, title: 'Noticed', gives: 'shout', does: 'The children of Hollowmere shout about what you did last.' },
  { at: 40, title: 'Spoken Of', gives: 'guest', does: 'Under anybody\'s roof you are given the good bed, and wake rested: for most of a day you learn quicker.' },
  { at: 80, title: 'Trusted', gives: 'price', does: 'Whoever you trade with gives you a price a silver better.' },
  { at: 140, title: 'Well Known', gives: 'half', does: 'Anybody who holds a road or a house for silver takes half.' },
  { at: 220, title: 'Honoured', gives: 'nerve', does: 'Robbers have heard who you are, and lose heart sooner.' },
  { at: 320, title: 'Renowned', gives: 'help', does: 'People you have done nothing for will come, from a long way off, to work beside you.' },
  { at: 450, title: 'Sung Of', gives: 'settle', does: 'More people come over the hills each summer, to live where you are.' },
];
