// What to do about a pack that is full, and what is in it for a long road.
//
// A full pack never only refuses: whatever will not go in is put to the player with what might come out
// for it, and with carrying it all the same, which is slow (`heave`: up to half as much again as the pack
// will hold, with no long stride, and half as long on a journey). Each is a line that could be typed:
// "leave the pelts and take the sword", "take the sword anyway".
//
// A journey of some hours uses what is in the pack: something to eat, and a light if the dark comes down
// on the way. Without them it is still made, but one arrives with no breath left, or it takes longer.

import { itemNoun } from './commands';
import { laden } from './foes';
import { ROW } from './font';
import type { Sim } from './sim';
import type { ItemDef } from './types';

/** How much past full can be carried at all. */
export const HEAVE = 1.5;

/** Is more being carried than the pack is made for? */
export const over = (sim: Sim): boolean => sim.load() > sim.limit();

/** Which part of the bag a thing belongs in: on the hero, for the road, to make with or sell, or of the story. */
export function shelf(sim: Sim, id: string): 0 | 1 | 2 | 3 {
  const it = sim.content.items[id];
  if (sim.onPerson(id) || sim.p.nock === id) return 0;
  if (!it || it.keep || it.kind === 'key') return 3;
  if (roadUse(sim, it)) return 1;
  return 2;
}
const plant = (sim: Sim, id: string): boolean => !!sim.content.brew?.plants[id];
const roadUse = (sim: Sim, it: ItemDef): boolean => (it.kind === 'food' && !plant(sim, it.id)) || it.kind === 'potion' || it.kind === 'arrows' || it.kind === 'bow' || it.nouns.includes('torch') || it.id === sim.content.cold?.fuel;

/** How little it would be missed: a book that has been learned, a worse blade, what is only to be sold, before food, and food before flasks. */
function missed(sim: Sim, it: ItemDef): number {
  if (it.kind === 'tome') return it.use?.some((e) => 'teach' in e && sim.p.spells.includes(e.teach)) ? 0 : 6;
  // (What the wood is cut with is a blade as well, and sorely missed.)
  if (it.nouns.includes('hatchet')) return 5;
  if (it.kind === 'weapon' || it.kind === 'shield' || it.kind === 'armor') return 1;
  if (it.kind === 'misc' && !roadUse(sim, it)) return 2;
  if (it.kind === 'wrap' || it.kind === 'gear' || it.kind === 'trinket') return 3;
  return it.kind === 'food' ? (plant(sim, it.id) ? 3 : 4) : it.kind === 'potion' ? 7 : 5;
}

/** What could come out to make room for so much, least missed first: up to so many ways, each enough by itself. */
function ways(sim: Sim, need: number, not: string, most: number): { id: string; n: number }[] {
  const { inv } = sim.p;
  return Object.keys(inv)
    .filter((id) => id !== not && sim.weight(id) > 0)
    .map((id) => ({ id, it: sim.content.items[id], n: Math.ceil(need / sim.weight(id)) * (sim.content.items[id]?.per ?? 1), have: inv[id] - (sim.onPerson(id) ? 1 : 0) }))
    .filter((x) => x.it && x.n > 0 && x.n <= x.have)
    .sort((a, b) => missed(sim, a.it) - missed(sim, b.it) || a.n * sim.weight(a.id) - b.n * sim.weight(b.id))
    .slice(0, most);
}

/**
 * Something will not go in the pack: say so, in these words or the usual ones, and put what could be done
 * about it to the player. `n` is how many of it were wanted.
 */
export function full(sim: Sim, item: string, n = 1, said?: { text: string; who?: string }): void {
  sim.say(said?.text ?? sim.text('tooHeavy', sim.named(item, n, true)), said?.who);
  const line = sim.doing.replace(/[.!?]+$/, '');
  if (!line || /^leave .+ and /.test(line)) return;
  const each = sim.weight(item) * n;
  const need = sim.load() + each - sim.limit();
  const rows = ways(sim, need, item, 2).map((x) => {
    const noun = itemNoun(sim, x.id);
    const all = x.n > 1 ? `${x.n} ${noun}` : noun;
    const label = sim.text('makeRoom', sim.named(x.id, x.n, true));
    return { label: label.length > ROW ? sim.text('makeRoom', x.n > 1 ? `${x.n} ${noun}s` : `the ${noun}`) : label, line: `leave ${all} and ${line}` };
  });
  if (!said && sim.load() + each <= sim.limit() * HEAVE) rows.push({ label: sim.text('heave'), line: `${line} anyway` });
  if (rows.length) sim.emit({ t: 'choose', title: sim.text('makeRoomAsk', sim.named(item, n, true)), rows: [...rows, { label: sim.text('leaveIt'), line: '' }] });
}

/** What there is in the pack for a road: meals, wood for so many fires, lights, and flasks. */
export function forRoad(sim: Sim): { meals: string[]; fires: number; lights: string[]; flasks: number } {
  const ids = Object.keys(sim.p.inv).filter((id) => sim.p.inv[id] > 0);
  const many = (pick: (it: ItemDef) => boolean): string[] => ids.filter((id) => sim.content.items[id] && pick(sim.content.items[id])).flatMap((id) => Array<string>(sim.p.inv[id]).fill(id));
  return {
    // (The plainest first: nobody eats the cheese before the hare.)
    meals: many((it) => it.kind === 'food' && !plant(sim, it.id)).sort((a, b) => missed(sim, sim.content.items[a]) - missed(sim, sim.content.items[b]) || sim.weight(b) - sim.weight(a)),
    fires: sim.p.inv[sim.content.cold?.fuel ?? ''] ?? 0,
    lights: many((it) => it.nouns.includes('torch') || (it.id.startsWith('brew:') && it.id.slice(5).split('+').includes('light') && !it.id.includes('sick'))),
    flasks: many((it) => it.kind === 'potion').length,
  };
}
/** The same in a line, for the head of the bag. */
export function roadText(sim: Sim): string {
  const r = forRoad(sim);
  const of = (n: number, one: string, many: string): string => `${n || 'no'} ${n === 1 ? one : many}`;
  return sim.text('forRoad', [of(r.meals.length, 'meal', 'meals'), of(r.fires, 'fire', 'fires'), of(r.lights.length, 'light', 'lights'), of(r.flasks, 'flask', 'flasks')].join(', '));
}

export interface Road {
  ticks: number;
  /** What would be eaten; how many meals it wants; and whether the dark comes down on the way, with a light for it or without. */
  eat: string[];
  meals: number;
  light: string | null;
  dark: boolean;
  heavy: boolean;
}
const HOUR = 400;
/** What so long a walk is like with this pack. Only a road of four hours or more asks anything of anybody. */
export function road(sim: Sim, ticks: number): Road {
  const load = laden(sim);
  let long = Math.round(ticks * (over(sim) ? 1.5 : 1 + load * 0.25));
  const r = forRoad(sim);
  const meals = long >= 4 * HOUR ? Math.min(3, Math.floor(long / (4 * HOUR))) : 0;
  const spell = sim.p.spells.includes('light');
  let dark = false;
  if (long >= 4 * HOUR) for (let t = 0; t <= long && !dark; t += HOUR) dark = sim.daylight(t) < 0.2;
  const light = dark && !spell ? r.lights[0] ?? null : null;
  const blind = dark && !spell && !light;
  if (blind) long = Math.round(long * 1.4);
  return { ticks: long, eat: r.meals.slice(0, meals), meals, light, dark: blind, heavy: load > 0 || over(sim) };
}
/** What is to be said of it before setting out. */
export function roadAhead(sim: Sim, r: Road): string {
  const out: string[] = [];
  if (r.meals) out.push(r.eat.length >= r.meals ? sim.text('roadEat', named(sim, r.eat)) : r.eat.length ? sim.text('roadShort', named(sim, r.eat)) : sim.text('roadHungry'));
  if (r.light) out.push(sim.text('roadLight', sim.named(r.light, 1)));
  if (r.dark) out.push(sim.text('roadDark'));
  if (r.heavy) out.push(sim.text(over(sim) ? 'roadOver' : 'roadHeavy'));
  return out.join(' ');
}
const named = (sim: Sim, ids: string[]): string => [...new Set(ids)].map((id) => sim.named(id, ids.filter((x) => x === id).length)).join(' and ');
/** It has been walked: what was eaten and burned on the way, and the state of whoever arrives. */
export function walked(sim: Sim, r: Road): string {
  for (const id of r.eat) sim.lose(id);
  if (r.light) sim.lose(r.light);
  const p = sim.p;
  if (r.eat.length >= r.meals) {
    if (r.meals) p.hp = Math.min(p.maxHp, p.hp + 10 * r.meals), (p.warm = Math.min(100, (p.warm ?? 100) + 15 * r.meals));
  } else p.sp = Math.round(p.maxSp * (r.eat.length ? 0.6 : 0.3));
  return [r.meals && (r.eat.length >= r.meals ? sim.text('roadAte', named(sim, r.eat)) : sim.text('roadEmpty')), r.dark && sim.text('roadBlind')].filter(Boolean).join(' ');
}
