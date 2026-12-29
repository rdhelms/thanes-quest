// The second one of a thing is not the first one over again. Which of a few ways a camp has been lived
// in, an empty house was left, or a ring of stones was built goes by where it stands, so that two within
// a day's walk of each other are seldom alike, and one is always the same one.
// (Fetched with what is under the ground, src/game/under.ts.)

import { isMan } from './foes';
import { bandOf, countryAt, keeperAt, kindAt, parseWild, toward, wildId } from './frontier';
import { once } from './glimpse';
import { greatAt, greatHands, greatsNear } from './greats';
import { huntAt } from './jobs';
import { hash2, mix } from './noise';
import { R } from './palette';
import { PROPS } from './props';
import type { Scene } from './scene';
import type { Sim } from './sim';
import { legAt } from './trails';
import type { Cond, Content, Effect, PropDef, RoomDef, Rule, ThingDef } from './types';

/** Something put by at a place, to be had once: how it is asked for, and what is said of it before and after. */
export interface Lot {
  nouns: string[];
  /** The verbs that get it, besides those common to all of them. */
  verbs?: string[];
  try: string;
  look: string;
  left: string;
  had: string;
  give?: [string, number][];
  silver?: number;
}

/** A way for a camp to have been lived in. `big` stands where the smaller tent would, if `tent` does not say otherwise. */
export interface CampWay {
  tents: string;
  /** What stands there, by how far each is from the middle of it, and how wide the whole is. */
  props?: PropDef[];
  w?: number;
  /** Both tents stay up. */
  both?: true;
  lot?: Lot;
}

/** A way for a house to have been left by whoever had it. */
export interface HouseWay {
  left: string;
  /** Where the hole in its roof is. */
  hole: number;
  /** In place of the box bed, till there is a curtain or a blanket on it. */
  bed?: { props: PropDef[]; look: string; room: string };
  /** In place of the cloaks on the pegs. */
  pegs?: { v: string; look: string };
  props?: PropDef[];
  things?: ThingDef[];
}

export interface AgainDef {
  camps: (CampWay | null)[];
  houses: (HouseWay | null)[];
  /** What may be said besides, of any of them. */
  tails: string[];
  rings: {
    /** What the noon shows, and gives, in one ring and another; what is said of it after; and what cannot be done till the hands are free. */
    noon: { say: string; give?: [string, number][]; silver?: number }[];
    /** ...and in any there are after those. */
    spent: { say: string; silver: number };
    after: string;
    /** What is cut on the stones: %f is what is to be made out from afar, %w the way to it. `said`: once every other way of saying it has been met. */
    runes: string[];
    said: string;
    known: string;
    none: string[];
  };
  watched: string;
}

const def = (c: Content): AgainDef => c.frontier!.again!;
/** Which of `n` a place has. (Five rows to a column, or four for the houses, puts the same one twice about as far apart as it will go.) */
const turn = (X: number, Y: number, n: number, rows = 5): number => (((X + rows * Y) % n) + n) % n;

export const houseWay = (c: Content, X: number, Y: number): HouseWay | null | undefined => {
  const how = c.frontier!.again && def(c).houses[turn(X, Y, def(c).houses.length, 4)];
  // (Two left the same way are some way apart along a row or a column, and those have different things said of them besides.)
  const { tails } = def(c);
  return how && { ...how, left: how.left + tails[turn(Math.floor((X + 4 * Y) / def(c).houses.length) + Y, 0, tails.length)] };
};

// ---------------------------------------------------------------------------------------------
// Camps

/** Of robbers out in the far countries who would be next to each other, or a little way from others of the very same sort, one lot has gone: nobody robs a road twice in a day. */
const gone = new WeakMap<Content, Map<string, boolean>>();
function movedOn(c: Content, X: number, Y: number): boolean {
  let known = gone.get(c);
  if (!known) gone.set(c, (known = new Map()));
  const had = known.get(`${X},${Y}`);
  if (had !== undefined) return had;
  const mine = robbers(c, X, Y);
  let out = false;
  // (Where a trail comes to them, they are there to be come to.)
  if (mine && legAt(c, X, Y)?.to !== null && !huntAt(c, X, Y))
    for (let y = Y - 2; y <= Y + 2 && !out; y++)
      for (let x = X - 2; x <= X + 2 && !out; x++) {
        const other = (x !== X || y !== Y) && robbers(c, x, y);
        if (!other || (other !== mine && Math.max(Math.abs(x - X), Math.abs(y - Y)) > 1)) continue;
        const [a, b] = [mix(x, y, c.frontier!.seed, 8219), mix(X, Y, c.frontier!.seed, 8219)];
        out = legAt(c, x, y)?.to === null || ((a < b || (a === b && (x < X || (x === X && y < Y)))) && !movedOn(c, x, y));
      }
  known.set(`${X},${Y}`, out);
  return out;
}
/** Which robbers keep a place in one of the far countries, if any do. */
function robbers(c: Content, X: number, Y: number): string | null {
  const kind = countryAt(c, X, Y) && !greatAt(c, X, Y) ? keeperAt(c, X, Y) : null;
  return kind && isMan(c.enemies[kind]) ? kind : null;
}
const oustedWas = greatHands.ousted;
greatHands.ousted = (c, X, Y) => !!oustedWas?.(c, X, Y) || (!!c.frontier?.again && movedOn(c, X, Y));

/** A place with whoever kept it gone, and what they had there with them. */
function vacated(c: Content, room: RoomDef): RoomDef {
  return {
    ...room,
    spawns: room.spawns?.filter((s) => !(s.post && isMan(c.enemies[s.kind]))),
    things: room.things?.filter((t) => t.id !== 'cache'),
    rules: room.rules?.filter((r) => !JSON.stringify([r.if ?? [], r.do]).includes(`"loot.${room.id}"`) && !(room.things?.some((t) => t.id === 'cache') && r.on?.includes('take chest'))),
  };
}

/** Has a camp got anybody in it, but whoever passes? */
export const manned = (c: Content, room: RoomDef): boolean => !!room.spawns?.some((s) => s.post && !c.enemies[s.kind]?.undead);

/** The fire goes out in a camp with nobody to feed it. */
const cold = (p: PropDef): PropDef => (p.t === 'campfire' ? { ...p, v: 'ash' } : p);
const deserted = (room: RoomDef): RoomDef => ({ ...room, scene: { ...room.scene, props: room.scene.props.map(cold), ...(room.scene.when ? { when: room.scene.when.map((w) => (w.props ? { ...w, props: w.props.map(cold) } : w)) } : {}) } });

const HALF: Record<string, number> = { tent: 26, bigtent: 28, campfire: 15, crag: 26, wall: 26, tower: 20, stone: 8, signpost: 8 };

function camp(c: Content, X: number, Y: number, room: RoomDef): RoomDef {
  const way = def(c).camps[turn(X, Y, def(c).camps.length)];
  const own = room.things?.find((t) => t.id === 'tents');
  // (Where somebody may come to live, the tents are there till they do: and so is whatever goes with them.)
  const till = room.scene.when?.find((w) => w.props?.some((p) => p.t === 'tent'));
  const stood = till?.props ?? room.scene.props;
  // (One that is somebody's in particular is as they have it.)
  if (!way || !own || stood.filter((p) => p.t === 'tent').length < 2 || c.frontier!.sights?.some((s) => room.things!.some((t) => t.id === s.id))) return room;
  let { props } = room.scene;
  let camped = stood;
  const tents = stood.filter((p) => p.t === 'tent').sort((a, b) => (b.w ?? 0) - (a.w ?? 0));
  const things = room.things!.map((t) => (t === own ? { ...t, look: way.tents } : t));
  const rules: Rule[] = [];
  if (way.props) {
    const half = (way.w ?? 44) / 2;
    if (!way.both) camped = camped.filter((p) => p !== tents[1]);
    if (!till) props = camped;
    const near = [...new Set([...props, ...camped])].filter((p) => p.y > 106 && p.y < 134 && !['pine', 'deadtree', 'boulder', 'scarp', 'far'].includes(p.t)).map((p): [number, number] => [p.x, HALF[p.t] ?? 14]);
    for (const t of things) if (t.id !== 'tents' && t.reach !== 400 && t.y < 136) near.push([t.x, 12]);
    const walls = props.filter((p) => p.t === 'scarp').map((p) => p.v);
    const [lo, hi] = [walls.includes('w') ? 74 : 36, walls.includes('e') ? 246 : 284];
    const spots = Array.from({ length: 63 }, (_, k) => 36 + k * 4).filter((x) => x - half >= lo - 16 && x + half <= hi + 16 && near.every(([at, r]) => Math.abs(at - x) >= r + half + 2));
    // Where the other tent was, or as near to it as there is room.
    const x = spots.sort((a, b) => Math.abs(a - tents[1].x) - Math.abs(b - tents[1].x))[0];
    if (x === undefined) return room;
    props = props.filter((p) => !(['pine', 'deadtree', 'boulder'].includes(p.t) && p.y > 100 && p.y < 134 && Math.abs(p.x - x) < half + 7));
    const more = way.props.map((p): PropDef => ({ ...p, x: x + p.x, y: 121 + p.y, ...(p.x1 === undefined ? {} : { x1: x + p.x1, y1: 121 + (p.y1 ?? p.y) }), camp: true }));
    if (till) camped = [...camped, ...more];
    else props = [...props, ...more];
    if (way.lot) {
      const { lot } = way;
      const [thing, asked] = put(lot, `lot.${room.id}`, x, 126, def(c).watched);
      things.push(own.if ? { ...thing, if: own.if } : thing);
      rules.push(...asked.map((r) => (own.if ? { ...r, if: [...own.if, ...(r.if ?? [])] } : r)));
    }
  }
  return { ...room, things, rules: [...rules, ...(room.rules ?? [])], scene: { ...room.scene, props, ...(till ? { when: room.scene.when!.map((w) => (w === till ? { ...w, props: camped } : w)) } : {}) } };
}

const VERBS = ['take', 'open', 'dig', 'pull'];
/** Something to be had at (x, y), as a thing and the rules for having it. */
function put(lot: Lot, flag: string, x: number, y: number, watched: string): [ThingDef, Rule[]] {
  const had: Cond = { flag };
  const nouns = [...lot.nouns, 'treasure'];
  const on = nouns.flatMap((n) => [...VERBS, ...(lot.verbs ?? [])].flatMap((v) => [`${v} ${n}`, `${v} ${n} table`, `${v} ${n} barrel`, `${v} ${n} cart`]));
  const got: Effect[] = [{ set: flag }, { sound: 'take' }, ...(lot.silver ? [{ gold: lot.silver }] : []), ...(lot.give ?? []).map(([give, n]) => ({ give, n })), { score: 2, id: flag }, { say: lot.had }];
  return [
    { id: 'lot', nouns, x, y, reach: 44, look: lot.look, lookWhen: [{ if: [had], look: lot.left }], try: [lot.try], tryWhen: [{ if: [had], try: [] }] },
    [
      { on, if: [had], do: [{ say: lot.left }] },
      { on, if: [{ near: 'lot', d: 50 }, { not: { quiet: true } }], do: [{ say: watched }] },
      { on, if: [{ near: 'lot', d: 50 }], do: got },
      { on, do: [{ say: 'You are not close enough.' }] },
    ],
  ];
}

// ---------------------------------------------------------------------------------------------
// Rings of stones

const READ = ['read rune', 'read menhir', 'read shrine', 'read cairn', 'read inscription', 'read tracks'];

const had = (n: { give?: [string, number][]; silver?: number }): string => [...(n.give ?? []).map(([item, k]) => `${item}*${k}`), ...(n.silver ? [`silver*${n.silver}`] : [])].join(' ');

function ring(c: Content, room: RoomDef): RoomDef {
  const d = def(c).rings;
  const flag = `noon.${room.id}`;
  // (What somebody else has written there is read as it always was.)
  const theirs = (room.rules ?? []).some((r) => r.on?.includes('read inscription'));
  const read = theirs ? READ.filter((l) => !/cairn|inscription/.test(l)) : READ;
  const rules: Rule[] = [
    { on: 'sol', if: [{ not: { flag } }], do: [{ set: flag }, { run: 'spoils', arg: once('ring.noon', ...([d.spent, ...d.noon].map(had) as [string, ...string[]])) }, { sound: 'take' }, { score: 3, id: flag }, { say: once('ring.noon', d.spent.say, ...d.noon.map((n) => n.say)) }] },
    { on: 'sol', do: [{ say: d.after }] },
    { on: read, if: [{ near: 'shrine', d: 60 }], do: [{ run: 'runesRead' }] },
    { on: read, do: [{ say: 'You are not close enough.' }] },
  ];
  return { ...room, rules: [...rules, ...(room.rules ?? [])] };
}

/** What is cut on the stones of a ring: the way to something worth going to, that has not been seen yet if there is one. */
function runes(sim: Sim): void {
  const c = sim.content;
  const at = parseWild(sim.state.room);
  if (!at) return;
  const [X, Y] = at;
  const d = def(c).rings;
  const f = sim.state.flags;
  // (Not over a wall: whoever cut them had not been there either.)
  const near = greatsNear(c, X, Y, 12).filter((g) => (g.X !== X || g.Y !== Y) && Math.abs(bandOf(c, g.X, g.Y) - bandOf(c, X, Y)) <= (bandOf(c, X, Y) ? 0 : 1));
  const key = `runes.${sim.state.room}`;
  const told = near.find((g) => wildId(g.X, g.Y) === f[key]) ?? near.find((g) => { const id = wildId(g.X, g.Y); return !f[`far.${id}`] && !f[`great.${id}`] && !f[`seen.${id}`] && !f[`post.${id}`] && !sim.state.rooms[id]; });
  if (!told) return sim.say(once('ring.none', d.none[0], ...d.none.slice(1)));
  const id = wildId(told.X, told.Y);
  const fresh = !f[`far.${id}`] && !f[`seen.${id}`];
  if (!f[key]) sim.award(key, 1);
  f[key] = id;
  f[`far.${id}`] = true;
  const words = once('ring.runes', d.said, ...d.runes).replaceAll('%f', told.def.far).replaceAll('%w', toward(told.X - X, told.Y - Y));
  sim.say(fresh ? `${words} ${c.land!.words.say.marked}` : `${words} ${d.known}`);
}
greatHands.runs = { ...greatHands.runs, runesRead: runes };

// ---------------------------------------------------------------------------------------------

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  let room = roomWas?.(c, X, Y, was) ?? was;
  if (!c.frontier?.again || greatAt(c, X, Y)) return room;
  if (movedOn(c, X, Y)) room = vacated(c, room);
  const kind = kindAt(c, X, Y);
  // (Nobody lives any way at all in a camp with nobody in it: what is there instead is in oddments.ts.)
  if (kind === 'camp') return manned(c, room) || !countryAt(c, X, Y) ? camp(c, X, Y, room) : deserted(room);
  return kind === 'shrine' && room.things?.some((t) => t.id === 'shrine') ? ring(c, room) : room;
};

// ---------------------------------------------------------------------------------------------
// What an empty house has in it that another has not

/** Pegs on a wall, and what is on them: a net, a pair of snowshoes, or nothing. x, y as the pegs with cloaks have it. */
function onpegs(sc: Scene, p: PropDef): void {
  const { x, y } = p;
  const w = p.w ?? 22;
  const x0 = Math.floor(x - w / 2);
  const b = 96;
  for (let px = x0; px < x0 + w; px++) sc.put(px, y, R.wood, 0.7, b), sc.put(px, y + 1, R.wood, 0.4, b), sc.put(px, y + 2, R.wood, 0.16, b);
  for (const u of [0.2, 0.52, 0.82]) for (let k = 0; k < 2; k++) sc.put(Math.round(x0 + u * w), y + 2 + k, R.wood, 0.85, b);
  if (p.v === 'net')
    for (let k = 0; k < 34; k++) {
      const hw = 10 - Math.abs(k - 8) * 0.24;
      for (let dx = -10; dx <= 10; dx++) if (Math.abs(dx) <= hw && ((dx + k + 40) % 4 === 0 || (dx - k + 80) % 4 === 0)) sc.put(x + dx, y + 3 + k, R.cream, 0.62 - 0.02 * dx, b);
      if (k > 30) for (const dx of [-3, 0, 3]) sc.put(x + dx, y + 3 + k, R.stone, 0.4, b);
    }
  if (p.v === 'shoes')
    for (const cx of [x - 5, x + 6])
      for (let k = 0; k < 26; k++) {
        const hw = 4.4 * Math.sqrt(Math.max(0, 1 - ((k - 10) / (k < 10 ? 10.5 : 16)) ** 2));
        for (let dx = -5; dx <= 5; dx++) {
          if (Math.abs(dx) > hw) continue;
          const rim = Math.abs(dx) > hw - 1.2 || k === 0 || k === 25;
          if (rim || k === 9 || k === 15) sc.put(cx + dx, y + 4 + k, R.wood, rim ? 0.78 - 0.04 * dx : 0.6, b);
          else if ((dx + k) % 3 === 0 && k > 9 && k < 21) sc.put(cx + dx, y + 4 + k, R.leather, 0.55, b);
        }
      }
}

/** Beds knocked together out of poles, one over another if there is more than one (`n`): with only the ropes to them, or straw and a blanket ('made'). x is the middle, y the floor. */
function cot(sc: Scene, p: PropDef): void {
  const { x, y } = p;
  const hw = Math.round((p.w ?? 44) / 2);
  const n = p.n ?? 1;
  const top = n > 1 ? 20 + n * 21 : 24;
  // The dark behind it, so that it stands clear of the wall.
  for (let py = y - (n > 1 ? top - 4 : 17); py < y; py++) for (let px = x - hw + 1; px < x + hw; px++) sc.put(px, py, R.ink, 0.25, y);
  for (let k = 0; k < n; k++) {
    const by = y - 11 - k * 23;
    for (let px = x - hw; px <= x + hw; px++) {
      for (let j = 0; j < 4; j++) sc.put(px, by + j, R.wood, 0.95 - 0.2 * j, y);
      if (p.v === 'made') {
        const u = (px - x + hw) / (hw * 2);
        const rise = 4 + Math.round(1.6 * Math.sin(u * 9 + k * 2) + hash2(px, k, 872));
        for (let j = 1; j <= rise; j++) sc.put(px, by - j, u < 0.2 ? R.cream : k % 2 ? R.green : R.earth, 0.5 + 0.09 * j, y);
      } else if ((px - x + hw) % 6 === 3 && px !== x + 2 && px !== x + 8) for (let j = 1; j <= 5; j++) sc.put(px, by - j, R.cream, 0.6, y);
    }
    if (p.v !== 'made') for (let px = x - hw; px <= x + hw; px++) sc.put(px, by - 6, R.wood, 0.6, y);
  }
  for (const side of [-1, 1]) for (let k = 0; k < (n > 1 ? top : side < 0 ? 26 : 18); k++) for (let j = 0; j < 3; j++) sc.put(x + side * hw + j - 1, y - k, R.wood, 1 - 0.2 * j, y);
}

/** A hole dug down through the snow, as wide as `w`, with what came out of it thrown up along the back. (x, y) is the middle of it. */
function dughole(sc: Scene, p: PropDef): void {
  const { x, y } = p;
  const hw = (p.w ?? 34) / 2;
  const hh = hw * 0.3;
  for (let dx = -hw - 9; dx <= hw + 9; dx++) {
    const u = dx / (hw + 9);
    const rise = Math.round(11 * (1 - u * u) * (0.75 + 0.25 * Math.sin(dx * 0.55 + 1)) + 2 * hash2(dx, y, 411));
    for (let j = 0; j < rise; j++) sc.put(Math.round(x + dx), Math.round(y - hh * Math.sqrt(1 - u * u)) - j, R.earth, 0.42 + 0.4 * (j / Math.max(1, rise)) - 0.18 * u + 0.16 * hash2(dx, j, 412), y - hh);
  }
  for (let dy = -Math.ceil(hh); dy <= hh; dy++)
    for (let dx = -Math.ceil(hw); dx <= hw; dx++) {
      const r = Math.hypot(dx / hw, dy / hh);
      if (r > 1) continue;
      // The far side of it is lit, a little way down; the near side is only an edge.
      const wall = dy < 0 && r > 0.55;
      sc.put(Math.round(x + dx), y + dy, wall ? R.earth : R.ink, wall ? 0.5 - 0.35 * (1 - r) / 0.45 + 0.12 * hash2(dx, dy, 413) : 0.3, y - hh);
    }
}

Object.assign(PROPS, { dughole: { draw: dughole }, onpegs: { draw: onpegs }, cot: { draw: cot } });
