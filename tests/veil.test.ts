import { describe, expect, it } from 'vitest';
import { Shell } from '../src/engine/shell';
import { Sim } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

/** The game under way in a place, with these things so, and nothing open over it. */
function playing(room: string, flags: Record<string, boolean | number | string>, x = 160, y = 140): Shell {
  const store = new Map<string, string>();
  const shell = new Shell(content, { get: (k) => store.get(k) ?? null, set: (k, v) => void store.set(k, v) }, false, behaviours);
  const sim = new Sim(content, { seed: 3, behaviours });
  Object.assign(sim.state.flags, flags);
  sim.state.tick = 5000;
  sim.enterRoom(room, x, y);
  sim.drain();
  (shell as unknown as { sim: Sim }).sim = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)) as GameState, behaviours });
  shell.modals = [];
  shell.tick();
  while (shell.modal) shell.press(), shell.tick();
  return shell;
}
const text = (shell: Shell): string => (shell.modal?.k === 'msg' ? shell.modal.text : '');
const until = (shell: Shell, done: () => boolean): void => {
  for (let i = 0; i < 400 && !done(); i++) shell.tick();
};
function say(shell: Shell, line: string): void {
  shell.input = line;
  shell.keyDown('Enter');
  until(shell, () => !!shell.modal);
}

describe('taken somewhere else in the middle of a scene', () => {
  const burial = (): Shell => {
    const shell = playing('ford', { 'hearth.lit': true, 'bier.gone': true, 'bier.owed': true });
    say(shell, 'wait until dawn');
    until(shell, () => !shell.late);
    return shell;
  };

  it('goes dark on the one place and comes up on the other, before the words that go with it', () => {
    const shell = burial();
    expect(text(shell)).toMatch(/leave their spears/);
    expect(shell.view.state.room).toBe('ford');
    shell.press();
    // The place being left is on the screen until it is dark.
    expect(shell.leaving).toBe(true);
    expect(shell.late).toBe(true);
    let darkest = 0;
    for (; shell.leaving; shell.tick()) darkest = Math.max(darkest, shell.veil);
    expect(darkest).toBe(1);
    expect(shell.view.state.room).toBe('barrow');
    until(shell, () => !shell.late);
    expect(shell.veil).toBe(0);
    expect(text(shell)).toMatch(/^You walk up to the barrow with them/);
  });

  it('is over at a tap, for whoever cannot wait, and the words are not lost by it', () => {
    const shell = burial();
    shell.press();
    for (let i = 0; i < 4; i++) shell.tick();
    shell.press();
    expect([shell.late, shell.leaving, shell.veil]).toEqual([false, false, 0]);
    expect(text(shell)).toMatch(/^You walk up to the barrow/);
  });

  it('is not done between two boxes read in the one place, nor at a door', () => {
    const shell = burial();
    shell.press();
    until(shell, () => !shell.late);
    shell.press();
    expect(text(shell)).toMatch(/hangs it on the cairn/);
    expect(shell.veil).toBe(0);
    shell.press();
    expect(shell.modal).toBeUndefined();
    expect(shell.veil).toBe(0);
    shell.sim.enterRoom('village', 160, 140);
    shell.tick();
    expect(shell.veil).toBe(0);
  });

  it('is done when the last words were read somewhere the player no longer is, and the world waits for it', () => {
    const shell = playing('village', { 'hearth.lit': true });
    shell.sim.telling(() => {
      shell.sim.say('You are led away.');
      shell.sim.enterRoom('ford', 160, 140);
    });
    until(shell, () => !!shell.modal);
    expect(shell.view.state.room).toBe('village');
    shell.press();
    expect(shell.modal).toBeUndefined();
    expect(shell.leaving).toBe(true);
    const { tick } = shell.sim.state;
    for (let i = 0; i < 15; i++) shell.tick();
    expect(shell.sim.state.tick).toBe(tick);
    until(shell, () => shell.sim.state.tick > tick);
    expect(shell.veil).toBe(0);
  });
});
