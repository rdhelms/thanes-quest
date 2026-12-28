// The ways down past the first wall. Nearer home there is a broken tower over every one, and the same
// vault under it (crypt.ts). Out there each of the four countries has a way down that is its own, and
// one of two first rooms to it, whichever its cell comes to. What they are is data
// (src/game/data/mouths.ts); here they are put where the tower and the vault would have been.
// Fetched with the rest of what is under the ground (src/game/under.ts).

import { bandOf, countryAt, cryptId, roomOf, wildId, withArticle } from './frontier';
import { greatHands } from './greats';
import { hitEnemy } from './combat';
import { mix } from './noise';
import { run } from './rules';
import type { Sim } from './sim';
import type { ActorState, Cond, Content, Effect, LayerDef, LightDef, LookWhen, PropDef, RoomDef, Rule, SpawnDef, ThingDef } from './types';
import { ARRIVE, towerPlan, vaultRoomId } from './vaults';

/** What there is to be had in a first room, and how. */
interface PrizeDef {
  /** The thing it is to do with, and how near that somebody has to be. */
  at: string;
  d: number;
  on: string[];
  /** What has to be so first, and what is said to anybody who tries it before. */
  if?: Cond[];
  shut?: string;
  say: string;
  /** What comes of it: every one of these that holds. */
  then?: { if?: Cond[]; do: Effect[] }[];
  /** It can be had with something after the player (it cannot, unless this says so). */
  busy?: boolean;
}

/** A first room. In its words `{room}` is its own id, `{purse}` the silver in it, as in a vault's (VaultDef). */
export interface MouthRoom {
  /** Where along the back wall the way out is, and the way on down. */
  up: number;
  down: number;
  name: string;
  look: string;
  lookWhen?: LookWhen[];
  upLook: string;
  downLook: string;
  bright?: Cond[];
  layers: LayerDef[];
  props: PropDef[];
  when?: { if: Cond[]; props?: PropDef[]; lights?: LightDef[] }[];
  lights?: LightDef[];
  things: ThingDef[];
  spawns?: SpawnDef[];
  prize: PrizeDef;
  rules: Rule[];
}

/** A country's way down: what stands over it, what is said of the place and of it, and its two first rooms. */
export interface MouthDef {
  prop: string;
  mark: string;
  thing: string;
  nouns: string[];
  place: string[];
  look: string;
  orun: string;
  rooms: MouthRoom[];
}

const FLOOR = 98;
/** What the way out and the way on are broken through, by the country. */
const STUFF: Record<string, string> = { tall: 'root', broken: 'ice', bare: 'rock', black: 'slag' };
const words = (c: Content): Record<string, string> => c.frontier!.mouths!.words;

/** The country's way down that stands in a cell with a way down in it, past the first wall. */
function mouthAt(c: Content, X: number, Y: number): { def: MouthDef; look: string } | null {
  const look = bandOf(c, X, Y) > 0 ? countryAt(c, X, Y)?.look : undefined;
  const def = look ? c.frontier?.mouths?.of[look] : undefined;
  return def ? { def, look: look! } : null;
}

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  const m = def.things?.some((t) => t.id === 'ruin') && mouthAt(c, X, Y);
  if (!m) return def;
  const f = c.frontier!;
  const id = cryptId(X, Y);
  const old = `${f.text.tower} ${f.text.stair}`;
  const door = def.doors!.find((d) => d.to === id)!;
  const was0 = Math.round((door.x0 + door.x1) / 2);
  // Each is wider than a tower: kept from the very edge of the picture, where a wall of rock would stand before it.
  const x = Math.max(64, Math.min(256, was0));
  const by = x - was0;
  const inside = roomIn(m.def, c, X, Y);
  // The words of the place itself come first in what LOOK says of it, and are of a ruin.
  const said = m.def.place[mix(X, Y, f.seed, 6901) % m.def.place.length];
  const first = [...f.text.ruin.look, ...(f.text.ruin.lookFar ?? [])].sort((a, b) => b.length - a.length).find((l) => def.look.startsWith(l));
  const floors = towerPlan(c, X, Y)?.rooms.length ?? 0;
  // (What ORUN shows of a tower may have been given more to say, of what goes about there.)
  const [tower, rest] = (f.text.placeOrun?.tower ?? '').split('%n');
  const show = m.def.orun.replace('%n', ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'][floors] ?? String(floors));
  return {
    ...def,
    mark: def.mark === 'tower' ? m.def.mark : def.mark,
    look: first ? said + def.look.slice(first.length) : def.look,
    scene: { ...def.scene, props: def.scene.props.map((p) => (p.t === 'tower' ? { ...p, t: m.def.prop, x, ...(x > 160 ? { v: 'left' } : {}) } : p)) },
    doors: def.doors!.map((d) => (d === door ? { ...d, x0: d.x0 + by, x1: d.x1 + by, x: inside.up + (inside.up < 160 ? 18 : -18), y: 126, dir: inside.up < 160 ? 'right' : 'left' } : d)),
    things: def.things!.map((t) => (t.id === 'ruin' ? { ...t, id: 'ruin', nouns: m.def.nouns, x, look: t.look === old ? m.def.look : t.look } : t)),
    rules: def.rules?.map((r) => ({
      ...r,
      ...(Array.isArray(r.on) && r.on.includes('climb tower') ? { on: ['climb', ...['crag', 'hearth', ...m.def.nouns].flatMap((n) => [`climb ${n}`, ...(n === m.def.thing ? [] : [`enter ${n}`])])] } : {}),
      do: r.do.map((e): Effect => ('say' in e && e.say === f.text.stairWalk ? { cmd: `enter ${m.def.thing}` } : 'cmd' in e && e.cmd === 'enter tower' ? { cmd: `enter ${m.def.thing}` } : 'say' in e && tower && e.say.startsWith(tower) ? { ...e, say: show + e.say.slice(e.say.indexOf(rest) + rest.length) } : e)),
    })),
  };
};
/** Dice under which the two nearest home are never the same in any of the four, nor, mostly, are any two near one another. */
const TURNS = 8356;
const roomIn = (m: MouthDef, c: Content, X: number, Y: number): MouthRoom => m.rooms[mix(X, Y, c.frontier!.seed, TURNS) % m.rooms.length];

const cryptWas = greatHands.crypt;
greatHands.crypt = (c, X, Y) => {
  const m = mouthAt(c, X, Y);
  if (!m) return cryptWas?.(c, X, Y);
  const f = c.frontier!;
  const id = cryptId(X, Y);
  const above = roomOf(c, wildId(X, Y));
  const way = above?.doors?.find((d) => d.to === id);
  const plan = towerPlan(c, X, Y);
  if (!above || !way || !plan) return undefined;
  const room = roomIn(m.def, c, X, Y);
  const purse = Math.round(24 + plan.level * 12 + (mix(X, Y, f.seed, 6917) % 10));
  const fill = <T>(v: T): T => plan.fill(v, { room: id, purse: String(purse) });
  const trinket = f.trinkets?.length && mix(X, Y, f.seed, 6919) % 10 < 6 ? f.trinkets[mix(X, Y, f.seed, 5) % f.trinkets.length] : null;
  const p = fill(room.prize);
  const HAD = `loot.${id}`;
  const near: Cond = { near: p.at, d: p.d };
  // One rule for each way it can turn out: whatever comes of having it is worked out as it is had.
  const had = (then: Effect[]): Effect[] => [
    { set: HAD }, { gold: purse }, { sound: 'take' }, { score: 4, id: HAD }, { say: p.say },
    ...(trinket ? [{ give: trinket }, { say: words(c).trinket.replace('%s', withArticle(c.items[trinket]?.name ?? trinket)) }] : []),
    ...then,
  ];
  const ready = [...(p.if ?? []), near];
  const prize: Rule[] = [
    { on: p.on, if: [{ flag: HAD }], do: [{ say: words(c).had }] },
    ...(p.shut ? [{ on: p.on, if: [{ any: p.if!.map((q): Cond => ({ not: q })) }], do: [{ say: p.shut }] } as Rule] : []),
    ...(p.busy === false ? [] : [{ on: p.on, if: [near, { calm: false }], do: [{ say: 'Not with that about.' }] } as Rule]),
    ...(p.then ?? []).map((t): Rule => ({ on: p.on, if: [...ready, ...(t.if ?? [])], do: had(t.do) })),
    { on: p.on, if: ready, do: had([]) },
    { on: p.on, do: [{ say: 'You are not close enough.' }] },
  ];
  const v = STUFF[m.look];
  // What there is of the sky in it is the sky there is.
  const all: PropDef[] = [{ t: 'daybreak', x: room.up, y: FLOOR, v }, { t: 'darkbreak', x: room.down, y: FLOOR, v }, ...room.props];
  const sky = all.filter((q) => q.t === 'daybreak' || q.t === 'skyline');
  const spawns = (room.spawns ?? []).filter((s) => plan.level >= (s.from ?? 0));
  return {
    id,
    name: room.name,
    music: f.under,
    dark: true,
    ...(room.bright ? { bright: fill(room.bright) } : {}),
    look: room.look,
    ...(room.lookWhen ? { lookWhen: fill(room.lookWhen) } : {}),
    scene: {
      kind: 'indoor', walkTop: FLOOR + 8, ambient: 0.3,
      grounds: [[room.up, 126], [room.down, 126]],
      layers: room.layers.map((l) => ({ ...l, seed: Number(l.seed ?? 0) + (mix(X, Y, f.seed, 6923) % 97) * 8 })),
      props: all.filter((q) => !sky.includes(q)),
      when: [{ if: [{ night: false }], props: sky }, { if: [{ night: true }], props: sky.map((q) => ({ ...q, n: 1 })) }, ...fill(room.when ?? [])],
      lights: [{ x: 160, y: 126, r: 90, i: 0.5, kind: 'warm' }, ...(room.lights ?? [])],
    },
    doors: [
      { x0: room.up - 8, y0: 107, x1: room.up + 8, y1: 109, to: above.id, x: Math.round((way.x0 + way.x1) / 2), y: way.y1 + 7, dir: 'down', out: true },
      { x0: room.down - 8, y0: 107, x1: room.down + 8, y1: 109, to: vaultRoomId(X, Y, 0), x: ARRIVE[0], y: ARRIVE[1], dir: 'right' },
    ],
    things: [
      { id: 'up', nouns: ['arch', 'door'], x: room.up, y: 108, reach: 400, look: room.upLook },
      { id: 'down', nouns: ['passage'], x: room.down, y: 108, reach: 400, look: room.downLook, try: ['go deeper'] },
      ...fill(room.things),
    ],
    spawns: spawns.map(({ from: _, ...s }) => ({ ...s, id: `${id}:${s.id}`, level: plan.level })),
    rules: [
      { on: ['read', 'read *', 'look *', 'count', 'count *'], if: [{ lit: false }], do: [{ say: 'You cannot see your hand in front of your face, let alone that.' }] },
      ...fill(room.rules),
      ...prize,
      { enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }, { score: 2, id: `seen.${id}` }] },
      { enter: true, if: [{ lit: true }, { not: { flag: `told.${id}` } }], do: [{ set: `told.${id}` }, { cmd: 'look' }] },
      { on: ['enter undercroft', 'enter sky', 'climb undercroft'], do: [{ cmd: 'enter passage' }] },
      { on: ['enter', 'climb', 'exits', 'enter arch', 'climb arch', 'enter door'], do: [{ say: words(c).both }] },
    ],
  };
};

// ---------------------------------------------------------------------------------------------
// What goes on in them

const awake = (sim: Sim): ActorState[] => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && a.ref in sim.content.enemies);
const levelHere = (sim: Sim): number => {
  const at = /^crypt_(-?\d+)_(-?\d+)$/.exec(sim.state.room);
  return (at && towerPlan(sim.content, Number(at[1]), Number(at[2]))?.level) || 0;
};
const rise = (sim: Sim, kind: string, x: number, y: number): void => run(sim, [{ spawn: kind, x, y, level: levelHere(sim) }]);

greatHands.runs = {
  ...greatHands.runs,
  /** Whoever was asleep, or keeping to their own end of the room, is so no longer. */
  wakeMouth: (sim) => { for (const a of awake(sim)) a.ai.post = 0; },
  /** They have something better to look at: only somebody this near is noticed now. */
  lullMouth: (sim, arg) => { for (const a of awake(sim)) if (a.ai.post > 0) [a.ai.post, a.ai.warned] = [Number(arg), 1]; },
  /** The fire is good for the better part of a day. */
  stoked: (sim) => { sim.state.flags[`${sim.state.room}.fed`] = sim.state.tick + 4000; },
  /** A boat comes down, on whoever is under it; and whoever is not is on their feet. */
  boatFalls: (sim, arg) => {
    for (const a of awake(sim)) {
      if (Math.abs(a.x - Number(arg)) < 48) hitEnemy(sim, a, Math.round((a.ai.max ?? 40) * 0.6), 'lore');
      a.ai.post = 0;
    }
    if (Math.abs(sim.p.x - Number(arg)) < 40 && Math.abs(sim.p.y - 138) < 14) sim.p.y = 156;
  },
  /** Three step down out of the wall. */
  iceMen: (sim, arg) => { [-24, 1, 25].forEach((dx, k) => (k < 2 || levelHere(sim) > 8) && rise(sim, k === 1 ? 'rimewalker' : 'wight', Number(arg) + dx, 114 + 6 * (k & 1))); },
  /** And one or two of what lives further down come up to see. */
  upTheStair: (sim) => { rise(sim, 'clinker', 270, 116); if (levelHere(sim) > 9) rise(sim, 'clinker', 252, 124); },
};
