// Where nobody jokes (Content.grave): beside the dead and the dying, and at a burial. What the game says
// anywhere, to anything, is dry, and some of it is a joke; here is what it says there instead.
// `npm run qa -- solemn` tries every verb in these places, and lists any stock line nobody has judged.

import type { Content } from '../../engine/types';

export const grave: NonNullable<Content['grave']> = {
  // Somebody lying as they were laid: on a shelf in a barrow, or in the grass under the tree.
  laid: {
    said: /\b(?:dead|somebody|bodies|people)\b(?! stands)[^.]*\b(?:lie|lies|laid|lying)\b/i,
    words: /^(?:dead|body|bodies|corpses?|man|woman|person|people|folk|one|ones|mother|bones)$/,
  },
  when: [
    // A child who is hardly breathing.
    [{ at: ['hall'] }, { not: { flag: 'hearth.lit' } }],
    [{ at: ['hollow', 'hangtree', 'barrow'] }],
    // The dead on watch, until they are let go.
    [{ at: ['northgate'] }, { not: { flag: 'gate.open' } }],
    // Ragna on her sledge; and her people at the ford, waiting to bring her over.
    [{ near: 'mourner', d: 600 }],
    [{ at: ['ford'] }, { flag: 'bier.light' }, { not: { flag: 'bier.buried' } }],
    // Somebody dead by his own hearth.
    [{ near: 'shuthouse', d: 600 }],
  ],
  says: {
    'You take a swing at nothing, to keep your hand in. Nothing takes it well.': 'There is nobody here to fight.',
    'You wave it about over your head. Nothing out there takes it personally.': 'You lift it, and lower it again.',
    "You pack one and throw it. It goes wide, and bursts without a sound.":
      "You let go of the snow you were holding.",
    "A hollow voice says nothing at all. Wrong saga.":
      "Nothing answers.",
    "There is nowhere to hide that a wolf's nose would not find. You stand up again, with snow down your neck.":
      "There is nobody here to hide from.",
    "When a pelt is worth taking, you take it. You have learned not to be sentimental about what tried to eat you.":
      "No.",
    "There is nothing here to swim in, for which you should be grateful.":
      "There is nothing here to swim in.",
    "You follow for a while. The trail crosses another, and that one a third, and all of them turn out to be yours.":
      "There is nobody going anywhere.",
    "You have no line, no hook, and no patience. The fish are safe.":
      "There is nothing here to fish in.",
    "You pack a good one, and look round for somebody who deserves it, and have to let it drop.":
      "You take up a handful of the snow, and let it go again.",
    "You pack a handful of the snow into a ball, look round for somebody to throw it at, and throw it at nobody.":
      "You take up a handful of the snow, and let it go again.",
    "You pack a snowball, look round for somebody to throw it at, and think better of it.":
      "You let go of the snow you were holding.",
    "You kick the snow. It goes up in the air, and most of it comes down on you.":
      "You kick the snow. It does not help.",
    "You pat the snow. It says nothing at all.":
      "The snow gives a little under your hand.",
    "You say goodbye to the place. It takes it well.":
      "You say goodbye, under your breath.",
    "You shove the snow along in front of you, for the pleasure of it, and stop when it is up to your knees.":
      "You push the snow aside. More of it slides down into the place.",
    "You are wearing a good deal of it already.":
      "There is enough of it on you already.",
    "You sing the one verse you know. The echo improves it slightly.":
      "You sing the one verse you know, low, to the end of it.",
    "You smile. Your face has to be reminded how.":
      "You try to. It does not stay.",
    "You wish, briefly and hard. Nothing changes, which is the usual arrangement.":
      "You wish, hard. Nothing changes.",
    "You dance a few steps. Nobody applauds, but nobody stops you either.":
      "Not here.",
    "You jump, and come down again in the same place.":
      "You stay on your feet, where you are.",
    "You nod. Nods are free.":
      "You nod.",
    "You swear at the cold. It does not mind.":
      "You swear at the cold, under your breath.",
    "You raise an empty hand to nobody. It is not much of a toast.":
      "You raise an empty hand.",
    "You bow, to nobody in particular, and straighten up again.":
      "You bow your head, and stand so for a moment.",
    "You bow. It costs nothing, and you straighten up again.":
      "You bow your head, and stand so for a moment.",
    "There is nothing here that needs hitting. Give it time.":
      "There is nothing here that needs hitting.",
    "You have nothing to light it with, and it would not thank you.":
      "You have nothing to light it with.",
    "It does not need chopping, and would not thank you.":
      "There is nothing here to chop.",
    "You are hungry, but not that hungry. Not yet.":
      "You are not hungry, here.",
    "You breathe on it until your lips are numb. It does not notice. Nothing you carry is hot enough to argue with a winter like this one.":
      "You breathe on it until your lips are numb. Nothing you carry is hot enough.",
    "You clear your throat. It is a good start, and you leave it at that.":
      "You clear your throat, and find there is nothing to say.",
    "What you can see of yourself is mostly boots. (STATUS says the rest.)":
      "You have snow to the knee, and you are still on your feet. (STATUS says the rest.)",
    "You have nothing to ride on but your boots.":
      "There is nothing here to ride.",
    "You have nothing to write with. It is probably as well.":
      "You have nothing to write with.",
    "You put your hood back. The cold takes hold of both your ears at once, and after as long as seems decent you put it up again.":
      "You put your hood back, and stand bareheaded for as long as the cold lets you.",
    "They will not stand still for it. You make it eleven, and then nine, and then you begin to feel sleepy.":
      "You count, and lose your place, and do not begin again.",
    "Your tongue sticks to it. It is some time before you can say what you think of the idea.":
      "No.",
    "You could, but you would look ridiculous and gain nothing.":
      "There is no use in that.",
    "A crow watches you do it, and says nothing.":
      "Nothing comes of it.",
    "Nothing happens, though you were quite sure about it.":
      "Nothing happens.",
    "You try. The snow goes on being snow.":
      "You try. It changes nothing.",
    "You could not lift that to weigh it if you tried.":
      "You leave that where it is.",
    "You turn out your whole pack, look at it all lying there, and put it back again. Name what you mean to leave.":
      "Name what you mean to leave.",
  },
  starts: { 'You take a swing at ': 'You lift your hand to it, and let it fall.' },
};
