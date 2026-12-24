// A stand-in for a person in a fight. It sees what a person sees, and is as slow as one.

import type { Sim } from '../src/engine/sim';
import type { ActorState, Intent } from '../src/engine/types';

export interface Skill { react: number; guards: boolean; drinks: boolean }
export const NOVICE: Skill = { react: 8, guards: false, drinks: true };
export const DECENT: Skill = { react: 6, guards: true, drinks: true };
/** Somebody on a phone who taps Hit and hopes: slow, never guards, and does not think to drink. */
export const TAPPER: Skill = { react: 16, guards: false, drinks: false };

const alive = (a: ActorState): boolean => a.kind === 'enemy' && a.act !== 'dead';

/** Fight everything in the room. Returns health left (0 if dead) and how long it took. */
export function brawl(sim: Sim, who: Skill, maxTicks = 4000): { hp: number; ticks: number; parries: number } {
  const p = sim.p;
  let wait = 0;
  let guardFor = 0;
  let sawWind = -1;
  let parries = 0;
  const start = sim.state.tick;
  // HALT=n: walks n ticks at a time, then stands n ticks looking, as somebody does who walks by
  // tapping, or plays with a slow hand.
  const halt = Number(process.env.HALT ?? 0);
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
    const it: Intent[] = [];
    if (who.drinks && p.hp < p.maxHp * 0.35 && p.inv.potion && wait <= 0) {
      it.push({ t: 'say', line: 'drink potion' });
      wait = 14;
    }
    // Guarding: notice a wind-up, and get the shield up a reaction time later.
    const threat = foes.find((f) => f.ai.wind > 0 && Math.hypot(f.x - p.x, (f.y - p.y) * 2) < 60);
    if (who.guards && threat && sawWind < 0 && guardFor <= 0) sawWind = who.react;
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
    if (Math.abs(dx) < 24 && Math.abs(dy) <= 6) {
      if (!facing) it.push({ t: 'move', dx: Math.sign(dx) || 1, dy: 0 });
      else if (p.act !== 'swing') {
        it.push({ t: 'move', dx: 0, dy: 0 }, { t: 'attack' });
        wait = 8 + who.react;
      }
    } else if (halt && t % (halt * 2) >= halt) it.push({ t: 'move', dx: 0, dy: 0 });
    else it.push({ t: 'move', dx: Math.abs(dx) >= 20 ? Math.sign(dx) : 0, dy: Math.abs(dy) > 3 ? Math.sign(dy) : 0 });
    send(it);
  }
  return { hp: p.dead ? 0 : Math.round(p.hp), ticks: sim.state.tick - start, parries };
}
