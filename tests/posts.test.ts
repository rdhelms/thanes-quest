// Outposts: a camp of the far country's, claimed and built up a piece at a time, and what each piece is for.

import { describe, expect, it } from 'vitest';
import './whole';
import { hostile } from '../src/engine/combat';
import { command } from '../src/engine/commands';
import { cleared } from '../src/engine/foes';
import { chart } from '../src/engine/atlas';
import { bandOf, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { greatAt } from '../src/engine/greats';
import { homeId } from '../src/engine/home';
import { journey, journeyBar, journeyTime } from '../src/engine/journey';
import { lookAt, siteAt } from '../src/engine/outposts';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { blockedEdges, canReach, reachable } from '../src/engine/walk';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, offered, played, type } from './helpers';

const D = content.frontier!.posts!;
const PIECES = ['hall', 'wall', 'tower', 'stall', 'work'];
/** Every place there could be one, near enough in to be looked at one by one. */
const sites = ((): string[] => {
  const out: string[] = [];
  for (let y = -16; y <= 16; y++) for (let x = -16; x <= 16; x++) if (siteAt(content, x, y)) out.push(wildId(x, y));
  return out;
})();
const fort = (id: string): boolean => !!greatAt(content, ...parseWild(id)!);
const camps = sites.filter((id) => !fort(id));
const ofLook = (look: string): string => {
  for (let r = 7; r < 32; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (Math.max(Math.abs(x), Math.abs(y)) === r && siteAt(content, x, y) && !fort(wildId(x, y)) && lookAt(content, x, y) === look) return wildId(x, y);
  throw new Error(look);
};

/** Standing in one, on a clear morning, with nobody else there. */
function at(id: string, sim = game(id, 160, 150)): Sim {
  if (sim.state.room !== id) sim.enterRoom(id, 160, 150);
  sim.state.flags['sky.is'] = 'clear';
  sim.state.tick += Math.round(DAY_LENGTH * 0.3);
  for (const a of sim.rs.actors) if (hostile(sim, a)) a.act = 'dead';
  if (fort(id)) sim.state.flags[`fort.${id}`] = true;
  cleared(sim);
  sim.rs.actors = [];
  sim.drain();
  return sim;
}
const stuff = (sim: Sim): void => void Object.assign(sim.p.inv, { firewood: 30, nails: 6, pelt: 4, cloth: 3, heartwood: 2, feather: 2, shedantler: 3, blackglass: 3, flint: 1 });
/** Claimed, with these pieces up. */
function held(id: string, pieces: string[], sim = at(id)): Sim {
  sim.state.flags[`post.${id}`] ??= 1;
  sim.state.flags[`house.${id}.name`] ??= `Post ${id.replace(/\W|wild/g, '').length}`;
  for (const p of pieces) sim.state.flags[`post.${id}.${p}`] = 2;
  if (pieces.includes('hall')) (sim.state.flags[`house.${id}.mine`] = true), (sim.state.flags[`house.${id}.done.roof`] = true);
  if (pieces.includes('stall')) (sim.state.flags[`post.${id}.box`] = 20), (sim.state.flags[`post.${id}.at`] = sim.state.tick), (sim.state.flags['outpost.stall'] = true);
  return sim;
}
const say = (sim: Sim, line: string): string => type(sim, line).join(' ');

describe('outposts', () => {
  it('can be made of a good many camps, and never leave anywhere that cannot be got to', () => {
    expect(camps.length).toBeGreaterThan(25);
    for (const id of sites) {
      const sim = new Sim(content, { behaviours });
      sim.state.flags[`post.${id}`] = 1;
      sim.state.flags[`fort.${id}`] = true;
      for (const n of [0, 1, 2]) {
        for (const p of PIECES) if (n) sim.state.flags[`post.${id}.${p}`] = n;
        sim.enterRoom(id, 160, 160);
        const def = roomOf(content, id)!;
        const seen = reachable(sim.scene(), Math.round(sim.p.x), Math.round(sim.p.y));
        expect(blockedEdges(seen, def.scene.walkTop, Object.keys(def.exits ?? {}).join('')), `${id} ${n}`).toEqual([]);
        for (const t of sim.things()) expect(canReach(seen, t.x, t.y, t.reach ?? 30), `${id} ${n} ${t.id}`).toBe(true);
        if (n === 2) for (const d of def.doors!) expect(canReach(seen, (d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2, 4), id).toBe(true);
      }
    }
  });

  it('are claimed only once nobody is there, and then nobody comes back', () => {
    const id = camps.find((x) => roomOf(content, x)!.spawns!.length > 1)!;
    const sim = game(id, 160, 160);
    expect(sim.rs.actors.some((a) => hostile(sim, a))).toBe(true);
    expect(offered(sim)).not.toContain('claim the camp');
    expect(say(sim, 'claim the camp')).toBe(D.words.held);
    at(id, sim);
    expect(offered(sim)).toContain('claim the camp');
    expect(say(sim, 'claim the camp')).toContain(D.words.claimed);
    expect(offered(sim)).toContain('build up the outpost');
    expect(sim.things().some((t) => t.id === 'tents')).toBe(false);
    expect(chart(content, sim.state.flags, id).find((c) => c.here)).toMatchObject({ mark: 'post', named: true, name: D.names[lookAt(content, ...parseWild(id)!)][0] });
    sim.state.tick += DAY_LENGTH * 20;
    sim.enterRoom('village', 160, 140);
    expect(journeyBar(sim, id)).toBe(sim.text('journeyWall'));
    sim.enterRoom(id, 160, 150);
    expect(sim.rs.actors.filter((a) => hostile(sim, a))).toEqual([]);
    expect(sim.scene().flames.length).toBeGreaterThan(0);
    expect(say(sim, 'call it wolf corner')).toContain('Wolf Corner');
    expect(sim.placeName()).toBe('Wolf Corner');
  });

  it('say that they could be claimed, the first time one is come to empty, and only then', () => {
    const sim = game(camps[0], 160, 150);
    expect(sim.state.flags['outpost.tip']).toBeUndefined();
    const from = sim.mark();
    for (const a of sim.rs.actors) if (hostile(sim, a)) a.act = 'dead';
    cleared(sim);
    const told = (): boolean => sim.since(from).some((e) => e.t === 'note' && e.text === D.words.tip);
    expect(told()).toBe(true);
    sim.drain();
    sim.enterRoom(camps[1], 160, 150);
    for (const a of sim.rs.actors) if (hostile(sim, a)) a.act = 'dead';
    cleared(sim);
    expect(sim.drain().some((e) => e.t === 'note' && e.text === D.words.tip)).toBe(false);
  });

  it('cannot be made at home, or under a cliff', () => {
    const camp = (r0: number, r1: number, no: boolean): string => {
      for (let y = -r1; y <= r1; y++) for (let x = -r1; x <= r1; x++) if (Math.max(Math.abs(x), Math.abs(y)) >= r0 && roomOf(content, wildId(x, y))?.mark === 'camp' && siteAt(content, x, y) !== no && !roomOf(content, wildId(x, y))!.name.startsWith('The Kettle')) return wildId(x, y);
      throw new Error('no camp');
    };
    expect(say(at(camp(3, 5, true)), 'claim the camp')).toBe(D.words.tooNear);
    expect(say(at(camp(10, 10, true)), 'claim the camp')).toBe(D.words.noPlace);
  });

  it('are built a piece at a time, out of what is carried, and remember what has been put in', () => {
    for (const look of ['tall', 'broken', 'bare', 'black']) {
      const id = ofLook(look);
      const sim = at(id);
      expect(say(sim, 'build a house')).toBe(D.words.first);
      say(sim, 'claim the camp');
      sim.p.inv = { firewood: 3 };
      expect(say(sim, 'build the house')).toContain('Still wanted');
      expect(sim.p.inv.firewood ?? 0).toBe(0);
      expect(sim.state.flags[`post.${id}.hall`]).toBe(1);
      expect(say(sim, 'build the house')).toContain(D.words.nothing);
      stuff(sim);
      sim.p.gold = 50;
      for (const x of [...D.pieces, D.works[look]]) {
        const had = { ...sim.p.inv };
        expect(say(sim, `build ${x.named}`), `${look} ${x.id}`).toContain(x.done);
        for (const [item, n] of Object.entries(x.of)) expect(had[item] - (sim.p.inv[item] ?? 0), `${x.id} ${item}`).toBe(x.id === 'hall' && item === 'firewood' ? n - 3 : n);
      }
      expect(sim.p.gold).toBe(30);
      expect(offered(sim)).not.toContain('build up the outpost');
      expect(say(sim, 'build up the outpost')).toBe(D.words.all);
    }
  });

  it('put up what could be built as a list, with what each still wants', () => {
    const sim = held(camps[0], []);
    sim.p.inv = { firewood: 6, nails: 2 };
    const from = sim.mark();
    command(sim, 'build something here');
    const list = sim.since(from).find((e) => e.t === 'choose');
    expect(list?.t === 'choose' && list.rows.map((r) => r.label).filter((l) => l.endsWith(' *'))).toEqual(['A wall *', 'A lookout *']);
  });

  it('have a house like any other of the player\'s own', () => {
    const sim = held(camps[0], ['hall', 'wall']);
    stuff(sim);
    sim.p.x = 160;
    played(sim, 'go inside', () => sim.state.room.startsWith('home_'));
    expect(sim.state.room).toBe(homeId(...parseWild(camps[0])!));
    say(sim, 'light the fire');
    sim.p.hp = 5;
    expect(say(sim, 'sleep')).toContain('roof of your own');
    expect(sim.p.hp).toBe(sim.p.maxHp);
    say(sim, 'go out');
    expect(sim.state.room).toBe(camps[0]);
  });

  it('are come to in the night where there is no wall, once, after a warning; and never with fighting made gentle', () => {
    const nights = (more: (sim: Sim) => void = () => undefined): string[] => {
      const sim = held(camps[0], ['hall']);
      more(sim);
      return [0, 1, 2, 3].map(() => {
        sim.rs.actors = [];
        sim.enterRoom(homeId(...parseWild(camps[0])!), 160, 130);
        sim.state.flags[`house.${camps[0]}.burns`] = sim.state.tick + 9600;
        sim.p.hp = 3;
        type(sim, 'sleep');
        const foes = sim.rs.actors.filter((a) => hostile(sim, a)).length;
        expect(sim.p.hp).toBe(sim.p.maxHp);
        if (foes) expect(sim.daylight()).toBeLessThan(0.2);
        return sim.state.room === camps[0] ? `raid ${foes}` : 'slept';
      });
    };
    const come = D.raid[bandOf(content, ...parseWild(camps[0])!) - 1].length;
    expect(nights()).toEqual(['slept', `raid ${come}`, 'slept', 'slept']);
    expect(nights((s) => (s.state.flags.gentle = true))).toEqual(['slept', 'slept', 'slept', 'slept']);
    expect(nights((s) => (s.state.flags[`post.${camps[0]}.wall`] = 2))).toEqual(['slept', 'slept', 'slept', 'slept']);
  });

  it('with a wall, are left alone by what hunts round about', () => {
    let tried = 0;
    for (const id of camps) {
      const [x, y] = parseWild(id)!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = wildId(x + dx, y + dy);
        const hunter = roomOf(content, next)?.spawns?.find((s) => s.hunts);
        if (!hunter) continue;
        const sim = held(id, ['wall']);
        sim.enterRoom(next, 160, 150);
        const a = sim.rs.actors.find((q) => q.id === hunter.id);
        if (!a) continue;
        tried++;
        expect(a.ai.post, next).toBeGreaterThan(0);
        delete sim.state.flags[`post.${id}.wall`];
        sim.enterRoom(id, 160, 150);
        sim.enterRoom(next, 160, 150);
        expect(sim.rs.actors.find((q) => q.id === hunter.id)!.ai.post ?? 0, next).toBe(0);
      }
    }
    expect(tried).toBeGreaterThan(2);
  });

  it('see a long way from the lookout, by day', () => {
    const sim = held(camps[0], ['tower']);
    const before = chart(content, sim.state.flags, camps[0]).length;
    played(sim, 'climb the lookout', () => !!sim.state.flags[`spy.${camps[0]}`]);
    expect(chart(content, sim.state.flags, camps[0]).length).toBeGreaterThan(before + 40);
    const night = held(camps[0], ['tower']);
    night.state.tick = Math.round(DAY_LENGTH * 0.8);
    played(night, 'climb the lookout', () => false);
    expect(night.state.flags[`spy.${camps[0]}`]).toBeUndefined();
  });

  it('trade at the stall for what silver there is in the box, and pay double for what comes from another country', () => {
    const id = ofLook('tall');
    const sim = held(id, ['stall']);
    const spot = sim.things().find((t) => t.id === 'outpost.stall')!;
    [sim.p.x, sim.p.y] = [spot.x, spot.y + 8];
    sim.p.gold = 100;
    sim.p.inv = { pelt: 9, blackglass: 1, heartwood: 1 };
    expect(say(sim, 'buy two draughts')).toContain('14 silver');
    expect(sim.p.inv.potion).toBe(2);
    expect(say(sim, 'sell heartwood')).toContain(`${D.sells.heartwood} silver`);
    expect(say(sim, 'sell the black glass')).toContain(`${D.sells.blackglass * 2} silver`);
    // 20 to begin with, 14 for the draughts, less 4 and 8: 22 silver buys five pelts.
    expect(say(sim, 'sell all the pelts')).toContain('5 wolf pelts');
    expect(sim.p.inv.pelt).toBe(4);
    expect(say(sim, 'sell a pelt')).toBe(D.words.boxEmpty);
    sim.state.tick += DAY_LENGTH;
    expect(say(sim, 'sell pelts')).toContain('4 wolf pelts');
    expect(say(sim, 'buy a horse')).toContain('do not bring that');
    expect(say(sim, 'sell everything')).toBe(D.words.notBought);
  });

  it('are ridden between, for silver, wherever there is a stall', () => {
    const [a, b] = [camps[0], ofLook('broken')];
    const sim = held(a, ['stall']);
    held(b, ['stall'], sim);
    sim.state.flags[`house.${b}.name`] = 'Reedholt';
    sim.enterRoom(a, 160, 150);
    sim.p.gold = 100;
    expect(say(sim, 'ride to reedholt')).toContain('Reedholt');
    expect(sim.state.room).toBe(b);
    expect(sim.p.gold).toBeLessThan(100);
    say(sim, 'ride to hollowmere');
    expect(sim.state.room).toBe('village');
    expect(offered(sim)).toContain('ride with a carrier');
    say(sim, 'ride to reedholt');
    expect(sim.state.room).toBe(b);
    sim.p.gold = 0;
    expect(say(sim, 'ride to hollowmere')).toBe(D.words.noSilver);
  });

  it('each have something of their own country\'s, once a day', () => {
    for (const look of ['tall', 'broken', 'bare', 'black']) {
      const id = ofLook(look);
      const sim = held(id, ['work']);
      const use = D.works[look].use!;
      expect(offered(sim).concat(...sim.things().flatMap((t) => sim.triesOf(t))), look).toContain(use.try);
      sim.p.hp = 4;
      const spot = sim.things().find((t) => t.id === 'outpost.work')!;
      [sim.p.x, sim.p.y] = [spot.x, spot.y + 6];
      expect(say(sim, use.try), look).toContain(use.say);
      if (use.gives) expect(sim.p.inv[use.gives[0]]).toBe(use.gives[1]);
      if (use.mends) expect(sim.p.hp).toBe(sim.p.maxHp);
      expect(say(sim, use.try), look).toContain(use.after);
    }
  });

  it('make a journey half as long, behind a reindeer', () => {
    // From a good way off, so that the two are not told in the same words.
    const [hx, hy] = parseWild(camps[0])!;
    const away = (id: string): number => { const [x, y] = parseWild(id)!; return Math.hypot(x - hx, y - hy); };
    const far = camps.filter((id) => bandOf(content, ...parseWild(id)!) === bandOf(content, hx, hy)).sort((a, b) => away(b) - away(a))[0];
    const sim = held(camps[0], []);
    const from = sim.state.tick;
    sim.enterRoom(far, 160, 150);
    sim.rs.actors = [];
    expect(journeyBar(sim, camps[0])).toBeNull();
    const walk = journeyTime(sim, camps[0]);
    journey(sim, camps[0]);
    const slow = sim.state.tick - from;
    sim.enterRoom(far, 160, 150);
    sim.rs.actors = [];
    sim.state.flags['reins.until'] = sim.state.tick + 9600;
    expect(journeyTime(sim, camps[0])).not.toBe(walk);
    const at2 = sim.state.tick;
    journey(sim, camps[0]);
    expect(sim.state.tick - at2).toBeLessThan(slow * 0.7);
  });

  it('can be made of a fort that has been taken, which has its walls already', () => {
    let id = '';
    for (let y = -30; y <= 30 && !id; y++) for (let x = -30; x <= 30 && !id; x++) if (siteAt(content, x, y) && fort(wildId(x, y))) id = wildId(x, y);
    const sim = game(id, 160, 160);
    expect(say(sim, 'claim the fort')).toBe(D.words.held);
    at(id, sim);
    expect(offered(sim)).toContain('claim the camp');
    expect(say(sim, 'claim the fort')).toContain(D.words.claimedFort);
    expect(sim.state.flags[`post.${id}.wall`]).toBe(2);
    played(sim, 'climb the lookout', () => !!sim.state.flags[`spy.${id}`]);
    expect(sim.state.flags[`spy.${id}`]).toBe(9);
  });

  it('are listed, by name and by what there is of them', () => {
    const sim = game('village');
    expect(say(sim, 'outposts')).toBe(D.words.listNone);
    held(camps[0], ['hall', 'wall'], at(camps[0], sim));
    expect(say(sim, 'my outposts')).toContain('a house and a wall');
  });

  it('come back out of a saved game as they were', () => {
    const sim = held(camps[0], ['hall', 'stall']);
    const back = new Sim(content, { behaviours, saved: JSON.parse(JSON.stringify(sim.state)) });
    expect(back.sceneKey(camps[0])).toBe(sim.sceneKey(camps[0]));
    expect(back.things().map((t) => t.id)).toContain('outpost.stall');
  });
});
