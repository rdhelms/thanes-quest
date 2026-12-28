import { describe, expect, it } from 'vitest';
import { wildId } from '../src/engine/frontier';
import { content } from '../src/game/content';
import { game, offered, type } from './helpers';

// A pack let fall is one thing to pick up again, whatever was in it.

const GOODS = { pelt: 6, venison: 3, whetstone: 1, silverbar: 2, potion: 2, arrow: 20 };
const laden = (room = wildId(3, -9)) => {
  const sim = game(room, 160, 140);
  sim.rs.actors = [];
  for (const [id, n] of Object.entries(GOODS)) if (content.items[id]) sim.give(id, n);
  return sim;
};
const say = (sim: ReturnType<typeof laden>, line: string): string => type(sim, line).join(' ');

describe('a pack put down', () => {
  it('can be put down with no fight on, and taken up again whole', () => {
    const sim = laden();
    const was = { ...sim.p.inv };
    say(sim, 'drop my pack');
    expect(sim.rs.ground!.length).toBeGreaterThan(2);
    expect(offered(sim)).toContain('pick up my pack');
    expect(offered(sim).filter((l) => l.startsWith('take '))).toEqual([]);
    expect(say(sim, 'pick up my pack')).toMatch(/gather it all up/);
    expect(sim.p.inv).toEqual(was);
    expect(sim.rs.ground ?? []).toEqual([]);
    expect(say(sim, 'pick up my pack')).toMatch(/on your back/);
  });

  it('is known by whatever it is called', () => {
    for (const line of ['take my pack', 'pick my pack up', 'take everything', 'take all', 'get all my things', 'take it all', 'pick up everything', 'grab my stuff', 'take the pack', 'put my pack back on', 'pick up all my things', 'take all of it']) {
      const sim = laden();
      say(sim, 'drop my pack');
      say(sim, line);
      expect(sim.rs.ground ?? [], line).toEqual([]);
    }
  });

  it('is walked over to, and says what there was no room for', () => {
    const sim = laden();
    say(sim, 'drop my pack');
    while (sim.fits('pelt')) sim.give('pelt');
    expect(say(sim, 'pick up my pack')).toMatch(/Still on the ground: .*pelt|no room/);
    expect(sim.rs.ground!.length).toBeGreaterThan(0);
  });

  it('is said to be where it was left', () => {
    const sim = laden();
    say(sim, 'drop my pack');
    sim.enterRoom(wildId(4, -9), 160, 140);
    expect(say(sim, 'pick up my pack')).toMatch(/let it fall at \w/);
  });
});

describe('ice, thrown', () => {
  it('is a shock to something with a fire in it, the first time', () => {
    const sim = game(wildId(3, -9), 160, 140);
    sim.rs.actors = [];
    sim.spawn('clinker', 190, 140);
    const foe = sim.rs.actors.find((a) => a.ref === 'clinker')!;
    foe.ai.post = 0;
    sim.give('rimeice', 2);
    for (let i = 0; i < 60; i++) sim.step([]);
    const was = foe.hp;
    sim.drain();
    sim.step([{ t: 'say', line: 'throw the rime ice at it' }]);
    expect(sim.drain().map((e) => (e.t === 'note' ? e.text : '')).join(' ')).toMatch(/pane of glass/);
    expect(foe.hp).toBeLessThan(was);
    expect(sim.p.inv.rimeice).toBe(1);
  });
});
