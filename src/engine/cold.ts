// The cold, as a light thing to live with (Content.cold). Out of doors beyond home a player's
// warmth falls, faster at night, in the wind, and where nothing breaks it; under a roof, at home or
// by a fire it comes back. Going cold costs what can be seen and acted on, never a life. A player can
// make a fire out in the country, rest by it, and leave its ashes behind; the game says how.

import { hostile as hostileNow } from './combat';
import { all, run } from './rules';
import { cellOf, countryAt, depthOf, kindAt, parseWild, roomOf } from './frontier';
import { houseLit, owned } from './home';
import { growthTick, hasPerk, perkTells, practiseOnce } from './growth';
import { pileHere, unbroken } from './matter';
import { mix } from './noise';
import { full } from './pack';
import { PH, PW } from './scene';
import type { Sim } from './sim';
import { num, settled } from './settle';
import { thawing, wintersAgain } from './thaw';
import { airStill, noFireHere, skyBite, spelt, windHere } from './weather';
import type { Cond, PropDef, ThingDef } from './types';

/** Warmth, out of a hundred. */
export const FULL = 100;
/** How near a fire must be to warm somebody, as the fight measures (depth counting double). */
export const FIRE_REACH = 52;
/** Warmth a warming draught goes on putting back, each tick, where the cold would have been taking it. */
const WARMING = 0.006;
/** How many old fires are remembered, to be found again where they were made. */
const ASHES = 6;

/** Does the cold bite at all, here and now? Not in a game without it, not when fights are gentle, and not once it is over. */
export function coldOn(sim: Sim): boolean {
  const c = sim.content.cold;
  return !!c && !sim.state.flags.gentle && !(c.off && all(sim, c.off));
}

/** How warm the player is, out of a hundred. */
export function warmth(sim: Sim): number {
  return coldOn(sim) ? sim.p.warm ?? FULL : FULL;
}

/** 0 warm, 1 chilled, 2 cold, 3 numb. Held a little after warming, so that it does not flicker at an edge. */
export function stage(sim: Sim): number {
  if (!coldOn(sim)) return 0;
  return Number(sim.state.flags['cold.stage'] ?? 0);
}

function stageFor(sim: Sim, w: number, was: number): number {
  const [a, b, c] = sim.content.cold!.stages;
  if (w < c) perkTells(sim, 'banked');
  const raw = w < c && !hasPerk(sim, 'banked') ? 3 : w < b ? 2 : w < a ? 1 : 0;
  if (raw >= was) return raw;
  // Coming back up wants a little more than the line itself.
  const up = w < c + 3 && !hasPerk(sim, 'banked') ? 3 : w < b + 3 ? 2 : w < a + 3 ? 1 : 0;
  return Math.max(raw, Math.min(was, up));
}

/** How hard the wind blows here, 0 to 2.4: none at home, harder the further out. The snow is drawn driving with it. */
export function windAt(sim: Sim): number {
  const c = sim.content;
  // With weather, the wind is the weather's: it blows harder in some than in others, and harder the further out.
  if (c.weather) return windHere(sim);
  if (c.calm && all(sim, c.calm)) return 0;
  const at = parseWild(sim.state.room);
  if (!at) return 0;
  return Math.min(2.4, Math.max(0, depthOf(c, at[0], at[1]) - 1) * 0.4);
}

/** Out of a hundred, how much of the cold's bite whatever is worn keeps off: three quarters at most. */
export function wornWarmth(sim: Sim): number {
  return Math.min(75, sim.wearing().reduce((n, id) => n + (sim.content.items[id]?.warm ?? 0), 0));
}

// ---------------------------------------------------------------------------------------------
// The player's own fire, and the ashes of old ones

export interface Camp {
  room: string;
  x: number;
  y: number;
  out: number;
}

/** The fire the player last made, while it burns. */
export function camp(sim: Sim): Camp | null {
  const f = sim.state.flags;
  const room = f['camp.room'];
  if (typeof room !== 'string' || !room || Number(f['camp.out'] ?? 0) <= sim.state.tick) return null;
  return { room, x: Number(f['camp.x']), y: Number(f['camp.y']), out: Number(f['camp.out']) };
}

/** Where old fires were made: room, x and y. */
function ashes(sim: Sim): [string, number, number][] {
  const s = String(sim.state.flags.ashes ?? '');
  return s ? s.split(';').map((e) => e.split(',')).map(([r, x, y]) => [r, Number(x), Number(y)] as [string, number, number]) : [];
}

/** How long a fire the player lays burns. */
export const burns = (sim: Sim): number => sim.content.cold!.burns * (hasPerk(sim, 'sparing') ? 1.5 : 1);

/** Make a fire here, at a point: it burns for the game's while. */
export function kindle(sim: Sim, x: number, y: number): void {
  const f = sim.state.flags;
  // Wherever the last fire was, it is ash now (if it was not already), and so is anything that was here.
  bank(sim);
  f.ashes = ashes(sim).filter(([r]) => r !== sim.state.room).map((a) => a.join(',')).join(';');
  f['camp.room'] = sim.state.room;
  f['camp.x'] = Math.round(x);
  f['camp.y'] = Math.round(y);
  f['camp.out'] = sim.state.tick + burns(sim);
  sim.sound('kindle');
  practiseOnce(sim, `fire.${sim.state.room}`, 'craft', 5);
}

/** Keep the player's fire going, where they are beside it, until this tick at least: fed through the night, say. */
export function feed(sim: Sim, until: number): void {
  if (camp(sim)?.room === sim.state.room) sim.state.flags['camp.out'] = Math.max(Number(sim.state.flags['camp.out']), until);
}

/** Put the player's fire out: ISKA lays it flat, or it is put out by hand. */
export function douse(sim: Sim): void {
  if (camp(sim)) sim.state.flags['camp.out'] = sim.state.tick;
  bank(sim);
}

/** A fire gone out leaves its ashes where it was. */
function bank(sim: Sim): void {
  const f = sim.state.flags;
  const room = f['camp.room'];
  if (typeof room !== 'string' || !room || Number(f['camp.out'] ?? 0) > sim.state.tick) return;
  const list = ashes(sim).filter(([r]) => r !== room);
  list.push([room, Number(f['camp.x']), Number(f['camp.y'])]);
  f.ashes = list.slice(-ASHES).map((a) => a.join(',')).join(';');
  f['camp.room'] = '';
}

/** What of the player's own fires is to be drawn in a room: one burning, or the ashes of one. */
export function campProps(sim: Sim, id: string): PropDef[] {
  const c = camp(sim);
  if (c && c.room === id) return [{ t: 'campfire', x: c.x, y: c.y }];
  const old = ashes(sim).find(([r]) => r === id);
  return old ? [{ t: 'campfire', v: 'ash', x: old[1], y: old[2] }] : [];
}

/** What there is of the player's fires and of dead wood to be drawn in a room. */
export function campParts(sim: Sim, id: string): PropDef[] {
  return [...campProps(sim, id), ...windfall(sim, id)];
}

/** The scene's key for them: it changes when the fire is lit, or goes out, and as the wood is taken. */
export function campKey(sim: Sim, id: string): string {
  return campParts(sim, id).map((p) => `~${p.v ?? 'lit'}${p.x},${p.y}`).join('');
}

/** Has the Frost spell laid the fire here down low, for a while? */
export const fireLow = (sim: Sim): boolean => spelt(sim, 'fire.low');

/** A fire struck where none will burn, for the picture to show: in the hearth or the pit close by, if `at` is one, or on whatever clear floor there is by the hero. */
export function flare(sim: Sim, at?: ThingDef): void {
  const p = sim.p;
  const { props, when, kind } = sim.room.scene;
  const drawn = [...props, ...(when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? [])];
  const pit = at && sim.within(at.x, at.y, 110) ? drawn.find((d) => /hearth|fire/.test(d.t) && Math.hypot(d.x - at.x, d.y - at.y) < 40) : undefined;
  const side = p.dir === 'left' ? -1 : 1;
  // Where it is least hidden: nobody standing on it or in front of it, nor anything of the room's.
  const hid = sim.scene().pri;
  const clear = ([x, y]: number[]): number => (hid[Math.round(y - 4) * PW + Math.round(x)] > y ? -1 : Math.min(40, ...sim.rs.actors.map((a) => Math.hypot(a.x - x, (a.y - y) * 0.7))));
  const [x, y] = [16, 30, 46].flatMap((d) => [[d * side, 2], [-d * side, 2], [d * side, 12], [-d * side, 12]]).map(([dx, dy]) => [Math.max(10, Math.min(PW - 10, p.x + dx)), Math.min(PH - 6, p.y + dy)]).reduce((a, b) => (clear(b) > clear(a) + 3 ? b : a));
  sim.emit(pit ? { t: 'flare', x: pit.x, y: pit.y + 1, up: kind === 'outdoor' ? 2 : 4 } : { t: 'flare', x: Math.round(x), y: Math.round(y), up: 0 });
  sim.sound('kindle');
}

/** Is there a fire burning within reach? The player's own, or any the place has. Not while a word holds every flame flat. `low`: one that somebody only just keeps in will do. */
export function fireNear(sim: Sim, d = FIRE_REACH, low = false): boolean {
  if (Number(sim.state.flags.stilled ?? 0) > sim.state.tick || fireLow(sim)) return false;
  return !!hotHere(sim) || sim.scene().flames.some((f) => (low || !f.flat) && sim.within(f.x, f.y, d));
}

/**
 * Is the place itself burning, with nobody feeding it: a floor of slag under the ground, a hill with a fire
 * in it or a star that fell, close to, or ground with red showing in the cracks?
 */
export function hotHere(sim: Sim): 'under' | 'thing' | 'ground' | null {
  const { scene, things } = sim.room;
  if (scene.kind !== 'outdoor') return scene.layers.some((l) => l.t === 'slagfloor') ? 'under' : null;
  const great = things?.find((t) => t.hot);
  if (great && sim.within(great.x, great.y, great.hot!)) return 'thing';
  return things?.some((t) => t.id === 'cracks') ? 'ground' : null;
}

// ---------------------------------------------------------------------------------------------
// Dead wood. So much of it lies under the trees of a place, by how many there are; what is taken is
// gone, and the wind brings down more in time. A pile somebody left is there the once (matter.ts).

/** Wood to burn: some lying here that is nobody's, or some carried. */
export function woodHere(sim: Sim): boolean {
  return deadwood(sim) > 0 || !!pileHere(sim) || (sim.p.inv[sim.content.cold?.fuel ?? ''] ?? 0) > 0;
}

/** The trees of a room that are still standing, and where what falls from them lies. Asked over and over, so kept for as long as nothing has changed. */
const groves = new WeakMap<Sim, Map<string, { key: string; trees: PropDef[]; lies: PropDef | null }>>();
function grove(sim: Sim, id: string): { trees: PropDef[]; lies: PropDef | null } {
  const c = sim.content.cold;
  const sc = roomOf(sim.content, id)?.scene;
  if (!c || sc?.kind !== 'outdoor') return { trees: [], lies: null };
  let kept = groves.get(sim);
  if (!kept) groves.set(sim, (kept = new Map()));
  const showing = (sc.when ?? []).filter((w) => w.props?.some((p) => c.wood[p.t]) && all(sim, w.if));
  const key = `${showing.length}|${sim.state.rooms[id]?.broken?.length ?? 0}`;
  const was = kept.get(id);
  if (was?.key === key) return was;
  const trees = unbroken(sim, id, [...sc.props, ...showing.flatMap((w) => w.props!)]).filter((p) => c.wood[p.t]);
  // Clear of whatever else is, or may come to be, standing here; and as near the middle as may be.
  // (Not what is only here once somebody lives here, the player or anybody else: there is nothing left lying about by then.)
  const yard = (w: { if: Cond[] }): boolean => w.if.some((q) => ('flag' in q && (q.flag === `back.${id}.come` || q.flag.startsWith('post.'))) || ('house' in q && q.house === 'mine'));
  const other = [...sc.props, ...(sc.when ?? []).flatMap((w) => (yard(w) ? [] : w.props ?? []))].filter((p) => !c.wood[p.t]);
  const wide = (p: PropDef): [number, number] => (p.t === 'hall' ? [p.x - 12, p.x + (p.w ?? 60) + 12] : p.t === 'woodpile' ? [p.x - 6, p.x + 36] : [p.x - (p.w ?? 20) / 2 - 6, p.x + (p.w ?? 20) / 2 + 6]);
  const clear = (x: number, y: number): boolean => x > 24 && x < PW - 24 && y > sc.walkTop + 4 && y < 166 && !other.some((p) => p.y > y - 12 && p.y < y + 14 && x + 11 > wide(p)[0] && x - 11 < wide(p)[1]) && !trees.some((p) => p.y > y && p.y < y + 24 && Math.abs(p.x - x) < 14);
  const spots = trees.flatMap((p) => [[p.x + 13, p.y + 4], [p.x - 13, p.y + 4], [p.x + 24, p.y + 7], [p.x - 24, p.y + 7]].filter(([x, y]) => clear(x, y)).map(([x, y]): PropDef => ({ t: 'windfall', x, y, seed: p.seed })));
  const far = (p: PropDef): number => Math.hypot(p.x - 160, (p.y - 132) * 2);
  const out = { key, trees, lies: spots.length ? spots.reduce((a, b) => (far(b) < far(a) ? b : a)) : null };
  kept.set(id, out);
  return out;
}

/** The trees standing in a place. */
export const treesOf = (sim: Sim, id = sim.state.room): PropDef[] => grove(sim, id).trees;
/** Are there trees standing in the picture? They keep the wind off, whether or not there is anything lying under them. */
export const treesHere = (sim: Sim): boolean => treesOf(sim).length > 0;

const cutter = (sim: Sim): boolean => !!sim.p.inv[sim.content.cold!.axe];
/** How many armfuls of dead wood are to be had under the trees of a place. With a hatchet there is what died standing, too. */
export function deadwood(sim: Sim, id = sim.state.room, axe = cutter(sim)): number {
  const c = sim.content.cold;
  if (!c) return 0;
  const n = treesOf(sim, id).reduce((sum, p) => sum + c.wood[p.t], 0);
  if (!n) return 0;
  const taken = Math.max(0, Math.ceil((Number(sim.state.flags[`dead.${id}`] ?? 0) - sim.state.tick) / c.falls));
  return Math.max(0, Math.min(c.most, Math.max(1, Math.round(n))) + (axe ? c.standing : 0) - taken);
}
/** So much of it taken: it will be that much longer before there is as much lying here as there was. */
export function useDeadwood(sim: Sim, n = 1): void {
  const key = `dead.${sim.state.room}`;
  sim.state.flags[key] = Math.max(Number(sim.state.flags[key] ?? 0), sim.state.tick) + n * sim.content.cold!.falls;
}

/** What has come down, as it is drawn: a good deal, or the last of it. Out in the country only: at home it is picked up as it falls. */
function windfall(sim: Sim, id: string): PropDef[] {
  const at = cellOf(sim.content, id);
  if (!sim.content.cold || !at || depthOf(sim.content, at[0], at[1]) <= 0 || settled(sim, id) || owned(sim.state.flags, id) || sim.state.flags[`post.${id}`]) return [];
  const { lies } = grove(sim, id);
  const n = lies ? deadwood(sim, id, false) : 0;
  return n ? [{ ...lies!, v: n > 1 ? 'much' : 'some' }] : [];
}

/** Get an armful of it together, or two with a hatchet to cut with: it takes a little while, and there is only so much. */
export function gather(sim: Sim): void {
  const c = sim.content.cold!;
  const left = deadwood(sim);
  if (!all(sim, [{ quiet: true }])) return sim.say(c.words.gatherBusy);
  if (!left) return sim.say(c.words.gatherNone);
  if (!sim.fits(c.fuel)) return full(sim, c.fuel);
  const n = cutter(sim) && left > 1 && sim.fits(c.fuel, 2) ? 2 : 1;
  const fallen = deadwood(sim, undefined, false) > 0;
  useDeadwood(sim, n);
  sim.passTime(c.takes);
  sim.give(c.fuel, n);
  sim.sound('take');
  sim.say(`${n > 1 ? c.words.gatherTwo : fallen ? c.words.gather : c.words.gatherCut}${left === n ? ` ${c.words.gatherLast}` : ''}`);
}

/** Dead wood is never quite the same from one screen to the next. */
function deadfallLook(sim: Sim): string {
  if (!deadwood(sim)) return sim.content.cold!.words.gatherNone;
  const [what, said] = sim.content.cold!.words.deadfall;
  const at = parseWild(sim.state.room) ?? [...sim.state.room].map((ch) => ch.charCodeAt(0));
  const m = mix(...at, 7);
  return `${what[m % what.length]}, ${said[(m >>> 8) % said.length]}.`;
}

/** Things to be named, looked at and tried: the player's fire or its ashes here, and dead wood to be had. */
export function coldThings(sim: Sim): ThingDef[] {
  const c = sim.content.cold;
  if (!c) return [];
  const out: ThingDef[] = [];
  const fire = campProps(sim, sim.state.room)[0];
  if (fire) out.push({ id: fire.v ? 'ashes' : 'campfire', nouns: c.fireNouns, x: fire.x, y: fire.y, reach: 44, look: fire.v ? c.words.ashes : c.words.camp });
  const wood = sim.afield() ? grove(sim, sim.state.room) : null;
  if (wood?.trees.length) out.push({ id: 'deadfall', nouns: sim.content.items[c.fuel]?.nouns ?? [], x: (wood.lies ?? wood.trees[0]).x, y: (wood.lies ?? wood.trees[0]).y, reach: wood.lies ? 40 : 400, look: deadfallLook(sim), of: 'firewood', ...(windfall(sim, sim.state.room).length ? { try: ['gather wood'] } : {}) });
  return out;
}

// ---------------------------------------------------------------------------------------------
// Warmth, as it goes

/**
 * How warmth changes each tick where the player is now: lost out in the open beyond home, come
 * back at home, under a roof, and by a fire. Nothing at all in a place where a story is told.
 */
export function drift(sim: Sim): number {
  const c = sim.content.cold!;
  if (c.spare && all(sim, c.spare)) return 0;
  // (Warm ground is not a fire: it only gives back what the wind takes.)
  if (hotHere(sim) === 'ground' && !sim.scene().flames.some((f) => !f.flat && sim.within(f.x, f.y, FIRE_REACH))) return 0;
  if (fireNear(sim)) return c.fire;
  // By a hot spring it is as warm as by a fire.
  const hot = sim.room.things?.find((t) => t.id === 'hotspring');
  if (hot && sim.within(hot.x, hot.y, 60)) return c.fire;
  if (sim.room.scene.kind !== 'outdoor') return c.roof;
  if (!sim.afield()) return c.home;
  if (c.warmAt?.includes(sim.state.room)) return c.roof;
  // Where somebody lives there is a fire, and a door that opens; and so there is where one has been lit for whoever will come.
  if (settled(sim, sim.state.room) || num(sim, sim.state.room, 'lit') || (owned(sim.state.flags, sim.state.room) && houseLit(sim, sim.state.room))) return c.home;
  // Warmed through by something drunk, it goes on warming, slowly, for as long as that lasts: the frost can be seen to go.
  if (Number(sim.state.flags['warm.until'] ?? 0) > sim.state.tick) return WARMING;
  return -bite(sim);
}

/** What stands up high enough to keep the wind off whoever is close under it. */
const WALLS = ['hall', 'tollhouse', 'tower', 'rootplate', 'gable', 'cleft', 'stack', 'crag', 'bole', 'columns', 'greatfir', 'stonehead', 'iceship', 'ruinfort', 'logfort', 'gatefort', 'broch', 'greatfall'];
/** What was last found of it, for each game: where it was looked for, and the answer. Asked every tick. */
const lee = new WeakMap<Sim, { at: string; is: boolean }>();
/** Is the player close under a wall, out of the worst of the wind? */
export function inLee(sim: Sim): boolean {
  if (sim.room.scene.kind !== 'outdoor') return false;
  const at = `${sim.state.room} ${Math.round(sim.p.x / 3)} ${Math.round(sim.p.y / 3)}`;
  const was = lee.get(sim);
  if (was?.at === at) return was.is;
  const is = underWall(sim);
  lee.set(sim, { at, is });
  return is;
}
function underWall(sim: Sim): boolean {
  const { x, y } = sim.p;
  const { props, when } = sim.room.scene;
  return [...props, ...(when ?? []).flatMap((w) => (w.props?.some((p) => WALLS.includes(p.t)) && all(sim, w.if) ? w.props : []))].some((p) => {
    if (!WALLS.includes(p.t) || y < p.y - 2 || y > p.y + 16) return false;
    // A hall is placed by its left corner, everything else by its middle.
    const w = p.w ?? 40;
    const left = p.t === 'hall' ? p.x : p.x - w / 2;
    return x > left - 6 && x < left + w + 6;
  });
}

/** Warmth lost each tick out here, as things stand: the wind, the hour, the country, and what is worn. */
export function bite(sim: Sim): number {
  const c = sim.content.cold!;
  const at = parseWild(sim.state.room) ?? cellOf(sim.content, sim.state.room);
  const kind = at ? kindAt(sim.content, at[0], at[1]) : null;
  const shelter = (kind ? c.shelter?.[kind] ?? 1 : 1) * ((at && countryAt(sim.content, at[0], at[1])?.bite) || 1);
  // Cloud keeps the night's cold in, and a clear night lets it all out; the weather has its own bite too.
  const sky = skyBite(sim);
  const night = 1 + 0.5 * (1 - sim.daylight()) * sky.night;
  // Sitting down out of the wind, it gets in more slowly; and with the blood up in a fight, too.
  const sat = sim.state.flags['hero.pose'] === 'sit' ? 0.7 : 1;
  const fight = sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && hostileNow(sim, a)) ? 0.5 : 1;
  // A hood keeps half the wind out of it.
  // And while the Ward spell holds the air still, there is none.
  const wind = airStill(sim) ? 0 : windAt(sim) * (sim.keeps('wind') ? 0.5 : 1) * (inLee(sim) ? 0.3 : 1);
  // Where the winter has broken and the thaw has not climbed yet, it is the cold of any hill in spring.
  // (A winter that has come round again is a winter.)
  const mild = thawing(sim) && !wintersAgain(sim) ? 0.5 : 1;
  return c.rate * mild * sky.bite * (1 + wind / 4) * night * shelter * sat * fight * (1 - wornWarmth(sim) / 100) * (hasPerk(sim, 'headdown') ? 0.75 : 1);
}

/** Warmth put back (or, less than nothing, taken away), where the cold bites at all. */
export function warm(sim: Sim, n: number): void {
  if (!coldOn(sim)) return;
  const p = sim.p;
  p.warm = Math.max(0, Math.min(FULL, (p.warm ?? FULL) + n));
  settle(sim, false);
}

/** Each tick: warmth falls or comes back, and a change of stage is said in passing. A fire burnt out leaves ashes. */
export function updateCold(sim: Sim): void {
  bank(sim);
  // Out in the open away from any fire, whether or not the cold is let bite.
  const out = sim.afield() && sim.room.scene.kind === 'outdoor' && !settled(sim, sim.state.room);
  growthTick(sim, out ? Math.min(3, 0.8 * skyBite(sim).bite * (1 + windAt(sim) / 4) * (stage(sim) === 1 || stage(sim) === 2 ? 1.5 : 1)) : 0);
  if (!coldOn(sim)) {
    if (sim.p.warm !== undefined) delete sim.p.warm;
    sim.state.flags['cold.stage'] = 0;
    return;
  }
  const p = sim.p;
  const d = drift(sim);
  if (d) p.warm = Math.max(0, Math.min(FULL, (p.warm ?? FULL) + d));
  settle(sim, true);
}

/** Time passing all at once (a wait, a rest): warmth goes as it would have, a tick at a time. */
export function passCold(sim: Sim, ticks: number): void {
  if (!coldOn(sim)) return;
  const p = sim.p;
  p.warm = Math.max(0, Math.min(FULL, (p.warm ?? FULL) + drift(sim) * ticks));
  settle(sim, false);
}

/** Bring the stage up to date with the warmth, and say the change if it is worth saying. */
function settle(sim: Sim, said: boolean): void {
  const f = sim.state.flags;
  const was = Number(f['cold.stage'] ?? 0);
  const now = stageFor(sim, sim.p.warm ?? FULL, was);
  if (now === was) return;
  f['cold.stage'] = now;
  if (!said) return;
  const w = sim.content.cold!.words;
  const pick = (list: string[]): string => {
    const n = Number(f['cold.said'] ?? 0);
    f['cold.said'] = n + 1;
    return list[n % list.length];
  };
  if (now > was) {
    // The first time each takes hold, it is said what it costs and what mends it.
    const first = `cold.first.${now}`;
    if (!f[first]) {
      f[first] = true;
      sim.note(w.first[now - 1]);
    } else sim.note(pick([w.chilled, w.cold, w.numb][now - 1]));
  } else if (now === 0) sim.note(pick(w.warmed));
  else if (was >= 2) sim.note(pick(w.up));
}

// ---------------------------------------------------------------------------------------------
// What the cold costs

/** Blows land weaker in the cold, but not from hands kept warm. */
export function coldBlow(sim: Sim): number {
  if (sim.keeps('hands')) return 1;
  return [1, 1, 0.85, 0.7][stage(sim)];
}

/** Breath comes back slower in the cold. */
export function coldBreath(sim: Sim): number {
  return [1, 0.8, 0.6, 0.4][stage(sim)];
}

/** Cold through, a traveller can no longer step out across open country, unless what is on their feet sees to it. */
export function canStride(sim: Sim): boolean {
  return stage(sim) < 2 || sim.keeps('legs');
}

/** Numb, every fourth step does not come. */
export function numbStep(sim: Sim): boolean {
  return stage(sim) >= 3 && sim.state.tick % 4 === 0 && !sim.keeps('legs');
}

/**
 * A flame cast with nothing hostile about, out of doors beyond home, does what a flame does to
 * that kind of country: where there is wood and no fire, the game's `flame` effects make one.
 */
export function castCold(sim: Sim, spell: string): boolean {
  const c = sim.content.cold;
  if (!c?.flame || sim.content.spells[spell]?.shot !== 'flame' || !couldKindle(sim)) return false;
  run(sim, c.flame);
  return true;
}

/** Could the Flame spell make a fire here: out of doors beyond home, with wood and no fire, and nothing hostile about? */
export function couldKindle(sim: Sim): boolean {
  if (sim.room.scene.kind !== 'outdoor' || !sim.afield() || sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && hostileNow(sim, a))) return false;
  return !fireNear(sim) && woodHere(sim) && !noFireHere(sim, 'flame', treesHere(sim));
}
