// Houses out in the wild that have an inside. Any empty steading there can be gone into, and so can
// a hut the player has built or a roof they have put on for somebody else; and one that nobody wants
// can be made the player's own, and more than one. This file is what the rest of the game has to
// know of them: whose a house is, what has been done to it, and its door. What is behind the door
// (engine/underroof.ts) is fetched with what is under the ground, and is asked for here.
//
// The first steading claimed is home, and its flags are under `home.`; those of every other house
// are under `house.<the room outside it>.`. Which it is is only known as the game is played, so a
// rule asks after a house with { house: … } and not with a flag (see houseTest).
//
//   burns        the tick its fire burns until          wood     armfuls stacked by the hearth
//   done.<work>  work done to it                        has.<item>   put up: true, or the spot it was moved to
//   walls, floor, curtain, …   how it is done up (see HouseUp)       back, shop   rooms built on: 1 framed, 2 done
//   shelf.<n>    what stands on the shelf               name, cloak, smoke.*, mine

import { kindAt, parseWild, roomOf, saidAt, wildId } from './frontier';
import { all } from './rules';
import { settleKeep } from './settle';
import type { Sim } from './sim';
import type { Cond, Content, DoorDef, LayerDef, LightDef, PropDef, RoomDef, Rule, Value } from './types';

type Flags = Record<string, unknown>;
/** The rooms a house can have: the one with the hearth, and those built on to it. */
export type HousePart = '' | 'back' | 'shop';

export const homeId = (x: number, y: number, part: HousePart = ''): string => `home_${x}_${y}${part ? `_${part}` : ''}`;

export function parseHome(id: string): [number, number] | null {
  const m = /^home_(-?\d+)_(-?\d+)(?:_(?:back|shop))?$/.exec(id);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
export const partOf = (id: string): HousePart => (/_(back|shop)$/.exec(id)?.[1] ?? '') as HousePart;

/** The room outside the house a room is in, or null for a room that is in none. */
export function yardOf(id: string): string | null {
  const at = parseHome(id);
  return at && `wild_${at[0]}_${at[1]}`;
}

/** The room outside the player's home, if they have one: the first steading they claimed. */
export const homeAt = (flags: Flags): string | null => (typeof flags['home.at'] === 'string' ? (flags['home.at'] as string) : null);

/** Every house that is the player's, by the room outside it, the first of them first. */
export function houses(flags: Flags): string[] {
  const first = homeAt(flags);
  return [...(first ? [first] : []), ...Object.keys(flags).flatMap((k) => (k.startsWith('house.') && k.endsWith('.mine') && flags[k] ? [k.slice(6, -5)] : []))];
}
/** And every outpost, whether or not it has a house yet (outposts.ts). */
export const holds = (flags: Flags): string[] => [...new Set([...houses(flags), ...Object.keys(flags).flatMap((k) => /^post\.(wild_[^.]+)$/.exec(k)?.[1] ?? [])])];
export const owned = (flags: Flags, wild: string): boolean => flags['home.at'] === wild || !!flags[`house.${wild}.mine`];

/** Where something about a house is kept in the flags. */
export const houseKey = (flags: Flags, wild: string, what: string): string => `${flags['home.at'] === wild ? 'home' : `house.${wild}`}.${what}`;
export const houseFlag = (flags: Flags, wild: string, what: string): Value | undefined => flags[houseKey(flags, wild, what)] as Value | undefined;

/** What the player calls a house of theirs: by the name they gave it, or what any hut of theirs is called. */
export const houseName = (c: Content, flags: Flags, wild: string): string => String(houseFlag(flags, wild, 'name') ?? c.frontier?.home?.name ?? '');

/** The house of the player's own that they are standing in, or null. */
export function houseIn(sim: Sim): string | null {
  const wild = yardOf(sim.state.room);
  return wild && owned(sim.state.flags, wild) ? wild : null;
}
/** The one that is meant by "home": the one they are in, or else the first of them. */
export const hearthOf = (sim: Sim): string | null => houseIn(sim) ?? houses(sim.state.flags)[0] ?? null;

/**
 * The place the player is at, as far as whoever lives at it goes: out of doors, the room; and inside
 * somebody else's house, or one that is nobody's yet, the room outside it. Inside a house of their
 * own there is nobody else to think of, so it is the room itself.
 */
export function placeNow(sim: Sim): string {
  const wild = sim.state.room.startsWith('home_') && yardOf(sim.state.room);
  return wild && !owned(sim.state.flags, wild) ? wild : sim.state.room;
}

/** Is the fire in, in a house? Its own hearth's, or the one lit there for whoever would come to live in it. */
export function houseLit(sim: Sim, wild: string): boolean {
  const f = sim.state.flags;
  return Number(houseFlag(f, wild, 'burns') ?? 0) > sim.state.tick || (!owned(f, wild) && !!f[`back.${wild}.lit`]);
}
/** Is the roof whole? */
export const houseRoofed = (flags: Flags, wild: string): boolean => !!houseFlag(flags, wild, 'done.roof') || (!owned(flags, wild) && !!flags[`back.${wild}.roof`]);

/** Is this room, out in the wild, outside a house that is the player's own? */
export const mine = (wild: string): Cond => ({ house: 'mine', of: wild });

/** The questions the rule language can ask of a house ({ house: … }): of the one the player is in or outside, or `of` any. */
export function houseTest(sim: Sim, c: { house: string; of?: string; min?: number; is?: Value }): boolean {
  const f = sim.state.flags;
  const wild = c.of ?? yardOf(sim.state.room) ?? sim.state.room;
  switch (c.house) {
    case 'any': return houses(f).length > 0;
    case 'mine': return owned(f, wild);
    // Somebody else's, who has come to live in it.
    case 'theirs': return !owned(f, wild) && !!f[`back.${wild}.come`];
    case 'grown': return !owned(f, wild) && !!f[`back.${wild}.grown`];
    case 'lit': return houseLit(sim, wild);
    // Its own hearth burning, whoever lit it, and not one lit to be seen by somebody.
    case 'burns': return Number(houseFlag(f, wild, 'burns') ?? 0) > sim.state.tick;
    case 'roof': return houseRoofed(f, wild);
  }
  const v = houseFlag(f, wild, c.house);
  return c.min !== undefined ? Number(v ?? 0) >= c.min : c.is !== undefined ? v === c.is : !!v;
}

// ---------------------------------------------------------------------------------------------
// The inside, once it has come

/** What is behind the doors (engine/underroof.ts). */
export interface Indoors {
  room: (c: Content, X: number, Y: number, part: HousePart, out: [number, number]) => RoomDef | undefined;
  /** What the player has made of a house, added to the picture of it: inside, and from outside. */
  parts: (sim: Sim, id: string) => { props?: PropDef[]; layers?: LayerDef[]; lights?: LightDef[] }[];
  key: (sim: Sim, id: string) => string;
  /** Is this thing standing in a yard gone, for something built where it stood? */
  gone: (sim: Sim, id: string, p: PropDef) => boolean;
  do: (sim: Sim, what: string, arg: string | undefined) => void;
  line: (sim: Sim, line: string) => boolean;
}
let inside: Indoors | undefined;
export const setIndoors = (i: Indoors): void => void (inside = i);
export const indoorsOf = (c: Content): Indoors | undefined => (c.frontier?.home?.inside ? inside : undefined);

/** The floor line inside. */
export const FL = 96;

/** Where the door out to the yard is, in the back wall of the room with the hearth. */
export const DOOR_X = 88;
/** Which way round the inside of a house is, by where its door is in the yard: so that what is built on at one end of it is at that end from inside as well. */
export const turned = (doorX: number): boolean => doorX < 160;
export function flipped(c: Content, X: number, Y: number): boolean {
  const door = roomOf(c, wildId(X, Y))?.doors?.find((d) => d.to === homeId(X, Y));
  return !!door && turned((door.x0 + door.x1) / 2);
}

/** Where somebody coming in at the door stands, inside. */
export const homeEntry = (flip: boolean): [number, number] => [flip ? 320 - DOOR_X : DOOR_X, FL + 18];

/** A room of a house: `out`, where its door comes out. Before the inside has come it is four walls, and the way out of them. */
export function homeRoom(c: Content, id: string, out: [number, number]): RoomDef | undefined {
  const at = parseHome(id);
  const h = c.frontier?.home;
  if (!at || !h) return undefined;
  const ready = indoorsOf(c);
  if (ready) return ready.room(c, at[0], at[1], partOf(id), out);
  const door = homeEntry(turned(out[0]))[0];
  return {
    id, name: h.name, look: '', scene: { kind: 'indoor', walkTop: 104, layers: [{ t: 'interior', floor: FL, wall: 'log' }], props: [] },
    doors: [{ x0: door - 8, y0: FL + 9, x1: door + 8, y1: FL + 11, to: yardOf(id)!, x: out[0], y: out[1], dir: 'down', out: true }],
  };
}

/** The way into a house from outside, where the door is drawn (`x` its middle, `y` the foot of the wall). */
export function houseDoor(c: Content, X: number, Y: number, x: number, y: number, when: Pick<DoorDef, 'if' | 'locked'>): DoorDef {
  const [ix, iy] = homeEntry(turned(x));
  return { x0: x - 7, y0: y + 3, x1: x + 7, y1: y + 5, to: homeId(X, Y), x: ix, y: iy, dir: 'up', ...when };
}

export const GO_IN = ['enter hut', 'enter hall', 'enter door', 'open door', 'enter', 'enter newhut'];
/** Into a house, by its door. */
export function goInside(sim: Sim, wild: string): void {
  const at = parseWild(wild)!;
  const [x, y] = homeEntry(flipped(sim.content, at[0], at[1]));
  sim.enterRoom(homeId(at[0], at[1]), x, y, 'up');
}

const CLAIM = ['claim', 'claim hut', 'claim hall', 'claim *', 'take hut', 'take hall'];
/** What claiming a house answers to, from the yard or from inside it. */
export const claimRule: Rule = { on: CLAIM, do: [{ run: 'claim' }] };

/** Make the house here the player's own. */
export function claim(sim: Sim): void {
  const c = sim.content;
  const f = sim.state.flags;
  const t = c.frontier!.home!.text;
  const s = c.settle;
  const wild = yardOf(sim.state.room) ?? sim.state.room;
  const at = parseWild(wild);
  if (!at) return sim.say(t.claimBusy);
  if (owned(f, wild)) return sim.say(t.claimMine);
  if (!all(sim, [{ quiet: true }, { not: { kept: wild } }])) return sim.say(t.claimBusy);
  if (f[`back.${wild}.come`]) return sim.say(s!.words.theirs);
  if (f[`back.${wild}.lit`]) return sim.say(s!.words.taken);
  // (And not a hut built where there was none, or a toll-house: there is no room by those for a neighbour's.)
  const steading = kindAt(c, at[0], at[1]) === 'steading';
  const first = steading && !homeAt(f);
  // One of the few houses near enough in for the people on the floor of the inn is not to be had as a second.
  const site = s?.sites[at.join(',')];
  if (!first && site && s!.winter?.who.includes(site.who)) return sim.say(t.claimWanted);
  const had = houses(f).length;
  // Whatever was done to it while it was nobody's was done to it.
  const was = `house.${wild}.`;
  if (first) {
    f['home.at'] = wild;
    for (const k of Object.keys(f)) if (k.startsWith(was)) (f[`home.${k.slice(was.length)}`] = f[k]), delete f[k];
  } else f[`${was}mine`] = true;
  settleKeep(sim, wild);
  if (!had) sim.award('home.claimed', 5);
  sim.sound('quest');
  const seen = steading ? `${saidAt(c.frontier!.text.hutDoorEmpty, at[0], at[1])} ` : '';
  sim.say(sim.state.room !== wild ? t.claimIn : had ? t.claimMore : t.claim.replace('%i ', seen));
  sim.note(t.claimNote);
}
