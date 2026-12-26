// What people and places say to whatever a typist tries in the story's scenes, that nothing more
// particular answers: a hand held, a thing held out, a thank-you, a hug, a cloak taken off for
// somebody. Each in the voice of whoever it is done to, at whatever point the story has reached.
//
// `does` is keyed by verb (see Does in types.ts): give, take, thank, pet (touch, stroke), clasp
// (a hand taken), kiss (a hug), comfort, cover, wake, sit (with them), listen, pray (kneel), aid
// (help), play, and `else` for anything else. A verb with nothing of its own falls back on a kin
// (clasp, kiss, warm, comfort, cover, wake on pet; bow, toast on thank; feed on give), then on else.
//
// `asides` are what a place says instead of a stock answer ("You think better of it.") to anything
// else tried there.

import type { Aside, Cond, Does, Rule } from '../../engine/types';

const LIT: Cond = { flag: 'hearth.lit' };
const COLD: Cond = { not: LIT };
/** The night the hearth is lit, with everybody in the hall. */
const FEAST: Cond = { flag: 'hall.feast' };
/** The feast for the thaw. */
const TFEAST: Cond = { flag: 'hall.thaw' };
const THAW: Cond = { flag: 'thaw.home' };
const STOPPED: Cond = { flag: 'marta.stopped' };
const BOTTLE: Cond = { has: 'bottle' };
/** In the hollow: while she holds the sky up. */
const HELD: Cond = { not: { flag: 'winter.broken' } };
const SEEN: Cond = { flag: 'hollow.seen' };
const JOINED: Cond = { flag: 'hollow.joined' };
const SOL: Cond = { flag: 'sol.said' };
/** The three at the camp have a fire, lit for them. */
const CAMPFIRE: Cond = { flag: 'camp.fire' };

// ---------------------------------------------------------------------------------------------
// The people of Hollowmere.

export const charDoes: Record<string, Does> = {
  marta: {
    'give food': [{ if: [TFEAST], say: `"Put it on the table with the rest," says Marta. "Somebody will eat it."`, do: [{ run: 'handOver' }] }],
    give: [
      { if: [COLD], say: `Marta does not take it. "Not with this hand," she says, "and I've only the one free." The other stays flat on the furs.` },
      { say: `"Keep it," says Marta, without looking up from her mending. "A Thane with empty pockets is a Thane who'll be back asking."` },
    ],
    thank: [
      { if: [TFEAST], say: `"Sit down," says Marta. "Thank me by sitting down."` },
      { if: [COLD], say: `"Don't," says Marta. Her lips go on moving between the words, as if she were counting under them.` },
      { say: `"For what?" says Marta. "You did the walking." She bites off a thread.` },
    ],
    pet: [
      { if: [STOPPED, COLD], say: `Her shoulder is shaking. It is the first thing about her you have seen move that was not her lips. She does not look away from the girl.` },
      { if: [COLD], say: `You put a hand on her shoulder. It is as cold as the frost on the walls, and it does not move under yours. Marta does not look round. Her lips go on.` },
      { if: [TFEAST], say: `Marta lets it happen, which is more than most people at this table have ever seen.` },
      { say: `Marta looks at your hand on her sleeve until you take it away. "I am not Tova," she says. It is very nearly a joke.` },
    ],
    clasp: [
      { if: [STOPPED, COLD], say: `Her hands are both on the girl now. She does not take one off for you.` },
      { if: [COLD], say: `You take her free hand. It is cold all through, the way a stone is cold, and it lies in yours without holding on. The other stays flat on the furs. Whatever she is doing, she is doing it with that one.` },
    ],
    kiss: [
      { if: [COLD], say: `You put your arms round her. She is all bones and frost, and she bears it for as long as is polite, and a little longer, and then she says, "That will do," without stopping whatever it is her lips are doing.` },
      { say: `She bears it for exactly as long as is polite, and then a little longer, and then she says, "That will do."` },
    ],
    sit: [
      { if: [COLD], say: `You sit on the end of the bench nearest the pallet. The cold comes up out of the wood. Marta does not look round. Nobody has sat with her in all this time, by the look of the floor.` },
      { if: [TFEAST], say: '', do: [{ cmd: 'sit bench' }] },
      { say: `"Sit, then," says Marta, and moves her mending so there is room. She does not say anything else, and nor do you, and it is not a bad hour.` },
    ],
    listen: [
      { if: [COLD, { knows: 'word:iska' }], say: `ISKA, ISKA, ISKA, under her breath, with no space between. You know the word now. You know what it is holding.` },
      { if: [COLD], say: `Under her breath, over and over, without a gap: one word, too low to catch. It sounds like somebody holding a door shut against a wind.` },
      { say: `Marta is humming as she mends. It has no tune. It has never needed one.` },
    ],
    pray: [{ if: [COLD], say: `You kneel on the other side of the pallet. The cold coming off the furs is worse down here, like kneeling at the edge of a frozen pool. Marta does not look at you.` }],
    cover: [{ if: [COLD], say: `You start to take off your cloak, and Marta shakes her head without looking. "It isn't that kind of cold," she says.` }],
    wake: [{ if: [COLD], say: `Marta is not asleep. She has not been asleep since midwinter, by the look of her.` }],
    aid: [
      { if: [COLD], say: `"You can't help with this," says Marta. "Nobody can. Do what I sent you to do."` },
      { say: `"There's always work," says Marta. "Ask me for it, and I'll find you some."` },
    ],
    else: [
      { if: [TFEAST], say: `Marta raises her eyebrows at you down the length of the table, and goes back to her bowl.` },
      { if: [COLD], say: `"Not now," says Marta, without taking her eyes off the furs.` },
      { say: `"Thane," says Marta, without looking up from her mending. It is all the answer that gets.` },
    ],
  },

  tova: {
    give: [{ say: `"Is it for me?" says Tova. She looks it over carefully, and gives it back. "You keep it. You're the one that goes out."` }],
    thank: [{ if: [{ flag: 'tova.gave' }], say: `"It's got a hole for your head," says Tova. "That was a mistake, but it works."` }, { say: `"What for?" says Tova. She thinks about it. "Oh. You're welcome."` }],
    pet: [{ say: `"Your hands are cold," says Tova, holding on. "Everybody's are. Marta's are the worst."` }],
    kiss: [{ say: `Tova hugs you back, hard and brief, the way she does everything, and then pushes you off. "You smell of outside."` }],
    play: [{ say: `"I'm busy," says Tova, who is not. Then: "All right. You be the wolf." You are the wolf for some time. The wolf loses.` }],
    take: [{ say: `"I can walk," says Tova. "Marta says I'm not to, yet. But I can."` }],
    cover: [{ say: `"I'm warm," says Tova, wrapped already in a fur. "I'm warm all the time now. It's strange."` }],
    wake: [{ say: `"I'm not asleep," says Tova, who is sitting up with her eyes open. "I was asleep for nine days. I'm not doing any more."` }],
    feed: [{ say: `"I can feed myself," says Tova, offended.` }],
    sit: [{ say: `"That side's yours," says Tova, pointing across the fire. "This side's mine. The fire's in the middle. It's fair."` }],
    aid: [{ say: `You hold the wool for her while she knits. She drops a stitch, and says it was on purpose, and you agree that it was.` }],
    else: [{ say: `"Marta says I'm not to be a nuisance," says Tova. "So you can't be either."` }],
  },

  odd: {
    give: [
      { if: [FEAST], say: `Odd does not look at it. He is watching his daughter breathe.` },
      { if: [COLD], say: `"What would I do with that?" says Odd. "Hit it? It's cold."` },
      { say: `Odd turns it over in his hands and gives it back. "It's fine. Bring it me when it isn't."` },
    ],
    thank: [
      { if: [COLD], say: `"Don't thank me," says Odd. "I've not done anything for nine days." He looks at his hands.` },
      { say: `"Thank the iron," says Odd. "It does the work."` },
    ],
    pet: [
      { if: [FEAST], say: `Odd takes your hand without looking at it, and holds on, and goes on looking at his daughter.` },
      { if: [COLD], say: `Odd looks at your hand on his shoulder, and then at the hall door behind him. "She's in there," he says. "With Marta. They won't let me sit with her. I make a noise."` },
      { say: `Odd shakes your hand like a man testing a hinge, and finds it sound.` },
    ],
    kiss: [
      { if: [FEAST], say: `Odd gets up off the bed and puts his arms round you and lifts you off the floor, and puts you down again, and sits back down. He does not say anything about it, then or afterwards.` },
      { if: [COLD], say: `Odd bears it like a gatepost.` },
      { say: `"Mind the apron," says Odd. "It's hot."` },
    ],
    sit: [
      { if: [COLD], say: `You sit down on the step beside him. Odd moves up, without looking, to make room. After a while he says, "Cold iron goes brittle," as if it were the answer to something.` },
      { say: `You sit with Odd a while. He does not talk, which for Odd is a kind of talking.` },
    ],
    else: [
      { if: [FEAST], say: `Odd shakes his head at you, slowly: not now.` },
      { if: [TFEAST], say: `"Thane," says Odd, and lifts the horn.` },
      { if: [COLD], say: `Odd does not look up. "Ask me about iron," he says. "I know about iron."` },
      { say: `Odd is hammering, and does not hear, or does and goes on hammering.` },
    ],
  },

  sigga: {
    give: [
      { if: [COLD], say: `"I've nowhere to put it," says Sigga, with a hand in each shawl. "Give it to somebody with a fire."` },
      { say: `"For me?" Sigga looks at it, delighted, and then at you, suspicious. "What do you want for it? Nothing? Then keep it. I don't take what I can't pay for. Ask anybody."` },
    ],
    thank: [
      { if: [COLD], say: `"What for? I've not given you anything yet," says Sigga. "Come back when the oven's hot."` },
      { say: `"Oh, go on," says Sigga, pleased, and tells you about her oven anyway.` },
    ],
    pet: [
      { if: [COLD], say: `Sigga takes your hand in both of hers and rubs it hard, the way you would a child's. "Frozen," she says. "You're frozen through. Where did you say you were from?"` },
      { say: `Sigga gives your hand a floury squeeze, and leaves most of the flour on it.` },
    ],
    kiss: [{ say: `"Well!" says Sigga, and is pleased about it for the rest of the day, and tells everybody.` }],
    comfort: [{ if: [COLD], say: `"I'm all right," says Sigga. "It's the dough that's not." She stamps her feet. "I make it every morning. In case."` }],
    sit: [{ if: [COLD], say: `You sit on the edge of the well while Sigga talks. You learn a great deal about Hollowmere and nothing about yourself.` }],
    else: [{ say: `"You're a strange one," says Sigga, with great interest. "Where did you say you were from?"` }],
  },

  halla: {
    'give firewood': [{ say: `"That burns," says Halla, and it is on before you have let go of it.`, do: [{ run: 'handOver' }] }],
    give: [
      { if: [COLD], say: `"What do I want with that?" says Halla, without turning round. "Bring me something that burns."` },
      { say: `"If it's not silver and it's not meat, I've no use for it," says Halla.` },
    ],
    thank: [
      { if: [COLD], say: `"Thank me when it's lit," says Halla, and feeds the fire another stick.` },
      { say: `"You're welcome," says Halla. "Four silver."` },
    ],
    pet: [
      { if: [COLD], say: `Halla does not look round. She puts her own hand over yours on her shoulder, for a moment, and then takes it away to feed the fire.` },
      { say: `Halla pats your hand twice, briskly, the way she wipes a table.` },
    ],
    kiss: [{ say: `"Get off," says Halla, and does not mean it, and means it.` }],
    comfort: [{ if: [COLD], say: `"I'm not crying," says Halla. "It's the smoke." There is very little smoke.` }],
    aid: [
      { if: [COLD], say: `You kneel by the fire and pass her sticks. She takes them one at a time, and does not tell you to stop. It is the only fire for a week in any direction, and now two people are keeping it.` },
      { say: `"You can carry that barrel down to the cellar," says Halla. You do. It does not feel like a Thane's work, and it is.` },
    ],
    sit: [
      { if: [COLD], say: `You sit by the fire. Halla moves her stool to give you the warm side, without a word.` },
      { say: `"Sit anywhere," says Halla. "Not there. Anywhere else."` },
    ],
    else: [
      { if: [COLD], say: `"Shut the door," says Halla, without turning round.` },
      { say: `"Mind the bar," says Halla, going past with a jug.` },
    ],
  },

  toke: {
    'give bow': [{ if: [THAW], say: `"No," says Toke. "Keep her."` }],
    give: [{ if: [{ not: { flag: 'toke.mended' } }, { not: THAW }], say: `"Keep it," says Toke. "I can't hold anything in this hand anyway."` }, { say: `"Keep it," says Toke. "You'll want it more than me."` }],
    thank: [{ say: `"Hm," says Toke.` }],
    pet: [
      { if: [{ not: { flag: 'toke.mended' } }], say: `"Not that one," says Toke, moving the bitten hand out of reach. He gives you the other.` },
      { say: `Toke grips your hand with the one that was bitten, hard, to show you it can.` },
    ],
    kiss: [{ say: `Toke goes stiff, like a deer that has heard something, and waits for it to be over.` }],
    else: [{ if: [{ flag: 'ash.home' }], say: `"Hm," says Toke, and goes on scratching the dog behind the ear.` }, { say: `"Hm," says Toke, and goes on watching the door.` }],
  },

  gorm: {
    give: [{ if: [{ quest: 'stores', min: 2 }], say: `"I've enough," says Gorm. "For once."` }, { say: `Gorm looks at it for a long time. "That's not grain," he says. "Is it?"` }],
    thank: [{ say: `"For what?" says Gorm, slowly, as if it might be a trick.` }],
    pet: [
      { if: [COLD], say: `Gorm lifts his head out of his hands, and looks at you, and puts it back.` },
      { say: `Gorm pats your back twice, the way he would a ewe.` },
    ],
    else: [
      { if: [COLD], say: `Gorm does not lift his head out of his hands.` },
      { say: `"I've a farm to see to," says Gorm, not unkindly.` },
    ],
  },

  fenn: {
    give: [{ say: `"I don't want it," says Fenn. "Unless it's a book. Is it a book? No."` }],
    thank: [{ say: `"You are thanking a hermit," says Fenn. "Consider what that says about your week."` }],
    pet: [
      { if: [{ at: ['tarn'] }, { quest: 'errand', max: 1 }], say: `Fenn does not look round. "Forty years," he says, to the ice, "and nobody has put a hand on my shoulder while I was doing this. I'd be obliged if you'd stop."` },
      { say: `"I am not a dog," says Fenn.` },
    ],
    kiss: [{ say: `"Good heavens," says Fenn, and waits, rigid, for it to stop.` }],
    aid: [
      { if: [{ at: ['tarn'] }, { quest: 'errand', max: 1 }], say: `You get a hand under his elbow. Fenn lets you take the weight, complaining the whole time, and when he is up he goes straight back down again. "I'm not finished," he says. "Go away. No: talk. Since you're here."` },
      { say: `"If you want to help," says Fenn, "stand out of my light."` },
    ],
    pray: [{ if: [{ at: ['tarn'] }, { quest: 'errand', max: 1 }], say: `You kneel on the shore beside him. Out in the ice, a long way down, something small catches what light there is. Fenn does not look at you. "Don't," he says. "It's mine to look at."` }],
    else: [{ say: `Fenn looks at you as if you were a footnote, and goes back to what he was doing.` }],
  },

  runa: {
    give: [{ say: `"I don't want that," says Runa. "Things that grow, I want, and things that bite. That's neither."` }],
    thank: [{ say: `"Thank me when it works," says Runa.` }],
    pet: [{ say: `Runa takes your hand, turns it over, and looks at the palm. "Chilblains," she says, and lets go. "Goose fat."` }],
    kiss: [{ say: `"Mind," says Runa. "I've hemlock on my hands." You let go.` }],
    sit: [{ say: `You sit on the chopping block by her door. Runa goes on sorting what she has hung from her belt, and tells you what each one would do to you.` }],
    else: [{ say: `Runa looks at you over a bunch of something grey. "Is that a thing people do, where you're from?"` }],
  },

  brekka: {
    give: [
      { if: [{ has: 'trappack' }], say: `Brekka looks at it, and at you, and does not take it. "Pelts," she says. "Or something I can eat."` },
      { say: `Brekka looks at it, and at you, and does not take it. "Pelts," she says. "Six. You know what I want."` },
    ],
    thank: [{ say: `Brekka nods, once. It costs her something.` }],
    pet: [{ say: `Brekka looks at your hand until it goes away.` }],
    else: [{ say: `Brekka looks at you the way she would look at a snare with nothing in it.` }],
  },

  ivar: {
    'give mittens': [{ say: `"One of them's no use to me," says Ivar, "and you'd miss the other."` }],
    give: [{ say: `"I've no use for it," says Ivar. "I've no use for most things, now. It's restful."` }],
    thank: [{ say: `"Don't," says Ivar. "I'm too old to be thanked. It goes to my knees."` }],
    pet: [{ say: `Ivar takes your hand in his good one. It is like being held by a tree root.` }],
    kiss: [{ say: `"Steady," says Ivar. "I'll fall over, and then where will we be."` }],
    aid: [{ say: `"My knees are past helping," says Ivar. "They've told me so."` }],
    else: [{ say: `"That's a young man's notion," says Ivar, "and I've forgotten the use of it."` }],
  },

  kneeler: {
    give: [
      { if: [JOINED], say: `She does not look at it. She is looking at your hand, and at the ring on it, and at the horn box at your belt.` },
      { say: `You hold it out. She does not look at it. Her hands are on the snow, and her lips are moving, and there is nothing in her hands to take it with.` },
    ],
    clasp: [
      { if: [JOINED], say: `You take her hand off the snow. It is so cold that it burns, and it holds on. The brass ring on it knocks against the brass ring on yours.` },
      { say: `You put your hand over hers, on the drift. It is like putting your hand on a gate at midwinter. She does not move it from under yours, and she does not stop: ISKA, ISKA, ISKA.` },
    ],
    thank: [{ say: `She does not hear you. Her lips go on.` }],
    cover: [{ say: `You put your cloak round her shoulders, over the frost. It makes no difference to her that you can see. It makes some to you.` }],
    wake: [{ say: `She is not asleep. She is doing the hardest thing you have ever seen anybody do, and she is doing it with her eyes open.` }],
    comfort: [{ if: [JOINED], say: `She is looking at you. There is nothing to say that would be more than that.` }, { say: `There is nothing to say to her that she would hear. You stay by her, which is the only comfort there is out here.` }],
    take: [{ say: `You could not move her. Nobody could. She has been here since the winter began, and she will be here until something ends it.` }],
    else: [{ if: [JOINED], say: `She does not answer. She is looking at you, and at the ring.` }, { say: `She does not turn her head. Her lips go on moving.` }],
  },

  // The three from the camp, once they work Gorm's east field.
  eyvind: {
    give: [{ say: `"Keep it," says Eyvind. "We've had enough of other people's things to last us."` }],
    thank: [{ say: `Eyvind thinks about it for a long time, and then nods.` }],
    pet: [{ say: `Eyvind shakes your hand, slowly, as if he had to remember how.` }],
    else: [{ say: `Eyvind looks at you a long while, and then goes back to work.` }],
  },
  sigrun: {
    give: [{ say: `"Give it to Oda," says Sigrun. "She'll lose it, but she'll like it first."` }],
    thank: [{ say: `"Don't," says Sigrun. "Just don't."` }],
    pet: [{ say: `Sigrun looks at your hand until you take it back.` }],
    else: [{ say: `"Ask Eyvind," says Sigrun. "He likes talking."` }],
  },
  oda: {
    give: [{ say: `Oda takes it, and looks at Sigrun, and Sigrun shakes her head, and Oda gives it back.` }],
    thank: [{ say: `Oda goes red to the ears, and looks at Sigrun.` }],
    pet: [{ say: `Oda holds on to your hand for longer than you expected, and then lets go all at once.` }],
    else: [{ say: `Oda looks at Sigrun, to see whether she ought to answer, and Sigrun is not looking.` }],
  },

  // People at the crossings, once they have let the Thane by.
  asgerd: {
    give: [{ if: [{ flag: 'winter.broken' }], say: `"Keep it," says Asgerd. "We've beams enough for what's left of this."` }, { say: `"Wood," says Asgerd, "I'll take, any day. Anything else, keep."` }],
    thank: [{ if: [{ any: [{ flag: 'eldmark.wood' }, { flag: 'eldmark.watched' }] }], say: `"No," says Asgerd. "That's the wrong way round."` }, { say: `"Nobody thanks a toll," says Asgerd.` }],
    pet: [{ say: `Asgerd looks at your hand on her shoulder. "Sit down, if you're stopping," she says. "Don't stand over me."` }],
    sit: [{ say: `You sit by the fire with Asgerd. She puts a beam on, and the paint on it bubbles and runs. Neither of you says anything about the door.` }],
    else: [{ say: `"Go on, if you're going," says Asgerd. "They come up the nick after dark."` }],
  },
  bram: {
    give: [{ say: `"I take a penny," says Bram. "Always have. Anything else is cargo, and I've no boat for it."` }],
    thank: [{ say: `"Mind the step," says Bram.` }],
    pet: [{ say: `Bram's hand is cracked across every knuckle, and grips like a mooring rope.` }],
    else: [{ say: `"I only know the water," says Bram, "and there isn't any."` }],
  },
  reckoner: {
    give: [{ say: `"I don't take," says the old man. "I write down. The reeve takes."` }],
    thank: [{ say: `The old man writes something down. You suspect it is that you thanked him.` }],
    pet: [{ say: `The old man shakes your hand with ink on his fingers, and some of it stays on yours.` }],
    else: [{ say: `The old man looks up from the book, briefly. "Name?" he says. "Everybody has a name, for the book."` }],
  },
};

// ---------------------------------------------------------------------------------------------
// The folk met on the road, while they are still to be got past or fought.

export const foeDoes: Record<string, Does> = {
  // Any reaver who does not speak for the rest.
  bandit: {
    give: [{ say: `The reaver looks at what you are holding out, and then past you, at whoever speaks for them. "Not me," is all you get.` }],
    thank: [{ say: `The reaver looks at you as if you had said it in another language. Nobody here has thanked anybody for anything in a long while.` }],
    else: [{ say: `The reaver keeps an eye on you and a hand near a knife. Whoever speaks for them, it is not this one.` }],
  },
  archer: {
    give: [{ say: `The archer does not take a hand off the bow for it. "Not me," is all you get.` }],
    thank: [{ say: `The archer looks at you along the arrow, and says nothing.` }],
    else: [{ say: `The archer keeps an arrow on the string and an eye on you, and leaves the talking to somebody else.` }],
  },
  eyvind: {
    give: [{ if: [CAMPFIRE], say: `"Keep it," says the big man. "You've given us the one thing we wanted. Sit down, if you like."` }, { say: `"Keep it," says the big man, without getting up. "We've had enough of other people's things."` }],
    thank: [{ say: `"For what?" says the big man.` }],
    pet: [{ if: [CAMPFIRE], say: `The big man looks at your hand until you take it back.` }, { say: `"That's near enough," says the big man, and behind him the woman with the bow draws.` }],
    else: [{ say: `"Say it from there," says the big man.` }],
  },
  sigrun: {
    give: [{ if: [{ flag: 'camp.fire' }], say: `"Give it to him," says the woman with the bow, and nods at the big man. She does not take her hands from the fire.` }, { say: `"Give it to him," says the woman with the bow, and nods at the big man. The arrow does not move.` }],
    thank: [{ if: [{ flag: 'camp.fire' }], say: `The woman with the bow does not answer. She moves over a little, though, on the side where the fire is.` }, { say: `The woman with the bow does not answer. The arrow does not move.` }],
    pet: [{ if: [{ flag: 'camp.fire' }], say: `She looks at the hand until you take it back. "No," says the woman with the bow.` }, { say: `The arrow comes up to your face. "No," says the woman with the bow.` }],
    else: [{ if: [{ flag: 'camp.fire' }], say: `"Talk to him," says the woman with the bow, and nods at the big man. She is getting warm.` }, { say: `"Talk to him," says the woman with the bow, and nods at the big man. The arrow does not move.` }],
  },
  oda: {
    give: [{ say: `The youngest of them looks at it, and at the big man, and puts her hands behind her back.` }],
    thank: [{ say: `The youngest of them looks at the big man, to see what she ought to say, and says nothing.` }],
    pet: [{ say: `The youngest of them steps back, with the knife held the way you would hold a knife for bread.` }],
    else: [{ say: `The youngest of them looks at the big man before saying anything, and then says nothing.` }],
  },
  lookout: {
    give: [{ say: `"I don't want anything of yours," says the man by the fire. "Keep it, and keep going."` }],
    thank: [{ say: `"Don't thank me," says the man by the fire. "Leave."` }],
    wave: [{ say: `The man by the fire does not wave back. The bow comes down an inch, which may be the same thing.` }],
    pet: [{ say: `The bow comes up. "Far enough," says the man by the fire.` }],
    sit: [{ say: `"Not at my fire," says the man by the fire. "There's heather enough by the stone, if you want one of your own."` }],
    else: [{ say: `"The road's yours, and the stone," says the man by the fire. "The fire's mine."` }],
  },
  mourner: {
    give: [{ say: `"We want nothing of yours," says the old reaver. "Only a word from the woman in the hall."` }],
    thank: [{ say: `The old reaver inclines his head.` }],
    pet: [{ say: `The old reaver lets your hand rest on his arm, and then moves it, gently, back toward you. "From there, friend," he says.` }],
    pray: [{ say: `You bow your head by the sledge. The old reaver watches you do it, and something in his face lets go a little.` }],
    else: [{ say: `"I can hear you from there," says the old reaver. "My ears are older than the rest of me, but not by much."` }],
  },
  treechief: {
    give: [{ if: [{ flag: 'winter.broken' }], say: `"Keep it," says the big man in the fur cloak.` }, { say: `"Keep it," says the big man in the fur cloak. "Go round."` }],
    thank: [{ if: [{ flag: 'winter.broken' }], say: `The big man in the fur cloak shrugs, and looks at the tree.` }, { say: `"Go round," says the big man in the fur cloak.` }],
    pray: [{ if: [{ flag: 'winter.broken' }], say: `You bow your head to the tree. After a moment the big man in the fur cloak bows his.` }, { say: `You bow your head to the tree. The big man in the fur cloak watches you do it, and does not tell you to go round, for once.` }],
    else: [{ if: [{ flag: 'winter.broken' }], say: `"Suit yourself," says the big man in the fur cloak. He goes back to looking at the tree.` }, { say: `"They're ours, up there," says the big man in the fur cloak. "Go round."` }],
  },
  chainman: {
    give: [{ say: `"Read the board," says the man on the chain. "It says what we take. That isn't on it."` }],
    thank: [{ say: `"Read the board," says the man on the chain.` }],
    else: [{ say: `"Read the board," says the man on the chain. "The chalk, not the paint."` }],
  },
  asgerd: {
    give: [{ say: `"Wood or silver," says the woman. "Silver doesn't burn, but there's a man at the Ferry who'll sell you wood for it."` }],
    thank: [{ say: `"Wood or silver," says the woman. "Thanks don't burn either."` }],
    pet: [{ say: `The woman steps back from your hand. "Wood or silver," she says.` }],
    sit: [{ say: `"Not at this fire," says the woman, "not till you've paid for it. Wood or silver."` }],
    else: [{ say: `"Wood or silver," says the woman. "Then you can go up there and get yourself killed."` }],
  },
  ferryman: {
    give: [{ say: `"Fare's a penny," says the ferryman. "Always was. Not that."` }],
    thank: [{ say: `"Fare first," says the ferryman. "Thanks after, if you've a mind."` }],
    else: [{ say: `"Fare's a penny," says the ferryman. "Same as on the water."` }],
  },
  reeve: {
    give: [{ say: `"Name, and silver," says the reeve. "In that order."` }],
    thank: [{ say: `"Name, and silver," says the reeve.` }],
    else: [{ say: `"The old man writes it down," says the reeve. "Name, and silver."` }],
  },
  // The dead: they do not hear what is said to them, unless it is the one thing they wait for.
  gateguard: {
    thank: [{ say: `The dead man at his post does not answer. He is looking down the road, with the look of a man waiting to be relieved.` }],
    else: [{ say: `The dead man does not move, or look at you. He has the look of a man who has been at his post a very long time, and is waiting to be relieved.` }],
  },
  wight: {
    else: [{ if: [{ calm: false }], say: `The dead do not hear you. Whatever they are listening for, it is not you.` }, { say: `The dead do not look at you. They are looking north, or at something you cannot see.` }],
  },
  rimewalker: {
    else: [{ if: [{ calm: false }], say: `The rime-walker does not hear you. Frost grows on the air between you.` }, { say: `The rime-walker does not look at you. It is looking at something you cannot see.` }],
  },
  ash: {
    bow: [{ say: `You get down low and keep still. The grey dog stops as well, with her ears forward. Nobody has got down to her size in a long while.` }],
    pray: [{ say: `You get down low and keep still. The grey dog stops as well, with her ears forward. Nobody has got down to her size in a long while.` }],
    pet: [{ say: `She backs off as your hand comes out, just out of reach, and stands there with her ears going back and forward. Not yet. Somebody made that collar; somebody called her something.` }],
    give: [{ say: `She looks at what you hold out, and at you, and does not come. Whatever she is waiting to hear, it is not that.` }],
    else: [{ say: `The grey dog keeps her distance, with her head on one side, listening for something that is not being said.` }],
  },
  bearer: {
    give: [{ say: `The reaver looks at the old man on the sledge, and leaves it to him.` }],
    else: [{ say: `The reaver looks at the old man on the sledge, and leaves it to him.` }],
  },
  ulf: {
    give: [{ say: `"All your silver," says the big man by the cask, "unless you're from Hollowmere. Are you?"` }],
    thank: [{ say: `"Sit down and have a cup first," says the big man. "Then thank me."` }],
    sit: [{ say: `"Toll first," says the big man by the cask. "Then sit down and have a cup. Unless you're from Hollowmere."` }],
    else: [{ say: `"All your silver," says the big man, "unless you're from Hollowmere."` }],
  },
};

// ---------------------------------------------------------------------------------------------
// What a place says to anything tried there that has no answer of its own.

export const asides: Record<string, Aside[]> = {
  ford: [
    { say: [`The river goes on under its ice, and the bridge creaks, and nothing else here cares what you do.`, `You leave it. There is a valley at the end of this road, and somebody in it keeping a fire in.`] },
  ],
  village: [
    { if: [COLD], say: [`Nothing in the square is yours, and everything in it is frozen to where it stands. Sigga is watching you with great interest.`, `You leave it be. One roof in eleven is smoking. The rest of Hollowmere is waiting for something, and it is not that.`] },
    { if: [THAW], say: [`Somebody laughs, over by the well. You leave it be.`, `Water is running somewhere under the snow. You leave it be.`] },
    { say: [`You leave it be. Hollowmere has its fires back, and its own business, and you are part of it now.`, `Nobody stops you, but Sigga is watching, so you think better of it.`] },
  ],
  inn: [
    { if: [COLD], say: [`Halla does not turn round from the fire, and nobody in the room looks up. You leave it be.`, `Everybody in Hollowmere is crowded round one small fire in this room, and none of them has the strength to mind what you do. You leave it be.`] },
    { say: [`"Mind the bar," says Halla, going past with a jug. You leave it be.`, `Nobody at the Kettle and Helm minds what you do, within reason. That is not within reason.`] },
  ],
  hall: [
    { if: [STOPPED, COLD], say: [`Marta is looking at you, and at the flint in your hand. Nothing else in this hall matters now.`, `There is no time for that. The girl is breathing out.`] },
    { if: [COLD], say: [`Nothing in this hall moves but Marta's lips. You leave it be.`, `The frost on the walls leans toward the hearth, and Marta does not look up. You leave it be.`, `It is so cold in here that your breath comes back to you off the walls. You leave it be.`] },
    { if: [FEAST], say: [`Somebody puts a horn of ale in your hand before you can do it, and somebody else takes it away again. Everybody in Hollowmere is in this hall, and all of them are talking.`, `Nobody in the hall would notice if you did, and you do not.`] },
    { if: [TFEAST], say: [`"Sit down, Thane," says somebody. "You're in everybody's way."`, `The noise of the feast goes on round you. You leave it be.`] },
    { say: [`"Thane," says Marta, without looking up from her mending, in a voice that means leave it.`, `It is the Elder's hall, and the Elder's things. You leave them be.`] },
  ],
  tower: [
    { say: [`The man by the fire watches you over his arrow. You leave it be.`, `The wind goes round the broken tower, and the man by the fire keeps his eyes on you. You leave it.`] },
  ],
  pinewood: [{ say: [`The pines creak. Something in them is watching you, from further off than you would like.`] }],
  camp: [
    { if: [{ quiet: false }, { flag: 'camp.sat' }], say: [`The youngest watches you try it. You leave it be.`, `The big man shakes his head, not unkindly, and moves the kettle an inch. You leave it.`] },
    { if: [{ quiet: false }], say: [`The woman with the bow follows you with the arrow. You leave it be.`, `"From there," says the big man, without getting up. You leave it.`] },
    { say: [`Whoever camped here has gone. You leave it be.`] },
  ],
  tarn: [{ if: [{ thaw: 3 }], say: [`Something jumps, out in the tarn, and the rings go all the way to the shore. You leave it be.`] }, { if: [{ flag: 'tarn.frozen' }, { not: { thaw: 1 } }], say: [`The ice of the tarn lies still, as thick as a floor. You leave it be.`] }, { say: [`The ice of the tarn creaks, a long way out. You leave it be.`] }],
  dolmen: [{ say: [`The stones stand as they have always stood. Nothing you do here will hurry them.`, `You leave it. Whatever this place is for, it is not that.`] }],
  hangtree: [{ if: [{ flag: 'winter.broken' }, { calm: true }, { quiet: false }], say: [`The ropes creak in the tree, and one of the reavers looks round at you and away again. You leave it be.`] }, { if: [{ quiet: true }], say: [`The ropes creak in the tree. You leave it be.`] }, { say: [`The ropes creak in the tree. The reavers under it watch you. You leave it be.`, `"Go round," calls somebody under the tree.`] }],
  northgate: [{ if: [{ not: { flag: 'gate.open' } }], say: [`The dead at their posts do not move, and do not take their eyes off the road.`, `Nothing in the gap moves but your breath.`] }, { say: [`The gate stands open, and the wind comes through it. You leave it be.`] }],
  oldroad: [{ say: [`The old road goes on north under the snow, and does not care.`] }],
  hanging: [{ say: [`The snow hangs, all of it, as far up as you can see. Nothing you do here will bring it down.`] }],
  hollow: [
    { if: [HELD, JOINED], say: [`You are holding up the sky, and she is looking at you. You do not let go to do that.`, `The snow hangs. Your word is going. There is only one thing here worth doing with what is left of it.`] },
    { if: [HELD], say: [`She does not look up. Her lips go on: ISKA, ISKA, ISKA.`, `The snow hangs over the hollow, held up by one word, over and over. You leave it be.`] },
    { say: [`The snow is filling the hollow. In a day there will be nothing here to show where anybody knelt.`] },
  ],
};

/** What the crossings say, by the cell of each. */
/** Rules for the crossings, by the cell of each, after their own. */
export const crossingRules: Record<string, Rule[]> = {
  // The tally gap's book, once the way is open.
  '-2,6': [
    { on: ['talk wolf', 'thank wolf', 'pet wolf'], if: [{ not: { flag: 'pass.wild_-2_6' } }], do: [{ say: `The wolves in the notch have heard people talk before. It did the people no good. Beside the way, the drovers' old fire-rings are cold.` }] },
  ],
  '6,-5': [
    { on: ['avoid', 'avoid wolf', 'avoid herring', 'avoid cart'], do: [{ say: `That is the way of it: wide of the cart, not hurrying, and not looking at them. Walk on through, and they will let you, as long as you are going past.` }] },
    { on: ['talk wolf', 'thank wolf', 'pet wolf', 'give herring wolf', 'drop herring wolf'], do: [{ say: `A wolf lifts its head from the fish and looks at you, and puts it down again. Whatever you have to say, it has a cart of herring, and you have nothing it wants.` }] },
  ],
  '-6,-5': [
    { on: ['buy', 'buy toll', 'buy *', 'give work', 'give work *'], if: [{ flag: 'pass.wild_-6_-5' }], do: [{ say: `"Nobody's asking," says the old man, without looking up. "You're written down already. Nobody goes in Eldmark's book twice."` }] },
  ],
  '3,6': [
    { on: ['wipe inscription', 'wipe rota', 'wipe sign', 'wipe'], if: [{ not: { flag: 'tollhouse.wiped' } }, { quiet: false }], do: [{ say: `You reach for the chalk with your sleeve. The man on the chain puts the point of his sword on the board between you and it, quite gently. "Mine," he says.` }] },
  ],
  '1,-6': [
    { on: ['sit hearth', 'sit', 'warm', 'warm hearth'], if: [{ not: { flag: 'pass.wild_1_-6' } }, { quiet: false }], do: [{ say: `"Not at this fire," says the woman, "not till you've paid for it. Wood or silver." Behind her the two others sway where they stand, grey in the face.` }] },
    { on: ['sit hearth', 'sit', 'warm', 'warm hearth'], if: [{ flag: 'let.wild_1_-6' }], do: [{ say: `You sit by the fire with Asgerd. She puts a beam on, and the paint on it bubbles and runs. Neither of you says anything about the door.` }] },
  ],
  '-6,3': [
    { on: ['sit barrel', 'sit throne', 'sit'], if: [{ not: { flag: 'pass.wild_-6_3' } }, { quiet: false }], do: [{ say: `"Toll first," says the big man by the cask. "Then sit down and have a cup. Unless you're from Hollowmere."` }] },
  ],
  '6,0': [
    { on: ['dig', 'dig snow', 'dig *'], do: [{ say: `You scrape at the snow where the landing goes down. Under it is more snow, and under that, ice as grey as slate, and somewhere under that, a long way down, the river. The ferry folk watch you do it and say nothing. They have tried.` }] },
    { on: ['enter ferry', 'enter path'], do: [{ say: `You go down the steps to the landing, and stand where the boat would be, on snow. It is very quiet. Somewhere under you, a long way down, there is water, going about its business.` }] },
  ],
};

export const crossingAsides: Record<string, Aside[]> = {
  '-2,6': [{ say: [`The wind comes down the notch and goes on south without you. You leave it be.`] }],
  '3,6': [{ if: [{ flag: 'pass.wild_3_6' }], say: [`The board by the door knocks against the wall in the wind. Nobody comes out.`] }, { say: [`"Read the board," says the man on the chain, without getting off it.`] }],
  '1,-6': [{ say: [`The beams on the fire spit their paint. Nobody looks up from the snow below the nick.`, `The door on the sledge is cut all over with names. You leave it be.`] }],
  '-3,-6': [{ if: [{ flag: 'pass.wild_-3_-6' }], say: [`Water runs over the stones at the mouth of the gap. You leave it be.`] }, { say: [`Up in the rocks, the wolves watch you, and the stag in the ice.`] }],
  '6,-5': [{ say: [`The cart lies on its side with one wheel in the air, smelling of herring. You leave it be.`] }],
  '6,0': [{ say: [`There is no water within a day of here. The ferry folk carry on as if there were.`] }],
  '-6,-5': [{ say: [`In the tent the old man writes something down. You suspect it is you.`] }],
  '-6,3': [{ say: [`The big man by the cask drinks as if the cup had done something to him. You leave it be.`] }],
};

// ---------------------------------------------------------------------------------------------
// Lines the play testers typed, that a scene ought to answer in its own words.

/** The girl on the pallet, while the hall is cold: she is not one of the people yet, but a thing in the room. */
const PALLET = 'tova|girl|pallet';
/** The muffler is still on Tova's needles. */
const KNITTING: Cond[] = [LIT, { knows: 'word:sol' }, { flag: 'hall.wiped' }, { not: { flag: 'tova.gave' } }];
/** Put after the hall's own rules, which answer some of these already. */
export const hallRules: Rule[] = [
  // Tova knitting Marta's muffler, the day after the table (see the hall's own rule that sets hall.wiped).
  { on: ['look muffler', 'look tova muffler'], if: KNITTING, do: [{ say: `A lump of purple wool on two needles, with more edges than it ought to have and a hole in the middle that was not meant. Tova's tongue is out at the corner of her mouth. Under the lump the end of Marta's muffler is still a muffler, getting shorter.` }] },
  { on: ['take muffler', 'equip muffler', 'pull muffler'], if: KNITTING, do: [{ say: `Tova pulls the knitting in against her chest. "It isn't finished," she says. "And it isn't for you." It plainly is.` }] },
  { on: ['knit', 'knit *', 'aid tova', 'aid tova *'], if: KNITTING, do: [{ say: `Tova lets you hold one needle. Between you, you drop more stitches than she does on her own, and she takes it back. "You're worse than me," she says, very pleased.` }] },
  { on: ['ask elder muffler'], if: KNITTING, do: [{ say: `"It was too long," says Marta, without looking up. "It has always been too long." She bites off a thread. "Don't watch her. She drops more when she's watched."` }] },
  { on: ['wipe', 'wipe *'], if: [LIT, { not: FEAST }], do: [{ say: `You stamp the snow off on the step and wipe your boots, properly, both of them. Marta does not look up. "Thank you," she says.` }] },
  { on: [`clasp ${PALLET}`, `pet ${PALLET}`, `warm ${PALLET}`, `kiss ${PALLET}`, `comfort ${PALLET}`], if: [COLD, STOPPED], do: [{ say: `You find her hand under the furs and hold it. Marta has stopped, and the breath is going out of the girl, long and slow, and there is nothing warm in this hall to take its place. The fire is laid. It wants lighting.` }] },
  { on: [`clasp ${PALLET}`, `pet ${PALLET}`, `warm ${PALLET}`, `kiss ${PALLET}`, `comfort ${PALLET}`], if: [COLD], do: [{ say: `You find her hand under the furs. Marta's eyes come up, and stay on you, and she lets you. It is small, and as cold as a dropped spoon, and it does not close on yours.` }] },
  { on: [`cover ${PALLET}`, `cover ${PALLET} *`, `give bearcloak ${PALLET}`, `give muffler ${PALLET}`], if: [COLD], do: [{ say: `You start to take off your cloak to put over her. Marta shakes her head without looking up. "Every fur in Hollowmere is on her already," she says. "It isn't that kind of cold."` }] },
  { on: [`wake ${PALLET}`, `talk ${PALLET}`, `shout ${PALLET}`], if: [COLD], do: [{ say: `"Don't," says Marta, very quietly. "She is not asleep."` }] },
  { on: [`listen ${PALLET}`, 'listen breath'], if: [COLD], do: [{ say: `You listen for her breathing, and cannot find it. Then you do: one breath, very long, going out and not coming back, slower than anybody could breathe. Marta's lips move in time with it.` }] },
  { on: [`pull ${PALLET}`, `open ${PALLET}`], if: [COLD], do: [{ say: `"Leave her," says Marta. "Move her, and I lose her. I don't know how I know that. I know it."` }] },
  { on: [`pray ${PALLET}`, `sit ${PALLET}`], if: [COLD], do: [{ say: `You kneel by the pallet. Close to, she looks less asleep than you thought, and more like somebody listening very hard to something a long way off.` }] },
  { on: [`thank ${PALLET}`, `bow ${PALLET}`], if: [COLD], do: [{ say: `She does not hear you. Under all the furs in Hollowmere she is very still, and very small.` }] },
  // The bottle, held out to the girl or put to her lips.
  { on: [`give bottle ${PALLET}`, `give ${PALLET} bottle`, `feed ${PALLET}`, `feed ${PALLET} bottle`, `feed ${PALLET} *`, `use bottle ${PALLET}`, 'drink bottle'], if: [COLD, BOTTLE], do: [{ say: `"She can't swallow," says Marta. "Not in this. Nothing would go down her in a hall this cold." She does not take her hand off the furs. "Put it on the table."` }] },
  { on: [`give * ${PALLET}`, `give ${PALLET} *`, `feed ${PALLET}`, `feed ${PALLET} *`], if: [COLD], do: [{ say: `Her hands are under the furs, and stay there. Marta watches you put it away again.` }] },
  { on: ['blow heather', 'blow hearth', 'blow log'], if: [COLD, STOPPED], do: [{ say: `You blow on the kindling. Nothing in it is alight to blow on. It wants a spark.` }] },
];

/** The boy under her hands, in the hollow: a thing in the snow, not one of the people. */
const BOY = 'boy|breath|girl';
const MOTHER = 'kneeler|woman|mother';
export const hollowRules: Rule[] = [
  { on: [`give ${BOY} ${MOTHER}`, `give ${MOTHER} ${BOY}`, `use ${BOY} ${MOTHER}`], if: [HELD, JOINED], do: [{ say: `He is hers. He has been hers the whole time, under her hands. What she cannot do is let go of him with nobody to take the weight, and nobody can take it for long; your word is already going. She is looking at you, and at the ring on your hand, and at the horn box at your belt.` }] },
  { on: [`give ${BOY} ${MOTHER}`, `give ${MOTHER} ${BOY}`, `use ${BOY} ${MOTHER}`], if: [HELD, SEEN], do: [{ say: `He is hers already. She has had her hands on him, through the snow, for longer than you can guess. What she has not had is anybody to help her hold him.` }] },
  { on: [`give ${BOY} ${MOTHER}`, `give ${MOTHER} ${BOY}`, `use ${BOY} ${MOTHER}`], if: [HELD], do: [{ say: `There is nothing under her hands but snow, that you can see. Whatever she is holding, she is holding it there.` }] },
  { on: [`give ${BOY} ${MOTHER}`, `give ${MOTHER} ${BOY}`, `use ${BOY} ${MOTHER}`], if: [SOL, { not: { flag: 'boy.home' } }], do: [{ say: `She has gone into the white, with her hands over her face. There is nobody to give him to out here. There is somebody at the other end of the coal.` }] },
  { on: [`cover ${BOY}`, `cover ${BOY} *`, `give bearcloak ${BOY}`, `give muffler ${BOY}`, `warm ${BOY}`], if: [HELD, SEEN], do: [{ say: `You start to take off your cloak, and stop. He is under the snow, under her hands, and the cold that has him is not the kind a cloak keeps off. You have seen it before, in a hall, under every fur in Hollowmere.` }] },
  { on: [`cover ${BOY}`, `cover ${BOY} *`, `give bearcloak ${BOY}`, `give muffler ${BOY}`, `warm ${BOY}`], if: [SOL, { not: { flag: 'boy.home' } }], do: [{ say: `You lay your cloak over him, and the snow begins to cover that too. It is the most anybody has been able to do for him in a long time, and it is not enough. He wants a hearth, and there is one at the other end of the coal.` }] },
  { on: [`wake ${BOY}`, `talk ${BOY}`, `shout ${BOY}`, `comfort ${BOY}`], if: [HELD, SEEN], do: [{ say: `He cannot hear you, under the snow. His breath hangs in front of his mouth, halfway out of him, waiting to finish before it can come back in with an answer.` }] },
  { on: [`wake ${BOY}`, `talk ${BOY}`, `shout ${BOY}`, `comfort ${BOY}`], if: [SOL, { not: { flag: 'boy.home' } }], do: [{ say: `You tell him the way home. It seems like the thing to say, and there is nobody else to say it.` }] },
  { on: [`clasp ${BOY}`, `kiss ${BOY}`, `thank ${BOY}`, `pray ${BOY}`], if: [HELD, JOINED], do: [{ say: `You put your hand on the snow over him. It is like ice over a pool: you can see him, and cannot touch him. She is watching you, and the box at your belt, and waiting.` }] },
  { on: [`clasp ${BOY}`, `kiss ${BOY}`, `thank ${BOY}`, `pray ${BOY}`], if: [HELD, SEEN], do: [{ say: `You put your hand on the snow beside hers, over him. It is like ice over a pool: you can see him, and cannot touch him. Her lips do not stop.` }] },
  { on: [`clasp ${BOY}`, `kiss ${BOY}`, `thank ${BOY}`, `pray ${BOY}`], if: [SOL, { not: { flag: 'boy.home' } }], do: [{ say: `You kneel by him in the falling snow. He weighs nothing; you can see that from here. It takes one, and what one can carry.` }] },
  { on: [`${'look|take|clasp|kiss|cover|wake|talk|give'} ${BOY}`, `give * ${BOY}`], if: [HELD, { not: SEEN }], do: [{ say: `There is nothing under her hands that you can see. Only the drift, and her hands spread flat on it, the way you would put your hands on somebody's back to feel them breathing.` }] },
  // The box, the coal in it, and her hands.
  { on: ['open chest', 'open ember', 'look chest'], if: [HELD, JOINED, { has: 'ember' }], do: [{ say: `You open the horn box. The coal in it is as dull as an old eye. It is the way back to the Elder's hearth. It takes one, and what one can carry. You look at her hands.` }] },
  { on: ['look chest', 'take chest'], if: [HELD, { has: 'ember' }], do: [{ cmd: 'look ember' }] },
  { on: ['dig', 'dig snow', 'dig *'], if: [HELD], do: [{ say: `You put your hands to the drift beside hers, and it is like digging in iron. The snow here is held, like everything else under this sky.` }] },
  // Done with nobody named: to the boy, once he can be seen, and to her before.
  { on: ['cover', 'warm'], if: [HELD, SEEN], do: [{ cmd: 'cover boy' }] },
  { on: ['cover'], if: [HELD], do: [{ cmd: 'cover woman' }] },
  { on: ['wake'], if: [HELD, SEEN], do: [{ cmd: 'wake boy' }] },
  { on: ['wake'], if: [HELD], do: [{ cmd: 'wake woman' }] },
  // ("Lift" is a way of opening, to the parser.)
  { on: ['take', 'open'], if: [HELD, SEEN], do: [{ cmd: 'take boy' }] },
  { on: ['clasp', 'take ring'], if: [HELD], do: [{ cmd: 'clasp woman' }] },
];

/** In the hall, while it is cold, what is done there with nobody named. */
export const hallBare: Rule[] = [
  { on: ['listen'], if: [COLD, { knows: 'word:iska' }], do: [{ say: `Under the silence of the hall, Marta's one word: ISKA, ISKA, ISKA, over the girl, with no space between. You know the word now. You know what it is holding.` }] },
  { on: ['listen'], if: [COLD], do: [{ say: `Under the silence of the hall, Marta's voice: one word, too low to catch, over and over, with no space between. It sounds like somebody holding a door shut against a wind.` }] },
  { on: ['pray'], if: [COLD], do: [{ say: `You kneel by the pallet. Close to, the girl looks less asleep than you thought, and more like somebody listening very hard to something a long way off.` }] },
  { on: ['warm'], if: [COLD], do: [{ say: `You blow on your fingers. In here it makes no difference at all: the cold takes the warmth out of your breath before it reaches them, and leans it toward the hearth with the frost.` }] },
  { on: ['cover'], if: [COLD], do: [{ cmd: 'cover tova' }] },
  { on: ['wake'], if: [COLD], do: [{ cmd: 'wake tova' }] },
  { on: ['wait', 'wait *'], if: [COLD, STOPPED], do: [{ say: `There is no waiting. Marta has stopped, and the girl is breathing out, and there is nothing in this hall to breathe in by. The fire is laid. Light it.` }] },
];

/** Ash, once she keeps at the Thane's heel: wherever that is. */
const ASH = 'dog|ash';
export const dogRules: Rule[] = [
  { on: [`pet ${ASH}`, `clasp ${ASH}`, `warm ${ASH}`, `comfort ${ASH}`], if: [{ has: 'dog' }], do: [{ say: `Ash leans her whole weight against your leg while you do it, and shuts her eyes, and when you stop she pushes her head under your hand to tell you that you have not finished.` }] },
  { on: [`kiss ${ASH}`], if: [{ has: 'dog' }], do: [{ say: `Ash puts up with it. Then she licks your ear, once, to show that she could have done that any time.` }] },
  { on: [`talk ${ASH}`, `thank ${ASH}`, `call ${ASH}`], if: [{ has: 'dog' }, { at: ['village', 'inn', 'hall', 'ford'] }], do: [{ say: `Ash looks up at her name, and wags, once. Then her nose goes up, and she looks past you, the way she has looked toward Hollowmere all the way here.` }] },
  { on: [`give * ${ASH}`, `feed ${ASH}`, `feed ${ASH} *`], if: [{ has: 'dog' }, { at: ['village', 'inn', 'hall', 'ford'] }], do: [{ say: `Ash sniffs it, politely, and looks at you, and then past you. Whatever she wants, it is not that, and it is near.` }] },
  { on: [`talk ${ASH}`, `thank ${ASH}`, `call ${ASH}`], if: [{ has: 'dog' }], do: [{ say: `Ash looks up at her name, and wags, once, and goes on looking toward Hollowmere.` }] },
  { on: [`give * ${ASH}`, `feed ${ASH}`, `feed ${ASH} *`], if: [{ has: 'dog' }], do: [{ say: `Ash sniffs it, politely, and looks at you, and then back toward the village. Whatever she wants, it is not that.` }] },
  { on: [`take ${ASH}`], if: [{ has: 'dog' }], do: [{ say: `You get your arms under her. She bears it for a few steps, all legs, and then wriggles down again and walks at your heel, which is where she means to be.` }] },
];

/** The Hanging Tree: what is in it, and the reavers under it. */
export const hangtreeRules: Rule[] = [
  { on: ['chop bones', 'chop rope', 'take bones', 'take rope', 'pull rope', 'pull bones', 'chop tree', 'climb tree'], if: [{ quiet: false }, { not: { flag: 'winter.broken' } }], do: [{ say: `"Leave them," calls the big man in the fur cloak, and the others are getting up. "They're ours, up there. Go round."` }] },
  { on: ['chop bones', 'chop rope', 'take bones', 'take rope', 'pull rope', 'pull bones', 'chop tree'], do: [{ say: `You look up at the ropes for a long time. They were put up there by people who meant them to stay, and the ones under them meant it too. You leave them, and the tree keeps them.` }] },
  { on: ['bow', 'bow *', 'pray', 'pray *'], if: [{ quiet: false }, { flag: 'winter.broken' }], do: [{ say: `You bow your head to the tree. After a moment the big man in the fur cloak bows his.` }] },
  { on: ['bow', 'bow *', 'pray', 'pray *'], if: [{ quiet: false }], do: [{ say: `You bow your head to the tree. Under it the big man in the fur cloak watches you do it, and for once does not tell you to go round.` }] },
  { on: ['bow', 'bow *', 'pray', 'pray *'], do: [{ say: `You stand under the tree with your head bowed, for whoever they were. The ropes creak. Nobody else is here to do it.` }] },
  { on: ['pet bones', 'cover bones', 'cover bones *', 'cover', 'wake bones', 'light bones', 'use flint bones'], if: [{ flag: 'tree.buried' }], do: [{ say: `They are under the ground, each under a name. You let them be.` }] },
  { on: ['pet bones', 'cover bones', 'cover bones *', 'cover', 'wake bones', 'light bones', 'use flint bones'], if: [{ flag: 'tree.walked' }], do: [{ say: `There is nobody left here to do it for. The ropes are cut, and the snow under them has been walked on.` }] },
  { on: ['pet bones', 'cover bones', 'cover bones *', 'cover', 'wake bones', 'light bones', 'use flint bones'], if: [{ flag: 'tree.cut' }], do: [{ say: `You go along the row, and put each pair of hands together, and turn each collar up. It is not a thing that needed doing. You feel the better for it.` }] },
  { on: ['pet bones', 'cover bones', 'cover bones *', 'cover', 'wake bones', 'light bones', 'use flint bones'], do: [{ say: `You reach up. The nearest pair of boots turns a little on its rope, away from you, and a little back. They hang where their own people hung them, and it is not for you to say otherwise.` }] },
  { on: ['avoid', 'avoid *'], if: [{ any: [{ quiet: true }, { flag: 'winter.broken' }] }], do: [{ say: `There is nobody asking you to go round.` }] },
  { on: ['avoid', 'avoid *'], do: [{ say: `You go round, as they ask, wide of the tree, and they watch you all the way.` }] },
];

/** The gate, the old road and the hanging snow, on the way north. */
export const gateRules: Rule[] = [
  { on: ['ask wight name', 'ask guard name'], if: [{ not: { flag: 'gate.open' } }], do: [{ say: `You ask the nearest one his name. If he ever had an answer to that, he has been on duty too long to give it.` }] },
  { on: ['clasp wight', 'clasp guard', 'take wight glove', 'take guard glove', 'take wight', 'take guard'], if: [{ not: { flag: 'gate.open' } }], do: [{ say: `You take the nearest one by the wrist. The mail on it is frozen into a single piece, and the hand inside the glove is as hard as the haft it holds. He lets you, and does not look at you. He is looking at your other hand, the one with the ring.` }] },
  { on: ['turn wight', 'turn guard', 'push wight', 'push guard', 'turn wight *', 'turn guard *'], if: [{ not: { flag: 'gate.open' } }], do: [{ say: `You put a hand on the nearest one's arm. It is like taking hold of a frozen gatepost. He does not turn: he has been told which way to face, and by somebody with more right than you.` }] },
];
export const oldroadRules: Rule[] = [
  { on: ['follow tracks', 'follow', 'look tracks', 'measure tracks', 'age tracks'], if: [{ not: { flag: 'road.prints' } }], do: [{ say: `There are no prints on the road but yours. The snow lies on it smooth and deep, winter on winter, and keeps whatever it has.` }] },
  { on: ['measure tracks', 'age tracks'], if: [{ flag: 'road.prints' }], do: [{ say: `Hers are a woman's, long in the stride, in boots. The small ones would fit a boot you could hold in one hand, and they wander: from one side of the road to the other, as a child goes who has been walking a long time.` }] },
];
export const hangingRules: Rule[] = [
  { on: ['follow tracks', 'follow', 'measure tracks'], if: [HELD], do: [{ say: `They go on north, into the hanging snow, in a path as wide as you are. You follow them.` }] },
  { on: ['pet', 'push', 'take'], if: [HELD], do: [{ cmd: 'push snow' }] },
];
export const towerRules: Rule[] = [
  { on: ['sit'], if: [{ quiet: false }, { not: { flag: 'tower.fire' } }], do: [{ say: `You look about for somewhere to sit that the man by the fire would not mind. He would mind all of them.` }] },
  // After his fire has been made to lie down, he has something to say about it before anything else.
  { on: ['talk camper', 'talk bandit', 'talk man'], if: [{ flag: 'tower.still' }, { quiet: false }], do: [{ cmd: 'ask camper about hearth' }] },
  { on: ['sit hearth', 'sit camp', 'sit'], if: [{ flag: 'tower.fire' }], do: [{ say: `You sit by your own fire, in the lee of the stone, and hold your hands over it. Up by the tower the man by his fire watches you do it, and after a while sits down himself.` }] },
  { on: ['sit hearth', 'sit camp'], if: [{ quiet: false }], do: [{ say: `"Not at my fire," calls the man by the tower. The bow comes up. "There's heather enough by the stone, if you want one of your own."` }] },
];
export const campRules: Rule[] = [
  { on: ['give work grain', 'give work * grain', 'buy grain work'], if: [{ quiet: false }], do: [{ cmd: 'buy grain' }] },
];

/** The inn, while it holds the last fire in the valley and everybody round it. */
export const innRules: Rule[] = [
  { on: ['feed hearth', 'feed hearth *', 'give heather hearth', 'give woodpile hearth', 'give log hearth', 'use heather hearth', 'use woodpile hearth', 'drop heather hearth', 'drop woodpile hearth'], if: [COLD], do: [{ say: `You look about for something to put on it. Halla sees you looking, and moves her stool an inch, between you and it. "It has what it can stand," she says. "Any more and it lies down for good."` }] },
  { on: ['cover girl', 'cover boy', 'cover girl *', 'cover boy *', 'give bearcloak girl', 'give bearcloak boy'], if: [COLD], do: [{ say: `You start to take off your cloak to put over the two of them. A woman on the bench stops your hand. "They're warm enough between them," she says. "You'll want that, out there."` }] },
  { on: ['sit', 'sit *'], if: [COLD], do: [{ say: `You find a space on the floor at the back, and sit with your knees up, like everybody else. The fire is a long way off. From here you can hear it, a small sound, like somebody breathing in their sleep.` }] },
  { on: ['pet crowd', 'clasp crowd', 'comfort crowd', 'comfort', 'kiss crowd'], if: [COLD], do: [{ say: `You put a hand on the nearest shoulder. Whoever it is puts a hand up over yours for a moment, without turning round, and then back into a sleeve.` }] },
  { on: ['sit', 'sit *'], if: [{ not: { fire: true } }], do: [{ say: 'You sit down on the end of the bench for a moment. Nobody minds, and nobody moves up.' }] },
];

/** The square, while the valley is cold. */
export const villageRules: Rule[] = [
  { on: ['sit', 'sit *'], if: [COLD], do: [{ say: `You sit on the hall step for a moment. The stone takes the warmth out of you through your clothes and gives nothing back, and you get up before it can take any more.` }] },
  { on: ['light anvil', 'use flint anvil', 'warm anvil'], if: [COLD], do: [{ say: `The forge is cold to the bottom, and the coal in its trough has frozen into one black lump. Nobody has had fuel to spare for it in a long while.` }] },
  { on: ['knock hall', 'knock door', 'knock hall door', 'knock'], if: [{ not: FEAST }], do: [{ say: `You knock, and wait. Nobody comes. In Hollowmere, it seems, nobody knocks: the door is on the latch.` }] },
  { on: ['comfort'], if: [COLD], do: [{ say: `There is nobody out in the square to comfort. Everybody who can be is indoors, round the one fire at the inn.` }] },
];
