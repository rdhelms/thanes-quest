// Fights at a distance: a bowman a player can read and beat, a bow that hits what it is loosed at,
// and a freezing word that holds what is in the air as it holds the snow.

import { describe, expect, it } from 'vitest';
import type { Sim } from '../src/engine/sim';
import type { ActorState } from '../src/engine/types';
import { hitEnemy } from '../src/engine/combat';
import { content } from '../src/game/content';
import { game, offered, type } from './helpers';

/** Bone Hollow, under the wall on the road south to the Giant's Table: one archer, and nothing else about. */
function archer(px = 60, py = 140, ax = 200, ay = 140): { sim: Sim; foe: ActorState } {
  const sim = game('wild_1_6', px, py);
  sim.rs.actors = [];
  sim.spawn('archer', ax, ay);
  const foe = sim.rs.actors[0];
  [foe.x, foe.y] = [ax, ay];
  foe.ai.seen = 1;
  sim.drain();
  return { sim, foe };
}

const notes = (sim: Sim): string[] => sim.drain().flatMap((e) => (e.t === 'note' || e.t === 'say' ? [e.text] : []));

describe('a bowman in the wild', () => {
  it('is named as the one shooting, not as somebody unseen', () => {
    const def = content.enemies.archer;
    expect(def.strikes).not.toMatch(/did not see/);
    expect(def.kills).not.toMatch(/never do find out/);
  });

  it('gives ground slower than a player walks, so that walking at one closes with it', () => {
    const { sim, foe } = archer(60, 140, 160, 140);
    const gap0 = foe.x - sim.p.x;
    sim.step([{ t: 'move', dx: 1, dy: 0 }]);
    for (let i = 0; i < 80; i++) sim.step();
    expect(foe.x - sim.p.x).toBeLessThan(gap0 - 40);
  });

  it('can be caught, and struck, by somebody who walks at it and swings', () => {
    const { sim, foe } = archer(60, 140, 200, 140);
    sim.give('sword');
    const hp0 = foe.hp;
    for (let t = 0; t < 400 && foe.act !== 'dead'; t++) {
      const dx = foe.x - sim.p.x;
      const it = Math.abs(dx) < 24 && Math.abs(foe.y - sim.p.y) < 6 ? [{ t: 'move' as const, dx: 0, dy: 0 }, { t: 'attack' as const }] : [{ t: 'move' as const, dx: Math.sign(dx), dy: Math.sign(Math.round(foe.y - sim.p.y)) }];
      sim.step(it);
    }
    expect(foe.hp).toBeLessThan(hp0);
  });
});

describe("Toke's bow", () => {
  it('is aimed at the foe, even one standing higher or lower in the picture, and hits it', () => {
    const { sim, foe } = archer(60, 150, 180, 128);
    sim.give('bow');
    sim.p.weapon = 'bow';
    sim.p.dir = 'right';
    foe.ai.frozen = 200;
    const hp0 = foe.hp;
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 40; i++) sim.step();
    expect(foe.hp).toBeLessThan(hp0);
  });

  it('says so when an arrow flies on past where its mark was', () => {
    const { sim, foe } = archer(60, 140, 180, 140);
    sim.give('bow');
    sim.p.weapon = 'bow';
    sim.step([{ t: 'attack' }]);
    // The mark steps out of the way.
    foe.y = 100;
    foe.ai.frozen = 200;
    const said: string[] = [];
    for (let i = 0; i < 70; i++) {
      sim.step();
      said.push(...notes(sim));
    }
    expect(said.join(' ')).toContain(content.text.shotMissed.replace('%s', 'bandit archer'));
  });

  it('is offered as a button while carried and not in hand, in place of a weapon put away', () => {
    const { sim } = archer();
    sim.give('hatchet');
    sim.give('sword');
    sim.give('bow');
    sim.p.weapon = 'sword';
    sim.p.other = 'hatchet';
    expect(offered(sim)).toContain('ready bow');
    expect(offered(sim)).not.toContain('swap');
    sim.p.weapon = 'bow';
    expect(offered(sim)).toContain('ready sword');
  });

  it('tells, the first time it is readied, that the quiver never runs out', () => {
    const sim = game('village');
    sim.give('bow');
    sim.p.weapon = null;
    expect(type(sim, 'ready bow').join(' ')).toContain(content.text.quiver);
    sim.p.weapon = null;
    expect(type(sim, 'ready bow').join(' ')).not.toContain(content.text.quiver);
  });
});

describe('ISKA', () => {
  it('stops an arrow in the air, as it stops the snow, and lets it fall when the word ends', () => {
    const { sim } = archer(60, 140, 200, 140);
    sim.p.words.push('word:iska');
    const hp0 = sim.p.hp;
    sim.rs.shots.push({ x: 110, y: 140, dx: -5, dy: 0, from: 'enemy', kind: 'arrow', dmg: 8, life: 70, by: 'archer' });
    type(sim, 'iska');
    const shot = sim.rs.shots[0];
    expect(shot.held).toBeGreaterThan(0);
    const at = shot.x;
    for (let i = 0; i < 60; i++) sim.step();
    expect(sim.rs.shots[0]?.x).toBe(at);
    expect(sim.p.hp).toBe(hp0);
    // It stays held for as long as whoever said the word stands still; a step, and the word runs down.
    for (let i = 0; i < 200; i++) sim.step();
    expect(sim.rs.shots[0]?.x).toBe(at);
    for (let i = 0; i < 10; i++) sim.step([{ t: 'move', dx: 0, dy: -1 }]);
    sim.step([{ t: 'move', dx: 0, dy: 0 }]);
    // When the word ends it falls where it hung, and hurts nobody.
    for (let i = 0; i < 400 && sim.rs.shots.includes(shot); i++) sim.step();
    expect(sim.rs.shots.filter((s) => s === shot)).toHaveLength(0);
    expect(sim.p.hp).toBe(hp0);
  });

  it('lets go of whatever is struck, and is not kept by somebody who goes on shooting', () => {
    const { sim } = archer(60, 140, 200, 140);
    const him = sim.rs.actors.find((a) => a.kind === 'enemy')!;
    const other = { ...him, id: 'other', x: 230, y: 160, ai: { ...him.ai } };
    sim.rs.actors.push(other);
    him.hp = other.hp = 200;
    sim.teach('word:iska');
    sim.give('bow');
    sim.p.weapon = 'bow';
    type(sim, 'iska');
    for (let i = 0; i < 150; i++) sim.step();
    expect(him.ai.frozen).toBeGreaterThan(0);
    sim.drain();
    sim.step([{ t: 'attack' }]);
    for (let i = 0; i < 40 && him.hp === 200; i++) sim.step();
    expect(him.hp).toBeLessThan(200);
    expect(him.ai.frozen).toBe(0);
    expect(notes(sim).join(' ')).toContain('comes loose of the word');
    // The other is held yet, but the word runs down.
    expect(other.ai.frozen).toBeGreaterThan(0);
    for (let i = 0; i < 210; i++) sim.step();
    expect(other.ai.frozen).toBe(0);
  });

  it('says that the arrow stopped', () => {
    const { sim } = archer(60, 140, 200, 140);
    sim.p.words.push('word:iska');
    sim.rs.shots.push({ x: 110, y: 140, dx: -5, dy: 0, from: 'enemy', kind: 'arrow', dmg: 8, life: 70, by: 'archer' });
    sim.drain();
    sim.step([{ t: 'say', line: 'iska' }]);
    expect(notes(sim).join(' ')).toContain(content.text.arrowHeld);
  });
});

describe('resting out in the wild', () => {
  it('sits an hour, and points to the bed in the hall once the hearth is lit', () => {
    const sim = game('wild_0_6', 160, 150);
    sim.rs.actors = [];
    sim.state.flags['hearth.lit'] = true;
    sim.p.hp = 10;
    const said = type(sim, 'rest').join(' ');
    expect(said).toContain("Elder's hearth");
    expect(said).not.toContain('inn');
    expect(sim.p.hp).toBeGreaterThan(10);
  });

  it('is not done with something hostile about', () => {
    const { sim } = archer();
    expect(type(sim, 'sleep').join(' ')).toContain('Not with that about');
  });
});

describe('the Hanging Tree', () => {
  it('lets somebody walk in up the road from the south and stand there, warned, without being set on', () => {
    const sim = game('hangtree', 160, 164);
    const hp = sim.p.hp;
    for (let i = 0; i < 100; i++) sim.step();
    expect(sim.p.hp).toBe(hp);
    expect(sim.rs.actors.filter((a) => a.ai.atk > 0)).toHaveLength(0);
  });
});

describe('SOL on the dead road', () => {
  /** The Black Brake, past the reavers' notch on the road north: two of the dead, close and coming. */
  function brake(): Sim {
    const sim = game('wild_1_-7', 160, 150);
    sim.p.words.push('word:sol');
    sim.state.flags.light = 1e9;
    for (const a of sim.rs.actors.filter((b) => b.ref === 'wight')) {
      [a.x, a.y] = [sim.p.x + 30, 150];
      a.ai.seen = 1;
    }
    sim.drain();
    return sim;
  }

  it('turns the dead from somebody who says it, and they go on their way', () => {
    const sim = brake();
    const hp = sim.p.hp;
    type(sim, 'sol');
    for (let i = 0; i < 300; i++) sim.step();
    expect(sim.p.hp).toBe(hp);
    expect(sim.rs.actors.filter((a) => a.ref === 'wight' && a.act !== 'dead' && a.ai.seen)).toHaveLength(0);
  });

  it('holds only until somebody lays a hand on one of them', () => {
    const sim = brake();
    type(sim, 'sol');
    const one = sim.rs.actors.find((a) => a.ref === 'wight' && a.act !== 'dead')!;
    hitEnemy(sim, one, 2, 'blade');
    for (let i = 0; i < 40; i++) sim.step();
    expect(one.ai.seen).toBe(1);
  });
});
