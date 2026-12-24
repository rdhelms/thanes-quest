import { describe, expect, it } from 'vitest';
import type { Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { behaviours } from '../src/game/behaviours';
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

describe('a place somebody can tell of', () => {
  const folk = (): string[] => Object.values(content.chars).filter((c) => !c.nouns.includes('dog')).map((c) => c.id);

  it('is told by each in their own way, with the way there, and goes on the map', () => {
    const fact = content.common!.facts.find((f) => f.place === 'bellmere')!;
    const lines = Object.values(fact.own!);
    expect(new Set(lines).size).toBe(lines.length);
    expect(Object.keys(fact.own!).filter((id) => !folk().includes(id))).toEqual([]);
    for (const l of [...lines, ...fact.says]) expect(l).toMatch(/%[wW]ay/);
    const sim = game('village', 160, 150);
    const odd = sim.rs.actors.find((a) => a.ref === 'odd')!;
    [sim.p.x, sim.p.y] = [odd.x - 14, odd.y];
    sim.step([{ t: 'say', line: 'ask odd about the bell' }]);
    const ev = sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : []));
    expect(ev[0]).toContain("It'll be bronze");
    expect(ev[0]).toContain('five ridges east and one ridge north of here');
    expect(ev[1]).toContain('marked on your map');
    expect(sim.state.flags['goal.bellmere']).toBe('bellmere');
    // Found, it is no mark any more, and nobody sends anybody to it again.
    sim.enterRoom('bellmere', 160, 180);
    expect(sim.state.flags['goal.bellmere']).toBe(false);
    sim.enterRoom('village', odd.x - 14, odd.y);
    sim.drain();
    expect(type(sim, 'ask odd about the bell')[0]).not.toContain('ridges east');
  });

  it('is not told of twice by the three who walk the wild while there is another to tell of', () => {
    const sim = game();
    const heard: string[] = [];
    for (const who of ['Brekka the trapper', 'Ivar One-Glove', 'Runa']) {
      sim.enterRoom('wild_3_1', 160, 150);
      sim.drain();
      behaviours.rumour(sim, who);
      heard.push(...sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])));
    }
    expect(new Set(heard).size).toBe(3);
    expect(Object.keys(sim.state.flags).filter((k) => k.startsWith('goal.')).length).toBeGreaterThan(1);
  });
});
