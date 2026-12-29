// What a stranger who was sent a long way out ran into (the ninth blind playtest), kept from coming back.

import { describe, expect, it } from 'vitest';
import './whole';
import { hostile } from '../src/engine/combat';
import { roomOf } from '../src/engine/frontier';
import type { Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { game, says, type } from './helpers';

const FORGE = 'vault_-4_31_2';
const say = (sim: Sim, line: string): string => {
  sim.drain();
  sim.step([{ t: 'say', line }]);
  return sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ');
};
const foes = (sim: Sim) => sim.rs.actors.filter((a) => hostile(sim, a));
function armed(room: string, x: number, y: number): Sim {
  const sim = game();
  sim.live = true;
  sim.p.hp = sim.p.maxHp = 400;
  sim.p.mp = sim.p.maxMp = 200;
  sim.p.spells = ['flame', 'frost'];
  sim.give('longsword');
  sim.p.weapon = 'longsword';
  sim.state.flags.light = 1e9;
  sim.enterRoom(room, x, y);
  sim.drain();
  return sim;
}

describe('the Walking Forge', () => {
  it('can be put out by the very blow it was about to answer, and nothing falls over', () => {
    const sim = armed(FORGE, 120, 140);
    const it = foes(sim).find((a) => a.ref === 'greatclinker')!;
    expect(it).toBeTruthy();
    for (let k = 0; k < 40 && it.act !== 'dead'; k++) {
      it.hp = Math.min(it.hp, 1);
      sim.p.mp = 200;
      sim.p.hp = 400;
      say(sim, 'cast frost at the forge');
      for (let t = 0; t < 30; t++) sim.step();
    }
    expect(it.act === 'dead' || !sim.rs.actors.includes(it)).toBe(true);
    for (let t = 0; t < 200; t++) sim.step();
  });
});

describe('Fang Gap', () => {
  it('is told in a box, says what might be done, and lets by whoever has led the wolves off', () => {
    const [room, side] = ['wild_21_-7', 'e'] as const;
    expect(roomOf(content, room)!.holds?.[side]).toBeTruthy();
    const cross = (meat: boolean): { through: boolean; said: string } => {
      const sim = armed(room, 13, 150);
      sim.p.hp = sim.p.maxHp = 4000;
      let said = '';
      for (let t = 0; t < 900 && sim.state.room === room; t++) {
        const line = meat && t % 50 === 49;
        if (line) sim.p.inv.venison = 5;
        sim.step([...(line ? [{ t: 'say' as const, line: 'throw meat to the wolves' }] : []), { t: 'move' as const, dx: 1, dy: sim.p.y < 143 ? 1 : sim.p.y > 147 ? -1 : 0 }]);
        said += says(sim.drain()).join(' ');
      }
      return { through: sim.state.room !== room, said };
    };
    expect(cross(true).through).toBe(true);
    const ran = cross(false);
    expect(ran.said).toContain(roomOf(content, room)!.holdHow ?? 'meat');
  });

  it('is never the subject of two signs that point at each other', () => {
    const told = (room: string, side: 'n' | 'e'): string => game(room).noWay(side);
    expect(told('wild_10_-9', 'e')).toContain('south');
    expect(told('wild_11_-8', 'n')).toContain('south');
  });
});

describe('typed words, out of the snow', () => {
  it('do not speak of snow or cold hands where the rock is burning', () => {
    for (const [room, x] of [['vault_-4_31_1', 190], ['crypt_-4_31', 200], ['wild_-4_32', 100]] as const) {
      const sim = armed(room, x, 146);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
      for (const line of ['wait', 'sing', 'touch the ground', 'eat snow', 'warm my hands', 'build a snowman', 'shout', 'sit down', 'dance', 'pray'])
        expect(type(sim, line).join(' '), `${room}: ${line}`).not.toMatch(/\bstamp your feet\b|\bcold hands\b|\bin the snow\b|\bfreez/i);
    }
  });

  it('put star-iron into a blade, once, at an anvil with the fire still under it', () => {
    const sim = armed('vault_-4_31_1', 190, 146);
    sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
    const anvil = sim.things().find((t) => t.id === 'anvil')!;
    [sim.p.x, sim.p.y] = [anvil.x - 22, anvil.y + 6];
    sim.give('stariron', 2);
    const was = sim.p.temper?.weapon ?? 0;
    expect(say(sim, 'hammer the star iron into the blade')).toContain('+');
    expect(sim.p.temper!.weapon).toBe(was + 3);
    expect(sim.p.inv.stariron).toBe(1);
    say(sim, 'hammer the star iron into the blade');
    expect(sim.p.temper!.weapon).toBe(was + 3);
    expect(sim.p.inv.stariron).toBe(1);
  });

  it('throw a stone for what hunts by its ears, twice', () => {
    const sim = armed('vault_17_-8_5', 110, 130);
    const ears = foes(sim).filter((a) => content.enemies[a.ref].ear);
    expect(ears.length).toBeGreaterThan(0);
    const [w, far] = [content.frontier!.sense!.noise, (): number => Math.min(...ears.map((a) => a.x))];
    expect(say(sim, 'throw a stone at the far wall')).toContain(w.goes);
    for (let t = 0; t < 200; t++) sim.step();
    expect(far()).toBeGreaterThan(200);
    expect(say(sim, 'throw a stone')).toContain(w.again);
    expect(say(sim, 'throw a stone')).toContain(w.known);
  });
});

describe('a fight with several at once', () => {
  it('has no more than two of them with a blow under way', () => {
    const sim = armed('wild_21_-7', 40, 150);
    let most = 0;
    for (let t = 0; t < 900 && sim.state.room === 'wild_21_-7'; t++) {
      sim.p.hp = 400;
      sim.step([{ t: 'move', dx: sim.p.x < 160 ? 1 : 0, dy: 0 }]);
      sim.drain();
      most = Math.max(most, foes(sim).filter((a) => a.ai.atk > 0).length);
    }
    expect(foes(sim).length).toBeGreaterThan(2);
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(2);
  });
});
