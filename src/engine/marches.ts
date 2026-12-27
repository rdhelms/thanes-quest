// EXPERIMENT: the walls of the marches as mountains lie, and not as a ruler draws them.
// Everything comes from one question, which country a cell is in; the walls are wherever that changes.

import { mix, vnoise } from './noise';
import type { Content } from './types';

export type Side = 'n' | 's' | 'e' | 'w';
export const SIDES: Side[] = ['n', 'e', 's', 'w'];
export const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const key = (x: number, y: number): number => (x + 5000) * 10000 + y + 5000;
export const BEYOND = -1;

interface Shape { zone: Map<number, number>; passes: Map<number, Side> | null; far: number }
const shapes = new WeakMap<Content, Shape>();
const shapeOf = (c: Content): Shape => {
  let s = shapes.get(c);
  if (!s) shapes.set(c, (s = { zone: new Map(), passes: null, far: 0 }));
  return s;
};

/** Noise round a circle, so that it meets itself; from -1 to 1. */
const round = (t: number, r: number, seed: number): number => {
  const [a, b] = [Math.cos(t) * r, Math.sin(t) * r];
  const n = (k: number, s: number): number => vnoise(a / k + 50, b / k + 50, seed + s) * 2 - 1;
  return Math.max(-1, Math.min(1, 1.25 * (0.72 * n(6.5, 0) + 0.42 * n(3, 9))));
};

/** How far north the last wall stands: at its gate, just where the gate is; to either side of that, as it likes. */
export function northAt(c: Content, X: number): number {
  const at = c.frontier?.northWall;
  if (at === undefined) return Infinity;
  if (!c.frontier?.marches || Math.abs(X) <= 3) return at;
  const free = Math.min(1, (Math.abs(X) - 3) / 4);
  return at + Math.round(free * (vnoise(X / 5 + 90, 0.5, 71) * 3.4 - 0.9));
}

/** Which country a cell is in: 0 inside the first wall, and so on out; or BEYOND, north of the last wall. */
export function zoneAt(c: Content, X: number, Y: number): number {
  const m = c.frontier?.marches;
  if (!m) return 0;
  const { zone } = shapeOf(c);
  const k = key(X, Y);
  let z = zone.get(k);
  if (z === undefined) zone.set(k, (z = zoned(c, X, Y)));
  return z;
}
/** The first wall's outline is let out in places, by hand, since so much stands along it: how much further out than its ring it runs, along each side. */
const HOME: Record<Side, Record<number, number>> = {
  n: { 3: 1, 4: 1 },
  s: { [-5]: 1, [-4]: 1, 5: -1 },
  e: { [-3]: 1, [-2]: 2, 3: 1, 4: 1, 5: -1 },
  w: { [-2]: 1, [-1]: 1, 0: 1 },
};
function zoned(c: Content, X: number, Y: number): number {
  const z = rawZone(c, X, Y);
  if (z <= 0) return z;
  // No place is all but shut in by the same wall: it goes with the country round it.
  const beside = SIDES.map((s) => rawZone(c, X + STEP[s][0], Y + STEP[s][1])).filter((n) => n > 0);
  const other = beside.find((n) => n !== z && beside.filter((m) => m === n).length >= 3);
  return other ?? (beside.includes(z) ? z : beside[0] ?? z);
}
function rawZone(c: Content, X: number, Y: number): number {
  const f = c.frontier!;
  if (-Y > northAt(c, X)) return BEYOND;
  const rings = f.marches!.rings;
  const ring = Math.max(Math.abs(X), Math.abs(Y));
  if (ring < rings[0]) return 0;
  if (ring === rings[0] && Math.abs(X) === ring && Y === -ring) return 0;
  if (Math.abs(X) !== Math.abs(Y)) {
    const [side, along] = Math.abs(X) > Math.abs(Y) ? [X > 0 ? 'e' : 'w', Y] as const : [Y > 0 ? 's' : 'n', X] as const;
    if (ring <= rings[0] + (HOME[side][along] ?? 0)) return 0;
  }
  const out = c.frontier!.marches!.bulge?.[`${X},${Y}`];
  if (out !== undefined) return out;
  const t = Math.atan2(Y, X);
  const p = 2.8;
  // To the north the walls run up to the last of them, and do not close in short of it.
  const N = Y < 0 ? Y * 0.7 : Y;
  const d = (Math.abs(X) ** p + Math.abs(N) ** p) ** (1 / p);
  for (let k = 1; k < rings.length; k++) {
    const gap = Math.min(rings[k] - rings[k - 1], (rings[k + 1] ?? Infinity) - rings[k]);
    const amp = Math.min(3.4, gap * 0.42);
    // Its corners rounded off, it is let out a little, so as to hold as much country as it did.
    if (d <= rings[k] + 0.5 + rings[k] * 0.05 + amp * round(t, rings[k], 300 + 31 * k)) return k;
  }
  return rings.length;
}

/** The sides of a cell that a wall runs along. */
export const walled = (c: Content, X: number, Y: number): Side[] => SIDES.filter((s) => zoneAt(c, X + STEP[s][0], Y + STEP[s][1]) !== zoneAt(c, X, Y));

/** Every pass through every wall, by the cell on the near side of it, and which way it leads out. */
export function passesOf(c: Content): Map<number, Side> {
  const s = shapeOf(c);
  if (s.passes) return s.passes;
  const m = c.frontier!.marches!;
  const out = (s.passes = new Map<number, Side>());
  const hand = new Set(Object.values(c.frontier!.grid).map(([x, y]) => key(x, y)));
  const n = Math.max(1, m.passes);
  m.rings.forEach((r, k) => {
    const found: Record<Side, [number, number, number][]> = { n: [], s: [], e: [], w: [] };
    const reach = r + 8;
    for (let y = -reach; y <= reach; y++)
      for (let x = -reach; x <= reach; x++) {
        if (zoneAt(c, x, y) !== k || hand.has(key(x, y))) continue;
        // One wall by it, on its outer side, and the same wall and no other on the far side of that.
        const mine = walled(c, x, y);
        if (mine.length !== 1) continue;
        const [dx, dy] = STEP[mine[0]];
        if (zoneAt(c, x + dx, y + dy) !== k + 1 || walled(c, x + dx, y + dy).length !== 1) continue;
        const side = Math.abs(x) >= Math.abs(y) ? (x > 0 ? 'e' : 'w') : y > 0 ? 's' : 'n';
        if (side === mine[0]) found[side].push([x, y, side === 'e' || side === 'w' ? y : x]);
      }
    for (const side of SIDES) {
      const span = 2 * r - 1;
      for (let i = 0; i < n; i++) {
        const lo = -(r - 1) + Math.floor((span * i) / n);
        const hi = -(r - 1) + Math.floor((span * (i + 1)) / n) - 1;
        // As near as can be to where it was when the walls were straight.
        const was = lo + (mix(r, 'nsew'.indexOf(side), i, c.frontier!.seed + 17) % (hi - lo + 1));
        const at = found[side].filter((q) => q[2] >= lo && q[2] <= hi).sort((a, b) => Math.abs(a[2] - was) - Math.abs(b[2] - was) || a[2] - b[2])[0];
        if (at && !(side === 'n' && c.frontier!.northWall === r)) out.set(key(at[0], at[1]), side);
      }
    }
  });
  return out;
}
export const passAt = (c: Content, X: number, Y: number): Side | undefined => (c.frontier?.marches ? passesOf(c).get(key(X, Y)) : undefined);
export const passList = (c: Content): [number, number][] => (c.frontier?.marches ? [...passesOf(c).keys()].map((k) => [Math.floor(k / 10000) - 5000, (k % 10000) - 5000]) : []);
