// What can be built up again in the country: src/engine/raise.ts. The long look at it, a year with each
// built, in one order and another, is `npm run qa -- raise`.

import { describe, expect, it } from 'vitest';
import { atlas } from '../src/engine/atlas';
import { command } from '../src/engine/commands';
import { chart } from '../src/engine/atlas';
import { roomOf } from '../src/engine/frontier';
import { tasks } from '../src/engine/goals';
import { lived } from '../src/engine/settle';
import type { Shell } from '../src/engine/shell';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { raise } from '../src/game/data/raise';
import { finished } from '../tools/finished';
import { yearOf } from '../tools/raise';
import './whole';

const said = (sim: Sim): string => sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ');
const type = (sim: Sim, line: string): string => (sim.drain(), command(sim, line), said(sim));
function days(sim: Sim, n: number): void {
  for (let left = Math.round(n * DAY_LENGTH); left > 0; left -= 400) {
    sim.passTime(Math.min(400, left));
    sim.state.tick += 19 - (sim.state.tick % 20);
    sim.step();
  }
}
const offers = (shell: Shell): string[] => (shell.modals = [], shell.suggest().map((o) => o.line));
function at(shell: Shell, room: string): Sim {
  const { sim } = shell;
  sim.enterRoom(room, 160, 160);
  sim.rs.dead.push(...(roomOf(content, room)!.spawns ?? []).map((s) => s.id));
  sim.muster();
  for (let i = 0; i < 5; i++) sim.step();
  return sim;
}
/** A finished save on its second morning, at a place. */
function there(room: string, houses = 9): Shell {
  const shell = finished(houses);
  days(shell.sim, 0.3);
  at(shell, room);
  return shell;
}
const [bridge] = raise.works;

describe('what can be built again', () => {
  it('is not to be done before the story is over', () => {
    const sim = new Sim(content, { behaviours });
    sim.enterRoom('ford', 160, 160);
    const was = type(sim, 'look');
    command(sim, bridge.say);
    expect(sim.state.flags['raise.bridge']).toBeUndefined();
    expect(was).not.toContain(bridge.hint);
  });

  it('is in no list until it is taken up, and is hinted at where it stood', () => {
    const shell = there('ford');
    const { sim } = shell;
    expect(tasks(sim).open.some((t) => t.id.startsWith('raise'))).toBe(false);
    expect(type(sim, 'look')).toContain(bridge.hint);
    expect(offers(shell)).toContain(bridge.say);
    type(sim, bridge.say);
    // How it is to be done comes first, and nobody can get on with it until that is settled.
    expect(offers(shell)).toContain('decide');
    expect(offers(shell)).not.toContain('dig stone');
    expect(type(sim, 'take the stone from the river')).toContain('two trunks');
    expect(tasks(sim).open.some((t) => t.id === 'raise:bridge')).toBe(true);
    // There is nothing to work with, until there is.
    expect(offers(shell)).not.toContain('work on it');
    type(sim, 'dig stone');
    expect(offers(shell)).toContain('work on it');
  });

  it('takes stone out of the ground, and what is carried to it, and one day of work in a day', () => {
    const { sim } = there('ford');
    command(sim, bridge.say);
    command(sim, 'dig it from the bank');
    type(sim, 'dig stone');
    expect(sim.state.flags['raise.bridge.stone']).toBe(1);
    sim.p.inv.trunk = 1;
    type(sim, 'put the trunk down');
    expect(sim.p.inv.trunk ?? 0).toBe(0);
    expect(sim.state.flags['raise.bridge.timber']).toBe(1);
    type(sim, 'work');
    expect(sim.state.flags['raise.bridge.work']).toBe(1);
    type(sim, 'work');
    expect(sim.state.flags['raise.bridge.work']).toBe(1);
  });

  it('gives one loose stone in a day to bare hands, as many as there is time for to a pick, and a trunk for every tree there is', () => {
    const { sim } = there('ford');
    command(sim, bridge.say);
    command(sim, 'dig it from the bank');
    const n = (what: string): number => Number(sim.state.flags[`raise.bridge.${what}`] ?? 0);
    type(sim, 'dig stone');
    expect(type(sim, 'dig stone')).toContain('wants a pick');
    expect(n('stone')).toBe(1);
    sim.p.inv.pickaxe = 1;
    const tick = sim.state.tick;
    type(sim, 'dig stone');
    expect(n('stone')).toBe(2);
    expect(sim.state.tick - tick).toBeGreaterThanOrEqual(1000);
    // Trees do not stand up again.
    sim.p.inv.hatchet = 1;
    const pines = sim.room.scene.props.filter((p) => p.t === 'pine').length;
    for (let i = 0; i < pines + 2; i++) sim.state.flags['raise.bridge.timber'] = 0, type(sim, 'fell a tree');
    expect(n('timber')).toBe(0);
    expect(type(sim, 'fell a tree')).toContain('nothing now');
  });

  it('sells a pick to whoever wants stone, and charges for a cart by what it brings', () => {
    const { sim } = there('ford');
    command(sim, bridge.say);
    command(sim, 'dig it from the bank');
    sim.enterRoom('village', 160, 150);
    sim.drain();
    const { stone = 0, timber = 0 } = bridge.stages[0].wants;
    const cost = 3 * (Math.min(3, stone) + Math.min(3, timber));
    sim.p.gold = cost - 1;
    expect(type(sim, 'send for a cart of stuff')).toContain(`${cost} silver`);
    expect(sim.p.gold).toBe(cost - 1);
    sim.p.gold = cost;
    type(sim, 'send for a cart of stuff');
    expect(sim.p.gold).toBe(0);
    const odd = sim.rs.actors.find((a) => a.ref === 'odd')!;
    [sim.p.x, sim.p.y] = [odd.x, odd.y + 6];
    sim.p.gold = 30;
    type(sim, 'buy a pick');
    expect(sim.p.inv.pickaxe).toBe(1);
    expect(sim.p.gold).toBeLessThan(30);
  });

  it('brings whoever has been helped, once, and only while it wants doing', () => {
    const run = (owed: boolean): number => {
      const { sim } = there('ford');
      command(sim, bridge.say);
      command(sim, 'take the stone from the river');
      if (owed) for (const p of lived(sim)) sim.state.flags[`helped.${p.id}`] = 1;
      command(sim, 'send for hild');
      expect(sim.state.flags['raise.bridge.asked']).toBe(owed ? 'hild' : '');
      Object.assign(sim.state.flags, { 'raise.bridge.stone': 6, 'raise.bridge.timber': 2 });
      sim.enterRoom('village', 160, 150);
      let came = 0;
      for (let d = 0; d < 3; d++) days(sim, 1), (came += sim.state.flags['raise.bridge.new'] ? 1 : 0);
      return came;
    };
    expect(run(false)).toBe(0);
    expect(run(true)).toBeGreaterThan(0);
  });

  it('stands on the map, in what is said there, and among the achievements, once it is done', () => {
    const y = yearOf(['bridge'], 13);
    const f = y.sim.state.flags;
    expect(y.wrong).toEqual([]);
    expect(f['raised.ford']).toBe('bridge');
    expect(f['feat.raised1'] ?? tasks(y.sim).open.every((t) => t.id !== 'raise:bridge')).toBeTruthy();
    f['seen.ford'] = true;
    expect(chart(content, f, 'village').some((c) => c.mark === 'built.bridge')).toBe(true);
  }, 30000);

  it('works in the order it is done in, whichever that is', () => {
    const y = yearOf(['drove', 'beacon'], 14, false, false, 1);
    expect(y.wrong).toEqual([]);
    expect(Object.keys(y.done).sort()).toEqual(['beacon', 'drove']);
  }, 30000);

  it('is not lit for ever by a beacon nobody brings wood to', () => {
    const { sim } = there('wild_3_-3', 1);
    Object.assign(sim.state.flags, { 'raise.beacon': 1, 'raise.beacon.at': 4, 'raised.wild_3_-3': 'beacon', 'raise.beacon.how': 0, 'raise.beacon.wood': 2 });
    sim.enterRoom('village', 160, 150);
    days(sim, 4);
    expect(sim.state.flags['raise.beacon.wood']).toBe(0);
    sim.p.inv.firewood = 3;
    at({ sim, modals: [] } as unknown as Shell, 'wild_3_-3');
    type(sim, 'stack wood for the beacon');
    expect(sim.state.flags['raise.beacon.wood']).toBe(3);
  });

  it('has a map to be drawn on in every season', () => {
    const { sim } = there('ford');
    for (let d = 0; d < 20; d++) {
      days(sim, 1);
      for (const s of atlas(sim).spots) expect([0, 1, 2]).toContain(s.thaw);
    }
  });

  it('says nothing twice in two voices', () => {
    const lines = Object.values(raise.say).flatMap((s) => [s.idea, s.site, s.done]).filter((x): x is string => !!x);
    expect(new Set(lines).size).toBe(lines.length);
    for (const w of raise.works) expect(w.stages).toHaveLength(4);
  });
});
