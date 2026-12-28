// Games saved while the walls of the marches ran straight: what the player had done out there is there still.

import { describe, expect, it } from 'vitest';
import './whole';
import { bandOf, isPass, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { hostile } from '../src/engine/combat';
import { shelterAt } from '../src/engine/jobs';
import { siteAt } from '../src/engine/outposts';
import { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, says } from './helpers';

/** A game with these flags in it, saved before the walls moved, and taken up now. */
function old(flags: Record<string, string | number | boolean>, room = 'village', more?: (sim: Sim) => void): Sim {
  const was = game();
  delete was.state.flags.lie;
  Object.assign(was.state.flags, flags);
  more?.(was);
  was.state.room = room;
  was.state.rooms[room] ??= { actors: [], gone: [], shown: [], dead: [], shots: [] };
  return new Sim(content, { behaviours, saved: structuredClone(was.state) });
}
const notes = (sim: Sim): string => sim.drain().map((e) => ('text' in e ? e.text : '')).join(' ');
const posts = (sim: Sim): string[] => Object.keys(sim.state.flags).flatMap((k) => /^post\.(wild_[^.]+)$/.exec(k)?.[1] ?? []);

describe('a game saved when the walls ran straight', () => {
  it('has every pass that was opened open, where it is now', () => {
    // One of the second wall's, that has moved a screen; and one of the first wall's, that has not.
    const sim = old({ 'pass.wild_10_-2': true, 'pass.wild_6_0': true });
    expect(sim.state.flags['pass.wild_10_-2']).toBeUndefined();
    const open = Object.keys(sim.state.flags).filter((k) => k.startsWith('pass.')).map((k) => k.slice(5)).sort();
    expect(open.length).toBe(2);
    expect(open).toContain('wild_6_0');
    for (const id of open) expect(isPass(content, ...parseWild(id)!), id).toBe(true);
    expect(notes(sim)).toContain('The passes you opened are open');
    const id = open.find((o) => o !== 'wild_6_0')!;
    expect(bandOf(content, ...parseWild(id)!)).toBe(1);
    sim.enterRoom(id, 160, 140);
    expect(sim.rs.actors.filter((a) => hostile(sim, a) && !a.id.includes(':night'))).toEqual([]);
  });

  it('has its outposts, with all that was built and put down there, at camps that will do', () => {
    const built = { 'post.wild_-1_18': 5, 'post.wild_-1_18.hall': 2, 'post.wild_-1_18.stall': 1, 'house.wild_-1_18.mine': true, 'house.wild_-1_18.name': 'Farthest', 'seen.wild_-1_18': true, 'post.wild_-9_-6': 7, 'fort.wild_-9_-6': true, 'house.wild_-9_-6.name': 'Crow' };
    const sim = old(built, 'village', (s) => (s.state.rooms['wild_-1_18'] = { actors: [], gone: [], shown: [], dead: [], shots: [], ground: [{ item: 'pelt', n: 3, x: 100, y: 150 }] }));
    const now = posts(sim);
    expect(now.length).toBe(2);
    for (const id of now) expect(siteAt(content, ...parseWild(id)!), id).toBe(true);
    const far = now.find((id) => sim.state.flags[`house.${id}.name`] === 'Farthest')!;
    expect(sim.state.flags).toMatchObject({ [`post.${far}`]: 5, [`post.${far}.hall`]: 2, [`post.${far}.stall`]: 1, [`house.${far}.mine`]: true, [`seen.${far}`]: true });
    expect(sim.state.rooms[far].ground).toEqual([{ item: 'pelt', n: 3, x: 100, y: 150 }]);
    // The fort is a fort no longer, but the walls that were the good thing about it are there.
    const crow = now.find((id) => id !== far)!;
    expect(sim.state.flags[`post.${crow}.wall`]).toBe(2);
    // Each can be stood in, and found on the map.
    for (const id of now) {
      sim.enterRoom(id, 160, 150);
      expect(sim.room.id).toBe(id);
      expect(sim.room.name).toBeTruthy();
    }
    expect(Object.keys(sim.state.flags).filter((k) => k.includes('wild_-1_18') && !k.startsWith('seen.'))).toEqual([]);
  });

  it('leaves an outpost where it is, if there can be one there still', () => {
    const at = 'wild_-16_16';
    const sim = old({ [`post.${at}`]: 5, [`fort.${at}`]: true });
    expect(posts(sim)).toEqual([at]);
    expect(notes(sim)).not.toContain('The walls of the far country');
  });

  it('has a load that was out going to a shelter there is', () => {
    const sim = old({ 'haul.from': 'wild_-10_14', 'haul.to': 'wild_-18_17', 'haul.pay': 40, 'haul.at': 1, 'goal.haul': 'wild_-18_17' }, 'village', (s) => (s.p.inv.sledge = 1));
    const { flags: f } = sim.state;
    for (const k of ['haul.from', 'haul.to']) expect(shelterAt(content, ...parseWild(String(f[k]))!), k).not.toBeNull();
    expect(f['haul.from']).not.toBe(f['haul.to']);
    expect(f['goal.haul']).toBe(f['haul.to']);
  });

  it('is seen to once, and never in a game begun since', () => {
    const sim = old({ 'pass.wild_10_-2': true });
    const flags = structuredClone(sim.state.flags);
    const again = new Sim(content, { behaviours, saved: structuredClone(sim.state) });
    expect(again.state.flags).toEqual(flags);
    expect(says(again.drain()).join(' ')).not.toContain('The walls of the far country');
    expect(game().state.flags.lie).toBe(1);
  });

  it('can be taken up wherever in the far country it was left', () => {
    for (const id of ['wild_10_-2', 'wild_10_10', 'wild_-1_18', 'wild_-9_-6', 'wild_15_-2', 'wild_12_-10', wildId(-10, 9)]) {
      const sim = old({}, id);
      expect(sim.state.room).toBe(id);
      expect(roomOf(content, id)).toBeTruthy();
      for (let i = 0; i < 40; i++) sim.step([]);
    }
  });
});

describe('a game saved when there was an undercroft under every tower', () => {
  it('is taken up above ground, and finds what is under the far ones untouched', () => {
    const far = 'vault_-12_4';
    const was = game();
    delete was.state.flags.under;
    Object.assign(was.state.flags, { [`${far}.slain`]: true, [`${far}.goods`]: true, [`${far}_2.box`]: true, 'vault_1_1.slain': true });
    // The seventh floor of it, that is not there now, with a thing put down on it.
    was.state.room = `${far}_7`;
    was.state.rooms[was.state.room] = { actors: [], gone: [], shown: [], dead: [], shots: [], ground: [{ item: 'potion', n: 1, x: 100, y: 130 }] } as never;
    const sim = new Sim(content, { behaviours, saved: structuredClone(was.state) });
    expect(sim.state.room).toBe('wild_-12_4');
    expect(sim.rs.ground?.map((g) => g.item)).toEqual(['potion']);
    expect(Object.keys(sim.state.flags).filter((k) => k.startsWith(far))).toEqual([]);
    // Only once, and only there.
    expect(sim.state.flags['vault_1_1.slain']).toBe(true);
    sim.state.flags[`${far}.slain`] = true;
    expect(new Sim(content, { behaviours, saved: structuredClone(sim.state) }).state.flags[`${far}.slain`]).toBe(true);
  });
});
