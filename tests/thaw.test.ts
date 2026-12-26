// The thaw, out in the country: once the winter has broken, spring climbs from the low ground to
// the high, and the picture, the weather, the cold, the animals, the people and the words all
// answer to how far it has got. And what the fighting makes of the talking.

import { describe, expect, it } from 'vitest';
import { bite } from '../src/engine/cold';
import { depthOf, kindAt, roomOf, wildId } from '../src/engine/frontier';
import { thawAt, turned } from '../src/engine/thaw';
import type { Sim } from '../src/engine/sim';
import { skyAt } from '../src/engine/weather';
import { content } from '../src/game/content';
import { game, offered, thought, type } from './helpers';

const T = content.thaw!;

/** The nearest screen of a kind of country, outside the valley. */
function some(kind: string): string {
  for (let r = 2; r < 10; r++)
    for (let x = -r; x <= r; x++)
      for (let y = -r; y <= r; y++)
        if (Math.max(Math.abs(x), Math.abs(y)) === r && depthOf(content, x, y) > 0 && kindAt(content, x, y) === kind) return wildId(x, y);
  throw new Error(`no ${kind}`);
}

/** Out in a screen, so many ticks after the winter broke. */
function since(room: string, ticks: number, home = false): Sim {
  const sim = game();
  sim.state.tick = 40000 + ticks;
  Object.assign(sim.state.flags, { 'winter.broken': true, 'winter.tick': 40000, ...(home ? { 'thaw.home': true } : {}) });
  sim.enterRoom(room, 160, 150);
  sim.rs.actors = [];
  sim.drain();
  return sim;
}

describe('the thaw', () => {
  const low = some('open');
  const high = some('crags');

  it('runs down the low ground first, and climbs', () => {
    expect(thawAt(game(low))).toBe(0);
    expect([thawAt(since(low, 10)), thawAt(since(high, 10))]).toEqual([1, 0]);
    expect([thawAt(since(low, T.runs)), thawAt(since(high, T.runs))]).toEqual([2, 1]);
    expect([thawAt(since(low, T.climbs)), thawAt(since(high, T.climbs))]).toEqual([2, 2]);
    // The valley has its own day for it: when the Thane is home.
    expect([thawAt(since(low, 10), 'village'), thawAt(since(low, 10, true), 'village')]).toEqual([0, 2]);
  });

  it('is in the words, wherever it has got to, and nowhere before it', () => {
    const look = (sim: Sim): string => type(sim, 'look').join(' ');
    const winter = roomOf(content, low)!.look;
    expect(turned(T, 2, winter)).not.toBe(winter);
    expect(look(since(low, T.climbs))).not.toBe(look(game(low)));
    // Nothing turned is itself turned again by the same rules into something else.
    for (const [, first, second] of [...T.plain, ...T.turns]) for (const [stage, text] of [[1, first], [2, second ?? first]] as const) expect(turned(T, stage, text), text).toBe(text);
  });

  it('is in the picture', () => {
    const colours = (sim: Sim): string => sim.scene().ramp.join();
    expect(colours(since(low, T.climbs))).not.toBe(colours(game(low)));
  });

  it('brings rain, which there never was before it, and takes the bite out of the cold', () => {
    const slots = (sim: Sim): string[] => Array.from({ length: 80 }, (_, i) => skyAt(sim, sim.state.tick + i * content.weather!.slot));
    expect(slots(game(low))).not.toContain('rain');
    expect(slots(since(low, 10))).toContain('rain');
    expect(slots(since(low, 10))).not.toContain('blizzard');
    // Up above the snow line it is still cold, but not as it was.
    const [then, now] = [game(high), since(high, 10)];
    then.rs.actors = [];
    then.state.tick = now.state.tick;
    for (const s of [then, now]) s.state.flags['sky.is'] = 'overcast';
    expect(bite(now)).toBeLessThan(bite(then) * 0.7);
  });

  it('puts the keepers of the passes off their guard, and empties some of the camps', () => {
    const camps: string[] = [];
    for (let x = -8; x <= 8; x++) for (let y = -8; y <= 8; y++) if (kindAt(content, x, y) === 'camp') camps.push(wildId(x, y));
    const held = (id: string, broken: boolean): boolean => {
      const sim = game();
      if (broken) Object.assign(sim.state.flags, { 'winter.broken': true, 'winter.tick': 1 });
      sim.state.tick = 200;
      sim.enterRoom(id, 160, 150);
      return sim.rs.actors.some((a) => a.kind === 'enemy' && ['bandit', 'archer', 'lookout', 'chief'].includes(a.ref));
    };
    const before = camps.filter((id) => held(id, false));
    const after = before.filter((id) => held(id, true));
    expect(before.length).toBeGreaterThan(4);
    expect(after.length).toBeLessThan(before.length);
    expect(after.length).toBeGreaterThan(0);
  });
});

describe('the buttons by the picture', () => {
  it('offer a word with everybody near enough to be going to talk to', () => {
    const people: string[] = [];
    for (const id of ['village', 'hall', 'inn', 'wild_0_-3', 'wild_-3_-2', 'wild_0_5', 'wild_1_-6']) {
      const sim = game();
      sim.state.flags['let.wild_1_-6'] = true;
      sim.enterRoom(id, 160, 150);
      for (const a of sim.rs.actors.filter((b) => b.kind === 'npc')) {
        const line = `talk to ${content.chars[a.ref].nouns[0]}`;
        // In front of them, and to either side: close, as the picture shows it.
        for (const [dx, dy] of [[-18, 0], [18, 0], [0, 24], [-18, 8]]) {
          sim.p.x = a.x + dx;
          sim.p.y = a.y + dy;
          expect(offered(sim), `${id}: ${a.ref} from ${dx},${dy}`).toContain(line);
        }
        people.push(a.ref);
      }
    }
    expect(people).toEqual(expect.arrayContaining(['sigga', 'marta', 'halla', 'brekka', 'ivar', 'runa', 'asgerd']));
  });

  it('say what a plant is for, the first time one is picked', () => {
    for (let x = -6; x <= 6; x++)
      for (let y = -6; y <= 6; y++) {
        const id = wildId(x, y);
        const plant = depthOf(content, x, y) > 0 && roomOf(content, id)?.things?.find((t) => t.id === 'grow.moss' || t.id === 'grow.resin');
        if (!plant) continue;
        const sim = game(id, plant.x, plant.y + 4);
        sim.rs.actors = [];
        if (!sim.things().some((t) => t.id === plant.id)) continue;
        const said = type(sim, `take ${plant.nouns[0]}`).join(' ');
        expect(said).toContain('Runa buys anything that grows');
        return;
      }
    throw new Error('nothing grows');
  });
});

describe('the Hanging Tree, once the winter has broken', () => {
  const tree = (): Sim => {
    const sim = game();
    sim.state.tick = 40000 + T.climbs;
    Object.assign(sim.state.flags, { 'winter.broken': true, 'winter.tick': 40000, 'thaw.home': true });
    sim.enterRoom('hangtree', 160, 190);
    sim.drain();
    return sim;
  };
  const reavers = (sim: Sim): number => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead').length;

  it('has its people warn nobody off, and say what is so', () => {
    const sim = tree();
    const heard: string[] = [];
    for (let t = 0; t < 80; t++) {
      sim.step([{ t: 'move', dx: 0, dy: t < 40 ? -1 : 0 }]);
      for (const e of sim.drain()) if (e.t === 'note' || e.t === 'say') heard.push(e.text);
    }
    expect(heard.join(' ')).not.toMatch(/Go round|the snow/);
    expect(reavers(sim)).toBeGreaterThan(0);
    expect(type(sim, 'look')[0]).toContain('nothing in them is pulling to the north any more');
    expect(type(sim, 'ask the big man about the tree')[0]).toContain('one night they stopped');
  });

  it('offers what can be done there, and they help with it', () => {
    const sim = tree();
    [sim.p.x, sim.p.y] = [174, 138];
    expect(thought(sim)).toContain('cut the ropes');
    for (const line of offered(sim).filter((l) => l.startsWith('talk to'))) expect(type(sim, line)[0], line).toContain('stopped pulling');
    expect(type(sim, 'cut rope')[0]).toContain('MOTHER');
    expect(offered(sim)).toContain('bury the dead');
    expect(type(sim, 'bury the dead')[0]).toContain('a grave under every name');
    expect(offered(sim)).not.toContain('bury the dead');
    expect(type(sim, 'look')[0]).toContain('a row of graves');
    expect(reavers(sim)).toBeGreaterThan(0);
  });

  it('cannot be dug under in winter', () => {
    const sim = game('hangtree', 174, 150);
    sim.rs.actors = [];
    type(sim, 'cut rope');
    expect(type(sim, 'bury the dead')[0]).toContain('hard as the tree');
  });
});
