import { describe, expect, it } from 'vitest';
import { chart } from '../src/engine/atlas';
import { edgeOf, isPass, kindAt, parseWild, roomOf, sights, wildId } from '../src/engine/frontier';
import { drift } from '../src/engine/cold';
import { journeyBar, journeyTime } from '../src/engine/journey';
import { byRoad, chartRoads, lacking, lived, onRoads, places, roadParts, roadSides, settled, settleSleep, settling, windowNear } from '../src/engine/settle';
import type { Sim } from '../src/engine/sim';
import { validate } from '../src/engine/validate';
import { content } from '../src/game/content';
import { test as testOf } from '../src/engine/rules';
import { game, offered, played, says, type } from './helpers';

// The country coming back once the winter is over: empty places mended, stocked and lit, people who
// come to live in them, the roads they come by, and what each has that another is short of.

const DAY = 9600;
const CROFT = 'wild_1_3';
const DELL = 'wild_-1_4';
const TOLL = 'wild_3_6';

/** A game after the end of the second story, standing in a place with nothing hostile in it. */
function thawed(room = CROFT): Sim {
  const sim = game();
  for (const f of ['hearth.lit', 'winter.broken', 'thaw.home', 'home.cup']) sim.state.flags[f] = true;
  sim.state.flags['winter.tick'] = -2 * DAY;
  sim.state.flags.gentle = true;
  sim.p.inv.flint = 1;
  arrive(sim, room);
  return sim;
}

/** Go to a place, and deal with whatever keeps it. */
function arrive(sim: Sim, room: string): void {
  sim.enterRoom(room, 160, 150);
  for (const s of sim.room.spawns ?? []) {
    if (sim.content.enemies[s.kind].habit) continue;
    sim.rs.dead.push(s.id);
    (sim.rs.deadAt ??= {})[s.id] = sim.state.tick;
  }
  sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
  sim.drain();
}

/** Everything a place needs, done with what is in the pack. */
function bringBack(sim: Sim, room: string): void {
  arrive(sim, room);
  Object.assign(sim.p.inv, { firewood: 5, char: 1, nails: 1 });
  type(sim, sim.state.flags['home.at'] === room ? 'build a second hut' : 'mend the roof');
  type(sim, 'stack wood');
  type(sim, 'hang the char');
  type(sim, 'light the fire in the hut');
  expect(sim.state.flags[`back.${room}.lit`], room).toBeTruthy();
}

/** Let time go by somewhere, a piece at a time, as the game would. */
function pass(sim: Sim, ticks: number): void {
  for (let t = 0; t < ticks; t += 200) {
    sim.passTime(180);
    for (let i = 0; i < 20; i++) sim.step();
  }
}

const settle = (sim: Sim, ...rooms: string[]): void => {
  for (const r of rooms) bringBack(sim, r);
  sim.enterRoom('village', 160, 150);
  pass(sim, DAY);
  for (const r of rooms) expect(sim.state.flags[`back.${r}.come`], r).toBeTruthy();
  sim.drain();
};

/** A game after the first story, with the winter still on and the sky as it is said to be. */
function winter(sky = 'overcast', room = CROFT): Sim {
  const sim = game();
  sim.state.flags['hearth.lit'] = true;
  sim.state.flags['sky.is'] = sky;
  sim.p.inv.flint = 1;
  arrive(sim, room);
  return sim;
}
const WAITING = content.settle!.winter!.who;
/** Beside somebody who is here, with nobody nearer. */
function beside(sim: Sim, who: string): void {
  const a = sim.rs.actors.find((b) => b.ref === who)!;
  [sim.p.x, sim.p.y] = [a.x + 10, a.y + 2];
}

describe('houses in the long winter', () => {
  it('has a few people waiting at the inn, who say which house they want and what is in the way of it', () => {
    const sim = winter('overcast', 'village');
    sim.state.tick += DAY / 2; // By night, all three of them are in.
    while (!testOf(sim, { night: true })) sim.state.tick += 100;
    sim.enterRoom('inn', 160, 130);
    expect(says(sim.drain()).join()).toMatch(/three on my floor/);
    for (const who of WAITING) {
      expect(sim.rs.actors.some((a) => a.ref === who), who).toBe(true);
      const p = places(sim).find((q) => q.who === who)!;
      beside(sim, who);
      expect(offered(sim), who).not.toContain('buy cheese');
      const name = roomOf(content, p.id)!.name.replace(/^The /, '');
      const said = type(sim, `ask ${who} about the house`).join();
      expect(said, who).toContain(name);
      if (sim.kept(p.id)) expect(said, who).toMatch(/wol[fv]|bandit|reaver/i);
    }
    arrive(sim, CROFT);
    sim.enterRoom('inn', 160, 130);
    beside(sim, 'hild');
    expect(type(sim, 'ask hild about the house').join()).toMatch(/Lee Croft.*roof mended/);
  });

  it('lets one of them come to a house near in, before the winter is over', () => {
    const sim = winter();
    for (let i = 0; i < 40; i++) sim.step();
    expect(offered(sim)).toContain('what does this place need');
    expect(type(sim, 'what does this place need').join()).toMatch(/one armful of wood stacked/);
    Object.assign(sim.p.inv, { firewood: 2, char: 1 });
    for (const line of ['mend the roof', 'stack wood', 'hang food']) type(sim, line);
    expect(sim.p.inv.firewood ?? 0).toBe(0);
    expect(type(sim, 'light the fire in the hut').join()).toMatch(/Hild/);
    pass(sim, DAY);
    expect(lived(sim).map((p) => p.who)).toEqual(['hild']);
    expect(roadSides(sim.state.flags, CROFT).length).toBeGreaterThan(0);
    sim.enterRoom('inn', 160, 130);
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(false);
    expect(sim.rs.actors.some((a) => a.ref === 'dagny')).toBe(true);
    // Nobody else joins them until it is over.
    sim.state.flags[`back.${CROFT}.laid.wood`] = 3;
    pass(sim, 3 * DAY);
    expect(sim.state.flags[`back.${CROFT}.grown`]).toBeUndefined();
    sim.state.flags['thaw.home'] = sim.state.flags['winter.broken'] = true;
    pass(sim, 2 * DAY);
    expect(sim.state.flags[`back.${CROFT}.grown`]).toBeTruthy();
  });

  it('has whoever has set out off the floor at the inn at once, with the player there to see', () => {
    const sim = winter();
    bringBack(sim, CROFT);
    sim.enterRoom('inn', 160, 130);
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(true);
    pass(sim, DAY);
    expect(lived(sim).map((p) => p.who)).toEqual(['hild']);
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(false);
    expect(sim.rs.actors.some((a) => a.ref === 'dagny')).toBe(true);
  });

  it('has whoever wants the nearest of them come out into the square to say so, with something for it', () => {
    const sim = winter('overcast', 'inn');
    sim.enterRoom('village', 160, 150);
    const said = says(sim.drain()).join();
    expect(said).toMatch(/I'm Hild.*Lee Croft, south of here.*a wolf on the doorstep/);
    expect(sim.p.inv.smokedmeat).toBe(1);
    expect(sim.state.flags[`goal.${CROFT}`] ?? sim.state.flags[`told.${CROFT}`]).toBeTruthy();
    // Once is enough, and she is there to be asked again.
    sim.enterRoom('inn', 160, 130);
    sim.enterRoom('village', 160, 150);
    expect(says(sim.drain()).join()).not.toMatch(/I'm Hild/);
    beside(sim, 'hild');
    // And what she says is hers, whoever was spoken to last.
    sim.talking = 'dagny';
    type(sim, 'talk to hild');
    expect(sim.talking).toBe('hild');
  });

  it('can be done with nothing but what is offered, an armful at a time, and she is there the same hour', () => {
    const sim = winter();
    sim.p.inv.smokedmeat = 1;
    while (sim.daylight() < 1) sim.state.tick += 100;
    let lines = 0;
    while (testOf(sim, { settle: 'want' }) && lines++ < 20) {
      sim.p.inv.firewood = Math.max(1, sim.p.inv.firewood ?? 0);
      for (const line of ['mend the roof', 'stack wood', 'hang food', 'light the fire in the hut']) type(sim, line);
    }
    expect(sim.state.flags[`back.${CROFT}.lit`]).toBeTruthy();
    for (let i = 0; i < 700 && !lived(sim).length; i++) sim.step();
    expect(lived(sim).map((p) => p.who)).toEqual(['hild']);
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(true);
    // What she makes is on a stall in the village, and the next of them asks.
    sim.drain();
    sim.enterRoom('village', 160, 150);
    const said = says(sim.drain()).join();
    expect(said).toMatch(/stall by the forge/);
    expect(said).toMatch(/I'm next/);
  });

  it('counts the stack that was left at a house once, however often it is taken and put back', () => {
    const sim = winter();
    sim.p.inv.firewood = 1;
    type(sim, 'mend the roof');
    const put = (): number => Number(sim.state.flags[`back.${CROFT}.wood`] ?? 0) + (sim.p.inv.firewood ?? 0);
    for (let i = 0; i < 6; i++) type(sim, 'take the woodpile'), type(sim, 'stack wood');
    expect(put()).toBe(1);
    expect(type(sim, 'what does this place need').join()).toMatch(/one armful of wood stacked/);
    // What is stacked stays there; and more is to be had from under the trees, which takes time.
    expect(type(sim, 'take the woodpile').join()).toMatch(/for whoever lives here/);
    expect(offered(sim)).toContain('break a branch');
    const was = sim.state.tick;
    played(sim, 'break a branch', () => (sim.p.inv.firewood ?? 0) > 0);
    expect(sim.state.tick - was).toBeGreaterThanOrEqual(100);
    type(sim, 'stack wood');
    expect(put()).toBe(2);
    expect(type(sim, 'what does this place need').join()).not.toMatch(/wood stacked/);
  });

  it('has whoever wanted the house the player took come to live beside them, winter or no', () => {
    const sim = winter();
    type(sim, 'claim the hut');
    sim.enterRoom('village', 160, 150);
    expect(says(sim.drain()).join()).toMatch(/now I hear it's yours/);
    expect(sim.p.inv.nails).toBe(1);
    arrive(sim, CROFT);
    sim.p.inv.firewood = 6;
    for (const line of ['build a second hut', 'stack wood', 'hang food', 'light the fire in the second hut']) type(sim, line);
    expect(sim.state.flags[`back.${CROFT}.lit`]).toBeTruthy();
    pass(sim, DAY);
    expect(lived(sim).map((p) => p.who)).toEqual(['hild']);
    sim.enterRoom('village', 160, 150);
    expect(sim.things().some((t) => t.id === 'stall')).toBe(true);
  });

  it('is told apart, inside, as it was found, mended, and with a fire in it', () => {
    const sim = winter();
    Object.assign(sim.p.inv, { firewood: 5, char: 1 });
    expect(type(sim, 'light a fire in the hut').join()).toMatch(/hole in it/);
    expect(type(sim, 'light a fire in the house').join()).toMatch(/hole in it/);
    expect(type(sim, 'fix the hole in the roof').join()).toMatch(/across the hole/);
    type(sim, 'go inside');
    expect(sim.state.room).toBe(CROFT.replace('wild', 'home'));
    expect(type(sim, 'look').join()).toMatch(/hearth is cold.*new split wood|new split wood.*hearth is cold|hearth is cold/);
    for (const line of ['stack wood', 'hang food', 'light a fire inside']) type(sim, line);
    expect(sim.state.flags[`back.${CROFT}.lit`]).toBeTruthy();
    sim.p.warm = 20;
    expect(type(sim, 'look').join()).toMatch(/The fire is in/);
    expect(type(sim, 'sit by the fire').join()).toMatch(/sit by the fire/);
    expect(sim.p.warm).toBeGreaterThan(80);
  });

  it('sends nobody out in a storm, and says so', () => {
    const sim = winter('blizzard');
    sim.state.flags.gentle = true;
    Object.assign(sim.state.flags, { [`back.${CROFT}.roof`]: 1, [`back.${CROFT}.wood`]: 3, [`back.${CROFT}.food`]: 1, [`back.${CROFT}.lit`]: 1 });
    expect(type(sim, 'what does this place need').join()).toMatch(/Nobody will set out in this weather/);
    pass(sim, DAY);
    expect(lived(sim)).toEqual([]);
    sim.state.flags['sky.is'] = 'clear';
    pass(sim, DAY);
    expect(lived(sim).map((p) => p.who)).toEqual(['hild']);
  });

  it('offers nothing further out, or beside the player\'s own hut, and says why', () => {
    const sim = winter('overcast', DELL);
    expect(offered(sim)).not.toContain('what does this place need');
    sim.p.inv.firewood = 5;
    expect(type(sim, 'what does this place need').join()).toMatch(/not before the winter is over.*inn/);
    type(sim, 'build a hut');
    expect(sim.p.inv.firewood).toBe(5);
    const far = Object.keys(content.settle!.sites).find((k) => {
      const room = wildId(...(k.split(',').map(Number) as [number, number]));
      return !WAITING.includes(content.settle!.sites[k].who) && kindAt(content, ...(k.split(',').map(Number) as [number, number])) === 'steading';
    })!;
    arrive(sim, wildId(...(far.split(',').map(Number) as [number, number])));
    type(sim, 'claim the hut');
    expect(sim.state.flags['home.at']).toBe(sim.state.room);
    expect(type(sim, 'build a second hut').join()).toMatch(/until the winter is over/);
    expect(sim.p.inv.firewood).toBe(5);
  });

  it('keeps the cold off, where somebody lives', () => {
    const sim = winter();
    sim.state.flags['warm'] = 40;
    const out = drift(sim);
    Object.assign(sim.state.flags, { [`back.${CROFT}.roof`]: 1, [`back.${CROFT}.lit`]: 1, [`back.${CROFT}.come`]: 1 });
    expect(out).toBeLessThan(0);
    expect(drift(sim)).toBeGreaterThan(0);
  });

  it('mends the player\'s own roof, and nobody else\'s, when that is where they are', () => {
    const sim = winter();
    type(sim, 'claim the hut');
    type(sim, 'go in');
    sim.p.inv.firewood = 2;
    const hp = (sim.p.hp = 10);
    sim.p.spells.push('mend');
    type(sim, 'mend roof');
    expect(sim.state.flags['home.done.roof']).toBe(true);
    expect(sim.p.hp).toBeLessThan(hp + 5);
  });
});

describe('what the people out there say', () => {
  it('is so: what they are short of, what was brought, who lives near, and what keeps the ground', () => {
    const sim = thawed();
    settle(sim, CROFT);
    sim.enterRoom(CROFT, 160, 150);
    beside(sim, 'hild');
    expect(type(sim, 'ask hild about wood').join()).toMatch(/short/);
    expect(type(sim, 'ask hild about her neighbours').join()).toMatch(/nobody yet/i);
    sim.p.inv.firewood = 3;
    type(sim, 'give wood');
    expect(type(sim, 'ask hild about wood').join()).toMatch(/you that brought it/);
    settle(sim, DELL);
    sim.enterRoom(CROFT, 160, 150);
    beside(sim, 'hild');
    expect(type(sim, 'ask hild about bersi').join()).toMatch(/Ash Dell/);
    sim.state.flags['sky.is'] = 'rain';
    expect(type(sim, 'ask hild about the weather').join()).toMatch(/It's wet/);
  });

  it('is not the same thing over and over, only talked to', () => {
    const sim = thawed();
    settle(sim, CROFT);
    sim.enterRoom(CROFT, 160, 150);
    beside(sim, 'hild');
    const heard = Array.from({ length: 6 }, () => (beside(sim, 'hild'), type(sim, 'talk to hild').join()));
    expect(heard[0]).toMatch(/mended this roof/);
    expect(new Set(heard).size).toBeGreaterThanOrEqual(5);
  });

  it('has every way of talking say everything there is to say', () => {
    const { says: plain, manner } = content.settle!.talk;
    const keys = Object.keys(plain.warm).sort();
    for (const [id, way] of Object.entries(plain)) expect(Object.keys(way).sort(), id).toEqual(keys);
    // And what is theirs alone to say, each of them says in a way of their own.
    const people = [...Object.values(content.settle!.sites), content.settle!.home].flatMap((p) => [p.who, p.kin]).filter((id): id is string => !!id);
    const own = Object.keys(content.voices!.settlerlad.says).filter((k) => !/^(?:wait|in)\./.test(k));
    expect(own.length).toBeGreaterThan(30);
    for (const who of people) {
      expect(plain[manner[who]], who).toBeTruthy();
      for (const k of own) expect(content.voices![who].says[k]?.length, `${who} ${k}`).toBeGreaterThan(0);
    }
    for (const who of WAITING) for (const k of ['wait.hello', 'wait.house', 'wait.silver']) expect(content.voices![who].says[k]?.length, `${who} ${k}`).toBeGreaterThan(0);
  });
});

describe('the country coming back', () => {
  it('begins once the first story is done, and offers nothing before that', () => {
    const sim = game();
    sim.p.inv.firewood = 5;
    arrive(sim, CROFT);
    expect(settling(sim)).toBe(false);
    expect(offered(sim)).not.toContain('mend the roof');
    expect(says(sim.drain())).toEqual([]);
    type(sim, 'mend the roof');
    expect(sim.state.flags[`back.${CROFT}.roof`]).toBeUndefined();
    sim.enterRoom('inn', 160, 130);
    expect(sim.rs.actors.some((a) => WAITING.includes(a.ref))).toBe(false);
  });

  it('brings an empty hut back with nothing but the buttons', () => {
    const sim = thawed();
    expect(offered(sim)).toContain('what does this place need');
    expect(type(sim, 'what does this place need').join()).toMatch(/roof mended.*wood stacked.*eaves.*fire/);
    // One for the roof, and one to go with the stack that somebody left.
    Object.assign(sim.p.inv, { firewood: 2, hare: 1 });
    for (const line of ['mend the roof', 'stack wood', 'hang food', 'light the fire in the hut']) {
      expect(offered(sim), line).toContain(line);
      played(sim, line, () => !offered(sim).includes(line));
      expect(offered(sim), line).not.toContain(line);
    }
    expect(sim.p.inv.firewood ?? 0).toBe(0);
    expect(sim.p.inv.hare ?? 0).toBe(0);
    pass(sim, DAY);
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(true);
    // (They were in there by the fire when she came: she lives there now, and it looks like it.)
    expect(type(sim, 'look').join()).toMatch(/Hild the herder lives here/);
    type(sim, 'go out');
    expect(type(sim, 'look').join()).toMatch(/Hild the herder.*trodden road goes north to Hollowmere/);
    expect(chart(content, sim.state.flags, CROFT).find((c) => c.here)).toMatchObject({ mark: 'lived', named: true, folk: 'Hild the herder' });
  });

  it('builds a hut where the reavers had their tents, and roofs the toll-house', () => {
    const sim = thawed(DELL);
    const drawn = (t: string): boolean => (sim.room.scene.when ?? []).some((w) => w.props?.some((p) => p.t === t) && sim.sceneKey().includes('#') && w.if.every((c) => testOf(sim, c)));
    expect(drawn('tent')).toBe(true);
    sim.p.inv.firewood = 2;
    expect(type(sim, 'build a hut').join()).toMatch(/three armfuls.*You have two/);
    sim.p.inv.firewood = 3;
    // Whatever is built wants nailing: Odd makes nails.
    expect(type(sim, 'build a hut').join()).toMatch(/a bag of nails.*Odd makes nails/);
    sim.p.inv.nails = 2;
    type(sim, 'build a hut');
    expect(drawn('tent')).toBe(false);
    expect(drawn('hall')).toBe(true);
    expect(type(sim, 'look at the hut').join()).toMatch(/Nobody lives there yet/);
    arrive(sim, TOLL);
    sim.state.flags[`pass.${TOLL}`] = true;
    sim.p.inv.firewood = 3;
    expect(offered(sim)).toContain('put a roof on');
    type(sim, 'put a roof on');
    expect(sim.state.flags[`back.${TOLL}.roof`]).toBeTruthy();
    expect(type(sim, 'look').join()).toMatch(/new roof/);
  });

  it('sends nobody through a wall with no way open in it, says so, and sends them once there is one', () => {
    const far = 'wild_-7_-6';
    const sim = thawed(far);
    type(sim, 'claim the hut');
    bringBack(sim, far);
    expect(type(sim, 'what does this place need').join()).toMatch(/no way open/);
    pass(sim, DAY);
    expect(lived(sim)).toEqual([]);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (Math.max(Math.abs(x), Math.abs(y)) === 6 && isPass(content, x, y)) sim.state.flags[`pass.${wildId(x, y)}`] = true;
    pass(sim, DAY);
    expect(lived(sim).map((p) => p.id)).toEqual([far]);
  });

  it('treads a road that nothing hostile keeps, that joins up all the way, and that is quicker to walk', () => {
    const sim = thawed();
    const before = journeyTime(sim, 'village');
    settle(sim, CROFT, DELL);
    const f = sim.state.flags;
    const roads = Object.keys(f).filter((k) => k.startsWith('road.wild_')).map((k) => k.slice(5));
    expect(roads.length).toBeGreaterThan(2);
    for (const id of roads) {
      const [x, y] = parseWild(id)!;
      expect(sim.kept(id)).toBe(false);
      for (const s of roadSides(f, id)) {
        const [nx, ny] = { n: [x, y - 1], s: [x, y + 1], e: [x + 1, y], w: [x - 1, y] }[s];
        const back = { n: 's', s: 'n', e: 'w', w: 'e' }[s];
        expect(roadSides(f, wildId(nx, ny)), `${id} ${s}`).toContain(back);
        expect(edgeOf(content, x, y, s)).not.toBe('wall');
      }
      sim.enterRoom(id, 160, 150);
      expect(sim.rs.actors.filter((a) => a.kind === 'enemy' && !content.enemies[a.ref].habit)).toEqual([]);
    }
    // On the map it goes all the way in to the village.
    expect(chartRoads(content, f).some((r) => r.x === 0 && r.y === 0)).toBe(true);
    for (const p of lived(sim)) {
      expect(onRoads(sim, p.id)).toBe(true);
      expect(byRoad(sim, [p.x, p.y], [0, 0])).toBeGreaterThan(0);
    }
    sim.enterRoom(CROFT, 160, 150);
    expect(before).toBe('two hours');
    expect(journeyTime(sim, 'village')).toBe('an hour');
  });

  it('sends what one place has to another that is short of it, and the player can see to the rest by hand', () => {
    const sim = thawed();
    settle(sim, CROFT);
    expect(lacking(sim, CROFT)).toEqual(['wood']);
    settle(sim, DELL);
    // The herder's cheese goes to the woodcutter, and the woodcutter's wood to the herder.
    expect(lacking(sim, CROFT)).toEqual([]);
    expect(lacking(sim, DELL)).toEqual([]);
    settle(sim, 'wild_4_1');
    pass(sim, 2 * DAY);
    for (const p of lived(sim)) expect(sim.state.flags[`back.${p.id}.grown`], p.id).toBeTruthy();
    const alone = thawed();
    settle(alone, CROFT);
    alone.enterRoom(CROFT, 200, 140);
    const hild = alone.rs.actors.find((a) => a.ref === 'hild')!;
    [alone.p.x, alone.p.y] = [hild.x - 12, hild.y];
    alone.p.inv.firewood = 3;
    expect(type(alone, 'ask hild about the empty houses').join()).toMatch(/wood/);
    type(alone, 'give wood');
    expect(alone.p.inv.firewood ?? 0).toBe(0);
    expect(lacking(alone, CROFT)).toEqual([]);
  });

  it('never takes anything back, however long it is left', () => {
    const sim = thawed();
    settle(sim, CROFT);
    const was = lived(sim).length;
    pass(sim, 20 * DAY);
    expect(lived(sim).length).toBe(was);
    expect(sim.state.flags[`back.${CROFT}.grown`]).toBeUndefined();
    expect(sim.kept(CROFT)).toBe(false);
  });

  it('puts what is made out there on a stall in the village, and into the smith\'s prices', () => {
    const sim = thawed();
    sim.enterRoom('village', 90, 160);
    expect(sim.things().some((t) => t.id === 'stall')).toBe(false);
    settle(sim, 'wild_-3_5');
    sim.enterRoom('village', 96, 160);
    expect(type(sim, 'look at the stall').join()).toMatch(/charcoal/);
    const liv = sim.rs.actors.find((a) => a.ref === 'liv')!;
    [sim.p.x, sim.p.y] = [liv.x + 14, liv.y];
    sim.p.gold = 5;
    type(sim, 'buy torch');
    expect(sim.p.inv.torch).toBe(1);
    expect(sim.p.gold).toBe(3);
    expect(sim.state.flags['temper.weaponCost']).toBe(30);
  });

  it('puts up a second hut beside the player\'s own, and whoever comes keeps the fire in', () => {
    const sim = thawed();
    type(sim, 'claim the hut');
    expect(sim.state.flags['home.at']).toBe(CROFT);
    bringBack(sim, CROFT);
    pass(sim, DAY);
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(true);
    pass(sim, 5 * DAY);
    expect(Number(sim.state.flags['home.burns'])).toBeGreaterThan(sim.state.tick);
    expect(Number(sim.state.flags['home.wood'])).toBeGreaterThan(3);
    expect(chart(content, sim.state.flags, CROFT).find((c) => c.here)?.mark).toBe('home');
  });

  it('lets the player keep a hut they had begun on, with what they put into it', () => {
    const sim = thawed();
    sim.p.inv.firewood = 3;
    type(sim, 'mend the roof');
    type(sim, 'stack wood');
    type(sim, 'claim the hut');
    expect(sim.state.flags['home.at']).toBe(CROFT);
    expect(sim.state.flags['home.done.roof']).toBe(true);
    expect(sim.state.flags['home.wood']).toBe(2);
    expect(sim.state.flags[`back.${CROFT}.roof`]).toBeUndefined();
  });

  it('has somebody with a name and a trade for every place, and each place is what it is said to be', () => {
    const sim = thawed();
    const all = places(sim);
    expect(new Set(all.map((p) => p.who)).size).toBe(all.length);
    for (const p of all) {
      expect(content.chars[p.who], p.who).toBeTruthy();
      expect(content.settle!.trades[p.trade]).toBeTruthy();
      expect(sights(content).has(p.id), p.id).toBe(false);
      expect(['steading', 'camp'].includes(kindAt(content, p.x, p.y)!) || isPass(content, p.x, p.y), p.id).toBe(true);
      const room = roomOf(content, p.id)!;
      expect(room.npcs!.some((n) => n.char === p.who)).toBe(true);
      expect(validate(content, room)).toEqual([]);
    }
    // Between them, everybody can be kept in wood and food.
    for (const what of ['wood', 'food'] as const) {
      const trades = all.map((p) => content.settle!.trades[p.trade]);
      expect(trades.filter((t) => t.gives === what).length * content.settle!.loads).toBeGreaterThanOrEqual(trades.filter((t) => t.lacks.includes(what)).length);
    }
  });

  it('says nothing of living in a camp somebody hostile still holds', () => {
    const sim = thawed();
    sim.enterRoom('wild_4_1', 160, 150);
    expect(sim.rs.actors.some((a) => a.kind === 'enemy')).toBe(true);
    for (let i = 0; i < 40; i++) sim.step();
    expect(sim.state.flags['told.wild_4_1']).toBeUndefined();
    expect(offered(sim)).not.toContain('what does this place need');
    expect(type(sim, 'what does this place need').join(' ')).toContain('It is not empty');
  });

  it('lets the player walk straight back to a place they are mending, and sleep by the fire they lit there', () => {
    const sim = thawed();
    for (let i = 0; i < 40; i++) sim.step();
    expect(sim.state.flags[`told.${CROFT}`]).toBe(true);
    sim.enterRoom('village', 160, 160);
    sim.drain();
    expect(journeyBar(sim, CROFT)).toBeNull();
    bringBack(sim, CROFT);
    const day = Math.floor(sim.state.tick / DAY);
    expect(type(sim, 'sleep').join(' ')).toContain('by the fire you lit');
    // Above the snow line it is still cold out, and a night by a fire sees to that.
    Object.assign(sim.state.flags, { gentle: false, 'winter.broken': false });
    sim.p.warm = 20;
    settleSleep(sim);
    expect(sim.p.warm).toBe(100);
    expect(sim.daylight()).toBe(1);
    expect(sim.state.tick).toBeGreaterThan(day * DAY);
  });

  it("tells and draws the new road where it leaves the valley's own paths, and puts it on the map only where there is a path", () => {
    const sim = thawed();
    settle(sim, CROFT);
    arrive(sim, 'wild_1_2');
    expect(type(sim, 'look').join(' ')).toContain('A trodden road goes south to the Lee Croft');
    expect(type(sim, 'follow the road').join(' ')).toMatch(/west to the ford.*south to the Lee Croft/);
    expect(roadParts(sim, 'wild_1_2')[0].layers?.length).toBe(1);
    const at = chartRoads(content, sim.state.flags).find((r) => r.x === 1 && r.y === 2)!;
    expect([...at.sides].sort()).toEqual(['s', 'w']);
  });

  it('understands wood and food put by in whatever words, and takes the pile left there for theirs once there is', () => {
    for (const line of ['put the wood by the wall', 'leave the wood here for whoever comes', 'stack some wood under the eaves']) {
      const sim = thawed();
      Object.assign(sim.p.inv, { firewood: 5, char: 1 });
      type(sim, 'thatch the roof');
      type(sim, line);
      expect(sim.state.flags[`back.${CROFT}.wood`], line).toBe(2);
      expect(offered(sim), line).not.toContain('take wood');
      type(sim, 'put the char under the eaves');
      expect(sim.state.flags[`back.${CROFT}.food`], line).toBe(1);
    }
  });

  it('has what a settler is short of paid for, and a window set that is seen from the next ground in any weather', () => {
    const sim = winter('overcast', CROFT);
    bringBack(sim, CROFT);
    settle(sim, CROFT);
    arrive(sim, CROFT);
    expect(settled(sim, CROFT)).toBe(true);
    sim.p.gold = 20;
    beside(sim, 'hild');
    const said = type(sim, 'pay hild for what they need').join(' ');
    expect(said).toMatch(/You count out eight silver, and a load of \w+ is to be sent up from the village/);
    expect(said).not.toMatch(/%/);
    expect(sim.p.gold).toBe(12);
    // A window, and a light behind it.
    type(sim, 'set the glass in the wall');
    expect(windowNear(sim)).toBeNull();
    sim.p.inv.pane = 1;
    type(sim, 'set the glass in the wall');
    expect(sim.p.inv.pane ?? 0).toBe(0);
    expect(windowNear(sim)).toBe('here');
    sim.enterRoom(wildId(1, 4), 160, 150);
    expect(windowNear(sim)).toBe('north');
    sim.enterRoom(wildId(1, 5), 160, 150);
    expect(windowNear(sim)).toBeNull();
  });

  it('answers for every row of every menu of the people who come', () => {
    const sim = thawed();
    settle(sim, CROFT, DELL, 'wild_-2_4');
    for (const p of lived(sim)) {
      sim.enterRoom(p.id, 160, 150);
      const a = sim.rs.actors.find((b) => b.ref === p.who)!;
      for (const row of content.chars[p.who].menu ?? []) {
        [sim.p.x, sim.p.y] = [a.x + 12, a.y];
        sim.p.gold = 50;
        if (row.say === 'sleep') continue;
        // (What there is to tell somebody is a list to pick from, and tests/tidings.test.ts goes down it.)
        if (/ the news$/.test(row.say)) continue;
        expect(type(sim, row.say).join(), `${p.who}: ${row.say}`).toMatch(/.{12}/);
      }
    }
    expect(type(sim, 'how is the country doing')).toEqual([]);
  });
});
