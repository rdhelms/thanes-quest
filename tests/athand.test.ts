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

  it("puts what can be made of the player's own house first, and one way in at its door", () => {
    const shell = playing();
    Object.assign(shell.sim.state.flags, { 'home.at': 'wild_-7_-6' });
    shell.sim.enterRoom('wild_-7_-6', 90, 145, 'up');
    shell.modals = [];
    expect(atHand(shell).here.map((o) => o.line).filter((l) => /^go in/.test(l))).toEqual(['go inside']);
    shell.sim.enterRoom('home_-7_-6', 200, 140, 'up');
    shell.modals = [];
    const lines = shell.suggest().map((o) => o.line);
    expect(lines.indexOf('do up the house')).toBe(lines.indexOf('leave') + 1);
    expect(atHand(shell).here[0].line).toBe('do up the house');
  });
});

describe('pointing at a door', () => {
  it('goes to that one, and not to the nearest, where a house has three of them', () => {
    const shell = playing();
    Object.assign(shell.sim.state.flags, { 'home.at': 'wild_-7_-6', 'home.back': 2, 'home.shop': 2 });
    for (const part of ['back', 'shop']) for (const y of [106, 90]) {
      shell.sim.enterRoom('home_-7_-6', part === 'shop' ? 214 : 114, 140, 'up');
      shell.tick(); // (There, before setting off.)
      shell.modals = [];
      const d = shell.sim.room.doors!.find((x) => x.to.endsWith(part))!;
      shell.walkTo((d.x0 + d.x1) / 2, y);
      for (let i = 0; i < 400 && shell.sim.state.room === 'home_-7_-6'; i++) {
        shell.tick();
        if (shell.modal) shell.keyDown('Enter');
      }
      expect(shell.sim.state.room).toBe(`home_-7_-6_${part}`);
    }
  });
});
