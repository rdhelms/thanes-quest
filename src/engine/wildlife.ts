// The wild's own animals: what lives where, and when, and what it does about anybody who comes
// by. Nothing here fights. Deer keep two places, one to feed in by day and one to lie up in by
// night, and go between them at dusk and dawn by the same trodden way; hares sit tight in their
// forms by day and feed by night; ptarmigan go about in flocks and all go if one does; a fox hunts
// the hares wherever both are about; ravens gather wherever something has been killed.
//
// All of it is laid out from each place's own dice (see populate), after the place itself is
// made, so that nothing else in it moves; and all of it keeps the game's clock (see due).
// What the player can do about it: watch, follow, read the snow, hunt, set snares, and fish
// through the ice; all in Content.wildlife's words.

import { full } from './pack';
import { byFire, hushed, moveToward } from './combat';
import { warm } from './cold';
import { greatAt } from './greats';
import { cellOf, countryAt, depthOf, edgeOf, keeperAt, kindAt, nameAt, onDeadRoad, parseWild, roomOf, saidAt, sights, wayTo, wildId } from './frontier';
import { gainSkill, hasPerk, practiseOnce } from './growth';
import { placed } from './heard';
import { mix, stream } from './noise';
import { all, run } from './rules';
import { PW, footOf } from './scene';
import { DAY_LENGTH, type Sim } from './sim';
import { legAt } from './trails';
import { tamed } from './settle';
import { filled, flyLow, lyingUp, sheltering, shyIn, spelt } from './weather';
import { thawAt } from './thaw';
import { countryOf } from './works';
import type { ActorState, Cond, Content, EnemyDef, LayerDef, PropDef, RoomDef, Rule, SpawnDef, ThingDef, WildlifeDef } from './types';

type Side = 'n' | 's' | 'e' | 'w';
const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const BACK: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
const WAY: Record<Side, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

// ---------------------------------------------------------------------------------------------
// The day's hours

/** How far through the day it is, from first light (0) round to the next (1): as sim.daylight counts it. */
export const phaseAt = (tick: number): number => ((tick + DAY_LENGTH * 0.12) % DAY_LENGTH) / DAY_LENGTH;

/** Is a time of day within hours that may run on past midnight ([0.6, 0.1])? */
export const inHours = (ph: number, h: [number, number]): boolean => (h[0] <= h[1] ? ph >= h[0] && ph < h[1] : ph >= h[0] || ph < h[1]);

/**
 * Is whatever a spawn puts here about at this time of day? By day or by night, within its own
 * hours if it keeps any, and, for one of a herd, not if it was killed in the herd's other place.
 */
export function due(sim: Sim, s: SpawnDef): boolean {
  // What means harm keeps off a road that people use, and away from where they live.
  if (!sim.content.enemies[s.kind]?.habit && tamed(sim, sim.state.room)) return false;
  // Nor does it come where the light of the beacon falls.
  if (!sim.content.enemies[s.kind]?.habit && !s.post && countryOf(sim)?.lit(sim, sim.state.room)) return false;
  // Ground that has been hunted out has nothing on it to hunt.
  if (sim.content.enemies[s.kind]?.ai === 'prey' && countryOf(sim)?.thin(sim, sim.state.room)) return false;
  if (s.when === 'night' && sim.daylight() > 0.35) return false;
  if (s.when === 'day' && sim.daylight() < 0.5) return false;
  // Out of their hours, unless a storm has sent a herd into the trees early; and nothing is out that is under cover from the weather.
  if (s.hours && !inHours(phaseAt(sim.state.tick), s.hours) && !lyingUp(sim, s)) return false;
  if (sheltering(sim, s)) return false;
  if (s.herd) {
    // The same deer, in the herd's other place: one shot there is not here either.
    const m = /^(.*):(?:herd|lie([nsew]))(\d+)$/.exec(s.id);
    const [mine, there] = [parseWild(m?.[1] ?? ''), parseWild(s.herd)];
    const back = mine && there ? (['n', 's', 'e', 'w'] as Side[]).find((d) => there[0] + STEP[d][0] === mine[0] && there[1] + STEP[d][1] === mine[1]) : undefined;
    const twin = m?.[2] ? `${s.herd}:herd${m[3]}` : `${s.herd}:lie${back ?? 'n'}${m?.[3] ?? 0}`;
    const rs = sim.state.rooms[s.herd];
    const fell = rs?.deadAt?.[twin];
    if (rs?.dead.includes(twin) && !(s.respawn && fell !== undefined && sim.state.tick - fell >= s.respawn)) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------------------------
// Herds

export interface Herd {
  kind: string;
  /** Where it feeds by day, and where it lies up at night. */
  feed: [number, number];
  lie: [number, number];
  /** Which way the lying-up place is from the feeding ground. */
  side: Side;
  n: number;
}

/** What goes in herds in a cell, and how it lives: the deer, but for a country that has something else. */
const herdIn = (c: Content, X: number, Y: number): Pick<WildlifeDef['herd'], 'kind' | 'feed' | 'shelter' | 'odds' | 'n'> => countryAt(c, X, Y)?.herd ?? c.wildlife!.herd;
/** Does this kind go in herds, that keep one place by day and another by night? */
const inHerds = (c: Content, kind: string | undefined): boolean => !!kind && (kind === c.wildlife!.herd.kind || !!c.frontier?.countries?.some((l) => l.herd?.kind === kind));

/** Is a cell free for a herd: nothing keeping ground there, no landmark, not on the dead's road, not a place written by hand. */
function free(c: Content, x: number, y: number): boolean {
  return !keeperAt(c, x, y) && !onDeadRoad(c, x, y) && !sights(c).has(wildId(x, y)) && !greatAt(c, x, y);
}

/** The herd that feeds in this cell by day, if one does, and where it goes to lie up. From the cell's position alone. */
export function herdOf(c: Content, X: number, Y: number): Herd | null {
  const w = c.wildlife;
  const f = c.frontier;
  if (!w || !f) return null;
  const biome = kindAt(c, X, Y);
  const own = herdIn(c, X, Y);
  if (!biome || !own.feed.includes(biome) || depthOf(c, X, Y) < 1) return null;
  const r = stream(mix(X, Y, f.seed, 5003));
  if (r() >= own.odds || !free(c, X, Y)) return null;
  const sides: Side[] = ['n', 'e', 's', 'w'];
  for (let i = sides.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [sides[i], sides[j]] = [sides[j], sides[i]];
  }
  const n = own.n[0] + Math.floor(r() * (own.n[1] - own.n[0] + 1));
  for (const side of sides) {
    const [nx, ny] = [X + STEP[side][0], Y + STEP[side][1]];
    const k = kindAt(c, nx, ny);
    if (!k || !own.shelter.includes(k) || edgeOf(c, X, Y, side) !== 'open' || !free(c, nx, ny)) continue;
    return { kind: own.kind, feed: [X, Y], lie: [nx, ny], side, n };
  }
  return null;
}

/** The herds that come in to lie up in this cell at night. */
export function herdsLyingAt(c: Content, X: number, Y: number): Herd[] {
  const out: Herd[] = [];
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    const h = herdOf(c, X + STEP[side][0], Y + STEP[side][1]);
    if (h && h.lie[0] === X && h.lie[1] === Y) out.push(h);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Laying out what lives in a place

/**
 * What lives in a place made: added once it is made, from dice of its own, so that nothing else
 * in it moves for it. The chance-met deer of the old country give way to herds that keep hours.
 */
export function populate(c: Content, X: number, Y: number, def: RoomDef, reach: (x: number, y: number) => boolean): RoomDef {
  const w = c.wildlife;
  const f = c.frontier;
  const biome = kindAt(c, X, Y);
  const id = wildId(X, Y);
  if (!w || !f || !biome || biome === 'pass' || sights(c).has(id) || onDeadRoad(c, X, Y)) return def;
  const great = greatAt(c, X, Y);
  const r = stream(mix(X, Y, f.seed, 5101));
  const spawns = (def.spawns ?? []).filter((s) => !(s.id === `${id}:game` && s.kind === w.herd.kind));
  // Nothing grazes, or sits in its form, on ground that something with teeth is keeping.
  const kept = spawns.some((s) => s.post && !c.enemies[s.kind]?.undead);
  const things = [...(def.things ?? [])];
  const layers = [...def.scene.layers];
  const when = [...(def.scene.when ?? [])];
  const rules = [...(def.rules ?? [])];
  const props = def.scene.props;
  const roomy = (x: number, y: number, r0: number): boolean =>
    reach(x, y) && !props.some((p) => Math.abs(p.x - x) < r0 + 8 && Math.abs(p.y - y) < 8) && !things.some((t) => t.reach !== 400 && Math.abs(t.x - x) < r0 + 6 && Math.abs(t.y - y) < 8);
  const spot = (x0: number, x1: number, y0: number, y1: number, r0 = 8): [number, number] | null => {
    for (let k = 0; k < 14; k++) {
      const x = Math.round(x0 + r() * (x1 - x0));
      const y = Math.round(y0 + r() * (y1 - y0));
      if (roomy(x, y, r0)) return [x, y];
    }
    return null;
  };
  const exits = Object.keys(def.exits ?? {}) as Side[];
  const anySide = (): Side => exits[Math.floor(r() * exits.length)] ?? 'w';
  const placed = new Set<string>();
  const ways: string[] = [];
  const big = (kind: string): boolean => c.enemies[kind]?.spec.body === 'bird' && (c.enemies[kind]?.spec.size ?? 1) > 1.3;
  const add = (kind: string, n: number, at: [number, number], spread: number, more: Partial<SpawnDef>, tag = kind): void => {
    for (let k = 0; k < n; k++) {
      const place = (): [number, number] => spot(at[0] - spread, at[0] + spread, at[1] - spread / 3, at[1] + spread / 3) ?? at;
      let [x, y] = place();
      // (Big birds are not set down on top of one another.)
      if (big(kind)) for (let go = 0; go < 6 && spawns.some((s) => s.kind === kind && Math.abs(s.x - x) < 20 && Math.abs(s.y - y) < 8); go++) [x, y] = place();
      spawns.push({ id: `${id}:${tag}${k}`, kind, x, y, respawn: 5000, ...more });
    }
    placed.add(kind);
  };
  // Prints from where they keep to the side they come and go by, trodden into a way.
  const trodden = (from: [number, number], side: Side, seed: number): void => {
    const [ex, ey] = side === 'e' ? [326, from[1] + 4] : side === 'w' ? [-6, from[1] - 4] : side === 'n' ? [from[0] + 20, def.scene.walkTop - 2] : [from[0] - 16, 206];
    for (const off of [-3, 0, 3]) layers.push({ t: 'prints', v: 'hoof', seed: seed + off, fade: off ? 1 : 0, pts: [[from[0] + off * 2, from[1] + off], [ex + off * 2, ey + off]] } as LayerDef);
  };
  let wayBy: Side | null = null;
  const tracksFree = !things.some((t) => t.nouns.includes('tracks')) && !legAt(c, X, Y);
  const name = (x: number, y: number): string => nameAt(c, x, y);

  // A herd that feeds here by day, and the way it goes to lie up.
  const herd = !kept && biome !== 'valley' ? herdOf(c, X, Y) : null;
  if (herd) {
    const centre = spot(herd.side === 'e' ? 60 : herd.side === 'w' ? 170 : 80, herd.side === 'e' ? 150 : herd.side === 'w' ? 260 : 240, 134, 158, 14);
    if (centre) {
      add(herd.kind, herd.n, centre, 30, { hours: w.herd.day, by: herd.side, herd: wildId(...herd.lie) }, 'herd');
      if (tracksFree) {
        trodden(centre, herd.side, mix(X, Y, 5107) % 900);
        wayBy = herd.side;
        things.push({ id: 'herdway', nouns: ['tracks'], x: centre[0], y: centre[1] + 4, reach: 400, look: w.words.herdFeedTracks.replace('%w', WAY[herd.side]).replace('%s', name(...herd.lie)) });
      }
      ways.push(w.orun.herdFeed.replace('%w', WAY[herd.side]));
    }
  }
  // Herds that come in from where they feed to lie up here at night, out of the wind.
  for (const h of kept ? [] : herdsLyingAt(c, X, Y)) {
    const from = BACK[h.side];
    const centre = spot(from === 'e' ? 70 : from === 'w' ? 160 : 80, from === 'e' ? 160 : from === 'w' ? 250 : 240, 136, 160, 14);
    if (!centre) continue;
    add(h.kind, h.n, centre, 26, { hours: w.herd.night, by: from, herd: wildId(...h.feed) }, `lie${from}`);
    if (tracksFree && !things.some((t) => t.id === 'herdway')) {
      trodden(centre, from, mix(X, Y, 5109) % 900);
      wayBy = from;
      things.push({ id: 'herdway', nouns: ['tracks'], x: centre[0], y: centre[1] + 4, reach: 400, look: w.words.herdLieTracks.replace('%w', WAY[from]).replace('%s', name(...h.feed)) });
    }
    ways.push(w.orun.herdLie.replace('%w', WAY[from]));
  }
  // Everything else that lives here, by the kind of country; and what only one of the countries has,
  // which is dealt first and by dice of its own, so that no more of the rest are moved for it than need be.
  const only = kept || great ? [] : countryAt(c, X, Y)?.live ?? [];
  const theirs = stream(mix(X, Y, f.seed, 5113));
  if (!kept)
    for (const life of [...only, ...w.live]) {
      const odds = life.in[biome] ?? 0;
      const roll = (only.includes(life) ? theirs : r)();
      if (!odds || roll >= odds || (life.with && !placed.has(life.with))) continue;
      const n = life.n[0] + Math.floor(r() * (life.n[1] - life.n[0] + 1));
      const at = spot(40, 280, 132, 166, 10);
      if (!at) continue;
      add(life.kind, n, at, c.enemies[life.kind]?.habit?.flock ? (big(life.kind) ? 46 : 18) : 70, { ...(life.hours ? { hours: life.hours } : {}), by: anySide() });
      if (w.orun[life.kind]) ways.push(w.orun[life.kind]);
    }
  // Wherever something has been killed and left lying, by day, the ravens.
  const kill = things.find((t) => t.id === 'kill');
  if (kill) {
    const n = w.ravens.n[0] + Math.floor(r() * (w.ravens.n[1] - w.ravens.n[0] + 1));
    add(w.ravens.kind, n, [kill.x, kill.y - 2], 14, { hours: w.ravens.hours, by: anySide() });
    if (w.orun[w.ravens.kind]) ways.push(w.orun[w.ravens.kind]);
  }

  // Where a snare would go: on a hare's run where there are hares, or anywhere there is room.
  const hares = spawns.find((s) => s.kind === w.snare.takes);
  const loop = (hares ? spot(hares.x - 40, hares.x + 40, 146, 164, 8) : null) ?? spot(40, 280, 148, 166, 8);
  if (loop) {
    const set = { flag: `snare.${id}` };
    things.push({
      id: 'snare', nouns: ['trap'], x: loop[0], y: loop[1], reach: 26, hidden: true, look: w.words.snareLook,
      lookWhen: [{ if: [{ flag: `snare.${id}.got`, is: 'hare' }], look: w.words.snareLookCaught }],
    });
    when.push({ if: [set, { not: { flag: `snare.${id}.got`, is: 'hare' } }], props: [{ t: 'snare', x: loop[0], y: loop[1] }] }, { if: [set, { flag: `snare.${id}.got`, is: 'hare' }], props: [{ t: 'snare', x: loop[0], y: loop[1], v: 'hare' }] });
  }
  // On a mere, where a hole could be cut in the ice.
  // (Not where the place has its own business with the ice: something sunk in it, say.)
  const ice = layers.find((l) => l.t === 'ice');
  const iceTaken = rules.some((x) => [x.on ?? []].flat().some((o) => /^(?:fish\b|(?:chop|dig) (?:tarn|chest|hole))/.test(o)));
  if (ice && !iceTaken) {
    const hx = Math.round(Number(ice.x ?? 160) + (r() - 0.5) * Number(ice.rx ?? 40) * 0.6);
    const hy = Math.round(Number(ice.y ?? 156));
    const hole = iceHole(w, id, hx, hy);
    things.push(hole.thing);
    when.push(...hole.when);
    rules.unshift(...hole.rules);
  }
  // The deer's trodden way can be followed, and read for how new it is: it is not "no prints here".
  const way = things.find((t) => t.id === 'herdway');
  if (way) {
    const side = wayBy ?? 'n';
    const noTracks = f.text.noTracks;
    for (let k = rules.length - 1; k >= 0; k--) if (rules[k].do?.some((e) => 'say' in e && e.say === noTracks)) rules.splice(k, 1);
    rules.unshift(
      { on: ['follow tracks', 'follow', 'follow stag', 'follow tracks stag'], do: [{ cmd: `go ${WAY[side]}` }, { note: w.words.herdFollow.replace('%w', WAY[side]) }] },
      { on: ['age tracks', 'age'], do: [{ say: w.words.herdAge }] },
    );
  }
  // What ORUN shows of the comings and goings here, after anything else the place has to show.
  if (ways.length) rules.push({ on: 'orun', do: [{ say: w.words.orun.replace('%s', listed(ways)) }] });
  // ISKA where something is about: whatever it was doing, it is doing no longer.
  for (const kind of [...placed]) if (w.words[`iska.${kind}`]) rules.push({ on: 'iska', if: [{ life: kind, held: true }], do: [{ say: w.words[`iska.${kind}`] }] });
  return { ...def, spawns, things, rules, scene: { ...def.scene, layers, when } };
}

const ICED: Cond = { not: { thaw: 3 } };
/** Where a hole could be cut in the ice of a mere or a river, and fished through: the thing, the hole as drawn, and what the words do to it. */
export function iceHole(w: WildlifeDef, id: string, x: number, y: number): { thing: ThingDef; when: NonNullable<RoomDef['scene']['when']>; rules: Rule[] } {
  const hole = `hole.${id}`;
  return {
    thing: { id: 'hole', nouns: ['hole'], x, y, reach: 30, hidden: true, look: w.words.holeLook, lookWhen: [{ if: [{ due: hole }], look: w.words.holeSkinned }] },
    when: [{ if: [{ flag: hole }, ICED, { not: { due: hole } }], props: [{ t: 'icehole', x, y, v: 'cut' }] }, { if: [{ flag: hole }, ICED, { due: hole }], props: [{ t: 'icehole', x, y, v: 'skin' }] }],
    // ISKA over an open hole closes it again: water stills, and is ice.
    // VETH breaks it open. Both before what the mere has to say to either word.
    rules: [
      { on: 'iska', if: [{ flag: hole }, ICED, { not: { due: hole } }], do: [{ set: hole, to: 1 }, { say: w.words.iskaHole }] },
      { on: 'veth', if: [{ wild: 'atHole' }], do: [{ run: 'wildHole' }] },
    ],
  };
}

const listed = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join('; ')}; and ${xs[xs.length - 1]}`);

// ---------------------------------------------------------------------------------------------
// What they do

const M = { graze: 0, rest: 1, flee: 2, fly: 3, hunt: 4, leave: 5, arrive: 6, carry: 7, circle: 8, pounce: 9 } as const;
const DOING = ['graze', 'rest', 'flee', 'fly', 'hunt', 'move', 'move', 'carry', 'circle', 'hunt'];

/** What an animal is doing just now, as its words have it ('graze', 'rest', 'held', ...). */
export function doing(a: ActorState): string {
  if ((a.ai.frozen ?? 0) > 0) return 'held';
  if (a.ai.mode === M.leave && a.ai.dig > 0) return 'dig';
  return DOING[a.ai.mode ?? 0] ?? 'graze';
}

/** What LOOK says of an animal at what it is doing, of one and of several; or nothing, for its kind's own words. */
export function doingWords(def: EnemyDef, a: ActorState, room = ''): [string, string] | undefined {
  const said = def.habit?.doing[doing(a)];
  if (!said || typeof said[0] === 'string') return said as [string, string] | undefined;
  // One of several ways of saying it, the same each time in one place, and not the same from place to place.
  const list = said as [string, string][];
  let h = 7;
  for (const ch of room + def.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

/** Ids of whatever ran off out of this place while the player was in it: it does not come straight back. */
const fled = new WeakMap<Sim, { room: string; ids: Set<string> }>();
function gone(sim: Sim): Set<string> {
  let g = fled.get(sim);
  if (!g || g.room !== sim.state.room) fled.set(sim, (g = { room: sim.state.room, ids: new Set() }));
  return g.ids;
}

const spawnOf = (sim: Sim, a: ActorState): SpawnDef | undefined => (sim.room.spawns ?? []).find((s) => s.id === a.id);
const live = (a: ActorState): boolean => a.kind === 'enemy' && a.act !== 'dead' && !a.ai.gone;

/** Out of the picture by the nearest side, or the side given. */
function offEdge(sim: Sim, a: ActorState, side: Side, speed: number, beast = true): void {
  const sc = sim.scene();
  const [tx, ty] = side === 'e' ? [PW + 20, a.y] : side === 'w' ? [-20, a.y] : side === 'n' ? [a.x, sc.walkTop - 10] : [a.x, footOf() + 10];
  const [x0, y0] = [a.x, a.y];
  moveToward(sim, a, tx, ty, speed, beast);
  // At the edge, or stuck short of it: away.
  if (a.x < 10 || a.x > PW - 11 || a.y <= sc.walkTop + 2 || a.y >= footOf() - 4 || (Math.abs(a.x - x0) + Math.abs(a.y - y0) < 0.01 && (a.ai.stuck = (a.ai.stuck ?? 0) + 1) > 30)) a.ai.gone = 1;
}

/** Whoever came in by a side goes out by it; anything else, by whichever side is furthest from the player. */
function awaySide(sim: Sim, a: ActorState): Side {
  const p = sim.p;
  return p.x > a.x ? 'w' : 'e';
}

/** Something has just put the wind up one of a flock: they all go. */
function flockAlarm(sim: Sim, a: ActorState): boolean {
  const fell = (b: ActorState): boolean => b.act === 'dead' && sim.state.tick - (sim.rs.deadAt?.[b.id] ?? -1e9) < 80;
  return sim.rs.actors.some((b) => b !== a && b.ref === a.ref && ((live(b) && (b.ai.mode === M.flee || b.ai.mode === M.fly || b.ai.mode === M.circle)) || fell(b)) && Math.hypot(b.x - a.x, b.y - a.y) < 120);
}

/** Something that hunts this kind of animal, close and not creeping. */
function hunted(sim: Sim, a: ActorState): boolean {
  return sim.rs.actors.some((b) => {
    const h = sim.content.enemies[b.ref]?.habit;
    // (Whether it sees the spring coming is settled when the spring is made.)
    return h?.hunts === a.ref && live(b) && b.ai.mode !== M.pounce && Math.hypot(b.x - a.x, (b.y - a.y) * 2) < (b.ai.mode === M.hunt ? 9 : 30);
  });
}

/** Something living on the move that is nobody's quarry (a wolf off its kill, a reaver) coming near. The dead going by, nothing wild minds. */
function menaced(sim: Sim, a: ActorState, shy: number): boolean {
  return sim.rs.actors.some((b) => {
    const d = sim.content.enemies[b.ref];
    return b.kind === 'enemy' && d && !d.habit && !d.undead && d.ai !== 'prey' && b.act !== 'dead' && !b.ai.gone && !(b.ai.post > 0) && !(b.ai.frozen > 0) && Math.hypot(b.x - a.x, (b.y - a.y) * 2) < shy;
  });
}

export function beastAI(sim: Sim, a: ActorState, def: EnemyDef): void {
  const h = def.habit!;
  const ai = a.ai;
  const p = sim.p;
  const sp = spawnOf(sim, a);
  const dist = Math.hypot(p.x - a.x, (p.y - a.y) * 2);
  // Anything wild minds movement more than it minds a shape: somebody standing still can be a good
  // deal nearer than somebody walking, and nearer still if they are hushed.
  // In a fog they let somebody come nearer still.
  const shy = h.shy * (hushed(sim) ? 0.4 : p.act === 'walk' ? 1 : 0.6) * shyIn(sim) * (hasPerk(sim, 'lightfoot') ? 0.8 : 1) * (Number(sim.state.flags.hare ?? 0) > sim.state.tick ? 0.3 : 1);
  // Just come into the place, they have not taken it in yet.
  if ((ai.settle ?? 0) > 0) ai.settle--;
  const tick = sim.state.tick;
  const walk = (on: boolean): void => {
    a.act = on ? 'walk' : a.act;
    if (on) a.frame = Math.floor(++a.t / (h.flies ? 3 : 2)) & 3;
  };

  // Up in the air: away, or round and round over whatever brought it here.
  if (ai.mode === M.fly) {
    ai.alt = Math.min(64, (ai.alt ?? 0) + 1.4);
    a.x += ai.vx ?? 2.4;
    a.dir = (ai.vx ?? 1) > 0 ? 'right' : 'left';
    walk(true);
    if (a.x < -12 || a.x > PW + 12) {
      ai.gone = 1;
      gone(sim).add(a.id);
    }
    return;
  }
  if (ai.mode === M.circle) {
    ai.ang = (ai.ang ?? 0) + 0.035;
    // Before a storm they fly low.
    const want = (flyLow(sim) ? 22 : 52) + (a.t % 7);
    ai.alt = (ai.alt ?? 0) + Math.sign(want - (ai.alt ?? 0)) * 0.8;
    a.x = (ai.cx ?? a.x) + Math.cos(ai.ang) * 46;
    a.dir = Math.sin(ai.ang) > 0 ? 'left' : 'right';
    walk(true);
    // Come down again once whoever drove it up has moved off.
    ai.wait = dist > shy + 50 ? (ai.wait ?? 0) + 1 : 0;
    if (ai.wait > 160) ai.mode = M.arrive;
    return;
  }
  // Coming down out of the air, or in from a side, to where it keeps.
  if (ai.mode === M.arrive) {
    if ((ai.alt ?? 0) > 0) {
      ai.alt = Math.max(0, ai.alt - 1);
      a.x += Math.sign((ai.tx ?? a.x) - a.x) * Math.min(1.6, Math.abs((ai.tx ?? a.x) - a.x));
      walk(true);
      if (ai.alt === 0) ai.mode = M.graze;
      return;
    }
    if (dist < shy || ai.flash > 0) ai.mode = M.graze;
    else {
      moveToward(sim, a, ai.tx ?? a.x, ai.ty ?? a.y, 0.7, true);
      if (Math.hypot((ai.tx ?? a.x) - a.x, (ai.ty ?? a.y) - a.y) < 3 || (ai.at = (ai.at ?? 0) + 1) > 600) ai.mode = M.graze;
      return;
    }
  }
  // Running for it: off the edge of the picture, and away.
  if (ai.mode === M.flee) {
    const side = (['n', 's', 'e', 'w'] as Side[])[ai.side ?? 3];
    // A hare jinks as it goes.
    if (def.spec.body === 'hare' && tick % 9 === 0) a.y += (tick % 18 ? 1 : -1) * 3;
    offEdge(sim, a, side, def.speed);
    if (ai.gone) gone(sim).add(a.id);
    return;
  }
  // Carrying off what it caught.
  if (ai.mode === M.carry) {
    offEdge(sim, a, (['n', 's', 'e', 'w'] as Side[])[ai.side ?? 3], 1.1);
    if (ai.gone) gone(sim).add(a.id);
    return;
  }

  // Something has frightened it: too near, struck at, a fire, one of its flock gone, or what hunts it.
  const fright = ai.flash > 0 || a.hp < (ai.max ?? def.hp) || (dist < shy && !(ai.settle > 0)) || byFire(sim, a.x, a.y) || (h.flock && flockAlarm(sim, a)) || hunted(sim, a) || menaced(sim, a, h.shy * 0.8);
  if (fright && ai.mode !== M.pounce) {
    const side = ai.mode === M.leave && sp?.by && dist >= shy ? sp.by : awaySide(sim, a);
    if (h.flies) {
      // Ravens over a kill only go up and wait; anything else that flies is gone.
      if (h.doing.circle) {
        ai.mode = M.circle;
        ai.cx = Math.max(60, Math.min(PW - 60, a.x));
        ai.ang = a.x < ai.cx ? Math.PI : 0;
        ai.tx = a.x;
        ai.ty = a.y;
      } else {
        ai.mode = M.fly;
        ai.vx = (side === 'w' ? -1 : 1) * (2 + sim.rand() * 0.8);
      }
      sim.sound('wings', placed(sim, a.x, a.y));
      return;
    }
    ai.mode = M.flee;
    ai.side = 'nsew'.indexOf(side);
    return;
  }

  // Its hours are over here: it goes the way it always goes.
  if (sp && ((sp.hours && !inHours(phaseAt(tick), sp.hours) && !lyingUp(sim, sp)) || sheltering(sim, sp))) ai.mode = M.leave;
  if (ai.mode === M.leave) {
    // A bird that sleeps under the snow digs itself in where it is, one and then another.
    if (h.doing.dig) {
      a.act = 'kneel';
      a.frame = 0;
      ai.dig = (ai.dig ?? 0) + 1;
      if (ai.dig > 50 + (Math.round(a.x * 7) % 90)) {
        ai.gone = 1;
        gone(sim).add(a.id);
      }
      return;
    }
    if (h.flies) {
      ai.mode = M.fly;
      ai.vx = sp?.by === 'w' ? -2 : 2;
      return;
    }
    offEdge(sim, a, sp?.by ?? 'w', Math.min(0.8, def.speed));
    return;
  }

  // A hunter, with what it hunts in sight: creep up on it, and spring.
  if (h.hunts) {
    if (ai.mode === M.pounce) {
      const prey = sim.rs.actors.filter((b) => b.ref === h.hunts && live(b)).sort((b, c) => Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(c.x - a.x, c.y - a.y))[0];
      ai.spring = (ai.spring ?? 0) - 1;
      a.act = 'swing';
      a.frame = 0;
      if (prey) {
        a.dir = prey.x > a.x ? 'right' : 'left';
        a.x += Math.sign(prey.x - a.x) * Math.min(2.4, Math.abs(prey.x - a.x));
        a.y += Math.sign(prey.y - a.y) * Math.min(1, Math.abs(prey.y - a.y));
      }
      if (ai.spring > 0) return;
      a.act = 'idle';
      if (prey && live(prey) && prey.ai.mode !== M.flee && Math.hypot(prey.x - a.x, prey.y - a.y) < 10) {
        // Caught: the fox goes off with it, and it is as dead as if an arrow had done it.
        prey.ai.gone = 1;
        prey.act = 'dead';
        if (!prey.id.startsWith('dyn:')) {
          sim.rs.dead.push(prey.id);
          (sim.rs.deadAt ??= {})[prey.id] = tick;
        }
        const w = sim.content.wildlife;
        if (w?.words.foxCaught) sim.note(w.words.foxCaught);
        ai.mode = M.carry;
        ai.side = 'nsew'.indexOf(awaySide(sim, a));
      } else {
        ai.mode = M.graze;
        ai.cool = 240;
      }
      return;
    }
    const prey = ai.cool > 0 ? undefined : sim.rs.actors.filter((b) => b.ref === h.hunts && live(b) && (b.ai.frozen ?? 0) <= 0).sort((b, c) => Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(c.x - a.x, c.y - a.y))[0];
    if (prey && Math.hypot(prey.x - a.x, (prey.y - a.y) * 2) < 170) {
      ai.mode = M.hunt;
      if (Math.hypot(prey.x - a.x, (prey.y - a.y) * 2) < 22) {
        ai.mode = M.pounce;
        ai.spring = 10;
        // Whether the hare saw it coming.
        if (sim.rand() < 0.45) prey.ai.flash = 1;
        return;
      }
      moveToward(sim, a, prey.x - Math.sign(prey.x - a.x) * 4, prey.y, 0.35, true);
      return;
    }
    if (ai.mode === M.hunt) ai.mode = M.graze;
  }

  if (ai.cool > 0) ai.cool--;
  // Resting: a hare sits out the day in its form; deer lie up through the night where they shelter.
  const rest = (h.doing.rest && def.spec.body === 'hare' && sim.daylight() > 0.5) || (!!sp?.id.includes(':lie') && h.doing.rest);
  if (rest) {
    ai.mode = M.rest;
    a.act = 'sit';
    return;
  }
  if (ai.mode === M.rest) ai.mode = M.graze;
  // Feeding: a few steps, and then head down a while. A bird pecks; a fox listens at the snow and jumps.
  if (!(ai.walk > 0)) {
    if ((ai.still ?? 0) > 0) {
      ai.still--;
      a.act = h.flies && ai.still % 40 < 16 ? 'kneel' : def.spec.body === 'fox' && ai.still % 70 < 10 ? 'swing' : 'idle';
      a.frame = 0;
      return;
    }
    ai.walk = 10 + Math.floor(sim.rand() * 18);
    const home = sp ? sp.x : a.x;
    ai.tx = Math.max(24, Math.min(PW - 25, a.x + (sim.rand() - 0.5) * 50 + (home - a.x) * 0.3));
    ai.ty = a.y + (sim.rand() - 0.5) * 6;
  }
  moveToward(sim, a, ai.tx, ai.ty, h.flies ? 0.4 : 0.5, true);
  if (--ai.walk <= 0) ai.still = 50 + Math.floor(sim.rand() * 90);
}

// ---------------------------------------------------------------------------------------------
// Coming and going while the player watches

/** Each tick in the wild: whatever keeps hours here and is now due comes in by its own side. */
export function wildTick(sim: Sim): void {
  if (sim.state.tick % 10 || !parseWild(sim.state.room)) return;
  const rs = sim.rs;
  for (const s of sim.room.spawns ?? []) {
    if (!s.hours) continue;
    if (rs.actors.some((a) => a.id === s.id && !a.ai.gone)) continue;
    if (gone(sim).has(s.id) || !all(sim, s.if) || !due(sim, s)) continue;
    const fell = rs.deadAt?.[s.id];
    if (rs.dead.includes(s.id) && !(s.respawn && fell !== undefined && sim.state.tick - fell >= s.respawn)) continue;
    rs.actors = rs.actors.filter((a) => a.id !== s.id);
    const def = sim.content.enemies[s.kind];
    const by = s.by ?? 'w';
    const sc = sim.scene();
    const [x, y] = by === 'e' ? [PW - 12, s.y] : by === 'w' ? [12, s.y] : by === 'n' ? [s.x, sc.walkTop + 3] : [s.x, footOf() - 5];
    const a = sim.placeSpawn(s, x, y);
    if (!a) continue;
    a.ai.mode = M.arrive;
    [a.ai.tx, a.ai.ty] = [s.x, s.y];
    // A bird that slept under the snow comes up out of it where it went in; any other comes in out of the sky.
    if (def?.habit?.doing.dig) [a.ai.mode, a.x, a.y] = [M.graze, s.x, s.y];
    else if (def?.habit?.flies) [a.ai.alt, a.x] = [48, by === 'e' ? PW - 30 : 30];
  }
}

// ---------------------------------------------------------------------------------------------
// Snares

/** Ticks of dark (dusk to dawn) between two times. */
function darkBetween(from: number, to: number): number {
  let n = 0;
  const stepT = 40;
  for (let t = from; t < Math.min(to, from + DAY_LENGTH * 2); t += stepT) {
    const ph = phaseAt(t);
    if (ph >= 0.58 || ph < 0.02) n += stepT;
  }
  return n;
}

/** How a snare set in a place stands: none set, not yet, a hare in it, robbed by a fox, or nothing came. */
export function snareState(sim: Sim, room = sim.state.room): 'none' | 'wait' | 'hare' | 'robbed' | 'empty' {
  const w = sim.content.wildlife;
  const set = Number(sim.state.flags[`snare.${room}`] ?? 0);
  if (!w || !set) return 'none';
  if (darkBetween(set, sim.state.tick) < w.snare.wait) return 'wait';
  const spawns = roomOf(sim.content, room)?.spawns ?? [];
  if (!spawns.some((s) => s.kind === w.snare.takes) || countryOf(sim)?.thin(sim, room)) return 'empty';
  const at = parseWild(room) ?? [0, 0];
  const roll = mix(set, at[0], at[1], 77) / 4294967296;
  if (spawns.some((s) => s.kind === w.snare.robber) && roll < 0.3 && !sim.state.flags[`snare.${room}.ward`]) return 'robbed';
  return roll < 0.85 ? 'hare' : 'empty';
}

/** Where snares are set, for the journal and for anybody asking. */
export function snaresOut(sim: Sim): string[] {
  return Object.keys(sim.state.flags)
    .filter((k) => /^snare\.wild_-?\d+_-?\d+$/.test(k) && sim.state.flags[k])
    .map((k) => k.slice(6));
}

// ---------------------------------------------------------------------------------------------
// The player's side of it: arriving, conditions, commands

/** On coming into a place: a snare here shows what is in it. */
export function wildEnter(sim: Sim): void {
  const id = sim.state.room;
  for (const a of sim.rs.actors) if (sim.content.enemies[a.ref]?.habit) a.ai.settle = 30;
  if (!sim.state.flags[`snare.${id}`]) return;
  const st = snareState(sim, id);
  sim.state.flags[`snare.${id}.got`] = st === 'none' || st === 'wait' ? false : st;
}

/** Summer and autumn: no ice on anything. */
const open = (sim: Sim): boolean => thawAt(sim) > 2;

/** The wild's own questions, for Cond { wild } (see types.ts). */
export function wildTest(sim: Sim, q: string): boolean {
  const w = sim.content.wildlife;
  if (!w) return false;
  const id = sim.state.room;
  const here = (t: string): boolean => (sim.room.things ?? []).some((x) => x.id === t);
  const water = open(sim);
  const holeOpen = !water && !!sim.state.flags[`hole.${id}`] && Number(sim.state.flags[`hole.${id}`]) > sim.state.tick;
  switch (q) {
    case 'snared':
      return !!sim.state.flags[`snare.${id}`];
    case 'canSnare':
      return here('snare') && !sim.state.flags[`snare.${id}`] && (sim.p.inv[w.snare.item] ?? 0) > 0;
    case 'hole':
      return here('hole') && holeOpen;
    case 'canChop':
      return here('hole') && !holeOpen && !water && w.fish.cut.some((t) => (sim.p.inv[t] ?? 0) > 0);
    case 'canVeth':
      return here('hole') && !holeOpen && !water && !w.fish.cut.some((t) => (sim.p.inv[t] ?? 0) > 0) && sim.p.words.includes('word:veth');
    case 'atHole': {
      const t = (sim.room.things ?? []).find((x) => x.id === 'hole');
      return !!t && !holeOpen && !water && sim.within(t.x, t.y, (t.reach ?? 30) + 10);
    }
    case 'canFish':
      return here('hole') && (holeOpen || water) && (sim.p.inv[w.fish.line] ?? 0) > 0;
    case 'meat':
      return Object.keys(sim.p.inv).some((k) => (sim.p.inv[k] ?? 0) > 0 && sim.content.items[k]?.kind === 'food' && !!w.words[`cook.${k}`]);
  }
  return false;
}

/** Is an animal of a kind (or of any kind that lives wild, for *) in sight here; with `held`, one held still? */
export function lifeHere(sim: Sim, kind: string, held?: boolean): boolean {
  const going = (a: ActorState): boolean => !(a.ai.frozen > 0) && [M.flee, M.fly, M.carry].includes(a.ai.mode as 2 | 3 | 7);
  return sim.rs.actors.some((a) => live(a) && (kind === '*' ? !!sim.content.enemies[a.ref]?.habit : a.ref === kind) && (held ? (a.ai.frozen ?? 0) > 0 : !going(a)) && (a.ai.alt ?? 0) < 70);
}

/** The animals here that answer to a noun: a bird is whichever bird is about. */
function animals(sim: Sim, noun?: string): ActorState[] {
  const here = sim.rs.actors.filter((a) => live(a) && sim.content.enemies[a.ref]?.habit);
  if (!noun) return here;
  const named = here.filter((a) => a.ref === noun || sim.content.enemies[a.ref].nouns.includes(noun));
  if (named.length || noun !== 'raven') return named;
  return here.filter((a) => sim.content.enemies[a.ref].habit?.flies);
}

/** Which kind a noun names, whether or not any of it is about. */
function kindNamed(sim: Sim, noun: string): string | undefined {
  return Object.values(sim.content.enemies).find((e) => e.habit && (e.id === noun || e.nouns.includes(noun)))?.id;
}

const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const nearest = (sim: Sim, list: ActorState[]): ActorState | undefined => list.sort((a, b) => Math.hypot(a.x - sim.p.x, a.y - sim.p.y) - Math.hypot(b.x - sim.p.x, b.y - sim.p.y))[0];

/** What watching a herd tells: where it feeds and where it lies up, from whichever of its places the player is in. */
function herdTold(sim: Sim, w: WildlifeDef, a: ActorState | undefined, watching = true): string | null {
  const sp = a ? spawnOf(sim, a) : (sim.room.spawns ?? []).find((s) => s.herd);
  const here = parseWild(sim.state.room);
  const there = sp?.herd ? parseWild(sp.herd) : null;
  if (!sp?.herd || !here || !there) return null;
  const side = (['n', 's', 'e', 'w'] as Side[]).find((s) => here[0] + STEP[s][0] === there[0] && here[1] + STEP[s][1] === there[1]) ?? 'n';
  const feeds = sp.id.includes(':herd');
  const feed = feeds ? sim.state.room : sp.herd;
  sim.state.flags[`herd.known.${feed}`] = true;
  const said = watching ? (feeds ? w.words.watchHerdFeed : w.words.watchHerdLie) : feeds ? w.words.whereHerdFeed : w.words.whereHerdLie;
  return said.replace('%w', WAY[side]).replace('%s', nameAt(sim.content, ...there));
}

/** Watching an animal, or whatever is about, a while. */
function watch(sim: Sim, w: WildlifeDef, noun?: string): boolean {
  const kind = noun ? kindNamed(sim, noun) : undefined;
  if (noun && !kind && noun !== 'raven') return false;
  const list = animals(sim, noun);
  const a = nearest(sim, list);
  if (!a) {
    // None about just now: what is known of them, or what the snow says.
    const lives = kind && (sim.room.spawns ?? []).some((s) => s.kind === kind);
    sim.say(lives ? w.words.watchNotNow : noun ? w.words.watchNone.replace('%s', sim.content.enemies[kind!]?.name ?? noun) : w.words.watchNothing);
    return true;
  }
  const def = sim.content.enemies[a.ref];
  // Watching something go is not watching it live.
  if (list.every((b) => [M.flee, M.fly, M.carry].includes(b.ai.mode as 2 | 3 | 7) && !(b.ai.frozen > 0))) return void sim.say(w.words.watchFled), true;
  // A while goes by, keeping still: nothing is frightened off by it.
  sim.passTime(200);
  const first = !sim.state.flags[`wild.known.${a.ref}`];
  sim.state.flags[`wild.known.${a.ref}`] = true;
  if (first) sim.award(`wild.watched.${a.ref}`, 1);
  practiseOnce(sim, `watch.${a.ref}.${sim.state.room}`, 'tracking', first ? 10 : 4);
  const herd = inHerds(sim.content, def.id) ? herdTold(sim, w, a) : null;
  sim.say(herd ?? w.watch[a.ref] ?? w.words.watchNothing);
  return true;
}

/** "Where do the deer sleep?": answered from what has been watched, or found out. */
function whereabouts(sim: Sim, w: WildlifeDef, noun: string): boolean {
  const kind = kindNamed(sim, noun);
  if (!kind) return sim.content.frontier?.afar?.some((x) => x.nouns?.includes(noun)) ? (sim.say(w.words.whereAfar), true) : false;
  if (inHerds(sim.content, kind)) {
    // Here, if they keep this place; else from the herds watched.
    const here = (sim.room.spawns ?? []).find((s) => s.herd && s.kind === kind);
    if (here && sim.state.flags[`herd.known.${here.id.includes(':herd') ? sim.state.room : here.herd}`]) {
      sim.say(herdTold(sim, w, undefined, false)!);
      return true;
    }
    const known = Object.keys(sim.state.flags).filter((k) => k.startsWith('herd.known.') && sim.state.flags[k]).map((k) => k.slice(11));
    if (!known.length) return void sim.say(here ? w.words.whereLook : w.words.whereUnknown), true;
    const at = cellOf(sim.content, sim.state.room);
    const parts = known.slice(0, 3).map((f) => {
      const cell = parseWild(f)!;
      const h = herdOf(sim.content, ...cell);
      const lie = h ? nameAt(sim.content, ...h.lie) : '';
      return w.words.whereHerd.replace('%f', nameAt(sim.content, ...cell)).replace('%s', lie).replace('%w', at ? wayTo(cell[0] - at[0], cell[1] - at[1]) : '');
    });
    sim.say(parts.join(' '));
    return true;
  }
  sim.say(sim.state.flags[`wild.known.${kind}`] ? w.watch[kind] : w.words.whereUnknown);
  return true;
}

/** Taking up something ISKA holds still in the air: a hare out of its bound, a bird out of its flight. */
function catchHeld(sim: Sim, w: WildlifeDef, noun: string, afoot: string | null): boolean {
  const list = animals(sim, noun);
  if (!list.length) return false;
  const a = nearest(sim, list)!;
  const def = sim.content.enemies[a.ref];
  if (!((a.ai.frozen ?? 0) > 0)) return void sim.say(w.words.catchLoose), true;
  if (!def.habit?.caught) return void sim.say(w.words[`catch.${a.ref}`] ?? w.words.catchNo), true;
  if (!sim.within(a.x, a.y, 30)) {
    if (afoot) sim.approach({ x: a.x, y: a.y, d: 26 }, afoot);
    else sim.say(sim.text('notClose'));
    return true;
  }
  if (!sim.fits(def.habit.caught)) return full(sim, def.habit.caught), true;
  a.act = 'dead';
  a.ai.gone = 1;
  if (!a.id.startsWith('dyn:')) {
    sim.rs.dead.push(a.id);
    (sim.rs.deadAt ??= {})[a.id] = sim.state.tick;
  }
  sim.give(def.habit.caught);
  if (w.with?.[def.habit.caught]) sim.give(w.with[def.habit.caught]);
  sim.sound('take');
  sim.award(`wild.caught.${a.ref}`, 2);
  gainSkill(sim, 'tracking', 6);
  // Stooping for it breaks the word for the rest of what lives here: they feel it go, and go.
  for (const b of sim.rs.actors) if (b !== a && live(b) && sim.content.enemies[b.ref]?.habit && (b.ai.frozen ?? 0) > 0) [b.ai.frozen, b.ai.flash] = [1, 1];
  sim.say(w.words[`catch.${a.ref}`] ?? w.words.catchNo);
  return true;
}

/** Setting a snare, or seeing to one. */
function snare(sim: Sim, w: WildlifeDef, take: boolean, afoot: string | null): boolean {
  const id = sim.state.room;
  const t = (sim.room.things ?? []).find((x) => x.id === 'snare');
  if (!t) return false;
  const set = !!sim.state.flags[`snare.${id}`];
  if (!set) {
    if (take) return false;
    if (!((sim.p.inv[w.snare.item] ?? 0) > 0)) return void sim.say(w.words.snareNone), true;
    if (snaresOut(sim).length >= w.snare.most) return void sim.say(w.words.snareMost.replace('%n', String(w.snare.most))), true;
    if (!sim.within(t.x, t.y, t.reach ?? 26)) {
      if (afoot) return void sim.approach({ x: t.x, y: t.y, d: 22 }, afoot), true;
    }
    sim.lose(w.snare.item);
    sim.state.flags[`snare.${id}`] = sim.state.tick;
    sim.state.flags[`snare.${id}.got`] = false;
    sim.setThing('snare', true);
    sim.sound('take');
    const hares = (sim.room.spawns ?? []).some((s) => s.kind === w.snare.takes);
    sim.say(hares ? w.words.snareSet : w.words.snareNoRun);
    return true;
  }
  if (!sim.within(t.x, t.y, (t.reach ?? 26) + 4)) {
    if (afoot) sim.approach({ x: t.x, y: t.y, d: 22 }, afoot);
    else sim.say(sim.text('notClose'));
    return true;
  }
  const st = snareState(sim, id);
  if (st === 'wait') {
    // Not yet: taken up again if that is what was asked.
    if (take) {
      sim.state.flags[`snare.${id}`] = false;
      sim.state.flags[`snare.${id}.got`] = false;
      delete sim.state.flags[`snare.${id}.ward`];
      sim.setThing('snare', false);
      sim.give(w.snare.item);
      return void sim.say(w.words.snareUp), true;
    }
    return void sim.say(w.words.snareWait), true;
  }
  if (st === 'hare' && !sim.fits(w.snare.takes)) return full(sim, w.snare.takes), true;
  sim.state.flags[`snare.${id}`] = false;
  sim.state.flags[`snare.${id}.got`] = false;
  delete sim.state.flags[`snare.${id}.ward`];
  sim.setThing('snare', false);
  sim.give(w.snare.item);
  sim.sound('take');
  if (st === 'hare') {
    sim.give(w.snare.takes);
    if (w.with?.[w.snare.takes]) sim.give(w.with[w.snare.takes]);
    sim.award(`wild.snared`, 2);
    gainSkill(sim, 'tracking', 12);
  }
  sim.say(st === 'hare' ? w.words.snareCaught : st === 'robbed' ? w.words.snareRobbed : w.words.snareEmpty);
  return true;
}

/** Cutting a hole in the ice, with a blade or the word that breaks things. */
export function cutHole(sim: Sim, how: 'blade' | 'veth' | 'flame', afoot: string | null = null): boolean {
  const w = sim.content.wildlife;
  const t = (sim.room.things ?? []).find((x) => x.id === 'hole');
  if (!w || !t) return false;
  if (open(sim)) return void sim.say(w.words.cutNoIce), true;
  const key = `hole.${sim.state.room}`;
  if (Number(sim.state.flags[key] ?? 0) > sim.state.tick) return void sim.say(w.words.holeOpen), true;
  const skinned = !!sim.state.flags[key];
  if (how === 'blade' && !w.fish.cut.some((k) => (sim.p.inv[k] ?? 0) > 0)) return void sim.say(w.words.cutNoTool), true;
  // A blade is put to the ice where a hole would be: out on it, over the deep water.
  if (how === 'blade' && afoot && !sim.within(t.x, t.y, (t.reach ?? 30) + 4)) return void sim.approach({ x: t.x, y: t.y, d: 24 }, afoot), true;
  sim.state.flags[key] = sim.state.tick + w.fish.open;
  sim.setThing('hole', true);
  sim.sound('break.ice');
  sim.say(how === 'flame' ? w.words.cutFlame : skinned ? w.words.cutAgain : how === 'veth' ? w.words.cutVeth : w.words.cutBlade);
  return true;
}

/** An hour sat at a hole in the ice with a line down it. */
function fish(sim: Sim, w: WildlifeDef, afoot: string | null): boolean {
  const t = (sim.room.things ?? []).find((x) => x.id === 'hole');
  if (!t) return void sim.say(open(sim) ? w.words.fishNoWater : w.words.fishNoIce), true;
  const key = `hole.${sim.state.room}`;
  const water = open(sim);
  if (!water && !(Number(sim.state.flags[key] ?? 0) > sim.state.tick)) return void sim.say(w.words.fishNoHole), true;
  if (!((sim.p.inv[w.fish.line] ?? 0) > 0)) return void sim.say(w.words.fishNoLine), true;
  if (!sim.within(t.x, t.y, (t.reach ?? 30) + 4)) {
    if (afoot) return void sim.approach({ x: t.x, y: t.y, d: 24 }, afoot), true;
    return void sim.say(sim.text('notClose')), true;
  }
  if (!sim.fits(w.fish.catch)) return full(sim, w.fish.catch), true;
  sim.passTime(w.fish.hour);
  sim.state.flags['hero.pose'] = 'sit';
  // The hole stays open as long as somebody keeps the ice off it.
  if (!water) sim.state.flags[key] = Math.max(Number(sim.state.flags[key]), sim.state.tick + w.fish.open / 2);
  // They come to a light held over it (the Light spell), as they do not by day or in the dark.
  // Every fish taken from a hole leaves fewer that day to come to it.
  const day = Math.floor(sim.state.tick / DAY_LENGTH);
  const [d0, n0] = String(sim.state.flags[`fished.${sim.state.room}`] ?? '0:0').split(':').map(Number);
  const taken = d0 === day ? n0 : 0;
  const odds = w.fish.odds * (spelt(sim, 'hole.lit') ? 1.3 : sim.daylight() < 0.5 ? 0.7 : 1) * 0.5 ** taken;
  if (sim.rand() < odds) {
    sim.state.flags[`fished.${sim.state.room}`] = `${day}:${taken + 1}`;
    sim.give(w.fish.catch);
    sim.sound('take');
    sim.award('wild.fished', 2);
    gainSkill(sim, 'tracking', 8);
    sim.say(water ? w.words.fishCatchOpen : w.words.fishCatch);
  } else sim.say(water ? w.words.fishNoneOpen : w.words.fishNone);
  return true;
}

/** Meat cooked at a fire, and eaten hot: more to it, and the warmth goes all the way down. */
export function cook(sim: Sim, w: WildlifeDef, item: string, bySpell?: string): boolean {
  const said = bySpell ?? w.words[`cook.${item}`];
  if (!said || !((sim.p.inv[item] ?? 0) > 0)) return false;
  if (!bySpell && !all(sim, [{ fire: true }])) return void sim.say(w.words.cookNoFire), true;
  const use = sim.content.items[item].use ?? [];
  const heal = use.reduce((n, e) => n + ('heal' in e ? e.heal : 0), 0);
  sim.lose(item);
  sim.p.hp = Math.min(sim.p.maxHp, sim.p.hp + Math.round(heal * 1.5));
  warm(sim, 20);
  sim.say(said);
  return true;
}

/**
 * Lines about the wild's animals, before the rest of the game hears them: watching, where they
 * go, taking up one ISKA holds, snares, holes in the ice, fishing, cooking. Asked after the
 * place's own rules, so that a place with words of its own for "watch" keeps them.
 */
export function wildCommand(sim: Sim, verb: string, nouns: string[], afoot: string | null): boolean {
  const w = sim.content.wildlife;
  if (!w) return false;
  const [a, b] = nouns;
  const afield = !!parseWild(sim.state.room);
  switch (verb) {
    case 'watch':
      if (!afield && !a) return false;
      return watch(sim, w, a);
    case 'whereabouts':
      return !!a && whereabouts(sim, w, a);
    case 'take':
      if (a === 'trap' || (a === w.snare.takes && b === 'trap')) return snare(sim, w, true, afoot);
      return !!a && !!kindNamed(sim, a) && catchHeld(sim, w, a, afoot);
    case 'catch':
      return !!a && catchHeld(sim, w, a, afoot);
    case 'use':
      return a === 'trap' && afield && snare(sim, w, false, afoot);
    case 'check':
      // Checking a snare is going over to it and seeing to it.
      if (a !== 'trap' || !afield || !sim.state.flags[`snare.${sim.state.room}`]) return false;
      return snareState(sim) === 'wait' ? (sim.say(w.words.snareWait), true) : snare(sim, w, true, afoot);
    case 'chop':
    case 'attack':
    case 'dig':
      if ((a === 'tarn' || a === 'hole') && (sim.room.things ?? []).some((t) => t.id === 'hole')) {
        // With no blade, the word that breaks things will do it, said over the deep water.
        const t = (sim.room.things ?? []).find((x) => x.id === 'hole')!;
        if (!w.fish.cut.some((k) => (sim.p.inv[k] ?? 0) > 0) && sim.p.words.includes('word:veth') && !wildTest(sim, 'hole')) {
          if (!sim.within(t.x, t.y, (t.reach ?? 30) + 4)) return afoot ? (sim.approach({ x: t.x, y: t.y, d: 24 }, afoot), true) : (sim.say(sim.text('notClose')), true);
          run(sim, [{ cmd: 'veth' }]);
          return true;
        }
        return cutHole(sim, 'blade', afoot);
      }
      return false;
    case 'fish':
      return afield ? fish(sim, w, afoot) : false;
    case 'cook':
    case 'eat':
      if (verb === 'eat' && !all(sim, [{ fire: true }])) return false;
      if (!a) {
        const meat = Object.keys(sim.p.inv).find((k) => (sim.p.inv[k] ?? 0) > 0 && w.words[`cook.${k}`]);
        return meat ? cook(sim, w, meat) : verb === 'cook' ? (sim.say(w.words.cookNothing), true) : false;
      }
      const item = Object.keys(sim.content.items).find((k) => (k === a || sim.content.items[k].nouns.includes(a)) && (sim.p.inv[k] ?? 0) > 0) ?? a;
      if (cook(sim, w, item)) return true;
      return verb === 'cook' && !!w.words[`cook.${item}`] ? (sim.say(w.words.cookNothing), true) : false;
  }
  return false;
}

/** Lines rewritten to be about the wild's animals: "where do the deer sleep", "watch them". */
export function wildLine(sim: Sim, line: string): string {
  if (!sim.content.wildlife) return line;
  const where = /^\s*where\s+(?:do|does|did|would|will|can)\s+(?:the\s+|a\s+|an\s+)?(.+?)\s+(?:sleep|lie up|lie|bed down|bed|go|go at night|go at dusk|spend the night|shelter|roost|feed|graze|live|hide|run|come from)\b.*$/i.exec(line);
  if (where) {
    const n = sim.parser.nounsIn(where[1])[0];
    if (n && kindNamed(sim, n)) return `whereabouts ${where[1]}`;
  }
  const where2 = /^\s*where\s+(?:are|is)\s+(?:the\s+)?(.+?)\s*\??\s*$/i.exec(line);
  if (where2) {
    const n = sim.parser.nounsIn(where2[1])[0];
    if (n && kindNamed(sim, n) && !animals(sim, n).length) return `whereabouts ${where2[1]}`;
    // Something standing far off is where it can be seen to be.
    if (n && sim.content.frontier?.afar?.some((a) => a.nouns?.includes(n))) return `${sim.things().some((t) => t.id.startsWith('far.') && t.nouns.includes(n)) ? 'look' : 'whereabouts'} ${where2[1]}`;
  }
  // A bird is whichever bird is about: "shoot the bird" where there are ptarmigan and no ravens.
  if (/\bbirds?\b/i.test(line) && lifeHere(sim, 'ptarmigan') && !lifeHere(sim, 'raven')) line = line.replace(/\bbirds?\b/gi, 'ptarmigan');
  // "Set a snare", "lay a snare here": the snare's own words, whatever else "set" means.
  if (/^\s*(?:set|lay|put|place|leave)\s+(?:down\s+)?(?:a|the|my|one)?\s*(?:snare|trap|noose|loop)\b/i.test(line)) return 'use trap';
  if (/^\s*(?:take up|lift|collect|pull up)\s+(?:the\s+|my\s+)?(?:snare|trap)s?\b/i.test(line)) return 'take trap';
  if (/^\s*(?:check|see to|empty|go to|visit)\s+(?:the\s+|my\s+)?(?:snare|trap)s?\b/i.test(line)) return 'check trap';
  // "Cut a hole in the ice", "break the ice", "make a hole".
  if (/^\s*(?:cut|chop|hack|break|smash|make|bore|open)\s+(?:a\s+|the\s+)?(?:hole|ice|tarn|river)\b/i.test(line) && (sim.room.things ?? []).some((t) => t.id === 'hole')) return 'chop hole';
  // "Go fishing", "fish through the hole", "ice fish".
  if (/^\s*(?:go\s+fishing|ice\s*fish(?:ing)?|fish\b.*|drop\s+(?:a|the|my)\s+line.*|sit\s+and\s+fish.*)$/i.test(line)) return 'fish';
  return line;
}

/** What LOOK adds about the wild's animals: ravens over somewhere near, a snare of the player's here, a hole cut in the ice. */
export function wildAbout(sim: Sim): string {
  const w = sim.content.wildlife;
  const here = parseWild(sim.state.room);
  if (!w || !here) return '';
  const out: string[] = [];
  const st = sim.state.flags[`snare.${sim.state.room}`] ? snareState(sim) : 'none';
  if (st !== 'none') out.push(st === 'hare' ? w.words.aboutSnareHare : w.words.aboutSnare);
  // Signs of what is not to be seen just now: a hare's run, until new snow lies on it, and fish going by under the ice.
  else if ((sim.room.spawns ?? []).some((s) => s.kind === w.snare.takes) && !lifeHere(sim, w.snare.takes) && !filled(sim) && !countryOf(sim)?.thin(sim, sim.state.room)) out.push(saidAt(w.signs.run, ...here));
  const ice = (sim.room.things ?? []).some((t) => t.id === 'hole') && !wildTest(sim, 'hole');
  if (ice && sim.daylight() > 0.5 && mix(...here, Math.floor(sim.state.tick / 1200), 83) % 2) out.push(saidAt(w.signs.fish, ...here));
  const ravens = ravensNear(sim);
  if (ravens.length) out.push(saidAt(w.signs.ravens, ...here).replace('%w', ravens.map((s) => WAY[s]).join(' and ')));
  return out.join(' ');
}

/** The sides of this place beyond which, by day, ravens are going round over a kill. */
export function ravensNear(sim: Sim, sides: Side[] = ['n', 'e', 's', 'w']): Side[] {
  const w = sim.content.wildlife;
  const here = parseWild(sim.state.room);
  if (!w || !here || sim.daylight() < 0.5 || !inHours(phaseAt(sim.state.tick), w.ravens.hours)) return [];
  const out: Side[] = [];
  for (const side of sides) {
    const to = sim.room.exits?.[side];
    const def = to && parseWild(to) ? roomOf(sim.content, to) : undefined;
    if (def?.spawns?.some((s) => s.kind === w.ravens.kind) && sim.kept(to!)) out.push(side);
  }
  return out;
}

/** The journal's page on what lives wild, once anything has been watched. */
export function wildJournal(sim: Sim): string[] {
  const w = sim.content.wildlife;
  if (!w) return [];
  const lines: string[] = [];
  for (const [kind, text] of Object.entries(w.journal)) if (sim.state.flags[`wild.known.${kind}`]) lines.push(`  ${text}`);
  const here = cellOf(sim.content, sim.state.room);
  for (const k of Object.keys(sim.state.flags).filter((f) => f.startsWith('herd.known.') && sim.state.flags[f])) {
    const cell = parseWild(k.slice(11));
    const h = cell ? herdOf(sim.content, ...cell) : null;
    if (!cell || !h) continue;
    lines.push(`  ${w.words.journalHerd.replace('%f', nameAt(sim.content, ...cell)).replace('%s', nameAt(sim.content, ...h.lie))}`);
  }
  for (const room of snaresOut(sim)) {
    const cell = parseWild(room)!;
    const way = here ? wayTo(cell[0] - here[0], cell[1] - here[1]) : '';
    // Where it is from here; standing at it, or nowhere on the map, there is no way to tell.
    lines.push(`  ${w.words.journalSnare.replace('%s', nameAt(sim.content, ...cell)).replace(way ? '%w' : / \(%w\)/, way)}`);
  }
  return lines.length ? [w.words.journal, ...lines, ''] : [];
}

/** Each kind's name for the nose (brew's keen scent): whatever lives wild is told of plainly. */
export function scentName(sim: Sim, kind: string): string | undefined {
  return sim.content.wildlife?.words[`scent.${kind}`];
}

export { cap };
