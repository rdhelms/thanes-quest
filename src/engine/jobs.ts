// Jobs that come from the far country itself, with nobody to give them: a great beast that has left
// its prints, a carriers' sledge that wants hauling from one shelter to the next, a pass that has
// been taken back. (Content is in src/game/data/jobs.ts; jobart.ts and greatbeasts.ts draw them. This
// comes with what is only wanted out past the first wall; what the rest of the game asks of it goes
// through greatHands.) Where a beast lies and where a shelter stands come from the cells alone, so
// they are the same every time; what has been done about them is in the flags:
//
//   hunt.<den>        1 its prints have been come upon, 2 hurt, and gone to ground, 3 brought down
//   hunt.<den>.at     when it was hurt               hunt.<den>.cast   where it left the rock has been found
//   haul.from, .to, .pay, .at   the load that is out  haul.left   where its sledge was let go of
//   haul.harm, .trouble         what has come of it so far
//   haul.<shelter>.next, .n     when there is another load there, and how many have gone from it
//   fell.<pass>       1 taken back, 2 taken back again    fell.<pass>.at   when its box was last emptied

// (What is done about landmarks and outposts is in place first: what is done here goes in front of it.)
import './outposts';
import { hostile, threat } from './combat';
import { ofLand } from './farkind';
import { bandOf, cellOf, countryAt, crossingAt, depthOf, edgeOf, homes, isPass, keeperAt, kindAt, onDeadRoad, onlyCountry, parseWild, roomOf, toward, TOUGHEST, wildId } from './frontier';
import { greatAt, greatHands } from './greats';
import { isMan, shake } from './foes';
import { gainSkill } from './growth';
import { depart } from './leave';
import { BEYOND, zoneAt } from './marches';
import { mix } from './noise';
import { lookAt, siteAt } from './outposts';
import { footOf, PW } from './scene';
import type { Behaviour, Sim } from './sim';
import { crossing, legAt, WAY, type Side } from './trails';
import type { ActorState, Chore, Cond, Content, JobsDef, PropDef, RoomDef, Rule, SpawnDef, ThingDef } from './types';

const SIDES: Side[] = ['n', 'e', 's', 'w'];
const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const BACK: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
type Cell = [number, number];

const defOf = (c: Content): JobsDef => c.frontier!.jobs!;
/** What is said of hunting one of them: each has some words of its own. */
const huntWords = (c: Content, kind: string): Record<string, string> => ({ ...defOf(c).hunt, ...defOf(c).beasts[kind]?.says });
const fill = (text: string, by: Record<string, string | number>): string => text.replace(/%([a-z])/g, (m, k: string) => (k in by ? String(by[k]) : m));
/** "just to the west", "a long way to the south". */
export const wayTo = (from: Cell, to: Cell): string => toward(to[0] - from[0], to[1] - from[1]).replace(/(?=\b(?:north|south|east|west))/, 'to the ');
const levelAt = (c: Content, [X, Y]: Cell): number => Math.max(0, Math.min(TOUGHEST, depthOf(c, X, Y) - 1));

// ---------------------------------------------------------------------------------------------
// Where they are

/** Is this open country of the far countries with nothing in it that anything else has a use for? (`across`: something smaller's trail may go by.) */
function free(c: Content, [X, Y]: Cell, across = false): boolean {
  if (bandOf(c, X, Y) < 1 || zoneAt(c, X, Y) === BEYOND || !onlyCountry(c, X, Y) || onDeadRoad(c, X, Y)) return false;
  return !greatAt(c, X, Y) && !siteAt(c, X, Y) && !keeperAt(c, X, Y) && !(across ? legAt(c, X, Y)?.to === null : legAt(c, X, Y)) && !Object.values(homes(c)).some(([x, y]) => x === X && y === Y);
}

/** A great beast's trail: from what it killed to where it lies (`den`), and the cell past that, where it goes when it is hurt. */
export interface Hunt { id: string; kind: string; cells: Cell[]; ways: Side[]; den: number; /** On which of them the prints cross bare rock. */ lost: number }
const HUNT = 7;
const hunts = new WeakMap<Content, Map<string, Hunt | null>>();

function huntIn(c: Content, bx: number, by: number): Hunt | null {
  let had = hunts.get(c);
  if (!had) hunts.set(c, (had = new Map()));
  const k = `${bx},${by}`;
  if (had.has(k)) return had.get(k)!;
  const [x0, y0] = [bx * HUNT + 3, by * HUNT + 3];
  const seed = c.frontier!.seed;
  // It keeps to its own block of country, so that no two trails ever cross.
  const mine = ([x, y]: Cell): boolean => x >= x0 && x < x0 + HUNT && y >= y0 && y < y0 + HUNT;
  const grow = (cells: Cell[], ways: Side[], want: number): Hunt | null => {
    const at = cells[cells.length - 1];
    if (cells.length === want) {
      const den = want - 2;
      const look = lookAt(c, ...cells[den]);
      const [x, y] = cells[den];
      const side = Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'e' : 'w') : y > 0 ? 's' : 'n';
      const kind = Object.entries(defOf(c).beasts).find(([, b]) => b.land === look && (b.side ?? side) === side)![0];
      return { id: wildId(...cells[den]), kind, cells, ways, den, lost: 1 + (mix(bx, by, seed, 7003) % (den - 1)) };
    }
    const turn = mix(at[0], at[1], seed, 7005 + cells.length) % 4;
    for (let n = 0; n < 4; n++) {
      const side = SIDES[(turn + n) % 4];
      const to: Cell = [at[0] + STEP[side][0], at[1] + STEP[side][1]];
      if (!mine(to) || cells.some(([x, y]) => x === to[0] && y === to[1]) || edgeOf(c, at[0], at[1], side) !== 'open' || !free(c, to, cells.length !== want - 2)) continue;
      const got = grow([...cells, to], [...ways, side], want);
      if (got) return got;
    }
    return null;
  };
  let found: Hunt | null = null;
  const start = mix(bx, by, seed, 7007) % (HUNT * HUNT);
  // As long a trail as there is room for, up to a point.
  for (let want = 5 + (mix(bx, by, seed, 7001) % 2); want >= 4 && !found; want--)
    for (let n = 0; n < HUNT * HUNT && !found; n++) {
      const at = (start + n * 10) % (HUNT * HUNT);
      const cell: Cell = [x0 + (at % HUNT), y0 + Math.floor(at / HUNT)];
      if (free(c, cell, true)) found = grow([cell], [], want);
    }
  had.set(k, found);
  return found;
}

/** The great beast's trail that crosses a cell, if one does, and which of its cells this is. */
export function huntAt(c: Content, X: number, Y: number): { hunt: Hunt; k: number } | null {
  if (!c.frontier?.jobs || bandOf(c, X, Y) < 1) return null;
  const hunt = huntIn(c, Math.floor((X - 3) / HUNT), Math.floor((Y - 3) / HUNT));
  const k = hunt ? hunt.cells.findIndex(([x, y]) => x === X && y === Y) : -1;
  return hunt && k >= 0 ? { hunt, k } : null;
}

/** One of the carriers' shelters, and what is hauled from it. */
export interface Shelter { id: string; at: Cell; name: string; good: string }
const BLOCK = 6;
const shelters = new WeakMap<Content, Map<string, Shelter | null>>();

function shelterIn(c: Content, bx: number, by: number): Shelter | null {
  let had = shelters.get(c);
  if (!had) shelters.set(c, (had = new Map()));
  const k = `${bx},${by}`;
  if (had.has(k)) return had.get(k)!;
  const { goods, haul } = defOf(c);
  const inner = BLOCK - 1;
  const start = mix(bx, by, c.frontier!.seed, 7011) % (inner * inner);
  let found: Shelter | null = null;
  for (let n = 0; n < inner * inner && !found; n++) {
    const at = (start + n * 7) % (inner * inner);
    const cell: Cell = [bx * BLOCK + 2 + (at % inner), by * BLOCK + 2 + Math.floor(at / inner)];
    if (kindAt(c, ...cell) === 'crags' || !free(c, cell) || huntAt(c, ...cell) || SIDES.some((s) => edgeOf(c, cell[0], cell[1], s) !== 'open')) continue;
    const turn = (n: number, of: number): number => ((n % of) + of) % of;
    found = { id: wildId(...cell), at: cell, name: haul.shelter.toString().replace('%s', haul.names[turn(5 * bx + 3 * by, haul.names.length)]), good: Object.keys(goods)[turn(bx + 2 * by, 4)] };
  }
  had.set(k, found);
  return found;
}
/** The carriers' shelter that stands in a cell, if one does. */
export function shelterAt(c: Content, X: number, Y: number): Shelter | null {
  if (!c.frontier?.jobs || bandOf(c, X, Y) < 1) return null;
  const it = shelterIn(c, Math.floor((X - 2) / BLOCK), Math.floor((Y - 2) / BLOCK));
  return it && it.at[0] === X && it.at[1] === Y ? it : null;
}
const shelterOf = (c: Content, id: unknown): Shelter | null => { const at = typeof id === 'string' && parseWild(id); return at ? shelterAt(c, ...at) : null; };
/** How far it is between two of them, walked. */
const apart = (a: Cell, b: Cell): number => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

/** Where the next load from a shelter is for: another on this side of the same walls, some way off and not too far. */
export function boundFor(c: Content, from: Shelter, n: number): Shelter | null {
  const [bx, by] = [Math.floor((from.at[0] - 2) / BLOCK), Math.floor((from.at[1] - 2) / BLOCK)];
  const out: Shelter[] = [];
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const to = (dx || dy) && shelterIn(c, bx + dx, by + dy);
    if (to && bandOf(c, ...to.at) === bandOf(c, ...from.at) && apart(from.at, to.at) >= 4) out.push(to);
  }
  out.sort((a, b) => apart(from.at, a.at) - apart(from.at, b.at));
  // (Where none is near, the nearest there is.)
  out.splice(Math.max(1, out.filter((s) => apart(from.at, s.at) <= 10).length));
  return out.length ? out[(mix(...from.at, c.frontier!.seed, 7013) + 5 * n) % out.length] : null;
}
/** And what is paid for hauling it there. */
function paidFor(c: Content, from: Shelter, to: Shelter): number {
  const { goods, haul } = defOf(c);
  return Math.round((haul.base + haul.each * apart(from.at, to.at)) * (1 + haul.band * (bandOf(c, ...from.at) - 1)) * goods[from.good].pay);
}

/** Could this pass be taken back, once it has been opened: one that nobody wrote? */
const canFall = (c: Content, X: number, Y: number): boolean => isPass(c, X, Y) && bandOf(c, X, Y) >= 1 && !crossingAt(c, X, Y);

// ---------------------------------------------------------------------------------------------
// What there is to see of them

/** What stands in the open ground a job wants for itself. */
const clear = (def: RoomDef, x0: number, x1: number, y0: number, y1: number): PropDef[] => def.scene.props.filter((p) => !(['pine', 'deadtree', 'birch', 'boulder', 'heather', 'outcrop', 'crag'].includes(p.t) && p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1));
const FOLLOW = ['follow tracks', 'follow', 'follow boar', 'follow bear', 'follow icebear', 'follow lion', 'follow wyrm', 'follow redwyrm', 'follow palewyrm'];

function huntRoom(c: Content, X: number, Y: number, def: RoomDef, { hunt, k }: { hunt: Hunt; k: number }): RoomDef {
  const it = defOf(c).beasts[hunt.kind];
  const w = huntWords(c, hunt.kind);
  const key = `hunt.${hunt.id}`;
  const done: Cond = { flag: key, is: 3 };
  const hurt: Cond = { flag: key, is: 2 };
  const live: Cond = { not: done };
  const asleep: Cond[] = [live, { not: hurt }];
  const cast: Cond = { flag: `${key}.cast` };
  const [den, bay, lost] = [k === hunt.den, k > hunt.den, k === hunt.lost];
  const { walkTop } = def.scene;
  const seed = mix(X, Y, 7021) % 900;
  const out = hunt.ways[k];
  const into = k ? BACK[hunt.ways[k - 1]] : null;
  // Somebody already after something smaller that goes by here is left to it.
  const other = legAt(c, X, Y)?.goal;
  const ours: Cond[] = other ? [{ not: { flag: 'tracking', is: other } }] : [];
  const words = { p: it.prints, w: out ? WAY[out] : '' };
  const mid: Cell = [138 + (seed % 44), 134 + (seed % 9)];
  const when = [...(def.scene.when ?? [])];
  const things = (def.things ?? []).filter((t) => t.id !== 'prints');
  const rules: Rule[] = [];
  const props = clear(def, mid[0] - 44, mid[0] + 44, 116, 160);
  // They only ever go one way: out, from the middle of a place to the side of it to go on by, and fresher as they
  // go. What there was where it came in has filled. Where it lies, they come in to it.
  const prints = (v: string, pts: Cell[], from: number) => ({ t: 'prints', v: `${v}.${hunt.kind}`, seed, pts, from });
  const a = into && crossing(c, X, Y, into, walkTop);
  const b = out && crossing(c, X, Y, out, walkTop);
  const look = (say: string): string => fill(say, words);
  // (Going up a place or down it there is little room for them, so they start from the far side of the middle.)
  const off: Cell = b ? [mid[0] + (k ? 0 : b[0] < mid[0] ? -34 : 34), out === 'n' ? 162 : out === 's' ? 122 : mid[1]] : mid;

  if (den || bay ? a : b) when.push({ if: den || !bay ? [live, ...(lost ? [cast] : [])] : [hurt], layers: [den ? prints('great', [a!, mid], 0.5) : bay ? prints('blood', [a!, mid], 0.5) : prints('great', [off, b!], 0.55)] });
  if (lost) props.push({ t: 'rockslab', x: mid[0], y: mid[1] + 8, w: 74, h: 22, seed });
  if (den && b) when.push({ if: [hurt], layers: [prints('blood', [mid, b], 0.5)] });
  if (!k) {
    props.push({ t: 'carcass', x: mid[0], y: mid[1] + 6, seed });
    things.push({ id: 'elk', nouns: ['carcass'], x: mid[0], y: mid[1] + 8, reach: 400, look: look(w.kill), lookWhen: [{ if: [done], look: w.killOld }] });
  }
  if (den || bay) things.push({ id: 'den', nouns: ['bones'], x: mid[0], y: mid[1] + 4, reach: 400, look: den ? w.denLook : w.bayLook, if: [bay ? hurt : live] });
  // The prints, read and followed. Over the rock there are none, until somebody has been round the edge of it.
  const reading = !k ? w.kill : `${it.sign} ${w.prints}`;
  const near = k === hunt.den - 1 ? ` ${w.near}` : '';
  const told: { if: Cond[]; look: string }[] = den ? [{ if: [hurt], look: look(w.bloodLook) }] : bay ? [] : [...(lost ? [{ if: [live, { not: cast }], look: look(w.lost) }] : []), { if: [live], look: look(reading + near) }];
  if (told.length) {
    const seen: Cond[] = den ? [hurt] : [live];
    things.push({ id: 'greattracks', nouns: ['tracks'], x: 160, y: 150, reach: 400, look: told[told.length - 1].look, lookWhen: told, if: seen, try: [lost ? 'follow the tracks' : `follow the tracks ${WAY[out]}`] });
    for (const t of told) rules.push({ on: 'look tracks', if: t.if, do: [{ say: t.look }] });
    if (lost) rules.push({ on: [...FOLLOW, 'look boulder', 'look ground'], if: [live, { not: cast }, ...ours], do: [{ run: 'beastCast' }] });
    rules.push({ on: [...FOLLOW, `follow tracks ${WAY[out]}`], if: [...seen, ...ours], do: [{ set: 'tracking', to: hunt.id }, { cmd: `go ${WAY[out]}` }, { note: w.follow }] });
    if (into) rules.push({ on: ['backtrack', 'backtrack tracks'], if: [live], do: [{ cmd: `go ${WAY[into]}` }] });
    if (!den) rules.push({ enter: true, if: [live, { flag: 'tracking', is: hunt.id }], do: [{ run: 'tracked', arg: 7 }] });
  }

  // Where it lies nothing else does; and once it is dead, whatever lived there comes back.
  const spawns: SpawnDef[] = (def.spawns ?? []).map((s) => (den || bay ? { ...s, if: [...(s.if ?? []), done] } : s));
  const level = levelAt(c, [X, Y]);
  const beast = { kind: hunt.kind, x: mid[0] + (mid[0] < 160 ? 44 : -44), y: 142, level };
  if (den) spawns.push({ ...beast, id: `${hunt.id}:beast`, if: asleep, post: it.post ?? 42, lies: true, warn: w.stirs, keeps: [fill(w.asleep, { s: it.name }), w.asleep] });
  if (bay) spawns.push({ ...beast, id: `${hunt.id}:bay`, if: [hurt], post: it.post ? it.post + 16 : 64, warn: w.turns, keeps: [fill(w.stands, { s: it.name }), w.stands] });
  return { ...def, things, spawns, rules: [...rules, ...(def.rules ?? [])], scene: { ...def.scene, props, when, layers: def.scene.layers.filter((l) => l.t !== 'prints') } };
}

/** Which side a shelter stands: well over to one, with open ground before it. */
export const sideOf = (at: Cell): number => ((at[0] + at[1]) % 2 ? 222 : 98);

function shelterRoom(c: Content, def: RoomDef, s: Shelter): RoomDef {
  const { goods, haul } = defOf(c);
  const x = sideOf(s.at);
  const [due, ours]: Cond[] = [{ flag: 'haul.to', is: s.id }, { has: 'sledge' }];
  const load: Cond[] = [{ due: `haul.${s.id}.next` }, { due: 'haul.sulk' }, { not: { flag: 'haul.from', is: s.id } }];
  const px = x < 160 ? x + 66 : x - 72;
  const when = [...(def.scene.when ?? []), { if: load, props: [{ t: 'parkedsledge', x: px, y: 128, ramp: goods[s.good].cloth }] }];
  const things: ThingDef[] = [
    ...(def.things ?? []),
    {
      id: 'shelter', nouns: ['hut', 'bell', 'chest', 'sledge', 'roof'], x, y: 126, reach: 400, look: String(haul.look), lookWhen: [{ if: [due], look: String(haul.lookDue) }, { if: load, look: String(haul.lookLoad) }],
      try: ['ring the bell'], tryWhen: [{ if: [due, ours], try: ['ring the bell'] }, { if: load, try: ['ring the bell', 'see to the sledge'] }],
    },
  ];
  // The carriers' own places are let alone.
  const spawns = (def.spawns ?? []).filter((q) => c.enemies[q.kind]?.ai === 'prey');
  return { ...def, name: s.name, things, spawns, haven: true, scene: { ...def.scene, props: [...clear(def, x - 60, x + 66, 104, 146).filter((p) => p.t !== 'pine' || Math.abs(p.x - px) > 26 || p.y > 150 || p.y < 108), { t: 'carriers', x, y: 121, seed: mix(...s.at, 7023) % 900 }], when } };
}

function passRoom(c: Content, X: number, Y: number, def: RoomDef): RoomDef {
  const out = SIDES.find((s) => def.holds?.[s]);
  const had = (def.spawns ?? []).filter((s) => s.id.includes(':hold'));
  if (!out || had.length < 2) return def;
  const w = defOf(c).fell;
  const id = wildId(X, Y);
  const [lost, won]: Cond[] = [{ flag: `fell.${id}`, is: 1 }, { flag: `fell.${id}`, is: 2 }];
  const [x, y] = out === 'e' ? [262, 122] : out === 'w' ? [58, 122] : [out === 'n' ? 104 : 128, 124];
  const band = ['bandit', 'archer', 'chief'].slice(0, Math.max(2, had.length));
  return {
    ...def,
    spawns: [...def.spawns!, ...band.map((kind, k): SpawnDef => ({ id: `${id}:fell${k}`, kind, x: had[k % had.length].x + 14 * Math.floor(k / had.length), y: had[k % had.length].y, level: levelAt(c, [X, Y]) + 1, post: 44, if: [lost] }))],
    things: [
      ...(def.things ?? []).map((t) => (t.id === 'gap' ? { ...t, lookWhen: [{ if: [lost], look: String(w.look).replace('%w', WAY[out]) }, ...(t.lookWhen ?? [])], tryWhen: [{ if: [lost], try: [] }, ...(t.tryWhen ?? [])] } : t)),
      { id: 'tollbox', nouns: ['chest'], x, y: y + 6, reach: 400, look: String(w.box), if: [won], tryWhen: [{ if: [{ due: `fell.${id}.next` }], try: ['empty the toll box'] }] },
    ],
    rules: [{ cleared: true, if: [lost], do: [{ run: 'passBack' }] }, ...(def.rules ?? [])],
    scene: { ...def.scene, when: [...(def.scene.when ?? []), { if: [lost], props: [{ t: 'campfire', x, y }] }, { if: [won], props: [{ t: 'postflag', x: x + (x < 160 ? 14 : -14), y, seed: 7 }, { t: 'tollbox', x, y }] }] },
  };
}

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  if (!c.frontier?.jobs) return def;
  if (canFall(c, X, Y)) return passRoom(c, X, Y, def);
  const hunt = huntAt(c, X, Y);
  if (hunt) return huntRoom(c, X, Y, def, hunt);
  const s = shelterAt(c, X, Y);
  return s ? shelterRoom(c, def, s) : def;
};

// ---------------------------------------------------------------------------------------------
// The beasts

const here = (sim: Sim): Cell | null => parseWild(sim.state.room);
const huntHere = (sim: Sim): { hunt: Hunt; k: number } | null => { const at = here(sim); return at && huntAt(sim.content, ...at); };
const stageOf = (sim: Sim, h: Hunt): number => Number(sim.state.flags[`hunt.${h.id}`] ?? 0);
const beastIn = (sim: Sim, h: Hunt): ActorState | undefined => sim.rs.actors.find((a) => a.ref === h.kind && a.act !== 'dead');
/** Every one of them that has been come upon and is not dead. */
const afoot = (sim: Sim): Hunt[] => Object.keys(sim.state.flags).flatMap((k) => {
  const id = /^hunt\.(wild_-?\d+_-?\d+)$/.exec(k)?.[1];
  const h = id && Number(sim.state.flags[k]) < 3 && huntAt(sim.content, ...parseWild(id)!);
  return h ? [h.hunt] : [];
});
/** How long it takes one of them to get over it. */
const HEALS = 4800;
/** How much of itself it has left when it breaks off. */
const HURT = 0.45;

function onTrail(sim: Sim): void {
  const f = sim.state.flags;
  const w = defOf(sim.content).hunt;
  // One left to itself for long enough goes home again.
  for (const h of afoot(sim)) if (stageOf(sim, h) === 2 && sim.state.tick - Number(f[`hunt.${h.id}.at`]) > HEALS && sim.state.room !== wildId(...h.cells[h.den + 1])) (f[`hunt.${h.id}`] = 1), (f[`goal.hunt.${h.id}`] = h.id), sim.note(w.healed);
  const at = huntHere(sim);
  if (!at || stageOf(sim, at.hunt) === 3) return;
  const { hunt, k } = at;
  const key = `hunt.${hunt.id}`;
  if (k > hunt.den) {
    const a = stageOf(sim, hunt) === 2 && beastIn(sim, hunt);
    if (a) (a.hp = Math.min(a.hp, Math.ceil((a.ai.max ?? a.hp) * HURT))), (a.ai.phase = 1);
    return;
  }
  const first = !f[key];
  if (first) f[key] = 1;
  if (stageOf(sim, hunt) === 1 && k >= Number(f[`${key}.far`] ?? 0)) (f[`${key}.far`] = k), (f[`goal.${key}`] = sim.state.room);
  if (k === hunt.den) return;
  const words = { p: defOf(sim.content).beasts[hunt.kind].prints, w: WAY[hunt.ways[k]] };
  const rock = k === hunt.lost && !f[`${key}.cast`];
  if (first && !rock) sim.note(fill(k ? w.prints : w.found, words));
  else if (f.tracking === hunt.id) sim.note(rock ? w.lost : fill(w.prints, words) + (k === hunt.den - 1 ? ` ${w.near}` : ''));
}

/** Is there anything here that would not stand by? (The dead on their road, who have not turned, are no matter.) */
const minds = (sim: Sim): boolean => sim.rs.actors.some((a) => threat(sim, a) && (!sim.content.enemies[a.ref]?.drift || a.ai.seen > 0));

/** Going round the edge of the rock, for where it came down off it. Somebody who knows how to look sees it at once. */
function castAbout(sim: Sim): void {
  const at = huntHere(sim);
  if (!at) return;
  const w = defOf(sim.content).hunt;
  if (minds(sim)) return sim.say(w.busy);
  const knows = (sim.p.skills.tracking?.lv ?? 0) >= 3;
  if (!knows) sim.passTime(300);
  sim.state.flags[`hunt.${at.hunt.id}.cast`] = true;
  sim.state.flags.tracking = at.hunt.id;
  gainSkill(sim, 'tracking', 12);
  sim.say(fill(knows ? w.knew : w.cast, { w: WAY[at.hunt.ways[at.k]] }));
}

/** Brought low, it goes off to the next place along, to have something at its back. */
function runs(sim: Sim): void {
  const at = huntHere(sim);
  const a = at && beastIn(sim, at.hunt);
  if (!at || !a || a.hp <= 0 || at.k !== at.hunt.den) return;
  const f = sim.state.flags;
  const side = at.hunt.ways[at.k];
  depart(sim, [a], () => ({ x: side === 'e' ? PW + 40 : side === 'w' ? -40 : a.x, y: side === 'n' ? sim.scene().walkTop - 8 : side === 's' ? footOf() + 40 : a.y }));
  const key = `hunt.${at.hunt.id}`;
  f[key] = 2;
  f[`${key}.at`] = sim.state.tick;
  f[`goal.${key}`] = wildId(...at.hunt.cells[at.k + 1]);
  f.tracking = at.hunt.id;
  sim.sound('growl');
  sim.note(fill(huntWords(sim.content, at.hunt.kind).runs, { w: WAY[side] }));
}

/** Hurt, and with nowhere further to go: and let alone, all the same. It is left to get over it, and to go home. */
function letBe(sim: Sim): boolean {
  const at = huntHere(sim);
  const a = at && beastIn(sim, at.hunt);
  if (!at || !a || stageOf(sim, at.hunt) !== 2 || at.k <= at.hunt.den) return false;
  const f = sim.state.flags;
  Object.assign(a.ai, { post: 30, px: a.x, py: a.y, seen: 0, atk: 0, averted: 900, warned: 1 });
  if (f.tracking === at.hunt.id) f.tracking = false;
  sim.award(`spared.${at.hunt.id}`, 5);
  sim.say(defOf(sim.content).hunt.spared);
  return true;
}

/** It is dead: whoever did it has its head. */
function felled(sim: Sim): void {
  const at = huntHere(sim);
  const kind = at?.hunt.kind ?? sim.rs.actors.find((a) => a.act === 'dead' && defOf(sim.content).beasts[a.ref])?.ref;
  if (!kind) return;
  const f = sim.state.flags;
  if (at) (f[`hunt.${at.hunt.id}`] = 3), (f[`goal.hunt.${at.hunt.id}`] = false), sim.award(`hunt.${at.hunt.id}`, 8);
  if (f.tracking === at?.hunt.id) f.tracking = false;
  f[`felled.${kind}`] = true;
  gainSkill(sim, 'tracking', 24);
  sim.give(defOf(sim.content).beasts[kind].head);
  sim.sound('quest');
  sim.note(huntWords(sim.content, kind).felled);
}

// ---------------------------------------------------------------------------------------------
// The sledges

interface Load { from: Shelter; to: Shelter; pay: number; good: JobsDef['goods'][string] }
/** The load that is out, if there is one. */
function loadOut(sim: Sim): Load | null {
  const [f, c] = [sim.state.flags, sim.content];
  const [from, to] = [shelterOf(c, f['haul.from']), shelterOf(c, f['haul.to'])];
  return from && to ? { from, to, pay: Number(f['haul.pay']), good: defOf(c).goods[from.good] } : null;
}
const hauling = (sim: Sim): boolean => (sim.p.inv.sledge ?? 0) > 0;
/** What it would fetch as it is now: glass is worth less broken, and fish less than fresh. */
function worth(sim: Sim, l: Load): number {
  const f = sim.state.flags;
  const late = !!l.good.spoils && sim.state.tick - Number(f['haul.at'] ?? 0) > l.good.spoils;
  return Math.max(1, Math.round(l.pay * (1 - 0.2 * Math.min(3, Number(f['haul.harm'] ?? 0))) * (late ? 0.5 : 1)));
}
/** It is nobody's any more: brought in, or given up on. */
function over(sim: Sim): void {
  const f = sim.state.flags;
  const l = loadOut(sim);
  if (l) (f[`haul.${l.from.id}.next`] = sim.state.tick + defOf(sim.content).haul.back), (f[`haul.${l.from.id}.n`] = Number(f[`haul.${l.from.id}.n`] ?? 0) + 1);
  const left = sim.state.rooms[String(f['haul.left'])];
  if (left?.ground) left.ground = left.ground.filter((g) => g.item !== 'sledge');
  sim.lose('sledge');
  for (const k of ['from', 'to', 'pay', 'at', 'left', 'harm', 'trouble']) delete f[`haul.${k}`];
  f['goal.haul'] = false;
}

/** What is on the sledge here, who it is for, and what can be done about it. */
function seeTo(sim: Sim, s: Shelter): void {
  const c = sim.content;
  const { goods, haul } = defOf(c);
  const f = sim.state.flags;
  if (Number(f['haul.sulk'] ?? 0) > sim.state.tick) return sim.say(String(haul.sulking));
  const to = boundFor(c, s, Number(f[`haul.${s.id}.n`] ?? 0));
  if (!to || Number(f[`haul.${s.id}.next`] ?? 0) > sim.state.tick || f['haul.from'] === s.id) return sim.say(String(haul.none));
  const out = loadOut(sim);
  const good = goods[s.good];
  const title = fill(String(haul.menu), { g: good.name, s: to.name, w: wayTo(s.at, to.at), n: paidFor(c, s, to), c: good.catch });
  sim.emit({
    t: 'choose', title: out ? `${title} ${String(haul.out).replace('%s', out.to.name)}` : title,
    rows: [out ? { label: String(haul.give), line: 'give up the other load' } : { label: String(haul.take), line: 'haul the sledge' }, { label: String(haul.open), line: 'open the load' }, { label: String(haul.leave) }],
  });
}

function take(sim: Sim, s: Shelter): void {
  const c = sim.content;
  const f = sim.state.flags;
  const w = defOf(c).haul;
  const to = boundFor(c, s, Number(f[`haul.${s.id}.n`] ?? 0));
  if (loadOut(sim) || !to || Number(f[`haul.${s.id}.next`] ?? 0) > sim.state.tick || Number(f['haul.sulk'] ?? 0) > sim.state.tick) return seeTo(sim, s);
  Object.assign(f, { 'haul.from': s.id, 'haul.to': to.id, 'haul.pay': paidFor(c, s, to), 'haul.at': sim.state.tick, 'goal.haul': to.id });
  sim.give('sledge');
  sim.sound('take');
  sim.say(String(w.taken));
}

function openIt(sim: Sim, s: Shelter): void {
  const { goods, haul } = defOf(sim.content);
  const f = sim.state.flags;
  const good = goods[s.good];
  if (Number(f[`haul.${s.id}.next`] ?? 0) > sim.state.tick || Number(f['haul.sulk'] ?? 0) > sim.state.tick || f['haul.from'] === s.id) return seeTo(sim, s);
  for (const [item, n] of Object.entries(good.gives)) item === 'gold' ? (sim.p.gold += n) : sim.give(item, n);
  f[`haul.${s.id}.next`] = sim.state.tick + haul.back;
  f['haul.sulk'] = sim.state.tick + haul.sulk;
  sim.sound('take');
  sim.say(`${good.opened} ${haul.opened}`);
}

/** Who comes to the bell (traders.ts): told what was paid for a load that has just been brought in, if one has. */
export const bell: { rung?: (sim: Sim, s: Shelter, paid: { n: number; less: boolean } | null) => void } = {};

function ring(sim: Sim, s: Shelter): void {
  const w = defOf(sim.content).haul;
  const f = sim.state.flags;
  const l = loadOut(sim);
  sim.sound('bell', { k: 3 });
  const due = l?.to.id === s.id;
  if (!due || (!hauling(sim) && f['haul.left'] !== s.id)) return due ? sim.say(String(w.wants)) : bell.rung!(sim, s, null);
  const n = worth(sim, l);
  over(sim);
  sim.p.gold += n;
  f.hauled = Number(f.hauled ?? 0) + 1;
  sim.award(`haul.${l.from.id}`, 3);
  bell.rung!(sim, s, { n, less: n < l.pay });
}

/** On the road with it: whoever was waiting for somebody to come by with one. Once to a load at most. */
function onRoad(sim: Sim): void {
  const l = loadOut(sim);
  const at = here(sim);
  if (!l || !at || !hauling(sim)) return;
  const f = sim.state.flags;
  const w = defOf(sim.content).haul;
  if (l.good.spoils && !f['haul.harm'] && sim.state.tick - Number(f['haul.at']) > l.good.spoils && !f['haul.stale']) (f['haul.stale'] = f['haul.at']), sim.note(String(w.stale));
  if (f['haul.trouble'] || f.gentle || bandOf(sim.content, ...at) < 1 || sim.room.haven || apart(at, l.from.at) < 2 || greatHands.calm?.(sim) || sim.rs.actors.some((a) => hostile(sim, a)) || sim.rand() > l.good.robbers / 3) return;
  f['haul.trouble'] = true;
  const x = sim.p.x < 160 ? 262 : 58;
  (l.good.wolves ? ['wolf', 'wolf', 'wolf'] : ['bandit', 'archer']).forEach((kind, k) => sim.spawn(ofLand(sim.content, ...at, kind), x + (k - 1) * 14, 128 + 12 * k, levelAt(sim.content, at)));
  sim.note(String(l.good.wolves ? w.wolves : w.trouble));
}

greatHands.drag = (sim) => {
  if (!hauling(sim)) return 0;
  const at = here(sim);
  // Over ice it goes as fast as whoever has the rope.
  return loadOut(sim)?.good.heavy ? 2 : at && kindAt(sim.content, ...at) === 'mere' ? 0 : 1;
};
greatHands.struck = (sim) => {
  const l = hauling(sim) ? loadOut(sim) : null;
  const n = Number(sim.state.flags['haul.harm'] ?? 0);
  if (l?.from.good !== 'glass' || n >= 3) return;
  sim.state.flags['haul.harm'] = n + 1;
  sim.note(String(defOf(sim.content).haul.broke));
};
greatHands.tied = (sim) => (hauling(sim) ? String(defOf(sim.content).haul.ride) : null);

// ---------------------------------------------------------------------------------------------
// The passes

/** Now and then one of the passes the player has opened is taken back, somewhere near enough for the smoke to be seen. Once only, for each. */
function passes(sim: Sim, at: Cell): void {
  const c = sim.content;
  const f = sim.state.flags;
  const w = defOf(c).fell;
  if (f.gentle || Number(f['fell.next'] ?? 0) > sim.state.tick) return;
  const mine = Object.keys(f).flatMap((k): { id: string; at: Cell }[] => {
    const id = /^pass\.(wild_-?\d+_-?\d+)$/.exec(k)?.[1];
    const to = id && f[k] && parseWild(id);
    return to && canFall(c, ...to) ? [{ id, at: to }] : [];
  });
  if (!mine.length || mine.some((p) => f[`fell.${p.id}`] === 1)) return;
  // The first time, only that there is one: it is some days before anybody thinks of it.
  if (f['fell.next'] === undefined) return void (f['fell.next'] = sim.state.tick + w.every);
  const far = (p: { at: Cell }): number => Math.max(Math.abs(p.at[0] - at[0]), Math.abs(p.at[1] - at[1]));
  const it = mine.filter((p) => !f[`fell.${p.id}`] && far(p) >= 2 && far(p) <= w.near && passHas(sim, p.id)).sort((a, b) => far(a) - far(b))[0];
  if (!it) return;
  f[`fell.${it.id}`] = 1;
  f['goal.fell'] = it.id;
  f['fell.next'] = sim.state.tick + w.every;
  sim.note(String(w.smoke).replace('%w', wayTo(at, it.at)));
}
const passHas = (sim: Sim, id: string): boolean => !!roomOf(sim.content, id)?.spawns?.some((s) => s.id.includes(':fell'));

function passBack(sim: Sim): void {
  const f = sim.state.flags;
  const id = sim.state.room;
  const at = here(sim);
  if (!at || f[`fell.${id}`] !== 1) return;
  const w = defOf(sim.content).fell;
  const n = w.chest * bandOf(sim.content, ...at);
  f[`fell.${id}`] = 2;
  f[`fell.${id}.at`] = sim.state.tick;
  f[`fell.${id}.next`] = sim.state.tick + 9600;
  f['fell.next'] = sim.state.tick + w.every;
  f['goal.fell'] = false;
  f.tookback = Number(f.tookback ?? 0) + 1;
  sim.p.gold += n;
  sim.award(`fell.${id}`, 6);
  sim.sound('quest');
  sim.say(String(w.won).replace('%n', String(n)));
}

function empty(sim: Sim): void {
  const f = sim.state.flags;
  const w = defOf(sim.content).fell;
  const key = `fell.${sim.state.room}`;
  const n = Math.min(w.holds, Math.floor(((sim.state.tick - Number(f[`${key}.at`] ?? 0)) * w.toll) / 9600));
  if (n < 1) return sim.say(String(w.none));
  f[`${key}.at`] = sim.state.tick;
  f[`${key}.next`] = sim.state.tick + 9600;
  sim.p.gold += n;
  sim.sound('take');
  sim.say(String(w.empty).replace('%n', String(n)));
}

// ---------------------------------------------------------------------------------------------
// What the rest of the game asks

/** The head of a great beast that is being carried, the greatest of them. */
function headOn(sim: Sim): { item: string; dragon: boolean } | null {
  const mine = Object.values(defOf(sim.content).beasts).filter((b) => (sim.p.inv[b.head] ?? 0) > 0);
  const best = mine.find((b) => b.post) ?? mine[0];
  return best ? { item: best.head, dragon: !!best.post } : null;
}
const oneOf = (sim: Sim, list: string[]): string => list[Math.floor(sim.rand() * list.length)];
/** Those with eyes for such a thing: whoever keeps a camp, or lives here and is up. */
const keepers = (sim: Sim): ActorState[] => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.ai.post > 0 && !a.id.includes(':hold') && hostile(sim, a) && isMan(sim.content.enemies[a.ref]));
/** Such a head does not go by unseen; and nobody in a camp is in a hurry to quarrel with whoever took it off a dragon. */
function headSeen(sim: Sim): void {
  const head = headOn(sim);
  if (!head) return;
  const w = defOf(sim.content).heads;
  const f = sim.state.flags;
  const told = `head.${head.item}.${sim.state.room}`;
  const camp = keepers(sim);
  if (head.dragon) for (const a of camp) a.ai.post = Math.min(a.ai.post, 26);
  if (f[told] || !(camp.length || sim.rs.actors.some((a) => a.kind === 'npc' && a.act !== 'dead'))) return;
  f[told] = true;
  sim.note(oneOf(sim, w[`${camp.length ? 'camp' : 'folk'}${head.dragon ? 'Dragon' : ''}`]));
}
/** Held up for somebody to look at. */
function showHead(sim: Sim): boolean {
  const head = headOn(sim);
  const camp = keepers(sim);
  const by = sim.rs.actors.filter((a) => a.kind === 'npc').sort((a, b) => Math.hypot(a.x - sim.p.x, a.y - sim.p.y) - Math.hypot(b.x - sim.p.x, b.y - sim.p.y))[0];
  if (!head || !(camp.length || by)) return false;
  const w = defOf(sim.content).heads;
  if (!camp.length) return sim.say(oneOf(sim, w.shown).replace('%n', sim.content.chars[by.ref].name)), true;
  // Once is enough: some of them have somewhere else to be.
  const [f, done] = [sim.state.flags, `head.shown.${sim.state.room}`];
  if (f[done] || !head.dragon) return sim.say(oneOf(sim, w.shownCamp)), true;
  f[done] = true;
  sim.say(oneOf(sim, w.shownDragon));
  for (const a of camp) shake(sim, a, 3);
  return true;
}

const enterWas = greatHands.enter;
greatHands.enter = (sim) => {
  enterWas?.(sim);
  if (sim.content.frontier?.jobs) headSeen(sim);
  const at = here(sim);
  if (!at || !sim.content.frontier?.jobs) return;
  onTrail(sim);
  onRoad(sim);
  passes(sim, at);
  const f = sim.state.flags;
  const w = defOf(sim.content).haul;
  const s = shelterAt(sim.content, ...at);
  if (s && !f['haul.tip']) (f['haul.tip'] = true), sim.note(String(w.found));
  // The pole of one is seen from the next place to it.
  if (s) f[`pole.${s.id}`] = true;
  for (const side of SIDES) {
    const by = shelterAt(sim.content, at[0] + STEP[side][0], at[1] + STEP[side][1]);
    if (by && !f[`pole.${by.id}`]) (f[`pole.${by.id}`] = true), sim.note(String(w.pole).replace('%w', WAY[side]));
  }
};

/** What is under way of them, for the list of what there is to do. */
greatHands.chores = (sim): Chore[] => {
  const c = sim.content;
  if (!c.frontier?.jobs) return [];
  const { beasts, hunt: w, haul, fell } = defOf(c);
  const f = sim.state.flags;
  const at = cellOf(c, sim.state.room);
  const out: Chore[] = afoot(sim).map((h) => {
    const far = Number(f[`hunt.${h.id}.far`] ?? 0);
    const hurt = stageOf(sim, h) === 2;
    const to = h.cells[hurt ? h.den + 1 : far];
    const text = hurt ? (wildId(...to) === sim.state.room ? w.taskHere : w.taskHurt) : far === h.den ? w.taskDen : far === h.lost && !f[`hunt.${h.id}.cast`] ? w.taskLost : w.task;
    return { id: `hunt.${h.id}`, name: beasts[h.kind].name, text: fill(text, { w: WAY[h.ways[hurt ? h.den : far]] }), at: wildId(...to) };
  });
  const l = loadOut(sim);
  if (l) {
    const left = !hauling(sim) && typeof f['haul.left'] === 'string' ? String(f['haul.left']) : null;
    out.push({ id: `haul.${l.from.id}`, name: String(haul.name), at: left ?? l.to.id, text: fill(String(left ? haul.taskLeft : haul.task), { g: l.good.name, s: l.to.name, w: at ? wayTo(at, l.to.at) : '', c: l.good.catch }) });
  }
  if (typeof f['goal.fell'] === 'string') out.push({ id: `fell.${f['goal.fell']}`, name: String(fell.name), text: String(fell.task), at: String(f['goal.fell']) });
  return out;
};

const lineWas = greatHands.line;
greatHands.line = (sim, line, on) => jobLine(sim, line, on) || !!lineWas?.(sim, line, on);

/** A line said about one of them. True if it was answered. */
function jobLine(sim: Sim, typed: string, on: boolean): boolean {
  if (/^(?:show|hold up|lift(?: up)?|brandish|display|wave|raise)\b.*\b(?:head|trophy)\b/i.test(typed.trim()) && sim.content.frontier?.jobs && showHead(sim)) return true;
  const c = sim.content;
  const at = here(sim);
  if (!at || !c.frontier?.jobs) return false;
  const l = typed.toLowerCase().replace(/[.!?]+\s*$/, '').replace(/\s+/g, ' ').trim();
  if (/^(?:let|leave) (?:it|him|her|the [a-z ]+?) (?:go|be|alone|live|lie|in peace)$|^spare (?:it|him|her|the [a-z ]+)$/.test(l) && letBe(sim)) return true;
  const f = sim.state.flags;
  const w = defOf(c).haul;
  const done = (_: void): true => true;
  const LOAD = '(?:the |my |a |this )?(?:loaded |laden )?(?:sledge|sled|load|rope|goods)';
  if (hauling(sim) && new RegExp(`^(?:drop|let go(?: of)?|leave|put down|release|let) ${LOAD}(?: go| down| here)?$`).test(l)) {
    sim.lose('sledge');
    sim.putDown('sledge', 1, sim.p.x + (sim.p.dir === 'left' ? 16 : -16), sim.p.y + 1);
    f['haul.left'] = sim.state.room;
    return done(sim.note(String(w.drop)));
  }
  const pile = sim.pile('sledge');
  if (pile && new RegExp(`^(?:take|pick up|get|grab|haul|pull|drag|take up|take hold of) ${LOAD}(?: up| again)?$`).test(l)) {
    if (!sim.within(pile.x, pile.y, 34)) return on ? (sim.approach({ x: pile.x, y: pile.y + 2, d: 24 }, typed), true) : done(sim.say('You are not close enough.'));
    sim.pickUp('sledge', 1);
    delete f['haul.left'];
    return done(sim.note(String(w.up)));
  }
  if (canFall(c, ...at) && f[`fell.${sim.state.room}`] === 2 && /^(?:empty|open|search|check|take|look in|get) .*\b(?:box|toll|chest|silver|money)\b/.test(l)) return done(empty(sim));
  const s = shelterAt(c, ...at);
  if (!s) return false;
  const [x, busy] = [sideOf(s.at), minds(sim)];
  const act = (fn: () => void): true => {
    if (busy) return done(sim.say(defOf(c).hunt.busy));
    if (sim.within(x, 126, 62)) return done(fn());
    return on ? (sim.approach({ x, y: 128, d: 44 }, typed), true) : done(sim.say('You are not close enough.'));
  };
  if (/^(?:ring|sound|pull|strike|hit)\b.*\bbell\b/.test(l)) return act(() => ring(sim, s));
  if (/^give up (?:on )?(?:the |my )?(?:other )?(?:load|sledge|one)/.test(l) && loadOut(sim)) return over(sim), done(sim.say(String(w.given)));
  if (new RegExp(`^(?:haul|pull|drag|tow|take|deliver) ${LOAD}(?: on| away)?$`).test(l)) return act(() => take(sim, s));
  if (new RegExp(`^(?:open|rob|steal|loot|unload|unwrap|raid|take from|break open) ${LOAD}`).test(l)) return act(() => openIt(sim, s));
  if (new RegExp(`^(?:see to|look at|look in|look|examine|inspect|check|search|use|read) ${LOAD}$`).test(l)) return act(() => seeTo(sim, s));
  return false;
}

/** What content's rules ask of all this by name. */
greatHands.runs = { ...greatHands.runs, beastCast: castAbout, beastRuns: runs, beastFelled: felled, passBack };
