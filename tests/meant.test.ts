import { describe, expect, it } from 'vitest';
import { Sim } from '../src/engine/sim';
import type { GameState, Value } from '../src/engine/types';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, says, type } from './helpers';

// What a typed sentence means is weighed against who is there and what they know (engine/meant.ts),
// and what is held out to somebody who has asked for it is taken however it is put. `npm run qa --
// meant` and `qa -- signals` ask the same of every scene and everything asked for in the game.

function at(room: string, who: string | null, flags: Record<string, Value> = {}, has: string[] = []): Sim {
  const sim = game();
  Object.assign(sim.state.flags, flags);
  for (const id of has) sim.p.inv[id] = (sim.p.inv[id] ?? 0) + 1;
  sim.enterRoom(room, 160, 140);
  for (let i = 0; i < 5; i++) sim.step();
  sim.drain();
  const a = sim.rs.actors.find((k) => k.ref === who);
  if (a) [sim.p.x, sim.p.y] = [a.x + 12, a.y + 2];
  return sim;
}
const one = (sim: Sim, line: string): string => type(sim, line).join(' ');
const MORNING = { 'hearth.lit': true, 'quest:hearth': 5, 'marta.met': true, 'odd.met': true, 'halla.met': true };
const GATE = { ...MORNING, 'quest:north': 4, 'seen.northgate': true, 'gate.met': true };

describe('a typed sentence', () => {
  it('is not news for having a word of some news in it', () => {
    const sim = at('inn', 'halla', GATE);
    for (const line of ['tell halla the ale is dead flat', 'tell halla i am dead tired', 'tell halla good night']) expect(one(at('inn', 'halla', GATE), line), line).not.toMatch(/gate|Gate/);
    expect(one(sim, 'tell halla about the gate')).toMatch(/gate/i);
  });
  it('that means nothing to somebody is heard, and not talked past, nor taken for the dead', () => {
    const sim = at('inn', 'halla', MORNING);
    one(sim, 'talk to halla');
    const plain = one(sim, 'talk to halla');
    const said = ['tell halla i am dead tired', 'tell halla the sea is salty', 'tell halla i like your hair'].map((line) => one(sim, line));
    for (const [i, line] of said.entries()) {
      expect(line).not.toBe(plain);
      if (i) expect(line).not.toBe(said[i - 1]);
    }
    expect(one(at('inn', 'gorm', MORNING), 'tell gorm the ale is dead flat')).not.toMatch(/ dead/);
  });
  it('is not carried out in another place than it was typed in', () => {
    const sim = at('village', null);
    sim.step([{ t: 'say', line: 'enter the hall', from: 'inn' }]);
    expect(sim.state.room).toBe('village');
    expect(says(sim.drain())).toEqual([]);
  });
});

describe('what somebody asked for', () => {
  const ewe = { 'hearth.lit': false, 'gorm.met': true };
  it('is seen when it has walked in at the hero\'s heel', () => {
    for (const line of ['tell gorm about the sheep', 'ask gorm about his ewe', 'i found your sheep', 'talk to gorm', 'put the sheep in the pen', 'give the sheep to gorm']) {
      const sim = at('inn', 'gorm', ewe, ['ewe']);
      expect(one(sim, line), line).toMatch(/Bryn/);
      expect(sim.p.inv.ewe ?? 0, line).toBe(0);
    }
  });
  it('is not taken by somebody who only heard about it', () => {
    const sim = at('inn', 'gorm', ewe);
    expect(one(sim, 'tell gorm about the sheep')).not.toMatch(/Bryn/);
  });
});

describe('the same news', () => {
  it('is new once, and is never answered twice over in the same words', () => {
    const sim = at('village', 'sigga', { ...MORNING, 'sigga.met': true });
    const said = [1, 2, 3, 4].map(() => one(sim, 'tell sigga tova is up and about'));
    expect(said[0]).toMatch(/Up, and eating/);
    for (const [i, line] of said.entries()) if (i) expect(line).not.toBe(said[i - 1]);
    expect(said.slice(1).join(' ')).not.toMatch(/Up, and eating/);
  });
  it('is not told to somebody else for want of the one it was meant for', () => {
    const sim = at('inn', 'halla', MORNING);
    expect(one(sim, 'tell gorm tova is up and about')).not.toMatch(/You tell/);
  });
  it('is not asked who they are, told to whoever it is about', () => {
    const sim = at('village', 'odd', MORNING);
    sim.enterRoom('hall', 160, 140);
    const tova = sim.rs.actors.find((k) => k.ref === 'tova')!;
    [sim.p.x, sim.p.y] = [tova.x + 12, tova.y + 2];
    sim.drain();
    expect(one(sim, 'tell tova tova is up and about')).not.toMatch(/Everybody knows that/);
  });
  it('is only talk, to a beast at heel', () => {
    for (const line of ['tell ewe the dead frighten me', 'ask ewe about the dead']) expect(one(at('ridge', null, {}, ['ewe']), line), line).toMatch(/listens to all of it/);
  });
});

describe('the grey dog', () => {
  it('comes to her name and to nothing else', () => {
    const sim = at('pinewood', null, { 'ash.named': true });
    for (const line of ['call the dog', 'call wolf', 'whistle for the dog']) expect(one(sim, line), line).toMatch(/Whatever she answers to, it is not that/);
    expect(one(sim, 'call ash')).toMatch(/You say her name/);
  });
});

describe('a fire struck in the valley', () => {
  const COLD = { 'halla.met': true, 'halla.flint': true };
  it('is seen to catch, lie down flat and go out, before the words for it come up', () => {
    const store = new Map<string, string>();
    const shell = new Shell(content, { get: (k) => store.get(k) ?? null, set: (k, v) => void store.set(k, v) }, false, behaviours);
    const sim = at('hut', null, COLD, ['flint']);
    (shell as unknown as { sim: Sim }).sim = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)) as GameState, behaviours });
    shell.modals = [];
    shell.input = 'light the fire';
    shell.keyDown('Enter');
    for (let i = 0; i < 200 && !shell.flaring; i++) shell.tick();
    expect(shell.flaring).toBeTruthy();
    expect(shell.late).toBe(true);
    for (let i = 0; i < 12; i++) shell.tick();
    expect(shell.flaring!.flat).toBe(0);
    for (let i = 0; i < 16; i++) shell.tick();
    expect(shell.flaring!.flat).toBe(1);
    // Whoever cannot wait gets the words, and not an empty picture.
    shell.press();
    expect(shell.late).toBe(false);
    expect(shell.modal?.k).toBe('msg');
    for (let i = 0; i < 40; i++) shell.tick();
    expect(shell.flaring).toBeNull();
    shell.press();
    expect(shell.modal).toBeUndefined();
  });
  it('is never seen where a fire will take', () => {
    const sim = at('hut', null, { ...COLD, 'hearth.lit': true }, ['flint']);
    sim.step([{ t: 'say', line: 'light the fire' }]);
    expect(sim.drain().some((e) => e.t === 'flare')).toBe(false);
  });
});
