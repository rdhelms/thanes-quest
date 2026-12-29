// What the map has on it: the country the player knows, and what each place is drawn as. How it is
// drawn is the browser's affair (src/chart.ts, and the inks in src/inks.ts); nothing here needs one.

import { cellOf, countryAt, crossingAt, depthOf, edgeOf, handAt, kindAt, parseWild, placeAt, roomOf, sights, STEP, wildId } from './frontier';
import { greatAt, greatHands, shapeOf } from './greats';
import { holds, houseName } from './home';
import { clamp } from './noise';
import { inLand } from './land';
import { overlook } from './outlook';
import { all } from './rules';
import { beside, chartRoads } from './settle';
import type { Sim } from './sim';
import { thawAt } from './thaw';
import type { Content, RegionDef } from './types';

export type Side = 'n' | 's' | 'e' | 'w';

export interface MapCell {
  x: number;
  y: number;
  /** Empty for a place known of but not yet walked. */
  mark: string;
  name: string;
  here: boolean;
  /** Somewhere the player has been asked to go. */
  goal?: boolean;
  /** A place with a name of its own: made by hand, or where one of the hand-written sights stands. */
  named?: boolean;
  /** Not walked to yet, but seen from the top of a hill. */
  spied?: boolean;
  /** Who has come to live there, since the winter. */
  folk?: string;
}

const MARKS: Record<string, string> = { pines: 'wood', deadwood: 'dead', crags: 'crag', ruin: 'stone', pass: 'crag', camp: 'open' };

/** On the map: what has been seen from the tops that have been climbed, and not walked to yet. */
function spied(c: Content, flags: Record<string, unknown>, cells: Map<string, MapCell>): void {
  for (const k of Object.keys(flags)) {
    const at = k.startsWith('spy.') && flags[k] ? inLand(c, k.slice(4)) : null;
    if (!at) continue;
    const from = flags[k];
    for (const [x, y] of typeof from === 'number' && greatHands.seen ? greatHands.seen(c, ...at, from) : overlook(c, ...at)) {
      const kind = kindAt(c, x, y);
      const was = cells.get(`${x},${y}`);
      if (!kind || kind === 'valley' || was?.mark) continue;
      cells.set(`${x},${y}`, { ...(was ?? { x, y, name: '', here: false }), mark: MARKS[kind] ?? kind, spied: true });
    }
  }
  // And the great landmarks, from as far off as they were made out.
  for (const k of Object.keys(flags)) {
    const at = k.startsWith('far.') && flags[k] ? inLand(c, k.slice(4)) : null;
    const g = at && greatAt(c, ...at);
    const was = g && cells.get(at.join(','));
    if (g && (!was?.mark || was.spied)) cells.set(at.join(','), { ...(was ?? { x: at[0], y: at[1], here: false }), name: g.def.far, mark: `great.${shapeOf(g)}`, spied: true });
  }
}

/** The map as the player knows it: everywhere visited, and the unvisited places those lead to. */
export function chart(c: Content, flags: Record<string, unknown>, here: string): MapCell[] {
  const at = cellOf(c, here);
  const cells = new Map<string, MapCell>();
  const key = (x: number, y: number): string => `${x},${y}`;
  const visited = new Set<string>([c.start.room]);
  for (const k of Object.keys(flags)) if (k.startsWith('seen.') && flags[k]) visited.add(k.slice(5));
  // Wherever you are standing, you have plainly been.
  if (at) visited.add(handAt(c, at[0], at[1]) ?? wildId(at[0], at[1]));
  const outdoors = [...visited].filter((id) => (c.frontier?.grid[id] ?? parseWild(id)) && roomOf(c, id));
  for (const id of outdoors) {
    const def = roomOf(c, id)!;
    const [x, y] = (c.frontier?.grid[id] ?? parseWild(id))!;
    cells.set(key(x, y), { x, y, mark: def.mark ?? 'open', name: def.name, here: false });
    if (c.frontier?.grid[id] || sights(c).has(id) || crossingAt(c, x, y) || greatAt(c, x, y)) cells.get(key(x, y))!.named = true;
  }
  for (const id of outdoors) {
    const [x, y] = (c.frontier?.grid[id] ?? parseWild(id))!;
    for (const [side, to] of Object.entries(roomOf(c, id)!.exits ?? {}) as [Side, string][]) {
      const k = key(x + STEP[side][0], y + STEP[side][1]);
      if (to && !cells.has(k)) cells.set(k, { x: x + STEP[side][0], y: y + STEP[side][1], mark: '', name: '', here: false });
    }
  }
  spied(c, flags, cells);
  // The player's own hut, under the name they gave it; and their outposts.
  for (const id of holds(flags)) {
    const at = parseWild(id);
    const home = at && cells.get(key(at[0], at[1]));
    if (home) Object.assign(home, { mark: flags[`post.${id}`] ? 'post' : 'home', named: true, name: houseName(c, flags, id) || home.name });
  }
  // The empty places the player has seen could be lived in, by name; and wherever there is smoke at a roof again.
  for (const at of Object.keys(c.settle?.sites ?? {})) {
    const [x, y] = at.split(',').map(Number);
    const cell = cells.get(key(x, y));
    if (cell?.mark && (flags[`told.${wildId(x, y)}`] || flags[`back.${wildId(x, y)}.roof`])) cell.named = true;
  }
  for (const [k, v] of Object.entries(flags)) {
    const lit = /^back\.(wild_.*)\.lit$/.exec(k);
    const at = lit && v ? parseWild(lit[1]) : null;
    const cell = at && cells.get(key(at[0], at[1]));
    if (cell && cell.mark && cell.mark !== 'home') cell.mark = 'lived';
    if (cell && at && flags[`back.${lit![1]}.come`]) cell.folk = c.chars[(cell.mark === 'home' && c.settle ? beside(c.settle, c.settle.sites[at.join(',')]) : c.settle?.sites[at.join(',')])?.who ?? '']?.name;
  }
  // What has been built stands there for good, and is known by name.
  for (const [k, v] of Object.entries(flags)) {
    const cell = k.startsWith('raised.') && cellOf(c, k.slice(7));
    const it = cell && cells.get(key(cell[0], cell[1]));
    if (it && it.mark) Object.assign(it, { mark: `built.${v}`, named: true });
  }
  if (at) {
    const here = cells.get(key(at[0], at[1]));
    if (here) here.here = true;
  }
  // Flags named "goal" or "goal.something" name rooms the player has been sent to; they are shown
  // even before they are found.
  for (const [name, room] of Object.entries(flags)) {
    if ((name !== 'goal' && !name.startsWith('goal.')) || typeof room !== 'string') continue;
    const goal = c.frontier?.grid[room] ?? parseWild(room);
    if (!goal) continue;
    const k = key(goal[0], goal[1]);
    if (!cells.has(k)) cells.set(k, { x: goal[0], y: goal[1], mark: '', name: '', here: false });
    const cell = cells.get(k)!;
    cell.goal = true;
    // You were told its name when you were sent, so the map can say it before you have been.
    cell.name ||= roomOf(c, room)?.name ?? '';
  }
  return [...cells.values()];
}
greatHands.chart = chart;

/** A length of a march's wall along one side of a place: `gap` where a pass goes through it. */
export interface Wall {
  x: number;
  y: number;
  /** Along the top of the place at x, y, or down its left-hand side. */
  way: 'across' | 'down';
  gap: boolean;
}

/** A road or a path through a place, and the sides of it that it goes out by. */
export interface Way {
  x: number;
  y: number;
  sides: Side[];
}

export interface Spot extends MapCell {
  /** How far the thaw has got there: 0 not at all, 1 begun, 2 well on, and in the summer and the autumn too. */
  thaw: number;
  /** Which of the countries beyond the first wall it is in, by its look. */
  land?: RegionDef['look'];
}

export interface Atlas {
  spots: Spot[];
  at: Map<string, Spot>;
  walls: Wall[];
  roads: Way[];
  /** The old paths of the valley, where both ends of a stretch have been walked, and no road has been trodden since. */
  paths: Way[];
  /** Where the player stands. */
  x: number;
  y: number;
  /** The first and the last places known, across and down. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** The countries come to so far, by name, and the place in each that its name is lettered over. */
  lands: { name: string; x: number; y: number }[];
  /** Every roof of the village has a fire under it, not only the one. */
  lit: boolean;
}

export function atlas(sim: Sim): Atlas {
  const c = sim.content;
  const { flags, room } = sim.state;
  const spots: Spot[] = chart(c, flags, room).map((s) => ({ ...s, thaw: s.mark ? Math.min(2, thawAt(sim, placeAt(c, s.x, s.y))) : 0, land: countryAt(c, s.x, s.y)?.look }));
  const at = new Map(spots.map((s) => [`${s.x},${s.y}`, s]));
  const here = spots.find((s) => s.here);
  const walls = new Map<string, Wall>();
  const roads = chartRoads(c, flags);
  const paths = new Map<string, Way>();
  const path = (x: number, y: number, side: Side): void => {
    if (roads.some((r) => r.x === x && r.y === y && r.sides.includes(side))) return;
    const way = paths.get(`${x},${y}`) ?? { x, y, sides: [] };
    way.sides.push(side);
    paths.set(`${x},${y}`, way);
  };
  // A path runs between the places of the valley that the people of it walk to.
  const trodden = (x: number, y: number): boolean => !!at.get(`${x},${y}`)?.mark && depthOf(c, x, y) === 0 && (!!c.frontier?.valley?.roads?.[`${x},${y}`] || !!c.rooms[placeAt(c, x, y)]);
  for (const s of spots) {
    if (!s.mark) continue;
    for (const side of ['n', 's', 'e', 'w'] as const) {
      const e = edgeOf(c, s.x, s.y, side);
      if (e === 'open') continue;
      // The same wall is seen from either side of it.
      const w: Wall = { x: s.x + (side === 'e' ? 1 : 0), y: s.y + (side === 's' ? 1 : 0), way: side === 'n' || side === 's' ? 'across' : 'down', gap: e === 'pass' };
      walls.set(`${w.x},${w.y},${w.way}`, w);
    }
    if (trodden(s.x, s.y))
      for (const [side, x, y] of [['e', s.x + 1, s.y], ['s', s.x, s.y + 1]] as const)
        // (From one pond or wood to the next there is no path of its own: each runs to a place with a name.)
        if (trodden(x, y) && (s.x % 2 === 0 ? s.y % 2 === 0 || side === 's' : side === 'e') && (x % 2 === 0 || y % 2 === 0)) path(s.x, s.y, side), path(x, y, side === 'e' ? 'w' : 'n');
  }
  // A country's name goes where most of what is known of it is.
  const lands = (c.frontier?.countries ?? []).filter((l) => flags[`land.${l.look}`]).flatMap((l) => {
    const mine = spots.filter((s) => s.mark && s.land === l.look);
    const about = (s: Spot): number => mine.filter((o) => Math.max(Math.abs(o.x - s.x), Math.abs(o.y - s.y)) <= 2).length;
    const best = mine.map((s) => ({ s, n: about(s) })).sort((p, q) => q.n - p.n)[0]?.s;
    return best ? [{ name: l.name, x: best.x, y: best.y }] : [];
  });
  const xs = spots.map((s) => s.x);
  const ys = spots.map((s) => s.y);
  return {
    spots, at, walls: [...walls.values()], lands, roads, paths: [...paths.values()],
    x: here?.x ?? 0, y: here?.y ?? 0,
    x0: Math.min(0, ...xs), y0: Math.min(0, ...ys), x1: Math.max(0, ...xs), y1: Math.max(0, ...ys),
    lit: !!c.frontier?.afar?.some((a) => a.v === 'smokes' && all(sim, a.if ?? [])),
  };
}

/** What a place on the map is called, and how far off it is, in words. dx, dy are its offset from where the player stands. */
export function placeName(sim: Sim, a: Atlas, dx: number, dy: number): { name: string; away: string } {
  const s = a.at.get(`${a.x + dx},${a.y + dy}`);
  const folk = s?.folk ? `, ${s.folk}` : '';
  const name = !dx && !dy ? (s ? s.name + folk : sim.room.name) : s?.spied && !s.name ? 'Seen from a height' : s?.mark || s?.goal ? s.name + folk || 'Where you have been sent' : s ? 'Not yet walked' : 'Unknown country';
  const away = [dy < 0 ? `${-dy} north` : dy > 0 ? `${dy} south` : '', dx < 0 ? `${-dx} west` : dx > 0 ? `${dx} east` : ''].filter(Boolean).join(', ');
  return { name, away };
}

/** One place on the map's sheet, in the map's own units. */
export const CELL = { w: 100, h: 76 };

/** What is in view: the point of the sheet at the middle of it, how many pixels a unit takes, and its size in pixels. */
export interface View {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
}

/** The middle of a place, on the sheet. */
export const middle = (x: number, y: number): [number, number] => [(x + 0.5) * CELL.w, (y + 0.5) * CELL.h];
/** Where a point of the sheet is on the screen. */
export const onScreen = (v: View, x: number, y: number): [number, number] => [(x - v.x) * v.z + v.w / 2, (y - v.y) * v.z + v.h / 2];
/** Which place is under a point of the screen. */
export const under = (v: View, px: number, py: number): [number, number] => [Math.floor(((px - v.w / 2) / v.z + v.x) / CELL.w), Math.floor(((py - v.h / 2) / v.z + v.y) / CELL.h)];

/** How much of each side of the view is covered by something else, in pixels. */
export interface Edge {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** The view as the map is opened: filled with the country known, or with all of that in the middle of it, if it is less than a viewful. */
export function framed(v: View, a: Atlas, e: Edge): View {
  const hold = (at: number, lo: number, hi: number, before: number, after: number): number => (hi - lo <= before + after ? (lo + hi + after - before) / 2 : clamp(at, lo + before, hi - after));
  const m = 0.6;
  const [w, h] = [v.w / 2, v.h / 2];
  return { ...v, x: hold(v.x, (a.x0 - m) * CELL.w, (a.x1 + 1 + m) * CELL.w, (w - e.left) / v.z, (w - e.right) / v.z), y: hold(v.y, (a.y0 - m) * CELL.h, (a.y1 + 1 + m) * CELL.h, (h - e.top) / v.z, (h - e.bottom) / v.z) };
}

/** The view as it is moved about: anywhere, so long as a place's breadth of the country known is still clear of what covers the sides. However little is known, it can be moved. */
export function within(v: View, a: Atlas, e: Edge): View {
  const hold = (at: number, lo: number, hi: number, size: number, before: number, after: number, cell: number): number => {
    // The middle of what is not covered, and how far past the country known that may go.
    const off = (before - after) / 2 / v.z;
    const past = Math.max(0, (size - before - after) / 2 / v.z - cell);
    return clamp(at + off, lo - past, hi + past) - off;
  };
  return { ...v, x: hold(v.x, a.x0 * CELL.w, (a.x1 + 1) * CELL.w, v.w, e.left, e.right, CELL.w), y: hold(v.y, a.y0 * CELL.h, (a.y1 + 1) * CELL.h, v.h, e.top, e.bottom, CELL.h) };
}

/** An arrow at the edge of the view, toward a place out of it: where it stands, and which way it points. Null if the place is in view. */
export function pointer(v: View, x: number, y: number, edge: Edge): { x: number; y: number; turn: number } | null {
  const [px, py] = onScreen(v, ...middle(x, y));
  const [l, r, t, b] = [edge.left, v.w - edge.right, edge.top, v.h - edge.bottom];
  if (px >= l && px <= r && py >= t && py <= b) return null;
  // Along the line to it from the middle of what can be seen, as far as the edge.
  const [mx, my] = [(l + r) / 2, (t + b) / 2];
  const k = Math.min((r - l) / 2 / Math.max(1, Math.abs(px - mx)), (b - t) / 2 / Math.max(1, Math.abs(py - my)));
  return { x: mx + (px - mx) * k, y: my + (py - my) * k, turn: Math.atan2(py - my, px - mx) };
}
