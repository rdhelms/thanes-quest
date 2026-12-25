// The game comes to the page in parts (src/parts.ts). What a player sees and does must be the same
// whenever each part arrives: only ever, at worst, a moment later.

import { describe, expect, it } from 'vitest';
import { roomOf, wildId } from '../src/engine/frontier';
import { Renderer } from '../src/engine/render';
import { Shell, type Modal } from '../src/engine/shell';
import type { Content } from '../src/engine/types';
import { lacksUnder, planOf, vaultRoomId } from '../src/engine/vaults';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { front } from '../src/game/front';

const memory = (): { get: (k: string) => string | null; set: (k: string, v: string) => void } => {
  const kept = new Map<string, string>();
  return { get: (k) => kept.get(k) ?? null, set: (k, v) => void kept.set(k, v) };
};
const opened = (c: Content, store = memory()): Shell => {
  const shell = new Shell(c, store, false, c === front ? {} : behaviours);
  shell.showTitle();
  return shell;
};
const words = (m: Modal | undefined): string => (m?.k === 'msg' ? m.text : m?.k === 'list' ? m.title : '');
const frame = (shell: Shell): Uint8Array => Uint8Array.from(new Renderer().draw(shell));
/** The whole game, but for what is under the ground. */
const shallow = (): Content => ({ ...content, frontier: { ...content.frontier!, vaults: content.frontier!.vaults!.map((v) => ({ ...v, below: undefined })) } });
const near = [...Array(17 * 17).keys()].map((i) => [(i % 17) - 8, Math.floor(i / 17) - 8] as const).filter(([x, y]) => planOf(content, x, y));

/** Begin a new saga, reading on to the end of the first words, with the whole arriving after so many keys. */
function begun(after: number): Shell {
  const shell = opened(front);
  const arrive = (): void => shell.take(content, behaviours);
  if (!after) arrive();
  for (let i = 1; i <= 30; i++) {
    if (i === 1) shell.keyDown('ArrowUp'), shell.keyDown('ArrowDown');
    if (shell.modal) shell.keyDown('Enter');
    shell.tick();
    if (i === after) arrive();
  }
  return shell;
}

describe('the first part of the game', () => {
  it('shows the title just as the whole does, picture and all', () => {
    const [a, b] = [opened(front), opened(content)];
    expect(a.modals.map(words)).toEqual(b.modals.map(words));
    for (let i = 0; i < 5; i++) a.tick(), b.tick();
    expect(frame(a)).toEqual(frame(b));
    a.keyDown('Enter');
    b.keyDown('Enter');
    a.tick(), b.tick();
    expect(words(a.modal)).toBe(words(b.modal));
    expect(frame(a)).toEqual(frame(b));
  });

  it('gives way to the whole at any moment, and the saga that follows is the same one', () => {
    const plain = opened(content);
    for (let i = 0; i < 30; i++) plain.modal && plain.keyDown('Enter'), plain.tick();
    expect(plain.sim.state.tick).toBeGreaterThan(0);
    for (const after of [0, 1, 2, 3, 6, 12]) {
      const shell = begun(after);
      expect(shell.modal, `after ${after}`).toBeUndefined();
      // Held up a little, at most.
      while (shell.sim.state.tick < plain.sim.state.tick) shell.tick();
      while (plain.sim.state.tick < shell.sim.state.tick) plain.tick();
      expect(shell.sim.state, `after ${after}`).toEqual(plain.sim.state);
    }
  });

  it('moves nothing and forgets nothing while the rest is on its way, and says so', () => {
    const shell = opened(front);
    shell.keyDown('Enter');
    for (let i = 0; i < 20; i++) shell.modal && words(shell.modal) !== content.text.partComing && shell.keyDown('Enter'), shell.tick();
    expect(words(shell.modal)).toBe(content.text.partComing);
    // Nothing pressed or pointed at does anything, or breaks anything.
    for (const key of ['Enter', 'Tab', 'Escape', 'F1', 'F4', 'ArrowUp', '1', 'x', 'Control', 'Shift']) {
      shell.keyDown(key), shell.keyUp(key), shell.point(40, 140), shell.suggest(), shell.tick();
      expect(shell.sim.state.tick).toBe(0);
      expect(words(shell.modal)).toBe(content.text.partComing);
      expect(shell.input).toBe('');
    }
    // It did not come: the box owns to it, and there is something to do about it.
    let again = 0;
    shell.reload = () => void again++;
    shell.missed = 1;
    shell.tick();
    expect(words(shell.modal)).toBe(content.text.partMissed);
    // Somebody pressing on through the first words does not leave by it.
    shell.keyDown('Enter');
    shell.tick();
    expect(again).toBe(0);
    shell.keyDown('ArrowDown');
    shell.keyDown('Enter');
    expect(again).toBe(1);
    shell.tick();
    expect(words(shell.modal)).toBe(content.text.partMissed);
    // And when it comes, the box goes by itself.
    shell.missed = 0;
    shell.take(content, behaviours);
    shell.tick();
    expect(shell.modal).toBeUndefined();
    expect(shell.sim.state.tick).toBeGreaterThan(0);
  });

  it('waits at the end of the story for what comes after it, and only there', () => {
    const { year, country, ...before } = content;
    const shell = opened(before);
    for (let i = 0; i < 30; i++) shell.modal && shell.keyDown('Enter'), shell.tick();
    expect(shell.modal).toBeUndefined();
    const flags = shell.sim.state.flags;
    Object.assign(flags, { 'hearth.lit': true, 'winter.broken': true, 'thaw.home': true, 'home.done': true, 'hall.thaw': true });
    shell.tick();
    expect(shell.modal, 'the feast goes on').toBeUndefined();
    flags['hall.thaw'] = false;
    const at = shell.sim.state.tick;
    for (let i = 0; i < 5; i++) shell.tick();
    expect(words(shell.modal)).toBe(content.text.partComing);
    expect(shell.sim.state.tick).toBeLessThanOrEqual(at + 1);
    Object.assign(before, { year, country });
    for (let i = 0; i < 25; i++) shell.tick();
    expect(words(shell.modal)).not.toBe(content.text.partComing);
    expect(flags['year.tick']).toBeDefined();
  });

  it('takes up a saved game chosen before there is a game to take it up in', () => {
    const store = memory();
    const before = opened(content, store);
    for (let i = 0; i < 30; i++) before.modal && before.keyDown('Enter'), before.tick();
    before.sim.enterRoom('village', 160, 140);
    for (let i = 0; i < 3; i++) before.modal && before.keyDown('Enter'), before.tick();
    before.keep();
    const shell = opened(front, store);
    expect((shell.modal as Extract<Modal, { k: 'list' }>).items[1]).toMatch(/^Continue/);
    shell.keyDown('Enter');
    expect(words(shell.modal)).toBe(content.text.partComing);
    shell.take(content, behaviours);
    expect(shell.sim.state.room).toBe('village');
    expect(shell.beats.map((b) => b.e)).toContain('continue');
  });
});

describe('what is under the ground', () => {
  it('is not wanted in the valley, and is waited for past the edge of it', () => {
    const c = shallow();
    for (const room of ['ford', 'village', 'inn', 'barrow', wildId(1, 0)]) expect(lacksUnder(c, room), room).toBe(false);
    for (const [x, y] of near) for (const room of [wildId(x, y), vaultRoomId(x, y, 0)]) {
      expect(lacksUnder(c, room), room).toBe(true);
      expect(lacksUnder(content, room), room).toBe(false);
    }
  });

  it('is never missed by anything that happens as a place with a way down is walked into', () => {
    expect(near.length).toBeGreaterThan(10);
    for (const [x, y] of near) {
      const c = shallow();
      const shell = new Shell(c, memory(), false, behaviours);
      shell.modals = [];
      // From next door, a step from the edge.
      const west = roomOf(c, wildId(x - 1, y))?.exits?.e === wildId(x, y);
      shell.sim.enterRoom(west ? wildId(x - 1, y) : wildId(x, y), west ? 312 : 160, 140);
      shell.sim.step([{ t: 'move', dx: 1, dy: 0 }]);
      for (let i = 0; i < 12 && shell.sim.state.room !== wildId(x, y); i++) shell.sim.step();
      shell.sim.drain();
      const { tick } = shell.sim.state;
      for (let i = 0; i < 5; i++) shell.tick(), frame(shell);
      expect(shell.sim.state.tick).toBe(tick);
      expect(words(shell.modal)).toBe(content.text.partComing);
      // It comes, and the game goes on.
      c.frontier!.vaults!.forEach((v, i) => (v.below = content.frontier!.vaults![i].below));
      shell.tick();
      for (let i = 0; i < 9 && shell.modal; i++) shell.keyDown('Escape'), shell.tick();
      expect(shell.sim.state.tick).toBeGreaterThan(tick);
    }
  });
});
