import { describe, expect, it } from 'vitest';
import type { Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { game, type } from './helpers';

// Lines the play testers typed (tests/corpus, src/game/data/tried.ts). `npm run qa -- corpus` types
// every one of them again; here is one of each sort that was missed.

function at(room: string, flags: string[] = [], items: string[] = [], x = 160, y = 140): Sim {
  const sim = game();
  for (const f of flags) sim.state.flags[f] = true;
  for (const i of items) sim.p.inv[i] = 1;
  sim.enterRoom(room, x, y);
  sim.drain();
  return sim;
}
const said = (sim: Sim, line: string): string => type(sim, line).join(' ');

describe('what play testers typed', () => {
  it('is not taken for the bag when it is about who one is', () => {
    expect(said(at('ford'), 'i am the thane')).toMatch(/Nobody has said it to you/);
    expect(said(at('ford', [], ['ring']), 'I am the Thane!')).toMatch(/until it doesn't/);
  });

  it('is answered at a grave as at a grave', () => {
    expect(said(at('barrow', ['bier.gone', 'bier.buried']), 'put a stone on the cairn')).not.toMatch(/not carrying|out of the wind/);
  });

  it('keeps what comes after a word it puts another way', () => {
    const sim = at('ford', [], ['tackle']);
    said(sim, 'drop the hook');
    expect(sim.p.inv.tackle ?? 0).toBe(0);
  });

  it('says where somebody is, who is asked for and is not here', () => {
    const sim = at('ford', ['halla.met', 'hearth.lit']);
    expect(said(sim, 'where is halla')).toMatch(/not here, but at the inn/);
    expect(said(sim, 'where is the king of spain')).toBe(content.text.whereNot);
  });

  it('gets the better answer only where nothing else had one', () => {
    expect(said(at('ford'), 'ride the bucket')).toMatch(/nothing to ride on/);
    expect(said(at('village'), 'buy cheese')).toMatch(/Gorm makes it/);
  });
});
