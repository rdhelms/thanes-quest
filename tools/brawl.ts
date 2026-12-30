// A stand-in for a person in a fight. It sees what a person sees, and is as slow as one.

import { beaten, fightOffers, moveOf } from '../src/engine/foes';
import type { Sim } from '../src/engine/sim';
import type { ActorState, Intent } from '../src/engine/types';

export interface Skill { react: number; guards: boolean; drinks: boolean; reads?: boolean; lag?: number; slips?: number; says?: boolean; moves?: boolean }
export const NOVICE: Skill = { react: 8, guards: false, drinks: true };
export const DECENT: Skill = { react: 6, guards: true, drinks: true };
/** Somebody on a phone who taps Hit and hopes: slow, never guards, and does not think to drink. */
export const TAPPER: Skill = { react: 16, guards: false, drinks: false };

/** Somebody whose fights wait for them, and who has learned what each sign means: answers every one, and strikes what is left open. */
export const READER: Skill = { react: 2, guards: false, drinks: true, reads: true };

/** The same, sure of themselves: one sign in four is read wrong, or not read at all. */
export const SURE: Skill = { ...READER, slips: 0.25 };

/**
 * Somebody whose fights do not wait: they know the signs as well as SURE does, but it takes them half a
 * second to see one, make up their mind, and find the button; and one in seven they get wrong.
 */
export const LIVELY: Skill = { react: 3, guards: false, drinks: true, reads: true, lag: 10, slips: 0.15 };

/** The same, who uses whatever moves they have learned (engine/farmoves.ts) whenever there is breath and nobody is about to strike. */
export const LEARNED: Skill = { ...LIVELY, moves: true };

/** `says`: and says ISKA, if they know it, as often as it can be said, once anything means them harm. */

/** Still to be fought: not dead, nor running, nor on its knees. */
const alive = (a: ActorState): boolean => a.kind === 'enemy' && a.act !== 'dead' && !beaten(a);

/** Fight everything in the room. Returns health left (0 if dead) and how long it took. */
export function brawl(sim: Sim, who: Skill, maxTicks = 4000): { hp: number; ticks: number; parries: number } {
  const p = sim.p;
  let wait = 0;
  let guardFor = 0;
  let sawWind = -1;
  let parries = 0;
  let met = -1;
  // Where it last stood, and which way it is going round something in its way, for how long.
  let [lx, ly, round, way] = [-1, -1, 0, 1];
  const start = sim.state.tick;
  // HALT=n: walks n ticks at a time, then stands n ticks looking, as somebody does who walks by
  // tapping, or plays with a slow hand.
  const halt = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.HALT ?? 0);
  const send = (it: Intent[]): void => {
    sim.step(it);
    for (const e of sim.drain())
      if (e.t === 'note' && e.text === 'Parried!') {
        parries++;
        // The opening is the point of a parry: drop the guard and strike.
        guardFor = Math.min(guardFor, 2);
        wait = 0;
      }
  };
  for (let t = 0; t < maxTicks && !p.dead; t++) {
    const foes = sim.rs.actors.filter((a) => alive(a) && sim.content.enemies[a.ref]?.ai !== 'prey');
    if (!foes.length) break;
    const e = foes.reduce((a, b) => (Math.hypot(a.x - p.x, (a.y - p.y) * 2) < Math.hypot(b.x - p.x, (b.y - p.y) * 2) ? a : b));
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    // (Something really big is struck from the edge of it, and not from the middle.)
    const girth = (a: typeof e): number => sim.content.enemies[a.ref]?.girth ?? 0;
    const near = 24 + girth(e);
    const it: Intent[] = [];
    if (who.drinks && p.hp < p.maxHp * 0.35 && p.inv.potion && wait <= 0) {
      it.push({ t: 'say', line: 'drink potion' });
      wait = 14;
    }
    if (who.says && p.words.includes('word:iska') && !(p.cd['word:iska'] > 0) && foes.some((f) => f.ai.seen > 0)) {
      send([...it, { t: 'move', dx: 0, dy: 0 }, { t: 'say', line: 'iska' }]);
      continue;
    }
    // Guarding: notice a wind-up, and get the shield up a reaction time later.
    const threat = foes.find((f) => f.ai.wind > 0 && Math.hypot(f.x - p.x, (f.y - p.y) * 2) < 60 + girth(f));
    if (who.guards && threat && sawWind < 0 && guardFor <= 0) sawWind = who.react;
    if (who.reads && guardFor <= 0) {
      const at = foes.filter((f) => (f.ai.atk > 0 || f.ai.draw > 0) && f.ai.wind > 0 && sim.state.tick - f.ai.sign >= (who.lag ?? 0) && Math.hypot(f.x - p.x, (f.y - p.y) * 2) < 150).sort((a, b) => (b.ai.atk ?? 0) - (a.ai.atk ?? 0))[0];
      const right = at && moveOf(sim, at, sim.content.enemies[at.ref])?.answer;
      // (By the tick it began at, so that a run is the same every time.)
      const slip = at && who.slips ? ((at.ai.t0 * 7919) % 97) / 97 < who.slips : false;
      const answer = slip ? (right === 'guard' ? 'aside' : 'guard') : right;
      if (at && answer && at.ai.t0 !== met) {
        met = at.ai.t0;
        if (answer === 'aside') it.push({ t: 'say', line: 'step aside' });
        else if (answer === 'guard') it.push({ t: 'move', dx: Math.sign(at.x - p.x) || 1, dy: 0 }, { t: 'block', on: true });
        guardFor = answer === 'guard' ? 18 : answer === 'stand' ? 18 : 12;
        send(it);
        continue;
      }
    }
    if (sawWind > 0 && --sawWind === 0) {
      const tdx = threat ? threat.x - p.x : dx;
      it.push({ t: 'move', dx: Math.sign(tdx) || 1, dy: 0 }, { t: 'block', on: true });
      guardFor = 12;
      sawWind = -1;
      send(it);
      continue;
    }
    if (guardFor > 0) {
      if (--guardFor === 0) it.push({ t: 'block', on: false });
      send(it);
      continue;
    }
    if (who.moves && wait <= 0 && p.act !== 'swing') {
      const lines = sim.content.fight!.moves!.list.filter((m) => p.sp >= m.cost + 6 && Math.hypot(dx, dy * 2) < m.near && Math.abs(dy) < 20 && !(m.id === 'roar' && foes.some((f) => f.ai.roared)) && !(m.id === 'kick' && (e.ai.dust || e.ai.open > 0)));
      const offer = lines.length && fightOffers(sim).find((o) => lines.some((m) => m.line === o.line));
      if (offer) {
        send([...it, { t: 'move', dx: 0, dy: 0 }, { t: 'say', line: offer.line }]);
        wait = 14 + who.react;
        continue;
      }
    }
    if (wait > 0) {
      wait--;
      send(it);
      continue;
    }
    const facing = (dx > 0 && p.dir === 'right') || (dx < 0 && p.dir === 'left');
    // With a bow in hand: stand and loose at whatever is nearest, which the arrow is aimed at.
    if (p.weapon && sim.content.items[p.weapon]?.kind === 'bow') {
      if (!(p.cd.bow > 0)) {
        it.push({ t: 'move', dx: 0, dy: 0 }, { t: 'attack' });
        wait = who.react;
      }
      send(it);
      continue;
    }
    if (Math.abs(dx) < near && Math.abs(dy) <= 6) {
      if (!facing) it.push({ t: 'move', dx: Math.sign(dx) || 1, dy: 0 });
      else if (p.act !== 'swing') {
        it.push({ t: 'move', dx: 0, dy: 0 }, { t: 'attack' });
        wait = 8 + who.react;
      }
    } else if (halt && t % (halt * 2) >= halt) it.push({ t: 'move', dx: 0, dy: 0 });
    else if (round > 0 || (p.x === lx && p.y === ly && Math.abs(dy) > 6)) {
      if (!round) [round, way] = [70, Math.sign(dx) || 1];
      else if (p.x === lx && p.y === ly) way = -way;
      round--;
      // Along it, and past the end of it as soon as there is a way.
      const on = !sim.scene().blocked(p.x, p.y + Math.sign(dy) * 4) && !sim.scene().blocked(p.x - way * 5, p.y + Math.sign(dy) * 4);
      it.push({ t: 'move', dx: on ? 0 : way, dy: on ? Math.sign(dy) : 0 });
      if (Math.abs(dy) <= 6) round = 0;
    } else it.push({ t: 'move', dx: Math.abs(dx) >= near - 4 ? Math.sign(dx) : 0, dy: Math.abs(dy) > 3 ? Math.sign(dy) : 0 });
    [lx, ly] = [p.x, p.y];
    send(it);
  }
  return { hp: p.dead ? 0 : Math.round(p.hp), ticks: sim.state.tick - start, parries };
}
