// QA: what a grave moment is answered with. Whatever could be said anywhere (a refusal, a dry aside,
// the answer to a wish or a jump) was written to be read anywhere, and some of it is a joke. Every verb
// the game knows is tried in each of the places where somebody is dead, or dying, or being buried,
// alone and on who is there; and again on ordinary ground. A line that comes up in both is a stock
// line; and every stock line that is met in a grave place has to be plain enough to be read there.
//
//   npm run qa -- solemn <dir>    <dir>: states kept by STATES=<dir> npm test (PART=1/4 does a quarter of the places)
//
// The plain ones are listed below; what is said there instead of the jokes is in src/game/data/grave.ts.

import { Sim } from '../src/engine/sim';
import { all } from '../src/engine/rules';
import type { Effect, GameState, Value } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

/** What people type besides the plain verbs, where they do not know what to do with themselves. */
const IDLE = ['wish', 'wish for spring', 'dance', 'sing', 'whistle', 'jump', 'laugh', 'smile', 'cry', 'sigh', 'bow', 'wave', 'clap', 'scream', 'shout', 'swear', 'think', 'hum', 'yawn', 'burp', 'juggle', 'skip', 'run', 'hide', 'undress', 'lie down', 'make a snowman', 'throw a snowball', 'tell a joke', 'say hello', 'say thank you', 'wake up', 'xyzzy', 'die', 'pray', 'meditate', 'eat snow', 'dig', 'count', 'wait'];
/** What the verbs are tried on, besides nothing: whoever is there, and what is always there. */
const ON = ['her', 'snow'];

/** Everything answered to those lines, as things stand in a state. */
export function answers(state: GameState, on: string[] = ON): Map<string, string> {
  const out = new Map<string, string>();
  const verbs = Object.keys(content.vocab.verbs);
  const lines = [...IDLE, ...verbs, ...verbs.flatMap((v) => on.map((o) => `${v} ${o}`))];
  for (const line of lines) {
    const sim = new Sim(content, { saved: structuredClone(state), behaviours });
    sim.step([{ t: 'say', line }]);
    for (const e of sim.drain()) if (e.t === 'say' && !out.has(e.text)) out.set(e.text, line);
  }
  return out;
}

/** Stock lines that can be read over the dead. */
export const PLAIN: string[] = [
  // A verb with nothing after it is asked about.
  ...['Use', 'Read', 'Eat', 'Drink'].map((v) => content.text.verbWhat.replace('%s', v)),
  "It is not blowing hard enough to sit out. Walk on.",
  "You hold what fire you have out in front of you. It gets as far as the eyes, and the eyes stay where they are.",
  "It is a long time to stand about in one place. It will come round whether anybody waits for it or not.",
  "There is no fire of yours here to put out, and nobody would thank you for putting out theirs.",
  "You rub your hands and stamp your feet. They were warm enough already, but it is a hard habit to break this winter.",
  "There is no wind in here to get out of.",
  "Nobody here is selling anything.",
  "A red draught would do it, or a night in a bed, or the stones of a shrine, if you can find one.",
  "That is not something that goes in a pot.",
  "Lie down in the snow out here and you may not get up again. Find a roof.",
  "It is a long walk, and nobody is going to do it for you. The map shows the way.",
  "You breathe out. Your breath hangs in the air a moment, and drifts off.",
  "That is smith's work, and the only smith is Odd, in Hollowmere.",
  "You would want a fire for that, out in the country, and something to cook.",
  "Nobody here is buying. Odd the smith takes skins, in Hollowmere.",
  "Nobody here is buying. Halla at the inn would take them for her stew.",
  "Nobody here is buying. Halla at the inn would pay for fresh meat.",
  "You have no torch. Halla sells them at the inn.",
  "Nobody here is waiting for you to say they may go.",
  "The ground would take a spade now. But there is nothing here that wants burying.",
  "You offer a few words to whoever is listening. The cold does not let up, but you feel a little better.",
  "Lie down here and you may not get up. Find a bed: the inn has one.",
  "Time passes. It is still cold.",
  "Your voice rolls off toward the mountains. Something up there may have heard it.",
  "Snow, and pine. Cold has a smell of its own, you are finding.",
  "You sit down in the snow for a moment. The cold comes up through you, and you stand again.",
  "There is no door here to knock on.",
  "Nobody here is buying.",
  "You blow on your fingers. They stay cold. Everything stays cold.",
  "Nobody has asked you anything.",
  "Spells are learned by reading tomes: READ one. Somebody in Hollowmere will know who has any. Runewords are learned by reading the standing stones that hold them.",
  "It is frozen enough already. Everything here is.",
  "There is nothing here smooth enough to slide on.",
  "Hold Shift to raise your guard. It only stops what comes from the front, so turn to face the blow. Raised as a foe winds up, when the ! shows, it turns a quick blow aside altogether. A heavy one goes through it: step out of its way.",
  "You are already going as fast as the snow allows.",
  "You say it. The cold air swallows the words. (To speak to someone, TALK TO them.)",
  "You think better of it.",
  "There is nobody near enough for that.",
  "It has opinions about that, and teeth to express them with.",
  "These are the only people for a week in any direction who have let you in. Hit something that deserves it.",
  "You say thank you, to nobody in particular.",
  "Nobody here is selling that.",
  "Nobody here wants it.",
  "You try. Nothing comes of it but cold hands.",
  "There is nothing written on it that you can make out.",
  "You get as far as the word, and stop there. There is no telling anybody about it without saying it.",
  "You say it aloud, to see how it sounds. Nobody has said it to you.",
  "It is a long way to go without them. They stay on.",
  "You hold out your hand. Some snow lands on it.",
  "There is not one to be had this side of the thaw.",
  "You cut one stroke, and stop. You would only be telling whoever lies about here that somebody else had been.",
  "You leave it. Whoever cut it had been there to see.",
  "You try the name out loud. There is no objection, and no interest.",
  "You find a flat one, and set it on top, and it stays.",
  "The nearest ewe sees what you have in mind, and lies down.",
  "It tastes of nothing, and then a very little of pine. You take it out again before you can swallow it.",
  "You have your hand on the purse, and think of the price of things, and leave it where it is.",
  "They are on. They have been on since the other side of the pass.",
  "You let them be.",
  "It is too late for that. You have been seen.",
  "You put your head in. Hides to lie on, and a smell of smoke and wet dog. Nobody has left anything worth going down on your knees for.",
  "You would not know her face if you found it.",
  "You pick one up, and weigh it in your hand, and put it down again. It is a stone. There are others.",
  "It looks at the meat, and at the hand it is in, and stays where it is. It has something better already, or thinks so.",
  "He has a strip of grey blanket at his neck already. You tuck the end of it in for him.",
  "They would be gone by morning, and so would the birds. It wants something that will see a household through: meat, or fish.",
  "What there is here to chop has been chopped.",
  "Nobody here is selling that. Halla brews them, and sells them over the counter at the inn.",
  "Nobody here is buying. They are worth more inside you than out.",
  "Nobody here is buying. They would tell you to make something of it.",
  "Nobody here is selling that. It is a thing people make for themselves: raw meat, and a rack to hang it on, and time.",
  "Nobody here is selling that. Gorm makes it, when there is milk.",
  "You laugh. It is louder than you meant it to be.",
  "You let yourself, for a little while. Nobody remarks on it.",
  "You sigh, and go on.",
  "You try it. Nothing comes of it.",
  "You consider it, and the moment passes.",
  "That does nothing here that you can see.",
  "Not here, at any rate.",
  "A wanderer with more road behind than coin ahead, and not cold. Not any more.",
  "Cast what? You have to name the spell.",
  "Dry as flour. It squeaks.",
  "Give it a week. Everything else is.",
  "ISKA. The snow sets hard, so that for a few steps you walk on top of it.",
  "In the valley the weather is the valley's own: still, and a little snow. Out past it is another matter.",
  "It has only just stopped. Let it be.",
  "It is day: grey-bright, and as warm as it is going to get.",
  "Not in the valley. There is a roof over a bed somewhere here, and none of them a long walk off. Fires in the open are for past the wall.",
  "Nothing you carry has anything in common with anything else, by what you know so far. Taste things, smell them, ask Runa, and brew them, to find out more.",
  "Out of habit. It is not cold any more, not like that.",
  "Put down what?",
  "SOL. For a breath it is noon, and the snow sinks and shines. Then it freezes again, with a crust on it like glass.",
  "SOL. For a moment it is noon here, whatever the hour.",
  "Snow has a smell, if you stand still for it. It is gone before you can say what it is like.",
  "Snow keeps no writing long. The wind has been over this since anybody was.",
  "Take what, exactly?",
  "That is more than you know how to make.",
  "The ground is as hard as iron. Nothing will go into it, or come out of it, until the winter ends.",
  "The light lies along the snow and shows every ripple the wind put there, and nothing under them.",
  "The snow slumps, and shines, and is water, and then is ice. You have made a small, bad place to stand.",
  "The word sits in your mouth like a pebble. You do not yet know how to mean it.",
  "There is nobody near enough to hear you.",
  "Time passes. Somewhere, something drips.",
  "VETH. The puddles jump away from you in a ring, and there is bare ground at your feet for as long as the wind allows.",
  "VETH. The snow in front of you jumps away from the word in a ring, and settles.",
  "VETH. The snow jumps away from you in a ring, and there is bare ground at your feet for as long as the wind allows.",
  "Warm enough.",
  "Wet earth, and pine. You had forgotten that the ground had a smell.",
  "With what?",
  "You are carrying nothing that could be made into anything. Skins, hides and feathers are the start of most things.",
  "You are not carrying that.",
  "You are not close enough.",
  "You are not hurt. You put the stopper back in, for later.",
  "You chew it as you go. It takes a while, and it warms you all the way down.",
  "You did not learn it for that.",
  "You dig in the snow with your hands until you come to ground, and the ground is like iron. There is nothing there.",
  "You dig into the snow with your hands. There is more of it underneath.",
  "You eat a handful of the snow. It leaves you thirstier than you were, and colder.",
  "You go up the snow two steps and in to the thigh.",
  "You have no answer to that yourself, and there is nobody here to ask. Somebody who has lived here longer than you might know.",
  "You have no pot, and no idea yet which mushroom is the other kind. Runa would know, and she has pots. So has Halla.",
  "You have not got that on, or in your hands.",
  "You have nothing else to fight with.",
  "You have nothing in hand that shoots.",
  "You have nothing to cook.",
  "You kick the snow off a patch of ground, ring it with stones and lay dead wood on it, knocked free of snow. Then you strike the steel. Out here the spark takes: a flame stands up out of the sticks, and it stays up. You break an armful more to carry, for somewhere there are no trees. Sit by it a while, or sleep by it, if it is night.",
  "You knock, and wait. Nobody comes.",
  "You know a spell for that. It only wants casting.",
  "You know no spell by that name.",
  "You let a mouthful melt. It is less water than you would think, and it is colder than you would think too.",
  "You offer a few words to whoever is listening. Something drips. You feel a little better.",
  "You put it away.",
  "You say hello. Nobody says it back.",
  "You scrub your hands with the snow until they burn. They are warmer after, for a little while.",
  "You see nothing like that here.",
  "You sit down in the wet for a moment. It comes up through you, and you stand again.",
  "You strike a spark, and out here it would take. But there is nothing here you want burnt.",
  "You think about it, and it stays in your purse.",
  "You look about you. There is nobody of that sort here.",
  "There is nobody here to tell.",
];
/** Told with something in it that changes. */
const TOLD = [/^Your pack holds \d+ of/, /^The game does not know the word/, /^[^.]+: The word has ended/];

/** Every line that may be said anywhere at all, whatever is so: the last resort, and rules that ask for nothing. */
export function stock(): string[] {
  const say = (e: Effect): string[] => ('say' in e ? [e.say].flat() : []);
  return [
    ...content.fallbacks, content.text.cantEquip, content.text.dropAll, content.text.weighWhat,
    ...content.rules.flatMap((r) => (r.on && !r.if ? r.do.flatMap(say) : [])),
    ...content.plain!.flatMap((l) => (!l.if && typeof l.say === 'string' ? [l.say] : [])),
  ];
}
const PLAINLY = new Set(PLAIN);
const fit = (text: string): boolean => PLAINLY.has(text) || TOLD.some((t) => t.test(text));
/** Of those, the ones nobody has judged: neither plain enough for a grave place, nor said another way there. */
export const unjudged = (): string[] => stock().filter((t) => !fit(t) && !content.grave!.says[t]);

export interface Grave { id: string; state: GameState }
/** Stock lines met in a grave place that nobody has judged plain enough to be met there. */
export function solemnCheck(scenes: Grave[], ground: GameState[]): { met: number; wrong: string[]; lines: Map<string, string> } {
  const anywhere = new Set(ground.flatMap((g) => [...answers(g).keys()]));
  const lines = new Map<string, string>();
  const wrong = unjudged();
  for (const s of scenes) {
    const sim = new Sim(content, { saved: structuredClone(s.state), behaviours });
    if (!content.grave!.when.some((c) => all(sim, c))) wrong.push(`${s.id}: is not taken for a grave place`);
    for (const [text, line] of answers(s.state)) if (anywhere.has(text)) {
      if (!lines.has(text)) lines.set(text, `${s.id}: ${line}`);
      if (!fit(text)) wrong.push(`${s.id}: ${line}: ${text}`);
    }
  }
  return { met: lines.size, wrong, lines };
}

/** A place and time to be stood in, as tools/scenes.ts makes them ready. */
interface Place { id: string; from: string; room: string; x?: number; y?: number; before?: string[]; set?: Record<string, Value>; fresh?: true }
/** The grave places, and some ordinary ground to know a stock line by. */
export function graves(prepare: (s: Place) => GameState, part = 1, parts = 1): [Grave[], GameState[]] {
  let n = 0;
  const scene = (id: string, from: string, room: string, more: Partial<Place> = {}): Grave[] => (n++ % parts === part - 1 ? [{ id, state: prepare({ id, from, room, ...more }) }] : []);
  return [
    [
      ...scene('hall', 'b-errand', 'hall'),
      ...scene('hall, at the end', 'd-before-hall', 'hall'),
      ...scene('hollow', 'l-hollow', 'hollow'),
      ...scene('hollow, and the boy', 'l-hollow', 'hollow', { before: ['orun'] }),
      ...scene('hollow, held', 'l-hollow', 'hollow', { before: ['orun', 'iska'] }),
      ...scene('hollow, after', 'l-hollow', 'hollow', { before: ['orun', 'iska', 'give coal to her'] }),
      ...scene('hollow, by the sun', 'l-hollow', 'hollow', { before: ['orun', 'sol'] }),
      ...scene('hangtree', 'j-home-sol', 'hangtree', { fresh: true, y: 164 }),
      ...scene('hangtree, thawed', 'm-thaw-home', 'hangtree', { fresh: true, y: 164 }),
      ...scene('gate', 'j-home-sol', 'northgate', { set: { 'gate.open': false, 'quest.north': 4 } }),
      ...scene('barrow', 'n-feast', 'barrow'),
      ...scene('dell', 'g1-dell', ''),
    ],
    [prepare({ id: 'pinewood', from: 'c-bottle', room: 'pinewood', x: 60, y: 150 }), prepare({ id: 'village', from: 'f-morning', room: 'village' }), prepare({ id: 'tower', from: 'm-thaw-home', room: 'tower' })],
  ];
}
