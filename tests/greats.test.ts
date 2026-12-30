// The countries beyond the first wall, and the great landmarks in them: each country is its own,
// and each landmark can be seen from a way off, walked up to, and got something out of.

import { describe, expect, it } from 'vitest';
import './whole';
import { chart } from '../src/engine/atlas';
import { bandOf, countryAt, edgeOf, kindAt, roomOf, wildId } from '../src/engine/frontier';
import { keepId } from '../src/engine/forts';
import { greatAt, greatSpot, greatsNear, type Great } from '../src/engine/greats';
import { hostile } from '../src/engine/combat';
import { cleared } from '../src/engine/foes';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { legAt } from '../src/engine/trails';
import { vaultAt } from '../src/engine/vaults';
import { skyAt } from '../src/engine/weather';
import { content } from '../src/game/content';
import { game, offered, played, type } from './helpers';

const greats = greatsNear(content, 0, 0, 28);
const one = (id: string): Great => greats.find((g) => g.id === id)!;
const ids = Object.keys(content.frontier!.greats!);

/** Standing at the foot of the picture by a landmark, on a clear morning. */
function at(g: Great, hour = 0.3): Sim {
  const sim = game(wildId(g.X, g.Y), 160, 160);
  sim.state.flags['sky.is'] = 'clear';
  sim.state.tick = Math.round(DAY_LENGTH * hour);
  return sim;
}
/** Say it from close by. */
function does(sim: Sim, line: string): string {
  const g = greatAt(content, ...(sim.state.room.split('_').slice(1).map(Number) as [number, number]))!;
  const [x, y] = greatSpot(g);
  sim.p.x = x < 160 ? x + 20 : x - 20;
  sim.p.y = y + 14;
  return type(sim, line).join(' ');
}
/** Whoever holds it, beaten. */
function clear(sim: Sim): void {
  for (const a of sim.rs.actors) if (hostile(sim, a)) a.act = 'dead';
  cleared(sim);
}

describe('the great landmarks', () => {
  it('stand in every one of the four countries, every kind of them, each on ground of its own', () => {
    for (const id of ids) expect(one(id), id).toBeTruthy();
    for (const g of greats) {
      const id = wildId(g.X, g.Y);
      expect(countryAt(content, g.X, g.Y)?.greats, id).toContain(g.id);
      expect(kindAt(content, g.X, g.Y), id).toBe(g.def.kind);
      expect(legAt(content, g.X, g.Y), id).toBeNull();
      expect(vaultAt(content, g.X, g.Y), id).toBeFalsy();
      expect((({ props, when }) => [...props, ...(when ?? []).flatMap((w) => w.props ?? [])])(roomOf(content, id)!.scene).some((p) => p.t === (g.def.shape ?? g.id)), id).toBe(true);
    }
    const names = greats.map((g) => g.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('are offered, are walked up to, and give what they have', () => {
    // (What a held one has is inside it: tests/forts.test.ts.)
    for (const g of greats.filter((q) => !q.def.held)) {
      const sim = at(g);
      const [x, y] = greatSpot(g);
      const inv = { ...sim.p.inv };
      const gold = sim.p.gold;
      sim.p.hp = sim.p.maxHp - 5;
      sim.p.x = x < 160 ? 280 : 40;
      expect(offered(sim), g.id).toContain(g.def.try[0]);
      // The button walks there first, from the far side of the picture.
      const said = played(sim, g.def.try[0], () => sim.state.flags[`great.${sim.state.room}`] !== undefined);
      expect(said, g.id).toContain(g.def.use.say.slice(0, 20));
      expect(Math.hypot(sim.p.x - x, sim.p.y - y - 10), g.id).toBeLessThan((g.def.use.d ?? 56) + 4);
      // (Some of them have one of several things in them, by which it is.)
      const lots = content.frontier!.farther!.greats[g.id] ?? [g.def.use.gives ?? []];
      expect(lots.some((lot) => lot.every(([it, n]) => (sim.p.inv[it] ?? 0) >= (inv[it] ?? 0) + n)), g.id).toBe(true);
      expect(sim.p.gold > gold, g.id).toBe(!!g.def.use.silver);
      if (g.def.use.mends) expect(sim.p.hp).toBe(sim.p.maxHp);
      const twice = does(sim, g.def.try[0]);
      if (!g.def.use.view && g.def.use.every !== 1) expect(twice, g.id).toContain(g.def.use.after!);
      if (g.def.use.every && g.def.use.every > 1) {
        sim.state.tick += g.def.use.every;
        expect(does(sim, g.def.try[0]), g.id).toContain(g.def.use.say);
      }
    }
  });

  it('put a wide piece of country on the map, when they can be climbed, but not in the dark', () => {
    const g = one('rockarch');
    const sim = at(g);
    const before = chart(content, sim.state.flags, sim.state.room).length;
    does(sim, g.def.try[0]);
    expect(chart(content, sim.state.flags, sim.state.room).length).toBeGreaterThan(before + 60);
    expect(does(at(g, 0.8), g.def.try[0])).toContain(g.def.use.after!);
  });

  it('answer to more than their buttons', () => {
    for (const g of greats.filter((q) => !q.def.held)) for (const more of g.def.more ?? []) expect(more.say.length).toBeGreaterThan(10);
    expect(does(at(one('fallenstar')), 'wish')).toContain('still falling');
    expect(does(at(one('stonehead')), 'whisper to the head')).toContain('listening');
    expect(does(at(one('iceship')), 'sail the ship')).toContain('steering oar');
  });

  it('are seen from the places round about, and marked on the map by the look of them', () => {
    let seen = 0;
    for (const g of greats) {
      const sides = [['e', 1, 0], ['w', -1, 0], ['s', 0, 1], ['n', 0, -1]] as const;
      const from = sides.filter(([s]) => edgeOf(content, g.X, g.Y, s) === 'open').map(([, dx, dy]) => [g.X + dx, g.Y + dy]).find(([x, y]) => bandOf(content, x, y) === bandOf(content, g.X, g.Y) && !greatAt(content, x, y));
      if (!from) continue;
      const sim = game(wildId(from[0], from[1]), 160, 150);
      if (!sim.state.flags[`far.${wildId(g.X, g.Y)}`]) continue;
      seen++;
      const cell = chart(content, sim.state.flags, sim.state.room).find((q) => q.x === g.X && q.y === g.Y);
      expect(cell?.mark, g.id).toBe(`great.${g.def.shape ?? g.id}`);
    }
    expect(seen).toBeGreaterThan(greats.length / 2);
  });

  it('a held fort is fought for once, and stays won', () => {
    const g = one('ruinfort');
    const sim = at(g);
    const id = wildId(g.X, g.Y);
    expect(sim.rs.actors.filter((a) => hostile(sim, a)).length).toBeGreaterThan(0);
    clear(sim);
    // (The yard of it: what is inside is another matter, and tests/forts.test.ts has it.)
    expect(sim.state.flags[`fort.${id}.yard`]).toBeTruthy();
    expect(offered(sim)).toContain('go in at the gate');
    for (const part of ['guard', 'hall'] as const) sim.enterRoom(keepId(g.X, g.Y, part), 160, 150), clear(sim);
    expect(sim.state.flags[`fort.${id}`]).toBeTruthy();
    sim.enterRoom(wildId(g.X, g.Y + 1), 160, 100);
    sim.state.tick += DAY_LENGTH * 6;
    sim.enterRoom(id, 160, 160);
    expect(sim.rs.actors.some((a) => hostile(sim, a))).toBe(false);
  });
});

describe('the four countries', () => {
  it('each have mostly their own kind of ground, their own words for it and their own weather', () => {
    const count: Record<string, Record<string, number>> = {};
    const skies: Record<string, Record<string, number>> = {};
    for (let y = -28; y <= 28; y++)
      for (let x = -28; x <= 28; x++) {
        const land = countryAt(content, x, y);
        const kind = kindAt(content, x, y);
        if (!land || !kind) continue;
        ((count[land.look] ??= {})[kind] = (count[land.look][kind] ?? 0) + 1);
      }
    const most = (o: Record<string, number>): string => Object.entries(o).filter(([k]) => k !== 'pass').sort((a, b) => b[1] - a[1])[0][0];
    expect(most(count.tall)).toBe('pines');
    expect(most(count.broken)).toBe('mere');
    expect(most(count.bare)).toBe('open');
    expect(count.bare.pines ?? 0).toBeLessThan(count.bare.open / 8);
    for (const [look, id] of [['tall', 'greatfir'], ['broken', 'iceship'], ['bare', 'rockarch'], ['black', 'fallenstar']]) {
      const sim = game(wildId(one(id).X, one(id).Y));
      for (let t = 0; t < DAY_LENGTH * 40; t += DAY_LENGTH / 4) (sim.state.tick = t), ((skies[look] ??= {})[skyAt(sim)] = (skies[look][skyAt(sim)] ?? 0) + 1);
    }
    expect(skies.broken.fog ?? 0).toBeGreaterThan(skies.tall.fog ?? 0);
    expect(skies.bare.wind ?? 0).toBeGreaterThan((skies.broken.wind ?? 0) * 1.5);
    expect(skies.tall.blizzard ?? 0).toBe(0);
  });

  it('have an animal and a material each that no other has', () => {
    const beasts: Record<string, Set<string>> = {};
    const lying: Record<string, Set<string>> = {};
    for (let y = -28; y <= 28; y += 2)
      for (let x = -28; x <= 28; x += 2) {
        const land = countryAt(content, x, y);
        const def = land && roomOf(content, wildId(x, y));
        if (!def) continue;
        for (const s of def.spawns ?? []) (beasts[s.kind] ??= new Set()).add(land.look);
        for (const t of def.things ?? []) if (t.id.startsWith('lie')) (lying[t.nouns[0]] ??= new Set()).add(land.look);
      }
    expect([...beasts.elk], 'elk').toEqual(['tall']);
    expect([...beasts.eider], 'eider').toEqual(['broken']);
    expect([...beasts.reindeer], 'reindeer').toEqual(['bare']);
    expect([...beasts.muskox], 'muskox').toEqual(['black']);
    expect(Object.fromEntries(['heartwood', 'eiderdown', 'shedantler', 'blackglass'].map((k) => [k, [...(lying[k] ?? [])]]))).toEqual({ heartwood: ['tall'], eiderdown: ['broken'], shedantler: ['bare'], blackglass: ['black'] });
  });

  it('give what their things are for: a night out in the quilt, a bigger load behind the sledge', () => {
    const night = game(wildId(one('stonehead').X, one('stonehead').Y));
    night.state.flags['sky.is'] = 'clear';
    night.state.tick = Math.round(DAY_LENGTH * 3.72);
    night.p.inv.quilt = 1;
    night.p.hp = 5;
    expect(does(night, 'sleep in the quilt')).toContain('It is morning');
    expect(night.p.hp).toBe(night.p.maxHp);
    const could = night.limit();
    night.give('handsledge');
    expect(night.limit()).toBe(could + 30);
    does(night, 'drop the hand sledge');
    expect(night.p.inv.handsledge).toBe(1);
  });

  it('are named to whoever comes into them, once', () => {
    const land = countryAt(content, one('iceship').X, one('iceship').Y)!;
    const sim = game();
    sim.enterRoom(wildId(one('iceship').X, one('iceship').Y), 160, 150);
    const notes = (s: Sim): string => JSON.stringify(s.drain());
    expect(notes(sim)).toContain(land.into);
    sim.enterRoom(wildId(one('iceship').X - 1, one('iceship').Y), 160, 150);
    expect(notes(sim)).not.toContain(land.into);
  });
});
