// Walking somewhere already walked to, by the way already known. The country between is not
// crossed again a screen at a time: the hours go by in a sentence, as the long walk home at the end
// of a story does, and the player is there. Only to a place with a name of its own, only once it
// has been stood in, only with nothing about that means harm, and never through a wall of rock by a
// way that has not stayed open.

import { threat } from './combat';
import { cellOf, crossingAt, homes, parseWild, placeAt, roomOf, sights, wildId } from './frontier';
import { greatHands } from './greats';
import { owned } from './home';
import { road, roadAhead, walked } from './pack';
import { PH } from './scene';
import type { Sim } from './sim';
import { byRoad, marked, settled } from './settle';
import { journeyPace } from './weather';

/** Ticks of the clock for each screen of country between here and there: about what walking it takes. */
export const JOURNEY_PACE = 200;

/** A place with a name of its own, that a journey can be made to: made by hand, a sight, a way through the first wall, or where one of the folk lives. */
export function named(sim: Sim, id: string): boolean {
  const c = sim.content;
  const f = c.frontier;
  if (!f || !roomOf(c, id) || roomOf(c, id)!.scene.kind !== 'outdoor') return false;
  if (f.grid[id]) return f.gates[id] !== '';
  const at = parseWild(id);
  return sights(c).has(id) || (!!at && !!crossingAt(c, at[0], at[1])) || Object.values(homes(c)).some((h) => wildId(h[0], h[1]) === id) || owned(sim.state.flags, id) || !!sim.state.flags[`post.${id}`] || !!sim.state.flags[`raised.${id}`] || settled(sim, id) || marked(sim, id);
}

/** Has the player stood in this place? */
const been = (sim: Sim, id: string): boolean => sim.state.rooms[id] !== undefined || !!sim.state.flags[`seen.${id}`];

/** Which band of country, between the walls of the marches, a cell lies in: 0 inside the first wall. */
function band(sim: Sim, x: number, y: number): number {
  const rings = sim.content.frontier?.marches?.rings ?? [];
  const ring = Math.max(Math.abs(x), Math.abs(y));
  const k = rings.findIndex((r) => ring <= r);
  return k < 0 ? rings.length : k;
}

/** Has any way through this wall been opened, and stayed open? */
function wallOpen(sim: Sim, wall: number): boolean {
  const ring = sim.content.frontier?.marches?.rings[wall];
  return Object.keys(sim.state.flags).some((k) => {
    if (!k.startsWith('pass.wild_') || !sim.state.flags[k]) return false;
    const [x, y] = k.slice(10).split('_').map(Number);
    return Math.max(Math.abs(x), Math.abs(y)) === ring;
  });
}

/** Why the player cannot walk to this place by the way they know, in words; or null if they can. */
export function journeyBar(sim: Sim, id: string): string | null {
  const c = sim.content;
  const from = cellOf(c, sim.state.room);
  const to = cellOf(c, id);
  if (!from || !to || !been(sim, id)) return sim.text('journeyUnknown');
  if (!named(sim, id)) return sim.text('journeyUnnamed');
  if (from[0] === to[0] && from[1] === to[1]) return sim.text('journeyHere');
  // Beyond the gate there is only the road, and it is walked.
  const hand = placeAt(c, from[0], from[1]);
  if (c.frontier?.gates[hand] === '') return sim.text('journeyRoad');
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.text('journeyFight');
  const tied = greatHands.tied?.(sim);
  if (tied) return tied;
  const [a, b] = [band(sim, from[0], from[1]), band(sim, to[0], to[1])];
  for (let w = Math.min(a, b); w < Math.max(a, b); w++) if (!wallOpen(sim, w)) return sim.text('journeyWall');
  return null;
}

/** Ticks the walk takes: a screen at a time as the crow walks, or along the trodden roads, where it goes twice as fast. */
function walkTakes(sim: Sim, from: [number, number], to: [number, number]): number {
  const road = byRoad(sim, from, to);
  const over = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]);
  // Inside the valley the roads are what they always were.
  const roads = Object.keys(sim.state.flags).some((k) => k.startsWith('road.wild_'));
  return Math.round((roads && road !== null ? Math.min(over, road / 2) : over) * JOURNEY_PACE * journeyPace(sim) * (Number(sim.state.flags['reins.until'] ?? 0) > sim.state.tick ? 0.5 : 1));
}

const HOURS = ['', 'an hour', 'two hours', 'three hours', 'four hours', 'five hours', 'six hours', 'seven hours', 'eight hours', 'nine hours', 'ten hours'];

/** How long the walk would take, in words. */
export function journeyTime(sim: Sim, id: string): string {
  const from = cellOf(sim.content, sim.state.room);
  const to = cellOf(sim.content, id);
  if (!from || !to) return '';
  const hours = Math.max(1, Math.round(road(sim, walkTakes(sim, from, to)).ticks / 400));
  return HOURS[hours] ?? (hours < 16 ? 'most of a day' : 'a day and more');
}

/** What the walk would ask of what is in the pack, in words, or nothing. */
export function journeyNeeds(sim: Sim, id: string): string {
  const [from, to] = [cellOf(sim.content, sim.state.room), cellOf(sim.content, id)];
  return from && to ? roadAhead(sim, road(sim, walkTakes(sim, from, to))) : '';
}

/** Walk there, if it can be done: the time goes by, and the player arrives at the foot of the picture. */
export function journey(sim: Sim, id: string): boolean {
  const why = journeyBar(sim, id);
  if (why) {
    sim.say(why);
    return false;
  }
  const c = sim.content;
  const [from, to] = [cellOf(c, sim.state.room)!, cellOf(c, id)!];
  const took = journeyTime(sim, id);
  // Through a storm it takes half as long again.
  const r = road(sim, walkTakes(sim, from, to));
  sim.passTime(r.ticks);
  sim.say([sim.text('journeyed', roomOf(c, id)!.name).replace('%h', took), walked(sim, r)].filter(Boolean).join(' '));
  sim.enterRoom(id, 160, PH - 8, 'up');
  return true;
}
