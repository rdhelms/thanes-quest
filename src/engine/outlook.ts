// The lie of the land, in words (land.ts says how it lies, and vista.ts draws it): what LOOK says
// of the country round about, what a look at the hills or the trees or the river finds, what is to
// be seen from the top of a hill, and the way a river goes for somebody following it.

import { threat } from './combat';
import { warm } from './cold';
import { countryAt, edgeOf, homes, kindAt, nameAt, wayTo, wildId, type MapCell, type Side } from './frontier';
import { greatAt, greatHands, shapeOf } from './greats';
import { practiseOnce } from './growth';
import { SIGHT, groundOf, heightAt, inLand, isTop, lies_, partOf, riverAt, sourceOf, standOf, type River } from './land';
import { mix } from './noise';
import { settled } from './settle';
import type { Sim } from './sim';
import { thawAt } from './thaw';
import type { Content } from './types';
import { skylineLost } from './weather';

const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
const WAY: Record<Side, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
const SIDES = ['n', 'e', 's', 'w'] as Side[];
/** What lies underfoot with little snow on it, or none. */
const BARE = ['ash', 'cinders', 'moor', 'floor'];
const COUNT = ['no', 'one ridge', 'two ridges', 'three ridges', 'four ridges', 'five ridges', 'six ridges', 'seven ridges', 'eight ridges'];

/** Each place has one of a list for its own, and none of the next few along any way through it the same. */
const one = (list: string[], X: number, Y: number, turn = 0): string => list[(((X + 2 * Y + turn) % list.length) + list.length) % list.length];
/** "There is a mere", "there are birches". */
const isAre = (s: string, what: string): string => s.replace('{is}', /^(?!an? (?!few)|one |the |smooth|open|flat|thin|wet).*\b(firs|pines|birches|trunks|walls|stones|crags|trees)\b/.test(what) ? 'there are' : 'there is');
const capital = (s: string): string => s.replace(/^./, (a) => a.toUpperCase());

/** What is to be seen in a cell from another: its name, for somebody who has been there, and otherwise what kind of country it is. */
function seenAs(sim: Sim, X: number, Y: number, turn: number): string {
  const c = sim.content;
  const { seen } = c.land!.words;
  const kind = kindAt(c, X, Y);
  if (kind && kind !== 'valley' && sim.state.flags[`seen.${wildId(X, Y)}`]) return nameAt(c, X, Y).replace(/^The /, 'the ');
  const stand = standOf(c, X, Y);
  const lived = kind === 'steading' && (settled(sim, wildId(X, Y)) || Object.values(homes(c)).some(([x, y]) => x === X && y === Y));
  const as = lived ? 'lived' : kind === 'deadwood' && stand === 'burnt' ? 'burnt' : kind === 'pines' && stand === 'birch' ? 'birch' : kind ?? 'valley';
  const [winter, thaw] = seen[as] ?? seen.valley;
  return one(thaw && thawAt(sim, wildId(X, Y)) ? thaw : winter, X, Y, turn);
}

/** The cells that can be seen one way from a place, as the ground rises and falls between: how many off each is. A wall ends it. */
export function sightline(c: Content, X: number, Y: number, side: Side, far = SIGHT, eye = heightAt(c, X, Y) + 1): { seen: number[]; wall: number } {
  const [dx, dy] = STEP[side];
  const seen: number[] = [];
  let over = -Infinity;
  for (let k = 1; k <= far; k++) {
    if (edgeOf(c, X + dx * (k - 1), Y + dy * (k - 1), side) !== 'open') return { seen, wall: k };
    const slope = (heightAt(c, X + dx * k, Y + dy * k) - eye) / k;
    if (slope > over + 0.03) seen.push(k), (over = slope);
  }
  return { seen, wall: 0 };
}

/** How the ground goes on one side, and what is to be seen there: one sentence, or nothing where a wall stands. */
export function lieOf(sim: Sim, X: number, Y: number, side: Side): string {
  const c = sim.content;
  const w = c.land!.words;
  const { seen, wall } = sightline(c, X, Y, side);
  if (wall === 1) return '';
  const [dx, dy] = STEP[side];
  const rise = heightAt(c, X + dx, Y + dy) - heightAt(c, X, Y);
  const how = rise > 1.3 ? 'steep' : rise > 0.45 ? 'up' : rise > -0.45 ? 'level' : rise > -1.3 ? 'down' : 'drop';
  const turn = 'nesw'.indexOf(side);
  const fill = (s: string, near: string, off = ''): string => isAre(s, near).replaceAll('{way}', WAY[side]).replace('{near}', near).replace('{far}', near).replace('{off}', off);
  const first = fill(one(w.lie[how], X, Y, turn), seenAs(sim, X + dx, Y + dy, 0));
  // The furthest thing that is something else again, and not only the brow of the same hill.
  const kind = lies_(c, X + dx, Y + dy);
  const past = seen.filter((k) => k > 1 && lies_(c, X + dx * k, Y + dy * k) !== kind).at(-1);
  if (wall && wall <= SIGHT && how !== 'steep' && (!past || wall - past > 2)) return fill(first + one(w.wall, X, Y, turn), '', `${COUNT[wall - 1]} off`) + '.';
  if (past) return first + fill(one(w.past, X, Y, turn), seenAs(sim, X + dx * past, Y + dy * past, past), `${COUNT[past]} off`) + '.';
  return first + (how === 'steep' || how === 'up' ? one(w.shut, X, Y, turn) : '.');
}

function riverText(sim: Sim, r: River, X: number, Y: number): string {
  const [ice, water] = sim.content.land!.words.river[partOf(sim.content, r)];
  const list = thawAt(sim) ? water : ice;
  // Along a river, one place after another tells it differently.
  return list[(r.down + mix(...r.mere, 3)) % list.length].replace('{from}', WAY[r.from ?? 'n']).replaceAll('{to}', WAY[r.to ?? 's']);
}

/** LOOK's part for the country round about: how it lies to the north, which is the way the picture looks, and any river here. */
export function landAbout(sim: Sim): string {
  const at = inLand(sim.content, sim.state.room);
  if (!at) return '';
  const r = riverAt(sim.content, ...at);
  return [skylineLost(sim) ? '' : lieOf(sim, ...at, 'n'), r ? riverText(sim, r, ...at) : '', greatHands.about?.(sim) ?? ''].filter(Boolean).join(' ');
}

/** The nearest cell that something is true of, counting outward. */
function nearest(X: number, Y: number, reach: number, ok: (x: number, y: number) => boolean): [number, number] | null {
  let best: [number, number] | null = null;
  for (let dx = -reach; dx <= reach; dx++)
    for (let dy = -reach; dy <= reach; dy++)
      if ((dx || dy) && Math.hypot(dx, dy) <= reach && (!best || Math.hypot(dx, dy) < Math.hypot(...best)) && ok(X + dx, Y + dy)) best = [dx, dy];
  return best;
}

/** The highest ground to be seen from a cell, and how far off: within a few cells, each way. */
function highest(c: Content, X: number, Y: number): [number, number] | null {
  let best: [number, number] | null = null;
  let top = heightAt(c, X, Y) + 0.2;
  for (let dx = -4; dx <= 4; dx++)
    for (let dy = -4; dy <= 4; dy++) {
      const h = heightAt(c, X + dx, Y + dy) - Math.hypot(dx, dy) * 0.12;
      if ((dx || dy) && kindAt(c, X + dx, Y + dy) && h > top) [best, top] = [[dx, dy], h];
    }
  return best;
}

function hillsText(sim: Sim, X: number, Y: number): string {
  const c = sim.content;
  const w = c.land!.words;
  if (skylineLost(sim)) return w.lost;
  const at = highest(c, X, Y);
  const north = lieOf(sim, X, Y, 'n');
  if (!at) return `${one(w.highHere, X, Y)} ${north}`.trim();
  return `${one(w.high, X, Y).replace('{off}', wayTo(...at)).replace('{near}', seenAs(sim, X + at[0], Y + at[1], 1))} ${north}`.trim();
}

function treesText(sim: Sim, X: number, Y: number): string {
  const c = sim.content;
  const w = c.land!.words;
  const any = sim.room.scene.props.some((p) => (p.t === 'pine' || p.t === 'deadtree' || p.t === 'bole') && p.y < 200);
  const wooded = (x: number, y: number): boolean => ['pines', 'deadwood'].includes(kindAt(c, x, y) ?? '');
  const at = skylineLost(sim) ? null : nearest(X, Y, 3, wooded);
  const next = at && seenAs(sim, X + at[0], Y + at[1], 2);
  return [one(w.trees[!any ? 'none' : countryAt(c, X, Y)?.look === 'tall' ? 'great' : standOf(c, X, Y)], X, Y), next ? capital(isAre(one(w.wood, X, Y), next).replace(/\{off\}/i, wayTo(...at!)).replace('{near}', next)) : ''].filter(Boolean).join(' ');
}

function snowText(sim: Sim, X: number, Y: number): string {
  const c = sim.content;
  const w = c.land!.words;
  const thaw = thawAt(sim);
  if (thaw) return one(thaw > 2 ? c.year!.ground[thaw > 3 ? 'autumn' : 'summer'] : w.thawed[thaw - 1], X, Y);
  const h = heightAt(c, X, Y);
  const under = groundOf(c, X, Y);
  // (Ash and moor have no depth to speak of.)
  if (BARE.includes(under)) return one(w.ground[under], X, Y);
  return `${one(w.ground[under], X, Y)} ${one(w.deep[h > 1.4 ? 'high' : h < -1 ? 'low' : 'mid'], X, Y)}`;
}

/** What a river is, looked at: where it comes from, and where it goes. */
export function riverLook(sim: Sim): string {
  const at = inLand(sim.content, sim.state.room);
  const r = at && riverAt(sim.content, ...at);
  if (!r) return '';
  const w = sim.content.land!.words;
  const [a, b] = [r.cells[0], r.cells[r.cells.length - 1]];
  const told = ([x, y]: [number, number]): string => `${sim.state.flags[`seen.${wildId(x, y)}`] ? nameAt(sim.content, x, y).replace(/^The /, 'the ') : w.say[x === a[0] && y === a[1] ? 'mere' : 'hills']}, ${wayTo(x - at[0], y - at[1])}`;
  return `${riverText(sim, r, ...at)} ${w.course[r.up === 0 ? 'source' : r.down === 0 ? 'mouth' : 'through'].replace('{from}', WAY[r.from ?? 'n']).replace('{to}', WAY[r.to ?? 's']).replace('{source}', told(b)).replace('{mouth}', told(a))}`;
}

/** A look at something the whole country has, answered by the country as it lies: hills, trees, the ground. Nothing for anything else. */
export function landLook(sim: Sim, noun: string): string {
  const at = inLand(sim.content, sim.state.room);
  if (!at) return '';
  if (noun === 'mountain') return hillsText(sim, ...at);
  if (noun === 'tree') return treesText(sim, ...at);
  if (noun === 'snow' || noun === 'ground') return snowText(sim, ...at);
  if (noun === 'river') return riverLook(sim);
  return '';
}

/** What is to be seen on one side, for LOOK NORTH and the rest. */
export function landWay(sim: Sim, side: Side): string {
  const at = inLand(sim.content, sim.state.room);
  return !at ? '' : skylineLost(sim) ? sim.content.land!.words.lost : lieOf(sim, ...at, side);
}

// ---------------------------------------------------------------------------------------------
// From the top of a hill

/** Every cell that can be seen from the top of one: nearer than so many cells, with nothing higher between. */
export function overlook(c: Content, X: number, Y: number, reach = 5, up = 2): [number, number][] {
  const eye = heightAt(c, X, Y) + up;
  const out: [number, number][] = [];
  for (let dx = -reach; dx <= reach; dx++)
    for (let dy = -reach; dy <= reach; dy++) {
      const d = Math.hypot(dx, dy);
      if (!d || d > reach + 0.3) continue;
      const slope = (heightAt(c, X + dx, Y + dy) - eye) / d;
      let hid = false;
      let [x, y] = [X, Y];
      const n = Math.ceil(d * 2);
      for (let k = 1; k <= n && !hid; k++) {
        const [u, v] = [Math.round(X + (dx * k) / n), Math.round(Y + (dy * k) / n)];
        if (u === x && v === y) continue;
        // Through a march's wall nothing is seen, whichever way round its corner.
        for (const s of SIDES) if ((s === 'e' ? u > x : s === 'w' ? u < x : s === 's' ? v > y : v < y) && edgeOf(c, x, y, s) !== 'open') hid = true;
        [x, y] = [u, v];
        if (k < n && !(u === X + dx && v === Y + dy) && (heightAt(c, u, v) - eye) / Math.hypot(u - X, v - Y) > slope + 0.25) hid = true;
      }
      if (!hid) out.push([X + dx, Y + dy]);
    }
  return out;
}

const MARKS: Record<string, string> = { pines: 'wood', deadwood: 'dead', crags: 'crag', ruin: 'stone', pass: 'crag', camp: 'open' };

/** On the map: what has been seen from the tops that have been climbed, and not walked to yet. */
export function spied(c: Content, flags: Record<string, unknown>, cells: Map<string, MapCell>): void {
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

/** Go up to the top of the hill here, and say what is to be seen from it. */
function climb(sim: Sim, X: number, Y: number): void {
  const c = sim.content;
  const w = c.land!.words;
  if (!isTop(c, X, Y)) {
    const at = nearest(X, Y, 4, (x, y) => isTop(c, x, y) && overable(c, X, Y, x, y));
    return sim.say(at ? w.say.low.replace('{off}', wayTo(...at)) : w.say.flat);
  }
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(w.say.foes);
  if (skylineLost(sim)) return sim.say(w.say.fog);
  sim.passTime(160);
  const id = wildId(X, Y);
  const out = [w.say.top];
  if (sim.daylight() < 0.35) {
    // By night, whoever keeps a fire in is to be seen by it, and nothing else is.
    const lit = overlook(c, X, Y).filter(([x, y]) => (kindAt(c, x, y) === 'camp' ? sim.kept(wildId(x, y)) : kindAt(c, x, y) === 'steading' && (settled(sim, wildId(x, y)) || Object.values(homes(c)).some(([a, b]) => a === x && b === y))));
    out.push(w.say.night, ...(lit.length ? lit.slice(0, 4).map(([x, y]) => w.say.fires.replace('{off}', wayTo(x - X, y - Y))) : [w.say.noFires]));
  } else {
    out.push(w.say.view, ...SIDES.map((s) => lieOf(sim, X, Y, s)).filter(Boolean), greatHands.spy?.(sim, X, Y) ?? '');
    if (!sim.state.flags[`spy.${id}`]) out.push(w.say.marked);
    sim.state.flags[`spy.${id}`] ??= true;
  }
  practiseOnce(sim, `climb.${id}`, 'tracking', 8);
  sim.say(out.filter(Boolean).join(' '));
}
/** Is one cell on the same side of the marches' walls as another? */
const overable = (c: Content, X: number, Y: number, x: number, y: number): boolean => overlook(c, x, y).some(([a, b]) => a === X && b === Y);

/** The nearest of something that has been seen already: "where is the nearest mere?" */
function nearestKnown(sim: Sim, X: number, Y: number, ok: (kind: string, x: number, y: number) => boolean, named: boolean): string {
  const c = sim.content;
  const w = c.land!.words;
  const known = new Set<string>();
  for (const k of Object.keys(sim.state.flags)) if (k.startsWith('spy.') && sim.state.flags[k]) for (const [x, y] of overlook(c, ...inLand(c, k.slice(4))!)) known.add(`${x},${y}`);
  const at = nearest(X, Y, 12, (x, y) => (known.has(`${x},${y}`) || !!sim.state.flags[`seen.${wildId(x, y)}`]) && ok(kindAt(c, x, y) ?? '', x, y));
  return at ? w.say[named ? 'nearestAs' : 'nearest'].replace('{near}', seenAs(sim, X + at[0], Y + at[1], 0)).replace('{off}', wayTo(...at)) : w.say.unknown;
}

/** Into the hot spring, and out again: warm right through. */
function bathe(sim: Sim): void {
  const w = sim.content.land!.words.say;
  if (sim.rs.actors.some((a) => threat(sim, a))) return sim.say(w.foes);
  sim.passTime(240);
  warm(sim, 100);
  practiseOnce(sim, `bathe.${sim.state.room}`, 'craft', 6);
  sim.say(w.bathe);
}

/** In behind the fall: out of the wind, and to what the water has washed out of the rock, once. */
function behind(sim: Sim, line: string): void {
  const w = sim.content.land!.words.say;
  const fall = sim.things().find((t) => t.id === 'waterfall')!;
  if (!sim.within(fall.x, fall.y, 40)) return sim.approach({ x: fall.x, y: fall.y + 6, d: 30 }, line);
  const key = `fall.${sim.state.room}`;
  const first = !sim.state.flags[key] && !!sim.content.items.ore;
  sim.state.flags[key] = true;
  sim.say([thawAt(sim) ? w.behindWater : w.behindIce, first ? w.behindOre : w.behindNothing].join(' '));
  if (first) sim.give('ore');
  practiseOnce(sim, key, 'tracking', 8);
}

const HILL = '(?:(?:nearest |high |highest |tall |big |steep |next )?(?:ridge|hills?|hilltop|hillside|rise|slope|brow|fell|high ground|height|heights|summit|skyline|horizon|landscape|scenery|countryside|country|lie of the land|land|valley|hollow))';

const CLIMB = new RegExp(`^(?:climb|go|get|walk|head|scramble|hike)\\s+(?:right\\s+)?(?:up\\s+)?(?:on\\s*to\\s+|to\\s+|onto\\s+)?(?:the\\s+)?(?:very\\s+)?(?:(?:top|brow|crest|summit)(?:\\s+of\\s+(?:the|this)\\s+${HILL})?|${HILL})$`);
const climbs = (said: string): boolean => CLIMB.test(said) && /climb|scramble|hike|\bup\b|top|brow|crest|summit/.test(said);
const BATHE = /^(?:bathe|wash|swim|soak|paddle|dip|warm|bath|get|sit|step|climb|take)\b.*\b(?:spring|pool|water|bath|tarn)$|^(?:bathe|swim|soak|wash|paddle|have a bath|take a bath)$/;
/** Does a line a menu offers mean something here, that the parser alone would not know? */
export const landHears = (line: string): boolean => climbs(line) || BATHE.test(line);

/**
 * Lines about the country itself, however they are put: "look at the ridge", "climb the hill",
 * "follow the river down", "what lies to the east", "where is the nearest mere". The way to go is
 * handed back as a line to be carried out; anything answered here comes back as nothing.
 */
export function landLine(sim: Sim, line: string): string | null {
  const at = inLand(sim.content, sim.state.room);
  if (!at) return line;
  const c = sim.content;
  const w = c.land!.words;
  const said = line.toLowerCase().replace(/[.!?]+\s*$/, '').trim();
  const things = (n: string): boolean => sim.things().some((t) => t.nouns.includes(n));
  if (new RegExp(`^(?:look|gaze|stare|peer|x|examine|study|view|watch|see|scan|survey)\\s+(?:out\\s+)?(?:at|over|across|to|toward|towards|along|round|around|up at|down at|down on|up to)?\\s*(?:the\\s+)?${HILL}(?:\\s+(?:round|about|around here|in the distance|ahead|beyond))?$`).test(said) && !(/\bhill$/.test(said) && things('barrow'))) return sim.say(hillsText(sim, ...at)), null;
  if (climbs(said) && !(/\bhill$/.test(said) && things('barrow'))) return climb(sim, ...at), null;
  const asked = /^(?:what(?:'s| is| lies)?|whats)\s+(?:there\s+)?(?:lies\s+)?(?:to|over|in|up|down|out)?\s*(?:the\s+)?(north|south|east|west)$/.exec(said);
  if (asked) return `look ${asked[1]}`;
  const where = /^(?:where(?:'s| is| are)?|find)\s+(?:the\s+|a\s+|an\s+)?(?:nearest|closest|any)\s+(.+)$/.exec(said)?.[1];
  if (where) {
    // What a cell is known by is worth saying, but not for a river that only goes through it.
    const kinds: [RegExp, (kind: string, x: number, y: number) => boolean, true?][] = [
      [/mere|lake|pond|tarn|ice|water/, (k) => k === 'mere'], [/river|stream/, (_, x, y) => !!riverAt(c, x, y), true], [/wood|tree|forest|pine|fir/, (k) => k === 'pines'],
      [/hill|ridge|high|height|summit/, (_, x, y) => isTop(c, x, y), true], [/crag|rock/, (k) => k === 'crags'], [/ruin|tower/, (k) => k === 'ruin'], [/shrine|stones|circle/, (k) => k === 'shrine'], [/hut|house|roof|steading/, (k) => k === 'steading'],
      [/hot spring|waterfall/, (_, x, y) => { const r = riverAt(c, x, y); return !!r && r.up === 0 && sourceOf(c, r) === (/water/.test(where) ? 'fall' : 'hot'); }, true],
    ];
    const asked = [...kinds].reverse().find(([re]) => re.test(where));
    if (asked) return sim.say(nearestKnown(sim, ...at, asked[1], !asked[2])), null;
  }
  const spring = riverAt(c, ...at);
  if (spring && partOf(c, spring) === 'hot' && BATHE.test(said)) return bathe(sim), null;
  if (spring && partOf(c, spring) === 'fall' && /^(?:go|look|get|squeeze|step|walk|climb|crawl|slip|search|hide|peer|see|what(?:'s| is))\s+(?:in\s+|up\s+)?(?:behind|under|through|into|inside|in)\s+(?:the\s+)?(?:frozen\s+)?(?:water|waterfall|falls?|icefall|curtain|ice)$/.test(said)) return behind(sim, line), null;
  const follow = /^(?:(?:follow|go along|walk along|track|trace|go|walk|skate|head)\s+)(?:on\s+)?(up|down)?\s*(?:along\s+|on\s+)?(?:the\s+)?(?:frozen\s+)?(river|stream|water|ice|upstream|downstream|upriver|downriver|brook|beck)(?:\s+(.+))?$/.exec(said);
  if (follow && !(follow[2] === 'ice' && !riverAt(c, ...at))) {
    const r = riverAt(c, ...at);
    if (!r) return sim.say(w.say.noRiver), null;
    const how = `${follow[1] ?? ''} ${follow[2]} ${follow[3] ?? ''}`;
    const side = SIDES.find((s) => how.includes(WAY[s]));
    // On the way along it already, it goes on the way it was going.
    const f = sim.state.flags;
    const [went, there] = String(f['river.way'] ?? '').split(' ');
    const up = side ? side === r.from : /\bup|source|spring|begin|start|waterfall|\bhead/.test(how) || (!/\bdown|mouth|mere|end/.test(how) && (r.down === 0 || (went === 'up' && there === sim.state.room)));
    const to = side && side !== r.from && side !== r.to ? undefined : up ? r.from : r.to;
    if (!to) return sim.say(side ? riverText(sim, r, ...at) : up ? w.say.source : w.say.mouth), null;
    f['river.way'] = `${up ? 'up' : 'down'} ${wildId(at[0] + STEP[to][0], at[1] + STEP[to][1])}`;
    sim.note(up ? w.say.followUp : w.say.followDown);
    return `go ${WAY[to]}`;
  }
  return line;
}
