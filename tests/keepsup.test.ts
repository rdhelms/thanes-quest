import { describe, expect, it } from 'vitest';
import type { Sim } from '../src/engine/sim';
import type { Value } from '../src/engine/types';
import behaviours from '../src/game/behaviours.ts?raw';
import { content } from '../src/game/content';
import { untimely } from '../tools/times';
import { game, offered, says, type } from './helpers';

// The world keeps up with what has been done in it: people take what they ask for, what is to
// happen at first light happens then, and nobody says what stopped being so. The checks that go
// through the whole game for these are `npm run qa -- asks`, `times` and `news`; these are the
// places a player was let down.

function at(room: string, flags: Record<string, Value>, x = 160, y = 140): Sim {
  const sim = game();
  Object.assign(sim.state.flags, flags);
  sim.enterRoom(room, x, y);
  sim.drain();
  return sim;
}
/** Walk up to somebody. */
function by(sim: Sim, char: string): Sim {
  const a = sim.rs.actors.find((k) => k.ref === char)!;
  expect(a, char).toBeTruthy();
  [sim.p.x, sim.p.y] = [a.x + 10, a.y + 2];
  return sim;
}
const one = (sim: Sim, line: string): string => type(sim, line).join(' ');
/** Let the game run until something is said, or give up. */
function until(sim: Sim, done: () => boolean, max = 12000): string {
  const heard: string[] = [];
  for (let i = 0; i < max && !done(); i++) { sim.step(); heard.push(...says(sim.drain())); }
  return heard.join(' ');
}

const LIT = { 'hearth.lit': true, 'quest:hearth': 5, 'marta.met': true, 'odd.met': true };
const THAWED = { ...LIT, 'quest:north': 9, 'winter.broken': true, 'thaw.home': true };
const RAGNA = { ...LIT, 'bier.yes': true, 'bier.sent': true, 'bier.gone': true };

describe('giving somebody what they want', () => {
  it('is the same whichever way round it is typed', () => {
    const heard = ['give fleece to odd', 'give odd fleece', 'give odd the fleece', 'offer fleece to odd'].map((line) => {
      const sim = by(at('village', LIT), 'odd');
      sim.p.inv.fleece = 1;
      return one(sim, line);
    });
    expect(new Set(heard).size, heard.join('\n')).toBe(1);
  });
});

describe('a toll taken in wood', () => {
  it('is paid by giving the wood, the first time', () => {
    for (const line of ['give wood to the woman', 'give the woman the wood', 'put the wood on the fire']) {
      const sim = game();
      sim.p.inv.firewood = 2;
      sim.enterRoom('wild_1_-6', 160, 150);
      sim.drain();
      expect(one(sim, line), line).toContain('Go on through');
      expect(sim.p.inv.firewood ?? 0).toBe(0);
    }
  });
});

describe('first light', () => {
  it('is named by nobody without something that makes it true', () => {
    const { loose, unused } = untimely(content, behaviours);
    expect(loose.map((t) => t.text)).toEqual([]);
    expect(unused).toEqual([]);
  });

  it('is when Ragna Toft is buried, and can be waited for at the ford', () => {
    const sim = at('ford', RAGNA, 230, 150);
    expect(sim.rs.actors.some((a) => a.ref === 'mournerman')).toBe(true);
    expect(offered(sim)).toContain('wait for first light');
    sim.drain();
    const heard = one(sim, 'wait for first light') + until(sim, () => !!sim.state.flags['bier.buried']);
    expect(heard).toContain('First light. The three of them');
    expect(sim.state.flags['bier.buried']).toBe(true);
    sim.step();
    expect(sim.rs.actors.some((a) => a.ref === 'mournerman')).toBe(false);
  });

  it('comes to the ford without the player, too', () => {
    const sim = at('oldroad', RAGNA);
    until(sim, () => !!sim.state.flags['bier.buried']);
    expect(sim.state.flags['bier.buried']).toBe(true);
    expect(sim.state.flags['bier.seen']).toBeFalsy();
  });
});

describe('the feast for the thaw', () => {
  it('has people at it who can be asked before the player sits', () => {
    const sim = by(at('hall', { ...THAWED, 'hall.thaw': true, 'coal.given': true }), 'marta');
    for (const line of ['ask marta about the boy', 'ask marta about the woman', 'ask marta about the coal']) expect(one(sim, line), line).toContain('Sit');
  });
});

describe('the Hanging Tree, when the reavers are there to see', () => {
  const there = { ...THAWED, 'tree.cut': true, 'tree.cache': true, 'seen.hangtree': true };
  it('gives the player a chance to leave the chest alone, and to put it back once', () => {
    const sim = at('hangtree', { ...there, 'tree.cache': false }, 204, 140);
    sim.teach('word:orun');
    one(sim, 'orun');
    const gold = sim.p.gold;
    expect(one(sim, 'open chest')).toContain('You have not taken anything yet');
    expect(sim.p.gold).toBe(gold);
    one(sim, 'open chest');
    expect(sim.p.gold).toBe(gold + 70);
    expect(one(sim, 'open chest')).toBe('Empty. You emptied it.');
    expect(one(sim, 'put silver back')).toContain('You put it back');
    expect(sim.p.gold).toBe(gold);
    expect(sim.p.inv.torc ?? 0).toBe(0);
    one(sim, 'open chest');
    expect(sim.p.gold).toBe(gold);
  });

  it('has its dead buried by the next morning', () => {
    const sim = at('village', LIT);
    Object.assign(sim.state.flags, there);
    until(sim, () => !!sim.state.flags['tree.buried'], 24000);
    expect(sim.state.flags['tree.buried']).toBe(true);
  });
});

describe('asking', () => {
  it('about a word nobody has is met with a shrug, and is not a talk', () => {
    const sim = by(at('village', { 'quest:hearth': 1 }), 'odd');
    const before = JSON.stringify(sim.state.flags);
    one(sim, 'ask odd about zorbulating');
    expect(JSON.stringify(sim.state.flags)).toBe(before);
  });

  it('where "The boy" is does not take that for a name', () => {
    const sim = by(at('hall', LIT), 'marta');
    expect(one(sim, 'ask marta where the boy is')).not.toContain('The boy is');
  });
});
