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
    expect(fresh(sim, 'quests')).toEqual(['hearth']);
    look(sim, 'quests');
    // What is there to be used or put on is news; an armful of wood, or a torch, is not.
    for (const id of ['torch', 'firewood', 'bow']) sim.give(id);
    expect(fresh(sim, 'quests')).toEqual([]);
    expect(fresh(sim, 'bag')).toEqual(['bow']);
  });

  it('is marked in the menu and the bag', () => {
    const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
    shell.modals = [];
    shell.sim.give('bow');
    shell.bag();
    const bag = shell.modal!;
    expect(bag.k === 'list' && bag.fresh).toEqual([0]);
    shell.modals = [];
    shell.bag();
    const again = shell.modal!;
    expect(again.k === 'list' && again.fresh).toEqual([]);
  });
});

describe('what is earned waits its turn', () => {
  /** A game with what it takes for a scene, in the room it is played in, and everything told so far read. */
  const at = (room: string, x: number, y: number, flags: Record<string, unknown>, more: (sim: Sim) => void = () => {}): Shell => {
    const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
    shell.modals = [];
    // (The first hint of a new game is read, and gone.)
    for (let i = 0; i < 300; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
    Object.assign(shell.sim.state.flags, flags);
    more(shell.sim);
    shell.sim.enterRoom(room, x, y, 'up');
    return shell;
  };
  /** What is put over the picture that was earned or learned, and how long after the scene it came. */
  const run = (shell: Shell, ticks: number): string[] => {
    const seen: string[] = [];
    shell.boards = true;
    for (let i = 0; i < ticks; i++) {
      if (shell.modal) shell.keyDown(shell.modal.k === 'list' ? 'Escape' : 'Enter');
      shell.tick();
      for (const g of shell.gains.splice(0)) seen.push(`${g.k} ${g.name ?? ''} ${g.did ?? ''}`);
      if (/^(?:New quest|New perk|Quest complete|Tip:)/.test(shell.noteText)) seen.push(shell.noteText);
    }
    return seen;
  };
  const quest = (id: string, n: number): Record<string, unknown> => ({ [`quest:${id}`]: n });
  const SCENES: [string, () => Shell, string | null, string][] = [
    ['the fire on the hearth', () => at('hall', 176, 112, { ...quest('hearth', 4), 'hall.sat': true, 'hall.heard': true, 'hall.laid': true, 'marta.stopped': true }, (sim) => (sim.give('flint'), sim.teach('word:iska'))), 'strike flint', 'village'],
    ['the woman at the ford', () => at('village', 160, 150, { 'bier.gone': true, 'bier.owed': true, 'bier.light': true, 'bier.yes': true, ...quest('bounty', 3) }, (sim) => sim.drain()), 'go to the ford', 'inn'],
    ['the boy given his place', () => at('village', 160, 150, { 'boy.home': true, 'dawned.boy.home': true, 'winter.broken': true, 'sol.said': true }), null, 'inn'],
    ['the guards stood down', () => at('northgate', 160, 150, { 'seen.northgate': true, 'gate.met': true, ...quest('north', 3) }, (sim) => (sim.give('ring'), sim.teach('word:sol'))), 'sol', 'inn'],
    ['the coal given', () => at('hollow', 160, 134, { 'hollow.found': true, 'hollow.seen': true, 'hollow.joined': true, ...quest('north', 6) }, (sim) => sim.give('ember')), 'give ember to her', 'inn'],
  ];

  for (const [name, set, line, away] of SCENES)
    it(`shows nothing over ${name}, and all of it afterwards`, () => {
      const shell = set();
      // Something is waiting already, and something more is earned by the scene itself.
      shell.sim.award('test.before', 5);
      if (line === 'go to the ford') shell.sim.enterRoom('ford', 160, 150);
      else if (line) shell.submit(line, 'typed');
      expect(run(shell, 160)).toEqual([]);
      if (line && line !== 'go to the ford') expect(shell.sim.state.scored.length).toBeGreaterThan(1);
      shell.sim.enterRoom(away, 160, 130, 'up');
      expect(run(shell, 900).join('\n')).toContain('points');
    });

  it('is not lost if the game is closed before its turn has come', () => {
    const kept = new Map<string, string>();
    const open = (): Shell => {
      const shell = new Shell(content, { get: (k) => kept.get(k) ?? null, set: (k, v) => void kept.set(k, v) }, false, behaviours);
      shell.boards = true;
      return shell;
    };
    const first = open();
    first.modals = [];
    first.sim.enterRoom('village', 160, 150);
    first.sim.award('test', 45);
    first.tick();
    first.save('auto', true);
    expect(first.gains).toEqual([]);
    const second = open();
    expect(second.restore('auto')).toBe(true);
    const seen = run(second, 900).join('\n');
    expect(seen).toContain('points');
    // And once it has been shown, the next time the game is kept it is not kept with it.
    second.save('auto', true);
    expect(JSON.parse(kept.get('thanes-quest:save:auto')!).owed).toBeUndefined();
  });

  it('says where the story had got to in a sentence, where there is a board of quests for the rest', () => {
    for (const q of Object.values(content.quests).filter((d) => d.main))
      for (const stage of Object.keys(q.stages).map(Number).filter((n) => n < q.done)) {
        const sim = make();
        sim.setQuest(q.id, stage);
        const file = JSON.stringify({ v: 1, content: content.saveVersion, label: '', state: sim.state });
        const shell = new Shell(content, { get: (k) => (k.endsWith(':auto') ? file : null), set: () => {} }, false, behaviours);
        shell.boards = true;
        shell.restore('auto');
        expect(shell.noteText, `${q.id} ${stage}`).toContain(`${q.name}: `);
        expect(shell.noteText.length, shell.noteText).toBeLessThan(190);
      }
  });

  it('comes one thing at a time in ordinary play, never over a box, and says what each is for', () => {
    const shell = at('village', 160, 150, {});
    run(shell, 400);
    shell.sim.award('test', 45);
    shell.sim.state.flags['fire.made'] = true;
    shell.sim.setQuest('stores', 1);
    const seen: string[] = [];
    for (let i = 0; i < 700; i++) {
      if (shell.modal) shell.keyDown('Enter');
      shell.tick();
      const got = shell.gains.splice(0);
      expect(got.length).toBeLessThan(2);
      seen.push(...got.map((g) => `${g.k}: ${g.points} ${g.did ?? g.name ?? ''}`));
      if (/^New quest/.test(shell.noteText) && !seen.includes(shell.noteText)) seen.push(shell.noteText);
    }
    expect(seen.map((s) => s.split(':')[0])).toEqual(['points', 'feat', 'rank', 'New quest']);
    expect(seen[1]).toContain('You made a fire');
  });

  it('asks nobody for a hundred fights who has not been in any', () => {
    const sim = make();
    expect(feats(sim).filter((f) => /fight|bear/i.test(f.text) && !/without a fight/.test(f.text))).toEqual([]);
    sim.state.flags.kills = 30;
    expect(feats(sim).map((f) => f.id)).toContain('foes100');
  });

  it('has a condition that can be met for every feat, and says of each how it is done', () => {
    for (const f of content.feats!) {
      expect(f.did.length, f.id).toBeGreaterThan(5);
      if (!f.secret) expect(f.how.length, f.id).toBeGreaterThan(5);
    }
  });
});
