// What the hero learns to do in a fight from having it done to them (engine/farmoves.ts). Each is some
// foe's own way of striking: met rightly often enough, whoever's it was, it is the hero's as well.
//
//   %a the foe, beginning a sentence   %n its bare name   %s whatever else goes there

import type { Content, MovesDef } from '../../engine/types';

export const moves: MovesDef = {
  times: 3,
  shown: 3,
  list: [
    {
      id: 'heavy', name: 'Heavy blow', line: 'heavy blow', cost: 12, blade: true, near: 52,
      of: ['heave', 'watchheave', 'captainheave', 'kingcleave'],
      said: '^(?:(?:strike|deal|give|land|hit)(?: \\w+)? )?(?:a |with a )?(?:heavy|mighty|great|two-handed|overhead)(?: blow| cut| swing| strike)?$|^(?:strike|hit|swing|cut)(?: \\w+){0,2} (?:hard|harder|as hard as (?:i|you) can|with both hands|from overhead)$',
      seen: 'Twice you have been out from under that: both hands, up over the head. Once more, and you could do it yourself.',
      got: 'The third time you stepped out from under that blow, your own hands had started to do it.',
      text: 'Both hands, from over the head. More than twice as hard, straight through a shield, and it staggers.',
    },
    {
      id: 'leap', name: 'Leap', line: 'leap at them', cost: 10, near: 150,
      of: ['leap', 'longleap', 'houndleap', 'lionleap', 'ratjump'],
      said: '^(?:leap|jump|spring|pounce)(?: (?:at|on|onto|over to|to|for)(?: the| my)?(?: \\w+){1,3})?$',
      seen: 'Twice you have watched something gather itself and jump, and not been there. Once more, and you would know how it is done.',
      got: 'You have watched it three times now: down on the back legs, eyes on where you mean to be, and go. There is no more to it than that.',
      text: 'Across a good deal of ground in one bound, over whatever is in the way, and down on them. Nothing hits you in the air.',
    },
    {
      id: 'round', name: 'Felling cut', line: 'felling cut', cost: 14, blade: true, near: 50,
      of: ['felling', 'trollsweep'],
      said: '^(?:(?:make|swing) )?(?:a |the )?(?:felling (?:cut|blow|swing|stroke)|round cut)$|^(?:swing|cut|strike|slash|hit)(?: \\w+)? (?:all round|all around|right round|in a circle|everybody|everyone|all of them|them all)(?: \\w+)?$|^(?:spin|whirl)(?: round| around)?$',
      seen: 'Twice you have seen that swing go right round, as if at a tree. Once more, and you would have the way of it.',
      got: 'Set both feet, pick a place, and go right round. They do it to trees all day, and by now you could.',
      text: 'Right round, at the full length of your arm. Everybody near you is hit by it, and thrown back.',
    },
    {
      id: 'thrust', name: 'Long thrust', line: 'long thrust', cost: 9, blade: true, near: 80,
      of: ['thrust', 'captainlunge'],
      said: '^(?:make )?(?:a |the )?long thrust$|^(?:thrust|lunge)(?: (?:at|for)(?: the| my)?(?: \\w+){1,2})?$|^run (?:the )?(?!to |at )\\w+(?: \\w+)? through$',
      seen: 'Twice the point has gone by you, a long way out from whoever was behind it. Once more, and you would see how.',
      got: 'It is all in the back foot. You have had that point go past you three times, and now you know where it comes from.',
      text: 'A long step, and the point a long way in front of you. It goes through everybody in line, and stops whoever is running at you.',
    },
    {
      id: 'run', name: 'Shield run', line: 'shield run', cost: 14, shield: true, near: 140,
      of: ['shieldrun', 'boarcharge'],
      said: '^(?:make )?(?:a |the )?shield (?:run|charge|rush|bash)$|^(?:charge|barge|rush)(?: (?:at|into|through)?(?: ?the| ?my)?(?: \\w+){1,2})?$|^(?:charge|run|rush|barge)(?: \\w+){0,3} with (?:the|my) shield$',
      seen: 'Twice somebody has come by you behind a shield, going too fast to see out. Once more, and you would have the trick of it.',
      got: 'Shoulder in behind it, head down, and do not stop. It has gone by you three times, and you have a shield of your own.',
      text: 'Behind your shield, straight through them. Arrows stop on it, and nobody in the way keeps their feet.',
    },
    {
      id: 'kick', name: 'Snow in their eyes', line: 'kick snow at them', cost: 7, near: 72,
      of: ['ashes', 'shake'],
      said: '^(?:kick|throw|fling|scoop|chuck|toss) (?:(?:up |a handful of |a fistful of |some |the )*)(?:snow|ash|ashes|dirt|grit|embers|dust|sand)(?: .*)?$|^blind (?:the )?\\w+(?: \\w+)?$',
      seen: 'Twice you have been out of the way of a faceful of hot ash. Once more, and you would think of doing it yourself.',
      got: 'It is not a noble way to fight. It has very nearly worked on you three times.',
      text: 'Whoever is in front of you loses the blow they had begun, and stands there rubbing their eyes. The dead do not mind it.',
    },
    {
      id: 'roar', name: "Bear's roar", line: 'roar like a bear', cost: 10, near: 150,
      of: ['rear', 'icebearshow', 'swerve'],
      said: "^(?:roar|bellow|growl)(?: like (?:a|the) (?:\\w+ )?bear| at (?:the |all of )?(?:\\w+ ?){1,2})?$|^(?:give |do )?(?:a |the )?bear's roar$",
      seen: 'Twice you have stood still for a great deal of noise with nothing behind it. Once more, and you could make it yourself.',
      got: 'You know now what is behind a noise like that, which is nothing at all. Nobody else needs to know it.',
      text: 'Everything living loses the blow it had begun, and a good part of its nerve. It works on each of them once.',
    },
  ],
  words: {
    head: 'Fighting moves', none: '  None yet. Meet a foe\'s heavy blow rightly three times, and it is yours to use.', part: '%s: seen twice', half: '%s: seen once',
    learned: 'You could do that yourself, now. (%s.)',
    how: '%n: %t\n\nIt takes %d breath. It has a button in a fight, and you can type it.',
    nobody: 'There is nobody here to try it on.', breath: 'You have not the breath for that.', far: 'They are too far off, and going further.',
    blade: 'That wants a blade in your hand.', shield: 'That wants a shield on your arm.',
    untaught: 'You have not the way of that yet. Somebody out there has, if you were to watch them do it.',
    more: 'Another move...', pick: 'Which?', short: 'no breath left', stale: 'they have heard it', back: 'Never mind',
    split: 'Straight through the shield, and out of the other side of it.', missed: 'There is nobody there when it lands.',
    halts: '%a was on the way to you, and runs onto the point.', eyes: '%a has a faceful of it, and cannot see.', noEyes: 'It goes in where the eyes were. Nobody minds.',
    great: 'It is a good deal bigger than you are, and does not seem to notice.', roars: 'You roar. There is a silence, after it, with everybody in it looking at you.', roarOld: 'They have heard that one.', roarDead: 'The dead have heard louder.',
    ready: 'You are a match, now, for the country past the %s wall of mountains.', nth: ['next', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'],
    grown: 'There was a time when these would have had the better of you. It was not so long ago.',
  },
};

export const moveFeats: NonNullable<Content['feats']> = [
  { id: 'borrowed', name: 'Borrowed, Not Returned', points: 10, count: { n: 1, under: 'move.have.' }, did: 'You learned to fight a new way, from somebody who was trying it on you.', shout: 'They tried to hit you and you LEARNED it? Hit me! No, wait.' },
  { id: 'owntrick', name: 'With Their Own Trick', points: 15, if: [{ flag: 'move.back' }], did: 'You finished somebody with the very blow they had taught you.', shout: 'That was THEIR one! You did their own one at them!' },
  { id: 'allmoves', name: 'The Whole Repertoire', points: 40, count: { n: moves.list.length, under: 'move.have.' }, did: 'You have learned every fighting move there is to be learned from being on the wrong end of it.', shout: 'Do the bear! Do the bear! Now do the jumping one!' },
];
