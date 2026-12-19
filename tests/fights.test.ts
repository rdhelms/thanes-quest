import { describe, expect, it } from 'vitest';
import { keeping, threat } from '../src/engine/combat';
import { homes, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { journeyBar } from '../src/engine/journey';
import type { Sim } from '../src/engine/sim';
import type { ActorState, SimEvent } from '../src/engine/types';
import { content } from '../src/game/content';
import { game, type } from './helpers';

const foes = (sim: Sim): ActorState[] => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && content.enemies[a.ref]?.ai !== 'prey');
const ring = (x: number, y: number): number => Math.max(Math.abs(x), Math.abs(y));

/** A place out in the wild, near home, where one wolf or more keeps to a kill by day. */
function wolfKill(): string {
  for (let r = 2; r <= 6; r++)
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        if (ring(x, y) !== r) continue;
        const def = roomOf(content, wildId(x, y));
        // What lives there wild and is nobody's foe (the ravens over the kill) is left out.
        const s = (def?.spawns ?? []).filter((sp) => !content.enemies[sp.kind]?.habit);
        if (def && s.length && s.every((sp) => sp.kind === 'wolf' && !sp.when && !!sp.post && !!sp.warn)) return def.id;
      }
  throw new Error('no wolves keeping a kill near home');
}

describe('a moment on arriving', () => {
  it('gives whatever is in a place a moment before it can strike somebody who has just walked in', () => {
    const sim = game('pinewood', 200, 132);
    const wolf = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    sim.rs.actors = [wolf];
    wolf.x = sim.p.x + 14;
    wolf.y = sim.p.y;
    for (let i = 0; i < 30; i++) sim.step();
    expect(sim.p.hp).toBe(sim.p.maxHp);
    for (let i = 0; i < 400 && sim.p.hp === sim.p.maxHp; i++) sim.step();
    expect(sim.p.hp).toBeLessThan(sim.p.maxHp);
  });
});

describe('the freezing word', () => {
  it('holds everything near, even a blow already coming and a beast still on its way in', () => {
    const sim = game('pinewood', 200, 132);
    sim.teach('word:iska');
    const wolf = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    wolf.ai.calm = 0;
    wolf.x = sim.p.x + 14;
    wolf.y = sim.p.y;
    // Let the wolf begin its bite.
    for (let i = 0; i < 40 && !(wolf.ai.wind > 0); i++) sim.step();
    expect(wolf.ai.wind).toBeGreaterThan(0);
    const late = { ...wolf, id: 'late', ai: { ...wolf.ai, lag: 6, wind: 0, atk: 0 }, x: sim.p.x - 14 } as ActorState;
    sim.rs.actors.push(late);
    const hp = sim.p.hp;
    type(sim, 'iska');
    for (let i = 0; i < 90; i++) sim.step();
    expect(sim.p.hp).toBe(hp);
  });
});

describe('beasts out in the wild', () => {
  it('keep to their kill, warn anybody who comes near, and let by anybody who goes round', () => {
    const id = wolfKill();
    const sim = game(id, 160, 170);
    const wolves = foes(sim);
    expect(wolves.length).toBeGreaterThan(0);
    expect(wolves.every((w) => keeping(sim, w) && !threat(sim, w))).toBe(true);
    // Looking about names them, and what they are about.
    expect(type(sim, 'look').join(' ')).toMatch(/kill|carcass|feed|keep/i);
    // Walking along the foot of the picture, well clear, nothing comes.
    sim.p.x = 20;
    sim.p.y = 162;
    for (let i = 0; i < 400 && sim.p.x < 290; i++) sim.step([{ t: 'move', dx: 1, dy: 0 }]);
    expect(sim.state.room).toBe(id);
    expect(sim.p.hp).toBe(sim.p.maxHp);
    // Coming on, they come for the player.
    const w = wolves[0];
    sim.p.x = w.ai.px + 10;
    sim.p.y = w.ai.py;
    for (let i = 0; i < 120; i++) sim.step();
    expect(sim.p.hp).toBeLessThan(sim.p.maxHp);
  });

  it('give way before fire', () => {
    const id = wolfKill();
    const sim = game(id, 160, 170);
    const w = foes(sim)[0];
    w.ai.post = 0;
    w.ai.calm = 0;
    w.ai.scared = 60;
    w.x = sim.p.x + 30;
    w.y = sim.p.y;
    const was = Math.abs(w.x - sim.p.x);
    for (let i = 0; i < 20; i++) sim.step();
    expect(Math.abs(w.x - sim.p.x)).toBeGreaterThan(was);
    expect(sim.p.hp).toBe(sim.p.maxHp);
  });
});

describe('a blow felt', () => {
  it('tells the screen when the player strikes home and when the player is struck', () => {
    const sim = game('pinewood', 200, 132);
    const wolf = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    sim.rs.actors = [wolf];
    wolf.ai.calm = 0;
    wolf.ai.stun = 1000;
    wolf.x = sim.p.x + 16;
    wolf.y = sim.p.y;
    sim.p.dir = 'right';
    sim.give('sword');
    type(sim, 'equip sword');
    const seen: SimEvent[] = [];
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 20; i++) {
      sim.step();
      seen.push(...sim.drain());
    }
    expect(seen.some((e) => e.t === 'impact' && (e.k === 'hit' || e.k === 'kill'))).toBe(true);
  });
});

describe('walking somewhere known', () => {
  it('names a place with a name of its own on the way in, the first time', () => {
    const sim = game();
    const [hx, hy] = Object.values(homes(content))[0];
    sim.enterRoom(wildId(hx, hy), 160, 160);
    const ev = sim.drain();
    expect(ev.some((e) => e.t === 'room' && !!e.place && e.halt)).toBe(true);
    sim.enterRoom('village', 160, 160);
    sim.drain();
    sim.enterRoom(wildId(hx, hy), 160, 160);
    expect(sim.drain().some((e) => e.t === 'room' && e.halt)).toBe(false);
  });

  it('takes the player to a place already stood in, and the hours go by', () => {
    const sim = game();
    const [hx, hy] = Object.values(homes(content)).find(([x, y]) => ring(x, y) <= 6)!;
    const there = wildId(hx, hy);
    expect(journeyBar(sim, there)).not.toBeNull();
    sim.enterRoom(there, 160, 160);
    sim.enterRoom('village', 160, 160);
    sim.drain();
    for (const a of foes(sim)) a.hp = 0;
    expect(journeyBar(sim, there)).toBeNull();
    const before = sim.state.tick;
    const said = type(sim, `walk to ${roomOf(content, there)!.name}`);
    expect(sim.state.room).toBe(there);
    expect(sim.state.tick).toBeGreaterThan(before + 200);
    expect(said.join(' ')).toContain(roomOf(content, there)!.name);
  });

  it('will not do it with something about that means harm', () => {
    const sim = game('pinewood', 200, 132);
    const wolf = sim.rs.actors.find((a) => a.id === 'wolf1')!;
    wolf.ai.post = 0;
    sim.state.rooms.village ??= { dead: [], taken: [], items: [] } as never;
    expect(journeyBar(sim, 'village')).toBe(sim.text('journeyFight'));
  });

  it('will not take the player through a wall of rock by a way not yet opened', () => {
    const sim = game();
    const rings = content.frontier!.marches!.rings;
    const far = Object.values(homes(content)).find(([x, y]) => ring(x, y) > rings[0]);
    if (!far) return;
    const there = wildId(far[0], far[1]);
    sim.state.flags[`seen.${there}`] = true;
    sim.enterRoom('village', 160, 160);
    sim.drain();
    for (const a of foes(sim)) a.hp = 0;
    expect(journeyBar(sim, there)).toBe(sim.text('journeyWall'));
    expect(parseWild(there)).toBeTruthy();
  });
});
