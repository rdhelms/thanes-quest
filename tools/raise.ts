// A year after the end of the story in which works are built (engine/raise.ts): each by itself, two at a
// time, and all of them, in one order and another, by somebody who does their day's work at each, gives
// what they have to it, and otherwise lets the country get on. Told is what was finished and when, what
// it changed against the same year with nothing built, what nothing used, and anything untrue: that the
// picture, LOOK, the map, the list and what people say agree with how it stands, every morning; that there
// is always something to be done or a reason why not; and that a save of it loads as it was.
//
//   npm run qa -- raise [days]      (VERBOSE=1 for each day; ONLY=bridge,mill for one order;
//                                    ALONE=1 for somebody nobody owes anything)

import { chart } from '../src/engine/atlas';
import { roomOf } from '../src/engine/frontier';
import { holds } from '../src/engine/country';
import { spared, stageAt } from '../src/engine/raise';
import { tasks } from '../src/engine/goals';
import { lived } from '../src/engine/settle';
import { command } from '../src/engine/commands';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { yearNow } from '../src/engine/thaw';
import type { SimEvent } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { raise } from '../src/game/data/raise';
import '../src/game/all';
import { finished } from './finished';

const said = (ev: SimEvent[]): string[] => ev.flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text.replace(/\s+/g, ' ')] : []));
/** Let time go by as it does in play: the clock run on, and then looked at. */
function pass(sim: Sim, ticks: number): void {
  for (let left = ticks; left > 0; left -= 400) {
    sim.passTime(Math.min(400, left));
    sim.state.tick += 19 - (sim.state.tick % 20);
    sim.step();
  }
}

const ORDERS = [[], ['bridge'], ['mill'], ['beacon'], ['drove'], ['bridge', 'beacon'], ['drove', 'mill'], ['bridge', 'mill', 'beacon', 'drove'], ['drove', 'beacon', 'mill', 'bridge']];
const GOODS: Record<string, [string, number]> = { iron: ['nails', 3], hide: ['deerhide', 2], pitch: ['resin', 3], timber: ['trunk', 2] };

export interface Year { order: string[]; done: Record<string, number>; count: Record<string, number>; used: Set<string>; wrong: string[]; sim: Sim }

/** Everything that is true or not of the works this morning, looked at by somebody who goes to each. */
function check(sim: Sim, day: number, wrong: string[]): void {
  const bad = (why: string): void => void wrong.push(`day ${day}: ${why}`);
  for (const w of raise.works) {
    const f = sim.state.flags;
    const probe = new Sim(content, { saved: structuredClone(sim.state), behaviours });
    probe.enterRoom(w.room, 160, 160);
    pass(probe, 20);
    const scene = probe.scene();
    if (scene.blocked(probe.p.x, probe.p.y)) bad(`stuck in the ground at ${w.id}`);
    probe.drain();
    command(probe, 'look');
    const look = said(probe.drain()).join(' ');
    const built = f[`raised.${w.room}`] !== undefined;
    const begun = f[`raise.${w.id}`] !== undefined;
    const at = Number(f[`raise.${w.id}.at`] ?? 0);
    const want = built ? (f[`raise.${w.id}.down`] ? w.down.look : w.look) : begun ? stageAt(sim, w, at).look : w.hint;
    if (!look.includes(want)) bad(`${w.id} does not look as it stands: "${look.slice(0, 200)}"`);
    if (built && w.retell?.some(([was]) => (typeof was === 'string' ? look.includes(was) : new RegExp(was.source).test(look)))) bad(`${w.id} is still told of as it was`);
    const listed = tasks(sim).open.some((t) => t.id === `raise:${w.id}`);
    if (listed !== (begun && !built)) bad(`${w.id} is ${listed ? '' : 'not '}in the list`);
    if (begun && f[`seen.${w.room}`]) {
      const cell = chart(content, f, 'village').find((c) => c.name === roomOf(content, w.room)!.name);
      if ((cell?.mark === `built.${w.id}`) !== built) bad(`the map has ${w.id} as ${cell?.mark}`);
    }
    // Whoever is at work there is not at home as well.
    for (const n of probe.folk(w.room)) {
      const home = lived(sim).find((p) => p.who === n.char);
      if (!home) continue;
      const there = new Sim(content, { saved: structuredClone(sim.state), behaviours });
      there.enterRoom(home.id, 160, 160);
      if (there.rs.actors.some((a) => a.id === `npc:${n.char}`)) bad(`${n.char} is at ${w.id} and at home`);
    }
  }
}

export function yearOf(order: string[], days: number, log = false, alone = false, side = 0): Year {
  const shell = finished(9);
  const sim = shell.sim;
  const f = sim.state.flags;
  const out: Year = { order, done: {}, count: {}, used: new Set(), wrong: [], sim };
  const tally = (k: string, n = 1): void => void (out.count[k] = (out.count[k] ?? 0) + n);
  Object.assign(sim.p.inv, { hatchet: 1, pickaxe: 1, flint: 1 });
  sim.p.words.push(...['veth', 'sol', 'iska', 'orun'].map((w) => `word:${w}`).filter((w) => !sim.p.words.includes(w)));
  pass(sim, Math.round(DAY_LENGTH * 0.3));
  // Someone who has been of use to people has them come and work.
  if (!alone) for (const p of lived(sim)) f[`helped.${p.id}`] = 1;
  const start = sim.state.tick;
  for (let day = 1; day <= days; day++) {
    const lines: string[] = [];
    const doing = (line: string): string => {
      sim.drain();
      shell.modals = [];
      command(sim, line);
      const t = said(sim.drain()).join(' ');
      lines.push(`> ${line}: ${t}`);
      return t;
    };
    // At most two on hand at once; the next is taken up as one is finished.
    for (const w of raise.works.filter((x) => order.filter((id) => !out.done[id]).slice(0, 2).includes(x.id))) {
      // What keeps the place is seen off first, as it has to be.
      sim.state.rooms[w.room] ??= { actors: [], gone: [], shown: [], dead: [], shots: [] };
      f[`pass.${w.room}`] = true;
      sim.enterRoom(w.room, 160, 160);
      for (const s of roomOf(content, w.room)!.spawns ?? []) if (s.post && !sim.rs.dead.includes(s.id)) sim.rs.dead.push(s.id);
      sim.muster();
      pass(sim, 20);
      if (f[`raise.${w.id}`] === undefined) {
        if (sim.kept(w.room)) continue;
        doing(w.say);
        // (A day that nobody could work out in is let go by, and it is taken up the next.)
        if (f[`raise.${w.id}`] === undefined && lines[lines.length - 1].includes(raise.words.foul)) continue;
        if (f[`raise.${w.id}`] === undefined) { out.wrong.push(`day ${day}: "${w.say}" did not take up ${w.id}: ${lines[lines.length - 1]}`); continue; }
      }
      const offers = (): string[] => shell.suggest().map((o) => o.line);
      shell.modals = [];
      for (const [item, n] of Object.values(GOODS)) sim.p.inv[item] = n;
      // Whatever there is to settle is settled: the ways of doing it one way or the other, and trouble by turns.
      for (let k = 0; k < 9 && offers().includes('decide'); k++) {
        sim.drain();
        command(sim, 'decide');
        const rows = sim.drain().flatMap((e) => (e.t === 'choose' ? e.rows : []));
        const at = Number(f[`raise.${w.id}.at`] ?? 0);
        if (!rows.length) { out.wrong.push(`day ${day}: nothing to choose from at ${w.id}`); break; }
        const row = f[`raise.${w.id}.w${at}`] === undefined ? rows[side === 2 ? (at + order.indexOf(w.id)) % 2 : side] : rows[rows.length - 1 - (day % 2)];
        const was = lines.length;
        doing(row.line!);
        if (offers().includes('decide') && f[`raise.${w.id}.w${at}`] === undefined) out.wrong.push(`day ${day}: "${row.line}" settles nothing at ${w.id}: ${lines[was]}`);
        else tally(`settled`);
      }
      for (let k = 0; k < 3 && offers().includes('ask for hands'); k++) {
        sim.drain();
        command(sim, 'ask for hands');
        const row = sim.drain().flatMap((e) => (e.t === 'choose' ? e.rows : []))[0];
        const before = String(f[`raise.${w.id}.asked`]);
        doing(row?.line ?? 'nothing');
        if (String(f[`raise.${w.id}.asked`]) === before) { if (row?.line !== 'that is enough hands') out.wrong.push(`day ${day}: "${row?.line}" brings nobody`); break; }
      }
      if (offers().includes('put down what you have for it')) doing('put down what you have for it');
      for (const [item] of Object.values(GOODS)) delete sim.p.inv[item];
      for (let k = 0; k < 2; k++) if (shell.suggest().some((o) => o.line === 'dig stone')) doing('dig stone');
      if (day % 3 === 0) {
        sim.p.inv.venison = 1;
        if (offers().includes('put meat in the pot')) doing('put meat in the pot'), out.used.add('feed');
        delete sim.p.inv.venison;
      }
      if (side && day % 4 === 0 && offers().includes('press on into the dark')) doing('press on into the dark');
      else if (offers().includes('work on it')) doing('work on it');
      if (f[`raised.${w.room}`]) {
        out.done[w.id] = day;
        const way = w.ways[order.indexOf(w.id) % 2];
        shell.modals = [];
        if (!offers().includes(w.ways[1].say)) out.wrong.push(`day ${day}: no button for how ${w.id} is used`);
        // Each way of using it is taken for what it is, and so is putting it right.
        for (const y of [...w.ways, way]) if (doing(y.say), f[`raise.${w.id}.how`] !== w.ways.indexOf(y)) out.wrong.push(`day ${day}: "${y.say}" does not say how ${w.id} is used`);
        sim.p.inv.firewood = 1;
        f[`raise.${w.id}.down`] = 1;
        if (doing(w.down.say), f[`raise.${w.id}.down`] !== undefined) out.wrong.push(`day ${day}: "${w.down.say}" does not mend ${w.id}`), delete f[`raise.${w.id}.down`];
        delete sim.p.inv.firewood;
      }
    }
    // Somewhere warm to be, for the rest of the day.
    sim.enterRoom('village', 160, 150);
    const were = new Set(lived(sim).map((p) => p.id));
    const wants = new Set(Object.keys(f).filter((k) => /^need\.[^.]+$/.test(k)));
    const news = String(f['country.news'] ?? '');
    pass(sim, start + day * DAY_LENGTH - sim.state.tick);
    for (const t of said(sim.drain())) lines.push(`(${t})`);
    for (const w of raise.works) if (f[`raised.${w.room}`] && out.done[w.id] === undefined) out.done[w.id] = day;
    for (const [k, v] of Object.entries(f)) if (/^need\.[^.]+$/.test(k) && !wants.has(k)) tally(String(v));
    for (const id of were) if (!lived(sim).some((p) => p.id === id)) tally('shut');
    for (const n of String(f['country.news'] ?? '').split(';')) if (n && !news.includes(n) && /^(?:raise|size)/.test(n)) tally(n.split('|')[0].replace(/\.\d\./, '.')), lines.push(`* ${n}`);
    if (String(f['valley.market']).startsWith(`${f['year.day']}|`)) tally('markets');
    for (const g of ['food', 'hide']) if (f[`mart.${g}.is`] === 'low') tally(`${g} low`);
    check(sim, day, out.wrong);
    if (log) console.log(`${day} ${yearNow(sim)!.season} size ${f['valley.size'] ?? 0}\n   ${lines.join('\n   ')}`);
  }
  // Put by, and taken up again, it is as it was.
  const again = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)), behaviours });
  const mine = (s2: Sim): string => JSON.stringify(Object.entries(s2.state.flags).filter(([k]) => /^(?:raise|raised|valley|market)\./.test(k)));
  if (mine(again) !== mine(sim)) out.wrong.push('a save of it does not load as it was');
  return out;
}

export function raiseReport(days = 31, o: { only?: string; verbose?: boolean; alone?: boolean } = {}): number {
  const orders = o.only ? [o.only.split(',')] : ORDERS;
  let plain: Year | null = null;
  let wrong = 0;
  const seen = new Set<string>();
  // Each done all one way, all the other, and by turns.
  for (const [order, side] of orders.flatMap((x) => (x.length ? [0, 1, 2] : [0]).map((k) => [x, k] as const))) {
    const y = yearOf(order, days, o.verbose, o.alone, side);
    const f = y.sim.state.flags;
    console.log(`\n== ${order.join(', then ') || 'nothing built'}${order.length ? `, ${['the first way', 'the second way', 'by turns'][side]}` : ''}`);
    for (const id of order) console.log(`  ${id}: ${y.done[id] ? `finished on day ${y.done[id]}` : `not finished (${f[`raise.${id}.at`] ?? 0} stages)`}`);
    const keys = [...new Set([...Object.keys(y.count), ...Object.keys(plain?.count ?? {})])].sort();
    console.log(`  ${keys.map((k) => `${k} ${y.count[k] ?? 0}${plain && (plain.count[k] ?? 0) !== (y.count[k] ?? 0) ? ` (was ${plain.count[k] ?? 0})` : ''}`).join(', ')}`);
    console.log(`  lived in: ${lived(y.sim).length}, valley ${f['valley.size'] ?? 0}, food ${f['mart.food']}, hide ${f['mart.hide']}, boxes ${f['raise.bridge.box'] ?? '-'} / ${f['raise.drove.box'] ?? '-'}`);
    // What each does for whoever lives about it, as it stands at the end.
    for (const id of order) if (y.done[id]) {
      const kept = holds(y.sim).flatMap((h) => (id === 'bridge' ? ['late'] : id === 'beacon' ? ['dark', 'wolves', 'nerves'] : id === 'drove' ? ['wolves'] : []).filter((n) => { const was = f[`raise.${id}.down`]; delete f[`raise.${id}.down`]; if (id === 'beacon') f['raise.beacon.wood'] = 5; const yes = spared(y.sim, h, n); if (was !== undefined) f[`raise.${id}.down`] = was; return yes; }).map((n) => `${h.who} ${n}`));
      console.log(`  ${id}, ${['first', 'second'][Number(f[`raise.${id}.how`] ?? 0)]} way: ${kept.length ? `spares ${kept.join(', ')}` : 'spares nobody anything'}`);
    }
    for (const w of [...new Set(y.wrong)]) console.log(`  WRONG  ${w}`);
    wrong += y.wrong.length;
    for (const k of Object.keys(y.count)) seen.add(k);
    plain ??= y;
  }
  if (!o.only) for (const k of ['raise.stage', 'raise.done', 'raise.slip', 'raise.down', 'raise.held', 'raise.kept', 'raise.went', 'raise.by', 'raise.drove', 'raise.out', 'size.up', 'markets']) if (!seen.has(k)) console.log(`  never came up: ${k}`);
  console.log(`\nraise: ${orders.length * 3} years, ${wrong} wrong.`);
  return wrong;
}
