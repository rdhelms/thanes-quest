// Good ideas, taken as they were meant. Somebody with the right thing in hand, and the right notion of
// what to do with it, is not to be told no because the thing goes by another name in the data, or because
// nobody thought of it: the cold in the open furnace, the boots cooled before going up a burning hill, the
// square of snow that is a hatch. (Fetched with what is under the ground, src/game/under.ts.)

import { fireNear, hotHere, warm } from './cold';
import { hitEnemy, hostile } from './combat';
import { command } from './commands';
import { moveOf } from './foes';
import { parseWild } from './frontier';
import { greatAt, greatHands, greatSpot } from './greats';
import { run } from './rules';
import { pay } from './spellwork';
import type { Sim } from './sim';
import type { ActorState } from './types';

/** What is said of each of them (data/sense.ts). */
export interface SenseDef {
  /** Cold, put into a thing with a fire in it: while its door is open, and while it is shut. */
  furnace: { in: string; shut: string };
  /** The burning hill: boots cooled, what is at the top the first time and after, and what comes back down with whoever goes up. */
  hill: { cooled: string; rim: string; again: string; up: [string, number] };
  /** A sleep by a hot pool, by night and by day. */
  rest: { night: string; day: string };
  /** Something thrown, where what is about goes by its ears; the second time; after that; and nothing to throw. */
  noise: { goes: string; again: string; known: string };
  /** Star-iron, and a fire hot enough for it: beaten into the weapon in hand; had already; nothing in hand; and a fire with no anvil by it. */
  star: { done: string; had: string; bare: string; anvil: string };
  /** What a thing here, or a thing carried, is called by somebody looking at it, and the word the game has for it. */
  called: { thing?: string; has?: string; on: string; as: string; whole?: boolean; unless?: string }[];
}

const def = (sim: Sim): SenseDef => sim.content.frontier!.sense!;
const plain = (line: string): string => line.trim().toLowerCase().replace(/[?.!]+$/, '').replace(/\s+/g, ' ');

// ---------------------------------------------------------------------------------------------
// The furnace

const FORGE = 'greatclinker';
const forge = (sim: Sim): ActorState | undefined => sim.rs.actors.find((a) => a.ref === FORGE && hostile(sim, a));
/** Breathing in, with its door open: that is when there is a way to the fire. */
const open = (sim: Sim, a: ActorState): boolean => a.ai.atk > 0 && moveOf(sim, a, sim.content.enemies[FORGE])?.id === 'forgeblast';

/** The cold gets to the fire: it goes down on its knees with it, and there is a good long time to do something about that. */
function quench(sim: Sim, a: ActorState): void {
  a.ai.atk = a.ai.wind = 0;
  sim.note(def(sim).furnace.in);
  sim.sound('break.ice');
  hitEnemy(sim, a, 16, 'sorcery');
  if (!hostile(sim, a)) return;
  [a.ai.open, a.ai.stun, a.ai.cool] = [80, 80, 90];
  a.act = 'kneel';
}

const COLD = /^(?:cast (?:frost|ice|cold)|freeze|frost|chill|quench|put out|douse|cool)\b/;
const FIRE = /\b(?:chest|furnace|bars?|grate|hearth|fire|flames?|belly|stomach|mouth|door|oven|coals?|embers?|heart|insides?|chimney|draught)$/;

function furnace(sim: Sim, l: string): boolean {
  const a = forge(sim);
  if (!a || !sim.p.spells.includes('frost') || !COLD.test(l)) return false;
  // Named, and with its door shut, it is still the one that is meant, whoever else has come nearer.
  if (!FIRE.test(l)) {
    if (!/\bforge$/.test(l)) return false;
    if (!open(sim, a)) return command(sim, `cast frost at ${sim.content.enemies[FORGE].nouns[0]}`), true;
  }
  if (!open(sim, a)) return sim.note(def(sim).furnace.shut), true;
  if (pay(sim, 'frost')) quench(sim, a);
  return true;
}

const ownWas = greatHands.own;
greatHands.own = (sim, a, d, go) => {
  const act = (): void => (ownWas ? ownWas(sim, a, d, go) : go());
  if (a.ref !== FORGE) return act();
  // (A bolt of it, or the word, gets in at the door as well as anything.)
  const cold = Math.max(a.ai.slow ?? 0, a.ai.frozen ?? 0);
  if (open(sim, a) && cold > (a.ai.cold ?? 0)) (a.ai.frozen = 0), quench(sim, a);
  // (And that may have been the end of it: what is a forge again has no turn to take.)
  if (!hostile(sim, a)) return;
  act();
  a.ai.cold = Math.max(a.ai.slow ?? 0, a.ai.frozen ?? 0);
};

/** What it is made of does not melt away: it sits where it went down, for as long as there is anybody to come and look. */
const FOR_GOOD = -1e9;
greatHands.runs = {
  ...greatHands.runs,
  forgeFell: (sim) => {
    const a = sim.rs.actors.find((o) => o.ref === FORGE && o.act === 'dead');
    if (!a) return;
    a.t = FOR_GOOD;
    sim.state.flags[`forge.${sim.state.room}`] = `${Math.round(a.x)}|${Math.round(a.y)}|${a.dir === 'right' ? 'right' : 'left'}`;
  },
};
const enterWas = greatHands.enter;
greatHands.enter = (sim) => {
  enterWas?.(sim);
  const at = /^(\d+)\|(\d+)\|(left|right)$/.exec(String(sim.state.flags[`forge.${sim.state.room}`] ?? ''));
  const a = at && sim.placeSpawn({ id: `${sim.state.room}:cold`, kind: FORGE, x: +at[1], y: +at[2] }, +at[1], +at[2]);
  if (a) (a.act = 'dead'), (a.hp = 0), (a.t = FOR_GOOD), (a.dir = at[3] as 'left' | 'right'), (a.ai.told = 1);
};

// ---------------------------------------------------------------------------------------------
// The burning hill

const COOL = /^(?:cast (?:frost|ice|cold) (?:at|on|over|to|upon) |(?:freeze|frost|chill|cool) (?:down |off )?)(?:my |your |the )?(?:own )?(?:boots?|feet|foot|shoes?|soles?|soles of my boots|self|myself|me)$/;
const UP = /^(?:climb|scale|walk up|go up|run up|get up|clamber up)\b/;

function hill(sim: Sim, l: string, line: string, afoot: boolean): boolean {
  const at = parseWild(sim.state.room);
  const g = at && greatAt(sim.content, ...at);
  if (g?.id !== 'kettle') return false;
  const w = def(sim).hill;
  const f = sim.state.flags;
  const till = (k: string): boolean => Number(f[k] ?? 0) > sim.state.tick;
  if (COOL.test(l) && sim.p.spells.includes('frost')) {
    if (pay(sim, 'frost')) (f['boots.cold'] = sim.state.tick + 600), sim.say(w.cooled);
    return true;
  }
  if (!UP.test(l) || /\b(?:in|into|pool|water|bath|out)\b/.test(l) || !(till('boots.cold') || till('ward'))) return false;
  const [x, y] = greatSpot(g);
  if (!sim.within(x, y + 10, 60)) {
    if (afoot) sim.approach({ x: x < 160 ? x + 14 : x - 14, y: y + 12, d: 46 }, line);
    else sim.say('You are not close enough.');
    return true;
  }
  const key = `rim.${sim.state.room}`;
  const first = !f[key];
  f[key] = true;
  delete f['boots.cold'];
  sim.passTime(80);
  sim.say([first ? w.rim : w.again, first ? greatHands.spy!(sim, g.X, g.Y) : ''].filter(Boolean).join(' '));
  if (first) {
    f[`spy.${sim.state.room}`] = 14;
    sim.give(w.up[0], w.up[1]);
    sim.sound('take');
    sim.award(key, 5);
  }
  return true;
}

// ---------------------------------------------------------------------------------------------
// Lying down by what is warm

const LIE = /^(?:sleep|rest|nap|lie|lie down|go to sleep|turn in|take a nap|have a (?:rest|sleep|nap))(?: (?:here|out here|by|beside|near|next to|at|for the night|until (?:morning|dawn)|till (?:morning|dawn))\b.*)?$/;

/** A fire burning across the way is walked to, and a hot pool is as good as one. */
function lie(sim: Sim, l: string, line: string, afoot: boolean): boolean {
  const at = parseWild(sim.state.room);
  if (!at || !LIE.test(l) || sim.rs.actors.some((a) => hostile(sim, a)) || (fireNear(sim) && !hotHere(sim))) return false;
  const w = def(sim).rest;
  const g = greatAt(sim.content, ...at);
  if (g?.def.use.mends && g.def.use.warms) {
    const [x, y] = greatSpot(g);
    if (!sim.within(x, y + 10, 70) && afoot) return sim.approach({ x: x < 160 ? x + 14 : x - 14, y: y + 12, d: 56 }, line), true;
    const night = sim.daylight() < 0.35;
    sim.state.flags['hero.pose'] = 'sit';
    run(sim, [{ run: 'pass', arg: night ? 'dawn' : 400 }, ...(night ? [{ run: 'rest' }] : [])]);
    warm(sim, 100);
    sim.say(night ? w.night : w.day);
    return true;
  }
  const fire = sim.scene().flames.find((f) => !f.flat);
  if (fireNear(sim) || !fire || !afoot || !fireNear(sim, 400)) return false;
  sim.approach({ x: fire.x + (sim.p.x < fire.x ? -18 : 18), y: fire.y + 4, d: 34 }, line);
  return true;
}

// ---------------------------------------------------------------------------------------------
// A noise somewhere else

const THROW = /^(?:throw|toss|chuck|hurl|fling|lob|pitch|roll|bounce|skim) (?:the |a |an |my |one |some )*(.+?)(?: (?:at|to|toward|towards|into|across|along|down|against|over|past|away|off|behind|as far|on|for)\b.*)?$/;
/** There is always one of these underfoot, down there. */
const LOOSE = /^(?:(?:small|loose|big|little) )?(?:stones?|rocks?|pebbles?|bones?|gravel|something)$/;

/** What hunts by its ears goes after what it hears: a stone thrown to the other end of a place has it off the player for a while. It works twice. */
function clatter(sim: Sim, l: string): boolean {
  const m = THROW.exec(l);
  const ears = m ? sim.rs.actors.filter((a) => hostile(sim, a) && sim.content.enemies[a.ref]?.ear) : [];
  if (!m || !ears.length) return false;
  const w = def(sim).noise;
  const p = sim.p;
  const loose = LOOSE.test(m[1]);
  const named = sim.parser.nounsIn(m[1]);
  const item = loose ? undefined : Object.keys(p.inv).find((id) => p.inv[id] > (sim.onPerson(id) ? 1 : 0) && !sim.content.items[id].keep && sim.content.items[id].nouns.some((n) => named.includes(n)) && /^(?:misc|treasure)$/.test(sim.content.items[id].kind) && !['pelt', 'feather', 'cloth', 'eiderdown'].includes(id));
  if (!loose && !item) return false;
  // Away from the player, and from them: the end of the place that is further off.
  const x = p.x < 160 ? 268 : 52;
  const y = Math.max(sim.scene().walkTop + 12, 132);
  if (item) sim.lose(item), sim.putDown(item, 1, x, y);
  const key = `${sim.state.room}.clatter`;
  const n = Number(sim.state.flags[key] ?? 0);
  sim.sound('block');
  if (n >= 2) return sim.note(w.known), true;
  sim.state.flags[key] = n + 1;
  for (const a of ears) {
    const long = sim.content.enemies[a.ref].alone ? 90 : 320;
    a.ai.atk = a.ai.wind = a.ai.draw = 0;
    Object.assign(a.ai, { averted: long, seen: 0, chase: 0, hx: x + ((a.x * 7) % 25) - 12, hy: y + ((a.y * 5) % 17) - 6 });
  }
  sim.note(n ? w.again : w.goes);
  return true;
}

// ---------------------------------------------------------------------------------------------
// Iron out of the sky, and a fire nobody lit

const STAR = /\b(?:star[- ]?iron|sky[- ]?iron|star[- ]?metal|meteorite|lump)\b/;
const WORKS = /^(?:put|place|lay|set|use|hammer|hit|strike|beat|forge|work|temper|melt|heat|throw|drop|give|feed|stick|hold|make|weld|fold|add|smelt|attack|burn|mix|combine|fuse|quench)\b/;
/** How many steps truer it makes a blade: what Odd would want a week for. */
const STEPS = 3;

const BLADE = /^(?:put|place|lay|set|hold|stick|heat|hammer|beat|work|forge|sharpen|hone)\b.*\b(?:blade|sword|axe|weapon|knife|spear|hatchet|steel)\b/;

function starwork(sim: Sim, l: string, line: string, afoot: boolean): boolean {
  // (A blade put on that anvil is there to be worked, whatever it is called.)
  if (!STAR.test(l) && BLADE.test(l) && hotHere(sim) === 'under' && sim.things().some((t) => t.id === 'anvil')) return command(sim, 'use the anvil', afoot), true;
  if (!STAR.test(l) || !WORKS.test(l) || !((sim.p.inv.stariron ?? 0) > 0) || hotHere(sim) !== 'under') return false;
  const w = def(sim).star;
  const anvil = sim.things().find((t) => t.id === 'anvil');
  if (!anvil) return sim.say(w.anvil), true;
  if (sim.rs.actors.some((a) => hostile(sim, a))) return false;
  if (!sim.within(anvil.x, anvil.y, 70)) return afoot ? sim.approach({ x: anvil.x + (sim.p.x < anvil.x ? -22 : 22), y: anvil.y + 4, d: 40 }, line) : sim.say('You are not close enough.'), true;
  const key = `${sim.state.room}.starred`;
  const item = sim.p.weapon && sim.content.items[sim.p.weapon];
  if (!item || item.kind !== 'weapon') return sim.say(w.bare), true;
  if (sim.state.flags[key]) return sim.say(w.had), true;
  const temper = (sim.p.temper ??= { weapon: 0, armor: 0 });
  sim.lose('stariron');
  temper.weapon += STEPS;
  sim.state.flags[key] = true;
  sim.passTime(200);
  sim.sound('quest');
  sim.say(w.done.replace('%s', item.name));
  sim.note(`${item.name[0].toUpperCase()}${item.name.slice(1)} +${temper.weapon}`);
  sim.award(`starred.${sim.state.room}`, 6);
  return true;
}

// ---------------------------------------------------------------------------------------------
// By another name

function called(sim: Sim, l: string, afoot: boolean): boolean {
  for (const c of def(sim).called) {
    if (c.thing && !sim.things().some((t) => t.id === c.thing)) continue;
    if (c.has && !((sim.p.inv[c.has] ?? 0) > 0)) continue;
    if (c.unless && sim.things().some((t) => t.nouns.includes(c.unless!))) continue;
    const on = new RegExp(c.on);
    if (!on.test(l)) continue;
    const as = c.whole ? c.as : l.replace(on, c.as);
    if (as === l) continue;
    command(sim, as, afoot);
    return true;
  }
  return false;
}

const packWas = greatHands.pack;
greatHands.pack = (sim, line, afoot) => {
  const l = plain(line);
  return furnace(sim, l) || clatter(sim, l) || starwork(sim, l, line, afoot) || hill(sim, l, line, afoot) || lie(sim, l, line, afoot) || !!packWas?.(sim, line, afoot) || called(sim, l, afoot);
};
