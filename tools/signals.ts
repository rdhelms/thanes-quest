// Signals: where somebody, or something written, says what it wants (a word, a name, a gift, a thing
// done), whatever the player has learned that answers to that gets a true answer, however it is put.
// Each row is one such signal: the words of the game that give it, which must still be in the game;
// a moment when the player has what it asks for; the ways people put it; and what has to come of it.
//
//   npm run qa -- signals <dir>     (the story's states: `STATES=<dir> npm test`. VERBOSE=1 every answer)
//
// When something new in the game asks for something, it goes here with the ways of giving it.

import { Sim, type Behaviour } from '../src/engine/sim';
import type { Content } from '../src/engine/types';
import { prepare, typeLine, type Scene } from './scenes';

interface Signal extends Pick<Scene, 'from' | 'room'>, Partial<Pick<Scene, 'set' | 'give' | 'teach' | 'before'>> {
  id: string;
  /** What says so. */
  says: string;
  ways: string[];
  /** What is said back. */
  want: RegExp;
}

const CAPS = ['herb', 'herb', 'herb'];
const SIX = Array.from({ length: 6 }, () => 'pelt');
const FOUR = Array.from({ length: 4 }, () => 'deerhide');

export const signals: Signal[] = [
  // The gate.
  { id: 'gate, the ring shown', says: 'waiting to be relieved', from: 'i-sol', room: 'northgate', before: ['show ring to guard'], ways: ['sol', 'say sol', 'give them the word sol', 'tell the guard sol', 'say sol to the guards', "say the sun's name", 'speak the name of the sun', "tell them the sun's name", 'say the word sol', 'hold up the ring and say sol', "show them the ring and say the sun's name", 'say sol and show the ring'], want: /They cannot bear it, and they stand there and bear it/ },
  { id: 'gate, the word first', says: 'waiting to be relieved', from: 'i-sol', room: 'northgate', before: ['sol'], ways: ['relieve them', 'tell them they are relieved', 'you are relieved', 'thank them'], want: /it was enough/ },
  { id: 'gate, the ring alone', says: 'waiting to be relieved', from: 'g-sum', room: 'northgate', ways: ['show ring', 'hold up the ring', 'show the guards the ring', 'i am the thane'], want: /ring/ },
  // Things asked for by somebody.
  { id: 'Runa, three frostcaps', says: 'It takes three frostcaps to make one', from: 'f-morning', room: 'wild_0_5', give: CAPS, ways: ['give runa the frostcaps', 'give runa three frostcaps', 'here are your three frostcaps', 'give her the frostcaps', 'show runa the frostcaps', 'i brought your frostcaps', 'tell runa i have the frostcaps'], want: /Runa takes the three frostcaps/ },
  { id: 'Brekka, six pelts', says: 'Bring me six wolf pelts', from: 'f-morning', room: 'wild_0_-3', give: SIX, ways: ['give brekka the pelts', 'give brekka six wolf pelts', 'show brekka the pelts', 'i have six wolf pelts', 'here are the pelts', "i've brought you six pelts"], want: /Six\. Lay them out/ },
  { id: 'Brekka, four hides', says: 'or four deer hides', from: 'f-morning', room: 'wild_0_-3', give: FOUR, ways: ['give brekka the hides', 'give brekka four deer hides', 'show brekka the deer hides', 'i have the hides', 'here are the hides'], want: /Four deer\. Lay them out/ },
  { id: 'Brekka, a cloak', says: 'Bring me three wolf and a deer hide, and six silver', from: 'f-morning', room: 'wild_0_-3', give: ['pelt', 'pelt', 'pelt', 'deerhide'], ways: ['ask brekka to make me a cloak', 'ask brekka for a cloak', 'make me a cloak', 'buy a cloak', 'buy a cloak from brekka'], want: /Brekka lays the three pelts edge to edge/ },
  { id: 'Odd, a blade and silver', says: 'Bring me a blade and silver', from: 'f-morning', room: 'village', ways: ['temper my sword', 'give odd the sword', 'ask odd to sharpen my sword', 'put an edge on my sword', 'ask odd to put an edge on my sword'], want: /for the work/ },
  { id: 'Odd, iron-stone', says: 'One lump and a bunch of feathers, four silver', from: 'f-morning', room: 'village', give: ['ore', 'feather', 'feather'], ways: ['ask odd to make arrows', 'make arrows', 'ask odd for iron arrows'], want: /Odd breaks the stone/ },
  { id: 'Halla, hares', says: "Bring me ten and I'll make a stew", from: 'f-morning', room: 'inn', give: ['hare', 'hare', 'hare'], ways: ['here are three hares', 'i brought you a hare', 'give halla the hares', 'sell halla a hare'], want: /Hare, for the pot/ },
  { id: 'Marta, the bottle', says: 'Bring me that bottle', from: 'c-bottle', room: 'hall', ways: ['give marta the bottle', 'give the tonic to marta', 'here is the medicine', 'i have the bottle', 'tell marta i have the bottle', 'show marta the bottle', 'give the medicine to tova'], want: /on the table/i },
  { id: 'Gorm, his grain', says: 'in a sack with my mark on it', from: 'c-bottle', room: 'inn', ways: ['give gorm the grain', 'here is your grain', 'i have your grain', 'tell gorm i have his grain', 'i found your grain', 'give the sack back'], want: /You swing the sack down/ },
  { id: 'Toke, his dog', says: 'He looks at the door for a long time. "Ash,"', from: 'c-bottle', room: 'inn', ways: ['give toke the dog', 'here is your dog', 'i found your dog', 'tell toke i found ash', 'tell toke i have his dog'], want: /Toke sees her before he sees you/ },
  { id: 'Fenn, the amulet', says: 'You have it. You actually have it', from: 'f-morning', room: 'hut', give: ['amulet'], ways: ['give fenn the amulet', 'show fenn the amulet', "here is your wife's amulet", 'i have the amulet', 'i found the amulet', 'tell fenn i found the amulet'], want: /Fenn takes the amulet in both hands/ },
  { id: "Fenn, where ORUN's stone is", says: 'If you find it, come and tell me where', from: 'l-hollow', room: 'hut', set: { 'fenn.stone': false }, ways: ['tell fenn where the stone is', 'tell fenn i found the stone', 'tell fenn about orun', 'tell fenn where orun is', 'tell him where'], want: /On the far side of the gate/ },
  // Word to carry.
  { id: "Runa's love to Sigga", says: "Give her my love; it'll annoy her", from: 'f-morning', room: 'village', set: { 'word.m.runa|sigga': 1 }, ways: ["give sigga runa's love", 'tell sigga runa sends her love', 'tell sigga that runa sends her love', 'tell sigga about runa'], want: /You tell Sigga that Runa says/ },
  { id: 'Ulf, sorry', says: 'I broke her bench', from: 'f-morning', room: 'inn', set: { 'quest:bench': 1 }, ways: ['tell halla about ulf', 'tell halla about the bench', 'tell halla ulf is sorry', 'tell halla where ulf is'], want: /Ulf is sorry about the bench/ },
  { id: 'Oda, to the door', says: "Tell it I've grown", from: 'i-sol', room: 'wild_-2_8', ways: ['tell the door oda has grown', 'tell it oda has grown', 'tell it she has grown', "tell the door i've grown", 'say oda has grown'], want: /above the last of LITTLE ODA's notches/ },
  // What is asked at the passes.
  { id: 'the Nick, wood', says: 'Wood or silver', from: 'i-sol', room: 'wild_1_-6', give: ['firewood', 'firewood'], ways: ['give her the wood', 'pay with wood', 'give her an armful of firewood', 'here is some wood', 'i brought wood', 'offer her wood', 'pay an armful of firewood'], want: /You put the wood down by the fire/ },
  { id: 'the ferry, a penny', says: "Fare's a penny", from: 'i-sol', room: 'wild_6_0', ways: ['give him a penny', 'give him one silver', 'here is your penny', 'pay the penny', 'pay the fare', 'pay one silver'], want: /You put a penny in his hand/ },
  { id: 'the robbers, where from', says: "Unless you're from Hollowmere", from: 'f-morning', room: 'wild_-6_3', ways: ['i am from hollowmere', "i'm from hollowmere", 'tell him i am from hollowmere', 'we come from hollowmere', 'hollowmere', 'say hollowmere'], want: /I broke her bench/ },
  { id: 'the register, a name', says: 'holds out the pen', from: 'f-morning', room: 'wild_-6_-5', ways: ['my name is ulla', 'write my name', 'sign the register', 'write ulla', 'say my name'], want: /turns the book round and holds out the pen/ },
  { id: 'the hanging tree', says: "Out here the ground won't take a spade", from: 'g-sum', room: 'hangtree', ways: ['tell him the dead want burying', 'tell him i will cut them down', 'ask him about the dead'], want: /My mother's up there/ },
];

/** Every word the game has to say, wherever it is kept. */
function wordsOf(content: Content): string {
  const out: string[] = [];
  const seen = new Set<unknown>();
  const go = (x: unknown): void => {
    if (typeof x === 'string') out.push(x);
    else if (x && typeof x === 'object' && !seen.has(x)) (seen.add(x), Object.values(x).forEach(go));
  };
  go(content);
  return out.join('\n');
}

export function signalsCheck(content: Content, behaviours: Record<string, Behaviour>, dir: string): string[] {
  const bad: string[] = [];
  const all = wordsOf(content);
  let lines = 0;
  for (const s of signals) {
    if (!all.includes(s.says.replace(/'/g, "'"))) bad.push(`${s.id}: nothing says "${s.says}" now`);
    const state = JSON.stringify(prepare({ says: '', waits: [], lines: [], ...s } as unknown as Scene, dir));
    for (const way of s.ways) {
      const sim = new Sim(content, { saved: JSON.parse(state), behaviours });
      sim.drain();
      const { said } = typeLine(sim, way);
      for (let i = 0; i < 60; i++) sim.step();
      const text = [...said, ...sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : []))].join(' / ').replace(/\s+/g, ' ');
      lines++;
      if (process.env.VERBOSE) console.log(`${s.id}: ${way}: ${text.slice(0, 160)}`);
      if (!s.want.test(text)) bad.push(`${s.id}: "${way}": ${text.slice(0, 160) || '(nothing)'}`);
    }
  }
  console.log(`${signals.length} things asked for, answered ${lines} ways: ${bad.length} not taken for the answer.`);
  if (bad.length) console.log(`  ${bad.join('\n  ')}`);
  return bad;
}
