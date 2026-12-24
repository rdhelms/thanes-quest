// On a phone held upright the ground runs on under the picture, and can be walked on for a way.
import { afterEach, describe, expect, it } from 'vitest';
import { Sim } from '../src/engine/sim';
import { PH, PW, footOf, setDeep } from '../src/engine/scene';
import { reachable, routeTo } from '../src/engine/walk';
import { content } from '../src/game/content';
import { behaviours } from '../src/game/behaviours';

const make = (): Sim => new Sim(content, { seed: 3, behaviours });
afterEach(() => setDeep(0));

describe('ground under the picture', () => {
  it('opens no way that the picture does not', () => {
    const sim = make();
    const odd: string[] = [];
    for (const [id, room] of Object.entries(content.rooms)) {
      const sc = sim.scene(id);
      const starts: [number, number][] = [[PW / 2, Math.round((sc.walkTop + PH) / 2)], ...(room.doors ?? []).map((d): [number, number] => [(d.x0 + d.x1) / 2, d.y1 + 4])];
      for (const [x, y] of starts) {
        setDeep(0);
        const was = reachable(sc, x, y);
        setDeep(28);
        const now = reachable(sc, x, y);
        let more = 0;
        for (let i = 0; i < was.length; i++) if (now[i] && !was[i] && i < (PH - 2) * PW) more++;
        if (more > 60) odd.push(`${id} ${x},${y}: ${more}`);
      }
    }
    expect(odd).toEqual([]);
  });

  it('puts the way south at the foot of it, and brings whoever comes back in over the same edge', () => {
    setDeep(28);
    const sim = make();
    sim.enterRoom('village', 160, 150, 'down');
    const south = sim.room.exits?.s;
    const way = routeTo(sim.scene(), sim.p.x, sim.p.y, 160, footOf() - 3);
    expect(way[way.length - 1].y).toBe(footOf() - 3);
    const here = sim.state.room;
    let low = 0;
    for (let i = 0; i < 200 && sim.state.room === here; i++) {
      low = Math.max(low, sim.p.y);
      sim.step([{ t: 'move', dx: 0, dy: 1 }]);
    }
    expect(sim.state.room).toBe(south);
    expect(low).toBeGreaterThan(PH + 20);
    for (let i = 0; i < 200 && sim.state.room !== here; i++) sim.step([{ t: 'move', dx: 0, dy: -1 }]);
    expect(sim.state.room).toBe(here);
    expect(sim.p.y).toBeGreaterThan(PH + 10);
  });
});
