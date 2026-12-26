// Walks: nobody catches on anything that they can see a way past. Every spot of ground in every place
// made by hand (and, with RINGS=n, every wild place within so many of them) is walked from in all
// eight directions, with the stick held over and nothing else done. Listed is each place where the
// hero stands pressing into something with open ground going on past it close to one side; where a
// side that has a way out of it cannot be walked out of from somewhere in front of it; and where
// somebody coming in over an edge cannot be seen for what stands in front of them.
//
//   npm run qa -- walks            (ONLY=<rooms>; VERBOSE=1 every spot; RINGS=3 the wild as well)

import { roomOf, wildId } from '../src/engine/frontier';
import { footOf, PW } from '../src/engine/scene';
import { Sim, type Behaviour } from '../src/engine/sim';
import { mainGround, showing } from '../src/engine/walk';
import type { Content } from '../src/engine/types';

/** How far to one side a way past something is looked for, and how far it has to go on. */
const ASIDE = 20;
const ON = 12;
const HOLD = 14;

/** `rings` of the wild as well as what is made by hand, or `only` these rooms; `aloud` says every place, and `spots` every spot in it. */
export interface Walks { rings?: number; only?: string[]; aloud?: boolean; spots?: boolean }

export function walksCheck(content: Content, behaviours: Record<string, Behaviour>, { rings = 0, only, aloud, spots: each }: Walks = {}): number {
  const rooms = Object.keys(content.rooms);
  for (let y = -rings; y <= rings; y++) for (let x = -rings; x <= rings; x++) if (rings && roomOf(content, wildId(x, y))) rooms.push(wildId(x, y));
  let bad = 0;
  let spots = 0;
  let edges = 0;
  for (const id of rooms) {
    if (only && !only.includes(id)) continue;
    const sim = new Sim(content, { behaviours });
    // (Somebody well able to be anywhere, with nobody in the way: it is the ground that is being tried.)
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom(id, 160, 150);
    sim.rs.actors = [];
    const p = sim.p;
    const sc = sim.scene();
    const seen = mainGround(sc);
    const free = (x: number, y: number): boolean => x > 8 && x < PW - 9 && y > sc.walkTop + 1 && y < footOf() - 3 && !sc.blocked(x, y) && !sc.blocked(x - 4, y) && !sc.blocked(x + 4, y);
    // The hero alone, by the game's own legs.
    const walk = (x: number, y: number, dx: number, dy: number, n: number): [number, number] => {
      const legs = sim as unknown as { updatePlayer(): void };
      Object.assign(p, { x, y, mdx: dx, mdy: dy, act: 'idle', blocking: false, dead: false });
      p.warm = 100;
      for (let t = 0; t < n && sim.state.room === id; t++) sim.state.tick++, legs.updatePlayer();
      const at: [number, number] = [p.x, p.y];
      if (sim.state.room !== id) sim.enterRoom(id, 160, 150), (sim.rs.actors = []), sim.drain();
      return at;
    };
    const snags = new Map<string, number>();
    for (let y = sc.walkTop + 2; y < footOf() - 3; y += 3)
      for (let x = 12; x < PW - 12; x += 4) {
        if (!seen[y * PW + x] || !free(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          // Only where the very next step is not to be had.
          if (free(x + dx * 2, y) && dx) continue;
          if (free(x, y + dy) && dy) continue;
          const over = (dx && (x + dx * 2 <= 8 || x + dx * 2 >= PW - 9)) || (dy && (y + dy <= sc.walkTop + 1 || y + dy >= footOf() - 3));
          if (over) continue;
          spots++;
          const [ex, ey] = walk(x, y, dx, dy, HOLD);
          if (Math.abs(ex - x) + Math.abs(ey - y) >= 2) continue;
          // Is there a way on, close to one side?
          const past = [-1, 1].some((s) => {
            for (let d = 1; d <= ASIDE; d++) {
              const [sx, sy] = dx && !dy ? [x, y + (s * d) / 1.6] : [x + s * d, y];
              if (!free(sx, sy)) return false;
              let k = 1;
              while (k <= ON && free(sx + (dy ? 0 : dx * k), sy + dy * k * 0.6)) k++;
              if (k > ON) return true;
            }
            return false;
          });
          if (past && each) console.log(`   ${id} from ${x},${y} going ${dx},${dy} ends ${ex},${ey}`);
          if (past) snags.set(`${Math.round(x / 16) * 16},${Math.round(y / 10) * 10}`, (snags.get(`${Math.round(x / 16) * 16},${Math.round(y / 10) * 10}`) ?? 0) + 1);
        }
      }
    // Coming in over each edge, anywhere along it.
    const unseen: string[] = [];
    if (sim.room.scene.kind === 'outdoor')
      for (const side of ['n', 's', 'e', 'w'] as const) {
        if (!sim.room.exits?.[side]) continue;
        for (let k = 14; k < (side === 'n' || side === 's' ? PW - 12 : footOf() - 4); k += 6) {
          const [x, y] = side === 'n' ? [k, sc.walkTop + 2] : side === 's' ? [k, footOf() - 4] : [side === 'w' ? 9 : PW - 10, k];
          if ((side === 'e' || side === 'w') && k < sc.walkTop + 2) continue;
          edges++;
          sim.enterRoom(id, x, y);
          if (showing(sc, Math.round(p.x), Math.round(p.y)) < 0.4) unseen.push(`${side}${k}`);
          sim.drain();
        }
      }
    if (snags.size || unseen.length) {
      bad++;
      const n = [...snags.values()].reduce((a, b) => a + b, 0);
      console.log(`${id}: ${n} spots to catch on${snags.size ? ` (${[...snags].sort((a, b) => b[1] - a[1]).slice(0, aloud ? 99 : 6).map(([k, v]) => `${k} x${v}`).join(', ')})` : ''}${unseen.length ? `; ${unseen.length} ways in where the hero is hidden (${unseen.slice(0, aloud ? 99 : 8).join(' ')})` : ''}`);
    }
  }
  console.log(`walks: ${spots} spots pressed against something, ${edges} ways in over an edge: ${bad} places wrong.`);
  return bad;
}
