// Reads the generated country through, as one playthrough that misses nothing would have it told,
// to find out whether any glimpse (see src/engine/glimpse.ts) is told of in two places.

import { cryptId, parseWild, roomOf, sights, wildId } from '../src/engine/frontier';
import { tellings, toldAt } from '../src/engine/glimpse';
import type { Content, RoomDef, Value } from '../src/engine/types';
import { planUnder, vaultRoom } from '../src/engine/vaults';

/** Every text a room can tell: its own description, its things', and what its rules say. */
export function textsOf(room: RoomDef): string[] {
  const out: string[] = [];
  const walk = (x: unknown, key = ''): void => {
    if (typeof x === 'string') {
      if (['look', 'say', 'note', 'seen', 'why', 'took', 'locked'].includes(key)) out.push(x);
    } else if (Array.isArray(x)) for (const y of x) walk(y, key);
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (k !== 'scene') walk(v, k);
  };
  walk(room);
  return [...new Set(out)];
}

const PEOPLE = /\b(somebody|someone|whoever|child|children|letter|mother|name|nobody came|forty|years?|meant to|buried|cradle|shoes?|doll)\b/i;

export function glimpses(c: Content, rings: number): { places: number; told: number; twice: [string, string[]][]; common: [string, number][] } {
  const flags: Record<string, Value> = {};
  const where = new Map<string, Set<string>>();
  const plain = new Map<string, Set<string>>();
  const written = new Set(sights(c).keys());
  let places = 0;
  const read = (room: RoomDef | undefined, place: string): void => {
    if (!room) return;
    for (const text of textsOf(room)) {
      const as = toldAt(text, room.id, flags);
      const ways = tellings(text);
      // The last way of telling it is the plain one; anything else is a glimpse of something.
      // One told the same way by several (only the number different) is not a glimpse either.
      const bare = (t: string): string => t.replace(/\d+/g, '#').replace(/\b(north|south|east|west)\b/g, '~');
      if (ways.length > 1 && as !== ways[ways.length - 1] && ways.filter((w) => bare(w) === bare(as)).length < 2) {
        const key = bare(as);
        (where.get(key) ?? where.set(key, new Set()).get(key)!).add(place);
      } else if (!written.has(place)) {
        for (const s of as.split(/(?<=[.!?]"?)\s+/)) {
          if (!PEOPLE.test(s) || s.length < 40) continue;
          const key = s.replace(/\d+/g, '#').replace(/\b(north|south|east|west)\b/g, '~');
          (plain.get(key) ?? plain.set(key, new Set()).get(key)!).add(place);
        }
      }
    }
  };
  // Outward from the valley, ring by ring, as somebody exploring would come on it.
  const cells: [number, number][] = [];
  for (let X = -rings; X <= rings; X++) for (let Y = -rings; Y <= rings; Y++) cells.push([X, Y]);
  cells.sort((a, b) => Math.max(...a.map(Math.abs)) - Math.max(...b.map(Math.abs)));
  for (const [X, Y] of cells) {
    const id = wildId(X, Y);
    if (!parseWild(id)) continue;
    const room = roomOf(c, id);
    if (!room) continue;
    places++;
    read(room, id);
    read(roomOf(c, cryptId(X, Y)), id);
    const plan = planUnder(c, X, Y);
    for (let k = 0; plan && k < plan.rooms.length; k++) read(vaultRoom(c, X, Y, k), `${id} below`);
  }
  return {
    places, told: where.size,
    twice: [...where].filter(([, at]) => at.size > 1).map(([t, at]) => [t, [...at]]),
    common: [...plain].map(([t, at]): [string, number] => [t, at.size]).filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1]),
  };
}
