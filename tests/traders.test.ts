// The carriers who come to the bell at a shelter, what they sell, what they know, and what the things they sell do; and paying for what an outpost is built of.

import { beforeEach, describe, expect, it } from 'vitest';
import './whole';
import { hostile } from '../src/engine/combat';
import { bandOf, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { tasks } from '../src/engine/goals';
import { greatHands } from '../src/engine/greats';
import { zoneAt } from '../src/engine/marches';
import { boundFor, huntAt, shelterAt, type Shelter } from '../src/engine/jobs';
import { siteAt } from '../src/engine/outposts';
import { ROW } from '../src/engine/font';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { nearestNew, whoComes } from '../src/engine/traders';
import type { ChoiceRow, SimEvent } from '../src/engine/types';
import { validate } from '../src/engine/validate';
import { planUnder } from '../src/engine/vaults';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { LIVELY, brawl } from '../tools/brawl';
import { game, offered, type } from './helpers';

const D = content.frontier!.traders!;
const shelters: Shelter[] = [];
for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) { const s = shelterAt(content, x, y); if (s) shelters.push(s); }
shelters.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
const of = (id: string): Shelter => shelters.find((s) => whoComes(content, s.at).id === id)!;

let sim: Sim;
function day(s = game()): Sim {
  s.state.flags['sky.is'] = 'clear';
  s.state.tick += Math.round(DAY_LENGTH * 0.3);
  s.p.level = 12;
  s.p.hp = s.p.maxHp = 300;
  return s;
}
interface Said { text: string; rows: ChoiceRow[]; notes: string[] }
/** Said standing by whoever is here, or by the bell. */
function say(line: string): Said {
  sim.drain();
  const who = sim.rs.actors.find((a) => a.kind === 'npc');
  const bell = sim.things().find((t) => t.id === 'shelter');
  if (/bell/.test(line) && bell) [sim.p.x, sim.p.y] = [bell.x + 8, 142];
  else if (who) (who.x = who.tx), ([sim.p.x, sim.p.y] = [who.x - 18, who.y + 2]);
  sim.step([{ t: 'say', line }]);
  const out: SimEvent[] = sim.drain();
  const menu = out.flatMap((e) => (e.t === 'choose' ? [e] : []));
  return { text: [...out.flatMap((e) => (e.t === 'say' ? [e.text] : [])), ...menu.map((m) => m.title)].join(' '), rows: menu.flatMap((m) => m.rows), notes: out.flatMap((e) => (e.t === 'note' ? [e.text] : [])) };
}
const flat = (rows: ChoiceRow[]): ChoiceRow[] => rows.flatMap((r) => [r, ...flat(r.rows ?? [])]);
function rung(id: string, silver = 2000): Said {
  sim.enterRoom(of(id).id, 160, 150);
  sim.p.gold = silver;
  return say('ring the bell');
}
beforeEach(() => { sim = day(); });

describe('the bell at a carriers\' shelter', () => {
  it('opens no menu with a row too long for its box', () => {
    for (const { id } of D.who) {
      rung(id);
      for (const i of [...Object.keys(D.buys), ...D.wants]) sim.give(i, 3);
      sim.give('hound', 1);
      const all = flat([...say('trade').rows, ...say('ask the way').rows, ...say('ride with a carrier').rows, ...say('look under the canvas').rows]);
      expect(all.length).toBeGreaterThan(20);
      expect(all.map((r) => r.label).filter((l) => l.length > ROW), id).toEqual([]);
    }
  });
  it('brings one of three, always the same one to a shelter, and there is room there for them and what they bring', () => {
    expect(new Set(shelters.slice(0, 8).map((s) => whoComes(content, s.at).id)).size).toBe(3);
    for (const s of shelters) expect(validate(content, roomOf(content, s.id)!), s.id).toEqual([]);
    for (const who of D.who) {
      sim = day();
      const first = rung(who.id);
      expect(first.text).toContain(who.comes[0]);
      expect(first.rows.length).toBeGreaterThan(3);
      expect(sim.rs.actors.map((a) => a.ref)).toEqual([who.id]);
      expect(sim.things().some((t) => t.id === 'pony')).toBe(true);
      // Gone from there, they are gone; and come again to the bell, and say something else.
      const at = parseWild(sim.state.room)!;
      sim.enterRoom(wildId(at[0] + 1, at[1]), 160, 150);
      expect(sim.state.flags.called).toBeUndefined();
      expect(rung(who.id).text).toContain(who.comes[1]);
    }
  });

  it('is offered to a hand on a button, with everything they do, and they are talked to by one', () => {
    const s = of('svala');
    sim.enterRoom(s.id, 160, 150);
    const bell = sim.things().find((t) => t.id === 'shelter')!;
    [sim.p.x, sim.p.y] = [bell.x + 8, 142];
    expect(offered(sim)).toContain('ring the bell');
    rung('svala');
    const who = sim.rs.actors[0];
    [who.x, sim.p.x, sim.p.y] = [who.tx, who.tx - 18, who.y + 2];
    expect(offered(sim)).toContain('talk to svala');
    const said = say('talk to svala');
    expect(said.text).toContain(D.who[0].talk[0]);
    // Every row that says something is something that can be said.
    for (const r of flat(said.rows)) if (r.line && !/^ride/.test(r.line)) {
      const was = JSON.stringify(sim.state);
      const back = say(r.line);
      expect(back.text, r.line).not.toBe('');
      expect(back.text, r.line).not.toMatch(/don't understand|%[a-z]/i);
      sim.state = JSON.parse(was);
      sim.muster();
    }
  });

  it('pays for a load that has come, with whoever comes for it; and nobody comes to somebody who robbed one', () => {
    const from = shelters[0];
    const to = boundFor(content, from, 0)!;
    sim.enterRoom(from.id, 160, 150);
    say('see to the sledge');
    const bell = sim.things().find((t) => t.id === 'shelter')!;
    [sim.p.x, sim.p.y] = [bell.x + 8, 142];
    type(sim, 'haul the sledge');
    const pay = Number(sim.state.flags['haul.pay']);
    expect(pay).toBeGreaterThan(0);
    sim.enterRoom(to.id, 160, 150);
    const said = say('ring the bell');
    expect(said.text).toContain(`counts ${pay} silver`);
    expect(sim.p.gold).toBe(pay);
    expect(sim.state.flags.called).toBe(to.id);
    sim = day();
    sim.state.flags['haul.sulk'] = sim.state.tick + 5000;
    expect(rung('svala').text).toBe(D.words.sulk);
    expect(sim.state.flags.called).toBeUndefined();
  });
});

describe('what a trader has', () => {
  it('is sold once, for silver, and does something', () => {
    for (const who of D.who) for (const q of who.fine) {
      sim = day();
      if (q.after) sim.give(q.after);
      expect(flat(rung(who.id, q.cost - 1).rows).some((r) => r.line === `buy the ${content.items[q.item].name}`)).toBe(false);
      expect(say(`buy the ${content.items[q.item].name}`).text).toBe(D.words.noSilver);
      sim.p.gold = q.cost;
      const row = flat(say('trade').rows).find((r) => r.line === `buy the ${content.items[q.item].name}`)!;
      expect(row, q.item).toBeDefined();
      expect(say(row.line!).text).toContain(q.sold);
      expect([sim.p.gold, sim.p.inv[q.item]]).toEqual([0, 1]);
      sim.p.gold = 3000;
      expect(say(`buy the ${content.items[q.item].name}`).text).not.toContain(q.sold);
    }
  });

  it('can be haggled over, once', () => {
    rung('torvi');
    const price = (rows: ChoiceRow[]): number => Number(/(\d+) silver/.exec(flat(rows).find((r) => /sabre/.test(r.label))!.label)![1]);
    const full = price(say('trade').rows);
    const less = say('haggle');
    expect(less.text).toContain('a tenth off');
    expect(price(less.rows)).toBe(Math.round(full * 0.9));
    expect(price(say('haggle').rows)).toBe(full);
  });

  it('is bought and sold by the handful, and what is wanted that day fetches three times as much, out of a purse that empties', () => {
    rung('svala', 100);
    expect(say('buy two fire pots').text).toContain('2 fire pots');
    expect([sim.p.gold, sim.p.inv.firepot]).toEqual([100 - 2 * D.buys.firepot, 2]);
    sim.give('pelt', 3), sim.give('amber', 3), sim.give('icebearhead');
    const said = say('trade');
    const each = Object.fromEntries(['pelt', 'amber'].map((id) => [id, Number(/(\d+) silver/.exec(flat(said.rows).find((r) => r.line === `sell 1 ${content.items[id].name}`)!.label)![1])]));
    for (const id of ['pelt', 'amber']) if (said.text.includes(content.items[id].plural ?? `${content.items[id].name}s`)) expect(each[id]).toBe(3 * content.frontier!.posts!.sells[id]);
    sim.p.gold = 0;
    say('sell the white bear\'s head');
    expect(sim.p.gold).toBe(content.frontier!.posts!.sells.icebearhead);
    sim.p.inv.icebearhead = 30;
    say('sell everything');
    expect(sim.p.gold).toBeLessThanOrEqual(D.purse.holds + 36);
    expect(sim.p.inv.icebearhead).toBeGreaterThan(5);
  });
});

describe('what a trader knows', () => {
  it('is somewhere on this side of the same walls, new to the player, and goes on the map until it is found', () => {
    for (const [ask, kind] of [['a way down into the ground', 'way'], ['something worth seeing', 'sight'], ['a great beast', 'beast']] as const) {
      sim = day();
      rung('botolf');
      const at = parseWild(sim.state.room)!;
      const to = nearestNew(sim, at, kind)!;
      const id = wildId(...to);
      const said = say(`ask the way to ${ask}`);
      expect(said.text).not.toMatch(/%/);
      expect(sim.p.gold).toBe(2000 - D.tell[kind] * bandOf(content, ...at));
      expect(sim.state.flags[`goal.hunt.tip.${id}`]).toBe(id);
      expect(zoneAt(content, ...to)).toBe(zoneAt(content, ...at));
      if (kind === 'way') expect(planUnder(content, ...to)).toBeTruthy();
      if (kind === 'beast') expect(huntAt(content, ...to)?.k).toBe(0);
      expect(tasks(sim).open.some((t) => t.id === `tip.${id}`)).toBe(true);
      // And they will take somebody there, who is then where it is, and has no more need to be told.
      const offer = say('ride with a carrier');
      const rows = offer.rows;
      expect(rows.length, `${kind}: ${offer.text} ${JSON.stringify(at)} ${JSON.stringify(to)}`).toBeGreaterThan(1);
      const row = rows.find((r) => r.line?.startsWith('be taken to'))!;
      const silver = sim.p.gold;
      const tick = sim.state.tick;
      const go = rows.find((r) => r.line && r.label.toLowerCase().includes(kind === 'way' ? 'a way down' : kind === 'beast' ? 'a great beast' : '')) ?? row;
      say(go.line!);
      expect(sim.p.gold).toBeLessThan(silver);
      expect(sim.state.tick).toBeGreaterThan(tick);
      if (kind !== 'sight') expect([sim.state.room, sim.state.flags[`goal.hunt.tip.${id}`], sim.state.flags.called]).toEqual([id, undefined, undefined]);
    }
  });
});

describe('a far-glass', () => {
  it('puts the country round about on the map, by day, from anywhere out of doors, and is offered where there is more to see', () => {
    sim.give('farglass');
    sim.enterRoom(shelters[0].id, 160, 150);
    expect(offered(sim)).toContain('use the far-glass');
    expect(type(sim, 'use the far-glass').join()).toContain('Everything is suddenly much nearer');
    expect(sim.state.flags[`spy.${shelters[0].id}`]).toBeGreaterThan(4);
    expect(offered(sim)).not.toContain('use the far-glass');
    expect(type(sim, 'look through the far-glass').join()).toContain(D.words.glassAgain);
    sim.state.tick += DAY_LENGTH / 2;
    const at = shelters[0].at;
    sim.enterRoom(wildId(at[0], at[1] + 1), 160, 150);
    expect(type(sim, 'use the far-glass').join()).toContain(D.words.glassDark);
  });
});

/** Out in the open country with so many of something that has seen the player. */
function set(kind: string, n: number, level = 0): Sim {
  const s = day();
  const [x, y] = shelters[0].at;
  s.enterRoom(wildId(x, y), 160, 145);
  s.rs.actors = [];
  for (let k = 0; k < n; k++) { s.spawn(kind, 236 + 12 * k, 138 + 8 * k, level); }
  for (const a of s.rs.actors) a.ai.seen = 1;
  s.drain();
  return s;
}

describe('a fire pot', () => {
  it('is offered in a fight, bursts on what it is thrown at, and burns whatever else is near', () => {
    sim = set('bandit', 3);
    sim.give('firepot', 2);
    expect(offered(sim)).toContain('throw a fire pot');
    const was = sim.rs.actors.map((a) => a.hp);
    sim.step([{ t: 'say', line: 'throw a fire pot' }]);
    expect(sim.p.inv.firepot).toBe(1);
    for (let k = 0; k < 60; k++) sim.step();
    const hurt = was.filter((hp, k) => { const a = sim.rs.actors[k]; return !a || a.hp < hp; }).length;
    expect(hurt).toBeGreaterThan(1);
    // Not at nobody.
    const calm = day();
    calm.enterRoom(shelters[0].id, 160, 150);
    calm.give('firepot');
    calm.rs.actors = [];
    expect(type(calm, 'throw the fire pot').join()).toContain(D.words.potWhere);
    expect(calm.p.inv.firepot).toBe(1);
  });
});

describe('a hound', () => {
  it('keeps at heel, sits when there is nothing doing, comes from place to place, and is there when the game is opened again', () => {
    sim.give('hound');
    sim.enterRoom(shelters[0].id, 160, 150);
    sim.rs.actors = [];
    for (let k = 0; k < 160; k++) sim.step();
    expect(sim.state.hound).toMatchObject({ room: shelters[0].id, act: 'sit' });
    for (let k = 0; k < 40; k++) sim.step([{ t: 'move', dx: 1, dy: 0 }]);
    sim.step([{ t: 'move', dx: 0, dy: 0 }]);
    for (let k = 0; k < 30; k++) sim.step();
    expect(Math.abs(sim.state.hound!.x - sim.p.x)).toBeLessThan(40);
    sim.enterRoom('village', 160, 150);
    sim.step();
    expect(sim.state.hound!.room).toBe('village');
    const back = new Sim(content, { behaviours, seed: 1 });
    back.state = JSON.parse(JSON.stringify(sim.state));
    expect(greatHands.hound!(back)).toMatchObject([{ key: 'hound' }]);
    back.lose('hound');
    back.step();
    expect(back.state.hound).toBeUndefined();
  });

  it('goes for whatever is about to strike, and makes a fight go better and not go by itself', () => {
    const left = (hound: boolean, seed: number): number => {
      const s = set('timberwolf' in content.enemies ? 'timberwolf' : 'wolf', 3, 2);
      s.state.rng = seed;
      s.give('longsword'), (s.p.weapon = 'longsword');
      if (hound) s.give('hound');
      brawl(s, LIVELY, 1500);
      return s.p.dead ? 0 : s.p.hp;
    };
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    const [alone, both] = [false, true].map((h) => seeds.reduce((n, k) => n + left(h, k), 0) / seeds.length);
    expect(both).toBeGreaterThan(alone);
    // Left to it, she does not clear a camp out there.
    const s = set('barebandit', 3, 5);
    s.give('hound');
    s.p.hp = s.p.maxHp = 1e6;
    for (let k = 0; k < 400; k++) s.step();
    expect(s.rs.actors.filter((a) => hostile(s, a)).length).toBeGreaterThan(1);
    expect(s.rs.actors.some((a) => a.hp < a.ai.max!)).toBe(true);
  });

  it('lets a camp that has not seen anybody be', () => {
    const s = set('bandit', 2);
    for (const a of s.rs.actors) (a.ai.seen = 0), (a.ai.post = 30), (a.ai.px = a.x), (a.ai.py = a.y);
    s.p.x = 30;
    s.give('hound');
    for (let k = 0; k < 200; k++) s.step();
    expect(s.rs.actors.every((a) => a.ai.post > 0 && a.act !== 'dead')).toBe(true);
  });

  it('can be named, petted, fed and spoken to, by either name', () => {
    sim.give('hound');
    sim.enterRoom('village', 160, 150);
    const N = content.frontier!.hound!;
    expect(type(sim, 'pet the hound').join()).toContain('the hound');
    expect(type(sim, 'call her Old Nettle').join()).toContain('"Old Nettle," you say');
    expect(type(sim, 'pet Old Nettle').join()).toContain('Old Nettle');
    expect(type(sim, 'old nettle, sit').join()).toContain('Old Nettle sits');
    expect(type(sim, 'throw a stick').join()).toContain('You throw a stick');
    expect(type(sim, 'good dog').join()).toBe('Old Nettle knows.');
    expect(type(sim, 'feed old nettle').join()).toBe(N.words.noFood.replace('%n', 'Old Nettle'));
    sim.give('smokedmeat');
    expect(type(sim, 'give the smoked meat to the hound').join()).toContain('It does not touch the sides');
    expect(sim.p.inv.smokedmeat ?? 0).toBe(0);
    expect(type(sim, 'drop the hound').join()).toContain(String(content.items.hound.keep));
  });
});

describe('an outpost', () => {
  it('can have what it still wants sent for, for silver', () => {
    const camp: [number, number] = (() => { for (let r = 7; r < 20; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && siteAt(content, x, y) && bandOf(content, x, y) > 0 && !roomOf(content, wildId(x, y))!.things?.some((t) => t.id === 'gate')) return [x, y]; throw new Error('none'); })();
    sim.enterRoom(wildId(...camp), 160, 150);
    sim.rs.actors = [];
    type(sim, 'claim the camp');
    sim.p.gold = 500;
    sim.drain();
    sim.step([{ t: 'say', line: 'build' }]);
    const rows = sim.drain().flatMap((e) => (e.t === 'choose' ? flat(e.rows) : []));
    const row = rows.find((r) => r.line === 'send for the house')!;
    const cost = Number(/(\d+) silver/.exec(row.label)![1]);
    expect(cost).toBeGreaterThan(20);
    expect(type(sim, row.line!).join()).toContain('It is nearly square');
    expect(sim.p.gold).toBe(500 - cost);
    expect(sim.p.inv.nails ?? 0).toBe(0);
    sim.p.gold = 3;
    expect(type(sim, 'send for the lookout').join()).toBe(content.frontier!.posts!.words.noSilver);
  });
});
