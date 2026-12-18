// People met out in the wild: each stands once, somewhere in the generated country, wherever the
// world puts them, and each is somebody who wants something it costs them to want. None of them is
// needed for anything. Every one can be helped more than one way, mostly without a blow struck, by
// what anybody who has walked this far knows: fire, warmth, the words, the valley's own ways. What
// becomes of them is seen afterwards: in the valley, at a crossing, or where they were.
//
// Flags are kept under `meet.<id>.`: `met` on first coming there, `due` the tick by which,
// left alone, they will have gone their own way, and whatever else each one needs.

import type { CharDef, Cond, Effect, ItemDef, NpcDef, Rule, SightDef, TrailWords } from '../../engine/types';

const flag = (f: string, is?: string | boolean): Cond => (is === undefined ? { flag: f } : { flag: f, is });
const not = (c: Cond): Cond => ({ not: c });
const near = (id: string, d?: number): Cond => (d ? { near: id, d } : { near: id });
const set = (f: string, to?: string | boolean): Effect => (to === undefined ? { set: f } : { set: f, to });
const say = (s: string): Effect => ({ say: s });
const DAY = 9600;
/** Anything a fire could be made with. */
const SPARK: Cond = { any: [{ has: 'flint' }, { has: 'torch' }, { knows: 'flame' }] };
/** Every way of saying "make a fire" out here (as cold.ts has them). */
const KINDLE = [
  'light hearth', 'light camp', 'light', 'light woodpile', 'light hearth woodpile', 'light woodpile hearth', 'light hearth flint', 'light woodpile flint',
  'use flint', 'use flint hearth', 'use flint woodpile', 'use woodpile', 'use woodpile hearth', 'give woodpile hearth', 'use torch hearth', 'light hearth torch', 'camp', 'camp *',
];
/** Somebody's being met for the first time: and the clock started on how long they will wait. */
const meeting = (id: string, wait: number, more: Effect[] = []): Rule => ({
  enter: true, if: [not(flag(`meet.${id}.met`))], do: [set(`meet.${id}.met`), { run: 'until', arg: `meet.${id}.due=${wait}` }, ...more],
});
/** Gone their own way, with nobody to see them go: met, the time is up, and nothing else has become of them. */
const lapsed = (id: string, also: Cond[] = []): Cond[] => [flag(`meet.${id}.met`), { due: `meet.${id}.due` }, not(flag(`meet.${id}.gone`)), ...also];

// =============================================================================================
// Geir: a reaver walking north alone, to lock a door.
//
// His mother died at the toll-house wall, and the last thing she said was that she never locked
// the door. He has walked nine days from the south wall to lock it, and has stopped, because he is
// too cold to go on and knows that if he sits down he will not get up. The door was in Eldmark,
// and Eldmark burned its empty houses first, for the wood (Asgerd says so, at Eldmark Nick). What
// becomes of him: he sits by Asgerd's fire, or in Halla's inn, or he walks on north.

const G = 'meet.geir';
const geirWarm = flag(`${G}.warm`);
const geirTold = flag(`${G}.told`);
const geirHere: Cond[] = [not(flag(`${G}.gone`))];
/** What warms him: a fire, a thing to wear, a draught, hands. */
const warmGeir = (line: string): Effect[] => [set(`${G}.warm`), { run: 'until', arg: `${G}.due=${DAY * 2}` }, say(line)];
const SAT = 'He sits. He holds his hands so near the fire that you can smell the wool of his mittens, and for a while he does nothing else. Then he says, to the fire, "Geir," as if somebody had asked.';

const geirSight: SightDef = {
  id: 'walker', name: 'The Walker', biomes: ['open', 'pines', 'deadwood', 'crags'], minDepth: 2, side: 'n', meet: true, trail: 'geir',
  seen: 'A man is standing in the snow, facing north, and not moving.',
  seenWhen: [
    { if: [flag(`${G}.gone`, 'north')], seen: 'There is a trodden place in the snow where somebody stood a long time, and a line of boot prints going on from it, north.' },
    { if: [flag(`${G}.gone`)], seen: 'There is a trodden place in the snow where somebody stood a long time, and a dead fire beside it.' },
    { if: [geirWarm], seen: 'A man is sitting by a fire in the snow, with his back to the north.' },
  ],
  more: [{ if: [flag(`${G}.told`), flag(`${G}.gone`)], props: [{ t: 'campfire', x: -26, y: 2, v: 'ash' }] }],
  thing: {
    nouns: ['bedroll'],
    look: 'A roll of bedding on a strap, dropped in the snow by his feet. It has not been unrolled. The strap has worn a groove in the shoulder of his coat.',
    lookWhen: [{ if: [flag(`${G}.gone`)], look: 'A dent in the snow the shape of a roll of bedding, where one was dropped and picked up again.' }],
  },
  npcs: [
    { char: 'geir', x: 12, y: -4, dir: 'up', if: [...geirHere, not(geirWarm), not({ due: `${G}.due` })] },
    { char: 'geir', x: 12, y: -4, dir: 'up', if: [...geirHere, not(geirWarm), not(flag(`${G}.met`))] },
    { char: 'geir', x: 12, y: -4, dir: 'left', pose: 'sit', if: [...geirHere, geirWarm, not({ due: `${G}.due` })] },
  ],
  rules: [
    meeting('geir', DAY * 2),
    // Left to himself, he goes on north: whoever comes back finds where he stood, and where he went.
    { enter: true, if: lapsed('geir'), do: [set(`${G}.gone`, 'north')] },
    // A fire, made beside him.
    {
      on: KINDLE, if: [...geirHere, not(geirWarm), near('geir', 70), SPARK, { wood: true }, { not: { fire: true } }],
      do: [{ run: 'kindle' }, ...warmGeir(`The man looks at the fire for a long time, as if it might be a trick. Then his knees go, all at once, and ${SAT.charAt(0).toLowerCase()}${SAT.slice(1)}`)],
    },
    { on: ['sit', 'sit *', 'warm', 'warm *'], if: [...geirHere, not(geirWarm), { fire: true }, near('geir', 80)], do: warmGeir(`You sit down by the fire, and after a while, so does he. ${SAT}`) },
    // Something to wear, or to drink.
    ...['bearcloak', 'bearskin', 'pelt', 'muffler'].map((item): Rule => ({
      on: [`give ${item} geir`, `give ${item} man`, `give ${item} reaver`, `use ${item} geir`, `cover geir ${item}`, `cover man ${item}`, `equip ${item} geir`],
      if: [...geirHere, not(geirWarm), { has: item }],
      do: item === 'muffler'
        ? [say(`He looks at the purple muffler a long time. "Somebody made that for you," he says. "Keep it." But he lets you wind it round his neck, twice, and tuck the end in, and when you take it back an hour later he is sitting down.`), ...warmGeir(SAT.replace('the fire', 'his own hands'))]
        : [{ lose: item }, say(`You put it round his shoulders. He does not thank you; he holds it shut at his throat with both fists, and after a while his teeth stop. Then he sits down in the snow, which he said he would not do.`), ...warmGeir(SAT.replace('so near the fire that you can smell the wool of his mittens', 'in his armpits'))],
    })),
    { on: ['give tonic geir', 'give tonic man', 'give tonic reaver'], if: [...geirHere, not(geirWarm), { has: 'tonic' }], do: [{ lose: 'tonic' }, say('He drinks Runa\'s black stuff in one swallow, as if it were a dare, and coughs for a long time. Then the colour comes into his face as if somebody had slapped it.'), ...warmGeir('He sits down in the snow. "That\'s not ale," he says, and then, as if somebody had asked: "Geir."')] },
    { on: ['give potion geir', 'give potion man', 'give potion reaver'], if: [...geirHere, not(geirWarm), { has: 'potion' }], do: [say('"I\'m not hurt," says the man. "I\'m cold. There\'s no draught for cold." His eyes go back to the north.')] },
    // Hands: his own will not do it.
    { on: ['rub geir', 'rub man', 'clasp geir', 'clasp man', 'warm geir', 'warm man', 'rub *'], if: [...geirHere, not(geirWarm), near('geir', 60)], do: [say('You take his hands, mittens and all, and rub them between yours. He lets you, the way a horse lets you, watching the north the whole time. They are like wood.\n\n"Fire," he says at last. "If you\'ve a way to make one. I\'ve nothing to strike it with. They kept my flint at the wall."')] },
    // The words, said at a man who looks like one of the dead.
    { on: 'sol', if: [...geirHere, not(geirWarm)], do: [say('SOL. For a moment it is noon, and the man screws up his eyes against it, but he does not turn his face away from it.\n\n"I\'m not dead," he says, without looking round. "Not yet. Don\'t hurry me."')] },
    { on: 'sol', if: [...geirHere, geirWarm], do: [say('SOL. For a moment it is noon. Geir turns his face up into it with his eyes shut, the way a cat does. "Again," he says, when it has gone. You cannot. It has to come back to you first.')] },
    { on: 'iska', if: geirHere, do: [say('ISKA. Everything stops: the snow, the wind, the man\'s swaying. When the word lets go of him he shudders all over, like a dog.\n\n"Don\'t do that again," he says, very quietly.')] },
    { on: 'veth', if: geirHere, do: [say('VETH. The snow jumps away from him in a ring, and he stays where he is. "I\'ve been pushed by better," he says.')] },
    { on: 'orun', if: geirHere, do: [say('ORUN. Behind him his prints go back south across the snow, out of sight, and the snow keeps every place he stopped: a great many of them, each a little longer than the last, as if he had been arguing with somebody about whether to go on, and winning, so far.')] },
    { on: 'orun', do: [say('ORUN. The prints of somebody who stood here a long time come up clean out of the snow, and then go on.')] },
    { on: ['take bedroll', 'open bedroll', 'use bedroll'], if: geirHere, do: [say('"Leave that," says the man, without looking. "If I unroll it, I\'ll lie on it."')] },
    { on: ['take bedroll', 'open bedroll', 'use bedroll'], do: [say('There is nothing there now but the dent it left.')] },
    { on: ['attack geir', 'attack man', 'attack reaver', 'shoot geir', 'shoot man', 'push geir', 'push man'], if: geirHere, do: [say('He does not put his hands up. He does not even turn round. You find you cannot do it to somebody who will not turn round.')] },
    { on: ['follow', 'follow geir', 'follow man', 'follow tracks'], if: [flag(`${G}.gone`, 'north')], do: [say('The prints go north, one pair, and get further apart as they go: he was walking better, at the end. Somewhere up there is the wall, and the nick through it, and beyond that a town that is not there any more. You let him go.')] },
  ],
  asides: [
    { if: geirHere, say: ['The man is watching the north. Whatever that was, he did not see it.', '"Go on, if you\'re going," says the man, without looking round.'] },
    { say: ['The snow where he stood has nothing more to say about him.'] },
  ],
};

export const geir: CharDef = {
  id: 'geir',
  name: 'Geir',
  nouns: ['geir', 'man', 'reaver'],
  spec: { skin: 'skin', hair: 'brown', hairStyle: 'hood', beard: true, tunic: 'grey', legs: 'leather', boots: 'fur', cloak: 'leather', collar: 'fur', size: 1.04 },
  look: 'A man standing in the snow facing north, the way the dead stand when there is nothing in their way, with frost in his beard and his eyebrows. Then his breath goes up in a thin thread, and he sways, and stops himself. An iron door-key hangs at his neck on a thong: a reaver. He is not wearing enough for this, and has not been for days.',
  lookWhen: [
    { if: [geirWarm], look: 'A reaver of forty or so, sitting by the fire with his hands held out to it, and his back to the north as if it were a door he had shut. The iron key at his neck has come out from under his coat, and he keeps putting it back.' },
  ],
  talk: [
    { if: [geirTold], say: '"Where does a man go," says Geir, "with a key to nothing?" He turns it over. "Tell me somewhere, and I\'ll go there. I\'ve no better idea of my own."' },
    { if: [geirWarm], say: '"Geir," he says. "From the toll-house wall, the south one. Nine days." He spreads his fingers to the fire. "I\'m going to Eldmark, to lock a door."' },
    { say: '"Can\'t stop," says the man. His lips hardly move. "Stop, and you don\'t get up. Everybody knows that." He does not take his eyes off the north.' },
  ],
  topics: {
    eldmark: [
      { if: [geirWarm], say: '"Three days north and east of the nick," says Geir. "Forty roofs, and a moot-hall with everybody\'s name on the door. I was nine when we went. I remember the door, and the smell of the bakehouse, and that\'s all." He looks at the key. "That\'s more than most of them remember."' },
      { say: '"North," says the man. "Three days past the wall. I\'ll get there." He sways, and stops himself.' },
    ],
    key: [
      { if: [geirWarm], say: '"My mother\'s." He takes it out from under his coat, and closes his hand on it. "She died at the toll-house wall, a month back. Twenty years standing in a gap taking people\'s silver, and do you know what the last thing she said was? \'I never locked the door, Geir.\'" He puts it away. "So I\'m going to lock it."' },
      { say: '"It\'s a key," says the man. "It goes in a door. I\'m taking it there."' },
    ],
    door: [
      { if: [geirWarm], say: '"Green, with a crack in the top board where my father put his head through it once, drunk." He very nearly smiles. "I\'ll know it. She\'s not had a night\'s sleep in twenty years for it, and it\'s been standing open the whole time."' },
      { say: '"In Eldmark," says the man. "Where it\'s always been."' },
    ],
    weather: '"It\'s cold," says Geir. "It was cold at the wall. It\'s colder here. I expect it\'s colder in Eldmark." He shrugs. "Doors don\'t mind."',
    warmth: [
      { if: [geirWarm], say: '"Keep walking," says Geir, "and don\'t sit down." He looks at the fire he is sitting by. "That was the whole of it, till today."' },
      { say: '"Keep walking," says the man, "and don\'t sit down."' },
    ],
    mother: [
      { if: [geirWarm], say: '"She kept the chain at the toll-house wall with my uncle, twenty years. Took everybody\'s silver and never once looked them in the face." He rubs his hands. "She\'d have locked that door if it killed her. It did, near enough."' },
      { say: '"Dead," says the man. "A month. Leave it."' },
    ],
    toll: '"All of it," says Geir. "That was the rule. I never liked it, and I never said so, and that\'s the kind of man I am, it turns out."',
    village: [
      { if: [geirTold], say: '"Hollowmere." He says it as if it were a long word, the way they all do. "They\'d have me?" He looks at the key. "There\'s an inn, I heard. I\'ve silver. I\'ve twenty years of other people\'s silver."' },
      { say: '"I\'ve no business in a village," says Geir. "I\'ve business in Eldmark."' },
    ],
    name: '"Geir."',
  },
  shrug: [
    { if: [geirWarm], say: '"I wouldn\'t know," says Geir. "I\'ve stood in a gap in a wall for twenty years. You learn about walls."' },
    { say: '"Can\'t stop," says the man.' },
  ],
  menu: [
    { label: 'Where are you going?', say: 'ask geir about eldmark', if: [not(geirTold)] },
    { label: 'The key', say: 'ask geir about key', if: [not(geirTold)] },
    { label: 'Tell him what Asgerd said of Eldmark', say: 'tell geir about asgerd', if: [geirWarm, not(geirTold), flag('eldmark.burned')] },
    { label: 'Tell him what the fingerpost says', say: 'tell geir about sign', if: [geirWarm, not(geirTold), flag('sight.fingerpost')] },
    { label: 'Tell him Eldmark is gone', say: 'tell geir about truth', if: [geirWarm, not(geirTold), not(flag('eldmark.burned')), not(flag('sight.fingerpost'))] },
    { label: 'Eldmark Nick: Asgerd keeps a fire of Eldmark\'s beams', say: 'tell geir about nick', if: [geirTold, flag('eldmark.burned')] },
    { label: 'Hollowmere: there is an inn', say: 'tell geir about inn', if: [geirTold] },
  ],
  does: {
    give: [{ say: '"Keep it," says the man. "I\'ve all I need for where I\'m going."' }],
    thank: [{ say: '"What for?" says Geir.' }],
    pet: [{ if: [geirWarm], say: 'Geir looks at your hand on his shoulder. "Twenty years," he says, "nobody\'s done that who wasn\'t after my purse." He lets it stay.' }, { say: 'He does not seem to feel it.' }],
    kiss: [{ say: '"Steady," says the man.' }],
    else: [{ if: [geirWarm], say: '"Sit down," says Geir. "You\'re making me tired."' }, { say: '"Go on, if you\'re going," says the man.' }],
  },
};

/** The telling: what he says when he learns his door is gone, and where he goes after. */
const geirTelling: Rule[] = [
  {
    on: ['ask geir asgerd', 'ask man asgerd', 'ask reaver asgerd', 'ask geir truth', 'ask man truth'], if: [...geirHere, geirWarm, not(geirTold), flag('eldmark.burned')],
    do: [set(`${G}.told`), { score: 3, id: `${G}.told` }, say('You tell him what Asgerd said at the nick: that when the wood ran out in Eldmark they burned the houses, one at a time, the empty ones first.\n\nGeir laughs, once, and it hurts him. "The empty ones first," he says. "Ours was empty first. She left it open, and they burned it first." He takes the key off over his head and looks at it in his palm. "Well," he says. "It\'s locked now."\n\nHe sits a long while. Then: "Where does a man go, with a key to nothing?"')],
  },
  {
    on: ['ask geir sign', 'ask man sign', 'ask geir truth', 'ask man truth'], if: [...geirHere, geirWarm, not(geirTold), flag('sight.fingerpost')],
    do: [set(`${G}.told`), { score: 3, id: `${G}.told` }, say('You tell him about the fingerpost where no roads meet: ELDMARK, THREE DAYS, and under it, cut later and smaller, NOT ANY MORE.\n\nGeir looks at the fire. "Somebody went to the trouble of cutting that," he says. "With a knife, in the cold." He takes the key off over his head and weighs it. "You don\'t cut a thing like that unless you\'ve been."\n\nHe sits a long while. Then: "Where does a man go, with a key to nothing?"')],
  },
  {
    on: ['ask geir truth', 'ask man truth', 'ask geir asgerd', 'ask geir sign'], if: [...geirHere, geirWarm, not(geirTold)],
    do: [say('"You\'ve been?" says Geir. You have not. He looks at you until you look away, and then he looks back at the north. "Then you don\'t know," he says, "and nor do I."')],
  },
  {
    on: ['ask geir truth', 'ask man truth', 'ask geir asgerd', 'ask geir sign'], if: [...geirHere, not(geirWarm)],
    do: [say('Whatever you say, he does not hear it. He is holding himself upright by not listening to anything.')],
  },
  {
    on: ['ask geir nick', 'ask geir asgerd', 'ask man nick'], if: [...geirHere, geirTold, flag('eldmark.burned')],
    do: [set(`${G}.gone`, 'nick'), { score: 4, id: `${G}.home` }, say('"Asgerd." He turns the name over. "There was an Asgerd three doors down, with a mother who shouted. That\'ll be her." He gets up, slowly, the way the old get up, and hangs the key back round his neck. "A fire of Eldmark\'s own beams," he says. "That\'s Eldmark, then. What\'s left of it. I\'ll go and sit by it."\n\nHe kicks snow over the fire, carefully, and picks up the roll of bedding, and goes north, the way he was going. He walks better than he stood.')],
  },
  {
    on: ['ask geir inn', 'ask geir village', 'ask man inn', 'ask man village'], if: [...geirHere, geirTold],
    do: [set(`${G}.gone`, 'inn'), { score: 4, id: `${G}.home` }, say('"An inn." Geir looks at you as if you had said something in another language. "A door that shuts, and somebody to take your silver who looks you in the face." He gets up, slowly, and hangs the key back round his neck. "She\'d have liked that."\n\nHe kicks snow over the fire, carefully, picks up the roll of bedding, and turns his back on the north for the first time, and goes the way you tell him: toward Hollowmere.')],
  },
  ...['nick', 'inn', 'village'].map((t): Rule => ({ on: [`ask geir ${t}`, `ask man ${t}`], if: [...geirHere, not(geirTold)], do: [say('"I know where I\'m going," says the man.')] })),
];
geirSight.rules!.unshift(...geirTelling);

/** Where he went: at the nick, at the inn, and in what is said of him. */
export const geirAfter = {
  /** Asgerd, of the man who walked through. */
  asgerdTalk: [
    { if: [flag(`${G}.gone`, 'nick')], say: '"Geir\'s sat up tonight," says Asgerd. "First time in a month I\'ve slept lying down." She puts a beam on. "His mother was three doors down from mine. She shouted."' },
    { if: [flag(`${G}.gone`, 'north')], say: '"A man came up the nick a few nights back," says Asgerd, "walking like one of the dead, with frost in his beard. He didn\'t stop for the toll and nobody stopped him. He had a key." She puts a beam on. "He went on north. There\'s nothing north. I didn\'t tell him."' },
  ],
  asgerdTopic: [
    { if: [flag(`${G}.gone`, 'nick')], say: '"Geir Ulfarsson. He tried his key in the moot-hall door the night he came," says Asgerd. "It didn\'t fit. He knew it wouldn\'t. He sat down anyway." She looks at the door. "We\'ll burn it last."' },
    { if: [flag(`${G}.gone`, 'north')], say: '"He went on north," says Asgerd. "With a key in his fist like it was a torch. I didn\'t tell him. You don\'t tell a man like that anything."' },
    { if: [flag(`${G}.gone`, 'inn')], say: '"Geir? Ulfar\'s boy?" Asgerd puts a beam on. "In an inn. In Hollowmere." She laughs, for the first time you have heard. "His mother would have died. She did, didn\'t she."' },
    { say: '"There\'s a lot of Geirs," says Asgerd.' },
  ],
  geirAtNick: {
    id: 'geirnick', name: 'Geir', nouns: ['geir', 'man'],
    spec: geir.spec,
    look: 'Geir, sitting up by the fire of beams with a spear across his knees and his key outside his coat, where it can be seen. Somebody has given him a better pair of mittens.',
    talk: [{ say: '"Somebody has to sit up," says Geir. "They come up the nick after dark." He nods at the moot-hall door on its sledge. "My name\'s on it. Halfway down, small. I was nine." He puts a beam on. "It fits me better than the key did."' }],
    topics: {
      key: '"I tried it in the moot-hall door," says Geir, "the night I came. It didn\'t fit. I knew it wouldn\'t." He holds his hands to the fire. "I wear it outside my coat now. So they can see I\'ve got one."',
      door: '"Green, with a crack in the top board." He nods at the sledge. "That one\'s oak. That\'s all of us, that door. I\'ll sit by it till it goes on the fire, and then I\'ll sit by the fire."',
      asgerd: '"Her mother shouted," says Geir. "Mine never did. I don\'t know which is worse to remember." He puts a beam on. "She lets me sit up. That\'s something."',
      eldmark: '"This is it," says Geir, and nods at the fire. "That\'s Eldmark, burning. I came in time to get warm by it."',
      name: '"Geir."',
    },
    shrug: '"I only know about walls," says Geir. "And doors, now."',
    menu: [{ label: 'The key', say: 'ask geirnick about key' }, { label: 'Eldmark', say: 'ask geirnick about eldmark' }],
    does: { else: [{ say: '"Sit down," says Geir. "There\'s room. There\'s more room every night."' }], give: [{ say: '"Wood, if you\'ve any," says Geir. "That\'s the only thing anybody wants up here."' }] },
  } as CharDef,
  geirAtInn: {
    id: 'geirinn', name: 'Geir', nouns: ['geir', 'reaver'],
    spec: geir.spec,
    look: 'A reaver in the corner by the door, with an iron key on a thong at his neck and his back to the wall, and a cup he is making last. Every time the door opens, he watches it shut.',
    talk: [{ say: '"You sent me," says Geir. "She takes my silver and looks me in the face." He watches the door shut behind somebody. "It shuts," he says. "Every time. I could sit and watch it all day, and Halla says I do."' }],
    topics: {
      key: '"I keep it," says Geir. "It doesn\'t open anything. Nor does Halla\'s, she says, the inn\'s never been locked." He turns the cup. "Everybody\'s got a key to something that isn\'t there any more. I just wear mine where you can see it."',
      door: '"That one," says Geir, and nods at the inn\'s door. "It\'ll do."',
      eldmark: '"Gone," says Geir. "I\'m not. That\'s the whole of it."',
      village: '"They look at me," says Geir. "I\'d look at me. A reaver in the corner." He drinks. "Halla says they\'ll stop when there\'s somebody newer to look at."',
      name: '"Geir."',
    },
    shrug: '"Ask Halla," says Geir. "She knows everything that happens in here, and most of what doesn\'t."',
    menu: [{ label: 'The key', say: 'ask geirinn about key' }, { label: 'The village', say: 'ask geirinn about village' }],
    does: { else: [{ say: '"Sit down," says Geir, and moves his cup over. "There\'s room."' }], give: [{ say: '"I\'ve silver," says Geir. "Twenty years of other people\'s. I\'m drinking it back to them a cup at a time."' }] },
  } as CharDef,
  /** Halla, once he is at the inn. */
  halla: '"There\'s a reaver in my corner who says you sent him," says Halla. "He pays. He doesn\'t talk. He watches the door shut every time it shuts, like he\'s never seen one." She wipes the counter. "I\'ve had worse in that corner. I\'ve had Ulf."',
};

export const geirTrail: TrailWords = {
  prints: ['boots'],
  seen: 'One pair of boot prints crosses the snow here, fresh, going {way}.',
  read: [
    'Boot prints, one pair, fresh: going {way}, alone. Hobnails, the kind reavers wear. The stride is short, and it is not straight: it wanders, and comes back to the line, and wanders.',
    'The prints go on {way}. Here they stop, and stand a long time, and the snow round them is trodden down, as if whoever made them had stamped to get warm. Then they go on.',
    'The prints go on {way}, shorter in the stride than before. They stop more often now.',
  ],
  fresh: 'They are new: made today, and the edges still sharp.',
  old: 'They are new: made today, and the edges still sharp.',
  start: 'Wherever they began, it was a long way back: the snow in the heel of each print is packed hard, the way it packs under somebody who has walked on it for days.',
  near: 'Whoever made them is not far ahead: {way}, and going slowly.',
  endSeen: 'Fresh boot prints come in from the {from}, to where the man is standing.',
  end: 'The prints come in from the {from}, to where he stands, and stop. Behind him the snow is trodden flat in a little ring, where he has been standing a long time, stamping, and not going on.',
  follow: 'You follow the prints {way}.',
  back: 'You follow the prints back the way they came, {from}.',
  orun: 'ORUN. The prints come up out of the snow sharp and dark, all the way back south: one man, walking north, for days. Every place he stopped is there, and every one is longer than the one before.',
  more: [{ on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'You set your boot in one of the prints. It is a man\'s, and the hobnails have worn down on the inside of the heel: somebody who has walked a long way, and stands with his weight on his heels.' }],
};

// =============================================================================================
// Hild and Kol: a widow keeping her husband's cairn, so that he will stay.
//
// Orm died four days ago on the road to the valley; they could not dig, so they built stones over
// him. Hild will not leave him: out here the dead get up and walk north, and she thinks that while
// she sits by him he will not. Kol, her son, will not leave her. In Hollowmere the dead are kept
// under the barrow's stone; told so, she will take Orm there. Left alone, she sits until he gets up,
// and goes north after him, and the boy after her.

const H = 'meet.hild';
const hildWarm = flag(`${H}.warm`);
const hildHere: Cond[] = [not(flag(`${H}.gone`))];
const hildGoes = flag(`${H}.gone`, 'valley');
const hildWalked = flag(`${H}.gone`, 'north');

const hildSight: SightDef = {
  id: 'cairnwatch', name: 'The Cairn Watch', biomes: ['open', 'crags', 'deadwood', 'ruin'], minDepth: 2, meet: true,
  seen: 'A long cairn of stones has been heaped up here, new, and a woman is sitting on a loaded sledge beside it.',
  seenWhen: [
    { if: [hildWalked], seen: 'A long cairn of stones stands here, broken open at one end from the inside, and a loaded sledge beside it with nobody on it.' },
    { if: [hildGoes], seen: 'Field stones lie scattered in the snow in a long heap, where a cairn was taken down again, carefully.' },
  ],
  prop: { t: 'cairn', v: 'long' },
  when: [{ if: [hildWalked], prop: { t: 'cairn', v: 'broken' } }, { if: [hildGoes], prop: { t: 'cairn', v: 'down' } }],
  more: [
    { if: [not(hildGoes)], props: [{ t: 'sledge', x: 34, y: 2, v: 'load' }] },
    { if: hildHere, props: [{ t: 'campfire', x: -34, y: 4, v: 'ash' }] },
  ],
  thing: {
    nouns: ['cairn'], reach: 40, try: ['look at the cairn'],
    look: 'A heap of field stones as long as a man, piled carefully and higher than it needs to be. Somebody has gone a long way for some of them: they are not the stones of this place. A pair of big mittens has been laid on the top stone, one on the other.',
    lookWhen: [
      { if: [hildWalked], look: 'The cairn is broken open at the head end, from inside: the stones are thrown outward, not pulled. The big mittens are gone from the top stone. The prints that come out of it are bare feet, going north; a woman\'s boots go after them, and a boy\'s after hers.' },
      { if: [hildGoes], look: 'The stones have been taken down one at a time and laid in a row on the snow, the way you would unpack something you meant to pack again. Whoever was under them has gone, on a sledge, south toward the valley.' },
    ],
  },
  npcs: [
    { char: 'hild', x: 34, y: -2, dir: 'left', pose: 'sit', if: [...hildHere, not({ due: `${H}.due` })] },
    { char: 'hild', x: 34, y: -2, dir: 'left', pose: 'sit', if: [...hildHere, not(flag(`${H}.met`))] },
    { char: 'kol', x: -30, y: -6, dir: 'right', wander: [-46, -10, -14, 2], if: [...hildHere, not({ due: `${H}.due` })] },
    { char: 'kol', x: -30, y: -6, dir: 'right', wander: [-46, -10, -14, 2], if: [...hildHere, not(flag(`${H}.met`))] },
  ],
  rules: [
    meeting('hild', DAY * 2),
    { enter: true, if: lapsed('hild'), do: [set(`${H}.gone`, 'north')] },
    // A fire for them.
    {
      on: KINDLE, if: [...hildHere, not(hildWarm), SPARK, { wood: true }, { not: { fire: true } }],
      do: [{ run: 'kindle' }, set(`${H}.warm`), { run: 'until', arg: `${H}.due=${DAY * 2}` }, say('The boy is at the fire before it has properly caught, on his knees, feeding it. "I couldn\'t get ours to stay in," he says. "Everything\'s wet." He looks round at his mother. "Mam. Mam, there\'s a fire."\n\nAfter a while the woman gets down off the sledge and comes and sits by it, with her back to the cairn, which is the first time she has had her back to it in four days, by the look of the snow.')],
    },
    { on: ['sit', 'sit *', 'warm', 'warm *'], if: [...hildHere, not(hildWarm), { fire: true }], do: [set(`${H}.warm`), say('You sit by the fire. The boy comes, and then, after a long time, his mother, with her back to the cairn.')] },
    // The words.
    { on: 'iska', if: hildHere, do: [say('ISKA. Everything stops: the boy\'s stamping, the woman\'s breath, the snow coming down. It is very quiet. When the word lets go, Hild says, without turning round, "Do that again. Do that for always."\n\nYou cannot. It does not hold, not for always, not for anybody.')] },
    { on: 'sol', if: hildHere, do: [say('SOL. For a moment it is noon, and the stones of the cairn are warm, as if the sun had been on them all day. Hild puts both hands flat on them and shuts her eyes. Then it is winter again.')] },
    { on: 'veth', if: hildHere, do: [say('VETH. The snow jumps back from the cairn, and the top stones roll off it. Hild screams, once, and is on her feet; the boy is there before her, piling them back, faster than you would think anybody could lift a stone that size.\n\nNeither of them looks at you for a while after that.')] },
    { on: 'orun', if: hildHere, do: [say('ORUN. The stones go thin as horn. Under them a big man lies on his back, in his coat, with his hands laid on his chest the way they laid them. But they are not quite where they were laid. The fingers have moved, a little, toward the buckle of his belt, the way a man\'s do who is thinking about getting up.\n\nYou let the word go. Hild is watching you.')] },
    { on: 'orun', if: [hildWalked], do: [say('ORUN. In the hollow under the stones there is the shape where a man lay four days, and then the shape of him sitting up.')] },
    { on: ['take cairn', 'push cairn', 'open cairn', 'dig cairn', 'pull cairn', 'attack cairn'], if: hildHere, do: [say('"Leave him be," says the boy, and is between you and the stones. "You leave him be."')] },
    { on: ['look cairn', 'pet cairn'], if: [...hildHere, near('cairnwatch', 40)], do: [say('A heap of field stones as long as a man, piled carefully and higher than it needs to be. A pair of big mittens has been laid on the top stone, one on the other. Hild watches your hand, and you take it away.')] },
    { on: ['follow', 'follow tracks', 'follow hild', 'follow woman'], if: [hildWalked], do: [say('The bare prints go north. They do not wander and do not stop. Hers go after them, and stop, often, and go on. The boy\'s go after hers. You follow them a little way, until the snow has taken them, and come back.')] },
    ...['eldmark', 'key'].map((t): Rule => ({ on: [`ask hild ${t}`, `ask kol ${t}`], do: [say('"We\'re from Stenness," says Kol. "Up the coast. There was nobody left there to be from it with."')] })),
  ],
  asides: [
    { if: hildHere, say: ['Hild does not look round. The boy does, and then looks back at his mother.', 'The boy watches you do it, and says nothing. His mother watches the stones.'] },
    { say: ['There is nobody here to mind.'] },
  ],
};

/** Taken to the valley: told of the barrow, and gone. */
const toValley = (promised: boolean): Effect[] => [
  set(`${H}.gone`, 'valley'), ...(promised ? [set(`${H}.promised`)] : []), { score: 5, id: `${H}.valley` }, { run: 'pass', arg: 400 },
  say(`${promised ? '"They will," you say.\n\nHild looks at you a long time, the way you look at ice before you step on it. Then she nods.' : '"I don\'t know," you say. "Ask them."\n\n"Then we\'ll ask," says Hild.'}\n\nIt takes the three of you an hour to take the cairn down, a stone at a time, and Hild will not have any of them thrown. Orm is heavier than he looks, and colder; the boy gets the sledge under him, and his mother sits on the end of it with her hand on him, the way she sat by the stones. Kol gets into the traces.\n\n"South, and over the ford," you tell him. "Ask for the Elder."\n\n"Marta Coldhand," says the boy, who has been listening to everybody he met on the road. He leans into the harness. "Mam. Hold on to him."`),
];

export const hild: CharDef = {
  id: 'hild',
  name: 'Hild',
  nouns: ['hild', 'woman', 'mother'],
  spec: { skin: 'skin', hair: 'grey', hairStyle: 'long', tunic: 'blue', legs: 'grey', boots: 'fur', cloak: 'grey', dress: true, collar: 'fur', size: 0.96 },
  look: 'A woman of fifty or so, sitting on the end of a loaded sledge with a quilt round her shoulders, beside the cairn and as near to it as she can get. Her face has gone the grey of somebody who has not been warm in days. She does not look at you; she is watching the stones.',
  lookWhen: [{ if: [hildWarm], look: 'A woman of fifty or so, sitting by the fire with her back to the cairn and her hands in her lap. She keeps turning her head, as if somebody behind her had said something.' }],
  talk: [
    { if: [hildWarm], say: '"Orm," says the woman, as if you had asked. "Forty years. He never went anywhere without telling me where. Not once." She does not look round at the stones. "He\'ll not start now. Not while I\'m sat here."' },
    { say: '"He never went anywhere without telling me," says the woman, and does not look at you. "Forty years. He\'ll not start now."' },
  ],
  topics: {
    man: '"Orm. He pulled that sledge from the coast with me on it half the way, and then he sat down to get his breath and didn\'t." She looks at the mittens on the top stone. "We couldn\'t dig. You can\'t dig, out here. Kol fetched stones for a day."',
    wight: '"I know what they do," says Hild. "I\'ve seen them go by. Three of them, the first night, walking north, and one of them had a baby in a shawl." She pulls the quilt round. "They don\'t go while somebody\'s with them. I don\'t know that. I think it."',
    barrow: 'Hild does not answer. She is listening to the stones.',
    boy: '"Kol." She does not look at him. "He\'ll go when I go. He\'s like his father that way."',
    village: '"There\'s a village somewhere south of here, they told us on the road. With eleven fires." Hild looks at the cairn. "Fires are for the living."',
    weather: '"I can\'t feel my feet," says Hild, as if it were somebody else\'s news. "I couldn\'t yesterday, either."',
    warmth: '"He was always the warm one," says Hild. "In bed. You\'d put your feet on him."',
    name: '"Hild. That\'s Orm. That\'s Kol." She means the stones, and then the boy.',
  },
  shrug: [{ say: 'Hild does not answer. She is listening to the stones.' }],
  menu: [
    { label: 'Who is under the stones?', say: 'ask hild about man' },
    { label: 'The dead walk out here', say: 'ask hild about wight' },
    { label: 'Hollowmere keeps its dead', say: 'tell hild about barrow' },
  ],
  does: {
    give: [{ say: '"Give it the boy," says Hild. "He eats."' }],
    thank: [{ say: 'Hild nods, a very little.' }],
    pet: [{ say: 'Hild lets your hand stay on her shoulder. She is cold through the quilt, the way a stone is cold.' }],
    clasp: [{ say: 'Her hand is like a stone that has been out all night. She lets you hold it, and does not look away from the cairn.' }],
    kiss: [{ say: 'Hild lets you, and does not hold on, and does not look away from the cairn.' }],
    comfort: [{ say: '"He\'s not going anywhere," says Hild. "That\'s all the comfort I want."' }],
    else: [{ say: 'Hild does not look round.' }],
  },
};

export const kol: CharDef = {
  id: 'kol',
  name: 'Kol',
  nouns: ['kol', 'boy'],
  spec: { size: 0.86, skin: 'skin', hair: 'blond', hairStyle: 'short', tunic: 'red', legs: 'leather', boots: 'fur', cloak: 'leather' },
  look: 'A boy of fourteen or so with a hatchet in his belt, stamping up and down beside a dead fire to keep his feet alive. He has his father\'s mittens on the cairn and his own on his hands, and his hands are too big for them.',
  talk: [
    { if: [hildWarm], say: '"She\'s not said that many words since he went down," says Kol, low. "That\'s the fire." He looks at the cairn. "She thinks if she sits here he\'ll stay put. He won\'t. Everybody knows they don\'t."' },
    { say: '"She won\'t come," says the boy, not loud. "Three nights. She thinks if she sits here he\'ll stay put." He looks at the cairn. "They don\'t stay put. Everybody knows that."' },
  ],
  topics: {
    man: '"Da." Kol kicks the snow. "He pulled the sledge from the coast. I said I\'d take a turn and he said when you\'re bigger." He looks at his hands. "I\'m bigger now."',
    mother: '"I\'m not leaving her," says Kol, as if you had suggested it. "Don\'t say it. Everybody on the road said it. I\'m not."',
    wight: '"I\'ve seen them," says Kol. "I know what they do. I keep the hatchet by me." He touches it. "I don\'t know if I could. If it was Da."',
    barrow: '"In Hollowmere? There\'s a stone that takes the whole village to move." He has heard of it. "If she\'d listen to me. She won\'t listen to me. I\'m his son, so I\'m wrong."',
    village: '"Hollowmere," says Kol. "We were going. The Elder\'s called Coldhand. There\'s a fire that never goes out." He stamps. "That\'s what they said on the road."',
    name: '"Kol."',
  },
  shrug: '"I don\'t know," says Kol. "Ask her. She won\'t answer, but ask her."',
  menu: [
    { label: 'Your mother', say: 'ask kol about mother' },
    { label: 'Your father', say: 'ask kol about man' },
  ],
  does: {
    give: [{ say: '"We\'ve food," says Kol, too fast. "We\'re all right."' }],
    thank: [{ say: '"For what?" says Kol.' }],
    pet: [{ say: 'Kol shrugs your hand off, not hard. "I\'m all right."' }],
    else: [{ say: '"Don\'t," says Kol. "Not now."' }],
  },
};

const hildTelling: Rule[] = [
  {
    on: ['ask hild barrow', 'ask woman barrow', 'ask hild village', 'ask mother barrow'], if: [...hildHere, not(hildWarm)],
    do: [say('You tell her about Hollowmere\'s barrow. She does not answer. She is listening to the stones, and you are not sure she has heard a word.\n\n"She\'s too cold to hear," says the boy, low. "She\'s been too cold since the second night."')],
  },
  {
    on: ['ask hild barrow', 'ask woman barrow', 'ask mother barrow'], if: [...hildHere, hildWarm, not(flag(`${H}.heard`))],
    do: [set(`${H}.heard`), say('You tell her about Hollowmere\'s barrow: where the village puts its dead, with a stone across the door that it takes the whole village to move. And that nothing has ever come out.\n\nHild turns round, for the first time, and looks at you. "Nothing?"\n\n"They say there\'s a reaver\'s mother under stones outside that door," says the boy, "who wasn\'t even from there. They said, on the road." He is holding his breath.\n\nHild looks at the cairn, and back at you. "Would they have him?" she says.')],
  },
  { on: ['yes', 'ask hild promise', 'ask hild yes'], if: [...hildHere, flag(`${H}.heard`)], do: toValley(true) },
  { on: ['no', 'ask hild truth', 'ask hild no'], if: [...hildHere, flag(`${H}.heard`)], do: toValley(false) },
];
hildSight.rules!.unshift(...hildTelling);
hild.menu!.push(
  { label: '"They will."', say: 'tell hild about promise', if: [flag(`${H}.heard`)] },
  { label: '"I don\'t know. Ask them."', say: 'tell hild about truth', if: [flag(`${H}.heard`)] },
);
hild.menu![2].if = [not(flag(`${H}.heard`))];
hild.topics!.barrow = [{ if: [hildWarm, flag(`${H}.heard`)], say: '"Would they have him?" says Hild again. She is waiting.' }, { say: 'Hild does not answer. She is listening to the stones.' }];

/** What the valley says, once they are in it. */
export const hildAfter = {
  martaTalk: [
    { if: [flag(`${H}.gone`, 'valley'), flag(`${H}.promised`)], say: '"A woman came over the ford yesterday with her husband on a sledge and her boy in the traces," says Marta. "She said a Thane told her Hollowmere would have him." She looks at you a long moment. "You were right. We had him. He\'s under stones by the barrow door, outside it, where I can see him from my step." She folds her hands. "Next time, ask me first. I\'d like to be the one who says it."' },
    { if: [flag(`${H}.gone`, 'valley'), not(flag(`${H}.promised`))], say: '"A woman came over the ford yesterday with her husband on a sledge and her boy in the traces," says Marta. "She asked me would we have him. She said a Thane had told her to ask." She folds her hands. "He\'s under stones by the barrow door, outside it. I said yes before she\'d finished asking."' },
  ],
  odd: '"Hild\'s boy works the bellows," says Odd, "like he\'s angry at them. Good. Iron likes that." He turns something in the fire. "He talks about his father to the anvil. I let him."',
  sigga: '"Hild\'s with me, in the bakehouse," says Sigga. "She doesn\'t talk. She shapes dough. She\'s better at it than I am, and I\'ve told her so, and she said Orm always said that." Sigga punches the dough. "She goes up to the barrow door every morning before it\'s light, Halla says, and tells him where she\'s going."',
};

// =============================================================================================
// Dagny and Unn: a fire carried from home.
//
// They are from a farm up the coast, going south to the valley: Unn, her daughter Dagny, and a
// baby on the sledge. They have no flint. They never needed one: they had Grandmother's fire, which
// has not been out in that house in living memory, and they have carried it in a horn. Dagny was
// to keep it, and fell asleep, and now there is one red point left. Saved, or let go and a new fire
// made in its place, they go on to Hollowmere; and what Dagny was told is what she tells there.

const D = 'meet.dagny';
const dOld = flag(`${D}.old`);
const dNew = flag(`${D}.new`);
const dDead = flag(`${D}.dead`);
const dDone = flag(`${D}.done`);
const dHere: Cond[] = [not(flag(`${D}.gone`))];
/** The coal still alive, just, and nothing yet done about it. */
const dFaint: Cond[] = [not(dOld), not(dNew), not(dDead)];

/** Grandmother's fire, brought back. */
const dagnySaved = (how: string): Effect[] => [
  set(`${D}.old`), set(`${D}.done`), { score: 5, id: `${D}.fire` }, { warm: 40 },
  say(`${how}\n\nDagny has the horn back before you can give it her. She tips the coal into a nest of birch-bark from her apron, and blows, and blows, and it takes; and she builds it up a twig at a time, with her tongue between her teeth, as if she had been shown how a thousand times and never been let do it.\n\nWhen it is burning she sits back on her heels. "Mother," she says. "Mother. It's Grandmother's." The woman on the sledge puts her face in the baby's blanket for a while.\n\n"We'll stop the night by it," says Unn, at last. "Then south. They say there's a village."`),
];

const dagnySight: SightDef = {
  id: 'carriedfire', name: 'The Carried Fire', biomes: ['open', 'pines', 'mere', 'deadwood'], minDepth: 2, meet: true, trail: 'dagny',
  seen: 'A sledge has stopped here, with a woman on it. A girl is kneeling at a dead fire in the snow, with her face down by a cow\'s horn, blowing into it.',
  seenWhen: [
    { if: [flag(`${D}.gone`, 'on')], seen: 'There is a dead fire here, with snow coming back over it, and a cow\'s horn lying in the ashes. The grooves of a sledge go on south from it.' },
    { if: [flag(`${D}.gone`)], seen: 'There is a fire-ring here, burnt down to a good bed of ash, and the grooves of a sledge going on south from it.' },
    { if: [dOld], seen: 'A sledge has stopped here, with a woman on it, and a girl is feeding a fire in the snow a twig at a time.' },
    { if: [dNew], seen: 'A sledge has stopped here, with a woman on it, and a girl is sitting by a fire in the snow.' },
  ],
  prop: { t: 'campfire', v: 'ash' },
  when: [{ if: [...dHere, dOld], prop: { t: 'campfire' } }],
  more: [{ if: dHere, props: [{ t: 'sledge', x: 58, y: -4, v: 'load' }] }],
  thing: {
    nouns: ['ale', 'ember'], reach: 50, try: ['blow on the coal'],
    look: 'A cow\'s horn, stopped with clay and bound with wire, the kind you carry coals in. Down inside it, on a bed of ash, there is one red point, no bigger than a seed. While you watch, it goes grey at the edge, and comes back.',
    lookWhen: [
      { if: [flag(`${D}.gone`, 'on')], look: 'A cow\'s horn, stopped with clay and bound with wire, lying in the ashes where it was dropped. Or put. It is cold, and there is nothing in it but ash.' },
      { if: [flag(`${D}.gone`)], look: 'Nothing but ash, and a ring of stones, and a little heap of birch-bark that somebody had ready and never needed.' },
      { if: [dOld], look: 'The horn is empty now. Everything that was in it is in the fire.' },
      { if: [dDead], look: 'A cow\'s horn, stopped with clay. The girl has it in both hands, in her lap. There is nothing in it but ash.' },
    ],
  },
  npcs: [
    { char: 'dagny', x: 16, y: -4, dir: 'left', pose: 'kneel', if: [...dHere, not(dDone), not({ due: `${D}.due` })] },
    { char: 'dagny', x: 16, y: -4, dir: 'left', pose: 'kneel', if: [...dHere, not(flag(`${D}.met`))] },
    { char: 'dagny', x: 18, y: 2, dir: 'left', pose: 'sit', if: [...dHere, dDone] },
    { char: 'unn', x: 54, y: -8, dir: 'left', pose: 'sit', if: [...dHere, not({ due: `${D}.due` })] },
    { char: 'unn', x: 54, y: -8, dir: 'left', pose: 'sit', if: [...dHere, not(flag(`${D}.met`))] },
    { char: 'unn', x: 54, y: -8, dir: 'left', pose: 'sit', if: [...dHere, dDone] },
  ],
  rules: [
    meeting('dagny', DAY * 2),
    // Once it is settled, they stop the night, and go on: whoever comes back finds the ashes.
    { enter: true, if: [dDone, ...dHere], do: [set(`${D}.gone`, 'valley')] },
    // Left alone, the coal goes out, and they go on without it.
    { enter: true, if: lapsed('dagny'), do: [set(`${D}.gone`, 'on')] },
    // Warm breath.
    {
      on: ['blow', 'blow ale', 'blow ember', 'blow hearth', 'blow *', 'use self ember', 'use self ale', 'warm ember', 'warm ale'], if: [...dHere, ...dFaint, near('carriedfire', 90), { cold: 2 }],
      do: [say('You take the horn from her and blow into it, gently, the way she was doing. Your breath is no warmer than hers. The red point goes small, and smaller, and comes back, just.\n\n"You\'re as cold as me," says the girl, and takes it back. "It wants warm breath. Mother\'s is cold too. Everybody\'s is."')],
    },
    {
      on: ['blow', 'blow ale', 'blow ember', 'blow hearth', 'blow *', 'use self ember', 'use self ale', 'warm ember', 'warm ale'], if: [...dHere, ...dFaint, near('carriedfire', 90)],
      do: dagnySaved('You take the horn from her, and cup it in your hands, and breathe into it: slowly, the way you would breathe on a bird you had picked up. Your breath is warm. You did not know, until now, how warm.\n\nThe red point thinks about it. Then it spreads, the width of a fingernail, and another, and goes from red to orange at the heart.'),
    },
    { on: ['blow', 'blow ale', 'blow ember', 'blow *'], if: [...dHere, dDead], do: [say('"It\'s out," says Dagny, and holds the horn against her. "You can\'t blow on out."')] },
    // The words.
    { on: 'sol', if: [...dHere, ...dFaint], do: dagnySaved('SOL. For a moment it is noon, high summer noon, and everything it touches is warm through: the snow, the horn, the girl\'s red hands. Down in the horn the red point drinks it, the way a plant drinks.') },
    { on: 'sol', if: dHere, do: [say('SOL. For a moment it is noon, and Dagny turns her face up into it with her eyes shut. "That\'s what the house was like," she says, "in the summer. With the door open."')] },
    {
      on: 'iska', if: [...dHere, ...dFaint],
      do: [set(`${D}.dead`), say('ISKA. Everything stops: the girl\'s breath, the snow, the baby\'s crying on the sledge. Down in the horn, the red point stops too, and when the word lets go it does not start again. It is grey.\n\nDagny looks into the horn a long time. Then she puts the clay stopper back in it, carefully, as if that mattered now, and holds it in her lap.\n\nShe does not look at you. Her mother does.')],
    },
    { on: 'iska', if: dHere, do: [say('ISKA. Everything stops, and the fire lies down flat on its sticks. Dagny is between you and it before it has stood up again, with her arms out. "Don\'t," she says. "Don\'t you."')] },
    {
      on: 'veth', if: [...dHere, ...dFaint],
      do: [set(`${D}.dead`), say('VETH. The snow jumps away in a ring, and the ash with it, and the horn out of the girl\'s hands. It lands in the snow, and the coal rolls out of it, and hisses, and is black.\n\nDagny gets up and goes and picks up the horn, and the black coal, and puts the coal back in the horn, and stoppers it, and comes back and kneels down where she was. She does not look at you. Her mother does.')],
    },
    { on: 'veth', if: dHere, do: [say('VETH. The fire leans away from the word, and comes back. "Don\'t," says Dagny. "Don\'t you."')] },
    { on: 'orun', if: dHere, do: [say('ORUN. The snow round the dead fire shows what it has seen: a ring of small knees, and small boots, and the dent of a head laid down on an arm, a long time, the way you lie down when you mean to rest your eyes for a moment.')] },
    { on: 'orun', do: [say('ORUN. Small boots, a woman\'s, the grooves of a sledge going south, and a little round dent in the ashes where something was laid down and left.')] },
    { on: ['take ale', 'take ember', 'open ale'], if: [...dHere, not(dOld)], do: [say('"No," says Dagny, and has it against her chest. "It\'s not yours to hold. It\'s Grandmother\'s."')] },
    { on: ['take ale', 'take ember'], if: [flag(`${D}.gone`, 'on')], do: [say('You leave it. Whoever left it here left it on purpose.')] },
    { on: ['follow', 'follow tracks', 'follow sledge'], if: [flag(`${D}.gone`)], do: [say('The grooves go south, toward the valley, a woman\'s boots between them and a child\'s beside. You know where they are going. You let them go there.')] },
  ],
  asides: [
    { if: [...dHere, not(dDone)], say: ['Dagny does not look up. She is blowing into the horn, little breaths, the way you would blow on a sore finger.', '"Hush," says the woman on the sledge, to the baby, or to you.'] },
    { if: dHere, say: ['Dagny is feeding the fire, and does not look round.'] },
    { say: ['There is nobody here but the ashes.'] },
  ],
};

/** A new fire, made by the player: and then she asks. */
const dagnyKindle: Rule = {
  on: KINDLE, if: [...dHere, not(dOld), not(dNew), SPARK, { wood: true }, { not: { fire: true } }],
  do: [{ run: 'kindle' }, set(`${D}.new`), { warm: 30 }, { score: 3, id: `${D}.fire` },
    say('Dagny watches your fire take as if it were something being done to her. When it is burning she gets up, slowly, and comes and kneels by it, and takes the stopper out of the horn and tips what is in it into the flames: a little ash, and the grey coal, if it is a coal any more.\n\nThen she looks up at you. "Did it catch?" she says. "Is it hers in there now? Or is it yours?"\n\nOn the sledge, her mother has stopped hushing the baby, and is waiting to hear what you say.')],
};

const dagnyAnswers: Rule[] = [
  {
    on: ['yes', 'ask dagny promise', 'ask girl promise', 'ask dagny yes'], if: [...dHere, dNew, not(dDone)],
    do: [set(`${D}.done`), set(`${D}.told`, 'hers'), say('"It caught from hers," you say.\n\nDagny looks at the fire a long time, as if she could see which flames were which. Then she nods, hard, and puts the empty horn away inside her coat.\n\nBehind her, on the sledge, her mother looks at you, and does not say anything at all. After a while she nods too, a very little.')],
  },
  {
    on: ['no', 'ask dagny truth', 'ask girl truth', 'ask dagny no'], if: [...dHere, dNew, not(dDone)],
    do: [set(`${D}.done`), set(`${D}.told`, 'mine'), say('"It\'s a new fire," you say. "Hers was too far gone."\n\nDagny\'s face does a thing, and stops. "Then it\'s gone," she says. "A hundred years, and I let it."\n\n"It\'s a fire," says her mother, from the sledge. "That\'s all a fire ever was. My mother would have told you that, if anybody had ever let hers go out long enough to ask her."\n\nDagny looks at the new fire for a long time. Then she takes a coal out of it with two sticks, and puts it in the horn, and stoppers it. "Then this one\'s mine," she says. "I\'ll be the grandmother of it."')],
  },
];
dagnySight.rules!.unshift(dagnyKindle, ...dagnyAnswers);

export const dagny: CharDef = {
  id: 'dagny',
  name: 'Dagny',
  nouns: ['dagny', 'girl'],
  spec: { size: 0.78, skin: 'skin', hair: 'red', hairStyle: 'long', tunic: 'red', legs: 'grey', boots: 'fur', cloak: 'grey', dress: true, apron: 'cream' },
  look: 'A girl of ten or so in an apron over her coat, kneeling in the snow by a ring of fire-stones with nothing in it but ash. She has a cow\'s horn in both hands, held to her mouth, and she is breathing into it, little careful breaths. Her lips are blue.',
  lookWhen: [
    { if: [dOld], look: 'A girl of ten or so, sitting by the fire she lit with her tongue between her teeth. She keeps putting her hands out to it, and taking them back, and putting them out again.' },
    { if: [dNew], look: 'A girl of ten or so, sitting by your fire with an empty horn in her lap, watching the flames as if she were trying to tell them apart.' },
    { if: [dDead], look: 'A girl of ten or so, kneeling by the dead fire with a horn in her lap that has nothing in it but ash. She is not crying. She is looking at the ash.' },
  ],
  talk: [
    { if: [dOld], say: '"It\'s Grandmother\'s," says Dagny, as if you might not have heard. "It was in our house before her, and before her mother. It never went out. Not once." She puts a twig on. "It nearly did."' },
    { if: [flag(`${D}.told`, 'hers')], say: '"It caught from hers," says Dagny, to the fire. "So it\'s the same. It\'s still the same one."' },
    { if: [flag(`${D}.told`, 'mine')], say: '"I\'m the grandmother of this one," says Dagny. She says it carefully, as if it were heavy.' },
    { if: [dDead], say: 'Dagny does not answer. She is holding the horn in her lap with both hands.' },
    { say: '"Don\'t talk to me," says the girl, between breaths. "I have to keep it in. It\'s Grandmother\'s. I was to keep it." She breathes. "I fell asleep."' },
  ],
  topics: {
    ember: [
      { if: [dOld], say: '"It was in the house before Grandmother," says Dagny. "When Mother was little she used to put her feet on the hearth-stone in the morning and it was always warm. Always. A hundred years." She looks at the fire. "Now it\'s here."' },
      { if: [dDead], say: '"It\'s out," says Dagny. She says it as if somebody else had said it first and she were trying it.' },
      { say: '"Grandmother\'s fire," says the girl, without looking up. "We brought it in the horn. We don\'t have a flint. We never needed one." She breathes on it. "I was to keep it. It\'s nearly out."' },
    ],
    hearth: [
      { if: [dOld], say: '"Grandmother\'s fire," says Dagny. "I lit it. Me."' },
      { say: '"We were going to make the fire when we stopped," says the girl, "from the horn. Only I went to sleep." She breathes into it. "Don\'t tell Mother. She knows."' },
    ],
    grandmother: '"She died in the summer," says Dagny. "Before it got cold. She said the fire was older than her and it would be older than me, if I minded it." A breath. "I didn\'t mind it."',
    mother: '"Mother\'s got Bo," says Dagny. "He\'s the baby. She can\'t mind him and the fire both. That\'s why it was me."',
    baby: '"Bo," says Dagny. "He cries. He\'s allowed, he\'s little."',
    flint: '"We never had one," says Dagny. "You don\'t need a flint when you\'ve got a fire that doesn\'t go out." She looks at the horn.',
    village: '"Mother says there\'s a village in the south where all the fires lie down flat," says Dagny. "So we\'re bringing ours."',
    weather: '"It doesn\'t matter about cold," says Dagny, "if you\'ve got a fire."',
    name: '"Dagny." A breath into the horn. "Don\'t talk to me."',
  },
  shrug: [{ if: [dDone], say: '"I don\'t know," says Dagny. "I only know about fires."' }, { say: 'The girl does not answer. She is breathing into the horn.' }],
  menu: [
    { label: 'What\'s in the horn?', say: 'ask dagny about ember', if: [not(dDone)] },
    { label: 'Blow on the coal', say: 'blow on the coal', if: [...dFaint] },
    { label: '"It caught from hers."', say: 'tell dagny about promise', if: [dNew, not(dDone)] },
    { label: '"It\'s a new fire."', say: 'tell dagny about truth', if: [dNew, not(dDone)] },
    { label: 'Your grandmother', say: 'ask dagny about grandmother', if: [dDone] },
  ],
  does: {
    give: [{ say: '"I can\'t hold anything," says Dagny. "I\'m holding this."' }],
    thank: [{ say: 'Dagny nods, very fast, and goes on looking at the fire.' }],
    pet: [{ if: [dDone], say: 'Dagny leans against your arm, a little, and pretends she has not.' }, { say: 'Dagny shrugs your hand off without looking. "I have to keep it in."' }],
    clasp: [{ say: 'Her hand is cold as the horn. She takes it back. "I need both."' }],
    comfort: [{ say: '"Don\'t," says Dagny. "If you\'re kind to me I\'ll cry, and then I can\'t blow."' }],
    else: [{ say: '"Don\'t," says Dagny. "Not now."' }],
  },
};

export const unn: CharDef = {
  id: 'unn',
  name: 'Unn',
  nouns: ['unn', 'woman', 'mother'],
  spec: { skin: 'skin', hair: 'brown', hairStyle: 'long', tunic: 'green', legs: 'grey', boots: 'fur', cloak: 'leather', dress: true, collar: 'fur' },
  look: 'A woman sitting on the end of a loaded sledge with a baby inside her coat. She has the look of somebody who has been awake for three days and is saving what is left for something that matters. She is watching the girl, and not helping, on purpose.',
  lookWhen: [{ if: [dDone], look: 'A woman on the end of a loaded sledge, with a baby inside her coat, asleep at last. She is watching the girl by the fire, and her face has let go of something.' }],
  talk: [
    { if: [flag(`${D}.told`, 'hers')], say: '"She\'ll tell everybody in that village it caught," says Unn. "She\'ll tell her children." She looks at you, steadily. "Then it did."' },
    { if: [dDone], say: '"We\'ll stop the night by it," says Unn. "Then south. They say there\'s a village."' },
    { if: [dDead], say: '"Leave her be," says Unn. "She\'ll come to it." She hushes the baby. "We all come to it."' },
    { say: '"Leave her," says the woman on the sledge, low. "It\'s hers to keep. If I take it off her now she\'ll never forgive herself." She shifts the baby. "Nor me."' },
  ],
  topics: {
    ember: '"My mother\'s mother\'s fire," says Unn. "Never out, they said. I don\'t know who was counting." She watches the girl. "I\'d not have brought it. Dagny wouldn\'t go without it."',
    flint: '"We\'ve no flint," says Unn. "I never had one in my life. Nobody in that house did." She almost laughs. "I\'ve been a fool about a lot of things, it turns out, and all of them at once."',
    baby: '"Bo. Two months." She looks down inside her coat. "He was born the week it started getting colder. He doesn\'t know there\'s any other kind."',
    girl: '"Ten. Eleven at midsummer. She\'s been minding that horn since we left the coast like it was the baby." Unn watches her. "She fell asleep. She\'s ten."',
    man: '"Gone," says Unn, and that is all.',
    village: '"There\'s a valley south of here, they said, with eleven roofs." She shifts the baby. "We\'ll see if they want three more."',
    weather: '"Colder every day," says Unn. "You\'ll have noticed."',
    name: '"Unn. That\'s Dagny. This is Bo."',
  },
  shrug: '"Ask somebody who\'s slept," says Unn.',
  menu: [
    { label: 'What happened?', say: 'ask unn about ember', if: [not(dDone)] },
    { label: 'Hollowmere is south of here', say: 'ask unn about village' },
  ],
  does: {
    give: [{ say: '"Give it the girl," says Unn. "Not now. When she\'s done."' }],
    thank: [{ say: 'Unn nods.' }],
    else: [{ say: '"Not with the baby," says Unn.' }],
  },
};

/** Dagny in the inn: the same girl, and what she was left with. */
export const dagnyAfter: CharDef = {
  id: 'dagnyinn', name: 'Dagny', nouns: ['dagny', 'girl'],
  spec: dagny.spec,
  look: 'A red-haired girl of ten in an apron over her coat, kneeling by the inn\'s hearth and watching it as if it might go somewhere.',
  lookWhen: [{ if: [flag(`${D}.gone`, 'on')], look: 'A red-haired girl of ten, sitting as far from the inn\'s hearth as the room allows, with her back to it.' }],
  talk: [
    { if: [dOld], say: '"Halla let me put Grandmother\'s in with hers," says Dagny. "You can\'t tell them apart now." She watches it. "I can."' },
    { if: [flag(`${D}.told`, 'hers')], say: '"It caught from Grandmother\'s," Dagny tells you, as if you might not know. "You saw." Across the room her mother looks up, and then down again.' },
    { if: [flag(`${D}.told`, 'mine')], say: '"I put mine in with Halla\'s," says Dagny. "Mine started in the snow. I\'m the grandmother of it." She thinks. "Halla says that makes me the grandmother of half the inn."' },
    { say: 'The girl does not look round. She does not say anything at all.' },
  ],
  topics: {
    ember: [
      { if: [flag(`${D}.gone`, 'on')], say: 'The girl does not answer.' },
      { say: '"In with Halla\'s," says Dagny, and points with her chin.' },
    ],
    name: [{ if: [flag(`${D}.gone`, 'on')], say: 'The girl does not answer.' }, { say: '"Dagny. You know that."' }],
  },
  shrug: [{ if: [flag(`${D}.gone`, 'on')], say: 'The girl does not answer.' }, { say: '"Ask Halla," says Dagny. "I\'m minding this."' }],
  does: { else: [{ if: [flag(`${D}.gone`, 'on')], say: 'The girl does not look round.' }, { say: '"Don\'t," says Dagny. "I\'m minding it."' }] },
};

export const dagnyTrail: TrailWords = {
  prints: ['runners', 'boots', 'small'],
  seen: 'The grooves of a sledge cross the snow here, fresh, going {way}, with a woman\'s boots between them and a child\'s beside.',
  read: [
    'Two grooves a sledge\'s width apart, fresh, going {way}. Between them a woman\'s boots, leaning into it; beside them a child\'s, walking very carefully, and never once running ahead.',
    'The grooves go on {way}. Here they stopped, and the child\'s prints went round and round the sledge, close, and then went on beside it again.',
    'The grooves go on {way}, slower. The small prints are nearer the sledge now, as if whoever made them were holding on to it.',
  ],
  fresh: 'They are new: made today. The edges are still sharp.',
  old: 'They are new: made today. The edges are still sharp.',
  start: 'Wherever they came from, it was a long way off: north and west, by the coast, or further.',
  near: 'Whoever made them is not far ahead: {way}, and stopped.',
  endSeen: 'Fresh sledge grooves come in from the {from}, to where the sledge stands.',
  end: 'The grooves come in from the {from} and stop where the sledge stands. The child\'s prints go from it to the fire-ring and back, and back, and back, all night by the look of it, and then stop going anywhere.',
  follow: 'You follow the grooves {way}.',
  back: 'You follow the grooves back the way they came, {from}.',
  orun: 'ORUN. The prints sharpen all the way back north: the sledge, the woman, the child. The child\'s are always on the same side, the left, a step from the runner, and she is carrying something in both hands: her arms are not swinging.',
  more: [{ on: ['pet tracks', 'use self tracks', 'measure tracks'], say: 'You put two fingers in one of the small prints. A child of ten or so, walking carefully, the way you walk carrying something full to the brim.' }],
};

// =============================================================================================
// Kettil: an old man keeping an orchard alive, by burning his house.
//
// He planted the trees forty years ago, one for his wife and one for each child; the children went
// south long since, and his wife is dead. The frost is killing the trees, and he keeps smudge-fires
// among them all night, and he is too old to cut wood, so he is burning his own house, a rafter at
// a time. He will not leave them. Helped, they all flower when the winter breaks; left to him,
// only the sourest one does.

const K = 'meet.kettil';
const kHelped = flag(`${K}.helped`);
const kSpring: Cond = flag('winter.broken');
const kWinter: Cond = not(kSpring);
/** The trees, where they stand round the house. */
const TREES: [number, number][] = [[-120, -6], [-80, 10], [-44, -12], [40, 12], [84, -8], [124, 8]];
/** The crab: Aud's tree. */
const CRAB: [number, number] = [-120, -6];

const kettilSight: SightDef = {
  id: 'orchard', name: 'The Orchard', biomes: ['open', 'ruin', 'deadwood'], minDepth: 2, meet: true,
  seen: 'A house stands here among a few small trees, every one wrapped in straw and sacking, with fires burning low between them. The roof of the house is half gone.',
  seenWhen: [
    { if: [kSpring, kHelped], seen: 'A house without a roof stands here in an orchard, and every tree in it is in flower.' },
    { if: [kSpring], seen: 'A house without a roof stands here among small bare trees. One of them, the smallest and most crooked, is in flower.' },
  ],
  prop: { t: 'hall', v: 'stripped' },
  more: [
    { if: [kWinter], props: TREES.map(([x, y]) => ({ t: 'appletree', x, y, v: 'wrapped' })) },
    { if: [kSpring, kHelped], props: TREES.map(([x, y]) => ({ t: 'appletree', x, y, v: 'bloom' })) },
    { if: [kSpring, not(kHelped)], props: TREES.map(([x, y]) => ({ t: 'appletree', x, y, ...(x === CRAB[0] && y === CRAB[1] ? { v: 'bloom' } : {}) })) },
    { if: [kWinter], props: [{ t: 'campfire', x: -100, y: 18, v: 'kettle' }, { t: 'campfire', x: 62, y: 24 }] },
  ],
  thing: {
    nouns: ['apple', 'tree'], reach: 400, try: ['look at the trees'],
    look: 'Apple trees, six of them, none taller than a man, each one wrapped to the knees in straw and sacking and tied with twine. Between them, low fires of split rafters, smoking. The smoke lies in among the branches like wool. The twigs are black with frost.',
    lookWhen: [
      { if: [kSpring, kHelped], look: 'Six small apple trees, every one of them white and pink with flower, so thick you can hardly see the twigs. The bees have not found them yet. They will.' },
      { if: [kSpring], look: 'Six small apple trees, bare and black. Five will not leaf this year, or any year. The sixth, the smallest and most crooked, is in flower: a crab, sour-looking even in blossom.' },
    ],
  },
  things: [{
    id: 'kettilhouse', nouns: ['hall', 'roof'], x: 0, y: -30, reach: 60,
    look: 'A good house once, of logs, with a turf roof. The turf has been stripped and the rafters taken out, one by one, from the end nearest the trees, and burned. You can see the sky through most of it. Inside there is a bed, and snow on the bed.',
    lookWhen: [{ if: [kSpring], look: 'A house with no roof at all now: four walls, and the ridge-pole, and the sky. There is a new bed of spruce boughs under the trees.' }],
  }],
  npcs: [
    { char: 'kettil', x: -60, y: 10, dir: 'left', wander: [-110, 0, 100, 24], if: [kWinter] },
    { char: 'kettil', x: -100, y: 4, dir: 'right', pose: 'sit', if: [kSpring] },
  ],
  rules: [
    { enter: true, if: [not(flag(`${K}.met`))], do: [set(`${K}.met`)] },
    // Wood, for his fires: so that one night the house can stay standing.
    {
      on: ['chop', 'chop woodpile', 'chop tree', 'take woodpile', 'use hatchet', 'use hatchet tree', 'use hatchet woodpile', 'give woodpile kettil', 'give woodpile man'], if: [kWinter, not(kHelped), { any: [{ has: 'hatchet' }, { has: 'firewood' }, { wood: true }] }],
      do: [set(`${K}.helped`, 'wood'), { give: 'scion' }, { score: 5, id: `${K}.helped` }, { run: 'pass', arg: 1200 }, { warm: 60 },
        say('It takes you most of the afternoon to bring in enough dead wood to see the fires through a night, and to split it small, the way he wants it. He follows you about telling you that you are doing it wrong. You are not, and he knows it, and keeps telling you.\n\nWhen it is stacked he stands and looks at it. Then he goes into the house, and comes out with a knife, and goes to the smallest tree, and cuts a twig off it as long as your hand, and wraps it in a wet rag, and gives it you.\n\n"Aud\'s," he says. "If I\'m wrong about the spring, somebody ought to have one. Put it on a crab, if you find anybody who knows how." He turns away. "Go on. You\'re letting the smoke out."')],
    },
    { on: ['chop', 'chop woodpile', 'chop tree', 'take woodpile', 'use hatchet'], if: [kWinter, not(kHelped)], do: [say('There is nothing near enough to burn but the house, and he has that in hand.')] },
    // Sitting up with the fires, so that he can sleep.
    {
      on: ['watch', 'watch *', 'sleep'], if: [kWinter, not(kHelped)],
      do: [set(`${K}.helped`, 'watch'), { give: 'scion' }, { score: 5, id: `${K}.helped` }, { run: 'pass', arg: 'dawn' }, { warm: 80 },
        say('"Somebody has to feed them all night," says Kettil, "or the frost gets in under the smoke." He looks at you. "You?" He looks at the fires. "Small. Not big. Big, and the smoke goes up and does nothing."\n\nHe is asleep before you have sat down, on the bed of spruce under the crab tree, with his hat over his face. You go round the fires all night, a split rafter at a time, small, not big. Twice he says "Aud" in his sleep, not unhappily.\n\nIn the grey of the morning he gets up and looks at the trees, one at a time, the way you would look at sleeping children. Then he goes to the smallest, and cuts a twig off it as long as your hand, and wraps it in a wet rag, and gives it you.\n\n"Aud\'s," he says. "If I\'m wrong about the spring, somebody ought to have one. Put it on a crab, if you find anybody who knows how." He turns away. "I slept. Don\'t tell anybody."')],
    },
    { on: ['watch', 'watch *'], if: [kWinter, kHelped], do: [say('"Once was plenty," says Kettil. "I\'m not getting used to it."')] },
    // The words.
    { on: 'sol', if: [kWinter], do: [{ score: 2, id: `${K}.sol` }, say('SOL. For a moment it is noon in May, and the black twigs of every tree go soft, and the buds on them swell, all at once, and split, and show green.\n\nThen it is winter again, and the green is gone. Kettil is standing quite still.\n\n"Again," he says. You cannot; it has to come back to you first. "Again," he says, to the trees, and goes back to his fires.')] },
    { on: 'sol', do: [say('SOL. For a moment it is noon in summer, and the orchard hums. Kettil, under the crab, does not open his eyes. "That\'s right," he says.')] },
    { on: 'orun', if: [kWinter], do: [say('ORUN. The bark of the trees goes thin as paper, and under it, in every one, a thread of green, very fine, from the root to the twigs. Alive. All of them. Not by much.')] },
    { on: 'orun', do: [say('ORUN. Under the house, where the hearth was, a dent in the earth the shape of somebody who sat there a great many evenings.')] },
    { on: 'iska', if: [kWinter], do: [say('ISKA. Everything stops: the smoke in the branches, the frost creeping on the twigs, the old man\'s breath. For as long as you hold the word, the cold holds too, and gets no further.\n\n"Hold it there," says Kettil, when it lets go. "Can you hold it there?" You cannot. Not for always.')] },
    { on: 'veth', if: [kWinter], do: [say('VETH. The snow jumps off every branch at once, in a ring, and the smoke with it. Kettil shouts, and runs to the nearest fire, and gets it lying in the branches again, and then stands and looks at the trees.\n\n"Well," he says. "That\'s the snow off them, anyway. They\'d not have carried it another week." He does not thank you.')] },
    { on: ['take apple', 'chop apple', 'attack apple', 'push apple'], do: [say('"Touch them and I\'ll put you on the fire," says Kettil. He means it, at least as far as the putting.')] },
    { on: ['take hall', 'take roof', 'chop hall', 'chop roof'], if: [kWinter], do: [say('"That\'s mine to burn," says Kettil.')] },
  ],
  asides: [
    { if: [kWinter], say: ['Kettil is talking to one of the trees, and does not look round.', '"Mind the smoke," says Kettil, to nobody. "It wants to be in the branches, not up your nose."'] },
    { say: ['The bees are louder than you are.'] },
  ],
};

export const kettil: CharDef = {
  id: 'kettil',
  name: 'Kettil',
  nouns: ['kettil', 'man'],
  spec: { skin: 'skin', hair: 'white', hairStyle: 'hood', beard: true, tunic: 'brown', legs: 'leather', boots: 'leather', cloak: 'grey', size: 0.94 },
  look: 'An old man in a hood, with a white beard tucked into his coat, going from fire to fire among the trees with an armful of split wood: rafters, with the pegs still in. His hands are bad, and he carries the wood against his chest with his wrists.',
  lookWhen: [{ if: [kSpring], look: 'An old man sitting under the crooked tree, with his back to its trunk and his hat over his face, and blossom on his hat.' }],
  talk: [
    { if: [kSpring, kHelped], say: '"All six," says Kettil, from under his hat. "Every one. I knew it." He does not take the hat off. "I didn\'t know it. Don\'t tell anybody."' },
    { if: [kSpring], say: '"The crab," says Kettil, from under his hat. "Of course it was the crab. She was always the one who wouldn\'t be told." He does not take the hat off.' },
    { if: [kHelped], say: '"One more month," says Kettil, to a tree. "You hear me, Thora? One more. Your mother\'s doing it, and she\'s the oldest."' },
    { say: '"Mind the smoke," says the old man, without stopping. "It wants to be in the branches. If you stand there, it\'s in you." He puts a rafter on a fire, small end first. "What do you want?"' },
  ],
  topics: {
    apple: [
      { if: [kSpring], say: '"Apples in the autumn," says Kettil, "if the bees come. Come and have one."' },
      { say: '"Aud\'s, the little crooked one. That\'s Thora, that\'s Bersi, that\'s Ase, that\'s the twins." He points at each with a rafter. "One for every child. They all went south. The trees didn\'t." He puts the rafter on a fire. "If the frost gets into the wood, that\'s them. So it doesn\'t."' },
    ],
    hall: [
      { if: [kSpring], say: '"I\'ll put a roof on it in the summer," says Kettil. "Or I won\'t. It\'s warm enough under her."' },
      { say: '"Rafters burn better than you\'d think," says Kettil. "Forty years drying." He looks at the house. "I can\'t cut wood. My hands. So I burn what\'s cut." He shrugs. "The roof\'s the easy part. It\'s the walls I\'ll miss."' },
    ],
    hearth: '"Small fires," says Kettil. "Smoke, not heat. Smoke lies in the branches like a blanket, and the frost can\'t get under it. My father did it, one spring, one night." He looks at the sky. "He didn\'t do it all winter. Nobody\'s ever had to."',
    aud: '"My wife. Dead nine years." He nods at the crooked tree. "That\'s her. The crab. Sour as a sloe, and the best of the lot for keeping." He very nearly smiles. "Like her."',
    village: '"There\'s a valley south," says Kettil. "My boy Bersi wrote me to come. I can\'t take the trees, can I." He puts a rafter on. "Somebody has to stay with them."',
    weather: '"Colder every night," says Kettil. "They\'ll stand it. They\'re mine."',
    scion: '"Aud\'s," says Kettil. "Put it on a crab, if you find somebody who knows how. Then whatever happens here, there\'s one somewhere."',
    name: '"Kettil."',
  },
  shrug: [{ if: [kSpring], say: '"Ask the bees," says Kettil.' }, { say: '"I only know about trees," says Kettil. "Trees and fires."' }],
  menu: [
    { label: 'The trees', say: 'ask kettil about apple' },
    { label: 'The house', say: 'ask kettil about hall', if: [kWinter] },
    { label: 'Fetch wood for his fires', say: 'chop wood', if: [kWinter, not(kHelped)] },
    { label: 'Sit up with the fires tonight', say: 'keep watch', if: [kWinter, not(kHelped)] },
    { label: 'Hollowmere is south of here', say: 'ask kettil about village', if: [kWinter] },
  ],
  does: {
    give: [{ say: '"Wood, if it\'s anything," says Kettil. "Otherwise keep it."' }],
    thank: [{ say: '"What for?" says Kettil.' }],
    pet: [{ say: 'Kettil looks at your hand on his shoulder until you take it away.' }],
    else: [{ say: '"Mind the trees," says Kettil.' }],
  },
};

// =============================================================================================
// Vigdis: a mother waiting at a cairn for a son who went north.
//
// Hallvard went north in the autumn to see why it was getting colder: he counts things, and he
// wanted to count that. He said he would be back by the first snow. Vigdis walked after him from
// the south as far as this cairn, where the old north road went, and stopped, because anybody
// coming back would have to come by it. She has been here a month, building the cairn higher every
// day so it can be seen, and looking at the face of everyone who passes.

const V = 'meet.vigdis';
const vHere: Cond[] = [not(flag(`${V}.gone`))];
const vAsked = flag(`${V}.asked`);

const vigdisGo = (where: string, line: string, score = 4): Effect[] => [set(`${V}.gone`, where), { score, id: `${V}.gone` }, say(line)];

const vigdisSight: SightDef = {
  id: 'waitingcairn', name: 'The Waiting Cairn', biomes: ['open', 'pines', 'crags'], minDepth: 2, side: 's', meet: true,
  seen: 'A cairn stands here, taller than a man, and an old woman is sitting at the foot of it on a folding stool, facing north.',
  seenWhen: [
    { if: [flag(`${V}.gone`, 'north')], seen: 'A cairn stands here, taller than a man, with a lantern on top of it, and a folding stool beside it, empty.' },
    { if: [flag(`${V}.gone`)], seen: 'A cairn stands here, taller than a man, with a folding stool beside it, folded.' },
  ],
  prop: { t: 'cairn' },
  thing: {
    nouns: ['cairn', 'menhir'], reach: 50, try: ['look at the cairn'],
    look: 'A waymark of the old north road, the kind that stands so you can see the next from it. Somebody has been adding to it, a stone at a time, for weeks: the new stones are on top, and they are the wrong colour, carried from somewhere else. It is taller than you now. On the top stone somebody has written, in charcoal, carefully: H. COME THIS WAY.',
    lookWhen: [
      { if: [flag(`${V}.gone`, 'north')], look: 'The waymark, taller than a man. On the top stone, in charcoal: H. COME THIS WAY. Under it, newer: GONE TO LOOK. V. A lantern stands on the top, with the candle burnt down in it.' },
      { if: [flag(`${V}.gone`, 'home')], look: 'The waymark, taller than a man. On the top stone, in charcoal: H. COME THIS WAY. Under it, in the same careful hand: SEEN. WELL. GOING NORTH. GONE HOME. V.' },
      { if: [flag(`${V}.gone`, 'valley')], look: 'The waymark, taller than a man. On the top stone, in charcoal: H. COME THIS WAY. Under it, in the same careful hand: AT HOLLOWMERE, BY THE FORD. V.' },
    ],
  },
  npcs: [{ char: 'vigdis', x: 22, y: 4, dir: 'up', pose: 'sit', if: vHere }],
  rules: [
    meeting('vigdis', DAY * 3),
    { enter: true, if: lapsed('vigdis'), do: [set(`${V}.gone`, 'north')] },
    // Somebody said it, at least.
    {
      on: 'named', if: [...vHere, { any: [{ flag: 'said.name', is: 'Hallvard' }, { flag: 'said.name', is: 'Your Son' }, { flag: 'said.name', is: 'Hal' }] }],
      do: [set(`${V}.said`), { score: 3, id: `${V}.said` }, say('Vigdis looks at your face for a long time, the whole of it, the way she has looked at everybody\'s.\n\n"No," she says. And then she laughs, which you would not have thought she could, and has to put her hand over her mouth. "No. But you said it. A month, and nobody has said it but me." She wipes her eyes with the back of her mitten. "Thank you. That was a kind, foolish thing."')],
    },
    { on: ['look vigdis', 'look woman'], if: [...vHere, not(vAsked)], do: [set(`${V}.asked`), say('An old woman, upright on a folding stool, in a good coat that has been slept in for a month. She has a lantern in her lap, unlit, and a satchel of books, and a face like a closed door. As you come near she stands up, and comes and looks at your face: all of it, slowly, as if she were reading it.\n\n"No," she says, kindly. "I beg your pardon." She sits down again, facing north.')] },
    { enter: true, if: [...vHere, not(vAsked)], do: [set(`${V}.asked`), say('As you come near, the old woman by the cairn stands up, and comes and looks at your face: all of it, slowly, as if she were reading it.\n\n"No," she says, kindly. "I beg your pardon." She sits down again, facing north.')] },
    { on: 'sol', if: vHere, do: [say('SOL. For a moment it is noon, and the old woman lifts her face to it like a reader to a window. "Hallvard would want to measure that," she says. "He\'d want to know how long it lasted." She looks north. "About as long as a breath."')] },
    { on: 'iska', if: vHere, do: [say('ISKA. Everything stops. The old woman does not; or if she does, you cannot tell, because she was not moving. "That was rude," she says, when it lets go, "but I expect you meant it kindly."')] },
    { on: 'veth', if: vHere, do: [say('VETH. The snow jumps away in a ring, and the cairn sways, and holds. Vigdis has both hands on it. "I built that," she says, quietly. "Every stone of it is a day."')] },
    { on: 'orun', do: [say('ORUN. The snow round the cairn shows a deep trodden ring, where somebody has walked round and round it, a great many times. Further out there is a bigger ring, and a bigger: as far as anybody can go and still see the cairn when they look back. None of them goes further than that. None of them goes north.')] },
    { on: ['take cairn', 'push cairn', 'climb cairn', 'take menhir', 'push menhir'], if: vHere, do: [say('"Please don\'t," says Vigdis. "It has to be seen from a long way off."')] },
    { on: ['write', 'write *', 'use ember cairn'], if: vHere, do: [say('"There\'s room under mine," says Vigdis, and holds out the charcoal. You find you cannot think of anything to write that is not worse than nothing, and give it back.')] },
  ],
  asides: [
    { if: vHere, say: ['Vigdis watches the north.', '"I expect you know what you are doing," says Vigdis, without turning round.'] },
    { say: ['The cairn keeps its own counsel.'] },
  ],
};

const vigdisAnswers: Rule[] = [
  {
    on: ['ask vigdis promise', 'ask woman promise', 'ask vigdis yes'], if: vHere,
    do: vigdisGo('home', 'You tell her you saw him: a young man with a satchel of notes, counting things, going north. Well. Walking easy.\n\nVigdis looks at your face for a long time. You do not know what she sees there.\n\n"He would be counting," she says at last. "He would be." She gets up, and folds the stool, and takes the charcoal out of her pocket and writes on the top stone of the cairn, under what is there already, in a careful hand. Then she picks up her satchel and her lantern.\n\n"Thank you," she says. "Whatever it cost you." And she goes south, the way she came, and does not look back once, which you think must be the hardest thing she has ever done.'),
  },
  {
    on: ['ask vigdis truth', 'ask woman truth', 'ask vigdis no'], if: vHere,
    do: [set(`${V}.truth`), say('"I haven\'t seen him," you say.\n\n"No. Nobody has." Vigdis nods, as if you had confirmed a date. "Thank you for not pretending. Everybody wants to, and they would be so bad at it."')],
  },
  {
    on: ['ask vigdis village', 'ask woman village', 'ask vigdis inn', 'ask vigdis ford'], if: [...vHere, { any: [flag(`${V}.truth`), flag(`${V}.said`)] }],
    do: vigdisGo('valley', 'You tell her about Hollowmere: that there is a ford into it, and everybody who comes into the valley from anywhere comes by it, and there is a fire.\n\nVigdis considers it the way she has considered everything: carefully, and all of it. "Everybody," she says. "From anywhere."\n\nThen she gets up, and folds the stool, and writes on the top stone of the cairn, under what is there already, in a careful hand. "If he comes this way," she says, "he can read. I taught him."', 5),
  },
  {
    on: ['ask vigdis village', 'ask woman village', 'ask vigdis inn', 'ask vigdis ford'], if: vHere,
    do: [say('"Thank you, but no," says Vigdis. "If I am not here, he will come by and not know." She looks north. "I would rather be cold."')],
  },
];
vigdisSight.rules!.unshift(...vigdisAnswers);

export const vigdis: CharDef = {
  id: 'vigdis',
  name: 'Vigdis',
  nouns: ['vigdis', 'woman', 'mother'],
  spec: { skin: 'skin', hair: 'white', hairStyle: 'long', tunic: 'blue', legs: 'grey', boots: 'leather', cloak: 'grey', dress: true, collar: 'fur', size: 0.94 },
  look: 'An old woman, upright on a folding stool, in a good coat that has been slept in for a month. She has a lantern in her lap, unlit, and a satchel of books, and she is watching the north as if it owed her money.',
  talk: [
    { if: [flag(`${V}.said`)], say: '"Hallvard," says Vigdis, and smiles, a little. "You say it differently. You make it sound like somebody who might come back."' },
    { say: '"You will forgive me for not getting up again," says the old woman. "I have been getting up for everybody for a month." She does not take her eyes off the north. "My son went that way in the autumn. Hallvard. Have you, by any chance, been north?"' },
  ],
  topics: {
    boy: '"Hallvard. Twenty-six. Red hair, and a tooth missing here, from a swing." She touches her own mouth. "He counts things. He went north in the autumn to see why it was getting colder, because nobody else seemed to want to know. He said he would be back by the first snow." She looks at the snow. "It has snowed a great deal since."',
    cairn: '"I put a stone on it every day," says Vigdis. "So that it can be seen further. A tall thing, on a road, means somebody meant you to come that way." She looks up at it. "I was a schoolmistress. I know about making a thing plain."',
    wight: '"I have seen them go by," says Vigdis. "Walking north, in the dark, not looking at anybody." She folds her hands on the lantern. "I look at their faces too. Every one. I have not decided what I will do if."',
    north: '"Somewhere up there it stops being cold, Hallvard thought. He said the cold had to be coming from somewhere, and somewhere is a place, and you can go to a place." She almost smiles. "He was always like that. He thought everything was a place."',
    light: '"For when he comes back in the dark," says Vigdis. "I have one candle. I am saving it."',
    village: '"I passed a valley, coming up," says Vigdis. "Hollowmere. They were kind." She looks north. "I could not stay. He would not know to look for me there."',
    weather: '"Colder every day," says Vigdis. "He would know by how much. I only know that it is."',
    name: '"Vigdis Arnsdottir. I taught the school at Sandvik." She does not look round. "Forty children, and him."',
  },
  shrug: '"I am afraid I do not know," says Vigdis. "Hallvard would. He would have it written down."',
  menu: [
    { label: 'Who are you waiting for?', say: 'ask vigdis about boy' },
    { label: '"I haven\'t seen him."', say: 'tell vigdis about truth', if: [not(flag(`${V}.truth`))] },
    { label: 'Tell her you saw him, going north, well', say: 'tell vigdis about promise' },
    { label: 'Everybody comes into Hollowmere by the ford', say: 'tell vigdis about ford', if: [{ any: [flag(`${V}.truth`), flag(`${V}.said`)] }] },
  ],
  does: {
    give: [{ say: '"That is kind," says Vigdis, "and I have everything I need, except one thing."' }],
    thank: [{ say: '"Not at all," says Vigdis.' }],
    pet: [{ say: 'Vigdis pats your hand, once, the way you would a child\'s who had got an answer nearly right.' }],
    comfort: [{ say: '"Thank you," says Vigdis. "I am quite comfortable. It is only the waiting."' }],
    else: [{ say: '"I expect you know what you are doing," says Vigdis.' }],
  },
};

/** Vigdis at the ford, where everybody comes in. */
export const vigdisAfter: CharDef = {
  id: 'vigdisford', name: 'Vigdis', nouns: ['vigdis', 'woman'],
  spec: vigdis.spec,
  look: 'An old woman on a folding stool by the ford, with a lantern in her lap, watching everybody who comes over the stones. When they are near enough, she looks at their faces.',
  talk: [{ say: '"Everybody, you said," says Vigdis. "From anywhere." She watches the ford. "So far, everybody has been somebody else. But they come." She nods to you. "Halla brings me soup. Children come and ask me things, and I tell them. It passes the time."' }],
  topics: {
    boy: '"Not yet," says Vigdis.',
    name: '"Vigdis."',
  },
  shrug: '"Ask the children," says Vigdis. "I have been teaching them. They know more than they did."',
  does: { else: [{ say: '"I expect you know what you are doing," says Vigdis.' }] },
};

// =============================================================================================
// Ottar and Brand: two brothers and half a sledge each.
//
// Their father went down in the snow a week ago, and got up again in the night, and walked north.
// Ottar, the elder, will go after him: you do not leave your father walking. Brand will go south to
// the valley: their father is dead, and is not walking anywhere he wants to go. They could not
// agree, so they divided everything, and when they came to the sledge they sawed it in half. Half a
// sledge will not run. Neither will go back on it. Mended, they will go one way together.

const O = 'meet.brothers';
const oMended = flag(`${O}.mended`);
const oHere: Cond[] = [not(flag(`${O}.gone`))];

const mend = (how: string): Effect[] => [set(`${O}.mended`), { score: 4, id: `${O}.mended` }, say(how)];
const brothersGo = (where: string, line: string): Effect[] => [set(`${O}.gone`, where), { score: 3, id: `${O}.gone` }, say(line)];

const brothersSight: SightDef = {
  id: 'sawnsledge', name: 'The Sawn Sledge', biomes: ['open', 'pines', 'deadwood', 'mere'], minDepth: 2, meet: true,
  seen: 'Two young men are sitting back to back in the snow, each on half of a sledge. It has been sawn through the middle.',
  seenWhen: [
    { if: [flag(`${O}.gone`, 'apart')], seen: 'Two half-sledges have been dragged away from here, one north and one south, leaving a pile of sawdust in the snow.' },
    { if: [flag(`${O}.gone`)], seen: 'There is a pile of sawdust in the snow here, and the grooves of one sledge going away from it.' },
    { if: [oMended], seen: 'Two young men are sitting on a sledge that has been sawn in half and lashed together again, not looking at each other.' },
  ],
  prop: { t: 'sledge', v: 'sawn' },
  when: [{ if: [flag(`${O}.gone`)], prop: { t: 'sledge', v: 'sawdust' } }, { if: [oMended], prop: { t: 'sledge', v: 'load' } }],
  thing: {
    nouns: ['sledge'], reach: 50, try: ['look at the sledge'],
    look: 'A good ash-wood sledge, sawn straight through the middle, across the load and all: there are half a sack of meal and half a quilt on each half. A bow-saw lies in the snow between the halves. Each half has one end turned up for a runner, and one end that just stops, and digs in.',
    lookWhen: [
      { if: [oMended], look: 'Two halves of a sledge, lashed together at the cut with every strap the two of them had, and a saw-blade bound across the join for a splint. It will not win any races. It will run.' },
      { if: [flag(`${O}.gone`)], look: 'Sawdust, and the marks of a saw-horse, and nothing else.' },
    ],
  },
  npcs: [
    { char: 'ottar', x: 12, y: -2, dir: 'up', pose: 'sit', if: oHere },
    { char: 'brand', x: -10, y: 4, dir: 'down', pose: 'sit', if: oHere },
  ],
  rules: [
    meeting('brothers', DAY * 2),
    { enter: true, if: lapsed('brothers', [not(oMended)]), do: [set(`${O}.gone`, 'apart')] },
    // Mending it: their straps, and somebody to hold each half.
    {
      on: ['lash', 'lash sledge', 'use rope sledge', 'temper sledge', 'push sledge', 'mend sledge', 'use sledge'], if: [...oHere, not(oMended)],
      do: mend('You get between them and take hold of the two halves and push them together at the cut. They do not meet: they slide, and dig in. "Hold that," you say, to nobody in particular.\n\nAfter a while Brand gets up and holds one half. After a longer while, Ottar gets up and holds the other, because he cannot stand to watch Brand do it wrong. You lash it with their straps, every strap they have, and the saw-blade bound across the join for a splint.\n\nIt takes an hour. Nobody says anything. At the end of it there is one sledge, ugly, and two brothers standing at either end of it, out of breath.\n\n"Well," says Brand. "Now it\'s one sledge, it has to go one way."'),
    },
    {
      on: 'veth', if: [...oHere, not(oMended)],
      do: mend('VETH. The two halves of the sledge fly together with a bang like a door, and both brothers are thrown off backward into the snow, and lie there.\n\nBrand starts to laugh first. Then Ottar, who has not laughed in a week by the sound of it, and cannot stop. They lie on their backs in the snow and laugh until they are crying, and then they are only crying, and you look somewhere else.\n\nAfterward they lash the halves together with every strap they have, and the saw-blade across the join for a splint, without a word between them, each holding while the other ties.\n\n"Well," says Brand. "Now it\'s one sledge, it has to go one way."'),
    },
    { on: 'iska', if: [...oHere, not(oMended)], do: [say('ISKA. Everything stops: the two brothers, back to back, with their heads down and their shoulders up, the same shoulders, the same way. For as long as you hold the word they look like one man and his reflection.\n\nWhen it lets go, Brand says, "That was Father. Sitting like that. When he was angry with Mother." Ottar does not answer, but he does not say it wasn\'t.')] },
    { on: 'iska', if: oHere, do: [say('ISKA. Everything stops. When it lets go, Ottar says, "Don\'t," and Brand, at the same time, "Don\'t," and they look at each other.')] },
    { on: 'sol', if: oHere, do: [say('SOL. For a moment it is noon, and both brothers squint the same way, with the same eye. Neither of them knows it.')] },
    { on: 'orun', do: [say('ORUN. A third set of prints shows, under the brothers\' own: a big man\'s, bare-footed, coming from the south with theirs, and then, from a hollow in the snow, going on north, alone. The brothers\' prints go round and round the hollow, arguing.')] },
    { on: ['take saw', 'use saw'], if: oHere, do: [say('"Leave it," say both brothers at once, and look away from each other.')] },
    { on: ['follow', 'follow tracks', 'follow sledge'], if: [flag(`${O}.gone`)], do: [say('The grooves go the way they chose. You do not need to follow them to know whose they are.')] },
  ],
  asides: [
    { if: [...oHere, not(oMended)], say: ['"Don\'t mind us," says Brand. "We\'re having a quarrel. It\'s been going a week."', 'Neither brother looks round. They are each very carefully not looking at the other.'] },
    { if: oHere, say: ['The brothers are both looking at the sledge.'] },
    { say: ['There is nothing here but sawdust.'] },
  ],
};

const brothersChoose: Rule[] = [
  {
    on: ['ask ottar village', 'ask brand village', 'ask brother village', 'ask man village'], if: [...oHere, oMended],
    do: brothersGo('valley', 'You tell them about Hollowmere, and the barrow there, where the village keeps its dead, so they stay kept. And that their father is not walking anywhere he wants to go.\n\nOttar is quiet a long time. "He\'d have wanted a stone over him," he says. "Not this."\n\n"Then we\'ll put one up for him," says Brand. "In the valley. Where we can see it."\n\nOttar picks up the traces of the ugly sledge. He does not look north. "You pull," he says. "I\'ll push. You always pulled crooked."'),
  },
  {
    on: ['ask ottar north', 'ask brand north', 'ask brother north', 'ask man north', 'ask ottar father', 'ask brand father'], if: [...oHere, oMended],
    do: brothersGo('north', 'You tell them to go after him, together.\n\nBrand looks at the north a long time. "Together," he says. "He\'d have liked that. He\'d have said it was about time." He picks up one side of the traces, and Ottar picks up the other, and they look at each other across the sledge, the same eyes.\n\n"If we find him," says Brand, "I\'m not doing the talking."\n\n"You\'ve never once in your life not done the talking," says Ottar, and they go north, pulling crooked.'),
  },
  ...['village', 'north'].map((t): Rule => ({ on: [`ask ottar ${t}`, `ask brand ${t}`, `ask brother ${t}`], if: [...oHere, not(oMended)], do: [say(t === 'village' ? '"Tell him," says Brand, and jerks his head at the back behind him. "He won\'t hear it from me."' : '"Tell him," says Ottar, and jerks his head at the back behind him. "He won\'t hear it from me."')] })),
];
brothersSight.rules!.unshift(...brothersChoose);

const BROTHER = { skin: 'skin', hair: 'blond', hairStyle: 'short', beard: true, legs: 'leather', boots: 'fur', cloak: 'leather', collar: 'fur' } as const;

export const ottar: CharDef = {
  id: 'ottar',
  name: 'Ottar',
  nouns: ['ottar', 'brother', 'man'],
  spec: { ...BROTHER, tunic: 'brown', size: 1.06 },
  look: 'A big fair young man sitting on half a sledge, facing north, with his arms folded and his jaw set. He has a beard he is too young for, and the look of somebody who has been right for a week and is very tired of it.',
  lookWhen: [{ if: [oMended], look: 'A big fair young man standing at one end of a mended sledge, with his hand on it, not looking at his brother.' }],
  talk: [
    { if: [oMended], say: '"It\'s one sledge," says Ottar. "So we go one way. North or south." He looks at you, not at Brand. "You tell us. He won\'t listen to me, and I won\'t listen to him."' },
    { say: '"Father walked north," says the big one, without turning round. "You don\'t leave your father walking. Tell him that." He means the one behind him.' },
  ],
  topics: {
    father: '"Thorbjorn. He sat down in the snow to rest and he didn\'t get up," says Ottar. "And then in the night he did." He looks north. "He went that way. Barefoot. He\'d left his boots behind. I\'ve got them." He has: they are on his half of the sledge.',
    sledge: '"We divided everything," says Ottar. "Half the meal, half the quilt. He wanted the sledge. I wanted the sledge." He looks at the saw. "Father\'s saw. He\'d have laughed."',
    brother: '"Brand. He\'s the clever one. He\'ll tell you so." Ottar does not turn round. "He\'s never once in his life done the thing that was hard instead of the thing that was sensible."',
    north: '"That\'s where he went," says Ottar. "That\'s where I\'m going. When I can get this thing to move."',
    wight: '"I know what he is now," says Ottar, too loudly. "I\'m not a fool. I know." He looks north. "He\'s still my father."',
    village: '"Brand wants the valley," says Ottar. "Brand wants a fire and a roof and somebody else to think about it."',
    name: '"Ottar. That\'s Brand." He does not point.',
  },
  shrug: '"Ask him," says Ottar. "He knows everything."',
  menu: [
    { label: 'What happened?', say: 'ask ottar about sledge', if: [not(oMended)] },
    { label: 'Your father', say: 'ask ottar about father' },
    { label: 'Lash the halves together', say: 'lash the sledge', if: [not(oMended)] },
    { label: 'Go to Hollowmere, both of you', say: 'tell ottar about village', if: [oMended] },
    { label: 'Go north after him, both of you', say: 'tell ottar about north', if: [oMended] },
  ],
  does: {
    give: [{ say: '"Keep it," says Ottar. "We\'ve half of everything. It\'s enough."' }],
    thank: [{ say: 'Ottar grunts.' }],
    else: [{ say: '"Leave it," says Ottar.' }],
  },
};

export const brand: CharDef = {
  id: 'brand',
  name: 'Brand',
  nouns: ['brand', 'brother'],
  spec: { ...BROTHER, beard: false, tunic: 'green', size: 0.98 },
  look: 'A fair young man sitting on half a sledge, facing south, with his chin on his fists. He looks like the other one would look if somebody had taken some of the weight off and put it into the eyes.',
  lookWhen: [{ if: [oMended], look: 'A fair young man standing at one end of a mended sledge, rubbing his hands where the straps cut them, and not looking at his brother.' }],
  talk: [
    { if: [oMended], say: '"North or south," says Brand. "You\'ve been about. You decide. We\'ve tried deciding. We got a saw out."' },
    { say: '"He\'s going to walk north after a dead man," says the other one, to the south, "and he wants me to say that\'s sensible. It isn\'t." He does not turn round either. "Tell him that."' },
  ],
  topics: {
    father: '"He\'s dead," says Brand. "He sat down in the snow and died, and I held his hand. Whatever got up in the night wasn\'t holding mine." He looks at his fists. "Ottar wasn\'t there. He was getting wood."',
    sledge: '"Father\'s saw," says Brand. "We were very fair about it. We measured." He very nearly laughs. "Half a sledge digs in. You\'d think one of us would have known that. We\'re both supposed to be the clever one."',
    brother: '"He\'s the good one," says Brand. "Everybody always said. He\'ll walk till he drops, for something that won\'t know him." He looks south. "I\'m the one who\'ll live."',
    north: '"There\'s nothing north," says Brand. "Everybody we met coming down said so. The ones who\'d been, and the ones who hadn\'t."',
    wight: '"They walk north," says Brand. "They don\'t stop for anybody. They wouldn\'t stop for him."',
    village: '"There\'s a valley south," says Brand. "With a barrow where they put people so they stay put." He looks at his fists. "We could have done that for him. If we\'d thought. We were quarrelling."',
    name: '"Brand. The other one\'s Ottar."',
  },
  shrug: '"Ask him," says Brand. "He knows what\'s right."',
  menu: [
    { label: 'Your father', say: 'ask brand about father' },
    { label: 'Your brother', say: 'ask brand about brother', if: [not(oMended)] },
  ],
  does: {
    give: [{ say: '"Give him half," says Brand. "That\'s how we do things now."' }],
    thank: [{ say: '"Don\'t," says Brand. "Not yet."' }],
    else: [{ say: '"Leave it," says Brand.' }],
  },
};

// =============================================================================================
// What the valley says afterward: lines put into the mouths of those who would know, once.

export interface Gossip {
  char: string;
  if: Cond[];
  say: string;
}

/** Said once each, when talked to, by those in the valley and the crossings who would have heard. */
export const meetGossip: Gossip[] = [
  // Geir.
  { char: 'halla', if: [flag(`${G}.gone`, 'inn')], say: geirAfter.halla },
  { char: 'asgerd', if: [flag(`${G}.gone`, 'nick')], say: geirAfter.asgerdTalk[0].say },
  { char: 'asgerd', if: [flag(`${G}.gone`, 'north')], say: geirAfter.asgerdTalk[1].say },
  // Hild and Kol.
  ...hildAfter.martaTalk.map((t) => ({ char: 'marta', if: t.if, say: t.say })),
  { char: 'odd', if: [flag(`${H}.gone`, 'valley')], say: hildAfter.odd },
  { char: 'sigga', if: [flag(`${H}.gone`, 'valley')], say: hildAfter.sigga },
  // Dagny.
  { char: 'halla', if: [dOld], say: '"A girl came in with a horn of coals and asked could she put her grandmother\'s fire in with mine," says Halla. "I said it was the least I could do, and it was." She feeds the hearth. "She sits by it like it\'s a sick dog."' },
  { char: 'halla', if: [flag(`${D}.told`)], say: '"There\'s a girl by my hearth with a horn," says Halla, "who says a Thane made her fire for her. She tells everybody who comes in." She looks at you. "Her mother asked me to thank you. She didn\'t say what for."' },
  { char: 'halla', if: [flag(`${D}.gone`, 'on')], say: '"A woman came over the ford with two children and a sledge," says Halla. "The baby\'s grand. The girl hasn\'t said a word since. Her mother says she had a fire to keep, up north, and it went out." She looks at the girl by the wall. "She won\'t sit near mine."' },
  // Kettil.
  { char: 'gorm', if: [flag(`${K}.grafted`)], say: '"That twig of yours took," says Gorm. "On the crab behind the byre. You can see the bud on it, if you know where to look." He looks pleased with himself, and then suspicious of it. "Apples. In this valley. My father would have laughed."' },
  // Vigdis.
  { char: 'halla', if: [flag(`${V}.gone`, 'valley')], say: '"There\'s an old woman sat by the ford," says Halla, "from the south, waiting for her boy. I take her soup." She wipes the counter. "She\'s teaching the Elder\'s grandchildren their letters while she waits. They\'ve never been so quiet."' },
  { char: 'asgerd', if: [flag(`${V}.gone`, 'north')], say: '"An old woman came up the nick with a lantern," says Asgerd. "She looked at every face by this fire, one at a time, and said \'No, I beg your pardon,\' to each of us. Then she went on north." She puts a beam on. "She had a candle. She didn\'t light it."' },
  // The brothers.
  { char: 'gorm', if: [flag(`${O}.gone`, 'valley')], say: '"Two brothers came over the ford with a sledge that\'d been sawn in half and tied up again," says Gorm. "They\'re at my place. They work like two oxen, and they argue like two oxen, about everything." He nods. "They\'ve put up a stone by the barrow for their father. Thorbjorn. They argued about the spelling."' },
  { char: 'gorm', if: [flag(`${O}.gone`, 'apart')], say: '"A lad came over the ford dragging half a sledge," says Gorm. "Brand, his name is. He\'s at my place. He won\'t say where the other half is." Gorm rubs his jaw. "He looks north a good deal, for somebody who came south."' },
  { char: 'asgerd', if: [flag(`${O}.gone`, 'north')], say: '"Two brothers came up the nick pulling one ugly sledge with a pair of boots on it," says Asgerd. "They paid in wood. They were arguing about which of them was going to do the talking." She puts a beam on. "I hope they find what they\'re after. I hope they don\'t."' },
];

/**
 * Put what the valley says into the mouths of those who would say it: each line once, when they
 * are talked to, ahead of anything else they would have said, after any first greeting.
 */
export function wireGossip(chars: Record<string, CharDef>): void {
  meetGossip.forEach((g, n) => {
    const c = chars[g.char];
    if (!c) throw new Error(`gossip for unknown ${g.char}`);
    const key = `gossip.${g.char}.${n}`;
    const talk = Array.isArray(c.talk) ? c.talk : c.talk ? [{ say: c.talk }] : [];
    // After the lines that greet them the first time, and before everything else.
    let at = 0;
    talk.forEach((t, i) => { if (t.do?.some((e) => 'set' in e && e.set === `${g.char}.met`)) at = i + 1; });
    talk.splice(at, 0, { if: [...g.if, not(flag(key))], say: g.say, do: [set(key)] });
    c.talk = talk;
  });
}

/** Where the people met in the wild are, afterward, in places that were already there. */
export const meetPlaces: Record<string, NpcDef[]> = {
  inn: [
    { char: 'geirinn', x: 296, y: 138, dir: 'left', pose: 'sit', if: [flag(`${G}.gone`, 'inn')] },
    { char: 'dagnyinn', x: 150, y: 120, dir: 'left', pose: 'kneel', if: [flag(`${D}.gone`), not(flag(`${D}.gone`, 'on'))] },
    { char: 'dagnyinn', x: 210, y: 100, dir: 'down', pose: 'sit', if: [flag(`${D}.gone`, 'on')] },
  ],
  ford: [{ char: 'vigdisford', x: 96, y: 150, dir: 'up', pose: 'sit', if: [flag(`${V}.gone`, 'valley')] }],
};

/** Kettil's cutting: something to carry to somebody who knows how. */
export const scion: ItemDef = {
  id: 'scion', weight: 0, name: 'apple cutting', nouns: ['scion'], kind: 'misc',
  keep: 'It is the only one there is, if the old man was wrong about the spring.',
  look: 'A twig of apple wood as long as your hand, wrapped in a wet rag: a cutting from the crooked crab in Kettil\'s orchard. Put on another tree\'s root by somebody who knows how, it would grow into the same tree.',
};

/** Gorm knows how. */
export const gormGraft: Rule = {
  on: ['give scion gorm', 'show scion gorm', 'ask gorm scion'], if: [{ has: 'scion' }, near('gorm', 60)],
  do: [{ lose: 'scion' }, set(`${K}.grafted`), { score: 3, id: `${K}.grafted` }, say('Gorm turns the twig over in his thick fingers, and smells the cut end. "Apple," he says. "Where in all the cold did you get apple?" He does not wait to be told. "There\'s an old crab behind my byre nobody\'s ever had any good of. I\'ll put this on it, when the sap\'s thinking about moving." He tucks it inside his coat, against his chest. "My father did it once. I watched."')],
};

// =============================================================================================

export const meetSights: SightDef[] = [geirSight, hildSight, dagnySight, kettilSight, vigdisSight, brothersSight];
export const meetFolk: Record<string, CharDef> = {
  geir, hild, kol, dagny, unn, kettil, vigdis, ottar, brand,
  geirnick: geirAfter.geirAtNick, geirinn: geirAfter.geirAtInn, dagnyinn: dagnyAfter, vigdisford: vigdisAfter,
};
export const meetTrails: Record<string, TrailWords> = { geir: geirTrail, dagny: dagnyTrail };
export const meetItems: Record<string, ItemDef> = { scion };
