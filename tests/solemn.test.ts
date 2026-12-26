import { describe, expect, it } from 'vitest';
import { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { unjudged } from '../tools/solemn';

/** What is answered to a line in a place, with these flags set. */
function said(room: string, line: string, flags: Record<string, unknown> = {}): string {
  const sim = new Sim(content, { behaviours, seed: 3 });
  Object.assign(sim.state.flags, flags);
  sim.enterRoom(room, 160, 150);
  sim.drain();
  sim.step([{ t: 'say', line }]);
  return sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' ');
}

describe('beside the dead', () => {
  it('has every line that could be said anywhere judged plain, or said another way there', () => {
    expect(unjudged()).toEqual([]);
  });
  it('makes no jokes, and makes them everywhere else', () => {
    expect(said('hall', 'smile')).toContain('It does not stay');
    expect(said('hall', 'smile', { 'hearth.lit': true })).toContain('reminded how');
    expect(said('barrow', 'wish')).not.toContain('usual arrangement');
  });
});
