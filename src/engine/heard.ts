// What can be heard. It answers to the world the way the picture does: the wind to the weather and
// to how open the country is, a fire to how near it is, a footstep to what is under it, and every
// animal to one that is really there. Nothing is heard that is not so, which is what makes a sound
// worth listening to: a wolf that howls in the dark is a wolf, that way and that far off.
//
// Three parts. `heard` says what goes on all the while (the wind, the snow, a fire, water). An `Ear`
// watches the game from one tick to the next and says what has just made a sound. And `howls` lets
// the wolves of the country be heard at night. None of it changes the game, and none of it knows
// how a sound is made: that is the browser's business (see soundscape.ts).

import { heightAt, inLand } from './land';
import { cellOf, keeperAt, made, parseCrypt, parseWild, roomOf, wildId, type Side } from './frontier';
import { coming, hostile, hushed, keeping } from './combat';
import { mix, stream } from './noise';
import { parseVaultRoom } from './vaults';
import { R } from './palette';
import { PH, PW } from './scene';
import { all } from './rules';
import { tamed } from './settle';
import { thawAt } from './thaw';
import { doing, ravensNear } from './wildlife';
import { flyLow, skyHere, skyNow, stilled, weatherOn, windHere, windOver } from './weather';
import type { Sim } from './sim';
import type { ActorState, HumDef, RoomDef, SoundDef } from './types';

/** Something heard once: which sound, how loud (0 to 1), from which side (-1 left to 1 right), and how high (1 as it is made). */
export interface Cue {
  s: string;
  vol: number;
  pan: number;
  k: number;
}

/** Something that goes on: how loud, and from which side. */
export interface Steady {
  vol: number;
  pan: number;
}

/** What goes on all the while, where the player stands. */
export interface Heard {
  /** Nothing whatever: a word has stopped the air, or it is the country where the snow hangs in it. */
  held: boolean;
  space: 'open' | 'room' | 'vault';
  /** The wind, 0 to 3, as it is heard here. */
  wind: number;
  /** How much of it goes through pines, 0 to 1. */
  trees: number;
  /** Snow coming down, 0 to 1. */
  snow: number;
  rain: number;
  /** Fog on everything: what is far off is dulled. */
  fog: boolean;
  fire: Steady;
  water: Steady;
}

const NONE: Steady = { vol: 0, pan: 0 };

/** Where a sound at a spot comes from, and how much of it is left by the time it gets here. */
export function placed(sim: Sim, x: number, y: number, half = 90): Steady {
  const [dx, dy] = [x - sim.p.x, (y - sim.p.y) * 2];
  return { vol: 1 / (1 + (dx * dx + dy * dy) / (half * half)), pan: Math.max(-0.8, Math.min(0.8, dx / 200)) };
}

/** Is there nothing at all to be heard here: ISKA has hold of the air, or this is where the snow hangs. */
export const silent = (sim: Sim): boolean => stilled(sim) || hangs(sim);
/** Is this the country where the snow hangs in the air, and nothing moves? */
export const hangs = (sim: Sim): boolean => !!sim.room.hung && !(sim.content.calm && all(sim, sim.content.calm));

const outdoor = (sim: Sim): boolean => sim.room.scene.kind === 'outdoor';
const space = (sim: Sim): Heard['space'] => (outdoor(sim) ? 'open' : sim.room.dark || sim.room.scene.layers.some((l) => l.t === 'stonewall') ? 'vault' : 'room');

/** How much of a picture is pines, by how many stand in it: the same for as long as the place is. */
const pines = new WeakMap<RoomDef, number>();
function treesIn(def: RoomDef): number {
  let n = pines.get(def);
  if (n === undefined) pines.set(def, (n = Math.min(1, (def.scene.layers.reduce((n, l) => n + (l.t === 'treeline' ? 1 : l.t === 'ground' && l.wood ? 2 : 0), 0) + def.scene.props.filter((p) => p.t === 'pine').length) / 8)));
  return n;
}

/** What a room under the ground sounds like, as things stand in it. */
const humOf = (sim: Sim, def: RoomDef | undefined): HumDef | undefined => def?.hums?.find((h) => all(sim, h.if));

export function heard(sim: Sim): Heard {
  const where = space(sim);
  const out: Heard = { held: silent(sim), space: where, wind: 0, trees: 0, snow: 0, rain: 0, fog: false, fire: NONE, water: NONE };
  if (out.held) return out;
  const { x, y } = sim.p;
  // The nearest fire that is standing up: one that lies flat makes no sound.
  for (const f of sim.scene().flames) {
    const at = placed(sim, f.x, f.y, 48);
    const vol = at.vol * Math.max(0, 1 - 1.3 * (f.flat ?? 0)) * Math.min(1, 0.45 + f.size * 0.6);
    if (vol > out.fire.vol) out.fire = { vol, pan: at.pan };
  }
  const river = sim.room.scene.layers.find((l) => l.t === 'river');
  // Out in the country a river makes no sound under its ice, but where it is falling, or once the thaw is on.
  const stream = sim.room.scene.layers.some((l) => l.t === 'stream');
  if (river) out.water = { vol: placed(sim, x, Number((river as { y?: number }).y ?? y), 70).vol, pan: 0 };
  if (where === 'vault') {
    const running = humOf(sim, sim.room)?.water;
    if (running) out.water = { vol: Math.max(out.water.vol, running), pan: 0 };
    return out;
  }
  if (where === 'room') {
    // What gets through a roof.
    out.wind = windOver(sim) * 0.4;
    return out;
  }
  const sky = skyHere(sim);
  const falls = sky ? sim.content.weather!.kinds[sky].fall ?? 0 : 0;
  // At home there is hardly any: smoke goes straight up. There is always a little to be heard.
  out.wind = sky || windHere(sim) > 0 ? Math.max(0.2, windHere(sim)) : 0.42;
  out.trees = treesIn(sim.room);
  out.rain = sky === 'rain' ? 1 : 0;
  out.snow = out.rain ? 0 : falls / 3;
  out.fog = sky === 'fog';
  // Once the thaw is on, water runs under everything, until there is only what always runs.
  const thaw = thawAt(sim);
  const running = thaw > 2 ? (stream ? 0.6 : 0) : (stream ? 0.4 : 0.22) * thaw;
  if (thaw && out.water.vol < running) out.water = { vol: running, pan: 0 };
  if (!thaw && sim.room.things?.some((t) => t.id === 'hotspring')) out.water = { vol: 0.3, pan: 0 };
  // It blows harder on the heights, and passes over a hollow.
  const at = inLand(sim.content, sim.state.room);
  if (at && out.wind) out.wind = Math.max(0.15, out.wind + 0.12 * Math.max(-1.5, Math.min(2.5, heightAt(sim.content, ...at))));
  return out;
}

// ---------------------------------------------------------------------------------------------
// What has just made a sound

/** What is underfoot, by the stuff the ground is drawn with there. */
const GROUND: Record<number, string> = {
  [R.snow]: 'snow', [R.white]: 'snow', [R.ice]: 'ice', [R.water]: 'water', [R.wood]: 'boards', [R.leather]: 'boards',
  [R.stone]: 'stone', [R.stoneW]: 'stone', [R.rock]: 'stone', [R.earth]: 'earth', [R.thatch]: 'earth',
  [R.green]: 'earth', [R.gold]: 'earth',
};

/** What a foot comes down on at a spot. Snow that is thawing is wet. */
export function ground(sim: Sim, x: number, y: number): string {
  const sc = sim.scene();
  const [cx, cy] = [Math.max(1, Math.min(PW - 2, Math.round(x))), Math.max(0, Math.min(PH - 1, Math.round(y)))];
  const under = outdoor(sim) ? 'snow' : space(sim) === 'vault' ? 'stone' : 'boards';
  const seen: Record<string, number> = {};
  for (const dx of [-1, 0, 1]) {
    const i = cy * PW + cx + dx;
    const g = sc.pri[i] ? under : GROUND[sc.ramp[i]] ?? under;
    seen[g] = (seen[g] ?? 0) + 1;
  }
  const g = Object.entries(seen).sort((a, b) => b[1] - a[1])[0][0];
  const stage = outdoor(sim) ? thawAt(sim) : 0;
  return g === 'snow' && stage ? (stage > 2 ? 'earth' : 'slush') : g;
}

/** What is remembered of somebody from one tick to the next. */
interface Was {
  frame: number;
  walk: boolean;
  wind: number;
  draw: number;
  warned: number;
  seen: number;
  doing: string;
  next: number;
}

/** The beasts that growl, and how: which sound, and how high. */
const VOICE: Record<string, [sound: string, high: number]> = { wolf: ['growl', 1], bear: ['growl', 0.6], rat: ['snarl', 2.4] };

/**
 * Listens to the game a tick at a time. It keeps its own dice, so that listening changes nothing
 * and a game goes the same way whether or not anybody hears it.
 */
export class Ear {
  private roll = stream(1207);
  private room = '';
  private tick = -1;
  private frame = 0;
  private gold = 0;
  private was = new Map<string, Was>();
  private due = new Map<string, number>();

  /** What has made a sound since this was last asked. */
  listen(sim: Sim): Cue[] {
    const { tick, room } = sim.state;
    const p = sim.p;
    const passed = tick - this.tick;
    if (passed === 0 && room === this.room) return [];
    const fresh = room !== this.room || passed < 0 || passed > 5;
    if (fresh) {
      if (room !== this.room) this.due.clear();
      this.was.clear();
    }
    [this.room, this.tick] = [room, tick];
    const out: Cue[] = [];
    const say = (s: string, vol: number, at: Steady = { vol: 1, pan: 0 }, k = 1): void => void (vol * at.vol > 0.015 && out.push({ s, vol: Math.min(1, vol * at.vol), pan: at.pan, k: k * (0.94 + this.roll() * 0.12) }));

    if (!fresh && p.gold > this.gold) say('coin', 0.6);
    this.gold = p.gold;

    // The player's own feet, each as it comes down. In the hush of the held country they are all there is.
    const walking = p.act === 'walk' && !p.dead;
    if (walking && !fresh && p.frame !== this.frame && p.frame & 1) {
      const g = ground(sim, p.x, p.y);
      // On a clear cold night the snow squeaks.
      const cold = g === 'snow' && outdoor(sim) && sim.daylight() < 0.35 && !skyHere(sim)?.match(/snow|heavy|blizzard|overcast/);
      say(`step.${g}`, hushed(sim) ? 0.14 : 0.34, undefined, cold ? 1.22 : 1);
    }
    this.frame = p.frame;

    const held = silent(sim);
    let feet = 0;
    for (const a of sim.rs.actors) {
      const w = this.was.get(a.id);
      const now: Was = { frame: a.frame, walk: a.act === 'walk', wind: a.ai.wind ?? 0, draw: a.ai.draw ?? 0, warned: a.ai.warned ?? 0, seen: a.ai.seen ?? 0, doing: a.kind === 'enemy' ? doing(a) : '', next: w?.next ?? tick + 40 + Math.floor(this.roll() * 200) };
      this.was.set(a.id, now);
      if (!w || a.act === 'dead' || a.ai.gone || coming(a) || (a.ai.frozen ?? 0) > 0) continue;
      const at = placed(sim, a.x, a.y);
      const spec = (a.kind === 'npc' ? sim.content.chars[a.ref]?.spec : sim.content.enemies[a.ref]?.spec);
      const body = spec?.body ?? 'human';
      const big = spec?.size ?? 1;
      if (now.walk && !(a.ai.alt > 0) && body !== 'bird' && a.frame !== w.frame && a.frame & 1 && feet < 3) {
        feet++;
        const fast = now.doing === 'flee';
        const g = ground(sim, a.x, a.y);
        if (body === 'deer') say('step.hoof', fast ? 0.5 : 0.07, at);
        else if (body === 'human') say(`step.${g}`, 0.2, at, 0.9 / big);
        else say(`step.${g}`, body === 'bear' ? 0.42 : fast || a.ai.seen ? 0.2 : 0.05, at, body === 'bear' ? 0.6 : body === 'rat' ? 2 / big : 1.35);
      }
      if (a.kind === 'npc' || held) continue;
      const voice = VOICE[body];
      const high = voice ? voice[1] / Math.sqrt(big) : 1;
      // A blow being wound up is heard before it lands, and so is a bow being drawn.
      if (now.draw && !w.draw) say(sim.content.enemies[a.ref]?.throws ? 'gather' : 'draw', 0.6, at);
      else if (now.wind && !w.wind) say(voice ? 'snarl' : 'heft', 0.62, at, voice ? high : 1 / big);
      if (voice) {
        if ((now.warned && !w.warned) || (now.seen && !w.seen)) (say(voice[0], 0.7, at, high), (now.next = tick + 90));
        else if (tick >= now.next) {
          // One that keeps its ground lets anybody near it know, for as long as they are near it.
          if (hostile(sim, a) && (now.warned || now.seen) && a.act !== 'sit' && at.vol > 0.25) say(voice[0], keeping(sim, a) ? 0.5 : 0.4, at, high);
          now.next = tick + 90 + Math.floor(this.roll() * 120);
        }
      } else if (body === 'bird') {
        // Up over a kill, they say so; before a storm they fly low, and are quiet.
        if (now.doing === 'circle' && tick >= now.next) {
          if (!flyLow(sim)) say('raven', 0.42, at);
          now.next = tick + 50 + Math.floor(this.roll() * 130);
        }
      } else if (body === 'deer') {
        if (now.doing === 'flee' && w.doing !== 'flee') say('snort', 0.55, at);
      } else if (body === 'fox' && tick >= now.next) {
        if (sim.daylight() < 0.35 && now.doing === 'graze') say('fox', 0.4, at);
        now.next = tick + 260 + Math.floor(this.roll() * 500);
      }
    }
    for (const id of [...this.was.keys()]) if (!sim.rs.actors.some((a) => a.id === id)) this.was.delete(id);

    this.about(sim, say, tick);
    return out;
  }

  /** What makes a sound of its own accord, now and then: what the place has in it, and whoever is at work. */
  private about(sim: Sim, say: (s: string, vol: number, at?: Steady, k?: number) => void, tick: number): void {
    const each = (key: string, d: SoundDef, x: number, y: number): void => {
      const [lo, hi] = d.every;
      const next = this.due.get(key);
      const wait = (): number => tick + lo + Math.floor(this.roll() * (hi - lo + 1));
      // Come into the middle of it: not everything at once.
      if (next === undefined || next - tick > hi) return void this.due.set(key, tick + Math.floor(this.roll() * hi));
      if (tick < next) return;
      this.due.set(key, wait());
      if (all(sim, d.if)) say(d.s, d.vol ?? 0.4, placed(sim, x, y, d.half));
    };
    const { room } = sim;
    (room.hears ?? []).forEach((d, k) => each(`r${k}`, d, d.x ?? sim.p.x, d.y ?? sim.p.y));
    if (silent(sim)) return;
    if (space(sim) === 'vault') (sim.content.sounds?.under ?? []).forEach((d, k) => each(`u${k}`, d, sim.p.x + 120, sim.p.y));
    const drawn = sim.content.sounds?.props;
    const seen = (p: { t: string; x: number; y: number }): void => void (drawn?.[p.t] && each(`${p.t}:${p.x},${p.y}`, drawn[p.t], p.x, p.y));
    if (drawn) {
      room.scene.props.forEach(seen);
      for (const w of room.scene.when ?? []) if (w.props?.some((p) => drawn[p.t]) && all(sim, w.if)) w.props.forEach(seen);
    }
    for (const a of sim.rs.actors) if (a.kind === 'npc') (sim.content.chars[a.ref]?.hears ?? []).forEach((d, k) => each(`${a.id}/${k}`, d, a.x, a.y));
    // Ravens over a kill one place off are heard from here on a still day, as they are seen.
    if (tick % 40 === 0 && this.roll() < 0.12 && windHere(sim) < 1.5 && !flyLow(sim)) {
      const sides = ravensNear(sim, (['n', 'e', 's', 'w'] as const).filter((s) => made(sim.content, sim.room.exits?.[s] ?? '')));
      const side = sides[Math.floor(this.roll() * sides.length)];
      if (side) say('raven.far', 0.3, { vol: 1, pan: side === 'e' ? 0.7 : side === 'w' ? -0.7 : 0 });
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Wolves, a long way off

/** How many places off a howl carries: far through fog and a still night, and hardly at all in a storm. */
const CARRIES: Record<string, number> = { fog: 5, wind: 2, heavy: 2, blizzard: 1, rain: 3, snow: 3 };
/** Every so many ticks of the night there is a chance of one, and another pack may answer it this much later. */
const BEAT = 100;
const ANSWER = 64;

/** Does something of this kind keep a place, as things stand? Nothing is made to find out: where nobody has been, what the country is laid out with is still there. */
function keeps(sim: Sim, kind: string, x: number, y: number): boolean {
  const c = sim.content;
  const id = wildId(x, y);
  const hand = Object.keys(c.frontier!.grid).find((k) => c.frontier!.grid[k][0] === x && c.frontier!.grid[k][1] === y);
  if (hand) return (c.rooms[hand]?.spawns ?? []).some((s) => s.kind === kind && !sim.state.rooms[hand]?.dead.includes(s.id) && all(sim, s.if));
  if (tamed(sim, id)) return false;
  return made(c, id) ? sim.kept(id) && !!roomOf(c, id)?.spawns?.some((s) => s.kind === kind) : keeperAt(c, x, y) === kind;
}

/** Where wolves are, about here, the nearest first: how many places east and south of the player each is. */
export function wolvesAbout(sim: Sim, reach: number): [number, number][] {
  const kind = sim.content.sounds?.howls;
  const here = sim.content.frontier && cellOf(sim.content, sim.state.room);
  if (!kind || !here) return [];
  const out: [number, number][] = [];
  for (let dy = -reach; dy <= reach; dy++)
    for (let dx = -reach; dx <= reach; dx++) if ((dx || dy) && Math.hypot(dx, dy) <= reach && keeps(sim, kind, here[0] + dx, here[1] + dy)) out.push([dx, dy]);
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
}

/** The way to something, as anybody would say it who had only heard it: "north-east". */
export function bearing(dx: number, dy: number): string {
  const ns = dy < 0 ? 'north' : 'south';
  const ew = dx > 0 ? 'east' : 'west';
  return Math.abs(dx) > 2 * Math.abs(dy) ? ew : Math.abs(dy) > 2 * Math.abs(dx) ? ns : `${ns}-${ew}`;
}
const howFar = (dx: number, dy: number): 'near' | 'off' | 'far' => (Math.hypot(dx, dy) < 1.6 ? 'near' : Math.hypot(dx, dy) < 2.9 ? 'off' : 'far');

/**
 * Each tick, out of doors: at night the wolves of the country may be heard, from where they are.
 * One pack begins it, and another, if there is another, answers. The first of a night is told in
 * words as well, out beyond the valley, for anybody who is playing without the sound.
 */
export function howls(sim: Sim): void {
  const { tick, flags } = sim.state;
  const first = tick % BEAT === 0;
  if ((!first && tick % BEAT !== ANSWER) || !sim.content.sounds?.howls || !outdoor(sim) || sim.daylight() > 0.2 || silent(sim)) return;
  if (mix(Math.floor(tick / BEAT), sim.content.frontier?.seed ?? 1, 9103) % 8) return;
  if (sim.rs.actors.some((a) => hostile(sim, a) && !keeping(sim, a))) return;
  const reach = weatherOn(sim) ? CARRIES[skyNow(sim)] ?? 4 : 4;
  const [from, other] = wolvesAbout(sim, reach);
  const at = first ? from : other;
  if (!at) return;
  const [dx, dy] = at;
  const far = howFar(dx, dy);
  sim.sound(far === 'near' ? 'howl' : 'howl.far', { vol: far === 'near' ? 0.6 : Math.max(0.14, 0.62 / Math.hypot(dx, dy)), pan: Math.max(-0.8, Math.min(0.8, dx / 2)), k: first ? 1 : 1.12 });
  if (!first) return;
  flags['howl.at'] = `${tick}|${bearing(dx, dy)}|${far}`;
  const night = Math.floor(tick / 9600);
  if (!sim.afield() || flags['howl.told'] === night) return;
  flags['howl.told'] = night;
  sim.note(sim.content.sounds.words[`howl.${far}`].replace('%w', bearing(dx, dy)));
}

// ---------------------------------------------------------------------------------------------
// LISTEN

const SIDES: Record<Side, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

export const underground = (id: string): boolean => !!parseCrypt(id) || !!parseVaultRoom(id);

/** What is about in a place next door, by the sort of noise it makes, or nothing. */
function next(sim: Sim, to: string): string | null {
  const c = sim.content;
  const at = parseWild(to);
  const alive = (def: RoomDef | undefined): string | undefined => (def?.spawns ?? []).find((s) => hears(s.kind) && !(c.enemies[s.kind]?.undead && sim.atRest()) && !sim.state.rooms[to]?.dead.includes(s.id) && all(sim, s.if))?.kind;
  const hears = (kind: string): boolean => !!c.sounds?.words[`next.${kind}`];
  // Under the ground, through a door: whatever walks there.
  if (!at && underground(to)) return alive(roomOf(c, to)) ?? null;
  if (!at || made(c, to)) return at && !sim.kept(to) ? null : alive(roomOf(c, to)) ?? null;
  const kind = tamed(sim, to) ? null : keeperAt(c, at[0], at[1]);
  return kind && hears(kind) ? kind : null;
}

/** Stand still, and say what there is to be heard: here, and in the places about, if the wind lets anybody hear them. */
export function listen(sim: Sim): void {
  const words = sim.content.sounds?.words;
  if (!words) return;
  const h = heard(sim);
  if (h.held) return sim.say(words.held);
  const out: string[] = [];
  if (h.space === 'open') {
    const w = h.wind;
    out.push(words[w < 0.45 ? 'wind.0' : w < 1.1 ? 'wind.1' : w < 2 ? 'wind.2' : 'wind.3']);
    if (h.rain) out.push(words.rain);
    else if (h.snow > 0.2 && w < 2) out.push(words.snow);
    if (h.fog) out.push(words.fog);
    if (h.trees > 0.4 && w > 0.45 && w < 2) out.push(words.trees);
  } else out.push(words[h.space === 'vault' ? 'under' : h.wind > 0.5 ? 'roof' : 'room']);
  if (h.fire.vol > 0.15) out.push(words.fire);
  const hum = h.space === 'vault' && humOf(sim, sim.room);
  if (hum) out.push(`${words.here} ${hum.say}`);
  else if (h.water.vol > 0.5) out.push(words.water);
  else if (h.water.vol > 0) out.push(words.thaw);
  // Whatever is here and cannot be seen for the weather is heard all the same.
  const here = new Set(sim.rs.actors.filter((a: ActorState) => a.kind === 'enemy' && a.act !== 'dead' && !a.ai.gone && !coming(a)).map((a) => a.ref));
  const close = [...here].filter((kind) => words[`here.${kind}`]);
  // (What lies asleep at its post is heard to be asleep.)
  const asleep = (kind: string): boolean => sim.rs.actors.some((a) => a.ref === kind && a.act === 'sit' && keeping(sim, a));
  for (const kind of close) out.push((asleep(kind) && words[`asleep.${kind}`]) || words[`here.${kind}`]);
  if (h.space === 'open' && h.wind >= 2) out.push(words.lost);
  else {
    const told = new Set<string>();
    // Sound comes up a stair and down one, whether or not the way through is clear.
    const stairs = (sim.room.doors ?? []).filter((d) => underground(d.to) || h.space === 'vault').map((d): [string, string] => [words[!underground(sim.state.room) ? 'under.ground' : d.out ? 'above' : 'below'], d.to]);
    const ways: [string, string][] = h.space === 'open'
      ? [...(Object.entries(sim.room.exits ?? {}) as [Side, string][]).map(([s, to]): [string, string] => [words.beyond.replace('%w', SIDES[s]), to]), ...stairs]
      : stairs;
    for (const [where, to] of ways) {
      const kind = to && next(sim, to);
      const humming = underground(to) ? humOf(sim, roomOf(sim.content, to))?.say : undefined;
      if ((!kind && !humming) || told.has(where)) continue;
      told.add(where);
      if (humming) out.push(`${where} ${humming}`);
      if (kind) out.push(`${humming ? words.too : where} ${(underground(to) && words[`under.${kind}`]) || words[`next.${kind}`]}`);
    }
    const [when, way, far] = String(sim.state.flags['howl.at'] ?? '').split('|');
    if (when && sim.state.tick - Number(when) < 1200 && h.space === 'open') out.push(words[`heard.${far}`].replace('%w', way));
    else if (!told.size && !close.length && !thawAt(sim)) out.push(words[h.space === 'open' ? 'settling' : h.space === 'vault' ? 'nothing' : '']);
  }
  sim.say(out.filter(Boolean).join(' '));
}
