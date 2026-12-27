import { describe, expect, it } from 'vitest';
import { kindAt, parseWild, roomOf, wildId } from '../src/engine/frontier';
import type { Sim } from '../src/engine/sim';
import { validate } from '../src/engine/validate';
import { planOf, vaultAt, vaultRoomId, type VaultPlan } from '../src/engine/vaults';
import { content } from '../src/game/content';
import { game, nobodyBelow, offered, played, type } from './helpers';

// The vaults: now and then out in the wild, a way down into a short run of rooms, found rather
// than handed over, each room with something in the way that the place itself explains.

/** Every vault within this many rings of home, by where it is. */
const RING = 14;
const placed = (() => {
  const out: { x: number; y: number; plan: VaultPlan }[] = [];
  for (let y = -RING; y <= RING; y++)
    for (let x = -RING; x <= RING; x++) {
      const plan = planOf(content, x, y);
      if (plan) out.push({ x, y, plan });
    }
  return out;
})();
const ofKind = (kind: string): { x: number; y: number; plan: VaultPlan }[] => placed.filter((v) => v.plan.def.id === kind);

/** The thing in the wild that is the way down. */
const wayThing = (x: number, y: number) => {
  const room = roomOf(content, wildId(x, y))!;
  const plan = planOf(content, x, y)!;
  return room.things!.find((t) => t.id === plan.def.id)!;
};

/** A game standing by a vault's way down, with nothing about. */
function atWay(x: number, y: number, ...items: string[]): Sim {
  const sim = game(wildId(x, y), 160, 150);
  const t = wayThing(x, y);
  sim.p.x = t.x + (t.x > 160 ? -18 : 18);
  sim.p.y = Math.min(160, Math.max(122, t.y + 10));
  sim.rs.actors = [];
  for (const i of items) sim.give(i);
  sim.drain();
  return sim;
}

const tap = (sim: Sim, line: string): string => {
  let n = 0;
  nobodyBelow(sim);
  return played(sim, line, () => ++n > 500);
};

/** Buttons that are not about this place: looking, the map, the way out, words, spells, draughts. */
const general = (line: string): boolean =>
  ['look', 'map', 'leave', 'drink potion', 'rest', 'follow the tracks', 'light torch'].includes(line) || line.startsWith('cast ') || Object.values(content.words).some((w) => w.verb === line);

/**
 * Play a vault from its way down to the bottom using nothing but the buttons offered, as on a
 * phone: in each place, try what is offered there that has not been tried, and go deeper once
 * nothing new is offered. Returns everything that was said.
 */
function tapThrough(x: number, y: number, items: string[]): { sim: Sim; said: string[] } {
  const sim = atWay(x, y, ...items);
  const plan = planOf(content, x, y)!;
  const said: string[] = [];
  const tried = new Set<string>();
  for (let k = 0; k < 80 && !sim.state.flags[`${plan.id}.goods`]; k++) {
    if (sim.isDark()) {
      if (!sim.p.inv.torch) sim.give('torch');
      said.push(tap(sim, 'light torch'));
      continue;
    }
    const offers = offered(sim).filter((l) => !general(l));
    const fresh = offers.filter((l) => (l === 'think' || !tried.has(`${sim.state.room}|${l}`)) && l !== 'go deeper');
    const line = offers.find((l) => l === 'think') ?? fresh[0] ?? (offers.includes('go deeper') ? 'go deeper' : offers[0]);
    if (!line) throw new Error(`Nothing offered in ${sim.state.room}: ${said.slice(-3).join(' / ')}`);
    tried.add(`${sim.state.room}|${line}`);
    said.push(`[${sim.state.room}] ${line}: ${tap(sim, line)}`);
    sim.p.hp = sim.p.maxHp;
  }
  return { sim, said };
}

describe('vaults under the wild', () => {
  it('are rare, of every kind near home, never side by side, and only in country that suits them', () => {
    for (const kind of ['barrow', 'mine', 'cellar']) expect(ofKind(kind).length, kind).toBeGreaterThan(1);
    // Rare: the country stays open.
    expect(placed.length).toBeLessThan(((2 * RING + 1) ** 2) / 20);
    // One within a short walk of home.
    expect(placed.some((v) => Math.abs(v.x) + Math.abs(v.y) <= 5)).toBe(true);
    for (const a of placed) {
      expect(a.plan.def.biomes, `${a.x},${a.y}`).toContain(kindAt(content, a.x, a.y));
      for (const b of placed) if (a !== b) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), `${a.x},${a.y}`).toBeGreaterThan(1);
    }
    // Nothing else that is found out there is found on top of one.
    for (const v of placed) expect(vaultAt(content, v.x, v.y)).toBeTruthy();
  });

  it('are made whole: a way down in the wild, five to eight rooms that all check out, and nothing left to fill in', () => {
    const shapes = new Set<string>();
    for (const { x, y, plan } of placed) {
      const wild = roomOf(content, wildId(x, y))!;
      expect(wild.doors?.some((d) => d.to === vaultRoomId(x, y, 0)), wild.id).toBe(true);
      expect(validate(content, wild), wild.id).toEqual([]);
      expect(plan.rooms.length).toBeGreaterThanOrEqual(5);
      expect(plan.rooms.length).toBeLessThanOrEqual(8);
      // Every room has its place on the way down, once.
      expect([...plan.order].sort((a, b) => a - b)).toEqual(plan.rooms.map((_, k) => k));
      shapes.add(`${plan.def.id}:${plan.rooms.join(',')}:${plan.name}`);
      for (let k = 0; k < plan.rooms.length; k++) {
        const room = roomOf(content, vaultRoomId(x, y, k))!;
        expect(room, `${x},${y} ${k}`).toBeTruthy();
        expect(validate(content, room), room.id).toEqual([]);
        expect(JSON.stringify(room), room.id).not.toMatch(/\{\w+\}/);
        // Every room but the last has a way on down, and every one a way back up.
        expect(room.doors!.length, room.id).toBe(k === plan.order.at(-1) ? 1 : 2);
      }
      expect(JSON.stringify(wild), wild.id).not.toMatch(/\{(here|purse|half|rooms|room|next|prev|level|trinket\w*|p\d+|n\d|k\d|kname|kpart)\}/);
    }
    // No two alike.
    expect(shapes.size).toBeGreaterThan(placed.length * 0.7);
  });

  for (const kind of ['barrow', 'mine', 'cellar'])
    it(`a ${kind} can be played from the way down to the bottom with nothing but the buttons, and back out`, () => {
      for (const { x, y, plan } of ofKind(kind).slice(0, 3)) {
        const { sim, said } = tapThrough(x, y, ['hatchet']);
        expect(sim.state.flags[`${plan.id}.bottom`], said.join('\n')).toBeTruthy();
        expect(sim.state.room).toBe(vaultRoomId(x, y, plan.order.at(-1)!));
        // The treasure at the bottom was offered and taken.
        expect(sim.state.flags[`${plan.id}.goods`], said.join('\n')).toBeTruthy();
        // And GO OUT, again and again, brings the player back up into the snow.
        // Where something is in the way back, it says so, and what is offered gets past it.
        for (let k = 0; k < plan.rooms.length * 2 && sim.state.room !== wildId(x, y); k++) {
          const was = sim.state.room;
          const why = tap(sim, 'leave');
          if (sim.state.room === was) {
            expect(why, was).toMatch(/water/);
            tap(sim, 'wade through the water');
          }
        }
        expect(sim.state.room).toBe(wildId(x, y));
      }
    });

  it('are found more than one way: digging and knocking, or the words', () => {
    for (const { x, y, plan } of placed.slice(0, 8)) {
      const sim = atWay(x, y);
      sim.teach('word:orun');
      sim.drain();
      expect(type(sim, 'orun').join(' '), `${x},${y}`).toMatch(/ORUN/);
      expect(sim.state.flags[`${plan.id}.found`] || sim.state.flags[`${plan.id}.open`] === undefined, `${x},${y}`).toBeTruthy();
    }
    // A barrow found by hand, then opened by a word.
    const [b] = ofKind('barrow');
    const sim = atWay(b.x, b.y);
    expect(type(sim, 'dig').join(' ')).toMatch(/lintel/);
    sim.teach('word:veth');
    sim.drain();
    expect(type(sim, 'veth').join(' ')).toMatch(/slab goes back/);
    expect(sim.state.flags[`${b.plan.id}.open`]).toBeTruthy();
    // Without a lever or the word, the slab says what would do it.
    const bare = atWay(b.x, b.y);
    type(bare, 'dig');
    expect(type(bare, 'push slab').join(' ')).toMatch(/lever/);
    expect(bare.state.flags[`${b.plan.id}.open`]).toBeFalsy();
  });

  it('are dark below, and say so, until there is light', () => {
    const [m] = ofKind('mine');
    const sim = game(vaultRoomId(m.x, m.y, 0), 62, 128);
    expect(sim.isDark()).toBe(true);
    sim.give('torch');
    type(sim, 'light torch');
    expect(sim.isDark()).toBe(false);
  });

  it('reward curiosity typed in: the names finished, the hidden cache knocked for, a flagstone seen', () => {
    const [b] = ofKind('barrow');
    const last = b.plan.order.at(-1)!;
    const sim = game(vaultRoomId(b.x, b.y, last), 100, 120);
    sim.state.flags.light = 1e9;
    expect(type(sim, 'read the names').join(' ')).toMatch(/chisel/);
    expect(type(sim, 'finish the name').join(' ')).toMatch(/finish the name/);
    expect(sim.state.flags[`${b.plan.id}.named`]).toBeTruthy();

    const living = placed.find((v) => v.plan.rooms.some((r) => r === 'living'))!;
    const k = living.plan.rooms.findIndex((r) => r === 'living');
    const home = game(vaultRoomId(living.x, living.y, k), 62, 128);
    home.state.flags.light = 1e9;
    expect(type(home, 'knock on the wall').join(' ')).toMatch(/hollow/);
    expect(offered(home).length).toBeGreaterThan(0);

    const trapped = placed.find((v) => v.plan.rooms.some((r) => r === 'floor'))!;
    const f = trapped.plan.rooms.findIndex((r) => r === 'floor');
    const hall = game(vaultRoomId(trapped.x, trapped.y, f), 62, 128);
    hall.state.flags.light = 1e9;
    expect(type(hall, 'look at the flagstone').join(' ')).toMatch(/go round it/);
  });

  it('take a toll from the careless and spare the careful', () => {
    const trapped = placed.find((v) => v.plan.rooms.some((r) => r === 'floor'))!;
    const f = trapped.plan.rooms.findIndex((r) => r === 'floor');
    // Walking straight across the pale flagstone costs blood.
    const careless = game(vaultRoomId(trapped.x, trapped.y, f), 200, 140);
    careless.state.flags.light = 1e9;
    const hp = careless.p.hp;
    careless.p.x = 239;
    careless.step();
    careless.drain();
    expect(careless.p.hp).toBeLessThan(hp);
    // Stepping round it does not.
    const careful = game(vaultRoomId(trapped.x, trapped.y, f), 200, 140);
    careful.state.flags.light = 1e9;
    type(careful, 'step round the flagstone');
    careful.p.x = 239;
    careful.step();
    careful.drain();
    expect(careful.p.hp).toBe(hp);
  });

  it('are drawn on the map where they are, as what they are', () => {
    for (const { x, y, plan } of placed) if (plan.def.mark) expect(roomOf(content, wildId(x, y))!.mark, `${x},${y}`).toBe(plan.def.mark);
    for (const { x, y } of placed) expect(parseWild(wildId(x, y))).toEqual([x, y]);
  });
});
