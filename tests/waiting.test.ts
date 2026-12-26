import { describe, expect, it } from 'vitest';
import { inLee, kindle, stage, warmth, drift, bite } from '../src/engine/cold';
import { kindAt, roomOf, wildId } from '../src/engine/frontier';
import type { Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { game, offered, thought, type } from './helpers';

// Waiting: whatever a place wants that only time brings can be waited for by a button there, and a
// fair try at making somewhere warm is let be one (src/engine/waiting.ts, settle.ts, cold.ts).

const DAY = 9600;
const CROFT = 'wild_1_3';
const NIGHT = 0.6 * DAY;

/** Out in the country in the winter, after the first story, with nothing hostile here. */
function out(room: string, sky = 'overcast', x = 160, y = 150): Sim {
  const sim = game();
  sim.state.flags['hearth.lit'] = true;
  sim.state.flags['sky.is'] = sky;
  sim.p.inv.flint = 1;
  sim.enterRoom(room, x, y);
  sim.rs.actors = [];
  for (const s of sim.room.spawns ?? []) sim.rs.dead.push(s.id), ((sim.rs.deadAt ??= {})[s.id] = sim.state.tick);
  sim.drain();
  return sim;
}
const till = (sim: Sim, line: string, n = 400): string[] => {
  const said = type(sim, line);
  for (let i = 0; i < n; i++) sim.step();
  return said;
};

describe('waiting', () => {
  it('is offered at the Giant\'s Table by day, wherever the player stands, and brings the rune', () => {
    const sim = game('dolmen', 30, 170);
    sim.rs.actors = [];
    expect(thought(sim)).toContain('wait until night');
    expect(type(sim, 'wait until night').join()).toMatch(/begun to glow/);
    expect(offered(sim)).not.toContain('wait until night');
    sim.p.x = 160, sim.p.y = 136;
    type(sim, 'read rune');
    expect(sim.p.words).toContain('word:sol');
    sim.passTime(DAY / 2);
    expect(offered(sim)).not.toContain('wait until night');
  });

  it('is offered where something the player looks for opens only at night, and says so when it will be cold', () => {
    let room = '';
    for (let y = 3; y < 14 && !room; y++) for (let x = -8; x < 9 && !room; x++) if (['crags', 'shrine'].includes(kindAt(content, x, y) ?? '') && roomOf(content, wildId(x, y))!.things!.some((t) => t.take === 'rimeice' && t.when === 'night')) room = wildId(x, y);
    const sim = out(room, 'clear');
    expect(offered(sim).filter((l) => /^wait/.test(l))).toEqual([]);
    type(sim, 'where from rimeice');
    expect(offered(sim)).toContain('wait until night');
    kindle(sim, sim.p.x, sim.p.y);
    expect(till(sim, 'wait until night', 0).join()).toMatch(/feed it/);
    expect(sim.things().some((t) => t.take === 'rimeice')).toBe(true);
    // Their own fire has been kept in, and has kept them warm.
    expect(stage(sim)).toBe(0);
    expect(drift(sim)).toBeGreaterThan(0);
  });

  it('beside a fire keeps the fire in, however it is asked for', () => {
    for (const line of ['wait', 'wait until night', 'rest', 'sleep']) {
      const sim = out('wild_2_5', 'clear');
      kindle(sim, sim.p.x, sim.p.y);
      type(sim, line);
      expect(warmth(sim), line).toBeGreaterThan(90);
      expect(drift(sim), line).toBeGreaterThan(0);
    }
  });

  it('can be done through a storm in the open, for a price the button names', () => {
    const sim = out('wild_2_5', 'blizzard');
    expect(offered(sim)).toContain('wait out the storm');
  });
});

describe('an empty house', () => {
  it('can have its fire lit as soon as it has a roof and something to burn, and still wants the rest', () => {
    const sim = out(CROFT, 'overcast', 200, 140);
    sim.p.inv.firewood = 2;
    type(sim, 'mend the roof');
    expect(offered(sim)).toContain('light the fire in the hut');
    const said = type(sim, 'light the fire in the hut').join(' ');
    expect(said).toMatch(/smoke going up/);
    expect(said).toMatch(/still wants .*something to eat/);
    // It is warm there now, though nobody comes until there is something to eat.
    sim.p.warm = 40;
    sim.step();
    expect(drift(sim)).toBeGreaterThan(0);
    expect(offered(sim)).toContain('enter');
    expect(offered(sim)).not.toContain('wait for somebody to come');
    Object.assign(sim.p.inv, { firewood: 3, smokedmeat: 1 });
    type(sim, 'stack wood');
    expect(type(sim, 'hang food').join(' ')).toMatch(/Hild/);
    expect(offered(sim)).toContain('wait for somebody to come');
    till(sim, 'wait for somebody to come');
    expect(sim.state.flags[`back.${CROFT}.come`]).toBeTruthy();
  });

  it('can be waited at through the night, for whoever will come by daylight', () => {
    const sim = out(CROFT, 'overcast', 200, 140);
    sim.state.tick = NIGHT;
    Object.assign(sim.p.inv, { firewood: 4, smokedmeat: 1 });
    for (const line of ['mend the roof', 'stack wood', 'hang food', 'light the fire in the hut']) type(sim, line);
    till(sim, 'wait for somebody to come');
    expect(sim.state.flags[`back.${CROFT}.come`]).toBeTruthy();
    expect(sim.daylight()).toBe(1);
  });

  it('wants something to burn before a fire', () => {
    const sim = out(CROFT, 'overcast', 200, 140);
    sim.p.inv.firewood = 1;
    type(sim, 'mend the roof');
    // The stack that was left against the wall would do; but not once it has been carried off.
    type(sim, 'take the woodpile');
    sim.p.inv.firewood = 0;
    expect(type(sim, 'light the fire in the hut').join()).toMatch(/nothing to burn/);
  });
});

describe('the wind', () => {
  it('is less, close in under a wall', () => {
    const sim = out(CROFT, 'wind');
    const h = [...sim.room.scene.props, ...sim.room.scene.when!.flatMap((w) => w.props ?? [])].find((p) => p.t === 'hall')!;
    sim.p.x = h.x + (h.w ?? 60) / 2, sim.p.y = h.y + 6;
    expect(inLee(sim)).toBe(true);
    const near = bite(sim);
    sim.p.x = 20, sim.p.y = 176;
    expect(inLee(sim)).toBe(false);
    expect(near).toBeLessThan(bite(sim));
  });
});
