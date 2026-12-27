// What the people out in the country say (Content.settle.talk): asked about anything, they answer from
// how things stand where they live. What the weather is doing and will do, what keeps ground near by,
// where the deer feed, who their neighbours are, what they are short of and who sends it, what was
// done to the house and brought to the door, and by whom. Nothing is said that is not so.

import { cellOf, depthOf, keeperAt, parseWild, roomOf, toward, wildId } from './frontier';
import { placeNow } from './home';
import { pointOut } from './asked';
import { plural } from './combat';
import { mix } from './noise';
import { byRoad, calledIn, lacking, listed, lived, nameOf, num, placeOn, places, ready, roadWays, settled, supply, waitsFor, wants, wintry, count, type Place } from './settle';
import { cap, putting, ways } from './voice';
import { ahead, skyNow } from './weather';
import { herdOf } from './wildlife';
import type { Sim } from './sim';
import type { Want } from './types';
import { countryOf } from './works';

const low = (s: string): string => s[0].toLowerCase() + s.slice(1);
const tally = (s: string): number => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
const DAY = 9600;
/** What they add of their own to a plain fact, by what it is of. */
const ADDS: Record<string, string> = {
  ...Object.fromEntries(['storm', 'snow', 'rain', 'wind', 'fog', 'same'].map((k) => [`sky.${k}`, 'air'])), 'sky.clearing': 'fine', 'sky.fair': 'fine',
  seen: 'wild', herd: 'game', unseen: 'game', road: 'road', village: 'road', ground: 'land', far: 'far', person: 'others', waiting: 'others', 'toll.lived': 'others',
};

/** The weather there is, and what it is going to do, as somebody would say it. */
export const skyWords = (sim: Sim): { now: string; next: string } => {
  const [sky, next] = [skyNow(sim), ahead(sim)];
  // More of the same is only good news when it is good.
  return { now: sim.content.settle?.talk.now[sky] ?? '', next: next === 'fair' && !['clear', 'overcast'].includes(sky) ? 'same' : next };
};

/** What keeps its own ground nearest to a place, within a couple of ridges: what it is, where, and which way. */
function keptNear(sim: Sim, x: number, y: number): { what: string; id: string; way: string } | null {
  const c = sim.content;
  let best: { what: string; id: string; way: string; d: number } | null = null;
  for (let dx = -2; dx <= 2; dx++)
    for (let dy = -2; dy <= 2; dy++) {
      const d = Math.hypot(dx, dy);
      if (!d || (best && d >= best.d) || depthOf(c, x + dx, y + dy) < 1 || !keeperAt(c, x + dx, y + dy)) continue;
      const id = wildId(x + dx, y + dy);
      if (!sim.kept(id)) continue;
      const there = roomOf(c, id)!.spawns!.filter((s) => s.post);
      const kind = c.enemies[there[0].kind];
      best = { what: low(plural(kind.name, there.filter((s) => s.kind === there[0].kind).length)), id, way: toward(dx, dy), d };
    }
  return best;
}

/** Which way the nearest deer feed, if any do near by. */
function herdNear(sim: Sim, x: number, y: number): string | null {
  const near: [number, string][] = [];
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) if ((dx || dy) && herdOf(sim.content, x + dx, y + dy)) near.push([Math.hypot(dx, dy), toward(dx, dy)]);
  return near.sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
}

/** What a word asked about is about, to them: a subject, or somebody's name. */
function subjectOf(sim: Sim, p: Place | null, word: string): string | null {
  const s = sim.content.settle!;
  const one = word.replace(/s$/, '');
  if (Object.keys(s.talk.manner).includes(word) && !/^settler/.test(word)) return `person:${word}`;
  const yard = p ? s.trades[p.trade] : null;
  if (yard && [...yard.yard.nouns, ...(yard.sells ?? []).map((x) => x.item)].some((n) => n === word || n === one)) return 'work';
  // The word itself before the word without its s: tracks are not the track.
  for (const n of [word, one]) for (const [subject, words] of Object.entries(s.talk.about)) if (words.split(' ').includes(n)) return subject;
  // A place by name, or by a word of it: whoever lives there, or whatever keeps it.
  if (word.length > 2 && word !== 'the') {
    const has = (name: string): boolean => name.toLowerCase().split(/[^a-z]+/).includes(word);
    const q = places(sim).find((r) => settled(sim, r.id) && r.id !== p?.id && has(calledIn(sim, r)));
    if (q) return `person:${q.who}`;
    const k = p && keptNear(sim, p.x, p.y);
    if (k && (has(roomOf(sim.content, k.id)!.name) || has(k.what) || has(k.what.replace(/s$/, '')))) return 'seen';
    if (p && has(calledIn(sim, p))) return 'house';
  }
  return null;
}

/** Somebody who lives out there, or is waiting to: what they say, asked about something, or null if it is nothing they know of. `''` is only being talked to. */
export function settlerSays(sim: Sim, who: string, word: string): string | null {
  const s = sim.content.settle;
  const plain = s?.talk.says[s.talk.manner[who]];
  if (!s || !plain) return null;
  const here = placeOn(sim, placeNow(sim));
  // Away from home (at work on something, or at the market) they are still somebody with a house.
  const away = here && settled(sim, here.id) ? null : lived(sim).find((q) => q.who === who);
  const p = here && settled(sim, here.id) ? here : away ?? null;
  const waits = p ? null : waitsFor(sim, who);
  if (!p && !waits) return null;
  const day = Math.floor(sim.state.tick / DAY);
  // One way of putting it today, and perhaps another tomorrow; and not the one just heard.
  const say = (key: string, put: Record<string, string> = {}): string => {
    const fill = { now: skyWords(sim).now, ...put };
    const adds = ways(sim.content, who, ADDS[key])[0];
    const all = plain[key] ? [cap(Object.entries(fill).reduce((a, [k, v]) => a.replaceAll(`%${k}`, v), `"${plain[key]}${adds ? ` ${adds}` : ''}"`))] : putting(sim.content, who, key, fill);
    const fresh = all.filter((t) => !sim.spoken.includes(t));
    const from = fresh.length ? fresh : all;
    return from[mix(tally(who), tally(key), day) % from.length];
  };
  const at = p ?? waits!;
  const cell = away && cellOf(sim.content, sim.state.room);
  const from = cell ? { x: cell[0], y: cell[1] } : at;
  const near = lived(sim).filter((q) => q.id !== at.id).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y));
  const whither = (q: { x: number; y: number }): string => (waits ? toward(q.x, q.y) : toward(q.x - from.x, q.y - from.y));
  const sky = (): string => say(`sky.${skyWords(sim).next}`);
  const seen = (): string => {
    const k = keptNear(sim, from.x, from.y);
    if (k) return pointOut(sim, k.id), say('seen', { k: k.what, p: roomOf(sim.content, k.id)!.name.replace(/^The /, 'the '), d: k.way });
    const h = herdNear(sim, from.x, from.y);
    return h ? say('herd', { d: h }) : say('unseen');
  };
  const person = (id: string): string | null => {
    const q = places(sim).find((r) => r.who === id && settled(sim, r.id));
    if (q) return say('person', { n: nameOf(sim, id), p: calledIn(sim, q), d: whither(q) });
    // (Of one still at the inn, to somebody at the inn beside them, there is nothing to say but where to look.)
    return waitsFor(sim, id) && !waits ? say('waiting', { n: nameOf(sim, id) }) : null;
  };
  const toll = (): string => {
    const q = places(sim).find((r) => r.kind === 'stone' && settled(sim, r.id));
    return q ? say('toll.lived', { n: nameOf(sim, q.who) }) : say('toll');
  };

  // Whoever sat the winter out has that to say first, the first time they are spoken to with it over.
  const over = (): string => `${say('winter.off')} ${say(p && num(sim, p.id, 'grown') ? 'grown' : p ? 'well' : 'hello')}`.replace('" "', ' ');
  if (!word && s.winter?.who.includes(who) && !wintry(sim) && !sim.state.flags[`thawed.${who}`]) {
    sim.state.flags[`thawed.${who}`] = true;
    return over();
  }

  if (waits) {
    // The barrow is a hill, to anybody who has not got one with a wheel.
    if (word === 'barrow') return null;
    const held = waits.kind !== 'home' && sim.kept(waits.id) ? roomOf(sim.content, waits.id)!.spawns!.filter((x) => x.post) : [];
    const put = { p: calledIn(sim, waits), d: toward(waits.x, waits.y), s: listed(wants(sim, waits, true)), k: held.length ? low(plural(sim.content.enemies[held[0].kind].name, held.filter((x) => x.kind === held[0].kind).length)) : '' };
    // Whoever holds it might be got to go without a fight, and so it is said.
    const go = held.length ? sim.content.enemies[held[0].kind].leaves : undefined;
    const house = (): string => say(ready(sim, waits) ? 'wait.lit' : held.length ? 'wait.held' : waits.kind === 'home' ? 'wait.beside' : 'wait.house', { ...put, g: go ? ` ${say(`wait.${go}`)}` : '' });
    if (!word) return say(ready(sim, waits) ? 'wait.lit' : num(sim, waits.id, 'roof') ? 'wait.begun' : 'wait.hello', put);
    const about = subjectOf(sim, waits, word);
    if (about?.startsWith('person:')) return about.slice(7) === who ? say('wait.hello') : person(about.slice(7));
    switch (about) {
      case 'house': case 'near': case 'kin': return house();
      // What they would need there is part of it; a tree, or a stack of wood in front of them, is not.
      case 'wood': case 'food': return ['wood', 'food', 'firewood'].includes(word) ? house() : null;
      case 'sky': return sky();
      case 'seen': return seen();
      case 'winter': case 'why': return wintry(sim) ? say('wait.winter') : over();
      case 'ground': case 'toll': return about === 'toll' ? toll() : say(about);
      default: return ['settling', 'newhut', 'name'].includes(word) ? house() : null;
    }
  }

  const place = p!;
  const short = lacking(sim, place.id);
  const grown = !!num(sim, place.id, 'grown');
  const item = (key: string): string => sim.named(String(sim.state.flags[`back.${place.id}.${key}`]), 1, true);
  const ails = countryOf(sim)?.ails(sim, place.id);
  const how = (): string => {
    if (ails) return ails.own() ?? ails.look;
    if (short.length) return say('short', { s: listed(short.map((x) => s.words[`of.${x}`])) });
    return say(grown ? 'grown' : 'well');
  };
  const goods = (want: Want): string => {
    const trade = s.trades[place.trade];
    const what = s.words[`of.${want}`];
    if (trade.gives === want) return say('gives', { s: what });
    if (short.includes(want)) return say('short', { s: what });
    const by = supply(sim).get(place.id)?.[want];
    if (by === 'hand' || !by) return say(by ? 'hand' : grown ? 'grown' : 'well', { s: what });
    const q = placeOn(sim, by)!;
    return say('from', { s: what, n: nameOf(sim, q.who), p: calledIn(sim, q) });
  };
  const neighbour = (): string => {
    if (!near.length) return say('alone');
    const q = near[0];
    return say(Math.hypot(q.x - place.x, q.y - place.y) > 4 ? 'far' : 'near', { n: nameOf(sim, q.who), p: calledIn(sim, q), d: whither(q) });
  };
  const gift = (): string => (sim.state.flags[`back.${place.id}.gave`] ? say('gift', { f: item('gave') }) : sim.state.flags[`back.${place.id}.hung`] ? `${s.words.hung.replace('%f', item('hung'))} ${say('you')}` : say('you'));
  const house = (): string => say('house');

  // Only talked to: what is most on their minds, and then one thing after another.
  if (!word) {
    const turn = num(sim, place.id, 'talked');
    sim.state.flags[`back.${place.id}.talked`] = turn + 1;
    const mind = [...(short.length || ails ? [how] : []), ...(['storm', 'snow'].includes(skyWords(sim).next) ? [sky] : []), seen, neighbour, gift, ...(short.length || ails ? [] : [how]), () => say('hello')];
    return mind[turn % mind.length]();
  }
  const about = subjectOf(sim, place, word);
  if (about?.startsWith('person:')) return person(about.slice(7));
  switch (about) {
    case 'sky': return sky();
    case 'night': return say('night');
    case 'road': return say('road', { s: roadWays(sim, place) });
    case 'seen': return seen();
    case 'house': case 'why': return ails ? how() : house();
    case 'wood': case 'food': return goods(about);
    case 'near': return neighbour();
    case 'village': {
      const n = byRoad(sim, [place.x, place.y], [0, 0]);
      return say('village', { c: n ? `${count(n)} ${n === 1 ? 'ridge' : 'ridges'}` : 'a good way' });
    }
    case 'winter': return countryOf(sim)?.season(sim, who) ?? (wintry(sim) ? say(ways(sim.content, who, 'winter.on').length ? 'winter.on' : 'winter') : over());
    case 'kin': return grown ? say(who === place.kin ? 'grown' : 'kinned') : say('kin');
    case 'you': return say('you');
    case 'ground': return say('ground');
    case 'gift': return gift();
    case 'toll': return place.kind === 'stone' ? house() : toll();
    case 'work': return null;
  }
  return ['settling', 'how'].includes(word) ? how() : null;
}

/** Said of something they only mentioned, or did not. */
export const settlerShrugs = (sim: Sim, who: string, thing: string | null): string | null => {
  const all = sim.content.settle?.talk.manner[who] ? ways(sim.content, who, thing ? 'passing' : 'shrug') : [];
  if (!all.length) return null;
  const t = all[mix(tally(who), tally(thing ?? ''), sim.spoken.length) % all.length];
  return cap(thing ? t.replace(/"%t/, `"${thing.replace(/^./, (c) => c.toUpperCase())}`).replaceAll('%t', thing) : t);
};
