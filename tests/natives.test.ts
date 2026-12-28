// What lives in each of the far countries and in no other: a troll, a pike, an eagle and a cinderback,
// each where it belongs, in place of something else, and each with its own way of being fought.

import { describe, expect, it } from 'vitest';
import './whole';
import { bandOf, countryAt, kindAt, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { hitEnemy } from '../src/engine/combat';
import { ground } from '../src/engine/heard';
import { Sim } from '../src/engine/sim';
import type { ActorState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, type } from './helpers';

const DAY = 2500;
const NIGHT = 6800;
const N = content.frontier!.natives!;

/** Where each is, in the first three countries or so and a little beyond. */
const homes: Record<string, string[]> = {};
for (let y = -32; y <= 32; y++)
  for (let x = -32; x <= 32; x++) for (const s of roomOf(content, wildId(x, y))?.spawns ?? []) if (s.id.endsWith(':n0')) (homes[s.kind] ??= []).push(wildId(x, y));

function at(kind: string, tick: number, i = 0, x = 160, y = 150): { sim: Sim; a: ActorState } {
  const sim = game(homes[kind][i], x, y);
  sim.state.flags['sky.is'] = 'clear';
  sim.state.tick = tick;
  sim.p.hp = sim.p.maxHp = 400;
  sim.step([]);
  return { sim, a: sim.rs.actors.find((o) => o.id.endsWith(':n0'))! };
}
const run = (sim: Sim, n: number, each?: () => boolean | void): string => {
  let said = '';
  for (let t = 0; t < n; t++) {
    sim.step([]);
    for (const e of sim.drain()) if ('text' in e) said += `${String(e.text)}\n`;
    if (each?.()) break;
  }
  return said;
};

describe('where they live', () => {
  it('each keeps to its own country, and to the ground it is made for', () => {
    expect(Object.keys(homes).sort()).toEqual(['cinderback', 'eagle', 'pike', 'trollrock']);
    for (const [kind, ids] of Object.entries(homes)) {
      const def = N.kinds[kind === 'trollrock' ? 'troll' : kind];
      expect(ids.length).toBeGreaterThan(8);
      for (const id of ids) {
        const [X, Y] = parseWild(id)!;
        expect(countryAt(content, X, Y)!.look).toBe(def.land);
        expect(def.in).toContain(kindAt(content, X, Y));
        expect(bandOf(content, X, Y)).toBeGreaterThan(0);
      }
    }
  });

  it('is there instead of what else would hunt there, and never beside it', () => {
    for (const ids of Object.values(homes))
      for (const id of ids.slice(0, 40)) {
        const rest = roomOf(content, id)!.spawns!.filter((s) => !s.id.endsWith(':n0'));
        for (const s of rest) expect(content.enemies[s.kind].undead || content.enemies[s.kind].spec.body === 'bear' || content.enemies[s.kind].spec.body === 'wolf').toBeFalsy();
      }
  });
});

describe('a troll', () => {
  it('is a rock by day that nothing can be done to, and stands up when it is dark', () => {
    const { sim, a } = at('trollrock', DAY);
    expect(a.ref).toBe('trollrock');
    const hp = a.hp;
    expect(hitEnemy(sim, a, 50, 'blade')).toBeFalsy();
    expect(a.hp).toBe(hp);
    run(sim, 100);
    expect(a.act).toBe('sit');
    expect(sim.p.hp).toBe(sim.p.maxHp);
    sim.state.tick = NIGHT;
    expect(run(sim, 5)).toContain(N.words.wakes);
    expect(a.ref).toBe('troll');
  });

  it('goes to stone in the light, and is there for good', () => {
    const { sim, a } = at('trollrock', NIGHT);
    expect(a.ref).toBe('troll');
    const home = sim.state.room;
    sim.state.flags['sol.noon'] = sim.state.tick + 60;
    expect(run(sim, 3)).toContain(N.words.light);
    expect(a.act).toBe('dead');
    run(sim, 400);
    expect(sim.rs.actors).toContain(a);
    // And after going away and coming back, and after a game kept and taken up again.
    const [X, Y] = parseWild(home)!;
    sim.enterRoom(wildId(X + 1, Y), 160, 150);
    sim.enterRoom(home, 160, 150);
    const again = new Sim(content, { seed: 1, behaviours, saved: JSON.parse(JSON.stringify(sim.state)) });
    for (const s of [sim, again]) {
      s.step([]);
      const those = s.rs.actors.filter((o) => o.ref === 'troll' || o.ref === 'trollrock');
      expect(those).toHaveLength(1);
      expect(those[0].act).toBe('dead');
    }
  });

  it('has a heap, that pays once; and whoever has been through it by day is followed at night', () => {
    const { sim } = at('trollrock', DAY);
    const home = sim.state.room;
    const heap = sim.room.things!.find((t) => t.id === 'trollheap')!;
    [sim.p.x, sim.p.y] = [heap.x + 10, heap.y + 4];
    const had = sim.p.gold;
    // The first look is only that.
    const own = N.heaps.find((h) => h.look === heap.look)!;
    expect(type(sim, 'look at the heap').join(' ')).toContain(own.look);
    expect(sim.p.gold).toBe(had);
    expect(type(sim, 'search the heap').join(' ')).toMatch(/\d+ silver/);
    const now = sim.p.gold;
    expect(now).toBeGreaterThan(had);
    expect(type(sim, 'search the heap').join(' ')).toContain(own.left);
    expect(sim.p.gold).toBe(now);
    sim.state.tick = NIGHT;
    const [X, Y] = parseWild(home)!;
    let met: Sim | null = null;
    for (let r = 1; r <= 5 && !met; r++)
      for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, -r]]) {
        sim.enterRoom(wildId(X + dx, Y + dy), 160, 150);
        if (sim.rs.actors.some((a) => a.ref === 'troll')) { met = sim; break; }
      }
    expect(met).toBeTruthy();
    const it = sim.rs.actors.find((a) => a.ref === 'troll')!;
    hitEnemy(sim, it, 1e4, 'blade');
    run(sim, 3);
    // It is stone where it was caught, and not at home as well.
    sim.enterRoom(home, 160, 150);
    sim.step([]);
    expect(sim.rs.actors.some((a) => a.ref === 'troll' || a.ref === 'trollrock')).toBe(false);
  });
});

describe('a pike', () => {
  /** One with ice enough to be in, with somebody standing on it. */
  const there = (): { sim: Sim; a: ActorState } => {
    for (let i = 0; i < homes.pike.length; i++) {
      const { sim, a } = at('pike', DAY, i);
      if (!a || a.ai.gone) continue;
      const lane = a.ai.lane;
      for (let x = a.ai.lo + 60; x < a.ai.hi - 60; x += 8) if (ground(sim, x, lane) === 'ice') return (sim.p.x = x), (sim.p.y = lane), { sim, a };
    }
    throw new Error('no pike');
  };

  it('is only ever in the water, and cannot be hurt until it comes up', () => {
    const { sim, a } = there();
    const hp = a.hp;
    hitEnemy(sim, a, 20, 'blade');
    expect(a.hp).toBe(hp);
    let out = false;
    run(sim, 400, () => {
      expect(a.x).toBeGreaterThanOrEqual(a.ai.lo);
      expect(a.x).toBeLessThanOrEqual(a.ai.hi);
      return (out = a.ai.open > 0);
    });
    expect(out).toBe(true);
    hitEnemy(sim, a, 20, 'blade');
    expect(a.hp).toBeLessThan(hp);
  });

  it('leaves alone whoever is not on the ice', () => {
    const { sim, a } = there();
    let dry: [number, number] | null = null;
    for (let y = 110; y < 160 && !dry; y += 4) for (let x = 20; x < 300 && !dry; x += 4) if ([-6, 0, 6].every((d) => ground(sim, x + d, y) === 'snow') && !sim.scene().blocked(x, y)) dry = [x, y];
    if (!dry) return;
    [sim.p.x, sim.p.y] = dry;
    a.ai.atk = 0;
    run(sim, 500, () => void ([sim.p.x, sim.p.y] = dry!));
    expect(sim.p.hp).toBe(sim.p.maxHp);
  });

  it('is brought up through the ice by a shove', () => {
    const { sim, a } = there();
    sim.p.spells.push('stig');
    a.ai.shove = 6;
    expect(run(sim, 2)).toContain(N.words.flung);
    expect(a.ai.open).toBeGreaterThan(0);
  });
});

describe('an eagle and a cinderback', () => {
  it('an eagle cannot be reached with a blade until it has stooped, and an arrow gets to it', () => {
    const i = homes.eagle.findIndex((id) => !roomOf(content, id)!.spawns!.find((s) => s.id.endsWith(':n0'))!.post);
    const { sim, a } = at('eagle', DAY, i);
    let up = false;
    run(sim, 200, () => (up = a.act === 'walk'));
    expect(up).toBe(true);
    const hp = a.hp;
    hitEnemy(sim, a, 5, 'blade');
    expect(a.hp).toBe(hp);
    hitEnemy(sim, a, 5, 'bow');
    expect(a.hp).toBeLessThan(hp);
    let down = false;
    run(sim, 600, () => (down = a.ai.open > 0));
    expect(down).toBe(true);
  });

  it('a cinderback turns most of a blow while it is alight, and is dark once it has let it out, or been made cold', () => {
    const { sim, a } = at('cinderback', DAY);
    const hp = a.hp;
    hitEnemy(sim, a, 10, 'blade');
    const hot = hp - a.hp;
    a.ai.frozen = 20;
    run(sim, 2);
    expect(a.ai.cold).toBeGreaterThan(0);
    const now = a.hp;
    hitEnemy(sim, a, 10, 'blade');
    expect(now - a.hp).toBeGreaterThan(hot * 2);
  });
});
