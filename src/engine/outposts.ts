// Outposts: a camp in the far country that nobody is in can be claimed, and built up a piece at a time
// into somewhere to sleep, to see from, to trade at and to set out from again. (Content is in
// src/game/data/outposts.ts, and postart.ts draws them. This comes with what is only wanted out past the
// first wall; what the rest of the game asks of it goes through greatHands.)
//
//   post.<room>            the tick it was claimed at          house.<room>.name      what it is called
//   post.<room>.<piece>    1 begun, 2 done                     house.<room>.mine      once its house is up
//   post.<room>.<piece>.<item>   how much has been put in      post.<room>.next       when its own piece is good again
//   post.<room>.box, .at   silver at the stall, and as of when
//   post.<room>.night      1 there were bootprints, 2 whoever it was has been

// (What is done about the landmarks is in place first: what is done here goes in front of it.)
import './greatuse';
import { threat } from './combat';
import { warm } from './cold';
import { ofLand } from './farkind';
import { bandOf, cellOf, countryAt, depthOf, edgeOf, kindAt, onDeadRoad, lair, parseWild, placeAt, roomOf, sights, toward, TOUGHEST, wildId } from './frontier';
import { greatAt, greatHands, greatSpot } from './greats';
import { gainSkill, sparing } from './growth';
import { ROW } from './font';
import { goInside, holds, houseDoor, houseKey, houseName, mine } from './home';
import { spare } from './leave';
import { mix } from './noise';
import { PH } from './scene';
import { run } from './rules';
import type { Sim } from './sim';
import type { ChoiceRow, Cond, Content, OutpostDef, OutpostPiece, PropDef, RoomDef, ThingDef } from './types';
import { vaultAt } from './vaults';
import { skylineLost } from './weather';

type Flags = Record<string, unknown>;
type Look = 'tall' | 'broken' | 'bare' | 'black';
const LOOKS: Look[] = ['tall', 'broken', 'bare', 'black'];

const defOf = (c: Content): OutpostDef => c.frontier!.posts!;
const listed = (parts: string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);
const fill = (text: string, by: Record<string, string | number>): string => text.replace(/%([a-z])/g, (m, k: string) => (k in by ? String(by[k]) : m));

// ---------------------------------------------------------------------------------------------
// Where they can be, and how one is laid out

interface Lay { fort: boolean; hall: number; tower: number; stall: [number, number]; work: number; flag: number; fire: [number, number] }
const HALL_W = 60;
const FOOT = 121;

/** Is this a fort of the far country's, which wants no wall of anybody's? */
const isFort = (c: Content, X: number, Y: number): boolean => !!greatAt(c, X, Y)?.def.held;

/** Can an outpost be made here: a camp of the far country with room to build in it, or one of the forts? */
export function siteAt(c: Content, X: number, Y: number): boolean {
  if (!c.frontier?.posts || bandOf(c, X, Y) < 1) return false;
  if (isFort(c, X, Y)) return true;
  if (kindAt(c, X, Y) !== 'camp' || onDeadRoad(c, X, Y) || sights(c).has(wildId(X, Y)) || vaultAt(c, X, Y) || c.frontier.haunts?.some((h) => String(lair(c, h.kind)) === `${X},${Y}`)) return false;
  return (['n', 's', 'e', 'w'] as const).every((w) => edgeOf(c, X, Y, w) === 'open');
}

/** What its country builds with. Out past the last of the countries, it is whatever comes to hand. */
export const lookAt = (c: Content, X: number, Y: number): Look => (countryAt(c, X, Y)?.look as Look | undefined) ?? LOOKS[mix(X, Y, 6421) % 4];

function layAt(c: Content, X: number, Y: number, things: ThingDef[]): Lay {
  const g = isFort(c, X, Y) ? greatAt(c, X, Y)! : null;
  // Clear of whatever there is to be found there.
  const free = ([x, y]: [number, number]): boolean => !things.some((t) => t.reach !== 400 && Math.abs(t.x - x) < 32 && Math.abs(t.y - y) < 12);
  if (g) {
    const [x] = greatSpot(g);
    const s = x < 160 ? 1 : -1;
    const hall = 160 + s * 108;
    return { fort: true, hall: hall - HALL_W / 2, tower: x, stall: [x + s * 44, 138], work: 160 + s * 44, flag: 160 + s * 12, fire: ([[160 + s * 20, 148], [160 - s * 4, 150], [160 + s * 60, 150]] as [number, number][]).find(free) ?? [160 + s * 20, 148] };
  }
  const flip = mix(X, Y, 6427) % 2 === 1;
  const m = (x: number): number => (flip ? 320 - x : x);
  const spots: [number, number][] = [[128, 146], [196, 147], [104, 148], [216, 148]];
  return { fort: false, hall: flip ? 320 - 22 - HALL_W : 22, tower: m(272), stall: [m(218), 122], work: m(116), flag: m(186), fire: spots.map(([x, y]): [number, number] => [m(x), y]).find(free) ?? [m(128), 146] };
}

const pieceFlag = (id: string, piece: string): string => `post.${id}.${piece}`;
/** The pieces there are to be had at one, its own country's last. */
const piecesAt = (c: Content, X: number, Y: number): OutpostPiece[] => [...defOf(c).pieces, defOf(c).works[lookAt(c, X, Y)]];

/** What a place that could be an outpost has to it over any other of its kind, so that one can be claimed and built there. */
const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  if (!siteAt(c, X, Y)) return def;
  const id = wildId(X, Y);
  const d = defOf(c);
  const w = d.words;
  const claimed: Cond = { flag: `post.${id}` };
  const not: Cond = { not: claimed };
  const lay = layAt(c, X, Y, def.things ?? []);
  const look = lookAt(c, X, Y);
  const at = (piece: string, n: number): Cond => ({ flag: pieceFlag(id, piece), is: n });
  const up = (piece: string): Cond => at(piece, 2);
  const seed = mix(X, Y, 6431) % 900;
  const calm: Cond = { quiet: true };
  const pieces = piecesAt(c, X, Y);
  const of = (piece: string): OutpostPiece => pieces.find((p) => p.id === piece)!;

  // The picture. What was the last people's comes down (`cleared`), and each piece is pegged out before it is up.
  const props: Record<OutpostPiece['id'], PropDef> = {
    hall: { t: 'posthall', x: lay.hall, y: FOOT, w: HALL_W }, wall: { t: 'postwall', x: 160, y: 111 }, tower: { t: 'posttower', x: lay.tower, y: 119 },
    stall: { t: 'poststall', x: lay.stall[0], y: lay.stall[1] }, work: { t: 'postwork', x: lay.work, y: FOOT },
  };
  const when = (def.scene.when ?? []).map((e) => (e.props?.some((p) => p.t === 'campfire') ? { ...e, if: [...e.if, not] } : e));
  when.push({ if: [claimed], props: [{ t: 'postflag', x: lay.flag, y: FOOT, seed }, { t: 'campfire', x: lay.fire[0], y: lay.fire[1], seed }] });
  const lit: Cond = { house: 'burns', of: id };
  for (const p of pieces) {
    if (lay.fort && (p.id === 'wall' || p.id === 'tower')) continue;
    const it = { ...props[p.id], v: look, seed };
    when.push({ if: [at(p.id, 1)], props: [{ ...it, n: 1 }] });
    if (p.id !== 'hall') when.push({ if: [up(p.id)], props: [{ ...it, n: 2 }] });
    else when.push({ if: [up(p.id), lit], props: [{ ...it, n: 2, lit: 1 }] }, { if: [up(p.id), { not: lit }], props: [{ ...it, n: 2 }] });
  }

  // What can be done here, each thing where it is done.
  const door = lay.hall + Math.round(HALL_W * 0.42) + 8;
  const use = of('work').use!;
  const things: ThingDef[] = [
    ...(def.things ?? []).map((t) => (t.id === 'tents' || t.id === 'lot' ? { ...t, if: [not] } : t)),
    {
      id: 'outpost', nouns: ['banner'], x: lay.flag, y: 130, reach: 400, look: w.flag, lookWhen: [{ if: [not], look: w.keep }], if: [{ any: [claimed, lay.fort ? { flag: `fort.${id}` } : calm] }],
      tryWhen: [{ if: [not, calm], try: ['claim the camp'] }, { if: [claimed, calm, { any: pieces.map((p) => ({ not: up(p.id) })) }], try: ['build up the outpost'] }],
    },
    { id: 'outpost.hall', nouns: ['hut', 'hall', 'door', 'roof'], x: door, y: FOOT + 4, reach: 46, look: of('hall').look, try: ['go inside'], if: [up('hall')] },
    { id: 'outpost.tower', nouns: ['tower'], x: lay.tower, y: 125, reach: 50, look: of('tower').look, try: ['climb the lookout'], if: [up('tower')] },
    { id: 'outpost.stall', nouns: ['table'], x: lay.stall[0], y: lay.stall[1] + 6, reach: 44, look: of('stall').look, try: ['trade at the stall'], if: [up('stall')] },
    { id: 'outpost.work', nouns: ['bench'], x: lay.work, y: FOOT + 6, reach: 44, look: of('work').look, tryWhen: [{ if: [{ due: `post.${id}.next` }], try: [use.try] }], if: [up('work')] },
  ];
  const doors = [...(def.doors ?? []), houseDoor(c, X, Y, door, FOOT, { if: [up('hall'), calm], locked: c.frontier!.home!.text.enterBusy })];
  // (What a runeword does to the tents, it does while there are tents.)
  const rules = (def.rules ?? []).map((r) => (/tent/.test(JSON.stringify(r.do)) ? { ...r, if: [...(r.if ?? []), not] } : r));
  // The first time there is nobody in one, that it could be claimed is said.
  const tip = { if: [not, { not: { flag: 'outpost.tip' } }, calm, ...(lay.fort ? [{ flag: `fort.${id}` }] : [])], do: [{ set: 'outpost.tip' }, { note: w.tip }] };
  rules.push({ enter: true, ...tip }, { cleared: true, ...tip });
  return {
    ...def, things, doors, rules, scene: { ...def.scene, when },
    lookWhen: [{ if: [claimed], look: w.look }, ...(def.lookWhen ?? [])],
    // Whoever had it does not have it back.
    spawns: (def.spawns ?? []).map((s) => (c.enemies[s.kind]?.ai === 'prey' ? s : { ...s, if: [...(s.if ?? []), not] })),
  };
};

/** Has this been taken down, to make room: the tents, the fire that was there, and whatever stood where the building is done? */
export function cleared(sim: Sim, id: string, p: PropDef): boolean {
  if (!sim.state.flags[`post.${id}`]) return false;
  return p.t === 'tent' || !!p.camp || p.t === 'campfire' || (['pine', 'deadtree', 'birch', 'boulder', 'heather', 'outcrop'].includes(p.t) && p.y > 103 && p.y < 151);
}

// ---------------------------------------------------------------------------------------------
// What there is of one

interface Post { id: string; X: number; Y: number }
const here = (sim: Sim): Post | null => {
  const at = parseWild(sim.state.room);
  return at && siteAt(sim.content, ...at) ? { id: sim.state.room, X: at[0], Y: at[1] } : null;
};
const claimedAt = (sim: Sim, id: string): boolean => !!sim.state.flags[`post.${id}`];
const has = (flags: Flags, id: string, piece: string): boolean => flags[pieceFlag(id, piece)] === 2;
/** Every outpost there is, in the order they were claimed. */
const all = (flags: Flags): Post[] => holds(flags).filter((id) => flags[`post.${id}`]).map((id) => ({ id, X: parseWild(id)![0], Y: parseWild(id)![1] })).sort((a, b) => Number(flags[`post.${a.id}`]) - Number(flags[`post.${b.id}`]));
const nameOf = (sim: Sim, id: string): string => houseName(sim.content, sim.state.flags, id);

/** Is somebody or something here that would have a view on whose it is? (A hare would not.) */
const heldBy = (sim: Sim): boolean => sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.ai !== 'prey');

/** Does something out hunting leave the player be here: is there an outpost with a wall to it next door, or here? */
greatHands.calm = (sim) => {
  const at = parseWild(sim.state.room);
  if (!at) return false;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (has(sim.state.flags, wildId(at[0] + dx, at[1] + dy), 'wall')) return true;
  return false;
};

// ---------------------------------------------------------------------------------------------
// Claiming and building

function claim(sim: Sim, p: Post): void {
  const c = sim.content;
  const d = defOf(c);
  const w = d.words;
  const f = sim.state.flags;
  if (claimedAt(sim, p.id)) return sim.say(w.already);
  const fort = isFort(c, p.X, p.Y);
  if (heldBy(sim) || (fort && !f[`fort.${p.id}`])) return sim.say(w.held);
  const look = lookAt(c, p.X, p.Y);
  const n = all(f).filter((q) => lookAt(c, q.X, q.Y) === look).length;
  const names = d.names[look];
  const name = names[n % names.length] + (n < names.length ? '' : ` ${Math.floor(n / names.length) + 1}`);
  sim.passTime(d.claim.takes);
  f[`post.${p.id}`] = sim.state.tick;
  f[houseKey(f, p.id, 'name')] = name;
  f[`outpost.${look}`] = true;
  f['outpost.tip'] = true;
  if (fort) (f[pieceFlag(p.id, 'wall')] = 2), (f[pieceFlag(p.id, 'tower')] = 2);
  else for (const [item, k] of d.claim.gives) if (sim.fits(item, k)) sim.give(item, k);
  sim.award(`post.${p.id}`, 5);
  sim.sound('quest');
  sim.say(fort ? w.claimedFort : w.claimed);
  sim.note(w.claimedNote.replace('%s', name));
}

/** The same, said inside a fort. */
export const claimPost = (sim: Sim, id: string): void => claim(sim, { id, X: parseWild(id)![0], Y: parseWild(id)![1] });

/** What a piece takes, all told, and what of it has not been put in yet. */
const needs = (sim: Sim, piece: OutpostPiece): [string, number][] => Object.entries(piece.of).map(([item, n]) => [item, item === sim.content.cold?.fuel ? sparing(sim, n) : n]);
const putIn = (sim: Sim, id: string, piece: OutpostPiece, item: string): number => Number(sim.state.flags[`${pieceFlag(id, piece.id)}.${item}`] ?? 0);
const wanting = (sim: Sim, id: string, piece: OutpostPiece): [string, number][] => needs(sim, piece).map(([item, n]): [string, number] => [item, n - putIn(sim, id, piece, item)]).filter(([, n]) => n > 0);
/** What would still be wanted once everything carried had been put in. */
const lacking = (sim: Sim, id: string, piece: OutpostPiece): string[] => [
  ...wanting(sim, id, piece).map(([item, n]): [string, number] => [item, n - spare(sim, item)]).filter(([, n]) => n > 0).map(([item, n]) => sim.named(item, n)),
  ...(piece.silver && sim.p.gold < piece.silver ? [`${piece.silver} silver`] : []),
];

/** What the carriers want for bringing the rest of what a piece takes; or nothing, if it is all there, or the silver is not. */
function sendFor(sim: Sim, id: string, piece: OutpostPiece): number {
  const d = defOf(sim.content);
  const short = wanting(sim, id, piece).map(([item, n]): [string, number] => [item, n - spare(sim, item)]).filter(([, n]) => n > 0);
  return short.reduce((n, [item, k]) => n + k * 2 * (d.buys[item] ?? 2 * (d.sells[item] ?? 4)), 0);
}
/** Pay to have it all brought, and put the piece up. */
function sent(sim: Sim, p: Post, x: OutpostPiece): void {
  const w = defOf(sim.content).words;
  const f = sim.state.flags;
  if (has(f, p.id, x.id)) return sim.say(w.built);
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(w.busy);
  const cost = sendFor(sim, p.id, x);
  if (!cost) return build(sim, p, x);
  if (sim.p.gold < cost + (x.silver ?? 0)) return sim.say(w.noSilver);
  sim.p.gold -= cost;
  // (It is brought to the place, and goes into the work: none of it is carried.)
  for (const [item, n] of wanting(sim, p.id, x)) f[`${pieceFlag(p.id, x.id)}.${item}`] = putIn(sim, p.id, x, item) + Math.max(0, n - spare(sim, item));
  sim.sound('take');
  sim.note(w.sent.replace('%n', String(cost)));
  build(sim, p, x);
}

/** Everything there is still to build, and what each wants. */
function menu(sim: Sim, p: Post): void {
  const w = defOf(sim.content).words;
  const left = piecesAt(sim.content, p.X, p.Y).filter((x) => !has(sim.state.flags, p.id, x.id));
  if (!left.length) return sim.say(w.all);
  const rows = left.map((x): ChoiceRow => {
    const short = lacking(sim, p.id, x);
    const had = Object.keys(x.of).flatMap((item) => { const n = putIn(sim, p.id, x, item); return n ? [sim.named(item, n)] : []; });
    const some = wanting(sim, p.id, x).some(([item]) => spare(sim, item) > 0);
    const want = wanting(sim, p.id, x).find(([item, n]) => spare(sim, item) < n);
    const cost = sendFor(sim, p.id, x);
    const title = [
      `${x.label}.`, x.why, w.takes.replace('%s', listed([...needs(sim, x).map(([item, n]) => sim.named(item, n)), ...(x.silver ? [`${x.silver} silver`] : [])])),
      had.length && w.in.replace('%s', listed(had)), short.length && w.want.replace('%s', listed(short)),
    ].filter(Boolean).join(' ');
    return {
      label: `${x.label}${short.length ? '' : ' *'}`, title,
      rows: [
        ...(!short.length ? [{ label: w.goBuild, line: `build ${x.named}` }] : some ? [{ label: w.goPut, line: `build ${x.named}` }] : []),
        ...(cost && sim.p.gold >= cost + (x.silver ?? 0) ? [{ label: w.send.replace('%n', String(cost)), line: `send for ${x.named}` }] : []),
        ...(want ? [{ label: w.from, line: `where from ${want[0]}` }] : []), { label: w.leave },
      ],
    };
  });
  sim.emit({ t: 'choose', title: w.pick, rows });
}

/** Put whatever is carried for it into a piece; and once it is all there, put it up. */
function build(sim: Sim, p: Post, x: OutpostPiece): void {
  const c = sim.content;
  const w = defOf(c).words;
  const f = sim.state.flags;
  const key = pieceFlag(p.id, x.id);
  if (f[key] === 2) return sim.say(w.built);
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(w.busy);
  const short = lacking(sim, p.id, x);
  const put: string[] = [];
  for (const [item, n] of wanting(sim, p.id, x)) {
    const k = Math.min(n, spare(sim, item));
    if (!k) continue;
    sim.lose(item, k);
    f[`${key}.${item}`] = putIn(sim, p.id, x, item) + k;
    put.push(sim.named(item, k));
  }
  if (short.length) {
    const wants = w.want.replace('%s', listed(short));
    if (!put.length) {
      const from = wanting(sim, p.id, x).map(([item]) => c.make?.words.from[item]).find(Boolean) ?? '';
      return sim.say([f[key] ? '' : `${x.why} ${w.takes.replace('%s', listed([...needs(sim, x).map(([item, n]) => sim.named(item, n)), ...(x.silver ? [`${x.silver} silver`] : [])]))}`, w.nothing, wants, from].filter(Boolean).join(' '));
    }
    const said = f[key] ? w.putMore.replace('%s', listed(put)) : fill(w.putIn, { p: x.named, s: listed(put) });
    f[key] = 1;
    sim.sound('take');
    return sim.say(`${said} ${wants}`);
  }
  if (x.silver) sim.p.gold -= x.silver, (f[`post.${p.id}.box`] = x.silver), (f[`post.${p.id}.at`] = sim.state.tick);
  sim.passTime(x.long);
  for (const item of Object.keys(x.of)) delete f[`${key}.${item}`];
  f[key] = 2;
  if (x.id === 'hall') (f[houseKey(f, p.id, 'mine')] = true), (f[houseKey(f, p.id, 'done.roof')] = true);
  if (x.id === 'stall') f['outpost.stall'] = true;
  gainSkill(sim, 'craft', 24);
  sim.award(key, 4);
  sim.sound('quest');
  sim.say(x.done);
  if (x.note) sim.note(x.note);
}

// ---------------------------------------------------------------------------------------------
// What each piece is for

/** Close enough to a thing here to use it: otherwise it is walked to, if the line may be said again there. */
function by(sim: Sim, thing: string, line: string, afoot: boolean): boolean {
  const t = sim.things().find((q) => q.id === thing);
  if (!t || sim.within(t.x, t.y, t.reach ?? 30)) return true;
  if (!afoot) sim.say('You are not close enough.');
  else sim.approach({ x: t.x, y: t.y + 6, d: 24 }, line);
  return false;
}

function climb(sim: Sim, p: Post): void {
  const w = defOf(sim.content).words;
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(w.busy);
  if (skylineLost(sim)) return sim.say(w.fog);
  if (sim.daylight() < 0.35) return sim.say(w.dark);
  sim.passTime(100);
  sim.state.flags[`spy.${p.id}`] = 9;
  sim.say([w.climb, greatHands.spy!(sim, p.X, p.Y), sim.content.land!.words.say.marked].filter(Boolean).join(' '));
}

function useWork(sim: Sim, p: Post, u: NonNullable<OutpostPiece['use']>): void {
  const f = sim.state.flags;
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(defOf(sim.content).words.busy);
  if (Number(f[`post.${p.id}.next`] ?? 0) > sim.state.tick) return sim.say(u.after);
  if (u.gives && !sim.fits(...u.gives)) return sim.say(defOf(sim.content).words.noRoom);
  sim.passTime(u.time);
  f[`post.${p.id}.next`] = sim.state.tick + u.every;
  if (u.mends) (sim.p.hp = sim.p.maxHp), (sim.p.mp = sim.p.maxMp);
  if (u.warms) warm(sim, u.warms);
  if (u.boon) f[u.boon[0]] = Math.max(Number(f[u.boon[0]] ?? 0), sim.state.tick + u.boon[1]);
  if (u.gives) sim.give(...u.gives), sim.sound('take');
  sim.say(u.say);
  if (u.note) sim.note(u.note);
}

/** Somewhere things are bought and sold: a stall, with a box for the silver; or a trader (traders.ts), with a purse. */
export interface Counter {
  /** What its flags begin with. */
  key: string;
  look: Look;
  buys: Record<string, number>;
  /** The most silver there is in it, how much more there is each day, and whether it begins full. */
  box: { holds: number; day: number; full?: true };
  /** One kind of thing that is wanted just now, and fetches three times as much. */
  wants?: string;
  words: Record<string, string>;
}
/** A row with a price on it, in as many words as there is room for. */
export const priced = (what: string, n: number): string => (`${what}, ${n} silver`.length <= ROW ? `${what}, ${n} silver` : `${what}, ${n}`);
const counterOf = (sim: Sim, p: Post): Counter => { const d = defOf(sim.content); return { key: `post.${p.id}`, look: lookAt(sim.content, p.X, p.Y), buys: d.buys, box: d.box, words: d.words }; };

/** The silver there: what there was, and what has been put in since. */
export function till(sim: Sim, k: Counter): number {
  const f = sim.state.flags;
  if (k.box.full && f[`${k.key}.box`] === undefined) return k.box.holds;
  const was = Number(f[`${k.key}.box`] ?? 0);
  return Math.max(was, Math.min(k.box.holds, was + Math.floor(((sim.state.tick - Number(f[`${k.key}.at`] ?? 0)) * k.box.day) / 9600)));
}
const setTill = (sim: Sim, k: Counter, n: number): void => void ((sim.state.flags[`${k.key}.box`] = n), (sim.state.flags[`${k.key}.at`] = sim.state.tick));

/** Which country a thing comes from, if it is one of those only one of them has. */
const landOf = (c: Content, item: string): string | undefined => c.make?.lie?.find((l) => l.item === item)?.land;
/** What the carriers give for a thing here. */
function fetches(sim: Sim, k: Counter, item: string): number {
  const land = landOf(sim.content, item);
  return defOf(sim.content).sells[item] * (item === k.wants ? 3 : land && land !== k.look ? 2 : 1);
}

/** The rows for buying, and for selling if there is anything to sell. */
export function counterRows(sim: Sim, k: Counter): ChoiceRow[] {
  const c = sim.content;
  const d = defOf(c);
  const w = k.words;
  const title = w.box.replace('%n', String(till(sim, k)));
  const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
  const buys = Object.entries(k.buys).map(([item, n]): ChoiceRow => {
    const most = Math.min(5, Math.floor(sim.p.gold / n), sim.space(item));
    const row = (m: number): ChoiceRow => ({ label: priced(cap(sim.named(item, m)), m * n), line: `buy ${m} ${c.items[item].name}` });
    return { label: priced(cap(sim.named(item, 1)), n), title, ...(most > 1 ? { rows: [1, 2, 3, 5].filter((m) => m <= most).map(row) } : { line: row(1).line }) };
  });
  const sells = Object.keys(d.sells).flatMap((item): ChoiceRow[] => {
    const n = spare(sim, item);
    if (!n) return [];
    const each = fetches(sim, k, item);
    const row = (m: number): ChoiceRow => ({ label: priced(cap(sim.named(item, m)), m * each), line: `sell ${m} ${c.items[item].name}` });
    return [{ ...row(n), ...(n > 1 ? { title: [title, item !== k.wants && landOf(c, item) && each > d.sells[item] ? w.far : ''].filter(Boolean).join(' '), rows: [row(1), row(n)] } : {}) }];
  });
  return [{ label: w.buy, title, rows: buys }, ...(sells.length ? [{ label: w.sell, title, rows: sells }] : [])];
}

function stall(sim: Sim, p: Post): void {
  const k = counterOf(sim, p);
  sim.emit({ t: 'choose', title: k.words.box.replace('%n', String(till(sim, k))), rows: [...counterRows(sim, k), { label: k.words.ride, line: 'ride with a carrier' }, { label: k.words.leave }] });
}

/** Which of these things somebody means by what they typed: the one of just that name, or all that the word would do for. */
export function meant(sim: Sim, phrase: string, list: string[]): string[] {
  const l = phrase.replace(/^(?:the|my|some|a|an|more|of)\s+/g, '').trim();
  const items = sim.content.items;
  const exact = list.filter((id) => [items[id].name, items[id].plural ?? `${items[id].name}s`, id].some((n) => n.toLowerCase() === l));
  if (exact.length) return exact;
  const nouns = sim.parser.nounsIn(l);
  return list.filter((id) => items[id].nouns.some((n) => nouns.includes(n)));
}
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "Buy two draughts", "sell all the pelts", "sell everything". */
export function deal(sim: Sim, k: Counter, verb: 'buy' | 'sell', said: string): void {
  const d = defOf(sim.content);
  const w = k.words;
  const m = /^(\d+|no|one|two|three|four|five|six|seven|eight|nine|ten|all|every|both|a|an|the|my)\s+(?:of\s+)?(.+)$/.exec(said);
  const many = !m ? 0 : /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBERS.includes(m[1]) ? NUMBERS.indexOf(m[1]) : /^an?$/.test(m[1]) ? 1 : 0;
  const what = m ? m[2] : said;
  const plural = /s$/.test(what);
  if (verb === 'buy') {
    const [item] = meant(sim, what, Object.keys(k.buys));
    if (!item) return sim.say(w.notSold.replace('%s', listed(Object.keys(k.buys).map((id) => sim.content.items[id].plural ?? `${sim.content.items[id].name}s`))));
    const n = Math.max(1, many);
    const cost = n * k.buys[item];
    if (sim.p.gold < cost) return sim.say(w.noSilver);
    if (!sim.fits(item, n)) return sim.say(w.noRoom);
    setTill(sim, k, till(sim, k) + cost);
    sim.p.gold -= cost;
    sim.give(item, n);
    sim.sound('take');
    return sim.say(fill(w.bought, { s: sim.named(item, n), n: cost }));
  }
  const everything = /^(?:all|everything|the lot|it all)$/.test(said);
  const items = (everything ? Object.keys(d.sells) : meant(sim, what, Object.keys(d.sells))).filter((id) => spare(sim, id) > 0);
  if (!items.length) return sim.say(w.notBought);
  const gone: string[] = [];
  let paid = 0;
  let left = many || (everything || plural || m?.[1] === 'all' ? Infinity : 1);
  for (const item of items) {
    const each = fetches(sim, k, item);
    const n = Math.min(left, spare(sim, item), Math.floor(till(sim, k) / each));
    if (n <= 0) continue;
    left -= n;
    setTill(sim, k, till(sim, k) - n * each);
    sim.lose(item, n);
    paid += n * each;
    gone.push(sim.named(item, n));
  }
  if (!paid) return sim.say(w.boxEmpty);
  sim.p.gold += paid;
  sim.sound('take');
  sim.say(fill(w.sold, { s: listed(gone), n: paid }));
}

/** The village, in the middle of the map. */
const villageOf = (c: Content): string => placeAt(c, 0, 0);
/** Where a carrier would take somebody from here: each other stall of theirs, and Hollowmere. */
function rides(sim: Sim): { id: string; name: string; cost: number; ticks: number }[] {
  const c = sim.content;
  const { base, each, pace } = defOf(c).ride;
  const from = cellOf(c, sim.state.room)!;
  const village = villageOf(c);
  return [...(sim.state.room === village ? [] : [{ id: village, name: defOf(c).words.home }]), ...all(sim.state.flags).filter((q) => q.id !== sim.state.room && has(sim.state.flags, q.id, 'stall')).map((q) => ({ id: q.id, name: nameOf(sim, q.id) }))]
    .map((q) => {
      const to = cellOf(c, q.id)!;
      const far = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]);
      return { ...q, cost: base + far * each, ticks: far * pace };
    });
}

function ride(sim: Sim, to: string): void {
  const w = defOf(sim.content).words;
  const list = rides(sim);
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(w.busy);
  const tied = greatHands.tied?.(sim);
  if (tied) return sim.say(tied);
  if (!list.length) return sim.say(w.noRide);
  const l = to.toLowerCase();
  const it = list.find((q) => l.includes(q.name.toLowerCase())) ?? (/\b(?:home|back|village|town)\b/.test(l) ? list.find((q) => q.id === villageOf(sim.content)) : undefined);
  if (!it) return void sim.emit({ t: 'choose', title: w.whereTo, rows: [...list.map((q) => ({ label: priced(q.name, q.cost), line: `ride to ${q.name}` })), { label: w.leave }] });
  if (sim.p.gold < it.cost) return sim.say(w.noSilver);
  sim.p.gold -= it.cost;
  sim.passTime(it.ticks);
  const hours = Math.max(1, Math.round(it.ticks / 400));
  sim.enterRoom(it.id, 160, PH - 12, 'up', fill(w.rideTo, { n: it.cost, h: hours > 1 ? `${hours} hours` : 'an hour', s: it.name }));
}

/** "Outposts": what there is of each, and which way it is. */
function list(sim: Sim): void {
  const c = sim.content;
  const w = defOf(c).words;
  const from = cellOf(c, sim.state.room);
  const posts = all(sim.state.flags);
  if (!posts.length) return sim.say(w.listNone);
  sim.say(posts.map((p) => {
    const got = piecesAt(c, p.X, p.Y).filter((x) => has(sim.state.flags, p.id, x.id)).map((x) => x.label[0].toLowerCase() + x.label.slice(1));
    return fill(w.listEach, { s: nameOf(sim, p.id), w: from ? toward(p.X - from[0], p.Y - from[1]) : '', p: got.length ? listed(got) : w.listFire });
  }).join('\n'));
}

// ---------------------------------------------------------------------------------------------
// The night

/** Somebody is about to sleep in the house of an outpost. True if they are not going to get to: there is somebody in the yard. */
export function nightAt(sim: Sim, id: string): boolean {
  const f = sim.state.flags;
  const at = parseWild(id);
  if (!at || !f[`post.${id}`] || f.gentle || f[`post.${id}.night`] !== 1 || has(f, id, 'wall')) return false;
  const c = sim.content;
  const d = defOf(c);
  f[`post.${id}.night`] = 2;
  // They have slept most of the night, so nobody is got out of bed as tired as they went to it.
  run(sim, [{ run: 'rest' }]);
  // (Whoever lay down by day slept on into the night.)
  do sim.passTime(400);
  while (sim.daylight() > 0.15);
  const def = roomOf(c, id)!;
  const door = def.doors!.find((x) => x.to.startsWith('home_'))!;
  sim.enterRoom(id, (door.x0 + door.x1) / 2, door.y1 + 6, 'down', d.words.raid);
  const who = d.raid[Math.min(d.raid.length, bandOf(c, ...at)) - 1];
  const level = Math.max(0, Math.min(TOUGHEST, depthOf(c, ...at) - 1));
  const side = door.x0 < 160 ? 1 : -1;
  who.forEach((kind, k) => sim.spawn(ofLand(c, ...at, kind), 160 + side * (110 - 18 * k), 138 + 10 * k, level));
  sim.note(d.words.raidNote);
  return true;
}
/** The morning after a night there: whether anybody has been, and how far they got. */
export function morningAt(sim: Sim, id: string): string {
  const f = sim.state.flags;
  const key = `post.${id}.night`;
  if (!f[`post.${id}`] || f.gentle || Number(f[key] ?? 0) > 1) return '';
  const w = defOf(sim.content).words;
  if (has(f, id, 'wall')) return (f[key] = 2), w.tried;
  f[key] = 1;
  return w.prints;
}

// ---------------------------------------------------------------------------------------------
// Typed, or tapped

const BUILD = /^(?:build|make|put up|set up|raise|finish|start|erect|construct|work on|carry on with|go on with|add to|add)\s+(?:(?:a|an|the|my|up|on|another)\s+)*(.+?)(?:\s+(?:here|now))?$/;
const TRADING = /^(?:trade|barter|shop|do business)\b|^(?:use|look (?:at|in|over)|open|check|visit|go to|browse)\s+(?:the |my )?(?:stall|shop|box|trading stall|trading post)\b/;
const RIDE = /^(?:ride|travel|go|leave|get a ride|catch a ride|take a ride)\b.*\b(?:carriers?|sledge|sled)\b|^(?:take|catch|hire|call)\s+(?:a |the )?(?:carriers?|sledge|sled|ride)\b|^ride\s+(?:back |home|to\b)/;

/** A place of the player's given a name ("name it Warm Key"). True if it was. */
export function called(sim: Sim, id: string, l: string): boolean {
  const name = /^(?:call|name|rename) (?:this place|this|it|the place|the outpost|this outpost|my outpost|the camp|the fort)(?: to| as)? ["']?([a-z' -]+?)["']?$/.exec(l)?.[1].split(' ').filter(Boolean).map((q) => q[0].toUpperCase() + q.slice(1)).join(' ');
  if (!name || name.length > 24 || !claimedAt(sim, id)) return false;
  sim.state.flags[houseKey(sim.state.flags, id, 'name')] = name;
  sim.say(defOf(sim.content).words.named.replace('%s', name));
  return true;
}

const base = greatHands.line;
greatHands.line = (sim, line, afoot) => outpostLine(sim, line, afoot) || !!base?.(sim, line, afoot);

/** A line said at an outpost, or about them. True if it was answered. */
function outpostLine(sim: Sim, typed: string, afoot: boolean): boolean {
  const c = sim.content;
  if (!c.frontier?.posts) return false;
  const w = defOf(c).words;
  const f = sim.state.flags;
  const l = typed.toLowerCase().replace(/[.!?]+\s*$/, '').replace(/\s+/g, ' ').trim();
  const done = (_: void): true => true;
  if (/^(?:list |show |where are )?(?:me )?(?:my |the )?outposts?$/.test(l)) return done(list(sim));
  const at = parseWild(sim.state.room);
  if (RIDE.test(l) && !/deer/.test(l)) {
    if (sim.state.room === villageOf(c) ? f['outpost.stall'] : at && has(f, sim.state.room, 'stall')) return done(ride(sim, l));
    if (at && claimedAt(sim, sim.state.room)) return done(sim.say(w.noStall));
  }
  if (!at) return false;
  const claiming = /^(?:claim|take over|occupy|settle|hold|capture|keep)\b\s*(?:(?:this|the|it|my|as|an|for|myself|camp|fort|place|outpost|tower|here|over|land|hold)\s*)*$/.test(l) || /^(?:plant|raise|put up|fly|hoist|run up) (?:a |the |my )?flag$/.test(l) || /^(?:build|make|set up|start|found|establish) (?:an? |my )?(?:outpost|camp here)$/.test(l);
  const p = here(sim);
  if (!p) {
    if (!claiming || kindAt(c, ...at) !== 'camp') return false;
    return done(sim.say(bandOf(c, ...at) < 1 ? w.tooNear : w.noPlace));
  }
  const pieces = piecesAt(c, p.X, p.Y);
  if (!claimedAt(sim, p.id)) {
    if (claiming) return done(claim(sim, p));
    const m = BUILD.exec(l);
    return !!m && pieces.some((x) => new RegExp(`^(?:${x.on})$`).test(m[1])) && done(sim.say(w.first));
  }
  if (called(sim, p.id, l)) return true;
  if (claiming && !/^(?:build|make|set up|start)/.test(l)) return done(claim(sim, p));
  if (/^(?:build|extend|expand|improve|add to|work on|what can i build)(?: (?:up|it|something|more|here|on|to|the|my|this|outpost|camp|fort|place))*$/.test(l)) return done(menu(sim, p));
  const m = BUILD.exec(l);
  const x = m && pieces.find((q) => new RegExp(`^(?:${q.on})$`).test(m[1]));
  if (x) return done(build(sim, p, x));
  const order = /^(?:send|pay|order)(?: \d+ silver)?(?: away)? (?:for|up)?\s*(?:the (?:rest|timber|wood|stuff) (?:for|of) )?(?:(?:a|an|the|my) )?(.+)$/.exec(l);
  const paid = order && pieces.find((q) => new RegExp(`^(?:${q.on})$`).test(order[1]));
  if (paid) return done(sent(sim, p, paid));
  const up = (piece: string): boolean => has(f, p.id, piece);
  const it = /^(?:look at|look|examine|inspect|x) (?:the |my |a )?(.+)$/.exec(l);
  const seen = it && pieces.find((q) => up(q.id) && new RegExp(`^(?:${q.on})$`).test(it[1]));
  if (seen && seen.id !== 'stall') return done(sim.say(seen.look));
  if (/^(?:go|get|step|walk|come)\s+(?:in|inside|indoors)$|^(?:enter|go into|go inside|go in)\s+(?:the |my )?(?:house|hut|hall|home|door|cabin)$|^enter$/.test(l)) {
    if (!up('hall')) return !isFort(c, p.X, p.Y) && done(sim.say(w.noHall));
    if (sim.rs.actors.some((a) => threat(sim, a))) return done(sim.say(c.frontier!.home!.text.enterBusy));
    return !by(sim, 'outpost.hall', typed, afoot) || done(goInside(sim, p.id));
  }
  if (up('tower') && /^(?:climb|go up|get up)\b(?:.*\b(?:look ?out|tower|ladder|platform|fort|wall)\b|$)|^look out$/.test(l)) return !by(sim, 'outpost.tower', typed, afoot) || done(climb(sim, p));
  const use = pieces[pieces.length - 1].use!;
  if (up('work') && new RegExp(use.on).test(l)) return !by(sim, 'outpost.work', typed, afoot) || done(useWork(sim, p, use));
  if (TRADING.test(l)) return up('stall') ? !by(sim, 'outpost.stall', typed, afoot) || done(stall(sim, p)) : done(sim.say(w.noStall));
  const trade = /^(buy|sell)(?:\s+(.+))?$/.exec(l);
  if (trade && up('stall')) return !by(sim, 'outpost.stall', typed, afoot) || done(trade[2] ? deal(sim, counterOf(sim, p), trade[1] as 'buy' | 'sell', trade[2]) : stall(sim, p));
  return false;
}
