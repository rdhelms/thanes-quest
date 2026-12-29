// What there is to come across in the far country that there is only one of: a door with no house, a
// bath with no bathroom. Each is met in one place in a playthrough, and nothing like it anywhere else.
// (What they are is data, src/game/data/oddments.ts; oddart.ts draws those that nothing else does.)
// Which places have one is settled by where they stand, and which one it is, by who gets there when: a
// place is dealt the next of them on being walked into. A camp with nobody in it has one of its own sort.
// In the flags:
//
//   odd.at.<id>    the room that one of them is in
//   odd.had.<id>   what was to be done with it has been done

import './again';
import { manned } from './again';
import './traders';
import './natives';
import './rounds';
import { bandOf, countryAt, edgeOf, kindAt, parseWild, toward, wildId } from './frontier';
import { greatAt, greatHands, greatsNear } from './greats';
import { mix } from './noise';
import { huntAt, shelterAt } from './jobs';
import type { Sim } from './sim';
import { legAt } from './trails';
import type { Cond, Content, Effect, PropDef, RoomDef, Rule, ThingDef } from './types';
import { vaultAt } from './vaults';

export interface Oddment {
  id: string;
  /** The countries it is for, by their looks: met there sooner than elsewhere, or (`only`) nowhere else. */
  of?: string[];
  only?: true;
  /** For a camp with nobody in it. */
  camp?: true;
  /** What stands there, by how far each is from the middle of it; and what stands there after, if that is something else. */
  props: PropDef[];
  then?: PropDef[];
  nouns: string[];
  /** What is said of it in looking round; and on being looked at, before and after. */
  seen: string;
  look: string;
  left: string;
  try: string | string[];
  /** What is to be done with it, and what comes of that: the lines, less the two that say it is too far off or not the time. */
  on: string[];
  do: Effect[];
  /** Other things that can be tried on it, before those. */
  more?: Rule[];
  /** Hot enough to be warm by. */
  hot?: number;
}

export interface OddmentsDef {
  list: Oddment[];
  /** Of every hundred places with room for one and nothing else in them, how many have one, by the look of the country. */
  odds: Record<string, number>;
  words: { far: string; busy: string; view: string; noView: string; flown: string; stays: string };
}

const SIDES = ['n', 's', 'e', 'w'] as const;
const PLAIN = ['pines', 'deadwood', 'open', 'mere', 'crags'];
/** What may stand in the way of one, and is not missed. */
const LOOSE = ['pine', 'deadtree', 'birch', 'boulder', 'heather', 'bole', 'reeds'];
const FOOT = 132;
const HALF = 32;

/** Those that a room could have, by the room: worked out once, as it is made. */
const could = new WeakMap<RoomDef, Oddment[]>();

/** Where in a room there is room for one: to one side, clear of the ways through. */
function spot(c: Content, X: number, Y: number, room: RoomDef): number | null {
  const { props } = room.scene;
  const layers = room.scene.layers as unknown as { t: string; x: number; y: number; rx: number; ry: number; pts: [number, number][] }[];
  // Where there is open water, along the line it is to stand on.
  const wet = layers.flatMap((l) => (l.t === 'stream' ? l.pts.slice(1).flatMap((q, i) => Array.from({ length: 13 }, (_, k) => [l.pts[i][0] + ((q[0] - l.pts[i][0]) * k) / 12, l.pts[i][1] + ((q[1] - l.pts[i][1]) * k) / 12])) : []));
  const solid = props.filter((p) => !LOOSE.includes(p.t) && p.t !== 'tent' && p.t !== 'scarp' && p.y > 114 && p.y < 150);
  const near = (room.things ?? []).filter((t) => (t.reach ?? 34) < 100 && !t.if && t.id !== 'snare' && t.id !== 'hole');
  const from = mix(X, Y, c.frontier!.seed, 8311) >>> 1;
  for (let k = 0; k < 24; k++) {
    const x = [52, 200][(k + from) & 1] + (((from >> 4) + (k >> 1) * 5) % 12) * 6;
    const ok = (edgeOf(c, X, Y, 'w') === 'open' || x > 88) && (edgeOf(c, X, Y, 'e') === 'open' || x < 232) && !layers.some((l) => l.t === 'ice' && Math.abs(l.x - x) < l.rx + HALF - 12 && l.y + l.ry > 118 && l.y - l.ry < 140)
      && !wet.some(([u, v]) => Math.abs(u - x) < HALF + 8 && v > FOOT - 14 && v < FOOT + 12)
      && solid.every((p) => Math.abs(p.x - x) > (p.w ?? 24) / 2 + HALF - 8) && near.every((t) => Math.abs(t.x - x) > HALF - 6 || Math.abs(t.y - FOOT) > 16);
    if (ok) return x;
  }
  return null;
}

/** Is there anything here already that somebody would come for? */
const taken = (room: RoomDef): boolean => !!room.npcs?.some((n) => !n.if) || !!room.things?.some((t) => /^(?:store|icebox|sunk|bundle|cache|remains|trollheap|barrow|mine|fallen|door|outpost|hotspring)\b/.test(t.id));

/** Without the bones of anybody who happened to lie there: one thing to a place. */
const cleared = (room: RoomDef): RoomDef => ({ ...room, things: room.things?.filter((t) => t.id !== 'bones'), rules: room.rules?.filter((r) => !JSON.stringify([r.if, r.do]).includes(`"bones.${room.id}"`)) });

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const room = roomWas?.(c, X, Y, was) ?? was;
  const d = c.frontier?.oddments;
  const look = countryAt(c, X, Y)?.look;
  if (!d || !look || bandOf(c, X, Y) < 1 || greatAt(c, X, Y) || edgeOf(c, X, Y, 's') !== 'open' || SIDES.some((s) => edgeOf(c, X, Y, s) === 'pass')) return room;
  const camp = kindAt(c, X, Y) === 'camp';
  if (camp ? manned(c, room) || c.frontier!.sights?.some((s) => room.things?.some((t) => t.id === s.id)) : !PLAIN.includes(kindAt(c, X, Y)!) || mix(X, Y, c.frontier!.seed, 8317) % 100 >= d.odds[look] || taken(room)) return room;
  if (legAt(c, X, Y)?.to === null || huntAt(c, X, Y) || shelterAt(c, X, Y) || vaultAt(c, X, Y)) return room;
  const x = spot(c, X, Y, room);
  if (x === null) return room;
  const fits = d.list.filter((o) => !!o.camp === camp && (!o.only || o.of!.includes(look)));
  const out = fits.reduce((r, o) => withOne(d, r, o, x), { ...cleared(room), scene: { ...room.scene, props: room.scene.props.filter((p) => !(LOOSE.includes(p.t) && p.y > 108 && p.y < 152 && Math.abs(p.x - x) < HALF)) } });
  could.set(out, fits);
  return out;
};

/** A room with one of them in it, for as long as it is the one that was dealt there. */
function withOne(d: OddmentsDef, room: RoomDef, o: Oddment, x: number): RoomDef {
  const here: Cond[] = [{ flag: `odd.at.${o.id}`, is: room.id }, ...(o.camp ? [{ not: { flag: `post.${room.id}` } }] : [])];
  const had: Cond = { flag: `odd.had.${o.id}` };
  const near: Cond = { near: `odd.${o.id}`, d: 48 };
  const at = (props: PropDef[]): PropDef[] => props.map((p) => ({ ...p, x: x + p.x, y: FOOT + p.y, ...(p.x1 === undefined ? {} : { x1: x + p.x1, y1: FOOT + (p.y1 ?? p.y) }) }));
  const thing: ThingDef = { id: `odd.${o.id}`, nouns: o.nouns, x, y: FOOT + 3, reach: 44, look: o.look, lookWhen: [{ if: [had], look: o.left }], try: [o.try].flat(), tryWhen: [{ if: [had], try: [] }], if: here, ...(o.hot ? { hot: o.hot } : {}) };
  const rules: Rule[] = [
    ...(o.more ?? []).map((r) => ({ ...r, if: [...here, { near: `odd.${o.id}`, d: 60 }, ...(r.if ?? [])] })),
    { on: o.on, if: [...here, had], do: [{ say: o.left }] },
    { on: o.on, if: [...here, { calm: false }], do: [{ say: d.words.busy }] },
    { on: o.on, if: [...here, near], do: [{ set: `odd.had.${o.id}` }, { score: 3, id: `odd.${o.id}` }, ...o.do] },
    { on: o.on, if: here, do: [{ say: d.words.far }] },
  ];
  const { scene } = room;
  const when = o.then ? [{ if: [...here, { not: had }], props: at(o.props) }, { if: [...here, had], props: at(o.then) }] : [{ if: here, props: at(o.props) }];
  return { ...room, things: [thing, ...(room.things ?? [])], rules: [...rules, ...(room.rules ?? [])], lookParts: [...(room.lookParts ?? []), { if: here, look: o.seen }], scene: { ...scene, when: [...(scene.when ?? []), ...when] } };
}

/** The next of them, for a place that has come to be walked into: one for its own country, or for any, before those that belong elsewhere. */
function deal(sim: Sim): void {
  const fits = could.get(sim.room);
  const f = sim.state.flags;
  const id = sim.state.room;
  if (!fits || fits.some((o) => f[`odd.at.${o.id}`] === id)) return;
  const [X, Y] = parseWild(id)!;
  const look = countryAt(sim.content, X, Y)!.look!;
  const left = fits.filter((o) => !f[`odd.at.${o.id}`]);
  const own = left.filter((o) => !o.of || o.of.includes(look));
  const from = own.length ? own : left;
  if (from.length) f[`odd.at.${from[mix(X, Y, 8329) % from.length].id}`] = id;
}
const enterWas = greatHands.enter;
greatHands.enter = (sim) => {
  enterWas?.(sim);
  if (sim.content.frontier?.oddments) deal(sim);
};

/** Something far off that has not been made out before is, from here: `arg` is which way it is told. */
const spied = (sim: Sim, most: number): { far: string; way: string }[] => {
  const [X, Y] = parseWild(sim.state.room) ?? [0, 0];
  const f = sim.state.flags;
  const c = sim.content;
  return greatsNear(c, X, Y, 14)
    .filter((g) => { const id = wildId(g.X, g.Y); return Math.abs(bandOf(c, g.X, g.Y) - bandOf(c, X, Y)) < 2 && !f[`far.${id}`] && !f[`great.${id}`] && !sim.state.rooms[id]; })
    .slice(0, most)
    .map((g) => ((f[`far.${wildId(g.X, g.Y)}`] = true), { far: g.def.far, way: toward(g.X - X, g.Y - Y) }));
};
greatHands.runs = {
  ...greatHands.runs,
  oddView: (sim) => {
    const w = sim.content.frontier!.oddments!.words;
    const all = spied(sim, 3);
    sim.say(all.length ? w.view.replace('%s', all.map((s) => `${s.far}, ${s.way}`).join('; ')) : w.noView);
  },
  oddFlown: (sim) => {
    const w = sim.content.frontier!.oddments!.words;
    const [one] = spied(sim, 1);
    sim.say(one ? w.flown.replace('%f', one.far).replace('%w', one.way) : w.stays);
  },
};
