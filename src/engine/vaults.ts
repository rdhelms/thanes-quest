// Vaults: ways down under the ground, met now and then out in the country. Each is a short run of
// rooms, one under another, put together from pieces written by hand (see VaultDef): the same
// vault every time, and no two quite alike. Where one stands, and everything about it, comes from
// its cell's position alone, so nothing of it is stored but what the player has done there.

import { TOUGHEST, bandOf, cellOf, countryAt, cryptId, depthOf, edgeOf, homes, keeperAt, lair, onDeadRoad, rolledKind, roomOf, sights, wildId, withArticle } from './frontier';
import { mix, stream } from './noise';
import { dealt } from './glimpse';
import { plantLook } from './brew';
import { lieUnder } from './make';
import type { Cond, Content, DoorDef, Effect, LayerDef, PropDef, RoomDef, Rule, ThingDef, VaultBelow, VaultDef } from './types';

export const vaultId = (x: number, y: number): string => `vault_${x}_${y}`;
export const vaultRoomId = (x: number, y: number, k: number): string => `vault_${x}_${y}_${k}`;

export function parseVaultRoom(id: string): [number, number, number] | null {
  const m = /^vault_(-?\d+)_(-?\d+)_(\d+)$/.exec(id);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** The frame every room under the ground is drawn in (see VaultDef). */
export const FLOOR = 98;
export const UP_X = 44;
export const DOWN_X = 276;
const UP: [number, number, number, number] = [UP_X - 8, 107, UP_X + 8, 109];
const DOWN: [number, number, number, number] = [DOWN_X - 8, 107, DOWN_X + 8, 109];
/** Where somebody stands who has just come down into a room, and who has just come back up into it. */
export const ARRIVE: [number, number] = [62, 128];
export const RETURN: [number, number] = [258, 128];

const vaultCache = new WeakMap<Content, Map<string, VaultDef | null>>();

/**
 * The vault whose way in stands in a cell, if one does: never in the valley or a pass, where a
 * sight stands or somebody lives, where something keeps its ground, on the dead's road, or along
 * the foot of a march's wall. One roll of the cell's own dice decides whether there is one, and
 * which of those that suit the place.
 */
export function vaultAt(c: Content, X: number, Y: number): VaultDef | null {
  const here = rolled(c, X, Y);
  if (!here) return null;
  // Never two near together: the one further on (by row, then column) gives way.
  for (let y = Y - 1; y <= Y; y++)
    for (let x = X - 1; x <= X + 1; x++) if ((y < Y || x < X) && rolled(c, x, y)) return null;
  return here;
}

/** The cell of the nearest way down of one kind to the middle of the valley. */
export function nearestVault(c: Content, kind: string): [number, number] | null {
  for (let r = 1; r <= 14; r++) {
    const ring: [number, number][] = [];
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) if (Math.max(Math.abs(x), Math.abs(y)) === r && vaultAt(c, x, y)?.id === kind) ring.push([x, y]);
    if (ring.length) return ring.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  }
  return null;
}

/** The nearest cell to the middle of the valley with rooms under it, of whatever kind, that `ok` says yes to. */
export function nearestUnder(c: Content, ok: (plan: VaultPlan, X: number, Y: number) => boolean, reach = 16): { x: number; y: number; plan: VaultPlan } | null {
  for (let r = 1; r <= reach; r++) {
    const ring: { x: number; y: number; plan: VaultPlan }[] = [];
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const plan = Math.max(Math.abs(x), Math.abs(y)) === r && depthOf(c, x, y) > 0 ? planUnder(c, x, y) : null;
        if (plan && ok(plan, x, y)) ring.push({ x, y, plan });
      }
    if (ring.length) return ring.reduce((a, b) => (Math.hypot(b.x, b.y) < Math.hypot(a.x, a.y) ? b : a));
  }
  return null;
}

/** Where the dice would put a vault, before vaults are kept apart. */
function rolled(c: Content, X: number, Y: number): VaultDef | null {
  const f = c.frontier;
  if (!f?.vaults?.length) return null;
  let mine = vaultCache.get(c);
  if (!mine) vaultCache.set(c, (mine = new Map()));
  const k = `${X},${Y}`;
  if (mine.has(k)) return mine.get(k)!;
  const found = ((): VaultDef | null => {
    const kind = rolledKind(c, X, Y);
    const depth = depthOf(c, X, Y);
    const fits = f.vaults!.filter((v) => kind && v.biomes.includes(kind) && depth >= (v.minDepth ?? 1));
    if (!fits.length) return null;
    const roll = stream(mix(X, Y, f.seed, 7717))();
    let r = roll;
    const def = fits.find((v) => (r -= v.odds) < 0);
    if (!def) return null;
    const id = wildId(X, Y);
    if (sights(c).has(id) || onDeadRoad(c, X, Y) || keeperAt(c, X, Y, rolledKind)) return null;
    if (Object.values(homes(c)).some(([x, y]) => x === X && y === Y)) return null;
    if ((f.haunts ?? []).some((h) => { const at = lair(c, h.kind); return !!at && at[0] === X && at[1] === Y; })) return null;
    if ((['n', 's', 'e', 'w'] as const).some((w) => edgeOf(c, X, Y, w) !== 'open')) return null;
    return def;
  })();
  mine.set(k, found);
  return found;
}

/**
 * Is what is under the ground wanted here, and not there yet? It is fetched after the rest of the
 * game: nobody goes on into the country, where there are ways down, until it has come. (In the
 * valley there are none.)
 */
export function lacksUnder(c: Content, room: string): boolean {
  if (c.frontier?.vaults?.every((v) => v.below) ?? true) return false;
  const at = parseVaultRoom(room) ?? cellOf(c, room);
  return !at || depthOf(c, at[0], at[1]) > 0;
}

/** A vault as it is laid out: which pieces, in what order, and the words filled in throughout. */
export interface VaultPlan {
  def: VaultDef;
  id: string;
  name: string;
  /** By their names in the vault's `below`, and by number: a room's place here is the number in its id. */
  rooms: string[];
  /** Those numbers in the order the rooms are come to, from the top down. */
  order: number[];
  level: number;
  /** Fills in a vault's words: out in the wild, or in a room (with `room`, `next` and `prev`). */
  fill: <T>(v: T, more?: Record<string, string>) => T;
}

const planCache = new WeakMap<Content, Map<string, VaultPlan | null>>();

/** The vault with a way in of its own in a cell, if there is one. */
export const planOf = (c: Content, X: number, Y: number): VaultPlan | null => laidOut(c, X, Y, 'way');

/**
 * What lies below the vault under a ruined tower, for a cell that has one: whoever asks knows that
 * already. (Where a tower stands there is no other way down, so the two never share a cell.)
 */
export const towerPlan = (c: Content, X: number, Y: number): VaultPlan | null => laidOut(c, X, Y, 'tower');

/** Whatever run of rooms there is under a cell. */
export const planUnder = (c: Content, X: number, Y: number): VaultPlan | null => planOf(c, X, Y) ?? (roomOf(c, wildId(X, Y))?.doors?.some((d) => d.to === cryptId(X, Y)) ? towerPlan(c, X, Y) : null);

/** What the towers of a country stand on: past the first wall, each of the far countries has its own. */
function underTowers(c: Content, X: number, Y: number): VaultDef | undefined {
  const towers = (c.frontier?.vaults ?? []).filter((v) => !v.way);
  const land = bandOf(c, X, Y) > 0 ? countryAt(c, X, Y)?.look : undefined;
  return towers.find((v) => v.land && v.land === land) ?? towers.find((v) => !v.land);
}

function laidOut(c: Content, X: number, Y: number, how: 'way' | 'tower'): VaultPlan | null {
  let mine = planCache.get(c);
  if (!mine) planCache.set(c, (mine = new Map()));
  const key = `${X},${Y},${how}`;
  if (mine.has(key)) return mine.get(key)!;
  const def = how === 'way' ? vaultAt(c, X, Y) : underTowers(c, X, Y);
  let plan: VaultPlan | null = null;
  if (def) {
    const f = c.frontier!;
    const roll = stream(mix(X, Y, f.seed, 7723));
    const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)];
    const level = Math.max(0, Math.min(TOUGHEST, depthOf(c, X, Y) - 1));
    const rooms: string[] = [];
    for (const step of def.steps) {
      const take = step.chance === undefined || roll() < step.chance;
      const piece = pick(step.pieces);
      if (take && (!step.with || rooms.includes(step.with))) rooms.push(piece);
    }
    const order = rooms.map((_, k) => k);
    const more = stream(mix(X, Y, f.seed, 7727));
    for (const b of def.between ?? []) {
      const at = b.before ? order.findIndex((k) => b.before!.includes(rooms[k])) : -1;
      order.splice(at < 0 ? order.length - 1 : at, 0, rooms.length);
      rooms.push(b.pieces[Math.floor(more() * b.pieces.length)]);
    }
    const first = pick(def.first);
    const second = pick(def.second);
    const purse = Math.round(def.purse * (1 + level / 3) + roll() * 6);
    if (def.variants?.length) pick(def.variants);
    const trinket = f.trinkets?.length ? pick(f.trinkets) : '';
    const id = vaultId(X, Y);
    const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
    const words: Record<string, string> = {
      ...dealt(def.id, def.variants, def.spare), here: id, rooms: COUNT[rooms.length] ?? String(rooms.length), purse: String(purse), half: String(Math.floor(purse / 2)), level: String(level),
      ...(trinket ? { trinket, trinketName: withArticle(c.items[trinket]?.name ?? trinket) } : {}),
    };
    const fill = <T>(v: T, more: Record<string, string> = {}): T => {
      // {p15} is fifteen parts in a hundred of the purse, the silver a rule's `gold: 0.15` gives.
      const part = (k: string): string | undefined => (/^p\d+$/.test(k) ? String(Math.round((purse * Number(k.slice(1))) / 100)) : undefined);
      const once = (s: string): string => s.replace(/\{(\w+)\}/g, (all, k: string) => more[k] ?? words[k] ?? part(k) ?? all);
      const text = (s: string): string => once(once(s));
      // Silver is counted in purses only where it is given: in what a rule does, not what it asks.
      const go = <U>(x: U, given: boolean): U => {
        if (typeof x === 'string') return text(x) as U;
        if (Array.isArray(x)) return x.map((y) => go(y, given)) as U;
        if (x && typeof x === 'object') {
          const out: Record<string, unknown> = {};
          for (const [k, y] of Object.entries(x)) out[k] = given && k === 'gold' && typeof y === 'number' ? Math.round(purse * y) : go(y, k === 'do' || (given && k !== 'if'));
          return out as U;
        }
        return x;
      };
      return go(v, false);
    };
    plan = { def, id, name: how === 'way' ? `The ${first} ${second}` : def.first[0], rooms, order, level, fill };
  }
  mine.set(key, plan);
  return plan;
}

/** A room under the ground, by its number (see VaultPlan). */
export function vaultRoom(c: Content, X: number, Y: number, k: number): RoomDef | undefined {
  const plan = planUnder(c, X, Y);
  if (!plan?.rooms[k]) return undefined;
  const { def } = plan;
  if (!def.below) throw new Error(`${vaultRoomId(X, Y, k)} was wanted before what is under the ground had come`);
  const { below } = def;
  const piece = below.rooms[plan.rooms[k]];
  const outside = roomOf(c, wildId(X, Y));
  const above = def.way ? outside : roomOf(c, cryptId(X, Y));
  const way = above?.doors?.find((d) => d.to === vaultRoomId(X, Y, 0));
  if (!above || !way) return undefined;
  const id = vaultRoomId(X, Y, k);
  // Who is down here, by how hard the country over it is.
  const spawns = (piece.spawns ?? []).filter((s) => plan.level >= (s.from ?? 0) && plan.level <= (s.upTo ?? Infinity));
  const place = plan.order.indexOf(k);
  const [top, last] = [place === 0, place === plan.order.length - 1];
  const next = last ? '' : vaultRoomId(X, Y, plan.order[place + 1]);
  const prev = top ? above.id : vaultRoomId(X, Y, plan.order[place - 1]);
  const fill = <T>(v: T): T => plan.fill(v, { room: id, next, prev });
  // Whatever rises here is as tough as what lives in the country over it.
  const levelled = (list: Effect[]): Effect[] => list.map((e) => ('spawn' in e ? { level: plan.level, ...e } : 'chance' in e ? { ...e, do: levelled(e.do) } : e));
  const f = c.frontier!;
  const up = top
    ? { to: above.id, x: Math.round((way.x0 + way.x1) / 2), y: way.y1 + 7, dir: 'down' as const }
    : { to: prev, x: RETURN[0], y: RETURN[1], dir: 'left' as const };
  const doors: DoorDef[] = [{ x0: UP[0], y0: UP[1], x1: UP[2], y1: UP[3], ...up, out: true }];
  if (!last) doors.push({ x0: DOWN[0], y0: DOWN[1], x1: DOWN[2], y1: DOWN[3], to: next, x: ARRIVE[0], y: ARRIVE[1], dir: 'right', ...(piece.on ? fill(piece.on) : {}) });
  // A second way out, into the open air: it comes out where the country has the other end of it.
  const hole = def.outlet?.piece === plan.rooms[k] && outside?.doors?.find((d) => d.to === id);
  if (outside && hole) doors.push({ x0: def.outlet!.x - 8, y0: UP[1], x1: def.outlet!.x + 8, y1: UP[3], to: outside.id, x: Math.round((hole.x0 + hole.x1) / 2), y: hole.y1 + 7, dir: 'down', if: fill(def.outlet!.open) });
  const things: ThingDef[] = [
    { id: 'up', nouns: ['arch'], x: UP_X, y: 108, reach: 400, look: top && def.way ? 'The way back up, to the snow and the sky.' : 'The way back up.' },
    // The way on down, offered as a button; where it is shut, trying it says why.
    ...(last ? [] : [{ id: 'down', nouns: ['passage'], x: DOWN_X, y: 108, reach: 400, look: 'The way on, deeper.', try: ['go deeper'] } as ThingDef]),
    ...fill(piece.things ?? []),
  ];
  const rules: Rule[] = [
    // Nothing down here can be read or looked over without a light.
    { on: ['read', 'read *', 'look *', 'count', 'count *'], if: [{ lit: false }], do: [{ say: 'You cannot see your hand in front of your face, let alone that.' }] },
    ...fill(piece.rules ?? []).map((r) => ({ ...r, do: levelled(r.do) })),
    // Asking for the way on while it is shut says why, wherever the player stands.
    ...(piece.on?.if && piece.on.locked ? [{ on: ['enter passage'], if: [{ any: fill(piece.on.if).map((c): Cond => ({ not: c })) }], do: [{ say: fill(piece.on.locked) }] } as Rule] : []),
    // The first time anybody stands here, and the first time anybody can see it, it is worth something, and worth telling.
    { enter: true, if: [{ not: { flag: `seen.${id}` } }], do: [{ set: `seen.${id}` }, { score: top ? 2 : 1, id: `seen.${id}` }] },
    ...(last ? [{ enter: true, if: [{ not: { flag: `${plan.id}.bottom` } }], do: [{ set: `${plan.id}.bottom` }, { add: 'vaults.bottomed', n: 1 }, { score: 4, id: `${plan.id}.bottom` }] } as Rule] : []),
    { enter: true, if: [{ lit: true }, { not: { flag: `told.${id}` } }], do: [{ set: `told.${id}` }, { cmd: 'look' }] },
    ...fill(below.rules ?? []),
    { on: ['enter undercroft', 'enter sky', 'climb undercroft'], do: last ? [{ say: 'This is as far down as it goes.' }] : [{ cmd: 'enter passage' }] },
    { on: ['climb', 'climb arch'], do: [{ say: last ? 'This is as far down as it goes. The way back up is behind you.' : 'The way back up is behind you; the way on down is ahead.' }] },
  ];
  // The vault's own dice, and this room's: walls and floors of its own, and a few things about.
  const vs = Math.floor(stream(mix(X, Y, f.seed, 7741))() * 9973);
  const dice = stream(mix(X, Y, f.seed, 7759 + k * 31));
  const layers = [...fill(piece.layers), ...(below.over ?? [])].map((l): LayerDef => {
    const seed = (typeof l.seed === 'number' ? l.seed : 0) + vs * 8 + k;
    // A mine's timbers are set where each gang set them.
    const pts = l.t === 'minewall' && Array.isArray(l.pts) ? [(l.pts[0] as number[]).map((x) => x + Math.round((dice() - 0.5) * 18))] : l.pts;
    return { ...l, seed, ...(pts ? { pts } : {}) };
  });
  const props: PropDef[] = [{ ...(piece.up ?? below.ends.up), x: UP_X, y: FLOOR }, ...(last ? [] : [{ ...(piece.down ?? below.ends.down), x: DOWN_X, y: FLOOR }]), ...fill(piece.props)];
  const zoned = [...fill(piece.zones ?? []), ...(piece.when ?? []).flatMap((w) => fill(w.props ?? []).map((p) => ({ x0: p.x - (p.w ?? 30) / 2, x1: p.x + (p.w ?? 30) / 2, y0: p.y - 4, y1: p.y + 4 })))];
  props.push(...dress(piece.dry ? { ...below, dress: below.dress?.filter((d) => d.prop.t !== 'drip') } : below, dice, props, [...things, ...doors.map((d) => ({ x: (d.x0 + d.x1) / 2, y: d.y0 }))], zoned, fill(spawns)));
  // Now and then, something growing in the dark down here, to be gathered (Content.brew), by dice of its own.
  const under = c.brew?.under;
  const grows = under && c.brew!.plants[under.item] && c.items[under.item];
  const gr = stream(mix(X, Y, f.seed, 7801 + k * 13));
  const standing = [...doors.map((d) => ({ x: (d.x0 + d.x1) / 2, y: d.y1 })), ...fill(spawns), { x: ARRIVE[0], y: ARRIVE[1] }, { x: RETURN[0], y: RETURN[1] }];
  const spot = (roll: () => number): { x: number; y: number } | null => {
    const x = Math.round(80 + roll() * 160);
    const y = Math.round(130 + roll() * 22);
    const taken = [...things, ...standing].some((t) => Math.abs(t.x - x) < 26 && Math.abs(t.y - y) < 14) || props.some((p) => p.y > FLOOR + 6 && Math.abs(p.x - x) < (p.w ?? 20) / 2 + 14 && Math.abs(p.y - y) < 14) || zoned.some((z) => x > z.x0 - 10 && x < z.x1 + 10 && y > z.y0 - 10 && y < z.y1 + 10);
    return taken ? null : { x, y };
  };
  if (grows && gr() < under!.chance) {
    const plant = c.brew!.plants[under!.item];
    for (let n = 0; n < 12; n++) {
      const at = spot(gr);
      if (!at) continue;
      const { x, y } = at;
      things.push({ id: `grow.${under!.item}`, nouns: grows.nouns, x, y, reach: 26, icon: plant.icon, take: under!.item, takeSay: plant.took, look: plantLook(plant, mix(X, Y, k, 7803), mix(X, Y, k, 7807)), regrow: c.brew!.regrow });
      break;
    }
  }
  // Nearer to hand than anything in the walls, so first to be meant by its name.
  things.unshift(...lieUnder(c, def.id, X, Y, k, spot));
  return {
    id,
    name: def.way || def.land ? plan.name : above.name,
    music: def.music ?? f.under,
    dark: true,
    ...(piece.bright ? { bright: fill(piece.bright) } : {}),
    look: fill(piece.look),
    ...(piece.hums ? { hums: fill(piece.hums) } : {}),
    ...(piece.lookWhen ? { lookWhen: fill(piece.lookWhen) } : {}),
    scene: {
      kind: 'indoor', walkTop: FLOOR + 8, ambient: 0.3, grounds: [ARRIVE, RETURN],
      layers,
      props,
      ...(piece.when ? { when: fill(piece.when) } : {}),
      lights: [{ x: 160, y: 126, r: 90, i: 0.5, kind: 'warm' }, ...fill(piece.lights ?? [])],
    },
    doors,
    things,
    zones: fill(piece.zones ?? []),
    spawns: fill(spawns).map((s) => ({ ...s, id: `${id}:${s.id}`, level: s.level ?? plan.level })),
    rules,
  };
}

/**
 * A few things to dress a room with, from its kind's list, by the room's dice: each put where it
 * clears everything else the room has (its props, its things, its ways through, its zones, where
 * anything stands up, and where the player comes in), or left out.
 */
function dress(def: VaultBelow, dice: () => number, props: PropDef[], spots: { x: number; y: number }[], zones: { x0: number; x1: number; y0: number; y1: number }[], spawns: { x: number; y: number }[]): PropDef[] {
  const list = def.dress ?? [];
  if (!list.length) return [];
  const out: PropDef[] = [];
  const want = 2 + Math.floor(dice() * 2);
  const used = new Set<number>();
  // Whatever stands against the back wall, as a span of it; and the things to keep clear of on the floor.
  const wallBusy = (x: number, w: number): boolean =>
    [...props, ...out].some((p) => p.y <= FLOOR + 6 && Math.abs(p.x - x) < w + (p.w ?? 24) / 2 + 6) || spots.some((t) => t.y <= 112 && Math.abs(t.x - x) < w + 10) || Math.abs(x - UP_X) < w + 26 || Math.abs(x - DOWN_X) < w + 26;
  const floorBusy = (x: number, y: number, w: number): boolean =>
    [...props, ...out].some((p) => p.y > FLOOR + 6 && Math.abs(p.x - x) < w + (p.w ?? 20) / 2 + 4 && Math.abs(p.y - y) < 14) ||
    [...spots, ...spawns, { x: ARRIVE[0], y: ARRIVE[1] }, { x: RETURN[0], y: RETURN[1] }].some((t) => Math.abs(t.x - x) < w + 16 && Math.abs(t.y - y) < 14) ||
    zones.some((z) => x + w > z.x0 - 6 && x - w < z.x1 + 6 && y > z.y0 - 8 && y < z.y1 + 8);
  for (let n = 0; n < want * 3 && out.length < want; n++) {
    const pick = Math.floor(dice() * list.length);
    if (used.has(pick)) continue;
    const d = list[pick];
    for (let tries = 0; tries < 14; tries++) {
      const x = Math.round(70 + dice() * 180);
      const y = d.at === 'floor' ? Math.round(118 + dice() * 40) : FLOOR;
      const roofBusy = d.at === 'roof' && out.some((p) => p.t === d.prop.t && Math.abs(p.x - x) < 50);
      if (d.at === 'floor' ? floorBusy(x, y, d.w) : d.at === 'wall' ? wallBusy(x, d.w) : roofBusy) continue;
      out.push({ ...d.prop, x, y, seed: (d.prop.seed ?? 0) + Math.floor(dice() * 97) } as PropDef);
      used.add(pick);
      break;
    }
  }
  return out;
}
