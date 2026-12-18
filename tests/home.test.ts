import { describe, expect, it } from 'vitest';
import { chart, roomOf, wildId } from '../src/engine/frontier';
import { homeId } from '../src/engine/home';
import { content } from '../src/game/content';
import { validate } from '../src/engine/validate';
import { game, offered, played, type } from './helpers';

// An empty steading out in the wild that the player can make their own: claimed, lived in,
// added to, and found again from anywhere.

/** An empty hut that nothing keeps, a few screens out. */
const AT: [number, number] = [-7, -6];
const WILD = wildId(...AT);
const HOME = homeId(...AT);

/** A new game standing in front of the hut, which is theirs. */
const claimed = () => {
  const sim = game(WILD, 160, 160);
  played(sim, 'claim the hut', () => sim.state.flags['home.at'] === WILD);
  return sim;
};

/** A new game inside the hut. */
const inside = () => {
  const sim = claimed();
  played(sim, 'go inside', () => sim.state.room === HOME);
  return sim;
};

describe('a home in the wild', () => {
  it('is offered at an empty hut and claimed with a tap, and goes on the map under its own name', () => {
    const sim = game(WILD, 160, 160);
    expect(offered(sim)).toContain('claim the hut');
    played(sim, 'claim the hut', () => sim.state.flags['home.at'] === WILD);
    expect(sim.state.flags['home.at']).toBe(WILD);
    expect(offered(sim)).toContain('go inside');
    expect(offered(sim)).not.toContain('claim the hut');
    const cell = chart(content, sim.state.flags, WILD).find((c) => c.x === AT[0] && c.y === AT[1]);
    expect(cell?.mark).toBe('home');
  });

  it('is one hut only: another cannot be claimed while the first is home', () => {
    const sim = claimed();
    const other = roomOf(content, wildId(-3, 7))!;
    expect(other.doors?.some((d) => d.to === homeId(-3, 7))).toBe(true);
    sim.enterRoom(other.id, 160, 160);
    type(sim, 'claim the hut');
    expect(sim.state.flags['home.at']).toBe(WILD);
  });

  it('cannot be claimed while something else keeps it', () => {
    const sim = game(wildId(1, 3), 160, 160);
    expect(type(sim, 'claim the hut').join(' ')).toMatch(/Not while/);
    expect(sim.state.flags['home.at']).toBeUndefined();
  });

  it('passes the same checks as any room, inside and out', () => {
    const sim = claimed();
    expect(validate(content, roomOf(content, WILD)!)).toEqual([]);
    expect(validate(content, roomOf(content, HOME)!)).toEqual([]);
    expect(sim.state.room).toBe(WILD);
  });

  it('keeps a fire: wood and a spark light it, it burns for days, and the smoke shows from outside', () => {
    const sim = inside();
    expect(type(sim, 'light the fire').join(' ')).toMatch(/wood/i);
    sim.give('firewood');
    sim.give('firewood');
    sim.give('flint');
    type(sim, 'light the fire');
    const burns = Number(sim.state.flags['home.burns']);
    expect(burns).toBeGreaterThan(sim.state.tick + 9600);
    type(sim, 'feed the fire');
    expect(Number(sim.state.flags['home.burns'])).toBeGreaterThan(burns);
    played(sim, 'go out', () => sim.state.room === WILD);
    expect(type(sim, 'look at hut').join(' ')).toMatch(/smoke/i);
  });

  it('keeps wood stacked by the hearth, and things in the chest', () => {
    const sim = inside();
    for (let i = 0; i < 3; i++) sim.give('firewood');
    type(sim, 'stack the wood');
    expect(sim.state.flags['home.wood']).toBe(3);
    expect(sim.p.inv.firewood ?? 0).toBe(0);
    type(sim, 'take wood from the woodpile');
    expect(sim.state.flags['home.wood']).toBe(2);
    expect(sim.p.inv.shield ?? 0).toBe(0);
    sim.give('shield');
    played(sim, 'put shield in chest', () => !sim.p.inv.shield);
    expect(sim.p.inv.shield ?? 0).toBe(0);
    expect(sim.rs.stored?.shield).toBe(1);
  });

  it('changes as it is added to: things hung up are drawn and told of, and can be taken down again', () => {
    const sim = inside();
    sim.give('shield');
    type(sim, 'hang the shield');
    expect(sim.state.flags['home.has.shield']).toBe(true);
    expect(sim.p.inv.shield ?? 0).toBe(0);
    expect(type(sim, 'look').join(' ')).toMatch(/shield/i);
    type(sim, 'take the shield');
    expect(sim.p.inv.shield).toBe(1);
    expect(sim.state.flags['home.has.shield']).toBe(false);
  });

  it('can be mended: the drift swept out, the stool fixed, the roof patched with wood', () => {
    const sim = inside();
    type(sim, 'sweep the snow out');
    expect(sim.state.flags['home.done.sweep']).toBe(true);
    type(sim, 'patch the roof');
    expect(sim.state.flags['home.done.roof']).toBeUndefined();
    sim.give('firewood');
    type(sim, 'patch the roof');
    expect(sim.state.flags['home.done.roof']).toBe(true);
    type(sim, 'fix the stool');
    expect(sim.state.flags['home.done.stool']).toBe(true);
  });

  it('is a bed for the night when the fire is lit, and too cold for one when it is not', () => {
    const sim = inside();
    const t0 = sim.state.tick;
    type(sim, 'sleep');
    expect(sim.state.tick).toBeLessThan(t0 + 10);
    sim.give('firewood');
    sim.give('flint');
    type(sim, 'light the fire');
    type(sim, 'sleep');
    expect(sim.state.tick).toBeGreaterThan(t0);
    expect(sim.p.hp).toBe(sim.p.maxHp);
  });

  it('takes a name, and is found again by it, or by "home", from anywhere', () => {
    const sim = inside();
    type(sim, 'call it Wolfhold');
    expect(sim.state.flags['home.name']).toBe('Wolfhold');
    const cell = chart(content, sim.state.flags, HOME).find((c) => c.x === AT[0] && c.y === AT[1]);
    expect(cell?.name).toBe('Wolfhold');
    sim.enterRoom('ford', 160, 160);
    expect(type(sim, 'where is home').join(' ')).toMatch(/Wolfhold|ridge|east|west|north|south/);
  });
});
