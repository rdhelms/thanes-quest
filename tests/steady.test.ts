import { describe, expect, it } from 'vitest';
import { Shell } from '../src/engine/shell';
import type { ActorState } from '../src/engine/types';
import { places, GRACE, Steady, type Spot } from '../src/steady';
import { behaviours } from '../src/game/behaviours';
import { release } from '../src/engine/knots';
import { content } from '../src/game/content';
import { game } from './helpers';

// Buttons that stay put, and that ask before they spend what there is no getting back. (With a real
// finger, in a real browser: `npm run thumb`.)

const at = (line: string, top: number): Spot => ({ line, left: 100, right: 300, top, bottom: top + 46 });

describe('the row over the sword', () => {
  it('is laid out against the foot, the most wanted at the top', () => {
    expect(places([], ['a', 'b'], 3)).toEqual([null, 'a', 'b']);
    expect(places([], ['a', 'b', 'c', 'd'], 3)).toEqual(['a', 'b', 'c']);
  });

  it('keeps whatever still stands where it was, whatever comes and goes', () => {
    let row: (string | null)[] = places([], ['talk', 'take', 'look'], 3);
    // Every way of these coming and going, in turn: nothing that stands ever moves.
    const all = ['talk', 'take', 'look', 'coal', 'fire'];
    for (let n = 1; n < 400; n++) {
      const want = all.filter((_, i) => (n * 7 >> i) & 1).sort((a, b) => ((a.charCodeAt(1) * n) % 11) - ((b.charCodeAt(1) * n) % 11));
      const next = places(row, want, 3);
      next.forEach((l, i) => l !== null && row.includes(l) && expect(row[i], `${row} to ${next}`).toBe(l));
      // And the three most wanted are always among them.
      for (const l of want.slice(0, 3)) expect(next).toContain(l);
      expect(new Set(next.filter(Boolean)).size).toBe(next.filter(Boolean).length);
      row = next;
    }
  });

  it('keeps what is wanted in a hurry at the foot, and moves nothing else for it', () => {
    const at = (was: (string | null)[], want: string[]) => places(was, want, 3, 'step aside');
    expect(at([], ['step aside', 'yield'])).toEqual([null, 'yield', 'step aside']);
    expect(at([null, 'talk', 'look'], ['step aside', 'talk'])).toEqual([null, 'talk', 'step aside']);
    expect(at([null, 'yield', 'step aside'], ['yield', 'stand'])).toEqual([null, 'yield', 'stand']);
    expect(at(['shout', 'yield', 'stand'], ['step aside', 'yield', 'shout', 'stand'])).toEqual(['shout', 'yield', 'step aside']);
  });

  it('means what was there when the finger set out, for a moment after it changes', () => {
    const s = new Steady();
    s.shown(0, [at('take', 500)]);
    expect(s.meant(1000, 150, 510, 'take')).toBe('take');
    s.shown(1000, [at('coal', 500), at('take', 446)]);
    expect(s.meant(1000 + GRACE - 1, 150, 510, 'coal')).toBe('take');
    // Where there was only ground, it is still a step.
    expect(s.meant(1100, 150, 460, 'take')).toBe(null);
    // And twice in a moment, it is what was there to begin with.
    s.shown(1100, [at('fire', 500)]);
    expect(s.meant(1200, 150, 510, 'fire')).toBe('take');
    expect(s.meant(1100 + GRACE, 150, 510, 'fire')).toBe('fire');
  });

  it('counts a row taken down for a box, and put back as it was, as having stood', () => {
    const s = new Steady();
    s.shown(0, [at('hit', 500)]);
    s.shown(1000, []);
    s.shown(9000, [at('hit', 500)]);
    expect(s.meant(9030, 150, 510, 'hit')).toBe('hit');
    // Put back otherwise, it has only just come.
    s.shown(10000, []);
    s.shown(19000, [at('drink', 500)]);
    expect(s.meant(19030, 150, 510, 'drink')).toBe(null);
  });

  it('takes a second tap on what has just been answered for the first over again', () => {
    const s = new Steady();
    s.answered(1000, at('', 500));
    expect(s.meant(1100, 150, 510, null)).toBe(undefined);
    expect(s.meant(1100, 150, 900, null)).toBe(null);
    expect(s.meant(1000 + GRACE, 150, 510, null)).toBe(null);
  });
});

describe('a button that would spend what is scarce', () => {
  const HOME = { 'hearth.lit': true, 'quest:hearth': 5, 'marta.met': true, 'winter.known': true };
  function shell(room: string, inv: Record<string, number>, flags: Record<string, unknown> = {}, x = 160, y = 150): Shell {
    const mem = new Map<string, string>();
    const s = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
    s.sim = game();
    Object.assign(s.sim.state.flags, HOME, flags);
    Object.assign(s.sim.p.inv, inv);
    s.sim.enterRoom(room, x, y);
    s.sim.drain();
    s.modals = [];
    return s;
  }
  /** Out in the country, with nobody about but these. */
  const wild = (inv: Record<string, number>, ...foes: string[]): Shell => {
    const s = shell('wild_3_0', inv, {}, 120, 150);
    s.sim.rs.actors = foes.map((k, i) => {
      const a = (s.sim as unknown as { makeActor(...x: unknown[]): ActorState }).makeActor(`dyn:t${i}`, 'enemy', k, 138, 150, 'left', content.enemies[k].hp);
      a.ai.seen = a.ai.spoke = 1;
      a.ai.calm = 0;
      return a;
    });
    return s;
  };
  const line = (s: Shell, label: RegExp): string => {
    const o = s.suggest().find((k) => label.test(k.label));
    expect(o, `${label} among ${s.suggest().map((k) => k.label)}`).toBeTruthy();
    return o!.line;
  };
  /** The question that is up, if there is one. */
  const asked = (s: Shell): string | null => (s.modal?.k === 'list' && s.modal.items[1] === 'Not now' ? s.modal.title : null);
  const run = (s: Shell, n = 4): void => { for (let i = 0; i < n; i++) s.tick(); };

  it('asks before the coal carries anybody home, and does nothing if it is not meant', () => {
    const s = wild({ ember: 1 });
    const from = s.sim.state.room;
    s.submit(line(s, /coal/), 'offered');
    expect(asked(s)).toContain("straight back to the Elder's Hall");
    run(s);
    s.keyDown('Escape');
    run(s);
    expect(s.sim.state.room).toBe(from);
    s.submit(line(s, /coal/), 'offered');
    s.modal!.k === 'list' && (s.modal!.sel = 0);
    s.keyDown('Enter');
    run(s);
    expect(s.sim.state.room).toBe('hall');
  });

  it('asks the same of it out of the bag', () => {
    const s = shell('tower', { ember: 1 });
    s.bag('ember');
    const m = s.modal!;
    if (m.k !== 'list') throw new Error('no bag');
    // The coal, and then what is done with it.
    m.sel = m.bag!.indexOf('ember');
    s.keyDown('Enter');
    const it = s.modal!;
    if (it.k !== 'list') throw new Error('nothing to be done with it');
    s.keyDown('Enter');
    expect(asked(s)).toContain('straight back');
  });

  it('is typed without a question: whoever typed it meant it', () => {
    const s = shell('tower', { ember: 1 });
    s.submit('breathe on the coal');
    run(s);
    expect(s.sim.state.room).toBe('hall');
  });

  it('asks before the last of the food goes, and not before one of several', () => {
    const wolf = (n: number): Shell => wild({ smokedmeat: n }, 'wolf');
    const [last, some] = [wolf(1), wolf(3)];
    const throwIt = (s: Shell): string => line(s, /^Throw/);
    expect(last.suggest().find((o) => /^Throw/.test(o.label))!.label).toContain('your only food');
    last.submit(throwIt(last), 'offered');
    expect(asked(last)).toContain('nothing else to eat');
    some.submit(throwIt(some), 'offered');
    expect(asked(some)).toBe(null);
  });

  it('asks before silver is spent, and says how much of it there is', () => {
    const s = wild({}, 'bandit');
    s.sim.p.gold = 90;
    s.submit(line(s, /^Give them/), 'offered');
    expect(asked(s)).toMatch(/cost you \d+ of your 90 silver/);
  });

  it('asks before the coal is given away for good', () => {
    const s = shell('hollow', { ember: 1 }, { 'winter.broken': false, 'gate.open': true, 'hollow.seen': true, 'hollow.joined': true }, 136, 140);
    // (That it is hers is for the player to see: the button comes when it has been thought of.)
    expect(s.suggest().some((o) => /to her/.test(o.label))).toBe(false);
    release(s.sim, ['give the coal to her']);
    const give = s.suggest().find((o) => /coal to her/.test(o.label));
    expect(give).toBeTruthy();
    s.submit(give!.line, 'offered');
    expect(asked(s)).toContain('no getting it back');
  });

  it('says nothing about what is common, or named, or can be picked up again', () => {
    const log = shell('hall', { log: 1 }, { 'hearth.lit': false, 'quest:hearth': 3, 'hall.sat': true });
    const o = log.suggest().find((k) => /^Lay the log/.test(k.label));
    if (o) log.submit(o.line, 'offered');
    expect(asked(log)).toBe(null);
    const s = shell('village', { potion: 1 });
    s.sim.p.hp = 5;
    s.submit('drink potion', 'offered');
    expect(asked(s)).toBe(null);
  });
});

describe('the numbers beside the offers', () => {
  it('mean what they did a moment ago, just after they have moved along', () => {
    const mem = new Map<string, string>();
    const s = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
    s.sim = game('village');
    s.modals = [];
    s.suggest();
    for (let i = 0; i < 10; i++) s.tick();
    const was = s.suggest();
    // A draught comes to hand: it takes the first number, and everything after it moves along by one.
    s.sim.p.inv.potion = 1;
    s.sim.p.hp = 5;
    const now = s.suggest();
    const moved = was.find((o) => o.key && now.find((n) => n.key === o.key)!.line !== o.line)!;
    expect(moved).toBeTruthy();
    const sent: string[] = [];
    s.submit = (l: string) => void sent.push(l);
    s.keyDown(moved.key!);
    for (let i = 0; i < 10; i++) s.tick();
    s.keyDown(moved.key!);
    expect(sent).toEqual([moved.line, now.find((o) => o.key === moved.key)!.line]);
  });
});
