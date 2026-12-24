import { describe, expect, it } from 'vitest';
import type { Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { game, type } from './helpers';

// People know the noun they have just said (engine/asked.ts). `npm run qa -- said` asks everybody about
// everything; these are the ways an answer is come by.

function at(room: string, who: string, flags: string[] = []): Sim {
  const sim = game();
  for (const f of flags) sim.state.flags[f] = true;
  sim.enterRoom(room, 160, 130);
  const a = sim.rs.actors.find((b) => b.ref === who)!;
  [sim.p.x, sim.p.y] = [a.x + 8, a.y + 2];
  sim.drain();
  return sim;
}
const shrug = content.text.shrug;

describe('asking about what somebody has just said', () => {
  it('gets what anybody here would know', () => {
    const sim = at('inn', 'halla', ['hearth.lit']);
    expect(type(sim, 'ask halla about the night').join()).toMatch(/colder than the day/);
    expect(type(sim, 'ask halla about odd').join()).not.toContain(shrug);
  });

  it('is not one thing in the winter and the same after it', () => {
    const cold = type(at('inn', 'halla', ['hearth.lit']), 'ask halla about the ground').join();
    const mild = type(at('inn', 'halla', ['hearth.lit', 'winter.broken', 'thaw.home']), 'ask halla about the ground').join();
    expect(cold).toMatch(/frozen/);
    expect(mild).toMatch(/soft/);
  });

  it('gets their own word for a thing that was only a manner of speaking, and nothing for what they never said', () => {
    const sim = at('inn', 'halla', ['hearth.lit']);
    sim.say('"I would sooner eat the zither," says Halla.');
    sim.drain();
    expect(type(sim, 'ask halla about the zither').join()).toMatch(/zither/);
    expect(type(sim, 'ask halla about the bassoon').join()).not.toMatch(/"[^"]*bassoon/);
  });

  it('has a way of saying so for everybody who might need one, naming the thing', () => {
    for (const [who, lines] of Object.entries(content.common!.passing)) {
      expect(who === '*' || !!content.chars[who], who).toBe(true);
      for (const line of lines) expect(line, who).toMatch(/%[tT]/);
    }
  });
});
