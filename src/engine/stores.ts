// What there is of things in Hollowmere, and out on the hills, and what people make of whoever brings it.
//
//   mart.<good>       how much of it the village has by it, from none to nine: whoever lives out in the
//                     country and makes it sends some in, the village gets through it, more of some things
//                     in the winter, and whatever the player sells there is put to it
//   mart.<good>.is    'low' or 'plenty', once that has got about; prices go by it ({ country: 'low:food' })
//   cull.<room>       how many head of game the player has had out of a place of late, and on which day
//   thin.<room>       until which day there is nothing left there to hunt
//   saw.<skill>.<who> how handy somebody has already told the player they have grown
//
// Everything here is worked by country.ts, once a morning.

import { parseWild, roomOf } from './frontier';
import { lived, nameOf } from './settle';
import type { Sim } from './sim';
import { mix } from './noise';
import type { ActorState, CharDef } from './types';
import { ways } from './voice';

const DAY = 9600;

export type Good = 'food' | 'hide' | 'iron' | 'wood' | 'light' | 'draught';

export interface StoresDef {
  /** What a day brings in of a good, out of the winter and in it: from each trade that is lived by out there; and from the valley itself. */
  makes: Record<string, [Good, number, number][]>;
  valley: Record<Good, [number, number]>;
  /** What a day gets through: by the village, by each place lived in besides, and how many times as much in the winter. */
  uses: Record<Good, [number, number, number]>;
  /** Which good a thing sold is, and how much of it. */
  goods: Record<string, [Good, number]>;
  /** What is told of a good when there is hardly any, and when there is more than anybody wants. */
  told: Record<Good, { low: string[]; plenty: string[] }>;
  /** What is to be seen of it in a place. */
  seen: { room: string; good: Good; low: string; plenty: string }[];
  /** Which of the game animals can be hunted out of a place; how many head that takes; and for how many days. */
  game: { kinds: string[]; most: number; days: number };
  /** What somebody's eye for a thing is worth: which skills they would remark on. */
  eye: Record<string, string[]>;
}

const FULL = 9;
const LOW = 1;
const PLENTY = 7;
const GOODS: Good[] = ['food', 'hide', 'iron', 'wood', 'light', 'draught'];

let S: StoresDef;
export const stock = (def: StoresDef): void => void (S = def);

/** What a trade makes most of. */
export const made = (trade: string): Good | undefined => S.makes[trade]?.[0][0];

const num = (sim: Sim, k: string): number => Number(sim.state.flags[k] ?? 0);
export const dayOf = (sim: Sim): number => Math.floor(sim.state.tick / DAY + 0.18);

/** How much there is of a thing: undefined before anybody has begun to count. */
export const held = (sim: Sim, good: Good): number | undefined => sim.state.flags[`mart.${good}`] as number | undefined;

function put(sim: Sim, good: Good, n: number): void {
  sim.state.flags[`mart.${good}`] = Math.round(10 * Math.max(0, Math.min(FULL, (held(sim, good) ?? 4) + n))) / 10;
}

/** Is it short, or is there plenty of it: for a price, and for whoever is asked. */
export const how = (sim: Sim, good: Good): 'low' | 'plenty' | null => (sim.state.flags[`mart.${good}.is`] as 'low' | 'plenty' | undefined) ?? null;

/**
 * A morning's coming and going, in a winter, in the long one, or in neither. `foul`: was it a night that
 * nobody would set out after? `able`: is this place in a way to send anything? Returns what has run short,
 * or come to be plenty, since the day before.
 */
export function market(sim: Sim, d: number, season: 'winter' | 'long' | null, foul: (id: string) => boolean, able: (id: string) => boolean): [Good, 'low' | 'plenty'][] {
  const cold = season ? 1 : 0;
  const homes = lived(sim);
  const came: Partial<Record<Good, number>> = {};
  // Nothing comes down the roads on the morning after a night like that.
  for (const p of homes) if (!foul(p.id) && able(p.id)) for (const [good, ...n] of S.makes[p.trade] ?? []) came[good] = (came[good] ?? 0) + n[cold];
  for (const good of GOODS) {
    // (What the valley eats is mostly what Toke can find in the pinewood.)
    const own = good === 'food' && thin(sim, 'pinewood') ? 0 : S.valley[good][cold];
    const [base, each, winter] = S.uses[good];
    // The long winter has gone on for so many years that they have learned to do with less.
    const gone = (base + each * homes.length) * (season === 'winter' ? winter : season === 'long' ? 1.2 : 1);
    const n = held(sim, good) ?? 4;
    // One day is not like another; and what there is too much of goes off, or is given away.
    const luck = (mix(d, GOODS.indexOf(good), 41) % 100) / 100 - 0.5;
    put(sim, good, own + (came[good] ?? 0) - gone + luck * 0.6 - (n > PLENTY ? 0.4 : 0));
  }
  return GOODS.flatMap((good) => reckon(sim, good));
}

/** Whether a good has become short, or plenty, or neither any more. It takes more than one to mend a shortage. */
function reckon(sim: Sim, good: Good): [Good, 'low' | 'plenty'][] {
  const n = held(sim, good) ?? 4;
  const was = how(sim, good);
  const is = n <= LOW || (was === 'low' && n <= LOW + 1) ? 'low' : n >= PLENTY || (was === 'plenty' && n >= PLENTY - 1) ? 'plenty' : null;
  if (is === was) return [];
  if (is) sim.state.flags[`mart.${good}.is`] = is;
  else delete sim.state.flags[`mart.${good}.is`];
  return is ? [[good, is]] : [];
}

/** Something has been sold, or given, to the village: there is that much more of it. */
export function brought(sim: Sim, item: string): Good | null {
  const [good, n] = S.goods[item] ?? (item.startsWith('brew:') ? ['draught', 1] as [Good, number] : []);
  if (!good || held(sim, good) === undefined) return null;
  put(sim, good, n!);
  reckon(sim, good);
  return good;
}

/** So much of a good come in, a little at a time. It is reckoned with the rest of the morning's (market). */
export const supplied = (sim: Sim, good: Good, n: number): void => put(sim, good, n);

export const toldOf = (good: Good, is: 'low' | 'plenty'): string[] => S.told[good][is];

/** What there is to be seen of any of it in a place. */
export const shelves = (sim: Sim, room: string): string[] => S.seen.filter((s) => s.room === room && how(sim, s.good)).map((s) => s[how(sim, s.good)!]);

// ---------------------------------------------------------------------------------------------
// Game

/** Has everything been hunted out of a place? */
export const thin = (sim: Sim, room: string): boolean => num(sim, `thin.${room}`) > dayOf(sim);

/** Something has been killed for the pot. True if that was the last there will be here for a while. */
export function culled(sim: Sim, a: ActorState): boolean {
  if (!S.game.kinds.includes(a.ref)) return false;
  const f = sim.state.flags;
  const today = dayOf(sim);
  const herd = (roomOf(sim.content, sim.state.room)?.spawns ?? []).find((s) => s.id === a.id)?.herd;
  const [n, at] = String(f[`cull.${sim.state.room}`] ?? '0:0').split(':').map(Number);
  // They come in again from the hills round about, one in a day or so.
  const now = Math.max(0, n - (today - at)) + 1;
  f[`cull.${sim.state.room}`] = `${now}:${today}`;
  if (now < S.game.most) return false;
  delete f[`cull.${sim.state.room}`];
  // A herd that is hunted out where it feeds is gone from where it lies up as well.
  for (const room of herd ? [sim.state.room, herd] : [sim.state.room]) f[`thin.${room}`] = today + S.game.days;
  return true;
}

/** Where, near a place, there is nothing left to hunt. */
export function thinNear(sim: Sim, at: [number, number]): string | null {
  for (const k of Object.keys(sim.state.flags)) {
    const cell = k.startsWith('thin.') && thin(sim, k.slice(5)) ? parseWild(k.slice(5)) : null;
    if (cell && Math.abs(cell[0] - at[0]) <= 2 && Math.abs(cell[1] - at[1]) <= 2) return k.slice(5);
  }
  return null;
}

/** What a place has grown again is not kept count of for ever. */
export function regrown(sim: Sim): void {
  for (const k of Object.keys(sim.state.flags)) if (k.startsWith('thin.') && !thin(sim, k.slice(5))) delete sim.state.flags[k];
}

// ---------------------------------------------------------------------------------------------
// What people see when they look at the player

/** How far somebody has to have come at a thing before it is remarked on, and then again. */
const HANDY = [12, 24, 40];

/**
 * What somebody has to say of the state the player is in, or of how handy they have grown, or null.
 * Being badly hurt is said at once (`first`), by one person once in a day; a load, once in a few days.
 */
export function remark(sim: Sim, def: CharDef, first: boolean): string | null {
  const f = sim.state.flags;
  const p = sim.p;
  const say = (key: string): string | null => ways(sim.content, def.id, key)[0]?.replaceAll('%w', nameOf(sim, def.id)) ?? null;
  const today = dayOf(sim);
  const [key, so, days] = first ? (['hurt', p.hp < p.maxHp * 0.35, 1] as const) : (['laden', sim.load() > sim.limit() * 0.85, 4] as const);
  const said = `saw.${key}.${def.id}`;
  if (so && !(today + 1 - num(sim, said) < days && f[said])) {
    const text = say(key);
    if (text) return (f[said] = today + 1), text;
  }
  if (first) return null;
  for (const skill of S.eye[def.id] ?? []) {
    const flag = `saw.${skill}.${def.id}`;
    const tier = HANDY.filter((lv) => (p.skills[skill]?.lv ?? 0) >= lv).length;
    if (tier <= num(sim, flag)) continue;
    const lines = ways(sim.content, def.id, `handy.${skill}`);
    f[flag] = tier;
    if (lines.length) return lines[Math.min(tier, lines.length) - 1];
  }
  return null;
}
