// Nobody comes into a picture where they cannot be seen: a tree at its edge once hid the player
// from whoever was playing until they had walked out from behind it.

import { describe, expect, it } from 'vitest';
import { PH, PW } from '../src/engine/scene';
import { mainGround, showing } from '../src/engine/walk';
import { game } from './helpers';

describe('walking in at the side of a picture', () => {
  for (const id of ['pinewood', 'farm', 'tower', 'wild_-3_-8', 'wild_4_-8', 'wild_-1_-4', 'wild_3_-4'])
    it(`shows whoever has walked in, all the way up both sides of ${id}`, () => {
      const sim = game(id, 160, 140);
      const sc = sim.scene();
      const ground = mainGround(sc);
      for (const x of [7, PW - 8])
        for (let y = sc.walkTop + 2; y < PH - 3; y += 6) {
          sim.enterRoom(id, x, y);
          expect(ground[sim.p.y * PW + sim.p.x], `${x},${y}`).toBe(1);
          expect(showing(sc, sim.p.x, sim.p.y), `${x},${y} to ${sim.p.x},${sim.p.y}`).toBeGreaterThanOrEqual(0.4);
        }
    });
});
