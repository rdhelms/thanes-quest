// Trails: prints across the snow that lead somewhere. Some creatures' ground out in the wild has a
// trail coming to it over a few screens: whatever keeps it went out and came home that way. Some of
// the finds left by the people who fled the cold have one too: theirs, from wherever it can first
// be made out to where they put the thing down. A trail is laid from its end backwards, out of the
// cells' positions alone, so it is the same trail every time and in every game; and no two trails
// cross the same screen.

import { mix, stream } from './noise';
import { chooseFind, depthOf, edgeOf, homes, keeperAt, kindAt, lair, onDeadRoad, parseWild, sights, wildId } from './frontier';
import type { Content, TrailWords } from './types';

export type Side = 'n' | 's' | 'e' | 'w';
const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const BACK: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
export const WAY: Record<Side, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

/** One trail: the cells it crosses, from where it can first be made out to its end. */
export interface Trail {
  /** Which words it has: 'wolf', 'bear', 'band', or the id of the find it leads to. */
  kind: string;
  /** The beasts' or the reavers' kind, for a creature's trail ('beasts' or 'folk'); 'fled' for people's; 'met' for the fresh prints of somebody to be met at the end. */
  by: 'beasts' | 'folk' | 'fled' | 'met';
  cells: [number, number][];
}

/** Where a trail crosses one screen: which of its screens this is, and the sides it comes in and goes out by. */
export interface Leg {
  trail: Trail;
  /** Counted from where it begins; the last is its end. */
  index: number;
  /** The side it comes in over, or null where it begins. */
  from: Side | null;
  /** The side it goes out over, or null at its end. */
  to: Side | null;
  /** The id of the room it ends in. */
  goal: string;
}

type Network = { at: Map<string, Leg>; ring: number };
const nets = new WeakMap<Content, Network>();

const ringOf = (x: number, y: number): number => Math.max(Math.abs(x), Math.abs(y));
const key = (x: number, y: number): string => `${x},${y}`;

/** Whether a trail may cross a cell on its way somewhere else. */
function open(c: Content, X: number, Y: number): boolean {
  const kind = kindAt(c, X, Y);
  if (!kind || kind === 'valley' || kind === 'pass' || depthOf(c, X, Y) < 1) return false;
  const id = wildId(X, Y);
  if (sights(c).has(id) || onDeadRoad(c, X, Y) || keeperAt(c, X, Y)) return false;
  if (Object.values(homes(c)).some(([x, y]) => x === X && y === Y)) return false;
  if ((c.frontier?.haunts ?? []).some((h) => { const at = lair(c, h.kind); return !!at && at[0] === X && at[1] === Y; })) return false;
  return true;
}

/** What, if anything, a trail would come to in a cell: its words' key, and who made it. */
function endAt(c: Content, X: number, Y: number): { kind: string; by: Trail['by'] } | null {
  const t = c.frontier?.trails;
  if (!t || depthOf(c, X, Y) < 1) return null;
  // Somebody to be met, whose own prints come to where they are: always.
  const met = sights(c).get(wildId(X, Y));
  if (met?.trail && t.kinds[met.trail]) return { kind: met.trail, by: 'met' };
  const roll = stream(mix(X, Y, c.frontier!.seed, 9091))();
  if ((c.frontier?.haunts ?? []).some((h) => { const at = lair(c, h.kind); return !!at && at[0] === X && at[1] === Y; })) return null;
  const keeper = keeperAt(c, X, Y);
  if (keeper) {
    const beast = c.enemies[keeper]?.spec.body && c.enemies[keeper]!.spec.body !== 'human';
    const by = beast ? 'beasts' : 'folk';
    // Which beasts it is comes from the place itself, once it is built: see trailWords.
    return roll < t.odds[by] ? { kind: beast ? 'wolf' : 'band', by } : null;
  }
  const kind = kindAt(c, X, Y);
  if (!kind || kind === 'valley' || kind === 'pass' || sights(c).has(wildId(X, Y))) return null;
  const find = chooseFind(c, X, Y, kind, depthOf(c, X, Y), 0);
  return find && t.kinds[find.def.id] && roll < t.odds.fled ? { kind: find.def.id, by: 'fled' } : null;
}

/** Lay every trail that ends in a ring, home outward, so that the nearer one always has first claim on a cell. */
function lay(c: Content, net: Network, r: number): void {
  const t = c.frontier!.trails!;
  const cells: [number, number][] = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (ringOf(x, y) === r) cells.push([x, y]);
  for (const [X, Y] of cells) {
    if (net.at.has(key(X, Y))) continue;
    const end = endAt(c, X, Y);
    if (!end) continue;
    const roll = stream(mix(X, Y, c.frontier!.seed, 9137));
    const want = 2 + Math.floor(roll() * Math.max(1, t.most - 1));
    // Backwards from the end, a screen at a time, never over a wall, never back on itself, and
    // into no screen another trail has, nor any that something keeps or somebody lives in.
    const path: [number, number][] = [[X, Y]];
    const sides: Side[] = [];
    let heading: Side | null = null;
    while (path.length < want) {
      const [x, y] = path[path.length - 1];
      const ways = (['n', 'e', 's', 'w'] as Side[]).filter((s) => {
        const [nx, ny] = [x + STEP[s][0], y + STEP[s][1]];
        return edgeOf(c, x, y, s) === 'open' && !net.at.has(key(nx, ny)) && !path.some(([px, py]) => px === nx && py === ny) && open(c, nx, ny);
      });
      if (!ways.length) break;
      // Mostly on the way it was going: a beast goes home by the road it knows.
      const pick: Side = heading && ways.includes(heading) && roll() < 0.6 ? heading : ways[Math.floor(roll() * ways.length)];
      heading = pick;
      sides.push(pick);
      path.push([x + STEP[pick][0], y + STEP[pick][1]]);
    }
    // A trail of one screen is no trail.
    if (path.length < 2) continue;
    path.reverse();
    sides.reverse();
    const trail: Trail = { kind: end.kind, by: end.by, cells: path };
    const goal = wildId(X, Y);
    path.forEach(([x, y], i) => {
      // Walking from the start to the end: the side into the next cell is the opposite of the step back.
      const to = i < path.length - 1 ? BACK[sides[i]] : null;
      const from = i > 0 ? sides[i - 1] : null;
      net.at.set(key(x, y), { trail, index: i, from, to, goal });
    });
  }
}

/** The trail crossing a cell of the frontier, if one does, and how. */
export function legAt(c: Content, X: number, Y: number): Leg | null {
  const t = c.frontier?.trails;
  if (!t) return null;
  let net = nets.get(c);
  if (!net) nets.set(c, (net = { at: new Map(), ring: 0 }));
  // A trail ending as far out as `most` rings beyond this one may reach back to it.
  const want = ringOf(X, Y) + t.most;
  for (let r = net.ring + 1; r <= want; r++) lay(c, net, r);
  net.ring = Math.max(net.ring, want);
  return net.at.get(key(X, Y)) ?? null;
}

/** The leg of a trail in a room, by the room's id. */
export function legIn(c: Content, id: string): Leg | null {
  const at = parseWild(id);
  return at ? legAt(c, at[0], at[1]) : null;
}

/**
 * Where a trail crosses the edge between two cells: the same point seen from either side, so that
 * the prints going out of one screen come into the next where they left it.
 */
export function crossing(c: Content, X: number, Y: number, side: Side, walkTop: number): [number, number] {
  const [ax, ay] = side === 'w' || side === 'n' ? [X + STEP[side][0], Y + STEP[side][1]] : [X, Y];
  const h = mix(ax, ay, c.frontier!.seed, side === 'e' || side === 'w' ? 881 : 883);
  if (side === 'e' || side === 'w') return [side === 'e' ? 326 : -6, 118 + (h % 44)];
  return [44 + (h % 232), side === 'n' ? walkTop - 4 : 206];
}

const NUMBER = ['none', 'one', 'two', 'three', 'four', 'five', 'six'];

/** The words a trail's leg is told in, filled in for where it is. */
export function fillTrail(w: TrailWords, leg: Leg, count: number): (s: string) => string {
  const way = leg.to ? WAY[leg.to] : '';
  const from = leg.from ? WAY[leg.from] : '';
  const n = NUMBER[count] ?? String(count);
  return (s: string) =>
    s
      .replace(/\{way\}/g, way)
      .replace(/\{from\}/g, from)
      .replace(/\{count\}/g, n)
      .replace(/\{Count\}/g, n.charAt(0).toUpperCase() + n.slice(1))
      .replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, one: string, many: string) => (count === 1 ? one : many));
}
