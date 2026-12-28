// Quests to be taken up, feats, renown and its rewards, and what is new since the player last looked.
import { describe, expect, it } from 'vitest';
import { LEADS, askers, feats, featsPage, fresh, goalsPage, look, regarded, renown, tasks } from '../src/engine/goals';
import { Shell } from '../src/engine/shell';
import { Sim } from '../src/engine/sim';
import type { GameState, SimEvent } from '../src/engine/types';
import { wildId } from '../src/engine/frontier';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { priceOf } from '../src/engine/price';
import { popsOver, type Stage } from '../tools/pops';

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
    sim.state.flags['ash.home'] = true;
    const got = wait(sim).filter((e) => e.t === 'gain' && e.k === 'feat');
    expect(got).toMatchObject([{ name: 'Good Girl', points: 10 }]);
    expect(renown(sim).points).toBe(was + 10);
    sim.state.flags['ash.home'] = false;
    expect(wait(sim).filter((e) => e.t === 'gain')).toHaveLength(0);
    expect(feats(sim).map((f) => f.id)).toEqual(['ash']);
  });

  it('lists only what has been done, and says of the rest only that there is some', () => {
    const sim = make();
    expect(feats(sim)).toEqual([]);
    expect(featsPage(sim)).toHaveLength(1);
    sim.state.feats = ['ash', 'foes25'];
    expect(feats(sim).map((f) => f.name)).toEqual(['Hard to Kill', 'Good Girl']);
    expect(featsPage(sim).join(' ')).not.toMatch(/Greyback|muffler|the cup/i);
  });

  it('has a whole name for every feat, and says plainly and in full what was done', () => {
    for (const f of content.feats!) {
      // "Practice Makes" was taken for a name that had been cut off.
      expect(f.name, f.id).not.toMatch(/(?:\.\.\.|…|\b(?:makes|the|a|an|of|to|and|with|for|in|on|over|under))$/i);
      expect(f.name.length, f.name).toBeLessThan(26);
      expect(f.did, f.id).toMatch(/^[A-Z].*[.!]$/);
      expect(f.did.split(/\s+/).length, f.did).toBeGreaterThan(3);
      // It is read by itself, a month later: it has to say who did what.
      expect(f.did, f.id).toMatch(/\b(?:you|your)\b/i);
      expect(!!(f.if || f.count), f.id).toBe(!f.old);
    }
  });

  it('makes the hero stronger at each step up, by itself, and says how', () => {
    const sim = make();
    wait(sim);
    const { maxHp, maxSp, maxMp } = sim.p;
    sim.award('test', 45);
    const up = wait(sim).find((e) => e.t === 'gain' && e.k === 'rank');
    expect(up).toMatchObject({ name: 'Spoken Of' });
    expect(up && 'did' in up && up.did).toMatch(/\+5 health and \+5 stamina/);
    expect([sim.p.maxHp, sim.p.maxSp, sim.p.maxMp]).toEqual([maxHp + 5, maxSp + 5, maxMp]);
    wait(sim, 40);
    expect(sim.p.maxHp).toBe(maxHp + 5);
    // Typed from habit, "claim health" says what there has been, and gives nothing twice.
    sim.step([{ t: 'say', line: 'claim health' }]);
    expect(sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join()).toMatch(/\+5 health and \+5 stamina/);
    expect(sim.p.maxHp).toBe(maxHp + 5);
  });

  it('is one number wherever it is shown', () => {
    const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
    shell.modals = [];
    shell.sim.award('test', 45);
    shell.sim.state.flags['ash.home'] = true;
    for (let i = 0; i < 20; i++) shell.tick();
    const n = renown(shell.sim).points;
    expect(n).toBe(shell.sim.state.score + 10);
    expect(shell.renown).toBe(n);
    expect(goalsPage(shell.sim).join('\n')).toContain(`${n} renown`);
    expect(shell.whereabouts().score).toBe(n);
  });

  it('is filled in for a game saved before there was any of it', () => {
    const sim = make();
    sim.state.flags['ash.home'] = true;
    sim.state.score = 100;
    const old = structuredClone(sim.state) as GameState;
    delete old.feats, delete old.looked, delete old.rewards, delete old.rank;
    const on = new Sim(content, { saved: old, behaviours });
    expect(on.state.feats).toEqual(['ash']);
    expect(wait(on).filter((e) => e.t === 'gain')).toEqual([]);
    expect(fresh(on, 'quests')).toEqual([]);
    expect(on.state.rewards).toBe(renown(on).rank);
  });

  it('pays what an older game still had waiting to be claimed, and keeps what it had chosen and earned', () => {
    const sim = make();
    Object.assign(sim.state, { score: 100, feats: ['foe', 'ash'], rewards: 1, rank: 3, looked: {} });
    const was = [sim.p.maxHp, sim.p.maxSp, sim.p.maxMp];
    const on = new Sim(content, { saved: structuredClone(sim.state) as GameState, behaviours });
    expect(renown(on)).toMatchObject({ points: 115, rank: 3 });
    expect([on.p.maxHp, on.p.maxSp, on.p.maxMp]).toEqual([was[0], was[1] + 5, was[2] + 5]);
    expect(on.state.rewards).toBe(3);
    // And only once.
    const again = new Sim(content, { saved: structuredClone(on.state) as GameState, behaviours });
    expect(again.p.maxSp).toBe(on.p.maxSp);
  });
});

describe('the list of quests', () => {
  it('says where each goes on from where the player stands, and the main one first', () => {
    const sim = make();
    sim.setQuest('stores', 1);
    sim.setQuest('hearth', 1);
    const { open } = tasks(sim);
    expect(open[0].id).toBe('hearth');
    for (const t of open) expect(t.where, t.id).toMatch(/^[A-Z].+/);
  });

  it('names no person or place twice over, and goes by a name that is still true', () => {
    const sim = make();
    sim.setQuest('wolves', 1);
    expect(tasks(sim).open[0].name).toBe('Wolf Winter');
    sim.state.flags['winter.broken'] = true;
    expect(tasks(sim).open[0].name).not.toMatch(/winter/i);
  });

  it('lists a few of the people worth asking, and says how many more there are', () => {
    const sim = make();
    sim.enterRoom('inn', 150, 150, 'up');
    const { leads } = tasks(sim);
    expect(leads.length).toBeGreaterThan(LEADS);
    const page = goalsPage(sim).join('\n');
    expect(leads.filter((t) => page.includes(t.name))).toHaveLength(LEADS);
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
  /** Out on the road, where nothing is going on, from one stretch of it to the next: what comes there. */
  const road = (shell: Shell, screens = 14): string[] => {
    const seen: string[] = [];
    for (let k = 0; k < screens; k++) {
      shell.sim.enterRoom(wildId(-7 - k, 9), 160, 150, 'up');
      shell.sim.rs.actors = [];
      for (let i = 0; i < 10; i++) {
        shell.keyUp(i % 2 ? 'ArrowRight' : 'ArrowLeft'), shell.keyDown(i % 2 ? 'ArrowLeft' : 'ArrowRight');
        seen.push(...run(shell, 16));
      }
    }
    return seen;
  };
  const quest = (id: string, n: number): Record<string, unknown> => ({ [`quest:${id}`]: n });
  const SCENES: [string, () => Shell, string | null][] = [
    ['the fire on the hearth', () => at('hall', 176, 112, { ...quest('hearth', 4), 'hall.sat': true, 'hall.heard': true, 'hall.laid': true, 'marta.stopped': true }, (sim) => (sim.give('flint'), sim.teach('word:iska'))), 'strike flint'],
    ['the woman at the ford', () => at('village', 160, 150, { 'bier.gone': true, 'bier.owed': true, 'bier.light': true, 'bier.yes': true, ...quest('bounty', 3) }, (sim) => sim.drain()), 'go to the ford'],
    ['the boy given his place', () => at('village', 160, 150, { 'boy.home': true, 'dawned.boy.home': true, 'winter.broken': true, 'sol.said': true }), null],
    ['the guards stood down', () => at('northgate', 160, 150, { 'seen.northgate': true, 'gate.met': true, ...quest('north', 3) }, (sim) => (sim.give('ring'), sim.teach('word:sol'))), 'sol'],
    ['the coal given', () => at('hollow', 160, 134, { 'hollow.found': true, 'hollow.seen': true, 'hollow.joined': true, ...quest('north', 6) }, (sim) => sim.give('ember')), 'give ember to her'],
  ];

  for (const [name, set, line] of SCENES)
    it(`shows nothing over ${name}, and all of it afterwards`, () => {
      const shell = set();
      // Something is waiting already, and something more is earned by the scene itself.
      shell.sim.award('test.before', 5);
      if (line === 'go to the ford') shell.sim.enterRoom('ford', 160, 150);
      else if (line) shell.submit(line, 'typed');
      expect(run(shell, 160)).toEqual([]);
      if (line && line !== 'go to the ford') expect(shell.sim.state.scored.length).toBeGreaterThan(1);
      // Nor as the next place is come into; but there, once nothing more is being said, and within the minute.
      shell.sim.enterRoom('inn', 160, 130, 'up');
      expect(run(shell, 40)).toEqual([]);
      expect([...run(shell, 1000), ...road(shell)].length).toBeGreaterThan(0);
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
    const seen = road(second).join('\n');
    expect(seen).toMatch(/rank|points/);
    // And once it has been shown, the next time the game is kept it is not kept with it.
    second.save('auto', true);
    expect(JSON.stringify(JSON.parse(kept.get('thanes-quest:save:auto')!).owed ?? [])).not.toMatch(/rank/);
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

  it('comes one thing at a time, within the minute, what is new to do first, and says what each is for', () => {
    const shell = at('village', 160, 150, {});
    shell.sim.award('test', 45);
    shell.sim.state.flags['ash.home'] = true;
    // (Quests taken up one after another are told together.)
    shell.sim.setQuest('stores', 1);
    shell.sim.setQuest('wolves', 1);
    // Coming into the square is let be taken in first; and then it is what there is to do, before anything else.
    expect(run(shell, 50)).toEqual([]);
    const seen = [...new Set(run(shell, 1200))];
    expect(seen.map((s) => s.split(/[ :]/)[0]).slice(0, 4)).toEqual(['points', 'New', 'rank', 'feat']);
    expect(seen[1]).toBe('New quests: A Stolen Spring, Wolf Winter.');
    expect(seen[2]).toMatch(/\+5 health/);
    expect(seen[3]).toContain('grey dog');
  });

  it('is not lost by walking on: it goes along with the player, and waits again if a scene begins', () => {
    const begun = (): Shell => {
      const shell = at('village', 160, 150, {});
      shell.sim.setQuest('stores', 1);
      run(shell, 5);
      shell.sim.enterRoom(wildId(-6, 8), 160, 150, 'up');
      for (let i = 0; i < 500 && !shell.noteText.startsWith('New quest'); i++) {
        shell.sim.rs.actors = [];
        shell.keyUp(i % 16 < 8 ? 'ArrowLeft' : 'ArrowRight'), shell.keyDown(i % 16 < 8 ? 'ArrowRight' : 'ArrowLeft');
        run(shell, 1);
      }
      expect(shell.noteText).toBe('New quest: A Stolen Spring.');
      return shell;
    };
    const on = begun();
    on.sim.enterRoom(wildId(-5, 8), 160, 150, 'up');
    on.sim.rs.actors = [];
    run(on, 1);
    expect(on.noteText).toBe('New quest: A Stolen Spring.');
    const met = begun();
    met.sim.state.flags['quest:hearth'] = 5;
    met.sim.state.flags['hall.feast'] = true;
    met.sim.enterRoom('hall', 160, 130, 'up');
    run(met, 1);
    expect(met.noteText).not.toMatch(/New quest/);
    expect(run(met, 160)).toEqual([]);
    expect(road(met)).toContain('New quest: A Stolen Spring.');
  });
});

describe('scenes with something waiting to be shown', () => {
  it('has nothing put over them, whoever is talked to and whatever is pressed', () => {
    // (`npm run qa -- pops` plays every scene and every place at every point of the story.)
    const at = (room: string, flags: Record<string, unknown>, id: string, lines: string[] = []): Stage => {
      const sim = make();
      Object.assign(sim.state.flags, flags);
      return { id, state: structuredClone(sim.state) as GameState, room, lines };
    };
    const stages = [at('inn', {}, 'the inn'), at('hall', { 'quest:hearth': 1 }, 'the hall', ['look at the girl']), at('inn', { 'hearth.lit': true }, 'the inn, warm'), at('hut', { 'hearth.lit': true }, "Fenn's hut")];
    expect(stages.flatMap((s, i) => popsOver(s, i % 2 === 0))).toEqual([]);
  });
});

describe('what being known does', () => {
  const known = (points: number): Sim => {
    const sim = make();
    sim.state.score = points;
    wait(sim);
    return sim;
  };
  it('gives something with every title but the first, says what, and says what the next would', () => {
    for (const r of content.renown!.slice(1)) expect(r.gives && r.does, r.title).toBeTruthy();
    expect(new Set(content.renown!.map((r) => r.gives)).size).toBe(content.renown!.length);
    const page = goalsPage(known(100)).join('\n');
    const [had, next] = [content.renown!.find((r) => r.gives === 'price')!, content.renown!.find((r) => r.gives === 'half')!];
    expect(page).toContain(had.does);
    expect(page).toContain(next.does);
  });

  it('is a silver better at any counter, once trusted', () => {
    const [stranger, trusted] = [known(0), known(100)];
    expect(regarded(trusted, 'price')).toBe(true);
    expect(priceOf(trusted, 'halla.potion')).toBe(priceOf(stranger, 'halla.potion') - 1);
    expect(priceOf(trusted, 'odd.pelt')).toBe(priceOf(stranger, 'odd.pelt') + 1);
  });

  it('has each deed shouted about once, by day, and one in a day', () => {
    const sim = known(30);
    sim.state.feats = ['ash', 'horse'];
    sim.state.tick = 5 * 9600 + 2000;
    sim.enterRoom('village', 160, 150);
    sim.rs.actors = [];
    const heard = (): string[] => wait(sim).flatMap((e) => (e.t === 'note' && /child|somebody small/.test(e.text) ? [e.text] : []));
    expect(heard()).toHaveLength(1);
    expect(heard()).toHaveLength(0);
    sim.state.tick += 9600;
    expect(heard()).toHaveLength(1);
    sim.state.tick += 9600;
    expect(heard()).toHaveLength(0);
  });
});
