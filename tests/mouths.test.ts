import { describe, expect, it } from 'vitest';
import { countryAt, cryptId, kindAt, roomOf, wildId } from '../src/engine/frontier';
import { buildGround } from '../src/engine/build';
import { Sim } from '../src/engine/sim';
import { validate } from '../src/engine/validate';
import { towerPlan, vaultRoomId } from '../src/engine/vaults';
import { canReach, reachable } from '../src/engine/walk';
import { content } from '../src/game/content';
import { mouths } from '../src/game/data/mouths';
import { game, offered, thought, type } from './helpers';

// The ways down past the first wall: each country has its own, with one of two first rooms to it, and
// something in each that can be had without a fight by somebody who has looked about.

/** One of each: the nearest. */
const AT: Record<string, [number, number]> = {};
const NAMES = Object.values(mouths).flatMap((m) => m.rooms.map((r) => r.name));
for (let r = 7; r < 26 && Object.keys(AT).length < NAMES.length; r++)
  for (let x = -r; x <= r; x++)
    for (let y = -r; y <= r; y++) {
      if (Math.max(Math.abs(x), Math.abs(y)) !== r || kindAt(content, x, y) !== 'ruin' || !countryAt(content, x, y)) continue;
      const room = roomOf(content, wildId(x, y))?.doors?.some((d) => d.to === cryptId(x, y)) ? roomOf(content, cryptId(x, y)) : undefined;
      if (room && NAMES.includes(room.name)) AT[room.name] ??= [x, y];
    }
const inside = (name: string, x = 160, y = 150): Sim => {
  const sim = game(cryptId(...AT[name]), x, y);
  sim.state.flags.light = 1e9;
  sim.p.hp = sim.p.maxHp = 300;
  return sim;
};
const say = (sim: Sim, line: string): string => type(sim, line).join(' ');
const awake = (sim: Sim): number => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && !(a.ai.post > 0)).length;
const had = (sim: Sim): boolean => !!sim.state.flags[`loot.${sim.state.room}`];

describe('the ways down in the far countries', () => {
  it('are a different thing in each, over eight different rooms, all of them whole', () => {
    expect(Object.keys(AT).sort()).toEqual([...NAMES].sort());
    for (const [name, [x, y]] of Object.entries(AT)) {
      const room = roomOf(content, cryptId(x, y))!;
      expect(room.name).toBe(name);
      expect(validate(content, room), name).toEqual([]);
      expect(JSON.stringify(room), name).not.toMatch(/\{\w+\}/);
      const land = countryAt(content, x, y)!.look!;
      const outside = roomOf(content, wildId(x, y))!;
      expect(validate(content, outside), name).toEqual([]);
      expect(outside.scene.props.some((p) => p.t === mouths[land].prop)).toBe(true);
      expect(outside.scene.props.some((p) => p.t === 'tower')).toBe(false);
      expect(JSON.stringify([outside.look, outside.rules, outside.things])).not.toMatch(/tower/i);
      // Everything in it can be walked to, from either way in.
      const sc = buildGround(room.scene);
      for (const d of room.doors!) {
        const seen = reachable(sc, Math.round((d.x0 + d.x1) / 2), 116);
        for (const e of room.doors!) expect(canReach(seen, (e.x0 + e.x1) / 2, e.y1, 4), `${name}: ${e.to}`).toBe(true);
        for (const t of room.things!) expect(canReach(seen, t.x, t.y, Math.min(44, t.reach ?? 30)), `${name}: ${t.id}`).toBe(true);
      }
    }
    // Nearer home there are towers still, with a vault under them.
    expect(roomOf(content, cryptId(-6, -7))!.scene.props.some((p) => p.t === 'sarcophagus')).toBe(true);
  });

  it('can be gone into, on down from, and out of', () => {
    for (const [x, y] of Object.values(AT)) {
      const sim = game(wildId(x, y), 160, 140);
      sim.rs.actors = [];
      sim.state.flags.light = 1e9;
      sim.p.hp = sim.p.maxHp = 300;
      const door = sim.room.doors!.find((d) => d.to === cryptId(x, y))!;
      [sim.p.x, sim.p.y] = [(door.x0 + door.x1) / 2, door.y1 + 6];
      say(sim, 'enter');
      for (let n = 0; n < 60 && sim.state.room === wildId(x, y); n++) sim.step([{ t: 'move', dx: 0, dy: -1 }]);
      expect(sim.state.room).toBe(cryptId(x, y));
      sim.rs.actors = [];
      expect(offered(sim)).toContain('go deeper');
      const down = sim.room.doors!.find((d) => d.to === vaultRoomId(x, y, 0))!;
      [sim.p.x, sim.p.y] = [(down.x0 + down.x1) / 2, 116];
      for (let n = 0; n < 60 && sim.state.room === cryptId(x, y); n++) sim.step([{ t: 'move', dx: 0, dy: -1 }]);
      expect(sim.state.room).toBe(vaultRoomId(x, y, 0));
    }
  });

  it('has a bear in one, that wakes when its pack goes, and not before', () => {
    const sim = inside('The Root-Hole', 214, 158);
    expect(sim.rs.actors.find((a) => a.ref === 'bear')!.act).toBe('sit');
    expect(awake(sim)).toBe(0);
    expect(offered(sim)).toContain('take the pack');
    say(sim, 'take the pack');
    expect(had(sim)).toBe(true);
    expect(sim.p.gold).toBeGreaterThan(24);
    expect(sim.p.gold).toBeLessThan(400);
    expect(awake(sim)).toBe(1);
  });

  it('has a boat in another, to be let down on whoever is under it', () => {
    const sim = inside('The Drowned Loft', 100, 118);
    expect(say(sim, 'go through the boat')).toContain('out of your reach');
    expect(say(sim, 'cut the rope')).toContain('edge');
    sim.give('sword');
    sim.p.weapon = 'sword';
    const was = sim.rs.actors.filter((a) => a.kind === 'enemy').reduce((n, a) => n + a.hp, 0);
    say(sim, 'cut the rope');
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy').reduce((n, a) => n + a.hp, 0)).toBeLessThan(was * 0.7);
    sim.rs.actors = [];
    [sim.p.x, sim.p.y] = [176, 152];
    say(sim, 'go through the boat');
    expect(had(sim)).toBe(true);
  });

  it('has a chest under ice, that is loud to chop out and quiet to melt', () => {
    for (const [line, stirs] of [['chop the ice', true], ['sol', false]] as const) {
      const sim = inside('The Net Loft', 180, 152);
      sim.give('hatchet');
      sim.teach('word:sol');
      expect(awake(sim)).toBe(0);
      say(sim, line);
      expect(awake(sim) > 0, line).toBe(stirs);
      if (stirs) sim.rs.actors = [];
      say(sim, 'open the chest');
      expect(had(sim), line).toBe(true);
    }
  });

  it('has a rope with somebody on the other end of it, that wants cutting before it is climbed', () => {
    for (const cut of [true, false]) {
      const sim = inside('The Split Hill', 140, 120);
      sim.give('sword');
      sim.p.weapon = 'sword';
      expect(offered(sim)).not.toContain('cut the rope');
      expect(say(sim, 'look at the rope')).toContain('not let go');
      expect(thought(sim)).toEqual(expect.arrayContaining(['climb the rope', 'cut the rope']));
      if (cut) say(sim, 'cut the rope');
      say(sim, 'climb the rope');
      expect(had(sim)).toBe(true);
      expect(awake(sim) > 0, String(cut)).toBe(!cut);
    }
  });

  it('has a fire to be fed, that the dead care more for than for anybody behind them', () => {
    const sim = inside('The Stokehole', 226, 128);
    expect(offered(sim)).toContain('feed the fire');
    say(sim, 'feed the fire');
    [sim.p.x, sim.p.y] = [112, 152];
    for (let n = 0; n < 30; n++) sim.step([]);
    expect(awake(sim)).toBe(0);
    say(sim, 'rake through the ash');
    expect(had(sim)).toBe(true);
    expect(awake(sim)).toBe(0);
  });

  it('has a bellows with something stuck in it, that will come out for a pull or a word', () => {
    for (const [line, comes] of [['pull the rope', true], ['veth', false]] as const) {
      const sim = inside('The Bellows Room', 232, 146);
      sim.teach('word:veth');
      say(sim, line);
      expect(awake(sim) > 0, line).toBe(comes);
      sim.rs.actors = [];
      [sim.p.x, sim.p.y] = [104, 158];
      expect(offered(sim)).toContain('take the bag');
      say(sim, 'take the bag');
      expect(had(sim)).toBe(true);
    }
  });

  it('has wolves that would rather have supper', () => {
    const sim = inside('The Deer Fall', 252, 126);
    sim.give('venison', 1);
    say(sim, 'throw the venison to the wolves');
    for (const a of sim.rs.actors) if (a.kind === 'enemy') expect(a.ai.post).toBeLessThan(20);
    expect(sim.p.inv.venison ?? 0).toBe(0);
  });

  it('are there to be found by somebody who had been down the old vaults that were there', () => {
    const [x, y] = AT['The Root-Hole'];
    const id = cryptId(x, y);
    const old = game(id, 256, 150);
    Object.assign(old.state.flags, { [`loot.${id}`]: true, [`lid.${id}`]: true, [`seen.${id}`]: true, [`loot.${cryptId(-6, -7)}`]: true });
    old.rs.dead = [`${id}:0`];
    old.rs.ground = [{ item: 'potion', n: 1, x: 200, y: 140 }];
    delete old.state.flags.mouth;
    const saved = structuredClone(old.state);
    const sim = new Sim(content);
    sim.adopt(saved);
    expect(sim.state.flags[`loot.${id}`]).toBeUndefined();
    expect(sim.state.flags[`loot.${cryptId(-6, -7)}`]).toBe(true);
    expect(sim.rs.actors.some((a) => a.ref === 'bear')).toBe(true);
    expect(sim.rs.ground?.[0].item).toBe('potion');
    expect(towerPlan(content, x, y)!.def.id).toBe('rootway');
  });
});
