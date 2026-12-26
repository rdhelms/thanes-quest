import { describe, expect, it } from 'vitest';
import { without } from '../src/engine/directions';
import { content } from '../src/game/content';
import { doingCheck } from '../tools/doing';
import { game, type } from './helpers';

const DAY = 9600;

describe('what people are said to be doing', () => {
  it('leaves out what they cannot be doing, and keeps the rest', () => {
    const sews = [/\bsews\b/, /\bmending\b/];
    expect(without('"Yes." She sews. "I know."', sews)).toBe('"Yes." "I know."');
    expect(without('"No," says Marta, without looking up from her mending. "Not yet."', sews)).toBe('"No," says Marta. "Not yet."');
    expect(without('Marta puts her mending by, and says, "Go on."', sews)).toBe('Marta puts her mending by, and says, "Go on."');
  });
  it('has nobody doing what they cannot be, at the start and on the night the fire takes', () => {
    const cold = game().state;
    const night = structuredClone(cold);
    Object.assign(night.flags, { 'hearth.lit': true, 'hall.feast': true });
    expect(doingCheck({ cold, night }).wrong).toEqual([]);
  });
  it('lets whoever has just been sent to sleep sleep till morning, and thanks nobody in it', () => {
    const sim = game();
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'word:iska': true, 'brekka.met': true, 'year.tick': 38 * DAY, 'year.day': 40, 'need.wild_0_-3': 'nerves', 'need.wild_0_-3.from': 40, 'need.wild_0_-3.near': true });
    sim.state.tick = 40 * DAY + 2400;
    sim.enterRoom('wild_0_-3', 160, 145);
    const a = sim.rs.actors.find((x) => x.ref === 'brekka')!;
    [sim.p.x, sim.p.y] = [a.x + 12, a.y + 4];
    sim.drain();
    const brews = Object.keys(content.items).filter((id) => id === 'brew:still');
    for (const id of brews) sim.p.inv[id] = 1;
    const said = type(sim, brews.length ? 'give them a calming draught' : 'iska').join(' ');
    expect(said).toMatch(/asleep/);
    expect(said).not.toMatch(/says Brekka/);
    expect(type(sim, 'talk to brekka').join(' ')).toMatch(/asleep on the stool/);
    sim.state.flags['year.day'] = 41;
    expect(type(sim, 'talk to brekka').join(' ')).not.toMatch(/asleep on the stool/);
  });
});
