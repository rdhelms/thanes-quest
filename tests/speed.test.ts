import { describe, expect, it } from 'vitest';
import { buildGround, buildScene } from '../src/engine/build';
import { roomOf, wildId } from '../src/engine/frontier';
import { Near, NearFbm, fbm, vnoise } from '../src/engine/noise';
import { Renderer } from '../src/engine/render';
import { Recent } from '../src/engine/scene';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game } from './helpers';

/**
 * What keeps the game quick on a slow phone, as far as it can be told without one. How quick it is,
 * in milliseconds, is for `npm run perf`: times taken here would say more about the machine.
 */
describe('speed', () => {
  it('knows the ground of a place without painting it', () => {
    for (const id of ['village', 'hall', wildId(2, 3), wildId(-3, 2), wildId(4, -3), wildId(5, 4)]) {
      const def = roomOf(content, id)?.scene;
      if (!def) continue;
      const whole = buildScene(def);
      const ground = buildGround(def);
      expect(ground.walkTop, id).toBe(whole.walkTop);
      expect(ground.ctl.every((v, i) => v === whole.ctl[i]), id).toBe(true);
    }
  });

  it('looks noise up the quick way and gets the same', () => {
    const near = new Near(7);
    const many = new NearFbm(7, 3);
    for (let i = 0; i < 2000; i++) {
      const x = -20 + i * 0.037;
      const y = Math.sin(i) * 9;
      expect(near.at(x, y)).toBeCloseTo(vnoise(x, y, 7), 12);
      expect(many.at(x, y)).toBeCloseTo(fbm(x, y, 7, 3), 12);
    }
    for (const [x0, dx, y] of [[7.3, 0.015, 1.7], [0, 0.16, 90.2], [-3, 0.4, -2.5]]) many.along(new Float64Array(320), x0, dx, y).forEach((v, i) => expect(v).toBeCloseTo(many.at(i * dx + x0, y), 12));
  });

  it('keeps the things last used, and no more', () => {
    const r = new Recent<number>(2).set('a', 1).set('b', 2);
    r.get('a');
    r.set('c', 3);
    expect([r.has('a'), r.has('b'), r.has('c'), r.size]).toEqual([true, false, true, 2]);
  });

  it('keeps few pictures however far the hero has walked, and a saved game small', () => {
    const shell = new Shell(content, { get: () => null, set: () => {} }, false, behaviours);
    const renderer = new Renderer();
    let n = 0;
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        if (!roomOf(content, wildId(x, y))) continue;
        shell.sim.enterRoom(wildId(x, y), 160, 140);
        shell.modals = [];
        shell.tick();
        renderer.draw(shell);
        n++;
      }
    expect(n).toBeGreaterThan(40);
    const size = (o: object, k: string): number => (o as Record<string, { size: number }>)[k].size;
    expect(size(shell.sim, 'scenes')).toBeLessThanOrEqual(24);
    expect(size(renderer, 'pics')).toBeLessThanOrEqual(24);
    // A browser gives a page about five million letters for everything it keeps, in five saves.
    expect(JSON.stringify(shell.sim.state).length / n).toBeLessThan(600);
  });

  it('makes places ready ahead of time without a trace in the game', () => {
    const one = game('village');
    const two = game('village');
    for (const to of Object.values(two.room.exits ?? {})) if (to) roomOf(content, to), two.scene(to);
    for (let i = 0; i < 40; i++) one.step(), two.step();
    expect(two.state).toEqual(one.state);
  });
});
