// How each person speaks (see engine/voice.ts). The game has things that anybody might have to say:
// goodbye, that they had heard, that a neighbour has a hole in the roof, that they do not know. What
// is to be said comes from how things stand; how it is said comes from here, so that no two people
// say the same thing in the same words.
//
//   as      how they talk, for whoever writes the next line for them
//   never   what they would not say: `npm run qa -- repeats` holds them to it
//   says    a line for each thing there is to say, with | between two ways of putting it
//
//   good sad fear wonder use   told a piece of news, by what sort of news it is; meh: that means nothing to them
//   told knew right            told it again; told what they knew; told how it really was
//   heard mull still           what has come to them; what they have made of it; nothing new since
//   carry word got back        sending word to somebody, what the word is, getting some, and hearing it was given
//   sorry bye ack              an apology, a goodbye, and being told something they have nothing to say to
//   news need                  passing on what has happened somewhere, and that somebody is in want of help (%n at %p)
//   here mine                  something in front of them, and something of their own (data/around.ts; %t is its name)
//   plain where there unbeen   what anybody knows (data/common.ts); where somebody is, or that they are in the room;
//                              and of a place they have never been to, only which way it is
//   thanks                     for help with their house
//
//   %f what is told, to follow "that"   %r the same, in short   %b what it had become by the time it got there
//   %n somebody else   %F a sentence of news   %d which way that is   %p where they are   %w the way there
//
// Those who live out in the country have more to say, of the house and the road (engine/settletalk.ts):
//
//   %n %p %d   who, where, and which way        %f something to eat   %s wood, or food
//   air fine wild game land road far others   what they add to a plain fact (data/settletalk.ts): of bad
//                              weather and good, a beast, deer, the ground, a road, a long way off, a neighbour
//   full more                  given all the wood or food they wanted, and some of it
//   thanked                    being thanked, where there is nothing they have been thanked for before
//   in.*                       what they say of their own trouble, where they have more to say than that it is so
//   hurt laden                 what they say first, seeing the player badly hurt, or bent under a pack
//   handy.<skill>              and once each time the player has come on at something they have an eye for
//   wait.*                     of the house they are waiting for (the three who come before the thaw)

import type { VoicesDef } from '../../engine/types';

/** One person's lines, one thing to a row. */
const lines = (text: string): Record<string, string[]> =>
  Object.fromEntries(text.trim().split('\n').map((row) => {
    const at = row.indexOf(':');
    return [row.slice(0, at).trim(), row.slice(at + 1).split(' | ').map((s) => s.trim())];
  }));

export const voices: VoicesDef = {
  // ---------------------------------------------------------------------------------------------
  // Hollowmere
  halla: {
    as: 'Warm, broad and practical. Everything comes round to feeding somebody, or to what is owed.',
    never: /\bperhaps\b/i,
    says: lines(`
      here: "%f," says Halla, and wipes her hands to say it. | "That? %f," says Halla. "Sit down, you're making it look untidy."
      mine: "%f," says Halla. "And I'd not swap it for the Elder's." | "Mine, for my sins," says Halla. "%f."
      good: "Oh, that's worth stopping work for," says Halla. "Say it again." | "%r," says Halla, and puts another bowl out, for nobody yet. "That wants celebrating. I'll water it less." | "Well! That's done me more good than the ale does anybody."
      wonder: "You're making that up," says Halla, and looks at your face. "You're not." | "I've had that story off men with four ales in them," says Halla, "and not believed it. You've had one." | "%r? Say it to the whole room. They'll drink on that for a week."
      sad: Halla does not say anything for a moment. "Well. Somebody ought to know it. That's two of us." | "Oh, love," says Halla. She says it to whoever it was, and not to you.
      fear: "Don't tell me that and then go back out in it," says Halla. | "Then you'll eat before you go near it," says Halla. "I'm not having it said I sent anybody up there empty."
      use: "I'll pass that over the counter with the change," says Halla. "They'll all have it before the pot's empty." | "That's worth a bowl to somebody. I'll see they get told."
      meh: "That's a thing for somebody, I'm sure," says Halla. "I'd not know whose table to put it on."
      told: "You told me. I've told everybody else since." | "I had that off you already, love, and it was hotter the first time." | "%f. I know. I've been dining out on it, and I never go out."
      knew: "That one came in the door and hung its coat up a while ago," says Halla. "But you were nearer to it than we were." | "It's all round the inn, that. I may have helped."
      heard: "Here, you'll know," says Halla. "They're saying %f. Is that so?"
      right: "So it's only that %f?" Halla laughs. "What we heard was that %b. I gave a man a free ale for that."
      mull: "%f," says Halla. "I said it out loud to the pot, to see if it still sounded true."
      still: "The same as I said, love. It's kept warm, that's all." | "Nothing new. The stew's the same as well."
      carry: "If you're going by %n, say there's a bowl here that wants using. Would you?"
      word: says there is a bowl here that wants using
      got: "From %n? All that way?" Halla is pink with it. "Tell %n the stool's still there."
      back: "You saw %n? And was %n eating?" says Halla. "Thank you. I do wonder."
      sorry: "Whatever for?" says Halla. "Come and get warm."
      bye: "Off already? Come back when you're hungry," says Halla. | "Have you eaten?" says Halla. "Then go on. Shut the door on the cold side."
      ack: "Is that right?" says Halla. She has stopped wiping to listen. "Well. I'm glad you've somebody to say it to." | Halla nods all the way through that, and gives you the end of a loaf, as if it might help.
      news: "Now, what was I going to tell you? Yes," says Halla. "%F."
      need: "I've been keeping a bowl warm for %n, and nobody's come in for it," says Halla. "That's not like %p. Would you look in, love?" | "%n sent to say not to worry," says Halla. "So I'm worrying. It's %p you'd want."
      plain: "Sit, and I'll tell you," says Halla. "%f." | "%f," says Halla, over her shoulder, with both hands in the pot. | "I'd have thought you'd picked that up at the bar," says Halla. "%f."
      where: "%n's %p," says Halla. "Fed, as far as I know." | "You'll want to try %p for %n," says Halla. "Say there's stew."
      there: "%n's behind you, love," says Halla. "I've only the one room."
      unbeen: "That's %w, that is," says Halla. "I've poured for people who'd been. I've not."
      hurt: "Sit," says Halla. "You're dripping on my floor, and it's not snow. Sit down before you do anything."
      laden: "You look like a pedlar's horse, love," says Halla. "There's a chest by the wall there. Nobody's touched it but me, and I only dusted it."
      handy.speech: "You've got better at asking for things," says Halla. "You used to just stand there." | "They come in and say the Thane said this, the Thane said that," says Halla. "Nobody used to know what you'd said." | "I'd put you behind this bar," says Halla. "You'd have the rings off their fingers, and they'd thank you."
      handy.hardiness: "You've stopped stamping your feet when you come in," says Halla. "I noticed that." | "Shut the door! Oh. You'd forgotten it was cold," says Halla. "So would I like to."
      thanks: "That's supper, and the next supper," says Halla, with her sleeves already up. "And nobody has to know what was going to be in it." | "You've no idea what I was about to do with a turnip," says Halla.
      in.larder: "I've nothing to put in the pot, love," says Halla. "Three haunches, that's all I'd want. Or hares. I'd not be proud about hares."
    `),
  },
  sigga: {
    as: 'Quick, bright and out of breath: one thing leads to another. Dough, flour, ovens, everybody\'s business.',
    never: /\bsilver\b/i,
    says: lines(`
      here: "%f!" says Sigga. "I walk by it so often I'd stopped looking." | "Oh, that! %f," says Sigga, and leaves a white thumbprint in the air.
      mine: "%f," says Sigga, "and there's flour in it. There's flour in everything I've got." | "Mine! %f," says Sigga. "Don't lean on it."
      good: "Oh! Oh, I'd hug you, only I'm all over flour," says Sigga. | "%r! I've got to tell somebody. I've got to tell EVERYBODY. Hold this." She gives you a cloth. | "That'll go in the bread," says Sigga. "I knead better when I'm pleased. You'll taste it."
      wonder: "No!" says Sigga. "No. Really? No!" | "%r? Wait till I tell somebody. I'll have to find somebody." | "And you just walked up and said it," says Sigga, "as if it was the time of day!"
      sad: Sigga's hands stop. She looks at them. "Oh, no," she says. "I'm glad you told me. I'm not glad, but I'm glad you told me." | "I'll bake for them," says Sigga, after a bit. "I don't know who'll eat it. I'll bake it anyway."
      fear: "I'll bar the door after you, and I'll feel silly, and I'll bar it," says Sigga. | "Don't! I'm on my own with that oven when it's still dark," says Sigga. "I'll hear feet."
      use: "Is that so? Nobody tells you anything, with your head in an oven."
      meh: "Is it?" says Sigga. "I'm sure it's very interesting. Is it? I've lost my place now."
      told: "You did say! I like hearing it from you, mind." | "%f, yes, I know, I've told it four times, and it gets better."
      knew: "Oh, we've all been talking of nothing else," says Sigga. "Go on, though. Tell it again from the beginning."
      heard: "Is it true %f?" says Sigga. "Only I've been saying so all morning, and I ought to have asked first."
      right: "Only that %f?" Sigga looks a little let down. "I'd told people that %b!"
      mull: "It went round in my head with the dough, all morning," says Sigga. "%f. Round and round."
      still: "I said, didn't I? I think I said. I say so many things." | "Nothing's happened since, and I've been watching the whole square!"
      carry: "You'll see %n before I do! Say it smells of bread here, and that it's a pity to waste it."
      word: says it smells of bread there, and that it is a pity to waste it
      got: "Well! I was only just thinking of %n," says Sigga. "I was, too. It was between the third loaf and the fourth."
      back: "So %n got my message! I didn't like to ask," says Sigga, who was about to.
      sorry: "Oh, don't, I've forgotten it already," says Sigga. "What was it?"
      bye: "Mind how you go! I mean it, I've seen the state of that road." | "Wait, wait," says Sigga, and looks for something to give you, and can't find it. "Go on, then! Next time."
      ack: "Oh, I KNOW," says Sigga, who did not. | "Well, I never thought of it like that," says Sigga, thinking of it, and getting flour on her nose.
      news: "Did you hear? You can't have, I've only just," says Sigga. "%F!"
      need: "You're going by %p, aren't you?" says Sigga. "You are now! Only I had word from %n, and then the bread wanted turning, and I've been thinking about it ever since!" | "It's %n, over at %p," says Sigga. "I started telling Odd about it and burned a whole tray!"
      plain: "Oh, I know this one!" says Sigga. "%f!" | "%f," says Sigga, all in one breath, and goes on kneading. | "Well, it's what they all say," says Sigga. "%f. I say it too."
      where: "%n? %p! At least, unless it's moved on since I looked," says Sigga. "People do." | "You've come the wrong way for %n," says Sigga. "Try %p. Take a bun."
      there: "%n's there! Right there!" says Sigga, and points with a spoon.
      unbeen: "%w, isn't it?" says Sigga. "Is it nice? You'll have to tell me. I've never been past the ford."
      hurt: "You're BLEEDING," says Sigga. "You are, there, and there. Oh, don't look at it. I'll look at it. No, I won't."
      laden: "Are you moving house?" says Sigga. "What's all that on your back? Is any of it for me?"
      handy.craft: "You made that? With those hands?" says Sigga. "I can't make a shelf. I've tried. It's more of a slope." | "They ought to have you do my oven door," says Sigga. "It hangs. You could just look at it, and it might be frightened."
      thanks: "Oh, you've got it! You've really got it!" says Sigga, and claps, and there is a cloud. | "I'm not going to cry," says Sigga, crying. "It's the flour."
      in.chill: "It's the little ones," says Sigga. "They went through the ice on the trough, both of them, up to here! I've had them in blankets by the oven since, and their teeth won't stop. Have you got anything hot in a bottle?"
    `),
  },
  marta: {
    as: 'Dry, upright and exact. Says the kind thing as if it were a complaint. Her mending is always in her hands.',
    never: /!|\blove\b/i,
    says: lines(`
      here: Marta looks at it over the needle. "%f." | "%f," says Marta. "It has not moved since you last came in."
      mine: "%f," says Marta. "I have not complained of it. I am mentioning it." | "It answers," says Marta. "%f."
      good: "Well," says Marta. "I shall have to find something else to be gloomy about." | "%r." Marta finishes the row. "I am told that good news comes in threes. I have never been given the other two." | "Good," says Marta. She says it to her needle, but you were meant to hear.
      wonder: "I am too old to be surprised," says Marta, who is. | "And you say it as if you were telling me the price of fish."
      sad: "I see," says Marta, and then nothing, for rather longer than usual. | Marta puts in a stitch, and takes it out again. "Yes," she says. "It would be something like that."
      fear: "I had been sleeping so well," says Marta. | "You might have kept that until after supper," says Marta. "Thank you for telling me, all the same."
      use: "I shall see that it gets to whoever ought to have found it out for themselves."
      meh: "I am sure that matters to somebody," says Marta. "It is a large country."
      told: "I am old," says Marta, "and not deaf." | "%f. I know. I have had time to have opinions about it."
      knew: "It had come to my attention," says Marta. | "I was told that some time ago," says Marta, "and at greater length."
      heard: "I am told %f," says Marta. "I am told a great many things. Is it so?"
      right: "Ah. I had been told that %b," says Marta. "I did think that somebody would have mentioned it sooner."
      mull: "I have been turning it over," says Marta. "That %f. I have decided I mind it less than I expected to."
      still: "You have just asked me that. I was hoping you would think of something better." | "As I was saying. No. I had finished."
      carry: "If you should be passing %n, you might give my regards. I would not like it to get about."
      word: sends her regards, and would not like it to get about
      got: "%n sent that? Is %n ill?" There is a pause. "Say I send the same."
      back: "You gave it to %n, did you?" Marta looks at something else. "And there was no laughing? Then thank you."
      sorry: "I accept," says Marta. "I have no idea what it was, but I accept."
      bye: "Goodbye," says Marta. "Do try to come back with the same number of fingers." | "Go on, then," says Marta. "The door sticks. It is not personal."
      ack: "I have heard you," says Marta. "I am deciding whether to say anything." She sews. It seems that she is not. | "Thank you for telling me," says Marta, quite as if she meant it.
      news: "I am told these things," says Marta. "I do not know why. %F."
      need: "I have had a message from %p," says Marta. "It says that everything is perfectly all right. I would go and see." | "%n has stopped complaining," says Marta. "I don't care for that. It is %p, for anybody with legs."
      plain: "%f," says Marta. "I had supposed that was generally known." | Marta bites off a thread. "%f. You may tell the others that you had to ask." | "%f," says Marta. "There. Now you know as much as the children."
      where: "%n is %p," says Marta. "I make it my business to know." | "You will find %n %p," says Marta, "if you do not stand about."
      there: "%n is standing in this room," says Marta. "I should ask while that is so."
      unbeen: "It is %w," says Marta. "I have never been, and I have never been asked to."
      hurt: "You are holding your side," says Marta. "I am not going to ask. I am going to look at you until you go and see to it."
      laden: "You have brought the whole country in with you," says Marta. "Some of it might have been left where it was."
      handy.speech: "You speak better than you did," says Marta. "I had been prepared to go on making allowances." | "I had words ready for that quarrel at the well," says Marta, "and I am told you had been by, and it was over. I was quite put out."
    `),
  },
  odd: {
    as: 'A smith. Few words, and most of them about iron. Pleased is a grunt; very pleased is two.',
    never: /!|\bI think\b/i,
    says: lines(`
      here: Odd jerks his chin at it. "%f." | "%f," says Odd. "I've looked at worse."
      mine: "%f," says Odd. "Don't move it." | "Mine," says Odd. "%f."
      good: "Hm," says Odd, and then, a while after, "hm," again. He is delighted. | "%r. Good iron, that," says Odd. It is the best he can say of anything. | "That'll hold," says Odd.
      wonder: "Who weighed it?" says Odd. Nobody weighed it. "Hm." | "I'd want to see how it was put together," says Odd.
      sad: Odd turns the hammer over, and turns it back. He does not hit anything for a bit. | "That's a cold thing to carry about," says Odd. "Put it down here. I'll have half."
      fear: "What are they wearing?" says Odd. "Leather? Mail? It matters where you hit it." | "I'll put an edge on something," says Odd, and has started.
      use: "Good. I'll put that where I can find it," says Odd, and taps his head, and leaves soot on it.
      meh: "Is it made of anything?" says Odd. It is not. "Then I couldn't tell you."
      told: "Once is enough to drive a nail," says Odd. | "%f. You said. It's cooled since."
      knew: "Knew that," says Odd. "Tova told me. Tova told the anvil."
      heard: "They say %f," says Odd. "They say a lot. Did you see it, or hear it?"
      right: "I'd been told that %b," says Odd. "I said it wouldn't bear the weight."
      mull: "%f," says Odd. "Been hitting things in time to it all morning."
      still: "Same as it was," says Odd. "Iron doesn't change its mind either." | "I've said it. It's gone hard now."
      carry: "If you see %n, there's a knife here wants collecting," says Odd. "No, there isn't. Say it anyway."
      word: says there is a knife that wants collecting, and then that there isn't
      got: "%n did?" says Odd. "Hm." He stands up straighter to work, after that.
      back: "%n laughed, I expect," says Odd. "Good. That was what it was for."
      sorry: "Things break," says Odd. "I'd have no trade if they didn't."
      bye: "Bring back whatever you're carrying," says Odd. "In however many bits." | Odd lifts the hammer an inch, which is goodbye, and lets it down, which is work.
      ack: Odd gives it some thought. "Could be," he says. | "Right," says Odd. He has taken it in. You can tell by how he hits the next one.
      news: "Customer told me," says Odd. "%F."
      need: "Heard from %p," says Odd. "Didn't say much. Wouldn't have sent at all, if it was nothing."
      plain: "%f." Odd puts the iron back in. "Next." | "%f," says Odd. That is all of it. | Odd grunts. "%f. Any fool knows that." He looks at you. "Well. You do now."
      where: "%n? %p," says Odd, and hits something. | Odd jerks his head at the road. "%p. That's where %n is."
      there: Odd points at %n with the tongs.
      unbeen: "%w," says Odd. "No iron in it that I've heard of. So I've not been."
      hurt: "You're dented," says Odd.
      laden: Odd takes hold of your pack by the strap and lifts it an inch. "Hm," he says. "I've shod lighter."
      handy.blade: Odd looks at your blade, and then at the wrist behind it. "You've stopped hitting things with the flat," he says. | "Edge is wearing even," says Odd. "That's you, that is. That's not me." | "I used to sharpen that," says Odd. "Now I just look at it."
      handy.craft: "You've grown handy with that hatchet," says Odd. "You cut with the grain now." | "Show me your hands," says Odd. He turns them over. "Hm." He turns them back. "Hm." | Odd moves along the bench, without a word, so that there is room at it for two.
      handy.block: "Rim's cut, and the boss is clean," says Odd, of your guard. "Good. That's the right way round." | "Whatever hit that, it hurt itself," says Odd.
      thanks: "That's iron," says Odd, and has it in the fire before you have let go of it. | Odd weighs it in his hand. "Hm," he says. Then he says it again.
      in.iron: "No iron," says Odd. "Been beating a hinge into a different hinge. Two lumps would do it. Or any nails you've got spare."
    `),
  },
  fenn: {
    as: 'A scholar, and never lets it lie. Corrects, cites, gets excited, and is rude to hide being fond.',
    never: /\bI don't know\b/i,
    says: lines(`
      here: "%f," says Fenn, without looking up, and then looks up. "Why? What have you found?" | "Observe it," says Fenn. "%f."
      mine: "%f," says Fenn. "I have a system. It is not a visible one." | "That is mine, and in its right place," says Fenn. "%f."
      good: "%r?" says Fenn. "Splendid! That contradicts two books and a letter." | "I shall write it in the margin," says Fenn, "next to where it says that it could never happen." | "Hah!" says Fenn. He looks round for somebody to have been right in front of. "Hah."
      wonder: "Slower," says Fenn, who has found a pen. "From the beginning. And leave nothing out because you think it is dull." | "%r! And you walked past it to come and tell me? Go BACK!" | "There is a word for that," says Fenn, "and I shall be awake all night looking for it."
      sad: Fenn takes his eyeglass off and cleans it, and it was not dirty. | "It is always in the books as a number," says Fenn. "So many, in such a winter. One forgets to ask who."
      fear: "I have read about that," says Fenn. "I had hoped it was a mistake in the copying." | "Then the old accounts are true," says Fenn, "and I owe an apology to a man who has been dead two hundred years."
      use: "Noted," says Fenn, and notes it, on his sleeve.
      meh: "I am sure it is somebody's subject," says Fenn. "It is not mine."
      told: "You are repeating yourself," says Fenn, "which I had thought was my part." | "%f. I have it written down, with the date, and what you were wearing."
      knew: "My dear Thane," says Fenn, "I knew that before you had finished drawing breath."
      heard: "It is being said that %f," says Fenn. "On no authority whatever. Were you there?"
      right: "The account I had," says Fenn, "was that %b. You see what comes of not writing things down."
      mull: "I have checked it against everything I own," says Fenn. "That %f. Nothing I own is any help. It is WONDERFUL."
      still: "I refer you to my previous answer," says Fenn. | "Has something changed in the last minute? No? Nor has it here."
      carry: "Tell %n that I was right," says Fenn. "About what is no matter. It will annoy."
      word: says that he was right, and will not say about what
      got: "A message? From %n?" Fenn reads your face as if it were spelt badly. "Tell %n it was a very poor sentence, and that I was glad to have it."
      back: "And was %n annoyed?" says Fenn. He is told so, and is content.
      sorry: "An apology!" says Fenn. "How very old-fashioned. I shall press it in a book."
      bye: "Yes, yes. Shut the door, the pages lift," says Fenn. "And come back! I had not finished the sentence." | "If you must go, notice things," says Fenn. "Nobody ever notices things."
      ack: "That is an assertion," says Fenn. "I have several of those already. Bring me a reason to go with it." | "Hm! Do you know, that may even be true," says Fenn.
      news: "I have this at third hand, and you may treat it accordingly," says Fenn. "%F."
      need: "I have been working on the assumption that all is well at %p," says Fenn. "The evidence is against it. Go and look, would you? I can't cite a rumour."
      plain: "Elementary," says Fenn. "%f. I could give you the reference." | "%f," says Fenn, "and I am surprised that you had to come to a scholar for it." | "It is generally agreed that %f," says Fenn. He sniffs. "I agree with it myself, which is rarer."
      where: "%n is to be found %p," says Fenn, "if what one wants is conversation." | "My last observation of %n was %p," says Fenn. "I do not keep a table."
      there: "%n is over there," says Fenn, "and has been listening for some time."
      unbeen: "It lies %w," says Fenn. "I have read of it. I have not been. The two are more alike than people think."
      hurt: "You are bleeding on the seventh chapter," says Fenn. "No, sit. SIT. The book will dry. You may not."
      laden: "Is that all of it books?" says Fenn, looking at your pack with sudden hope. "No. No, I suppose not."
      handy.sorcery: "You no longer close your eyes when you say them," says Fenn. "It took me eleven years to stop." | "That candle leaned toward you as you came in," says Fenn. "You did not see it? I did. I shall write it down." | "I had meant to correct your vowels," says Fenn. "I find I have been taking notes on them instead."
      handy.lore: "You are saying the old words from the chest now," says Fenn, "and not from the teeth. It makes ALL the difference." | "There were three people living who could say that word properly," says Fenn. "I shall have to alter the page."
    `),
  },
  toke: {
    as: 'A hunter, shy, sparing. Leaves gaps. Sees everything as tracks, wind and standing still.',
    never: /!|\bvery\b/i,
    says: lines(`
      here: Toke looks where you are looking. "%f." | "%f," says Toke, to it, more than to you.
      mine: "%f," says Toke. "It does me." | "%f." Toke straightens it a little, though it was straight.
      good: Toke thinks about it, and it is some time before the smile gets there. | "That's good, that is," says Toke, to the floor. | "%r." He nods. "I'd wondered why the birds were easier."
      wonder: "I'd have stood there till dark, looking at that," says Toke. | "%r," says Toke slowly, as if it might take fright.
      sad: Toke does not say anything. After a time there is a hand on your shoulder, and then it is taken away. | "Ah," says Toke, and looks at the door until it is easier to talk.
      fear: "Which way was the wind?" says Toke. You tell him. "Then it knew you were there." | "I'd seen the prints," says Toke. "I'd hoped they were something else's."
      use: "I'll go round by there," says Toke. "Quietly."
      meh: "I'd not know," says Toke. "It's not a thing that leaves tracks."
      told: "You said." There is a long pause. "I'd not forgotten." | "%f. Aye. I've been following it about since."
      knew: "I'd seen the signs of it," says Toke.
      heard: "Somebody said %f," says Toke. He waits a bit. "You go out. Would you know?"
      right: "It was that %b, when it came by me," says Toke. "I didn't think it had the feet for it."
      mull: "That %f," says Toke. "I sat up with it. I'm not done."
      still: "Nothing's moved," says Toke. | "It's as I said." He listens. "Aye."
      carry: "If you're by %n," says Toke. "You could say. You know." He thinks. "That I'm about."
      word: is about
      got: "%n said that?" Toke goes and stands somewhere else for a bit. "That was good of %n."
      back: "You found %n, then," says Toke. "Good. I'd have gone, only I'd have had to talk."
      sorry: "No harm," says Toke, and seems to mean it.
      bye: "Go well," says Toke. By the time you have got your gloves on, there is a nod to go with it. | "Walk on the hard edge," says Toke. "It's quieter." That was goodbye.
      ack: Toke nods. He goes on nodding for a while after you have stopped. | "Aye," says Toke. "I'd have said the same, if I'd said it."
      news: "There was something," says Toke, and thinks. "%F. That was it."
      need: "Went by %p," says Toke. "Saw %n. Something's not right there. It's how they were standing."
      plain: "%f," says Toke. He thinks about whether there is any more. There is not. | Toke looks at his boots. "%f. That's all I know. About that." | "%f." It is the most he has said since breakfast, and he stops there.
      where: "%n was %p," says Toke. "By the tracks." | "Try %p," says Toke. "For %n. I'd go up slowly."
      there: Toke looks at %n, and then at you, and then at the floor.
      unbeen: "That's %w." Toke shakes his head. "I've seen the smoke of the weather over it. That's all."
      hurt: "Sit down," says Toke. "You're leaving a trail."
      laden: "I heard you," says Toke. "From the ford. It's the pack. It creaks."
      handy.archery: "You let go of it, now," says Toke. "You used to throw it." | "I found one of yours, in a stump," says Toke. "Couldn't get it out. I left it. People should see it." | Toke has been looking at the way you stand. After a bit he goes and stands like it.
      handy.tracking: "You came in on the hard edge of the path," says Toke. "You'd not have, once." | "I crossed your tracks," says Toke. "Nearly missed them." It is the best thing he knows how to say.
    `),
  },
  gorm: {
    as: 'A farmer, humble and easily surprised. Never sure he has it right. Sheep, fields, his hat.',
    never: /\bof course\b/i,
    says: lines(`
      here: "Well, now. %f," says Gorm, and has a look, to be sure. | "%f," says Gorm. "Unless it's changed since breakfast."
      mine: "%f," says Gorm, and takes his hat off to it, nearly. | "That's one of mine, that is," says Gorm. "%f."
      good: "Well, I'm blessed," says Gorm. "I'll go about all day with that inside me, like soup." | "I'll tell the ewes," says Gorm. "They like to be kept up with things." | Gorm takes his hat off for it. Then he does not know what to do with the hat.
      wonder: "You wouldn't have me on?" says Gorm. "I'm easily had on." | "%r. I'd not have thought of that if I'd sat here till harvest."
      sad: Gorm turns his hat round, all the way, by the brim. "That's a pity," he says. "That's a great pity." | "I never know what to say," says Gorm. "I'd say it, if I did."
      fear: "I'd best count the sheep," says Gorm. | "I'm not a brave man," says Gorm. "I'll shout, though. I've a good shout."
      use: "That'll be a help to somebody that knows what to do with it," says Gorm.
      meh: "That's over my head, that," says Gorm. "Most things are. It's nice up there, I expect."
      told: "You told me. I've thought of nothing else, bar turnips." | "%f. That's it. I had it right! I said it to a ewe, and I wasn't sure."
      knew: "I did hear," says Gorm. "I thought I'd heard it wrong."
      heard: "I don't know if I've got this right," says Gorm. "But I was told %f."
      right: "There, I knew I'd got hold of the wrong end," says Gorm. "I'd been telling people that %b."
      mull: "I keep stopping with the fork in my hand," says Gorm. "It's that %f."
      still: "Only what I said. I've not had time to learn anything else." | "It's just me," says Gorm, "same as it was."
      carry: "If you should see %n, say the ewes are well," says Gorm. "No. Say I am. Say we all are."
      word: says that the ewes are well, and that he is, and that they all are
      got: "%n thought of ME?" says Gorm. He looks behind him.
      back: "And %n didn't mind being bothered?" says Gorm. "I worried, after."
      sorry: "Oh, no, it'll have been my fault," says Gorm.
      bye: "Right you are," says Gorm. "Look in on us. We're generally here. It's a farm." | Gorm walks you as far as he can without leaving what he is doing.
      ack: "I wouldn't know about that," says Gorm. "But you say it very well." | "Is that so?" says Gorm, and you can see him putting it by to ask somebody.
      news: "I may have this wrong," says Gorm. "%F."
      need: "I don't like to say, and I may have it wrong," says Gorm. "Only %n waved at me from %p, and I don't think it was hello."
      in.roof: "I think it was me," says Gorm, holding his hat on. "I said it was a good tight roof. I said it out loud."
      in.snow: "I expect there's a way in," says Gorm, looking at the door, and the drift, and the door. "I only wanted my other hat."
      in.wolves: "It's the sheep they want. I don't think it's me," says Gorm. "They come down from %k when it's dark. I go out and say shoo."
      in.stray: "I've counted wrong, or there's one gone," says Gorm. "I hope I've counted wrong. Only there's prints going %e."
      in.stack: "I keep thinking there's more round the back," says Gorm, of the woodstack. "I've been round the back."
      in.chill: "I'm only a bit damp," says Gorm, and shakes, and his hat shakes with him. "It's been since the trough."
      in.nerves: "I lie there and think I've left the gate," says Gorm. "So I get up, and I haven't. Then I think, did I shut it, coming back?"
      in.dark: "I was to take some over," says Gorm, and looks at the load, and the sky. "I'd get there. I'm not sure I'd get me back. You've not a light?"
      thanks: "You never did that for us," says Gorm. You did. "You never." | "I'd have got to it by harvest," says Gorm. "Next harvest. Thank you."
      in.hay: "It's all cut," says Gorm, "and it wants to be under cover before the rain finds out about it. You wouldn't have an hour?"
      in.ill: "It's only a cough," says Gorm, and has it. It takes some time. "There. It's been like that since the wood ran low."
      plain: "I think it's that %f," says Gorm. "Don't go by me." | "%f," says Gorm. "There! I did know one." | "Now, my father always said %f," says Gorm. "He was right about most things that weren't sheep."
      where: "%n'll be %p, I should think," says Gorm. "I'm often wrong." | "I'd have said %p," says Gorm. "For %n. But you go by yourself."
      there: "Isn't that %n there?" says Gorm. "It looks like %n."
      unbeen: "They tell me it's %w," says Gorm. "I've never been further than the gate. There's a lot to see at the gate."
      hurt: "Is that all yours?" says Gorm. "The red? I'd sit down, if I had that much of it on the outside."
      laden: "I had an ox stood like that," says Gorm. "Just before."
      handy.craft: "I put my hand on that fence post of yours," says Gorm, "and it didn't move. I thought I'd done something wrong."
    `),
  },
  tova: {
    as: 'Seven. Her own logic, followed all the way. Asks more than she answers. Names things.',
    never: /\bperhaps\b|\bsuppose\b/i,
    says: lines(`
      here: "%f," says Tova. "I looked at it for a whole morning once." | "That's got a name," says Tova. "I haven't told anybody. %f."
      mine: "%f," says Tova. "You can have a turn, but only one." | "It's MINE," says Tova. "%f."
      good: "I knew it!" says Tova, who did not. | "%r!" Tova tells the nearest thing to her, which is a cup. | "That's the best one today," says Tova. She is keeping a list.
      wonder: "Can I see it?" says Tova at once. "Is it far? How far is far?" | "Did it look at you?" says Tova. "Things look at you, if you look first."
      sad: "Oh," says Tova. "Were they on their own?" You do not know what to say to that. | Tova thinks about it with her whole face. "Somebody should tell them it's all right," she says.
      fear: "I wouldn't be scared," says Tova. She comes a little closer to you. | "Tell it again," says Tova, "but in the daytime."
      use: "I'll tell everybody," says Tova, and will.
      meh: "Is that all of it?" says Tova.
      told: "You TOLD me. I told you what I think." | "I know that one. Do another."
      knew: "I knew that before you did," says Tova. It may be so.
      heard: "Is it true %f?" says Tova. "I said it was. Is it?"
      right: "I liked it better when it was that %b," says Tova.
      mull: "I dreamed about it," says Tova. "That %f. I was in it."
      still: "You already did that one," says Tova. | "I'm still doing what I was doing," says Tova.
      carry: "If you see %n, say hello from me. Say it twice."
      word: says hello, twice
      got: "To ME?" Tova thinks. "Say hello back. Three times. Then I've won."
      back: "Did you say it twice to %n?" says Tova. You did. "Good."
      sorry: "You have to say what for," says Tova, "or it doesn't count."
      bye: "Bye!" says Tova, and waves until you have had to wave back twice. | "Are you coming back?" says Tova. "You have to say when."
      ack: "Why?" says Tova. | "I didn't know that," says Tova. "I know it now, though. So that's one more."
      news: "Guess what," says Tova, and does not wait. "%F!"
      need: "%n's got a secret," says Tova. "It isn't a nice one. I can tell, because nobody will say what's the matter at %p. ARE you going to find out?"
      plain: "%f," says Tova. "I thought grown-ups knew that." | "I know that," says Tova. "%f. Ask me a hard one." | "%f." Tova thinks. "But why?"
      where: "%n's %p," says Tova. "I know where everybody is. I count." | "I saw %n go," says Tova. "To be %p. It takes nine hundred steps."
      there: "That's %n," says Tova. "There. With the face."
      unbeen: "It's %w," says Tova. "I'm not allowed. You could go, and I could be told."
      hurt: "Your blood is coming out," says Tova. "You need it in. I had a splinter once, and I needed it out. So it's the opposite of that."
      laden: "If you fell over," says Tova, "you'd be like a beetle. Would you wave your legs? You should practise."
      handy.blade: "I've been watching how you hold it," says Tova, "and I've been doing it with a spoon, and nobody has beaten me yet."
    `),
  },
  girl: {
    as: 'Eight or nine, and in the middle of building something. You are in her light.',
    never: /\bplease\b/i,
    says: lines(`
      here: "%f," says the girl, and measures it with her eye, for later. | "That? %f." The girl wipes her nose. "I could make a better one."
      mine: "%f," says the girl. "I know where all the good bits of it are." | "You can't have it," says the girl. "%f."
      good: "Good," says the girl. "You can hold this, then." It is a stick. | "That's nice," says the girl, with her tongue out at one corner, working.
      wonder: The girl stops, and that is the first time you have seen it. "How BIG?" she says. | "I could make one of those," says the girl. "If I had the right stones."
      sad: "I'll make them one," says the girl. "So there's something."
      fear: "It can't come here," says the girl. "I've got a wall up."
      use: "Tell the boy," says the girl. "He does the remembering."
      meh: "You're standing on his arm," says the girl.
      told: "You said, and I was busy," says the girl. "I'm still busy." | "I've put it in already," says the girl, and points at something in what she is building.
      knew: "Everybody knows THAT," says the girl.
      heard: "He says %f," says the girl, and jerks her head at the boy. "He's always wrong. Is he?"
      right: "So it's not that %b," says the girl. "I'd have to start the whole thing over."
      mull: "%f," says the girl. "I've left room for it."
      still: "I haven't finished," says the girl. | "Go round," says the girl. "Not that way. Round."
      carry: "Tell %n I've got as far as the arms."
      word: has got as far as the arms
      got: "From %n?" says the girl. "Did it say who's better at arms?"
      back: "And what did %n say about the arms?" says the girl.
      sorry: "It's all right," says the girl. "It was a bad bit anyway."
      bye: "Mind the other one when you go," says the girl. "He's still wet." | "Bring stones!" says the girl, after you.
      ack: "Uh-huh," says the girl, and hands you something to hold.
      news: "I heard it through the wall," says the girl. "%F."
      need: "%p's gone wrong," says the girl. "I'd fix it, but I've got this to finish."
      plain: "%f," says the girl. "Can you move? You're on my wall." | "%f." The girl pats some snow flat. "Everybody knows THAT." | "%f," says the girl, with a stick in her mouth.
      where: "%n's %p," says the girl. "Go that way. No, round it." | "Not here," says the girl. "%n's %p. I'd have made you a door if you'd asked."
      there: The girl points at %n with a stick, and goes on with what she is doing.
      unbeen: "That's %w," says the girl. "I'm making one here. It'll be better."
    `),
  },
  boy: {
    as: 'Six. Does not say anything. He has two stones, and they do for most things.',
    never: /"/,
    says: lines(`
      plain: The boy looks off towards where %t would be, and then at you, to see if you have noticed it too. | The boy thinks about %t, with his whole face, and holds one stone up over the other. | The boy nods at %t for a good while. He seems to think that covers it.
      here: The boy looks at %t for some time, and then at you, and nods. | The boy goes and stands next to %t, so that you will know which one.
      mine: The boy puts a hand on %t. It is his. He lets you look. | The boy moves himself in between you and %t, politely.
      good: The boy gives you one of his stones. He looks at it for some time, in your hand, and takes it back. | The boy bangs his two stones together, once. It is applause.
      wonder: The boy's mouth comes open. He forgets that he is holding anything. | The boy holds his arms out as wide as they go, and looks at you to see if it was bigger than that.
      sad: The boy puts one stone down on the ground, carefully, and pats it.
      fear: The boy goes and stands behind the girl, and looks at you round her.
      use: The boy nods, hard, several times. He has it. He will not tell a soul.
      meh: The boy waits, to see if there is going to be a dog in it.
      told: The boy holds up two stones. You have told it twice.
      knew: The boy points at himself. He knew that.
      heard: The boy acts it out for you, with the stones. It seems to be that %f. He looks at you, to see if it is so.
      right: The boy lets his arms down. That is a good deal smaller than he had been told.
      mull: The boy has made it, out of snow and two stones: that %f. It is rather good.
      still: The boy shows you the stones. They are the same stones.
      carry: The boy draws something on your sleeve with a wet finger, and points off to where %n would be.
      word: sent something, drawn on your sleeve with a finger, that has dried since
      got: The boy looks at both sides of your hands, in case %n sent anything with it.
      back: The boy looks behind you, for %n, and then up at you. He is pleased anyhow.
      sorry: The boy considers it, and offers you a stone to be sorry to.
      bye: The boy lifts a stone, and lets it drop, and lifts it again. That is waving. | The boy walks beside you for four steps, and then has to go back and count something.
      ack: The boy listens to all of that with his head on one side, like a bird at a hole.
      news: The boy takes hold of your sleeve, and acts it out. As far as you can follow it: %F.
      need: The boy puts one stone down, and looks off toward %p, and puts his hand over the stone. Then he looks at you.
    `),
  },
  liv: {
    as: 'Keeps the stall. Counts, tallies and strikes a bargain over everything, cheerfully.',
    never: /\bfree\b/i,
    says: lines(`
      here: Liv looks it up and down for you. "%f." | "%f," says Liv. "I'd not get two silver for it. I'd ask three."
      mine: "%f," says Liv. "Not for sale. Well. Make me an offer." | "I could tell you to the penny what that cost me," says Liv. "%f."
      good: "I'll put a notch in for that," says Liv, and does. "That's one on the good side." | "%r? That'll bring people out," says Liv. "People who are out buy things."
      wonder: "I couldn't sell that," says Liv. "Nobody'd believe the label." | "Go on. What do you want for it?" says Liv. You say that it is only news. "That's what I'd have charged for."
      sad: Liv takes something off the board, and leaves the gap. | "There's no column for that," says Liv, looking at her stick.
      fear: "How far off?" says Liv, and looks at how quickly the stall would fold up.
      use: "That's worth two eggs of anybody's money," says Liv.
      meh: "I've no call for that," says Liv. "I could take it on sale or return."
      told: "I've got that one in stock," says Liv. | "%f. It's on the stick already, look. That's you, there."
      knew: "You're the third today," says Liv. "The price has gone right down."
      heard: "I took this in change," says Liv. "That %f. Is it good, or have I been done?"
      right: "I bought it as %b," says Liv. "That's what I get for not looking in the sack."
      mull: "I've totted it up twice," says Liv. "%f. It comes out the same."
      still: "No deliveries since," says Liv. | "Same as the board says. The board hasn't moved."
      carry: "If you're by %n, say it's all paid up at this end, and to come and have a look."
      word: says that it is all paid up at her end, and to come and have a look
      got: "%n sent word? That's carriage paid," says Liv, and marks it down, smiling.
      back: "Delivered, and nothing broken," says Liv. "I'd use you again."
      sorry: "Written off," says Liv, and draws a line through it in the air.
      bye: "Come again! There'll be something different, or it'll be cheaper." | "Mind the corner of the stall," says Liv. "Everybody gets the corner."
      ack: "I'll take your word for it," says Liv. "I take most things." | "Is that so?" says Liv. Her thumb is on the stick, looking for where it would go.
      news: "This came in with the eggs," says Liv. "%F."
      need: "I'd chalked up %n as doing well," says Liv. "I've had to rub it out. Go round by %p, and I'll put you down for a good turn. I keep a column."
      plain: "I'll throw that in with the change," says Liv. "%f." | "%f," says Liv, and makes a mark on the board out of habit. | "One question, one answer," says Liv. "%f. We're even."
      where: "%n? Item: %p," says Liv. "I had it from the last customer." | "I've sold %n a thing or two," says Liv, "so I happen to know. %p."
      there: "%n's there," says Liv, "and in the queue behind you, if you're buying."
      unbeen: "%w," says Liv. "Nothing's ever come in from there. I'd have it on the board."
    `),
  },
  snorri: {
    as: 'A carrier under a load. Says things in order, a few at a time, between steps.',
    never: /!|\bquick/i,
    says: lines(`
      here: "%f," says Snorri. "I went round it, coming in." | Snorri turns, load and all, to see. "%f."
      mine: "%f," says Snorri. "It's lighter than it was in the morning. That's how you want it." | "I've had it on my back a good while," says Snorri. "%f."
      good: "That's lighter," says Snorri, and shifts the pack. | "Good," says Snorri. He takes four steps. "Good, that is."
      wonder: "I've carried some things," says Snorri. "Never that." | "%r," says Snorri. "I'll have to put this down a minute."
      sad: Snorri stops walking. He stands there with all of it on his back. | "That's heavy," says Snorri. "That's one of the heavy ones."
      fear: "I'll go by the other road," says Snorri. "It's longer. I'll go by it."
      use: "I'll take it along with me," says Snorri. "It weighs nothing."
      meh: "Not one of mine," says Snorri. "Somebody'll be waiting for it."
      told: "I've got that one aboard," says Snorri. | "%f. I dropped it off at four doors on the way here."
      knew: "It passed me on the road," says Snorri. "Most things do."
      heard: "I was given this to carry," says Snorri. "That %f. I don't know if it's sound. I only carry it."
      right: "It was that %b when they put it on me," says Snorri. "They swell up, on the road."
      mull: "That %f," says Snorri. "It's a good one to walk to. It has the right number of steps."
      still: "I've not got any further," says Snorri. | "Same load," says Snorri. "Same road."
      carry: "If you get to %n's first," says Snorri, "say I'm on my way. I'm always on my way."
      word: is on his way
      got: "Somebody carried that for me?" says Snorri. He has to stop, and look at you. "Nobody carries for me."
      back: "It got to %n in one piece, then," says Snorri. "That's all you can ask."
      sorry: "Mind your feet, that's all," says Snorri.
      bye: "I'm going the same way as you, in the end," says Snorri. "Everybody is." | Snorri lifts a hand from the strap, one finger at a time, and puts them all back.
      ack: "I'll think about that when I get there," says Snorri.
      news: "I've this for whoever wants it," says Snorri. "%F."
      need: "Went by %p," says Snorri. "Put this down. Had a word with %n. Picked it up again. I'd have stopped, with less on."
      plain: "%f," says Snorri. He shifts the strap. "So they tell me. At every door." | Snorri puts one end of it down. "%f." He picks the end up again. | "First thing you learn on the road," says Snorri. "%f. The second's about boots."
      where: "%n," says Snorri. "%p. I went by there. It was uphill." | "Left %n %p," says Snorri. "With a parcel."
      there: "%n," says Snorri, and nods across, on account of his hands being full.
      unbeen: "%w," says Snorri. "Nobody's ever sent anything there. I'd remember. I'd have carried it."
    `),
  },
  // ---------------------------------------------------------------------------------------------
  // The farm
  eyvind: {
    as: 'Big, slow, careful to be fair. Hands, doors and ground. Had to learn to be grateful.',
    never: /!|\bclever\b/i,
    says: lines(`
      here: Eyvind goes and looks before he answers. "%f." | "I had a good look at that when we came," says Eyvind. "%f."
      mine: "%f," says Eyvind. "We were trusted with it." | "I look after that," says Eyvind. "%f."
      good: "That's fair," says Eyvind. He thinks. "That's better than fair." | "%r," says Eyvind, after a while, trying the weight of it. "Well. That'll bear."
      wonder: "I never thought I'd hear that said," says Eyvind. "I'll have to think who to tell." | "I'll have to go and stand in the field with that," says Eyvind.
      sad: Eyvind looks at his hands. They would have been able to do something, once, and somewhere else. | "No," says Eyvind. "That's not right, that." He is not arguing with you.
      fear: "I'd stay this side of it, then," says Eyvind. "I've stood on the other side."
      use: "I'll tell Gorm," says Eyvind. "He'll want to do something about it. I'll have to stop him."
      meh: "I couldn't speak to that," says Eyvind. "I'd be guessing, and somebody might go by it."
      told: "You did tell me," says Eyvind. "I was coming to it." | "%f. I've got it. I put things away slowly, but they stay put."
      knew: "That got here a while back," says Eyvind. "I don't mind it twice."
      heard: "I'd not like to say it if it's not so," says Eyvind. "But they say %f."
      right: "They'd told me that %b," says Eyvind. "I did think it was a lot."
      mull: "I ploughed two rows with that," says Eyvind. "That %f. It was a help."
      still: "I've not thought of anything since. I'll let you know." | "It's the same," says Eyvind. "I looked."
      carry: "If you're by %n's," says Eyvind, "say there's three of us here, and all three working."
      word: says there are three of them there, and all three working
      got: "%n had a word to spare for us?" says Eyvind. He does not say anything else for a bit.
      back: "And %n let you in, with that?" says Eyvind. "That's good. I'm obliged to you."
      sorry: "I know what that costs to say," says Eyvind. "It's all right."
      bye: "Aye. Well," says Eyvind. He puts out a hand like a spade, and then remembers to be gentle. | "You know where the door is," says Eyvind. "It's a good door."
      ack: "Is that how you see it?" says Eyvind. He gives it room. | Eyvind nods slowly. It has gone in, and will come out again on Thursday.
      news: "Gorm had this from the road," says Eyvind. "%F."
      need: "I've been turning it over," says Eyvind, "and it's fair to say %n could do with a pair of hands, at %p. Mine only get in the way."
      in.roof: "I've mended it in my head," says Eyvind. "It comes out well. I've not got the wood for it."
      in.snow: "I put my shoulder to it," says Eyvind. "It's a good door. It wouldn't."
      in.wolves: "There's wolves at the pen, nights," says Eyvind. "Down from %k. I go and stand there. I'm big. I don't know that they've noticed."
      in.stack: "That's two armfuls," says Eyvind, looking at his arms, and then at the wood. "I ought to have got on."
      in.chill: "I was in the beck with a ewe," says Eyvind. His hands are going like leaves. "She got out on her own. She used me to stand on."
      in.ill: "I'm all right," says Eyvind, when it lets go of him. "It's only that it's a big chest to cough with."
      in.nerves: "I used to sleep anywhere," says Eyvind. "Now I've a bed, I lie in it and listen."
      in.dark: "There's a load to go, and I'd be feeling my way back," says Eyvind. "I've done that. I got into the wrong house."
      thanks: "I'll not forget who did that," says Eyvind. He never has. | Eyvind looks along the work for something to put right, and there is nothing, and he shakes your hand.
      in.hay: "It won't carry itself," says Eyvind. "I've waited, to see."
      in.stray: "She'll have gone %e," says Eyvind. "She looks at it, of an evening."
      plain: "It's only fair to say that everybody knows this," says Eyvind. "%f." | "%f," says Eyvind, and looks at his hands to see if he has left anything out. | "They told us that when we came," says Eyvind. "%f. It was good of them."
      where: "%n is %p," says Eyvind. "I'd walk over with you, but I've a post half in." | Eyvind thinks it through. "%p. I'd say %n was there. I wouldn't swear."
      there: "That's %n," says Eyvind, and moves over, so that you can see.
      unbeen: "%w," says Eyvind. "We came past to one side of it. We weren't looking at things, then."
      hurt: "Lean on that," says Eyvind, and it is his arm. "It's stood up to worse than you."
      laden: "Give me the one strap," says Eyvind. "Just while you're stood there."
    `),
  },
  sigrun: {
    as: 'Sharp, short and guarded. A joke with an edge on it, and then she looks away.',
    never: /!|\bdear\b/i,
    says: lines(`
      here: "%f," says Sigrun. "I notice what's near a door. Old habit." | Sigrun glances at it, and at the way out. "%f."
      mine: "%f," says Sigrun. "I keep expecting somebody to want it back." | "Ours," says Sigrun, and seems to try the word for size. "%f."
      good: "Huh," says Sigrun. The corner of her mouth has gone up, and she is not going to discuss it. | "%r. Don't look so pleased," says Sigrun. "You'll have me at it."
      wonder: "Say that again," says Sigrun. You say it again. "No. Still can't see it." | "And you just stood there?" says Sigrun. "I'd have had an arrow in it, and been wrong."
      sad: Sigrun stops with a hand on the bowstring. "Right," she says. It is a while before she lets go of it. | "Don't tell Oda," says Sigrun. "I'll tell her. I'll find some way."
      fear: "How many?" says Sigrun. "How close?" She has counted her arrows before you answer.
      use: "Good. That's one thing I needn't find out by falling over it."
      meh: "And?" says Sigrun.
      told: "You said. I heard you." | "%f. Yes. Twice now. Shall I clap?"
      knew: "Old news here," says Sigrun. "Try it further off."
      heard: "They say %f," says Sigrun. "They said I ate children, once. So I'm asking."
      right: "Not that %b, then," says Sigrun. "People. Give them a bow, and they tell you it was a dragon."
      mull: "%f," says Sigrun. "It gets into your aim, a thing like that."
      still: "You asked. It's the same answer." | "Ask Oda what's new," says Sigrun. "Bring a chair."
      carry: "If you see %n, say I asked. That's all. Don't dress it up."
      word: asked after you, and said not to dress it up
      got: "%n?" says Sigrun. "Asked after me?" She does something to the bow that did not need doing.
      back: "You told %n. Good," says Sigrun. "What was the face like? Never mind."
      sorry: "I've been sorry," says Sigrun. "It passes. Don't stand in it."
      bye: Sigrun lifts two fingers off the bow, and puts them back. | "Go on, then," says Sigrun. "Keep off the skyline."
      ack: "If you say so," says Sigrun. She might even mean it. | Sigrun looks at you along her nose, the way she would look along an arrow. "Right," she says.
      news: "Gorm's told the whole barn," says Sigrun. "%F."
      need: "I went by %p, and they didn't ask me for anything," says Sigrun. "They wanted to. Go and have a kinder face than mine."
      thanks: "Nobody asked you to do that," says Sigrun. She looks at it a bit longer. "Good, though." | "We'd have managed," says Sigrun. They would not have.
      plain: "%f," says Sigrun. "That one didn't even cost you anything." | "You've been here longer than I have," says Sigrun, "and you're asking me. %f." | "%f." Sigrun looks away over your shoulder. "I listen. It's how you stay fed."
      where: "%n's %p," says Sigrun. "I always know where the way out is, and who's near it." | "Not here," says Sigrun. "%p, last I saw. %n doesn't tell me things."
      there: "%n's there," says Sigrun. "You walked past. I'd have noticed, but I'm like that."
      unbeen: "%w," says Sigrun. "We kept off it. It was somebody else's, or it was nobody's, and that's worse."
    `),
  },
  oda: {
    as: 'Young, elbows and whispers. Checks with Sigrun. Gives everything a name, and minds what happens to it.',
    never: /\bactually\b/i,
    says: lines(`
      here: "%f," says Oda. "I say good morning to it." | "I like that one," whispers Oda. "%f."
      mine: "%f," says Oda. "I'm allowed to touch it and everything." | "That's a third mine," says Oda, and goes pink. "%f."
      good: "Really? REALLY?" Oda goes round once on the spot, to use it up. | "I'm going to call something after that," whispers Oda.
      wonder: "Has it got a name?" says Oda. You do not know. "Then I'll think of one, in case." | "Don't tell Sigrun how close you went," says Oda. "She'll want to go closer."
      sad: Oda says nothing, and finds somewhere to put her sleeve. | "Did anybody say their name after?" says Oda. "You're supposed to."
      fear: "We've been up where that is," says Oda. "You have to breathe through your nose, so they don't hear."
      use: "I'll remember that," says Oda, "and then when Sigrun doesn't know it, I will."
      meh: Oda looks at Sigrun, to see if that was a good thing or a bad thing, and gets no help.
      told: "I know, I've told all the worms," says Oda. | "%f! See? I remembered all of it."
      knew: "Eyvind told me that already," says Oda, "to make me go to sleep. It didn't."
      heard: "Is it a secret that %f?" says Oda. "Because I've told somebody."
      right: "So not that %b?" says Oda. "Not even a bit?"
      mull: "I've been doing it as a play," says Oda. "It's that %f. I'm everybody."
      still: "You asked me that," whispers Oda. "Did I get it wrong?" | "Nothing's hatched yet," says Oda.
      carry: "Tell %n I'm bigger," says Oda. "And that I've still got the coat."
      word: is bigger, and has still got the coat
      got: "%n knows who I AM?" says Oda.
      back: "Did %n remember which one I was?" says Oda. "The little one. Did you say the little one?"
      sorry: "It's all right," says Oda. "I say it all the time. It wears off."
      bye: "Wait," says Oda. She has a worm to show you. It is a good worm. "All right, bye." | "Can I come as far as the gate?" says Oda. She comes as far as the gate.
      ack: "I'll tell Sigrun you said," says Oda. "She'll say what I think." | "Oh," says Oda. She is trying it on, to see if it fits.
      news: "I heard them talking when I was meant to be asleep," says Oda. "%F."
      need: "I think something's happened at %p," says Oda. "Sigrun says it's none of ours. It could be one of yours, though. Couldn't it?"
      plain: "%f," says Oda, and looks to see whether that was right. | "Sigrun says %f," whispers Oda. "So it is." | "%f." Oda pulls her sleeves down over her hands. "I only learned it here."
      where: "%n's %p," says Oda, very quietly, in case it was a secret. | "I took something to %n," says Oda. "%p. I got a thank you."
      there: Oda does not point. She looks at %n until you do too.
      unbeen: "It's %w," says Oda. "I saw it from a hill. I gave it a different name. I'm not telling you."
    `),
  },
  // ---------------------------------------------------------------------------------------------
  // The three steadings
  brekka: {
    as: 'A trapper: blunt, loud, funny. Judges everything as she would a skin. Lives alone and likes it, mostly.',
    never: /\bsorry for\b|\bdelicate\b/i,
    says: lines(`
      here: "You've eyes, haven't you?" says Brekka. "%f." | Brekka gives it a kick, to see. "%f."
      mine: "%f," says Brekka. "It suits me, and I'm the only one it has to." | "Hands off," says Brekka, not very fiercely. "%f."
      good: "Good. About time something was," says Brekka. | "%r. Ha! That's a prime one, that," says Brekka. "Not a mark on it." | "I'd drink to that," says Brekka, "if you'd brought anything."
      wonder: "Get away," says Brekka. "Get AWAY." | "%r? I'd want the skin of that on my wall before I'd swear to it."
      sad: "Well, that's a rotten one," says Brekka. She scrapes at a hide for a while, and there is nothing on it. | "Damn," says Brekka, quite gently.
      fear: "Is it going to come in the door?" says Brekka. "No? Then I'll worry about my dinner." | "I've slept worse places than next to that," says Brekka. "Not many."
      use: "Ha. That'll save me a walk," says Brekka.
      meh: "Can't skin it, can't eat it," says Brekka. "What do I want with it?"
      told: "Told me already," says Brekka. "Once does it." | "%f. You've sold me that one, and I've got it hung up."
      knew: "Knew that," says Brekka. "A raven told me. A man told the raven."
      heard: "You. They say %f," says Brekka. "True or not? I've a hare riding on it."
      right: "Not that %b?" says Brekka. "There. I said it had been stuffed to look bigger."
      mull: "I was scraping a hide, and I laughed out loud," says Brekka. "It was that %f."
      still: "What, again?" says Brekka. "It's not grown since." | "You've had the meat off that one."
      carry: "Going near %n? Say I'm not dead," says Brekka. "People like to be told."
      word: is not dead, and thought you would like to be told
      got: "%n did? Soft old thing," says Brekka. She is grinning at the wall. "Say the same back, and make it sound ruder."
      back: "You gave it to %n? Ha! I owe you a hare," says Brekka. "A small one."
      sorry: "Never mind sorry. Mind the traps," says Brekka.
      bye: "Off with you, then," says Brekka. "If you die, do it somewhere I'll find the coat." | "Shut the gate," says Brekka. There is no gate. She thinks this is very funny.
      ack: "Is that a fact?" says Brekka. "Well, it's your breath." | Brekka scratches her ear with the blunt end of the knife. "Go on, then," she says. "I'll believe it."
      news: "Fellow came by with this, and wanted feeding for it," says Brekka. "%F."
      need: "That %n's got a face on like a wet hide," says Brekka. "Go over to %p and wring it out, will you?"
      in.roof: "Look at that!" says Brekka. "I've skinned hares and left more on them!"
      in.snow: "Winter's come and sat on my doorstep," says Brekka. "Great fat backside on it, too. Dig!"
      in.wolves: "Good coats on them, that lot from %k," says Brekka. "They walk round the house all night, so I'll be sure and see."
      in.chill: "Went through the ice," says Brekka. "Came out like a wet cat. I've been rubbed down and rolled up, and I'm STILL cold!"
      in.cut: "Skinned the wrong animal," says Brekka, and waves the arm at you. "Poor piece of work. I'd not give you a button for it."
      in.nerves: "Can't sleep," says Brekka. "There's a thing out there that isn't making any noise. I can hear it not doing it."
      in.shy: "Not a hair," says Brekka. "Every beast on this hill knows my smell. I'd be insulted, if I'd had my supper."
      thanks: "Well, look at that," says Brekka. "I'd marry you, if I liked company." | "You're worth your weight in fox," says Brekka. "Don't let it go to your head."
      in.stack: "Stack's too low," says Brekka. "Want two more armfuls in it before the snow. Then we're right."
      in.ill: "Cough," says Brekka, and does. "Something hot would shift it. Or something red."
      plain: "%f," says Brekka. "Didn't anybody bring you up?" | "HA. %f," says Brekka. "I'd charge a clever man for that." | "%f," says Brekka. "And if anybody tells you otherwise, ask what they're selling."
      where: "%n? %p," says Brekka. "Shut in, with the stove going, I shouldn't wonder. Soft." | "You want %n," says Brekka. "%p. Tell %n I'm not dead."
      there: "Are you blind?" says Brekka. "%n's there. Good thick coat on, too."
      unbeen: "%w," says Brekka. "No fur on it. I've had no reason."
      hurt: "Who's been at your hide?" says Brekka. "You'd not get two silver for that. Sit down, before it's worth less."
      laden: "I've seen a mule lie down under less than that, and it was a good mule," says Brekka.
      handy.tracking: "You came up my side of the hill, and I never heard you till the last bit," says Brekka. "I was cross. Then I was pleased. Then I was cross again." | "Go on, then," says Brekka. "What went by here, and how long since? ... Ha! And it was limping. I was going to tell YOU that."
      handy.archery: "One hole," says Brekka, "and it's behind the ear. I've bought skins off men that looked like sieves."
      handy.hardiness: "Look at you, with your coat open," says Brekka. "You'll be living up here next. You won't. It's my hill."
    `),
  },
  ivar: {
    as: 'Old, and out of the way of talking. Jokes about his missing hand, to get in first. Wanders, and comes back sharp.',
    never: /!|\bof course\b/i,
    says: lines(`
      here: "%f," says Ivar, and points with the glove that has nothing in it. | Ivar considers it. "%f. I had to look twice. I've the time."
      mine: "%f," says Ivar. "It does for one man, and most of another." | "I've had that longer than I had the hand," says Ivar. "%f."
      good: "I'd clap," says Ivar. | "%r. I'd not have put money on it," says Ivar. "I'm glad I hadn't any." | "That'll keep me company," says Ivar. "I'll have it for supper, and again cold."
      wonder: "I'm too far out to be lied to," says Ivar. "It isn't worth anybody's walk. So it must be so." | "%r," says Ivar. He counts something on his fingers, and runs out.
      sad: Ivar looks at the place where his other hand would be. "Aye," he says. "You go on feeling it, too." | "That's one I'd have liked not to outlive," says Ivar.
      fear: "I've nothing left that it would want," says Ivar. "You have. Keep them in your gloves."
      use: "I'll be glad of that," says Ivar, "the next time I go anywhere. It might be this year."
      meh: "I've let go of a good many things," says Ivar. "That was one. I don't miss it."
      told: "You told me, and I told the glove," says Ivar. | "%f. I've still got it. I hold on to things well enough, with the one."
      knew: "I'd worked that out," says Ivar. "It's quiet here. You hear things thinking."
      heard: "Either somebody told me, or I dreamt it," says Ivar. "That %f. Which was it?"
      right: "Ah. I'd that %b," says Ivar. "It was a long way for a story to walk. They pick things up."
      mull: "I've said it over to the fire," says Ivar. "That %f. The fire thinks so too."
      still: "I was just about to say that I'd nothing to say," says Ivar. | "You'll have to give me longer. I'm on my own; I only get half of it done."
      carry: "You might say to %n that I was asking," says Ivar. "Say I'm no uglier."
      word: was asking after you, and is no uglier
      got: "%n still has my name in mind?" says Ivar. "I'd have thought it had fallen out by now."
      back: "You found %n, then," says Ivar. He looks north, or at his knees. "And did you say I was no uglier? What was the answer? No. Don't tell me."
      sorry: "Whatever it was, I've lost worse," says Ivar.
      bye: "Well, you've got your health," says Ivar, "and all your ends." He puts up the hand he has. | "Come by again," says Ivar. "I'll be out. Come in anyway."
      ack: "You may be right," says Ivar. "I've been wrong so long that I'd not know the difference." | Ivar listens to that with his eyes shut. You think he has gone to sleep. "No," he says, "go on. I like the noise."
      news: "Now, this came up with somebody's boots on," says Ivar. "%F."
      need: "I waved to %n, over at %p," says Ivar. "With the wrong arm. There's nothing on it to wave. And %n didn't laugh, and that's not right."
      in.roof: "I'd tie it down, if somebody would stand and be my other hand," says Ivar. "It's always string, isn't it. Everything's string."
      in.wolves: "They've come down from %k to see if I'm finished," says Ivar. "I showed them the sleeve. I said, a bear's had yours."
      in.stack: "One hand, one log," says Ivar. "It goes up slowly, and it comes down at the usual rate."
      in.chill: "I can't feel my fingers," says Ivar, shaking. "Any of them. I could only ever swear to five."
      in.ill: "What I was going to say to you," says Ivar, and coughs, and looks about for it. "It was a good one, too."
      in.cut: "It would be that arm," says Ivar, and lifts the cloth to show you. "I'd a spare, once."
      in.nerves: "I wake up to see who's there," says Ivar. "There's nobody there. I say good evening, so as not to be rude."
      in.shy: "I can string a bow with my teeth," says Ivar. "I can draw it with my foot. What I can't do is any of that quietly."
      thanks: "That's a two-handed job, that," says Ivar. "I've been looking at it since I had one." | "I had made my peace with that," says Ivar. "I'll have to unmake it. Thank you."
      in.snow: "It'll go by itself," says Ivar. "In the spring."
      plain: "%f," says Ivar. "I counted it out on my fingers, so it may be five short." | "Where was I?" says Ivar. "Yes. %f. It was so in my day, and it was colder then." | "%f," says Ivar, wide awake. "You'd be surprised what stays in."
      where: "%n's %p," says Ivar. "Or that was some other winter. No. It was this one." | "I'd wave you the way to %n," says Ivar, "only I've lost the hand for it. %p."
      there: "Isn't that %n?" says Ivar. "Or have I been talking to a coat?"
      unbeen: "%w." Ivar shuts his eyes. "I meant to go. I meant to go to a lot of places. I went to this chair."
      hurt: "Count them," says Ivar. "Your fingers. I always say, count them first, and then see what else is the matter."
      laden: "You'd want a third hand for all that," says Ivar. "I'd settle for the usual."
      handy.blade: "You didn't look at it when you put it away," says Ivar. "The sword. It's when they stop looking that you know." | Ivar throws you an apple core, for no reason, and you have knocked it out of the air before you know it. "Mm," says Ivar, and goes back to what he was saying.
      handy.hardiness: "It's gone in as far as it's going to, with you," says Ivar. "The cold. It gets in, and has a look round, and then you both live there."
    `),
  },
  runa: {
    as: 'A herb-wife. Prescribes. Everything is a dose, a root or a complaint, and most complaints are your own fault.',
    never: /!|\bwonderful\b/i,
    says: lines(`
      here: "%f," says Runa. "Look, by all means. Don't lick it." | Runa sniffs at it. "%f."
      mine: "%f," says Runa. "I'd sooner you didn't stir it." | "That's mine, and it's where I can reach it," says Runa. "%f."
      good: "Good," says Runa. "Take that twice a day, and don't share it." | "%r? That's better than willow bark," says Runa. | "Well, you've brought some colour in with you," says Runa. "I'll allow it."
      wonder: "Put your tongue out," says Runa. She looks. "No. You're well. Then it's true." | "%r. Did you touch it?" says Runa. "Then go and wash."
      sad: "There's nothing you can boil for that," says Runa. | Runa ties a knot in a bunch of something, and does not hang it up. "No," she says. "There wouldn't have been anything to give them."
      fear: "I'll make a double batch, then," says Runa. "You'll be wanting it, and you'll have left it too late." | "People only come to me after," says Runa. "You might be the first to come before."
      use: "I'll steep it, and see what comes out," says Runa.
      meh: "That's not a thing I treat," says Runa.
      told: "Yes, and it went down the first time," says Runa. | "%f. I've had the dose. More than that is bad for you."
      knew: "I'd smelt it on the wind," says Runa. "And a pedlar told me."
      heard: "I had a man here with a boil, and he told me %f," says Runa. "They'll say anything, to put it off. Is it so?"
      right: "He told me that %b," says Runa. "I ought to have used the bigger needle."
      mull: "%f," says Runa. "I put it in with the nettles, and stirred it, and I still can't say what it's good for."
      still: "Has it got worse since you last asked?" says Runa. "Then leave it alone." | "It wants time," says Runa. "Everything wants time. That's most of what I sell."
      carry: "Tell %n to keep it dry and stop picking at it," says Runa. "There'll be something. There always is."
      word: says to keep it dry, whatever it is, and to stop picking at it
      got: "%n said that?" says Runa. "%n must be sickening for something."
      back: "And had %n been picking at it?" says Runa. "I knew it."
      sorry: "Don't be sorry, be careful," says Runa. "It's cheaper."
      bye: "Dry your socks," says Runa. "Nobody ever dies of dry socks." | "You'll be back," says Runa. "They all are. Usually carried."
      ack: "Hm," says Runa, as she would to a cough. | "And how long have you felt like that?" says Runa.
      news: "It came in with somebody's bad chest," says Runa. "%F."
      need: "I've had %p on my mind," says Runa. "Take yourself there once, before supper, and tell me how it looked."
      in.roof: "That's a wound," says Runa, of the roof. "It wants closing, and keeping dry, and I can't reach it."
      in.snow: "A blockage," says Runa, and looks at the door. "Take a board to it. And again, if it comes back."
      in.wolves: "I put wolfsbane along the step, and they walked over it," says Runa. "They're from %k. It's fire they can't swallow."
      thanks: "Neat," says Runa. "You'd have made a good hand at stitching people." | "I'd have let that go until it turned," says Runa. "I'd shout at anybody else for it."
      in.stack: Runa nods at the woodstack. "That will do us until the first snow. I hope it's late."
      plain: "%f," says Runa. "Take that with water." | "You could have worked that out with your boots off," says Runa. "%f." | "%f. It won't cure anything," says Runa, "but it's true."
      where: "%n is %p," says Runa, "and not dressed for it, I dare say." | "Somebody saw %n %p," says Runa. "Coughing."
      there: "%n is there," says Runa, "and a bad colour. Ask while you can."
      unbeen: "It's %w," says Runa. "Nothing grows on it that I need. I'd have been."
      hurt: "Don't tell me. You fell on it," says Runa. "All right. Whatever you fell on, sit down, and hold that shut, and don't talk."
      laden: "Your back will want seeing to," says Runa. "Not today. When you're fifty. You'll remember I said."
      handy.brewing: "You smelled it before you put it in," says Runa. "Nobody taught you that. I know, because it was me that didn't." | "Somebody brought me one of yours, to ask was it safe," says Runa. "I drank it." She looks into the pot. "I'd have used less root. I'd have been wrong." | "There's a pot of mine on the end there that's not come right," says Runa. "You might look at it. If you were passing."
      handy.mending: "That's closed clean," says Runa, who has hold of your arm. "Whose work's that? ... Well. Don't stand there looking pleased. Wash it."
    `),
  },
  // ---------------------------------------------------------------------------------------------
  // Eldmark's people, and the ferry
  asgerd: {
    as: 'Carries a town, and is tired. Plain words, few of them. Counts people, beams and nights.',
    never: /!|\blovely\b/i,
    says: lines(`
      here: "%f." Asgerd says it as she would read out a list. | Asgerd looks round at it, as if somebody might have counted it wrong. "%f."
      mine: "%f," says Asgerd. "It is ours for as long as it lasts." | "We have that yet," says Asgerd. "%f."
      good: "Good," says Asgerd. She lets herself have it for a breath, and then puts it away. | "%r. I'll wake the others for that," says Asgerd. She looks at them. "In a while."
      wonder: "I've stopped saying what can't be," says Asgerd. | "%r," says Asgerd. "I'd tell my mother that, and she'd ask what it cost."
      sad: Asgerd does not look up from the fire. "How many?" she says. | "Aye," says Asgerd. Her hand has gone to the key.
      fear: "Then I'll take the first watch," says Asgerd. "And the second."
      use: "That'll save somebody's feet," says Asgerd.
      meh: "I've only room for so much on the sledge," says Asgerd.
      told: "I heard you. I was counting," says Asgerd. | "%f. I told it to the one who doesn't sleep. She slept."
      knew: "We had that by the road," says Asgerd. "It was with somebody who couldn't stop."
      heard: "They tell me %f," says Asgerd. "Is that so? I don't pass things on until I've asked."
      right: "Not that %b?" says Asgerd. "Good. I'd been working out how to tell the children."
      mull: "I put it to the door," says Asgerd. "That %f. It took it well."
      still: "Same as it was. Nobody's lost since," says Asgerd. | "It's no better," says Asgerd, "and it's no worse, and I'll take that."
      carry: "If you go by %n, tell them how many we are. They'll know what it means."
      word: says how many they are, and that you would know what it means
      got: "From %n," says Asgerd. She sits down to have it properly. "Somebody still has us on a list, then."
      back: "%n knows, then," says Asgerd. "Good. That's one more place we are."
      sorry: "Everybody's sorry," says Asgerd. "Hold the end of this." You hold the end of it.
      bye: "Go while you're warm," says Asgerd. "I say that to everybody. Some of them listen." | Asgerd lifts a hand, with a peg in it, and goes back to the fire.
      ack: "Maybe so," says Asgerd. "I'll look at it when I've slept." | Asgerd hears you out. It is a thing she does for people, and you can see that it costs her.
      news: "Somebody came through," says Asgerd. "%F."
      need: "There's a house I don't like the count of," says Asgerd. "%p. I've put it by itself, at the end."
      there: "%n is there," says Asgerd. "I count everybody who comes in."
      unbeen: "%w," says Asgerd. "We could see it from the wall. When there was a wall to stand on."
    `),
  },
  bram: {
    as: 'A ferryman, courtly and unhurried, afloat wherever he stands. Tides, fares, passengers.',
    never: /!|\bdamn\b/i,
    says: lines(`
      here: "%f," says Bram, with a small bow towards it. | "Off to one side there, as you see," says Bram. "%f."
      mine: "%f," says Bram. "I'd be lost ashore without it." | "Part of the ferry, that," says Bram. "%f."
      good: "That's a fair wind, that is," says Bram. | "Well, now," says Bram. "Step down with that, and mind your head. I'd like to hear it sitting."
      wonder: "I've had a cow walk off the front of this boat," says Bram, "and I'd still not have thought of that." | "%r?" says Bram. He looks over the side, as if it might be under there.
      sad: Bram takes his hat off and holds it over the water, or over where the water would be. | "Gone over," says Bram. "It's all gone over, by and by. We only keep the boat."
      fear: "I'd not put out in that," says Bram. | "I'll keep the lamp lit," says Bram. "It doesn't stop anything. But you'd see it coming."
      use: "I'll mention it to passengers," says Bram. "It's included in the penny."
      meh: "That one's going to the other landing, I think," says Bram.
      told: "You've crossed with that already," says Bram. "I'd not charge you twice." | "%f. Aye. I've had it across and back since."
      knew: "It was on the last boat," says Bram.
      heard: "A passenger left this behind," says Bram. "That %f. Is it yours?"
      right: "I was told that %b," says Bram. "It must have shipped some water on the way."
      mull: "That %f," says Bram. "It goes well with rowing. In, and out."
      still: "We've not left the bank yet," says Bram. | "Nothing on the water since you asked. Not so much as a duck."
      carry: "If you should land by %n, say the ferry's still running, and that there's a place kept."
      word: says that the ferry is still running, and that there is a place kept
      got: "All this way? For me?" says Bram. "And you'd only one penny off you. I'll have to give some back."
      back: "You put it ashore with %n? And dry?" says Bram. "That's handsomely done."
      sorry: "It's only a splash," says Bram.
      bye: "Mind the step," says Bram. "It's lower than it looks. Everything is." | "Safe over," says Bram. It is what he says to everybody. He means it every time.
      ack: "I dare say," says Bram. "You hear it differently, with your feet dry." | Bram inclines his head, as he would to somebody with a large trunk.
      news: "It came over with a fare," says Bram. "%F."
      need: "There's a passenger waiting at %p," says Bram, "and I've nothing afloat that goes there. I said I would mention it to somebody with legs."
      there: "%n is aboard," says Bram, and bows you across.
      unbeen: "That lies %w," says Bram. "No water goes there, so neither have I. I go where I'm floated."
    `),
  },
  reckoner: {
    as: 'The old clerk of Eldmark. He writes it down, reads it back, and minds the spelling.',
    never: /!|\broughly\b/i,
    says: lines(`
      here: "%f," says the old man, and enters it. | The old man turns back a page to be certain. "%f."
      mine: "%f," says the old man. "It has a line to itself." | "Item, one, my own," says the old man. "%f."
      good: "Wait," says the old man. He writes it. He reads it over, and draws a small sun beside it. "I don't do that for everybody." | "That goes on the right-hand page," says the old man. "There is a great deal of room on the right-hand page."
      wonder: "Is that with one L?" says the old man. | "I'll leave a space," says the old man, "and if nobody comes to tell me it's a lie, I'll put it in."
      sad: The old man writes for some time. When he has done he keeps his hand flat on it, until it is dry. | "Name?" says the old man. He always asks that first. Then he lays the pen down.
      fear: "I shall write that very small," says the old man.
      use: "That can go inside the cover," says the old man, "with the tides, and the price of rope."
      meh: "Which town would that be under?" says the old man. "Then it's not one of mine."
      told: "I have it," says the old man, and shows you. | "%f. Folio nineteen. You were standing just there."
      knew: "It was entered on Tuesday," says the old man.
      heard: "I have it in pencil that %f," says the old man. "May I ink it?"
      right: "I had put down that %b," says the old man. He takes a knife to the page, and scrapes. "Thank you. It spoilt the column."
      mull: "I turned back to it," says the old man. "That %f. My hand was quite steady."
      still: "There have been no entries since," says the old man. | "You are still down as here," says the old man.
      carry: "Would you ask %n how it is spelt?" says the old man. "The surname. Tell them who wants to know."
      word: would like to know how your surname is spelt
      got: "It is spelt with a K," says the old man, not quite steadily. "Then %n is alive, to spell it."
      back: "And with one N?" says the old man. He makes the correction. He is very happy.
      sorry: "I don't keep a book for that," says the old man. "I thought about it. It would have been the larger one."
      bye: "Out," writes the old man, and the hour. He leaves the next line blank, for when you are back. | "Mind the ink," says the old man. "It says you're here. I'd not like you to smudge."
      ack: "In your own words?" says the old man. "Then I'll put it in yours."
      news: "Entered already," says the old man. "%F."
      need: "There's a query against %p," says the old man. "In the margin. I don't put them in the margin for nothing."
    `),
  },
  mournerman: {
    as: 'The son of Ragna: old, formal, half in another country. Speaks as if standing up in company.',
    never: /!|\bfunny\b/i,
    says: lines(`
      here: The old man turns, all of him at once, to look. "%f." | "%f," says the old man. "I have been looking at it so as not to look elsewhere."
      mine: "%f," says the old man. "It has come a long road with us." | "That is ours to carry," says the old man. "%f."
      good: "I will tell her that," says the old reaver. "She liked to be told things. She'd say she knew." | "Then it was worth the road," says the old reaver.
      wonder: "In my mother's stories there was always one like that," says the old reaver. "I stopped believing them at ten. I may have been early."
      sad: The old reaver puts his hand on his heart, and leaves it there, and says nothing.
      fear: "I am past the age for that," says the old reaver. "But it is not past the age for me."
      use: "That is worth the knowing," says the old reaver. "I will see the young ones have it."
      meh: "I'm sure that it weighs something with somebody," says the old reaver.
      told: "You did me the courtesy already," says the old reaver.
      knew: "We carried that here ourselves," says the old reaver.
      heard: "It is said along the road that %f," says the old reaver. "I would sooner have it from you."
      right: "It had grown, then," says the old reaver. "I was given it as %b."
      mull: "I said it at the grave," says the old reaver. "That %f. It seemed a thing to say there."
      still: "I am only standing," says the old reaver. "I have not done it for a long time."
      carry: "If your road goes by %n," says the old reaver, "say that we were let in."
      word: says that they were let in
      got: "You carried that for me?" says the old reaver. "I have carried things. I know."
      back: "And %n heard it?" says the old reaver. "Then that is done properly."
      sorry: "Leave it here with ours," says the old reaver.
      bye: "Go by daylight," says the old reaver, "and may there be a fire." | The old reaver bows, from the neck, as they did where he was young.
      ack: "I have heard it," says the old reaver. Where he comes from that is an answer.
      news: "I was told this at the ford," says the old reaver. "%F."
      need: "I passed %p," says the old reaver. "I know the look of a house that is waiting for somebody. I did not think it was for me."
    `),
  },
  bearerman: {
    as: 'Pulled the sledge. Not used to being thanked, or indoors, or asked.',
    never: /!|\bdelighted\b/i,
    says: lines(`
      here: "%f," he says, and looks sorry to have spoken. | He nods over at it. "%f."
      mine: "%f," he says. "We take turns with it." | "Ours, aye," he says. "%f."
      good: "That's all right, then," says the reaver, surprised. "That's all right." | "Good for them," says the reaver, and stamps his feet, as if it had warmed them.
      wonder: "Pull the other one," says the reaver. "I've pulled everything else."
      sad: "Aye, well," says the reaver. He looks at the strap-marks on his hands.
      fear: "We came past that," says the reaver. "We didn't look round."
      use: "Good to know," says the reaver. "Bit late, for us."
      meh: "You'd want to tell the old man that," says the reaver. "He does the listening."
      told: "You said," says the reaver. "I was there."
      knew: "We knew that," says the reaver. "It was us."
      heard: "They're saying %f," says the reaver. "I never said it."
      right: "That's all it was?" says the reaver. "They'd got it up to %b."
      mull: "I keep thinking it," says the reaver. "That %f. I don't generally keep thinking things."
      still: "Still just standing here," says the reaver. "It's grand."
      carry: "Tell %n I've put it down," says the reaver. "The sledge. They'll laugh."
      word: has put the sledge down, and said that you would laugh
      got: "For me?" says the reaver. "Not for him?" It is for him.
      back: "And did %n laugh?" says the reaver. "Good."
      sorry: "I've had worse from people I like," says the reaver.
      bye: "Is that you off?" says the reaver. "Want anything pulling?" | The reaver puts up a hand, and then looks at it, because it is empty.
      ack: "Couldn't tell you," says the reaver. "Sounds right, though."
      news: "Heard something," says the reaver. "%F."
      need: "Somebody came to the door at %p," says the reaver, "and saw it was me, and said it didn't matter. It did, though."
    `),
  },
  // ---------------------------------------------------------------------------------------------
  // Those who keep a camp or a gap
  bandit: {
    as: 'A robber of the road. Prices everything, and lets you know that he could just take it.',
    never: /\bplease\b|\bfriend\b/i,
    says: lines(`
      good: "Good for them," says the bandit. "What's it worth to me?" | "%r," says the bandit. "That'll be soldiers of fortune out of work, then. That's us."
      wonder: "%r? Who told you that?" You say you saw it. The bandit looks at you differently. | "That's too good to be made up by somebody with your face," says the bandit.
      sad: "Aye, well," says the bandit, and looks at the fire. "They're out of it."
      fear: "Why d'you think we're down here," says the bandit, "and not up there?"
      use: "That's worth knowing," says the bandit. "Don't think it buys you anything."
      meh: "Nobody here asked," says the bandit.
      told: "You said that already. Move along." | "%f. It was worth more the first time," says the bandit.
      knew: "Everybody along the wall knows that," says the bandit.
      heard: "They say %f," says the bandit. "Do they lie?"
      right: "Not that %b?" says the bandit. "Pity. I'd have paid to see it."
      mull: "%f," says the bandit. "I've been saying it to the others, for something to say."
      still: "You again," says the bandit. "Same as before."
      carry: "Tell %n we're still standing," says the bandit.
      word: is still standing
      got: "%n, is it?" says the bandit. "Well. Say the same."
      back: "You told %n? Right," says the bandit. "Right."
      sorry: The bandit looks at you for a while. "Heard," is all you get.
      bye: The bandit jerks a chin at the road. It might be goodbye. | "Go on, then," says the bandit, "while I'm looking the other way."
      ack: "Did you walk all this way to say that?" says the bandit.
      news: "Took this off a pedlar," says the bandit. "%F."
      need: "There's nothing worth taking at %p," says the bandit. "I looked. There's something the matter there. You can have that."
    `),
  },
  archer: {
    as: 'Speaks from thirty paces, over an arrow. Wants you to stay where you are.',
    never: /\bcloser\b/i,
    says: lines(`
      good: "That's something," says the bandit archer. "It's not much, but it's something." The arrow has dropped an inch. | "Good," says the bandit archer. "Say it from there."
      wonder: "You've been out in the wind too long," says the bandit archer, and thinks about it. "Is that true?"
      sad: The bandit archer looks off along the ridge, with one eye shut. "Wind's in my face," he says.
      fear: "I've shot at them," says the bandit archer. "They look at it, and come on."
      use: "I'll watch for that," says the bandit archer. He will.
      meh: "That's nothing I could hit," says the bandit archer.
      told: "I heard you the first time," says the bandit archer. "It's my eyes that are bad."
      knew: "I saw it from up here," says the bandit archer, "before you'd got your boots on."
      heard: "Somebody shouted up that %f," says the bandit archer. "I didn't get all of it."
      right: "Not that %b?" says the bandit archer. "It looked like it, from here."
      mull: "%f," says the bandit archer. "I've had all night up here to think about that."
      still: "I'm still pointing it," says the bandit archer. "It's the same one."
      carry: "If you pass %n, I didn't shoot you," says the bandit archer. "Say that."
      word: did not shoot me, and wanted you told
      got: "%n remembers me?" says the bandit archer. "I must have missed."
      back: "Did %n wave?" says the bandit archer. "I'd not have seen."
      sorry: "So am I, mostly," says the bandit archer. "Stay there."
      bye: "Walk slowly," says the bandit archer. "I'll tell you when you can stop walking slowly." | The bandit archer watches you go down the length of an arrow, for form's sake.
      ack: "I'm not paid to think about that," says the bandit archer. "I'm not paid."
      news: "It carries, up here," says the bandit archer. "%F."
      need: "I watch %p, some days," says the bandit archer. "They've stopped walking about like people with nothing wrong."
    `),
  },
  chief: {
    as: 'A reaver chief, grand about very little. Holds court over a fire and four tents.',
    never: /\bsorry about\b/i,
    says: lines(`
      good: "I'll allow it," says the reaver chief. | "%r," says the reaver chief, to the rest, as if it had been his idea.
      wonder: "Bring me one," says the reaver chief. It is explained to him that you can't.
      sad: The reaver chief pours a little out of his cup onto the ground. He does not say who for.
      fear: "They don't come to my fire," says the reaver chief. He has moved nearer to it.
      use: "You may have that one for nothing off the toll," says the reaver chief. "Which leaves the toll."
      meh: "Is this what they send me?" says the reaver chief.
      told: "It has been heard," says the reaver chief. "It was heard before."
      knew: "I know what goes on in my own country," says the reaver chief. It is about forty paces across.
      heard: "I'm brought word that %f," says the reaver chief. "I haven't said yet whether I believe it."
      right: "I was told that %b," says the reaver chief. "Somebody will be going without supper."
      mull: "I've given it out as the news of the camp," says the reaver chief. "That %f."
      still: "I said what I said," says the reaver chief. "I don't say it over. I've people for that."
      carry: "Say to %n that I keep a good fire," says the reaver chief.
      word: keeps a good fire, and wished it known
      got: "%n sends to ME," says the reaver chief, to everybody.
      back: "And %n stood up, I hope," says the reaver chief, "to hear it."
      sorry: "You're pardoned," says the reaver chief. He looks as though he had always wanted to say so.
      bye: "You have my leave," says the reaver chief. You were going anyway.
      ack: "It will be considered," says the reaver chief. He looks round for somebody to consider it.
      news: "This was laid before me," says the reaver chief. "%F."
      need: "My eyes are everywhere," says the reaver chief. "They were at %p, and they didn't enjoy it. I make you a present of the matter."
    `),
  },
  treechief: {
    as: 'The big man at the Hanging Tree. Grief has made him slow and level. No threats left in him.',
    never: /!|\btoll\b/i,
    says: lines(`
      good: "Somebody ought to say that up there," says the big man. He looks into the branches. "Somebody will." | "Well," says the big man. "It isn't all one way, then."
      wonder: "I'd have said there was nothing left to see," says the big man.
      sad: The big man shuts his eyes, and opens them. "Put it with the rest," he says.
      fear: "I know them," says the big man. "By name, some of them."
      use: "I'll have it passed along the wall," says the big man.
      meh: "That's for somebody with less on their hands," says the big man.
      told: "You said. I don't lose things, now," says the big man.
      knew: "We know," says the big man. "We tied the ropes."
      heard: "Somebody says %f," says the big man. "I'd want that to be true. So I'm asking."
      right: "I'd been told that %b," says the big man. "People will put up with anything, to have something to tell."
      mull: "%f," says the big man. "I told my mother."
      still: "Nothing's come down since," says the big man. "Nothing's gone up."
      carry: "Tell %n there's nobody new," says the big man. "On the tree. They'll want to know that."
      word: says that there is nobody new on the tree
      got: "Good of %n," says the big man. "To send here. People don't."
      back: "Then %n knows," says the big man. "That's something set down."
      sorry: "Sorry never carried any water," says the big man. "But all right."
      bye: "Go by the south side," says the big man. "You'll not have to walk under them." | The big man nods. He watches the road until you are well along it.
      ack: "You may be right," says the big man. "I'd not have the right to say so. Tell them, if you like. They've time."
      news: "It came up with the last of us," says the big man. "%F."
      need: "I came by %p in the night," says the big man. "There was somebody sitting up, in there. I know that light."
    `),
  },
  treebandit: {
    as: 'One of those at the Hanging Tree. Keeps his voice down, and his eyes off the oak.',
    never: /!|\bheavy\b/i,
    says: lines(`
      good: "Don't say it too loud," says the reaver. "But good." | "I'll tell the others," says the reaver. "They could do with it."
      wonder: "I don't look up," says the reaver, "and I'd have looked up for that."
      sad: "There's somebody of everybody's in it," says the reaver.
      fear: "I've heard them pull," says the reaver. "At night. You don't have to tell me."
      use: "All right," says the reaver. "I'll keep it by."
      meh: "You'd better ask him," says the reaver, and looks at the big man.
      told: "I had that," says the reaver. "It got me through a watch."
      knew: "We all know," says the reaver, low.
      heard: "Is it right that %f?" says the reaver, out of the side of his mouth.
      right: "It was that %b, round the fire," says the reaver. "I'd only just got off to sleep after it."
      mull: "I think about that instead," says the reaver. "That %f. Instead of that." He does not point.
      still: "Same," says the reaver. "It's always the same, here."
      carry: "Tell %n I'm not in it," says the reaver. "The tree. Tell %n I'm under it."
      word: is under the tree, and not in it
      got: "%n thought I'd be up there, I bet," says the reaver.
      back: "And %n was glad?" says the reaver. "That's nice. That's nice, that is."
      sorry: "Not to me," says the reaver, and moves his head at the branches.
      bye: "I'd come with you," says the reaver, "if it was me."
      ack: "Maybe," says the reaver. He has looked up in spite of himself.
      news: "They were saying, by the tents," says the reaver. "%F."
      need: "Go by %p, if you're going," says the reaver. "There's still time for somebody to turn up, there."
    `),
  },
  treearcher: {
    as: 'A bow at the Hanging Tree, kept for crows.',
    never: /!|\bcheer/i,
    says: lines(`
      good: "That's one the crows don't get," says the reaver with the bow. | "Then I'll save the arrow," says the reaver with the bow.
      wonder: "And it just let you look?" says the reaver with the bow. "Nothing lets you look."
      sad: The reaver with the bow puts a hand up against the light, and looks along the branches, and counts.
      fear: "It's no good shooting them," says the reaver with the bow. "I've had to try."
      use: "I'll look out that way," says the reaver with the bow.
      meh: "I only do crows," says the reaver with the bow.
      told: "You said. I was looking at a crow, but I heard."
      knew: "You can see that from the top branch," says the reaver with the bow.
      heard: "I've heard %f," says the reaver with the bow. "It might have been crows."
      right: "They told me %b," says the reaver with the bow. "I'd used up a whole night being afraid of it."
      mull: "%f," says the reaver with the bow. "You get to thinking, with your neck bent back."
      still: "No crows," says the reaver with the bow. "That's all I've got for you."
      carry: "If you see %n, I'm keeping them off," says the reaver with the bow. "Say that."
      word: is keeping them off
      got: "That's from %n?" says the reaver with the bow. The string goes slack.
      back: "Then %n knows they're looked after," says the reaver with the bow.
      sorry: "Right," says the reaver with the bow. "Mind the ropes."
      bye: The reaver with the bow looks at the sky over your head, to see that it is empty, and nods.
      ack: "Couldn't say," says the reaver with the bow. "I look up. It's all I do."
      news: "I heard it from under here," says the reaver with the bow. "%F."
      need: "The crows have moved over toward %p," says the reaver with the bow. "They're early, as a rule. You could be earlier."
    `),
  },
  mourner: {
    as: 'Ragna\'s son, on the road with her. Courteous, stubborn, and at the end of his strength.',
    never: /!|\bhurry\b/i,
    says: lines(`
      good: "There, Mother," says the old reaver, to the sledge. "You hear?" | "I had wanted one good thing to tell her today," says the old reaver.
      wonder: "She would have had you say that twice," says the old reaver.
      sad: The old reaver looks at the hide on the sledge, and draws the edge of it straight. "There's a good deal of it about," he says.
      fear: "That is why we go south," says the old reaver, "and why we don't stop at night."
      use: "I thank you," says the old reaver. "We've not many roads left to be wrong about."
      meh: "Another day I would have asked you more," says the old reaver.
      told: "You told us," says the old reaver. He means himself, and her.
      knew: "It passed us," says the old reaver. "Everything does. We go at her pace."
      heard: "They told us at the last fire that %f," says the old reaver. "She'd have asked who said so."
      right: "They told us that %b," says the old reaver. "I kept it from her."
      mull: "I've told it to her," says the old reaver. "That %f. I tell her most things."
      still: "We have not moved," says the old reaver. "It's getting to be a habit with us."
      carry: "If you come to %n before we do," says the old reaver, "say there are three of us, and one not walking."
      word: says there are three of them, and one not walking
      got: "%n knew that we were on the road?" says the old reaver. He tells the sledge.
      back: "Then we're expected," says the old reaver. He stands up straighter for it.
      sorry: "I'll tell her you said so," says the old reaver.
      bye: "Go well," says the old reaver. "She'd want me to say go well." | The old reaver walks with you to the end of the sledge, which is as far as he goes from it.
      ack: "It may be so," says the old reaver. "I'll ask her." He knows how it sounds. He lets it stand.
      news: "It was told us on the way," says the old reaver. "%F."
      need: "They came out to the road to us, at %p," says the old reaver. "They saw what we had with us, and went in again without telling us theirs."
    `),
  },
  bearer: {
    as: 'In the traces of the sledge. Says as little as will do, because the old man is listening.',
    never: /!|\bglorious\b/i,
    says: lines(`
      good: The reaver looks round at the old man, to see if they are allowed to be pleased. They are. | "That's better than nothing," says the reaver. "We've had a lot of nothing."
      wonder: "Straight up?" says the reaver.
      sad: The reaver leans on the strap. It is what he has to lean on.
      fear: "Don't tell him," says the reaver, about the old man. "He'd want to stop, and be civil to it."
      use: "I'll pull that way, then," says the reaver.
      meh: "Don't mean a thing to me," says the reaver. "I just pull."
      told: "Yeah, you said," says the reaver.
      knew: "We came through that," says the reaver.
      heard: "He's got it that %f," says the reaver, with a thumb at the old man.
      right: "He'd got it as %b," says the reaver. "I thought that was a bit much."
      mull: "%f," says the reaver. "I've been pulling to that."
      still: "Still here," says the reaver. "Look at it. It's heavy."
      carry: "Tell %n we're coming," says the reaver. "Slow."
      word: is coming, slowly
      got: "Ta," says the reaver, going red.
      back: "%n know we're slow?" says the reaver. "Good."
      sorry: "Don't matter," says the reaver.
      bye: "You're lucky," says the reaver. "Going fast." | The reaver would wave, but he has a strap in each hand.
      ack: "If you like," says the reaver.
      news: "Somebody shouted it across to us," says the reaver. "%F."
      need: "%p," says the reaver, and looks at the old man, and lowers his voice. "Something's up, there. We weren't let stop."
    `),
  },
  lookout: {
    as: 'Alone at the watchtower fire. Wary first, and lonely underneath it. Reckons in nights.',
    never: /!|\bwe\b/i,
    says: lines(`
      good: "I'll have that with my supper," says the camper. "It'll be the best thing in it." | "Good," says the camper. "I'd stopped expecting that word."
      wonder: "I've sat by a talking stone for a month," says the camper, "and you've still got one on me."
      sad: The camper puts a stick on the fire. "I'd half guessed," he says.
      fear: "I'll not be sleeping, then," says the camper. "I wasn't going to."
      use: "I'll bear it in mind," says the camper. "There's plenty of room in there."
      meh: "I've nobody to tell that to," says the camper.
      told: "You told me," says the camper. "I said it over, after you'd gone. It passed the time."
      knew: "I could see that from here," says the camper.
      heard: "Fellow went by, a good way off, and called out that %f," says the camper. "He didn't stop."
      right: "He said that %b," says the camper. "But he was shouting, and I was behind a rock."
      mull: "Four nights I've had that to think about," says the camper. "That %f. It's lasted well."
      still: "Nobody else has been," says the camper, "if that's what you were asking."
      carry: "If you're ever by %n," says the camper, "you might say there's a light out here."
      word: says that there is a light out there
      got: "Somebody sent that to ME?" says the camper. The bow is on the ground. You did not see him put it there.
      back: "You really said it?" says the camper. "I thought you'd forget. I would have."
      sorry: "You put your foot in my wood," says the camper. "It'll burn the same."
      bye: "The fire'll be here," says the camper. "I expect I will." | "You could stop a bit," says the camper. "No. All right. Mind the third step."
      ack: "It's good to hear somebody say something," says the camper. "Doesn't much matter what."
      news: "I heard it across the valley," says the camper. "Sound carries. %F."
      need: "I can make out %p from up here," says the camper. "I've watched it three nights. It's not keeping the hours it did."
    `),
  },
  tollman: {
    as: 'The big one in the gap. Has one speech, and is thrown by anything that is not in it.',
    never: /\blovely\b/i,
    says: lines(`
      good: "Is it?" says the big reaver. "Oh. Good. Where was I?" | "That's put me right off," says the big reaver. "In a nice way."
      wonder: "Nobody's ever said that to me before," says the big reaver. "They say don't hurt me, mostly."
      sad: "You're not supposed to tell me things like that," says the big reaver. "I've got to stand here all day."
      fear: "I'm the frightening one," says the big reaver, not very certainly.
      use: "I'll use that," says the big reaver. "On the next one."
      meh: "That's not silver," says the big reaver.
      told: "You've done that bit," says the big reaver.
      knew: "That came through here before you did," says the big reaver. "It paid."
      heard: "The last one through said %f," says the big reaver. "He might have been getting out of paying."
      right: "He said that %b," says the big reaver. "And I LET him off for it."
      mull: "%f," says the big reaver. "I tried it on somebody, and they gave me an apple."
      still: "It's the same gap," says the big reaver. "It's the same me."
      carry: "Tell %n I've got a gap now," says the big reaver.
      word: has got a gap now
      got: "What, from %n? That's not a trick?" says the big reaver.
      back: "What did %n say about the gap?" says the big reaver.
      sorry: "That's my line," says the big reaver.
      bye: "Next," says the big reaver. There is nobody next.
      ack: "I don't do talking," says the big reaver. "I do standing."
      news: "They tell you things, when you've got them by the collar," says the big reaver. "%F."
      need: "Somebody from %p came through," says the big reaver. "Hadn't any silver. Hadn't any words, either. I said pass. That's not in it, that."
    `),
  },
  chainman: {
    as: 'Sits on the toll-house chain. An idle, mocking stickler for the rules, and never gets up.',
    never: /\bhonou?r\b/i,
    says: lines(`
      good: "I'd get up and dance," says the man on the chain. "But then who'd sit here?" | "%r. That's not on the board," says the man on the chain, "but I'll let it through."
      wonder: The man on the chain nearly gets up. You both notice.
      sad: The man on the chain stops swinging his foot. After a time he starts it again.
      fear: "Would it pay, do you think?" says the man on the chain.
      use: "I'll chalk it up," says the man on the chain. He feels about for the chalk, and gives it up.
      meh: "Goods, beasts, or wheels?" says the man on the chain. "It's none of them? Then it's no concern of ours."
      told: "You've declared that," says the man on the chain.
      knew: "Everything comes through here," says the man on the chain, "and most of it stops to talk."
      heard: "Word is that %f," says the man on the chain. "I charged a man for telling me. He'd wheels."
      right: "I passed it through as %b," says the man on the chain. "I ought to have had it weighed."
      mull: "I've been swinging on it," says the man on the chain. "That %f."
      still: "I've not moved," says the man on the chain, "and I don't mean to."
      carry: "If you see %n, there's nothing owing," says the man on the chain. "It'll be a weight off somebody."
      word: says that there is nothing owing
      got: "Is there a charge on it?" says the man on the chain. "No? What's wrong with it?"
      back: "And %n took it?" says the man on the chain. "Without looking underneath?"
      sorry: "There's no rate for that," says the man on the chain. "Go on. Through."
      bye: "Duck," says the man on the chain. You duck. He has moved his foot, as a kindness.
      ack: "You'd have to put that in writing," says the man on the chain, "and then somebody would have to read it."
      news: "This went through with a load of turnips," says the man on the chain. "%F."
      need: "Not one of them's been through here from %p," says the man on the chain. "Either they've learned to fly, or something's up."
    `),
  },
  ferryman: {
    as: 'One of the ferry folk, keeping a landing dug out of snow. A penny is a penny.',
    never: /!|\bcheap\b/i,
    says: lines(`
      good: "That's worth a push off," says the ferryman. | "I'll ring the bell for that," says the ferryman. He does. It is a pan.
      wonder: "Does it want taking across?" says the ferryman. "I'd have to ask what it weighs."
      sad: "They'd have had to come by us," says the ferryman. "I'd have remembered. I hope that I'd have remembered."
      fear: "Would it pay the penny?" says the ferryman. "I'm asking. We'd have to let it on."
      use: "I'll have it put up by the steps," says the ferryman.
      meh: "Is it for this side, or the other?" says the ferryman. "It'll be for the other."
      told: "We've had that aboard," says the ferryman.
      knew: "It came by water," says the ferryman. "When there was some."
      heard: "Somebody paid with this, that %f," says the ferryman. "I'd sooner have had the penny."
      right: "He swore to me that %b," says the ferryman. "And I gave him change."
      mull: "%f," says the ferryman. "I said it to old Arne, and he fell off his barrel."
      still: "It's a penny," says the ferryman. "It was a penny a minute ago."
      carry: "Tell %n that the landing's clear," says the ferryman. "It's a point of pride with us."
      word: says that the landing is clear, and that it is a point of pride
      got: "From %n? And you've not opened it?" says the ferryman. You say that it was only words. "All the same."
      back: "Was it dry when %n got it?" says the ferryman.
      sorry: "You trod on the landing," says the ferryman. "It's what it's for."
      bye: "All ashore," says the ferryman, and offers you a hand down onto the snow.
      ack: "I'd have to ask the others," says the ferryman. "They'll say it's a penny."
      news: "It was called over to us," says the ferryman. "%F."
      need: "%p's riding low," says the ferryman. "I'd not charge you to go and look."
    `),
  },
  reeve: {
    as: 'Eldmark\'s reeve, with no town left to be reeve of. Procedure keeps him upright.',
    never: /!|\bwhatever\b/i,
    says: lines(`
      good: "I'd second that," says the reeve, "if there was anybody to propose it." | "That will be minuted," says the reeve. He looks at the tent. "He'll have done it already."
      wonder: "I should want two witnesses," says the reeve.
      sad: The reeve takes his hat off. He is a man who knows when to take his hat off, and it is one of the few things left to him.
      fear: "In that event," says the reeve, "we'd ring the bell." He remembers about the bell.
      use: "I'm obliged to you," says the reeve. "It'll be acted on."
      meh: "That would be the next parish," says the reeve.
      told: "That was taken as read," says the reeve.
      knew: "The office was informed," says the reeve. He is the office.
      heard: "It has been put to me that %f," says the reeve. "I said I'd make enquiries. I'm making them."
      right: "The report said that %b," says the reeve. "I'll have it struck out."
      mull: "I've given it some thought, in my capacity," says the reeve. "That %f. I find I'm in favour."
      still: "There's no further business," says the reeve.
      carry: "Would you notify %n that the office is open?" says the reeve. "Such as it is."
      word: gives notice that the office is open, such as it is
      got: "A communication," says the reeve. He would frame it, if he had a wall.
      back: "And %n acknowledged it?" says the reeve. "Then that's in order."
      sorry: "No fine," says the reeve. "First offence."
      bye: "You're free to go," says the reeve, and touches his hat, a hair late, as if he had nearly forgotten that he used to enjoy it.
      ack: "I'll take it under advisement," says the reeve.
      news: "Notice was given," says the reeve. "%F."
      need: "I've no standing at %p," says the reeve. "You may have. I'd call it a matter arising."
    `),
  },
  ulf: {
    as: 'Big, ashamed of something, and trying to be cheerful at it across an upturned cask.',
    never: /!|\bpolite\b/i,
    says: lines(`
      good: "I'll drink to it," says Ulf. He looks in the cup, and it is empty. He drinks to it anyway. | "Ha. Good," says Ulf. "That's the first one of those this week."
      wonder: "I'd have had to be drunk to think of that," says Ulf, "and I've been sober for a fortnight. There's nothing left."
      sad: Ulf rubs his big face with both hands. "That's bad," he says, into them.
      fear: "I'd sit down for that, if I were you," says Ulf. "I have."
      use: "That's good of you, to say," says Ulf. "I took you for somebody who'd let me find out."
      meh: "You'll have to try that on a cleverer man," says Ulf.
      told: "I had that off you, with my last drink," says Ulf. "I remember it better than the drink."
      knew: "I'd got wind of it," says Ulf.
      heard: "Is it right, that %f?" says Ulf. "I've not been told by anybody I'd trust. Go on, you'll do."
      right: "I'd that %b," says Ulf. "I may have said it myself. Late on."
      mull: "That %f," says Ulf. "I was telling the cask."
      still: "I'm just sat here," says Ulf. "It's the bit I'm good at."
      carry: "If you see %n, say I'm behaving," says Ulf.
      word: is behaving
      got: "%n still speaks to me?" says Ulf. He has to look away down the gap.
      back: "And did %n believe it?" says Ulf. "No. I'd not, either."
      sorry: "That's what I say," says Ulf. "I've been practising."
      bye: "Sit down again when you're passing," says Ulf. "It's a big cask."
      ack: "You've thought about that," says Ulf. "I can tell. I've not, and I can tell that too."
      news: "Somebody told me this for a drink," says Ulf. "%F."
      need: "I'd only frighten them, at %p," says Ulf. "You've a face people tell things to. They've something to tell."
    `),
  },
  // ---------------------------------------------------------------------------------------------
  // Those who have come to live out in the country
  hild: {
    as: 'A herder, broad and motherly. Everything living is a lamb to her, you included.',
    never: /\bsharp\b/i,
    says: lines(`
      here: "%f," says Hild, "bless it." | Hild looks at it as if it had strayed. "%f, pet."
      mine: "%f," says Hild. "I tuck it in at night, near enough." | "That's one of ours, duck," says Hild. "%f."
      good: "Oh, that's done me good, right down to the boots," says Hild. | "Bless them," says Hild. "%r! Bless them all."
      wonder: "Well, I never did," says Hild. "And I've delivered a lamb backwards." | "%r? I'll tell it to the ewes, and see if they believe me."
      sad: "Oh, the poor lambs," says Hild. She finds something to hold on to, and it is her crook.
      fear: "I'll have everything with a heartbeat in by dark," says Hild. "That's you too, if you're stopping."
      use: "Good lamb, for telling me," says Hild. "I'll keep them off that side."
      meh: "That's gone by me, my lamb," says Hild. "I expect it was lovely."
      told: "You said, lamb. I've been smiling at the wall about it." | "%f! Yes. I told the old ewe. She'd heard."
      knew: "We've had that with the milk already," says Hild. "It's no worse for being warmed up."
      heard: "Come here, lamb, you'll know this," says Hild. "They tell me %f. Did they get it right?"
      right: "Is that all it is, that %f?" says Hild. "Thank goodness. I'd been told that %b, and I'd put a blanket out."
      mull: "I was rubbing down a lamb," says Hild, "and I thought, %f, and I rubbed it a bit harder."
      still: "Only what I said, lamb. You look tired." | "I'm where you left me," says Hild, "with one more bit of straw on."
      carry: "You'll be passing %n, with those legs," says Hild. "Say I've a fleece put by for them."
      word: has a fleece put by for you
      got: "%n thought of me?" says Hild. "Well! I'll have to sit down with the sheep, and tell them properly."
      back: "And was %n warm enough?" says Hild. "Did you look? You're a good lamb."
      sorry: "Never you mind," says Hild. "They all kick, the first week."
      bye: "Wrap up," says Hild, and does up your top button herself. | "Go steady, my lamb," says Hild. "And don't you sleep in a ditch."
      ack: "There, there," says Hild. She is not sure which kind of thing it was, and that does for both.
      news: "Now you didn't hear it from me," says Hild. "%F."
      need: "I've had %n on my mind, the poor lamb," says Hild. "You'd only have to put your head round the door, at %p."
      in.snow: "We're under it, lamb," says Hild. "I've been handing the sheep their hay out of the window."
      in.wolves: "The ewes won't lie down," says Hild. "There's wolves come over from %k in the night. They're only hungry, I know that. So am I, some days, and I knock."
      in.hay: "I've cut more than I can carry," says Hild. "My eyes were always bigger than my back. And look at that sky!"
      in.chill: "Don't you come near me, I'm like a fish," says Hild. "I was in the stream after a lamb. The lamb's fine. The lamb's asleep."
      in.ill: "Hush, you'll set me off," says Hild, and it does. "I've had the sheep looking round at me all night."
      in.nerves: "I sit up with the ewes, and then I sit up without them," says Hild. "My eyes won't stay shut. I've sung to everything here but me."
      in.dark: "I've a load to take over, and I'd be coming home by starlight," says Hild. "I don't mind the dark, lamb. I mind what's in it minding me."
      in.hides: "Feel that," says Hild, and holds your hand to the side of the door. "I've put a sack in it. I've put my good shawl in it. It wants a skin and a few nails."
      in.late: "They've a load put by for us at %k," says Hild. "It'll be sitting there all by itself, like an orphan."
      well: "We're warm, and we're fed, and nothing's limping," says Hild.
      grown: "There's more of us round the table," says Hild. "I've had to cut the cheese thinner, and I've never been so happy."
      hello: "There's my lamb," says Hild. "Come in out of it, you're letting the cold get at your ears." | "Look who it is!" says Hild, to a ewe.
      house: "It was your hands that shut that roof. I lie there and look up at it," says Hild, "and not a drip."
      gift: "You came to the door with %f," says Hild, "when we'd nothing in the house. I've not forgotten, lamb."
      near: "There's %n at %p, %d," says Hild. "I wave a cloth, and they wave one back."
      alone: "There's nobody yet, lamb, only the hills. I'd like a bit of smoke to say good morning to."
      night: "I count them in, and bar the door, and count them again," says Hild. "Nothing's ever come."
      gives: "There's more %s here than we can get through, so it goes down the road," says Hild. "Somebody'll be glad of it."
      from: "It's %n sends us the %s, from %p," says Hild. "I put a bit of cheese on top of the empty sack."
      hand: "That's your %s, still," says Hild. "I go careful with it, because it was you that brought it."
      short: "It's only %s we're short of," says Hild. "I'd not ask, my lamb. But you did."
      kin: "It's just me and the sheep," says Hild. "They're good company, but they won't carry water."
      kinned: "They came to the door looking like something left out in the rain," says Hild. "I put them by the fire, and they've stayed."
      you: "You? You're why there's a light here, lamb."
      shrug: "I couldn't tell you that, my lamb. If it's not got wool on, I've not looked at it." | "Now you're asking," says Hild, and gives you a pat, in place of an answer.
      passing: "Oh, %t," says Hild. "I only said it, lamb. I say all sorts to the sheep."
      spring: "They're dropping lambs faster than I can catch them," says Hild. "Look at me! I've not slept since Tuesday."
      summer: "They're up on the tops, and fat," says Hild. "I lie in the grass and get told off by larks."
      autumn: "I'm bringing them down," says Hild. "One of them always thinks I don't mean her."
      winter: "It's only a winter, lamb," says Hild. "It's got an end on it."
      thanks: "Look at that. I could cry," says Hild. "I won't, I've things to do." | "You came all this way, for us," says Hild. "Bend down here." She kisses you on the forehead, hard.
      load: "I can't stop, lamb," says Hild, stopping. "I've %g here for %b, and I do like to have somebody to take it to."
      thanked: "Get on with you," says Hild. She has gone quite red.
      notwanted: "You keep that, lamb. You'll want it before I do."
      air: Put another layer on, lamb.
      wild: I keep the ewes well up this end.
      land: You mind your ankles on it.
      far: I'd like them nearer.
      fine: You go and enjoy it, lamb.
      game: Bless their little feet.
      road: You'll be quite safe on it.
      others: I must send them a cheese.
      full: You stack it with the rest. "That's us right for %g," says Hild. "Feel my hands. Warm already."
      more: "%s more, my lamb, and there's nobody could want for anything," says Hild.
      winter.on: "It's a long one. But I've a roof for the rest of it, and I hadn't before."
      wait.hello: "I've a crook and no ewes, and a bit of somebody else's floor. I'd go tomorrow, if there was a roof to go to."
      wait.begun: "There's a roof on it now, at %p? Then I'm half packed. It wants %s, and I'm gone."
      wait.house: "%p. It's %d. I know that ground, and it's kind. The house wants %s."
      wait.beside: "There's room beside %p, if you'd have a neighbour. It wants %s."
      wait.held: "%p, %d of here. But there's %k there, and I'm one woman with a stick.%g"
      wait.silver: They'd go for silver, I dare say.
      wait.meat: A beast will go after meat, if it's thrown far enough.
      wait.lit: "There's smoke at %p! I saw it. I'll be off up there as soon as it's light, if the weather's fit."
      wait.winter: "Most of them will sit tight until it's over. But I'd sooner be cold in my own house than warm on Halla's floor."
      in.roof: "It went in the night," says Hild. "We lay there and looked at the stars. They were lovely. I'd sooner have the roof."
      in.stack: "We've wood for a week," says Hild, "if it's a warm week. I keep meaning to make a start."
      in.stray: "One of them's off," says Hild. "%e, she went. She's a good girl really. If you see her, tell her I'm not cross."
      plain: "%f, my lamb," says Hild. "Come in out of the wind and I'll say it again." | "%f," says Hild. "I tell the ewes the same, and they mind it better than people." | "Bless you, %f," says Hild. "Who's been bringing you up?"
      where: "%n's %p," says Hild, "and I hope with a scarf on." | "You'll find %n %p," says Hild. "They always go back to the same corner. Sheep do, too."
      there: "There's %n, look," says Hild. "Go on. Nobody bites here. Only the ram."
      unbeen: "%w," says Hild. "I never had an ewe stray that far, so I've not been."
      hurt: "Oh, you've been let get into a state," says Hild. "In you come. Mind the goat. Don't mind the goat, she's seen blood."
      laden: "Put it down a minute," says Hild. "It'll still be there. They always are, burdens."
    `),
  },
  frode: {
    as: 'A young herder who counts under his breath. Exact, anxious, and calmer when a thing has a number.',
    never: /\ba few\b|\bsome\b/i,
    says: lines(`
      here: Frode checks. "%f. It was the same this morning." | "%f," says Frode, and nods once for each word.
      mine: "%f," says Frode. "It's been so on every one of the days I've counted." | "That one's down on my list as mine," says Frode. "%f."
      good: "That's one," says Frode. He turns down a finger. "I count the good ones, before I go to sleep." | "%r," says Frode. "That makes three this month. That's up on last month."
      wonder: "How many legs?" says Frode. "I don't mind what it is. I only like to know how many legs." | "%r," says Frode, twice, and appears to be checking that it came out the same.
      sad: Frode's lips stop moving. Whatever he was counting, he has let go of it.
      fear: "How many of them?" says Frode. "And how far off? In steps?"
      use: "I'll add that on," says Frode.
      meh: "It doesn't go into anything I've got," says Frode.
      told: "That's twice," says Frode. | "%f. I've got it down already, between the hurdles and the hay."
      knew: "I had that one," says Frode. "It was the fourth thing I heard on Monday."
      heard: "Two people have told me %f," says Frode. "One of them was my cousin, so call it one and a half."
      right: "So you take away the bit about how %b," says Frode, working it out, "and that leaves that %f."
      mull: "It's thrown me out," says Frode. "I get up to thirty, and I think, %f, and I have to start again."
      still: "No change," says Frode. "I'd have noticed. I notice at thirty-one." | "Same as at the last count," says Frode.
      carry: "If you go by %n, would you say forty-one?" says Frode. "Just that. They'll be so pleased."
      word: says forty-one
      got: "From %n?" says Frode. "What was the number?" You had not known that there would be one.
      back: "And you said it right?" says Frode. "Forty-one? Not forty?"
      sorry: "That's all right," says Frode. "You didn't make me lose my place."
      bye: "Six steps to the wall, and then it's loose for ten," says Frode. "Goodbye." | "That's one fewer," says Frode, looking at you go, and does not seem to like it.
      ack: "I'll have to go through that again from the beginning," says Frode.
      news: "I heard this from two people, separately," says Frode. "%F."
      need: "I counted them at %p, and it came out wrong," says Frode. "Everybody was there. It's something else."
      in.roof: "Eleven poles showing," says Frode. "It was two, and then the wind got up. I counted them go."
      in.snow: "It's up to the latch," says Frode. "The latch is four feet up. That's four feet of door I haven't got the use of."
      in.hay: "Thirty-one heaps," says Frode. "I can carry one in the time it takes to count two hundred. Then I look at the sky, and I lose my place."
      in.stray: "There's one short," says Frode. "I did it six times. She went %e. There are twenty prints, and then rock."
      in.stack: "That's nineteen logs," says Frode. "There are ninety nights. I've tried it every way round."
      in.chill: "Fifty-two," says Frode, through his teeth. "That's how many shivers to the minute. I fell in at the trough. I can't get it under fifty."
      in.ill: "Every fourth breath," says Frode, and coughs. "It was every ninth, on the first day."
      in.nerves: "I count sheep," says Frode. "I know how many there are. I get to the end, and I'm still awake, and then I count them the other way."
      in.dark: "It's three thousand steps there," says Frode, "and three thousand back, and the last thousand of those with no light. I can't count what I can't see."
      in.hides: "Four fingers," says Frode, and puts them in the gap beside the door. "It was three, before the frost. One skin would cover it."
      in.late: "One load, from %k," says Frode. "I've a place ready for it, two strides by three. I've been out nine times to look at the place."
      well: "Forty-one," says Frode. He breathes out. "All forty-one. I've been round twice."
      grown: "There's one more at the table than I lay for," says Frode. "Every time. I'm getting quicker at it."
      hello: "Thirty-eight, thirty-nine, hello, forty," says Frode. | "You were eleven minutes coming up that hill," says Frode. "I wasn't timing you. I was timing the hill."
      house: "Nineteen," says Frode. "That's how many poles you put across. I look up at them, and I go to sleep at about twelve."
      gift: "It was %f, and you'd carried it over two ridges," says Frode. "I worked it out."
      near: "%n's %d, at %p," says Frode. "It's one thousand steps and then more. I lose it at the stream."
      alone: "Nobody," says Frode. "I can do that one without my fingers."
      night: "I count them, and then I bar the door, and then I count the bars," says Frode. "There's two."
      gives: "We've eleven too many of everything," says Frode, about the %s. "So it goes down the road."
      from: "%n sends the %s from %p," says Frode, "every sixth day. I stand out and wait, on the sixth day."
      hand: "You brought that %s," says Frode. "I take one off the top each night, and there's a week in it."
      short: "I've done the sum both ways," says Frode, "and we run out of %s first."
      kin: "One," says Frode. "There's one of me. I've left a space."
      kinned: "I came round the corner and there were two," says Frode. "I thought I'd miscounted myself."
      you: "You're who I start from," says Frode. "One, and that's you, and then the ewes."
      shrug: "I'd be making the number up," says Frode. | "I don't know," says Frode, and it is plain that this will keep him awake.
      passing: "%t?" says Frode. "I only said it to keep my place."
      spring: "Fifty-three," says Frode. "And it was forty-one on Sunday. They won't hold STILL."
      summer: "You can count them from the step," says Frode, "white on green. It's like being given the answers."
      autumn: "I've sold nine," says Frode, "and I keep going back for them."
      winter: "Ninety-one days, a proper winter," says Frode. "I've cut the notches already. I only have to cross them off."
      thanks: "That's two I owe you," says Frode, "or it's three, if the first was as big as I think." | Frode goes round it once, touching each bit that is mended. His lips move. "All there," he says.
      load: "Twelve hundred and six," says Frode. "I've %g, for %b. Twelve hundred and seven. Don't talk to me."
      thanked: "That's all right," says Frode. "That makes us even. No, it doesn't. I'll tell you when it does."
      notwanted: "I've nowhere to put that down," says Frode. "On the list, I mean."
      air: That's the third time this week.
      wild: I heard them. I got to seven.
      land: I've paced it.
      far: It's too many steps to do before dark.
      fine: That's two fine ones running.
      game: I saw five of them.
      road: I've been along it nine times.
      others: That's one more I can count on.
      full: You stack it, and Frode counts it as it goes by. "That's enough %g," says Frode. "I'll do it again after, but that's enough."
      more: "%s more," says Frode at once. He had it ready.
      in.wolves: "They come down after dark, from %k," says Frode. "They only walk round and round. I lie there and count their feet."
      plain: "One," says Frode. "%f. There isn't a two. I've looked." | "%f," says Frode. "I've checked it twice." | "I keep a list of things that are so," says Frode. "%f. That's the ninth."
      where: "%n is %p," says Frode. "That's one less to worry about." | "Everybody's somewhere," says Frode. "%n is %p. I go through them at night."
      there: "%n is there," says Frode. "That makes three of us, with you."
      unbeen: "It's %w," says Frode. "I know how far it is. I don't know what it is. I don't care for that."
      hurt: "There's a lot of you coming off on the snow," says Frode. "I've been counting. That's eleven drops since the gate."
    `),
  },
  thora: {
    as: 'An old fisherwoman: salty, shocked, delighted to be. Knows what everybody has done, and says so while gutting.',
    never: /\bperhaps\b/i,
    says: lines(`
      here: "%f!" says Thora. "I've seen people married for less." | Thora waves something with scales on at it. "%f."
      mine: "%f," says Thora. "It stinks of fish. So does its owner." | "Mine, and don't let anybody tell you other," says Thora. "%f."
      good: "And about TIME," says Thora. The knife goes in. "I said so. Nobody listens to me. I said so." | "%r! Well, I'll be gutted," says Thora, who is doing the gutting.
      wonder: "Never!" says Thora. "In front of people?" | "%r," says Thora. "And her with that mother! There wasn't a mother? Well, there you are."
      sad: "Ach, no," says Thora. Her hands have stopped, and you had not thought that they did.
      fear: "Let it come," says Thora. "I'm all bone. It'll choke."
      use: "I'll have that round the lake by supper," says Thora.
      meh: "Who?" says Thora. "Never heard of them. What have they done?"
      told: "I know, I know, and I've improved it," says Thora. | "%f. You're slow, my girl, my boy, whatever you are. I'd that at breakfast."
      knew: "Knew it before they did," says Thora.
      heard: "Now, a little bird says %f," says Thora. She points the knife at you. "You'll tell me. You've a truthful sort of nose."
      right: "Is that all?" says Thora. "And I'd told the whole shore that %b! I'll not take it back. They enjoyed it."
      mull: "I was awake half the night, laughing," says Thora. "That %f! The faces they must have had on them!"
      still: "Hold your water," says Thora. "I've only the two ears." | "Nothing's come up on the line since," says Thora.
      carry: "Tell %n I know what happened to the kettle," says Thora. "Watch the face. Then come and tell me."
      word: knows what happened to the kettle
      got: "%n said THAT?" says Thora. It had seemed to you quite a plain message.
      back: "And what did %n's face do?" says Thora. You try to do it. She has to put down the knife.
      sorry: "Sorry's cheap, and so are herring," says Thora. "I'm fond of both."
      bye: "Away with you, and get some meat on that," says Thora, and slaps it. | "If you fall in, shout," says Thora. "I'll not come. But I'd want to know."
      ack: "Oh, aye?" says Thora, in a voice that could take the scales off a pike.
      news: "Pull that over and sit," says Thora. "You'll like this. %F!"
      need: "You'll have heard about %p," says Thora. "You haven't! Well, I'm not one to say. You go and get it out of %n, and then come straight back here!"
      in.roof: "That roof's been no better than it should be for years," says Thora. "And now it's run off with the wind!"
      in.snow: "Walled up in my own house!" says Thora. "I've heard of it done to queens!"
      in.wolves: "They've come courting from %k," says Thora. "All round the house, after dark, howling! I've told them I've been asked by better."
      in.dark: "I've fish to take over, and it'd be black night coming home," says Thora. "The things that go on along that road in the dark! I know all about them. I've TOLD most of them."
      in.stack: "That stack's indecent," says Thora. "You can see the wall through it!"
      in.chill: "Head first, over a pike, up to the neck!" says Thora, shaking. "And I can't get the cold out, and I never got the pike!"
      in.ill: "That's never me," says Thora, when she has finished coughing. "That's the sort of noise you hear through a wall."
      in.nerves: "I've not shut an eye," says Thora. "I just lie there going over what everybody's done. And I've got as far as the cousins."
      in.hides: "The wind's in and out by that door as if it paid rent!" says Thora. "Give me a skin to hang there, and we'll see who's at home."
      in.late: "I know where our load is," says Thora. "It's at %k, stopping under somebody else's roof, as bold as brass!"
      well: "Fat as eels, the lot of us," says Thora.
      grown: "They talk with their mouths full," says Thora. "I've waited years for somebody to shout at over dinner."
      hello: "You again! Mind the bucket," says Thora. "And mind what's in it, it's not finished dying." | "What have you been up to?" says Thora. "Start with whatever you don't want to tell me."
      house: "I banged on that roof with an oar," says Thora, "to see what you were made of. It'll do."
      gift: "I'd have sold my teeth that night for something to eat, if I'd any," says Thora, "and in you come with %f."
      near: "%n has %p, %d," says Thora. "And hangs the washing out for anybody to see. I've seen it."
      alone: "Not a soul to talk about," says Thora. "I'm reduced to the fish."
      night: "I snore," says Thora. "Nothing comes within a mile of the place."
      gives: "We're sick of the sight of %s," says Thora. "Send it down the road, let somebody else be sick of it."
      from: "%n sends the %s up from %p," says Thora. "There's something behind that. Nobody's that kind to me."
      hand: "You brought us that %s, and never said a word about it," says Thora. "I've said plenty."
      short: "There's no %s," says Thora. "None! I've been round the shelf with a finger."
      kin: "Just me and the fish," says Thora. "And they're only visiting."
      kinned: "Turned up with one bag between them, and a look," says Thora. "I'll have the story out of them by Friday."
      you: "You're the talk of the lake," says Thora. "I see to that."
      shrug: "If I don't know it, it never happened," says Thora. | "Ask me something with a scandal in it," says Thora.
      passing: "%t?" says Thora. "That slipped out. Things slip, in this trade."
      spring: "They're running!" says Thora. "I've been wet to the armpits since Sunday, and I've never been so well."
      summer: "You can see right down to them," says Thora, "lying there as if they'd paid."
      autumn: "Eels," says Thora, with deep satisfaction. "Fat ones, on the move, and no idea where they're going. It's like watching a wedding."
      winter: "You cut a hole, and sit on a box, and think of all the people you've outlived," says Thora. "It's restful."
      thanks: "Well, there's a thing," says Thora. "Kiss me. No? Suit yourself, there's others would." | "I'll see that everybody hears of it," says Thora. You have no doubt of it.
      load: "Out of my road!" says Thora. "It's %g, for %b, and they'll not deserve it."
      thanked: "Ach, away," says Thora. "Say it louder. There's somebody by."
      notwanted: "What'd I do with that?" says Thora. "Don't tell me."
      air: It'll curl your ears.
      wild: Great ugly things. I've been married to worse.
      land: I've broken a toe on every yard of it.
      far: I've had to start shouting.
      fine: I'll have my teeth out in it.
      game: Too quick for me, with these legs.
      road: It's been trodden by worse than you.
      others: There's a story there, if you've an hour.
      full: You put it with the rest. "Would you look at that!" says Thora. "I've more %g than sense. Tell people."
      more: "You've a nerve, stopping there," says Thora. "%s more, and I'll sing."
      plain: "%f!" says Thora, with the knife in the air. "And you a Thane!" | "%f," says Thora. "My mother knew that, and she couldn't count her own children." | "I shouldn't tell you," says Thora, dying to. "%f."
      where: "%n's %p," says Thora, "and don't ask me who with." | "%p," says Thora. "That's where %n is. I could tell you why, too, but my hands are wet."
      there: "There's %n," says Thora, not lowering her voice at all. "Been standing there with those ears."
      unbeen: "%w!" says Thora. "I've heard things about that place. I've not been. I've heard, though."
      hurt: "Look at the STATE of you!" says Thora, delighted. "I've gutted things that looked better. Who did it? Was it anybody I know?"
    `),
  },
  torunn: {
    as: 'A woodcutter. Leaves out every word she can, "I" first. Splits things.',
    never: /!|\bfeel(?:ing)?s?\b/i,
    says: lines(`
      here: "That? %f," says Torunn. | Torunn looks. "%f. Next log."
      mine: "%f," says Torunn. "Mine. Works." | "Mine, that," says Torunn. "%f."
      good: "Good," says Torunn. A log falls in two. "Good." | "%r. Right," says Torunn. "Clean break. Better."
      wonder: "Straight?" says Torunn. You swear to it. "Huh." | "%r. Want to see the stump," says Torunn.
      sad: Torunn leaves the axe where it is, in the block, and stands with a hand on it.
      fear: "Then nobody goes up alone," says Torunn. "Take the small axe."
      use: "Worth having," says Torunn. "What else?"
      meh: "Not timber," says Torunn. "Not mine."
      told: "Said that," says Torunn. | "%f. Yes. Split and stacked."
      knew: "Had it," says Torunn.
      heard: "Told %f," says Torunn. "True? Yes or no."
      right: "Not that %b," says Torunn. "Thought not. Too much bark on it."
      mull: "%f," says Torunn. A log goes in two. "Good to split to."
      still: "Same," says Torunn. | "No change. Pass me that one."
      carry: "Seeing %n? Say all's sound here," says Torunn.
      word: says all is sound
      got: "%n all right, then," says Torunn. "Good. Wanted to know that."
      back: "Told %n? Good," says Torunn. It is nearly a smile. "Owe you a walk."
      sorry: "Done with," says Torunn.
      bye: "Go on. Light's going," says Torunn. It is always going, to her. | Torunn nods at the path, in case you had not noticed it.
      ack: "Might be," says Torunn. "Hold this end."
      news: "News," says Torunn. "%F. That's it."
      need: "%p. Go and look," says Torunn. "Won't say it twice."
      in.cut: "Axe slipped," says Torunn. "Was looking at a bird. Won't shut."
      in.iron: "Hit a nail. In a tree," says Torunn. "Who puts a nail in a tree. Axe won't go through butter now."
      in.chill: "Went in the stream. Got out," says Torunn. "Still shaking. Stupid."
      in.ill: "Can't swing and cough," says Torunn, and coughs. "Tried."
      in.nerves: "Don't sleep. Split wood instead," says Torunn. "Nothing else round here sleeps now."
      in.hides: "Gap there. See it," says Torunn. "Planed the door too well. Wants a hide on it."
      in.late: "Load's at %k," says Torunn. "Would go. Would miss it on the road, coming the other way."
      well: "Fine. Roof's sound. Stack's full."
      grown: "Two axes now," says Torunn. "Twice the noise. Good."
      hello: "You," says Torunn. "Good. What's wanted?" | "Mind the chips," says Torunn.
      house: "Your patch is holding," says Torunn. "Went up. Jumped on it."
      gift: "Brought us %f," says Torunn. "Ate it. Good."
      near: "%n. %p. %d," says Torunn. "No trouble."
      alone: "Nobody," says Torunn. "Trees."
      night: "Dark. Door barred. Sleep."
      gives: "Plenty of %s," says Torunn. "Rest goes down the road."
      from: "%n sends the %s," says Torunn. "%p. Comes on time."
      hand: "Yours, that %s," says Torunn. "Lasting."
      short: "Short of %s," says Torunn. "Nothing else."
      kin: "One pair of hands," says Torunn. She holds them up. They would do for two.
      kinned: "Turned up. Works. Doesn't chatter," says Torunn. It is a love song.
      you: "Did the roof," says Torunn. "Don't forget a roof."
      shrug: "Don't know. Next." | "Not trees," says Torunn, and shrugs with one shoulder, because the other has the axe on it.
      passing: "%t? Said all of it," says Torunn.
      spring: "Sap's up," says Torunn. "Can't fell. Hate it."
      summer: "Bark comes off in one piece," says Torunn. She shows you. It does. She is proud of that.
      autumn: "Best time," says Torunn. "Dry wood, long shadow, no flies."
      winter: "Frozen wood splits clean," says Torunn. "Listen." It rings.
      thanks: "Done right," says Torunn. "Take this. Don't argue." | "Day's work, that," says Torunn. "Mine. You did it."
      load: "%g. For %b," says Torunn. "Walk with me or don't."
      thanked: "Mm," says Torunn.
      notwanted: "No," says Torunn. "Keep it."
      air: Finish by noon.
      wild: Seen the claw marks. High up.
      land: Hard on boots.
      far: Too far to borrow a wedge.
      fine: Use it.
      game: Leave them some.
      road: Straight. Mostly.
      others: Decent sort. My regards there.
      full: You stack it. Torunn straightens one end. "%g. Done," says Torunn. "Enough."
      more: "%s more," says Torunn. "Then stop."
      winter.on: "It's winter. You cut twice as much and sleep half as long."
      wait.hello: "I've split everything Halla has. Twice. Find me a roof, or I'll start on the tables."
      wait.begun: "Roof's sound, then, at %p. Good. It wants %s. Then I go."
      wait.house: "%p. %d. Wants %s. I'd be there the same day."
      wait.beside: "Next to %p. There's room. Wants %s."
      wait.held: "%p. %d. There's %k sitting on it. Clear them off and I'll take it.%g"
      wait.silver: Or pay them off.
      wait.meat: Or feed it.
      wait.lit: "Smoke at %p. I saw. I go at first light, unless it's blowing."
      wait.winter: "Trees are still trees in winter. The others can wait for the thaw."
      in.roof: "Roof's open," says Torunn. "An armful of poles would close it. Mine are all wet."
      in.hay: "Hay's down. Rain's coming, or it will be," says Torunn. "Take a fork, if you're stopping."
      in.snow: "Out through the window," says Torunn. "Shovel's inside."
      plain: "%f." Torunn sets up another log. | "Obvious," says Torunn. "%f." | "%f," says Torunn. Chop. "Done."
      where: "%n. %p," says Torunn. | "%p," says Torunn, and points with the axe. "%n."
      there: Torunn points the axe at %n. %n moves.
      unbeen: "%w. Never been," says Torunn. "No trees."
      hurt: "You're leaking," says Torunn. "Moss, on it, tight. Then you can tell me who won."
      laden: "Badly stacked, that," says Torunn, of your pack. "Heavy goes at the top."
    `),
  },
  signy: {
    as: 'A hunter who hears everything and speaks just above a whisper. Tells you what she has noticed about you.',
    never: /!|\bloud/i,
    says: lines(`
      here: "%f," says Signy. "You walked past it twice before you asked." | Signy tilts her head at it. "%f."
      mine: "%f," says Signy. "I can tell in the dark if somebody's moved it." | "Mind where you put your feet," says Signy. "%f."
      good: Signy lets out a breath you had not known she was holding. "Good," she says, hardly aloud. | "I thought something had eased," says Signy. "%r. That's what it was."
      wonder: "Say that again, and quieter," says Signy. "I want to hear if you believe it." | "%r?" says Signy. "And it let you get upwind?"
      sad: Signy turns her head away, as if something had moved. Nothing has.
      fear: "I know," says Signy. "It stops when I stop."
      use: "That'll do instead of a morning's looking," says Signy.
      meh: "I don't hear anything in that," says Signy.
      told: "You breathed in the same place, the last time you told it," says Signy. | "%f," says Signy. "I listened, you know. I do listen."
      knew: "I heard them talking about it on the far side of the hill," says Signy.
      heard: "Two men went under my tree, saying %f," says Signy. "They never looked up. Is it so?"
      right: "They said that %b," says Signy. "One of them was laughing. I should have marked that."
      mull: "I sit out, and it's quiet, and then there it is," says Signy. "That %f."
      still: "Nothing's stirred," says Signy. | "Shh," says Signy. You listen. "No. Nothing."
      carry: "You'll pass %n," says Signy. "Say I walked by, and the dog didn't wake. They ought to know that about their dog."
      word: walked by you, and your dog did not wake
      got: "%n sent a word after me?" says Signy. "I didn't hear it coming."
      back: "I thought you had," says Signy. "You came back walking lighter. How was %n?"
      sorry: "You are," says Signy. "I can hear it." She seems to have no more to say about it than that.
      bye: "Your left boot squeaks," says Signy. That is a kindness, from her, and it is goodbye. | You look round to say goodbye to Signy, and she has already gone back to being part of the wall.
      ack: "Mm," says Signy. She has heard what you said, and what you did not.
      news: "Come here where it's still," says Signy. "%F."
      need: "It's gone quiet at %p," says Signy. "There's a way people go quiet. You stopped breathing just then. That's the one."
      in.roof: "Listen," says Signy. "That's the wind going in at the roof. Now listen for it coming out. No."
      in.snow: "There's a door behind that," says Signy. "I can hear it creak. It's the snow leaning on it."
      in.wolves: "There are five of them," says Signy. "They come from %k when the lamp's out. One drags a foot. I could draw you the house by where they stop."
      in.cut: "It opens when I draw the bow," says Signy. "You were looking at the cloth. You needn't look away."
      in.shy: "They know my step," says Signy. "I can hear them hearing it. There's been nothing for the pot but prints."
      in.stack: "You can hear how low it is," says Signy, and knocks above the top of the woodstack. "That's the wall."
      in.chill: "That noise is my teeth," says Signy. "I went through some ice. I'd heard it crack, too. I was listening to a hare."
      in.ill: Signy coughs into both hands, to keep it small. "There goes every deer from here to the river," says Signy.
      in.nerves: "I can hear a mouse change its mind," says Signy. "All night. I used to be able to stop listening."
      in.hides: "The door whistles," says Signy. "Two notes. A skin over the gap would take off the top one, and I could bear the other."
      in.late: "I keep hearing our load come," says Signy. "It's still at %k. You walk a little like it, that's all."
      well: "Nothing's wrong," says Signy. "I've been listening for it."
      grown: "There's another breath in the house at night," says Signy. "I knew whose it was by the third day."
      hello: "I heard you at the stream," says Signy, not turning round. | "You've been sleeping on your right side," says Signy. "You're walking crooked."
      house: "It used to whistle, that roof," says Signy. "You stopped it. I sleep now. I don't, generally."
      gift: "You left %f here," says Signy. "You put it down so carefully that I nearly missed you."
      near: "That's %n, %d," says Signy, "at %p. I can hear when the door goes."
      alone: "There's nobody in earshot," says Signy. "And I hear a good way."
      night: "It's when I can hear myself," says Signy. "Nothing's come near. It would have had to be very good."
      gives: "We'll not use all this %s," says Signy. "I send it down the road before the mice can discuss it."
      from: "The %s is from %n, at %p," says Signy. "I know that step. There's a load on it, and it's humming."
      hand: "That's the %s you carried up," says Signy. "You stopped twice on the hill."
      short: "We're low on %s," says Signy. "You can hear it, if you knock on the bin."
      kin: "It's only me," says Signy. "I say good night sometimes, to see what it sounds like."
      kinned: "I heard them an hour before they got here," says Signy. "I'd time to put the pot on."
      you: "You walk as if you didn't want to be any trouble," says Signy. "I noticed that first."
      shrug: "I don't know," says Signy. "I'd know if I did." | "That's not a thing that makes a sound," says Signy.
      passing: "%t," says Signy. "I breathed it out. It wasn't meant to be picked up."
      spring: "The ground's talking," says Signy. "Under the grass. Put your ear down." You do. It is.
      summer: "There's too much of it," says Signy. "Bees. I go out at dusk."
      autumn: "The stags have started," says Signy. "All night. They've nothing to say, and they say it."
      winter: "Now you can hear," says Signy. She means the snow. It has stopped everything else.
      thanks: "I heard you working, and stayed where I was," says Signy. "You sing. You don't know that you do." | Signy lays her palm flat on it, and waits, and nods. "Quiet," she says. "Good."
      load: "%g, for %b," says Signy. "Walk on the other side. You're frightening the birds, and the birds are how I know."
      thanked: Signy ducks her head. Her ears have gone pink.
      notwanted: "No," says Signy. "It rattles."
      air: You can hear it turning.
      wild: They know I'm here. I know they are.
      land: It rings, in the hard places.
      far: That's past where I can hear.
      fine: Even the ice has gone quiet.
      game: Stand still, and they come to you.
      road: I know every stone that clicks on it.
      others: I'd know that cough anywhere.
      full: You put it with the rest, and Signy listens to the last of it settle. "No more %g," says Signy. "That sounds full."
      more: "There's still a hollow note," says Signy. "%s more."
      plain: "%f," says Signy, low enough that you lean in. "You knew that. You wanted to hear if I did." | "Listen," says Signy. "%f. It's all there, if you stand still for it." | "%f," says Signy. "You keep your weight on the left foot when you ask things. Did you know?"
      where: "%n is %p," says Signy. "I heard the door." | "Gone by a while since," says Signy. "%n. You'll come up on them %p."
      there: "Behind you," says Signy, hardly moving her mouth. "%n. Since you began talking."
      unbeen: "%w," says Signy. "I've heard it, when the wind's right. I've not gone to see what it was."
      hurt: "You're favouring the left," says Signy, very low. "Since the gate. You'd rather I hadn't seen."
    `),
  },
  egil: {
    as: 'A hunter who will bet on anything. Quick, sly and generally out of pocket.',
    never: /\bcertain(?:ly)?\b/i,
    says: lines(`
      here: "%f," says Egil, "and I'll give you odds on it being there tomorrow." | Egil squints at it. "%f. Double or nothing?"
      mine: "%f," says Egil. "I nearly lost it at dice. Twice." | "That's still mine, as of this morning," says Egil. "%f."
      good: "Ha! That's a hare I've won off somebody," says Egil. "I'll have to go round and remind them." | "%r? I'd evens on that," says Egil. "I should've gone higher."
      wonder: "Two foxes says you're lying," says Egil. You are not. "Two foxes," says Egil sadly. | "%r? What odds would you have given me?"
      sad: "I'd have bet against it," says Egil. "I'd have bet the bow."
      fear: "How many arrows have I got?" says Egil. "No, don't tell me. I'll have a guess."
      use: "I can make something out of that," says Egil. You can see him choosing whom to make it from.
      meh: "No money in it," says Egil.
      told: "You've played that one," says Egil. | "%f. I've lost a pair of gloves on it since."
      knew: "I'd a man give me three to one on that, on Sunday," says Egil.
      heard: "I've a hare says that %f," says Egil. "There's a fellow says not. Which of us is eating?"
      right: "Not that %b?" says Egil. "Hah! I said double or quits. I said."
      mull: "That %f," says Egil. "I've laid it out all ways, with stones. I'd still have lost."
      still: "Bet you I've nothing new to say," says Egil. "There. Pay up." | "Same hand as before," says Egil.
      carry: "Tell %n it's double or nothing," says Egil. "It'll come back to them."
      word: says that it is double or nothing
      got: "%n wants the hare, doesn't %n?" says Egil. "I knew it. I ate the hare."
      back: "And %n's still in?" says Egil. "Good. Oh, good. What was it we bet on?"
      sorry: "Call it quits," says Egil.
      bye: "A fox says it rains on you," says Egil. "No? You're learning." | "Watch your step by the big stone," says Egil. "I've money on you."
      ack: "I wouldn't take that bet," says Egil. "But I'd hold the stakes."
      news: "I lost a good knife to hear this," says Egil. "%F."
      need: "I'll lay you a goose that %n says nothing's wrong," says Egil. "Go to %p and ask. I'll want to hear how long it took."
      in.roof: "I bet that roof would see out the wind," says Egil. "I was winning until about midnight."
      in.snow: "Four to one that door's not open by noon," says Egil. "Come on. Get a board, and spoil it for me."
      in.wolves: "There's a grey one from %k gets a bit nearer the door every night," says Egil. "I had money on him stopping at the gate."
      in.cut: "I said I could catch the knife," says Egil, and shows you the arm. "It won't close, and now I owe a goose as well."
      in.shy: "I've bet my supper on a deer four times," says Egil. "I've been to bed four times without it. They've got wise to me."
      in.stack: "That stack says it'll be a short winter," says Egil. "I'd not take it at my own odds."
      in.chill: "Somebody said I'd never get across that ice," says Egil. It is hard to follow, for the shaking. "I was two steps off being rich."
      in.ill: "Ten to one I can say this without c..." says Egil, and loses.
      in.nerves: "I toss a coin for which side to lie on," says Egil. "It's been both sides, and the floor. I'd pay good money to be bored."
      in.hides: "Hold a candle there," says Egil, by the door. "I'll give you three breaths before it's out. Go on. Nobody ever takes it."
      in.late: "I've a load coming from %k," says Egil. "I'd a load coming. I gave it until noon, and that's a pair of mittens I'll not see again."
      well: "I'm ahead," says Egil. "Touch wood. There, there's plenty of it."
      grown: "I said there'd never be two of us here," says Egil. "Cost me a bearskin. Look at me. I'm not even sore about it."
      hello: "I said you'd come today!" says Egil. "I said so to that tree." | "Heads or tails?" says Egil. You say heads. He looks. "Go on, then. Come in."
      house: "I gave that roof until the first wind," says Egil. "That's an arrow I owe the wall."
      gift: "I'd told myself that nobody was coming," says Egil, "and there you were with %f. I love being wrong. I get so much of it."
      near: "%n's %d, at %p," says Egil. "Plays a mean game of stones, and cheats."
      alone: "There's nobody to play with," says Egil. "I've started letting my left hand win."
      night: "It's quiet," says Egil. "I bet on which log goes first. I'm down to my boots, and I owe them to myself."
      gives: "I've got too much %s," says Egil, "and that's not something I say twice. It goes down the road."
      from: "%n sends the %s, from %p," says Egil. "Won it off me first, I shouldn't wonder."
      hand: "We're on the %s that you brought," says Egil. "It's the only thing in here that I haven't staked."
      short: "I'm out of %s," says Egil. "It was a sure thing. It was the surest thing I ever saw."
      kin: "Just me," says Egil. "Who'd chance it?"
      kinned: "They came in, sat down, and took my gloves off me in three throws," says Egil. "I said, you'd better stay."
      you: "I put a hare on you, back when nobody would," says Egil. "It's the only one that ever came in."
      shrug: "I'd be guessing," says Egil. "Which I'm happy to do, for a hare." | "Could go either way," says Egil.
      passing: "%t?" says Egil. "I was bluffing."
      spring: "First cuckoo gets me a cheese," says Egil. "I've been out since four. I've done the voice, and he's not falling for it."
      summer: "Nobody'll bet against sun," says Egil. "It's no sort of season for a sportsman."
      autumn: "Everything's running," says Egil, "and I've a wager on all of it."
      winter: "I had the ninth for first snow," says Egil. "It came on the eighth. At a quarter to midnight. I sat and watched it come."
      thanks: "I'd have lost money on that," says Egil. "I'd never have picked you for a craftsman." | "I can't pay you," says Egil. "But I'll owe you, and I'm very good at that."
      load: "%g for %b," says Egil. "There's a man says that I'll drop it. You didn't see me drop it."
      thanked: "Oh, I'd lost that one anyway," says Egil.
      notwanted: "No, no," says Egil. "You'd only win it back."
      air: I'd put a fox on it.
      wild: I wouldn't back you. Or me.
      land: You could break a leg on it. I'd give you fives.
      far: I've nobody nearer to owe.
      fine: Somebody owes me for that.
      game: I'd give you a day's start on them.
      road: I'll race you along it.
      others: I'm two boots up on that one.
      full: You stack it. "%g, and to spare!" says Egil. "I'd bet on us now. I'd bet the house on the house."
      more: "%s more," says Egil. "Go on. I've a hat says you will."
      plain: "Two to one you knew that," says Egil. "%f." | "%f," says Egil. "I lost a knife finding that out." | "I'd have put money on you asking," says Egil. "%f. I did, in fact. Nobody took it."
      where: "Evens says %n's %p," says Egil. "I'd not go higher." | "%n? %p," says Egil. "If I'm wrong I owe you a hare. I owe everybody a hare."
      there: "I'll bet you can't find %n," says Egil. %n is standing next to you. "Best of three?"
      unbeen: "%w," says Egil. "I had a bet I'd go. I paid up. It was cheaper."
      hurt: "I'd have had silver on you," says Egil. "I did have silver on you. Who won?"
    `),
  },
  yrsa: {
    as: 'A carter. Weighs things, prices roads by the hour, and complains of loads the way others do of children.',
    never: /!|\bdelicate\b/i,
    says: lines(`
      here: "%f," says Yrsa. "Two of us could lift it." | Yrsa looks it over for handles. "%f."
      mine: "%f," says Yrsa. "I've no plans to haul it anywhere." | "It's mine, and it doesn't have to be pulled," says Yrsa. "%f."
      good: "That'll take a stone off somebody," says Yrsa. She hitches the strap up, and you would say it was off her. | "%r," says Yrsa. "I'll put that on top, where it won't get crushed."
      wonder: "What does it weigh?" says Yrsa. "Never mind what it looks like." | "%r?" says Yrsa. "I've been up and down this road for thirty years, and I had to be looking at my feet."
      sad: "That's one for a slow road," says Yrsa. She does not say any more until she has moved her straps.
      fear: "Which mile?" says Yrsa. "Then I'll be past it by noon, or I'll not go."
      use: "Good. That saves me an hour, and an axle."
      meh: "Not on my way," says Yrsa.
      told: "I've delivered that," says Yrsa. | "%f. I dropped it at every door from here to the ford."
      knew: "I brought that up here," says Yrsa. "Whoever told you had it from me."
      heard: "I picked this up at the last stop," says Yrsa. "That %f. Is it good? I don't carry bad goods."
      right: "I was sold it as %b," says Yrsa. "I thought it rode high."
      mull: "It's been on the cart with me since you said," says Yrsa. "That %f. No trouble. Hardly weighs."
      still: "I'm not unloaded yet," says Yrsa. | "Nothing since. Road's empty."
      carry: "Passing %n? Say I've the pot, and it's only the one crack," says Yrsa.
      word: has the pot, and it is only the one crack
      got: "Somebody carried something to ME," says Yrsa. "Give me a minute. I don't know where I sign."
      back: "%n got it, and it wasn't broken?" says Yrsa. "I'd have you on the cart like a shot."
      sorry: "Things fall off," says Yrsa. "You go back for them."
      bye: "Keep left at the bad bit," says Yrsa. "Your other left." | "You're going out empty?" says Yrsa. It distresses her.
      ack: "I'll take it as far as I'm going," says Yrsa.
      news: "This was at the top of the load," says Yrsa. "%F."
      need: "I don't carry gossip," says Yrsa. "It weighs nothing, and nobody pays. But I'd go round by %p, if I'd your legs."
      in.roof: "About two hundredweight of thatch, that was," says Yrsa. "It left in one load, and never paid at the gate."
      in.snow: "That's a six-horse load, up against that door," says Yrsa. "Nobody ordered it."
      in.breath: "It's all uphill," says Yrsa, and leans on the fence. "The yard's flat. I've measured it. It's all uphill."
      in.dark: "Loaded, roped, and going nowhere," says Yrsa. "Two hours out and two back, and no lamp. I don't take a load where I can't see the edge."
      in.stack: "You'd get that whole stack in a barrow," says Yrsa, "and have room to sit down."
      in.chill: "The ford was a hand deeper than I'd been told," says Yrsa, shaking. "I went through it at walking pace. I've not got it all unloaded yet."
      in.ill: "That's a heavy one," says Yrsa, after the cough. "I've been carrying it up and down all night, and nobody'll sign for it."
      in.nerves: "I hear wheels," says Yrsa. "All night. I get up and look, and the cart's where I left it, and so's the road."
      in.hides: "That draught would turn a mill," says Yrsa, by the door. "One good skin would stop it. I've carried hundreds. You'd think I'd have kept one."
      in.late: "A load of mine, stuck at %k," says Yrsa. "Mine. Do you know what they'll say, all down the road?"
      well: "Nothing's rubbing," says Yrsa. In a carter there is no higher praise.
      grown: "There's another back under it," says Yrsa. "I stood up straight on Thursday. First time since I was a girl. I'm TALL."
      hello: "Whoa," says Yrsa, to herself, and stops. "It's you." | "Lift that end," says Yrsa. "Now. How are you?"
      house: "I put my shoulder to the door-post," says Yrsa, "to see. You built that to be leaned on."
      gift: "You hauled %f all that way uphill," says Yrsa. "I know what that is, on a strap."
      near: "%n, at %p," says Yrsa. "%d. Good surface, one gate."
      alone: "Nobody to deliver to," says Yrsa. "I went out and brought myself back."
      night: "Boots off, door shut," says Yrsa. "I dream about hills."
      gives: "There's %s going down the road from here every week," says Yrsa. "It's what a road's for."
      from: "%n's %s," says Yrsa. "Out of %p. It's tied on badly, but it's tied on kindly."
      hand: "You carried that %s up," says Yrsa. "I'd have charged you for it."
      short: "The %s is what's holding us up," says Yrsa. "I can fetch anything but what there isn't."
      kin: "One in the shafts," says Yrsa. "You want one behind as well, for the hills."
      kinned: "They'd walked it, with a baby's weight each on their back," says Yrsa. "I didn't ask. I took the bags."
      you: "You go about with no cart," says Yrsa. "I think about that a good deal."
      shrug: "Not on this route," says Yrsa. | "I'd have to ask at the next place," says Yrsa.
      passing: "%t," says Yrsa. "It was loose. It fell off."
      spring: "Mud to the hubs," says Yrsa. "I've called this road things I'd not call my sister."
      summer: "You could roll a cheese to the ford," says Yrsa. "I have. I'm not proud."
      autumn: "Everybody wants everything moved by Friday," says Yrsa. "Every Friday."
      winter: "Runners on," says Yrsa. "It's the one time of year that the road helps."
      thanks: "That's a load off," says Yrsa. She rolls her shoulders, to see. "It is, too." | "Square," says Yrsa, trying the corners. "I'd let you pack for me."
      load: "%g, booked through to %b," says Yrsa. "Four hours, if nobody stops me to ask what it is."
      thanked: "Carriage free," says Yrsa.
      notwanted: "I carry things," says Yrsa. "I don't keep them."
      air: It'll be worse at the top.
      wild: I lost a wheel to them once.
      land: It takes a load, if you know which side.
      far: It's a day there and a day back, and nothing to bring.
      fine: You could move a house in this.
      game: Not a load among them.
      road: It takes a cart, bar the corner.
      others: Pays on the nail. Take my regards along, they weigh nothing.
      full: You unload it with the rest, and Yrsa walks round it. "That's a full load of %g," says Yrsa. "You can untie."
      more: "We're riding light yet," says Yrsa. "%s more."
      in.wolves: "Wolves. From %k," says Yrsa. "Either somebody goes up there, or there's a fire kept here all night. I've not the wood for it."
      plain: "%f," says Yrsa. "That's a light one. You can carry it yourself." | "%f. I've hauled that about for years," says Yrsa, "and never got a penny for it." | "Any carter would tell you," says Yrsa. "%f. Then he'd tell you about his back."
      where: "%n is %p," says Yrsa. "Add an hour if you're loaded." | "I'd try %p for %n," says Yrsa. "It's no distance, with an empty cart."
      there: "%n's there," says Yrsa. "Delivered. Sign for it."
      unbeen: "%w," says Yrsa. "No road to it that'd take a wheel, so it's nothing to me."
      hurt: "You're down by a pint," says Yrsa. "Two, if that's all yours. I'd not send you up a hill in that condition, and I've sent worse."
    `),
  },
  dagny: {
    as: 'Burns charcoal. Small, black and ironical. Is told things, and thanks you for them, and does not mean it, and does.',
    never: /!|\bhooray\b/i,
    says: lines(`
      here: "Oh, that," says Dagny. "%f. You can see why I came." | Dagny looks at it, unmoved. "%f."
      mine: "%f," says Dagny. "I've got soot on it, to make it feel at home." | "Behold my riches," says Dagny. "%f."
      good: "How awful," says Dagny. "I had only just got my face to stay like this." | "%r," says Dagny. "I shall have to wash."
      wonder: "I live in a hole and burn things slowly," says Dagny, "and I still found that hard to believe." | "%r. Naturally," says Dagny. "And I suppose it could sing."
      sad: "Yes," says Dagny. She rakes at nothing. "I had been wondering when you'd come to that."
      fear: "I shall just be here, then," says Dagny. "In the dark, next to a large smoking heap. Nobody will ever find me."
      use: "How kind. And I'd been hoping to learn that the hard way," says Dagny.
      meh: "I'll treasure it," says Dagny.
      told: "I remember," says Dagny. "I was there. You did the hands, as well." | "%f. It's kept its heat. I'll say that for it."
      knew: "I had heard," says Dagny. "The smoke tells me. No, it doesn't. It was Yrsa."
      heard: "I am informed that %f," says Dagny. "I thought at once of you. I hope you don't mind."
      right: "I'd been told that %b," says Dagny. "I was so looking forward to it."
      mull: "I've been raking it over," says Dagny. "That %f. There's still a bit of red in it."
      still: "It's been a full minute," says Dagny. "I've aged." | "No," says Dagny. "But do keep looking at me like that. It might come."
      carry: "Do give %n my regards," says Dagny. "Say that I'm still black. It'll be such a comfort."
      word: sends her regards, and is still black
      got: "%n went to all that trouble?" says Dagny. "For me? Now I'll have to be nice about %n. You've ruined my evening."
      back: "You did? And %n lived?" says Dagny. She is so pleased that she rubs her nose, and that is one more bit that is black.
      sorry: "I forgive you," says Dagny. "It gives me something to hold over you."
      bye: "Must you?" says Dagny. "I'd only just stopped wishing you'd go." | "Go carefully," says Dagny. "I'd hate to have to hear about it from Yrsa."
      ack: "Well, that's given me something to be right about later," says Dagny.
      news: "You'll want to sit down," says Dagny. "Not there. %F."
      need: "%n tells me it's all going splendidly at %p," says Dagny. "I've said that myself. I was on fire at the time."
      in.snow: "I'm always being told to get out more," says Dagny, and looks at the drift against the door.
      in.breath: "They say the air up here is very good," says Dagny, with one hand on the fence. "I get it a spoonful at a time."
      in.stack: "I burn wood for other people all day," says Dagny. "Do admire what's left over."
      in.chill: "I stepped on some ice, and was let in at once," says Dagny, shaking. "I can't recommend it."
      in.nerves: "I've had such long nights," says Dagny. "I've got to know the ceiling. We've nothing left to say to each other."
      in.hides: "The wind has its own way in, just there," says Dagny, "so that we needn't get up for it."
      in.late: "Our load is visiting, at %k," says Dagny. "I expect it will write."
      well: "I've no complaints," says Dagny, "and I've looked for some."
      grown: "There's company," says Dagny. "It leaves its boots in the middle of the floor. I find I'd miss the boots."
      hello: "Oh, good," says Dagny. "A clean person. Touch something." | "Come and stand in my smoke," says Dagny. "I've been keeping it for you."
      house: "The patch in the roof is yours," says Dagny. "It's the only straight thing in the house, me included."
      gift: "You brought %f," says Dagny. "I've been polite about you ever since. It's been a strain."
      near: "There's %n, at %p," says Dagny. "%d. We get on beautifully. We've hardly ever met."
      alone: "I came for the quiet," says Dagny, "and I've had some now."
      night: "It gets dark," says Dagny, "and I match it."
      gives: "We've a vulgar amount of %s," says Dagny. "So it goes down the road, to be somebody else's problem."
      from: "%n sends the %s, from %p," says Dagny. "It arrives cheerful. I soon see to that."
      hand: "That %s came up here on your back," says Dagny. "I thought that it was kind, and I thought that it was heavy."
      short: "I can't complain, except about %s," says Dagny. "So I'll complain about %s."
      kin: "There's me," says Dagny. "I'm told I'm plenty."
      kinned: "They walked in, looked at me, and asked if there was any soap," says Dagny. "I knew then that it would last."
      you: "You're the one with the ring," says Dagny. "I'd expected somebody taller."
      shrug: "No idea," says Dagny. "I could make something up." | "You'd have to ask somebody who minds," says Dagny.
      passing: "%t?" says Dagny. "It was only something to say. You'll notice I'd run out."
      spring: "It's all gone green," says Dagny. "I stand out so."
      summer: "I spend it next to a fire," says Dagny. "People ask me why. I tell them it's for the company."
      autumn: "Everything's dying in beautiful colours," says Dagny. "I do it in the one."
      winter: "I'm the warmest woman in the country," says Dagny, "and I still intend to grumble."
      thanks: "I had got used to it," says Dagny. "I shall have to get used to this." | "I suppose I shall have to say something pleasant," says Dagny. She thinks. "You're not as heavy on your feet as you were."
      load: "%g, for %b," says Dagny. "It was lighter when I set out. So was I."
      thanked: "Don't," says Dagny. "I'll only have to do it again."
      notwanted: "For me?" says Dagny. "You shouldn't have. No, really."
      air: Do dress for it. I'd laugh.
      wild: We've not been introduced.
      land: I've lain face down on most of it.
      far: I can recommend it, as a distance.
      fine: I've half a mind to squint at it.
      game: They think that I'm a tree stump.
      road: I keep my footprints to one side.
      others: Clean, but one can't have everything. My regards, all the same.
      full: You put it with the rest. "And now I've %g, and nothing to be brave about," says Dagny. "Thank you. I think."
      more: "I don't wish to seem grasping," says Dagny. "%s more."
      winter.on: "It's been long. I've known long ones. They stop."
      wait.hello: "I'm not cold. I'm saving it. There's a house I could be cold in for nothing, if somebody saw to the roof."
      wait.begun: "So %p has a roof now. That's most of a house. It wants %s, and then I've no excuse."
      wait.house: "%p. It's %d, and I'm told it has a door. It wants %s."
      wait.beside: "There's a bit of ground beside %p. I'd be no trouble. It wants %s."
      wait.held: "%p, %d of here. There's %k there at present. I don't think we'd get on.%g"
      wait.silver: They might be bought. I've nothing to do it with.
      wait.meat: It might be fed.
      wait.lit: "There's smoke at %p, and I didn't make it. So I'm going to go and live there, the first fit day."
      wait.winter: "Sensible people are waiting for the thaw. I've been on this floor with the sensible people, and they snore."
      in.roof: "We have a window in the roof now," says Dagny. "I never asked for one."
      in.wolves: "We have had callers," says Dagny. "From %k. They didn't knock."
      in.ill: "I am told it is only a cough," says Dagny, when it is over. "I was told by somebody who hadn't got it."
      plain: "And you came all this way to ask," says Dagny. "%f. I'm honoured." | "%f," says Dagny. She wipes her face, which makes it worse. "I hope it changes your life." | "I'll tell you, since it's such a secret," says Dagny. "%f."
      where: "%n is %p," says Dagny, "being clean, I expect." | "I have people reporting to me hourly," says Dagny. "%n is %p. It was my turn to look."
      there: "%n is there," says Dagny. "The one with a face you can see."
      unbeen: "%w," says Dagny. "I'm told it's a treat. I'm saving it."
      hurt: "I shall not say anything," says Dagny. "I shall only mention that there is a chair."
      laden: "I once saw a wardrobe carried up those stairs by one man," says Dagny. "He had very much your expression."
    `),
  },
  leif: {
    as: 'A thin fisherman, mending line with his teeth, who expects to be drowned. Glum, and quite content with that.',
    never: /!|\bhope(?:ful)?\b/i,
    says: lines(`
      here: "%f," says Leif. "For now." | Leif looks at it sadly. "%f."
      mine: "%f," says Leif. "I don't suppose they'll bury it with me." | "I've got used to that," says Leif. "It's a mistake. %f."
      good: "It won't last," says Leif. He bites through the line. "But I'll have had it." | "%r," says Leif. "Well. That's somebody's luck used up."
      wonder: "I expect it'll sink," says Leif. "Things do." | "%r?" says Leif. The line has fallen out of his mouth.
      sad: "Aye," says Leif. "I'd been expecting it. It's no better for that."
      fear: "There you are, then," says Leif, almost with relief.
      use: "That'll see me to Thursday," says Leif. "I hadn't planned on Friday."
      meh: "I dare say that it'll come to nothing," says Leif. "Most things have the sense to."
      told: "You did say," says Leif, "and it's not gone wrong yet. I've been watching it." | "%f. It's got a slow leak in it somewhere. I'll find it."
      knew: "It got here," says Leif. "Bad weather and good news. You can't keep either out."
      heard: "They tell me %f," says Leif. "I said, wait till you hear the rest. Is there any more?"
      right: "I'd thought that %b," says Leif. "I'd made arrangements."
      mull: "I had that %f, going round in my head," says Leif. "I nearly whistled. You mustn't whistle, on the ice."
      still: "Not drowned," says Leif. "That's all I've got to report." | "I'd have told you, if it had got worse."
      carry: "If you're by %n's," says Leif, "say I've not gone through the ice. They've a bet on."
      word: has not gone through the ice
      got: "From %n?" says Leif. "What's wrong?" Nothing is wrong. He does not know where to look.
      back: "%n was all right?" says Leif. "Oh, well. Next time."
      sorry: "You couldn't have known," says Leif. "Nobody ever can."
      bye: "I'll not say goodbye," says Leif. "It'd be just the time you didn't come back." | "Well, I knew you," says Leif, and shakes your hand for a good while.
      ack: "It could be worse," says Leif. He thinks about how. It seems to cheer him up.
      news: "I don't like to be the one to tell you," says Leif. "It's not bad. I just don't like to be the one. %F."
      need: "It'll be %n next," says Leif. "I won't say for what. I'd look in at %p while there's something to look in on."
      in.roof: "There's the sky," says Leif, looking up at the hole. "I knew it was up there. I'd have taken it on trust."
      in.snow: "It came up as far as the latch, and stopped," says Leif. "It'll be back for the rest."
      in.wolves: "They come from %k, and sit there, and wait," says Leif. "I sit in here and wait. One of us is better at it."
      in.dark: "I've things to carry over, and it'd be night on the way back," says Leif. "That's when it'd happen. And I'd not even see what it was."
      in.stack: "It'll last longer than I do," says Leif, of the woodstack. "I don't say it to praise the woodstack."
      in.chill: "It was always going to be water," says Leif, through his teeth. "It didn't take, this time. I've just not got dry from it."
      in.ill: Leif coughs for some time, and nods, like a man whose bill has come. "There it is," says Leif.
      in.nerves: "If I drop off, I drown," says Leif. "Every time. So I don't drop off."
      in.hides: "There's a draught comes in there with my name on it," says Leif, at the edge of the door. "A hide might turn it. It'd try the window."
      in.late: "That load got as far as %k," says Leif. "I told them it wouldn't come. It's a comfort to be right. You can't live on it."
      well: "There's nothing wrong," says Leif. "I don't trust it."
      grown: "There's others here, now," says Leif. "They laugh in the mornings. I've not told them."
      hello: "You're alive," says Leif. "I'd got something ready to say, too." | "Sit down," says Leif. "Not on that. It'll give."
      house: "It hasn't come in on me yet, that roof," says Leif. "I look at it every night, and it looks at me."
      gift: "You came by with %f," says Leif, "the very evening I'd given up. I'd to go to all the bother of taking it back."
      near: "%n's at %p," says Leif. "%d. We've agreed that whoever's left will see to the other."
      alone: "There's nobody," says Leif. "They'd only have been upset."
      night: "The ice talks," says Leif. "It says my name. I say, not yet."
      gives: "There's too much %s," says Leif. "I send it off before it spoils. It would, you know."
      from: "%n sends %s, from %p," says Leif. "I expect it'll stop."
      hand: "I'm still on the %s you brought," says Leif. "I'd thought it would see me out."
      short: "It'll be the want of %s that does for us," says Leif, quite calmly.
      kin: "There's only me," says Leif. "It's tidier."
      kinned: "They would come," says Leif. "I showed them the ice, and I showed them the hole, and they said, where shall we put the bed?"
      you: "You keep turning up," says Leif. "It's against all reason."
      shrug: "I'd fear the worst," says Leif, "but I don't know what it is." | "Nobody's told me," says Leif. "They'll have had their reasons."
      passing: "%t," says Leif. "I shouldn't have brought it up. It'll have heard."
      spring: "The ice is going," says Leif. "This is when it gets people."
      summer: "It's very pleasant," says Leif. "That's when it gets people."
      autumn: "Fog on the water," says Leif. "I'll not say what that does."
      winter: "It's holding," says Leif, and stamps on it, and waits. "This time."
      thanks: "You shouldn't have," says Leif. "I'd got it all worked out for without." | "Well, that's put it off," says Leif. He means the end. He gives you a fish.
      load: "%g, for %b," says Leif, "if I get there."
      thanked: "Say it while you can," says Leif.
      notwanted: "I'd only be found with it on me," says Leif.
      air: It'll be the death of somebody.
      wild: I don't run. It only makes it longer.
      land: It gives way, in the end.
      far: They'd not hear, if I shouted.
      fine: It's only getting its breath back.
      game: They've not heard, poor things.
      road: It goes both ways. People forget that.
      others: Looked well, when I saw them. That's often how it goes.
      full: You stack it. "So it won't be for want of %g," says Leif. "I'll have to think of something else."
      more: "%s more would do it," says Leif, "if we're spared."
      in.hay: "That is next winter, lying there in heaps," says Leif. "It only wants rain on it, and then it's nothing."
      plain: "%f," says Leif, round the line. "It'll be on the stone, I expect. 'He knew that, and it did him no good.'" | "%f," says Leif. "And it'll get worse." | Leif bites off an end. "%f. Not that it'll matter to me by spring."
      where: "%n was %p," says Leif, "while the ice held." | "%p," says Leif. "Or under it. I'd look for %n on top first."
      there: "That's %n there," says Leif. "Still with us. So far."
      unbeen: "%w," says Leif. "I'd only fall in something. So I've stopped away."
      hurt: "That'll go bad," says Leif, looking at it. "They do. Mine did. It got better, but I'd not count on it."
    `),
  },
  gudrun: {
    as: 'A stonecutter. Looks at a thing, taps it, and pronounces. Sound or not sound.',
    never: /!|\bnice\b/i,
    says: lines(`
      here: Gudrun shuts one eye at it. "%f." | "%f," says Gudrun. "It's a hair off level."
      mine: "%f," says Gudrun. "It'll do. I don't say that of much." | "I'd put my mark on that," says Gudrun. "%f."
      good: "Sound," says Gudrun. | "%r. That'll take a lintel," says Gudrun.
      wonder: "I'd want to put a square on it," says Gudrun. | "%r," says Gudrun, and shuts one eye at you, to see if you are plumb.
      sad: "That's a flaw that goes all the way through," says Gudrun. She lays the mallet down.
      fear: "How thick is it?" says Gudrun. "Anything breaks. It's only knowing where."
      use: "That's worth cutting in," says Gudrun.
      meh: "Gravel," says Gudrun.
      told: "It was true the first time you laid it," says Gudrun. | "%f. That's bedded. You needn't keep tapping it."
      knew: "That's an old course," says Gudrun. "I've built on it since."
      heard: "They've handed me this," says Gudrun. "That %f. It looks well. Has it been tried?"
      right: "That %b was rendering," says Gudrun. "I said there'd be something plainer under it."
      mull: "I went round it for cracks," says Gudrun. "That %f. There aren't any."
      still: "It doesn't move because you've looked at it twice," says Gudrun. | "Set," says Gudrun.
      carry: "If you get to %n," says Gudrun, "say the corner's still true."
      word: says that the corner is still true
      got: "%n took the trouble," says Gudrun. She knocks on it, as it were. "Solid, %n."
      back: "%n has it? Then it's keyed in at both ends," says Gudrun.
      sorry: "It'll dress out," says Gudrun.
      bye: "Stay upright," says Gudrun. | Gudrun raps on the wall by you, twice, with a knuckle. It is for luck, or to see if there is anything behind it.
      ack: "It'll want testing," says Gudrun.
      news: "This has come down from the top course," says Gudrun. "%F."
      need: "I gave %p a knock, going by," says Gudrun. "It didn't ring right. I'd want it looked at."
      in.roof: "The walls are sound," says Gudrun, and taps one, and looks up. "That isn't."
      in.cut: "I've a crack in me," says Gudrun, and shows you the arm. "It ought to have closed by now. It's weeping at the joint."
      in.iron: Gudrun holds up the axe and flicks it, and it makes no note at all. "Dead," says Gudrun. "It wants new iron let in."
      in.dark: "That road's sound by day," says Gudrun, beside a load made up to go. "I'd not put my weight on it after dark without a light."
      in.stack: Gudrun gives the woodstack a knock, and looks through it. "More gap than wood," says Gudrun.
      in.chill: "I'm not steady," says Gudrun, and holds out both hands to show you them shaking. "I got wet to the footings."
      in.ill: "There's something loose in here," says Gudrun, and coughs, and listens. "It didn't use to rattle."
      in.nerves: "I go round in the night and knock on things," says Gudrun. "All of it's sound. I'm not."
      in.hides: "The frame's moved," says Gudrun, of the door. "You can't point up a draught. I'd hang a hide on it, and call that a repair."
      in.late: "There's a load promised us from %k," says Gudrun. "A promise is a good stone. It wants setting."
      well: "Level," says Gudrun. "All of it. I've been round with a cup of water."
      grown: "One stone's a stone," says Gudrun. "You need two for a wall. Now there's two."
      hello: "You've worn a bit off," says Gudrun, looking you over. "It suits you." | "Stand there," says Gudrun. "You're in my light, but you're straight."
      house: "I'd not have used that pitch," says Gudrun, about the roof. "I'd have been wrong."
      gift: "%f," says Gudrun. "You set it down in the middle of the table. Dead centre. I noticed."
      near: "%n has %p, %d," says Gudrun. "It's a poor chimney, on good footings."
      alone: "There's no neighbour," says Gudrun. "I've left the end of the wall toothed, in case."
      night: "Four walls," says Gudrun. "I like to lie there and know where they are."
      gives: "The %s is over what we need," says Gudrun. "Surplus goes down the road. It wants to be moving."
      from: "That's %n's %s," says Gudrun, "off %p. Rough, but it's honest."
      hand: "You laid in that %s yourself," says Gudrun. "It's stacked to fall inwards. Somebody taught you."
      short: "There's a gap where the %s should be," says Gudrun.
      kin: "I'm on my own," says Gudrun. "It stands. It'd stand better with a buttress."
      kinned: "They fitted," says Gudrun. "I didn't have to take anything off."
      you: "Keystone," says Gudrun, and goes on working, as if she had said nothing.
      shrug: "I can't see into that," says Gudrun. | "It doesn't ring," says Gudrun. "So I couldn't say."
      passing: "%t?" says Gudrun. "That was a chip. It isn't the work."
      spring: "Frost's out," says Gudrun. "I go round and see what it's shifted. It always thinks it's done more than it has."
      summer: "You can put your cheek on a wall at midnight," says Gudrun, "and it's still warm."
      autumn: "I'm pointing," says Gudrun. "I like pointing. It's all the small bits."
      winter: "It gets in, and freezes, and pushes," says Gudrun, with something like respect.
      thanks: Gudrun puts a hand flat on it, and leans, with her whole weight. "Yes," she says. | "I couldn't get a knife in that," says Gudrun. She has tried.
      load: "%g," says Gudrun. "For %b. I've carried lighter hills."
      thanked: "It was only true," says Gudrun.
      notwanted: "It'd crack," says Gudrun. "Take it away."
      air: It finds every joint.
      wild: I left them a good thick door to look at.
      land: It'll be here after us.
      far: You couldn't run a line to it.
      fine: Mortar weather.
      game: Good lines on them.
      road: It's well bottomed.
      others: Square, in the shoulders.
      full: You stack it. Gudrun pushes at it with one finger, and it stays. "That's all the %g it'll take," says Gudrun.
      more: "It wants %s more to come up level," says Gudrun.
      in.snow: "The door opens outward," says Gudrun. "It seemed a good idea when it was hung."
      plain: "%f," says Gudrun. She raps it with a knuckle, as it were. "Sound." | "Sound enough," says Gudrun. "%f. No cracks in that." | "%f," says Gudrun. "You can build on it."
      where: "%n is %p," says Gudrun. "Set there, by now." | "%p," says Gudrun, after a look at the light. "%n won't have shifted."
      there: "%n. There," says Gudrun. "Leaning. Tell them to stand up straight."
      unbeen: "%w," says Gudrun. "I've had a piece of it in my hand. It was poor stuff. I left it at that."
      hurt: Gudrun taps you on the breastbone, twice, and listens. "Cracked," says Gudrun. "It'll hold if it's let alone."
    `),
  },
  knut: {
    as: 'A woodcutter nearly as wide as his woodpile, and the first to say so. Comfortable, hungry, amused.',
    never: /\bdiet\b/i,
    says: lines(`
      here: "%f," says Knut. "I'd fit behind it, if I breathed in." | Knut leans over to see, and something creaks. "%f."
      mine: "%f," says Knut. "There's plenty of it. I like that in a thing." | "All mine," says Knut, and he is not looking only at that. "%f."
      good: "That's put an inch on me," says Knut. | "%r!" says Knut. He laughs, and it takes a while to get to all of him.
      wonder: "I'd have fallen over," says Knut. "And I don't, as a rule. I've nowhere to fall to." | "%r? I'd have thought it was me, in a certain light."
      sad: Knut sits down on the woodpile, and it settles under him. "Ah, no," he says. "No."
      fear: "I can't run," says Knut. "I can lean on it."
      use: "I'll chew on that," says Knut.
      meh: "There's no meat on that," says Knut.
      told: "That's second helpings," says Knut. "I'd never say no." | "%f. I had it for breakfast. Well, with breakfast."
      knew: "I got wind of that," says Knut. "I keep downwind of kitchens, and you hear things."
      heard: "I had this with a man's cheese," says Knut. "That %f. The cheese was good. What about the rest?"
      right: "And I'd swallowed it whole," says Knut. "That %b! I ought to have known. I'd no trouble getting it down."
      mull: "It comes over me about when the pot does," says Knut. "That %f. Then I have a bit more."
      still: "Since just now?" says Knut. "I've had an apple." | "I've not budged," says Knut. "It takes planning."
      carry: "If you're near %n at dinner time," says Knut, "say that so am I. In spirit."
      word: is with you at dinner time, in spirit
      got: "%n was thinking of me?" says Knut. "It'll have been the size of something."
      back: "What was %n having?" says Knut. You tell him. He shuts his eyes.
      sorry: "Plenty of room to miss me in," says Knut, "and you hit me. It's all right. There's padding."
      bye: "You'll go through that gap sideways, I expect," says Knut. "I go round." | "Take something with you," says Knut, and it is a boiled egg. He had it on him.
      ack: "There's a good deal in that," says Knut. He pats himself. "There's a good deal in this."
      news: "This came with the dumplings," says Knut. "%F."
      need: "I was at %p, and %n never offered me a thing to eat," says Knut. "So I knew. There's something badly wrong over there."
      in.roof: "That's not where I went through," says Knut, of the hole in the roof. "Everybody asks. It was the wind."
      in.cut: "I've plenty to spare," says Knut, and shows you the arm, and the cloth on it. "But it's my chopping arm. It's my carving arm, as well."
      in.iron: "I leaned on it," says Knut, of the axe. "I only leaned on it."
      in.chill: "You'd think I'd keep warm," says Knut, shaking all over, which takes some doing. "The whole of me went in. There was hardly any pond left."
      in.ill: "It starts at the bottom," says Knut, of the cough, "and it has a long way to come."
      in.nerves: "I get up and have a bite, to help me sleep," says Knut. "I've had eleven bites. That's the pie gone, and I'm still awake."
      in.hides: "If I stand there, there's no draught at all," says Knut, by the door. "I can't stand there all winter. I've tried. A skin would do it, and it wouldn't want feeding."
      in.late: "There's a load for us at %k, and I keep thinking it's cheese," says Knut. "I've laid the table twice."
      well: "Look at me," says Knut. "Do I look as if there was anything wrong?"
      grown: "There's not a lot of house left, when I'm in it," says Knut, "and now there's more of us. We take turns to breathe in."
      hello: "I'd get up," says Knut, "but we'd lose the light." | "You're thin," says Knut, with real concern.
      house: "I backed in under that roof, and stood up slowly," says Knut. "You'd measured. That was thoughtful."
      gift: "You brought %f," says Knut. "To a man of my build! I nearly proposed."
      near: "%n lives %d, at %p," says Knut. "There's a very good pie, and I'm nearly sure it's meant to be shared."
      alone: "There's only me," says Knut. "But then, there's a lot of me."
      night: "I block the door," says Knut. "Nothing's got past yet."
      gives: "Even I can't get through all that %s," says Knut. "So down the road it goes. I wave it off."
      from: "%n sends us %s, all the way from %p," says Knut. "I always go out to help carry it in. I like to get to it early."
      hand: "That's your %s," says Knut. "I'm eking it out. I've never eked before. I don't care for it."
      short: "There's not enough %s," says Knut. "I'd not mention it, but I'm fading away."
      kin: "It's just the one of me," says Knut, "whatever it looks like."
      kinned: "They took me for a shed," says Knut, "and came in out of the wind behind me. And then we got talking."
      you: "You could stand to eat something," says Knut. "But otherwise I've no fault to find."
      shrug: "It's gone right past me," says Knut, "and that's not easy." | "I couldn't tell you," says Knut. "Is it eaten?"
      passing: "%t? That was just garnish," says Knut.
      spring: "There's nettles coming," says Knut. "You'd not think you'd be glad to see a nettle."
      summer: "I've been in the stream," says Knut. "It went round."
      autumn: "Mushrooms," says Knut. "Nuts. Windfalls. I just walk along slowly with my mouth open."
      winter: "This is what it's all been for," says Knut, and slaps his belt.
      thanks: "You've saved me going up there," says Knut. "You've saved up there, too." | "I'd put my arms round you," says Knut, "but it's best to be asked first."
      load: "This is %g for %b," says Knut, "and yes, I know, you thought it was me."
      thanked: "Any time," says Knut. "Bring a spoon."
      notwanted: "I can't eat that," says Knut. He turns it over. "No. I can't."
      air: I come with my own weather, luckily.
      wild: They've looked me over. I think they're saving up.
      land: It creaks, where I've been.
      far: You'd need to take a lunch.
      fine: I shall lie down in it, and be a hill.
      game: I look at them, and I think of gravy.
      road: I've worn it wider.
      others: Keeps a very fair larder.
      full: You stack it. Knut stands next to it, to see which is bigger. "That's us stuffed with %g," says Knut. "What a lovely thing to say."
      more: "I could just manage %s more," says Knut.
      in.snow: "I came out by the window," says Knut. "It isn't a big window. We were some time about it. I'm not going back that way."
      plain: "%f," says Knut, and pats his front, where he keeps such things. "I've room for more." | "I know three things," says Knut. "%f. The other two are pies." | "%f," says Knut. "I'd get up and show you, but I've just got the bench warm."
      where: "%n's %p," says Knut. "I'd come too. Is there food?" | "%p, for %n," says Knut. "It's a short walk for you. It's two walks for me."
      there: "%n's just there," says Knut. "I may be in front. I'm in front of most things."
      unbeen: "%w," says Knut. "It'd be a long way to be hungry in. So no."
      hurt: "I fell off a sledge once and looked like that," says Knut. "I was stood still at the time. So was the sledge."
    `),
  },
  bersi: {
    as: 'A big gentle woodcutter who would sooner talk to wood. Trails off. Never quite finishes.',
    never: /!|\bquick/i,
    says: lines(`
      here: "%f," says Bersi. "It's got a sort of a..." | Bersi looks at it for long enough that you wonder. "%f. Yes."
      mine: "%f," says Bersi. "I'm fond of... Well. You get fond." | "I talk to that one," says Bersi. "%f. It doesn't..."
      good: "That's good," says Bersi. "That's like when you..." He shows you with his hands. It is a long straight grain. | "%r," says Bersi. "Well. That's..." He is smiling at a plank.
      wonder: "I'd not have..." says Bersi. He looks up a tree for the rest of it, and it is not there. | "%r," says Bersi. "And they just..." He shakes his head for a while.
      sad: "Oh," says Bersi. He takes his hand off the log, as if it might not like to know.
      fear: "I'd stand behind something," says Bersi. "Only I'm generally what people..."
      use: "I'll do that," says Bersi. "Or not do it. Whichever you..."
      meh: "Is that a kind of wood?" says Bersi.
      told: "You did say," says Bersi. "I liked how you..." | "%f. I told it to the big ash. It took it very..."
      knew: "I'd heard that," says Bersi. "The saplings were all..." He makes a sort of whispering with his fingers.
      heard: "Somebody said %f," says Bersi. "I didn't like to say I didn't..."
      right: "Not that %b, then," says Bersi. "Only I'd started to get used to..."
      mull: "I was sawing," says Bersi, "and it came to me, that %f, and I'd gone right through the..." It was the bench.
      still: "It's just the..." says Bersi. "Same. It's the same." | "I hadn't finished the last..."
      carry: "If you were near %n's," says Bersi, "you could say I'd... No. Just say Bersi."
      word: says, just, Bersi
      got: "%n did?" says Bersi. "That's very..." He goes and stands next to a tree until it has passed.
      back: "You said it?" says Bersi. "All of it? And %n didn't..." No. "Oh, good."
      sorry: "It's only bark," says Bersi. "It grows..."
      bye: "Well," says Bersi. "I'll..." And he does, with one big hand, up by his ear. | "You'll be..." says Bersi. You will. He nods. "Good."
      ack: "That's a knot," says Bersi. "I'd go round that. I'd not try to..."
      news: "I'm no good at this," says Bersi. "It was... %F. That was all of it."
      need: "I was by %p," says Bersi. "And %n looked as if... I ought to have asked. I just stood there holding my..."
      in.snow: "It isn't heavy," says Bersi, looking at the drift. "There's just a lot of..."
      in.cut: "It was a good axe," says Bersi, and the arm goes behind Bersi's back. "It wasn't the axe's..."
      in.iron: "I hit a stone," says Bersi. "I told it I was sorry, and then I looked at the edge, and..."
      in.chill: "The stream was higher than..." says Bersi, and shakes, and starts again. "I'd only meant to..."
      in.ill: "It's nothing. It's only when I..." says Bersi, and then it is some time before Bersi can say anything.
      in.nerves: "The trees are all right at night," says Bersi. "It's when they stop, and you lie there, and you think..."
      in.hides: "It's good wood, that door," says Bersi. "It's only shrunk a bit. I thought, if there was a skin to go over the..."
      in.late: "They'd something for us, at %k," says Bersi. "I don't like to go and ask. It'd look as if I was..."
      well: "It's all..." says Bersi. He holds out his hand, flat, like still water.
      grown: "There's people in the evenings, now," says Bersi. "They finish my..." You wait. "Yes. Those."
      hello: "Oh," says Bersi, "it's..." He is very glad that it is. | "I was just..." says Bersi. He was stroking a plank.
      house: "You split it along the grain, for the roof," says Bersi. "You didn't fight it. I thought, that's somebody who..."
      gift: "There was %f," says Bersi. "You'd brought it. I didn't know what to..." He still does not.
      near: "%n's by %p," says Bersi. "That's %d. We've stood at the wall, and..." You gather that it was friendly.
      alone: "There's nobody," says Bersi. "Only the trees, and they've known each other for..."
      night: "It ticks," says Bersi. "The house. That's only the wood, getting..." He yawns.
      gives: "There's more %s than we..." says Bersi. "So it goes along the road. I like to think of it, going..."
      from: "That's from %n," says Bersi, about the %s. "Over at %p. I never even had to..."
      hand: "You carried that %s," says Bersi. "I've been saving the best bit for..."
      short: "We could do with %s," says Bersi. "Only if you were..."
      kin: "There's me," says Bersi. "I've made two chairs. I don't know why I..."
      kinned: "They came, and they sat in the other..." says Bersi. He has to look at the sky. "In the other chair."
      you: "You're the one who..." says Bersi. He pats the wall of the house.
      shrug: "I'd have to..." says Bersi. You wait. That seems to be all. | "No," says Bersi. "Sorry. I'd tell you if I..."
      passing: "%t," says Bersi. "Did I? I must have been..."
      spring: "The sap's coming up," says Bersi. "Put your hand there. You can nearly..."
      summer: "You lie under an oak," says Bersi, "and it just goes on, up and up, and..." He has shut his eyes.
      autumn: "They let go of it so..." says Bersi. A leaf comes down. "Like that."
      winter: "You can see the shape of them," says Bersi, "with nothing on. It seems rude to..."
      thanks: Bersi starts to say something, and thinks better of it, and shakes your hand instead. It goes on for a while. | "You didn't have to..." says Bersi. "I know that. And so do..." He gives it up.
      load: "It's %g," says Bersi. "For %b. They'll be so..."
      thanked: "Oh, well," says Bersi. "It was only..."
      notwanted: "I'd only sit on it," says Bersi.
      air: I'd let it...
      wild: They don't mean any...
      land: There's good roots in it, though.
      far: I keep meaning to...
      fine: You could nearly...
      game: I put down a few leaves, for the...
      road: It's nice under the trees, where it...
      others: They've a very good...
      full: You stack it, and Bersi turns the top one over, to have the good side up. "That's all the %g we'll ever..." says Bersi. "Well. Until next..."
      more: "It only wants %s more," says Bersi, "and then we could just..."
      in.roof: Bersi is looking up at the hole. "I'll get to it," says Bersi. "It wants a pole I haven't got."
      plain: "Well, it's," says Bersi. "%f. And so." He looks at his log. | "%f," says Bersi. "Is what I'd. If anybody asked." | "The wood would tell you," says Bersi. "%f. It's more or less what it."
      where: "%n's %p," says Bersi. "I think. There was a coat, and it." | "You could try %p," says Bersi. "For %n. If you don't mind. Going."
      there: "That's %n," says Bersi. "There. By the."
      unbeen: "It's %w," says Bersi. "I did set out, once. And then there was this elm."
      hurt: "Oh," says Bersi. "You want to sit, and have somebody..." He looks round for somebody. He fetches you a log to sit on. It is a good one.
    `),
  },
  sten: {
    as: 'A charcoal burner who sits up all night with his heap. Slow, wakeful, and a little strange with it.',
    never: /!|\bbright\b/i,
    says: lines(`
      here: "%f," says Sten. "At night it looks nearer." | Sten turns to it by degrees. "%f."
      mine: "%f," says Sten. "I sit and watch it, about when the owl stops." | "That's company, that is," says Sten. "%f."
      good: Sten's teeth show, very white. It is the first you have seen of them. | "%r," says Sten. "I'll have that about four in the morning. It's a long hour, that one."
      wonder: "I've seen that," says Sten. "In the smoke. I thought it was only smoke." | "%r," says Sten. He nods for some time. "It would be about then that I heard it."
      sad: "Bank it down," says Sten. "Don't put it out. You only have to bank it down."
      fear: "They come and look at the glow," says Sten. "They don't do anything. I've got so I leave a space."
      use: "I'll keep that covered," says Sten.
      meh: "It doesn't take, on me," says Sten.
      told: "You said, and it's been burning since," says Sten, "very slow." | "%f. I had it at midnight, and at two."
      knew: "I saw it go by," says Sten. "I'm up. You see what goes by."
      heard: "Somebody in the night said %f," says Sten. "I may have been asleep. I don't always know."
      right: "Oh, that %b, that was the other man," says Sten. "The one that isn't there."
      mull: "%f," says Sten. "I told the heap. It sighed. It does that when the middle goes."
      still: "Six more hours," says Sten. "Then I can open it and see." | "It's not ready," says Sten.
      carry: "Going by %n? Say I saw the lamp on," says Sten. "At three. They'll wonder."
      word: saw your lamp on, at three
      got: "%n was awake, then," says Sten. "I thought I was the only one."
      back: "And %n wondered?" says Sten. His teeth show. "Good."
      sorry: "It's all smoke," says Sten. He waves a hand through some.
      bye: "I'll be up," says Sten, "if you're ever out there, and it's dark, and you see something red. That's me." | "Sleep," says Sten. He says it as other people say good luck.
      ack: "I'll put a turf on it," says Sten, "and look at it again when it's settled."
      news: "I was told this by somebody walking home late," says Sten. "%F."
      need: "There was somebody up at %p, long before light," says Sten. "So was I. But I'm meant to be."
      in.roof: "It went about two," says Sten, of the roof. "I was up. I said goodnight to it."
      in.snow: "It came down all night without a sound," says Sten. "I watched it shut the door."
      in.breath: "It's the smoke," says Sten, and stops, and looks at the heap, and goes on. "I breathe it out at night. There's always some left."
      in.stack: "The heap's had it all," says Sten, of the woodstack. "I put a log on, and it looks at the next one."
      in.chill: "I sat too far off from the heap," says Sten, shaking. "I thought it wanted to be by itself."
      in.nerves: "I can't sleep now when I'm let," says Sten. "I lie down, and I can hear the heap thinking."
      in.hides: "Something comes in round that door at night," says Sten. "It's only the wind. I asked it."
      in.late: "I listen for that load," says Sten. "It's stopped at %k. I'd have heard it on the road. I hear most of what's on the road."
      well: "It's drawing nicely," says Sten. You think that he means everything.
      grown: "They come out and sit with me, some nights," says Sten. "I'd got used to talking. I'd not got used to being answered."
      hello: "Are you there?" says Sten, looking. "Yes. Good. You can't always be sure." | "Mind," says Sten. "It's hot, there. It doesn't look it."
      house: "I've been in there twice," says Sten, "for the rain. It's a good roof. I could hear it being one."
      gift: "It was four in the morning, and I was hungry, and then I remembered that there was %f," says Sten. "You'd left it."
      near: "%n's over at %p," says Sten. "%d. Goes to bed at nine. Snores by ten."
      alone: "There's nobody," says Sten. "There's a badger."
      night: "That's when I'm at my best," says Sten.
      gives: "There's plenty of %s," says Sten. "It goes down the road before I'm up. Before I'm down. I lose track."
      from: "It's from %n, up at %p," says Sten, about the %s. "It burns slow. I like that in it."
      hand: "That's the %s you brought," says Sten. "I tell it that you're well."
      short: "The %s is low," says Sten. "I noticed at about two."
      kin: "There's just me up," says Sten.
      kinned: "They came in the night," says Sten. "People who come in the night stay. It's the day ones that go home."
      you: "You came up out of the dark," says Sten, "and you'd got your own light. I thought, that's a good trick."
      shrug: "I'd have to think about that," says Sten. "I'll do it about three." | "It's too thick to see," says Sten.
      passing: "%t," says Sten. "It just came up off the heap."
      spring: "The nights are getting short," says Sten. "I'll have nowhere to be."
      summer: "It never goes really dark," says Sten. "I don't like to look at it."
      autumn: "Mist till ten," says Sten. "Nobody can tell which of it's mine."
      winter: "Fifteen hours of dark," says Sten, and rubs his hands.
      thanks: Sten looks at it for some time. "I'll see that again," he says, "when I shut my eyes. If I shut my eyes." | "I'd have done it by dark," says Sten. "I do most things by dark."
      load: "%g," says Sten. "I'm taking it to %b. I've set off, I think."
      thanked: "Hush," says Sten. "It's just got off."
      notwanted: "It wouldn't burn," says Sten, having thought about it honestly.
      air: You can taste it.
      wild: I see their eyes. We've an understanding.
      land: It's warm underneath, if you go far enough down.
      far: I see the light go out, and then there's only mine.
      fine: I'll have to shut my eyes.
      game: They come and warm themselves, about two.
      road: I've only ever seen it in the dark.
      others: I see the window go out.
      full: You put it by with the rest. "There's enough %g there to see morning," says Sten. "Any morning."
      more: "%s more," says Sten, "and I could stop thinking about it at night."
      in.wolves: "They were under the window," says Sten. "They come from %k. I said go home. They looked at me."
      in.ill: Sten coughs, and holds up a hand for you to wait, and coughs. "That's all of that one," says Sten.
      plain: "%f," says Sten. "I worked it round, about the fourth hour of the night, and it held." | Sten blinks at you slowly. "%f. Is it day?" | "The heap talks, near morning," says Sten. "It says %f."
      where: "%n is %p," says Sten. "I see all the lights go out. I know who's where." | "I dreamt %n was %p," says Sten. "Or I saw it. It's got to be the same thing."
      there: "%n is there," says Sten. "You can see them as well? Good."
      unbeen: "%w," says Sten. "There's a glow over it, some nights. I've never gone. You don't walk off from a heap."
      hurt: "That's the colour the heap goes," says Sten, looking at your sleeve, "just before it takes. You want to put a turf on it."
    `),
  },
  steinar: {
    as: 'A bald, dusty stonecutter who thinks in hundreds of years. Unhurried to the point of geology.',
    never: /!|\bsoon\b/i,
    says: lines(`
      here: "%f," says Steinar. "For the present, I mean. The next few hundred years." | Steinar brushes the dust off it with his eyes. "%f."
      mine: "%f," says Steinar. "I am only looking after it for whoever is next." | "That will be found here one day, with me beside it," says Steinar. "%f."
      good: "They'll be glad of that," says Steinar, "in two hundred years." | "%r," says Steinar. He has had to come back from a long way off to say it. "Well done, somebody."
      wonder: "I expect it's happened before," says Steinar. "There was a good deal of time, before." | "%r," says Steinar. "I'd like to have seen what was there first."
      sad: "I'll cut it," says Steinar. "Give me the name. It's what I can do."
      fear: "It'll wear down," says Steinar. "Everything that frightens people wears down."
      use: "I'll bear it in mind," says Steinar, "when I do the next one."
      meh: "Ask me again when it's been there a while," says Steinar.
      told: "You told me that," says Steinar. "Or was that somebody's grandfather?" | "%f. Aye. It's still true. I looked."
      knew: "It'll have been a week ago that I heard," says Steinar. "That's no time."
      heard: "They're saying %f," says Steinar. "I thought I'd let it stand a year. But as you're here."
      right: "It was that %b," says Steinar, "when it got here. It'll have been rubbed smooth on the way. They pick up a shine."
      mull: "I thought that I'd cut it over the door," says Steinar. "That %f. It'd want a big stone."
      still: "It's early to say," says Steinar. | "Nothing's changed," says Steinar. "I don't expect it to. That's why I went into stone."
      carry: "You might say to %n that the step's nearly done," says Steinar. "I started it for the grandmother."
      word: says that the step is nearly done
      got: "%n," says Steinar. "There was a %n when I was a boy. Is it the same one? Say good day, either way."
      back: "%n isn't in any hurry for it?" says Steinar. "No. I thought not. It's a good family."
      sorry: "In a hundred years," says Steinar kindly, "nobody will be able to tell which of us it was."
      bye: "I'll be here," says Steinar. He looks at the wall. "One way or another." | "Go well," says Steinar. "Come by in the spring. Or any spring."
      ack: "It may be," says Steinar. "They thought differently when they built that."
      news: "It's only recent," says Steinar, "but you may like to have it. %F."
      need: "I've seen a good house go to ruin, and it began with nobody calling," says Steinar. "I thought of it when I passed %p. There's years in it yet. I'd go this week, all the same."
      in.roof: "The stone's never moved," says Steinar. "It's only the thatch that went. Thatch comes and goes."
      in.snow: "It'll go down," says Steinar, of the drift. "I've known a glacier go down. But there's a thing I want on the other side of that door."
      in.cut: "Stone closes too, they say, if it's left," says Steinar, and looks at the cloth. "I don't know that I've the time."
      in.iron: "That edge was my grandfather's," says Steinar. "There's a bite out of it now that wasn't there in his day. I could do with some iron."
      in.dark: "The road was here before me, and it'll be here in the dark," says Steinar. "I'd only like to see which part of it I'm on, coming home."
      in.chill: "I've gone cold right through," says Steinar. "It takes a big stone three days to warm. I'm about a day in."
      in.ill: "There's forty years of dust in this chest," says Steinar, and brings up a little of it. "It wants shifting."
      in.nerves: "I lie awake and listen to the hill," says Steinar. "It's moving. It always was. It never used to trouble me."
      in.hides: "Frost gets in at a crack and opens it," says Steinar, with a thumb in the gap beside the door. "I've seen it halve a mountain. I'd like a skin over that."
      in.late: "There's a load of ours standing at %k," says Steinar. "I'm in no hurry. The pot is."
      well: "It hasn't moved," says Steinar. "I put a mark on it when I came, and I look at the mark."
      grown: "There's young ones about," says Steinar. "That's good. You want somebody to leave it to."
      hello: "Is it you?" says Steinar. "It was you last time, as well. That's how things get to be a custom." | Steinar finishes the letter that he is cutting. It is an R. "Good day," he says.
      house: "I looked at who'd built it, and who'd mended it, and who'd mended it after," says Steinar. "And then there's you, at the top."
      gift: "It was %f that you brought," says Steinar. "I've told it to the wall. The wall'll remember."
      near: "%n's at %p," says Steinar. "%d. There was somebody there before, and somebody before that. I like this one."
      alone: "There's nobody, just now," says Steinar. "There has been. There will be."
      night: "I look at the stars," says Steinar. "They're the only thing that makes me feel I'm rushing."
      gives: "There's %s to spare," says Steinar, "so it goes down the road. It always did, from this house. There's a groove."
      from: "It's %n's %s, from %p," says Steinar. "That's how it was in the old days. I'd not thought I'd see it come round."
      hand: "That %s is what you put by for us," says Steinar. "I use it as if it was dated."
      short: "There's a shortage of %s," says Steinar. "There was one in my father's time. It passed. They did a good deal of singing."
      kin: "I'm the last of mine," says Steinar. "Or I'm the first. You can't tell, from the middle."
      kinned: "They've a child coming," says Steinar. "Or they've had it, or they will. I've made the doorway a bit higher."
      you: "I've left a place for you," says Steinar. He shows you. It is a flat bit, over the hearth, with nothing on it yet.
      shrug: "That's from after my time," says Steinar. He is about sixty. | "I couldn't tell you," says Steinar. "Somebody'll dig it up."
      passing: "%t," says Steinar. "That was only the dust talking."
      spring: "It's come round," says Steinar. "I've never known it not to. I did wonder, that once."
      summer: "The lizards come out on the south face," says Steinar. "They were doing that before there were people to say so."
      autumn: "Another ring on the trees," says Steinar. "It's all right for trees. I have to write it down."
      winter: "I can work inside," says Steinar. "There's a lintel I've been at since I had hair."
      thanks: "That'll see out my time," says Steinar, "and theirs, and then somebody'll wonder who did it. I'll put it on the back." | "They'll say the old people knew how to build," says Steinar. "That's you. You're the old people."
      load: "It's %g for %b," says Steinar. "I set out in good time. I generally do."
      thanked: "It's no more than was always done," says Steinar.
      notwanted: "It wouldn't last," says Steinar, and hands it back, as you would to a child.
      air: It's worn that ridge down a finger's breadth since I came.
      wild: They'll be gone when the ice comes back. It'll be a while.
      land: That was a sea, once. There's shells in it.
      far: It used to be nearer. There were more of us.
      fine: There was a summer like it, before you were thought of.
      game: They've been here longer than we have.
      road: It's older than either end of it.
      others: I'd put them on a lintel. You can say so, with my regards.
      full: You stack it. "They'll dig that up one day," says Steinar, "and say, these people had %g."
      more: "There's no hurry," says Steinar. "But %s more, some year."
      in.stack: "There's a deal of winter to a small stack," says Steinar. "There always was. I've been working it out."
      plain: "%f," says Steinar. "It was so before there was anybody to say it." | "%f. That'll see us both out," says Steinar. | "Give it a thousand years and it may change," says Steinar. "But just now, %f."
      where: "%n is %p," says Steinar, "for the present. People come and go. Mostly go." | "%p," says Steinar. "%n. I looked up, and there they were, and I looked up again, and it was winter."
      there: "%n is there," says Steinar, "and has hardly been there any time."
      unbeen: "%w," says Steinar. "It'll come nearer. They all do. The ground moves. You've to wait."
      hurt: "That will close," says Steinar. "Everything closes, given time. You might sit down for the first few hundred years of it."
    `),
  },
  ingrid: {
    as: 'A young herder with a lamb inside her coat. Half of what she says is to the lamb.',
    never: /\bdull\b/i,
    says: lines(`
      here: "%f," says Ingrid, and holds the lamb up to see. | "Look, look, what's that?" says Ingrid, down her collar. "%f."
      mine: "%f," says Ingrid. "This one's chewed the corner of it. Haven't you?" | "Ours, isn't it, flower?" says Ingrid. "%f."
      good: "Did you hear that?" says Ingrid, down the front of her coat. "Did you? That's GOOD, that is." | "%r!" says Ingrid. The lamb has put its head out to see. "She likes it. Look at her ears."
      wonder: "No!" says Ingrid, and then, quieter, "no," because somebody has woken up. | "%r?" says Ingrid. "We don't believe you, do we? No. We do. We do, really."
      sad: Ingrid puts her chin down on the top of the lamb's head, and holds on to it.
      fear: "Cover your ears," says Ingrid. She is not talking to you. She has done it for her.
      use: "We'll go round the other way," says Ingrid. "Won't we? Yes, we will."
      meh: "That went over both of our heads," says Ingrid.
      told: "We know that one," says Ingrid. "She'd like it again, though. From where it gets exciting." | "%f, we know, and it's STILL lovely."
      knew: "We heard, and we danced," says Ingrid. "Well, I did. She was sick."
      heard: "Is it true %f?" says Ingrid. "I've told her it is. She'll never trust me again if it isn't."
      right: "So it wasn't that %b," says Ingrid, to the lamb. "There. You can come out."
      mull: "I sing it to her," says Ingrid. "It's only three notes. That %f. She goes off like a stone."
      still: "Nothing since," says Ingrid. "We had a sneeze." | "Shh," says Ingrid. "She's only just gone down."
      carry: "Tell %n she's taking the bottle," says Ingrid. "TELL them. All of it! To the bottom!"
      word: says that she is taking the bottle, all of it, to the bottom
      got: "That's from %n!" says Ingrid, into her coat. "For you! Well, for me. For both of us."
      back: "Did %n cry?" says Ingrid. "I cried."
      sorry: "She didn't mind," says Ingrid. "Look. She's already eating your sleeve."
      bye: "Say goodbye," says Ingrid. She waves a small hoof at you. | "She'll fret now," says Ingrid. "She likes you. You smell of porridge."
      ack: "Goodness," says Ingrid. "Did you know that? No. Nor did I."
      news: "We've got something to tell you," says Ingrid. "%F!"
      need: "She cried, when we went by %p," says Ingrid. "She always knows. I said you'd go. I've promised her now."
      in.roof: "The wind took the lid off," says Ingrid. "That's what she thinks it is. She keeps looking up to see who's going to lift us out."
      in.snow: "We can't get in at the door," says Ingrid. "She went up the drift and looked down the chimney. I said no."
      in.wolves: "She won't come out of my coat," says Ingrid. "There's something from %k goes round and round the house at night. Don't say the word. She knows the word."
      in.hay: "That's her whole winter, lying out there getting looked at by clouds," says Ingrid. "I've only two arms. And she's in them."
      in.stray: "Her mother's gone off," says Ingrid. "Up %e. I told her she'd be back by supper. I wish I hadn't said a time."
      in.stack: "She thinks that's a big pile of wood," says Ingrid. "She's only ever seen the one winter. I haven't told her."
      in.chill: "I'm all right," says Ingrid, with her teeth going. "She's warm. I gave her the warm half of the coat. I'd quite like it back."
      in.ill: "That wasn't me," says Ingrid, and coughs again. "That was me. She's learning to do it."
      in.nerves: "She's asleep," says Ingrid, very low. "One of us ought to be. I just lie there and listen to her breathe, in case."
      in.dark: "We've a load to take, and it'd be dark coming home," says Ingrid. "She isn't scared. She wants to know if you've a light, that's all."
      in.hides: "It blows right in on her," says Ingrid. "Round the door, there. She's been sitting in front of it, to be kind. She isn't a very big lamb."
      in.late: "We keep going out to see if it's come," says Ingrid. "Our load, from %k. She thinks it's carrots."
      well: "We've everything we want," says Ingrid. "Haven't we? She wants my buttons."
      grown: "She's not the only baby in the house now!" says Ingrid. "She's being very good about it. She's being FAIRLY good about it."
      hello: "Look who's here," says Ingrid. The lamb looks. The lamb is not impressed. | "Oh, it's you! Hold her," says Ingrid. You are holding a lamb.
      house: "She was born under that roof," says Ingrid. "The one you did. She thinks that you put up the sky."
      gift: "You'd brought %f," says Ingrid. "I had half, and I had her half, because she's only milk teeth."
      near: "%n's at %p, %d," says Ingrid. "We went over in the sunshine, and she jumped the stream. Nobody SAW."
      alone: "There's only us two," says Ingrid. "We play house. We've GOT a house."
      night: "We go under the one blanket," says Ingrid. "She kicks."
      gives: "We've got lots of %s," says Ingrid. "So we share. We're learning to share. Give him back his glove."
      from: "It's from %n, at %p," says Ingrid, about the %s. "She runs all the way down to meet it."
      hand: "That's your %s," says Ingrid. "I show it to her, and I say, who brought us that? And she says, meh."
      short: "We could do with %s," says Ingrid. "Not for me. She's got to grow."
      kin: "There's me, and I'm mostly coat," says Ingrid.
      kinned: "They had a goat with them," says Ingrid. "She'd never seen a goat. She thought it was a mistake."
      you: "That's the Thane," says Ingrid, to the lamb. "Yes, it is. It's got a hat."
      shrug: "We don't know," says Ingrid. "Do we? We could find out! No. It's bedtime." | "Ask her," says Ingrid. You look at the lamb.
      passing: "%t was only a word," says Ingrid. "We're collecting them. She's got one so far."
      spring: "I've got four in here!" says Ingrid, and has. The coat is going in all directions.
      summer: "She's too big for the coat," says Ingrid. "She doesn't know. I've not told her. I can't stand up."
      autumn: "She's got a job, now," says Ingrid. "She leads. She's terrible at it."
      winter: "Back in the coat," says Ingrid. It is a different lamb. "Yes, you are. You're the new one."
      thanks: "She's been round it, sniffing," says Ingrid. "She says that it's the best one she's seen. It's the only one she's seen!" | "Say thank you," says Ingrid. A small wet nose is put in your hand.
      load: "We can't stop," says Ingrid. "We've got %g for %b, and one of us is being carried as well."
      thanked: "She's hiding her face," says Ingrid. She is, and so is the lamb.
      notwanted: "She'd only eat it," says Ingrid.
      air: She can smell it coming.
      wild: We don't talk about them. We spell it.
      land: It's bouncy, in places.
      far: It's a long way, on her legs.
      fine: We're going to have our nap in it.
      game: She called to them. They were ever so polite.
      road: She's only fallen off it the once.
      others: They let her sleep in a hat.
      full: You put it by. "That's ALL our %g," says Ingrid. "Look! We're rich. Don't eat it. Don't eat it! She's eating it."
      more: "%s more," says Ingrid, "and then we clap. We've been practising."
      plain: "%f," says Ingrid. "Isn't it? Isn't it, then? Yes, it is." The lamb says nothing. | "I was just telling this one," says Ingrid, and opens her coat an inch. "%f." | "%f," says Ingrid. "Sh, sh. Not you."
      where: "%n's %p," says Ingrid. "We waved. I did its foot for it." | "Who's %p? Who is?" says Ingrid, into her coat. "%n is!"
      there: "Look, there's %n," says Ingrid. You are not certain which of you is being told.
      unbeen: "It's %w," says Ingrid. "We're too little to go there. One of us is."
      hurt: "Don't look," says Ingrid, and puts a hand over the lamb's eyes. "It's all right. They're only leaking a bit. Aren't you? Say you are."
    `),
  },
  una: {
    as: 'Grey, brisk and bossy, sleeves rolled. Gives orders, and means them all for your good.',
    never: /\bmight\b|\bif you like\b/i,
    says: lines(`
      here: "%f," says Una. "Use your eyes, and then use your hands." | "%f. And it wants a wipe," says Una.
      mine: "%f," says Una. "I've put it where it ought to have been." | "Leave that be, I've only just got it straight," says Una. "%f."
      good: "There," says Una. "That's what comes of people doing as they're told." | "%r! Then why are you standing there?" says Una. "Go and tell the next house."
      wonder: "Stuff," says Una. She looks at you hard. "Stuff. Is it? Well!" | "%r? Sit up straight, and say it properly."
      sad: "Right. Tea," says Una. There is no tea. There is hot water, in a cup, and you drink all of it.
      fear: "It'll wipe its feet, or it'll get this," says Una. It is a hatchet.
      use: "Good. Somebody's got eyes. I'll see that it's done."
      meh: "And who's that going to feed?" says Una.
      told: "I heard. I've got it sorted out by now," says Una. | "%f, yes, and dinner won't cook itself on the strength of it."
      knew: "We all know," says Una. "I told them at breakfast. In order of size."
      heard: "I've been told %f," says Una, "and I'm not having it said in this yard unless it's so. Well?"
      right: "There! That %b, indeed," says Una. "I sent him off with a flea in his ear."
      mull: "I've got more done today than I have all week," says Una. "It's that %f. It gets into your elbows."
      still: "I've told you once," says Una. "Pick something up while you're standing there." | "Asking twice won't make it new. Hold these."
      carry: "Go and tell %n to air those blankets," says Una. "Say who said."
      word: says to air those blankets
      got: "Did %n, now?" says Una. She splits a stick, quite softly. "Well. I'll let that go in the drawer with the good spoons."
      back: "And has %n aired them?" says Una. "Did you feel them? You didn't feel them."
      sorry: "Then don't do it again," says Una, "and that's the end of it. Eat that."
      bye: "Scarf," says Una. You put it on. "Now you can go." | "Straight home," says Una, "wherever that is this week."
      ack: "You've got a smut on your chin," says Una. "Go on. I am listening. It's just that I can see it."
      news: "Stop fidgeting, and I'll tell you," says Una. "%F."
      need: "You're for %p," says Una. "Don't ask me what it is. Ask %n! And wipe your feet."
      well: "Everything's where it should be," says Una. "Including people."
      grown: "More to look after," says Una. "Thank goodness. I'd run out of cupboards."
      hello: "Boots," says Una. You see to your boots. "Now, then. Hello." | "You're late," says Una. You had not known that you were expected. You always are.
      house: "It's a proper roof," says Una. "I went up and gave it a talking to. It didn't need one."
      gift: "You turned up with %f," says Una. "I said, somebody brought that child up. Then I found out who you were."
      near: "%n's at %p, %d," says Una. "Decent people. Can't fold."
      alone: "There's not a soul to tell what to do," says Una. "I've been very short with the broom."
      night: "In by dark, and the bar across," says Una. "I've never had any nonsense out of the night."
      gives: "There's %s going spare," says Una, "and I don't hold with spare. It goes down the road."
      from: "%n sees to the %s, from %p," says Una. "I send a list."
      hand: "You fetched that %s," says Una, "and stacked it. It wanted doing again, but it was very well meant."
      short: "We're out of %s," says Una. "I'm not asking. I'm telling you what's on the list."
      kin: "There's me," says Una. "It takes four, to keep up with me. I'll wait."
      kinned: "I showed them the pump, the peg, and the potato knife," says Una. "They've not looked back."
      you: "You want a good night's sleep and a haircut," says Una.
      shrug: "How should I know?" says Una. "I've a house to run." | "Go and look," says Una. "You've got legs."
      passing: "%t? Never you mind," says Una. "Eat up."
      spring: "Every rug, every mat, out on the line," says Una. "Here. Hit that."
      summer: "Idle," says Una, looking round at all of it. "It's all just lying about in the sun." She has rolled her sleeves up one more turn, though.
      autumn: "Forty jars," says Una. "I'll sleep when there's sixty."
      winter: "Nobody's to be cold," says Una. "I've said."
      thanks: "Come here," says Una. She straightens your collar. "That was well done. Now go and wash." | "I'd have done it myself," says Una. "I'd have done it on Monday. But I'd not have done it better."
      load: "Out of the way, that's %g for %b," says Una, "and if it's late I'll hear about it from me."
      thanked: "And so I should think," says Una. She gives you something to dry.
      notwanted: "Take that thing off my clean table," says Una.
      air: You'll put a hat on for it.
      wild: I banged two pans at them. They know who I am.
      land: Lift your feet.
      far: That's no distance. Stand up straight and it's half.
      fine: So get those feet moving.
      game: They've had my cabbages.
      road: Stay on it, and don't dawdle.
      others: I've told them about that gutter.
      full: You stack it, and Una stacks it again. "That's the %g seen to," says Una. "Next!"
      more: "%s more," says Una. "And use both hands this time."
      plain: "%f," says Una. "Now do your collar up." | "Write this down," says Una. "%f. And stand straight when you're told things." | "%f. There," says Una. "Next. Don't dawdle."
      where: "%n is %p," says Una. "Go now, before dinner, and wipe your boots at both ends." | "You go %p," says Una, "and say to %n that I sent you, and that it's no good hiding."
      there: "%n is there," says Una. "Speak up, and don't mumble."
      unbeen: "It's %w," says Una. "I've not been, so I dare say it's a disgrace."
      hurt: "Sit," says Una. "Sleeve up. Look at the wall. This is going to sting, and you're going to thank me."
    `),
  },
  settlerlad: {
    as: 'Fifteen, given the heavy end of everything, and proud of it. Would like you to have seen.',
    never: /\bdelicious\b|\bpoorly\b/i,
    says: lines(`
      here: "%f," says the lad. "I could carry that." | The lad looks at it as though it might need lifting. "%f."
      mine: "%f," says the lad. "I do all of that. Well, I do the end of it." | "That's my job, that," says the lad. "%f."
      good: "YES," says the lad, and hits something, and pretends that it did not hurt. | "%r?" says the lad. "I nearly did that. I was nearly there."
      wonder: "Could you lift it?" says the lad. "I bet I could lift it." | "%r!" says the lad. His voice goes up at the end, and he coughs, to cover it.
      sad: The lad looks round for something to carry, and there isn't anything. "Right," he says. "Right."
      fear: "I'm not bothered," says the lad. He has picked up the axe.
      use: "I'll tell them I found that out," says the lad. "Can I?"
      meh: "Is there any digging in it?" says the lad.
      told: "I KNOW," says the lad. "I'm not a kid. You told me before." | "%f. I told it to a girl at the market. She said, so?"
      knew: "I knew that," says the lad. "I carried it here. Practically."
      heard: "They're all saying %f," says the lad. "I said I knew you, and I'd ask. I do know you. Don't I?"
      right: "So nobody saw that %b," says the lad. "I said that I did. Don't tell them."
      mull: "When I'm on the heavy end, I think about that %f," says the lad. "I got a whole beam up. On my OWN."
      still: "I've not stopped," says the lad. "Look at that. That was all over there." | "It's the same," says the lad. "But I've moved it."
      carry: "If you see %n," says the lad, "say that I shifted the big stone. Say it like you weren't told to."
      word: shifted the big stone, which nobody told me to say
      got: "%n said that about ME?" says the lad. He is an inch taller.
      back: "What did %n say?" says the lad. "About the stone? What did they SAY?"
      sorry: "Didn't even feel it," says the lad.
      bye: "I'll carry that for you!" says the lad. "As far as the... No? All right. I could have." | The lad waves with the arm that he has been working on.
      ack: "Yeah," says the lad, nodding, like somebody who has been about a bit.
      news: "Don't say it was me," says the lad. "%F."
      need: "I could get to %p before you," says the lad. "I could! They said to let the grown one go, because it's serious."
      well: "It's easy," says the lad. "I did all that before breakfast."
      grown: "There's more of us," says the lad, "and they STILL give me the heavy end."
      hello: "Watch this," says the lad. He lifts it. He puts it down again, on purpose. | "I thought that was you," says the lad. "I'd have come down, but I'm in charge."
      house: "I've swung on that beam," says the lad. "The one you put up. It's a good one."
      gift: "I ate most of %f," says the lad. "The one you brought. I'm growing."
      near: "%n's %d, at %p," says the lad. "I ran it. There AND back."
      alone: "There's nobody," says the lad. "I flexed at a cow."
      night: "I do the last look round," says the lad. "On my own. With the lantern. I whistle, but that's just because I like whistling."
      gives: "We've loads of %s," says the lad. "I've got to put it all on the cart. By myself. Feel that. No, feel it."
      from: "%n sends the %s," says the lad, "from %p. Guess who unloads it."
      hand: "You brought all that %s?" says the lad. "In one go? How many goes?"
      short: "We've got no %s," says the lad. "I said that I could go without. My stomach went off while I was saying it."
      kin: "There's hardly any of us," says the lad. "I'm two of them."
      kinned: "There's one my age," says the lad, very carelessly. "I showed her the stone."
      you: "Did you really do all that?" says the lad. "What are your arms like?"
      shrug: "Dunno," says the lad. | "Nobody tells me," says the lad. "They just say, take the other end."
      passing: "%t? I was just saying," says the lad.
      spring: "I'm on the plough," says the lad. "The ox does a bit of it."
      summer: "I've been jumping off the big rock," says the lad. "Did you see? Were you there? I'll do it again."
      autumn: "I brought in more than anybody," says the lad. "They've not said so. You can see it in how they're not saying it."
      winter: "I broke the ice on the trough with my HEAD," says the lad. "I'm not to do it again."
      thanks: "I'd have done that," says the lad. "I was just about to." He looks at it. "How did you get that bit up?" | "Can you show me?" says the lad. "Not now. When nobody's looking."
      load: "I'm carrying it all by myself," says the lad. "It's %g, for %b. It's not even heavy." He puts it down as soon as he thinks that you have gone.
      thanked: "'S all right," says the lad, to his boots.
      notwanted: "What's it for?" says the lad, and drops it, and gives it back.
      air: I don't wear a coat.
      wild: I'd fight one. One.
      land: I dug that bit.
      far: I could run it.
      fine: I got burnt. It didn't hurt.
      game: I nearly caught one.
      road: I cleared some of that. The big bits.
      others: They saw me with the stone.
      full: You stack it. "I'd have got that," says the lad. "Is that all the %g? I could've carried that much. Easy."
      more: "%s more," says the lad. "I'll help. I'll do the top end."
      plain: "%f," says the lad. "I learned that on my own. Nearly on my own." | "Hold on," says the lad, and gets the other end up on his knee. "%f. Did you see that? One hand." | "I know that!" says the lad. "%f!"
      where: "%n's %p," says the lad. "I could run there. I've done it in half a morning." | "I helped %n lift something," says the lad. "It was %p. I had the heavy end."
      there: "%n's there," says the lad. "Were you watching just now, when I lifted that?"
      unbeen: "That's %w!" says the lad. "I'd go. I'd have gone already, only there's all this to shift."
      thanked: "It was heavy, too," says the lad, very red. "You might tell them that. At home."
      hurt: "Is that real?" says the lad, of the blood, and has gone nearly as white as you have.
    `),
  },
  settlerlass: {
    as: 'About twenty, a bucket in each hand, and past being surprised at people. Flat, funny, and doing most of the work.',
    never: /!|\badorable\b/i,
    says: lines(`
      here: The lass does not turn round. "%f." | "%f," says the lass. "It's one of the things here that I don't have to feed."
      mine: "%f," says the lass. "Guess who cleans it." | "Yes, that's ours," says the lass. "%f."
      good: "Look, I'm smiling," says the young woman. She is, slightly. "Take a good look. I've got these to fill." | "%r," says the young woman. "And nobody had to be carried home? It's a new age."
      wonder: "I'd put these down for that," says the young woman. She does not put them down. | "%r. Of course it was," says the young woman. "And me at the well."
      sad: The young woman puts both the buckets down. That is all she does.
      fear: "Lovely," says the young woman. "And guess who fetches the water."
      use: "That's useful," says the young woman. "Who are you, and what have you done with everybody else?"
      meh: "Fascinating," says the young woman. "Mind your feet, I slop."
      told: "Yes. You told me when they were empty," says the young woman. | "%f. I got it, that time. It's the arms that are tired, not the ears."
      knew: "It was all round the well by seven," says the young woman.
      heard: "At the well it's that %f," says the young woman. "Last week it was that I'd got married. So."
      right: "Not that %b," says the young woman. "The well will be crushed."
      mull: "Twelve trips I've had with it," says the young woman. "That %f. It's got me through ten of them."
      still: "I've been to the well and back," says the young woman. "That's it. That's my news." | "Ask me at the bottom of the hill," says the young woman. "I'm more interesting going down."
      carry: "Tell %n they owe me a bucket," says the young woman. "They know which."
      word: says that you owe her a bucket, and that you know which
      got: "%n sent a message? And not the bucket?" says the young woman.
      back: "And?" says the young woman. "Did %n look guilty? I'd take guilty. I could carry water in guilty."
      sorry: "It's only water," says the young woman. "There's more. I should know."
      bye: "I'd wave," says the young woman, and lifts a bucket at you. | "Off out having adventures?" says the young woman. "I'll be here, with the water."
      ack: "Hm. I'll give that some thought between here and the well," says the young woman.
      news: "You'll like this. I had to stop walking," says the young woman. "%F."
      need: "There's something up at %p," says the young woman. "Don't tell me what. I'll only end up carrying it."
      well: "Nobody's shouting," says the young woman. "I'm making the most of it."
      grown: "They've had more people come," says the young woman. "Do you know what people do? They drink."
      hello: "Are you here to carry something?" says the young woman. "No. Nobody ever is." | "Oh, it's the hero," says the young woman. "Get the door."
      house: "It doesn't leak," says the young woman. "Which is a pity. I could have put the buckets under it."
      gift: "%f," says the young woman. "You just gave it to us. I kept looking for the catch."
      near: "%n's %d, at %p," says the young woman. "They've got a stream. By the door. I try not to think about it."
      alone: "There's nobody for miles," says the young woman. "I did my hair on Sunday, and showed the bucket."
      night: "I sit," says the young woman. "You've no idea. I just sit."
      gives: "We've got enough %s to be going on with," says the young woman. "The rest goes down the road. I don't have to carry it. I watch it go."
      from: "%n does the %s, from %p," says the young woman. "Brings it to the door. I nearly wept."
      hand: "You got us that %s," says the young woman, "and you didn't even stand about waiting to be told."
      short: "What we need's %s," says the young woman. "What we've got's water."
      kin: "There's not enough of us," says the young woman. "I've counted. I came out as three."
      kinned: "One of the new ones took a bucket off me," says the young woman. "Just took it. And went to the well. I had to go and lie down."
      you: "You could be anywhere," says the young woman, "and you come here. I'm not complaining. I'm just looking at you."
      shrug: "Couldn't tell you," says the young woman. "Is it wet? Then no." | "I'd ask one of the ones that sits down," says the young woman.
      passing: "%t," says the young woman. "I was filling a silence. It's what I do. I fill things."
      spring: "There's water everywhere," says the young woman, "and they STILL want it from the well."
      summer: "The well's low," says the young woman. "It's a longer rope. I'm getting shoulders like an ox."
      autumn: "Apples," says the young woman. "In the buckets. It's as good as a holiday."
      winter: "I have to break it before I can carry it," says the young woman. "I'm thinking of just bringing it in as a lump."
      thanks: "Somebody did a job," says the young woman, "and it wasn't me. Let me look at it." | "I'd shake your hand," says the young woman. She thinks. She puts down a bucket, and shakes your hand.
      load: "It's %g for %b," says the young woman. "It isn't water. I'm having a lovely time."
      thanked: "Say it again," says the young woman, "a bit nearer the others."
      notwanted: "Which hand would I put it in?" says the young woman.
      air: At least it falls down by itself.
      wild: They drink upstream. I've seen them.
      land: It's all uphill, with these.
      far: And that's without buckets.
      fine: I may see some of it, going past.
      game: Nobody makes them fetch anything.
      road: I know it as far as the well.
      others: They've got a pump.
      full: You stack it. "Enough %g," says the young woman, "and I never lifted a stick. Somebody pinch me. No, mind the bucket."
      more: "%s more," says the young woman. "I'd help, only, well." She lifts both the buckets.
      plain: "%f," says the lass. "Was there anything else, or can I put these down?" | "%f. Mind the bucket," says the lass. | "Somebody asks me that every week," says the lass. "%f. It's always somebody with nothing to carry."
      where: "%n's %p," says the lass. "Sitting down, if I know anything." | "Try %p," says the lass. "If %n's idle, there are two more buckets."
      there: "%n's there," says the lass. "Doing nothing. You've come at the right time."
      unbeen: "%w," says the lass. "When would I have gone? Between which buckets?"
      thanked: "Is that all you wanted?" says the lass. She puts one bucket down, to be civil. "You're welcome, then."
      hurt: The young woman puts down a bucket and holds out the other. "Cold water," she says. "Put whatever it is in that."
    `),
  },
  settlerold: {
    as: 'An old man on an upturned bucket, watching other people work. Everything puts him in mind of somebody.',
    never: /!|\blately\b/i,
    says: lines(`
      here: "%f," says the old man. "It's the spit of my aunt's." | The old man points his stick at it, in case it had got away. "%f."
      mine: "%f," says the old man. "I sit by it, most days. Somebody has to." | "I keep an eye on that for them," says the old man. "%f."
      good: "I knew a man that happened to," says the old man. "He was never the same after. He was better." | "%r," says the old man. "That'll please my brother. He's dead, but he was always hard to please."
      wonder: "There was a fellow at Eldmark had one of those," says the old man. "Or it was a goat." | "%r," says the old man. "In my day they'd have made a song of it. It'd have been a bad one."
      sad: "I've been to a good many of those," says the old man. "You never know what to do with your hat."
      fear: "I had an aunt who'd have seen it off," says the old man. "With a ladle."
      use: "You tell them that," says the old man, nodding at the others. "I'll sit here and see that they listen."
      meh: "That puts me in mind of nothing at all," says the old man. He is quite taken aback.
      told: "Did you tell me that," says the old man, "or was that the man with the goose?" | "%f. I've it by heart. I had to let go of my cousins' names to fit it in."
      knew: "I was told," says the old man. "I'm in the way, here. People have to tell me things, to get by."
      heard: "They say %f," says the old man. "I knew a man who used to say that, and he was right about once a year. Is this it?"
      right: "I had it that %b," says the old man. "That'll be my ears. They like a bit more than there is."
      mull: "%f," says the old man. "I was telling the bucket. You don't see me get up for just anything, and I got up."
      still: "It's gone quiet since," says the old man. "I had a doze. It was very like this." | "I'd tell you another," says the old man, "but you've not got time for it. Nobody has. It's got a pig in it."
      carry: "If you should run into %n," says the old man, "ask about the pig. That's all. Then stand back."
      word: says to ask you about the pig
      got: "%n?" says the old man. "I thought %n was dead. Or was it me that was? No. Well, that's good."
      back: "And did %n tell you about the pig?" says the old man. "All of it? With the vicar? No. Nobody ever tells the end."
      sorry: "I've sat on worse," says the old man. You are not sure that he heard.
      bye: "They all go off up that road," says the old man. "I say to them what my father said to me. I've forgotten what it was." | "You've a look of somebody," says the old man. "It'll come to me when you're over the hill."
      ack: "My wife used to say that," says the old man. "Not that. But in that voice."
      news: "I got this for lending a man my bucket," says the old man. "%F."
      need: "There was a fellow never told anybody his barn was alight," says the old man. "%n puts me in mind of him. I'd stroll over to %p, if I'd the knees."
      well: "They're all hard at it," says the old man, very contented. "Look at them go."
      grown: "There's more of them to watch," says the old man. "I've had to turn the bucket round."
      hello: "Pull up a bucket," says the old man. | "Now I know you," says the old man. "You're that... Don't tell me. You're not the goose man."
      house: "I watched them move in under that roof," says the old man. "I said, whoever did that wasn't paid by the day."
      gift: "Somebody brought us %f, once," says the old man. "Fine young person. You'd have liked them. Oh. Was it?"
      near: "%n's up at %p," says the old man. "%d. I knew the grandfather. He'd one leg, and it was always the wrong one."
      alone: "There's nobody," says the old man. "There was a time you couldn't move for them. I miss not being able to move."
      night: "I don't sleep," says the old man. "I just lie there and tell myself the one about the pig."
      gives: "There's %s to spare, and off it goes down the road," says the old man. "I count it out. I don't lift it. Somebody has to not lift it."
      from: "It's %n's %s," says the old man, "from %p. The boy carries it in. I tell him where he's gone wrong."
      hand: "That's the %s you carried up here," says the old man. "I watched you do it. It was a very good afternoon."
      short: "There's no %s," says the old man. "I've lived through that before. I was thinner after, and I'd a better class of story."
      kin: "There aren't enough of them," says the old man. "I can watch twice what they do."
      kinned: "They brought a girl who sings while she digs," says the old man. "I've moved the bucket nearer."
      you: "You're always on your feet," says the old man. "I had a friend like that. He's got a very nice stone."
      shrug: "I did know," says the old man. "I had it here a minute ago." He looks under the bucket. | "Before my time," says the old man. There cannot have been much that was.
      passing: "%t?" says the old man. "I was only on my way to something else."
      spring: "I put my face in the sun," says the old man, "and somebody hung a coat on me."
      summer: "This is the best seat in the country," says the old man. "I'll not be here to say so for ever. So I say it every day."
      autumn: "They're running about like hens," says the old man. "I've been given an onion to look after."
      winter: "They've put me by the fire," says the old man, "and I've been told that I'm helping."
      thanks: "I said that somebody would come," says the old man. "I said it so often that they'd stopped listening." | "I had a good view of that," says the old man. "You've a nice way of stepping back to look."
      load: "They've given me %g to take to %b," says the old man. "I think that they've made a mistake. Don't tell them. I'm enjoying it."
      thanked: "What did I do?" says the old man. "I only sat here."
      notwanted: "I'd have to stand up to put it anywhere," says the old man.
      air: I'd an uncle who could smell it in his boots.
      wild: We used to throw a cousin at them.
      land: I've turned over a good deal of it, and there was never anything there.
      far: I'd not walk it now. I'd not have walked it then.
      fine: I had a hat for weather like this.
      game: My cousin married one. No. He shot one.
      road: They'd a goose walk the whole length of it, once.
      others: Good people. Terrible singers.
      full: You stack it, and the old man tells you where. "I've not seen so much %g in one place since the wedding," says the old man.
      more: "You're %s off," says the old man, who has been keeping the score on his bucket.
      plain: "%f," says the old man. "My uncle used to say so. He was wrong about everything else." | "There was a fellow told me that," says the old man. "%f. He'd one eyebrow." | "%f," says the old man, and points at somebody working, as if that proved it.
      where: "%n's %p," says the old man. "Walks like a man I knew who was eaten by a horse." | "%p, for %n," says the old man. "I've not moved from here, but I hear things."
      there: "%n's there," says the old man. "I thought it was my cousin. My cousin's dead, mind."
      unbeen: "%w," says the old man. "I knew a man who went. Tall. He never said a word about it, and he said a word about everything."
      thanked: "I haven't done anything," says the old man. "I've been careful about it."
      hurt: "Have the bucket," says the old man, and gets up off it. "Go on. You need it more than I do. For now."
    `),
  },
};
