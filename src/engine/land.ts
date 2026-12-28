// The lie of the land (Content.land): how high the country is everywhere, where its rivers run, and
// so what can be seen from any one place in it. It is one country: the hill to the north of a place
// is the place to the north, and from the top of it the first place is to be seen to the south.
//
// Heights come from the cell's position alone and never change; so do the rivers. The picture
// (vista.ts), the words (outlook.ts) and the map all ask the same country, and cannot disagree.
//
// A height of 1 is as high as the hero's eye is from the ground, as the picture has it; the country
// is drawn a good deal steeper than it would be, as country in pictures is.

import { countryAt, depthOf, edgeOf, homes, kindAt, onDeadRoad, openingAt, wildId, type Side } from './frontier';
import { iceHole } from './wildlife';
import { hash2, mix, vnoise } from './noise';
import type { Content, LayerDef, PropDef, RoomDef } from './types';

/** How far off, in cells, the country is drawn; beyond it are the mountains. */
export const SIGHT = 8;
/** One side of a cell's middle to the other in the picture, one cell off: what `far` props are placed by too. */
export const FOCAL = 120;
/** How far down the picture a height of 1 is, one cell off. */
export const DROP = 18;

const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const SIDES = ['n', 's', 'e', 'w'] as Side[];
const key = (X: number, Y: number): number => (X + 512) * 1024 + Y + 512;

interface Lie {
  high: Map<number, number>;
  path: Map<number, [number, number][]>;
  river: Map<number, River | null>;
}
const lies = new WeakMap<Content, Lie>();
const lieOf = (c: Content): Lie => {
  let l = lies.get(c);
  if (!l) lies.set(c, (l = { high: new Map(), path: new Map(), river: new Map() }));
  return l;
};
function keep<T>(m: Map<number, T>, X: number, Y: number, make: () => T): T {
  const k = key(X, Y);
  let v = m.get(k);
  if (v === undefined) m.set(k, (v = make()));
  return v;
}

/** What a cell is to the eye: its kind, or 'valley' for the valley and anywhere made by hand. */
export const lies_ = (c: Content, X: number, Y: number): string => kindAt(c, X, Y) ?? 'valley';

/** How high the middle of a cell stands, from about -3 to about 5. */
export function heightAt(c: Content, X: number, Y: number): number {
  return keep(lieOf(c).high, X, Y, () => {
    const d = c.land!;
    const seed = c.frontier!.seed;
    const kind = lies_(c, X, Y);
    // Long swells, with ridges lying across them.
    const swell = (vnoise(X * 0.21 + 40, Y * 0.21 + 40, seed + 61) - 0.5) * 4;
    const fold = (1 - Math.abs(2 * vnoise(X * 0.33 + 40, Y * 0.47 + 40, seed + 62) - 1) - 0.5) * 2.6;
    let h = swell + fold + (hash2(X, Y, seed + 63) - 0.5) * 0.8;
    if (kind === 'valley') return -1.6 + 0.25 * h + 0.3 * Math.max(Math.abs(X), Math.abs(Y));
    h += d.rise[kind] ?? 0;
    // Where the place's own words say how it lies, that is how it lies.
    const says = openingAt(c, X, Y);
    for (const [re, by] of d.lies) if (re.test(says)) h = by > 0 ? Math.max(h + by * 0.5, by) : Math.min(h + by * 0.5, by);
    return Math.max(-3, Math.min(5, h));
  });
}

/** Is there a way over the ground between two neighbours, for water? */
const open = (c: Content, X: number, Y: number, s: Side): boolean => {
  const [x, y] = [X + STEP[s][0], Y + STEP[s][1]];
  const k = kindAt(c, x, y);
  return edgeOf(c, X, Y, s) === 'open' && !!k && k !== 'valley' && k !== 'pass' && k !== 'mere' && k !== 'shrine' && k !== 'camp' && k !== 'steading' && depthOf(c, x, y) > 0 && !onDeadRoad(c, x, y);
};

/** The cells a mere's river comes down to it by, the mere first and its spring last: up from the mere, always by the highest way. */
function upFrom(c: Content, X: number, Y: number): [number, number][] {
  return keep(lieOf(c).path, X, Y, () => {
    if (kindAt(c, X, Y) !== 'mere' || mix(X, Y, c.frontier!.seed, 6101) % 100 >= 72) return [];
    const path: [number, number][] = [[X, Y]];
    for (let [x, y] = [X, Y]; path.length < 8; ) {
      const next = SIDES.filter((s) => open(c, x, y, s))
        .map((s): [number, number] => [x + STEP[s][0], y + STEP[s][1]])
        .filter(([u, v]) => !path.some(([a, b], i) => i < path.length - 1 && Math.abs(a - u) + Math.abs(b - v) < 2) && !path.some(([a, b]) => a === u && b === v))
        .sort((a, b) => heightAt(c, ...b) - heightAt(c, ...a))[0];
      if (!next) break;
      path.push(next);
      [x, y] = next;
      if (path.length > 3 && kindAt(c, x, y) === 'crags') break;
    }
    return path.length > 2 ? path : [];
  });
}

export interface River {
  /** The mere it runs down to: which river it is. */
  mere: [number, number];
  /** Which way it comes from here, and which way it goes. */
  from?: Side;
  to?: Side;
  /** How many places on, that way, the mere is, and the spring the other. */
  down: number;
  up: number;
  cells: [number, number][];
}
const sideTo = ([x, y]: [number, number], [u, v]: [number, number]): Side => (u > x ? 'e' : u < x ? 'w' : v > y ? 's' : 'n');

/** The river that runs through a cell, if one does. Where two would, only the one with the better claim runs at all. */
export function riverAt(c: Content, X: number, Y: number): River | null {
  if (!c.land || !kindAt(c, X, Y)) return null;
  return keep(lieOf(c).river, X, Y, () => {
    const claim = (m: [number, number]): number => mix(m[0], m[1], c.frontier!.seed, 6107);
    const near = (x: number, y: number): [number, number][][] => {
      const out: [number, number][][] = [];
      for (let u = x - 8; u <= x + 8; u++) for (let v = y - 8; v <= y + 8; v++) if (Math.abs(u - x) + Math.abs(v - y) < 8 && upFrom(c, u, v).some(([a, b]) => a === x && b === y)) out.push(upFrom(c, u, v));
      return out;
    };
    const best = near(X, Y).sort((a, b) => claim(b[0]) - claim(a[0]))[0];
    if (!best) return null;
    if (best.some(([x, y]) => near(x, y).some((r) => claim(r[0]) > claim(best[0])))) return null;
    const i = best.findIndex(([x, y]) => x === X && y === Y);
    return { mere: best[0], cells: best, down: i, up: best.length - 1 - i, ...(i > 0 ? { to: sideTo(best[i], best[i - 1]) } : {}), ...(i < best.length - 1 ? { from: sideTo(best[i], best[i + 1]) } : {}) };
  });
}

/** Where a river crosses from a cell to its neighbour, along the side they share, from -0.5 to 0.5: near the middle, where nothing stands. */
export function fordAt(c: Content, X: number, Y: number, side: Side): number {
  const [ax, ay] = side === 'w' || side === 'n' ? [X + STEP[side][0], Y + STEP[side][1]] : [X, Y];
  return ((mix(ax, ay, c.frontier!.seed, side === 'e' || side === 'w' ? 6113 : 6121) % 100) / 100 - 0.5) * 0.16;
}

/** What a river's beginning is: warm water, a waterfall, or a spring like any other. */
export function sourceOf(c: Content, r: River): 'hot' | 'fall' | 'spring' {
  const [X, Y] = r.cells[r.cells.length - 1];
  return kindAt(c, X, Y) === 'crags' ? 'fall' : mix(X, Y, c.frontier!.seed, 6151) % 100 < 60 ? 'hot' : 'spring';
}
/** Which part of a river a cell has: its beginning, its end, or its going by. */
export const partOf = (c: Content, r: River): 'through' | 'hot' | 'fall' | 'spring' | 'mouth' => (r.up === 0 ? sourceOf(c, r) : r.down === 0 ? 'mouth' : 'through');


/** Can a cell be climbed to the top of: is it a height, and higher than what is round it? */
export function isTop(c: Content, X: number, Y: number): boolean {
  const h = heightAt(c, X, Y);
  return !!kindAt(c, X, Y) && kindAt(c, X, Y) !== 'valley' && h >= 1.3 && SIDES.filter((s) => heightAt(c, X + STEP[s][0], Y + STEP[s][1]) < h - 0.15).length >= 3;
}


// --- What is to be seen from a place --------------------------------------------------------------

/** The country in front of somebody looking north from the middle of a cell, as the picture wants it. */
export interface Prospect {
  X: number;
  Y: number;
  seed: number;
  /** How high the ground is at a point so many cells east of here, and so many north. */
  height(u: number, v: number): number;
  kind(x: number, y: number): string;
  /** Is there rock right here: the wall of a march, and how much of it. */
  wall(u: number, v: number): number;
  river(x: number, y: number): River | null;
  ford(x: number, y: number, s: Side): number;
  lived(x: number, y: number): boolean;
  /** Which country it is (RegionDef.look), where it is one with a look of its own. */
  look(x: number, y: number): string;
}

const ease = (t: number): number => t * t * (3 - 2 * t);

export function prospect(c: Content, X: number, Y: number): Prospect {
  const seed = c.frontier!.seed;
  const here = heightAt(c, X, Y);
  const folk = Object.values(homes(c));
  // The country is asked about a great many times for one picture of it, and a cell at a time.
  const each = <T>(ask: (x: number, y: number) => T): ((x: number, y: number) => T) => {
    const known: (T | undefined)[] = [];
    return (x, y) => {
      const i = (y + 4) * 64 + x + 32;
      const had = known[i];
      return had !== undefined ? had : (known[i] = ask(x, y));
    };
  };
  const high = each((x, y) => heightAt(c, X + x, Y - y));
  const edges = { n: each((x, y) => edgeOf(c, X + x, Y - y, 'n')), s: each((x, y) => edgeOf(c, X + x, Y - y, 's')), e: each((x, y) => edgeOf(c, X + x, Y - y, 'e')), w: each((x, y) => edgeOf(c, X + x, Y - y, 'w')) };
  // A wall stands along the line between two cells, but for a gap in the middle where there is a pass.
  const along = (x: number, y: number, s: Side, t: number): boolean => {
    const e = edges[s](x, y);
    return e === 'wall' || (e === 'pass' && Math.abs(t) > 0.15);
  };
  const wall = (u: number, v: number): number => {
    const x = Math.round(u);
    const y = Math.round(v);
    const du = u - x;
    const dv = v - y;
    let w = 0;
    // The walls of the place itself are drawn as part of it, standing close to; these are the rest, going on from them.
    if (Math.abs(u) < 0.72 && v < 1.2) return 0;
    const ns = 0.5 - Math.abs(dv);
    const ew = 0.5 - Math.abs(du);
    if (ns < 0.17 && along(x, y, dv > 0 ? 'n' : 's', du)) w = 1 - ns / 0.17;
    if (ew < 0.17 && along(x, y, du > 0 ? 'e' : 'w', dv)) w = Math.max(w, 1 - ew / 0.17);
    return w;
  };
  return {
    X, Y, seed, wall,
    height(u, v) {
      const x = Math.floor(u);
      const y = Math.floor(v);
      const a = ease(u - x);
      const b = ease(v - y);
      const low = high(x, y) * (1 - a) + high(x + 1, y) * a;
      const top = high(x, y + 1) * (1 - a) + high(x + 1, y + 1) * a;
      const rough = (vnoise((X + u) * 2.3 + 90, (Y - v) * 2.3 + 90, seed + 71) - 0.5) * 0.9 + (vnoise((X + u) * 6 + 90, (Y - v) * 6 + 90, seed + 72) - 0.5) * 0.3;
      // The ground the picture itself stands on is as level as it is walked on.
      const off = Math.max(0, Math.min(1, (Math.hypot(u * 0.6, v) - 0.55) / 0.5));
      return here + (low * (1 - b) + top * b + rough - here) * off;
    },
    kind: each((x, y) => lies_(c, X + x, Y - y)),
    river: each((x, y) => riverAt(c, X + x, Y - y)),
    ford: (x, y, s) => fordAt(c, X + x, Y - y, s),
    look: each((x, y) => countryAt(c, X + x, Y - y)?.look ?? ''),
    lived: (x, y) => folk.some(([a, b]) => a === X + x && b === Y - y),
  };
}

/** What lies on the ground in a place, underfoot, which the picture draws and the words tell. */
export type Ground = 'smooth' | 'ribbed' | 'drifts' | 'heath' | 'litter' | 'stones' | 'crust' | 'ash' | 'cinders' | 'moor' | 'floor';
export function groundOf(c: Content, X: number, Y: number): Ground {
  const kind = lies_(c, X, Y);
  const all = countryAt(c, X, Y)?.ground?.[kind] ?? c.land!.ground[kind] ?? ['smooth'];
  // No two neighbours along a walk alike, where there is a choice.
  return all[(((X + 2 * Y) % all.length) + all.length) % all.length] as Ground;
}

/** What trees stand in a place: as its own words have them, or else as the country thereabouts does. */
export type Stand = 'firs' | 'young' | 'old' | 'thin' | 'birch' | 'burnt' | 'dead';
export function standOf(c: Content, X: number, Y: number): Stand {
  const d = c.land!;
  const kind = lies_(c, X, Y);
  const says = openingAt(c, X, Y);
  if (kind !== 'valley') for (const [re, stand] of d.stands) if (re.test(says)) return stand as Stand;
  const g = vnoise(X * 0.4 + 70, Y * 0.4 + 70, c.frontier!.seed + 81);
  const look = countryAt(c, X, Y)?.look;
  if (look === 'black') return 'burnt';
  if (kind === 'deadwood') return g > 0.58 ? 'burnt' : 'dead';
  return g > (look === 'broken' ? 0.36 : look === 'tall' ? 0.8 : 0.6) && kind !== 'valley' ? 'birch' : 'firs';
}

/** The country to be seen from each place made so far, for the layer that draws it to ask for by name: a picture is only data, and this is not. */
const views = new Map<string, () => Prospect>();
export const viewFrom = (name: string): Prospect | undefined => views.get(name)?.();

/** The country as it is, in place of a skyline made up for each place by itself: the last of what is done to a place made. */
export function landPass(c: Content, X: number, Y: number, def: RoomDef): RoomDef {
  if (!c.land || def.scene.kind !== 'outdoor') return def;
  const kind = lies_(c, X, Y);
  const hz = def.scene.horizon ?? 60;
  const ground = groundOf(c, X, Y);
  const stand = standOf(c, X, Y);
  const seed = mix(X, Y, c.frontier!.seed, 6131);
  const river = riverAt(c, X, Y);
  const part = river && partOf(c, river);
  const crag = def.scene.props.filter((p) => p.t === 'crag').sort((a, b) => (b.h ?? 0) - (a.h ?? 0))[0];
  // Where it begins: at the foot of a crag it falls down, or in the open, in a pool.
  const start: [number, number] | undefined = part === 'fall' && crag ? [crag.x, crag.y + 3] : part === 'fall' || part === 'hot' || part === 'spring' ? [150 + (seed % 21), def.scene.walkTop + 22] : undefined;
  const from = `${c.frontier!.seed} ${X},${Y}`;
  views.set(from, () => prospect(c, X, Y));
  const view: LayerDef[] = [{ t: 'land', from }];
  const look = countryAt(c, X, Y)?.look;
  const own: LayerDef[] = [{ t: WASTE.includes(ground) ? 'waste' : 'ground', v: ground, seed: seed % 900, wood: kind === 'pines' || kind === 'deadwood' }];
  if (river) own.push({ t: 'stream', seed: seed % 900, pts: courseOf(c, X, Y, river, def.scene.walkTop, start) });
  const layers: LayerDef[] = [];
  for (const l of def.scene.layers) {
    if (l.t === 'mountains' || l.t === 'treeline') continue;
    // Nobody treads a path beside a river that bears: they walk on the river.
    if (l.t === 'path' && (river || (look === 'broken' && kind === 'mere'))) continue;
    // (Among the meres it is nearly all ice, and there is no need of a tarn as well.)
    if (l.t === 'ice' && look === 'broken') continue;
    layers.push(l.t === 'sky' ? { ...l, over: 1 + (seed % 97) } : l);
    // One range of mountains, a long way off, that goes slowly by as the country is crossed.
    if (l.t === 'sky') layers.push({ t: 'mountains', base: hz + 3, height: Math.max(34, Math.min(62, 46 - Y)), seed: 415, far: true, slide: X * 17 });
    if (l.t === 'sky' && look === 'black') layers.push({ t: 'fumes', seed: seed % 900 });
    if (l.t === 'snow') layers.push(...view, ...own);
    if (l.t === 'snow' && look) layers.push(...over(look, kind, seed));
  }
  const things = (def.things ?? []).filter((t) => !river || t.id !== 'path');
  const props = def.scene.props.flatMap((p) => dress(p, stand, seed, kind, look));
  const when = [...(def.scene.when ?? [])];
  const w = c.land.words;
  if (river) things.push({ id: 'stream', nouns: ['river'], x: 160, y: 138, reach: 400, look: w.say.river, try: ['follow the river'] });
  // What the ground does in a country with a fire under it: it is in every picture there.
  const says = (id: string, noun: string, look: string): void => {
    if (!things.some((t) => t.nouns.includes(noun))) things.push({ id, nouns: [noun], x: 160, y: def.scene.walkTop + 6, reach: 400, look });
  };
  if (look === 'black') says('fumes', 'smoke', w.say.fumes);
  if (look === 'black' && ground === 'cinders') says('cracks', 'chink', w.say.cracks);
  const rules = [...(def.rules ?? [])];
  // Water enough to fish, where it is on its way through: a hole can be cut in the ice of a river as in a mere's.
  if (part === 'through' && c.wildlife && !things.some((t) => t.id === 'hole')) {
    const [x, y] = midOf(X, Y);
    const hole = iceHole(c.wildlife, def.id, x, y);
    things.push(hole.thing);
    when.push(...hole.when);
    rules.unshift(...hole.rules);
  }
  if (part === 'hot' && start) {
    props.push({ t: 'hotspring', x: start[0], y: start[1], seed: seed % 900 });
    const moss = c.brew?.plants.moss && c.items.moss;
    things.push({ id: 'hotspring', nouns: ['tarn', 'water'], x: start[0], y: start[1], reach: 400, look: w.say.hot, try: ['bathe in the spring'] });
    if (moss && !things.some((t) => t.take === 'moss')) things.push({ id: 'grow.moss', nouns: moss.nouns, x: start[0] + 30, y: start[1] + 3, reach: 30, icon: c.brew!.plants.moss.icon, take: 'moss', takeSay: c.brew!.plants.moss.took, look: w.say.moss, regrow: c.brew!.regrow });
  }
  if (part === 'fall' && start && crag) {
    const fall: PropDef = { t: 'icefall', x: crag.x, y: crag.y + 1, h: Math.round((crag.h ?? 40) * 0.94), w: Math.round((crag.w ?? 50) * 0.3), seed: seed % 900 };
    when.push({ if: [{ not: { thaw: 1 } }], props: [fall] }, { if: [{ thaw: 1 }], props: [{ ...fall, v: 'run' }] });
    things.push({ id: 'waterfall', nouns: ['waterfall'], x: crag.x, y: crag.y + 2, reach: 400, look: w.say.fall, lookWhen: [{ if: [{ thaw: 1 }], look: w.say.falling }] });
    const rime = c.items.rimeice;
    if (rime && !things.some((t) => t.id === 'fall.rimeice')) things.push({ id: 'fall.rimeice', nouns: rime.nouns, x: crag.x + 12, y: crag.y + 4, reach: 34, icon: 'icicles', take: 'rimeice', takeSay: w.say.tookRime, look: w.say.rime, regrow: 9600, if: [{ not: { thaw: 1 } }] });
  }
  if (isTop(c, X, Y)) things.push({ id: 'rise', nouns: ['height'], x: 160, y: def.scene.walkTop + 2, reach: 400, look: w.rise[(((X + 2 * Y) % w.rise.length) + w.rise.length) % w.rise.length], try: ['climb to the top'] });
  return { ...def, things, ...(rules.length ? { rules } : {}), scene: { ...def.scene, layers, props, ...(when.length ? { when } : {}) } };
}

/** Ground that is drawn by the country's own part (farland.ts). */
const WASTE = ['ash', 'cinders', 'moor', 'floor'];
/** What hangs over a place, or stands behind it, in a country with a look of its own. */
const over = (look: string, kind: string, seed: number): LayerDef[] =>
  look === 'tall' && kind === 'pines' ? [{ t: 'boles', seed: seed % 900, thick: 1 }]
  : look === 'broken' ? [...(kind === 'mere' || kind === 'open' ? [{ t: 'flood', seed: seed % 900, most: kind === 'mere' ? 0.56 : 0.4 }] : []), { t: 'mist', seed: seed % 900 }]
  : [];

/** Where in a place a river has its middle. */
const midOf = (X: number, Y: number): [number, number] => [160 + ((mix(X, Y, 6133) % 21) - 10), 137 + ((mix(X, Y, 6143) % 9) - 4)];

/** The river's way across the picture of a cell, from the side it comes in by to the one it goes out by. */
function courseOf(c: Content, X: number, Y: number, r: River, top: number, start?: [number, number]): number[][] {
  const at = (s: Side): number[] => {
    const f = fordAt(c, X, Y, s);
    return s === 'n' ? [160 + f * 200, top - 2] : s === 's' ? [160 + f * 200, 176] : [s === 'e' ? 328 : -8, 137 + f * 60];
  };
  const mid = start ?? midOf(X, Y);
  return [...(r.from ? [at(r.from)] : []), mid, ...(r.to ? [at(r.to)] : [])];
}

/** A tree as it stands in this wood, drawn otherwise than the common fir but standing in the same place, and as much in the way. */
function dress(p: PropDef, stand: Stand, seed: number, kind: string, look?: string): PropDef[] {
  if (look === 'black' && p.t === 'crag') return [{ ...p, t: 'columns' }];
  if (p.t !== 'pine' && p.t !== 'deadtree') return [p];
  const dice = mix(seed, p.x, p.y);
  // Timber such as there is nowhere nearer home; or none at all.
  if (look === 'tall' && p.t === 'pine' && kind === 'pines') {
    if (p.y > 200) return [{ t: 'bole', x: p.x < 160 ? -4 : 324, y: 214, w: 20 + (dice % 9), seed: p.seed }];
    if (dice % 5 < 2) return [{ t: 'bole', x: p.x, y: p.y, w: 7 + (dice % 5), seed: p.seed }];
    if (dice % 5 === 2) return [{ ...p, v: 'old' }];
  }
  if (look === 'bare') return p.y > 200 ? [{ ...p, t: dice % 3 ? 'heather' : 'outcrop', y: 176, h: 20 + (dice % 17) }] : [];
  if (look === 'black' && p.t === 'pine') p = { ...p, t: 'deadtree' };
  if (p.y > 200) {
    // What frames the picture, close to: not the same two firs everywhere.
    const n = dice % 100;
    if (kind === 'open' || kind === 'crags' || kind === 'mere') {
      if (n < 45) return [];
      if (n < 70) return [{ ...p, t: kind === 'mere' ? 'reeds' : kind === 'open' ? 'heather' : 'outcrop', y: 176, h: 20 + (dice % 17) }];
    } else if (n < 22) return [];
  }
  const v = p.t === 'deadtree' ? (stand === 'burnt' ? 'burnt' : undefined) : stand === 'birch' ? (dice % 3 ? 'birch' : undefined) : stand === 'firs' || stand === 'dead' || stand === 'burnt' ? undefined : stand;
  return [v && !p.v ? { ...p, v } : p];
}

/** Is there a place here of the country's own making, for the words and the map to speak of? */
export const inLand = (c: Content, id: string): [number, number] | null => {
  const m = /^wild_(-?\d+)_(-?\d+)$/.exec(id);
  return c.land && m && id === wildId(Number(m[1]), Number(m[2])) ? [Number(m[1]), Number(m[2])] : null;
};
