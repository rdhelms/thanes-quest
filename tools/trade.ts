// What there is of things, and who goes without: the brewing, the trade and the hunting of a whole
// game year, gone through by somebody who stays at home, with nobody
// settled out in the country and then with nine places lived in, by somebody who takes what is wanted to
// whoever wants it, and halfway through stops, by somebody who hunts for all of it, and by somebody in the long winter, before
// the end, with the first three houses lived in again. Printed is what the village had by it and
// what that did to prices, what was wanted and who saw to it, what was carried, what was hunted out,
// and what, in all of that, never mattered at all. That last is what to look at: a good that is never
// short, a want that nobody ever has, or a price that never moves, is not part of the game.
//
//   npm run qa -- trade [days]      (LOUD=1 for what happened on each day; ONLY=alone|idle|busy|hunter|winter)

import { roomOf, wildId } from '../src/engine/frontier';
import type { Need } from '../src/engine/country';
import { command } from '../src/engine/commands';
import { priceOf } from '../src/engine/price';
import { lived, moveIn } from '../src/engine/settle';
import { DAY_LENGTH, type Sim } from '../src/engine/sim';
import { held, how, type Good } from '../src/engine/stores';
import { countryOf } from '../src/engine/works';
import { content } from '../src/game/content';
import '../src/game/all';
import { finished } from './finished';
import { FOR, pass, said } from './year';

const GOODS: Good[] = ['food', 'hide', 'iron', 'wood', 'light', 'draught'];
/** The prices that go by what there is. */
const PRICES = Object.entries(content.prices!).filter(([, p]) => JSON.stringify(p.by ?? []).includes('"country"')).map(([id]) => id);

interface Seen { least: number; most: number; low: number; plenty: number }

/** One go through it. What was wanted and by which end it came to an end, for `never` to be reckoned from. */
function go(name: string, days: number, sim: Sim, does: 'nothing' | 'all' | 'hunts'): Record<string, number> {
  const f = sim.state.flags;
  const log = (t: string): void => void (process.env.LOUD && console.log(t));
  const goods = Object.fromEntries(GOODS.map((g) => [g, { least: 9, most: 0, low: 0, plenty: 0 }])) as Record<Good, Seen>;
  const prices = new Map(PRICES.map((id) => [id, [Infinity, 0]]));
  const ends: Record<string, Record<string, number>> = {};
  const [sold, silver] = [{ n: 0 }, sim.p.gold];
  const hunted = new Set<string>();
  const add = (need: string, end: string): void => void ((ends[need] ??= {})[end] = (ends[need][end] ?? 0) + 1);
  const start = sim.state.tick;
  const before = new Map<string, string>();
  for (let day = 1; day <= days; day++) {
    sim.enterRoom('ford', 160, 150);
    const news = String(f['country.news'] ?? '');
    pass(sim, start + day * DAY_LENGTH - sim.state.tick);
    sim.drain();
    const fresh = String(f['country.news'] ?? '').split(';').filter((n) => n && !news.includes(n));
    for (const [id, need] of before) if (!f[`need.${id}`]) add(need, /\.(by|over|taught|yours)\|/.exec(fresh.find((n) => n.startsWith(`${need}.`) && n.split('|')[1] === id) ?? '')?.[1] ?? 'gone');
    before.clear();
    for (const [k, v] of Object.entries(f)) if (/^need\.[^.]+$/.test(k) && v) before.set(k.slice(5), String(v));
    for (const [id, need] of before) if (Number(f[`need.${id}.from`]) === Number(f['year.day'])) add(need, 'begun'), log(`day ${day}: ${need} at ${roomOf(content, id)!.name}`);
    for (const g of GOODS) {
      const [n, s] = [held(sim, g), goods[g]];
      if (n === undefined) continue;
      s.least = Math.min(s.least, n), (s.most = Math.max(s.most, n));
      if (how(sim, g)) s[how(sim, g)!]++, log(`day ${day}: ${g} ${how(sim, g)}`);
    }
    for (const [id, p] of prices) (p[0] = Math.min(p[0], priceOf(sim, id))), (p[1] = Math.max(p[1], priceOf(sim, id)));

    if (does === 'hunts') {
      // Three deer off the same hill, and what they come to, sold.
      const herd = [wildId(-1, 2), wildId(1, 2), wildId(-2, 1), wildId(2, 1)][day % 4];
      sim.enterRoom(herd, 160, 150);
      if (!countryOf(sim)!.thin(sim, herd)) {
        for (let k = 0; k < 3; k++) countryOf(sim)!.felled(sim, { ref: 'deer', id: 'dyn:0' } as never);
        if (countryOf(sim)!.thin(sim, herd)) hunted.add(herd);
        for (const x of Object.keys(sim.p.inv)) delete sim.p.inv[x];
        Object.assign(sim.p.inv, { venison: 2, pelt: 1 });
        for (const [who, room, what] of [['halla', 'inn', 'venison'], ['odd', 'village', 'pelt']]) {
          sim.enterRoom(room, 160, 150);
          const a = sim.rs.actors.find((x) => x.ref === who);
          if (!a) continue;
          [sim.p.x, sim.p.y] = [a.x + 10, a.y];
          const had = sim.p.inv[what];
          command(sim, `sell ${what}`);
          sold.n += had - (sim.p.inv[what] ?? 0);
        }
      }
    }
    // (Somebody busy stops being so halfway through, to see what is left of it.)
    if (does === 'hunts' || (does === 'all' && day <= days / 2))
      for (const [id, need] of before) {
        const def = content.country!.needs[need as Need];
        // (Somebody who hunts has meat and skins to give, and nothing else.)
        if (does === 'hunts' && !def.goods?.venison && !def.goods?.pelt) continue;
        for (const x of Object.keys(sim.p.inv)) delete sim.p.inv[x];
        if (need === 'stray' || need === 'late') {
          sim.enterRoom(String(f[`need.${id}.den`]), 160, 150);
          command(sim, def.say);
          sim.enterRoom(id, 160, 150);
          pass(sim, 20);
        } else {
          sim.enterRoom(id, 160, 150);
          Object.assign(sim.p.inv, { firewood: 6, flint: 1, ...FOR(need) });
          command(sim, def.say);
        }
        if (!f[`need.${id}`]) add(need, 'seen to'), before.delete(id);
        log(`day ${day}: > ${def.say}: ${said(sim.drain()).join(' ')}`);
      }
  }
  console.log(`\n== ${name}: ${days} days, ${lived(sim).length} places lived in at the end`);
  console.log(`  ${'good'.padEnd(9)} least most   days short   days plenty`);
  for (const g of GOODS) console.log(`  ${g.padEnd(9)} ${String(goods[g].least).padStart(5)} ${String(goods[g].most).padStart(4)}   ${String(goods[g].low).padStart(10)}   ${String(goods[g].plenty).padStart(11)}`);
  console.log(`  prices: ${[...prices].map(([id, [a, b]]) => `${id} ${a === b ? a : `${a}-${b}`}`).join(', ')}`);
  console.log('  wanted, and how it ended (by: a neighbour saw to it; taught: they brewed it themselves; over: it cost them something):');
  for (const [need, e] of Object.entries(ends).sort((a, b) => (b[1].begun ?? 0) - (a[1].begun ?? 0))) console.log(`    ${need.padEnd(8)} ${Object.entries(e).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  if (sold.n) console.log(`  sold ${sold.n}, for ${sim.p.gold - silver} silver; ${hunted.size} places hunted out`);
  const count: Record<string, number> = {};
  for (const g of GOODS) (count[`${g} short`] = goods[g].low), (count[`${g} plenty`] = goods[g].plenty);
  for (const [id, [a, b]] of prices) count[`price ${id}`] = b - a;
  for (const [need, e] of Object.entries(ends)) for (const [k, n] of Object.entries(e)) count[`${need} ${k}`] = n;
  return count;
}

/** The long winter, with the first three houses lived in. */
function winter(): Sim {
  const { sim } = finished(0);
  for (const k of ['winter.broken', 'hall.feast', 'hall.thaw', 'thaw.home', 'home.done', 'winter.tick', 'year.tick', 'year.day']) delete sim.state.flags[k];
  for (const [x, y] of [[1, 3], [2, -3], [3, -4]]) moveIn(sim, wildId(x, y));
  return sim;
}

export function tradeReport(days = 21): number {
  const sum: Record<string, number> = {};
  const runs: [string, () => Sim, 'nothing' | 'all' | 'hunts'][] = [
    ['alone', () => finished(0).sim, 'nothing'], ['idle', () => finished(9).sim, 'nothing'], ['busy', () => finished(9).sim, 'all'], ['hunter', () => finished(3).sim, 'hunts'], ['winter', winter, 'nothing'],
  ];
  for (const [name, make, does] of runs) {
    if (process.env.ONLY && process.env.ONLY !== name) continue;
    for (const [k, n] of Object.entries(go(name, days, make(), does))) sum[k] = (sum[k] ?? 0) + n;
  }
  if (process.env.ONLY) return 0;
  const never = [
    ...GOODS.filter((g) => !sum[`${g} short`]).map((g) => `${g} is never short`),
    ...PRICES.filter((id) => !sum[`price ${id}`]).map((id) => `the price ${id} never moves`),
    ...Object.keys(content.country!.needs).filter((n) => !sum[`${n} begun`]).map((n) => `nobody ever has ${n}`),
  ];
  console.log(`\nWhat never mattered: ${never.length ? never.join('; ') : 'nothing'}`);
  return never.length;
}
