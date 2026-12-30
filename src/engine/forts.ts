// The inside of a fort in the far country: a guardroom behind the gate, the hall beyond it, a strongroom
// at the end of that, and the top of the tower. It can be taken a room at a time, or got into by night,
// or over the fallen wall, or paid for; and whoever has taken it can sleep in it, keep things in it, and
// have hands to hold it. (What stands where is greats.ts; the yard is an outpost, outposts.ts; the
// pictures are fortart.ts, and the words src/game/data/forts.ts.)
//
//   fort.<yard>          it is nobody's now but the player's    fort.<yard>.key     the strongroom key is had
//   fort.<yard>.woken    its box was broken, and they came      fort.<yard>.paid    they were paid to go
//   fort.<yard>.hands    how many hold it for the player        fort.<yard>.got     when they last put something by
//   great.<yard>         what was in the box has been had       forts.taken, .burgled, .full   for the feats

import './outposts';
import { threat } from './combat';
import { ofLand } from './farkind';
import { bandOf, parseWild, roomOf, wildId } from './frontier';
import { greatAt, greatHands, greatSpot, GREAT, shapeOf, type Great } from './greats';
import { have } from './greatuse';
import { mix } from './noise';
import { depart } from './leave';
import { called, claimPost, lookAt, siteAt } from './outposts';
import { all, run } from './rules';
import { DAY_LENGTH, type Sim } from './sim';
import type { ActorState, Cond, Content, DoorDef, FortsDef, LayerDef, PropDef, RoomDef, SpawnDef, ThingDef } from './types';
import { throughWall } from './underart';
import { skylineLost } from './weather';

type Part = 'guard' | 'hall' | 'store' | 'top';
const PARTS: Part[] = ['guard', 'hall', 'store', 'top'];
const FL = 96;
const DEEP = 46;
/** Where the two back corners of each room are. */
const CORNERS = { guard: [74, 246], hall: [66, 254], store: [104, 216] } as const;
/** Four in the yard's own reckoning: how near somebody asleep has to be come to. */
const ASLEEP = 26;
/** ...and of whoever has the gate, who has sat down at it: there is a way in between two of them. */
const NODDING = 8;
/** ...and of whoever is keeping watch at the top, looking out: near enough to breathe on. */
const BACK = 18;

const defOf = (c: Content): FortsDef => c.frontier!.forts!;
export const keepId = (X: number, Y: number, part: Part): string => `keep_${X}_${Y}_${part}`;
export function parseKeep(id: string): { X: number; Y: number; part: Part; yard: string } | null {
  const m = /^keep_(-?\d+)_(-?\d+)_(\w+)$/.exec(id);
  return m && PARTS.includes(m[3] as Part) ? { X: Number(m[1]), Y: Number(m[2]), part: m[3] as Part, yard: wildId(Number(m[1]), Number(m[2])) } : null;
}
const fortAt = (c: Content, X: number, Y: number): Great | null => {
  const g = c.frontier?.forts ? greatAt(c, X, Y) : null;
  return g?.def.held && siteAt(c, X, Y) ? g : null;
};
const byBand = <T>(list: T[], c: Content, X: number, Y: number): T => list[Math.max(0, Math.min(list.length, bandOf(c, X, Y)) - 1)];
/** Which way round it is inside. */
const turned = (c: Content, X: number, Y: number): boolean => mix(X, Y, c.frontier!.seed, 7103) % 2 === 1;
/** All the words of one of them: how it is built and who has it make a difference to some. */
const spoken = new WeakMap<FortsDef, Map<string, Record<string, string>>>();
function wordsAt(c: Content, X: number, Y: number): Record<string, string> {
  const d = defOf(c);
  const g = greatAt(c, X, Y)!;
  const of = spoken.get(d) ?? new Map<string, Record<string, string>>();
  spoken.set(d, of);
  const k = `${shapeOf(g)} ${g.def.keepers}`;
  if (!of.has(k)) of.set(k, { ...d.words, ...d.shapes[shapeOf(g)]?.words, ...(g.def.keepers ? d.keepers[g.def.keepers].words : {}) });
  return of.get(k)!;
}
/** Who has it, if nobody living does. */
const keepersOf = (c: Content, X: number, Y: number) => greatAt(c, X, Y)?.def.keepers;
/** What they would take to go. */
const priceOf = (c: Content, X: number, Y: number): number => defOf(c).pay * (1 + Math.min(4, bandOf(c, X, Y)));

/** Its own flags, as conditions. */
const states = (yard: string, beasts = false) => {
  const flag = (k = ''): Cond => ({ flag: `fort.${yard}${k}` });
  const held: Cond = { not: flag() };
  return { flag, held, ours: { flag: `post.${yard}` } as Cond, had: { flag: `great.${yard}` } as Cond, open: { any: [flag(), flag('.key'), ...(beasts ? [] : [flag('.woken')])] } as Cond };
};

const mirrored = (p: PropDef, flip: boolean): PropDef => (flip ? { ...p, x: 320 - p.x, ...(/^end/.test(p.t) ? { lit: -p.lit! } : {}) } : p);

// ---------------------------------------------------------------------------------------------
// The rooms

/** The ways between them: which end wall each is through, and where somebody coming by it stands. */
function ways(c: Content, X: number, Y: number): Record<string, DoorDef> {
  const flip = turned(c, X, Y);
  const s = states(wildId(X, Y), keepersOf(c, X, Y) === 'beasts');
  const w = wordsAt(c, X, Y);
  const fx = (x: number): number => (flip ? 320 - x : x);
  const by = (x: number, side: number, to: Part, at: number, y = 128): DoorDef => ({ ...throughWall(fx(x), flip ? -side : side), to: keepId(X, Y, to), x: fx(at), y, dir: side < 0 !== flip ? 'left' : 'right' });
  const [gx] = greatSpot(greatAt(c, X, Y)!);
  const iron = { if: [s.open], locked: w.locked };
  return {
    gate: { x0: 152, y0: FL + 9, x1: 168, y1: FL + 11, to: wildId(X, Y), x: gx + 2, y: 130, dir: 'down', out: true },
    // (Nobody runs on into the place with the guard of it at their heels. Back out is another matter.)
    up: { ...by(CORNERS.guard[0], -1, 'top', 118, 144), if: [{ calm: true }], locked: w.guardBusy },
    toHall: { ...by(CORNERS.guard[1], 1, 'hall', CORNERS.hall[0] + 10), if: [{ calm: true }], locked: w.guardBusy },
    toGuard: { ...by(CORNERS.hall[0], -1, 'guard', CORNERS.guard[1] - 10), out: true },
    toStore: { ...by(CORNERS.hall[1], 1, 'store', CORNERS.store[0] + 10), ...iron },
    fromStore: { ...by(CORNERS.store[0], -1, 'hall', CORNERS.hall[1] - 10), if: [s.open], locked: w.storeShut },
    gap: { x0: fx(180) - 13, y0: 107, x1: fx(180) + 13, y1: 109, to: wildId(X, Y), x: gx + 58, y: 132, dir: 'down', out: true },
    down: { x0: fx(92) - 12, y0: 138, x1: fx(92) + 12, y1: 145, to: keepId(X, Y, 'guard'), x: fx(CORNERS.guard[0] + 12), y: 128, dir: flip ? 'left' : 'right', out: true },
  };
}

/** Who is in a room of it, in the order they stand there. */
function crew(c: Content, X: number, Y: number, part: 'guard' | 'hall' | 'top', at: [number, number][], more: Partial<SpawnDef>): SpawnDef[] {
  const yard = wildId(X, Y);
  const level = roomOf(c, yard)?.spawns?.find((s) => s.level !== undefined && c.enemies[s.kind]?.ai !== 'prey')?.level ?? 1;
  const flip = turned(c, X, Y);
  const by = keepersOf(c, X, Y);
  const id = keepId(X, Y, part);
  // Beasts are out after dark, and can be led off with meat for a day, a room of them at a time.
  const away: Cond[] = by === 'beasts' ? [{ night: false }, { due: `left.${id}` }] : [];
  return byBand((by ? defOf(c).keepers[by] : defOf(c)).crew[part], c, X, Y).map((kind, k) => ({ id: `${id}:${k}`, kind: ofLand(c, X, Y, kind), x: flip ? 320 - at[k][0] : at[k][0], y: at[k][1], level, post: 58, ...more, if: [...(more.if ?? []), ...away] }));
}

greatHands.keep = (c, id) => {
  const at = parseKeep(id);
  const g = at && fortAt(c, at.X, at.Y);
  if (!at || !g) return undefined;
  const { X, Y, part, yard } = at;
  const f = c.frontier!;
  const d = defOf(c);
  const w = wordsAt(c, X, Y);
  const by = g.def.keepers;
  const [dead, beasts] = [by === 'dead', by === 'beasts'];
  const s = states(yard, beasts);
  const look = lookAt(c, X, Y);
  // Where nobody living has been for a long time there is no fire, until the player has it.
  const lit: Cond[] = by ? [s.ours] : [];
  const logs = !!d.shapes[shapeOf(g)]?.logs;
  const wall = logs ? 'log' : 'stone';
  // What is said of it while they have it, and what is said once it is the player's.
  const mine = (k: string): Partial<ThingDef> => (by ? { lookWhen: [{ if: [s.ours], look: d.words[k] }] } : {});
  const asleep: Cond[] = [{ night: true }, s.held, { calm: true }, ...(beasts ? [] : [{ quiet: false }])];
  const seed = mix(X, Y, f.seed, 7109) % 900;
  const flip = turned(c, X, Y);
  const fx = (x: number): number => (flip ? 320 - x : x);
  const m = (p: PropDef): PropDef => mirrored(p, flip);
  const door = ways(c, X, Y);
  const hands = (n: number): Cond => ({ flag: `fort.${yard}.hands`, min: n });
  const sign = (list: string[]): string => list[mix(X, Y, f.seed, 7121) % list.length];
  const ends = (room: 'guard' | 'hall' | 'store'): PropDef[] => CORNERS[room].map((x, k) => ({ t: 'endwall', x, y: FL, w: DEEP, z: 1, lit: k ? 1 : -1, ...(logs ? {} : { ramp: 'stone' as const }) }));
  const way = (x: number, side: number, v?: string): PropDef => ({ t: 'endarch', x, y: FL, w: DEEP, z: 3, lit: side, ...(v ? { v } : {}) });
  const thing = (it: string, nouns: string[], x: number, y: number, lookOf: string, more: Partial<ThingDef> = {}): ThingDef => ({ id: it, nouns, x: fx(x), y, reach: 44, look: lookOf, ...more });
  const day: Cond = { night: false };
  const name = `${g.name}: ${w[part === 'guard' ? 'guardroom' : part]}`;
  const base = { id, name, ...(roomOf(c, yard)?.music ? { music: roomOf(c, yard)!.music } : {}) };
  const stone: LayerDef[] = [{ t: 'interior', floor: FL, wall }, { t: 'joists', y: 16 }];
  const taken = [{ cleared: true as const, if: [s.held], do: [{ run: 'fortTaken', arg: yard }] }];
  const first = { enter: true as const, if: [{ not: { flag: `seen.${id}` } } as Cond], do: [{ set: `seen.${id}` }, { score: 1, id: `seen.${id}` }] };

  if (part === 'guard') {
    return {
      ...base, look: w.guardLook,
      lookParts: [...(dead ? [] : [{ if: asleep, look: w.nightGuard }]), by ? { if: [{ not: s.ours }], look: sign(d.keepers[by].signs.guard) } : { look: sign(d.signs[look].guard) }, { if: [s.ours], look: w.guardMine }],
      scene: {
        kind: 'indoor', walkTop: 104, ambient: 0.44, layers: stone,
        props: [
          ...ends('guard'), way(CORNERS.guard[0], -1, 'stair'), way(CORNERS.guard[1], 1, 'hall'),
          { t: 'spears', x: 107, y: FL }, ...(beasts ? [{ t: 'straw', x: 214, y: 122 }] : DRESS[look].guard), { t: 'stool', x: 138, y: 146 }, { t: 'stool', x: 200, y: 147 }, { t: 'barrel', x: 222, y: 108 },
        ].map((p) => m(p as PropDef)),
        when: [
          { if: [day], props: [m({ t: 'fortgate', x: 160, y: FL })], lights: [{ x: 160, y: 108, r: 70, i: 0.55, kind: 'day' }] }, { if: [{ night: true }], props: [m({ t: 'fortgate', x: 160, y: FL, n: 1 })] },
          { if: lit, props: [m({ t: 'brazier', x: 168, y: 142 })], lights: [{ x: fx(168), y: 126, r: 120, i: 1.25, kind: 'warm' }] }, ...(by ? [{ if: [{ not: s.ours }], props: [m({ t: 'brazier', x: 168, y: 142, v: 'cold' })], lights: [{ x: 160, y: 120, r: 150, i: 0.5, kind: 'day' as const }] }] : []),
          { if: [hands(1)], props: [m({ t: 'folk', x: 134, y: 132, seed: 0, v: 'sit-right' })] }, { if: [hands(3)], props: [m({ t: 'folk', x: 204, y: 133, seed: 2, v: 'sit-left' })] },
        ],
      },
      doors: [door.gate, door.up, door.toHall],
      things: [
        thing('gate', ['gate', 'door'], 160, 106, w.gate), thing('stair', ['arch', 'tower'], 62, 122, w.stair, { reach: 400, try: ['climb the stair'] }), thing('hallway', ['hall', 'passage'], 258, 122, w.toHall, { reach: 400, try: ['go into the hall'] }),
        thing('fire', ['hearth'], 168, 140, w.fire, mine('fire')), thing('hand', ['man', 'folk'], 134, 132, w.hand, { if: [hands(1)], try: ['talk to them'] }),
      ],
      spawns: crew(c, X, Y, 'guard', [[202, 126], [120, 128]], { if: [s.held], warn: w.warnGuard }),
      rules: [first],
    };
  }
  if (part === 'hall') {
    return {
      ...base, look: w.hallLook,
      lookParts: [...(dead ? [] : [{ if: beasts ? [...asleep, { not: s.flag('.key') }] : asleep, look: w.nightHall }]), by ? { if: [{ not: s.ours }], look: sign(d.keepers[by].signs.hall) } : { look: sign(d.signs[look].hall) }, { if: [s.ours], look: w.hallMine }],
      scene: {
        kind: 'indoor', walkTop: 104, ambient: 0.42, layers: [{ t: 'interior', floor: FL, wall }, { t: 'hallroof', y: 26 }],
        props: [...ends('hall'), way(CORNERS.hall[0], -1), ...DRESS[look].hall, { t: 'highseat', x: 212, y: 106 }, { t: 'longtable', x: 136, y: 146, w: 96 }, { t: 'furbed', x: 106, y: 112, ramp: DRESS[look].fur }].map((p) => m(p as PropDef)),
        when: [
          { if: [{ not: s.open }], props: [m(way(CORNERS.hall[1], 1, 'iron'))] }, { if: [s.open], props: [m(way(CORNERS.hall[1], 1))] },
          { if: lit, props: [{ t: 'greathearth', x: 160, y: FL, lit: 1 }], lights: [{ x: 160, y: 104, r: 150, i: 1.35, kind: 'warm' }] }, ...(by ? [{ if: [{ not: s.ours }], props: [{ t: 'greathearth', x: 160, y: FL }], lights: [{ x: 160, y: 104, r: 170, i: 0.6, kind: 'day' as const }] }] : []),
          ...(beasts ? [] : [{ if: [{ not: s.ours }], props: [m({ t: 'banner', x: 238, y: 40, ramp: dead ? 'blue' : 'red' })] }]), ...(dead ? [{ if: [{ not: s.ours }], props: [m({ t: 'fortboard', x: 82, y: 62, n: 4 })] }] : []), { if: [s.ours], props: [m({ t: 'banner', x: 238, y: 40, ramp: 'green' }), m({ t: 'fortboard', x: 82, y: 62 })] },
          ...[1, 2, 3, 4].map((n) => ({ if: [s.ours, hands(n)], props: [m({ t: 'fortboard', x: 82, y: 62, n })] })),
          ...(dead ? [{ if: [s.flag('.rested'), { not: s.ours }], props: [m({ t: 'folk', x: 212, y: 118, seed: 9, v: 'sit-up' }), m({ t: 'folk', x: 120, y: 128, seed: 9, v: 'sit-right' })] }] : []),
          ...(beasts ? [{ if: [{ not: s.open }], props: [m({ t: 'nailkey', x: 84, y: 60 })] }] : []),
          { if: [hands(2)], props: [m({ t: 'folk', x: 172, y: 134, seed: 1, v: 'sit-left' })] },
        ],
      },
      doors: [door.toGuard, door.toStore],
      things: [
        ...(beasts ? [thing('nail', ['key'], 98, 108, w.keyNail, { reach: 400, if: [{ not: s.open }], try: ['take the key'] })] : [thing('chief', ['chief', 'man'], 208, 116, w.chief, { reach: 400, if: [s.held, { quiet: false }, { not: s.flag('.woken') }], try: [], tryWhen: dead ? [] : [{ if: [{ night: true }, { calm: true }, { not: s.flag('.key') }], try: ['take the key', w.payTry] }, { if: [{ calm: true }], try: [w.payTry] }] })]),
        thing('guardway', ['arch', 'passage', 'guardroom'], 54, 122, w.toGuard),
        thing('iron', ['door', 'strongroom'], 266, 122, w.door, { reach: 400, try: ['go into the strongroom'], lookWhen: [{ if: [s.open], look: w.doorOpen }] }),
        thing('hearth', ['hearth'], 160, 104, w.hearth, { reach: 50, ...(by ? { try: [], tryWhen: [{ if: [s.ours], try: ['sit by the fire'] }] } : { try: ['sit by the fire'] }), ...mine('hearth') }), thing('seat', ['seat', 'bench'], 212, 108, w.seat, { try: ['sit in the chair'] }), thing('table', ['table'], 136, 146, w.table, { reach: 400 }),
        thing('bed', ['bed'], 106, 116, w.bed, { try: [], tryWhen: [{ if: [s.flag()], try: ['sleep'] }] }),
        thing('board', ['sign', 'board'], 82, 110, w.board, dead
          ? { reach: 150, if: [{ any: [s.ours, s.held] }], ...mine('board'), try: [], tryWhen: [{ if: [s.ours], try: [w.hireTry] }, { if: [s.held, s.flag('.read')], try: [w.boardSign] }, { if: [s.held], try: [w.boardRead] }] }
          : { reach: 150, if: [s.ours], try: [w.hireTry] }), thing('hand', ['folk', 'man'], 172, 134, w.hand, { if: [hands(2)], try: ['talk to them'] }),
      ],
      spawns: crew(c, X, Y, 'hall', [[208, 116], [130, 159], [222, 158]], { if: [s.held, { not: s.flag('.woken') }], warn: w.warnHall }),
      rules: [first, ...taken],
    };
  }
  if (part === 'store') {
    return {
      ...base, look: w.storeLook, lookParts: [{ if: [{ not: s.open }], look: w.storeShut }],
      scene: {
        kind: 'indoor', walkTop: 104, ambient: 0.4, layers: stone,
        props: [...ends('store'), ...DRESS[look].store].map((p) => m(p as PropDef)),
        when: [
          { if: [day], props: [m({ t: 'wallgap', x: 180, y: FL })], lights: [{ x: fx(180), y: 90, r: 110, i: 0.9, kind: 'day' }] }, { if: [{ night: true }], props: [m({ t: 'wallgap', x: 180, y: FL, n: 1 })], lights: [{ x: fx(180), y: 90, r: 80, i: 0.35, kind: 'day' }] },
          { if: [{ not: s.open }], props: [m(way(CORNERS.store[0], -1, 'iron'))] }, { if: [s.open], props: [m(way(CORNERS.store[0], -1, 'hall'))] },
          { if: [{ any: [{ not: s.had }, s.ours] }], props: [m({ t: 'ironbox', x: 134, y: 118 })] }, { if: [s.had, { not: s.ours }], props: [m({ t: 'ironbox', x: 134, y: 118, v: 'open' })] },
        ],
        lights: [{ x: fx(134), y: 116, r: 60, i: 0.5, kind: 'warm' }],
      },
      doors: [door.fromStore, door.gap],
      things: [
        thing('box', ['chest'], 134, 122, w.box, { reach: 110, if: [{ any: [{ not: s.had }, { not: s.ours }] }], lookWhen: [{ if: [s.had], look: w.boxEmpty }], try: [], tryWhen: [{ if: [s.had], try: [] }, { if: [s.open], try: ['open the box'] }, { if: [], try: ['open the box', 'break the box open'] }] }),
        thing('chest', ['chest'], 134, 122, w.boxMine, { store: true, if: [s.had, s.ours], try: ['open chest'] }),
        thing('iron', ['door', 'hall'], 92, 122, w.door, { reach: 400, tryWhen: [{ if: [s.open], try: ['go into the hall'] }], lookWhen: [{ if: [s.open], look: w.doorOpen }] }),
        thing('gap', ['wall', 'boulder', 'arch'], 180, 112, w.gapIn),
      ],
      spawns: crew(c, X, Y, 'hall', [[126, 132], [118, 146], [136, 152]], { if: [s.held, s.flag('.woken')], post: undefined }).map((q, k) => ({ ...q, id: `${id}:${k}` })),
      rules: [first, ...taken],
    };
  }
  // Up here it is the country the yard stands in, seen from over the wall of it.
  const out = roomOf(c, yard)!.scene;
  const seen = out.layers.filter((l) => ['sky', 'mountains', 'land', 'fumes', 'snow'].includes(l.t));
  const pole = { t: 'towerflag', x: 250, y: 122 };
  return {
    ...base, look: w.topLook,
    scene: {
      kind: 'outdoor', horizon: out.horizon, walkTop: 126,
      layers: [...seen, { t: 'towertop', floor: 116, seed, wall }],
      props: [{ t: 'towerhole', x: 92, y: 142 }, { t: 'barrel', x: 214, y: 128 }].map(m),
      when: [{ if: [s.ours], props: [m({ ...pole, ramp: 'green' } as PropDef)] }, { if: [{ not: s.ours }, { not: s.flag('.struck') }], props: [m({ ...pole, ...(by ? { v: by } : {}) } as PropDef)] }, { if: [{ not: s.ours }, s.flag('.struck')], props: [m({ ...pole, v: 'beasts' } as PropDef)] }, { if: [hands(4)], props: [m({ t: 'folk', x: 186, y: 132, seed: 0, v: 'idle-up' })] }],
    },
    doors: [door.down],
    things: [
      thing('hole', ['arch', 'tower', 'hatch'], 92, 142, w.hole, { try: ['go down'] }), thing('view', ['sky'], 160, 124, w.view, { reach: 400, try: ['look out over the country'] }), thing('flag', ['banner'], 250, 124, w.flagTheirs, { reach: 400, lookWhen: [{ if: [s.ours], look: w.flagMine }, { if: [s.flag('.struck')], look: w.flagNone }], try: [], tryWhen: beasts ? [] : [{ if: [{ not: s.ours }, { not: s.flag('.struck') }, { calm: true }], try: ['take down the flag'] }] }),
      thing('hand', ['folk', 'man'], 186, 132, w.handUp, { if: [hands(4)], try: ['talk to them'] }),
    ],
    spawns: crew(c, X, Y, 'top', [[206, 142]], { if: [s.held], warn: w.warnTop, post: 70 }),
    rules: [first, ...(dead ? [] : [{ enter: true as const, if: [s.held, { quiet: false } as Cond], do: [{ note: w.back }] }])],
  };
};

/** What a country's own have put up on the walls, and what they keep. */
const DRESS: Record<string, { guard: PropDef[]; hall: PropDef[]; store: PropDef[]; fur: PropDef['ramp'] }> = {
  tall: {
    guard: [{ t: 'arms', x: 210, y: 46, v: 'hatchet' }, { t: 'woodpile', x: 216, y: 118, seed: 3, v: 'dry' }],
    hall: [{ t: 'shield', x: 106, y: 52, ramp: 'pine' }], store: [{ t: 'pelts', x: 196, y: 140, h: 3 }, { t: 'woodpile', x: 104, y: 108, seed: 5, v: 'dry' }], fur: 'chestnut',
  },
  broken: {
    guard: [{ t: 'hang', x: 200, y: 30, h: 8, v: 'herbs' }, { t: 'arms', x: 212, y: 56, v: 'spear' }],
    hall: [{ t: 'smokerack', x: 106, y: 40, w: 36 }], store: [{ t: 'caskrack', x: 202, y: 142 }, { t: 'barrel', x: 118, y: 106 }], fur: 'fur',
  },
  bare: {
    guard: [{ t: 'shield', x: 204, y: 52, ramp: 'grey' }, { t: 'straw', x: 214, y: 122 }],
    hall: [{ t: 'shield', x: 96, y: 50, ramp: 'purple' }, { t: 'shield', x: 118, y: 50, ramp: 'grey' }], store: [{ t: 'barrel', x: 202, y: 142 }, { t: 'pelts', x: 150, y: 146, h: 2 }], fur: 'cream',
  },
  black: {
    guard: [{ t: 'arms', x: 210, y: 48, v: 'bow' }, { t: 'arms', x: 210, y: 66, v: 'sword' }],
    hall: [{ t: 'arms', x: 106, y: 48, v: 'longsword' }], store: [{ t: 'barrel', x: 202, y: 142 }, { t: 'barrel', x: 118, y: 106 }], fur: 'grey',
  },
};

// ---------------------------------------------------------------------------------------------
// The yard

const roomWas = greatHands.room;
greatHands.room = (c, X, Y, was) => {
  const def = roomWas?.(c, X, Y, was) ?? was;
  const g = fortAt(c, X, Y);
  if (!g) return def;
  const id = wildId(X, Y);
  const by = g.def.keepers;
  const s = states(id, by === 'beasts');
  const w = wordsAt(c, X, Y);
  const [gx, gy] = greatSpot(g);
  const flip = turned(c, X, Y);
  // Nobody has a fort by having its yard: with that empty, there is the gate to go in at.
  const rules = (def.rules ?? []).map((r) => (r.cleared && JSON.stringify(r.do).includes(`"fort.${id}"`) ? { cleared: true as const, if: [s.held, { not: s.flag('.yard') }], do: [{ set: `fort.${id}.yard` }, { note: w.yardLeft }] } : r));
  return {
    ...def, rules,
    lookParts: [...(by === 'dead' ? [] : [{ if: [{ night: true }, s.held, { calm: true }, ...(by ? [] : [{ quiet: false } as Cond])], look: w.nightYard }]), ...(def.lookParts ?? [])],
    scene: { ...def.scene, when: [...(def.scene.when ?? []), { if: [{ flag: `fort.${id}.hands`, min: 2 }], props: [{ t: 'folk', x: gx + 26, y: gy + 3, seed: 1, v: 'idle-down' }] }] },
    doors: [{ x0: gx - 6, y0: gy - 3, x1: gx + 10, y1: gy - 1, to: keepId(X, Y, 'guard'), x: 160, y: 114, dir: 'down', if: [{ calm: true }], locked: w.gateBusy }, ...(def.doors ?? [])],
    things: [
      ...(def.things ?? []).map((t) => (t.id === GREAT ? { ...t, try: ['go in at the gate'], tryWhen: [] } : t)),
      { id: 'fallen', nouns: ['wall', 'boulder'], x: gx + 58, y: gy + 5, reach: 34, look: w.gapOut, try: ['climb the broken wall'] },
    ],
    // (They keep to the gate, and leave the far end of the wall to look after itself.)
    spawns: (def.spawns ?? []).map((q, k) => (q.post ? { ...q, x: gx + 2 + (k ? -26 : 20) + (flip ? 2 : 0), y: gy + 14 + 5 * k, post: 44, ...(by === 'beasts' ? { if: [...(q.if ?? []), { night: false } as Cond] } : {}) } : q)),
  };
};

// ---------------------------------------------------------------------------------------------
// What goes on in it

interface Here { X: number; Y: number; part: Part | 'yard'; yard: string }
const here = (sim: Sim): Here | null => {
  const k = parseKeep(sim.state.room);
  if (k) return k;
  const at = parseWild(sim.state.room);
  return at && fortAt(sim.content, ...at) ? { X: at[0], Y: at[1], part: 'yard', yard: sim.state.room } : null;
};
const num = (sim: Sim, h: Here, k: string): number => Number(sim.state.flags[`fort.${h.yard}.${k}`] ?? 0);
const is = (sim: Sim, h: Here, k = ''): boolean => !!sim.state.flags[`fort.${h.yard}${k && `.${k}`}`];
const theirs = (sim: Sim): ActorState[] => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead');
const hunted = (sim: Sim): boolean => sim.rs.actors.some((a) => threat(sim, a));
const dark = (sim: Sim): boolean => all(sim, [{ night: true }]);

/** Everybody in it is dead, or has run, or has been paid. */
function take(sim: Sim, h: Here, note: string): void {
  const f = sim.state.flags;
  f[`fort.${h.yard}`] = f[`fort.${h.yard}.key`] = f['forts.taken'] = true;
  sim.sound('quest');
  sim.award(`fort.${h.yard}`, 5);
  sim.note(note);
  sim.note(wordsAt(sim.content, h.X, h.Y).claimTip);
}
greatHands.runs = {
  ...greatHands.runs,
  fortTaken: (sim) => {
    const h = here(sim);
    if (h && !is(sim, h)) take(sim, h, wordsAt(sim.content, h.X, h.Y)[h.part === 'store' ? 'takenStore' : 'taken']);
  },
};

const enterWas = greatHands.enter;
greatHands.enter = (sim) => {
  enterWas?.(sim);
  const h = here(sim);
  if (!h) return;
  // After dark they are most of them asleep, all but whoever is up the tower.
  if (dark(sim) && h.part !== 'top' && !keepersOf(sim.content, h.X, h.Y)) for (const a of theirs(sim)) if (a.ai.post > 0) [a.ai.post, a.ai.warned, a.act] = [h.part === 'yard' ? NODDING : ASLEEP, 1, 'sit'];
  // (The watch is kept over the country, and not over the ladder; except by the old garrison, who were told about ladders.)
  if (h.part === 'top' && keepersOf(sim.content, h.X, h.Y) !== 'dead') for (const a of theirs(sim)) if (a.ai.post > 0) [a.ai.post, a.ai.warned] = [BACK, 1];
  if (h.part === 'store') bring(sim, h);
  // Once the dead walk no longer, the last of the garrison has sat down.
  if (h.part === 'hall' && !is(sim, h) && keepersOf(sim.content, h.X, h.Y) === 'dead' && sim.atRest()) {
    sim.state.flags[`fort.${h.yard}.rested`] = true;
    take(sim, h, wordsAt(sim.content, h.X, h.Y).rested);
  }
};
const ownWas = greatHands.own;
greatHands.own = (sim, a, def, go) => {
  if (ownWas) ownWas(sim, a, def, go);
  else go();
  if ((a.ai.post === ASLEEP || a.ai.post === NODDING) && a.act === 'idle') a.act = 'sit';
  if (a.ai.post === BACK && a.act !== 'dead') a.dir = a.x > 160 ? 'right' : 'left';
};
const unawareWas = greatHands.unaware;
greatHands.unaware = (sim, a) => {
  const d = defOf(sim.content);
  return a.ai.post === BACK ? d.turned : a.ai.post === ASLEEP || a.ai.post === NODDING ? d.asleep : unawareWas?.(sim, a);
};

/** With hands in a fort of the player's, nothing hunts for so many places round it. */
const calmWas = greatHands.calm;
greatHands.calm = (sim) => {
  if (calmWas?.(sim)) return true;
  const at = parseWild(sim.state.room);
  return !!at && Object.entries(sim.state.flags).some(([k, n]) => {
    const to = k.endsWith('.hands') && k.startsWith('fort.') ? parseWild(k.slice(5, -6)) : null;
    return !!to && Math.max(Math.abs(to[0] - at[0]), Math.abs(to[1] - at[1])) <= 1 + Number(n);
  });
};

/** What the hands have put by since anybody last looked: a thing each a day, for three days at most. */
function bring(sim: Sim, h: Here): void {
  const n = num(sim, h, 'hands');
  const days = Math.min(3, Math.floor((sim.state.tick - num(sim, h, 'got')) / DAY_LENGTH));
  if (!n || days < 1) return;
  const d = defOf(sim.content);
  const list = d.brings[lookAt(sim.content, h.X, h.Y)];
  const day = Math.floor(sim.state.tick / DAY_LENGTH);
  const got: Record<string, number> = {};
  for (let k = 0; k < n * days; k++) got[list[(day + k) % list.length]] = (got[list[(day + k) % list.length]] ?? 0) + 1;
  sim.state.flags[`fort.${h.yard}.got`] = sim.state.tick;
  const kept = (sim.rs.stored ??= {});
  for (const [item, k] of Object.entries(got)) kept[item] = (kept[item] ?? 0) + k;
  sim.note(d.words.brought.replace('%s', listed(Object.entries(got).map(([item, k]) => sim.named(item, k)))));
}
const listed = (parts: string[]): string => (parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`);

/** Out of the hall, and in at the door of the strongroom: everybody who is still on their feet. */
function wake(sim: Sim, h: Here): void {
  const f = sim.state.flags;
  const hall = sim.state.rooms[keepId(h.X, h.Y, 'hall')];
  f[`fort.${h.yard}.woken`] = true;
  let k = 0;
  for (const [i, s] of (sim.room.spawns ?? []).entries()) {
    if (hall?.dead.includes(`${keepId(h.X, h.Y, 'hall')}:${i}`)) {
      sim.rs.dead.push(s.id);
      continue;
    }
    if (!all(sim, s.if)) continue;
    // (Beasts have no key. They come round by the wall.)
    const door = ways(sim.content, h.X, h.Y);
    const at = keepersOf(sim.content, h.X, h.Y) === 'beasts' ? { x: (door.gap.x0 + door.gap.x1) / 2, y: 118, dir: 'right' } : door.toStore;
    const a = sim.placeSpawn(s, at.x + (at.dir === 'right' ? 6 : -6), at.y + 6 * k);
    if (a) (a.ai.seen = 1), (a.ai.lag = 50 + 34 * k++);
  }
}

/** Walked up to, round whoever is keeping their own ground: past people asleep, that is the whole of it, and nobody need be asked if they mean it. */
const walkTo = (sim: Sim, at: { x: number; y: number; d: number }, line: string): void => void sim.emit({ t: 'approach', ...at, line });

/** Through one of the ways, once near enough to it. */
function go(sim: Sim, d: DoorDef, line: string, afoot: boolean, said?: string): void {
  const [x, y] = [(d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2];
  // (Walked to just short of, since a walk made on somebody's behalf never sets foot on a threshold: in at a side wall, or up to a gate.)
  const side = d.x1 - d.x0 < 12;
  const to = { x: side ? x + (x < 160 ? 9 : -9) : x, y: Math.max(side ? y : y + 5, sim.room.scene.walkTop + 4), d: 24 };
  if (!sim.within(x, y, 34)) return afoot ? walkTo(sim, to, line) : sim.say('You are not close enough.');
  if (!all(sim, d.if)) return sim.say(d.locked!);
  if (sim.state.room !== d.to) sim.sound('door');
  sim.enterRoom(d.to, d.x, d.y, d.dir, said);
}

function box(sim: Sim, h: Here, force: boolean, line: string, afoot: boolean): boolean {
  const w = wordsAt(sim.content, h.X, h.Y);
  const f = sim.state.flags;
  const g = fortAt(sim.content, h.X, h.Y)!;
  if (f[`great.${h.yard}`]) return f[`post.${h.yard}`] ? false : (sim.say(w.boxEmpty), true);
  const t = sim.things().find((q) => q.id === 'box')!;
  if (!sim.within(t.x, t.y, 44)) return afoot ? walkTo(sim, { x: t.x, y: t.y + 8, d: 26 }, line) : sim.say('You are not close enough.'), true;
  if (hunted(sim)) return sim.say(w.busy), true;
  const key = is(sim, h) || is(sim, h, 'key');
  if (!key && !force) return sim.say(w.boxLocked), true;
  const held = !is(sim, h);
  have(sim, g, h.yard, `${key ? w.boxOpen : w.boxBreak} ${is(sim, h, 'paid') ? w.boxLeft : w.boxTake}`, !is(sim, h, 'paid'));
  const by = keepersOf(sim.content, h.X, h.Y);
  const out = by === 'beasts' ? dark(sim) : by === 'dead' && sim.atRest();
  if (held && by !== 'beasts' && !out) f['forts.burgled'] = true;
  if (held && !key && !out) sim.note(w.boxWoken), wake(sim, h);
  return true;
}

function key(sim: Sim, h: Here, line: string, afoot: boolean): void {
  const w = wordsAt(sim.content, h.X, h.Y);
  if (is(sim, h) || is(sim, h, 'key')) return sim.say(w.keyHave);
  if (keepersOf(sim.content, h.X, h.Y) === 'beasts') {
    if (h.part !== 'hall') return sim.say(w.keyNone);
    if (theirs(sim).length) return sim.say(w.keyNo);
    const nail = sim.things().find((t) => t.id === 'nail')!;
    if (!sim.within(nail.x, nail.y, 40)) return afoot ? walkTo(sim, { x: nail.x, y: nail.y + 6, d: 26 }, line) : sim.say('You are not close enough.');
    sim.state.flags[`fort.${h.yard}.key`] = true;
    sim.sound('take');
    return sim.say(w.keyTake);
  }
  const chief = h.part === 'hall' && theirs(sim).find((a) => a.id.endsWith(':0'));
  if (!chief) return sim.say(w.keyNone);
  // (Those who do not sleep can still be dazzled.)
  if (chief.ai.post !== ASLEEP && !(keepersOf(sim.content, h.X, h.Y) && chief.ai.averted > 0)) return sim.say(w.keyNo);
  // (As near as an arm will reach, and no nearer.)
  if (!sim.within(chief.x, chief.y, 44)) return afoot ? walkTo(sim, { x: chief.x + (sim.p.x < chief.x ? -39 : 39), y: chief.y + 4, d: 5 }, line) : sim.say('You are not close enough.');
  sim.state.flags[`fort.${h.yard}.key`] = true;
  sim.sound('take');
  sim.say(w.keyTake);
}

const PUSH = /^(?:push|shove|tip|throw|knock|kick|heave|nudge|bump|trip|tackle|boot|barge|bundle|help)\b/;
/** Is it whoever is up here that is to be pushed, and not something of theirs? */
const atThem = (l: string): boolean => !/\b(?:barrel|cask|flag|pole|hatch|hole|snow|ladder)\b/.test(l);
/**
 * Off the top of the tower, with somebody at the edge of it looking the other way; or too far gone to
 * hold on. There is a drift at the bottom. What was in their hands stays up here.
 */
function pushOff(sim: Sim, h: Here, line: string, afoot: boolean): void {
  const w = wordsAt(sim.content, h.X, h.Y);
  const [a] = theirs(sim);
  const spent = a.hp < (a.ai.max ?? sim.content.enemies[a.ref].hp) * 0.4;
  if (a.ai.post !== BACK && !spent) return sim.say(keepersOf(sim.content, h.X, h.Y) === 'dead' ? w.pushDead : w.pushNo);
  if (!sim.within(a.x, a.y, 30)) return afoot ? walkTo(sim, { x: a.x + (sim.p.x < a.x ? -24 : 24), y: a.y + 1, d: 4 }, line) : sim.say('You are not close enough.');
  sim.rs.actors = sim.rs.actors.filter((b) => b !== a);
  sim.rs.dead.push(a.id);
  (sim.rs.deadAt ??= {})[a.id] = sim.state.tick;
  sim.sound('fall');
  sim.say(spent ? w.pushSpent : w.push);
  run(sim, sim.content.enemies[a.ref].death ?? []);
  sim.award(`fort.${h.yard}.push`, 3);
}

/** Their flag, off its pole. */
function strike(sim: Sim, h: Here): void {
  const w = wordsAt(sim.content, h.X, h.Y);
  if (theirs(sim).length) return sim.say(w.viewBusy);
  if (sim.state.flags[`post.${h.yard}`]) return sim.say(w.flagKeep);
  if (is(sim, h, 'struck') || keepersOf(sim.content, h.X, h.Y) === 'beasts') return sim.say(w.flagNone);
  sim.state.flags[`fort.${h.yard}.struck`] = true;
  sim.sound('take');
  sim.say(w.flagTake);
  sim.give('cloth');
}

/** They name the price first, and it is a second thing to say yes to it. */
function pay(sim: Sim, h: Here, sure: boolean): void {
  const w = wordsAt(sim.content, h.X, h.Y);
  const n = priceOf(sim.content, h.X, h.Y);
  if (is(sim, h) || h.part !== 'hall' || !theirs(sim).length || keepersOf(sim.content, h.X, h.Y)) return sim.say(w.payNone);
  if (hunted(sim)) return sim.say(w.payFight);
  if (sim.p.gold < n) return sim.say(w.payNo.replace('%n', String(n)));
  if (!sure) return void sim.emit({ t: 'choose', title: w.payAsk.replace('%n', String(n)).replace('%d', String(sim.p.gold)), rows: [{ label: w.payRow.replace('%n', String(n)), line: `pay the chief ${n} silver` }, { label: w.hireLeave }] });
  sim.p.gold -= n;
  sim.state.flags[`fort.${h.yard}.paid`] = true;
  sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy' || a.act === 'dead');
  sim.say(w.pay);
  take(sim, h, w.takenPaid);
}

/** The dead watch has been waiting for one thing, and the board in the hall has a space for it. */
function relieve(sim: Sim, h: Here, line: string, afoot: boolean): void {
  const w = wordsAt(sim.content, h.X, h.Y);
  if (h.part !== 'hall') return sim.say(w.boardFar);
  const board = sim.things().find((t) => t.id === 'board')!;
  if (!/\b(?:board|name|roster|list|plank|space)\b/.test(line.toLowerCase()) && !is(sim, h, 'read')) return sim.say(w.boardHint);
  if (!sim.within(board.x, board.y, 40)) return afoot ? walkTo(sim, { x: board.x, y: board.y + 8, d: 24 }, line) : sim.say('You are not close enough.');
  sim.state.flags[`fort.${h.yard}.relieved`] = true;
  const out = ways(sim.content, h.X, h.Y).toGuard;
  depart(sim, theirs(sim), () => ({ x: (out.x0 + out.x1) / 2, y: 128 }));
  sim.say(w.signed);
  take(sim, h, w.takenRelieved);
}

function hire(sim: Sim, h: Here, sure: boolean): void {
  const d = defOf(sim.content);
  const w = wordsAt(sim.content, h.X, h.Y);
  const f = sim.state.flags;
  const n = num(sim, h, 'hands');
  if (!f[`post.${h.yard}`]) return sim.say(w.hireFirst);
  if (n >= d.hire.length) return sim.say(w.hireFull);
  const cost = d.hire[n];
  if (!sure) return void sim.emit({ t: 'choose', title: w.hireAsk.replace('%n', String(cost)), rows: [{ label: w.hireRow.replace('%n', String(cost)), line: 'take on a hand' }, { label: w.hireLeave }] });
  if (sim.p.gold < cost) return sim.say(w.hireNo.replace('%n', String(cost)));
  sim.p.gold -= cost;
  if (!n) f[`fort.${h.yard}.got`] = sim.state.tick;
  f[`fort.${h.yard}.hands`] = n + 1;
  if (n + 1 === d.hire.length) f['forts.full'] = true;
  sim.sound('quest');
  sim.award(`fort.${h.yard}.hand${n}`, 2);
  sim.say(d.hired[n]);
  sim.note(w.hiredNote.replace('%n', ['no', 'one', 'two', 'three', 'four', 'five'][n + 2]));
}

function sleep(sim: Sim, h: Here): void {
  const w = wordsAt(sim.content, h.X, h.Y);
  if (!is(sim, h)) return sim.say(w.sleepHeld);
  if (hunted(sim)) return sim.say(w.busy);
  const night = sim.daylight() < 0.5;
  run(sim, [{ run: 'pass', arg: 'dawn' }, { run: 'rest' }]);
  sim.say(night ? w.sleep : w.sleepDay);
}

/** What can be heard through the wall: how many there are in each room next door, and whether they are up. */
function listen(sim: Sim, h: Here): void {
  const c = sim.content;
  const w = wordsAt(c, h.X, h.Y);
  const next = [...new Set((sim.room.doors ?? []).map((d) => d.to))].filter((to) => parseKeep(to));
  const n = next.reduce((k, to) => k + (roomOf(c, to)?.spawns ?? []).filter((s) => all(sim, s.if) && !sim.state.rooms[to]?.dead.includes(s.id)).length, 0);
  sim.say(!n ? w.heardNone : w.heard.replace('%s', dark(sim) && h.part !== 'yard' ? w.heardAsleep : n > 1 ? w.heardMore.replace('%n', ['', '', 'two', 'three', 'four', 'five'][n] ?? 'several') : w.heardOne));
}

const IN = /^(?:go|walk|step|get|head|run|sneak|creep|slip)\b.*\b(?:in|into|inside|through|to)\b|^(?:enter|open|use|explore|raid|storm|search|loot)\b/;
const UP = /^(?:climb|go up|go upstairs|walk up|run up|get up|take|use|enter)\b/;
const BOX = /\b(?:box|strongbox|chest|coffer|lock)\b/;
const FORCE = /^(?:break|force|smash|bash|prise|pry|chop|hack|kick|hit|shatter|crack|wrench|lever)\b/;

const lineWas = greatHands.line;
greatHands.line = (sim, line, afoot) => fortLine(sim, line, afoot) || !!lineWas?.(sim, line, afoot);

/** A line said in a fort, or in the yard of one. True if it was answered. */
function fortLine(sim: Sim, typed: string, afoot: boolean): boolean {
  const h = here(sim);
  if (!h) return false;
  const c = sim.content;
  const w = wordsAt(c, h.X, h.Y);
  // ("Sneak up and take the key" is taking the key, and how it is to be done.)
  const l = typed.toLowerCase().replace(/[.!?]+\s*$/, '').replace(/\s+/g, ' ').trim().replace(/^(?:(?:sneak|creep|tiptoe|slip|walk|run|go|steal|sidle)\b[a-z ]*? (?:and|to|then)|(?:quietly|carefully|softly|gently|try to)) (?=(?:quietly |carefully )?(?:take|steal|get|grab|lift|pinch|push|shove|tip|knock|kick|throw)\b)(?:quietly |carefully )?/, '');
  const done = (_: void): true => true;
  const door = ways(c, h.X, h.Y);
  const through = (d: DoorDef, said?: string): true => done(go(sim, d, typed, afoot, said));
  const says = (...words: string[]): boolean => new RegExp(`\\b(?:${words.join('|')})\\b`).test(l);
  if (h.part === 'yard') {
    if (/^(?:climb|scale|go (?:up|over)|get over|clamber|scramble|sneak|creep)\b/.test(l) && says('wall', 'stones', 'rubble', 'gap', 'back way')) {
      const [gx, gy] = greatSpot(fortAt(c, h.X, h.Y)!);
      if (hunted(sim)) return done(sim.say(w.gateBusy));
      if (!sim.within(gx + 58, gy + 5, 36)) return done(afoot ? walkTo(sim, { x: gx + 58, y: gy + 12, d: 26 }, typed) : sim.say('You are not close enough.'));
      sim.passTime(60);
      const inside = door.fromStore.dir === 'right' ? 140 : 180;
      return done(sim.enterRoom(keepId(h.X, h.Y, 'store'), inside, 134, 'down', w.climbIn));
    }
    if (says('outpost', 'house', 'hut', 'stall', 'hill') || !(IN.test(l) && says('in', 'inside', 'gate', 'fort', 'tower', 'castle', 'guardroom', 'arch', 'keep', 'door')) || (says('door') && sim.things().some((t) => t.id === 'outpost.hall'))) return false;
    return through(sim.room.doors![0]);
  }
  if (keepersOf(c, h.X, h.Y) === 'dead' && !is(sim, h)) {
    if (/^(?:i )?(?:relieve|stand down|dismiss)\b|\brelieved?\b|^take (?:over )?(?:the|their) (?:watch|duty|post)\b/.test(l) || (/^(?:sign|write|put|add|chalk|carve|scratch)\b/.test(l) && says('name', 'board', 'roster', 'list', 'plank', 'space'))) return done(relieve(sim, h, typed, afoot));
    if (h.part === 'hall' && /^(?:read|look|examine|study|check|inspect)\b/.test(l) && says('board', 'names', 'plank', 'roster')) return (sim.state.flags[`fort.${h.yard}.read`] = true), done(sim.say(w.board));
  }
  if (/^(?:claim|take over|occupy|settle|hold|capture)\b/.test(l) || /^(?:plant|raise|put up|fly|hoist|run up) (?:a |the |my )?flag$/.test(l)) return done(claimPost(sim, h.yard));
  if (/^(?:call|name|rename)\b/.test(l) && called(sim, h.yard, l)) return true;
  if (/^listen\b/.test(l)) return done(listen(sim, h));
  if (h.part === 'hall' && theirs(sim).length && /^(?:how much\b|what(?:'s| is| would be) (?:the|your) price|what (?:would|will) it (?:take|cost)|what do you want|name (?:a|your) price|(?:ask|say|find out)\b.*\bprice\b|haggle\b)/.test(l)) return done(pay(sim, h, false));
  if (/^(?:pay|bribe|buy|offer|give)\b/.test(l) && says('chief', 'them', 'fort', 'hall', 'leave', 'go', 'silver', 'it')) return done(pay(sim, h, Number(/\b(\d+)\b/.exec(l)?.[1] ?? 0) >= priceOf(c, h.X, h.Y)));
  if (/^(?:take|steal|get|grab|lift|pinch|filch|pick)\b/.test(l) && says('key', 'keys')) return done(key(sim, h, typed, afoot));
  if (/^(?:sleep|go to (?:bed|sleep)|lie down|rest|use the bed|get into bed)\b/.test(l) && h.part !== 'top') return done(sleep(sim, h));
  if (/^(?:talk|speak|chat|greet|say|ask|tell|hail|shout)\b/.test(l) && theirs(sim).length && theirs(sim).every((a) => a.ai.post === ASLEEP)) return done(sim.say(w.asleepTalk));
  if (/^(?:talk|speak|chat|greet)\b/.test(l) && !theirs(sim).length && num(sim, h, 'hands')) return done(sim.say(defOf(c).handTalk[mix(sim.state.tick >> 6, h.X, h.Y) % defOf(c).handTalk.length]));
  if (/^(?:hire|take on|recruit|employ|sign on|sign up)\b/.test(l)) return done(hire(sim, h, /^take on a hand$/.test(l)));
  if (says('board', 'names', 'plank', 'roster') && h.part === 'hall' && sim.state.flags[`post.${h.yard}`]) return done(sim.say(`${w.board} ${num(sim, h, 'hands') ? w.boardSome.replace('%n', ['', 'One', 'Two', 'Three', 'Four'][num(sim, h, 'hands')]) : w.boardNone}`));
  if (h.part === 'store') {
    if (BOX.test(l) && (FORCE.test(l) || /^(?:open|unlock|search|loot|empty|use|look in|pick|take)\b/.test(l))) return box(sim, h, FORCE.test(l), typed, afoot);
    if (/^(?:climb|scramble|clamber|go out|leave|exit|get out|escape)\b/.test(l)) return through(door.gap, w.climbOut);
    if (/^(?:unlock|open)\b/.test(l) && says('door') || (IN.test(l) && says('hall', 'door', 'back')) || l === 'enter') return through(door.fromStore);
    return false;
  }
  if (h.part === 'top') {
    if (PUSH.test(l) && theirs(sim).length && atThem(l)) return done(pushOff(sim, h, typed, afoot));
    if (/^(?:take|pull|tear|cut|haul|get|lower|strike|steal|grab|remove|rip|untie)\b/.test(l) && says('flag', 'banner', 'blanket', 'colours')) return done(strike(sim, h));
    if (/^(?:go down|climb down|leave|go out|exit|down|descend|go back|enter|climb)\b/.test(l)) return through(door.down);
    if (/^(?:look|gaze|peer|stare)\b.*\b(?:out|over|round|around|country|view|land|horizon)\b|^(?:spy|survey|watch)\b/.test(l)) return done(lookOut(sim, h));
    return false;
  }
  if (h.part === 'guard') {
    if (/^(?:go|walk|get|climb)\b.*\bout\b|^(?:leave|exit|go outside)\b/.test(l) || (IN.test(l) && says('gate', 'yard'))) return through(door.gate);
    if (UP.test(l) && says('stair', 'stairs', 'ladder', 'rungs', 'lookout', 'platform', 'tower', 'up', 'steps', 'upstairs') || /^(?:climb|up|go up|go upstairs)$/.test(l) || (IN.test(l) && says('tower', 'top', 'lookout'))) return through(door.up);
    if (IN.test(l) && says('hall', 'passage', 'chief')) return through(door.toHall);
    return false;
  }
  if (/^sit\b/.test(l) && says('chair', 'seat', 'throne')) return done(sim.say(theirs(sim).length ? w.seatBusy : w.seatSit));
  if ((IN.test(l) || /^unlock\b/.test(l)) && says('strongroom', 'store', 'iron door', 'door', 'vault', 'treasury')) return through(door.toStore);
  if (/^(?:leave|exit|go out|go back|get out|go outside)\b/.test(l) || (IN.test(l) && says('guardroom', 'gate', 'yard'))) return through(door.toGuard);
  return false;
}

/** From the top of the tower: all that is to be seen from it goes on the map. */
function lookOut(sim: Sim, h: Here): void {
  const w = wordsAt(sim.content, h.X, h.Y);
  const post = sim.content.frontier!.posts!.words;
  if (theirs(sim).length) return sim.say(w.viewBusy);
  if (skylineLost(sim)) return sim.say(post.fog);
  if (sim.daylight() < 0.35) return sim.say(post.dark);
  sim.passTime(60);
  sim.state.flags[`spy.${h.yard}`] = 9;
  sim.say([w.view, greatHands.spy!(sim, h.X, h.Y), sim.content.land!.words.say.marked].filter(Boolean).join(' '));
}
