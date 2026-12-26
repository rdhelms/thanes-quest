import { describe, expect, it } from 'vitest';
import { atHand } from '../src/athand';
import { fightOffers } from '../src/engine/foes';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

// A phone shows two or three things to do over the sword, and the rest behind one more button.

const playing = (): Shell => {
  const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
  shell.modals = [];
  shell.pads = true;
  shell.sim.p.words = Object.values(content.words).slice(0, 2).map((w) => w.id);
  shell.sim.p.inv = { potion: 2, bow: 1, sword: 1 };
  return shell;
};

describe('what a phone offers', () => {
  it('leaves nothing out: everything there is to do is in the list, or has a button of its own', () => {
    const shell = playing();
    const { here, magic } = atHand(shell);
    expect(magic).toHaveLength(2);
    expect([...here, ...magic].map((o) => o.line).concat('map', 'drink potion').sort()).toEqual(shell.suggest().map((o) => o.line).sort());
    expect(here[here.length - 1].line).toBe('look');
  });

  it('keeps a change of weapon behind the button for the rest, until there is something to use one on', () => {
    const shell = playing();
    shell.sim.enterRoom('wild_-3_-6', 90, 145, 'up');
    shell.sim.rs.actors = [];
    const ready = (): boolean[] => {
      const { here, tucked } = atHand(shell);
      return here.filter((o) => o.line.startsWith('ready ')).map(tucked);
    };
    expect(ready()).toEqual([true]);
    shell.sim.spawn('wolf', 150, 145);
    expect(ready()).toEqual([false]);
  });

  it('puts what can be done about a fight before anything else, and a step aside before the rest of it', () => {
    const shell = playing();
    shell.sim.enterRoom('wild_-3_-6', 90, 145, 'up');
    shell.sim.rs.actors = [];
    shell.sim.spawn('wolf', 150, 145);
    for (let i = 0; i < 60 && !fightOffers(shell.sim).length; i++) shell.sim.step();
    shell.modals = [];
    const fight = fightOffers(shell.sim).map((o) => o.line);
    expect(fight.length).toBeGreaterThan(2);
    const { here } = atHand(shell);
    expect(here[0].line).toBe('step aside');
    expect(here.slice(0, fight.length).map((o) => o.line).sort()).toEqual([...fight].sort());
    expect(here.map((o) => o.line)).toContain('look');
  });
});
