import { describe, expect, it } from 'vitest';
import { chart } from '../src/engine/atlas';
import { roomOf, wildId } from '../src/engine/frontier';
import { homeId, houses, indoorsOf } from '../src/engine/home';
import { all } from '../src/engine/rules';
import type { Sim } from '../src/engine/sim';
import type { PropDef } from '../src/engine/types';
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

/** What is in the picture of where the player is. */
const drawn = (sim: Sim): PropDef[] => {
  const { scene } = roomOf(content, sim.state.room)!;
  return [...(scene.props ?? []), ...(scene.when ?? []).filter((w) => all(sim, w.if)).flatMap((w) => w.props ?? []), ...indoorsOf(content)!.parts(sim, sim.state.room).flatMap((p) => p.props ?? [])];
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

  it('is not one hut only: each keeps its own fire, its own things and its own name, and the first is still home', () => {
    const sim = claimed();
    const [other, within] = [wildId(-3, 7), homeId(-3, 7)];
    sim.state.flags['home.burns'] = sim.state.tick + 9600;
    sim.enterRoom(other, 160, 160);
    // What is done to one before it is anybody's is still done when it is.
    type(sim, 'go inside');
    type(sim, 'sweep the snow out');
    type(sim, 'claim the house');
    expect(houses(sim.state.flags)).toEqual([WILD, other]);
    expect(sim.state.flags['home.at']).toBe(WILD);
    expect(type(sim, 'look').join()).toMatch(/hearth is cold.*floor is swept/);
    sim.give('shield');
    type(sim, 'hang the shield');
    type(sim, 'call it Farhold');
    expect(sim.state.flags['home.has.shield']).toBeUndefined();
    expect(chart(content, sim.state.flags, within).filter((c) => c.mark === 'home')).toHaveLength(2);
    sim.enterRoom('ford', 160, 160);
    expect(type(sim, 'where is Farhold').join()).toMatch(/Farhold/);
  });

  it('leaves the few houses near enough in for the people at the inn to them, once there is one', () => {
    const sim = claimed();
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom(wildId(1, 3), 160, 160);
    for (const a of sim.rs.actors) a.hp = 0, sim.rs.dead.push(a.id);
    sim.rs.actors = [];
    expect(type(sim, 'claim the hut').join()).toMatch(/floor of the inn/);
    expect(houses(sim.state.flags)).toEqual([WILD]);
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

  /** Inside one with a fire in, and the pockets full. */
  const stocked = () => {
    const sim = inside();
    Object.assign(sim.p.inv, { firewood: 30, nails: 4, cloth: 8, pane: 1, shield: 1, pelt: 1, potion: 1, flint: 1 });
    type(sim, 'light the fire');
    return sim;
  };

  it('is done up with what was come by, and nothing else, one thing in place of another', () => {
    const sim = inside();
    for (const line of ['make a table', 'hang red cloth on the walls', 'build a bedroom', 'carve the gables']) expect(type(sim, line).join(), line).toMatch(/You still want/);
    expect(Object.keys(sim.state.flags).filter((k) => /^home\.(?:table|walls|back|gable)$/.test(k))).toEqual([]);
    Object.assign(sim.p.inv, { cloth: 3, firewood: 6, nails: 1 });
    type(sim, 'hang red cloth on the walls');
    expect(sim.p.inv.cloth).toBe(1);
    expect(type(sim, 'look').join()).toMatch(/red wool/);
    type(sim, 'board the walls');
    expect(sim.p.inv).toMatchObject({ firewood: 3 });
    expect(sim.p.inv.nails ?? 0).toBe(0);
    expect(type(sim, 'look').join()).not.toMatch(/red wool/);
  });

  it('is all to be had from the list, by buttons: every row of it is a line that does it', () => {
    const sim = stocked();
    type(sim, 'call it Farhold');
    const done = new Set<string>();
    for (let go = 0; go < 40; go++) {
      sim.drain();
      sim.step([{ t: 'say', line: 'do up the house' }]);
      Object.assign(sim.p.inv, { firewood: 30, nails: 4, cloth: 8, pane: 1, deerhide: 4, pelt: 4, hareskin: 4 });
      const list = sim.drain().find((e) => e.t === 'choose')!;
      const lines = list.rows.flatMap((g) => (g.rows ?? []).flatMap((u) => (u.rows ?? []).flatMap((x) => (x.line ? [x.line] : []))));
      const next = lines.find((l) => !done.has(l) || l.startsWith('build a'));
      if (!next) break;
      done.add(next);
      expect(type(sim, next).join(), next).toMatch(/^You (?!still)/);
    }
    expect(sim.state.flags).toMatchObject({ 'home.back': 2, 'home.shop': 2, 'home.table': true, 'home.shelf': true, 'home.rug': true, 'home.pane': true, 'home.gable': true, 'home.board': true, 'home.done.smokerack': true, 'home.done.doorhide': true });
    for (const r of [HOME, homeId(...AT, 'back'), homeId(...AT, 'shop')]) expect(validate(content, roomOf(content, r)!), r).toEqual([]);
  });

  it('has a bedroom built on to it, seen from the yard, that gives a better night than the bed by the fire', () => {
    const sim = stocked();
    sim.enterRoom(WILD, 160, 160);
    type(sim, 'build a bedroom');
    expect(sim.state.room).toBe(HOME);
    type(sim, 'go out');
    expect(drawn(sim).some((p) => p.t === 'annexe' && p.v === 'frame')).toBe(true);
    type(sim, 'go inside');
    type(sim, 'build a bedroom');
    type(sim, 'go into the bedroom');
    expect(sim.state.room).toBe(homeId(...AT, 'back'));
    type(sim, 'sleep');
    expect(Number(sim.state.flags.rested)).toBeGreaterThan(sim.state.tick + 9000);
    type(sim, 'leave');
    expect(sim.state.room).toBe(HOME);
  });

  it('is one room to a picture, shut in by its own walls, with each room built on at the end of it that it is seen at from the yard', () => {
    /** Walk toward one end of the room for as long as that goes anywhere. */
    const toward = (sim: Sim, dir: 'left' | 'right') => {
      const { room } = sim.state;
      for (let i = 0; i < 200 && sim.state.room === room; i++) sim.step([{ t: 'move', dx: dir === 'left' ? -1 : 1, dy: 0 }]);
      sim.step([{ t: 'move', dx: 0, dy: 0 }]);
    };
    for (const part of ['back', 'shop'] as const) {
      const sim = inside();
      sim.enterRoom(HOME, 160, 128);
      sim.state.flags['home.done.sweep'] = true;
      toward(sim, 'left');
      expect(sim.state.room).toBe(HOME);
      expect(sim.p.x).toBeGreaterThan(30);
      sim.state.flags[`home.${part}`] = 2;
      sim.enterRoom(WILD, 160, 160);
      const annexe = drawn(sim).find((p) => p.t === 'annexe')!;
      const door = drawn(sim).find((p) => p.t === 'hall')!;
      const dir = annexe.x < door.x ? 'left' : 'right';
      sim.enterRoom(HOME, 160, 128);
      toward(sim, dir);
      expect(sim.state.room, part).toBe(homeId(...AT, part));
      // Facing the way they were going; and back the way they came.
      expect(sim.p.dir).toBe(dir);
      toward(sim, dir === 'left' ? 'right' : 'left');
      expect(sim.state.room).toBe(HOME);
    }
  });

  it('has a workshop, where things take less of what they are made of, and no fire', () => {
    const sim = stocked();
    sim.state.flags['home.shop'] = 2;
    sim.state.flags['home.burns'] = 0;
    type(sim, 'go into the workshop');
    sim.p.inv.hareskin = 9;
    const r = content.make!.recipes.find((x) => !x.work && !x.by && !x.edge && Object.entries(x.of).some(([, n]) => n >= 2))!;
    for (const id of Object.keys(r.of)) sim.p.inv[id] = 9;
    const had = { ...sim.p.inv };
    type(sim, `make ${r.names[0]}`);
    for (const [id, n] of Object.entries(r.of)) expect(had[id] - (sim.p.inv[id] ?? 0), `${r.id}: ${id}`).toBe(n >= 2 ? n - 1 : n);
  });

  it('has its things moved about, and set out on a shelf, and never two in one place', () => {
    const sim = stocked();
    type(sim, 'hang the shield');
    expect(type(sim, 'move the shield over the window').join()).toMatch(/over the window/);
    expect(sim.state.flags['home.has.shield']).toBe('pegs');
    sim.p.inv.sword = 1;
    type(sim, 'hang the sword');
    expect(type(sim, 'move the sword over the window').join()).toMatch(/something there already/);
    // A shelf put up where it hung: it is hung somewhere else.
    type(sim, 'make a shelf');
    expect(sim.state.flags['home.has.shield']).not.toBe('pegs');
    expect(type(sim, 'look').join()).toMatch(/round shield hangs/);
    const potions = sim.p.inv.potion;
    type(sim, 'put the red draught on the shelf');
    expect(sim.p.inv.potion ?? 0).toBe(potions - 1);
    expect(drawn(sim).some((p) => p.t === 'onshelf')).toBe(true);
    sim.p.inv = { potion: 0 };
    type(sim, 'take the red draught off the shelf');
    expect(sim.p.inv.potion).toBe(1);
  });
});

describe('its walls, said another way', () => {
  it('takes painting or dyeing them for hanging them, and asks which when no colour is said', () => {
    for (const line of ['paint the walls red', 'hang the walls with red', 'dye the walls red', 'cover the walls in red cloth']) {
      const sim = inside();
      sim.p.inv = { cloth: 2 };
      type(sim, line);
      expect(sim.state.flags['home.walls'], line).toBe('red');
    }
    const sim = inside();
    expect(type(sim, 'paint the walls').join()).not.toMatch(/does not know/);
  });
});

describe('lines said in a house as they were in its yard', () => {
  it('are answered: going in, when in; and mending it, whoever it belongs to', () => {
    const own = inside();
    expect(type(own, 'enter the hut').join()).toBe('You are in it.');
    expect(type(own, 'go in').join()).toBe('You are in it.');
    const sim = game(wildId(1, 3), 160, 160);
    sim.rs.actors = [];
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'back.n': 1 });
    type(sim, 'go inside');
    expect(sim.state.room).toBe(homeId(1, 3));
    expect(type(sim, 'repair the hut').join()).toMatch(/It wants its roof mended/);
    // Before there is anywhere for anybody to come from, it is nobody's.
    sim.state.flags['hearth.lit'] = false;
    expect(type(sim, 'mend the roof').join()).toMatch(/somebody to live here first/);
  });
});

describe('a house somebody else lives in', () => {
  const CROFT = wildId(1, 3);
  const lived = () => {
    const sim = game(CROFT, 160, 160);
    sim.rs.actors = [];
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'back.n': 1, ...Object.fromEntries([['roof', 1], ['lit', 1], ['come', 1], ['wood', 3], ['food', 2]].map(([k, v]) => [`back.${CROFT}.${k}`, v])) });
    sim.enterRoom(CROFT, 160, 160);
    sim.drain();
    return sim;
  };

  it('can be gone into: they are in, with their work about them, and it is theirs', () => {
    const sim = lived();
    type(sim, 'go inside');
    expect(sim.state.room).toBe(homeId(1, 3));
    expect(sim.rs.actors.some((a) => a.ref === 'hild')).toBe(true);
    expect(drawn(sim).some((p) => p.t === 'sheep')).toBe(true);
    expect(drawn(sim).some((p) => p.t === 'drift')).toBe(false);
    for (const line of ['claim the house', 'do up the house', 'light the fire', 'open chest', 'build a bedroom']) expect(type(sim, line).join(), line).toMatch(/theirs|their house|not yours|somebody else's/);
    sim.p.warm = 10;
    type(sim, 'sit by the fire');
    expect(sim.p.warm).toBeGreaterThan(80);
    const t0 = sim.state.tick;
    type(sim, 'sleep');
    expect(sim.state.tick).toBeGreaterThan(t0);
    type(sim, 'go out');
    expect(sim.state.room).toBe(CROFT);
  });
});
