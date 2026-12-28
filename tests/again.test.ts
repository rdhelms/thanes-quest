// The second one of a thing (src/engine/again.ts), and right ideas taken as they were meant (src/engine/sense.ts).

import { describe, expect, it } from 'vitest';
import '../src/game/all';
import { houseWay } from '../src/engine/again';
import { hitEnemy, hostile } from '../src/engine/combat';
import { kindAt, roomOf, wildId } from '../src/engine/frontier';
import { greatAt, greatSpot } from '../src/engine/greats';
import { Sim } from '../src/engine/sim';
import type { ActorState, ThingDef } from '../src/engine/types';
import { nearestUnder, vaultRoomId } from '../src/engine/vaults';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { again } from '../src/game/data/again';
import { sense } from '../src/game/data/sense';
import { game, says } from './helpers';

const REACH = 16;
const cells = (kind: string): [number, number][] => {
  const out: [number, number][] = [];
  for (let y = -REACH; y <= REACH; y++) for (let x = -REACH; x <= REACH; x++) if (kindAt(content, x, y) === kind && !greatAt(content, x, y)) out.push([x, y]);
  return out.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
};
const thing = (sim: Sim, id: string): ThingDef => sim.room.things!.find((t) => t.id === id)!;
const beside = (room: string, id: string): Sim => {
  const sim = game(room);
  sim.rs.actors = [];
  const t = thing(sim, id);
  [sim.p.x, sim.p.y] = [t.x, t.y + 8];
  return sim;
};
const type = (sim: Sim, line: string): string => {
  sim.step([{ t: 'say', line }]);
  return sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ');
};

describe('camps', () => {
  const camps = cells('camp').map(([x, y]) => ({ x, y, lot: roomOf(content, wildId(x, y))!.things!.find((t) => t.id === 'lot') })).filter((c) => c.lot);

  it('are lived in one way and another, and not the same way twice running', () => {
    expect(new Set(camps.map((c) => c.lot!.look)).size).toBe(again.camps.length);
    // The nearest camp to any of them is seldom its double.
    const doubles = camps.filter((a) => {
      const near = camps.filter((b) => b !== a).reduce((m, b) => (Math.hypot(b.x - a.x, b.y - a.y) < Math.hypot(m.x - a.x, m.y - a.y) ? b : m));
      return near.lot!.look === a.lot!.look;
    });
    expect(doubles.length / camps.length).toBeLessThan(0.15);
  });

  it('have something put by in them, to be had by the line its button sends, and once', () => {
    for (const way of again.camps) {
      const at = camps.find((c) => c.lot!.look === way!.lot!.look)!;
      const sim = beside(wildId(at.x, at.y), 'lot');
      const had = JSON.stringify([sim.p.inv, sim.p.gold]);
      expect(type(sim, at.lot!.try![0])).toContain(way!.lot!.had);
      const now = JSON.stringify([sim.p.inv, sim.p.gold]);
      expect(now).not.toBe(had);
      expect(type(sim, at.lot!.try![0])).toContain(way!.lot!.left);
      expect(JSON.stringify([sim.p.inv, sim.p.gold])).toBe(now);
      expect(type(beside(wildId(at.x, at.y), 'lot'), 'take the loot')).toContain(way!.lot!.had);
    }
  });

  it('are not gone through under the noses of whoever is in them', () => {
    const at = camps.find((c) => c.lot!.nouns.includes('cart'))!;
    const sim = game(wildId(at.x, at.y));
    [sim.p.x, sim.p.y] = [at.lot!.x, at.lot!.y + 8];
    expect(sim.rs.actors.some((a) => hostile(sim, a))).toBe(true);
    expect(type(sim, 'open the sacks')).toContain(again.watched);
  });

  it('are struck, all of it, by whoever claims the place', () => {
    const own = camps.find((c) => roomOf(content, wildId(c.x, c.y))!.things!.some((t) => t.id === 'outpost') && !c.lot!.nouns.includes('trollheap'))!;
    const sim = game(wildId(own.x, own.y));
    sim.state.flags[`post.${wildId(own.x, own.y)}`] = true;
    expect(sim.things().some((t) => t.id === 'lot')).toBe(false);
  });
});

describe('an empty house', () => {
  it('was left in its own way, and looks it', () => {
    const seen = new Set<string>();
    for (const [x, y] of cells('steading')) {
      const id = `home_${x}_${y}`;
      const how = houseWay(content, x, y);
      const room = roomOf(content, id);
      if (!how || !room || !JSON.stringify(room.lookParts).includes(how.left)) continue;
      const sim = game(id);
      if (how.bed) expect(type(sim, 'look at the bed'), id).toContain(how.bed.look);
      if (how.pegs) expect(type(sim, 'look at the pegs'), id).toContain(how.pegs.look);
      for (const t of how.things ?? []) expect(sim.things().some((o) => o.id === t.id), id).toBe(true);
      seen.add(again.houses.find((h) => h && how.left.startsWith(h.left))!.left);
    }
    expect(seen.size).toBe(again.houses.filter(Boolean).length);
  });
});

describe('a ring of stones', () => {
  it('gives up something of its own at noon, once', () => {
    const got = new Set<string>();
    for (const [x, y] of cells('shrine')) {
      const room = roomOf(content, wildId(x, y))!;
      if (!room.things!.some((t) => t.id === 'shrine')) continue;
      const sim = beside(wildId(x, y), 'shrine');
      sim.teach('word:sol');
      const had = JSON.stringify([sim.p.inv, sim.p.gold]);
      const first = type(sim, 'sol');
      const noon = again.rings.noon.find((n) => first.includes(n.say))!;
      expect(noon, wildId(x, y)).toBeTruthy();
      expect(JSON.stringify([sim.p.inv, sim.p.gold])).not.toBe(had);
      got.add(noon.say);
      sim.p.cd = {};
      expect(type(sim, 'sol')).toContain(again.rings.after);
    }
    expect(got.size).toBe(again.rings.noon.length);
  });

  it('says what is cut on it, by any name, and puts that on the map', () => {
    const at = cells('shrine').find(([x, y]) => roomOf(content, wildId(x, y))!.things!.some((t) => t.id === 'shrine'))!;
    for (const line of ['read the runes', 'read the stones', 'read the marks']) {
      const sim = beside(wildId(...at), 'shrine');
      expect(type(sim, line)).toContain(content.land!.words.say.marked);
      expect(Object.keys(sim.state.flags).some((k) => k.startsWith('far.'))).toBe(true);
      expect(type(sim, line)).toContain(again.rings.known);
    }
  });
});

describe('the white hart', () => {
  const meet = (flags: Record<string, boolean>): Sim => {
    const sim = game('wild_3_5', 160, 140);
    Object.assign(sim.state.flags, flags);
    sim.rs.actors = [];
    sim.spawn('whitehart', 200, 140);
    return sim;
  };
  it('knows whoever bowed to it another day', () => {
    const first = meet({});
    expect(type(first, 'bow to the hart')).toContain('the great head goes down');
    expect(type(first, 'bow to the hart')).toContain('You bow again');
    const known = meet({ 'hart.bowed': true, 'dawned.hart.bowed': true });
    expect(type(known, 'look around')).toContain('sees who it is');
    expect(type(known, 'bow to the hart')).toContain('old antler');
    expect(known.p.inv.shedantler).toBe(1);
    expect(type(known, 'bow to the hart')).toContain('better at this');
    expect(known.p.inv.shedantler).toBe(1);
  });
  it('is the only one', () => {
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++)
      for (const s of roomOf(content, wildId(x, y))?.spawns ?? []) if (s.kind === 'whitehart') expect(s.if).toContainEqual({ not: { flag: 'hart.killed' } });
  });
});

describe('the Walking Forge', () => {
  const lair = (): { sim: Sim; a: ActorState } => {
    const { x, y, plan } = nearestUnder(content, (p) => p.rooms.includes('heart'), 40)!;
    const sim = game(vaultRoomId(x, y, plan.rooms.indexOf('heart')), 180, 140);
    for (const id of Object.keys(content.spells)) sim.teach(id);
    sim.p.maxMp = sim.p.mp = 100;
    const a = sim.rs.actors.find((o) => o.ref === 'greatclinker')!;
    sim.rs.actors = [a];
    return { sim, a };
  };
  const moves = content.fight!.tempers.greatclinker.moves!;

  it('has its fire put out by frost, through the door it breathes in at, and not through the bars', () => {
    const { sim, a } = lair();
    const mp = sim.p.mp;
    expect(type(sim, 'cast frost into its chest')).toContain(sense.furnace.shut);
    expect(sim.p.mp).toBe(mp);
    a.ai.mv = moves.findIndex((m) => m.id === 'forgeblast');
    a.ai.atk = 20;
    a.ai.wind = 20;
    const hp = a.hp;
    expect(type(sim, 'cast frost into its chest')).toContain(sense.furnace.in);
    expect(a.hp).toBeLessThan(hp);
    expect(a.ai.open).toBeGreaterThan(40);
  });

  it('is a forge ever after', () => {
    const { sim, a } = lair();
    const id = sim.state.room;
    hitEnemy(sim, a, 1e4, 'sorcery');
    for (let i = 0; i < 300; i++) sim.step([]);
    expect(sim.rs.actors).toContain(a);
    sim.enterRoom('village', 160, 140);
    sim.enterRoom(id, 160, 140);
    const kept = new Sim(content, { seed: 1, behaviours, saved: JSON.parse(JSON.stringify(sim.state)) });
    for (const s of [sim, kept]) expect(s.rs.actors.filter((o) => o.ref === 'greatclinker').map((o) => o.act)).toEqual(['dead']);
  });
});

describe('a burning hill', () => {
  const at = ((): [number, number] => {
    for (let r = 8; r < 40; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && greatAt(content, x, y)?.id === 'kettle') return [x, y];
    throw new Error('no such hill');
  })();
  const under = (): Sim => {
    const sim = game(wildId(...at));
    sim.rs.actors = [];
    const [x, y] = greatSpot(greatAt(content, ...at)!);
    [sim.p.x, sim.p.y] = [x + (x < 160 ? 30 : -30), y + 14];
    sim.teach('frost');
    sim.p.maxMp = sim.p.mp = 100;
    return sim;
  };
  it('can be climbed in cold boots', () => {
    const sim = under();
    expect(type(sim, 'climb the hill')).toContain('Your boots start to smoke');
    expect(type(sim, 'cast frost on my boots')).toContain(sense.hill.cooled);
    expect(type(sim, 'climb the hill')).toContain(sense.hill.rim);
    expect(sim.p.inv.blackglass).toBe(3);
  });
  it('is somewhere to lie down', () => {
    expect(type(under(), 'sleep')).toContain(sense.rest.day);
    const late = under();
    late.state.tick = 6800;
    expect(type(late, 'sleep')).toContain(sense.rest.night);
    expect(late.daylight()).toBeGreaterThan(0.3);
  });
});

describe('a slab', () => {
  it('is levered by anybody who asks for a lever', () => {
    const [x, y] = cells('open').concat(cells('pines')).find(([a, b]) => roomOf(content, wildId(a, b))!.things!.some((t) => t.id === 'barrow'))!;
    for (const line of ['lever the slab open', 'prise open the slab', 'use a pole as a lever', 'pry the slab']) {
      const sim = beside(wildId(x, y), 'barrow');
      sim.give('hatchet');
      sim.state.flags[`vault_${x}_${y}.found`] = true;
      expect(type(sim, line), line).toContain('pine pole');
      expect(sim.state.flags[`vault_${x}_${y}.open`]).toBe(true);
    }
  });
});

it('picks up its own pack, wherever it was let fall', () => {
  const sim = game('village', 160, 150);
  sim.rs.actors = [];
  sim.give('potion', 2);
  type(sim, 'drop pack');
  expect(sim.p.inv.potion ?? 0).toBe(0);
  expect(says([])).toEqual([]);
  type(sim, 'pick up pack');
  expect(sim.p.inv.potion).toBe(2);
});
