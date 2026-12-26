// Nobody misses an ending: what a story is waiting for at its last is the first thing offered, from
// anywhere in the room, it is marked in the picture, and taking it up is all it takes.
import { describe, expect, it } from 'vitest';
import { atHand } from '../src/athand';
import { Shell } from '../src/engine/shell';
import { tasks } from '../src/engine/goals';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { FEASTING } from '../src/game/data/big';

const COLD = { 'quest:hearth': 4, 'hall.sat': true, 'hall.heard': true, 'hall.laid': true, 'marta.stopped': true };
const HOME = { 'hearth.lit': true, 'quest:hearth': 5, 'quest:north': 7, 'winter.broken': true, 'thaw.home': true, 'hall.thaw': true, 'hollow.left': true };
const COAL = { ...HOME, 'coal.given': true, 'hollow.joined': true };
const SOL = { ...HOME, 'sol.said': true };
const BOY = { ...SOL, 'boy.home': true, 'boy.laid': true };

const at = (room: string, x: number, y: number, flags: Record<string, unknown>): Shell => {
  const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
  shell.modals = [];
  Object.assign(shell.sim.state.flags, flags);
  shell.sim.give('flint');
  shell.sim.enterRoom(room, x, y, 'up');
  for (let i = 0; i < 20; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
  return shell;
};
const read = (shell: Shell, ticks = 700): void => {
  for (let i = 0; i < ticks; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
};
/** The room, and places in it from the door to the far end. */
const SPOTS: [number, number][] = [[60, 126], [64, 160], [130, 168], [200, 132], [262, 150], [290, 172]];

describe('an ending', () => {
  it('has no list of what else could be said come up over it, once she has stopped', () => {
    const shell = at('hall', 130, 150, COLD);
    const boxes: string[] = [];
    for (const line of ['talk to marta', 'ask marta about tova']) {
      shell.submit(line);
      for (let i = 0; i < 200; i++) {
        if (shell.modal) boxes.push(shell.modal.k), shell.keyDown('Enter');
        else shell.tick();
      }
      expect(shell.sim.spoken[0], line).toContain('Marta does not say anything');
    }
    expect(boxes).not.toContain('list');
  });
  for (const [how, flags, done] of [['lighting the hearth', COLD, 'hearth.lit'], ['coming home by the coal', COAL, 'home.cup'], ['coming home by the sun', SOL, 'home.done'], ['coming home with the boy', BOY, 'home.done']] as const)
    it(`is offered first wherever the player stands in the hall, and is done by taking the offer: ${how}`, () => {
      for (const [x, y] of SPOTS) {
        const shell = at('hall', x, y, flags);
        for (let n = 0; n < 3 && !shell.sim.state.flags[done]; n++) {
          const first = shell.suggest()[0];
          expect(first?.wanted, `${x},${y}: ${first?.label}`).toBe(true);
          expect(atHand(shell).here[0]?.line).toBe(first.line);
          expect(shell.suggest().filter((o) => o.line === first.line)).toHaveLength(1);
          expect(shell.wanted).toMatchObject({ line: first.line });
          shell.submit(first.line, 'offered');
          read(shell);
        }
        expect(shell.sim.state.flags[done], `${x},${y}`).toBe(true);
        expect(shell.wanted).toBeUndefined();
      }
    }, 60_000);

  it('is offered first at the ford, wherever the player stands, while they wait there with her', () => {
    for (const [x, y] of [[160, 100], [60, 130], [200, 120], [250, 175], [300, 150]] as const) {
      const shell = at('ford', x, y, { 'hearth.lit': true, 'quest:hearth': 5, 'bier.asked': true, 'bier.yes': true, 'bier.gone': true });
      const first = atHand(shell).here[0];
      expect(first, `${x},${y}`).toMatchObject({ line: 'wait for first light', wanted: true });
      expect(shell.suggest().filter((o) => o.line === first.line)).toHaveLength(1);
      shell.submit(first.line, 'offered');
      read(shell);
      expect(shell.sim.state.flags['bier.buried'], `${x},${y}`).toBe(true);
      expect(shell.wanted).toBeUndefined();
    }
  });

  it('is offered from the square, when the fire is laid and the player has gone out again', () => {
    const shell = at('village', 120, 150, COLD);
    const first = atHand(shell).here[0];
    expect(first).toMatchObject({ label: 'Go back in to the hearth', wanted: true });
    shell.submit(first.line, 'offered');
    read(shell, 200);
    expect(shell.sim.state.room).toBe('hall');
  });

  it('is marked from outside too, and the quest says where', () => {
    for (const flags of [COAL, SOL]) {
      const shell = at('village', 250, 165, flags);
      shell.sim.state.flags['north.news'] = FEASTING;
      expect(tasks(shell.sim).open.find((t) => t.id === 'north')?.text).toContain('feast');
      const first = atHand(shell).here[0];
      expect(first.wanted).toBe(true);
      shell.submit(first.line, 'offered');
      read(shell, 400);
      expect(shell.sim.state.room).toBe('hall');
      expect(atHand(shell).here[0].wanted).toBe(true);
    }
  });

  it('stands where it can be seen, in a room there is, with a line that means something', () => {
    const { sim } = at('village', 160, 150, {});
    for (const w of content.wanted!) {
      expect(sim.parser.parse(w.line).ok, w.line).toBe(true);
      expect(w.if.some((c) => 'at' in c && c.at.every((r) => content.rooms[r]))).toBe(true);
      expect(w.x).toBeGreaterThan(8), expect(w.x).toBeLessThan(312), expect(w.y).toBeGreaterThan(8);
    }
  });
});
