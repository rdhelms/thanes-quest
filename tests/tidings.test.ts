import { describe, expect, it } from 'vitest';
import { wildId } from '../src/engine/frontier';
import { DAY_LENGTH as DAY, type Sim } from '../src/engine/sim';
import type { ChoiceRow, Value } from '../src/engine/types';
import { calls, sameLines, TARGET } from '../tools/repeats';
import { game, says, type } from './helpers';

// What people know, and how they come to know it (engine/tidings.ts): the player can tell them what
// has been seen and done, they say something to it once and answer out of knowing it from then on,
// and word goes along from one of them to the next. `npm run qa -- told` puts every piece of news to
// everybody who would care; and the second half here is what `qa -- waits` does for whole scenes.

function at(room: string, flags: Record<string, Value> = {}, x = 160, y = 140): Sim {
  const sim = game();
  Object.assign(sim.state.flags, flags);
  sim.enterRoom(room, x, y);
  for (let i = 0; i < 5; i++) sim.step();
  sim.drain();
  return sim;
}
function by(sim: Sim, who: string): Sim {
  const a = sim.rs.actors.find((k) => k.ref === who)!;
  expect(a, who).toBeTruthy();
  [sim.p.x, sim.p.y] = [a.x + 12, a.y + 2];
  return sim;
}
const one = (sim: Sim, line: string): string => type(sim, line).join(' ');
/** The list of things to tell somebody. */
function list(sim: Sim, line: string): ChoiceRow[] {
  sim.step([{ t: 'say', line }]);
  return sim.drain().flatMap((e) => (e.t === 'choose' ? e.rows : []));
}
const MORNING = { 'hearth.lit': true, 'quest:hearth': 5, 'marta.met': true, 'odd.met': true, 'gorm.met': true, 'fenn.met': true };
/** After the gate has been seen, and stood open. */
const GATE = { ...MORNING, 'quest:north': 4, 'seen.northgate': true, 'gate.met': true, 'gate.open': true };

describe('telling somebody something', () => {
  it('is answered once as news, and after that by somebody who knows', () => {
    const sim = by(at('inn', GATE), 'halla');
    const first = one(sim, 'tell halla about the gate');
    expect(first).toMatch(/^You tell Halla that/);
    const again = one(sim, 'tell halla about the gate');
    expect(again.length).toBeGreaterThan(12);
    expect(again).not.toBe(first);
    expect(one(sim, 'tell halla about the gate')).not.toBe(again);
  });

  it('is the same however it is put', () => {
    for (const line of ['tell halla the gate stands open', 'tell halla that the gate is open', 'tell her about the gate', 'let halla know about the gate', 'say the gate is open to halla']) {
      const sim = by(at('inn', GATE), 'halla');
      sim.talked('halla');
      const said = one(sim, line);
      expect(Object.keys(sim.state.flags).some((k) => k.startsWith('word.t.halla|')), `${line}: ${said}`).toBe(true);
    }
  });

  it('is only of what has been seen or done', () => {
    const sim = by(at('inn', MORNING), 'halla');
    one(sim, 'tell halla about the white hart');
    expect(Object.keys(sim.state.flags).filter((k) => k.startsWith('word.t.'))).toEqual([]);
  });

  it('is offered on a list, of what they would care for, that runs out', () => {
    const sim = by(at('inn', GATE), 'halla');
    let rows = list(sim, 'tell halla the news');
    expect(rows.length).toBeGreaterThan(0);
    const seen = new Set<string>();
    for (let i = 0; rows.length && i < 20; i++) {
      expect(seen.has(rows[0].label), rows[0].label).toBe(false);
      seen.add(rows[0].label);
      expect(one(sim, rows[0].line!).length, rows[0].line).toBeGreaterThan(20);
      rows = list(sim, 'tell halla the news');
    }
    expect(rows).toEqual([]);
    expect(one(sim, 'tell halla the news')).toContain('would be news to');
  });

  it('leaves a word of power alone, and what was never news', () => {
    const sim = at('northgate', MORNING, 160, 200);
    sim.teach('sol');
    one(sim, 'say sol');
    expect(Object.keys(sim.state.flags).filter((k) => k.startsWith('word.t.'))).toEqual([]);
  });
});

describe('word', () => {
  it('goes from one place to the next by itself, slowly', () => {
    const sim = by(at('inn', GATE), 'halla');
    one(sim, 'tell halla about the gate');
    const brekka = (days: number): string => {
      sim.state.tick += days * DAY;
      const cell = Object.keys(sim.content.frontier!.kinds ?? {}).length ? wildId(0, -3) : '';
      sim.enterRoom(cell, 160, 150);
      sim.drain();
      by(sim, 'brekka');
      sim.state.flags['brekka.met'] = true;
      return [1, 2, 3].map(() => one(sim, 'talk to brekka')).join(' ');
    };
    brekka(0);
    expect(Object.keys(sim.state.flags).filter((k) => k.startsWith('word.h.brekka|'))).toEqual([]);
    brekka(5);
    expect(Object.keys(sim.state.flags).filter((k) => k.startsWith('word.h.brekka|'))).not.toEqual([]);
  });

  it('is carried for one person to another, and thanked for', () => {
    const sim = at('village', { ...MORNING, 'word.m.sigga|runa': 1 });
    sim.enterRoom(wildId(0, 5), 160, 150);
    sim.drain();
    by(sim, 'runa');
    expect(list(sim, 'tell runa the news').map((r) => r.label).join()).toContain('Sigga');
    expect(one(sim, "give runa sigga's regards")).toMatch(/You tell Runa that Sigga/);
    expect(sim.state.flags['word.m.sigga|runa']).toBe(2);
    sim.enterRoom('village', 160, 150);
    sim.drain();
    by(sim, 'sigga');
    const back = [1, 2, 3].map(() => one(sim, 'talk to sigga')).join(' ');
    expect(back).toContain('Runa');
    expect(sim.state.flags['word.m.sigga|runa']).toBe(3);
  });

  it('comes after whatever they have to say for themselves', () => {
    const sim = by(at('village', MORNING), 'sigga');
    const own = one(sim, 'talk to sigga');
    expect(own).not.toMatch(/if you're going by/i);
  });
});

describe('what a moment waits on', () => {
  const hearth = (): Sim => {
    const sim = at('hall', { 'marta.met': true, 'quest:hearth': 4, 'hall.laid': true, 'hall.bottle': true, 'marta.stopped': true }, 150, 140);
    sim.p.inv.flint = 1;
    return sim;
  };
  it('is a spark, however it is struck', () => {
    for (const line of ['strike steel', 'strike the steel', 'strike a light', 'strike the steel on the flint', 'use the steel', 'put a light to the wood', 'light it']) {
      const sim = hearth();
      expect(one(sim, line), line).toContain('You strike');
    }
  });

  it("is a place at the robbers' fire, once it burns, and nobody takes a knife to anybody for it", () => {
    const sim = at('camp', { 'hearth.lit': true, 'quest:hearth': 5 }, 300, 150);
    sim.p.inv.flint = 1;
    sim.step([{ t: 'say', line: 'light their fire' }]);
    expect(says(sim.drain()).join(' ')).toContain('The youngest puts her hands out to it');
    expect(one(sim, 'look at the big man')).not.toContain('not lit');
    const hp = sim.p.hp;
    expect(one(sim, 'sit by the fire')).toContain('You sit at their fire');
    for (let i = 0; i < 600; i++) sim.step();
    expect(sim.p.hp).toBeGreaterThanOrEqual(hp);
    expect(one(sim, 'sit down')).toContain('your place at the fire again');
    // They have seen for themselves what the fire means, and are not told it.
    expect(list(sim, 'tell eyvind the news').map((r) => r.label).join()).not.toContain('hearths');
    expect(one(sim, 'talk to them')).toContain('the big man');
  });

  it('is manners', () => {
    const sim = by(at('inn', MORNING), 'halla');
    sim.talked('halla');
    for (const line of ['say hello', 'say sorry', "i'm sorry", 'apologize to halla', 'say goodbye', 'nod', 'bow to halla'])
      expect(one(sim, line), line).not.toMatch(/does not know|nobody in particular|think better|^$/);
  });

  it('is a white hart, bowed to', () => {
    const sim = at(wildId(5, 5), GATE);
    sim.rs.actors = [];
    sim.spawn('whitehart', sim.p.x + 60, sim.p.y);
    for (const line of ['bow', 'bow to the hart', 'kneel', 'talk to the hart', 'follow the hart', 'touch the white hart'])
      expect(one(sim, line), line).not.toMatch(/think better|nobody in particular|Things rarely|whoever is listening|turn out to be yours|^$/);
  });

  it('is somebody dead, who can be buried once the ground will have them', () => {
    for (const thaw of [false, true]) {
      const sim = at(wildId(5, 5), thaw ? { ...GATE, 'winter.broken': true, 'winter.tick': -4 * DAY } : GATE);
      sim.rs.actors = [];
      sim.spawn('bandit', sim.p.x + 14, sim.p.y);
      Object.assign(sim.rs.actors[0], { act: 'dead', hp: 0 });
      expect(one(sim, 'pray')).toContain('the right words over the body');
      expect(one(sim, 'talk to the body')).toContain('said more for you');
      expect(one(sim, 'close his eyes')).toContain('eyes');
      expect(one(sim, 'bury the body')).toContain(thaw ? 'The ground gives' : 'as hard as iron');
      expect(sim.rs.actors.length).toBe(thaw ? 0 : 1);
    }
  });

  it('is what somebody has on them, which can be looked at and not taken', () => {
    const sim = by(at(wildId(0, -3), { ...GATE, 'brekka.met': true }), 'brekka');
    expect(one(sim, 'look at the collar')).toContain('collar');
    expect(one(sim, 'take the collar')).toContain('not yours');
  });
});

describe('a line met twice', () => {
  it('is not what is inside the next empty hut, nor what the next camp says to being paid to go', () => {
    const c = calls(9);
    expect(c.huts).toBeGreaterThan(10);
    expect(c.hut, c.twins.join('\n')).toBeLessThanOrEqual(TARGET.hut);
    expect(c.leave, c.twins.join('\n')).toBeLessThanOrEqual(TARGET.leave);
  });
  it("is not two people's", () => {
    const { lines, same } = sameLines();
    expect((100 * same.length) / lines, same.join('\n')).toBeLessThanOrEqual(TARGET.lines);
  });
});
