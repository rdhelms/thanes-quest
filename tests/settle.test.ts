import { describe, expect, it } from 'vitest';
import { chart, edgeOf, isPass, kindAt, parseWild, roomOf, sights, wildId } from '../src/engine/frontier';
import { journeyBar, journeyTime } from '../src/engine/journey';
import { byRoad, chartRoads, lacking, lived, onRoads, places, roadParts, roadSides, settling } from '../src/engine/settle';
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
  Object.assign(sim.p.inv, { firewood: 5, char: 1 });
  type(sim, 'mend the roof');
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

describe('the country coming back', () => {
  it('begins only once the winter is over and the hero is home, and offers nothing before that', () => {
    const sim = game();
    sim.p.inv.firewood = 5;
    arrive(sim, CROFT);
    expect(settling(sim)).toBe(false);
    expect(offered(sim)).not.toContain('mend the roof');
    expect(says(sim.drain())).toEqual([]);
    type(sim, 'mend the roof');
    expect(sim.state.flags[`back.${CROFT}.roof`]).toBeUndefined();
  });

  it('brings an empty hut back with nothing but the buttons', () => {
    const sim = thawed();
    expect(offered(sim)).toContain('what does this place need');
    expect(type(sim, 'what does this place need').join()).toMatch(/roof mended.*wood stacked.*eaves.*fire/);
    Object.assign(sim.p.inv, { firewood: 3, hare: 1 });
    for (const line of ['mend the roof', 'stack wood', 'hang food', 'light the fire in the hut']) {
      expect(offered(sim), line).toContain(line);
      played(sim, line, () => !offered(sim).includes(line));
      expect(offered(sim), line).not.toContain(line);
    }
    expect(sim.p.inv.firewood ?? 0).toBe(0);
    expect(sim.p.inv.hare ?? 0).toBe(0);
    pass(sim, DAY);
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(true);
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
    expect(sim.rs.actors.some((a) => a.ref === 'una')).toBe(true);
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
        expect(type(sim, row.say).join(), `${p.who}: ${row.say}`).toMatch(/.{12}/);
      }
    }
    expect(type(sim, 'how is the country doing')).toEqual([]);
  });
});
