// What some of the things that the carriers sell are for (traders.ts): a glass that brings the country
// near, and a pot of fire to throw.

import './traders';
import { coming, hitEnemy, hostile } from './combat';
import { parseWild, wildId } from './frontier';
import { greatHands } from './greats';
import type { Behaviour, Sim } from './sim';
import type { Shot } from './types';
import { skylineLost } from './weather';

const words = (sim: Sim): Record<string, string> => sim.content.frontier!.traders!.words;

// ---------------------------------------------------------------------------------------------
// The far-glass

/** How far the country is made out through it, each way. */
const SEEN = 7;
/** Is there anything to be seen through it from here, that has not been? */
const fresh = (sim: Sim): boolean => !!parseWild(sim.state.room) && !!sim.p.inv.farglass && !sim.state.flags[`spy.${sim.state.room}`] && sim.daylight() >= 0.35 && !skylineLost(sim);
const enterWas = greatHands.enter;
greatHands.enter = (sim) => {
  enterWas?.(sim);
  sim.state.flags['glass.fresh'] = fresh(sim);
};

const farglass: Behaviour = (sim) => {
  const at = parseWild(sim.state.room);
  const w = words(sim);
  const f = sim.state.flags;
  if (sim.room.scene.kind !== 'outdoor') return sim.say(w.glassIn);
  if (!at) return sim.say(w.glassNear);
  if (skylineLost(sim)) return sim.say(w.glassFog);
  if (sim.daylight() < 0.35) return sim.say(w.glassDark);
  if (f[`spy.${wildId(...at)}`]) return sim.say(w.glassAgain);
  sim.passTime(30);
  f[`spy.${wildId(...at)}`] = SEEN;
  f['glass.fresh'] = false;
  sim.say([w.glass, greatHands.spy!(sim, ...at), sim.content.land!.words.say.marked].filter(Boolean).join(' '));
};

// ---------------------------------------------------------------------------------------------
// The fire pot

/** The pot in the air, where it had got to. */
const thrown = new WeakMap<Sim, { shot: Shot; x: number; y: number }>();
/** What it does to whatever it hits. */
const might = (sim: Sim): number => 26 + sim.p.level * 1.1;
/** How many licks of fire come out of it: they are to be seen, more than felt. */
const LICKS = 10;
/** How far from where it comes down things are still on fire, and how much of it they get. */
const [ROUND, SHARE] = [46, 0.6];

const firepot: Behaviour = (sim) => {
  const p = sim.p;
  const w = words(sim);
  if (!(p.inv.firepot > 0)) return;
  if (p.cd.pot > 0) return sim.note(w.potSoon);
  const far = (a: { x: number; y: number }): number => Math.hypot(a.x - p.x, (a.y - p.y) * 2);
  const at = sim.rs.actors.filter((a) => hostile(sim, a) && !coming(a)).sort((a, b) => far(a) - far(b))[0];
  if (!at) return sim.say(w.potWhere);
  const v = 5 / (far(at) || 1);
  const [dx, dy] = [(at.x - p.x) * v, (at.y - p.y) * v];
  p.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy > 0 ? 'down' : 'up';
  const shot: Shot = { x: p.x + dx * 2, y: p.y + dy, dx, dy, from: 'player', kind: 'flame', dmg: might(sim), life: 70, aim: at.id, tip: 'firepot' };
  sim.rs.shots.push(shot);
  thrown.set(sim, { shot, x: shot.x, y: shot.y });
  sim.lose('firepot');
  p.cd.pot = 30;
  sim.sound('swing');
  if (!p.inv.firepot) sim.note(w.potLast);
};

/** It has come down: there is fire going out from there every way. */
function burst(sim: Sim, x: number, y: number, aim?: string): void {
  sim.sound('break');
  sim.sound('kindle');
  sim.impact('kill');
  for (const a of sim.rs.actors) {
    if (a.act === 'dead' || !hostile(sim, a) || coming(a) || a.id === aim || Math.hypot(a.x - x, (a.y - y) * 2) > ROUND) continue;
    const def = sim.content.enemies[a.ref];
    hitEnemy(sim, a, might(sim) * SHARE, 'sorcery', Math.sign(a.x - x) * 6, 0);
    if (def.spec.body && def.spec.body !== 'human' && !def.fearless) (a.ai.scared = 50), (a.ai.atk = 0);
  }
  for (let k = 0; k < LICKS; k++) {
    const a = (k / LICKS) * Math.PI * 2 + 0.3;
    sim.rs.shots.push({ x: x + Math.cos(a) * 15, y: y + Math.sin(a) * 7.5, dx: Math.cos(a) * 3.2, dy: Math.sin(a) * 1.6, from: 'player', kind: 'flame', dmg: 2, life: 9 });
  }
}

const tickWas = greatHands.tick;
greatHands.tick = (sim) => {
  tickWas?.(sim);
  const it = thrown.get(sim);
  if (!it) return;
  if (sim.rs.shots.includes(it.shot) && it.shot.drop === undefined) return void ([it.x, it.y] = [it.shot.x, it.shot.y]);
  thrown.delete(sim);
  sim.rs.shots = sim.rs.shots.filter((s) => s !== it.shot);
  // (On whatever it was thrown at, if that is where it got to.)
  const at = sim.rs.actors.find((a) => a.id === it.shot.aim && Math.hypot(a.x - it.x, (a.y - it.y) * 2) < 34);
  burst(sim, at?.x ?? it.x, at?.y ?? it.y, at?.id);
};

const lineWas = greatHands.line;
greatHands.line = (sim, line, on) => {
  if (/^(?:throw|hurl|lob|toss|chuck|light|use|fling)\b.*\b(?:fire ?-?pots?|clay pots?|pots?)\b/i.test(line.trim()) && sim.p.inv.firepot > 0) return firepot(sim, undefined), true;
  if (/^(?:look|peer|gaze|spy|use)\b.*\b(?:far ?-?glass|spy ?-?glass|telescope)\b/i.test(line.trim()) && sim.p.inv.farglass > 0 && !/^look (?:at )?(?:the |my )?\S+$/i.test(line.trim())) return farglass(sim, undefined), true;
  return !!lineWas?.(sim, line, on);
};

greatHands.thrown = ({ p }) => (p.inv.firepot > 0 ? [{ label: p.inv.firepot > 1 ? `Throw a fire pot (${p.inv.firepot})` : 'Throw a fire pot', line: 'throw a fire pot' }] : []);
greatHands.runs = { ...greatHands.runs, farglass, firepot };

