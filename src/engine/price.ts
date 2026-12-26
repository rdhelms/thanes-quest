// What things cost (Content.prices): what each buyer gives and each seller asks, as things stand.
// A price has a base, goes up or down with the season and with who sends what down the roads, and
// falls as the hero brings a buyer more of the same, until they have got through some of it. Every
// word said about a price is filled in from here, so that what is said is what is paid; and more
// than one of a thing can be bought or sold at once, typed ("sell all the pelts") or tapped.

import { regarded } from './goals';
import { hasPerk } from './growth';
import { cellOf } from './frontier';
import { countryOf } from './works';
import { command } from './commands';
import { all } from './rules';
import { DAY_LENGTH, Sim } from './sim';
import type { ChoiceRow, SimEvent } from './types';

const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** A number as it is said: "twenty-four". */
export function inWords(n: number): string {
  if (n < 20) return ONES[n];
  if (n > 99) return String(n);
  return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
}
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** How many of a thing a buyer takes before giving a silver less; and how many they get through in a day. */
const FILL = 3;
const USED = 4;

/** How much of what the hero has sold here a buyer still has by them. */
function stocked(sim: Sim, id: string): number {
  const [n, at] = String(sim.state.flags[`sold.${id}`] ?? '0:0').split(':').map(Number);
  return Math.max(0, n - Math.floor(((sim.state.tick - at) * USED) / DAY_LENGTH));
}

/** Does whoever this price is had of think well of the hero: for their name, or for something done for them? */
const friendly = (sim: Sim, id: string): boolean => {
  const who = id.split('.')[0];
  return !!(sim.content.chars[who] || who === 'folk') && (regarded(sim, 'price') || !!countryOf(sim)?.thanks(sim, who));
};
/** The first time any of them does it, that they do is said. */
function kindly(sim: Sim, id: string): void {
  if (!friendly(sim, id) || sim.state.flags['priced.kindly']) return;
  sim.state.flags['priced.kindly'] = true;
  sim.note(sim.text('priceKind'));
}

/** What a thing costs, or fetches, as things stand. */
export function priceOf(sim: Sim, id: string): number {
  const p = sim.content.prices?.[id];
  if (!p) throw new Error(`No price: ${id}`);
  const n = p.base + (p.by ?? []).reduce((sum, b) => sum + (all(sim, b.if) ? b.add : 0), 0);
  // Somebody they think well of is let have a thing for a silver less, and given one more.
  const kind = friendly(sim, id) ? 1 : 0;
  if (!p.fetches) return Math.max(1, n - kind);
  return Math.max(1, n + kind - (hasPerk(sim, 'fairdealing') ? 0 : Math.floor(stocked(sim, id) / FILL)));
}

/** An amount of silver as a rule gives it: a number, or a price by name, with its sign ("-halla.potion"). */
export function silver(sim: Sim, amount: number | string): number {
  if (typeof amount === 'number') return amount;
  return (amount[0] === '-' ? -1 : 1) * priceOf(sim, amount.replace(/^[+-]/, ''));
}

/** Silver paid or taken by a rule. */
export function pay(sim: Sim, amount: number | string): void {
  sim.p.gold = Math.max(0, sim.p.gold + silver(sim, amount));
  if (typeof amount === 'string') kindly(sim, amount.replace(/^[+-]/, ''));
}

/** What was sold, once the whole of the sale has been told: the buyer has one more of it by them. */
export function soldFor(sim: Sim, amount: number | string): void {
  if (typeof amount !== 'string' || amount[0] !== '+') return;
  const id = amount.slice(1);
  if (!sim.content.prices?.[id]?.fetches) return;
  const was = priceOf(sim, id);
  const [who, what] = id.split('.');
  // What is sold in the village is there to be had by the rest of it.
  if (!cellOf(sim.content, sim.state.room)?.some(Boolean) && who) countryOf(sim)?.sold(sim, what);
  sim.state.flags[`sold.${id}`] = `${stocked(sim, id) + 1}:${sim.state.tick}`;
  if (priceOf(sim, id) < was) sim.note(sim.text('priceFalls'));
}

/** A text with the prices in it as they stand: {price:x} in words, {Price:x} to begin a sentence, {cost:x} in figures. */
export function priced(sim: Sim, text: string): string {
  if (!text.includes('{')) return text;
  return text.replace(/\{(price|Price|cost):([\w.]+)\}/g, (_, how: string, id: string) => {
    const n = priceOf(sim, id);
    return how === 'cost' ? String(n) : how === 'price' ? inWords(n) : cap(inWords(n));
  });
}

// ---------------------------------------------------------------------------------------------
// More than one at a time

const EVERY = /\b(?:all|every|both|everything)\b/i;
const COUPLE = /\b(?:a |the )?(?:couple|pair) of\b/i;

/** What changed hands: silver, and how many of what. */
interface Dealt { silver: number; items: Record<string, number> }

/** Carry out a line that buys or sells one thing. What changed hands, or null if nothing did. */
function deal(sim: Sim, line: string, afoot = false): Dealt | null {
  const [gold, inv] = [sim.p.gold, { ...sim.p.inv }];
  sim.dealing = true;
  command(sim, line, afoot);
  sim.dealing = false;
  const items: Record<string, number> = {};
  for (const id of new Set([...Object.keys(inv), ...Object.keys(sim.p.inv)])) {
    const n = (sim.p.inv[id] ?? 0) - (inv[id] ?? 0);
    if (n) items[id] = n;
  }
  return sim.p.gold !== gold && Object.keys(items).length ? { silver: sim.p.gold - gold, items } : null;
}

/** The verb of a line about buying or selling, if that is what it is. */
function trading(sim: Sim, line: string): 'buy' | 'sell' | null {
  const r = sim.parser.parse(line);
  return r.ok && (r.verb === 'buy' || r.verb === 'sell') ? r.verb : null;
}

/** "Buy two draughts", "sell all the pelts", "sell pelts": how many, and the line that trades one. Null if one is all that is meant. */
function counted(sim: Sim, line: string): { n: number; one: string } | null {
  const words = line.trim().split(/\s+/);
  const at = words.findIndex((w) => /^\d+$/.test(w) || ONES.indexOf(w.toLowerCase()) > 0);
  if (at > 0) {
    const w = words[at].toLowerCase();
    const n = /^\d+$/.test(w) ? Number(w) : ONES.indexOf(w);
    const one = words.filter((x, i) => i !== at && !(i === at + 1 && /^(?:of|more)$/i.test(x))).join(' ');
    return trading(sim, one) ? { n: Math.max(1, n), one } : null;
  }
  if (COUPLE.test(line)) {
    const one = line.replace(COUPLE, ' ');
    return trading(sim, one) ? { n: 2, one } : null;
  }
  const verb = trading(sim, line);
  if (EVERY.test(line)) {
    const one = line.replace(EVERY, ' ').replace(/\s+of\s+(?=the|my|them)/i, ' ');
    return trading(sim, one) === 'sell' ? { n: EVERY.exec(line)![0].toLowerCase() === 'both' ? 2 : Infinity, one } : null;
  }
  // "Sell the pelts", with several: all of them, unless that is only what one of them is called.
  const last = words[words.length - 1]?.toLowerCase().replace(/[^a-z']/g, '');
  if (verb !== 'sell' || !last || !sim.parser.plural(last)) return null;
  const nouns = sim.parser.nounsIn(line);
  const named = Object.keys(sim.p.inv).some((id) => sim.p.inv[id] > 0 && sim.content.items[id]?.nouns.some((x) => nouns.includes(x)) && sim.content.items[id].name.toLowerCase().includes(last));
  return named ? null : { n: Infinity, one: line };
}

/** A line that buys or sells several: true if it was one, and was carried out. */
export function tradeLine(sim: Sim, line: string, afoot: boolean): boolean {
  const c = sim.dealing ? null : counted(sim, line);
  if (!c) return false;
  const from = sim.mark();
  const first = deal(sim, c.one, afoot);
  // Somebody to be walked to first: the whole of the line is said again there.
  for (const e of sim.since(from)) if (e.t === 'approach') e.line = line;
  if (!first || c.n < 2) return true;
  const total: Dealt = { silver: first.silver, items: { ...first.items } };
  let dealt = 1;
  const notes: SimEvent[] = [];
  let refused: SimEvent[] = [];
  for (let k = 1; k < Math.min(c.n, 99); k++) {
    const mark = sim.mark();
    const more = deal(sim, c.one);
    const said = sim.cut(mark);
    notes.push(...said.filter((e) => e.t === 'note'));
    if (!more) {
      // None left to sell is no refusal when all of them were meant.
      if (c.n !== Infinity) refused = said.filter((e) => e.t === 'say');
      break;
    }
    dealt++;
    total.silver += more.silver;
    for (const [id, n] of Object.entries(more.items)) total.items[id] = (total.items[id] ?? 0) + n;
  }
  // One, and no more of it to be had: it has been said already.
  if (dealt < 2) return tell(sim, refused, notes);
  const what = Object.entries(total.items).filter(([, n]) => (n > 0) === total.silver < 0).map(([id, n]) => sim.named(id, Math.abs(n))).join(' and ');
  sim.say(sim.text(total.silver < 0 ? 'boughtMany' : 'soldMany', what).replace('%t', inWords(Math.abs(total.silver))));
  return tell(sim, refused, notes);
}

/** What was said and noted along the way, each thing once. */
function tell(sim: Sim, said: SimEvent[], notes: SimEvent[]): true {
  const told = new Set<string>();
  for (const e of [...said, ...notes]) if ((e.t === 'note' || e.t === 'say') && !told.has(e.text)) told.add(e.text), sim.emit(e);
  return true;
}

/**
 * What a row of a conversation that buys or sells could do more than once, as a list to choose how
 * many from, with what each comes to; or null, where one is all there is to it. Tried out on a copy
 * of the game, so that the sums are what will be paid.
 */
export function howMany(sim: Sim, say: string): ChoiceRow[] | null {
  const verb = trading(sim, say);
  if (!verb) return null;
  const most = verb === 'sell' ? 40 : 6;
  const copy = new Sim(sim.content, { saved: structuredClone(sim.state), behaviours: sim.behaviours, scenes: sim.shared });
  copy.talking = sim.talking;
  // Whoever it is said to is walked to first.
  const who = copy.rs.actors.find((a) => a.kind === 'npc' && a.ref === sim.talking);
  if (who) [copy.p.x, copy.p.y] = [who.x, who.y];
  const sums: number[] = [];
  while (sums.length < most) {
    const d = deal(copy, say);
    if (!d) break;
    sums.push((sums[sums.length - 1] ?? 0) + Math.abs(d.silver));
  }
  if (sums.length < 2) return null;
  const line = (n: number): string => say.replace(/^(\S+)/, `$1 ${n}`);
  const row = (n: number, label = cap(inWords(n))): ChoiceRow => ({ label: `${label} (${sums[n - 1]} silver)`, line: n === 1 ? say : line(n) });
  const some = [1, 2, 3, 5].filter((n) => n < sums.length || (verb === 'buy' && n === sums.length));
  return [...some.map((n) => row(n)), ...(verb === 'sell' ? [row(sums.length, sums.length === 2 ? 'Both' : `All ${inWords(sums.length)}`)] : [])];
}
