import { describe, expect, it } from 'vitest';
import { hostile } from '../src/engine/combat';
import { homes, kindAt, roomOf, wildId } from '../src/engine/frontier';
import type { Sim } from '../src/engine/sim';
import { DAY_LENGTH } from '../src/engine/sim';
import { herdOf, phaseAt, snareState } from '../src/engine/wildlife';
import { content } from '../src/game/content';
import { game, offered, played, type } from './helpers';

// What lives wild and is nobody's foe: herds that keep two places and walk between them at their
// own hours; hares, ptarmigan, foxes and ravens, each with habits; and what can be done about it:
// watched, followed, held with ISKA and taken, snared, fished for under the ice, cooked and sold.

const w = content.wildlife!;
const R = 4;
const cells = (): [number, number][] => {
  const out: [number, number][] = [];
  for (let x = -R; x <= R; x++) for (let y = -R; y <= R; y++) if (roomOf(content, wildId(x, y))) out.push([x, y]);
  return out;
};
/** Long enough for whatever was asked to be walked to and done. */
const awhile = (): (() => boolean) => {
  let n = 0;
  return () => ++n > 200;
};
const habit = (sim: Sim) => sim.rs.actors.filter((a) => content.enemies[a.ref]?.habit && a.act !== 'dead' && !a.ai.gone);
/** The first tick on or after `from` at which the day has reached `ph`. */
const at = (ph: number, from = DAY_LENGTH * 2): number => {
  for (let t = from; ; t += 10) if (Math.abs(phaseAt(t) - ph) < 0.002) return t;
};
/** A game at a given hour, dropped into a place, in fair weather (the weather's own tests are in weather.test.ts). */
const when = (ph: number, room: string, x = 160, y = 150): Sim => {
  const sim = game();
  sim.state.tick = at(ph);
  sim.state.flags['sky.is'] = 'clear';
  sim.enterRoom(room, x, y);
  sim.drain();
  return sim;
};
const herds = cells().map(([x, y]) => ({ x, y, h: herdOf(content, x, y) })).filter((c) => c.h && roomOf(content, wildId(c.x, c.y))!.spawns?.some((s) => s.id.includes(':herd')));
const kindIn = (kind: string) => cells().map(([x, y]) => wildId(x, y)).filter((id) => roomOf(content, id)!.spawns?.some((s) => s.kind === kind));

describe('herds', () => {
  it('feed in the open by day and lie up in the trees next door by night', () => {
    expect(herds.length).toBeGreaterThan(1);
    for (const { x, y, h } of herds.slice(0, 3)) {
      const feed = wildId(x, y);
      const lie = wildId(...h!.lie);
      expect(roomOf(content, lie)!.spawns!.some((s) => s.herd === feed), `${feed} -> ${lie}`).toBe(true);
      // By day, at the feeding ground, and not where they lie up.
      expect(habit(when(0.3, feed, 300, 150)).some((a) => a.ref === 'deer'), feed).toBe(true);
      expect(habit(when(0.3, lie, 300, 150)).some((a) => a.ref === 'deer' && roomOf(content, lie)!.spawns!.find((s) => s.id === a.id)?.herd === feed), lie).toBe(false);
      // By night, the other way round, and lying down.
      const night = when(0.8, lie, 300, 150);
      const lying = habit(night).filter((a) => a.ref === 'deer');
      expect(lying.length, lie).toBeGreaterThan(0);
      night.step();
      for (let i = 0; i < 10; i++) night.step();
      expect(lying.every((a) => a.act === 'sit')).toBe(true);
      expect(habit(when(0.8, feed, 300, 150)).some((a) => a.ref === 'deer' && a.id.includes(':herd'))).toBe(false);
    }
  });

  it('walk off toward where they lie up as the light goes, and can be followed there', () => {
    const { x, y, h } = herds[0];
    const feed = wildId(x, y);
    const sim = when(0.595, feed, 300, 150);
    const deer = habit(sim).filter((a) => a.ref === 'deer');
    expect(deer.length).toBeGreaterThan(0);
    for (let i = 0; i < 900 && habit(sim).some((a) => a.ref === 'deer'); i++) sim.step();
    expect(habit(sim).some((a) => a.ref === 'deer')).toBe(false);
    // The trodden way leads after them.
    if (roomOf(content, feed)!.things!.some((t) => t.id === 'herdway')) {
      expect(type(sim, 'look at the tracks').join(' ')).toMatch(/trodden way/);
      played(sim, 'follow the tracks', () => sim.state.room !== feed);
      expect(sim.state.room).toBe(wildId(...h!.lie));
    }
  });

  it('are watched to learn where they go, and then that can be asked anywhere', () => {
    const { x, y, h } = herds[0];
    const sim = when(0.3, wildId(x, y), 300, 150);
    expect(type(sim, 'where do the deer sleep').join(' ')).toMatch(/watch/i);
    expect(offered(sim)).toContain('watch deer');
    const said = type(sim, 'watch the deer').join(' ');
    expect(said).toContain(content.frontier && roomOf(content, wildId(...h!.lie))!.name);
    sim.enterRoom(wildId(0, 0), 160, 150);
    expect(type(sim, 'where do the deer sleep').join(' ')).toContain(roomOf(content, wildId(...h!.lie))!.name);
    expect(type(sim, 'journal').join(' ') + sim.drain().length).toBeDefined();
  });
});

describe('the animals', () => {
  it('are never anybody\'s foe, however near anybody comes, by day or by night', () => {
    for (const ph of [0.3, 0.8]) {
      for (const id of cells().slice(0, 40).map(([x, y]) => wildId(x, y))) {
        const sim = when(ph, id, 160, 150);
        for (let i = 0; i < 120; i++) {
          const near = habit(sim)[0];
          if (near) [sim.p.x, sim.p.y] = [near.x + 6, near.y];
          sim.step();
          for (const a of habit(sim)) expect(hostile(sim, a), `${a.ref} at ${id}`).toBe(false);
        }
      }
    }
  });

  it('take fright at anybody walking near, and less at somebody standing still', () => {
    const id = kindIn('ptarmigan')[0];
    const sim = when(0.3, id, 300, 150);
    for (let i = 0; i < 40; i++) sim.step();
    const bird = habit(sim).find((a) => a.ref === 'ptarmigan')!;
    // Standing still, just inside the distance that would put them up for a walker.
    const flock = habit(sim).filter((a) => a.ref === 'ptarmigan');
    [sim.p.x, sim.p.y] = [Math.max(...flock.map((a) => a.x)) + 36, bird.y];
    for (let i = 0; i < 20; i++) sim.step();
    expect(flock.every((a) => (a.ai.mode ?? 0) === 0)).toBe(true);
    // A step toward them, and up they go, all of them.
    for (let i = 0; i < 6; i++) sim.step([{ t: 'move', dx: -1, dy: 0 }]);
    for (let i = 0; i < 20; i++) sim.step();
    expect(habit(sim).filter((a) => a.ref === 'ptarmigan').every((a) => (a.ai.alt ?? 0) > 0 || a.ai.gone)).toBe(true);
  });

  it('are held by ISKA, and one held can be taken up by hand; the rest go', () => {
    const id = kindIn('ptarmigan')[0];
    const sim = when(0.3, id, 300, 150);
    sim.teach('word:iska');
    for (let i = 0; i < 40; i++) sim.step();
    type(sim, 'iska');
    const birds = habit(sim).filter((a) => a.ref === 'ptarmigan');
    expect(birds.every((a) => (a.ai.frozen ?? 0) > 0)).toBe(true);
    expect(type(sim, 'look').join(' ')).toMatch(/still as carvings|not moving them/);
    expect(offered(sim)).toContain('take ptarmigan');
    played(sim, 'take ptarmigan', () => sim.p.inv.ptarmigan > 0);
    expect(sim.p.inv.ptarmigan).toBe(1);
    for (let i = 0; i < 40; i++) sim.step();
    expect(habit(sim).filter((a) => a.ref === 'ptarmigan').every((a) => !(a.ai.frozen > 0))).toBe(true);
  });

  it('include foxes that hunt the hares, whether or not anybody is watching', () => {
    const foxes = kindIn('fox').filter((r) => roomOf(content, r)!.spawns!.some((s) => s.kind === 'hare'));
    let caught = 0;
    for (const id of foxes.slice(0, 4)) {
      const sim = when(0.7, id, 300, 200);
      const hares = () => habit(sim).filter((a) => a.ref === 'hare').length;
      const n = hares();
      for (let i = 0; i < 1500; i++) sim.step();
      if (hares() < n && sim.rs.dead.some((d) => d.includes(':hare'))) caught++;
    }
    expect(caught).toBeGreaterThan(0);
  });

  it('bring ravens over a kill by day, seen from next door', () => {
    const kill = cells().find(([x, y]) => roomOf(content, wildId(x, y))!.things?.some((t) => t.id === 'kill') && roomOf(content, wildId(x, y))!.spawns!.some((s) => s.kind === 'raven'))!;
    const [x, y] = kill;
    const next = ([[x - 1, y, 'east'], [x + 1, y, 'west'], [x, y - 1, 'south'], [x, y + 1, 'north']] as [number, number, string][]).find(([a, b]) => roomOf(content, wildId(a, b)) && kindIn('raven').indexOf(wildId(a, b)) < 0)!;
    const ravens = (way: string) => new RegExp(content.wildlife!.signs.ravens.map((s) => s.replace('%w', way)).join('|'));
    const sim = when(0.3, wildId(next[0], next[1]));
    expect(type(sim, 'look').join(' ')).toMatch(ravens(next[2]));
    const night = when(0.8, wildId(next[0], next[1]));
    expect(type(night, 'look').join(' ')).not.toMatch(ravens('.*'));
  });
});

describe('snares', () => {
  const home = homes(content);
  const hareCell = kindIn('hare').find((id) => !Object.values(home).some(([x, y]) => wildId(x, y) === id))!;

  it('are bought from Brekka, set on a run, left through a night, and seen to', () => {
    const [bx, by] = home.brekka;
    const sim = when(0.3, wildId(bx, by), 160, 150);
    const brekka = sim.rs.actors.find((a) => a.ref === 'brekka')!;
    [sim.p.x, sim.p.y] = [brekka.x + 20, brekka.y];
    sim.p.gold = 10;
    expect(type(sim, 'buy a snare').join(' ')).toMatch(/Two silver/);
    expect(sim.p.inv.snare).toBe(1);
    expect(sim.p.gold).toBe(8);
    sim.enterRoom(hareCell, 160, 150);
    expect(offered(sim)).toContain('set a snare');
    played(sim, 'set a snare', () => !sim.p.inv.snare);
    expect(snareState(sim)).toBe('wait');
    expect(played(sim, 'check the snare', awhile())).toMatch(/Nothing in it yet/);
    // Through a night, and back.
    sim.enterRoom(wildId(0, 0), 160, 150);
    sim.state.tick = at(0.1, sim.state.tick + 100);
    sim.enterRoom(hareCell, 160, 150);
    expect(['hare', 'robbed', 'empty']).toContain(snareState(sim));
    expect(offered(sim)).toContain('check the snare');
    const said = played(sim, 'check the snare', () => sim.p.inv.snare > 0);
    expect(sim.p.inv.snare).toBe(1);
    expect(said).toMatch(/snare/);
  });

  it('take hares far more often than not', () => {
    let got = 0;
    for (let k = 0; k < 10; k++) {
      const sim = when(0.2 + k * 0.03, hareCell, 160, 150);
      sim.give('snare');
      played(sim, 'set a snare', () => !sim.p.inv.snare);
      sim.enterRoom(wildId(0, 0), 160, 150);
      sim.state.tick = at(0.1, sim.state.tick + 100);
      sim.enterRoom(hareCell, 160, 150);
      if (snareState(sim) === 'hare') got++;
    }
    expect(got).toBeGreaterThan(4);
  });
});

describe('fishing', () => {
  const mere = cells().filter(([x, y]) => kindAt(content, x, y) === 'mere').map(([x, y]) => wildId(x, y)).find((id) => roomOf(content, id)!.things?.some((t) => t.id === 'hole'))!;

  it('wants a hole cut in the ice, a hook and line, and an hour at a time; fewer bite the more are taken', () => {
    const sim = when(0.2, mere, 160, 150);
    expect(type(sim, 'fish').join(' ')).toMatch(/through the ice first/);
    expect(type(sim, 'cut a hole in the ice').join(' ')).toMatch(/hatchet/);
    sim.give('hatchet');
    // (Not offered to somebody with no line to put down it, though it can be done.)
    expect(offered(sim)).not.toContain('cut a hole in the ice');
    played(sim, 'cut a hole in the ice', () => !!sim.state.flags[`hole.${mere}`]);
    expect(Number(sim.state.flags[`hole.${mere}`])).toBeGreaterThan(sim.state.tick);
    expect(type(sim, 'fish').join(' ')).toMatch(/hook and line/);
    sim.give('tackle');
    const t0 = sim.state.tick;
    let fish = 0;
    for (let k = 0; k < 8; k++) {
      const t = sim.state.tick;
      played(sim, 'fish', () => sim.state.tick - t >= w.fish.hour);
      fish = sim.p.inv.char ?? 0;
    }
    expect(sim.state.tick - t0).toBeGreaterThan(8 * w.fish.hour);
    expect(fish).toBeGreaterThan(0);
    expect(fish).toBeLessThan(5);
  });

  it('can be begun with VETH, and ISKA shuts the hole again', () => {
    const sim = when(0.2, mere, 160, 150);
    sim.teach('word:veth');
    sim.teach('word:iska');
    // Said anywhere on the mere, it only booms; said over the deep water, it breaks through.
    expect(type(sim, 'veth').join(' ')).toMatch(/^VETH\./);
    expect(Number(sim.state.flags[`hole.${mere}`] ?? 0)).toBeLessThanOrEqual(sim.state.tick);
    sim.p.cd['word:veth'] = 0;
    sim.give('tackle');
    expect(offered(sim)).toContain('cut a hole in the ice');
    expect(played(sim, 'cut a hole in the ice', () => !!sim.state.flags[`hole.${mere}`])).toMatch(/Black water/);
    expect(Number(sim.state.flags[`hole.${mere}`])).toBeGreaterThan(sim.state.tick);
    expect(type(sim, 'iska').join(' ')).toMatch(/ice again/);
    expect(Number(sim.state.flags[`hole.${mere}`])).toBeLessThanOrEqual(sim.state.tick);
  });
});

describe('what the country gives', () => {
  it('is cooked at a fire for more good, and eaten cold without one', () => {
    const plain = (r: ReturnType<typeof roomOf>): boolean => !r!.spawns?.some((s) => !content.enemies[s.kind]?.habit) && !r!.rules?.some((x) => [x.on ?? []].flat().some((o) => o.startsWith('light')));
    const [px, py] = cells().find(([x, y]) => kindAt(content, x, y) === 'pines' && plain(roomOf(content, wildId(x, y))))!;
    const sim = when(0.2, wildId(px, py), 160, 150);
    sim.give('hare');
    sim.p.hp = 10;
    expect(type(sim, 'cook the hare').join(' ')).toMatch(/fire/);
    sim.give('flint');
    const lit = played(sim, 'light hearth', awhile());
    expect(offered(sim), lit).toContain('cook');
    const hp = sim.p.hp;
    type(sim, 'cook the hare');
    expect(sim.p.hp).toBeCloseTo(hp + 12, 0);
    expect(sim.p.inv.hare ?? 0).toBe(0);
  });

  it('is bought by the people who live out there, each in their own way; Brekka will not take hare', () => {
    const home = homes(content);
    const sell = (who: string, item: string): [string, number] => {
      const [x, y] = home[who];
      const sim = when(0.3, wildId(x, y));
      const them = sim.rs.actors.find((a) => a.ref === who)!;
      [sim.p.x, sim.p.y] = [them.x + 20, them.y];
      sim.give(item);
      const g = sim.p.gold;
      return [type(sim, `sell ${item}`).join(' '), sim.p.gold - g];
    };
    expect(sell('brekka', 'hare')).toEqual([expect.stringMatching(/Halla/), 0]);
    expect(sell('brekka', 'foxpelt')[1]).toBe(3);
    expect(sell('ivar', 'hare')[1]).toBe(1);
    expect(sell('runa', 'char')[1]).toBe(2);
    // A fox pelt, offered as "a pelt" with no wolf pelt to hand, is the fox pelt.
    const [x, y] = home.ivar;
    const sim = when(0.3, wildId(x, y));
    const ivar = sim.rs.actors.find((a) => a.ref === 'ivar')!;
    [sim.p.x, sim.p.y] = [ivar.x + 20, ivar.y];
    sim.give('foxpelt');
    expect(type(sim, 'sell pelt').join(' ')).toMatch(/Three silver/);
  });
});
