import { describe, expect, it } from 'vitest';
import { edgeOf, keeperAt, kindAt, roomOf, sights, wildId } from '../src/engine/frontier';
import { legAt, type Leg, type Side } from '../src/engine/trails';
import type { RoomDef } from '../src/engine/types';
import { content } from '../src/game/content';
import { game, offered, played, type } from './helpers';

// Tracks across the snow that lead somewhere: to the ground a creature keeps, or to what one of
// the people who fled the cold put down. Read, followed, and the same on every screen they cross.

const STEP: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/** Every trail that touches the country within this many rings of home, by where it ends. */
const trails = (() => {
  const out = new Map<string, Leg[]>();
  for (let y = -9; y <= 9; y++)
    for (let x = -9; x <= 9; x++) {
      const leg = legAt(content, x, y);
      if (leg) out.set(leg.goal, [...(out.get(leg.goal) ?? []), leg]);
    }
  for (const legs of out.values()) legs.sort((a, b) => a.index - b.index);
  return out;
})();
const ofKind = (kind: string): Leg[][] => [...trails.values()].filter((legs) => legs[0].trail.kind === kind && legs.length === legs[0].trail.cells.length);
const room = (x: number, y: number): RoomDef => roomOf(content, wildId(x, y))!;
const printsOf = (def: RoomDef): number[][][] =>
  [...def.scene.layers, ...(def.scene.when ?? []).flatMap((w) => w.layers ?? [])].filter((l) => l.t === 'prints' && !/^(?:great|blood)\./.test(String(l.v ?? ''))).map((l) => l.pts ?? []);

describe('trails across the snow', () => {
  it('are found near home, of every kind, and leave most of the country open', () => {
    const kinds = new Set([...trails.values()].map((legs) => legs[0].trail.kind));
    for (const k of ['wolf', 'band', 'icebox', 'bundle', 'sunk']) expect(kinds, k).toContain(k);
    let cells = 0;
    let crossed = 0;
    for (let y = -9; y <= 9; y++)
      for (let x = -9; x <= 9; x++) {
        if (!kindAt(content, x, y) || kindAt(content, x, y) === 'valley') continue;
        cells++;
        if (legAt(content, x, y)) crossed++;
      }
    expect(crossed / cells).toBeGreaterThan(0.12);
    expect(crossed / cells).toBeLessThan(0.4);
  });

  it('run a screen at a time, never over a wall, never across a keeper\'s ground or anybody\'s home, to an end that is there', () => {
    for (const [goal, legs] of trails) {
      const t = legs[0].trail;
      t.cells.forEach(([x, y], i) => {
        const leg = legAt(content, x, y)!;
        expect(leg.trail, `${goal} at ${x},${y}`).toBe(t);
        expect(leg.index).toBe(i);
        if (i < t.cells.length - 1) {
          const [nx, ny] = t.cells[i + 1];
          const side = leg.to!;
          expect([x + STEP[side][0], y + STEP[side][1]], goal).toEqual([nx, ny]);
          expect(edgeOf(content, x, y, side), goal).toBe('open');
          expect(legAt(content, nx, ny)!.from).toBe(({ n: 's', s: 'n', e: 'w', w: 'e' } as const)[side]);
          // Nothing on the way keeps ground of its own, and nothing hand-written stands there.
          expect(keeperAt(content, x, y), `${x},${y} on the way to ${goal}`).toBeNull();
          expect(sights(content).has(wildId(x, y))).toBe(false);
        } else expect(leg.to).toBeNull();
      });
      const end = roomOf(content, goal)!;
      if (t.by === 'fled') expect(end.things?.some((th) => th.id === t.kind) || end.things?.find((th) => th.id === 'trail')!.look.includes('the drifts have them'), goal).toBe(true);
      else expect(end.spawns?.some((s) => s.post), `${goal} is kept`).toBe(true);
    }
  });

  it('are drawn coming into each screen where they left the last', () => {
    for (const legs of trails.values())
      legs[0].trail.cells.slice(0, -1).forEach(([x, y], i) => {
        const [nx, ny] = legs[0].trail.cells[i + 1];
        const out = printsOf(room(x, y)).map((pts) => pts[pts.length - 1]);
        const into = printsOf(room(nx, ny)).map((pts) => pts[0]);
        expect(out.length, `${x},${y}`).toBeGreaterThan(0);
        const side = legAt(content, x, y)!.to!;
        // Across the edge they cross, the same point, seen from either side.
        const along = side === 'e' || side === 'w' ? 1 : 0;
        expect(into.map((p) => p[along]), `${x},${y} to ${nx},${ny}`).toEqual(out.map((p) => p[along]));
      });
  });

  it('say where they go, in the place\'s description, in LOOK and as many ways as a player might ask, with nothing left to fill in', () => {
    for (const legs of trails.values())
      for (const leg of legs) {
        const [x, y] = leg.trail.cells[leg.index];
        const def = room(x, y);
        expect(JSON.stringify(def), def.id).not.toMatch(/\{(way|from|count|Count)\}|\{[^{}|"]*\|[^{}|"]*\}/);
        const prints = def.things!.find((t) => t.id === 'trail')!;
        expect(prints.nouns).toContain('tracks');
        if (leg.to) expect(prints.look, def.id).toMatch(new RegExp({ n: 'north', s: 'south', e: 'east', w: 'west' }[leg.to]));
      }
    const [legs] = ofKind('wolf');
    const [x, y] = legs[0].trail.cells[0];
    const sim = game(wildId(x, y));
    for (const line of ['look at the tracks', 'read the tracks', 'how old are the tracks', 'smell the tracks', 'put my foot in the tracks'])
      expect(type(sim, line).join(' '), line).not.toMatch(/not know|nothing like that|don't|cannot/i);
    expect(type(sim, 'look').join(' ')).toMatch(/(wolf|bear)'?s? (prints|track)/i);
  });

  it('are followed by a tap to where they end, and back', () => {
    for (const kind of ['wolf', 'band', 'icebox', 'bundle', 'sunk']) {
      const legs = ofKind(kind).find((l) => l.length >= 2 && (l[0].trail.by !== 'fled' || roomOf(content, l[0].goal)!.things!.some((t) => t.id === kind)));
      expect(legs, kind).toBeDefined();
      const t = legs![0].trail;
      const sim = game(wildId(...t.cells[0]), 160, 150);
      sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
      for (let i = 1; i < t.cells.length; i++) {
        expect(offered(sim), `${kind} at ${sim.state.room}`).toContain('follow the tracks');
        const next = wildId(...t.cells[i]);
        played(sim, 'follow the tracks', () => sim.state.room === next);
        expect(sim.state.room, kind).toBe(next);
        // Nothing hostile left on the way to get in the way of the walk.
        sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy' || i === t.cells.length - 1);
      }
      // At the end of people's trail, following walks to what they left, and tells what they did.
      if (t.by === 'fled') {
        played(sim, 'follow the tracks', () => sim.isNear(t.kind, 44));
        expect(sim.isNear(t.kind, 44), kind).toBe(true);
        expect(type(sim, 'follow the tracks').join(' '), kind).toMatch(/come in from the (north|south|east|west)/);
      } else expect(offered(sim), kind).not.toContain('follow the tracks');
      // And back the way they came.
      const back = wildId(...t.cells[t.cells.length - 2]);
      sim.rs.actors = [];
      played(sim, 'backtrack', () => sim.state.room === back);
      expect(sim.state.room, `${kind} back`).toBe(back);
    }
  });

  it('are fresh while whatever made them keeps its ground, and grow old once it is gone; it comes back, and so do they', () => {
    const legs = ofKind('wolf').find((l) => l.length >= 2)!;
    const t = legs[0].trail;
    const sim = game(wildId(...t.cells[0]));
    const goal = legs[0].goal;
    expect(type(sim, 'look at tracks').join(' ')).toMatch(/The edges are sharp/);
    expect(type(sim, 'how old are the tracks').join(' ')).toMatch(/The edges are sharp/);
    const keepers = roomOf(content, goal)!.spawns!.filter((s) => s.post);
    sim.state.rooms[goal] = { actors: [], gone: [], shown: [], shots: [], dead: keepers.map((s) => s.id), deadAt: Object.fromEntries(keepers.map((s) => [s.id, sim.state.tick])) };
    expect(sim.kept(goal)).toBe(false);
    expect(type(sim, 'look at tracks').join(' ')).toMatch(/a day or two/);
    expect(sim.sceneKey()).toMatch(/#01/);
    sim.state.tick += Math.max(...keepers.map((s) => s.respawn ?? 0)) + 1;
    expect(sim.kept(goal)).toBe(true);
    expect(type(sim, 'look at tracks').join(' ')).toMatch(/The edges are sharp/);
  });

  it('end at something worth the walk: meat on a kill, a pack in a den, a chest where reavers keep what they take', () => {
    // A kill's meat can be had once nothing is after you for it.
    const kill = ofKind('wolf').map((l) => l[0].goal).find((g) => roomOf(content, g)!.things!.some((t) => t.id === 'kill'))!;
    const sim = game(kill);
    const at = sim.things().find((t) => t.id === 'kill')!;
    [sim.p.x, sim.p.y] = [at.x + 20, at.y];
    sim.rs.actors = [];
    expect(type(sim, 'take meat from the carcass').join(' ')).toMatch(/haunch/);
    expect(sim.state.player.inv.venison).toBe(1);
    expect(type(sim, 'take meat from the carcass').join(' ')).toMatch(/nothing left/);
    // Wherever reavers' trail comes home, there is something of what they took.
    for (const legs of ofKind('band')) expect(roomOf(content, legs[0].goal)!.things!.some((t) => t.id === 'cache'), legs[0].goal).toBe(true);
  });

  it('are taught in the valley, in a hunter\'s words', () => {
    const sim = game('inn');
    const said = type(sim, 'ask toke about tracks').join(' ');
    expect(said).toMatch(/edges/);
    expect(said).toMatch(/words/);
    expect(type(sim, 'ask toke about footprints').join(' ')).toMatch(/edges/);
  });
});
