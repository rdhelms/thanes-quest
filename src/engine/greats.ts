// The great landmarks of the far country: where they stand, and what each is called. One stands in every
// block of country beyond the first wall, so that wherever anybody is out there, one is not far off; and
// which of its country's it is goes turn and turn about, so that the next one is never the same.
// (greatart.ts draws them.)

import { bandOf, countryAt, edgeOf, onDeadRoad, onlyCountry, homes, type Side } from './frontier';
import { BEYOND, zoneAt } from './marches';
import { mix } from './noise';
import type { Behaviour, Sim } from './sim';
import type { ActorState, CharSpec, Chore, Content, Effect, FarHouse, EnemyDef, FindDef, GreatDef, HoundState, RoomDef } from './types';

/** How far across a block of country with one landmark in it is, in cells. */
const BLOCK = 7;

export interface Great { id: string; def: GreatDef; name: string; X: number; Y: number }
/** What is drawn for it: its own kind's picture, or another. */
export const shapeOf = (g: Great): string => g.def.shape ?? g.id;
/** One of its kind, by name, with whatever is different about that one. */
const formed = (def: GreatDef, name: string): GreatDef => (def.forms?.[name] ? { ...def, ...def.forms[name] } : def);
const cache = new WeakMap<Content, Map<string, Great | null>>();

/** May one stand here: open country with no wall by it, nobody living beside it, and nothing written there already? */
function free(c: Content, X: number, Y: number): boolean {
  // (North of the last wall there is one road, and nothing to either side of it.)
  if (bandOf(c, X, Y) < 1 || zoneAt(c, X, Y) === BEYOND || onDeadRoad(c, X, Y) || !onlyCountry(c, X, Y)) return false;
  if ((['n', 's', 'e', 'w'] as const).some((w) => edgeOf(c, X, Y, w) !== 'open')) return false;
  const hand = Object.values(c.frontier!.grid).concat(Object.values(homes(c)));
  return !hand.some(([x, y]) => Math.max(Math.abs(x - X), Math.abs(y - Y)) <= 1);
}

/** Where in one block of country its landmark stands, if there is room in it for one. */
function siteIn(c: Content, bx: number, by: number): [number, number] | null {
  // Kept off the edges of its block, so that no two stand side by side.
  const inner = BLOCK - 2;
  const start = mix(bx, by, c.frontier!.seed, 6301) % (inner * inner);
  for (let n = 0; n < inner * inner; n++) {
    const at = (start + n * 7) % (inner * inner);
    const [X, Y] = [bx * BLOCK + 1 + (at % inner), by * BLOCK + 1 + Math.floor(at / inner)];
    if (free(c, X, Y)) return [X, Y];
  }
  return null;
}

/** Which landmark each block of a country has: turn and turn about, going round it with the sun. */
function dealt(c: Content): Map<string, Great | null> {
  const f = c.frontier!;
  const out = new Map<string, Great | null>();
  const said = new Map<string, number>();
  const rings = f.marches?.rings ?? [];
  const most = Math.ceil((rings[f.countries?.length ?? 0] ?? 0) / BLOCK) + 1;
  const sites: [number, number][] = [];
  for (let by = -most; by <= most; by++) for (let bx = -most; bx <= most; bx++) sites.push(...[siteIn(c, bx, by)].filter((s) => !!s));
  const round = ([x, y]: [number, number]): number => Math.atan2(x, -y);
  for (const [k, land] of (f.countries ?? []).entries()) {
    sites.filter(([x, y]) => bandOf(c, x, y) === k + 1).sort((a, b) => round(a) - round(b)).forEach(([X, Y], n) => {
      const id = land.greats[n % land.greats.length];
      const def = f.greats![id];
      const nth = said.get(id) ?? 0;
      said.set(id, nth + 1);
      const name = def.names[nth % def.names.length];
      out.set(blockOf(X, Y), { id, def: formed(def, name), X, Y, name });
    });
  }
  return out;
}
const blockOf = (X: number, Y: number): string => `${Math.floor(X / BLOCK)},${Math.floor(Y / BLOCK)}`;

/** The landmark of one block of country, if it has room for one. */
function inBlock(c: Content, bx: number, by: number): Great | null {
  let mine = cache.get(c);
  if (!mine) cache.set(c, (mine = dealt(c)));
  const k = `${bx},${by}`;
  const had = mine.get(k);
  if (had !== undefined) return had;
  const at = siteIn(c, bx, by);
  // One of those that belong to the country it stands in, which past the last wall comes and goes.
  const all = (at && countryAt(c, ...at)?.greats) ?? Object.keys(c.frontier!.greats!);
  const turn = (of: string[], n: number): string => of[((n % of.length) + of.length) % of.length];
  const id = turn(all, bx + 3 * by);
  const def = c.frontier!.greats![id];
  const name = turn(def.afar, bx + 2 * by);
  const found = at && { id, def: formed(def, name), X: at[0], Y: at[1], name };
  mine.set(k, found);
  return found;
}

/** What the thing is called, in its room, that is the landmark. */
export const GREAT = 'great';

/** The great landmark that stands in a cell, if one does. */
export function greatAt(c: Content, X: number, Y: number): Great | null {
  if (!c.frontier?.greats || bandOf(c, X, Y) < 1) return null;
  const it = inBlock(c, Math.floor(X / BLOCK), Math.floor(Y / BLOCK));
  return it && it.X === X && it.Y === Y ? it : null;
}

/** Every one within so many cells, the nearest first. */
export function greatsNear(c: Content, X: number, Y: number, reach: number): Great[] {
  if (!c.frontier?.greats) return [];
  const out: Great[] = [];
  for (let by = Math.floor((Y - reach) / BLOCK); by <= Math.floor((Y + reach) / BLOCK); by++)
    for (let bx = Math.floor((X - reach) / BLOCK); bx <= Math.floor((X + reach) / BLOCK); bx++) {
      const it = inBlock(c, bx, by);
      if (it && Math.max(Math.abs(it.X - X), Math.abs(it.Y - Y)) <= reach) out.push(it);
    }
  return out.sort((a, b) => Math.hypot(a.X - X, a.Y - Y) - Math.hypot(b.X - X, b.Y - Y));
}

/** Something drawn that is neither a foe nor anybody to talk to. */
export interface Drawn { key: string; spec: CharSpec; at: Pick<HoundState, 'x' | 'y' | 'dir' | 'act' | 'frame'> & { ai?: Record<string, number> } }

/** What is done about them (greatuse.ts), which comes later than the rest: nobody is out where they are before it has. */
export const greatHands: {
  enter?: (sim: Sim) => void;
  about?: (sim: Sim) => string;
  line?: (sim: Sim, line: string, afoot: boolean) => boolean;
  /** A line about the player's own pack, let fall (letfall.ts). */
  pack?: (sim: Sim, line: string, afoot: boolean) => boolean;
  spy?: (sim: Sim, X: number, Y: number) => string;
  seen?: (c: Content, X: number, Y: number, reach: number) => [number, number][];
  /** What an outpost could make of a place (outposts.ts); and is one with a wall to it near enough by that nothing hunts here? */
  room?: (c: Content, X: number, Y: number, def: RoomDef) => RoomDef;
  calm?: (sim: Sim) => boolean;
  /** Of a place shut on one side (rounds.ts): which of the ways across it come round to what is there, or null if that is not for this to say; and which way the nearest way through the wall is, and how far. */
  round?: (c: Content, room: string, side: Side, across: Side[]) => Side[] | null;
  through?: (c: Content, room: string, side: Side) => string | null;
  /** What is put by in the far country (fargoods.ts): in a chest with that much silver in it; and how a find that has some in it is told of. */
  goods?: (c: Content, X: number, Y: number, silver: number) => { opens: string; got: Effect[] } | null;
  farWords?: (c: Content, X: number, Y: number, def: FindDef) => Record<string, string>;
  /** The places on the map, once there is one to be drawn (atlas.ts). */
  chart?: (c: Content, flags: Record<string, unknown>, here: string) => { x: number; y: number; here: boolean }[];
  /** What kind of house stands at a place in the far country (farhuts.ts). */
  house?: (c: Content, X: number, Y: number) => FarHouse | undefined;
  /** The first room under a tower (crypt.ts), or down whatever its country has for one (mouths.ts). */
  crypt?: (c: Content, X: number, Y: number) => RoomDef | undefined;
  /** The rooms inside a fort (forts.ts). */
  keep?: (c: Content, id: string) => RoomDef | undefined;
  /** Of the jobs there are out there (jobs.ts): the ones under way; and of a sledge on its rope, how much slower it makes whoever has it (0 to 2), what a blow does to it, and why nobody can take it on a journey. */
  chores?: (sim: Sim) => Chore[];
  drag?: (sim: Sim) => number;
  struck?: (sim: Sim) => void;
  tied?: (sim: Sim) => string | null;
  /** Whoever is asleep where they are, or has their back turned: how they are told of, one of them and several (forts.ts). */
  unaware?: (sim: Sim, a: ActorState) => [string, string] | undefined;
  /** What lives out there and nowhere else, that has a way of its own (natives.ts): its turn (`go` is the common way of taking one), and how much of a blow gets to it. */
  own?: (sim: Sim, a: ActorState, def: EnemyDef, go: () => void) => void;
  /** Whether whatever kept a place keeps it no longer, one of those having it instead. */
  ousted?: (c: Content, X: number, Y: number) => boolean;
  /** A game saved when the far country lay another way: what was the player's there comes with it (moved.ts). */
  moved?: (sim: Sim) => void;
  gets?: (sim: Sim, a: ActorState, def: EnemyDef, dmg: number, skill: string) => number;
  /** Whatever goes about with the player (hound.ts): its turn, each tick; and how it is drawn, if there is any. (What a blow leaves in the air behind it is drawn so too: farmoves.ts.) */
  tick?: (sim: Sim) => void;
  /** What there is in the pack to be used in a fight, as buttons. */
  thrown?: (sim: Sim) => { label: string; line: string }[];
  hound?: (sim: Sim) => Drawn[];
  /** The hero's own moves (farmoves.ts): one said, and what the character sheet has of them. */
  move?: (sim: Sim, line: string) => boolean;
  sheet?: (sim: Sim) => string[];
  /** What those jobs have data call by name: a game already going has its behaviours before they come. */
  runs?: Record<string, Behaviour>;
} = {};

/** Is this something that can be said to one of them? */
export const greatHears = (c: Content, line: string): boolean => Object.values(c.frontier?.greats ?? {}).some((g) => new RegExp(g.use.on).test(line));
/** ...or of a line about an outpost (outposts.ts, `outpostSaid`). */
export const postHears = (c: Content, line: string): boolean => line === 'build up the outpost' || Object.values(c.frontier?.posts?.works ?? {}).some((p) => !!p.use && new RegExp(p.use.on).test(line));

/** Where in its place it stands: well over to one side, with open ground before it. */
export const greatSpot = (g: Great): [number, number] => [(g.X + g.Y) % 2 ? 236 : 84, 121];
