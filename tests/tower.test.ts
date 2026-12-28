import { describe, expect, it } from 'vitest';
import { cryptId, roomOf, wildId } from '../src/engine/frontier';
import type { Sim } from '../src/engine/sim';
import { validate } from '../src/engine/validate';
import { towerPlan, vaultRoomId, type VaultPlan } from '../src/engine/vaults';
import { content } from '../src/game/content';
import { game, nobodyBelow, offered, played, type } from './helpers';

// Under every ruined tower this side of the first wall, and in the north, is a vault, and under that is the undercroft (for the rest, see deepfar.test.ts): the water at the top, the
// lamps and the bear and the watch's fire, and the silver at the bottom. What is done on one floor
// tells on the others, and the thaw changes all of it.

const RING = 12;
const towers = (() => {
  const out: { x: number; y: number; plan: VaultPlan }[] = [];
  for (let y = -RING; y <= RING; y++) for (let x = -RING; x <= RING; x++) if (roomOf(content, cryptId(x, y)) && towerPlan(content, x, y)!.def.id === 'undercroft') out.push({ x, y, plan: towerPlan(content, x, y)! });
  return out;
})();
const withPiece = (piece: string) => {
  const t = towers.find((v) => v.plan.rooms.includes(piece))!;
  return { ...t, id: vaultRoomId(t.x, t.y, t.plan.rooms.indexOf(piece)) };
};
/** Say it, and let whatever walking it takes be done. */
const doing = (sim: Sim, line: string): string => {
  const from = sim.state.room;
  let n = 0;
  return played(sim, line, () => sim.state.room !== from || ++n > 400);
};
/** A game in the first tower that has this room, in it, with a light that nothing puts out. */
function within(piece: string, x = 62, y = 128): { sim: Sim; here: string; id: string } {
  const at = withPiece(piece);
  const sim = game(at.id, x, y);
  sim.state.flags.light = 1e9;
  return { sim, here: at.plan.id, id: at.id };
}
const say = (sim: Sim, line: string): string => type(sim, line).join(' ');
const general = (line: string): boolean =>
  ['look', 'map', 'leave', 'drink potion', 'rest', 'light torch'].includes(line) || line.startsWith('cast ') || Object.values(content.words).some((w) => w.verb === line);

describe('under the towers', () => {
  it('there is always further to go: whole, unalike, and each floor joined to the next', () => {
    expect(towers.length).toBeGreaterThan(8);
    const shapes = new Set<string>();
    for (const { x, y, plan } of towers) {
      const crypt = roomOf(content, cryptId(x, y))!;
      expect(crypt.doors!.some((d) => d.to === vaultRoomId(x, y, 0)), crypt.id).toBe(true);
      expect(validate(content, crypt), crypt.id).toEqual([]);
      expect(validate(content, roomOf(content, wildId(x, y))!), wildId(x, y)).toEqual([]);
      expect(plan.rooms.length).toBeGreaterThanOrEqual(3);
      expect(plan.rooms[0]).toBe('cistern');
      // The draught in the gallery comes from where the hill fell in.
      expect(plan.rooms.includes('gallery')).toBe(plan.rooms.includes('den'));
      shapes.add(plan.rooms.join());
      plan.rooms.forEach((piece, k) => {
        const room = roomOf(content, vaultRoomId(x, y, k))!;
        expect(validate(content, room), room.id).toEqual([]);
        expect(JSON.stringify(room), room.id).not.toMatch(/\{\w+\}/);
        // Up, on down, and out by the hole where the hill has fallen in; and the hole is there from outside.
        expect(room.doors!.length, room.id).toBe((k !== plan.order.at(-1) ? 2 : 1) + (piece === 'den' ? 1 : 0));
        if (piece === 'den') expect(roomOf(content, wildId(x, y))!.doors!.some((d) => d.to === room.id), room.id).toBe(true);
      });
    }
    expect(shapes.size).toBeGreaterThan(4);
  });

  it('can be played to the silver at the bottom with nothing but the buttons, and back out', () => {
    for (const { x, y, plan } of towers.slice(0, 8)) {
      const sim = game(cryptId(x, y), 160, 130);
      sim.give('flint');
      const said: string[] = [];
      const tried = new Set<string>();
      const bottom = () => sim.state.flags[`${plan.id}.goods`] && Number(sim.state.flags[`${plan.id}.bars`] ?? 0) > 0;
      const tap = (line: string): string => {
        let n = 0;
        // What walks down there is somebody else's test.
        for (const a of sim.rs.actors) if (a.ref === 'wight' || a.ref === 'rimewalker') a.act = 'dead';
        nobodyBelow(sim);
        const out = played(sim, line, () => ++n > 500);
        sim.p.hp = sim.p.maxHp;
        said.push(`[${sim.state.room}] ${line}: ${out}`);
        return out;
      };
      for (let k = 0; k < 90 && !bottom(); k++) {
        if (sim.isDark()) {
          if (!sim.p.inv.torch) sim.give('torch');
          const lamps = offered(sim).find((l) => l === 'light the lamps') ?? offered(sim).find((l) => l === 'think');
          tap(lamps ?? 'light torch');
          continue;
        }
        const offers = offered(sim).filter((l) => !general(l));
        const fresh = offers.filter((l) => (l === 'think' || !tried.has(`${sim.state.room}|${l}`)) && l !== 'go deeper' && !/hole/.test(l));
        const line = offers.find((l) => l === 'think') ?? fresh[0] ?? (offers.includes('go deeper') ? 'go deeper' : offers[0]);
        expect(line, said.slice(-4).join('\n')).toBeTruthy();
        tried.add(`${sim.state.room}|${line}`);
        tap(line);
      }
      expect(bottom(), `${x},${y}\n${said.join('\n')}`).toBeTruthy();
      for (let k = 0; k < plan.rooms.length * 3 && sim.state.room !== wildId(x, y); k++) {
        const was = sim.state.room;
        const why = tap('leave');
        if (sim.state.room === was) {
          expect(why, was).toMatch(/water/);
          tap('wade through the water');
        }
      }
      expect(sim.state.room, said.slice(-6).join('\n')).toBe(wildId(x, y));
    }
  });

  it('has water that can be waded, frozen, or let down through every floor to the lowest', () => {
    // Waded: it costs warmth, and whatever torch is carried.
    const wet = within('cistern');
    wet.sim.state.flags.light = 0;
    wet.sim.give('torch');
    type(wet.sim, 'light torch');
    expect(say(wet.sim, 'wade through the water')).toMatch(/hand over hand.*torch is out/);
    expect(wet.sim.p.x).toBeGreaterThan(200);
    expect(wet.sim.isDark()).toBe(true);
    // A light that is not a flame goes over dry.
    const lit = within('cistern');
    expect(say(lit.sim, 'wade across')).not.toMatch(/torch/);
    expect(lit.sim.isDark()).toBe(false);
    // Frozen: a floor, and the board will not shift it.
    const cold = within('cistern', 80, 120);
    cold.sim.teach('word:iska');
    cold.sim.drain();
    expect(say(cold.sim, 'iska')).toMatch(/Now it is a floor/);
    expect(say(cold.sim, 'pull the chain')).toMatch(/behind it is ice/);
    expect(say(cold.sim, 'look')).toMatch(/thick enough to walk on/);
    // Melted again by somebody standing on it: they are off it in time.
    cold.sim.teach('word:sol');
    cold.sim.drain();
    [cold.sim.p.x, cold.sim.p.y] = [165, 132];
    cold.sim.p.cd = {};
    expect(say(cold.sim, 'sol')).toMatch(/you are off it/);
    expect(cold.sim.p.x).toBeLessThan(118);
    // Let down: it fills the hall, and takes the dead that walk there with it, until the drain is cleared.
    const down = within('cistern', 80, 120);
    expect(say(down.sim, 'pull the chain')).toMatch(/filling/);
    const k = towerPlan(content, ...(down.id.split('_').slice(1, 3).map(Number) as [number, number]))!.rooms.indexOf('hall');
    const hall = down.id.replace(/\d+$/, String(k));
    down.sim.enterRoom(hall, 62, 128);
    down.sim.drain();
    expect(down.sim.rs.actors.filter((a) => a.ref === 'wight')).toEqual([]);
    expect(say(down.sim, 'go deeper')).toMatch(/drowned from end to end/);
    expect(say(down.sim, 'clear the grate')).toMatch(/finishing his soup/);
    expect(say(down.sim, 'look')).toMatch(/drying/);
    doing(down.sim, 'go deeper');
    expect(down.sim.state.room).not.toBe(hall);
  });

  it('is dry at the bottom, and walked by the dead, for whoever leaves the water where it is', () => {
    const { sim, here } = within('hall');
    expect(sim.rs.actors.filter((a) => a.ref === 'wight').length).toBe(2);
    expect(say(sim, 'look')).toMatch(/up and down in the dark/);
    expect(say(sim, 'look')).not.toMatch(/walking north|snow/);
    // The drain cleared first, the water never stops there at all.
    sim.rs.actors = [];
    type(sim, 'clear the grate');
    expect(sim.state.flags[`${here}.drained`]).toBe(true);
    sim.enterRoom(vaultRoomId(...(here.split('_').slice(1).map(Number) as [number, number]), 0), 80, 120);
    sim.drain();
    expect(say(sim, 'pull the chain')).toMatch(/does not stop/);
  });

  it('has a wind that takes a torch, and lamps that it cannot reach', () => {
    const at = withPiece('gallery');
    const sim = game(at.id.replace(/\d+$/, (k) => String(Number(k) - 1)), 250, 128);
    for (const i of ['torch', 'flint']) sim.give(i);
    type(sim, 'light torch');
    expect(sim.isDark()).toBe(false);
    expect(doing(sim, 'go deeper')).toMatch(/wind takes the flame/);
    expect(sim.isDark()).toBe(true);
    expect(say(sim, 'light torch')).toMatch(/takes it off again/);
    expect(say(sim, 'go deeper')).toMatch(/by feel/);
    expect(say(sim, 'light the lamps')).toMatch(/straight up/);
    expect(sim.isDark()).toBe(false);
    // They burn for a day, and then they are out.
    doing(sim, 'go deeper');
    expect(sim.state.room).not.toBe(at.id);
    sim.state.tick += 9700;
    sim.enterRoom(at.id, 258, 128);
    expect(sim.isDark()).toBe(true);
    // ISKA stills the air for as long as it takes to get by with a flame.
    sim.teach('word:iska');
    sim.drain();
    expect(say(sim, 'iska')).toMatch(/wind stops/);
    expect(say(sim, 'light torch')).toMatch(/torch flares/);
  });

  it('has a bear asleep in it, which wakes only for somebody who comes close, and a way out under its nose', () => {
    const { sim, id } = within('den');
    const bear = sim.rs.actors.find((a) => a.ref === 'bear')!;
    for (let i = 0; i < 20; i++) sim.step();
    expect(bear.act).toBe('sit');
    expect(say(sim, 'look')).toMatch(/white bear is asleep/);
    expect(say(sim, 'listen')).toMatch(/breathing in its sleep/);
    expect(say(sim, 'dig through the snow')).toMatch(/not close enough/);
    sim.p.x = 166;
    sim.p.y = 116;
    expect(say(sim, 'dig through the snow')).toMatch(/as if it were eggs/);
    expect(bear.ai.post).toBeGreaterThan(0);
    doing(sim, 'crawl through the hole');
    expect(sim.state.room).toMatch(/^wild_/);
    // And back in by it, from outside.
    doing(sim, 'go into the hole');
    expect(sim.state.room).toBe(id);
  });

  it('has a hearth to sleep by, and the bunks to burn in it, twice, and after that what is carried down', () => {
    const { sim, id } = within('guard');
    sim.give('flint');
    expect(say(sim, 'sleep')).toMatch(/A fire would make all the difference/);
    for (let k = 0; k < 2; k++) {
      expect(say(sim, 'light a fire')).toMatch(/break up a pair/);
      sim.p.hp = 1;
      expect(say(sim, 'sleep')).toMatch(/feet to the fire/);
      expect(sim.p.hp).toBe(sim.p.maxHp);
      expect(sim.state.room).toBe(id);
    }
    expect(say(sim, 'light a fire')).toMatch(/bring wood/);
    sim.give('firewood');
    expect(say(sim, 'light a fire')).toMatch(/carried down/);
    expect(sim.p.inv.firewood ?? 0).toBe(0);
  });

  it('has silver at the bottom that is worth its weight, and it is a great weight', () => {
    const { sim, here } = within('strong2', 210, 140);
    type(sim, 'take a bar');
    expect(sim.p.inv.bar).toBe(1);
    // With no room for another, it stays on the pile.
    while (sim.space('bar') > 0) sim.give('bar');
    sim.drain();
    const left = sim.state.flags[`${here}.bars`];
    expect(say(sim, 'take a bar')).toMatch(/put it back/);
    expect(sim.state.flags[`${here}.bars`]).toBe(left);
    // Odd buys it.
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom('village', 150, 160);
    const odd = sim.rs.actors.find((a) => a.ref === 'odd');
    [sim.p.x, sim.p.y] = [odd!.x + 16, odd!.y + 4];
    sim.drain();
    const [gold, bars] = [sim.p.gold, sim.p.inv.bar!];
    type(sim, 'sell bar');
    expect(sim.p.inv.bar ?? 0).toBeLessThan(bars);
    expect(sim.p.gold).toBeGreaterThan(gold + 8);
  });

  it('is another place after the thaw: water in it, the bear gone, and what the ice was keeping', () => {
    const { sim, here } = within('strong', 160, 120);
    sim.teach('word:sol');
    sim.drain();
    expect(say(sim, 'sol')).toMatch(/It wants a spring/);
    expect(say(sim, 'break the ice')).toMatch(/It wants a spring/);
    sim.state.flags['winter.broken'] = true;
    expect(say(sim, 'look')).toMatch(/ice has gone from the back wall/);
    const gold = sim.p.gold;
    expect(say(sim, 'take what is on the shelf')).toMatch(/fingers close on it/);
    expect(sim.p.gold).toBeGreaterThan(gold);
    expect(sim.state.flags[`${here}.alcove`]).toBe(true);
    expect(say(sim, 'take what is on the shelf')).toMatch(/bare/);
    const den = within('den');
    den.sim.state.flags['winter.broken'] = true;
    den.sim.enterRoom(den.id, 62, 128);
    expect(den.sim.rs.actors.filter((a) => a.ref === 'bear')).toEqual([]);
    expect(say(den.sim, 'look')).toMatch(/stands open on the day/);
    // Nothing that was frozen stays so.
    const ice = within('cistern');
    ice.sim.state.flags[`${ice.id}.frozen`] = true;
    ice.sim.state.flags['winter.broken'] = true;
    expect(say(ice.sim, 'look')).toMatch(/brimming/);
  });

  it('answers to whatever a way down is called', () => {
    const { x, y } = towers[0];
    for (const line of ['go down', 'go downstairs', 'climb down the stair', 'enter the vault', 'enter the crypt', 'enter cellar', 'take the stairs', 'go into the tower', 'go underground', 'go below', 'go down into the dark']) {
      const sim = game(wildId(x, y), 160, 150);
      sim.rs.actors = [];
      doing(sim, line);
      expect(sim.state.room, line).toBe(cryptId(x, y));
    }
  });
});
