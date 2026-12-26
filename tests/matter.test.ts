// What a thing is made of decides how it answers, wherever it is met: the plain verbs and the
// runewords, on whatever the words name or the picture draws (engine/matter.ts, data/matter.ts).

import { describe, expect, it } from 'vitest';
import { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { newGrid, tryGrid } from '../tools/grid';
import { game } from './helpers';

/** Out in the country, by day, with no foe about. */
function out(room: string, x = 160, y = 150) {
  const sim = game(room, x, y);
  sim.state.flags['sky.is'] = 'overcast';
  sim.rs.actors = [];
  sim.drain();
  return sim;
}

/** Type a line, walking to whatever it names first. */
function go(sim: Sim, line: string): string {
  const said: string[] = [];
  let send: string | null = line;
  for (let i = 0; send && i < 4; i++) {
    sim.step([{ t: 'say', line: send, afoot: i === 0 }]);
    send = null;
    for (const e of sim.drain()) {
      if (e.t === 'say') said.push(e.text);
      if (e.t === 'approach') {
        sim.p.x = e.x;
        sim.p.y = e.y + 2;
        send = e.line;
      }
    }
  }
  return said.join(' ');
}

describe('things answer by what they are made of', () => {
  it('has an answer of its own for nearly every pair of a thing and a verb or a word', () => {
    const count = newGrid();
    tryGrid(content, behaviours, out('wild_0_-3'), ['hut', 'barrel', 'woodpile', 'snow', 'wall', 'door'], count);
    const refused = [...count.byVerb.values()].reduce((n, [, bad]) => n + bad, 0);
    expect(refused / count.tried).toBeLessThan(0.1);
  });

  it('gives firewood off a stack nobody owns, and what is broken stays broken', () => {
    const sim = out('wild_3_-4');
    expect(go(sim, 'break the barrel')).toContain('staves');
    const had = sim.p.inv.firewood ?? 0;
    expect(go(sim, 'look')).toContain('not much left of the barrel');
    // There is one armful in a barrel, and then there are splinters.
    go(sim, 'take the boards');
    expect(sim.p.inv.firewood).toBe(had + 1);
    expect(go(sim, 'take the boards')).toContain('splinters');
    // The stack by the wall is one more, and then it is gone, from the picture too.
    const key = sim.sceneKey();
    expect(go(sim, 'take the woodpile')).toContain('split logs');
    expect(sim.p.inv.firewood).toBe(had + 2);
    expect(sim.things().some((t) => t.id === 'woodpile')).toBe(false);
    expect(sim.sceneKey()).not.toBe(key);
  });

  it('leaves alone what belongs to whoever is standing there', () => {
    const sim = game('inn', 160, 140);
    const had = { ...sim.p.inv };
    go(sim, 'take the barrel');
    go(sim, 'break the barrel');
    expect(sim.p.inv).toEqual(had);
    expect(sim.rs.broken ?? []).toEqual([]);
  });

  it('reads what the words of the place say is written', () => {
    const sim = out('wild_-1_5');
    expect(go(sim, 'read the cairn')).toContain('LESS SNOW');
  });

  it('answers a runeword said to a thing with something about the thing', () => {
    for (const word of ['veth', 'iska', 'sol', 'orun']) {
      const sim = out('wild_0_-3');
      sim.state.player.words = Object.values(content.words).map((w) => w.id);
      expect(go(sim, `say ${word} to the woodpile`), word).not.toBe('');
      expect(go(out('wild_0_-3'), 'look at the woodpile')).not.toBe(content.text.notHere);
    }
  });

  it('says when a plant has been picked, and where the dead tree is', () => {
    const sim = out('wild_1_2');
    expect(go(sim, 'pick frostcaps')).toContain('fold them into a rag');
    expect(go(sim, 'pick frostcaps')).toContain('You have had what was here');
    expect(go(out('wild_0_1'), 'where is the dead tree')).toBe('You cannot see it from here.');
    expect(go(out('wild_0_-3'), 'where is the dead tree')).toMatch(/tree|oak/);
  });
});

describe('firewood is firewood', () => {
  it('lays and lights the hearth in the hall, when it is wood that was carried there', () => {
    const sim = game('hall', 160, 140);
    sim.give('firewood');
    const said = go(sim, 'put the firewood on the hearth');
    expect(said).not.toContain('Nobody here wants it');
    expect(said).not.toBe(content.text.notHere);
  });
});

describe('the wild shows what can be hunted in it', () => {
  it('shows the run and the fish, and says who has a snare and a line', () => {
    const sim = out('wild_2_2');
    sim.rs.actors = [];
    const look = go(sim, 'look');
    expect(content.wildlife!.signs.run.some((s) => look.includes(s))).toBe(true);
    expect(go(sim, 'set a snare')).toContain('Toke');
    expect(go(sim, 'break the ice') + go(sim, 'fish')).toMatch(/ice|line/);
  });

  it('has one snare off Toke, and a line off Halla once the fires are lit', () => {
    const sim = game('inn', 160, 140);
    expect(go(sim, 'ask toke about snares')).toContain('two hands');
    expect(sim.p.inv.snare).toBe(1);
    go(sim, 'ask toke about snares');
    expect(sim.p.inv.snare).toBe(1);
    sim.p.gold = 10;
    expect(go(sim, 'buy a fishing line')).toContain('meres');
    expect(sim.p.inv.tackle).toBe(1);
  });
});
