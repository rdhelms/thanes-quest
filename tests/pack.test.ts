// A full pack is a choice, and a long road uses what is in it: engine/pack.ts.

import { describe, expect, it } from 'vitest';
import { command } from '../src/engine/commands';
import { HEAVE, over, road, roadText, shelf, walked } from '../src/engine/pack';
import { DAY_LENGTH, type Sim } from '../src/engine/sim';
import type { ChoiceRow, SimEvent } from '../src/engine/types';
import { game, type } from './helpers';

const HOUR = 400;
/** A pack with no room left in it, and a haunch of venison in the snow. */
function brimming(): Sim {
  const sim = game('pinewood', 200, 132);
  sim.rs.actors = [];
  while (sim.fits('pelt')) sim.give('pelt');
  while (sim.fits('potion')) sim.give('potion');
  sim.dropAt = { x: sim.p.x, y: sim.p.y };
  sim.give('venison');
  sim.dropAt = null;
  sim.drain();
  return sim;
}
const asked = (events: SimEvent[]): ChoiceRow[] => events.flatMap((e) => (e.t === 'choose' ? e.rows : []));
function tryTaking(sim: Sim): ChoiceRow[] {
  command(sim, 'take venison');
  return asked(sim.drain());
}
/** Early in the day, with only this carried. */
function packed(items: Record<string, number>, at = 0.1): Sim {
  const sim = game('pinewood', 200, 132);
  sim.rs.actors = [];
  for (const id of Object.keys(sim.p.inv)) delete sim.p.inv[id];
  Object.assign(sim.p.inv, items);
  sim.state.tick = 40 * DAY_LENGTH + Math.round(at * DAY_LENGTH);
  return sim;
}

describe('a full pack', () => {
  it('puts it to the player: something out for it, or carried all the same, or left', () => {
    const sim = brimming();
    const rows = tryTaking(sim);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    expect(rows[rows.length - 1].line).toBe('');
    expect(rows.some((r) => r.line === 'take venison anyway')).toBe(true);
    expect(sim.p.inv.venison ?? 0).toBe(0);
  });

  it('makes the room that is chosen, in the one line', () => {
    const sim = brimming();
    const pelts = sim.p.inv.pelt;
    type(sim, tryTaking(sim)[0].line!);
    expect(sim.p.inv.venison).toBe(1);
    expect(sim.p.inv.pelt).toBeLessThan(pelts);
    expect(over(sim)).toBe(false);
  });

  it('can be carried past what it was made for, but only so far', () => {
    const sim = brimming();
    type(sim, 'take venison anyway');
    expect(sim.p.inv.venison).toBe(1);
    for (let n = 0; n < 20; n++) sim.give('pelt');
    expect(sim.load()).toBeLessThanOrEqual(sim.limit() * HEAVE);
  });

  it('has a place in it for everything', () => {
    const sim = packed({ sword: 1, smokedmeat: 1, pelt: 2, flint: 1 });
    sim.p.weapon = 'sword';
    expect(['sword', 'smokedmeat', 'pelt', 'flint'].map((id) => shelf(sim, id))).toEqual([0, 1, 2, 3]);
  });
});

describe('a long road', () => {
  it('eats what was packed for it, and does whoever ate it good', () => {
    const sim = packed({ smokedmeat: 3 });
    const r = road(sim, 5 * HOUR);
    expect(r.meals).toBeGreaterThan(0);
    walked(sim, r);
    expect(sim.p.inv.smokedmeat ?? 0).toBe(3 - r.meals);
    expect(roadText(sim)).toContain(`${3 - r.meals} meal`);
  });

  it('is still walked on nothing, and leaves whoever walked it with no breath', () => {
    const sim = packed({});
    walked(sim, road(sim, 5 * HOUR));
    expect(sim.p.sp).toBeLessThan(sim.p.maxSp / 2);
  });

  it('takes longer in the dark without a light, and longer again with too much on the back', () => {
    const dusk = 0.5;
    const lit = road(packed({ torch: 1, smokedmeat: 3 }, dusk), 5 * HOUR);
    const blind = road(packed({ smokedmeat: 3 }, dusk), 5 * HOUR);
    expect([lit.light, lit.dark, blind.dark]).toEqual(['torch', false, true]);
    expect(blind.ticks).toBeGreaterThan(lit.ticks);
    const heavy = packed({ torch: 1, smokedmeat: 3, pelt: 15 }, dusk);
    expect(over(heavy)).toBe(true);
    expect(road(heavy, 5 * HOUR).ticks).toBeGreaterThan(lit.ticks);
  });

  it('asks nothing of anybody for an hour or two', () => {
    expect(road(packed({}), 2 * HOUR)).toMatchObject({ meals: 0, eat: [], dark: false });
  });
});
