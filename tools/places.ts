// The places the speed of the game is measured in, by tools/perf.ts and tests/work.test.ts: made without a browser.

import { roomOf, wildId } from '../src/engine/frontier';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

export const at = (day: number, hour: number): number => Math.round((day + hour / 24 - 0.12) * DAY_LENGTH);

/** A game some way on, set down somewhere. */
export function game(room: string, x: number, y: number, tick: number, flags: GameState['flags'] = {}): Sim {
  const sim = new Sim(content, { behaviours });
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'hint.night': true }, flags);
  sim.state.tick = tick;
  sim.state.score = 100;
  Object.assign(sim.p, { hp: 1e6, maxHp: 1e6 });
  sim.enterRoom(room, x, y);
  for (let i = 0; i < 3; i++) sim.step();
  sim.drain();
  return sim;
}

const crowd = (sim: Sim, kinds: string[]): Sim => {
  kinds.forEach((k, i) => sim.spawn(k, 40 + ((i * 53) % 240), 112 + ((i * 17) % 48)));
  return sim;
};

const camped = (sim: Sim): Sim => {
  Object.assign(sim.state.flags, { 'camp.room': sim.state.room, 'camp.x': sim.p.x + 26, 'camp.y': sim.p.y, 'camp.out': sim.state.tick + 9600 });
  return sim;
};

const THAWED = { 'winter.broken': true, 'winter.tick': 1, 'thaw.home': true, 'hall.thaw': true };

/** The first cell out from home that has what is wanted. */
const find = (want: (x: number, y: number) => boolean): [number, number] => {
  for (let r = 2; r < 12; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && want(x, y)) return [x, y];
  throw new Error('nowhere like that');
};

export function scenes(): Record<string, Sim> {
  const vault = find((x, y) => !!roomOf(content, `vault_${x}_${y}_1`));
  return {
    village: game('village', 160, 140, at(1, 11)),
    storm: camped(crowd(game('wild_3_2', 160, 140, at(3, 23), { 'sky.is': 'blizzard' }), ['deer', 'deer', 'deer', 'deer', 'raven', 'raven', 'wolf', 'wolf', 'bandit', 'archer'])),
    fog: crowd(game('wild_3_3', 160, 140, at(3, 11), { 'sky.is': 'fog' }), ['deer', 'deer', 'deer', 'deer', 'raven', 'raven', 'wolf']),
    thawed: crowd(game('village', 160, 140, at(9, 15), THAWED), ['deer', 'deer', 'raven', 'raven']),
    vault: crowd(game(`vault_${vault[0]}_${vault[1]}_1`, 160, 140, at(3, 11), { light: at(30, 0) }), ['wight', 'wight']),
  };
}

/** Set down a few paces from the edge of the picture (or `from` further off), with country beyond it nobody has walked. */
export const brink = (x: number, y: number, tick: number, sky: string, from = 296): Sim => {
  const sim = game(wildId(x, y), from, 150, tick, { 'sky.is': sky });
  sim.rs.actors = [];
  return sim;
};
