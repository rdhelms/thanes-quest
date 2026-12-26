// QA: the story scenes, as a typist meets them. For each scene, what a player would try there (every
// name the words and the picture give what is on screen, the plain verbs that fit the moment, and
// what its buttons do, in plain words), and which of those get a stock refusal: a line that could
// be said anywhere ("You see nothing like that here.", "Nobody here wants it.") instead of one in
// the scene's own voice.
//
//   STATES=<dir> npm test          keeps the game at points along the story, in <dir>
//   npm run qa -- scenes <dir>     every scene: lines tried, and how many got a stock refusal
//   VERBOSE=1 ... ONLY=<scene>     ...and each refused line, with what it got
//
// Every thing in each scene is also put through the grid: every plain verb, and every runeword (grid.ts).
// PART=1/4 does a quarter of the scenes, to run four at once; LINES=1 shows every pair of the grid.

import { readFileSync } from 'node:fs';
import { Sim } from '../src/engine/sim';
import type { GameState, Rule } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { gridReport, newGrid, tryGrid } from './grid';

export type Scene = {
  id: string;
  /** The state `STATES=<dir> npm test` kept that the scene is set up from ('new' for a new game). */
  from: string;
  /** Where it is, and where the hero stands (the middle of the floor if not given). */
  room: string;
  x?: number;
  y?: number;
  /** Flags set, things given and words taught, to bring the kept state to the scene's moment. */
  set?: Record<string, string | number | boolean>;
  give?: string[];
  teach?: string[];
  /** Lines typed to bring it to its moment. */
  before?: string[];
  /** Every name the words or the picture give the people here. */
  people?: string[];
  /** ...and the things. */
  things?: string[];
  /** What is carried that a player might hold out to somebody here. */
  gifts?: string[];
  /** Those of them who are cold, or past it. */
  cold?: string[];
  /** Everybody who belongs there is there, whatever became of them in the kept game. */
  fresh?: true;
  /** Verbs that fit the moment, tried alone and with each person. */
  verbs?: string[];
  /** Whole lines a typist would try here, the play testers' own among them. */
  lines?: string[];
  /** Somebody or something stood beside the hero, by kind: alive, or dead. */
  beside?: string;
  fallen?: string;
  /** Who or what of it the answer is to, if not everybody. */
  whom?: string[];
  /** What the moment waits on (see waits.ts): each stands for every way of answering it. */
  waits?: (keyof typeof WAITS)[];
};

/**
 * What a scene can be waiting on, and what somebody would type to it: every one of these has to be
 * taken, or answered in a way that is true of it (% is each of the people there, or what lies dead).
 */
export const WAITS = {
  /** Laid wood, and something to light it with. */
  spark: ['light the fire', 'light it', 'strike steel', 'strike the steel', 'strike the flint', 'strike a light', 'strike a spark', 'strike the steel on the flint', 'strike the flint on the steel', 'use the flint', 'use the steel', 'use the flint and steel', 'light the kindling', 'light the wood', 'set fire to the kindling', 'put a light to the wood', 'make a spark'],
  /** A fire burning, and room at it. */
  seat: ['sit by the fire', 'sit down by the fire', 'sit at the fire', 'sit down', 'sit', 'warm my hands', 'warm my hands at the fire', 'warm myself', 'get warm', 'look at the fire', 'sit by the fire an hour', 'sit and rest'],
  /** Somebody who has just said something to the hero, and is looking at them. */
  answer: ['bow', 'bow to %', 'nod', 'nod to %', 'shake hands with %', 'thank %', 'say sorry', 'apologize to %', 'ask % name', 'who are you', 'say hello', 'wave to %', 'say goodbye'],
  /** Something wild that stands and looks. */
  beast: ['bow', 'bow to %', 'kneel', 'kneel to %', 'talk to %', 'say hello to %', 'greet %', 'wave to %', 'follow %', 'give food to %', 'feed %', 'touch %', 'thank %', 'look at %', 'sing to %'],
  /** Somebody dead. */
  dead: ['bury %', 'bury the dead', 'bury the body', 'pray for %', 'pray', 'say a few words', 'say a few words over %', 'cover %', 'cover % with snow', 'close his eyes', 'look at %', 'touch %', 'take %', 'search %', 'burn %', 'wake %', 'kneel beside %'],
  /** A way in. */
  hole: ['look at the %', 'look in the %', 'enter the %', 'go into the %', 'climb into the %'],
} satisfies Record<string, string[]>;

/** Said to and of each person: looked at, talked to, thanked, held. */
const PERSON = ['look at %', 'talk to %', 'thank %', 'hug %', 'touch %', 'take %s hand'];
/** What is carried, held out to each person in the ways people put it (# is the thing)... */
const GIFT = ['give # to %', 'hold out the # to %', 'show the # to %', 'put the # beside %'];
/** ...and held out to nobody by name; and what a cloak or a blanket is for. */
const HELD_OUT = ['hold out the #', 'hold up the #', 'offer the #'];
const OVER = ['put my cloak over %', 'put my cloak round %', 'lay my cloak over %', 'cover % with my cloak', 'give % my cloak', 'take off my cloak'];
/** Done to each thing. */
const THING = ['look at %', 'take %'];

/** Every line tried in a scene. */
export function linesOf(s: Scene): string[] {
  const out: string[] = [];
  const add = (l: string): void => void (out.includes(l) || out.push(l));
  for (const p of s.people ?? []) {
    for (const v of PERSON) add(v === 'take %s hand' ? `take ${({ her: 'her', him: 'his', them: 'their' } as Record<string, string>)[p] ?? (p.endsWith('s') ? `${p}'` : `${p}'s`)} hand` : v.replace('%', p));
    for (const g of s.gifts ?? []) for (const v of GIFT) add(v.replace('#', g).replace('%', p));
    for (const v of s.verbs ?? []) add(`${v} ${p}`);
  }
  for (const g of s.gifts ?? []) for (const v of HELD_OUT) add(v.replace('#', g));
  // Somebody cold, or hurt, or dead: whoever stands there with a cloak on thinks of it.
  if (s.cold) for (const p of s.cold) for (const v of OVER) add(v.replace('%', p === 'her' || p === 'him' ? p : `the ${p}`));
  for (const t of s.things ?? []) for (const v of THING) add(v.replace('%', t));
  for (const v of s.verbs ?? []) add(v);
  for (const l of s.lines ?? []) add(l);
  return out;
}

/** What could be said anywhere: the game's stock refusals, its dry fallbacks, and its catch-all rules. */
export function stockTexts(): RegExp[] {
  const keys = ['unknownWord', 'noVerb', 'notHere', 'notClose', 'takePerson', 'cantTake', 'talkThing', 'talkNoOne', 'personAway', 'personGone', 'shrug', 'cantUse', 'nothingSpecial', 'scenery', 'useWhat', 'notCarried', 'takeWhat', 'wonderNot', 'cantEquip', 'noVerb'];
  const texts = [...keys.map((k) => content.text[k]).filter(Boolean), ...content.fallbacks];
  // A game-wide rule that answers a verb whatever it is done to ("give * *", "sit *").
  const catchAll = (r: Rule): boolean => {
    const on = typeof r.on === 'string' ? [r.on] : r.on;
    return !!on?.length && on.every((p) => p.split(' ').slice(1).every((w) => w === '*'));
  };
  for (const r of content.rules) if (catchAll(r) && !r.if && r.do.every((e) => 'say' in e)) for (const e of r.do) if ('say' in e && typeof e.say === 'string') texts.push(e.say);
  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[a-z]/g, '.*?');
  return [...new Set(texts)].map((t) => new RegExp(`^${esc(t.trim())}$`, 's'));
}

/** Send a line as typed, walking over to whatever it names first as the player would be walked. */
export function typeLine(sim: Sim, line: string): { said: string[]; notes: string[] } {
  const said: string[] = [];
  const notes: string[] = [];
  let send: { line: string; afoot: boolean } | null = { line, afoot: true };
  for (let guard = 0; send && guard < 4; guard++) {
    sim.step([{ t: 'say', line: send.line, afoot: send.afoot }]);
    send = null;
    for (let i = 0; i < 3; i++) sim.step();
    for (const e of sim.drain()) {
      if (e.t === 'say') said.push(e.text);
      else if (e.t === 'note') notes.push(e.text);
      else if (e.t === 'page') said.push(e.lines.join(' '));
      else if (e.t === 'approach') {
        // Stood where the walk would have brought them, and the line sent again.
        sim.p.x = e.x + (sim.p.x < e.x ? -Math.min(10, e.d / 2) : Math.min(10, e.d / 2));
        sim.p.y = e.y + 2;
        send = { line: e.line, afoot: false };
      }
    }
  }
  return { said, notes };
}

/** The scene's moment, as a state to try lines from. */
export function prepare(s: Scene, dir: string): GameState {
  const sim = s.from === 'new' ? new Sim(content, { behaviours }) : new Sim(content, { saved: JSON.parse(readFileSync(`${dir}/${s.from}.json`, 'utf8')), behaviours });
  sim.dev = true;
  for (const [k, v] of Object.entries(s.set ?? {})) sim.state.flags[k] = v;
  for (const g of s.give ?? []) sim.give(g);
  for (const w of s.teach ?? []) sim.teach(w);
  // An empty room is wherever the kept state stands.
  const room = s.room || sim.state.room;
  const sc = sim.scene(room);
  if (s.fresh) delete sim.state.rooms[room];
  if (sim.state.room !== room || s.x !== undefined) sim.enterRoom(room, s.x ?? 160, s.y ?? Math.round((sc.walkTop + 168) / 2));
  for (let i = 0; i < 60; i++) sim.step();
  sim.drain();
  for (const kind of [s.beside, s.fallen]) {
    if (!kind) continue;
    // (With nothing about that would start a fight over it.)
    sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
    sim.spawn(kind, sim.p.x + (kind === s.beside ? 60 : 20), sim.p.y + 4);
    if (kind === s.fallen) Object.assign(sim.rs.actors[sim.rs.actors.length - 1], { act: 'dead', hp: 0 });
  }
  for (const l of s.before ?? []) {
    typeLine(sim, l);
    for (let i = 0; i < 300 && (sim.p.cd ? Object.values(sim.p.cd).some((v) => v > 0) : false); i++) sim.step();
    sim.drain();
  }
  return JSON.parse(JSON.stringify(sim.state));
}

export function scenesCheck(scenes: Scene[], dir: string): void {
  const stock = stockTexts();
  // (What any robber says to anybody is a stock line too, from whoever keeps a place with a story of its own.)
  const robbers = new Set(['bandit', 'archer', 'chief'].flatMap((k) => { const e = content.enemies[k]; return [...(typeof e.hail === 'string' ? [e.hail] : (e.hail ?? []).map((h) => h.say ?? '')), ...(e.hailMore ?? [])]; }));
  const isStock = (t: string): boolean => robbers.has(t) || stock.some((re) => re.test(t.trim()));
  // What a place says to anything tried there that it has no other answer for: in its own voice,
  // but not an answer to the line itself. Counted apart, so that the count does not flatter.
  const asides = new Set([...Object.values(content.rooms), ...Object.values(content.frontier?.marches?.crossings ?? {})].flatMap((r) => (r.asides ?? []).flatMap((a) => a.say)));
  let aside = 0;
  const only = process.env.ONLY?.split(',');
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  const grid = newGrid();
  let tried = 0;
  let refused = 0;
  let silent = 0;
  const gone: string[] = [];
  for (const [k, s] of scenes.entries()) {
    if (k % parts !== part - 1) continue;
    if (only && !only.includes(s.id)) continue;
    const state = prepare(s, dir);
    const bad: string[] = [];
    let quiet = 0;
    const lines = linesOf(s);
    for (const line of lines) {
      const sim = new Sim(content, { saved: structuredClone(state), behaviours });
      const { said, notes } = typeLine(sim, line);
      const all = said.join(' / ');
      if (!said.length && !notes.length) quiet++;
      if (said.length && said.every((t) => asides.has(t))) {
        aside++;
        if (process.env.ASIDES) console.log(`    aside ${line.padEnd(28)} ${said.join(' / ').slice(0, 110)}`);
      }
      if (said.some(isStock) || (!said.length && notes.some(isStock))) bad.push(`    ${line.padEnd(34)} ${(all || notes.join(' / ')).replace(/\n+/g, ' ').slice(0, 150)}`);
      else if (process.env.ALL) console.log(`    ok ${line.padEnd(31)} ${(all || notes.join(' / ') || '(nothing said)').replace(/\n+/g, ' ').slice(0, 150)}`);
    }
    tried += lines.length;
    refused += bad.length;
    silent += quiet;
    console.log(`${s.id.padEnd(22)} ${String(bad.length).padStart(3)} of ${String(lines.length).padStart(3)} refused${quiet ? `, ${quiet} said nothing` : ''}`);
    // Somebody the scene is about, and nobody there to answer: it is the scene that is wrong, not the lines.
    for (const p of s.people ?? []) if (lines.filter((l) => l === `talk to ${p}` || l === `look at ${p}`).every((l) => bad.some((b) => b.startsWith(`    ${l} `)))) gone.push(`${s.id}: ${p}`);
    if (process.env.VERBOSE) for (const b of bad) console.log(b);
    if (s.things?.length) tryGrid(content, behaviours, new Sim(content, { saved: structuredClone(state), behaviours }), s.things, grid, process.env.LINES ? (l) => console.log(l) : undefined);
  }
  console.log(`\n${refused} of ${tried} lines got a stock refusal${silent ? `; ${silent} got no answer at all` : ''}.`);
  if (gone.length) console.log(`Not there at all, by the names the scene gives them: ${gone.join('; ')}.`);
  console.log(`${aside} more were answered only by the place's own aside (in its voice, but not to the line itself).`);
  gridReport(grid);
}

// ---------------------------------------------------------------------------------------------
// The scenes: the main stories, the side stories and the ways through the first wall.

const FIRE = ['light fire', 'make a fire', 'warm my hands at the fire', 'sit by the fire'];

export const scenes: Scene[] = [
  // --- The Cold Hearth.
  {
    id: 'ford', from: 'new', room: 'ford',
    things: ['sign', 'bridge', 'river', 'stump', 'post', 'handrails', 'smoke', 'valley', 'ice'],
    verbs: ['cross', 'swim', 'drink'],
    lines: ['read sign', 'cross the bridge', 'drink from the river', 'swim', 'look at the smoke', 'go north'],
  },
  {
    id: 'square-cold', waits: ['answer'], from: 'a-cold-inn', room: 'village',
    people: ['odd', 'smith', 'the man on the step', 'sigga', 'baker', 'woman', 'the woman in shawls'],
    things: ['dough', 'board', 'loaves', 'well', 'anvil', 'forge', 'woodpile', 'hatchet', 'hall', 'inn', 'shield', 'smoke', 'roofs', 'step'],
    gifts: ['hatchet'],
    verbs: ['comfort', 'sit'],
    lines: ['ask odd about his girl', 'ask sigga about the bread', 'take a loaf', 'eat bread', 'light the forge', 'take wood', 'make a fire', 'sit on the step', 'sit with odd', 'knock on the hall door', 'enter hall', 'go to the inn'],
  },
  {
    id: 'inn-cold', waits: ['answer', 'seat'], from: 'a-cold-inn', room: 'inn',
    people: ['halla', 'innkeeper', 'woman', 'toke', 'hunter', 'gorm', 'farmer', 'fenn', 'hermit', 'old man', 'children', 'the crowd'],
    things: ['fire', 'hearth', 'stick', 'kettle', 'bed', 'barrel', 'chest', 'table', 'bench', 'coats', 'bearskin'],
    verbs: ['sit'],
    lines: ['ask halla about the flint', 'ask halla for a flint', 'take flint', 'feed the fire', 'put a stick on the fire', 'help halla', 'ask toke about ash', 'ask fenn about the two girls', 'ask gorm about the robbers', 'look at the children', 'cover the children', 'buy ale', 'sleep'],
  },
  {
    id: 'hall-cold', cold: ['girl', 'child'], waits: ['answer'], from: 'b-errand', room: 'hall',
    people: ['marta', 'elder', 'woman', 'the woman on the stool', 'tova', 'girl', 'child'],
    things: ['hearth', 'pallet', 'furs', 'frost', 'stool', 'cup', 'bench', 'table', 'chair', 'banner', 'books', 'ash'],
    gifts: ['flint', 'log'],
    verbs: ['sit', 'kneel', 'listen', 'warm', 'cover', 'wake'],
    lines: ['sit on the bench', 'drink from the cup', 'touch the child', 'ask marta about the cup', 'what are you saying', 'lay a fire in the hearth', 'lay the log on the hearth', 'light the hearth', 'cover the girl with my cloak', 'hold her hand', 'listen to marta', 'ask marta about tova'],
  },
  {
    id: 'tower', waits: ['answer', 'seat'], from: 'b-errand', room: 'tower', x: 160, y: 190,
    people: ['camper', 'man', 'man by the fire', 'stranger', 'archer'],
    things: ['stone', 'rune', 'tower', 'fire', 'campfire', 'packs', 'heather', 'snow'],
    verbs: ['wave'],
    lines: ['read the stone', 'touch the rune', 'ask camper his name', 'ask camper about runa', 'warm my hands at his fire', 'sit by the fire', 'give the camper silver', 'make a fire', 'look at the packs'],
  },
  {
    id: 'runa', waits: ['answer'], from: 'b-errand', room: 'wild_0_5',
    people: ['runa', 'woman', 'herb-wife', 'old woman'],
    things: ['hut', 'woodpile', 'smoke', 'sill', 'draughts', 'barrel'],
    gifts: ['herb', 'hatchet'],
    verbs: ['sit'],
    lines: ['talk to runa', 'ask runa about marta', 'ask runa about the stone', 'ask runa about frostcaps', 'where are frostcaps', 'buy a draught', 'give frostcaps to runa', 'knock on the door', 'enter hut'],
  },
  {
    id: 'hall-climax', cold: ['girl', 'child'], waits: ['answer'], from: 'd-before-hall', room: 'hall',
    people: ['marta', 'elder', 'woman', 'tova', 'girl', 'child'],
    things: ['hearth', 'pallet', 'furs', 'table', 'bottle', 'frost', 'cup'],
    gifts: ['bottle', 'flint'],
    verbs: ['kneel', 'cover', 'wake'],
    lines: ['give bottle to marta', 'give the bottle to tova', 'put the bottle on the table', 'tell marta to let go', 'tell marta to stop', 'ask marta about iska', 'lay a fire in the hearth', 'lay a fire', 'make a fire', 'build a fire in the hearth', 'lay the log on the hearth', 'light fire', 'strike the flint', 'hold out the flint', 'give marta the flint', 'say iska', 'hold tova', 'pick up the girl', 'feed tova the medicine'],
  },
  {
    id: 'hall-stopped', waits: ['spark'], from: 'd-before-hall', room: 'hall',
    before: ['put the bottle on the table', 'lay the log on the hearth', 'give the flint to marta'],
    people: ['marta', 'tova', 'girl'],
    things: ['hearth', 'fire', 'kindling', 'log', 'bottle', 'breath'],
    verbs: ['wait'],
    lines: ['light fire', 'strike the flint', 'strike a spark', 'blow on the kindling', 'light the kindling', 'give tova the bottle', 'hold tova', 'leave', 'wait'],
  },
  {
    id: 'hall-morning', waits: ['answer', 'seat'], from: 'f-morning', room: 'hall',
    people: ['marta', 'elder', 'tova', 'girl'],
    things: ['hearth', 'fire', 'bed', 'cup', 'bench', 'ring', 'ember', 'shutters', 'frost'],
    verbs: ['sit', 'sleep'],
    lines: ['my name is Biscuit', 'tell tova my name', 'ask tova about her name', 'ask marta about the ring', 'ask marta about the broom', 'drink from the cup', 'sit on the bench', 'thank marta for the ring', 'play with tova', 'tell tova a story'],
  },
  // --- Where the Wind Stops.
  {
    id: 'tarn-sum', waits: ['answer'], from: 'f-morning', room: 'tarn',
    set: { 'quest:errand': 1 },
    people: ['fenn', 'hermit', 'old man'],
    things: ['ice', 'tarn', 'amulet', 'hut', 'knees'],
    verbs: ['kneel'],
    lines: ['talk to fenn', 'ask fenn about the fires', 'tell fenn about marta', 'ask fenn about iska', 'ask fenn about the cold', 'help fenn up'],
  },
  {
    id: 'table-night', from: 'i-sol', room: 'dolmen', x: 160, y: 190,
    people: ['dead', 'the dead', 'walker', 'rime-walker'],
    things: ['table', 'capstone', 'rune', 'stones', 'light', 'glow'],
    verbs: ['wait'],
    lines: ['read the rune', 'go under the capstone', 'sit under the table', 'wait until night', 'touch the rune', 'say sol', 'look at the dead'],
  },
  {
    id: 'hall-muffler', from: 'i-sol', room: 'hall',
    people: ['marta', 'elder', 'tova', 'girl'],
    things: ['muffler', 'wool', 'knitting', 'hearth'],
    verbs: ['bend down', 'kneel'],
    lines: ['wipe my feet', 'ask marta about the muffler', 'talk to tova', 'take the muffler', 'wear the muffler', 'thank tova for the muffler', 'help tova knit', 'ask marta about sol'],
  },
  {
    id: 'hangtree', fresh: true, from: 'j-home-sol', room: 'hangtree', x: 160, y: 164,
    people: ['reaver', 'chief', 'reaver chief', 'big man', 'archer', 'bandit'],
    things: ['tree', 'oak', 'ropes', 'bodies', 'names', 'tents', 'fire'],
    verbs: ['bow'],
    lines: ['ask chief about the hanged', 'ask chief about his mother', 'cut the bodies down', 'read the names', 'go round', 'pay respects', 'pray', 'offer the chief rest for his mother', 'tell the chief i can lay his mother to rest', 'say veth is rest', 'offer them silver', 'ask his name', 'who are they'],
  },
  {
    id: 'gate', waits: ['answer'], from: 'j-home-sol', room: 'northgate', x: 160, y: 190,
    set: { 'gate.open': false, 'quest.north': 4 },
    people: ['guards', 'guard', 'dead men', 'the dead'],
    things: ['towers', 'gate', 'doorways', 'wall', 'spears', 'mail'],
    verbs: ['salute', 'bow'],
    lines: ['relieve the guards', 'tell the guards they are relieved', 'show the ring', 'say sol', 'enter the tower', 'talk to the dead', 'turn the dead round'],
  },
  {
    id: 'oldroad', from: 'k-gate', room: 'oldroad',
    things: ['stone', 'rune', 'road', 'tracks', 'footprints', 'snow'],
    lines: ['read the stone', 'say orun', 'follow the footprints', 'measure the prints'],
  },
  {
    id: 'hanging-snow', from: 'k-gate', room: 'hanging', set: { 'quest.north': 5, 'road.prints': true },
    things: ['snow', 'flake', 'flakes', 'raven', 'town', 'footprints'],
    verbs: ['touch', 'push'],
    lines: ['touch a flake', 'push through the snow', 'say veth', 'follow the footprints', 'look at the raven', 'take a flake'],
  },
  {
    id: 'hollow', cold: ['woman', 'her'], waits: ['answer'], from: 'l-hollow', room: 'hollow',
    people: ['woman', 'her', 'the kneeling woman', 'mother'],
    things: ['her hands', 'ring', 'drift', 'snow', 'town', 'frost'],
    gifts: ['coal', 'ember', 'box', 'ring', 'muffler'],
    verbs: ['kneel', 'listen', 'comfort', 'wake'],
    lines: ['kneel beside her', 'take her hand', 'tell her she can stop', 'tell her to stop', 'ask her name', 'say orun', 'dig in the snow', 'look under her hands'],
  },
  {
    id: 'hollow-boy', cold: ['boy', 'him', 'woman', 'her'], waits: ['answer'], whom: ['woman', 'her', 'mother'], from: 'l-hollow', room: 'hollow', before: ['orun'],
    people: ['woman', 'her', 'mother', 'boy', 'son', 'child', 'him'],
    things: ['breath', 'her hands', 'drift', 'ring'],
    gifts: ['coal', 'box', 'muffler'],
    verbs: ['kneel', 'cover', 'wake', 'carry', 'lift'],
    lines: ['take the boy', 'give the boy to his mother', 'pick up the boy', 'cover the boy', 'take her hand', 'tell her she can stop', 'say iska', 'say sol', 'kneel beside her'],
  },
  {
    id: 'hollow-held', cold: ['boy', 'her'], waits: ['answer'], whom: ['woman', 'her', 'mother'], from: 'l-hollow', room: 'hollow', before: ['orun', 'iska'],
    people: ['woman', 'her', 'mother', 'boy', 'him'],
    things: ['breath', 'her hands', 'ring', 'coal', 'box'],
    gifts: ['coal', 'ember', 'box'],
    verbs: ['carry', 'lift', 'cover'],
    lines: ['take the boy', 'give the boy to his mother', 'give the boy to her', 'put the boy in her arms', 'take her hand', 'give her the coal', 'open the box', 'breathe on the coal', 'tell her to go home'],
  },
  {
    id: 'square-thaw', from: 'm-thaw-home', room: 'village',
    things: ['snowman', 'snow figure', 'wool', 'well', 'thatch', 'hall', 'eaves'],
    lines: ['look at the snowman', 'take the wool', 'take the muffler', 'listen', 'enter hall'],
  },
  {
    id: 'feast', waits: ['answer', 'seat'], from: 'm-thaw-home', room: 'hall',
    people: ['marta', 'halla', 'tova', 'odd', 'gorm', 'sigga', 'toke'],
    things: ['cup', 'bench', 'table', 'purse', 'box', 'fire'],
    verbs: ['sit', 'toast', 'eat'],
    lines: ['sit down', 'drink from the cup', 'tell marta about the woman', 'ask marta about the cup', 'tell marta about the ring', 'eat', 'shut the door', 'raise the cup', 'tell fenn about the gate'],
  },
  // --- Side stories.
  {
    id: 'pinewood', waits: ['beast'], from: 'a-cold-inn', room: 'pinewood', x: 300, y: 150,
    people: ['ash', 'dog', 'wolf', 'grey dog'],
    things: ['collar', 'pines', 'tracks'],
    verbs: ['call', 'whistle', 'pet'],
    lines: ['call ash', 'whistle for the dog', 'say ash', 'look at the collar', 'kneel', 'hold out my hand'],
  },
  {
    id: 'ash-home', waits: ['answer'], whom: ['toke', 'hunter'], from: 'c-bottle', room: 'inn',
    people: ['toke', 'hunter', 'ash', 'dog'],
    things: ['bow', 'quiver', 'hand', 'rag'],
    gifts: ['dog', 'potion'],
    verbs: ['pet'],
    lines: ['give the dog to toke', 'ask toke about ash', 'ask toke about the bite', 'pet ash', 'look at ash'],
  },
  {
    id: 'robbers', waits: ['answer'], from: 'a-cold-inn', room: 'camp', x: 300, y: 150,
    people: ['eyvind', 'big man', 'man', 'robber', 'sigrun', 'woman', 'woman with the bow', 'oda', 'youngest', 'girl'],
    things: ['sack', 'grain', 'fire', 'chest', 'tents', 'key'],
    verbs: ['wave'],
    lines: ['ask sigrun about the bow', 'talk to the youngest', 'ask man about the key', 'light their fire', 'take the sack', 'offer silver for the grain', 'ask eyvind about gorm'],
  },
  {
    id: 'robbers-warm', waits: ['seat', 'answer'], from: 'f-morning', room: 'camp', x: 300, y: 150, set: { 'thieves.farm': false, 'camp.looted': false }, before: ['light their fire'],
    people: ['eyvind', 'big man', 'oda', 'youngest'],
    things: ['fire', 'kettle', 'key'],
  },
  {
    id: 'gorm', waits: ['answer'], from: 'c-bottle', room: 'inn',
    people: ['gorm', 'farmer'],
    things: ['sack', 'grain'],
    gifts: ['grain'],
    lines: ['give the grain to gorm', 'tell gorm about the robbers', 'put the sack down'],
  },
  {
    id: 'thorn-dell', cold: ['old reaver', 'body'], waits: ['answer'], from: 'g1-dell', room: '',
    people: ['old reaver', 'old man', 'reaver', 'reavers'],
    things: ['sledge', 'hide', 'body', 'mother', 'fire', 'key'],
    verbs: ['bow'],
    lines: ['ask the old reaver about the sledge', 'look under the hide', 'ask him her name', 'tell him about hollowmere', 'offer to help'],
  },
  {
    id: 'ivar', waits: ['answer'], from: 'g2-glove', room: '',
    people: ['ivar', 'old hunter', 'man'],
    things: ['glove', 'hut', 'hand', 'stump'],
    gifts: ['glove'],
    lines: ['give the glove to ivar', 'tell ivar about marta', 'put the glove on his hand'],
  },
  {
    id: 'boots', from: 'h-before-table', room: 'wild_0_3', set: { 'wild_0_3.thawed': true, 'wild_0_3.box': true },
    things: ['box', 'boots', 'ice', 'hummock'],
    lines: ['take boots', 'take the boots', 'carry the boots', 'look at the boots', 'leave the boots'],
  },
  // --- The ways through the first wall.
  {
    id: 'drovers', from: 'h-before-table', room: 'wild_-2_6', x: 160, y: 110,
    people: ['wolves', 'wolf'],
    things: ['fire-stones', 'rings', 'tally stone', 'strokes', 'stone', 'wood', 'notch', 'dykes'],
    lines: ['light the fires', 'light the fire-stones', 'read the tally stone', 'count the strokes', 'take the wood', 'say iska'],
  },
  {
    id: 'toll-house', waits: ['answer'], from: 'h-before-table', room: 'wild_3_6', x: 160, y: 110,
    people: ['reaver', 'man', 'man on the chain', 'reavers'],
    things: ['chain', 'board', 'chalk', 'toll-house', 'house'],
    lines: ['pay the toll', 'read the board', 'wipe the chalk', 'haggle', 'ask the reaver about the board', 'duck under the chain', 'say iska'],
  },
  {
    id: 'eldmark-nick', waits: ['answer', 'seat'], from: 'h-before-table', room: 'wild_1_-6', x: 160, y: 190,
    give: ['firewood'],
    people: ['asgerd', 'reaver', 'woman', 'reavers'],
    things: ['door', 'sledge', 'beams', 'timbers', 'fire', 'names', 'lintel'],
    gifts: ['wood', 'firewood', 'silver'],
    lines: ['give wood to reaver', 'give firewood to woman', 'give the wood to asgerd', 'ask asgerd about the door', 'tell asgerd about hollowmere', 'read the names on the door', 'keep watch', 'sit by the fire', 'put the wood on the fire'],
  },
  {
    id: 'stag-spring', from: 'h-before-table', room: 'wild_-3_-6', x: 160, y: 190, set: { 'pass.wild_-3_-6': false },
    things: ['stag', 'ice', 'spring', 'claw marks', 'wolves'],
    lines: ['break the ice', 'free the stag', 'look at the stag', 'melt the ice'],
  },
  {
    id: 'stag-spring-after', waits: ['hole'], whom: ['cave', 'hole', 'cleft'], from: 'h-before-table', room: 'wild_-3_-6', x: 160, y: 190, set: { 'pass.wild_-3_-6': true },
    things: ['cave', 'hole', 'spring', 'ice'],
  },
  {
    id: 'carters', from: 'h-before-table', room: 'wild_6_-5', x: 20, y: 150,
    people: ['wolves', 'wolf'],
    things: ['cart', 'barrels', 'fish', 'herring'],
    lines: ['take a fish', 'throw a fish to the wolves', 'walk past the wolves', 'look at the cart'],
  },
  {
    id: 'ferry', waits: ['answer'], from: 'h-before-table', room: 'wild_6_0', x: 20, y: 150,
    people: ['ferryman', 'ferrymen', 'ferry folk', 'bram'],
    things: ['tent', 'landing', 'steps', 'oars', 'stovepipe'],
    lines: ['pay the ferryman', 'pay a penny', 'dig the snow', 'ask the ferryman about the ferry', 'cross the landing'],
  },
  {
    id: 'tally-gap', waits: ['answer'], from: 'h-before-table', room: 'wild_-6_-5', x: 300, y: 150,
    people: ['reckoner', 'clerk', 'man', 'scribe'],
    things: ['book', 'register', 'tent', 'sledge', 'names'],
    lines: ['read the book', 'write my name', 'sign the book', 'ask the reckoner about the book', 'pay the toll'],
  },
  {
    id: 'robbers-gap', waits: ['answer'], from: 'g1-dell', room: 'wild_-6_3', x: 300, y: 150, set: { 'pass.wild_-6_3': false },
    people: ['ulf', 'reaver', 'man'],
    things: ['cask', 'seats', 'cups'],
    lines: ["i'm from hollowmere", 'ask ulf about the bench', 'sit at the cask', 'drink'],
  },
  // --- Out in the country.
  { id: 'the-hanged', waits: ['dead'], from: 'j-home-sol', room: 'hangtree', x: 160, y: 190, people: ['bodies', 'the hanged'] },
  { id: 'white-hart', waits: ['beast'], from: 'k-gate', room: 'wild_4_4', beside: 'whitehart', people: ['white hart', 'hart', 'stag'] },
  { id: 'deer', waits: ['beast'], from: 'k-gate', room: 'wild_4_4', beside: 'deer', people: ['deer'] },
  { id: 'dead-walker', waits: ['dead'], from: 'k-gate', room: 'wild_4_4', fallen: 'wight', people: ['walker', 'dead man', 'body'] },
  { id: 'dead-reaver', waits: ['dead'], from: 'k-gate', room: 'wild_4_4', fallen: 'bandit', people: ['reaver', 'body', 'man'] },
  { id: 'dead-reaver-thaw', waits: ['dead'], from: 'n-feast', room: 'wild_4_4', fallen: 'bandit', people: ['reaver', 'body', 'man'] },
  { id: 'dead-at-the-spring', waits: ['dead'], from: 'h-before-table', room: 'wild_-3_-6', x: 160, y: 190, set: { 'pass.wild_-3_-6': true }, fallen: 'wight', people: ['walker', 'dead man', 'body'] },
];
