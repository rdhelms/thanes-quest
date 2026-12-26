import { describe, expect, it } from 'vitest';
import { claims } from '../tools/posed';
import { after } from '../tools/front';
import { tenderNames, tenderOffers } from '../tools/tender';
import { Sim } from '../src/engine/sim';
import { tasks } from '../src/engine/goals';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

// The moments that are told quietly (`npm run qa -- tender`, `posed` and `found` go over all of them, at every point of the story).

const start = (): { id: string; state: Sim['state'] }[] => [{ id: 'a new game', state: new Sim(content, { behaviours, seed: 7 }).state }];

describe('names, and what is held out', () => {
  it('answers a name as a name, whatever is done to it', () => {
    const tried = tenderNames(start());
    expect(tried.asked).toBeGreaterThan(50);
    expect(tried.wrong).toEqual([]);
  }, 60_000);

  it('never takes a thing held out to somebody for a blow', () => {
    const tried = tenderOffers(start());
    expect(tried.asked).toBeGreaterThan(20);
    expect(tried.wrong).toEqual([]);
  }, 60_000);
});

describe('what the words have people doing', () => {
  it('is how they are drawn', () => {
    const all = claims([...start(), ...after().slice(0, 1)]);
    expect(all.length).toBeGreaterThan(20);
    expect(all.filter((c) => c.wrong).map((c) => `${c.who} at ${c.room} (${c.act}): ${c.text}`)).toEqual([]);
  }, 60_000);
});

describe('"Tell him I\'ve stopped"', () => {
  it('is on the list from when it is said, and off it once it has been told', () => {
    const sim = new Sim(content, { behaviours, seed: 7 });
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'bier.gone': true, 'bier.buried': true, 'winter.broken': true, 'dawned.bier.buried': true });
    sim.state.tick = 1000;
    const listed = (): string[] => tasks(sim).open.filter((t) => t.at === 'barrow').map((t) => t.text);
    expect(listed()).toEqual([]);
    sim.state.flags['stopped.heard'] = true;
    expect(listed().join()).toContain("Tell him I've stopped");
    sim.enterRoom('barrow', 160, 150);
    const him = sim.rs.actors.find((a) => a.ref === 'mournerman')!;
    [sim.p.x, sim.p.y] = [him.x + 14, him.y + 2];
    sim.step([{ t: 'say', line: "tell him i've stopped" }]);
    for (let i = 0; i < 3; i++) sim.step();
    expect(sim.state.flags['stopped.told']).toBe(true);
    expect(listed()).toEqual([]);
  });
});
