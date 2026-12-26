import { describe, expect, it } from 'vitest';
import '../src/game/all';
import { sightsCheck } from '../tools/sights';
import { Player } from '../tools/player';
import { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

/** A game in the hollow, with the snow still hanging. */
const held = (): Player => {
  const p = new Player();
  const sim = new Sim(content, { behaviours });
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'quest:hearth': 5, 'quest:north': 6, 'gate.open': true, 'still.path1': true, 'still.path2': true, 'still.told': true, 'still.deep': true, 'hollow.found': true });
  p.load(sim.state);
  p.sim.enterRoom('hollow', 160, 150);
  p.shell.modals = [];
  return p;
};

describe('the skyline keeps its promises', () => {
  it('can be walked to, all of it, and says why wherever it cannot', () => {
    const { seen, shut, bad } = sightsCheck(undefined, 9);
    expect(seen).toBeGreaterThan(80);
    expect(shut).toBeGreaterThan(200);
    expect(bad).toEqual([]);
  }, 90_000);

  it('keeps the town shut off while the snow hangs, and says so', () => {
    const p = held();
    const { said } = p.do('go to the town');
    expect(said.join(' ')).toContain('Past her there is no path');
    expect(p.sim.state.room).toBe('hollow');
  });

  it('lets somebody see the town before the walk home, and still has the walk to tell', () => {
    const p = held();
    p.sim.give('ember');
    p.sim.teach('word:iska');
    p.do('iska');
    p.do('give the coal to her');
    for (const [line, room] of [['go to the town', 'farroad'], ['go to the town', 'fartown'], ['go south', 'farroad'], ['go south', 'hollow']]) {
      p.do(line);
      expect(p.sim.state.room, line).toBe(room);
      expect(p.sim.state.flags['thaw.home']).toBeFalsy();
    }
    expect(p.do('go south').said.join(' ')).toContain('Fourteen days, on foot');
    expect(p.sim.state.room).toBe('village');
  });
});
