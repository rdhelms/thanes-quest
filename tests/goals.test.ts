// Quests to be taken up, feats, renown and its rewards, and what is new since the player last looked.
import { describe, expect, it } from 'vitest';
import { askers, feats, fresh, look, renown, tasks } from '../src/engine/goals';
import { Shell } from '../src/engine/shell';
import { Sim } from '../src/engine/sim';
import type { GameState, SimEvent } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

const make = (): Sim => new Sim(content, { seed: 3, behaviours });
const wait = (sim: Sim, n = 11): SimEvent[] => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) sim.step(), out.push(...sim.drain());
  return out;
};

describe('what there is to do', () => {
  it('has something to go on from the first step, and tells of people once they have been met', () => {
    const sim = make();
    expect(tasks(sim).leads.map((t) => t.id)).toEqual(['hearth']);
    sim.enterRoom('inn', 150, 150, 'up');
    expect(tasks(sim).leads.map((t) => t.id)).toEqual(expect.arrayContaining(['hearth', 'stores', 'wolves', 'errand']));
    expect(askers(sim)).toContain('gorm');
    sim.setQuest('stores', 1);
    expect(askers(sim)).not.toContain('gorm');
    expect(tasks(sim).open.map((t) => t.id)).toEqual(['stores']);
    sim.setQuest('stores', 2);
    expect(tasks(sim).done.map((t) => t.id)).toEqual(['stores']);
  });

  it('names nobody who does not exist', () => {
    for (const q of Object.values(content.quests)) if (q.lead) expect(content.chars[q.lead.who], q.id).toBeDefined();
    expect(new Set(content.feats!.map((f) => f.id)).size).toBe(content.feats!.length);
  });
});

describe('feats and renown', () => {
  it('says a feat is done once, keeps it for good, and counts it toward renown', () => {
    const sim = make();
    wait(sim);
    const was = renown(sim).points;
    sim.state.flags.kills = 1;
    expect(wait(sim).filter((e) => e.t === 'gain' && e.k === 'feat')).toHaveLength(1);
    expect(renown(sim).points).toBe(was + 5);
    sim.state.flags.kills = 0;
    expect(wait(sim).filter((e) => e.t === 'gain')).toHaveLength(0);
    expect(feats(sim).find((f) => f.id === 'foe')!.got).toBe(true);
  });

  it('does not give a secret away', () => {
    const f = feats(make()).find((x) => x.id === 'ash')!;
    expect(f.name + f.text).not.toMatch(/dog|girl/i);
  });

  it('pays a reward for each step up, once', () => {
    const sim = make();
    sim.award('test', 45);
    wait(sim);
    expect(renown(sim)).toMatchObject({ rank: 2, owed: 2 });
    const was = sim.p.maxHp;
    for (let i = 0; i < 3; i++) sim.step([{ t: 'say', line: 'claim health' }]);
    expect(sim.p.maxHp).toBe(was + 10);
    expect(renown(sim).owed).toBe(0);
  });

  it('is filled in for a game saved before there was any of it', () => {
    const sim = make();
    sim.state.flags.kills = 30;
    sim.state.score = 100;
    const old = structuredClone(sim.state) as GameState;
    delete old.feats, delete old.looked, delete old.rewards, delete old.rank;
    const on = new Sim(content, { saved: old, behaviours });
    expect(on.state.feats).toEqual(expect.arrayContaining(['foe', 'foes25']));
    expect(wait(on).filter((e) => e.t === 'gain')).toEqual([]);
    expect(fresh(on, 'quests')).toEqual([]);
    expect(renown(on).owed).toBeGreaterThan(0);
  });
});

describe('what is new', () => {
  it('is new until it is looked at', () => {
    const sim = make();
    expect(fresh(sim, 'quests')).toEqual(['hearth:0']);
    look(sim, 'quests');
    sim.give('torch');
    expect(fresh(sim, 'quests')).toEqual([]);
    expect(fresh(sim, 'bag')).toEqual(['torch']);
  });

  it('is marked in the menu and the bag', () => {
    const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
    shell.modals = [];
    shell.sim.give('torch');
    shell.bag();
    const bag = shell.modal!;
    expect(bag.k === 'list' && bag.fresh).toEqual([0]);
    shell.modals = [];
    shell.bag();
    const again = shell.modal!;
    expect(again.k === 'list' && again.fresh).toEqual([]);
  });
});
