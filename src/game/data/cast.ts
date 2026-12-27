// The people of the valley, and what they have to say.
//
// Nobody here knows they are in a game. Lines are spoken in character; anything the player needs
// to be told about keys or commands goes in a hint ({ note }) or the help page, never in a mouth.
//
// Where everybody is depends on the fires. Until the Elder's hearth is lit the whole village is
// in the one room that has a fire (the inn); afterwards they go home. `thaw.home` is the thaw
// reaching Hollowmere, and `hall.thaw` the feast that is held for it.

import type { CharDef, Cond, Effect } from '../../engine/types';
import { since } from './days';
import { OWED, RAGNA_HOME, RAGNA_KNOWN, WAITING } from './ragna';

const ask = (who: string, label: string, topic: string, when?: Cond[]): { label: string; say: string; if?: Cond[] } => ({ label, say: `ask ${who} about ${topic}`, ...(when ? { if: when } : {}) });

const LIT: Cond = { flag: 'hearth.lit' };
const COLD: Cond = { not: LIT };
const THAW: Cond = { flag: 'thaw.home' };
/** The night the hearth is lit, while all Hollowmere is crowded into the hall. */
const FEAST: Cond = { flag: 'hall.feast' };
/** Lit, and the night of it over. */
const AFTER: Cond[] = [LIT, { not: FEAST }];
/** The woman with the ring came home by the coal, and Hollowmere knows it. */
const CAME: Cond[] = [{ flag: 'coal.given' }, THAW];
/** Toke's dog is home. */
const ASH: Cond = { flag: 'ash.home' };
/** The three who took Gorm's grain work his east field. */
const FARM: Cond = { flag: 'thieves.farm' };
/** Fenn has his wife's amulet back. */
const AMULET: Cond = { quest: 'errand', is: 2 };
/** Fenn has told the Thane the sum, and where the road goes. */
const TOLD: Cond = { quest: 'north', min: 2 };
/** The winter is broken, up north. */
const BROKEN: Cond = { flag: 'winter.broken' };
/** At the feast for the thaw, she will tell it to somebody who is sitting down. */
const SIT_FIRST = { if: [{ flag: 'hall.thaw' }, ...CAME, { not: { flag: 'home.sat' } }], say: `"Sit down first," says Marta. "I'll not tell it to somebody who's standing up."` };
/** What Marta tells of the woman who came home by the coal. */
export const SHE_CAME = `"She came by the coal, onto my hearthstone, with the boy in her arms, in the middle of supper. Tova saw the ring before I did." Marta is quiet for a while. "We took them up to the barrow the next morning, all of us, and the place was swept. I'd seen to that much, at least, without knowing."`;

/** What Halla hands over for the road, and what comes of trying it. */
const HER_FLINT = `She takes the flint and steel from round her neck and holds them out behind her. Then she hands you a cow's horn off the hearthstone, stopped with clay, with three coals from her fire in it.\n\n"Take them, for all the good they'll do. They never last past the bridge." She puts a stick on. "Out past the valley, though, they say a fire will still take. You can light your own."`;
const TRIED: Effect[] = [
  { set: 'halla.flint' }, { give: 'flint' }, { give: 'coals' }, { sound: 'take' }, { flare: '' },
  { say: `You strike it over a pinch of straw on the floor, to see if she is right. It catches, and stands up, as bright as you like. Then it lies down flat, as if a hand were on it, and goes out.\n\n"There," says Halla, who has still not turned round.` },
];

export const chars: Record<string, CharDef> = {
  sigga: {
    id: 'sigga',
    name: 'Sigga',
    nouns: ['sigga', 'woman'],
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'long', tunic: 'blue', legs: 'blue', boots: 'leather', dress: true, apron: 'cream', collar: 'cream' },
    look: 'A woman in three shawls, stamping her feet beside a board of dough: eleven loaves\' worth, gone hard and white as river stones.',
    lookWhen: [
      { if: [THAW], look: 'A woman in a blue wool dress, down to one shawl, with flour to the elbows and bread to give away.' },
      { if: [LIT], look: 'A woman in a blue wool dress and two shawls, with flour on her apron and the look of somebody with an oven to get back to.' },
    ],
    talk: [
      { if: [{ flag: 'hall.feast' }], brief: true, say: `"Nine days I've made dough that wouldn't rise." Sigga has a loaf in each hand and has plainly forgotten which one was meant for you. "Tomorrow you'll not be able to cross the square for bread. Here. Take both."` },
      { if: [{ flag: 'hall.thaw' }, { flag: 'home.sat' }], brief: true, say: `Sigga puts the end of a loaf in front of you, and stands there until you have started on it.` },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `Sigga is cutting bread at the long table as fast as it is taken. She looks you up and down with great interest, as she did the first time. "Well, I know where you're from now," she says. "Sit down before you fall down."` },
      {
        // Met only after the inn, where Marta found the hero: the way to the inn is no news.
        if: [{ not: { flag: 'sigga.met' } }, COLD, { flag: 'halla.met' }],
        say: `"I make it every morning," she says, before you have asked. "In case." She looks you up and down with great interest. "So you're the one Marta found. You're not from over the ridge, I'd know you. And you're not from Eldmark, nobody is, any more."`,
        do: [{ set: 'sigga.met' }, { score: 1, id: 'sigga' }],
      },
      {
        if: [{ not: { flag: 'sigga.met' } }, COLD],
        say: `"I make it every morning," she says, before you have asked. "In case." She looks you up and down with great interest. "You're not from over the ridge, I'd know you. And you're not from Eldmark, nobody is, any more. Where are you from?"\n\nYou have no answer, and she does not seem to mind.\n\n"Well, wherever it is, it isn't here. Go on to the Kettle and Helm, the house with the smoke. Everybody's in there; there's nowhere else to be." She lowers her voice. "And don't stand between Halla and her fire."`,
        do: [{ set: 'sigga.met' }, { score: 1, id: 'sigga' }],
      },
      { if: [THAW], say: `"They're saying the winter broke because of you. I said: nonsense, winters break by themselves." Sigga hands you a loaf, still warm. "And then I baked you this, so you can see how much I believe it."`, do: [{ set: 'sigga.met' }, { heal: 15 }] },
      { if: [LIT, { not: { flag: 'sigga.thane' } }], say: `"Thane." She tries the word for size, then grins. "There's bread again, and you're having some. Don't argue."`, do: [{ set: 'sigga.met' }, { set: 'sigga.thane' }, { heal: 10 }] },
      { if: [LIT], say: `"Bread," says Sigga, and puts some in your hand.`, do: [{ set: 'sigga.met' }, { heal: 10 }] },
      { if: [{ quest: 'hearth', is: 2 }], say: `"Runa's, is it?" Sigga points her chin down the path to the ford. "It's the south road, past the old tower. And don't eat anything she gives you till you've asked what it is."` },
      { if: [{ flag: 'halla.met' }], say: `"Still out here? So am I. Somebody has to mind the dough." She stamps her feet.` },
      { say: `"Still out here? So am I. Somebody has to mind the dough." She stamps her feet. "Go on in to the Kettle and Helm, the house with the smoke, and get yourself warm."` },
    ],
    topics: {
      elder: [
        { if: [FEAST], say: `"Look at her, still on that stool with her hand on the child, as if she's afraid it'll stop if she lifts it." Sigga wipes her eyes with the back of a floury wrist. "Don't you tell her I cried."` },
        { if: AFTER, say: `"She slept a day and a night in her chair, after. Nobody said so. Don't you say so either."` },
        { say: `"Marta Coldhand. She's been Elder here forty winters. She's sat up in that hall nine days now with Odd's girl, and comes down once a day to count us. I wouldn't ask her how the child is. Nobody asks twice."` },
      ],
      tova: [
        { if: [FEAST], say: `"Asleep. Properly asleep, with her mouth shut." Sigga keeps looking over at the bed. "I've looked four times. I'll look again in a minute."` },
        { if: AFTER, say: `"Up, and eating, and telling everybody what things are called. She's renamed my oven."` },
        { say: `"That's Tova, Odd's girl. She was seven at harvest. She took the lung-cold at midwinter, the same night the fires went. Marta has her up at the hall." Sigga looks at her dough. "I baked her a little loaf of her own, the first morning. It's on the board with the rest."` },
      ],
      hall: [
        { if: [FEAST], say: `"Warm," says Sigga, as if it were the name of somebody she had given up on. "Feel it. Warm."` },
        { if: AFTER, say: `"Warmest place in Hollowmere, again. You've a bed in it, I hear. Nobody's had a bed in that hall but an Elder since before my grandmother."` },
        { say: `"That's the Elder's hall. Marta's been in there with the child since midwinter. They say it's colder inside than out. I've not been asked in to see."` },
      ],
      hearth: [
        { if: [FEAST], say: `"It took. I saw it take." Sigga holds her hands out to it with everybody else. "I'll not believe it till it's still burning in the morning."` },
        { if: AFTER, say: `"Every one of them lit, and staying lit. I've stopped getting up in the night to look." She does not sound as if she has stopped.` },
        { say: `"It was midwinter night. I'd banked mine, same as always, and I woke because the room had gone quiet. The fire had lain down. That's the only way I can say it: lain down, like a dog that's been told to. They all had."` },
      ],
      dough: [
        { if: [THAW], say: `"Bread every morning, and the oven never once sulking. I'd forgotten bread could be dull. I'm enjoying it enormously."` },
        { if: [LIT], say: `"There's bread again. I was up before the light. I shall be up before the light for the rest of my life, and I don't care."` },
        { say: `"It's eleven loaves' worth, every morning: one for each roof. It's frozen on the board before I've done shaping it." She raps one with her knuckles, and it rings. "In case, I said. In case today is the day an oven stays lit. And it gives me somewhere to be that isn't that room."` },
      ],
      inn: [
        { if: [FEAST], say: `"Empty, for once. Everybody's in here. Halla's asleep on her feet at the back, and nobody's to wake her."` },
        { if: AFTER, say: `"Halla slept a day and a night. Then she got up and scrubbed the whole inn, to get the smell of all of us out of it."` },
        { say: `"Halla's is the only fire that didn't go out, because Halla didn't let it. A stick at a time, for nine days. Everybody's in there in blankets, breathing each other's breath."` },
      ],
      well: [
        { if: [THAW], say: `"It's running. I drew a bucket this morning and stood and looked at it like a fool."` },
        { if: [LIT], say: `"It's still frozen solid, bucket and all. We melt snow, a pot at a time, now there's fires to melt it at."` },
        { say: `"It's frozen solid, bucket and all. We melt snow at Halla's fire, a pot at a time."` },
      ],
      village: `"This is Hollowmere: eleven roofs, one well, and more goats than sense."`,
      eldmark: `"Three days off, when it was anywhere. Forty roofs, they had. It got too cold to keep forty. Some of them came through here going south, the year I was married, and didn't stop."`,
      weather: [
        { if: [THAW], say: `"There's a drip. Listen. That's the eaves. I'd forgotten eaves did that."` },
        { say: `"Every winter's colder than the one before. My mother said so, and I thought it was only what mothers say. Then I was a mother."` },
      ],
      work: [
        { if: [{ country: 'word' }], say: '', do: [{ run: 'gossip', arg: 'sigga' }] },
        { if: [{ country: 'on' }], say: `"Marta's stopped giving it out. She says it finds itself." Sigga looks round, and puts her head nearer. "She stands at the door and looks out for it, when she thinks we're busy."` },
        { if: [LIT], say: `"Marta has work for a Thane; she has work for everybody. And there are people out past the valley who'd pay for a strong arm, Halla says."` },
        { if: [{ quest: 'hearth', min: 2 }], say: `"She found you something, then. She finds everybody something."` },
        { say: `"Work? There's no work. There's keeping warm." She considers you. "Marta will find you something. She finds everybody something."` },
      ],
      name: `"I'm Sigga. I bake, when there's a fire to bake with."`,
      tree: `"Stay on the path in the pinewood. It isn't the trees I'd worry about."`,
      wolf: `"They've come down out of the high wood, bolder every week. Toke hunted them, till one took a piece of his hand."`,
      odd: [
        { if: [LIT], say: `"At his forge from dark to dark, talking to it. I've never heard him say so much to a person."` },
        { say: `"That's Odd, our smith, on the hall step. He's sat there nine days, as near as Marta lets anybody. He'll talk to you about iron. Let him."` },
      ],
      fenn: `"The hermit, from down by the tarn. He's as mad as a spring hare. He taught half this village its letters, and none of us any manners."`,
      barrow: [
        { if: CAME, say: `"We all went up. Every one of us, the little ones too. I never saw that stone moved for anybody I hadn't known all my life, and I never was so sure it was right."` },
        { say: `"That's the mound up north, where we put our dead. We all go up and lean on the stone, spring and autumn, and Marta goes in with a broom. I asked her once what she sweeps. She said: the floor."` },
      ],
      cup: [
        { if: [{ flag: 'home.cup' }], say: `"You drank it. I saw you. I waited for the roof to come down, and Halla just filled it again."` },
        { say: `"The cup at the end of the Elder's table? Nobody touches it. When I was small my brother dared me to, and I got as far as reaching, and the old Elder said my name from the other end of the hall without looking up. I haven't reached for anything since."` },
      ],
      thane: [
        { if: [LIT], say: `"I shall get used to it. Give me a week. I got used to my husband, and he was a harder word."` },
        { say: `"A what? That's a word out of the oldest stories. Hollowmere had Thanes when it had walls, my grandmother said. I don't think it ever had walls."` },
      ],
      food: [
        { if: [LIT], say: `"Bread," says Sigga, and puts some in your hand. "There. Now you've asked."` },
        { say: `"Bread?" She raps a loaf on the board, and it rings like a pot. "That's bread. You'd break a tooth on it. Halla has stew, and it's mostly hot."` },
      ],
      halla: [
        { if: [LIT], say: `"She's back to watering the ale. That's how you know a thing's mended, in Hollowmere."` },
        { say: `"Halla hasn't slept since midwinter, whatever she tells you. Ask her, and she'll say she has. Nobody argues with Halla."` },
      ],
      toke: [
        { if: [since('ash.home')], say: `"He's got that dog back, and she's thinner than he is. He came past my door with her this morning and said good morning to me. Toke! I had to sit down on the step."` },
        { if: [ASH], say: `"He's got that dog back, and she's thinner than he is."` },
        { say: `"Toke's been on Halla's floor nine nights, watching the door. His dog went out the night the fires went. He doesn't say so, and nobody says so to him."` },
      ],
      gorm: [
        { if: [since('thieves.farm')], say: `"Gorm's got three robbers living in his barn, and he's never looked happier. I took them a loaf. The big one said thank you as if it hurt him."` },
        { if: [FARM], say: `"Gorm's taken in the three who robbed him, they're saying. In his barn!"` },
        { if: [{ flag: 'thieves.fought' }], say: `"He's got his grain back. He doesn't say how, and nobody asks him."` },
        { if: [since('quest:stores', 2)], say: `"He's got his grain back, and goes into the barn to look at it. I've seen him. He takes his hat off."` },
        { if: [{ quest: 'stores', is: 2 }], say: `"He's got his grain back. I'd like to have seen his face."` },
        { say: `"Poor Gorm. They took his seed grain and laughed at him while they did it. He went out to them in his shirt." She lowers her voice. "In his shirt."` },
      ],
      runa: [
        { if: [LIT], say: `"Runa's bottle did it, they're saying, or Marta did, or you did. I say it was all three, and nobody gets to be pleased with themselves."` },
        { say: `"Runa was the quiet one, when we were girls, and she went off to live with the mushrooms. She makes the black stuff." Sigga points her chin down the south road. "Don't eat anything she gives you till you've asked what it is."` },
      ],
      ragna: [
        { if: RAGNA_HOME, say: `"We carried stones for her, half the village. I took a loaf up and left it on the Toft stone." She looks at her floury hands. "Well. She'd been away a long time, and it was her oven."` },
        { if: [{ flag: 'bier.buried' }], say: `"Odd brought her in on a sled, Ragna Toft that was, and put her under the Toft stone. Nobody went up but him and Marta. I took a loaf up after, all the same. It was her oven."` },
        { if: [RAGNA_KNOWN], say: `"Ragna Toft." Sigga stops shaping. "My bakehouse was her father's house. He burned everything she left, in the square, so Marta says. I've baked on that hearth twenty years, and never known whose it was."` },
        { say: `"There's no Ragna in Hollowmere." She thinks about it. "There was a Toft girl, my mother said, a long time ago, that nobody named. My bakehouse was the Toft house. I don't know any more than that, and I've never liked to ask."` },
      ],
      reaver: [
        { if: RAGNA_HOME, say: `"I gave the old one a loaf for the road. He held it as if it was the first bread he'd seen, and then he put it inside his coat, and went."` },
        { say: `"They come into Halla's sometimes, and pay, and say Hollowmere as if it were a long word. I give them yesterday's bread. Not because I'm frightened of them. Because it's yesterday's."` },
      ],
      iska: [
        { if: [LIT], say: `"Is that what she was saying, all those nine days? Odd says her lips never stopped." Sigga rubs her arms. "I don't want to know a word like that. I'd say it by accident, over the dough."` },
        { say: `"Is that a word? It sounds like something you'd say to a goat."` },
      ],
      word: [{ say: '', do: [{ cmd: 'ask sigga about iska' }] }],
      ring: [
        { if: [LIT], say: `"Marta's ring. It was always too big for her. I hope it fits you better. Keep it out of my dough."` },
        { say: `"The Elder's ring? Brass, and loose on her. She turns it with her thumb when she's counting us."` },
      ],
      bottle: [
        { if: [LIT], say: `"Tova had every drop, Marta says, and made a face like a cat in the rain. That's how you know it's medicine."` },
        { say: `"Runa's black stuff? Keep it in your coat. Don't let Halla see it; she'll want to sell it."` },
      ],
      flint: [
        { if: [LIT], say: `"Halla gave you her flint? She'd not have given her own mother that flint."` },
        { say: `"Halla's flint? She's worn it round her neck since midwinter like a wedding ring."` },
      ],
      tarn: [
        { if: [AMULET], say: `"Fenn came in for flour, and said thank you. I didn't know he had it in him. Somebody says you fetched him something off the ice."` },
        { say: `"Fenn's tarn. Don't go out on it. His wife went through it, when I was small. He's never once said her name to me."` },
      ],
      north: [
        { if: [THAW], say: `"You came back down it. I'd have put money on you not coming, and I'd have lost it gladly."` },
        { if: [TOLD], say: `"North? Past the gate? Nobody goes up there, and nobody comes down." She looks at you, and starts wrapping a loaf. "You'll take bread."` },
        { say: `"There's nothing north but the barrow and the tarn, and past them nothing anybody goes to."` },
      ],
      wight: [
        { if: [BROKEN], say: `"They've sat down, Toke says, all along the roads. I said a prayer for them. I don't know any prayers, so it was mostly about bread."` },
        { say: `"Marta says the dead out there don't lie still. Ours do. That's what the barrow stone is for, and that's all I want to know about it."` },
      ],
      kneeler: [
        { if: CAME, say: `"She came out of Marta's hearth in the middle of supper, with the little one in her arms, and Tova saw the ring before any of us. I'd made eleven loaves that morning, out of habit." Sigga is quiet a moment. "One was for him, it turns out."` },
      ],
      ember: [{ if: CAME, say: '', do: [{ cmd: 'ask sigga about kneeler' }] }, { say: `"A coal from Marta's hearth, in a box? My grandmother had a story about a coal that knew its way home. I thought it was only a story."` }],
      sheep: [
        { if: [since('farm.stray')], say: `"Four! Gorm told me. He told everybody. I think he told the well."` },
        { say: `"Gorm's ewes? Three left, and he counts them when he thinks nobody's looking."` },
      ],
      amulet: [{ say: '', do: [{ cmd: 'ask sigga about tarn' }] }],
      gap: [{ say: '', do: [{ cmd: 'ask sigga about north' }] }],
      sledge: [{ say: '', do: [{ cmd: 'ask sigga about ragna' }] }],
      grain: [{ say: '', do: [{ cmd: 'ask sigga about gorm' }] }],
      bandit: [{ say: '', do: [{ cmd: 'ask sigga about gorm' }] }],
      dog: [{ say: '', do: [{ cmd: 'ask sigga about toke' }] }],
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask sigga about tova' }] }],
    },
    shrug: [
      { if: [LIT], say: `"Now there's a thing I've never been asked," says Sigga, and plainly means to go and ask somebody else.` },
      { say: `Sigga thinks about it, shaping dough that will not rise. "No," she says. "Nobody's said a word about that, and they've said a word about everything else."` },
    ],
    menu: [
      ask('sigga', 'The fires', 'hearth'),
      ask('sigga', 'The dough', 'dough', [COLD]),
      ask('sigga', 'The Elder', 'elder'),
      ask('sigga', "Odd's girl", 'tova'),
      ask('sigga', 'Eldmark', 'eldmark'),
      ask('sigga', 'Work', 'work'),
    ],
  },

  // Two of Hollowmere's children, kept indoors until the winter broke.
  girl: {
    id: 'girl',
    name: 'The girl',
    nouns: ['girl'],
    spec: { size: 0.72, skin: 'skin', hair: 'blond', hairStyle: 'long', tunic: 'red', legs: 'red', boots: 'fur', dress: true },
    look: 'A girl of eight or nine in a red wool dress, with snow to both elbows and the frown of a craftsman.',
    talk: [
      { if: [{ not: { flag: 'girl.met' } }], brief: true, say: `"It's the Elder," says the girl, without looking up from her work. "She doesn't know yet. You're not to tell her."`, do: [{ set: 'girl.met' }] },
      { brief: true, say: `"We weren't let out since autumn. Not once. Mother said the cold would have our noses." She packs another handful on. "It didn't get mine."` },
    ],
    topics: {
      snowman: `"The back has to be straighter," says the girl. "She never bends. I've watched."`,
      elder: `"Tova gave us the wool for its neck. It's a bit she knitted wrong." She considers. "It's all bits she knitted wrong."`,
      tova: `"She's not allowed out yet. She shouts what to do from the hall door."`,
      weather: `"It's warm," says the girl, in the snow, with blue hands, meaning every word.`,
      cup: `"We're not to touch it. Not even at the feast. Not even for a dare." She says this with the confidence of somebody who has been dared.`,
    },
    shrug: `"I'm busy," says the girl, kindly.`,
  },
  boy: {
    id: 'boy',
    name: 'The boy',
    nouns: ['boy'],
    spec: { size: 0.66, skin: 'skin', hair: 'brown', hairStyle: 'short', tunic: 'green', legs: 'leather', boots: 'fur' },
    look: 'A boy of six or so, in a tunic he has not grown into, holding two stones and waiting to be told where the eyes go.',
    talk: [
      { if: [{ not: { flag: 'boy.met' } }], brief: true, say: `The boy looks at your boots, and then all the way up at you. "Are you the Thane? Sigga says you made the fires go. Did it hurt?"`, do: [{ set: 'boy.met' }] },
      { if: [{ flag: 'boy.horse' }], brief: true, say: `"He's called Ear," says the boy, patting the front of his tunic. "Because of his ear."` },
      { brief: true, say: `"I'm doing the eyes," says the boy. It is clearly the most important job, and he has clearly been told so.` },
    ],
    topics: {
      snowman: `"It's going to have a broom," says the boy. "The Elder's got a broom. I've seen it."`,
      tova: `"She said I could have a name off her if I wanted. I've got one."`,
    },
    shrug: 'The boy considers the question, and holds up a stone instead.',
  },

  // Odd's girl. Until the hearth is lit she lies on the pallet in the hall (the room has her as a thing there).
  tova: {
    id: 'tova',
    name: 'Tova',
    nouns: ['tova', 'girl'],
    busy: [{ if: [FEAST], say: 'Tova is asleep, and the furs go up and down. You let her be.' }],
    spec: { size: 0.7, skin: 'skin', hair: 'brown', hairStyle: 'long', tunic: 'cream', legs: 'cream', boots: 'fur', dress: true, collar: 'fur' },
    look: 'A girl of about seven, sitting on the edge of the bed on the far side of the hearth with a fur round her shoulders, looking at everything as if she had been away.',
    lookWhen: [
      { if: [{ flag: 'tova.gave' }, { not: { flag: 'winter.broken' } }], look: 'A girl of about seven, by the hearth, with two needles and nothing on them, looking round the hall for something else to knit.' },
      { if: [{ knows: 'word:sol' }], look: 'A girl of about seven, by the hearth, with a lump of purple wool in her lap and two needles going at it like somebody killing a snake.' },
    ],
    talk: [
      { if: [{ flag: 'hall.feast' }], brief: true, say: 'Tova is asleep: properly asleep, with her mouth shut and her fists up by her face. Every so often somebody comes and looks at her breathing, and goes away again.' },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `"You came back the long way," says Tova, with her mouth full. "The box came back the short way. I told them you would. Nobody listens to me."` },
      {
        if: [{ knows: 'word:sol' }, { flag: 'hall.wiped' }, { not: { flag: 'tova.gave' } }, { not: { flag: 'winter.broken' } }],
        say: `Tova holds up a length of purple knitting with more than the usual number of edges. "It was Marta's muffler," she says. "Now it's yours. It's got a hole for your head. That was a mistake, but it works."`,
        do: [{ set: 'tova.gave' }, { give: 'muffler' }, { run: 'wrapIn', arg: 'muffler' }, { score: 2, id: 'tova.muffler' }, { say: `She makes you bend down, and puts it over your head herself, and winds the rest round twice, and tucks the end in, hard.\n\n"Marta says it's a long way north," she says. "I don't know how far a long way is."` }],
      },
      { if: [{ not: { flag: 'tova.n' } }], say: `"Have you got a name?" says Tova.\n\nYou tell her you have not. She accepts this at once, as a thing that can be mended.\n\n"Then you're Biscuit," she says.`, do: [{ set: 'tova.n', to: 1 }] },
      { if: [{ flag: 'tova.n', is: 1 }], say: `"Biscuit was wrong," says Tova. "I thought about it. You're Door. Because you came in by it."`, do: [{ set: 'tova.n', to: 2 }] },
      { if: [{ flag: 'tova.n', is: 2 }], say: `"Not Door." She studies you. "Wolf."\n\nYou point out that you are not a wolf.\n\n"Big Wolf," says Tova, conceding the point.`, do: [{ set: 'tova.n', to: 3 }] },
      { if: [{ flag: 'tova.n', is: 3 }], say: `"Marta says I'm to stop. I said you hadn't got one, and everybody has to have one, and she said it wasn't mine to give." Tova lowers her voice. "My da's Odd. So you can be Even. Don't tell her."`, do: [{ set: 'tova.n', to: 4 }] },
      { if: [{ flag: 'home.cup' }, { flag: 'tova.gave' }], say: `"Hello, Even," says Tova. "You kept it on. Marta says it's the worst knitting that ever went north of the gate and came back." She considers. "She said it like it was good."` },
      { if: [{ flag: 'home.cup' }], say: `"Hello, Even," says Tova. "I finished the muffler while you were gone. It's got a hole for your head. That was a mistake, but it works."` },
      { say: `"Hello, Even," says Tova, when Marta is not listening. When Marta is listening she says "Thane", with great dignity, and then spoils it.` },
    ],
    topics: {
      name: `"Tova. Everybody knows that. It's you that hasn't got one."`,
      elder: `"She had her hand on me the whole time. Da says. I don't remember it." Tova thinks. "I remember it was a very long breath."`,
      odd: `"He talks to the forge. I asked him what about. He said iron."`,
      weather: `"I was going to say something," says Tova. "At midwinter. I had my mouth open for it." She frowns. "It's gone."`,
      muffler: [
        { if: [{ flag: 'tova.gave' }, { has: 'muffler' }], say: `Tova looks at the muffler on you, critically, the way Odd looks at a blade. "It's better on," she says.` },
        { if: [{ knows: 'word:sol' }], say: `Tova holds up a length of purple knitting, which has more than the usual number of edges. "It's a muffler. It was Marta's muffler. Now it's going to be a muffler again, but worse."` },
        { say: `"Marta's got a purple one. She said I could learn on it. I don't think she knew what I'd need it for."` },
      ],
      hearth: `"That's your side and this is mine," says Tova. "The fire's in the middle. It's fair."`,
      bed: `"That's your side and this is mine," says Tova. "The fire's in the middle. It's fair."`,
      cup: `"Nobody drinks it. I asked why and everybody said a different thing, so nobody knows."`,
      iska: `"Marta said one word over and over, Da says, all the time I was asleep. I asked her what it was. She said never you mind." Tova considers. "So I don't."`,
      word: [{ say: '', do: [{ cmd: 'ask tova about iska' }] }],
      dog: [{ if: [ASH], say: `"Toke's dog is called Grey Biscuit," says Tova. "Toke says she's called Ash. Toke's wrong."` }],
    },
    shrug: [{ if: [THAW], say: `"I don't know," says Tova. "I haven't got to that one yet."` }, { say: `"I don't know," says Tova. "I've been asleep."` }],
    menu: [
      ask('tova', 'The long breath', 'elder'),
      ask('tova', 'Her knitting', 'muffler', [{ knows: 'word:sol' }]),
      ask('tova', 'What she was going to say', 'weather'),
      // The one thing here that can only be said in the player's own words.
      { label: 'Tell her a name...', say: 'my name is ', prefill: true, if: [{ flag: 'tova.n' }, { not: { flag: 'tova.told' } }] },
    ],
  },

  marta: {
    id: 'marta',
    name: 'Elder Marta',
    // The one word, over and over, with no space between: to be heard from close by.
    hears: [{ s: 'whisper', every: [15, 15], vol: 0.5, half: 46, if: [{ at: ['hall'] }, COLD, { not: { flag: 'marta.stopped' } }] }],
    nouns: ['elder', 'woman'],
    spec: { skin: 'skin', hair: 'white', hairStyle: 'long', tunic: 'grey', legs: 'grey', boots: 'leather', dress: true, collar: 'purple' },
    specWhen: [{ if: [{ any: [{ flag: 'marta.unwound' }, THAW] }], spec: { collar: undefined } }],
    look: 'Marta Coldhand, Elder of Hollowmere: tall, thin, and very straight in the back, with a muffler of purple wool that is the only colour about her. She sits on a stool by the pallet with one hand flat on the furs. Now and then her lips move, without a sound you can catch.',
    busy: [{ if: [{ flag: 'marta.stopped' }, COLD], say: 'Marta does not say anything. She is looking at the flint in your hand.' }],
    lookWhen: [
      { if: [THAW], look: 'Marta Coldhand, Elder of Hollowmere: tall, thin, and very straight in the back. She has lost the muffler somewhere and does not seem to miss it.' },
      { if: [FEAST], look: 'Marta Coldhand, Elder of Hollowmere: tall, thin, and very straight in the back, still on her stool by the pallet, with one hand on the furs. It goes up and down with them.' },
      { if: [LIT], look: 'Marta Coldhand, Elder of Hollowmere: tall, thin, and very straight in the back, with her mending in her lap. She has the look of somebody who has slept, once, and means to be sparing with it.' },
      { if: [{ flag: 'marta.stopped' }], look: 'Marta Coldhand has both her hands on the girl, and is looking at you. Her lips are still.' },
      { if: [{ knows: 'word:iska' }], look: 'Marta Coldhand, Elder of Hollowmere: tall, thin, and very straight in the back, on a stool by the pallet with one hand flat on the furs. Her lips move. You know the word.' },
    ],
    talk: [
      // The night the hearth is lit, with everybody in the hall.
      { if: [{ flag: 'hall.feast' }], brief: true, say: `"Let them shout," says Marta. She is still on the stool, though there is no need for it now, with her hand on the furs, feeling them go up and down. "They've been quiet long enough." Her eyes are on the open door, and the cold coming in at it.` },
      // The feast for the thaw. What she has to say is said when the Thane sits down.
      // Once the cup is drunk, she tells what became of the woman, without being asked.
      { if: [{ flag: 'home.cup' }, ...CAME, { not: { flag: 'marta.told' } }], say: SHE_CAME, do: [{ set: 'marta.told' }] },
      { if: [{ flag: 'hall.thaw' }, { flag: 'home.cup' }], brief: true, say: `"Eat," says Marta. "There'll be work tomorrow. There always is."` },
      { if: [{ flag: 'hall.thaw' }, { flag: 'home.sat' }], brief: true, say: `Marta is eating, and does not look up from her bowl.` },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `"Sit down, Thane," says Marta, from the far end of the table, without looking up. "You're in everybody's way, standing there."` },
      // First meeting, if it was not at the inn.
      {
        if: [{ not: { flag: 'marta.met' } }],
        say: `The woman on the stool looks at you, and only at you, for long enough that you start to feel the cold again.\n\n"Who would miss you?" she says.\n\nYou have no answer to that.\n\n"Good," she says.`,
        do: [{ set: 'marta.met' }, { cmd: 'talk elder' }],
      },
      {
        if: [{ quest: 'hearth', max: 1 }],
        say: `"This is Tova, Odd's girl. She took the lung-cold on midwinter night." She says it flatly, the way you would read out a list of stores. "There's a herb-wife called Runa, down the south road past the old watchtower, who makes a black stuff for what the cold does to people. It's there and back in a day, if the wolves are busy elsewhere. I want you to bring me a bottle of it."\n\nYou ask why nobody from the village has gone.\n\n"Toke can't draw his bow, and Gorm would be no use to me dead. I don't mean to lose anybody this winter." She looks at you, and there is nothing in her face at all. "There's nobody in Hollowmere I can spare. You, I can spare."\n\nHer lips move once, without a sound you can catch. A cold goes through the hall like a door left open, and the frost feathers on the walls grow by a hair.`,
        do: [{ run: 'home', arg: 'runa' }, { run: 'mark', arg: 'runa' }, { quest: 'hearth', stage: 2 }, { score: 5, id: 'hearth.start' }, { note: "Runa's steading is marked on your map." }],
      },
      { if: [{ quest: 'hearth', is: 2 }, { has: 'flint' }], say: `"Runa is down the south road, past the old watchtower," says Marta, without looking up. "Go on, now."` },
      { if: [{ quest: 'hearth', is: 2 }], say: `"Runa is down the south road, past the old watchtower," says Marta, without looking up. "Halla will see you have a flint for the way. Go on, now."` },
      { if: [{ flag: 'marta.stopped' }, COLD], brief: true, say: `Marta does not say anything. She is looking at the flint in your hand.` },
      { if: [{ flag: 'hall.laid' }, COLD], say: '', do: [{ cmd: 'give flint elder' }] },
      { if: [{ quest: 'hearth', is: 3 }, { flag: 'hall.bottle' }], say: `Marta's eyes go to the bottle on the table, and back to the girl. Her lips go on moving.` },
      { if: [{ quest: 'hearth', is: 3 }], say: `Marta sees the bottle. She does not reach for it. She keeps her hand where it is, flat on the furs over the girl's chest.\n\n"Put it on the table," she says.` },
      {
        if: [{ quest: 'message', is: 1 }],
        say: `You tell her. Marta Coldhand says nothing for the space of three breaths, which for her is a long speech. "Not dead," she says at last. "No. He wouldn't be. He never did anything he was expected to." She goes behind the high seat, and comes back with one grey glove. "I made him a pair, forty years ago, and never sent them. He'll only want the one now. Don't tell him I kept it."`,
        do: [{ give: 'glove' }, { quest: 'message', stage: 2 }, { run: 'mark', arg: 'ivar' }],
      },
      {
        // The morning after: the second part of the story begins.
        if: [LIT, { quest: 'north', max: 0 }],
        say: `There is smoke from every roof, and frost on the inside of the shutters all the same. Marta is looking at it.\n\n"It's still the coldest winter anyone can remember," she says. "It's colder every day. I can count, Thane. One hearth doesn't mend that." Her eyes go to the bed on the far side of the fire, where Tova is pretending to be asleep. "Next winter will be colder than this one. She'll be eight." She turns round. "Go up past Gorm's to the tarn, at the top of the valley, and ask Fenn why. He'll tell you it's my fault. He'll be half right."`,
        do: [{ quest: 'north', stage: 1 }, { score: 2, id: 'north.start' }, { set: 'goal.fenn', to: 'tarn' }, { note: 'The tarn is marked on your map.' }],
      },
      { if: [{ flag: 'boy.laid' }, { not: THAW }], say: `"He has the place," says Marta. "Under Tova's blanket. He weighed nothing."` },
      { if: [{ flag: 'boy.home' }, { not: THAW }], brief: true, say: `Marta has not taken up her mending again. "We'll take him up to the barrow in the morning, all of us," she says. "Tova says he's to keep the blanket. I said he could."` },
      // The reavers with the sledge want her asked.
      {
        if: [{ flag: 'bier.asked' }, { not: { flag: 'bier.yes' } }, { not: { flag: 'bier.fought' } }],
        say: `You tell Marta about the sledge, and the old reaver with his hand on it, and what he wants.\n\nMarta puts her mending down. "What name did he give?"\n\nYou tell her: Ragna.\n\n"Ragna Toft." She says it as if she had not said it in a long time. "Two roofs from the well. She went over the pass with a reaver when I was small, and her father burned everything she'd left behind, in the square, so the whole valley could watch." She picks the mending up again, and does not sew. "It's Sigga's bakehouse now, the Toft house."\n\nFor a while she says nothing at all.\n\n"Reavers who'd sit a fortnight in the snow sooner than walk in without asking," she says. "I didn't know there were any." She bites off a thread. "Tell him the ford, at first light, and the spears left on the far side. The barrow stone won't move for her: it takes the whole village leaning on it, and there's not enough of the village that remembers her kindly. But the Toft stone is by the barrow door, and there's room under it. Odd and I will carry the stones."`,
        do: [{ set: 'bier.yes' }, { set: 'bounty.news', to: ' Marta says they may bring her to the ford at first light, with their spears left on the far side, and she can lie under the Toft stone by the barrow door.' }],
      },
      { if: [{ flag: 'bier.yes' }, { not: { flag: 'bier.gone' } }, { not: { flag: 'bier.fought' } }], say: `"The ford, at first light, and the spears on the far side," says Marta. "Go and tell him. He's sat in the snow long enough."` },
      { if: [...WAITING, { flag: 'bier.light' }, { not: { flag: 'bounty.done' } }], say: `"They're at the ford," says Marta. "I've been down. He won't bring her over without you. He says it was you that asked for her."` },
      { if: OWED, say: `"First light," says Marta. "I'll be there. Then I'll pay you."` },
      { if: [...WAITING, { not: { flag: 'bounty.done' } }], say: `"First light," says Marta. "At the ford. I'll be there, and so will you."` },
      { if: [{ flag: 'bounty.done' }], say: 'Marta looks up from her mending, and reads the answer in how you are standing.', do: [{ run: 'bountyPay', arg: 'Elder Marta' }] },
      { if: [{ quest: 'north', is: 1 }, { not: { flag: 'bounty.room' } }], say: `"I sent you to the tarn to ask Fenn why. It's up past Gorm's." Marta bites off a thread. "If you'd sooner be paid than told, I've other work for a Thane. Ask."` },
      { if: [{ quest: 'north', is: 2 }, { not: { flag: 'bounty.room' } }], say: `"He's told you it's somewhere you'd sooner not go." Marta bites off a thread. "It always is. Go when you're fit to, not before. If you want work meanwhile, ask."` },
      { if: [{ quest: 'north', min: 3, max: 6 }, { not: { flag: 'bounty.room' } }], say: `"North, then." Marta does not look up from her mending. "Nobody has ever come back down that road. Be the first, Thane. Until you're ready, there's work here, if you ask for it."` },
      { if: [{ country: 'on' }, { not: { flag: 'bounty.room' } }], say: `"Thane." Marta does not look up from her mending. "You've the look of somebody with nothing to do. I had it myself for a while. It passes off."` },
      { say: `"Thane." Marta does not look up from her mending. "You have the look of someone with idle hands."`, do: [{ run: 'bountyOffer', arg: 'Elder Marta' }] },
    ],
    topics: {
      ivar: [
        { if: [{ quest: 'message', is: 1 }], say: '', do: [{ cmd: 'talk elder' }] },
        { if: [THAW, { flag: 'ivar.told' }], say: `"He came down the day the snow went off the road," says Marta. "He'd been told, I gather." She looks at you, and you cannot tell what she thinks of you. "He sits there. I let him."` },
        { if: [{ flag: 'ivar.told' }], say: `"You told him." Marta does not look up. "I asked you one thing." She sews to the end of the seam. "What did he say?"\n\nYou tell her: that his knees would have to be told.\n\n"His knees," says Marta. "They always did have opinions."` },
        { if: [{ quest: 'message', is: 3 }], say: `"It fitted, did it?" Marta looks at the fire for some time. "If his knees ever mend, there's a chair by this hearth." She does not say whose.` },
        { if: [{ quest: 'message', is: 2 }], say: `"You have the glove. Take it to him. And remember what you're not to tell him."` },
        { say: `"A hunter. He went north forty years ago, and a bear had him, or so the trappers said." Her face gives nothing away.` },
      ],
      sigga: `"Sigga bakes. She'll tell you so herself, and everything else besides."`,
      kneeler: [SIT_FIRST, { if: CAME, say: SHE_CAME }, { if: [{ flag: 'sol.said' }, THAW], say: `"A ring like that one," says Marta. "I know a little more than I did about a broom. That will have to do me."` }],
      chest: [{ if: CAME, say: SHE_CAME }],
      boy: [
        SIT_FIRST,
        { if: CAME, say: SHE_CAME },
        { if: [{ flag: 'boy.laid' }], say: `"He has the place. We took him up, all of us, under Tova's blanket; he weighed nothing."` },
        { if: [{ flag: 'boy.home' }], say: `"In the morning," says Marta. "All of us."` },
        { say: `"Which boy? Hollowmere has a few, and every one of them is in somebody's way."` },
      ],
      ember: [
        SIT_FIRST,
        { if: [...CAME, { not: { has: 'ember' } }], say: SHE_CAME },
        { if: [LIT], say: `"A coal knows its own hearth. Breathe on it, and it'll bring you back to this one. One, and what you can carry. Don't waste it."` },
      ],
      stop: [
        { if: [{ flag: 'hall.laid' }, COLD, { not: { flag: 'marta.stopped' } }, { quest: 'hearth', is: 3 }, { knows: 'word:iska' }], say: '', do: [{ cmd: 'give flint elder' }] },
        { if: [COLD, { knows: 'word:iska' }], say: `"If I stop, she breathes out," says Marta. "And there is nothing in this hall to breathe in by." Her lips move again.` },
        { if: [COLD], say: `"Stop what?" says Marta. Her lips go on moving.` },
        { say: `"I did," says Marta. "Once. It was enough."` },
      ],
      tova: [
        { if: [FEAST], say: `"Asleep." Marta does not take her hand off the furs. "Breathing in and out, like anybody. Let her."` },
        { if: AFTER, say: `"She's mending, and she's loud about it. She has named the bellows, the hearth and you, and none of you asked."` },
        { say: `"She's seven years old. She took the lung-cold at midwinter, and she is no worse than she was." Marta's hand does not move on the furs. "There's nothing more to tell than that."` },
      ],
      barrow: [
        { if: CAME, say: SHE_CAME },
        { if: [{ flag: 'boy.laid' }, THAW], say: `"He has the place. We took him up, all of us, under Tova's blanket; he weighed nothing." Marta looks at the fire. "It was swept for more than him. There's room beside him yet, and I sweep it. It isn't for you or me to say that nobody's coming."` },
        { if: [{ flag: 'sol.said' }, THAW], say: `"I went up the morning the wind changed, and swept as far as the stone. They'll open it for me in the spring, and I shall do the rest. It isn't for you or me to say that nobody's coming."` },
        { if: [LIT], say: `"They open it for me spring and autumn. I've swept one place in it for forty years, with nobody in it. The Elder before me swept it for fifty. She didn't know who for." Marta looks at the fire. "I don't either. I sweep it."` },
        { say: `"It's where we put our dead. I don't intend to have it opened this winter."` },
      ],
      hearth: [
        { if: [FEAST], say: `"It took," says Marta. She is looking at it, not at you, and her hand has not left the furs.` },
        { if: AFTER, say: `"It burns. I sit by it of an evening and do nothing at all, which I haven't done in forty years. I find I'm rather good at it."` },
        { if: [{ flag: 'hall.tried' }, COLD], say: `"You saw what it does." She does not look at the hearth. Her lips go on moving.` },
        { if: [{ flag: 'hall.laid' }, COLD], say: `"You've laid it well," says Marta. "It won't take." Her lips move.` },
        { say: `"It's dead. Light it, and it lies down like all the others." Her lips move.` },
      ],
      fenn: [
        { if: [LIT], say: `"Clever, rude, and older than he has any right to be. He taught me my letters, one winter, me and Runa. I was quicker than she was." It does not sound like a boast. It sounds like something she has had cause to be sorry for.` },
        { say: `"Clever, rude, and older than he has any right to be. He's down at the inn with the rest of them. Ask him yourself, some other winter."` },
      ],
      runa: [
        { if: [LIT], say: `"Her stuff did what she said it would. Tell her so, if you pass. Not from me."`, do: [{ set: 'sent.stuff' }] },
        { if: [{ flag: 'runa.met' }], say: `"And she had something to say about me, I expect." Her lips go on moving. "Don't tell me what."` },
        { say: `"She lives down the south road, past the old watchtower. She was born under one of these roofs and found it too loud. She'll know who sent you. Let her say what she likes."` },
      ],
      work: [
        { if: [{ any: [FEAST, { flag: 'hall.thaw' }] }], say: `"Work." She almost smiles. "Not tonight."` },
        // She pays for what is finished, and that is not until the old reaver's mother is under her stone.
        { if: [...OWED, { flag: 'bier.light' }], say: `"They're at the ford, and he won't bring her over without you. See her home first," says Marta. "Then I'll pay you."` },
        { if: OWED, say: `"First light," says Marta. "At the ford. When she's under her stone, I'll pay you."` },
        { if: [{ flag: 'bounty.done' }], say: `"You have the look of someone who has come to be paid."`, do: [{ run: 'bountyPay', arg: 'Elder Marta' }] },
        // Once the year goes round, there is only what people truly want.
        { if: [{ country: 'on' }, { not: { flag: 'bounty.room' } }], say: '', do: [{ run: 'country', arg: 'Elder Marta' }] },
        { if: [LIT], say: `"Work." She almost smiles. "There's never any shortage."`, do: [{ run: 'bountyOffer', arg: 'Elder Marta' }] },
        { if: [{ quest: 'hearth', min: 3 }], say: `"When she's breathing," says Marta, "ask me again."` },
        { say: `"You have your work already: a bottle, from down the south road." She looks at you. "And I have nothing to pay you with that you'd want."` },
      ],
      village: [
        { if: [THAW], say: `"There are eleven roofs, and I've known every soul under them since they were born. I lost none of them this winter."` },
        { say: `"There are eleven roofs in Hollowmere, and I've known every soul under them since they were born. I don't intend to lose any of them this winter."` },
      ],
      ragna: [
        { if: [{ flag: 'bier.buried' }], say: `"She's under the Toft stone. I go past her on the way up to sweep." Marta threads her needle. "I didn't like her, you know. I was too small to like anybody that loud."` },
        { if: [{ flag: 'bier.asked' }], say: '', do: [{ cmd: 'talk elder' }] },
        { say: `"There was a Ragna once. Not for a long time."` },
      ],
      wolf: `"They're a nuisance. Toke was dealing with them, until one of them dealt with Toke."`,
      name: [
        { if: [LIT], say: `"Marta. They call me Coldhand. They've called me that since I was nine years old." She looks at the hand. "Nobody remembers why. I do."` },
        { say: `"Marta. They call me Coldhand. You may call me Elder."` },
      ],
      elder: `"That's me. It has been for forty winters."`,
      word: [
        { if: [LIT], say: `"Fenn taught us our letters off that stone by the tower, Runa and me. Runa traced it and said it tasted of nothing. I traced it, and that night the milk froze in the pail." She looks at the fire. "I was nine. I never said it again. Not till midwinter, with the child going out of the world in front of me and nothing else in my hand." Her mouth is a line. "I could count, Thane. I knew what it was costing, by the second day. I could not stop."` },
        { if: [{ knows: 'word:iska' }], say: `"I don't know what you mean," says Marta, and her lips are still for exactly as long as it takes her to say it.` },
        { say: `"Words are the hermit's trade, not mine. Ask him."` },
      ],
      ring: [
        { if: [LIT], say: `"It's an old word, Thane. There hasn't been one in Hollowmere since before this hall was built. The Elder keeps a ring by for when there is." She looks at your hand, and then at her own, which is thinner without it. "The Elder before me gave me that ring and a broom. You can have the ring."` },
        { say: `"It's brass. It was the Elder's before me, and hers before that." She turns it with her thumb. It is loose on her.` },
      ],
      thane: [
        { if: [LIT], say: `"It means the village feeds you, and you bleed for the village. It's not a good bargain. It's the only one I have, and you took it."` },
        { say: `"There hasn't been one in Hollowmere since before this hall was built. It isn't a thing a person asks for."` },
      ],
      broom: `"It's birch. I've worn out eleven of them."`,
      cup: [
        { if: [{ flag: 'home.cup' }], say: `"Yours. It has been for longer than either of us has been alive. Don't ask me how that works. I only see it filled."` },
        { say: `"It was the last Elder's to see filled, and the one's before her. I asked her once who for. She didn't know. She saw it filled all the same." Marta looks down the table at it. "So do I."` },
      ],
      bench: [
        { if: [{ flag: 'home.cup' }], say: `"Sit where you like. You'll sit there. People do sit in their own place."` },
        { say: `"Nobody sits at that end. I couldn't tell you why. I only know I'd sooner you didn't."` },
      ],
      rhyme: `"I don't sing."`,
      muffler: [
        { if: [{ flag: 'tova.gave' }, { has: 'muffler' }], say: `Tova looks at the muffler on you, critically, the way Odd looks at a blade. "It's better on," she says.` },
        { if: [{ knows: 'word:sol' }], say: `"It was coming unravelled anyway," says Marta. You have never seen anything about her that was coming unravelled.` },
        { say: `"My mother dyed the wool. It's the last of it." She does not say anything else about it.` },
      ],
      weather: [
        { if: [THAW], say: `"The wind changed in the night. I woke because of the eaves." Marta looks at the shutters, which have no frost on them. "I didn't expect to live to hear that."` },
        { if: [LIT], say: `"It's colder every day. One hearth doesn't mend that, and I can count."` },
        { say: `"It's winter. We've had winters before."` },
      ],
      north: [{ if: [{ quest: 'north', min: 5 }], say: `"You've been up it." She does not ask what is there.` }, { say: `"There's a road north out of this valley that nobody takes. It goes to a gate. Ask Fenn; he's wanted to go up it since before I was born."` }],
      wild: [
        { if: [{ flag: 'winter.broken' }], say: `"Past the ridge and the river it's nobody's country. Trappers, reavers, and the dead, who have stopped. Somebody will have to dig."` },
        { say: `"Past the ridge and the river it's nobody's country. Trappers, reavers, and the dead, who don't stay where they're put any more. Nobody out there buries anybody. The ground's too hard for a spade."` },
      ],
      bandit: [
        { if: [{ flag: 'thieves.farm' }], say: `"Gorm's three? Gorm's three now, it seems. He'll be robbed blind at halves, and he knows it, and he whistles going past my door."` },
        { say: `"They took Gorm's seed grain, two nights after the fires went. A valley with one chimney smoking looks like a valley with nobody left to mind it."` },
      ],
      wight: [
        { if: [{ flag: 'winter.broken' }], say: `"Sat down, Toke says, where they stood." Marta looks toward the door. "Somebody will have to dig, out there, when the ground lets them. It won't be me."` },
        { say: `"Out there nobody buries anybody. The ground won't take a spade, and the dead don't stay where they're put." She looks toward the door, and the barrow beyond it. "Ours do. They lie behind a stone it takes the whole village to move. That is what the stone is for."` },
      ],
      eldmark: `"A town of forty roofs, three days off, when it was anywhere. It thinned. I was a girl when the last of them came through here going south." She does not look up from her mending. "Not all of them went as far as anywhere."`,
      sol: [{ if: [{ knows: 'word:sol' }], say: `"The sun's name." Marta looks at the fire, which is standing up very straight. "Don't say it in here. Don't say anything of that kind in here, ever."` }],
      gap: [{ if: [{ quest: 'north', min: 4 }], say: `"You've been up it." She does not ask what is there.` }, { say: `"Fenn's gate. Ask Fenn. He's wanted to go up that road since before I was born, and he'll be glad of somebody to be angry with about it."` }],
      tree: [{ if: [{ flag: 'seen.hangtree' }, { flag: 'tree.cut' }, { not: { flag: 'tree.cold' } }], say: `"You cut them down." Marta's needle stops. "Good. That wanted doing, whoever they were."` }, { if: [{ flag: 'seen.hangtree' }], say: `"Reavers' country. I've heard what hangs in that tree." Marta's needle stops. "I don't want it told me in my own hall."` }, { say: `"Trees I can't help you with. Toke knows the woods."` }],
      iska: [
        { if: [BROKEN], say: `"She said it for three hundred winters, Fenn says." Marta's needle stops. "I managed nine days. I've stopped being proud of the nine days."` },
        { if: [LIT], say: `"I said it for nine days. I'll not say it again, and I'll thank you not to say it in this hall." She looks at the hearth, which burns. "It does what it says. That's the worst thing about it."` },
        { say: '', do: [{ cmd: 'ask elder about word' }] },
      ],
      veth: [{ if: [{ knows: 'word:veth' }], say: `"The one on the ridge." Marta does not look up. "I never put my hand on that stone. One was enough."` }],
      orun: [{ if: [{ knows: 'word:orun' }, { not: { flag: 'fenn.told' } }], say: `"Fenn will want to know where you found it. Tell him before you tell me. He's waited longer."` }],
      odd: [
        { if: [LIT], say: `"At his forge, telling the iron about it. He'll tell her when he's finished telling the iron. He was always that way round."` },
        { say: `"He sits on my step because I won't have him in. He'd take her hand, and she'd feel how cold his is." She looks at the furs. "And so would he."` },
      ],
      halla: [
        { if: [THAW], say: `"She waters the ale. I've known for thirty years. I let her."` },
        { if: [LIT], say: `"Asleep, I hope. She'll not thank me for saying it, but nobody in this valley did more than Halla this winter. Not me. Not you."` },
        { say: `"Halla has kept one fire alive nine days, a stick at a time. When this is over I'll owe her more than this village has."` },
      ],
      toke: [
        { if: [since('ash.home')], say: `"His dog's home, I'm told. Good. A hunter without a dog talks to himself, and Toke has nothing to say."` },
        { say: `"He went into the pinewood after wolves, he says." She bites off a thread. "Toke never went after a wolf in his life without his dog."` },
      ],
      dog: [{ say: '', do: [{ cmd: 'ask elder about toke' }] }],
      gorm: [
        { if: [FARM], say: '', do: [{ cmd: 'ask elder about bandit' }] },
        { if: [{ quest: 'stores', is: 2 }], say: `"He has his grain. He'll sow it, and something will eat it, and he'll sow it again. That's Gorm."` },
        { say: `"I told him he'd be no use to me dead. He took it as a kindness." She looks at the girl. "It wasn't, quite."` },
      ],
      grain: [{ say: '', do: [{ cmd: 'ask elder about bandit' }] }],
      sheep: [
        { if: [since('farm.stray')], say: `"Gorm's four. He came up to the hall to tell me. I said I could count to four. He said he'd not been sure he could."` },
        { if: [LIT], say: `"Gorm's three. I count them too, when I go past. I count everything."` },
      ],
      brekka: `"Brekka comes in at midsummer, sells her skins to Odd, insults Halla's ale, and goes. I like her very much. Don't tell her."`,
      reaver: [
        { if: RAGNA_HOME, say: `"Three of them stood at my ford at first light with no spears, and the oldest one cried, and didn't wipe it." Marta bites off a thread. "I've thought worse of reavers all my life. I shall have to think again, and I'm too old for it."` },
        { say: `"They took Gorm's seed grain, and they'd have the roofs off us if roofs would carry." Marta bites off a thread. "Every one of them was somebody's, once, somewhere that got too cold to keep. That doesn't make them less trouble. It makes them more."` },
      ],
      sledge: [{ say: '', do: [{ cmd: 'ask elder about ragna' }] }],
      bottle: [
        { if: [LIT], say: `"She had all of it. She made a face." Marta almost smiles. "Runa will want to hear about the face."` },
        { if: [{ quest: 'hearth', min: 3 }], say: `"Put it on the table." She does not look at it. Her lips go on moving.` },
      ],
      flint: [
        { if: [{ flag: 'hall.laid' }, COLD, { not: { flag: 'marta.stopped' } }], say: '', do: [{ cmd: 'give flint elder' }] },
        { if: [COLD], say: `"Halla's flint." Her lips go on moving between the words. "It won't take. Nothing takes."` },
        { say: `"Keep it. You've a better use for it than I have."` },
      ],
      tarn: [
        { if: [AMULET], say: `"Fenn came to the hall door and stood in it, and didn't come in, and said you'd fetched Asa's necklace off the ice. Then he went home." She sews. "It was the longest visit he's paid me in forty years."` },
        { say: `"Fenn's tarn. Don't walk on it. Asa did."` },
      ],
      dolmen: [
        { if: [{ knows: 'word:sol' }], say: '', do: [{ cmd: 'ask elder about sol' }] },
        { if: [TOLD], say: `"The Giant's Table is south, past the first wall: further than anybody from Hollowmere has walked in my lifetime." She looks at you. "Until presently."` },
      ],
      glove: [{ say: '', do: [{ cmd: 'ask elder about ivar' }] }],
      amulet: [{ say: '', do: [{ cmd: 'ask elder about tarn' }] }],
      menhir: [
        { if: [LIT], say: '', do: [{ cmd: 'ask elder about word' }] },
        { say: `"It's a stone. There are a great many of them." Her lips move.` },
      ],
      tower: [
        { if: [LIT], say: '', do: [{ cmd: 'ask elder about word' }] },
        { say: `"It's on the way to Runa's. Go past it."` },
      ],
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask elder about tova' }] }],
    },
    shrug: [
      { if: [THAW], say: `"Ask me at supper," says Marta. "I'll have forgotten I didn't mean to answer."` },
      { if: [LIT], say: `Marta looks at you over her mending until you begin to wish you had not asked.` },
      { if: [{ quest: 'hearth', min: 3 }], say: `"Not now," says Marta. Her lips go on moving.` },
      { say: `"I have a child to keep," says Marta. "Bring me that bottle, and then ask me what you like."` },
    ],
    menu: [
      { label: 'Hold out the flint to her', say: 'give flint elder', if: [{ flag: 'hall.laid' }, COLD, { not: { flag: 'marta.stopped' } }] },
      ask('elder', 'The girl', 'tova'),
      ask('elder', 'The hearth', 'hearth'),
      ask('elder', 'Runa', 'runa', [COLD]),
      ask('elder', 'The ring', 'ring', [LIT]),
      ask('elder', 'The barrow', 'barrow', [LIT]),
      ask('elder', 'The cup on the table', 'cup'),
      ask('elder', 'The old words', 'word', [LIT]),
      { label: 'Payment', say: 'ask elder about work', if: [COLD] },
      { label: 'Work for a Thane', say: 'ask elder about work', if: [LIT] },
    ],
  },

  odd: {
    id: 'odd',
    name: 'Odd the smith',
    // At his anvil, by day, now that there is a fire to work by: a few blows, and a wait for the iron.
    hears: [{ s: 'anvil', every: [70, 240], vol: 0.36, if: [{ at: ['village'] }, LIT, { night: false }] }],
    nouns: ['odd', 'man'],
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'bald', beard: true, tunic: 'grey', legs: 'leather', boots: 'fur', apron: 'leather' },
    look: 'A broad, bald man in a leather apron, sitting on the step of the hall with his hands hanging between his knees. A smith, by the forearms. He is not looking at anything.',
    lookWhen: [
      { if: [{ flag: 'hall.feast' }], look: "A broad, bald man in a leather apron, sitting on his daughter's bed." },
      { if: [{ flag: 'hall.thaw' }], look: 'A broad, bald man in a leather apron, at the long table with a horn the size of a bucket.' },
      { if: [LIT], look: 'A broad, bald man in a leather apron, red to the elbows with forge-light, hammering as if the iron owed him nine days and talking to it under his breath.' },
    ],
    talk: [
      { if: [{ flag: 'hall.feast' }], brief: true, say: `Odd is sitting on the edge of the bed with his daughter's foot in his hand, the way you would hold a tool you had thought was lost. He looks up at you. For once he has nothing to say about iron.` },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `"Thane," says Odd. He has brought his own horn, which is the size of a bucket. "Iron's the same, hot. People aren't. I've been thinking about that." It is, for Odd, a toast.` },
      {
        if: [{ not: { flag: 'odd.met' } }, COLD],
        say: `The man on the step starts talking before you have said anything.\n\n"My forge is cold," he says. "Iron's no good to anybody cold. People think you can hold a heat. You can't. You work it while it's in the metal, and then it's gone, and you've had what you're going to get. That's the trade." He looks at his hands. "That's the trade."`,
        do: [{ set: 'odd.met' }],
      },
      { if: [{ quest: 'hearth', is: 3 }, COLD], say: `"Cold iron goes brittle," says Odd. "You hit it cold, and it flies apart in your hand."` },
      {
        if: [LIT, { not: { flag: 'odd.thanks' } }],
        say: `"My forge is lit." Odd does not look up from it. Then he does, and counts twenty-five silver into your hand. "That's for the sword, if you bought it. If you didn't, buy it."
 He turns back to the fire. "Edge or mail, after, whenever you've silver. Each time costs more than the last. That's how iron is."`,
        do: [{ set: 'odd.thanks' }, { set: 'odd.met' }, { gold: 25 }],
      },
      { if: [THAW], say: `"Iron works sweeter since the wind changed. Don't ask me why. I only hit it." He jerks his head at the forge. "Edge or mail, whenever you've the silver."` },
      { if: [LIT, { not: { flag: 'odd.cheer' } }], say: `"My forge is lit." It is the most cheerful you have ever seen him, which is to say he very nearly looks at you. "Bring me a blade and silver and I'll put a better edge on it than it came with. Mail too."`, do: [{ set: 'odd.cheer' }] },
      { if: [LIT], say: `He jerks his head at the forge. "Edge or mail, whenever you've the silver."` },
      { say: `"I've a sword put by, if you want one. It's twenty-five silver, and the shield's fifteen. Leave the silver on the anvil." He does not look round. "I made them before the fires went. They're still good. Things keep, in the cold. That's the trouble with it."` },
    ],
    topics: {
      sword: `"It's iron, sharp on both sides and pointed at one end. Twenty-five silver, and it'll outlast you."`,
      shield: `"Limewood and hide, for fifteen silver. Stand behind it and most things bounce."`,
      hearth: [
        { if: [FEAST], say: `"Cold yet. I'll light it in the morning." Odd does not take his eyes off the bed. "It can wait a night. It's waited nine."` },
        { if: AFTER, say: `"It took the first spark like dry moss. Nine days I couldn't get it to hold a coal." He feeds it without looking, the way you would scratch a dog.` },
        { say: `"I've laid my fire every morning for nine days, and every morning it lies down." He opens one hand and closes it. "You can't hammer the cold out of a thing. You only break it."` },
      ],
      anvil: [
        { if: [LIT], say: `"It was my father's. He talked to it. I never did." He considers the forge. "I talk to that, now. Different thing."` },
        { say: `"It was my father's. He used to talk to it. I don't, and we get on better."` },
      ],
      steel: [
        { if: [LIT], say: `"That's tempering. You heat the edge till it's the colour of straw, quench it, and draw it back. Each time it comes out a little truer, and each time it's harder to better. Bring silver, and more of it each time."` },
        { say: `"Steel wants fire, and I've no fire to give it."` },
      ],
      hatchet: `"If you mean the one by the woodpile, I never saw it, and I don't want it back."`,
      work: `"I sell what I make. I don't hire."`,
      tova: [
        { if: [FEAST], say: `Odd only shakes his head. He has his daughter's foot in his hand, and he is not letting go of it to talk.` },
        { if: AFTER, say: `"She's named the bellows," says Odd. "I'm not to tell you what."` },
        { say: `"She's seven." He says nothing more for a while. "She was going to say something. She had her mouth open for it."` },
      ],
      elder: [
        { if: [LIT], say: `"I'd have held her myself, if I'd known how." Odd turns the iron over. "I'm glad I didn't know how."` },
        { say: `"Marta won't have me in the hall. She says I let the cold in with me." He looks at his hands. "She's right about that. I do."` },
      ],
      barrow: `"I make things to keep people out of the ground. I don't go looking in it."`,
      name: `"It's Odd." He lets that sit. "It's a name. It did for my father."`,
      rhyme: `"I make things," says Odd. "I don't sing about them."`,
      cup: `"That's horn. I don't work horn."`,
      ring: `"That's brass, and older than my grandfather's tongs. Somebody made it to last, and didn't put their mark on it."`,
      weather: [
        { if: [THAW], say: `"Thaw's hard on a roof and easy on a smith. I'll be making hinges till midsummer."` },
        { say: `"Things keep, in the cold," says Odd. "That's what's wrong with it."` },
      ],
      halla: [
        { if: [LIT], say: `"She brought me soup on that step, nine days, and never once asked how I was." He turns the iron. "Best woman in the valley."` },
        { say: `"She keeps a fire. Nine days." He looks at his hands. "I couldn't keep mine one morning."` },
      ],
      sigga: [
        { if: [LIT], say: `"She brings bread. I eat it now. She stands and watches me eat it, the way you'd watch a quench."` },
        { say: `"Sigga brings bread. I don't eat it. She brings it anyway."` },
      ],
      toke: [
        { if: [since('ash.home'), LIT], say: `"He brought his dog past the forge. She sat and watched the sparks as if she'd never seen fire. Maybe she hadn't, for a while."` },
        { if: [ASH], say: `"He's got his dog back?" Odd nods, slowly. "Good."` },
        { say: `"Toke's hand's bad. A bite goes bad in this cold. Iron's the same: a crack goes in further every day you leave it."` },
      ],
      gorm: [
        { if: [since('thieves.farm'), LIT], say: `"I'm making Gorm three spades. He wants them yesterday. That's three more pair of hands than he had."` },
        { if: [FARM], say: `"Gorm's taken them on? Then he'll be wanting spades."` },
        { say: `"Gorm's a good man and a bad farmer. He'd tell you so himself." Odd turns his hand over. "I'd have gone out with him, after his grain, if he'd asked. He didn't ask."` },
      ],
      fenn: `"Fenn taught me my letters. I made him a pen-knife. We're square."`,
      runa: [
        { if: [LIT], say: `"I said I'd shoe Runa's goat for nothing as long as I live. I'll do it. She'll make me."` },
        { say: `"Runa's stuff smells like a wet forge." He looks at nothing for a while. "If it works, I'll shoe her goat for nothing as long as I live."` },
      ],
      ragna: [
        { if: RAGNA_HOME, say: `"I carried the stones. The old one lifted more than I did, at his age. He knew how." Odd turns the iron over. "He'd done it before, somewhere."` },
        { if: [{ flag: 'bier.buried' }], say: `"I fetched her on a sled. Light as kindling. I put her under the Toft stone, and Marta stood by, and nobody else came."` },
        { if: [RAGNA_KNOWN], say: `"So I'm to carry stones for a woman I never met. I'll carry them."` },
      ],
      reaver: `"They buy nails off me when they've silver. They pay for what they take from a forge, I'll say that. You don't rob a man who can make you a worse knife."`,
      iska: [
        { if: [LIT], say: `"That's the word, is it." Odd turns the iron over and looks at it for a long time. "Don't say it near my forge. Iron remembers."` },
        { say: `"Words aren't my trade. You can't hammer a word."` },
      ],
      word: [{ say: '', do: [{ cmd: 'ask odd about iska' }] }],
      bottle: [
        { if: [LIT], say: `"She spat half of it down my shirt." Odd very nearly smiles. "Best shirt I own."` },
        { say: `"Runa's black stuff." He looks at it, and then away. "Give it to Marta. I can't be in there."` },
      ],
      flint: `"I made the steel for that flint, the year Halla married. It's good steel. Strike it like you mean it."`,
      wolf: [{ if: [{ flag: 'pinewood.clear' }], say: `"Quiet in the pinewood, Toke says. I don't go in the pinewood."` }, { say: `"I made Toke's arrowheads. They didn't help him."` }],
      dog: [{ say: '', do: [{ cmd: 'ask odd about toke' }] }],
      bow: `"Toke's yew. I put the nocks on her. She pulls to the left; he'll have told you. He tells everybody."`,
      thane: [{ if: [LIT], say: `"A Thane wants better iron than you've got. Bring silver."` }, { say: `"Never met one. Nobody has."` }],
      tarn: [
        { if: [AMULET], say: `"Fenn came to the forge and asked me to make him a nail. One nail. He stood and watched me make it." Odd shrugs. "Paid for it, too."` },
        { say: `"Fenn's water. It doesn't freeze right in the middle. I don't trust anything that doesn't freeze right."` },
      ],
      north: [
        { if: [THAW], say: `"You came back." He looks at you the way he would look at a blade out of the quench, for cracks. He does not find any. "Good."` },
        { if: [TOLD], say: `"North." He puts the hammer down. "Wear the mail. Not for show."` },
      ],
      wight: [
        { if: [BROKEN], say: `"Sat down, Toke says. Good. Iron rests too, if you let it cool slow."` },
        { say: `"Dead men in iron I never made." He thinks about it. "I'd like to see the iron. I'd not like to see them."` },
      ],
      kneeler: [{ if: CAME, say: `"Tova gave the boy her blanket. I made a pin for it, so it would stay." He says nothing else about it.` }],
      amulet: [{ say: '', do: [{ cmd: 'ask odd about tarn' }] }],
      gap: [{ say: '', do: [{ cmd: 'ask odd about north' }] }],
      sledge: [{ say: '', do: [{ cmd: 'ask odd about ragna' }] }],
      grain: [{ say: '', do: [{ cmd: 'ask odd about gorm' }] }],
      bandit: [{ say: '', do: [{ cmd: 'ask odd about gorm' }] }],
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask odd about tova' }] }],
    },
    shrug: [
      { if: [LIT], say: `Odd thinks about it while he works, and by the time the iron has gone dull he has plainly forgotten the question.` },
      { say: `"I talk about iron," says Odd, "and I've just about finished doing that."` },
    ],
    full: `"And carry it where?" Odd looks from %s to your pack and back. "Lighten that first. I sell iron. I don't sell mules."`,
    menu: [
      // His girl first: while she lies in the hall, he is a father before he is a shop.
      ask('odd', 'His girl', 'tova'),
      { label: 'The cold forge', say: 'ask odd about hearth', if: [COLD] },
      { label: 'Buy the iron sword (25 silver)', say: 'buy sword', if: [{ not: { has: 'sword' } }] },
      { label: 'Buy the round shield (15 silver)', say: 'buy shield', if: [{ not: { has: 'shield' } }] },
      { label: 'Buy the mail shirt (45 silver)', say: 'buy mail', if: [{ not: { has: 'mail' } }] },
      { label: 'Buy the steel longsword (60 silver)', say: 'buy longsword', if: [{ has: 'sword' }, { not: { has: 'longsword' } }] },
      { label: 'Sell a wolf pelt ({cost:odd.pelt} silver)', say: 'sell pelt', if: [{ has: 'pelt' }] },
      { label: 'Sell a bearskin ({cost:odd.bearskin} silver)', say: 'sell bearskin', if: [{ has: 'bearskin' }] },
      { label: 'Sell a silver bar ({cost:odd.bar} silver)', say: 'sell bar', if: [{ has: 'bar' }] },
      { label: 'Sell a spare trinket (12 silver)', say: 'sell trinket', if: [{ any: [{ has: 'token' }, { has: 'torc' }, { has: 'hearthstone' }, { has: 'brooch' }, { has: 'harefoot' }, { has: 'antlers' }] }] },
      { label: 'Sell back the sword (10 silver)', say: 'sell sword', if: [{ has: 'sword' }, { has: 'longsword' }] },
      { label: 'Sell back the mail (18 silver)', say: 'sell mail', if: [{ has: 'mail' }, { has: 'bearcloak' }] },
      { label: 'Buy a bag of nails ({cost:odd.nails} silver)', say: 'buy nails', if: [LIT] },
      { label: 'Buy a pick for stone ({cost:odd.tool} silver)', say: 'buy a pick', if: [LIT, { country: 'raise:pick' }] },
      { label: 'Buy a hatchet ({cost:odd.tool} silver)', say: 'buy a hatchet', if: [LIT, { country: 'raise:axe' }] },
      { label: 'Temper my blade ({temper.weaponCost} silver)', say: 'temper sword', if: [LIT] },
      { label: 'Temper my armour ({temper.armorCost} silver)', say: 'temper mail', if: [LIT, { any: [{ has: 'mail' }, { has: 'bearcloak' }] }] },
      { label: 'The forge', say: 'ask odd about anvil', if: [LIT] },
    ],
  },

  halla: {
    id: 'halla',
    name: 'Halla',
    nouns: ['halla', 'woman'],
    busy: [{ if: [FEAST], say: 'Halla is asleep on her feet at the back of the hall. You let her be.' }],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'long', tunic: 'green', legs: 'green', boots: 'leather', dress: true, apron: 'cream' },
    look: 'A big woman on a stool at the side of the fire, feeding it one stick at a time, the way you would feed a lamb that has stopped wanting to eat. Her eyes are red to the rims.',
    lookWhen: [{ if: [LIT], look: 'The innkeeper: a big woman with her sleeves rolled, who has plainly slept, and washed, and is enjoying both.' }],
    talk: [
      { if: [{ flag: 'hall.feast' }], brief: true, say: 'Halla, with no fire left to feed, is asleep on her feet at the back of the hall. Nobody wakes her. You do not either.' },
      { if: [{ flag: 'hall.thaw' }, { flag: 'home.sat' }], brief: true, say: `Halla fills your cup again as she passes, without stopping. "Drink up. There's more where that came from, for once."` },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `Halla is coming down the table with a jug. "Sit," she says. "Anywhere. There's room."` },
      {
        if: [{ not: { flag: 'halla.met' } }, COLD],
        say: `"Shut the door behind you, and don't stand in its light," says the woman by the fire, without turning round. "It doesn't like being watched." She puts a bowl in your hands. "Get that down you. It's mostly hot."\n\nYou ask how long it has been like this.\n\n"Nine days. On midwinter night every hearth in the valley lay down flat and went out, all at once. All but this one." She puts a stick on. "So I don't let this one out of my sight."\n\n"Nine days, Halla," says a man by the door, "and you've not slept once."\n\n"I've slept," says Halla. Nobody answers that.`,
        // What is needed for the road is handed over then and there: nobody is sent back for it.
        do: [{ set: 'halla.met' }, { heal: 6 }, { run: 'martaEnters' }, { cmd: 'talk to halla' }],
      },
      {
        if: [COLD, { quest: 'hearth', is: 1 }, { not: { flag: 'halla.flint' } }],
        say: `"That's you chosen, then," says Halla. She does not turn round. ${HER_FLINT}`,
        do: TRIED,
      },
      {
        if: [COLD, { quest: 'hearth', min: 2 }, { not: { flag: 'halla.flint' } }],
        say: `Halla has heard where the Elder sent you. She does not turn round. ${HER_FLINT}`,
        do: TRIED,
      },
      { if: [{ not: { flag: 'halla.met' } }], say: `"In, in, and shut the door behind you. Halla. This is the Kettle and Helm." She wipes the counter without looking at it. "Ale's a silver. So is stew. A red draught is {price:halla.potion}, a torch is {price:halla.torch}, and the bed is four a night, fleas included."`, do: [{ set: 'halla.met' }] },
      { if: [THAW], say: `"There was a drip off the eaves this morning. A drip! In this month!" Halla pushes a horn across the counter without being asked. "I don't know what you did, and I've decided I don't want to. Drink that."`, do: [{ heal: 6 }, { set: 'halla.horn' }] },
      { if: [LIT, { not: { flag: 'halla.slept' } }], do: [{ set: 'halla.slept' }, { heal: 4 }], say: `"I slept. A day and a night, they tell me. I'd forgotten what it was like." She pushes a horn of ale across the counter. "That one's on the house, Thane. Don't get used to it."` },
      { if: [LIT], say: `"Thane. Sit yourself down." Halla is already reaching for a horn.`, do: [{ heal: 4 }] },
      { say: `"Mind the door, and keep the warm in," says Halla. She puts a stick on. "There's stew for a silver, if you want it. It's mostly hot."` },
    ],
    topics: {
      hearth: [
        { if: [LIT], say: `"It burns by itself now. I still wake every quarter hour to feed it." Halla shrugs. "Give me a month."` },
        { say: `"One stick every quarter hour. Not two, or it smothers, and not a big one, because it can't lift it." She does not take her eyes off it. "See how it lies flat, as if there were a wind on it? There's no wind in here."` },
      ],
      ale: `"It's thin and it's sour, and it's a silver a horn. Nobody's complained twice."`,
      food: `"Barley, and whatever was slowest. It's a silver a bowl, and it's hot. Mostly."`,
      potion: `"Fenn brews them and I sell them. They're {price:halla.potion} silver, and they close a wound faster than is decent."`,
      torch: [
        { if: [LIT], say: `"It's pitch on a stick, and it's {price:halla.torch} silver."` },
        { say: `"Pitch on a stick, for {price:halla.torch} silver. They burn fine anywhere but in this valley."` },
      ],
      bed: [
        { if: [LIT], say: `"It's four silver. You'll sleep like the dead, which I say more carefully than I used to."` },
        { say: `"It's four silver a night. It's the one place in here nobody's in, because it's furthest from the fire."` },
      ],
      barrow: [{ if: CAME, say: `"We all went up. Marta said not this winter, and then she said yes."` }, { say: `"Where we'll all end up, if Marta lets us. She says not this winter."` }],
      elder: [
        { if: AFTER, say: `"She slept a day and a night in her chair, after. Nobody's said so to her, and nobody's going to."` },
        { say: `"She comes down once a day and counts us. She doesn't say anything. She looks at each one, and goes back up." Halla puts a stick on. "Don't ask her about the child."` },
      ],
      tova: [
        { if: AFTER, say: `"She was down here this morning telling my fire what its name is."` },
        { say: `"Odd's Tova. Marta's had her up at the hall since midwinter, under every fur in the village. Mine too. Nobody's seen her. Marta says she's not worse." She puts a stick on. "Nine days is a long time not to be worse."` },
      ],
      work: [
        // Told that once, there is what people have heard since the year began to go round.
        { if: [{ country: 'word' }, { flag: 'halla.rain' }], say: '', do: [{ run: 'gossip', arg: 'halla' }] },
        {
          if: [THAW],
          say: `"They say there's rain, up north. Rain! And trappers coming in with pelts and all their fingers. Brekka sent word that she's alive, which from Brekka is a love letter." Halla leans on the counter. "And there's talk of a bell stuck in a frozen mere, a long way east. I only pour the ale. I don't vouch for it."`,
          do: [{ set: 'halla.rain' }, { run: 'point', arg: 'bellmere' }, { run: 'mark', arg: 'brekka' }, { run: 'mark', arg: 'ivar' }],
        },
        {
          if: [LIT],
          say: `"Now there's a fire worth sitting by, people sit, and talk. There are three out in the wild who know that country better than anyone under a roof. Brekka the trapper. Old Ivar One-Glove, if the bears haven't finished what they started. And Runa, who you've met." She fills a horn. "If you mean to walk far out there, find one of them first."`,
          do: [{ run: 'mark', arg: 'brekka' }, { run: 'mark', arg: 'ivar' }, { note: 'Two more steadings are marked on your map.' }],
        },
        { if: [{ flag: 'ash.home' }, { quest: 'stores', min: 2 }], say: `"Gorm has his seed back, and Toke has his dog, and all of it came in at that door," says Halla. "It's only Marta wants anything now."` },
        { if: [{ flag: 'ash.named' }], say: `"Gorm there had his seed grain taken. Toke you've heard about." She puts a stick on. "And Marta's been looking for somebody she can spare." She glances at you, for the first time. "She found you, then."` },
        { say: `"Gorm there had his seed grain taken. Toke lost his dog the night the fires went: Ash, a grey bitch with the best nose in the valley. He went into the pinewood after her two nights later, and came back with his hand like that, and he's not said a word about her since." She puts a stick on. "And Marta's been looking for somebody she can spare." She glances at you, for the first time. "She found you, then."`, do: [{ set: 'ash.named' }, { set: 'wolves.news', to: ' Halla says his dog went out the night the fires went, and never came back: a grey bitch called Ash.' }] },
      ],
      name: `"Halla. Everybody here will tell you I water the ale. I do. It needs it."`,
      cup: [
        { if: [{ flag: 'home.cup' }], say: `"I'd filled it again before you'd put it down. My hand did it. Thirty years I've moved that cup out of people's way, and I never thought to fill it twice in a night."` },
        { say: `"I fill it. Feast-days, first thing, before anybody else's: the best I have, as my grandmother did. What was in it from the last feast goes back in the cask, because nobody drank it and I'm not throwing good ale on the floor." She glances round. "Don't tell Marta about the cask."` },
      ],
      chest: `"That's for lodgers. Put in it what you like and take it out when you like. Nobody in this village steals, and anybody who started would have to carry it out past me."`,
      flint: [
        { if: [LIT], say: `"Keep it. I never want to strike that thing again as long as I live."` },
        // Asked for by name, before it has been handed over: it is handed over.
        { if: [COLD, { quest: 'hearth', min: 2 }, { not: { flag: 'halla.flint' } }], say: '', do: [{ cmd: 'talk to halla' }] },
        { say: `"It's a flint, and it makes a spark well enough. The spark was never the trouble."` },
      ],
      fenn: [
        { if: [LIT, { not: { any: [{ knows: 'flame' }, { has: 'tomeFlame' }] } }], say: `"Back at his tarn. He left a book behind. It's about sheep. I think it was meant as a remark. The one for making fire is on his table, he says, and anybody can have it."`, do: [{ run: 'point', arg: 'tarn' }] },
        { if: [LIT], say: `"Back at his tarn. He left a book behind. It's about sheep. I think it was meant as a remark."` },
        { say: `"In the corner with his books, complaining about the light. He walked in from the tarn the second day with a sack on his back. I thought it was food."` },
      ],
      runa: `"She was born here. She brews a black stuff that puts back what the cold takes out of you. The red draughts are Fenn's, whatever she tells you."`,
      toke: [
        { if: [since('ash.home')], say: `"He's got his dog back. He came in for a bone for her, and paid for it, and smiled at me. I didn't know where to look."` },
        { if: [ASH], say: `"He's got his dog back, they say. I've put a bone by."` },
        { if: [LIT, { quest: 'wolves', is: 2 }], say: `"Out in the pinewood, where he'd sooner be. Nine nights on my floor with his hand in a rag, and he thanked me for the floor."` },
        { if: [LIT], say: `"Out in the pinewood. His dog went out the night the fires went, and didn't come back. Ash, he called her: a grey bitch with the best nose in the valley. He went in after her, and came back with his hand like that, and he's not said a word about her since."`, do: [{ set: 'ash.named' }, { set: 'wolves.news', to: ' Halla says his dog went out the night the fires went, and never came back: a grey bitch called Ash.' }] },
        { say: `"Over there, with his hand in a rag. He's slept on my floor nine nights and drunk nothing, and every time that door opens he looks up." She puts a stick on. "His dog went out the night the fires went, and didn't come back. Ash, he called her. A grey bitch with the best nose in the valley. He went into the pinewood after her two nights later, and came back with his hand like that. He's not said a word about her since."`, do: [{ set: 'ash.named' }, { set: 'wolves.news', to: ' Halla says his dog went out the night the fires went, and never came back: a grey bitch called Ash.' }] },
      ],
      reaver: `"They drink here now and then, the ones from the near passes. They pay, with other people's silver, and they don't start anything, because I'd stop serving them." Halla wipes the bar. "Eldmark folk, some of them, or their children. You can tell by how they say Hollowmere, as if it were a long word."`,
      bandit: [
        { if: [since('thieves.farm'), LIT], say: `"Gorm's three? Up at the farm. He's teaching the big one to milk, and the ewes have opinions."` },
        { if: [FARM, LIT], say: `"Gorm's three? Gone up to the farm with him."` },
        { if: [{ flag: 'thieves.farm' }], say: `"Gorm's three? Sitting by my door, eating my bread, and Gorm paying for it. Don't ask me how that came about. I know exactly how it came about."` },
        { say: `"The ones that took Gorm's grain? Not regulars. Regulars know better than to rob a man whose ale I pour."` },
      ],
      eldmark: `"Before my time, mostly. My grandmother said they came through a family a winter, going south, with everything they had on their backs, for longer than she could count. Then there weren't any more of them to come."`,
      wight: `"Not in here, they don't. Ask Runa. She lives out among them."`,
      odd: [
        { if: AFTER, say: `"Hammering. You can hear it from here, all day. Nine days of quiet, and now that." She does not sound as if she minds.` },
        { say: `"On the hall step, nine days, and he won't come in for soup. I take it out to him. He eats it, so he's not dead, whatever he looks like."` },
      ],
      sigga: [
        { if: AFTER, say: `"Baking. The whole square smells of it. I've lost two customers to her already this morning."` },
        { say: `"Out at her board in the cold, making bread that won't rise. I've told her to come in. She says the dough needs company."` },
      ],
      gorm: [
        { if: [FARM], say: '', do: [{ cmd: 'ask halla about bandit' }] },
        { if: [since('quest:stores', 2)], say: `"He has his grain back. He drank a horn to it, and went home to look at it."` },
        { if: [{ quest: 'stores', is: 2 }], say: `"He has his grain back. That's the first time he's looked up in nine days."` },
        { say: `"In the corner with his head in his hands. Robbed of his seed grain, and laughed at while it was done, and that's the part he minds." She puts a stick on.` },
      ],
      grain: [{ say: '', do: [{ cmd: 'ask halla about gorm' }] }],
      ulf: [
        {
          if: [{ quest: 'bench', is: 1 }],
          say: `You tell Halla that Ulf is sorry about the bench.\n\nShe stops wiping the cup in her hand. "Sorry," she says. "Is he." She looks at the long bench by the fire, which has one leg paler than the other three. "That was my father's bench. He can come and say it himself, with the price of a leg in his hand." She goes back to the cup. Then, without turning round: "Has he still got the cask?"\n\nYou say that he has.\n\n"Good," says Halla. "I hope he drinks all of it."`,
          do: [{ quest: 'bench', stage: 2 }, { score: 3, id: 'bench.done' }],
        },
        { if: [{ quest: 'bench', is: 2 }], say: `"Don't," says Halla. "I'm still deciding whether to forgive him, and you'll only make me decide."` },
        { say: `"Ulf." Halla puts a stick on, harder than it needs. "I don't serve him. Ask me why, and I'll show you a bench."` },
      ],
      bench: [{ if: [{ quest: 'bench', min: 1 }], say: '', do: [{ cmd: 'ask halla about ulf' }] }],
      ragna: [
        { if: RAGNA_HOME, say: `"I sent a jug down to the ford, for after. They drank it standing, the three of them, and gave me the jug back washed." Halla shakes her head. "Reavers! I've had regulars thirty years who never washed a jug."` },
        { if: [RAGNA_KNOWN], say: `"Ragna Toft. My mother remembered the fire in the square: everything the girl owned, on a heap, and her father with the torch, and nobody said a word." Halla wipes the counter. "Nobody's said a word for fifty years, by the sound of it."` },
        { say: `"Ragna? Not a name I've poured for."` },
      ],
      iska: [
        { if: [THAW], say: `"I don't know what you did up there, and I've decided I don't want to," says Halla. "I'm sticking to that."` },
        { if: [LIT], say: `"Don't." Halla holds up a hand. "Whatever it is, I don't want it said in here. I fed that fire nine days on the strength of not knowing."` },
        { say: `Halla puts a stick on. "Don't go saying words like that near my fire."` },
      ],
      word: [{ say: '', do: [{ cmd: 'ask halla about iska' }] }],
      thane: [
        { if: [LIT], say: `"Thane." Halla tries the word. "In here it means a horn on the house the first night, and paid for after."` },
        { say: `"That's a word out of my grandmother's stories. They always came to a bad end, and the ale was always free."` },
      ],
      ring: [{ if: [LIT], say: '', do: [{ cmd: 'ask halla about thane' }] }, { say: `"The Elder's brass ring? She's had it forty years and never once taken it off to wash a pot."` }],
      bottle: [
        { if: [LIT], say: `"Runa's stuff worked, then. I'll never hear the end of it, and she lives a day off."` },
        { say: `"Runa's? She'll have told you the red draughts are hers." Halla sniffs. "Fenn brews them. Ask him."` },
      ],
      wolf: [
        { if: [{ flag: 'pinewood.clear' }], say: `"Quiet, Toke says, in the pinewood. He sounds disappointed."` },
        { say: `"Toke says two, in the pinewood. Toke says a good deal about that wood, and nothing about his dog."` },
      ],
      dog: [{ say: '', do: [{ cmd: 'ask halla about toke' }] }],
      tarn: [
        { if: [AMULET], say: `"Fenn came in and paid for a horn, and drank it, and said nothing at all for an hour. That's the happiest I've ever seen him."` },
        { say: `"Fenn's tarn. He walks up and down the shore of it every morning like a man waiting for a boat."` },
      ],
      north: [
        { if: [THAW], say: `"You came back. I filled a horn for you every night you were gone, and poured it back in the cask in the morning." She looks along the counter. "Don't tell Marta that either."` },
        { if: [TOLD], say: `Halla fills a horn and pushes it at you. "That's on the house. Come back and pay for the next one."` },
        { say: `"North's the barrow, and the tarn, and then nobody goes."` },
      ],
      kneeler: [
        { if: CAME, say: `"Out of Marta's hearth, Tova says, at supper, with the boy in her arms. I dropped a jug. The woman never said a word to any of us." Halla wipes a clean cup. "I carried the lantern up to the barrow, in the morning. He weighed nothing. Odd carried him."` },
      ],
      brekka: `"Brekka comes in at midsummer and tells me my ale's thin. I tell her her skins stink. We've been friends thirty years."`,
      ivar: [
        { if: [THAW, { flag: 'ivar.told' }], say: `"Sitting by Marta's hearth like a man who's been asked, and drinking her ale, not mine. I'm not offended. I'm a little offended."` },
        { say: `"Ivar One-Glove? He drank in here forty years ago, when he had two gloves to take off. Marta never once came in while he was here. Draw your own conclusions; I did."` },
      ],
      weather: [
        { if: [THAW], say: `"A drip off my eaves. I keep going out to look at it."` },
        { if: [LIT], say: `"Colder every night, fires or no fires. I've started charging for the seat nearest the hearth."` },
        { say: `"Cold. It's always cold here. This is a different kind." She puts a stick on.` },
      ],
      ember: [{ if: CAME, say: '', do: [{ cmd: 'ask halla about kneeler' }] }, { say: `"A coal in a box? Marta gave you that?" Halla looks at you differently. "Breathe on it gently. Coals are like customers: they come back if you're civil."` }],
      village: `"Eleven roofs, and every one of them drinks here, and three of them pay."`,
      anvil: [{ say: '', do: [{ cmd: 'ask halla about odd' }] }],
      amulet: [{ say: '', do: [{ cmd: 'ask halla about tarn' }] }],
      gap: [{ say: '', do: [{ cmd: 'ask halla about north' }] }],
      sledge: [{ say: '', do: [{ cmd: 'ask halla about ragna' }] }],
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask halla about tova' }] }],
    },
    shrug: [
      { if: [LIT], say: `"Ask somebody who goes out," says Halla. "Everything I hear comes in through that door, and that hasn't."` },
      { say: `Halla puts a stick on, and does not answer. You are not sure she heard you.` },
    ],
    full: `"You'll rattle," says Halla, looking at your pack. "Put something down first. There's a chest by the bed for lodgers, and the floor is free."`,
    menu: [
      { label: 'A horn of ale (1 silver)', say: 'buy ale' },
      { label: 'A bowl of stew (1 silver)', say: 'buy food' },
      { label: 'A red draught ({cost:halla.potion} silver)', say: 'buy potion' },
      { label: 'A pitch torch ({cost:halla.torch} silver)', say: 'buy torch', if: [{ not: { has: 'torch' } }] },
      { label: 'A pane of window glass ({cost:halla.pane} silver)', say: 'buy glass', if: [{ settle: 'n:1' }, { not: { has: 'pane' } }] },
      { label: 'A length of cloth ({cost:halla.cloth} silver)', say: 'buy cloth', if: [{ house: 'any' }] },
      { label: 'The bed for a night (4 silver)', say: 'sleep bed' },
      ask('halla', 'The fire', 'hearth'),
      ask('halla', "Odd's girl", 'tova', [COLD]),
      ask('halla', 'Toke', 'toke', [{ quest: 'wolves', max: 1 }, { not: { has: 'dog' } }]),
      ask('halla', 'Fenn and his books', 'fenn', [{ not: { any: [{ knows: 'flame' }, { has: 'tomeFlame' }] } }]),
      ask('halla', 'What people are saying', 'work'),
      ask('halla', 'Ulf is sorry about the bench', 'ulf', [{ quest: 'bench', is: 1 }]),
    ],
  },

  fenn: {
    id: 'fenn',
    name: 'Old Fenn',
    nouns: ['fenn', 'man'],
    spec: { skin: 'skin', hair: 'white', hairStyle: 'bald', beard: true, tunic: 'grey', legs: 'grey', boots: 'leather', dress: true, cloak: 'grey' },
    look: 'The oldest person you have ever seen, in a grey robe, with a white beard to his belt and ink on every finger. He looks at you as if you were a footnote.',
    lookWhen: [
      { if: [{ any: [FEAST, { flag: 'hall.thaw' }] }], look: 'The oldest person you have ever seen, in the warm, with a book open and one hand flat on the page to keep the bread off it.' },
      { if: [COLD], look: 'The oldest person you have ever seen, in the corner of the inn furthest from the door, with a sack of books for a seat and one open on his knee. He looks at you as if you were a footnote.' },
      { if: [{ quest: 'errand', max: 1 }], look: 'The oldest person you have ever seen, on his knees on the shore in the snow, looking out at something in the ice. He has ink on every finger. He does not explain.' },
    ],
    talk: [
      { if: [FEAST], brief: true, say: `"I can see the print," says Fenn. He is holding a book out at arm's length to the light of the hearth. "That is what a fire is for. The shouting is a side effect."` },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `"I came for the bread," says Fenn. There is a book open beside it, and he has not turned the page since you came in. "The company is incidental."` },
      {
        if: [{ not: { flag: 'fenn.met' } }, COLD],
        say: `"You're in my light," says the old man in the corner, though what light there is comes from behind him. "Fenn. Yes, the hermit. I am here for the fire and not for the company; do not confuse the two. Nine days I've had with nothing to do but think, and I've thought of nothing I like." He turns a page. "If you can read, I brought the books worth saving, and they cost silver. There's a singed one on my table at the tarn, if the damp hasn't had it. Take it. I never liked it."`,
        do: [{ set: 'fenn.met' }, { run: 'point', arg: 'tarn' }],
      },
      { if: [{ quest: 'errand', is: 1 }, { has: 'amulet' }], say: `"Is that..." He has gone very still. "You have it. You actually have it." He holds out a hand that is not quite steady.` },
      {
        // The sum. Said on the shore, where he looks at what the ice kept; or indoors, once he has it back.
        if: [{ quest: 'north', is: 1 }, { quest: 'errand', max: 1 }],
        say: `"So you're the Thane," he says, getting up slowly and with a great deal of complaint. "Hollowmere goes without one longer than anybody can remember, and when it gets one at last, it has less history than a snowflake. I taught Marta Coldhand her letters. I should have taught her sums."\n\nHe jabs a finger at you. "One child, one word, one room, and every fire in a valley out in a night. Now: every winter of my life has been colder than the one before it, and I have had eighty-odd of them. Do the sum."\n\nYou do it. He watches you do it.\n\n"Something bigger than a child," says Fenn. "Further off than a room. Held longer than anybody could who has to stop for breath. North, there's a gate across the old road. I've looked sixty years for one stone, everywhere but up that road, because the men on the gate have been dead longer than anybody remembers, and nobody has told them. Past it, the wind stops. When I was a boy it stopped a week past the gate. Now you can stand on the gate and see where." He lets that sit. "The last Thane went up that road, the songs say. None of the songs has the Thane come home."\n\nHe looks out at the ice again. "There's a word the dead can't stand. It's under the Giant's Table, it only shows itself at night, and it's in the south, which is the wrong way entirely. These things are always arranged like that. I was going to go for it. That was the spring I was going to go." He turns his back on you. "Go on, then. You're in my light."`,
        do: [{ quest: 'north', stage: 2 }, { set: 'fenn.met' }, { set: 'goal.fenn', to: false }, { set: 'goal.dolmen', to: 'dolmen' }, { score: 3, id: 'north.fenn' }, { run: 'study', arg: 20 }, { note: "The Giant's Table is marked on your map." }],
      },
      {
        if: [{ quest: 'north', is: 1 }],
        say: `"So you're the Thane," he says, not getting up. "Hollowmere goes without one longer than anybody can remember, and when it gets one at last, it has less history than a snowflake. I taught Marta Coldhand her letters. I should have taught her sums."\n\nHe jabs a finger at you. "One child, one word, one room, and every fire in a valley out in a night. Now: every winter of my life has been colder than the one before it, and I have had eighty-odd of them. Do the sum."\n\nYou do it. He watches you do it.\n\n"Something bigger than a child," says Fenn. "Further off than a room. Held longer than anybody could who has to stop for breath. North, there's a gate across the old road. I've looked sixty years for one stone, everywhere but up that road, because the men on the gate have been dead longer than anybody remembers, and nobody has told them. Past it, the wind stops. When I was a boy it stopped a week past the gate. Now you can stand on the gate and see where." He lets that sit. "The last Thane went up that road, the songs say. None of the songs has the Thane come home."\n\nHe looks at the amulet on its nail by the window. "There's a word the dead can't stand. It's under the Giant's Table, it only shows itself at night, and it's in the south, which is the wrong way entirely. These things are always arranged like that. I was going to go for it. That was the spring I was going to go." He picks up his book. "Go on, then. You're in my light."`,
        do: [{ quest: 'north', stage: 2 }, { set: 'fenn.met' }, { set: 'goal.fenn', to: false }, { set: 'goal.dolmen', to: 'dolmen' }, { score: 3, id: 'north.fenn' }, { run: 'study', arg: 20 }, { note: "The Giant's Table is marked on your map." }],
      },
      {
        // Told where ORUN's stone is before the word has been ended: what the stone showed, and what he makes of it.
        if: [{ knows: 'word:orun' }, { not: { flag: 'winter.broken' } }, { not: { flag: 'fenn.stone' } }, { not: { flag: 'fenn.told' } }],
        say: `You tell him where the stone was.\n\n"On the far side of the gate." Fenn sits down. You have not seen him do that before. "Of course it was. Sixty years, and everywhere a man can walk, and the one road I never went up, for the sake of a row of dead men with spears." He is silent for some time. "I said I should be annoyed. I find I am mostly old."\n\nThen he has the rest out of you: what the word showed you there, the footprints going on up the road under the snow, and the fine grey lines of old snow laid over them, more than you could count. He does not write any of it down.\n\n"A line of snow a winter," he says at last. "That is how the ice in my tarn keeps its years. Somebody walked up that road a very long time ago, and did not walk back." He looks at the window, north. "Go and see where they stop. Then come and tell me that too. I find I want to know, and I find I'm too old to go."`,
        do: [{ set: 'fenn.stone' }, { run: 'study', arg: 30 }],
      },
      {
        if: [{ flag: 'winter.broken' }, { flag: 'fenn.stone' }, { not: { flag: 'fenn.told' } }],
        say: `You tell him where the footprints stopped: the hollow at the end of the road, and the hands flat on the snow.\n\nHe does not write any of it down.\n\n"Three hundred winters, by that snow," he says at last. "Give or take. Without a breath between. Marta managed nine days of it, and it very nearly killed her." He looks at the window. "I know a little about not being able to leave a thing where it lies. I should not care to do it for three hundred."`,
        do: [{ set: 'fenn.told' }, { score: 5, id: 'north.told' }, { run: 'study', arg: 60 }],
      },
      {
        if: [{ flag: 'winter.broken' }, { knows: 'word:orun' }, { not: { flag: 'fenn.told' } }],
        say: `You tell him where the stone was.\n\n"On the far side of the gate." Fenn sits down. You have not seen him do that before. "Of course it was. Sixty years, and everywhere a man can walk, and the one road I never went up, for the sake of a row of dead men with spears." He is silent for some time. "I said I should be annoyed. I find I am mostly old."\n\nThen he has the rest out of you: the footprints, and the fine grey lines of old snow over them, more than you could count; the hollow; the hands flat on the snow. He does not write any of it down.\n\n"Three hundred winters, by that snow," he says at last. "Give or take. Without a breath between. Marta managed nine days of it, and it very nearly killed her." He looks at the window. "I know a little about not being able to leave a thing where it lies. I should not care to do it for three hundred."`,
        do: [{ set: 'fenn.told' }, { score: 5, id: 'north.told' }, { run: 'study', arg: 60 }],
      },
      { if: [{ quest: 'north', is: 3 }], say: `"You have it. I can tell: you keep your mouth shut like a man carrying a full cup." Fenn does not look up. "Don't say it in here. My eyes are old. Go north and say it to people who need telling."` },
      { if: [{ quest: 'errand', is: 1 }], say: `"My amulet is still in the ice, I notice, and you are still standing here."` },
      { if: [{ not: { flag: 'fenn.met' } }, { quest: 'errand', max: 1 }], say: `"You're in my light," says the old man, without getting up off his knees or looking round. "Fenn. Yes, the hermit. No, I'm not lonely."`, do: [{ set: 'fenn.met' }] },
      { if: [{ not: { flag: 'fenn.met' } }], say: `"Shut the door, you're letting the weather in." He does not look up. "Fenn. Yes, the hermit. No, I'm not lonely."`, do: [{ set: 'fenn.met' }] },
      { say: `"Well? I have four hundred books to get through and one lifetime, most of it used."` },
    ],
    topics: {
      weather: [
        { if: [{ quest: 'north', is: 1 }], say: '', do: [{ cmd: 'talk to fenn' }] },
        { if: [BROKEN], say: `"There's wind. From the north, with snow in it that lands. I stood in my doorway this morning and let it into the house. I've not done that in sixty years."` },
        { if: [TOLD], say: `"Do the sum again, if you've forgotten it. I'm not doing it twice."` },
        { say: `"Colder than last winter, which was colder than the one before. I keep a book of it. It is the dullest book I own, and the only one that frightens me."` },
      ],
      barrow: `"A grave. A big one, and well kept. Marta sweeps it. Ask her what for and she'll tell you: the floor."`,
      menhir: [
        { if: [{ knows: 'word:orun' }, { not: { flag: 'fenn.stone' } }, { not: { flag: 'fenn.told' } }, { not: FEAST }, { not: { flag: 'hall.thaw' } }], say: `"You have found it. I can see it on you." He puts the book down. "Where?"`, do: [{ cmd: 'talk fenn' }] },
        { if: [{ knows: 'word:orun' }], say: `"West ridge. The old watchtower. The Giant's Table. And one on the wrong side of a gate, as I now know."` },
        { say: `"Two stones near this valley still hold their words: one on the west ridge, one by the old watchtower. There are others, further off. There is one I never found."` },
      ],
      word: [
        { if: [LIT], say: `"VETH opens, and pushes. ISKA stills. Each lives in a stone, and each tires the tongue: speak one and you must wait before it will come to you again." He looks at you over the book. "Unless you are past needing breath."` },
        { say: `"Old words, cut in standing stones. Nobody can teach you one. You read it off the stone or you go without. There's one by the old watchtower and one on the west ridge." He turns a page. "I taught two little girls their letters off the one by the tower, one winter, because it was nearer than my hut. I've had sixty years to wonder whether that was wise."` },
      ],
      tarn: [
        {
          if: [{ quest: 'errand', is: 0 }],
          say: `"Forty years ago my wife went through that ice. Her amulet came up the next winter and froze in where you can see it, right in the thin middle, and I've looked at it every day since. Nine days I have not, sitting in that inn." He does not look at you. "I can't reach it. Nothing heavier than a hare can cross there. Unless the ice were made to freeze harder; and there's a word for that, as this valley has cause to know. Bring me the amulet, and I'll give you Light. You'll want it, in the dark places."`,
          do: [{ quest: 'errand', stage: 1 }, { score: 2, id: 'errand.start' }],
        },
        { if: [{ quest: 'errand', is: 2 }, THAW], say: `"It will be water in a week or two." Fenn turns a page. "I have not seen it be water since I was seventy. I may go down and look."` },
        { if: [{ quest: 'errand', is: 2 }], say: `"It's only ice now. Forty years I went down to that shore every morning, to look at one bright thing I couldn't reach." Fenn turns a page. "I shall have to find something else to do with my mornings. I'm told that is what books are for."` },
        { if: [{ knows: 'word:iska' }], say: `"Thin in the middle. It wouldn't hold you unless something froze it harder." He looks at you over the top of the book. "And you have the word for it now. Don't stand there telling me so. Go and say it."` },
        { say: `"Thin in the middle. It wouldn't hold you unless something froze it harder. ISKA would, if you had it. The stone that holds ISKA stands by the old watchtower, out past the ford."` },
      ],
      amulet: [
        { if: [{ has: 'amulet' }], say: `"Give it here. Please." It is the first time you have heard him say please, and possibly the first time he has.` },
        { if: [{ quest: 'errand', is: 2 }, COLD], say: `"In my pocket." He puts his hand over it. "Where I can't see it and can have it. After forty years of the other way about, I find I prefer it."` },
        { if: [{ quest: 'errand', is: 2 }], say: `"On the nail by the window, where the light gets at it. I had it in my pocket, and I kept taking it out." He does not look that way. "Asa would say it was a waste of a good necklace to hang it on a nail. She'd be right. She generally was."` },
        { say: `"Silver, with a moonstone. Hers. It's out in the middle of the tarn, where I can see it and can't have it."` },
      ],
      hearth: [
        { if: [LIT], say: `"Mine burns. Yours burn. Don't expect me to be astonished; I had worked it out by the third day, and nobody asked me."` },
        { say: `"Mine went out with the rest. I have a theory about why, and no intention of saying it aloud in a room with eleven frightened people in it."` },
      ],
      tome: [
        { if: [{ not: { any: [{ knows: 'flame' }, { has: 'tomeFlame' }] } }], say: `"Mend is fifteen silver, Frost twenty, Ward twenty-five. The singed one on the table in my hut is free; I never liked it. The door's not locked. Who would come?"`, do: [{ run: 'point', arg: 'tarn' }] },
        { say: `"Mend is fifteen silver, Frost twenty, Ward twenty-five. And don't only throw them at wolves. A spell does to a thing what the thing lets it do. Go and find out what lets it."` },
      ],
      light: `"A small spell and a kind one. I don't sell it. I give it, to people who do me a kindness."`,
      flame: [
        { if: [{ knows: 'flame' }], say: `"Loud, showy, effective. It burns wolves, and it also burns wood, and it dries what's wet and thaws what's frozen, and nobody ever thinks of that until they've been cold all night beside a heap of sticks."` },
        { say: `"Loud, showy, effective. It's on the table in my hut. Read it before you need it, not after."`, do: [{ run: 'point', arg: 'tarn' }] },
      ],
      frost: `"It slows what it strikes. It also keeps meat, and puts a floor on water, and lays a fire down flat, which I don't advise in company. Twenty silver."`,
      mend: `"It closes wounds. It isn't particular whose, or what in: I've had a chair on that spell for thirty years. Fifteen silver."`,
      ward: `"It halves what hits you, for a little while, and that includes the wind. Twenty-five silver."`,
      magic: `"There are two kinds worth the name. Spells, which you learn from books and pay for in breath: Flame, Frost, Mend, Light, Ward. And the old words, which you learn from stones and pay for in waiting."`,
      wife: `"Asa. She laughed at everything, me most of all. Forty years." He turns a page he has not read.`,
      cup: `"The oldest thing in Hollowmere isn't the barrow. It's that cup. Not the horn, which is new every few lifetimes: the habit. People who never knew whose it was have filled it for longer than anybody has kept count." He sniffs. "I have never been so annoyed by a piece of kindness in my life."`,
      thane: [
        { if: [{ flag: 'fenn.told' }], say: `"An old word. Whoever the valley sent, when a thing had to be gone and seen to. The last one went before that village had a hall, and now I know where. The song was right." He turns a page. "I shall have to be civil to songs."` },
        { say: `"An old word. Whoever the valley sent, when a thing had to be gone and seen to. The last one went before that village had a hall, and nobody wrote down where. I have looked. There's a song that says north. Songs say north about everything."` },
      ],
      ring: `"The Elder's brass ring? It is older than the office. I asked three Elders whose it was. I got the same answer three times, which was a look."`,
      gap: [
        { if: [{ flag: 'gate.open' }], say: `"They went in, you say. All together, and shut nothing behind them." He writes something down. "Nobody ever came to relieve them. I suppose you did."` },
        { say: `"It's two towers and a row of dead men. I got within a bowshot, at thirty. They turned their heads, all together. I found I had business at home."` },
      ],
      north: `"A road, a gate, and past it a place where the wind stops. I have that from six books and one liar, and they agree, which the books never do."`,
      veth: `"Open. Away. Make room. It's cut into the stone on the west ridge, west of the barrow, above the pinewood. It will knock a wolf off its feet, and open what is frozen shut, and make a way through what will not move aside."`,
      iska: [
        { if: [LIT], say: `"You've seen what it does, when somebody won't stop saying it." He turns a page. "Said once, it stops a thing where it stands: a wolf, a man, a river for a breath or two. Long enough to walk past. Not long enough to be clever."` },
        { say: `"Stillness. It stops a thing where it is: a wolf, a river for a breath or two, snow in the air. And the going has to be taken out of the thing and put somewhere." He looks at Halla's flat little fire. "Hold a hand out the next time you hear it said, and feel which way the warmth goes."` },
      ],
      sol: [
        { if: [{ knows: 'word:sol' }], say: `"SOL." Fenn says it under his breath, and the fire stands up straight for a moment. "Day. I had it from a book, as a rumour of a rumour, and you've had it from the stone. I shan't ask you to say it in here."` },
        { if: [{ quest: 'north', min: 2 }], say: `"It's the sun's own name, and the dead can't stand it. It's cut under the Giant's Table, in the south, beyond the first wall, and it only shows after dark. Wait for night, and look under the capstone." He sniffs. "There are two ways through the wall down there that I know of. One has an old toll-house in it, and reavers in the toll-house now. The other is the drovers' notch, where they used to bring the beasts through between two fires. There's been no drove in fifty years, and I hear the wolves have the notch."` },
        { say: `"There are tales of a word that is the sun's own name. If it was ever cut into a stone, the stone is a long way from here."` },
      ],
      // The Giant's Table is where SOL is; asked about, he says where, as he would of the word.
      dolmen: [
        { if: [{ knows: 'word:sol' }], say: `"SOL." Fenn says it under his breath, and the fire stands up straight for a moment. "Day. I had it from a book, as a rumour of a rumour, and you've had it from the stone. I shan't ask you to say it in here."` },
        { if: [{ quest: 'north', min: 2 }], say: `"It's the sun's own name, and the dead can't stand it. It's cut under the Giant's Table, in the south, beyond the first wall, and it only shows after dark. Wait for night, and look under the capstone." He sniffs. "There are two ways through the wall down there that I know of. One has an old toll-house in it, and reavers in the toll-house now. The other is the drovers' notch, where they used to bring the beasts through between two fires. There's been no drove in fifty years, and I hear the wolves have the notch."` },
        { say: `"There are tales of a word that is the sun's own name. If it was ever cut into a stone, the stone is a long way from here."` },
      ],
      orun: [
        { if: [{ flag: 'fenn.told' }], say: `"Past the gate. Sixty years." He shakes his head, and goes back to his book, and does not turn the page.` },
        { if: [{ flag: 'fenn.stone' }, { not: { flag: 'winter.broken' } }], say: `"Go and see where they stop," says Fenn, without looking up. "Then come back and tell me. I shall still be here. I am always still here."` },
        { if: [{ flag: 'fenn.stone' }], say: `"You've been to the end of it." He puts the book down. "Sit. Tell me."`, do: [{ cmd: 'talk fenn' }] },
        { if: [{ knows: 'word:orun' }], say: `"You have it." He puts the book down. "Where? No. Sit. Tell me where."`, do: [{ cmd: 'talk fenn' }] },
        { say: `"See. Uncover. I have never found its stone, and I've looked for sixty years. If you find it, come and tell me where. I shall be very annoyed."` },
      ],
      elder: [
        { if: [LIT], say: `"She did the only thing she knew how to do, and it was the wrong thing, and she did it for nine days without sleeping." Fenn turns a page. "I have known wiser people do worse with less cause."` },
        { say: `"Marta was always quick. Ask me nothing else about her this winter."` },
      ],
      wight: [
        { if: [{ flag: 'winter.broken' }], say: `"Sat down, I hear. Where they stood." He nods slowly. "They were only ever trying to get somewhere and be done."` },
        { if: [{ quest: 'north', min: 2 }], say: `"They don't stay where they're put. They did, when I was young. Whatever is wrong with the winter is wrong with them, and they all walk the same way, and it is the way I've just sent you."` },
        { say: `"The dead walk, out past the valley, and nobody out there buries anybody. I have a great many books on the subject. None of them agree."` },
      ],
      reaver: `"Reavers." Fenn turns a page. "When a town thins, the ones with somewhere to go go there. The ones with nowhere go as far as the first wall, and stand in the gaps in it, and charge everybody else for leaving. I could name you their grandfathers. Eldmark kept a good register."`,
      bandit: `"Reavers." Fenn turns a page. "When a town thins, the ones with somewhere to go go there. The ones with nowhere go as far as the first wall, and stand in the gaps in it, and charge everybody else for leaving. I could name you their grandfathers. Eldmark kept a good register."`,
      eldmark: `"It was a town. I bought books there, when it was one. It didn't fall; it thinned. A roof a winter, going south."`,
      name: `"Fenn. It has done me for eighty years, and it will do."`,
      tova: [
        { if: [LIT], say: `"Loud, I'm told, and naming things. Good. Things should have names. Most of them have the wrong ones."` },
        { say: `"The child is not dying. She is not doing anything at all. I've noticed that, if nobody else in this room has."` },
      ],
      odd: `"Odd learned his letters in a week and has not read anything since. I respect that more than I can say."`,
      halla: `"Halla sells red draughts she says I brew, and Runa says she brews them. I have never seen the inside of either pot. I've stopped contradicting anybody; it's the only thing they agree on."`,
      sigga: `"Sigga can't read, and knows everything. I can read, and nobody tells me anything."`,
      toke: [
        { if: [since('ash.home')], say: `"His dog's home. I'm told this as if it were news. Dogs come home; it's the whole of their philosophy."` },
        { say: `"A hunter who won't say what bit him." Fenn turns a page. "Ask about his dog. No. Don't."` },
      ],
      dog: [{ say: '', do: [{ cmd: 'ask fenn about toke' }] }],
      gorm: `"Gorm counts his sheep on his fingers and gets a different answer every time. He's a happier man than I am."`,
      runa: `"The slower of my two girls, and the one who put her hand on the stone and felt nothing, and took it off again. The slower one is generally the wiser."`,
      ragna: [
        { if: [RAGNA_KNOWN], say: `"Ragna Toft." He actually puts the book down. "She stole a book from me when she was twelve. A geography. I always supposed she meant to use it."` },
      ],
      bottle: `"Runa's black stuff. Bitter, black, and it works. Like Runa."`,
      flint: `"Flint, steel, tinder, and a reason. People forget the fourth."`,
      wolf: `"Wolves follow the deer, and the deer follow the grass, and the grass is under three feet of a winter that ought to be over. Everything in this valley is following something."`,
      ember: [{ if: CAME, say: '', do: [{ cmd: 'ask fenn about kneeler' }] }, { say: `"A coal that knows its own hearth. Old magic, and the kind I approve of: it only does one thing."` }],
      kneeler: [
        { if: [{ flag: 'hall.thaw' }, ...CAME, { not: { flag: 'home.sat' } }], say: `"Sit down and tell it once, to everybody," says Fenn. "I have no use for a story in instalments."` },
        { if: CAME, say: `"Three hundred winters, if I have the snow right." He does not open his book. "I'd have liked to ask her what it was like, at the start. Nobody will, now. That's as it should be, I expect."` },
        { if: [{ flag: 'sol.said' }], say: `"Into the snow, you say, with her face covered." He shakes his head slowly. "She'll sit down somewhere. They all have."` },
      ],
      village: `"Eleven roofs, nine of them wanting a thatcher, all of them wanting an education."`,
      sledge: [{ say: '', do: [{ cmd: 'ask fenn about ragna' }] }],
      grain: [{ say: '', do: [{ cmd: 'ask fenn about gorm' }] }],
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask fenn about tova' }] }],
    },
    shrug: `"That is either beneath my notice or above yours," says Fenn, and turns a page.`,
    full: `"Your pack is fuller than my shelves, and my shelves are full," says Fenn. "Put something down. Not in here."`,
    menu: [
      { label: 'Give him the amulet', say: 'give amulet', if: [{ has: 'amulet' }] },
      { label: 'Give back the books you have read', say: 'give tome to fenn', if: [{ any: [{ has: 'tomeFlame' }, { has: 'tomeFrost' }, { has: 'tomeMend' }, { has: 'tomeLight' }, { has: 'tomeWard' }] }] },
      ask('fenn', 'The old words', 'word'),
      ask('fenn', 'ISKA', 'iska', [{ any: [{ knows: 'word:iska' }, LIT] }]),
      ask('fenn', "The sun's name", 'sol', [{ quest: 'north', min: 2 }]),
      ask('fenn', 'The gate in the north', 'gap', [{ quest: 'north', min: 2 }]),
      { label: 'Where the stone was', say: 'ask fenn about orun', if: [{ knows: 'word:orun' }, { not: { flag: 'fenn.stone' } }, { not: { flag: 'fenn.told' } }] },
      { label: 'Where the footprints stopped', say: 'ask fenn about orun', if: [{ flag: 'fenn.stone' }, { flag: 'winter.broken' }, { not: { flag: 'fenn.told' } }] },
      ask('fenn', 'The tarn', 'tarn'),
      ask('fenn', 'His books', 'tome'),
      { label: 'Buy the book of Mend (15 silver)', say: 'buy mend', if: [{ not: { has: 'tomeMend' } }, { not: { knows: 'mend' } }] },
      { label: 'Buy the book of Frost (20 silver)', say: 'buy frost', if: [{ not: { has: 'tomeFrost' } }, { not: { knows: 'frost' } }] },
      { label: 'Buy the book of Ward (25 silver)', say: 'buy ward', if: [{ not: { has: 'tomeWard' } }, { not: { knows: 'ward' } }] },
      ask('fenn', 'His fire', 'hearth'),
    ],
  },

  toke: {
    id: 'toke',
    name: 'Toke the hunter',
    nouns: ['toke', 'man'],
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'hood', beard: true, tunic: 'green', legs: 'leather', boots: 'fur', cloak: 'green' },
    // His bow is on his back from when the fire takes until he hands it over; indoors on a feast night he has put it by.
    specWhen: [{ if: [{ any: [LIT, { flag: 'toke.mended' }] }, { not: { flag: 'ash.home' } }, { quest: 'wolves', max: 1 }, { not: { any: [{ flag: 'hall.feast' }, { flag: 'hall.thaw' }] } }], spec: { slung: true } }],
    look: 'A lean man in a green hood, nursing a hand bound up in rags. He is watching the door, not you.',
    lookWhen: [
      { if: [{ any: [{ flag: 'hall.feast' }, { flag: 'hall.thaw' }] }, { flag: 'ash.home' }], look: 'A lean man in a green hood, with his back to the wall and a grey dog under the bench at his feet.' },
      { if: [{ any: [{ flag: 'hall.feast' }, { flag: 'hall.thaw' }] }], look: 'A lean man in a green hood, with his back to the wall and his eyes on the door.' },
      { if: [COLD, { flag: 'ash.home' }], look: 'A lean man in a green hood, sitting on the floor with a grey dog across his knees. He has stopped watching the door.' },
      { if: [COLD, { flag: 'toke.mended' }], look: 'A lean man in a green hood. The bite on his hand has closed to a pink seam, and he keeps opening and shutting the hand. He is watching the door, not you.' },
      { if: [COLD, { quest: 'wolves', is: 2 }], look: 'A lean man in a green hood, nursing a hand bound up in rags, with no bow. He is not watching the door any more. He is not watching anything.' },
      { if: [{ flag: 'ash.home' }, { flag: 'toke.mended' }], look: 'A lean man in a green hood. The bite on his hand has closed to a pink seam. A grey dog keeps close to his heel, and he keeps putting his hand down to find her there.' },
      { if: [{ flag: 'ash.home' }], look: 'A lean man in a green hood with a bandage on one hand, and a grey dog at his heel. He is watching the trees, not you.' },
      { if: [{ quest: 'wolves', is: 2 }, { flag: 'toke.mended' }], look: 'A lean man in a green hood. The bite on his hand has closed to a pink seam, and his bow is yours now. He is watching the trees, not you.' },
      { if: [{ quest: 'wolves', is: 2 }], look: 'A lean man in a green hood with a bandage on one hand. His bow is yours now. He is watching the trees, not you.' },
      { if: [{ flag: 'toke.mended' }], look: 'A lean man in a green hood with a bow on his back. The bite on his hand has closed to a pink seam. He is watching the trees, not you.' },
      { if: [LIT], look: 'A lean man in a green hood with a bow on his back and a bandage on one hand. He is watching the trees, not you.' },
    ],
    talk: [
      { if: [{ flag: 'hall.feast' }], brief: true, say: `Toke stands a little apart, near the door, with a horn of ale in his good hand. "They'll want a speech," he says. "Don't give them one. Nobody ever went back out into a winter the better for a speech."` },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `"You walked it," says Toke, looking at your boots. "All of it. I can see by the leather." He nods, once, as he would at a clean shot.` },
      // His dog, brought home: whenever and wherever that is.
      {
        if: [{ has: 'dog' }],
        say: `Toke sees her before he sees you. He does not call her. He goes down on his heels and holds out the bitten hand, flat, and she goes to him with her ears down and smells it, the rag and the bite under the rag, for a long time.`,
        do: [{ lose: 'dog' }, { set: 'ash.home' }, { set: 'pinewood.clear' }, { muster: true }, { say: `Then she puts her head against his knee.\n\n"She didn't know me," he says, to the dog. "I came at her out of the dark with an arrow on the string, the way you come at a wolf. I had her clear, and I didn't draw." He stands up and unslings the bow, and holds it out to you. "I've a dog and no hand. You've a hand and no bow." He does not let go of it straight away. "She pulls a little to the left. You'll get used to her." He hands you the quiver after it. "My father's. I've never once got to the bottom of it, and I stopped looking a long time ago."` }, { quest: 'wolves', stage: 1 }, { quest: 'wolves', stage: 2 }, { give: 'bow' }, { score: 2, id: 'wolves.start' }, { score: 10, id: 'wolves.done' }, { score: 5, id: 'ash.home' }, { note: 'Tip: READY BOW, then strike to shoot. The quiver never runs dry.' }],
      },
      {
        if: [{ has: 'collar' }],
        say: `You hold out the collar. Toke takes it, and turns it over, and runs his thumb along the plait.\n\n"I made this," he says. That is all he says about it. He puts it inside his shirt.\n\nThen he unslings the bow and holds it out, and does not let go of it straight away. "The wood's quiet, then. She pulls a little to the left. You'll get used to her." He hands you the quiver after it. "My father's. I've never once got to the bottom of it, and I stopped looking a long time ago."`,
        do: [{ lose: 'collar' }, { set: 'pinewood.clear' }, { quest: 'wolves', stage: 1 }, { quest: 'wolves', stage: 2 }, { give: 'bow' }, { score: 2, id: 'wolves.start' }, { score: 10, id: 'wolves.done' }, { note: 'Tip: READY BOW, then strike to shoot. The quiver never runs dry.' }],
      },
      {
        if: [{ quest: 'wolves', is: 0 }, LIT],
        say: `"I'm Toke. I hunt, when I've two hands to do it with." He holds up the one in rags. "A pack came down off the ridge when the cold got bad, and they're lying up in this wood, west of here. I went in after them, and one of them had this before I could draw." He flexes the hand, and stops. "I can't pull a bow like this. Clear that wood for me, and you can have her. I'd sooner she went out with somebody than hung on a peg where I can see her."`,
        do: [{ quest: 'wolves', stage: 1 }, { score: 2, id: 'wolves.start' }],
      },
      {
        if: [{ quest: 'wolves', is: 0 }],
        say: `"Keep your voice down. She's counting sticks." He nods at the woman by the fire, and then at his own hand. "I'm Toke. I hunt, when I've two hands to do it with. A pack came down off the ridge when the cold got bad, and they're lying up in the pinewood, west of the square. I went in after them, and one of them had this before I could draw." He flexes the rags, and stops. "I can't pull a bow like this. Clear that wood for me, and you can have her. I'd sooner she went out with somebody than hung on a peg where I can see her."`,
        do: [{ quest: 'wolves', stage: 1 }, { score: 2, id: 'wolves.start' }],
      },
      { if: [{ quest: 'wolves', is: 1 }, { flag: 'ash.seen' }, LIT], say: `Toke looks at your face, and then away, up the hill where the pines are thickest. "You've seen something," he says. He does not ask what.` },
      { if: [{ quest: 'wolves', is: 1 }, { flag: 'ash.seen' }], say: `Toke looks at your face, and then away, at the door. "You've been in the wood," he says. He does not ask what you saw there.` },
      { if: [{ quest: 'wolves', is: 1 }], say: `"The wood's not clear yet. I can hear them from here, at night." He is watching the door.` },
      { if: [THAW, { flag: 'ash.home' }], say: `"I heard a thrush this morning, in the pinewood, in this month. Ash put it up out of the bracken, and then looked round at me as if I ought to have known it was there." Toke opens and shuts the bitten hand. "Another week and I'll want that bow back." He very nearly smiles. "No. Keep her. You've fed her better than I ever did."` },
      { if: [THAW, { flag: 'toke.mended' }], say: `"I heard a thrush this morning. In the pinewood, in this month." Toke shakes his head slowly. "And my hand's whole. I could take that bow back." He very nearly smiles. "No. Keep her. You've fed her better than I ever did."` },
      { if: [THAW], say: `"I heard a thrush this morning. In the pinewood, in this month." Toke shakes his head slowly. "My hand's mending, too. Another week and I'll want that bow back." He very nearly smiles. "No. Keep her. You've fed her better than I ever did."` },
      { if: [LIT, { quest: 'wolves', is: 2 }, { not: ASH }, { not: { flag: 'toke.thane' } }], do: [{ set: 'toke.thane' }], say: `"Thane, they tell me." He looks you over. "There are deer again, out past the valley. Halla pays for venison, if you can get near enough to loose."` },
      { if: [COLD, { flag: 'ash.home' }], say: `"Nine days on this floor," says Toke, with his hand on the dog. "I'd have had ten, if you'd been slower."` },
      { if: [COLD], say: `"Nine days I've been in this one room with the whole village," says Toke, with his eyes on the door. "I'd sooner take my chances with the wolves."` },
      { if: [{ flag: 'ash.home' }], say: `"It's a quiet wood. She doesn't like it. She keeps looking for the other one."` },
      { say: `"It's a quiet wood, for once. I could get used to that."` },
    ],
    topics: {
      wolf: [
        { if: [{ flag: 'pinewood.clear' }], say: `"There's one went up onto the ridge, and I'll not go after it. The rest is quiet."` },
        { say: `"They come in, bite, and are out of reach again before you've turned round. Strike as they come in, or put your back to a tree and let them break their teeth on your guard." He watches the door for a while. "There are two lying up in that wood. Two, that I saw."` },
      ],
      bow: [
        { if: [{ quest: 'wolves', is: 2 }], say: `"She's yours now. Keep her dry."` },
        { say: `"She's yew. She draws heavy, and she shoots true. Clear that wood, and she's yours."` },
      ],
      stag: `"There are deer yet, out past the valley: in the pinewoods and by the meres, and only by day. Loose from as far off as you can see them. Come one step too near and all you'll have is the white of a tail." He flexes the hand. "Halla pays for venison. So does your belly." He lowers his voice. "And a long way out, they say, there's a white one. I saw it once, at dusk, forty paces off. I didn't loose. I've never been sure whether that was wisdom."`,
      camp: [{ if: [{ quest: 'stores', is: 2 }], say: `"It's empty now."` }, { say: `"There are three of them, in the hollow below the pinewood. I've heard them at night, trying to get a fire to take. It won't, out there, any more than in here."` }],
      bandit: [{ if: [{ quest: 'stores', is: 2 }], say: `"It's empty now."` }, { say: `"Three, in the hollow below the pinewood, and one has a bow. They hit Gorm's farm two nights after the fires went. I've heard them at night, trying to get a fire to take."` }],
      dog: [
        { if: [since('ash.home')], say: `"She's thin. She'll fill out." He puts his hand down, and she is there. "She took a hare this morning that I'd been watching a week. Showed it me, and then ate it."` },
        { if: [ASH], say: `"She's thin. She'll fill out." He puts his hand down, and she is there.` },
        { if: [{ quest: 'wolves', is: 2 }], say: `"I had a dog," says Toke, and leaves it there.` },
        { if: [{ flag: 'ash.seen' }], say: `"Grey," says Toke. "With a collar on." It is not a question. He looks at the door for a long time. "Ash," he says. "Her name's Ash. She went out the night the fires went, and didn't come back." He says nothing else.`, do: [{ set: 'ash.named' }, { set: 'wolves.news', to: ' One of them is not a wolf. She is Toke\'s dog, and her name is Ash.' }] },
        { say: `"I had a dog," says Toke. He is looking at the door.` },
      ],
      collar: [
        { if: [{ flag: 'ash.seen' }, { quest: 'wolves', max: 1 }], say: '', do: [{ cmd: 'ask toke about dog' }] },
        { say: `"I plait them from three strips. It holds better than two, and you can get your fingers under it."` },
      ],
      door: [
        { if: [COLD, { not: { flag: 'ash.home' } }, { quest: 'wolves', max: 1 }], say: `"Habit," says Toke, and goes on watching it.` },
        { say: `"It's a door," says Toke.` },
      ],
      menhir: `"It's up on the bare ridge, west and north. I don't go near it. My dog wouldn't either."`,
      tracks: [{ say: `"Look at the edges first. Sharp, and they were made since the last snow. Rounded, and full, and whatever made them is a day off, or dead." He holds up the bitten hand. "Wolves go single file, each in the last one's steps. Count the pads where they bunch up at a drift, not along the line, or you'll count one and meet four." He goes back to watching the door. "Deep and lazy, they've eaten, and they're going home. Follow them the way they're going and you'll find where they lie up. That's worth knowing, whether you mean to go in or go round."\n\nAfter a while he adds: "Brekka says one of your words will make old snow give up every print that was ever in it." He makes a face. "I'd sooner use my eyes. They don't run out. She traps out past the edge of the valley, if you want to ask her." He tells you the way, as trappers tell it: by which side of which trees.`, do: [{ run: 'mark', arg: 'brekka' }, { note: 'Brekka\'s steading is marked on your map.' }] }],
      tree: [{ if: [THAW], say: `"I've hunted that wood thirty years. It's never been this loud."` }, { say: `"I've hunted that wood thirty years. It's never been this quiet, or this cold."` }],
      work: [{ if: [{ quest: 'wolves', is: 2 }, { country: 'on' }], say: `"I've none to give. Ask at the inn. It comes in there with the draught, and sits down."` }, { if: [{ quest: 'wolves', is: 2 }], say: `"I've none to give. Ask Marta; she has work for everybody."` }, { say: `"Clear that wood, and the bow's yours. That's all the work I have."` }],
      elder: [
        { if: [LIT], say: `"She told me I couldn't draw my bow. She was right." Toke flexes the hand. "She told you that you could be spared. I'd not have liked to be told that. You went anyway."` },
        { say: `"She says I can't draw my bow. She's right. She said it as if she'd counted my fingers."` },
      ],
      rhyme: `"I don't sing. Singing tells everything in the wood where you are."`,
      cup: `"I've never been to a feast I didn't leave early."`,
      potion: [
        { if: [{ flag: 'toke.mended' }], say: `"That flask you gave me." He opens and shuts the hand. "I'd not have asked for it. You knew that, I suppose."` },
        { say: `"Halla's red stuff? It's {price:halla.potion} silver a flask." He looks at the rag on his hand. "I've not got {price:halla.potion} silver, and I'll not ask anybody for it."` },
      ],
      wight: [
        { if: [{ flag: 'winter.broken' }], say: `"Sat down. All along the north road, at the side of it, facing the way they were going. I walked past forty of them and not one got up." Toke watches the trees for a while. "I'm glad I never loosed at one. I'd have wondered about it, after."` },
        { say: `"I hunt things that are alive. Those are somebody else's trouble. They don't come into the valley, I'll say that. Nothing does, lately, that doesn't have to."` },
      ],
      reaver: [
        { if: [{ flag: 'thieves.farm' }], say: `"Past the first wall, in the gaps. They don't come into the valley, as a rule. Those three below the pinewood did, and now they're Gorm's." He flexes the hand. "There's more than one way to empty a wood."` },
        { say: `"Past the first wall, in the gaps. They don't come into the valley, as a rule. Those three below the pinewood came for Gorm's grain, when there was one chimney smoking." He flexes the hand. "I'd not try them. You might."` },
      ],
      hearth: [
        { if: [FEAST], say: `"It took." Toke holds his hands to it and works the fingers, one at a time. "Ask me again in the morning. Then I'll believe it."` },
        { if: AFTER, say: `"Mine took first time. I sat and looked at it like a fool till it wanted more wood."` },
        { say: `"Cold as the rest. I've stopped trying it. It lies down and looks at me."` },
      ],
      ring: [{ if: [LIT], say: `"That's the Elder's ring. I've not seen it off her hand in forty years." He looks at it on yours, and does not say what he thinks of it.` }],
      name: `"It's Toke," he says, and leaves it there.`,
      tova: [
        { if: [LIT, ASH], say: `"She calls Ash Grey Biscuit. Ash lets her." He considers this. "Ash never let me call her anything."` },
        { if: [LIT], say: `"Odd's girl's up and shouting, I hear. Good. A quiet child's a wrong thing."` },
        { say: `"I don't go up to the hall. Marta looks at my hand."` },
      ],
      halla: `"Nine nights on her floor, and she never charged me. When I can draw again, she gets the first deer."`,
      gorm: [
        { if: [FARM], say: `"Gorm's got three of them working his field, the ones I'd have had to decide about." He flexes the hand. "Better him than me."` },
        { say: `"Gorm went out after them in his shirt. I'd not have. I'd have gone with my bow, and then I'd have had to decide."` },
      ],
      grain: [{ say: '', do: [{ cmd: 'ask toke about gorm' }] }],
      iska: [{ if: [LIT], say: `"I don't hold with words." He looks at the trees. "A word never brought down a deer. It might have stopped one, I suppose."` }],
      ragna: [
        { if: RAGNA_HOME, say: `"I watched from the trees. Three reavers at the ford with no spears, and Marta waiting for them out in the middle of the water as if she owned it." He flexes the hand. "Maybe she does."` },
      ],
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask toke about tova' }] }],
    },
    shrug: `"Ask somebody who sits indoors," says Toke.`,
    menu: [
      ask('toke', 'The wolves', 'wolf'),
      ask('toke', 'The grey dog in the pinewood', 'dog', [{ flag: 'ash.seen' }, { quest: 'wolves', max: 1 }, { not: { flag: 'ash.named' } }]),
      ask('toke', 'The bow', 'bow'),
      ask('toke', 'Hunting deer', 'stag'),
      ask('toke', 'Reading tracks', 'tracks'),
      ask('toke', 'The stone on the ridge', 'menhir'),
      ask('toke', 'The robbers', 'camp', [{ quest: 'stores', max: 1 }]),
    ],
  },

  // Toke's dog, once she is home.
  ash: {
    id: 'ash',
    name: 'Ash',
    nouns: ['dog', 'ash'],
    spec: { body: 'wolf', size: 0.85, skin: 'grey', hair: 'grey', hairStyle: 'short', tunic: 'grey', legs: 'grey', boots: 'grey' },
    look: 'A grey bitch, still thin, with a collar of plaited leather. She keeps herself between Toke and whatever he is looking at.',
    talk: [{ brief: true, say: 'Ash thumps her tail on the ground, once, and does not get up. She is looking at Toke.' }],
    shrug: 'Ash puts her head on one side, and waits for you to say something she knows.',
  },

  brekka: {
    id: 'brekka',
    name: 'Brekka the trapper',
    nouns: ['brekka', 'woman'],
    spec: { skin: 'skin', hair: 'red', hairStyle: 'long', tunic: 'leather', legs: 'leather', boots: 'fur', cloak: 'fur', collar: 'fur', holds: 'knife' },
    look: 'A weathered woman in a coat made of several animals, none of them recently alive. She has a skinning knife in one hand and seems to have forgotten it is there.',
    lookParts: [
      { if: [{ quest: 'greyback', is: 3 }, { not: { flag: 'greyback.fed' } }], look: 'Through the door behind her you can see a dog\'s collar on a peg, with a broken yellow tooth threaded on it.' },
      { if: [{ any: [{ not: { quest: 'greyback', is: 3 } }, { flag: 'greyback.fed' }] }], look: 'Through the door behind her you can see a dog\'s collar, hanging on a peg.' },
    ],
    talk: [
      { if: [{ not: { flag: 'brekka.met' } }], say: `"Well, here's a face." She looks you over the way she might look over a pelt. "I'm Brekka. I trap, and I skin what I trap, and I keep to myself. You're the first thing on two legs I've seen since the leaves fell that wasn't dead or trying to rob me." She waits. "You're not trying to rob me. Good. Then we can trade."`, do: [{ set: 'brekka.met' }, { run: 'home', arg: 'brekka' }] },
      {
        if: [{ quest: 'greyback', is: 2 }, { flag: 'greyback.fed' }],
        say: `"Fed him?" She makes you tell it twice, and the second time she wants to know which eye. Then she is quiet for a while.\n\n"Left," she says. "That's where Stone had hold of him, six winters back. So he can't see to hunt, and he follows my lines, and eats what I've caught for him." She looks at the collar on its peg. "I skin forty hares a month. He can have what's inside them. I'll leave it out by the crags."\n\nShe takes a white skin down off the wall and puts it into your arms. "I'd have made you something out of him. You'll have to make do with this one."`,
        do: [{ give: 'bearskin' }, { quest: 'greyback', stage: 3 }, { score: 8, id: 'greyback.done' }, { set: 'goal.brekka', to: false }],
      },
      {
        if: [{ quest: 'greyback', is: 2 }],
        say: `"Dead? The Greyback?" She makes you tell it twice, and the second time she wants the details. Then she is gone, with a sledge and a knife, and back before dark with the hide. She cuts and stitches by the fire while you wait, and does not say a word until it is done. "There." She hangs it round your shoulders. "He kept me cold for six winters. He can keep you warm."\n\nThen she opens her other hand. In it is a dog's tooth, broken off short, yellow with age.\n\n"It was in the scar," she says. "Under the eye. It's been in there six winters." She sits a while, turning it over. "He couldn't see on that side. He couldn't hunt. So he followed my lines, and ate what I'd caught for him."\n\nShe gets up and threads the tooth onto the collar on the peg by the door.\n\n"Stone did that," she says. "Good dog."`,
        do: [{ give: 'bearcloak' }, { quest: 'greyback', stage: 3 }, { score: 8, id: 'greyback.done' }, { set: 'goal.brekka', to: false }],
      },
      { if: [BROKEN], say: `"Listen to that drip," says Brekka. "I've had the door open since morning. The pelts won't be worth the skinning till autumn, and I find I don't mind."` },
      { say: `"You're still alive, then. Out here that's most of the news there is."` },
    ],
    topics: {
      work: [{ say: `"I walk a long way for my skins, and I see what there is to see."`, do: [{ run: 'rumour', arg: 'Brekka the trapper' }] }],
      wolf: `"More of them every winter, and bolder. I take their pelts and they take my hares. It evens out, mostly in their favour."`,
      bear: [
        {
          if: [{ quest: 'greyback', is: 0 }],
          say: `"The white ones I can live with. There's one bear I'd pay to see dead. A grey one, old, with a scar across his face, bigger than any white bear you've met. He follows my trap-lines and eats what I catch, and last month he ate the dog." She spits. "He dens in the crags. Kill the Greyback, and I'll make you something from his hide that you'll not be sorry to own."`,
          do: [{ run: 'haunt', arg: 'greyback' }, { quest: 'greyback', stage: 1 }, { score: 2, id: 'greyback.start' }],
        },
        { if: [{ quest: 'greyback', is: 1 }], say: `"He dens in the crags. You won't have to look hard for him; he'll find you. Keep your guard up. He swings slow, but he only has to land once." She looks at the peg by the door. "He landed once on Stone. The only thing I ever saw stop him was meat."` },
        { if: [{ flag: 'greyback.fed' }], say: `"The white ones? Big as a shed, and bad-tempered about being woken. The grey one's no trouble now. He's only old."` },
        { say: `"White, big as a shed, and bad-tempered about being woken. Stay in front of one and keep your guard up: it swings slow, but it only has to land once."` },
      ],
      dog: [
        { if: [{ quest: 'greyback', is: 3 }, { flag: 'greyback.fed' }], say: `"Stone." She looks at the collar by the door. "He took that bear's eye, and it cost me six winters of hares. I'd not have told him so."` },
        { if: [{ quest: 'greyback', is: 3 }], say: `"Stone." She touches the tooth on the collar by the door. "He had the last word. He generally did. He'd have liked that cloak; he liked anything that smelled of bear, right up to the end."` },
        { say: `"Stone. Ugly as a boot, and worth two of me on a trap-line." She looks at the peg by the door, where a collar hangs. "Six winters he kept that bear off the catch. The seventh, he was slower."` },
      ],
      weather: [
        { if: [{ flag: 'winter.broken' }], say: `"It let go. I felt it in the night, like a hand coming off the back of my neck." Brekka scowls at the sky. "Now the snow will rot and the pelts will be poor. I'm not complaining."` },
        { say: `"It was never this cold when I was a girl. Something has got into the winter."` },
      ],
      village: `"Hollowmere? I go in at midsummer, sell my skins to the smith, and come straight out again. Too many people. Eleven roofs!"`,
      pelt: `"{Price:brekka.pelt} silver for a wolf, {price:brekka.bearskin} for a bear, if you can carry it. I pay better than that tight-fisted smith."`,
      pack: [
        { if: [{ has: 'trappack' }], say: `"It'll outlast you, if you keep it out of rivers." She tugs the chest-strap anyway, the way she would test a snare, and grunts.` },
        {
          if: [{ has: 'pelt', n: 6 }],
          say: `"Six. Lay them out." She goes over each pelt as if it owed her money, and throws none of them back. Then she sits down by the fire with an awl and a hank of sinew and does not speak again until the light has gone. What she hands you at the end of it is a pack of grey wolf-hide, fur turned in, with a frame of willow sewn into the back and a strap across the chest. "There. Six wolves carried their own winters on their backs all their lives," she says. "They can carry yours."`,
          do: [{ lose: 'pelt', n: 6 }, { give: 'trappack' }, { score: 3, id: 'brekka.pack' }, { sound: 'quest' }],
        },
        {
          if: [{ has: 'deerhide', n: 4 }],
          say: `"Four deer. Lay them out." She holds each hide up to the fire and looks for daylight through it. Then she sits down with an awl and a hank of sinew and does not speak again until the light has gone. What she hands you at the end of it is a pack of red deer-hide, hair out, with a frame of willow sewn into the back and a strap across the chest. "There. It'll shed rain, and it won't set the dogs off," she says. "And there's six wolves out there that don't know what they owe you."`,
          do: [{ lose: 'deerhide', n: 4 }, { set: 'pack.deer' }, { give: 'trappack' }, { score: 3, id: 'brekka.pack' }, { sound: 'quest' }],
        },
        { say: `"That bag." She looks it over the way she looked you over, and finds it wanting. "You carry like somebody who means to come back for things. Out here nobody comes back for things. Bring me six wolf pelts, sound ones, or four deer hides if you've no quarrel with wolves, and I'll make you something worth carrying." She is already measuring your shoulders with her eye.` },
      ],
      potion: `"It's {price:folk.potion} silver, and my own brewing: frostcap, red moss, and a thing I'll not name. It'll close a wound."`,
      name: `"It's Brekka. My mother had hopes for me. They didn't include this."`,
      rhyme: `"Out here you sing to tell the bears where you are, and they're not particular about the words."`,
      wight: [
        { if: [{ flag: 'winter.broken' }], say: `"Sat down. Every one, where it stood, at the side of whatever track it was on, looking north. I walked my lines by moonlight last night for the first time in my life, and met nothing but an owl." Brekka shakes her head. "I'm keeping the knife by the bed all the same."` },
        { say: `"The dead are walking. They don't come for the traps; they go by. All one way, like geese that have got it wrong: north. And nobody puts them in the ground. You can't get a spade in it."` },
      ],
      trap: `"Deadfalls for marten, snares for hare, and a pit for anything bigger, which I've never yet had the courage to look into. You learn to read snow like a page. Most of what it says is: something was here, and it was hungry."`,
      tracks: `"Snow's a page. Most of what it says is: something was here, and it was hungry." She points with the knife, out at the country. "Boots in a crowd, trodden flat and going home heavy: reavers, and what they took is wherever they're going. Old prints, a week under the drift, one pair or two, and slow: somebody who ran when the cold came. They put things down out here, when they couldn't carry them any further, and the ice has most of it now." She shrugs. "Ice gives things back to a fire. Or to one of those words of yours, if you're that sort. Not the one that throws things. Not if you want what's inside."`,
      wild: `"Wood, fell, water, wood again, and then a wall of rock right round the lot, with reavers sat in every gap. And past that, more of it, and another wall. It gets worse the further you go, and so does the pay, for those who hunt."`,
      north: `"There's a gate up there with dead men on it. I've seen it from the last ridge. I've no skins to sell to dead men."`,
      reaver: [
        { if: [BROKEN], say: `"Half of them have gone. They came by here with their sledges, going east, and not one of them looked at my lines. One nodded." Brekka scratches her neck with the back of the knife. "The other half are still where they were. Give it time."` },
        { say: `"They take pelts off my lines when the wolves leave any, and I take arrows out of my door. We understand each other." Brekka spits. "They hang their dead in a tree, up north. I don't hold with it. I don't say I've a better idea."` },
      ],
      bandit: [{ say: '', do: [{ cmd: 'ask brekka about reaver' }] }],
    },
    shrug: `Brekka looks at you the way she would look at a snare with nothing in it.`,
    full: `"You're carrying more than my sledge does," says Brekka. "Empty something out first. And don't leave it here; I don't keep things for people. They never come back for them."`,
    menu: [
      { label: 'Buy a red draught ({cost:folk.potion} silver)', say: 'buy potion' },
      { label: 'A pack (6 pelts, or 4 deer hides)', say: 'ask brekka about pack', if: [{ not: { has: 'trappack' } }] },
      { label: 'Sell a wolf pelt ({cost:brekka.pelt} silver)', say: 'sell pelt', if: [{ has: 'pelt' }] },
      { label: 'Sell a bearskin ({cost:brekka.bearskin} silver)', say: 'sell bearskin', if: [{ has: 'bearskin' }] },
      { label: 'Sell frostcaps ({cost:brekka.herb} silver)', say: 'sell herb', if: [{ has: 'herb' }] },
      ask('brekka', 'The country round about', 'work'),
      ask('brekka', 'The bears', 'bear'),
      ask('brekka', 'Reading the snow', 'tracks'),
      ask('brekka', 'The walking dead', 'wight'),
    ],
  },

  ivar: {
    id: 'ivar',
    name: 'Ivar One-Glove',
    nouns: ['ivar', 'man'],
    spec: { skin: 'skin', hair: 'white', hairStyle: 'short', beard: true, tunic: 'green', legs: 'grey', boots: 'fur', cloak: 'leather', holds: 'spear' },
    specWhen: [{ if: [{ quest: 'message', is: 3 }], spec: { holds: undefined } }],
    look: 'An old hunter, lean as a rail. His right sleeve is pinned up at the wrist, and his left hand is bare and the colour of oak. He leans on a spear he plainly no longer needs for walking.',
    lookWhen: [{ if: [{ quest: 'message', is: 3 }], look: 'An old hunter, lean as a rail. His right sleeve is pinned up at the wrist, and on his left hand is a glove of good grey wool, which he keeps looking at. His spear is yours now, and he does not seem to miss it.' }],
    talk: [
      { if: [{ not: { flag: 'ivar.met' } }], say: `"Sit down, if you can find something to sit on." He does not get up. "I'm Ivar. They call me One-Glove; the other one is inside a bear, and I hope it disagreed with him. I hunted this country for forty years. Now I mostly sit here and watch it."`, do: [{ set: 'ivar.met' }, { run: 'home', arg: 'ivar' }] },
      {
        if: [{ quest: 'message', is: 2 }, { has: 'glove' }],
        say: `You hold out the glove. Ivar looks at it for a long time, and then at his bare hand. "The left," he says. "She'd remember that." He pulls it on. It fits, the way a thing fits that was made to measure a long time ago. "Here. I'm past using this, and you're plainly not." He puts his boar-spear into your hands, and closes your fingers round it.\n\nThen he looks at the cuff of the glove again, where the wool has gone soft and a little yellow, the way wool goes that has been put away.\n\n"Did she make this new?" he says. "Or has she had it by her?"`,
        do: [{ lose: 'glove' }, { give: 'spear' }, { quest: 'message', stage: 3 }, { score: 8, id: 'message.done' }, { set: 'goal.ivar', to: false }, { set: 'ivar.asked' }],
      },
      // Down in Hollowmere, once he has been told and the snow is off the road: in the chair by Marta's hearth.
      { if: [THAW, { flag: 'ivar.told' }, { not: { at: ['hall'] } }], say: `"I'm coming down," says Ivar. "I've said so to the stove, so there's no getting out of it. You go on ahead. I walk like a man with a lot to look at."` },
      { if: [THAW, { flag: 'ivar.told' }], say: `"She's let me have the chair," says Ivar. "She says it's because it's nearest the door, and I'll be first out of it." He does not look like a man who is going anywhere.` },
      { if: [{ flag: 'ivar.asked' }, { not: { flag: 'ivar.answered' } }], say: `Ivar is still looking at the cuff of the glove. "New?" he says. "Or put by?"` },
      { if: [THAW, { quest: 'message', is: 3 }], say: `"Snow's off the road," says Ivar. "My knees say it's still too far." He looks at the glove. "They're probably right."` },
      { say: `"Back again? Then you're harder to kill than you look, and I meant that kindly."` },
    ],
    topics: {
      work: [{ say: `"I don't walk as far as I did. But I know where things are, and things out here don't move much."`, do: [{ run: 'rumour', arg: 'Ivar One-Glove' }] }],
      wolf: `"A wolf comes in fast, bites, and is gone again before you've finished swearing. Don't chase it. Let it come to you, and be ready when it does."`,
      bear: `"He gave me fair warning. He stood up, and he took his time, the way they do. I was young and thought I was quicker." He holds up the hand he has left. "Watch for the moment before the blow. There's always a moment."`,
      weather: [
        { if: [{ flag: 'winter.broken' }], say: `"There's a north wind again. An honest one, with snow in it that lands. I stood out in it like a fool." Ivar shakes his head. "I don't know what you did up there, and at my age I've learned not to ask."` },
        { say: `"Forty winters, and each worse than the one before. And the wind's moved. When I was young it was the north wind you feared. Now you can walk north for a week and it gets quieter, and quieter, till you can hear your own eyelids. I turned round. A hunter knows when a wood is too quiet."` },
      ],
      north: `"Quiet. No wind, no birds. I saw snow up there that wasn't falling. It was just there, in the air, like flies in amber. I'm not a man who turns round, and I turned round."`,
      village: [{ if: [{ quest: 'message', min: 1 }], say: `"Is Marta still Elder? Then it's still standing."` }, { say: `"Is Marta still Elder? Then it's still standing. Tell her Ivar's not dead, if she asks. She'll not ask."` }],
      pelt: `"I'll give {price:ivar.pelt} silver for a wolf, and {price:ivar.bearskin} for a bear, and for a bear I'll want to hear how you did it."`,
      potion: `"They're {price:folk.potion} silver. Runa brews them, out past the old tower; I only sell them on. I'd not drink anything I'd brewed myself."`,
      name: `"It's Ivar. The rest you can see for yourself."`,
      rhyme: `"Marta sang once, at a midsummer fire, before she was Elder and while she still sang. She'll tell you she never sang in her life." He grins. "Ask her."`,
      truth: [
        { if: [{ flag: 'ivar.told' }], say: `"I told my knees," says Ivar. "They said: when the snow goes."` },
        {
          if: [{ quest: 'message', is: 3 }],
          say: `You tell him: forty years, behind the high seat, and she asked you not to say.\n\nIvar does not say anything for a long time. He turns the hand over, and back.\n\n"Forty years," he says. "I asked her to marry me, and she said she'd sooner marry the weather. And then she went home and knitted." He looks down the road toward Hollowmere, and then at his knees. "Well. They'll have to be told."`,
          do: [{ set: 'ivar.told' }, { set: 'ivar.answered' }],
        },
        { say: `"The truth's a young man's game," says Ivar. "I only play it on Sundays."` },
      ],
      promise: [
        { if: [{ flag: 'ivar.told' }], say: `"Too late for that," says Ivar, not unkindly.` },
        {
          if: [{ quest: 'message', is: 3 }, { not: { flag: 'ivar.answered' } }],
          say: `You tell him you couldn't say.\n\nIvar looks at you for a while. "No," he says. "You couldn't." He flexes the hand in the glove. "Tell her it fits. Don't tell her anything else. She'd only take it badly."`,
          do: [{ set: 'ivar.answered' }],
        },
        { if: [{ quest: 'message', is: 3 }], say: `"It fits," says Ivar. "That's all she needs to know, and all I'm asking."` },
      ],
      glove: [{ if: [{ quest: 'message', is: 3 }], say: `"The left, and it fits." He holds it up. "She always did know my size."` }, { say: `"The right one went with the hand, into a bear. I kept the left out of spite, and then I lost that too, crossing the mere. So now I'm One-Glove with no gloves at all, and the name's stuck anyway."` }],
      trap: `"Hunting is waiting, mostly. You wait till the thing you want is where you want it, and then you don't miss. Fighting is the same, only the waiting is shorter. Watch for the moment before the blow."`,
      wild: [{ if: [BROKEN], say: `"The gaps are emptying. They've been going home past my door in twos and threes, with their kettles on their backs. It's only the wolves hold any of them now." He considers. "And the ones with no home to go to."` }, { say: `"There are towers out there that nobody remembers building, and vaults under them that somebody was at pains to keep shut. Take a light, if you go down. And there are walls: rock, right round the country, one outside another. Somebody holds every gap."` }],
      wight: [
        { if: [{ flag: 'winter.broken' }], say: `"One sat down outside my door. He's there yet, with his back to the wall, facing north. I put a blanket over him. I don't know why. It seemed the least a neighbour could do."` },
        { say: `"They go north. I've watched them forty winters. None ever comes back south, so wherever it is they're going, they don't get there."` },
      ],
      elder: [
        {
          if: [{ quest: 'message', is: 0 }],
          say: `"Marta Coldhand. I asked her to marry me once. She said she'd sooner marry the weather. She was right, too." He is quiet a while. "She'll think the bear got all of me. Tell her it didn't. Tell her Ivar's not dead yet. I'd go myself, but my knees have opinions about the distance."`,
          do: [{ quest: 'message', stage: 1 }, { score: 2, id: 'message.start' }],
        },
        { say: `"Marta Coldhand. I asked her to marry me once. She said she'd sooner marry the weather. She was right, too."` },
      ],
      reaver: `"I knew some of their grandfathers, when Eldmark was a place. Good men with a net." Ivar rubs the stump of his wrist. "Their grandsons are good with a knife. I don't hold it against them. I don't walk past them either."`,
      eldmark: `"Forty roofs and a bell. I sold pelts there, when I had two hands to carry them. You'd go up the old road a day past the wall, and there it was, smoking." He looks north. "There's nothing there now to say it ever was. I went to see."`,
    },
    shrug: `"That's a young man's question," says Ivar, "and I've forgotten the answer."`,
    full: `"Lighten that pack first," says Ivar. "I went through the ice on the mere once, for the sake of one more thing on my back. That's where my other glove is."`,
    menu: [
      // His question about the glove, answered first.
      ask('ivar', 'Tell him she kept it forty years', 'truth', [{ flag: 'ivar.asked' }, { not: { flag: 'ivar.answered' } }]),
      ask('ivar', "Keep Marta's secret", 'promise', [{ flag: 'ivar.asked' }, { not: { flag: 'ivar.answered' } }]),
      { label: 'Buy a red draught ({cost:folk.potion} silver)', say: 'buy potion' },
      { label: 'Sell a wolf pelt ({cost:ivar.pelt} silver)', say: 'sell pelt', if: [{ has: 'pelt' }] },
      { label: 'Sell a bearskin ({cost:ivar.bearskin} silver)', say: 'sell bearskin', if: [{ has: 'bearskin' }] },
      { label: 'Sell frostcaps ({cost:ivar.herb} silver)', say: 'sell herb', if: [{ has: 'herb' }] },
      ask('ivar', 'The country round about', 'work'),
      ask('ivar', 'The bear', 'bear'),
      ask('ivar', 'The Elder', 'elder'),
      ask('ivar', 'The north', 'north'),
    ],
  },

  runa: {
    id: 'runa',
    name: 'Runa',
    nouns: ['runa', 'woman'],
    spec: { skin: 'skin', hair: 'brown', hairStyle: 'long', tunic: 'green', legs: 'green', boots: 'leather', dress: true, apron: 'cream', collar: 'fur' },
    look: 'A small brisk woman with bunches of grey things hanging from her belt, and her hands stained black to the wrist. She smells of smoke and of something sharper.',
    talk: [
      {
        // The errand the Elder sent: this comes before any greeting.
        if: [{ quest: 'hearth', is: 2 }],
        say: `She does not ask who you are. She asks who sent you, and when you tell her, she laughs once, without much pleasure in it.\n\n"Marta Coldhand wants something from me. Is Halla still telling people the red draughts are Fenn's?"\n\nYou say you would not know.\n\n"They're mine, whatever she tells you." She goes in, and comes out filling a stone bottle from a jug. "It takes three frostcaps and a long night. It puts back what the cold takes out, and it stays put back. Who is it for?"\n\nYou tell her about the girl under the furs, and the hall, and the frost on the walls.\n\n"And she's breathing?"\n\nYou think about it. You cannot remember having seen her breathe.\n\nRuna stops pouring for a moment, and then goes on.\n\n"Fenn taught the two of us our letters, Marta and me, the one winter," she says. "She was quicker than I was. She was always quicker." She stops the bottle and puts it in your hands. "If the girl can swallow it, it'll mend her."\n\n"If," you say.\n\n"If," says Runa.`,
        do: [{ set: 'runa.met' }, { run: 'home', arg: 'runa' }, { give: 'bottle' }, { quest: 'hearth', stage: 3 }, { score: 5, id: 'hearth.bottle' }, { set: 'goal.runa', to: false }, { sound: 'quest' }],
      },
      { if: [{ not: { flag: 'runa.met' } }], say: `"Mind where you put your feet; there are frostcaps under that snow." She looks up at last. "Oh, it's a person. I'm Runa. I gather things, and dry them, and brew them. If you've picked anything on your way here, I'll pay for it, and if anything out there has picked at you, I can mend that too."`, do: [{ set: 'runa.met' }, { run: 'home', arg: 'runa' }] },
      { if: [LIT, { not: { flag: 'runa.heard' } }], say: `"She swallowed it?" Runa puts down what she is holding. "All of it? Then she'll do. She'll be loud for a month. They are, after." She picks it up again. "And Marta stopped. I'd not have bet on that." She thinks. "No. For a child, I would."`, do: [{ set: 'runa.heard' }] },
      { say: `"You again, and with all your fingers still on. Well done."` },
    ],
    topics: {
      work: [{ say: `"I go wherever the frostcaps grow, and that takes me about."`, do: [{ run: 'rumour', arg: 'Runa' }] }],
      herb: `"Frostcaps. They come up under the snow, in the lee of trees and beside still water, never in the open. {Price:runa.herb} silver, and I'll take as many as you bring."`,
      potion: `"Frostcap, red moss, and patience, and it's {price:folk.potion} silver. Halla sells mine in the village and calls them Fenn's. I let her."`,
      moss: `"It grows on the north side of the old stones, and nowhere else. The Giant's Table is one. I'll not tell you the others. A woman has to keep something back."`,
      wild: `"People call it empty. It's not empty. It's full of things that aren't people, which is a different thing, and in my view a better one."`,
      mend: `"For a cut, a draught. For the cold that gets into the bone and stays, my tonic. For anything worse, the old stones, if they're in a giving mood."`,
      tonic: `"It's black and bitter, and it puts back what the cold takes out of you. For good, mind, not for an afternoon. It takes three frostcaps to make one, and I never have three to spare. Bring me your own." She looks at your boots. "Under the pines, in the dead wood, round the still water: wherever something keeps the wind off. Not out in the open. You're looking at the view. Look at your feet."`,
      fenn: `"He taught me my letters, when I was small, and I taught him which mushrooms not to eat. He still owes me for that."`,
      // What Runa knows about Marta and the stone, for whoever asks before the hearth is lit.
      menhir: [
        { if: [LIT], say: `"That stone has done enough for one winter. Leave it be."` },
        { if: [{ knows: 'word:iska' }], say: `"The one by the old watchtower? That's where he taught us. He sat us down in front of it with a slate, because it was nearer than walking to the tarn. I traced it, and it tasted of nothing. Marta traced it and went white, and wouldn't say why, and that night the milk froze in her mother's pail." Runa turns a frostcap over in her black fingers. "You've had your hand on it. I can see that much. Then go and look at that hall again."` },
        { say: `"The one by the old watchtower? That's where he taught us. He sat us down in front of it with a slate, because it was nearer than walking to the tarn. I traced it, and it tasted of nothing. Marta traced it and went white, and wouldn't say why, and that night the milk froze in her mother's pail." Runa turns a frostcap over in her black fingers. "If you haven't put your hand on it, do, on your way back. And then go and look at that hall again."` },
      ],
      elder: [
        { if: [LIT], say: `"Born two roofs from me. Quicker than me at everything, and never once enjoyed it." Runa almost smiles. "Tell her the stuff is three frostcaps a bottle and she owes me three frostcaps."`, do: [{ set: 'sent.caps' }] },
        { say: `"Born two roofs from me. Quicker than me at everything, and never once enjoyed it. She'd not send to me for a headache. Whatever's in that hall, she's frightened of it." Runa looks at the pot. "I've been thinking, since you came, about the winter Fenn taught us our letters."` },
      ],
      weather: [
        { if: [{ flag: 'winter.broken' }], say: `"The frostcaps will sulk. Everything else is delighted."` },
        { say: `"The frostcaps like it. Nothing else does."` },
      ],
      wight: [
        { if: [{ flag: 'winter.broken' }], say: `"They've stopped. I went into the dead wood at dusk to see, and they were sitting down, every one, like people who've been told they can." Runa turns a frostcap over. "I'd got used to them. That's a terrible thing to say, but I had."` },
        { say: `"I've seen them, in the dead wood. They don't see me. I think they only see what's warm, and I've been cold a long time."` },
      ],
      name: `"Runa. Just Runa. Out here there's nobody to confuse me with."`,
      village: `"I was born under one of those eleven roofs. It was too loud. Out here I can hear things grow."`,
      tova: [
        { if: [LIT], say: `"Is she loud yet? Good. They are, after."`
 },
        { say: `"Seven, you said. And not breathing that you saw, and not dead." She says nothing else for a while. "Take her the bottle, then."` },
      ],
      reaver: `"They come to my door when they're bleeding, and I mend them, and they leave me be." Runa sniffs. "One of them asked me once if I had anything for having nowhere to go. I gave him the black stuff. It's good for most things."`,
      odd: [
        { if: [LIT], say: `"He'll be at his forge. You can hear it from the old tower when the wind's right. I'd forgotten that sound."` },
        { say: `"The smith. He made me a knife once that's still sharper than I am." She stops. "Seven, you said, his girl?"` },
      ],
      halla: `"Halla. We don't speak. Ask her why; she'll give you a different reason every time, and they're all true."`,
      sigga: `"Sigga. She talked so much when we were girls that I went and lived with the mushrooms. Give her my love; it'll annoy her."`,
      toke: [
        { if: [since('ash.home')], say: `"His dog's home? Then he'll come in the autumn with a hare, the way he used to. Good. I was getting short of hare."` },
        { say: `"Toke brought me a hare every autumn for twenty years, for the stuff for his chest. This autumn he didn't come." She looks down the road. "Nor his dog."` },
      ],
      dog: [{ say: '', do: [{ cmd: 'ask runa about toke' }] }],
      gorm: [
        { if: [since('thieves.farm')], say: `"Gorm's taken in robbers, the trappers say. Well. He always did take in strays."` },
        { say: `"Gorm. He sends his ewes' feet to me every spring, and never the rest of the ewe." She sniffs. "Robbed, is he? Of what? He never had anything."` },
      ],
      bandit: [
        { if: [since('thieves.farm')], say: `"Gorm's three. I heard. Tell the young one she still owes me a pot."` },
        { say: `"Three of them came by here in the autumn. I gave them a pot of soup, and they ran off with the pot." She considers. "I've had worse guests."` },
      ],
      hearth: [
        { if: [LIT], say: `"Lit, are they? You can smell it, if you've a nose. I'd forgotten Hollowmere smelt of anything."` },
        { say: `"Mine burns. Out here they all burn. It's only your valley that's sulking."` },
      ],
      iska: [
        { if: [LIT], say: `"Nine days." Runa turns a frostcap over in her black fingers. "Fenn always said she'd be the one to do something with it. He never said it like a compliment."` },
        { if: [{ knows: 'word:iska' }], say: `"That's the one I traced. It tasted of nothing, to me." She looks at you. "To her it tasted of something. And now, by your face, to you."` },
        { say: '', do: [{ cmd: 'ask runa about menhir' }] },
      ],
      word: [{ say: '', do: [{ cmd: 'ask runa about iska' }] }],
      bottle: [
        { if: [LIT], say: `"Did she make a face? They always make a face. The face is how it gets in."` },
        { say: `"Get it into her, if she'll swallow. Don't stand here holding it."` },
      ],
      ring: [{ if: [LIT], say: `"Marta gave you the ring?" Runa looks at your hand for a long moment. "She never gave anybody anything in her life. Look after it."` }],
      thane: [{ if: [LIT], say: '', do: [{ cmd: 'ask runa about ring' }] }],
      cup: `"The cup at the end of the table. When I was small I thought it was for whoever came in from the cold last. Then one night I came in from the cold last, and it wasn't."`,
      barrow: `"I'm not going in there. I'll be put in there, eventually, and I'll complain the whole way."`,
      wolf: `"Wolves leave me be. I smell of things they don't eat."`,
      ragna: [
        { if: [RAGNA_KNOWN], say: `"Ragna Toft. She taught me to whistle through my fingers, and her father thrashed her for it, and she whistled at him from the roof." Runa almost smiles. "I'd not thought of her in fifty years."`, do: [{ set: 'whistle.told' }] },
      ],
      tarn: [
        { if: [AMULET], say: `"He's got it back, has he? Then he'll stop going down to that shore every morning, and come out here to argue with me instead. Wonderful."` },
        { say: `"Fenn's tarn. I won't go near it. It took Asa, and Asa was the only one of us who could swim."` },
      ],
      north: [{ if: [TOLD], say: `"North? Past the gate?" Runa looks at you for a long time. "Then you'll want a tonic, and you'll pay for it, because I'd like you to come back and complain about the price."` }],
      dolmen: `"The Giant's Table? I've gathered red moss off its north side for thirty years. I never looked under the top. Why would anybody look under the top?"`,
      kneeler: [
        { if: CAME, say: `"Came home by the coal, the trappers say, with a child, after three hundred years." Runa turns a frostcap over. "I'd have stopped after a week. That's the difference between us, and always was."` },
      ],
      amulet: [{ say: '', do: [{ cmd: 'ask runa about tarn' }] }],
      gap: [{ say: '', do: [{ cmd: 'ask runa about north' }] }],
      sledge: [{ say: '', do: [{ cmd: 'ask runa about ragna' }] }],
      grain: [{ say: '', do: [{ cmd: 'ask runa about gorm' }] }],
      tower: [{ say: '', do: [{ cmd: 'ask runa about menhir' }] }],
      camper: `"The one up at the old tower, with the good fire? He came in the autumn with a bow and somebody else's boots. He doesn't come this far, and I don't go up to his fire. We get on."`,
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask runa about tova' }] }],
    },
    shrug: `"If it doesn't grow, I've no opinion about it," says Runa.`,
    full: `"And where would it go? You're carrying half the country already." Runa waits, not unkindly, for you to put something down.`,
    menu: [
      { label: 'The winter Fenn taught her letters', say: 'ask runa about menhir', if: [COLD, { quest: 'hearth', min: 3 }] },
      { label: 'Buy a red draught ({cost:folk.potion} silver)', say: 'buy potion' },
      { label: 'Sell frostcaps ({cost:runa.herb} silver)', say: 'sell herb', if: [{ has: 'herb' }] },
      { label: 'Sell a wolf pelt ({cost:runa.pelt} silver)', say: 'sell pelt', if: [{ has: 'pelt' }] },
      { label: 'Sell a bearskin ({cost:runa.bearskin} silver)', say: 'sell bearskin', if: [{ has: 'bearskin' }] },
      { label: 'Trade three frostcaps for a tonic', say: 'buy tonic', if: [{ has: 'herb', n: 3 }] },
      ask('runa', 'The country round about', 'work'),
      ask('runa', 'Marta', 'elder'),
      ask('runa', 'Her tonic', 'tonic'),
      ask('runa', 'The walking dead', 'wight'),
    ],
  },

  gorm: {
    id: 'gorm',
    name: 'Gorm the farmer',
    nouns: ['gorm', 'man'],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'short', beard: true, tunic: 'leather', legs: 'grey', boots: 'leather', collar: 'white' },
    look: 'A big, slow farmer in a sheepskin jerkin, with the stunned look of a man who has been robbed and has not finished being angry about it.',
    lookWhen: [
      { if: [{ flag: 'thieves.farm' }, LIT], look: 'A big, slow farmer in a sheepskin jerkin, with straw in his beard, and three more people about his farm than he had.' },
      { if: [{ quest: 'stores', is: 2 }], look: 'A big, slow farmer in a sheepskin jerkin, with straw in his beard.' },
      { if: [COLD], look: 'A big man in a sheepskin jerkin, sitting with his head in his hands. Somebody tells you, as if it explained him, that robbers took his seed grain.' },
    ],
    talk: [
      { if: [{ flag: 'hall.feast' }], brief: true, say: `Gorm stands looking at the fire the way he looks at a field in a good year. "That will do," he says, to nobody in particular. "That will do."` },
      { if: [{ flag: 'hall.thaw' }], brief: true, say: `"I've a ewe leaning on my leg in a field gone soft," says Gorm, "and I left her to come and eat with you. Don't tell her."` },
      {
        if: [{ has: 'ewe' }, { at: ['farm'] }],
        say: `Gorm sees her before he sees you. He does not say anything. He goes down on one knee in the snow and takes her face in both hands, and she lets him, which you would not have bet on. "Bryn," he says. "That's Bryn. She went through the fence the night they took the grain."`,
        do: [{ lose: 'ewe' }, { set: 'farm.stray' }, { say: `He stands, and counts along the pen with his lips moving, and gets to four. "Four," says Gorm, to the sheep, the farm, and you. "I can count to four again." He turns out his pockets into your hands: nine silver, and the end of a cheese.` }, { gold: 9 }, { give: 'cheese' }, { sound: 'quest' }],
      },
      {
        if: [{ quest: 'stores', is: 0 }, LIT],
        say: `"They came at night, two nights after the fires went, and took the seed grain. All of it." Gorm looks at the barrel by the door, which is very empty. "There was smoke from the one roof in the whole valley, then. From up on the pass it must have looked as if there was nobody left down here to mind." He breathes out. "A farm can lose a winter. It can't lose a spring. They're camped south-west, in the trees below the pinewood. I'm no fighter. Bring back my grain and I'll pay you everything I have, which is twenty-five silver."`,
        do: [{ quest: 'stores', stage: 1 }, { score: 2, id: 'stores.start' }],
      },
      {
        if: [{ quest: 'stores', is: 0 }],
        say: `"They came at night, two nights after the fires went, and took the seed grain. All of it." Gorm does not lift his head far out of his hands. "There's one chimney smoking in the whole valley. From up on the pass it must look as if there's nobody left down here to mind." He breathes out. "A farm can lose a winter. It can't lose a spring. They're camped south-west, below the pinewood, as cold as we are. I'm no fighter. Bring back my grain and I'll pay you everything I have, which is twenty-five silver."`,
        do: [{ quest: 'stores', stage: 1 }, { score: 2, id: 'stores.start' }],
      },
      {
        if: [{ quest: 'stores', min: 1, max: 1 }, { has: 'grain' }, { flag: 'thieves.farm' }],
        say: `You swing the sack down off your shoulder. Gorm looks at the G burned into it, and then at the knot, which is his own. "They carried it all that way," he says, "and gave it you to bring in." He counts twenty-five silver into your hand, very carefully. "That's every coin in the house." He looks over at the three of them, who are pretending not to watch. "There's three more to feed now, so you'll not get the cheese."`,
        do: [{ lose: 'grain' }, { gold: 25 }, { quest: 'stores', stage: 2 }, { score: 10, id: 'stores.done' }],
      },
      {
        if: [{ quest: 'stores', is: 1 }, { has: 'grain' }],
        say: `You swing the sack down off your shoulder. Gorm looks at the G burned into it, and then at the knot. It is the knot he tied. "They never opened it," he says.\n\nHe is quiet for a long time.\n\n"They were as hungry as that, and they never opened it." He counts twenty-five silver into your hand, very carefully. "That's every coin in the house." Then he adds a cheese, as if that might make it more.`,
        do: [{ lose: 'grain' }, { gold: 25 }, { give: 'cheese' }, { quest: 'stores', stage: 2 }, { score: 10, id: 'stores.done' }],
      },
      // What the three below the pinewood said, brought to him: and what he says back.
      {
        if: [{ quest: 'stores', is: 1 }, { flag: 'thieves.heard' }, { not: { flag: 'stores.offer' } }, { not: { flag: 'thieves.fought' } }],
        say: `You tell Gorm what the big man said: that the sack is tied the way he tied it, and that you don't eat seed.\n\n"They never opened it," says Gorm.\n\nHe is quiet for a long time.\n\n"I went out to them in my shirt, and they laughed at me." He looks at his hands. "What does a man who's got no field want with seed grain?" Nobody answers him. "He wants a field." He breathes out. "The east field's more than one man can sow, with three ewes and a back like mine. Tell them that. Tell them the seed goes into my ground, and the harvest is halves, and there's a roof for them." He looks up. "And tell the one with the bow I'd just got out of bed. A man doesn't look his best."`,
        do: [{ set: 'stores.offer' }, { set: 'stores.news', to: ' Gorm has an answer for them: the east field is more than one man can sow, the harvest would be halves, and there is a roof.' }],
      },
      { if: [{ quest: 'stores', is: 1 }, { flag: 'stores.offer' }], say: `"Tell them halves," says Gorm. "And a roof. And I'd just got out of bed."` },
      { if: [{ quest: 'stores', is: 1 }], say: `"They're south-west, in the hollow below the pinewood. Mind yourself; one of them has a bow."` },
      // What he said he would do in the spring, when it comes to it.
      {
        if: [{ country: 'season:autumn' }, { quest: 'stores', is: 2 }, { not: { flag: 'gorm.loaf' } }],
        say: `Gorm has something under his jerkin, and has clearly had it there for some time. It is a loaf, and it is still warm, though that may be Gorm. "South field," he says. "First one. I said." He breaks it across, and holds out the bigger half, and does not start on his own until you have.`,
        do: [{ set: 'gorm.loaf' }, { heal: 60 }],
      },
      { if: [THAW, { flag: 'thieves.farm' }], say: `"The snow on the south field has gone soft. Soft! I put my hand in it." Gorm holds the hand up, as if it might still be wet. "Eyvind's cut the first furrow already, the great lump, and Oda's walking behind him giving the worms names. I'll be sowing in a month. You'll have the first loaf, Thane, and the second."` },
      { if: [THAW], say: `"The snow on the south field has gone soft. Soft! I put my hand in it." Gorm holds the hand up, as if it might still be wet. "I'll be sowing in a month. You'll have the first loaf, Thane, and the second."` },
      { if: [COLD], say: `"There'll be a spring now, thanks to you. If there's a spring." Gorm looks at Halla's little fire. "I'd give the grain back to see that stand up straight."` },
      { say: `"There'll be a spring now, thanks to you. Have you met the sheep? They like you. As much as they like anything."` },
    ],
    topics: {
      sheep: [
        { if: [{ flag: 'farm.stray' }], say: `"Four. I had eleven, and then three, and now four. I count them every night. It doesn't take long, but I enjoy it more than I did."` },
        { say: `"I've three left, out of eleven. Wolves, cold, one that simply gave up, and one that went through the fence the night they came for the grain. She'll be bones by now."` },
      ],
      grain: [
        { if: [{ quest: 'stores', is: 2 }], say: `"It's in the barn. I go in and look at it."` },
        { say: `"It's seed for the whole east field, in a sack with my mark on it: a G in a ring. I tied it myself."` },
      ],
      bandit: [
        { if: [{ flag: 'thieves.farm' }], say: `"They're not robbers now. They're Eyvind, and Sigrun, and Oda, and they eat like six." Gorm looks pleased about it.` },
        { if: [{ flag: 'thieves.fought' }], say: `Gorm shakes his head, and does not want to talk about them.` },
        { say: `"There were three of them, and one had a bow. I went out to them in my shirt, and they laughed at me." He looks at his hands. "That's what I remember. They laughed."` },
      ],
      reaver: [
        { if: [{ flag: 'thieves.farm' }], say: `"Eyvind stood in a gap in the wall one winter. He told me so himself, the first night, as if I'd want to know. I told him I'd stood in the sheep-pen in my shirt. We're neither of us proud of it."` },
        { say: `"Took my seed grain, and laughed at me." Gorm turns his hat round in his hands. "I've thought about it since. They never went near the ewes. You'd think a robber would take the ewes."` },
      ],
      camp: [
        { if: [{ flag: 'thieves.farm' }], say: `"Empty. They brought the tents' worth of nothing up here with them, and left the tents."` },
        { say: `"It's in the hollow below the pinewood. I followed the drag-marks that far, and heard them trying to get a fire to take, and came home."` },
      ],
      work: [{ if: [{ quest: 'stores', is: 2 }], say: `"You've done it. It's in the barn, and I go in and look at it."` }, { say: `"Bring back my grain. That's all the work I have, and all I can pay for."` }],
      tarn: `"It's north-east of here. Old Fenn lives on the shore. Don't cross the ice: it looks sound and isn't."`,
      tower: `"The old watchtower? It's out past the ford, a morning down the south road. Nobody goes there now, but somebody has been lately: I've seen a light. A fire will light, out there."`,
      hearth: [
        { if: [FEAST], say: `"Look at it go," says Gorm. "I'll sleep in my own bed tonight, and the sheep can have theirs back."` },
        { if: AFTER, say: `"Lit, and staying lit. The ewes have stopped lying on top of each other, and so have I."` },
        { say: `"Nine days I've slept in with the sheep, for the warm. They don't mind. I've started to."` },
      ],
      ring: [{ if: [LIT], say: `"Marta's ring, that is." Gorm looks at it on your hand. "Well. I'd not have wanted it."` }],
      name: `"Gorm. If you see a sack with a G on it, that's mine."`,
      rhyme: `"I sing to the ewes at lambing. They don't care for it, but they hold still to listen, and that's all I ask of a song."`,
      tova: [
        { if: [LIT], say: `"She came out to the farm on Odd's shoulders and told my ewes their names. They'd names already. They've others now."` },
        { say: `"That's Odd's little one. She used to come and count my sheep for me, wrong." He puts his head back in his hands.` },
      ],
      cup: [
        { if: [{ quest: 'stores', is: 2 }], say: `"Never had a feast at my place to set one at. If I did, I'd have set one for my seed grain." He considers this. "And it came home."` },
        { say: `"Never had a feast at my place to set one at. If I did, I'd set one for my seed grain, and see if it came home."` },
      ],
      elder: `"Marta told me I'd be no use to her dead." Gorm considers it. "It's the nicest thing she's ever said to me."`,
      eyvind: [{ if: [FARM], say: '', do: [{ cmd: 'ask gorm about bandit' }] }],
      halla: `"Halla let me sit nine days in her corner with my head in my hands, and charged me for none of it but the ale."`,
      // "The girl", to anybody in Hollowmere, is Odd's.
      girl: [{ say: '', do: [{ cmd: 'ask gorm about tova' }] }],
    },
    shrug: [
      { if: [FARM], say: `Gorm thinks about it, and looks over at Eyvind to see if he knows, and Eyvind is not looking.` },
      { say: `"You'd want somebody cleverer than me for that," says Gorm. "Now, sheep, I could tell you about."` },
    ],
    menu: [
      ask('gorm', 'The stolen grain', 'grain'),
      ask('gorm', 'The robbers', 'bandit'),
      ask('gorm', 'The sheep', 'sheep'),
      ask('gorm', 'The old watchtower', 'tower'),
    ],
  },

  // The three who took Gorm's seed grain, once they have come to work his east field.
  eyvind: {
    id: 'eyvind',
    name: 'Eyvind',
    nouns: ['eyvind', 'man'],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'hood', beard: true, tunic: 'grey', legs: 'leather', boots: 'fur', cloak: 'leather', size: 1.12 },
    look: 'A big man, thinner than a man that size ought to be, with the hands of somebody who has worked land. Round his neck, on a thong, is an iron door-key.',
    lookWhen: [{ if: [COLD], look: 'A big man sitting just inside the inn door with a bowl of Halla\'s stew, eating it slowly, the way you eat when you have learned not to hurry. Round his neck, on a thong, is an iron door-key.' }],
    talk: [
      {
        if: [{ not: { flag: 'eyvind.met' } }],
        say: `"Eyvind," he says, and puts out a hand like a spade. "That's Sigrun, with the bow. Oda's the young one." He looks at the hand when you have let go of it. "We're Gorm's now, it seems, till harvest. He came out to us in his shirt, that night, with a fire-iron. I'd have done the same, in his place."`,
        do: [{ set: 'eyvind.met' }],
      },
      { if: [THAW], say: `"The east field's gone soft," says Eyvind. "Gorm says the first furrow's mine, because I'm the biggest." He looks out at it. "Ours went to iron a foot down, the last winters. This is good ground."` },
      { if: [COLD], say: `"It's a good fire," says Eyvind. "It's the first I've sat at since the wall."` },
      { say: `"It's good ground, under all that," says Eyvind. "Gorm keeps telling me so, and I keep believing him."` },
    ],
    topics: {
      key: `"It's to our door, at home." He turns it over in his fingers. "There's a door. That's about all there is, now. I went back once to see."`,
      eldmark: `"Two days past Eldmark, and smaller. You'll not have heard of it, and now nobody will."`,
      grain: `"Tied the way he tied it. Sigrun wanted to eat it, the fourth night, and I'd not let her. I said if we ate it, we'd be what they say we are." He shrugs. "We were that already. We just hadn't eaten it."`,
      reaver: `"We stood in a gap in the wall, one winter, and took what came through it." He does not say anything else about it.`,
      gorm: `"He's a good man. He thinks halves is fair. I'll not tell him."`,
      bandit: `"We stood in a gap in the wall, one winter, and took what came through it." He does not say anything else about it.`,
      name: `"Eyvind," he says again, in case you missed it the first time.`,
    },
    shrug: `Eyvind thinks it over for a long time, and then shakes his head, slowly, as if he were sorry about it.`,
    menu: [ask('eyvind', 'The seed', 'grain'), ask('eyvind', 'The key round his neck', 'key'), ask('eyvind', 'Where they came from', 'eldmark')],
  },

  sigrun: {
    id: 'sigrun',
    name: 'Sigrun',
    nouns: ['sigrun', 'woman'],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'long', tunic: 'green', legs: 'leather', boots: 'fur', cloak: 'green', slung: true },
    look: 'A woman with a short bow across her back and her sleeves rolled to the elbow. She has the same wide face as Eyvind, and looks at you as if she has not made up her mind about you yet.',
    talk: [
      { if: [COLD], say: `"Halla's put us by the door," says Sigrun, "so we can be got rid of quickly." She does not seem to mind.` },
      { say: `"Mind the fourth ewe," says Sigrun. "She bites. I like her."` },
    ],
    topics: {
      gorm: `"He came out in his shirt, with a fire-iron," says Sigrun. "I'd not slept for two days. It was the funniest thing I'd ever seen." She does not laugh now. "I'd not have laughed if I'd been warm."`,
      bandit: `"Ask Eyvind. He likes talking about it. I don't."`,
      bow: `"It was our father's. It's for hares." She looks at you. "Mostly."`,
      name: `"Sigrun."`,
    },
    shrug: `"Ask Eyvind," says Sigrun. "He likes talking."`,
    menu: [ask('sigrun', 'Gorm', 'gorm')],
  },

  oda: {
    id: 'oda',
    name: 'Oda',
    nouns: ['oda', 'girl'],
    spec: { skin: 'skin', hair: 'blond', hairStyle: 'short', tunic: 'leather', legs: 'grey', boots: 'fur', size: 0.9 },
    look: 'The youngest of the three, all elbows, in a coat made for somebody bigger, with straw in her hair.',
    talk: [
      { if: [COLD], say: `"Halla gave me two bowls," says Oda, very quietly. "Don't tell her I noticed."` },
      { if: [THAW], say: `"There's going to be lambs. Gorm says. I've named all of them, and some of them twice."` },
      { say: `"Gorm says I can have a lamb in the spring, if there are lambs." Oda thinks about it. "I've named it already."` },
    ],
    topics: {
      sock: `"You didn't tell them?" Oda looks very pleased. "Good."`,
      door: `"We had a door at home with marks on the post, for how tall we were. Mine were lowest." She thinks. "There was a dog, too. Before me."`,
      key: `"Eyvind's got the key. I don't know what for. There isn't a house."`,
      sheep: `"The fourth one bites. Sigrun likes her best. I like all of them best."`,
      name: `"Oda. They used to call me Little Oda, at home. I'm not, now."`,
    },
    shrug: `Oda looks at Sigrun, to see whether she ought to know, and Sigrun is not looking.`,
    menu: [ask('oda', 'Home', 'door')],
  },

  // She kneels in the hollow past the gate. What can be done there is in the room's rules.
  kneeler: {
    id: 'kneeler',
    name: 'The woman',
    // "Woman" is one of the baker's words; out here it can only mean this one.
    nouns: ['kneeler', 'woman', 'mother'],
    // A Thane's dark cloak and an old blue dress, under a fur of frost; white hair, white eyes.
    spec: { skin: 'cream', hair: 'grey', hairStyle: 'long', tunic: 'blue', legs: 'blue', boots: 'leather', dress: true, cloak: 'fur', collar: 'snow', eyes: 'white', hunch: true, ragged: true, bias: -0.1 },
    look: 'She might be any age. Frost has grown over her shoulders like a fur. Her eyes are open and white. Her hands are spread flat on the drift in front of her, the way you would put your hands on somebody\'s back to feel them breathing, and her lips are moving. On one of her hands is a brass ring.',
    lookWhen: [{ if: [{ flag: 'hollow.joined' }], look: 'Her lips have stopped. She is looking at you, and at your hand, and at the ring on it.' }],
    talk: [
      { if: [{ flag: 'hollow.joined' }], brief: true, say: 'She does not speak. She is looking at you, and at the ring on your hand.' },
      { brief: true, say: 'She does not answer, or turn her head. Her lips go on moving: ISKA, ISKA, ISKA, without a breath between.' },
    ],
    shrug: 'She does not hear you. She is saying the one word.',
  },
};

