// The frontier: country beyond the hand-made map, generated a screen at a time as the player
// walks into it. A generated room is an ordinary RoomDef, built from nothing but the content's
// frontier settings and the cell's position, so the same cell is the same place for everyone,
// every time, without being stored.

import { buildGround } from './build';
import { mix, stream } from './noise';
import { dealt } from './glimpse';
import { GREAT, greatAt, greatHands, greatSpot, greatsNear, type Great } from './greats';
import { BEYOND, passAt, passList, SIDES, weighed, zoneAt } from './marches';
import type { Cond, Content, CrossingDef, DoorDef, Effect, FindDef, LayerDef, LookWhen, NpcDef, PropDef, RegionDef, RoomDef, Rule, SightDef, SpawnDef, StoodDown, ThingDef, Told, TollDef, TrailWords } from './types';
import { landPass } from './land';
import { spied } from './outlook';
import { crossing, fillTrail, legAt, type Leg } from './trails';
import { blockedEdges, canReach, reachable } from './walk';
import { plantLook } from './brew';
import { parseVaultRoom, planOf, vaultAt, vaultRoom, vaultRoomId, towerPlan, ARRIVE, type VaultPlan } from './vaults';
import { claimRule, GO_IN, holds, homeId, homeRoom, houseDoor, houseName, indoorsOf, mine, parseHome } from './home';
import { lieAbout } from './make';
import { populate } from './wildlife';
import { weatherPass } from './weather';
import { beside, settlePass } from './settle';

type Biome = 'pines' | 'open' | 'mere' | 'ruin' | 'camp' | 'crags' | 'deadwood' | 'shrine' | 'steading' | 'valley' | 'pass';

export type Side = 'n' | 's' | 'e' | 'w';
const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const BACK: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };

export const wildId = (x: number, y: number): string => `wild_${x}_${y}`;
/** Ways of saying "go down there" that name no particular thing. */
const DOWNWARD = ['enter undercroft', 'enter sky', 'take arch', 'climb arch', 'climb undercroft', 'open undercroft'];
/** The vault under the ruined tower in a cell, where there is one. */
export const cryptId = (x: number, y: number): string => `crypt_${x}_${y}`;

export function parseCrypt(id: string): [number, number] | null {
  const m = /^crypt_(-?\d+)_(-?\d+)$/.exec(id);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** A name from two halves, never one that says the same thing twice ("Greywater Water"). */
function placeName(first: string, seconds: string[], pick: <T>(list: T[]) => T): string {
  const second = pick(seconds);
  const echo = (s: string): boolean => first.toLowerCase().includes(s.toLowerCase());
  return `${first} ${echo(second) ? seconds.find((s) => !echo(s)) ?? second : second}`;
}

/**
 * How far apart two generated places must be before they may share a name. A name is how a place
 * is found again, by the player and by whoever sends them there: two of them within a few days'
 * walk of each other would send somebody to the wrong one.
 */
const NAME_APART = 14;

/** What the country's foes grow to, a wall's march short of the last: past that, no worse of them, only more. */
export const TOUGHEST = 34;

/** How many levels past what a country is fit for a hero is before its beasts know better than to come hunting them. */
const KNOWN = 8;

type Names = { at: Map<string, string>; used: Map<string, [number, number][]>; reserved: Set<string>; ring: number };
const nameCache = new WeakMap<Content, Names>();

/** Every name a generated place could have, as the names of its kind are put together. */
function namesFor(c: Content, X: number, Y: number): string[] {
  const f = c.frontier!;
  const biome = kindAt(c, X, Y)!;
  const text = f.text[biome as Biome] ?? f.text.crags;
  const hold = biome === 'pass' ? holdAt(c, X, Y) : null;
  const own = hold ? undefined : countryAt(c, X, Y)?.names?.[biome];
  const firsts = hold ? hold.first : own?.first ?? text.first;
  const out: string[] = [];
  for (const first of firsts)
    for (const second of own?.second ?? text.second) {
      if (first.toLowerCase().includes(second.toLowerCase())) continue;
      out.push(`${first} ${second}`);
    }
  return out;
}

/**
 * The name of the generated place in a cell. Names are handed out from home outward, ring by
 * ring, and a place never takes a name already given to one within NAME_APART of it, nor the name
 * of any place made by hand or any sight. Which of its kind's names it tries first, and in what
 * order it goes on, come from its position alone.
 */

/** Of the ways a thing can be told, the one this place has. */
const byPlace = (v: string | string[], k: number): string => (Array.isArray(v) ? v[k % v.length] : v);
/** One of several, by the cell, so that no place has the same one as any that touches it (of four or more). */
// (A long list is gone through in longer steps from row to row, so that what comes round again is well away.)
const spread = (X: number, Y: number, n: number): number => (((X + (n < 30 ? 2 : Math.round(n * 0.45)) * Y) % n) + n) % n;
export const saidAt = (v: Told, X: number, Y: number): string => (Array.isArray(v) ? v[spread(X, Y, v.length)] : v);
/** Which march a cell is in, counting from 0 inside the first wall to as many as there are walls, past the last of them. */
export const bandOf = (c: Content, X: number, Y: number): number => {
  const at = zoneAt(c, X, Y);
  // (The road beyond the gate goes with the country it is come to from.)
  return at === BEYOND ? 1 : at;
};
/** The hero's level that a cell's country is fit for; or, at a pass, the country it leads out to (`past`). Nothing, inside the first wall. */
export function fitFor(c: Content, X: number, Y: number, past = 0): number {
  const fit = c.frontier?.marches?.fit ?? [];
  return fit[Math.min(fit.length - 1, bandOf(c, X, Y) + past)] ?? 0;
}
/** Out past the first march, and past the last of those that keep what is inside them tame. */
const pastFirst = (c: Content, X: number, Y: number): boolean => bandOf(c, X, Y) > 0;
const untamed = (c: Content, X: number, Y: number): boolean => bandOf(c, X, Y) >= (c.frontier!.marches?.within?.length || Infinity);
/** What lives in a kind of country at its worst, out where that is all there is: one of several companies, by the cell. */
function company(c: Content, biome: string, X: number, Y: number, kinds: string[], top: boolean): { kinds: string[]; most: number } {
  const others = top && untamed(c, X, Y) ? c.frontier!.lifeToo?.[biome] : undefined;
  if (!others?.length) return { kinds, most: Infinity };
  const k = spread(X, Y, others.length + 1);
  return k ? { kinds: others[k - 1], most: others[k - 1].length } : { kinds, most: Infinity };
}
export function nameAt(c: Content, X: number, Y: number): string {
  const f = c.frontier!;
  const great = greatAt(c, X, Y);
  if (great) return great.name;
  let n = nameCache.get(c);
  if (!n) {
    const at = new Map<string, string>();
    for (const [id, [x, y]] of Object.entries(f.grid)) if (c.rooms[id]) at.set(`${x},${y}`, c.rooms[id].name);
    for (const [id, s] of sights(c)) at.set(parseWild(id)!.join(','), s.name);
    for (const [cell, x] of Object.entries(f.marches?.crossings ?? {})) at.set(cell, x.name);
    nameCache.set(c, (n = { at, used: new Map(), reserved: new Set(at.values()), ring: -1 }));
  }
  const want = ringOf(X, Y);
  for (let r = n.ring + 1; r <= want; r++) {
    // Places too far in to matter to this ring are let go of, or a long way out this would take for ever.
    for (const [name, at] of n.used) if (at.length) n.used.set(name, at.filter(([u, v]) => ringOf(u, v) >= r - NAME_APART));
    const ring: [number, number][] = [];
    for (let k = -r; k <= r; k++) ring.push([k, -r]);
    for (let k = -r + 1; k <= r; k++) ring.push([r, k]);
    for (let k = r - 1; k >= -r; k--) ring.push([k, r]);
    for (let k = r - 1; k > -r; k--) ring.push([-r, k]);
    for (const [x, y] of r ? ring : [[0, 0] as [number, number]]) {
      if (n.at.has(`${x},${y}`)) continue;
      const all = namesFor(c, x, y);
      const start = mix(x, y, f.seed, 43) % all.length;
      // A step through the list that is coprime with its length visits every name once, and
      // seldom two that share a half one after the other.
      const step = [7, 11, 13, 17, 19, 23, 29, 31, 37].find((p) => all.length % p !== 0) ?? 1;
      const near = (name: string): boolean => n!.reserved.has(name) || (n!.used.get(name) ?? []).some(([u, v]) => Math.max(Math.abs(u - x), Math.abs(v - y)) <= NAME_APART);
      // Better still, a name with as few words as can be like a word of any place within two screens.
      // ("Watch" is too like "Watchtower" to stand beside it.)
      const words = (name: string): string[] => name.split(' ').filter((w) => w && w !== 'The');
      const beside: string[] = [];
      for (let v = y - 2; v <= y + 2; v++)
        for (let u = x - 2; u <= x + 2; u++) beside.push(...words(n.at.get(`${u},${v}`) ?? ''));
      const like = (cand: string): number => words(cand).filter((w) => beside.some((b) => b.startsWith(w) || w.startsWith(b))).length;
      let name = all[start];
      let best = Infinity;
      for (let k = 0; k < all.length && best; k++) {
        const cand = all[(start + k * step) % all.length];
        const score = near(cand) ? Infinity : like(cand);
        if (score < best) [name, best] = [cand, score];
      }
      n.at.set(`${x},${y}`, name);
      (n.used.get(name) ?? n.used.set(name, []).get(name)!).push([x, y]);
    }
    n.ring = r;
  }
  return n.at.get(`${X},${Y}`)!;
}

/** Forget every place as it was made: for when a part of what they are made of has only now come. */
export const forget = (c: Content): void => void cache.delete(c);

/** How far apart two generated places of a kind must be before they may open their descriptions alike. */
const OPEN_APART = 4;
/** From how many cells off a great landmark is seen on the skyline. */
export const AFAR = 4;
/** And how far apart, if it can be helped, for somebody walking straight from one to the other. */
const STRAIGHT = 12;
/** One number for a cell, to look it up by. */
const cellKey = (x: number, y: number): number => (x + 50000) * 100000 + y + 50000;
type Openings = { used: Map<number, string>; ring: number };
const openCache = new WeakMap<Content, Openings>();

/**
 * The sentence a generated place's description opens with. Handed out from home outward like
 * names: each place takes, of its kind's sentences, one that no place within OPEN_APART has, or
 * failing that the one used least nearby; where it starts in the list comes from its position.
 */
export function openingAt(c: Content, X: number, Y: number): string {
  const f = c.frontier!;
  let o = openCache.get(c);
  if (!o) openCache.set(c, (o = { used: new Map(), ring: -1 }));
  const want = ringOf(X, Y);
  for (let r = o.ring + 1; r <= want; r++) {
    const ring: [number, number][] = [];
    for (let k = -r; k <= r; k++) ring.push([k, -r]);
    for (let k = -r + 1; k <= r; k++) ring.push([r, k]);
    for (let k = r - 1; k >= -r; k--) ring.push([k, r]);
    for (let k = r - 1; k > -r; k--) ring.push([-r, k]);
    for (const [x, y] of r ? ring : [[0, 0] as [number, number]]) {
      const biome = kindAt(c, x, y);
      if (!biome || biome === 'valley') continue;
      const here = f.text[biome as Biome] ?? f.text.crags;
      const all = countryAt(c, x, y)?.opens?.[biome] ?? [...here.look, ...(pastFirst(c, x, y) ? here.lookFar ?? [] : [])];
      const start = mix(x, y, f.seed, 47) % all.length;
      const round = new Map<string, number>();
      const heed = (u: number, v: number, n: number): void => {
        const theirs = o!.used.get(cellKey(u, v));
        if (theirs) round.set(theirs, (round.get(theirs) ?? 0) + n);
      };
      for (let v = -OPEN_APART; v <= OPEN_APART; v++) for (let u = -OPEN_APART; u <= OPEN_APART; u++) heed(x + u, y + v, 4);
      for (let d = OPEN_APART + 1; d <= STRAIGHT; d++) heed(x + d, y, 1), heed(x - d, y, 1), heed(x, y + d, 1), heed(x, y - d, 1);
      let line = all[start];
      let best = Infinity;
      for (let k = 0; k < all.length && best; k++) {
        const cand = all[(start + k) % all.length];
        const score = round.get(cand) ?? 0;
        if (score < best) [line, best] = [cand, score];
      }
      o.used.set(cellKey(x, y), line);
    }
    o.ring = r;
  }
  return o.used.get(cellKey(X, Y)) ?? (f.text[kindAt(c, X, Y) as Biome] ?? f.text.crags).look[0];
}

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const ridges = (n: number, way: string): string => `${COUNT[n] ?? n} ${n === 1 ? 'ridge' : 'ridges'} ${way}`;

/** "two ridges east and one north", as someone who walks the country would put it. */
export function wayTo(dx: number, dy: number): string {
  const parts: string[] = [];
  if (dx) parts.push(ridges(Math.abs(dx), dx > 0 ? 'east' : 'west'));
  if (dy) parts.push(ridges(Math.abs(dy), dy > 0 ? 'south' : 'north'));
  // The longer way first: "ten ridges south and one west".
  if (Math.abs(dy) > Math.abs(dx)) parts.reverse();
  return parts.join(' and ') || 'right here';
}

/** The same, as anybody says it in passing: "just east", "north-west", "a long way south". Nobody counts ridges out loud; the map does that. */
export function toward(dx: number, dy: number): string {
  if (!dx && !dy) return 'right here';
  const [x, y] = [Math.abs(dx), Math.abs(dy)];
  const slant = Math.min(x, y) > 0.4 * Math.max(x, y);
  const way = [slant || y >= x ? (dy > 0 ? 'south' : 'north') : '', slant || x > y ? (dx > 0 ? 'east' : 'west') : ''].filter(Boolean).join('-');
  const far = Math.max(x, y);
  return `${far === 1 ? 'just ' : far > 6 ? 'a long way ' : far > 3 ? 'some way ' : ''}${way}`;
}

/** "a brooch", "an iron torc". */
export const withArticle = (name: string): string => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;

export function parseWild(id: string): [number, number] | null {
  const m = /^wild_(-?\d+)_(-?\d+)$/.exec(id);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

const cache = new WeakMap<Content, Map<string, RoomDef | undefined>>();

/** Which hand-made room, if any, sits on a cell of the map. */
function handAt(c: Content, x: number, y: number): string | undefined {
  return Object.entries(c.frontier?.grid ?? {}).find(([, at]) => at[0] === x && at[1] === y)?.[0];
}

/** The room that stands on a cell of the map: the hand-made one, or the generated one. */
export const placeAt = (c: Content, x: number, y: number): string => handAt(c, x, y) ?? wildId(x, y);

/** Whether there is such a place. (Out in the country there always is, and it need not be made to know it.) */
export function stands(c: Content, id: string): boolean {
  const at = parseWild(id);
  return at && c.frontier ? !handAt(c, at[0], at[1]) : !!roomOf(c, id);
}

/** Where to be instead of a place that is no more: over it, if it was under the ground, or else where the game begins. */
export function standIn(c: Content, id: string): string {
  const at = parseCrypt(id) ?? parseVaultRoom(id) ?? parseHome(id) ?? parseWild(id);
  return at ? placeAt(c, at[0], at[1]) : c.start.room;
}

/** Whether this place has been made already, so that asking for it costs nothing. */
export const made = (c: Content, id: string): boolean => !!cache.get(c)?.has(id);

/**
 * Any room by id: hand-made, or generated if the id names a cell of the frontier. Hand-made
 * rooms come back with their gates onto the frontier added to their exits.
 */
export function roomOf(c: Content, id: string): RoomDef | undefined {
  let mine = cache.get(c);
  if (!mine) cache.set(c, (mine = new Map()));
  if (mine.has(id)) return mine.get(id);
  let def: RoomDef | undefined = c.rooms[id];
  const f = c.frontier;
  if (def && f?.gates[id] && f.grid[id]) {
    const [x, y] = f.grid[id];
    const exits = { ...def.exits };
    for (const side of f.gates[id] as Iterable<Side>) if (edgeOf(c, x, y, side) !== 'wall') exits[side] ??= wildId(x + STEP[side][0], y + STEP[side][1]);
    def = { ...def, exits };
  } else if (!def && f) {
    const at = parseWild(id);
    const under = parseCrypt(id);
    const deep = parseVaultRoom(id);
    const hut = parseHome(id);
    if (at && !handAt(c, at[0], at[1])) def = generate(c, at[0], at[1]);
    else if (under) def = crypt(c, under[0], under[1]);
    else if (hut) {
      // Out by the door it came in at.
      const outside = wildId(hut[0], hut[1]);
      const door = roomOf(c, outside)?.doors?.find((d) => d.to === homeId(hut[0], hut[1]));
      if (door) def = homeRoom(c, id, [Math.round((door.x0 + door.x1) / 2), door.y1 + 7]);
      // (What it was before the inside had come is not what it will be.)
      if (!indoorsOf(c)) return def;
    }
    else if (deep) def = vaultRoom(c, deep[0], deep[1], deep[2]);
  }
  mine.set(id, def);
  return def;
}

/**
 * Where a room sits on the map. Rooms that are not on it themselves (the inside of a house, the
 * chambers under a mound) are placed where their doors lead out.
 */
export function cellOf(c: Content, id: string): [number, number] | null {
  const seen = new Set<string>();
  const queue = [id];
  while (queue.length) {
    const at = queue.shift()!;
    if (seen.has(at)) continue;
    seen.add(at);
    const cell = c.frontier?.grid[at] ?? parseWild(at);
    if (cell) return cell;
    for (const d of roomOf(c, at)?.doors ?? []) queue.push(d.to);
  }
  return null;
}

export interface MapCell {
  x: number;
  y: number;
  /** Empty for a place known of but not yet walked. */
  mark: string;
  name: string;
  here: boolean;
  /** Somewhere the player has been asked to go. */
  goal?: boolean;
  /** A place with a name of its own: made by hand, or where one of the hand-written sights stands. */
  named?: boolean;
  /** Not walked to yet, but seen from the top of a hill. */
  spied?: boolean;
  /** Who has come to live there, since the winter. */
  folk?: string;
}

/** The map as the player knows it: everywhere visited, and the unvisited places those lead to. */
export function chart(c: Content, flags: Record<string, unknown>, here: string): MapCell[] {
  const at = cellOf(c, here);
  const cells = new Map<string, MapCell>();
  const key = (x: number, y: number): string => `${x},${y}`;
  const visited = new Set<string>([c.start.room]);
  for (const k of Object.keys(flags)) if (k.startsWith('seen.') && flags[k]) visited.add(k.slice(5));
  // Wherever you are standing, you have plainly been.
  if (at) visited.add(handAt(c, at[0], at[1]) ?? wildId(at[0], at[1]));
  const outdoors = [...visited].filter((id) => (c.frontier?.grid[id] ?? parseWild(id)) && roomOf(c, id));
  for (const id of outdoors) {
    const def = roomOf(c, id)!;
    const [x, y] = (c.frontier?.grid[id] ?? parseWild(id))!;
    cells.set(key(x, y), { x, y, mark: def.mark ?? 'open', name: def.name, here: false });
    if (c.frontier?.grid[id] || sights(c).has(id) || crossingAt(c, x, y) || greatAt(c, x, y)) cells.get(key(x, y))!.named = true;
  }
  for (const id of outdoors) {
    const [x, y] = (c.frontier?.grid[id] ?? parseWild(id))!;
    for (const [side, to] of Object.entries(roomOf(c, id)!.exits ?? {}) as [Side, string][]) {
      const k = key(x + STEP[side][0], y + STEP[side][1]);
      if (to && !cells.has(k)) cells.set(k, { x: x + STEP[side][0], y: y + STEP[side][1], mark: '', name: '', here: false });
    }
  }
  spied(c, flags, cells);
  // The player's own hut, under the name they gave it; and their outposts.
  for (const id of holds(flags)) {
    const at = parseWild(id);
    const home = at && cells.get(key(at[0], at[1]));
    if (home) Object.assign(home, { mark: flags[`post.${id}`] ? 'post' : 'home', named: true, name: houseName(c, flags, id) || home.name });
  }
  // The empty places the player has seen could be lived in, by name; and wherever there is smoke at a roof again.
  for (const at of Object.keys(c.settle?.sites ?? {})) {
    const [x, y] = at.split(',').map(Number);
    const cell = cells.get(key(x, y));
    if (cell?.mark && (flags[`told.${wildId(x, y)}`] || flags[`back.${wildId(x, y)}.roof`])) cell.named = true;
  }
  for (const [k, v] of Object.entries(flags)) {
    const lit = /^back\.(wild_.*)\.lit$/.exec(k);
    const at = lit && v ? parseWild(lit[1]) : null;
    const cell = at && cells.get(key(at[0], at[1]));
    if (cell && cell.mark && cell.mark !== 'home') cell.mark = 'lived';
    if (cell && at && flags[`back.${lit![1]}.come`]) cell.folk = c.chars[(cell.mark === 'home' && c.settle ? beside(c.settle, c.settle.sites[at.join(',')]) : c.settle?.sites[at.join(',')])?.who ?? '']?.name;
  }
  // What has been built stands there for good, and is known by name.
  for (const [k, v] of Object.entries(flags)) {
    const cell = k.startsWith('raised.') && cellOf(c, k.slice(7));
    const it = cell && cells.get(key(cell[0], cell[1]));
    if (it && it.mark) Object.assign(it, { mark: `built.${v}`, named: true });
  }
  if (at) {
    const here = cells.get(key(at[0], at[1]));
    if (here) here.here = true;
  }
  // Flags named "goal" or "goal.something" name rooms the player has been sent to; they are shown
  // even before they are found.
  for (const [name, room] of Object.entries(flags)) {
    if ((name !== 'goal' && !name.startsWith('goal.')) || typeof room !== 'string') continue;
    const goal = c.frontier?.grid[room] ?? parseWild(room);
    if (!goal) continue;
    const k = key(goal[0], goal[1]);
    if (!cells.has(k)) cells.set(k, { x: goal[0], y: goal[1], mark: '', name: '', here: false });
    const cell = cells.get(k)!;
    cell.goal = true;
    // You were told its name when you were sent, so the map can say it before you have been.
    cell.name ||= roomOf(c, room)?.name ?? '';
  }
  return [...cells.values()];
}

/** How far the valley reaches from the middle of the map. Without one, the hand-made places sit edge to edge in the middle three by three. */
const reachOf = (c: Content): number => c.frontier?.valley?.reach ?? 1;

/**
 * How far a cell is beyond the edge of the valley: 0 inside it, 1 for the first ring of country
 * outside. Hand-made places further out do not move the edge.
 */
export function depthOf(c: Content, x: number, y: number): number {
  const r = Math.max(Math.abs(x), Math.abs(y));
  return r <= reachOf(c) ? 0 : r - reachOf(c);
}

const ringOf = (x: number, y: number): number => Math.max(Math.abs(x), Math.abs(y));

/**
 * Is this cell one of the passes through a march? Each side of the ring is cut into as many
 * stretches as it has passes, and each stretch has one, somewhere along it.
 */
export const isPass = (c: Content, X: number, Y: number): boolean => passAt(c, X, Y) !== undefined;

/**
 * What lies between a cell and its neighbour on one side: open country, the wall of a march, or
 * a pass through one.
 */
export function edgeOf(c: Content, X: number, Y: number, side: Side): 'open' | 'wall' | 'pass' {
  if (!c.frontier?.marches) return 'open';
  const [nx, ny] = [X + STEP[side][0], Y + STEP[side][1]];
  if (zoneAt(c, X, Y) === zoneAt(c, nx, ny)) return 'open';
  return passAt(c, X, Y) === side || passAt(c, nx, ny) === BACK[side] ? 'pass' : 'wall';
}

type Hold = NonNullable<NonNullable<Content['frontier']>['marches']>['holds'][number];

/**
 * Whoever holds a pass, as that one pass tells it: the band standing in it, and every line in the
 * words of this place, a crossing made by hand saying what it says in its own.
 */
export interface PassHold {
  id: string;
  first: string[];
  band: string[];
  look: string;
  beaten: string;
  held: string;
  slip: string;
  open: string;
  far: string;
  mark: 'fire' | 'bones' | 'none';
  toll?: TollDef;
  thaw?: StoodDown;
  cross?: CrossingDef;
}

/** The crossing made by hand at a pass, if there is one. */
export function crossingAt(c: Content, X: number, Y: number): CrossingDef | undefined {
  return c.frontier?.marches?.crossings?.[`${X},${Y}`];
}

/** Whoever holds the pass in this cell, if it is one. From the cell's position alone. */
export function holdAt(c: Content, X: number, Y: number): PassHold | null {
  const f = c.frontier;
  const holds = f?.marches?.holds ?? [];
  if (!isPass(c, X, Y) || !holds.length) return null;
  const cross = crossingAt(c, X, Y);
  const base = holds.find((h) => h.id === cross?.hold) ?? holds[mix(X, Y, f!.seed, 23) % holds.length];
  const m = bandOf(c, X, Y);
  const k = mix(X, Y, f!.seed, 29);
  const thaw = cross?.thaw === false ? undefined : cross?.thaw ?? base.thaw;
  const toll: TollDef | undefined = cross?.toll === false || !base.toll ? undefined : { ...base.toll, ...(cross?.toll ?? {}) };
  return {
    id: base.id,
    first: base.first,
    band: cross?.life ?? base.life[Math.min(base.life.length - 1, m)],
    look: cross?.look ?? byPlace(base.look, k),
    beaten: cross?.beaten ?? byPlace(base.beaten, k),
    held: cross?.held ?? byPlace(base.held, k),
    slip: cross?.slip ?? byPlace(base.slip, k),
    open: cross?.open ?? byPlace(base.open, k),
    far: cross?.far ?? byPlace(base.far, k),
    mark: cross?.mark ?? base.mark,
    ...(toll ? { toll } : {}),
    ...(thaw ? { thaw: { ...thaw, say: byPlace(thaw.say, k) } } : {}),
    ...(cross ? { cross } : {}),
  };
}

/** The ways round, where a place is shut on one side: whichever ways across it lead somewhere that is open on that side. */
export function waysRound(c: Content, room: string, side: Side): Side[] {
  const exits = roomOf(c, room)?.exits ?? {};
  if (exits[side]) return [];
  return (side === 'n' || side === 's' ? (['w', 'e'] as const) : (['n', 's'] as const)).filter((s) => exits[s] && roomOf(c, exits[s]!)?.exits?.[side]);
}

/** How many screens off a way through a wall is still told of. */
const TOLD = 90;
/**
 * From a place under the wall of a march, the nearest ways through that same wall, by how far it
 * is to walk to them: passes, or a gate made by hand. How far, where, and whether it is the gate.
 */
function waysThrough(c: Content, X: number, Y: number, wall: Side): { far: number; at: [number, number]; gate: boolean }[] {
  const mine = zoneAt(c, X, Y);
  const over = zoneAt(c, X + STEP[wall][0], Y + STEP[wall][1]);
  const north = over === BEYOND;
  // (Only the country behind the gate has a way through the north wall.)
  if (mine === BEYOND || (north && mine !== 1)) return [];
  const out: ReturnType<typeof waysThrough> = [];
  const seen = new Set([cellKey(X, Y)]);
  let edge: [number, number][] = [[X, Y]];
  // Walked out from here a screen at a time, never over a wall, until there are two to choose between.
  for (let far = 1; edge.length && far <= TOLD && out.length < 2; far++) {
    const next: [number, number][] = [];
    for (const [x, y] of edge)
      for (const s of SIDES) {
        const to: [number, number] = [x + STEP[s][0], y + STEP[s][1]];
        if (zoneAt(c, ...to) !== mine || seen.has(cellKey(...to))) continue;
        seen.add(cellKey(...to));
        const hand = handAt(c, ...to);
        const pass = passAt(c, ...to);
        // From outside a wall, looking back toward home, the passes are the cells on the far side of it.
        const back = over < mine ? SIDES.find((q) => passAt(c, to[0] + STEP[q][0], to[1] + STEP[q][1]) === BACK[q]) : undefined;
        if (north && hand && -to[1] === c.frontier!.northWall) out.push({ far, at: to, gate: true });
        else if (!north && pass && zoneAt(c, to[0] + STEP[pass][0], to[1] + STEP[pass][1]) === over) out.push({ far, at: to, gate: false });
        else if (!north && back) out.push({ far, at: [to[0] + STEP[back][0], to[1] + STEP[back][1]], gate: false });
        if (!hand) next.push(to);
      }
    edge = next;
  }
  return out;
}
/** Which way something lies, as somebody would say who could see the smoke of it: "north", or "south-west". */
function bearing(dx: number, dy: number): string {
  const [ns, ew] = [dy < 0 ? 'north' : 'south', dx < 0 ? 'west' : 'east'];
  return Math.abs(dx) > 2 * Math.abs(dy) ? ew : Math.abs(dy) > 2 * Math.abs(dx) ? ns : `${ns}-${ew}`;
}

/**
 * Is this cell on the road the dead walk: the country on one side of home between two walls,
 * where the living keep out of their way? Hand-made places, passes, and places where somebody
 * lives or camps keep their own life.
 */
export function onDeadRoad(c: Content, X: number, Y: number): boolean {
  const d = c.frontier?.deadRoad;
  if (!d || handAt(c, X, Y)) return false;
  if (zoneAt(c, X, Y) !== 1) return false;
  const lies = d.side === 'n' ? Y < 0 && -Y >= Math.abs(X) : d.side === 's' ? Y > 0 && Y >= Math.abs(X) : d.side === 'e' ? X > 0 && X >= Math.abs(Y) : X < 0 && -X >= Math.abs(Y);
  return lies && !['camp', 'steading', 'shrine', 'pass'].includes(rolledKind(c, X, Y) ?? '');
}

/**
 * Going from one cell to another beyond the wall of a march, the pass to go by: on the first
 * wall between them, the one that makes the shortest way of it. Null if no wall is in the way.
 */
export function passBetween(c: Content, from: [number, number], to: [number, number]): [number, number] | null {
  const a = bandOf(c, from[0], from[1]);
  if (a >= bandOf(c, to[0], to[1])) return null;
  let best: [number, number] | null = null;
  let cost = Infinity;
  for (const [x, y] of passList(c)) {
    if (zoneAt(c, x, y) !== a) continue;
    const d = Math.hypot(x - from[0], y - from[1]) + Math.hypot(to[0] - x, to[1] - y);
    if (d < cost) [best, cost] = [[x, y], d];
  }
  return best;
}

/** Which way to set out on foot from one cell for another: the first side to leave by on the shortest way there is, or null if there is none. */
export function firstStep(c: Content, from: [number, number], to: [number, number]): Side | null {
  const joined = (id: string | undefined, side: Side): boolean => !id || !!c.frontier!.gates[id]?.includes(side) || !!c.rooms[id]?.exits?.[side];
  // Reckoned back from where it is, so that the first cell to touch this one says which side of it that was.
  const most = Math.max(...from.map(Math.abs), ...to.map(Math.abs)) + 2;
  const key = (x: number, y: number): number => (x + 512) * 1024 + y + 512;
  const seen = new Set([key(...to)]);
  const queue = [to];
  for (const [x, y] of queue)
    for (const side of ['n', 's', 'e', 'w'] as Side[]) {
      const [nx, ny] = [x + STEP[side][0], y + STEP[side][1]];
      if (Math.max(Math.abs(nx), Math.abs(ny)) > most || seen.has(key(nx, ny))) continue;
      if (edgeOf(c, x, y, side) === 'wall' || !joined(handAt(c, x, y), side) || !joined(handAt(c, nx, ny), BACK[side])) continue;
      if (nx === from[0] && ny === from[1]) return BACK[side];
      seen.add(key(nx, ny));
      queue.push([nx, ny]);
    }
  return null;
}

/** The biome a cell of the frontier will be, without building it. Cheap enough to scan with. */
export function kindAt(c: Content, X: number, Y: number): string | null {
  // Asked many times a second of the place the player is in, and it never changes.
  let mine = kindCache.get(c);
  if (!mine) kindCache.set(c, (mine = new Map()));
  const cell = X * 65536 + Y;
  let kind = mine.get(cell);
  if (kind === undefined) mine.set(cell, (kind = settledKind(c, X, Y)));
  return kind;
}
const kindCache = new WeakMap<Content, Map<number, string | null>>();
const rollCache = new WeakMap<Content, Map<number, string | null>>();

/** The country a cell is in, where it is one of those with ways of their own: not under a pass, nor on the dead's road, nor back inside the first wall. */
export function countryAt(c: Content, X: number, Y: number): RegionDef | null {
  const f = c.frontier;
  const d = f?.deadRoad;
  // The dead keep their road the same all the way, on both sides of it.
  const band = bandOf(c, X, Y);
  // Nor has a place that was somebody's before there were any countries: the road north, past the gate.
  if (!f?.countries || band < 1 || (d?.side === 'n' && Y < 0 && -Y >= Math.abs(X) && band === 1) || handAt(c, X, Y)) return null;
  return f.countries[band > f.countries.length ? outer(X, Y, f.seed, f.countries.length) : band - 1] ?? null;
}

/** How far across a stretch of one country is, out past the last of the walls that has a country to itself. */
const STRETCH = 11;
/** Which country a cell out there is in: they lie about in stretches, each of them against others and never against more of itself. */
function outer(X: number, Y: number, seed: number, of: number): number {
  const [bx, by] = [Math.floor(X / STRETCH), Math.floor(Y / STRETCH)];
  let [near, land] = [Infinity, 0];
  for (let v = by - 1; v <= by + 1; v++) for (let u = bx - 1; u <= bx + 1; u++) {
    const h = mix(u, v, seed, 6451);
    const d = Math.hypot((u + 0.2 + 0.6 * ((h & 255) / 255)) * STRETCH - X, (v + 0.2 + 0.6 * (((h >> 8) & 255) / 255)) * STRETCH - Y);
    if (d < near) (near = d), (land = (((u + 2 * v) % of) + of) % of);
  }
  return land;
}

/**
 * The kind a cell would be if all the wild were one country: what everything that has to stand
 * where it stands is placed by (the sights, the homes, the lairs, the ways down), so that none of it
 * moves for how the countries beyond the walls are made up.
 */
export function rolledKind(c: Content, X: number, Y: number): string | null {
  let mine = rollCache.get(c);
  if (!mine) rollCache.set(c, (mine = new Map()));
  const cell = X * 65536 + Y;
  let kind = mine.get(cell);
  if (kind === undefined) mine.set(cell, (kind = rollKind(c, X, Y)));
  return kind;
}

/** Country that is only country: nothing that anybody built, or lives in, or has to be where it is. */
const NATURAL = ['pines', 'open', 'mere', 'crags', 'deadwood'];
export function onlyCountry(c: Content, X: number, Y: number): boolean {
  if (!NATURAL.includes(rolledKind(c, X, Y) ?? '') || c.frontier!.kinds?.[`${X},${Y}`] || sights(c).has(wildId(X, Y)) || vaultAt(c, X, Y)) return false;
  return !(c.frontier!.haunts ?? []).some((h) => { const at = lair(c, h.kind); return at?.[0] === X && at[1] === Y; });
}

function settledKind(c: Content, X: number, Y: number): string | null {
  const kind = rolledKind(c, X, Y);
  if (bandOf(c, X, Y) < 1 || !kind || !onlyCountry(c, X, Y)) return kind;
  const great = greatAt(c, X, Y);
  if (great) return great.def.kind;
  const odds = countryAt(c, X, Y)?.odds;
  return odds ? weighed(odds, mix(X, Y, c.frontier!.seed, 6211)) : kind;
}

function rollKind(c: Content, X: number, Y: number): string | null {
  const f = c.frontier;
  if (!f || handAt(c, X, Y)) return null;
  // Between the places of the valley there is only the valley's own country: roads.
  if (f.valley && !depthOf(c, X, Y)) return 'valley';
  if (isPass(c, X, Y)) return 'pass';
  const set = f.kinds?.[`${X},${Y}`];
  if (set) return set;
  return weighed(f.odds, mix(X, Y, f.seed));
}

/** Who has a landmark that is held. */
const heldBy = (c: Content, g: Great): string[] => g.def.held!.bands[Math.min(g.def.held!.bands.length, Math.max(1, bandOf(c, g.X, g.Y))) - 1];

/**
 * What keeps ground of its own in a cell (the first of whatever lives there, which says what kind
 * of thing they are), or null where nothing does: worked out as compose works it out, without
 * building the place. Trails are laid by it, and must come only to ground that is really kept.
 */
export function keeperAt(c: Content, X: number, Y: number, kind = kindAt): string | null {
  const f = c.frontier;
  if (!f?.keep) return null;
  const biome = kind(c, X, Y);
  if (!biome || biome === 'valley' || biome === 'pass' || biome === 'shrine') return null;
  // A great landmark has whoever holds it, or nobody. (Not asked while where they stand is being settled.)
  const great = kind === kindAt ? greatAt(c, X, Y) : null;
  if (great) return great.def.held ? heldBy(c, great)[0] : null;
  if (sights(c).has(wildId(X, Y)) || onDeadRoad(c, X, Y)) return null;
  // Where somebody lives, nothing else keeps ground; nor anything along the foot of a march's wall.
  if (biome === 'steading' && Object.values(homes(c)).some(([x, y]) => x === X && y === Y)) return null;
  if ((['n', 's', 'e', 'w'] as Side[]).some((w) => edgeOf(c, X, Y, w) !== 'open')) return null;
  const depth = depthOf(c, X, Y);
  const level = Math.max(0, Math.min(TOUGHEST, depth - 1));
  const march = f.marches && bandOf(c, X, Y) < f.marches.rings.length ? bandOf(c, X, Y) : -1;
  const cap = march >= 0 ? (f.marches?.within?.[march] ?? Infinity) : Infinity;
  const crowd = march >= 0 ? (f.marches?.crowd?.[march] ?? Infinity) : Infinity;
  const tiers = f.life[biome] ?? [[]];
  const tier = Math.min(tiers.length - 1, Math.ceil(level / 2), cap);
  const { kinds } = company(c, biome, X, Y, tiers[tier], tier === tiers.length - 1);
  if (!kinds.length || crowd < 1) return null;
  const q = f.quiet;
  const still = stream(mix(X, Y, f.seed, 211));
  const odds = !q ? 0 : (q.odds[biome] ?? 0) * (1 - (1 - q.far) * Math.min(1, Math.max(0, depth - 1) / Math.max(1, q.farDepth - 1)));
  const round = (q?.round ?? []).some((at) => { const g = f.grid[at]; return !!g && Math.abs(g[0] - X) + Math.abs(g[1] - Y) === 1; });
  if (q && (still() < odds || round)) return null;
  const e = c.enemies[kinds[0]];
  return e && !e.undead && e.ai !== 'prey' ? kinds[0] : null;
}

/** The same, as the place is to be found: out in the far countries some of that ground has gone to something else (natives.ts). */
export function keptAt(c: Content, X: number, Y: number): string | null {
  const keeper = keeperAt(c, X, Y);
  return keeper && greatHands.ousted?.(c, X, Y) ? null : keeper;
}

const homeCache = new WeakMap<Content, Record<string, [number, number]>>();

/** Where each of the frontier's folk lives: the steadings nearest home, one each, in the order they are listed. */
export function homes(c: Content): Record<string, [number, number]> {
  let found = homeCache.get(c);
  if (found) return found;
  homeCache.set(c, (found = {}));
  const folk = c.frontier?.folk ?? [];
  const past = c.frontier?.folkPast ?? {};
  const taken = new Set<string>();
  // First those who live out past some place with a name: the nearest steading beyond it.
  for (const who of folk) {
    const from = past[who] ? c.frontier?.grid[past[who]] : undefined;
    if (!from) continue;
    const at = findNear(c, from[0], from[1], ['steading'], 8, 0, (x, y) => Math.hypot(x, y) > Math.hypot(from[0], from[1]) && !taken.has(wildId(x, y)), rolledKind);
    if (!at) continue;
    found[who] = [at.x, at.y];
    taken.add(wildId(at.x, at.y));
  }
  const rest = folk.filter((who) => !found[who]);
  let n = 0;
  for (let r = 1; r <= 16 && n < rest.length; r++)
    for (let dy = -r; dy <= r && n < rest.length; dy++)
      for (let dx = -r; dx <= r && n < rest.length; dx++)
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && rolledKind(c, dx, dy) === 'steading' && !taken.has(wildId(dx, dy))) found[rest[n++]] = [dx, dy];
  return found;
}

const sightCache = new WeakMap<Content, Map<string, SightDef>>();

/**
 * Which sight stands in which cell of the frontier. Each stands once: in the nearest ring of
 * country far enough out that has a free cell of a kind that suits it, starting round the ring
 * from a different place for each, so that they do not all lie the same way from home.
 */
export function sights(c: Content): Map<string, SightDef> {
  let found = sightCache.get(c);
  if (found) return found;
  sightCache.set(c, (found = new Map()));
  const f = c.frontier;
  if (!f?.sights?.length) return found;
  const taken = new Set(Object.values(homes(c)).map(([x, y]) => wildId(x, y)));
  for (const h of f.haunts ?? []) {
    const at = lair(c, h.kind);
    if (at) taken.add(wildId(at[0], at[1]));
  }
  const lies = (side: Side, x: number, y: number): boolean => (side === 'w' ? x < 0 && -x >= Math.abs(y) : side === 'e' ? x > 0 && x >= Math.abs(y) : side === 'n' ? y < 0 && -y >= Math.abs(x) : y > 0 && y >= Math.abs(x));
  f.sights.forEach((s, n) => {
    for (let r = (s.minDepth ?? 1) + reachOf(c); r <= 24; r++) {
      const ring: [number, number][] = [];
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) ring.push([dx, dy]);
      const start = Math.floor(stream(mix(n, r, f.seed, 91))() * ring.length);
      for (let k = 0; k < ring.length; k++) {
        const [x, y] = ring[(start + k) % ring.length];
        const id = wildId(x, y);
        if (taken.has(id) || !s.biomes.includes(rolledKind(c, x, y) ?? '') || (s.side && !lies(s.side, x, y))) continue;
        taken.add(id);
        found!.set(id, s);
        return;
      }
    }
  });
  return found;
}

/** The cell where a haunt (a creature with a lair of its own) is to be found, if there is one. */
export function lair(c: Content, kind: string): [number, number] | null {
  const h = c.frontier?.haunts?.find((k) => k.kind === kind);
  const from = h && homes(c)[h.near];
  const at = h && from && findNear(c, from[0], from[1], [h.biome], 8, 0, undefined, rolledKind);
  return at ? [at.x, at.y] : null;
}

/** The nearest cell of one of the given kinds, searching outward ring by ring. */
export function findNear(c: Content, X: number, Y: number, kinds: string[], reach: number, skip = 0, ok: (x: number, y: number) => boolean = () => true, asked = kindAt): { x: number; y: number; kind: string } | null {
  for (let r = Math.max(1, skip); r <= reach; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const kind = asked(c, X + dx, Y + dy);
        if (kind && kinds.includes(kind) && ok(X + dx, Y + dy)) return { x: X + dx, y: Y + dy, kind };
      }
  return null;
}

function generate(c: Content, X: number, Y: number): RoomDef {
  const f = c.frontier!;
  const id = wildId(X, Y);
  // Try a few variations of the same cell until one can be walked across; the last two have no
  // obstacles at all (and the very last not even a find where a trail ends), so the world can
  // never generate a dead end.
  for (let attempt = 0; attempt < 7; attempt++) {
    const def = compose(c, X, Y, attempt, attempt >= 5);
    const sc = buildGround(def.scene);
    const seen = reachable(sc, 160, 137);
    const sides = Object.keys(def.exits ?? {}).join('');
    const things = (def.things ?? []).every((t) => canReach(seen, t.x, t.y, t.reach ?? 30));
    const folk = (def.npcs ?? []).every((n) => canReach(seen, n.x, n.y, 40));
    const doors = (def.doors ?? []).every((d) => canReach(seen, (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, 4));
    if (seen.some((v) => v) && !blockedEdges(seen, def.scene.walkTop, sides).length && things && folk && doors) {
      const reach = (x: number, y: number): boolean => canReach(seen, x, y, 22);
      const made = showPass(c, X, Y, landPass(c, X, Y, settlePass(c, X, Y, weatherPass(c, populate(c, X, Y, grow(c, X, Y, def, reach), reach)))));
      return greatHands.room?.(c, X, Y, made) ?? made;
    }
  }
  throw new Error(`frontier: could not generate ${id} (seed ${f.seed})`);
}

const FLOORS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

/**
 * What ORUN shows where people have been: how they came and went, or how the thing they built was
 * made. It comes after whatever a place has of its own to show, and before the comings and goings of
 * beasts, which are told along with it.
 */
function showPass(c: Content, X: number, Y: number, def: RoomDef): RoomDef {
  const f = c.frontier!;
  const o = f.text.placeOrun;
  const has = (id: string): boolean => !!def.things?.some((t) => t.id === id);
  const plan = has('ruin') ? towerPlan(c, X, Y) : null;
  const text = kindAt(c, X, Y) === 'valley' ? f.valley?.roads?.[`${X},${Y}`]?.orun
    : !o ? undefined
    : has('shrine') ? o.shrine
    : plan ? o.tower.replace('%n', FLOORS[plan.rooms.length + 1] ?? `${plan.rooms.length + 1}`)
    : has('stones') || has('wall') || has('ruin') ? o.stones
    : has('tents') ? o.camp
    : has('waymark') ? o.waymark
    : undefined;
  if (!text) return def;
  const show = text.replaceAll('%w', COMPASS(-X, -Y));
  const beasts = c.wildlife?.words.orun.split('%s')[0];
  const rules = [...(def.rules ?? [])];
  const at = beasts ? rules.findIndex((r) => r.on === 'orun' && !r.if && r.do.some((e) => 'say' in e && typeof e.say === 'string' && e.say.startsWith(beasts))) : -1;
  if (at < 0) rules.push({ on: 'orun', do: [{ say: show }] });
  else rules[at] = { ...rules[at], do: rules[at].do.map((e) => ('say' in e && typeof e.say === 'string' ? { ...e, say: `${show} ${e.say.replace(/^ORUN\. /, '')}` } : e)) };
  return { ...def, rules };
}

/**
 * What grows wild in a place made, to be gathered (Content.brew): from dice of its own, added once
 * the place is made, and only where it can be reached, so that nothing else in the place moves for it.
 */
function grow(c: Content, X: number, Y: number, def: RoomDef, reachable: (x: number, y: number) => boolean): RoomDef {
  const biome = kindAt(c, X, Y);
  if (!biome || biome === 'valley' || biome === 'pass') return def;
  const f = c.frontier!;
  const gr = stream(mix(X, Y, f.seed, 4711));
  const things = [...(def.things ?? [])];
  const props = def.scene.props;
  /** Clear of everything there, and to be got to. */
  const clear = (x: number, y: number): boolean =>
    reachable(x, y) && !props.some((p) => Math.abs(p.x - x) < 20 && Math.abs(p.y - y) < 10) && !things.some((t) => t.reach !== 400 && Math.abs(t.x - x) < 24 && Math.abs(t.y - y) < 10) && !(def.doors ?? []).some((d) => x > d.x0 - 14 && x < d.x1 + 14 && y < d.y1 + 18);
  const spot = (roll: () => number): { x: number; y: number } | null => {
    const x = Math.round(roll() < 0.5 ? 36 + roll() * 96 : 190 + roll() * 94);
    const y = Math.round(142 + roll() * 14);
    return clear(x, y) ? { x, y } : null;
  };
  const b = c.brew;
  for (const g of b?.grow ?? []) {
    if (!g.in.includes(biome) || gr() >= g.chance) continue;
    const plant = b!.plants[g.item];
    const item = c.items[g.item];
    if (!plant || !item) continue;
    for (let k = 0; k < 10; k++) {
      const at = spot(gr);
      if (!at) continue;
      const { x, y } = at;
      things.push({ id: `grow.${g.item}`, nouns: item.nouns, x, y, reach: 26, icon: plant.icon, take: g.item, takeSay: plant.took, look: plantLook(plant, mix(X, Y, f.seed, 4713), mix(X, Y, f.seed, 4719)), regrow: b!.regrow, ...(g.when ? { when: g.when } : {}) });
      break;
    }
  }
  // And whatever lies about here now and then, to be made something of (Content.make).
  things.push(...lieAbout(c, X, Y, biome, spot));
  return { ...def, things };
}

/** What a valley road runs through, by its position alone: woodland, open ground or a small mere. */
function groundAt(c: Content, X: number, Y: number): string {
  const odds = c.frontier!.valley!.odds;
  let roll = (mix(X, Y, c.frontier!.seed, 3) / 4294967296) * Object.values(odds).reduce((n, v) => n + v, 0);
  for (const [kind, weight] of Object.entries(odds)) if ((roll -= weight) < 0) return kind;
  return Object.keys(odds)[0];
}

const WAY: Record<Side, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
const CORNERS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const listed = (parts: string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/**
 * Where a valley road goes: the sides its path runs to, and a sentence that names the hand-made
 * place lying each way, so that nobody need be lost between them.
 */
export function roadOf(c: Content, X: number, Y: number): { ways: Side[]; says: string } {
  const f = c.frontier!;
  const called = (id: string): string => f.valley?.called[id] ?? c.rooms[id]?.name ?? id;
  const beside: [Side, string][] = [];
  for (const way of ['n', 's', 'e', 'w'] as Side[]) {
    const hand = handAt(c, X + STEP[way][0], Y + STEP[way][1]);
    if (hand && f.gates[hand]?.includes(BACK[way])) beside.push([way, hand]);
  }
  // Between two places, the path runs straight through from one to the other.
  if (beside.length) {
    const ways = [...new Set(beside.flatMap(([way]) => [way, BACK[way]]))];
    return { ways, says: f.text.road.replace('%s', listed(beside.map(([way, id]) => `${WAY[way]} to ${called(id)}`))) };
  }
  // Between four, two paths cross, and each place lies off a corner.
  const round = CORNERS.flatMap(([dx, dy]) => {
    const hand = handAt(c, X + dx, Y + dy);
    return hand ? [`${called(hand)} ${COMPASS(dx, dy)}`] : [];
  });
  // With no place beside it or off a corner (a corner of the valley that has nothing in it), the
  // path still leads somewhere: to whatever lies next along it, a road's length further on.
  if (!round.length) {
    const on: [Side, string][] = [];
    for (const way of ['n', 's', 'e', 'w'] as Side[]) {
      const hand = handAt(c, X + 2 * STEP[way][0], Y + 2 * STEP[way][1]);
      if (hand && f.gates[hand]?.includes(BACK[way])) on.push([way, hand]);
    }
    if (on.length) return { ways: ['n', 's', 'e', 'w'], says: f.text.road.replace('%s', listed(on.map(([way, id]) => `${WAY[way]} to ${called(id)}`))) };
  }
  const says = f.text.crossroads.replace('%s', listed(round.map((p, i) => (i ? p : p.replace(/ (\S+)$/, ' lies $1')))));
  return { ways: ['n', 's', 'e', 'w'], says: says.replace(/(^|\. )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()) };
}

/** The hand-made place a valley road leads on to, for someone setting out along it that way. */
export function beyond(c: Content, road: string, way: Side): string | undefined {
  const at = parseWild(road);
  const f = c.frontier;
  if (!at || !f || kindAt(c, at[0], at[1]) !== 'valley') return undefined;
  const hand = handAt(c, at[0] + STEP[way][0], at[1] + STEP[way][1]);
  return hand && f.gates[hand]?.includes(BACK[way]) ? (f.valley?.called[hand] ?? c.rooms[hand]?.name ?? hand) : undefined;
}

const COMPASS = (dx: number, dy: number): string => [dy < 0 ? 'north' : dy > 0 ? 'south' : '', dx < 0 ? 'west' : dx > 0 ? 'east' : ''].filter(Boolean).join('-');

/**
 * The words a trail is told in where one leg of it crosses: which words (wolves, or a bear), how
 * many made it, and whether others went along. Creatures' trails are counted at their end, by
 * whatever keeps that ground: `kinds` there, or the place itself, built, from anywhere else.
 */
function trailOf(c: Content, leg: Leg, kinds: string[] | null): { w: TrailWords; fill: (s: string) => string; count: number; company: boolean } | null {
  const t = c.frontier?.trails;
  if (!t) return null;
  let key = leg.trail.kind;
  let count = 1;
  let company = false;
  if (leg.trail.by !== 'fled') {
    const ks = kinds ?? (roomOf(c, leg.goal)?.spawns ?? []).filter((s) => s.post && !c.enemies[s.kind]?.undead).map((s) => s.kind);
    count = Math.max(1, ks.length);
    if (leg.trail.by === 'beasts' && ks.includes('bear')) {
      key = 'bear';
      company = ks.some((k) => k !== 'bear');
      count = ks.filter((k) => k === 'bear').length;
    }
  }
  const w = t.kinds[key];
  return w ? { w, fill: fillTrail(w, leg, count), count, company: company && !!w.company } : null;
}

function compose(c: Content, X: number, Y: number, attempt: number, bare: boolean): RoomDef {
  const f = c.frontier!;
  const id = wildId(X, Y);
  // The cell's kind comes from its position alone; everything else from its own sequence of
  // numbers, which a failed attempt reshuffles.
  const biome = kindAt(c, X, Y)!;
  const roll = stream(mix(X, Y, f.seed, attempt + 1));
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)];
  const depth = depthOf(c, X, Y);
  // The further out, the tougher, with no end to it: the edge of what can be survived moves out
  // only as the player grows. The valley and the first ring beyond it are as gentle as it gets.
  const level = Math.max(0, Math.min(TOUGHEST, depth - 1));
  // A valley road is drawn as the woodland, open ground or mere it runs through; elsewhere the
  // kind of country is what is drawn.
  const valley = biome === 'valley' ? f.valley ?? null : null;
  // A pass is drawn as the crags it cuts through.
  const ground = valley ? groundAt(c, X, Y) : biome === 'pass' ? 'crags' : biome;
  const road = valley ? roadOf(c, X, Y) : null;
  // Whoever holds this pass, if it is one, and which way it leads out; and where the walls of a
  // march close the country off. These come from the cell's position alone, never from a retry.
  const hold = biome === 'pass' ? holdAt(c, X, Y) : null;
  const out = hold ? passAt(c, X, Y)! : null;
  const walls = (['n', 's', 'e', 'w'] as Side[]).filter((w) => edgeOf(c, X, Y, w) !== 'open');

  // Something written by hand, if this is where one of them stands.
  const sight = bare ? undefined : sights(c).get(id);
  // One of the great landmarks, if one stands here: it does whichever attempt this is.
  const great = greatAt(c, X, Y);
  const held = great?.def.held;
  // A way down under the ground, if one is here: it is here whichever attempt this is.
  const vault = valley || hold ? null : planOf(c, X, Y);
  // Tracks that lead somewhere, if a trail crosses this place or ends in it (see trails.ts).
  const leg = f.trails ? legAt(c, X, Y) : null;
  const ends = !!leg && !leg.to;

  // Whether a path is drawn across it, away from the valley's roads. On the dead's road it is
  // their trail, and it runs north.
  let trodden = false;
  const theirs = !bare && !!c.frontier?.text.deadTrack && onDeadRoad(c, X, Y);
  const hz = 60 + Math.floor(roll() * 10);
  const walkTop = hz + 30;

  const layers: LayerDef[] = [
    { t: 'sky', horizon: hz },
    { t: 'mountains', base: hz + 3, height: 40 + Math.floor(roll() * 26), seed: Math.floor(roll() * 900), far: true },
    ...(roll() < (ground === 'crags' ? 1 : 0.6) ? [{ t: 'mountains', base: hz + 5, height: (ground === 'crags' ? 34 : 22) + Math.floor(roll() * 16), seed: Math.floor(roll() * 900) }] : []),
    ...(ground === 'open' || ground === 'crags' ? [] : [{ t: 'treeline', y: hz + 4, seed: Math.floor(roll() * 900), shade: 0.34, hmin: 5, hvar: 7, spacing: 5 }]),
    { t: 'snow', from: hz + 4 },
    ...(ground === 'open' || ground === 'crags' || ground === 'deadwood' ? [] : [{ t: 'treeline', y: hz + 10, seed: Math.floor(roll() * 900), shade: 0.2, hmin: 8, hvar: 11, spacing: 7 }]),
    // A mere beside a road lies off to one side of it, small enough to walk round. Where a wall
    // shuts the south, and would stand in front of it, it lies further up.
    ...(ground === 'mere' && valley ? [{ t: 'ice', x: roll() < 0.5 ? 62 + Math.floor(roll() * 16) : 242 + Math.floor(roll() * 16), y: walls.includes('s') ? 122 : 157, rx: 34 + Math.floor(roll() * 10), ry: 8 }] : []),
    ...(ground === 'mere' && !valley ? [{ t: 'ice', x: 80 + Math.floor(roll() * 160), y: walls.includes('s') ? 121 : 156, rx: 54 + Math.floor(roll() * 22), ry: 10 }] : []),
    ...(theirs ? [{ t: 'path', w: 12, pts: [[150 + Math.floor(roll() * 20), 204], [158, 160], [154 + Math.floor(roll() * 12), 118], [160, hz + 8]] }] : []),
    ...(valley || theirs ? [] : (trodden = roll() < (biome === 'steading' ? 1 : 0.45) && !sight?.untrodden && !great) ? [{ t: 'path', w: 9, pts: [[-6, 136 + roll() * 6], [100, 134], [220, 140], [326, 136 + roll() * 6]] }] : []),
    // A valley road always has its path, trodden wide, running through to the places on either side.
    ...(road && (road.ways.includes('e') || road.ways.includes('w')) ? [{ t: 'path', w: 11, pts: [[-6, 134 + Math.floor(roll() * 6)], [96, 136 + Math.floor(roll() * 4)], [224, 134 + Math.floor(roll() * 4)], [326, 134 + Math.floor(roll() * 6)]] }] : []),
    ...(road && (road.ways.includes('n') || road.ways.includes('s')) ? [{ t: 'path', w: 10, pts: [[156 + Math.floor(roll() * 8), 176], [160, 150], [158 + Math.floor(roll() * 6), 118], [160 + Math.floor(roll() * 6) - 3, walkTop - 6], [162, hz + 8]] }] : []),
    { t: 'tufts', count: 14 + Math.floor(roll() * 20), seed: Math.floor(roll() * 900) },
  ];

  // Obstacles stay clear of a cross through the middle, so every edge can reach every other.
  const props: PropDef[] = [];
  // Places seen from afar, on the horizon to the north, unless a wall stands in the way.
  const sighted: { prop: PropDef; if?: Cond[]; look?: string; nouns?: string[]; seen?: string; at: string }[] = [];
  if (!walls.includes('n'))
    for (const a of f.afar ?? []) {
      const at = f.grid[a.at];
      const d = at ? Y - at[1] : 0;
      if (!at || d < 1 || d > a.reach || Math.abs(at[0] - X) > d) continue;
      const x = Math.round(160 + ((at[0] - X) / d) * 120);
      const way = at[0] === X ? 'due north' : at[0] < X ? 'north and west' : 'north and east';
      // Not the same words on every screen: from near, what can be made out; from far, one of several ways of putting it.
      const looks = typeof a.look === 'string' ? [a.look] : a.look ?? [];
      const look = d <= 2 && a.near ? a.near : looks.length ? saidAt(looks, X, Y) : undefined;
      sighted.push({ prop: { t: 'far', x, y: hz + 4, v: a.v, r: d, seed: mix(X, Y, 7) % 900 }, if: a.if, look: look?.replace('{way}', way), nouns: a.nouns, seen: a.seen?.replace('{way}', way), at: a.at });
    }
  // And the great landmarks, which stand up over whatever is between.
  if (!walls.includes('n') && !valley)
    for (const g of greatsNear(c, X, Y, AFAR)) {
      const d = Y - g.Y;
      if (d < 1 || Math.abs(g.X - X) > d || great || bandOf(c, g.X, g.Y) !== bandOf(c, X, Y)) continue;
      const seen = `${g.def.far[0].toUpperCase()}${g.def.far.slice(1)}, ${d > 1 ? 'some way off ' : ''}${g.X === X ? 'to the north' : g.X < X ? 'to the north-west' : 'to the north-east'}.`;
      sighted.push({ prop: { t: 'far', x: Math.round(160 + ((g.X - X) / d) * 120), y: hz + 4, v: g.id, r: d, seed: mix(X, Y, 7) % 900 }, nouns: [g.def.nouns[0]], seen, at: wildId(g.X, g.Y) });
    }
  const clear = (x: number, y: number, r: number): boolean => x - r > 14 && x + r < 306 && Math.abs(x - 160) > 16 + r && (y < 124 || y > 150);
  // The way down into a vault is placed first, so that nothing else is put where it must stand.
  const wayAt = vault ? spotForWay(c, vault, X, Y, walkTop) : null;
  const onWay = (x: number, y: number, r: number): boolean => !!wayAt && Math.abs(wayAt[0] - x) < r + vault!.def.way!.r + 6 && Math.abs(wayAt[1] - y) < 18;
  const crowded = (x: number, y: number, r: number): boolean => onWay(x, y, r) || props.some((p) => Math.abs(p.x - x) < r + 12 && Math.abs(p.y - y) < 10);
  const place = (t: string, y0: number, y1: number, r: number, more: Partial<PropDef> = {}): PropDef | null => {
    for (let k = 0; k < 8; k++) {
      const x = Math.round(20 + roll() * 280);
      const y = Math.round(y0 + roll() * (y1 - y0));
      if (clear(x, y, r) && !crowded(x, y, r)) {
        const p: PropDef = { t, x, y, seed: Math.floor(roll() * 900), ...more };
        props.push(p);
        return p;
      }
    }
    return null;
  };
  const scatter = (t: string, count: number, y0: number, y1: number, r: number, more: () => Partial<PropDef>): void => {
    for (let k = 0; k < count; k++) place(t, y0, y1, r, more());
  };
  const pines = (count: number): void => scatter('pine', count, walkTop + 3, 121, 6, () => ({ h: 48 + Math.floor(roll() * 44) }));
  const boulders = (count: number): void => scatter('boulder', count, 152, 164, 10, () => ({ r: 6 + Math.floor(roll() * 6) }));
  /** A free spot in the foreground for something small. */
  const spot = (): [number, number] | null => {
    for (let k = 0; k < 6; k++) {
      const x = Math.round(roll() < 0.5 ? 40 + roll() * 90 : 190 + roll() * 90);
      const y = Math.round(152 + roll() * 10);
      if (!onWay(x, y, 10) && !props.some((p) => Math.abs(p.x - x) < 20 && Math.abs(p.y - y) < 10) && !things.some((t) => Math.abs(t.x - x) < 24 && Math.abs(t.y - y) < 10)) return [x, y];
    }
    return null;
  };

  const text = f.text[biome as Biome] ?? f.text.crags;
  const things: ThingDef[] = [
    { id: 'snow', nouns: ['snow', 'ground'], x: 160, y: 140, reach: 400, look: pick(text.snow ?? f.text.snow) },
    { id: 'sky', nouns: ['mountain', 'sky'], x: 160, y: 100, reach: 400, look: pick(text.sky ?? f.text.sky) },
  ];
  const rules: Rule[] = [
    { enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }, { score: 1, id: `seen.${id}` }] },
    // The valley is still on everybody's map; the first step off it is the first step beyond.
    ...(valley ? [] : [{ enter: true, if: [{ not: { flag: 'hint.wild' } }], do: [{ set: 'hint.wild' }, { note: f.text.firstStep }] } as Rule]),
  ];
  if (road) things.push({ id: 'path', nouns: ['path'], x: 160, y: 136, reach: 400, look: road.says });
  const own = valley?.roads?.[`${X},${Y}`];
  for (const [k, t] of (own?.things ?? []).entries()) things.push({ id: `road${k}`, nouns: t.nouns, x: 160, y: 140, reach: 400, look: t.look });
  // What a road of the valley is known for, drawn as its words have it.
  if (own?.layers) layers.push(...own.layers);
  const npcs: NpcDef[] = [];
  const doors: DoorDef[] = [];
  const when: NonNullable<RoomDef['scene']['when']> = [];
  let mark: string = valley ? (ground === 'pines' ? 'wood' : ground) : biome;
  let peaceful = false;
  // Nobody leaves a chest of silver beside a road everybody walks.
  let chest = !bare && roll() < 0.4 && !valley;
  // Reavers who have been carrying things home have somewhere to keep them.
  if (ends && leg!.trail.by === 'folk' && !bare) chest = true;
  const side = roll() < 0.5 ? -1 : 1;

  if (great) {
    // It has one side of the picture, and hardly anything else is let near it.
    peaceful = !great.def.held;
    chest = false;
    mark = `great.${great.id}`;
    const [gx, gy] = greatSpot(great);
    const it: PropDef = { t: great.id, x: gx, y: gy, seed: mix(X, Y, 6311) % 900 };
    const gone: Cond = { flag: `fort.${id}` };
    // Where somebody has it, it flies their colours until they are seen off, and there is nothing to be had until then.
    if (held) {
      when.push({ if: [{ not: gone }], props: [{ ...it, v: 'held' }] }, { if: [gone], props: [it] });
      rules.push({ cleared: true, if: [{ not: gone }], do: [{ set: `fort.${id}` }, { sound: 'quest' }, { score: 5, id: `fort.${id}` }, { note: held.left }] });
    } else props.push(it);
    things.push({
      id: GREAT, nouns: great.def.nouns, x: gx, y: gy + 8, reach: 400, look: great.def.look, try: held ? [] : great.def.try,
      tryWhen: [...(great.def.use.view || great.def.use.every === 1 ? [] : [{ if: [great.def.use.every ? { not: { due: `great.${id}` } } : { flag: `great.${id}` }], try: [] }]), ...(held ? [{ if: [gone], try: great.def.try }] : [])],
    });
    for (let k = 0; k < 3 && !bare; k++) {
      const x = gx < 160 ? 306 - k * 34 - Math.floor(roll() * 16) : 14 + k * 34 + Math.floor(roll() * 16);
      if (k < 1 + roll() * 2.5) props.push({ t: 'pine', x, y: walkTop + 6 + Math.floor(roll() * 20), h: 44 + Math.floor(roll() * 40), seed: Math.floor(roll() * 900) });
    }
  } else if (!bare) {
    if (valley) {
      if (ground === 'pines') {
        pines(5 + Math.floor(roll() * 3));
        boulders(1 + Math.floor(roll() * 2));
      } else if (ground === 'mere') {
        pines(2 + Math.floor(roll() * 3));
        boulders(Math.floor(roll() * 2));
        things.push({ id: 'mere', nouns: ['tarn', 'water'], x: 160, y: 156, reach: 400, look: f.text.pond });
      } else {
        pines(Math.floor(roll() * 3));
        boulders(1 + Math.floor(roll() * 2));
      }
    } else if (biome === 'pines') {
      mark = 'wood';
      pines(6 + Math.floor(roll() * 3));
      boulders(1 + Math.floor(roll() * 3));
    } else if (biome === 'open') {
      pines(Math.floor(roll() * 2));
      boulders(1 + Math.floor(roll() * 3));
    } else if (biome === 'mere') {
      pines(2 + Math.floor(roll() * 3));
      boulders(1 + Math.floor(roll() * 2));
      things.push({ id: 'mere', nouns: ['tarn', 'water'], x: 160, y: 156, reach: 400, look: f.text.pond });
    } else if (biome === 'ruin') {
      // Where there is a way down of another kind, there is no tower over a vault as well.
      const tower = roll() < 0.5 && !vault ? place('tower', 118, 122, 28, { w: 46, h: 84 + Math.floor(roll() * 26) }) : null;
      mark = tower ? 'tower' : 'stone';
      if (tower) {
        // Under every such tower is the vault it was built to guard.
        things.push({ id: 'ruin', nouns: ['tower', 'door', 'arch', 'undercroft', 'hatch'], x: tower.x, y: tower.y + 4, reach: 400, look: `${f.text.tower} ${f.text.stair}` });
        doors.push({ x0: tower.x - 6, y0: tower.y + 3, x1: tower.x + 6, y1: tower.y + 5, to: cryptId(X, Y), x: 60, y: 126, dir: 'right' });
        rules.push({ on: ['climb tower', 'climb', 'enter crag'], do: [{ say: f.text.stairWalk }] });
        rules.push({ on: DOWNWARD, do: [{ cmd: 'enter tower' }] });
        // What is under it may have broken out into the open air, close by its foot.
        const plan = towerPlan(c, X, Y);
        const out = plan?.def.outlet;
        const k = out ? plan!.rooms.indexOf(out.piece) : -1;
        if (out && k >= 0) {
          const [hx, hy] = [tower.x + (tower.x < 160 ? 34 : -34), tower.y + 5];
          const open = plan!.fill(out.open, { room: vaultRoomId(X, Y, k) });
          when.push({ if: open, props: [{ ...out.prop, x: hx, y: hy }] });
          things.push({ id: 'outlet', nouns: ['breach', 'hole'], x: hx, y: hy + 3, reach: 400, look: out.look, try: ['go into the hole'], if: open });
          doors.push({ x0: hx - 7, y0: hy, x1: hx + 7, y1: hy + 2, to: vaultRoomId(X, Y, k), x: out.x, y: 118, dir: 'down', if: open });
        }
      }
      else {
        const a = place('stone', 116, 122, 8, { h: 40 + Math.floor(roll() * 16), v: pick(['a', 'b', 'c']) });
        place('stone', 114, 122, 8, { h: 30 + Math.floor(roll() * 14), v: pick(['a', 'b', 'c']) });
        if (a) things.push({ id: 'stones', nouns: ['menhir', 'rune'], x: a.x, y: a.y + 4, reach: 400, look: f.text.stones });
      }
      const wall = roll() < 0.7 ? place('wall', 116, 122, 30, { w: 44 + Math.floor(roll() * 24), h: 20 + Math.floor(roll() * 12) }) : null;
      if (wall) things.push({ id: 'wall', nouns: ['inscription'], x: wall.x, y: wall.y + 4, reach: 400, look: f.text.wall });
      pines(2 + Math.floor(roll() * 3));
      boulders(1 + Math.floor(roll() * 3));
    } else if (biome === 'camp') {
      // A camp is its tents: where the dice find no room for one, it stands to one side.
      const second = { t: 'tent', x: 160 + side * 88, y: 119, seed: mix(X, Y, 4111) % 900, w: 44 };
      const tent = place('tent', 116, 122, 26, { w: 44 }) ?? (props.push(second), second);
      place('tent', 114, 122, 22, { w: 38 });
      const fire = place('campfire', 154, 160, 12);
      // Under a wall to the south the foreground is rock: the fire is on this side of it, before the tents.
      if (fire && walls.includes('s')) [fire.x, fire.y] = [Math.round(tent.x + (tent.x < 160 ? 40 : -40)), 126];
      if (tent) things.push({ id: 'tents', nouns: ['tent', 'hearth', 'ash'], x: tent.x, y: tent.y + 4, reach: 400, look: f.text.tents });
      pines(2 + Math.floor(roll() * 3));
      boulders(1 + Math.floor(roll() * 2));
    } else if (biome === 'crags') {
      mark = 'crag';
      const big = (): Partial<PropDef> => ({ w: 58 + Math.floor(roll() * 26), h: 44 + Math.floor(roll() * 26) });
      // Crags are what the place is called for: if the back of the picture has no room for one, it stands nearer.
      const first = place('crag', 116, 122, 34, big()) ?? place('crag', 112, 123, 26, big()) ?? place('crag', 110, 123, 18, big());
      place('crag', 114, 122, 26, { w: 40 + Math.floor(roll() * 20), h: 30 + Math.floor(roll() * 20) });
      if (roll() < 0.5) place('crag', 114, 120, 20, { w: 30 + Math.floor(roll() * 12), h: 22 + Math.floor(roll() * 14) });
      if (first) things.push({ id: 'crags', nouns: ['crag', 'boulder'], x: first.x, y: first.y + 4, reach: 400, look: f.text.crag });
      pines(1 + Math.floor(roll() * 2));
      boulders(2 + Math.floor(roll() * 3));
    } else if (biome === 'deadwood') {
      mark = 'dead';
      scatter('deadtree', 5 + Math.floor(roll() * 4), walkTop + 3, 121, 5, () => ({ h: 40 + Math.floor(roll() * 34) }));
      scatter('deadtree', 1 + Math.floor(roll() * 2), 154, 164, 5, () => ({ h: 34 + Math.floor(roll() * 20) }));
      boulders(1 + Math.floor(roll() * 2));
    } else if (biome === 'shrine') {
      // A ring of stones to one side, with a cairn among them. Nothing hostile comes here.
      peaceful = true;
      chest = false;
      const cx = 160 + side * 78;
      [-36, -18, 18, 36].forEach((dx, i) => props.push({ t: 'stone', x: cx + dx, y: 117 + (i % 2) * 4, h: 26 + Math.floor(roll() * 12), v: pick(['a', 'b', 'c']), seed: Math.floor(roll() * 900) }));
      props.push({ t: 'cairn', x: cx, y: 121, seed: Math.floor(roll() * 900) });
      things.push({ id: 'shrine', nouns: ['shrine', 'menhir', 'rune', 'cairn', 'bead'], x: cx, y: 126, reach: 40, try: ['pray'], look: f.text.shrineLook });
      rules.push(
        { on: ['pray', 'pray *', 'pet shrine', 'pet menhir', 'pet rune', 'read rune', 'read menhir', 'read shrine'], if: [{ near: 'shrine', d: 54 }], do: [{ run: 'bless', arg: id }] },
        { on: ['pray', 'pray *'], do: [{ say: f.text.shrineFar }] },
        { on: ['take shrine', 'take work', 'take treasure', 'take cairn'], do: [{ say: f.text.shrineTake }] },
        { on: ['leave', 'drop', 'use', 'give'].flatMap((v) => [`${v} work`, `${v} work *`]), if: [{ near: 'shrine', d: 54 }, { gold: 1 }], do: [{ gold: -1 }, { sound: 'take' }, { say: f.text.shrineGive }] },
      );
      pines(2 + Math.floor(roll() * 3));
    } else if (biome === 'pass') {
      // The one way through the wall for miles, and somebody standing in it.
      mark = 'crag';
      chest = false;
      boulders(2 + Math.floor(roll() * 2));
      const trees = Math.floor(roll() * 2);
      pines(crossingAt(c, X, Y)?.bare ? 0 : trees);
    } else if (biome === 'steading') {
      // A lone hut. Either somebody lives here and trades, or nobody does and something has moved in.
      const w = 62 + Math.floor(roll() * 14);
      const cx = 160 + side * (62 + Math.floor(roll() * 30));
      const y = 118;
      const who = Object.entries(homes(c)).find(([, at]) => at[0] === X && at[1] === Y)?.[0] ?? null;
      // Smoke only where somebody lives to make it: or where the player has made it theirs, and keeps a fire.
      const hutAt = { x: cx - (w >> 1), y, w };
      const home = !who && !!f.home;
      const lit: Cond = { house: 'burns', of: id };
      if (home) {
        when.push({ if: [{ not: lit }], props: [{ t: 'hall', ...hutAt, v: 'cold' }] }, { if: [lit], props: [{ t: 'hall', ...hutAt }] });
        // The hole in its roof, and how it was mended, if it is the player's.
        when.push({ if: [mine(id), { not: { house: 'roof', of: id } }], props: [{ t: 'roofgap', ...hutAt }] }, { if: [mine(id), { house: 'roof', of: id }], props: [{ t: 'roofpatch', ...hutAt }] });
        rules.push({ on: GO_IN, if: [{ quiet: true }], do: [{ run: 'house', arg: 'in' }] }, claimRule);
        doors.push(houseDoor(c, X, Y, hutAt.x + Math.round(w * 0.42) + 8, y, { if: [{ quiet: true }], locked: f.home!.text.enterBusy }));
      } else props.push({ t: 'hall', ...hutAt, ...(who ? {} : { v: 'cold' }) });
      props.push({ t: 'woodpile', x: cx + (side < 0 ? -(w >> 1) - 40 : (w >> 1) + 4), y: y + 1 });
      props.push({ t: 'barrel', x: cx + (side < 0 ? (w >> 1) + 6 : -(w >> 1) - 8), y: y + 3 });
      peaceful = !!who;
      chest = !who;
      const away = who ? f.folkAway?.[who] : undefined;
      if (who) npcs.push({ char: who, x: cx, y: 134, wander: [cx - 26, 130, cx + 26, 140], ...(away ? { if: [{ any: away.map((w) => ({ not: w })) }] } : {}) });
      const hw = f.home?.text;
      things.push({
        id: 'hut', nouns: ['hut', 'hall', 'door', 'roof', 'smoke'], x: cx, y: y + 4, reach: 400, look: who ? f.text.hutLived : [f.text.hutEmpty].flat()[mix(X, Y, c.frontier!.seed, 1219) % [f.text.hutEmpty].flat().length],
        ...(home && hw ? {
          lookWhen: [{ if: [mine(id), lit], look: hw.hutLit }, { if: [mine(id)], look: hw.hutCold }],
          try: ['go inside', 'claim the hut'], tryWhen: [{ if: [mine(id)], try: ['go inside'] }],
        } : {}),
      });
      if (!who) rules.push({ on: ['knock door', 'knock hut', 'knock hall', 'knock'], do: [{ say: f.text.hutKnock }] });
      rules.push({ on: ['open door', 'knock door', 'enter hut', 'enter hall', 'enter door'], do: [{ say: who ? f.text.hutDoorLived : home && hw ? hw.enterBusy : saidAt(f.text.hutDoorEmpty, X, Y) }] });
      pines(2 + Math.floor(roll() * 3));
    }
  }
  if (own?.props) props.push(...own.props);
  // Now and then, somebody's or something's prints across the snow: whoever passed this way, and
  // which way they were going. Drawn from the cell's own numbers, apart from everything else.
  const tr = stream(mix(X, Y, f.seed, 733));
  // Only small things leave prints that go nowhere in particular: whatever else crosses the snow is on a trail.
  if (!bare && !valley && !hold && !sight && !theirs && !leg && f.text.prints && tr() < 0.18 && biome !== 'shrine') {
    const kinds = Object.keys(f.text.prints);
    const kind = kinds[Math.floor(tr() * kinds.length)];
    const [ya, yb] = [walkTop + 14 + Math.floor(tr() * 20), 150 + Math.floor(tr() * 24)];
    const flip = tr() < 0.5;
    const mid: [number, number] = flip ? [150, Math.round((ya + yb) / 2) + 6] : [170, Math.round((ya + yb) / 2) - 4];
    const seed = Math.floor(tr() * 900);
    // An owl's: a hare's prints that stop in the middle of open snow, between the marks of two wings.
    if (kind === 'owl') {
      layers.push({ t: 'prints', v: 'hare', seed, pts: [flip ? [-4, ya] : [326, yb], mid] });
      layers.push({ t: 'prints', v: 'wings', seed, pts: [mid, flip ? [-4, ya] : [326, yb]] });
    } else layers.push({ t: 'prints', v: kind, seed, pts: flip ? [[-4, ya], mid, [326, yb]] : [[-4, yb], mid, [326, ya]] });
    const says = f.text.prints[kind];
    things.push({ id: 'prints', nouns: ['tracks'], x: 160, y: 150, reach: 400, look: says[Math.floor(tr() * says.length)] });
  }
  // The wall of a march, along whichever sides it closes; a pass leaves a gap in it.
  for (const w of walls) props.push({ t: 'scarp', x: 160, y: w === 'n' ? walkTop + 9 : w === 's' ? 167 : 124, v: w, w: edgeOf(c, X, Y, w) === 'pass' ? 46 : 0, seed: mix(X, Y, 'nsew'.indexOf(w)) % 900 });
  if (walls.length && f.text.scarp) {
    const sx = walls.includes('e') ? 306 : walls.includes('w') ? 14 : 160;
    const sy = walls.includes('s') ? 160 : walls.includes('n') ? walkTop + 6 : 134;
    // "Wall" is the word for an inscription, the way the vocabulary has it, but under a march it means the march.
    things.push({ id: 'scarp', nouns: ['scarp', 'inscription'], x: sx, y: sy, reach: 400, look: (walls.some((w) => edgeOf(c, X, Y, w) === 'pass') && f.text.scarpLookPass) || f.text.scarpLook || String(f.text.scarp).replace('%s', WAY[walls[0]]) });
    rules.push({ on: ['climb scarp', 'climb inscription', 'climb mountain', 'climb', 'climb boulder', 'climb crag'], do: [{ say: f.text.scarpClimb ?? f.text.scarpLook ?? '' }] });
  }
  if (great?.def.nouns.includes('tree')) {
    // (Anybody who says "the tree" here means that one.)
  } else if (biome !== 'deadwood' || bare) things.push({ id: 'trees', nouns: ['tree'], x: 160, y: 110, reach: 400, look: pick(text.trees ?? f.text.trees) });
  else things.push({ id: 'trees', nouns: ['tree'], x: 160, y: 110, reach: 400, look: f.text.deadtrees });
  // Trees in the foreground frame the picture and block nothing: their feet are below the foot of
  // the picture, so that nobody walking along its edge, or off it, is caught on one.
  // Not where the wall of a march stands, which wants to be seen, nor in front of one.
  for (const x of [4 + Math.floor(roll() * 20), 296 + Math.floor(roll() * 20)])
    if (roll() < 0.75) {
      const tree: PropDef = { t: biome === 'deadwood' && !bare ? 'deadtree' : 'pine', x, y: 203 + Math.floor(roll() * 8), h: 86 + Math.floor(roll() * 30), seed: Math.floor(roll() * 900) };
      if (!walls.includes(x < 160 ? 'w' : 'e') && !walls.includes('s') && !(great && x < 160 === greatSpot(great)[0] < 160)) props.push(tree);
    }

  // What lives here. Further out, more of it, and tougher.
  // Inside each wall, and along its foot, nothing is tougher than that march allows.
  const march = f.marches && bandOf(c, X, Y) < f.marches.rings.length ? bandOf(c, X, Y) : -1;
  const inside = march === 0;
  const cap = march >= 0 ? (f.marches?.within?.[march] ?? Infinity) : Infinity;
  const tier = (n: number): number => Math.min(n - 1, Math.ceil(level / 2), cap);
  const deadRoad = !bare && onDeadRoad(c, X, Y) ? f.deadRoad! : null;
  // Under the last wall the dead stand at the foot of it, as far as they can go, and nothing else is there.
  const atWall = !!deadRoad && f.northWall !== undefined && deadRoad.side === 'n' && zoneAt(c, X, Y - 1) === BEYOND;
  const tiers = deadRoad ? deadRoad.life : f.life[biome] ?? [[]];
  const { kinds, most } = held ? { kinds: heldBy(c, great!), most: Infinity } : deadRoad ? { kinds: tiers[tier(tiers.length)], most: Infinity } : company(c, biome, X, Y, tiers[tier(tiers.length)], tier(tiers.length) === tiers.length - 1);
  // On a valley road, by day, there is one at most, and as often nothing; by night, nothing at all.
  // The roads straight into the middle of the valley are kept clear altogether.
  const quiet = valley && Math.abs(X) + Math.abs(Y) <= (valley.quiet ?? 0);
  // Much of the wild has nothing living in it, more of it near home than far out. Drawn from the
  // cell's own numbers, apart from everything else, so a place's look does not hang on it.
  const still = stream(mix(X, Y, f.seed, 211));
  const q = f.quiet;
  const odds = deadRoad ? (atWall ? 1 : deadRoad.quiet) : !q ? 0 : (q.odds[biome] ?? 0) * (1 - (1 - q.far) * Math.min(1, Math.max(0, depth - 1) / Math.max(1, q.farDepth - 1)));
  // The country right round some places is let alone, so that the way to them is open ground.
  const round = (q?.round ?? []).some((at) => { const g = f.grid[at]; return !!g && Math.abs(g[0] - X) + Math.abs(g[1] - Y) === 1; });
  const empty = !valley && !hold && !held && !!q && (still() < odds || round || atWall);
  // How many would live here: drawn even where none do, so the rest of the place comes out the same.
  const might = held ? kinds.length : peaceful || quiet || !kinds.length ? 0 : valley ? (roll() < 0.5 ? 1 : 0) : Math.min(4, 1 + (roll() < 0.5 ? 1 : 0) + Math.floor(level / 3));
  const crowd = march >= 0 ? (f.marches?.crowd?.[march] ?? Infinity) : Infinity;
  const count = held ? might : empty || hold ? 0 : Math.min(might, crowd, most, deadRoad?.most ?? Infinity);
  const spawns: SpawnDef[] = [];
  for (let k = 0; k < might; k++) {
    const s: SpawnDef = { id: `${id}:${k}`, kind: kinds[k % kinds.length], x: Math.round(70 + roll() * 180), y: Math.round(128 + roll() * 18), ...(held ? { if: [{ not: { flag: `fort.${id}` } }] } : { respawn: f.respawn ?? 3000 }), level, ...(valley ? { when: 'day' as const } : {}) };
    if (k < count) spawns.push(s);
  }
  // What lives out here keeps to its own: a kill, a den, a camp, a roof. It warns anybody who
  // comes near, and lets by anybody who goes round; it comes only for somebody who comes on, or
  // strikes it. The dead are another matter: they have their own road. Drawn from the cell's own
  // numbers, apart from everything else, so that a place's look does not hang on it.
  // Nothing living makes its home along the foot of a march's wall: the strip of ground under it is
  // the way everybody goes to the passes, too narrow to go round anybody keeping it, and whoever
  // holds the passes does not share it.
  if (walls.length && !hold) for (let k = spawns.length - 1; k >= 0; k--) if (!c.enemies[spawns[k].kind]?.undead && c.enemies[spawns[k].kind]?.ai !== 'prey') spawns.splice(k, 1);
  // A bear shares its ground with nobody, and wolves know better than to ask. Whichever was here first has it, as keeperAt says.
  const packs = (sp: SpawnDef): boolean => c.enemies[sp.kind]?.spec.body === 'wolf';
  const first = spawns.find((sp) => sp.kind === 'bear' || packs(sp));
  if (first) for (let k = spawns.length - 1; k >= 0; k--) if (packs(first) ? spawns[k].kind === 'bear' : packs(spawns[k])) spawns.splice(k, 1);
  const dwellers = spawns.filter((sp) => !c.enemies[sp.kind]?.undead && c.enemies[sp.kind]?.ai !== 'prey');
  // Where the ground keeper's den holds bones of its own, the country's other bones keep away from it.
  let remains = false;
  // Whoever keeps it goes home when the winter ends.
  let left = false;
  // Where whatever keeps this ground has it, for a trail that ends here.
  let keptAt: [number, number] | null = null;
  if (dwellers.length && f.keep) {
    const kr = stream(mix(X, Y, f.seed, 517));
    const fire = props.find((p) => p.t === 'campfire');
    const [cx, cy] = held ? [greatSpot(great!)[0] + (greatSpot(great!)[0] < 160 ? 44 : -44), 136] : fire && biome === 'camp' ? [fire.x, fire.y - 10] : [dwellers[0].x, dwellers[0].y];
    keptAt = [cx, cy];
    const beasts = dwellers.every((sp) => c.enemies[sp.kind]?.spec.body && c.enemies[sp.kind]!.spec.body !== 'human');
    const den = beasts && dwellers.some((sp) => sp.kind === 'bear');
    const far = countryAt(c, X, Y) ? f.farther?.keep : undefined;
    const by = biome === 'steading' ? 'roof' : biome === 'camp' ? 'camp' : 'ruin';
    const all = beasts ? (den ? f.keep.den : f.keep.kill) : (far ?? f.keep)[by];
    // A warning that speaks of a bow is given only where one of them has one.
    const bow = dwellers.some((sp) => c.enemies[sp.kind]?.ai === 'archer');
    const fit = all.filter((w) => bow || !/\b(bow|arrow)\b/.test(w));
    // Nor is one that speaks of several, by one alone.
    const alone = fit.filter((w) => !/^Wolves|\bone of them\b/.test(w));
    const ways = dwellers.length > 1 || !alone.length ? fit : alone;
    const drawn = kr();
    const warn = held?.warn ?? (far && !beasts ? saidAt(ways, X, Y) : ways[Math.floor(drawn * ways.length)]);
    // Further out, some beasts do not wait to be come near. (Never those with a name of their own to be sent after, nor by a sight.)
    const odds = f.marches?.hunts ?? [];
    const hunts = beasts && !sight && stream(mix(X, Y, f.seed, 523))() < (odds[Math.min(odds.length - 1, bandOf(c, X, Y))] ?? 0);
    dwellers.forEach((sp, k) => {
      if (hunts) sp.hunts = fitFor(c, X, Y) + KNOWN;
      sp.x = Math.round(Math.max(30, Math.min(290, cx + (k === 0 ? 0 : (k % 2 ? -1 : 1) * (12 + 6 * k)))));
      sp.y = Math.round(Math.max(walkTop + 10, Math.min(168, cy + (k === 0 ? 0 : (k % 2 ? 4 : -4)))));
      sp.post = beasts ? 36 : 52;
      sp.warn = warn;
      // Wolves that keep company with a bear are keeping its ground, not a kill.
      if (den && f.text.denKeeps) sp.keeps = f.text.denKeeps;
      // Paid, or led off with meat, they are gone until this comes round.
      if (c.enemies[sp.kind]?.leaves) sp.if = [...(sp.if ?? []), { due: `left.${id}` }];
    });
    // Beyond the wall, no loose rock is left where whoever goes round them would have to squeeze by it.
    if (countryAt(c, X, Y)) for (const p of props.filter((q) => q.t === 'boulder' && q.y > cy + 12 && Math.abs(q.x - cx) < 60)) props.splice(props.indexOf(p), 1);
    // Some who had only been out here because of the winter go home when it ends.
    if (!beasts && f.gone && !held && !sight?.life && kr() < f.gone.odds) {
      left = true;
      dwellers.forEach((sp) => (sp.if = [...(sp.if ?? []), ...f.gone!.if.map((x): Cond => ({ not: x }))]));
      // Their fire goes out behind them.
      if (fire && biome === 'camp') {
        props.splice(props.indexOf(fire), 1);
        when.push({ if: [{ any: f.gone.if.map((x): Cond => ({ not: x })) }], props: [fire] }, { if: f.gone.if, props: [{ ...fire, v: 'ash' }] });
      }
    }
    // A kill is left lying where it was made, to be looked at, whoever is keeping it; and what is
    // left on it can be had, by somebody who has seen off whatever was keeping it.
    if (beasts && !den && f.text.kill) {
      things.push({ id: 'kill', nouns: ['carcass'], x: cx - 4, y: Math.min(170, cy + 8), reach: 34, icon: 'bones', look: f.text.kill });
      if (f.text.killTake) {
        const TAKE = ['take carcass', 'take venison', 'skin carcass', 'chop carcass', 'eat carcass', 'take venison carcass', 'skin', 'chop'];
        rules.push(
          { on: TAKE, if: [{ flag: `meat.${id}` }], do: [{ say: f.text.killTaken ?? f.text.killTake }] },
          { on: TAKE, if: [{ near: 'kill', d: 40 }, { calm: false }], do: [{ say: f.text.killBusy ?? f.text.killTake }] },
          { on: TAKE, if: [{ near: 'kill', d: 40 }], do: [{ set: `meat.${id}` }, { give: 'venison' }, { sound: 'take' }, { say: f.text.killTake }] },
        );
      }
    }
    // A bear drags home more than deer.
    if (den && f.text.den) {
      remains = true;
      const silver = 10 + level * 4 + Math.floor(kr() * 8);
      things.push({ id: 'remains', nouns: ['bones'], x: cx + 6, y: Math.min(170, cy + 8), reach: 34, icon: 'bones', try: ['search the bones'], look: f.text.den, lookWhen: [{ if: [{ flag: `den.${id}` }], look: f.text.denEmpty ?? f.text.den }], tryWhen: [{ if: [{ flag: `den.${id}` }], try: [] }] });
      const SEARCH = ['look bones', 'take bones', 'open bones', 'pet bones'];
      rules.push(
        { on: SEARCH, if: [{ flag: `den.${id}` }], do: [{ say: f.text.denEmpty ?? f.text.den }] },
        { on: SEARCH, if: [{ near: 'remains', d: 40 }, { calm: false }], do: [{ say: f.text.killBusy ?? f.text.den }] },
        {
          on: SEARCH, if: [{ near: 'remains', d: 40 }],
          do: [{ set: `den.${id}` }, { gold: silver }, { sound: 'take' }, { score: 3, id: `den.${id}` }, { say: (f.text.denSearch ?? '').replaceAll('{purse}', String(silver)) }, { chance: 0.5, do: [{ give: 'potion', took: 'And a red draught, in a pocket the bear did not find.' }] }],
        },
      );
    }
  }

  // A pass is held instead by whatever holds it, and once they are beaten they stay beaten.
  if (hold) {
    const cross = hold.cross;
    const band = hold.band;
    const way = WAY[out!];
    const open = { flag: `pass.${id}` };
    const shut: Cond = { not: open };
    // They stand across the gap, between the player and the way out (or where the place has them).
    const [gx, gy] = out === 'e' ? [250, 134] : out === 'w' ? [70, 134] : out === 'n' ? [160, walkTop + 24] : [160, 140];
    // The one who asks for the toll speaks for the rest.
    const asks = hold.toll?.keeper ? band.indexOf('bandit') : -1;
    band.forEach((kind, k) => {
      if (k === asks) kind = hold.toll!.keeper!;
      const off = (k - (band.length - 1) / 2) * 16;
      // (North and south, the gap is no wider than three of them: the rest stand in a row behind, and nobody is left with their back to the rock.)
      const back = Math.max(0, band.length - 3);
      const [row, i] = k < back ? [back, k] : [band.length - back, k - back];
      const [x, y]: [number, number] = cross?.at?.[k] ?? (out === 'e' || out === 'w' ? [gx + (k % 2 ? -14 : 0) * (out === 'e' ? 1 : -1), gy + off * 0.7] : [gx + (i - (row - 1) / 2) * 13, gy + (k < back ? 6 : -4 + (i % 2) * 2) * (out === 'n' ? -1 : 1)]);
      // Where they only keep their own ground beside the way, they are gone round, as anywhere in the wild.
      if (cross?.kept) {
        spawns.push({ id: `${id}:hold${k}`, kind, x: Math.round(x), y: Math.round(y), level: level + 1, respawn: f.respawn ?? 3000, post: cross.kept.post ?? 30, warn: cross.kept.warn, keeps: cross.kept.keeps });
        return;
      }
      // Across a gap to the north or south, they keep to it: whoever walks in from the far side of
      // the picture is not rushed from both hands at once, and can choose which of them to go at.
      // At a way through the first wall they keep to it whichever way it goes, so that anybody can
      // come up to what is there (a book, a fire, a cask) and talk, without being set on.
      const keeps = cross?.keeps ?? f.text.hold;
      spawns.push({ id: `${id}:hold${k}`, kind, x: Math.round(x), y: Math.round(y), level: level + 1, if: [shut], ...(out === 'n' || out === 's' || cross ? { post: 36, ...(keeps ? { keeps } : {}) } : {}), ...(cross?.warn ? { warn: cross.warn } : {}), ...(cross?.lies ? { lies: true } : {}) });
    });
    const [tx, ty] = out === 'e' ? [300, 134] : out === 'w' ? [20, 134] : out === 'n' ? [160, walkTop + 4] : [160, 160];
    const toll = hold.toll;
    const let_ = { flag: `let.${id}` };
    things.push({
      id: 'gap', nouns: ['gap'], x: tx, y: ty, reach: 400, look: hold.look.replace('%s', way),
      lookWhen: [...(cross?.left ? [{ if: cross.left.if, look: cross.left.look.replace('%s', way) }] : []), ...(cross?.let ? [{ if: [let_], look: cross.let.replace('%s', way) }] : []), { if: [open], look: hold.beaten.replace('%s', way) }],
      ...(toll ? { try: [toll.offer], tryWhen: [{ if: [open], try: [] }] } : {}),
    });
    // A crossing made by hand: what is to be seen there, who is there, and its own rules, first.
    if (cross) {
      props.push(...(cross.props ?? []));
      when.push(...(cross.when ?? []));
      things.push(...(cross.things ?? []));
      npcs.push(...(cross.npcs ?? []));
      rules.unshift(...(cross.rules ?? []));
      // Whoever only keeps ground beside the way does not hold it: it is open to whoever has come by it.
      if (cross.kept) rules.push({ enter: true, if: [shut], do: [{ set: `pass.${id}` }, { set: `let.${id}` }] });
    }
    // Some give it up of their own accord, when the reason for holding it is gone.
    if (hold.thaw) rules.push({ enter: true, if: [shut, ...hold.thaw.if], do: [{ run: 'letBy', arg: hold.thaw.let ? id : `${id}:gone` }, ...(hold.thaw.do ?? []), { say: String(hold.thaw.say) }] });
    // Whoever holds a pass for what can be taken off travellers will take it as a toll, and let them by.
    if (toll) {
      rules.push({ on: toll.on, if: [shut, { quiet: false }], do: [{ run: 'payToll', arg: id }] });
      // What they take instead of silver, handed over in any words: "give the wood to her", "put the wood on the fire".
      for (const g of toll.goods ?? []) {
        const ns = (c.items[g]?.nouns ?? [g]).join('|');
        rules.push({ on: [`give ${ns}`, `give ${ns} *`, `give * ${ns}`, `drop ${ns}`, `drop ${ns} hearth`, `use ${ns} hearth`, `use ${ns} *`, `light hearth ${ns}`], if: [shut, { quiet: false }, { has: g }], do: [{ run: 'payToll', arg: `${id}:goods` }] });
      }
      // What they will say to anything else put to them, and the one thing that gets anybody through for nothing.
      for (const a of toll.answers ?? []) rules.push({ on: a.on, if: [shut, { quiet: false }, ...(a.if ?? [])], do: [{ say: a.say }, ...(a.do ?? []), ...(a.free ? [{ run: 'payToll', arg: `${id}:free` }] : [])] });
      // Whoever speaks to them is told the price.
      rules.push({ on: ['talk bandit', 'talk reaver', 'ask bandit', 'ask reaver', 'ask bandit *', 'ask reaver *'], if: [shut, { quiet: false }], do: [{ run: 'payToll', arg: `${id}:ask` }] });
    }
    // What they leave in the picture, between them and the gap, off to one side of the way through.
    const [mx, my] = out === 'e' ? [276, 124] : out === 'w' ? [44, 124] : out === 'n' ? [118, walkTop + 16] : [148, 160];
    // Their fire, which is ash once nobody holds the way.
    if (hold.mark === 'fire') {
      when.push({ if: [shut], props: [{ t: 'campfire', x: mx, y: my }] }, { if: [{ not: shut }], props: [{ t: 'campfire', x: mx, y: my, v: 'ash' }] });
      things.push({ id: 'theirs', nouns: ['hearth', 'ash'], x: mx, y: my, reach: 400, look: c.drawn?.campfire?.look ?? '', lookWhen: [{ if: [{ not: shut }], look: f.text.theirAsh ?? '' }] });
    }
    else if (hold.mark === 'bones') things.push({ id: 'den', nouns: ['bones'], x: mx, y: my, reach: 40, icon: 'bones', look: 'Bones, cracked for the marrow, and trodden into the snow with the blood of whatever they were.' });
    rules.push({ on: ['enter gap', 'climb gap', 'enter'], do: [{ say: `It is the way ${way}: walk on through it, if they let you.` }] });
    rules.push({ cleared: true, if: [shut], do: [{ set: `pass.${id}` }, { sound: 'quest' }, { score: 5, id: `pass.${id}` }, { run: 'passWon', arg: hold.open }] });
  }

  // By day there may be game, for anyone with a bow and the patience to use it.
  const game = f.game?.[biome];
  const rare = f.rareGame && depth >= f.rareGame.minDepth && roll() < f.rareGame.odds ? f.rareGame.kind : null;
  if (game && !bare && roll() < 0.45 && !deadRoad && !great) {
    const it: SpawnDef = { id: `${id}:game`, kind: rare ?? game, x: Math.round(roll() < 0.5 ? 50 + roll() * 60 : 210 + roll() * 60), y: Math.round(130 + roll() * 26), respawn: 4000, when: 'day' };
    // (None of it grazes under the noses of wolves, or of a bear.)
    if (!dwellers.some((sp) => ['wolf', 'bear'].includes(c.enemies[sp.kind]?.spec.body ?? ''))) spawns.push(it);
  }

  // After dark, something else is abroad as well.
  const night = f.life.night;
  // Where nothing lives by day, something may still pass through by night; and where the dead
  // are by day, more of them by night. The living and the dead do not keep company: where
  // something living is, it is alone with whatever comes after dark. On the dead's own road
  // there are no more of them by night than by day: they are always on it.
  const living = spawns.some((sp) => sp.when !== 'day' && !c.enemies[sp.kind]?.undead);
  const dark = (count > 0 && !living && !deadRoad) || (empty && still() < 0.3 && !atWall);
  if (might && night?.length && !valley) {
    const abroad = night[tier(night.length)];
    if (abroad.length) {
      const s: SpawnDef = { id: `${id}:night`, kind: pick(abroad), x: Math.round(70 + roll() * 180), y: Math.round(128 + roll() * 18), respawn: f.respawn ?? 3000, level, when: 'night', if: f.nightIf };
      if (dark && !hold) spawns.push(s);
    }
  }

  // Anything that has made this place its own.
  for (const h of f.haunts ?? []) {
    const at = lair(c, h.kind);
    if (at && at[0] === X && at[1] === Y) spawns.push({ id: `${id}:${h.kind}`, kind: h.kind, x: 160, y: 136, if: h.if });
  }

  const exits: RoomDef['exits'] = {};
  const shut: RoomDef['shut'] = {};
  for (const way of ['n', 's', 'e', 'w'] as Side[]) {
    const [x, y] = [X + STEP[way][0], Y + STEP[way][1]];
    const hand = handAt(c, x, y);
    // Nobody climbs the wall of a march.
    if (edgeOf(c, X, Y, way) === 'wall') continue;
    // A hand-made neighbour is only joined where it has a gate facing this way.
    if (!hand) exits[way] = wildId(x, y);
    else if (f.gates[hand]?.includes(BACK[way])) exits[way] = hand;
    // What shuts it on that side shuts it on this.
    else if (c.rooms[hand]?.shut?.[BACK[way]]) shut[way] = c.rooms[hand].shut![BACK[way]];
  }

  if (sight) {
    const at = spot() ?? [side < 0 ? 70 : 250, 158];
    if (sight.prop) props.push({ ...sight.prop, x: at[0], y: at[1] });
    for (const w of sight.when ?? []) when.push({ if: w.if, props: [{ ...w.prop, x: at[0], y: at[1] }] });
    things.push({ reach: 34, ...sight.thing, id: sight.id, x: at[0], y: at[1] + 2 });
    for (const r of sight.rules ?? [])
      rules.push({ ...r, do: r.do.map((e) => ('spawn' in e ? { ...e, x: at[0] + e.x, y: at[1] + e.y, level: e.level ?? level + 1 } : e)) });
    if (sight.life) {
      spawns.length = 0;
      for (const s of sight.life) spawns.push({ ...s, id: `${id}:${s.id}`, x: Math.max(20, Math.min(300, at[0] + s.x)), y: Math.max(walkTop + 8, Math.min(170, at[1] + s.y)), level: s.level ?? level });
    }
  }

  // At the foot of the last wall, the dead who walked as far as they could, standing with their
  // faces to the rock; once they walk no more, sitting where they stood.
  if (atWall && f.text.wallDead) {
    const top = walkTop + 12;
    const stood: PropDef[] = [];
    const wr = stream(mix(X, Y, f.seed, 401));
    for (let x = 26 + Math.floor(wr() * 10); x < 296; x += 11 + Math.floor(wr() * 9)) {
      if (wr() < 0.18) continue;
      stood.push({ t: 'folk', x, y: top + Math.floor(wr() * 5), seed: f.text.wallDead.seed, v: 'idle-up' });
    }
    const rest = c.rest ?? [];
    when.push({ if: rest.length ? [{ any: rest.map((r) => ({ not: r })) }] : [], props: stood });
    if (rest.length) when.push({ if: rest, props: stood.map((p) => ({ ...p, v: 'sit-up' })) });
    things.push({ id: 'walldead', nouns: f.text.wallDead.nouns, x: 160, y: top + 2, reach: 400, look: f.text.wallDead.look, ...(rest.length ? { lookWhen: [{ if: rest, look: f.text.wallDead.rested }] } : {}) });
    const w = f.text.wallDead;
    rules.push(
      ...(rest.length ? [{ on: w.word, if: rest, do: [{ say: w.saidRested }] }, { on: [...w.on, 'bury', 'bury *'], if: rest, do: [{ say: w.restedTry }] }] : []),
      { on: w.word, do: [{ say: w.said }] },
      { on: w.on, do: [{ say: w.tried }] },
      { enter: true, do: [{ set: 'seen.walldead' }] },
    );
  }

  // Now and then, a small problem made of the world's own rules (see placeFind). Which one is
  // known before the small things are laid out, so that a chest of silver does not stand beside
  // another box that answers to the same name.
  // Where people's trail ends, it is always the same one, whichever attempt this is, even the bare one.
  const fledEnd = ends && leg!.trail.by === 'fled';
  // Where a creature's trail ends, its ground is what is found there.
  const finding = (bare && (!fledEnd || attempt > 5)) || (ends && !fledEnd) || valley || sight || hold || vault || great ? null : chooseFind(c, X, Y, biome, depth, fledEnd ? 0 : attempt);
  const boxed = !!finding?.def.thing.nouns.includes('chest');

  // Small things to find.
  if (!bare && !great) {
    // A waymark: a cairn that points the way home.
    if ((biome === 'open' && roll() < 0.6) || (biome === 'crags' && roll() < 0.3)) {
      const at = spot();
      if (at) {
        props.push({ t: 'cairn', x: at[0], y: at[1], v: 'pole', seed: Math.floor(roll() * 900) });
        const says = byPlace(f.text.waymark, mix(X, Y, f.seed, 4503)).replaceAll('%s', COMPASS(-X, -Y));
        things.push({ id: 'waymark', nouns: ['cairn'], x: at[0], y: at[1] + 3, reach: 34, try: ['look cairn'], look: says });
        rules.push(
          { on: ['look bow', 'look inn', 'read cairn', 'follow cairn', 'follow bow', 'follow'], do: [{ say: says }] },
          { on: ['use menhir', 'use boulder', 'use cairn', 'give menhir', 'give boulder', 'give menhir cairn', 'use menhir cairn', 'use boulder cairn'], if: [{ near: 'waymark', d: 44 }], do: [{ score: 1, id: `waymark.${id}` }, { say: f.text.waymarkStone }] },
        );
      }
    }
    if (chest) {
      const at = spot();
      if (at) {
        const silver = 6 + level * 4 + Math.floor(roll() * 6);
        // Where somebody keeps their own ground it is their chest; anywhere else, one left behind.
        // Of the ways each can be told, the place's own.
        const theirs = spawns.some((s) => s.post) && !!f.text.chestKept?.length && !!f.text.chestKeptOpen?.length;
        const one = (v: string | string[]): string => (Array.isArray(v) ? v[mix(X, Y, f.seed, 4501) % v.length] : v);
        const [chestLook, chestOpen] = theirs ? [one(f.text.chestKept!), one(f.text.chestKeptOpen!)] : [one(f.text.chest), one(f.text.chestOpen)];
        // One left behind is a rare thing; and what is in either is more often something to use than silver.
        const lies = !boxed && (theirs || (ends && leg!.trail.by === 'folk') || mix(X, Y, f.seed, 4531) % 100 < 45);
        const own = goodsAt(c, X, Y, 4543);
        const goods = own ?? (f.stores?.length && mix(X, Y, f.seed, 4537) % 100 < 82 ? f.stores[mix(X, Y, f.seed, 4543) % f.stores.length] : null);
        const coins = goods ? Math.ceil(silver / (own ? 2 : 3)) : silver;
        const opens = goods ? f.text.chestGoods!.replace('%g', goods.say).replaceAll('%s', String(coins)) : chestOpen.replaceAll('%s', String(silver));
        if (lies) things.push({ id: 'cache', nouns: ['chest'], x: at[0], y: at[1], reach: 28, icon: 'chest', try: ['open chest'], tryWhen: [{ if: [{ flag: `loot.${id}` }], try: [] }], look: chestLook, lookWhen: [{ if: [{ flag: `loot.${id}` }], look: f.text.chestEmpty }] });
        if (lies) rules.push(
          { on: ['open chest', 'take chest'], if: [{ flag: `loot.${id}` }], do: [{ say: f.text.chestEmpty }] },
          {
            on: ['open chest', 'take chest'], if: [{ near: 'cache' }],
            do: [{ set: `loot.${id}` }, { gold: coins }, ...(goods?.give ?? []).map(([item, n]): Effect => ({ give: item, n })), { sound: 'take' }, { score: 3, id: `loot.${id}` }, { say: opens }, { chance: 0.35, do: [{ give: 'potion', took: 'And a red draught, still sealed.' }] }],
          },
          { on: ['open chest', 'take chest'], do: [{ say: 'You are not close enough.' }] },
        );
      }
    }
    if ((ground === 'pines' || ground === 'deadwood' || ground === 'mere') && f.herb && roll() < 0.45) {
      const at = spot();
      if (at) things.push({ id: 'herb', nouns: ['herb'], x: at[0], y: at[1], reach: 26, icon: c.brew?.plants[f.herb]?.icon ?? 'herb', take: f.herb, takeSay: f.text.herbTake, look: byPlace(f.text.herb, mix(X, Y, f.seed, 4505)), ...(c.brew ? { regrow: c.brew.regrow } : {}) });
    }
    if ((biome === 'open' || biome === 'crags' || biome === 'ruin') && roll() < 0.35 && !remains) {
      const at = spot();
      if (at) {
        const silver = 3 + level * 3 + Math.floor(roll() * 5);
        things.push({ id: 'bones', nouns: ['bones'], x: at[0], y: at[1], reach: 28, icon: 'bones', try: ['search bones'], tryWhen: [{ if: [{ flag: `bones.${id}` }], try: [] }], look: byPlace(f.text.bones, mix(X, Y, f.seed, 4507)) });
        rules.push(
          { on: ['look bones', 'take bones', 'open bones', 'pet bones'], if: [{ flag: `bones.${id}` }], do: [{ say: f.text.bonesEmpty }] },
          {
            on: ['look bones', 'take bones', 'open bones', 'pet bones'], if: [{ near: 'bones' }],
            do: [{ set: `bones.${id}` }, { gold: silver }, { sound: 'take' }, { score: 2, id: `bones.${id}` }, { say: f.text.bonesSearch.replaceAll('%s', String(silver)) }, { chance: 0.25, do: [{ give: 'potion', took: 'And a red draught, frozen but whole.' }] }],
          },
        );
      }
    }
  }

  // It goes where nothing else stands, placed after everything else so that nothing moves for it.
  const found = finding ? placeFind(c, finding, level, layers, props, things, clear) : vault && wayAt ? placeWay(c, vault, X, Y, wayAt, doors) : null;
  if (vault?.def.way) rules.push({ on: DOWNWARD, if: vault.fill(vault.def.way.open), do: [{ cmd: `enter ${vault.def.way.thing.nouns[0]}` }] });
  if (vault?.def.mark) mark = vault.def.mark;
  if (found) {
    const { def, at, fill } = found;
    if (def.prop) props.push({ ...def.prop, x: at[0], y: at[1] });
    for (const w of def.when ?? []) when.push({ if: fill(w.if), props: [{ ...w.prop, x: at[0], y: at[1] }] });
    things.push({ reach: 34, ...fill(def.thing), id: def.id, x: at[0], y: at[1] + 2 });
    rules.push(...fill(def.rules).map((r) => ({ ...r, find: true })));
  }

  // A trail across this place, or the end of one: drawn, read, and followed.
  let trailSeen = '';
  const trailTold = leg ? trailOf(c, leg, ends ? dwellers.map((d) => d.kind) : null) : null;
  if (leg && trailTold) {
    const { fill, count, company } = trailTold;
    // Of the ways the same thing can be told, this place's own.
    const one = (v: Told | undefined): string | undefined => (Array.isArray(v) ? v[mix(X, Y, f.seed, 9213) % v.length] : v);
    const w = { ...trailTold.w, old: one(trailTold.w.old)!, start: one(trailTold.w.start), seen: saidAt(trailTold.w.seen, X, Y), endSeen: saidAt(trailTold.w.endSeen, X, Y) };
    const tr = stream(mix(X, Y, f.seed, 9203));
    const last = leg.trail.cells.length - 1;
    const by = leg.trail.by;
    const goal = by === 'fled' ? (found && found.def.id === leg.trail.kind ? found.at : null) : keptAt;
    // Where it can first be made out: well back from the side it goes out by.
    const away = (r: number): number => Math.round(r);
    const start: [number, number] =
      leg.to === 'e' ? [away(40 + tr() * 80), away(126 + tr() * 34)] :
      leg.to === 'w' ? [away(200 + tr() * 80), away(126 + tr() * 34)] :
      leg.to === 'n' ? [away(60 + tr() * 200), away(150 + tr() * 16)] :
      [away(60 + tr() * 200), away(walkTop + 8 + tr() * 20)];
    const a = leg.from ? crossing(c, X, Y, leg.from, walkTop) : start;
    const b = leg.to ? crossing(c, X, Y, leg.to, walkTop) : goal ? [goal[0] + (a[0] < goal[0] ? -6 : 6), goal[1]] as [number, number] : [Math.round(100 + tr() * 120), Math.round(132 + tr() * 20)] as [number, number];
    const m: [number, number] = [Math.round((a[0] + b[0]) / 2 + (tr() - 0.5) * 50), Math.round(Math.max(walkTop + 10, Math.min(166, (Math.max(walkTop, Math.min(170, a[1])) + Math.max(walkTop, Math.min(170, b[1]))) / 2 + (tr() - 0.5) * 16)))];
    const across = Math.abs(b[0] - a[0]) > 2 * Math.abs(b[1] - a[1]);
    const kinds = [...w.prints.slice(0, by === 'folk' ? Math.max(1, Math.min(count, w.prints.length)) : w.prints.length), ...(company ? ['paws'] : [])];
    // Side by side: along a side of the picture, apart along that side, so that they meet the next
    // screen's where they cross; in the middle, apart across the way they go.
    const draw = (fade: number): LayerDef[] =>
      kinds.map((v, k) => {
        const off = k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2);
        const shift = ([x, y]: [number, number], side: Side | null): number[] =>
          (side ? side === 'e' || side === 'w' : across) ? [x, y + off * 5] : [x + off * 8, y];
        return { t: 'prints', v, seed: mix(X, Y, k, 9209) % 900, fade, pts: [shift(a, leg.from), shift(m, null), shift(b, leg.to)] };
      });
    if (by === 'fled') layers.push(...draw(1));
    else when.unshift({ if: [{ kept: leg.goal }], layers: draw(0) }, { if: [{ not: { kept: leg.goal } }], layers: draw(1) });
    const reading = ends
      ? goal ? w.end : w.lost ?? w.end
      : [w.read[Math.min(w.read.length - 1, last > 1 ? Math.round((leg.index * (w.read.length - 1)) / (last - 1)) : 0)], leg.index === 0 ? w.start : '', company ? w.company : '', leg.index === last - 1 ? w.near : ''].filter(Boolean).join(' ');
    const fresh = by !== 'fled' && w.fresh ? w.fresh : w.old;
    const FOLLOW = ['follow tracks', 'follow', 'follow wolf', 'follow bear', 'follow bandit', 'follow person', 'follow sledge'];
    things.push({
      id: 'trail', nouns: ['tracks'], x: 160, y: 150, reach: 400, look: fill(ends ? reading : `${reading} ${fresh}`),
      ...(by !== 'fled' && !ends ? { lookWhen: [{ if: [{ not: { kept: leg.goal } }], look: fill(`${reading} ${w.old}`) }] } : {}),
      // At a creature's ground, what made them is there to be seen: nothing more to follow.
      try: ends && by !== 'fled' ? [] : ['follow the tracks'],
    });
    const follow: Rule[] = [];
    // Whoever follows them is told, on each screen they come to, what the prints say there.
    const TRACKING = { set: 'tracking', to: leg.goal };
    const tracking = { flag: 'tracking', is: leg.goal };
    // Following them is practice at it, and the end of them more so.
    const practised = { run: 'tracked', arg: ends ? 14 : 7 };
    // (At the end of people's trail, only where they come to: following them that last way tells the rest.)
    if (ends && by === 'fled' && goal) rules.push({ enter: true, if: [tracking], do: [{ note: fill(w.endSeen) }, practised] });
    else if (ends || by === 'fled') rules.push({ enter: true, if: [tracking], do: [{ say: fill(ends ? reading : `${reading} ${fresh}`) }, practised] });
    else rules.push(
      { enter: true, if: [tracking, { kept: leg.goal }], do: [{ say: fill(`${reading} ${fresh}`) }, practised] },
      { enter: true, if: [tracking, { not: { kept: leg.goal } }], do: [{ say: fill(`${reading} ${w.old}`) }, practised] },
    );
    if (leg.to) follow.push({ on: FOLLOW, do: [TRACKING, { cmd: `go ${WAY[leg.to]}` }, { note: fill(w.follow) }] });
    else if (by === 'fled' && goal) follow.push({ on: FOLLOW, if: [{ near: found!.def.id, d: 40 }], do: [{ say: fill(w.end) }] }, { on: FOLLOW, do: [{ say: fill(w.end) }] });
    else if (by === 'fled') follow.push({ on: FOLLOW, do: [{ say: fill(w.lost ?? w.end) }] });
    else follow.push({ on: FOLLOW, do: [{ say: fill(w.further ?? w.end) }] });
    const BACKTRACK = ['backtrack', 'backtrack tracks'];
    if (leg.from) follow.push({ on: BACKTRACK, do: [TRACKING, { cmd: `go ${WAY[leg.from]}` }, { note: fill(w.back) }] });
    else follow.push({ on: BACKTRACK, do: [{ say: fill(w.start ?? w.back) }] });
    if (!ends) {
      const AGE = ['age tracks', 'age'];
      if (by === 'fled') follow.push({ on: AGE, do: [{ say: fill(w.old) }] });
      else follow.push({ on: AGE, if: [{ kept: leg.goal }], do: [{ say: fill(fresh) }] }, { on: AGE, do: [{ say: fill(w.old) }] });
      for (const more of w.more ?? []) follow.push({ on: more.on, do: [{ say: fill(more.say) }] });
      if (w.orun) rules.push({ on: 'orun', do: [{ say: fill(w.orun) }] });
    }
    // Before anything else that answers to "follow": a waymark has its own way of saying it.
    rules.unshift(...follow);
    trailSeen = fill(ends ? (goal ? w.endSeen : '') : w.seen);
  }

  // Where the dead walked by day, they are still to be seen once they walk no longer.
  const walker = spawns.find((sp) => sp.when !== 'night' && c.enemies[sp.kind]?.undead);
  const rested = !!(walker && c.rest && f.text.deadRest);
  const deadRestSeen = f.text.deadRestSeen && saidAt(f.text.deadRestSeen, X, Y);
  if (walker && rested) {
    const sat = { t: 'folk', x: walker.x, y: walker.y, seed: f.text.wallDead?.seed ?? 9, v: 'sit-up' };
    when.push({ if: c.rest!, props: [sat] });
    things.push({ id: 'atrest', nouns: f.text.deadRestNouns ?? ['bones'], x: walker.x, y: walker.y, reach: 400, hidden: true, look: f.text.deadRest! });
    rules.push({ enter: true, if: c.rest, do: [{ show: 'atrest' }] });
    if (f.text.wallDead) rules.push({ on: [...f.text.wallDead.on, 'bury', 'bury *'], if: c.rest, do: [{ say: f.text.wallDead.restedTry }] });
  }

  // Said once, at the foot of a wall on its far side, where the country gets harder: not on every screen beyond it.
  const homeward = (w: Side): boolean => (w === 'n' ? Y > 0 : w === 's' ? Y < 0 : w === 'e' ? X < 0 : X > 0);
  const far = level >= 3 && !inside && walls.some((w) => homeward(w) && edgeOf(c, X, Y, w) === 'pass') ? ' ' + saidAt(f.text.deep, X, Y) : '';
  // The walls, as the country round them describes them.
  // In a pass, whoever holds it is description enough.
  const told = hold ? [] : walls;
  const gaps = told.filter((w) => edgeOf(c, X, Y, w) === 'pass');
  // Neighbours along a wall say it in different words, whether it runs straight between them or turns.
  const scarps = typeof f.text.scarp === 'string' ? [f.text.scarp] : f.text.scarp ?? [];
  const scarpSays = scarps.length ? scarps[(((X + 2 * Y) % scarps.length) + scarps.length) % scarps.length] : '';
  const scarp =
    (told.length && scarpSays ? ' ' + scarpSays.replace('%s', listed(told.map((w) => WAY[w]))) : '') +
    (gaps.length && f.text.scarpGap ? ' ' + f.text.scarpGap.replace('%s', listed(gaps.map((w) => WAY[w]))) : '');
  // Where there is no way through here, which way the nearest one lies along the wall, and the
  // nearest the other way along it too, if that is not much further: each told by what can be seen
  // or heard of whoever holds it, and once they are beaten, plainly. Somebody choosing between
  // them knows what each way has in it.
  const throughs = (() => {
    if (gaps.length) return [];
    const found = told.flatMap((w) => waysThrough(c, X, Y, w)).map((t) => ({ ...t, way: bearing(t.at[0] - X, t.at[1] - Y) })).sort((a, b) => a.far - b.far);
    const other = found.find((t) => t.way !== found[0].way && t.far <= found[0].far + 3 && !t.gate && !found[0].gate);
    return found.length ? (other ? [found[0], other] : [found[0]]) : [];
  })();
  const tells = [...throughs, ...(hold ? [] : gaps.map((w) => ({ way: WAY[w], far: 0, at: [X + STEP[w][0], Y + STEP[w][1]] as [number, number], gate: false })))].map((t) => {
    const along = `${t.far === 1 ? 'close by ' : t.far >= 4 ? 'a long way ' : ''}to the ${t.way}`;
    const keeper = t.gate ? null : holdAt(c, t.at[0], t.at[1]);
    const toward = t.gate ? f.text.scarpGate ?? '' : keeper?.far ?? '';
    return {
      toward: toward ? ' ' + toward.replace('%s', along) : '',
      flag: keeper ? `pass.${wildId(t.at[0], t.at[1])}` : '',
      // (A gap in this very wall has been told already.)
      opened: keeper && t.far && f.text.scarpWay ? ' ' + f.text.scarpWay.replace('%s', along) : '',
    };
  });
  // The ways told, as things stand: those in `open` have been opened.
  const wayText = (open: string[] = []): string => tells.map((t) => (t.flag && open.includes(t.flag) ? t.opened : t.toward)).join('');
  // Every combination of the ways told having been opened, the most first.
  const flags = tells.map((t) => t.flag).filter(Boolean);
  const openings = flags.length === 2 ? [flags, [flags[0]], [flags[1]]] : flags.length ? [flags] : [];
  // A name is drawn here as it always was, so that the same numbers follow; the place's name is
  // given out by nameAt, so that no two places near each other share one.
  placeName(pick(text.first), text.second, pick);
  const drawn = pick(text.look);
  const byHand = valley?.roads?.[`${X},${Y}`];
  const opening = great?.def.opens ?? byHand?.look ?? hold?.cross?.opening ?? (valley ? drawn : openingAt(c, X, Y));
  // On the dead's road, what the snow says of who went this way; under the last wall, who is still there.
  const trail = deadRoad && f.text.deadRoad?.length ? ' ' + saidAt(f.text.deadRoad, X, Y) : '';
  const standing = atWall && f.text.wallDead ? ' ' + f.text.wallDead.seen : '';
  // What can be seen a long way off, to the north.
  const afar = sighted.filter((a) => a.look && !a.if).map((a) => ' ' + a.look).join('');
  const describe = (way: string, beaten: boolean | string = false, still = standing): string =>
    `${opening}${afar}${hold ? ' ' + (typeof beaten === 'string' ? beaten : beaten ? hold.beaten : hold.look).replace('%s', WAY[out!]) : ''}${sight ? ' ' + sight.seen : ''}${deadRoad ? '' : far}${atWall ? '' : trail}${road ? ' ' + road.says : ''}${scarp}${way}${still}`;
  const look = describe(wayText());
  // Whatever else is drawn large enough to be looked at answers when it is. Added last, so that
  // nothing placed earlier moves for it.
  const at = (t: string): PropDef | undefined => props.find((p) => p.t === t);
  const has = (noun: string): boolean => things.some((t) => t.nouns.includes(noun));
  // What is seen far off answers to its name, from here: the dead tree on the skyline, the smoke.
  for (const [k, a] of sighted.entries())
    if (a.nouns && a.seen && !a.nouns.some(has)) {
      const twin = sighted.find((b, j) => j !== k && b.nouns?.join() === a.nouns!.join() && b.seen);
      things.push({ id: `far.${a.nouns[0]}`, nouns: a.nouns, x: a.prop.x, y: hz + 4, reach: 400, sight: a.at, look: a.if ? twin?.seen ?? a.seen : a.seen, ...(a.if && twin ? { lookWhen: [{ if: a.if, look: a.seen }] } : {}) });
    }
  const boulder = at('boulder');
  if (boulder && !has('boulder') && f.text.boulders) things.push({ id: 'boulders', nouns: ['boulder'], x: boulder.x, y: boulder.y, reach: 400, look: f.text.boulders });
  if (trodden && !has('path') && f.text.trodden) things.push({ id: 'path', nouns: ['path'], x: 160, y: 138, reach: 400, look: f.text.trodden });
  if (theirs && f.text.deadTrack) {
    things.push({ id: 'path', nouns: ['path', 'tracks'], x: 160, y: 150, reach: 400, look: f.text.deadTrack[0] });
    rules.push({ on: ['follow', 'follow *'], do: [{ say: f.text.deadTrack[1] }] });
  }
  const pile = biome === 'steading' && at('woodpile');
  if (pile && f.text.woodpile) things.push({ id: 'woodpile', nouns: ['woodpile'], x: pile.x + 16, y: pile.y, ...(npcs.length ? { reach: 400, look: f.text.woodpile } : { reach: 56, try: ['take wood'], look: f.text.woodpileLeft ?? f.text.woodpile }) });
  const barrel = biome === 'steading' && at('barrel');
  if (barrel && f.text.barrel) things.push({ id: 'barrel', nouns: ['barrel'], x: barrel.x, y: barrel.y, reach: 400, look: f.text.barrel });
  const isSet = (fl: string[]): Cond[] => fl.map((flag) => ({ flag }));
  const lookWhen: LookWhen[] = [
    ...(atWall && f.text.wallDead && c.rest?.length ? [{ if: c.rest, look: describe(wayText(), false, ' ' + f.text.wallDead.restedSeen) }] : []),
    ...(rested && deadRestSeen ? openings.map((o) => ({ if: [...c.rest!, ...isSet(o)], look: `${describe(wayText(o))} ${deadRestSeen}` })) : []),
    ...(rested && deadRestSeen ? [{ if: c.rest!, look: `${look} ${deadRestSeen}` }] : []),
    ...(left && biome === 'camp' && !bare ? [{ if: [...f.gone!.if, { quiet: true } as Cond], look: f.gone!.look }] : []),
    ...(biome === 'camp' && !bare ? [{ if: [{ quiet: true }], look: saidAt(f.text.campQuiet, X, Y) }] : []),
    ...openings.map((o) => ({ if: isSet(o), look: describe(wayText(o)) })),
    ...(hold?.cross?.left ? [{ if: hold.cross.left.if, look: describe('', hold.cross.left.look) }] : []),
    ...(hold?.cross?.let ? [{ if: [{ flag: `let.${id}` }], look: describe('', hold.cross.let) }] : []),
    ...(hold ? [{ if: [{ flag: `pass.${id}` }], look: describe('', true) }] : []),
  ];
  // A runeword said where nothing else answers it, and nothing hostile is about, does to the
  // country what it would do: the same words every time in the same place.
  for (const [verb, says] of Object.entries(f.wordSays?.[ground] ?? {}))
    if (says.length) rules.push({ on: verb, if: [{ quiet: true }], do: [{ say: says[mix(X, Y, f.seed, 4409 + verb.charCodeAt(0)) % says.length] }] });

  // What has been found here is part of how the place looks, as it now stands.
  if (found) {
    const { def, fill } = found;
    const seen = fill(saidAt(def.seen, X, Y));
    const states = (def.seenWhen ?? []).map((w) => ({ if: fill(w.if), seen: fill(w.seen) }));
    const plain = lookWhen.splice(0);
    for (const st of states) {
      for (const e of plain) lookWhen.push({ if: [...st.if, ...e.if], look: `${e.look} ${st.seen}` });
      lookWhen.push({ if: st.if, look: `${look} ${st.seen}` });
    }
    for (const e of plain) lookWhen.push({ if: e.if, look: `${e.look} ${seen}` });
  }
  // Asked after where there is nothing to read.
  if (!things.some((t) => t.nouns.includes('tracks')) && f.text.noTracks) rules.push({ on: ['look tracks', 'follow tracks', 'age tracks', 'backtrack'], do: [{ say: f.text.noTracks }] });
  // Last, so that nothing placed earlier moves for them.
  for (const a of sighted) a.if ? when.push({ if: a.if, props: [a.prop] }) : props.push(a.prop);
  return {
    id,
    name: sight ? sight.name : nameAt(c, X, Y),
    music: valley ? valley.music : peaceful ? f.calm : empty && q ? q.music : f.music,
    mark,
    ...(valley || peaceful ? { haven: true } : {}),
    ...(hold && out && !hold.cross?.kept ? { holds: { [out]: hold.held }, slips: { [out]: hold.slip } } : {}),
    // The prints, last: at the end of a trail they come to whatever was found there.
    look: `${found ? `${look} ${found.fill(saidAt(found.def.seen, X, Y))}` : look}${trailSeen ? ' ' + trailSeen : ''}`,
    ...(lookWhen.length ? { lookWhen: trailSeen ? lookWhen.map((e) => ({ ...e, look: `${e.look} ${trailSeen}` })) : lookWhen } : {}),
    scene: { kind: 'outdoor', horizon: hz, walkTop, layers, props, ...(when.length ? { when } : {}) },
    ...(afar ? { afar } : {}),
    ...(trailSeen ? { printsSeen: ' ' + trailSeen } : {}),
    exits,
    ...(Object.keys(shut).length ? { shut } : {}),
    doors,
    things,
    npcs,
    // Whatever kept a hut the player has since made theirs does not come back to it.
    spawns: doors.some((d) => d.to === homeId(X, Y)) ? spawns.map((sp) => ({ ...sp, if: [...(sp.if ?? []), { not: mine(id) }] })) : spawns,
    rules,
    ...(hold?.cross?.asides ? { asides: hold.cross.asides } : {}),
  };
}

/**
 * Which of the finds, if any, stands in a cell, and where; and how its words are filled in there
 * (see FindDef). Drawn from the cell's own dice for finds, never from the ones the rest of the cell
 * is made from.
 */
export function chooseFind(c: Content, X: number, Y: number, biome: string, depth: number, attempt: number): { def: FindDef; roll: () => number; id: string } | null {
  const f = c.frontier!;
  // Where there is a way down, that is what is found there.
  if (vaultAt(c, X, Y)) return null;
  const roll = stream(mix(X, Y, f.seed, 6151 + attempt));
  const fits = (f.finds ?? []).filter((d) => d.biomes.includes(biome) && depth >= (d.minDepth ?? 1));
  if (!fits.length) return null;
  // One roll decides whether there is anything, and which of those that suit the place.
  const odds = fits.reduce((sum, d) => sum + d.odds, 0);
  let r = roll() * Math.max(1, odds);
  const def = fits.find((d) => (r -= d.odds) < 0);
  return def ? { def, roll, id: wildId(X, Y) } : null;
}

/** What is put by in this place, if it is in one of the far countries: that country's own. */
function goodsAt(c: Content, X: number, Y: number, salt: number): { give: [string, number][]; say: string } | null {
  const look = countryAt(c, X, Y)?.look;
  const list = look && c.frontier!.farther?.goods[look];
  return list ? list[mix(X, Y, c.frontier!.seed, salt) % list.length] : null;
}

/** ...and how a find that has it in it is told of there. A box that is broken open has half of the first thing left in it, and the rest comes of mending it. */
function farWords(c: Content, X: number, Y: number, id: string): Record<string, string> {
  const goods = goodsAt(c, X, Y, 4549);
  const looks = goods && c.frontier!.farther!.boxes[id]?.[countryAt(c, X, Y)!.look!];
  if (!goods || !looks) return {};
  const said = (list: [string, number][]): string => list.filter(([, n]) => n > 0).map(([item, n]) => `${item}*${n}`).join(' ');
  const [[first, n], ...more] = goods.give;
  const half = Math.ceil(n / 2);
  const silver = id === 'store' ? '' : ' silver*{half}';
  return {
    look: saidAt(looks, X, Y), take: said(goods.give) + silver, takeHalf: said([[first, half]]), half_: 'some of it', takeRest: said([[first, n - half], ...more]) + silver, rest_: 'the rest of it',
    inside: `${silver ? 'Inside' : 'Under them'}: ${goods.say}.${silver && ' Below that is {half} silver.'}`, holds: goods.say, orun: `${goods.say[0].toUpperCase()}${goods.say.slice(1)}.`,
  };
}

function placeFind(
  c: Content, chosen: { def: FindDef; roll: () => number; id: string }, level: number,
  layers: LayerDef[], props: PropDef[], things: ThingDef[], clear: (x: number, y: number, r: number) => boolean,
): { def: FindDef; at: [number, number]; fill: <T>(v: T) => T } | null {
  const f = c.frontier!;
  const { def, roll, id } = chosen;
  // Two things answering to the same name would be one too many.
  if (def.thing.nouns.some((n) => things.some((t) => t.nouns.includes(n) && (t.reach ?? 30) < 100))) return null;
  const free = (x: number, y: number, r: number): boolean =>
    !props.some((p) => Math.abs(p.x - x) < r + 12 && Math.abs(p.y - y) < 10) && !things.some((t) => (t.reach ?? 30) < 100 && Math.abs(t.x - x) < r + 16 && Math.abs(t.y - y) < 12);
  let at: [number, number] | null = null;
  for (let k = 0; k < 16 && !at; k++) {
    if (def.at === 'ice') {
      const ice = layers.find((l) => l.t === 'ice') as (LayerDef & { x: number; y: number; rx: number }) | undefined;
      if (!ice) return null;
      const x = Math.round(ice.x + (roll() - 0.5) * ice.rx * 0.9);
      const y = Math.round(ice.y - 1 + roll() * 3);
      if (Math.abs(x - 160) > 14 && free(x, y, 10)) at = [x, y];
    } else if (def.at === 'tree') {
      const x = Math.round(30 + roll() * 260);
      const y = Math.round(114 + roll() * 7);
      if (clear(x, y, 8) && free(x, y, 8)) at = [x, y];
    } else {
      const x = Math.round(roll() < 0.5 ? 40 + roll() * 90 : 190 + roll() * 90);
      const y = Math.round(152 + roll() * 10);
      if (free(x, y, 10)) at = [x, y];
    }
  }
  if (!at) return null;
  const purse = Math.round((def.purse ?? 0) * (1 + level / 3) + roll() * 4);
  if (def.variants?.length) roll();
  const trinket = f.trinkets?.length ? f.trinkets[Math.floor(roll() * f.trinkets.length)] : '';
  const words: Record<string, string> = {
    ...dealt(def.id, def.variants, def.spares?.length ? { ...def.spare, ...def.spares[mix(...parseWild(id)!, 4549) % def.spares.length] } : def.spare), ...farWords(c, ...parseWild(id)!, def.id), here: id, purse: String(purse), half: String(Math.floor(purse / 2)),
    ...(trinket ? { trinket, trinketName: withArticle(c.items[trinket]?.name ?? trinket) } : {}),
  };
  // A variant's words may themselves hold words to fill in ("{purse} silver"): one more pass does them.
  const once = (s: string): string => s.replace(/\{(\w+)\}/g, (all, k: string) => words[k] ?? all);
  const text = (s: string): string => once(once(s));
  // Silver is counted in purses only where it is given: in what a rule does, not what it asks.
  const fill = <T>(v: T, given = false): T => {
    if (typeof v === 'string') return text(v) as T;
    if (Array.isArray(v)) return v.map((x) => fill(x, given)) as T;
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) out[k] = given && k === 'gold' && typeof x === 'number' ? Math.round(purse * x) : fill(x, k === 'do' || (given && k !== 'if'));
      return out as T;
    }
    return v;
  };
  return { def, at, fill };
}

/**
 * The way down into a vault, placed as a find is (and told as one: see VaultDef), with the door
 * down at it that opens once it is found and opened. Drawn from the vault's own dice, so that it
 * stands in the same place whichever attempt at the cell this is.
 */
function spotForWay(c: Content, plan: VaultPlan, X: number, Y: number, walkTop: number): [number, number] {
  const { r, at } = plan.def.way!;
  const roll = stream(mix(X, Y, c.frontier!.seed, 7741));
  // Clear of the edges and of the cross through the middle that keeps every edge in reach.
  const span = Math.max(0, 160 - 16 - r - (14 + r));
  const off = Math.round(roll() * span);
  const x = roll() < 0.5 ? 15 + r + off : 305 - r - off;
  const y = at === 'back' ? Math.round(walkTop + 16 + roll() * Math.max(1, 122 - walkTop - 16)) : Math.round(152 + roll() * 10);
  return [x, y];
}

function placeWay(c: Content, plan: VaultPlan, X: number, Y: number, at: [number, number], doors: DoorDef[]): { def: FindDef; at: [number, number]; fill: <T>(v: T) => T } {
  const way = plan.def.way!;
  const [x, y] = at;
  const def = { ...way, id: plan.def.id, biomes: [], odds: 0 } as unknown as FindDef;
  const [x0, y0, x1, y1] = way.door;
  doors.push({ x0: x + x0, y0: y + y0, x1: x + x1, y1: y + y1, to: vaultRoomId(X, Y, 0), x: 62, y: 128, dir: 'right', if: plan.fill(way.open) });
  return { def, at, fill: plan.fill };
}

/** Where the way on down stands in the vault under a tower. */
const DEEPER = 186;

/** The vault under a ruined tower: dark, guarded, and worth the trouble. */
function crypt(c: Content, X: number, Y: number): RoomDef | undefined {
  const f = c.frontier!;
  const id = cryptId(X, Y);
  const above = roomOf(c, wildId(X, Y));
  const way = above?.doors?.find((d) => d.to === id);
  if (!above || !way) return undefined;
  const roll = stream(mix(X, Y, f.seed, 977));
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)];
  const level = Math.max(0, Math.min(TOUGHEST, depthOf(c, X, Y) - 1));
  const FL = 98;
  // The stair goes on down, into whatever the builders of the tower had under it.
  const deeper = !!towerPlan(c, X, Y);
  const runeX = Math.round(236 + roll() * 50);
  const hoardX = Math.round(256 + roll() * 24);
  const two = roll() < 0.6;
  const props: PropDef[] = [
    { t: 'arch', x: 44, y: FL, w: 30, h: 46 },
    { t: 'niche', x: 92, y: 52, w: 26, h: 20 },
    { t: 'niche', x: 146, y: 52, w: 26, h: 20 },
    ...(roll() < 0.6 && !deeper ? [{ t: 'niche', x: 196, y: 52, w: 26, h: 20 }] : []),
    ...(deeper ? [{ t: 'stairdown', x: DEEPER, y: FL }] : []),
    { t: 'rune', x: runeX, y: 56, h: 22, v: pick(['a', 'b', 'c']) },
    { t: 'pillar', x: Math.round(78 + roll() * 12), y: 110, lit: 1 },
    { t: 'pillar', x: Math.round(214 + roll() * 12), y: 110, lit: -1 },
    { t: 'sarcophagus', x: Math.round(104 + roll() * 20), y: 154, w: 56 },
    ...(two ? [{ t: 'sarcophagus', x: Math.round(184 + roll() * 14), y: 140, w: 56 }] : []),
    { t: 'treasure', x: hoardX, y: 152, r: Math.round(15 + roll() * 7) },
  ];
  // The nearer coffin: the one whose lid VETH throws off.
  const coffin = props.find((p) => p.t === 'sarcophagus')!;
  const tiers = f.life.crypt ?? [[]];
  const kinds = tiers[Math.min(tiers.length - 1, Math.ceil(level / 2))];
  const count = kinds.length ? Math.min(3, 1 + (roll() < 0.6 ? 1 : 0) + Math.floor(level / 4)) : 0;
  const posts: [number, number][] = [[154, 124], [236, 126], [150, 138]];
  // Vaults differ. In some the dead are already up; in some they lie still until the hoard is
  // touched; and some have a flagstone that was laid to be stepped on.
  const ambush = count > 0 && roll() < 0.35;
  const trap = roll() < 0.4;
  const waking: Effect[] = ambush ? [...Array.from({ length: count }, (_, k) => ({ spawn: kinds[k % kinds.length], x: posts[k][0], y: posts[k][1], level })), { say: f.text.cryptWake }] : [];
  const silver = 24 + level * 12 + Math.floor(roll() * 10);
  const lid = 10 + level * 6;
  const text = f.text.crypt;
  // Some hoards hold more than silver. Which, if any, depends on the place, so vaults differ.
  const trinket = f.trinkets?.length && roll() < 0.6 ? f.trinkets[mix(X, Y, f.seed, 5) % f.trinkets.length] : null;
  return {
    id,
    name: placeName(pick(text.first), text.second, pick),
    music: f.under,
    dark: true,
    look: pick(text.look),
    scene: {
      kind: 'indoor', walkTop: 106, ambient: 0.3,
      layers: [{ t: 'stonewall', floor: FL }, { t: 'flagstones', floor: FL }],
      props,
      when: [{ if: [{ flag: `lid.${id}` }], props: [{ ...coffin, v: 'open' }] }],
      lights: [{ x: runeX, y: 56, r: 34, i: 0.7, kind: 'glow' }, { x: 160, y: 126, r: 90, i: 0.5, kind: 'warm' }],
    },
    doors: [
      { x0: 36, y0: 107, x1: 52, y1: 109, to: above.id, x: Math.round((way.x0 + way.x1) / 2), y: way.y1 + 7, dir: 'down', out: true },
      ...(deeper ? [{ x0: DEEPER - 8, y0: 107, x1: DEEPER + 8, y1: 109, to: vaultRoomId(X, Y, 0), x: ARRIVE[0], y: ARRIVE[1], dir: 'right' as const }] : []),
    ],
    things: [
      ...(deeper ? [{ id: 'down', nouns: ['passage'], x: DEEPER, y: 108, reach: 400, look: f.text.cryptDeeper, try: ['go deeper'] }] : []),
      { id: 'hoard', nouns: ['treasure', 'cup'], x: hoardX, y: 154, reach: 40, try: ['take treasure'], look: f.text.cryptTreasure },
      { id: 'rune', nouns: ['rune', 'inscription'], x: runeX, y: 108, reach: 40, try: ['read rune'], look: f.text.cryptRune },
      { id: 'coffins', nouns: ['sarcophagus', 'niche'], x: 124, y: 156, reach: 400, look: f.text.cryptCoffins },
      { id: 'arch', nouns: ['arch', 'door'], x: 44, y: 108, reach: 400, look: f.text.cryptWayOut },
      { id: 'pillars', nouns: ['pillar'], x: 90, y: 112, reach: 400, look: f.text.pillars },
    ],
    spawns: ambush ? [] : Array.from({ length: count }, (_, k) => ({ id: `${id}:${k}`, kind: kinds[k % kinds.length], x: posts[k][0], y: posts[k][1], respawn: 6000, level })),
    zones: trap ? [{ id: 'plate', x0: 196, y0: 116, x1: 214, y1: 124 }] : [],
    rules: [
      { enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }, { score: 2, id: `seen.${id}` }] },
      { on: ['take treasure', 'open treasure'], if: [{ flag: `loot.${id}` }], do: [{ say: f.text.cryptTaken }] },
      {
        on: ['take treasure', 'open treasure'], if: [{ near: 'hoard' }],
        do: [
          { set: `loot.${id}` }, { gold: silver }, { sound: 'take' }, { score: 4, id: `loot.${id}` }, { say: f.text.cryptTake.replaceAll('%s', String(silver)) },
          ...(trinket ? [{ give: trinket }, { say: f.text.cryptTrinket.replace('%s', withArticle(c.items[trinket]?.name ?? trinket)) }] : []),
          ...waking,
          { chance: 0.5, do: [{ give: 'potion', took: 'And a red draught, left as an offering.' }] },
        ],
      },
      { on: ['take treasure', 'open treasure'], do: [{ say: 'You are not close enough.' }] },
      { on: ['read rune', 'pet rune', 'read inscription'], if: [{ flag: `rune.${id}` }], do: [{ say: f.text.cryptReadAgain }] },
      { on: ['read rune', 'pet rune', 'read inscription'], if: [{ near: 'rune' }], do: [{ set: `rune.${id}` }, { run: 'study', arg: 25 }, { sound: 'word' }, { score: 2, id: `rune.${id}` }, { say: f.text.cryptRead }] },
      { on: ['read rune', 'pet rune', 'read inscription'], do: [{ say: 'You are not close enough.' }] },
      ...(deeper ? [{ on: ['enter undercroft', 'enter sky', 'climb undercroft'], do: [{ cmd: 'enter passage' }] } as Rule] : []),
      { on: ['enter', 'climb', 'exits', 'enter arch', 'climb arch', 'enter door'], do: [{ say: deeper ? f.text.stairBoth : f.text.stairBelow }] },
      // A flagstone that ORUN has shown is stepped round; one that has not been seen is stepped on.
      ...(trap && f.text.cryptTrapStep ? [{ zone: 'plate', if: [{ flag: `trap.${id}.seen` }, { not: { flag: `trap.${id}` } }], do: [{ set: `trap.${id}` }, { note: f.text.cryptTrapStep }] } as Rule] : []),
      ...(trap ? [{ zone: 'plate', if: [{ not: { flag: `trap.${id}` } }], do: [{ set: `trap.${id}` }, { sound: 'hurt' }, { hurt: 6 + level * 2, why: f.text.cryptTrap }, { say: f.text.cryptTrap }] } as Rule] : []),
      ...(trap && f.text.cryptTrapSeen ? [{ on: 'orun', if: [{ not: { flag: `trap.${id}` } }], do: [{ set: `trap.${id}.seen` }, { say: f.text.cryptTrapSeen }] } as Rule] : []),
      ...(f.text.cryptOrun ? [{ on: 'orun', do: [{ say: f.text.cryptOrun }] } as Rule] : []),
      // The dead in the coffins keep what was buried with them, unless somebody throws the lid off.
      { on: ['push', 'open', 'take'].flatMap((v) => [`${v} sarcophagus`, `${v} chest`]), do: [{ say: f.text.cryptHeavy }] },
      ...(f.text.cryptLid && kinds.length
        ? [
            { on: 'veth', if: [{ flag: `lid.${id}` }, { quiet: true }], do: [{ say: f.text.cryptLidDone ?? '' }] },
            {
              on: 'veth', if: [{ not: { flag: `lid.${id}` } }, { quiet: true }],
              do: [{ set: `lid.${id}` }, { gold: lid }, { sound: 'take' }, { say: f.text.cryptLid.replaceAll('%s', String(lid)) }, { spawn: kinds[0], x: coffin.x + 22, y: 164, level }],
            },
          ] as Rule[]
        : []),
    ],
  };
}

/** Check that a frontier setup makes sense against the hand-made rooms. */
export function frontierProblems(c: Content): string[] {
  const f = c.frontier;
  if (!f) return [];
  const errs: string[] = [];
  for (const id of Object.keys(f.grid)) c.rooms[id] || errs.push(`frontier: grid names unknown room "${id}"`);
  for (const [id, sides] of Object.entries(f.gates)) {
    if (!f.grid[id]) errs.push(`frontier: gate on "${id}", which is not on the grid`);
    for (const side of sides as Iterable<Side>) {
      if (!STEP[side]) errs.push(`frontier: "${id}" has a gate on side "${side}"`);
      else if (c.rooms[id]?.exits?.[side]) errs.push(`frontier: "${id}" already has a ${side} exit`);
      else if (f.grid[id] && handAt(c, f.grid[id][0] + STEP[side][0], f.grid[id][1] + STEP[side][1])) errs.push(`frontier: the ${side} gate of "${id}" opens onto another hand-made room`);
    }
  }
  if (!c.music[f.music]) errs.push(`frontier: unknown tune "${f.music}"`);
  if (!c.music[f.calm]) errs.push(`frontier: unknown tune "${f.calm}"`);
  if (!c.music[f.under]) errs.push(`frontier: unknown tune "${f.under}"`);
  if (f.herb && !c.items[f.herb]) errs.push(`frontier: unknown item "${f.herb}"`);
  for (const t of f.trinkets ?? []) c.items[t]?.kind === 'trinket' || errs.push(`frontier: "${t}" is not a trinket`);
  for (const [biome, kind] of Object.entries(f.game ?? {})) c.enemies[kind]?.ai === 'prey' || errs.push(`frontier: the game in ${biome} country, "${kind}", is not prey`);
  if (f.rareGame && c.enemies[f.rareGame.kind]?.ai !== 'prey') errs.push(`frontier: the rare game "${f.rareGame.kind}" is not prey`);
  for (const who of f.folk) c.chars[who] || errs.push(`frontier: unknown character "${who}"`);
  for (const h of f.haunts ?? []) {
    c.enemies[h.kind] || errs.push(`frontier: unknown enemy "${h.kind}" has a lair`);
    f.folk.includes(h.near) || errs.push(`frontier: the lair of "${h.kind}" is near "${h.near}", who has no home`);
    f.odds[h.biome] || errs.push(`frontier: the lair of "${h.kind}" is in "${h.biome}" country, which does not exist`);
  }
  for (const biome of Object.keys(f.odds)) {
    if (!(f.text as unknown as Record<string, unknown>)[biome]) errs.push(`frontier: no wording for "${biome}" country`);
    if (!f.life[biome]) errs.push(`frontier: nothing listed as living in "${biome}" country`);
  }
  if (f.valley) {
    if (!c.music[f.valley.music]) errs.push(`frontier: unknown tune "${f.valley.music}" for the valley`);
    for (const ground of Object.keys(f.valley.odds)) ['pines', 'open', 'mere'].includes(ground) || errs.push(`frontier: a valley road cannot run through "${ground}"`);
    for (const id of Object.keys(f.valley.called)) f.grid[id] || errs.push(`frontier: the valley names "${id}", which is not on the grid`);
    if (!f.life.valley) errs.push('frontier: nothing listed as living in the valley');
    if (!f.text.valley) errs.push('frontier: no wording for the valley');
  }
  if (f.quiet) {
    if (!c.music[f.quiet.music]) errs.push(`frontier: unknown tune "${f.quiet.music}" for quiet country`);
    for (const biome of Object.keys(f.quiet.odds)) f.odds[biome] || errs.push(`frontier: quiet odds for "${biome}" country, which does not exist`);
  }
  if (f.marches) {
    const rings = f.marches.rings;
    if (!f.text.pass) errs.push('frontier: marches, but no wording for a pass');
    if (!f.marches.holds.length) errs.push('frontier: marches, but nobody to hold their passes');
    if (rings.some((r, i) => r <= reachOf(c) || (i && r <= rings[i - 1]))) errs.push('frontier: the rings of the marches must lie beyond the valley, nearest first');
    for (const h of f.marches.holds) for (const kind of h.life.flat()) c.enemies[kind] || errs.push(`frontier: unknown enemy "${kind}" holding a pass`);
    for (const [id, at] of Object.entries(f.grid)) {
      // A place made by hand may stand in the wall of a march only as the way through it: with a road of its own out on that side.
      const out = SIDES.filter((side) => edgeOf(c, at[0], at[1], side) !== 'open');
      if (out.length && zoneAt(c, at[0], at[1]) !== BEYOND && !out.some((side) => c.rooms[id]?.exits?.[side])) errs.push(`frontier: "${id}" stands on a march, where its wall would run through it`);
      for (const side of (f.gates[id] ?? '') as Iterable<Side>) if (STEP[side] && edgeOf(c, at[0], at[1], side) === 'wall') errs.push(`frontier: the ${side} gate of "${id}" opens onto the wall of a march`);
    }
  }
  for (const [biome, tiers] of Object.entries(f.life))
    for (const kind of tiers.flat()) c.enemies[kind] || errs.push(`frontier: unknown enemy "${kind}" in ${biome} country`);
  return errs;
}

