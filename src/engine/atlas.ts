// What the map has on it: the country the player knows, and what each place is drawn as. How it is
// drawn is the browser's affair (src/chart.ts, and the inks in src/inks.ts); nothing here needs one.

import { chart, countryAt, depthOf, edgeOf, placeAt, type MapCell } from './frontier';
import { clamp } from './noise';
import { all } from './rules';
import { chartRoads } from './settle';
import type { Sim } from './sim';
import { thawAt } from './thaw';
import type { RegionDef } from './types';

export type Side = 'n' | 's' | 'e' | 'w';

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
