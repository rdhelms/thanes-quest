// Good ideas, taken as they were meant. Somebody with the right thing in hand, and the right notion of
// what to do with it, is not to be told no because the thing goes by another name in the data, or because
// nobody thought of it: the cold in the open furnace, the boots cooled before going up a burning hill, the
// square of snow that is a hatch. (Fetched with what is under the ground, src/game/under.ts.)

import { fireNear, warm } from './cold';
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
  if (!FIRE.test(l)) return /\bforge$/.test(l) ? (command(sim, 'cast frost'), true) : false;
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
  if (!at || !LIE.test(l) || sim.rs.actors.some((a) => hostile(sim, a)) || fireNear(sim)) return false;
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
  if (!fire || !afoot || !fireNear(sim, 400)) return false;
  sim.approach({ x: fire.x + (sim.p.x < fire.x ? -18 : 18), y: fire.y + 4, d: 34 }, line);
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
  return furnace(sim, l) || hill(sim, l, line, afoot) || lie(sim, l, line, afoot) || !!packWas?.(sim, line, afoot) || called(sim, l, afoot);
};
