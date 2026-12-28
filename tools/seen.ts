// How well every foe shows against the snow, by day and by night and in every weather: the check
// behind `npm run qa -- seen` and tests/seen.test.ts.

import { sunk } from '../src/engine/doll';
import { Renderer } from '../src/engine/render';
import type { Shell } from '../src/engine/shell';
import { DAY_LENGTH } from '../src/engine/sim';
import { content } from '../src/game/content';
import { depthEnemies } from '../src/game/data/depths';
import '../src/game/all';
import { frame, setup } from './frame';

const cache = new Map<number, number>();

/** How light a colour looks, 0 (black) to 100 (white): small moving shapes are told apart by this far more than by hue. */
function light(r: number, g: number, b: number): number {
  const key = (r << 16) | (g << 8) | b;
  const had = cache.get(key);
  if (had !== undefined) return had;
  const lin = (c: number): number => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const l = y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  cache.set(key, l);
  return l;
}

/** The least difference in lightness that counts as showing. */
const TELLS = 15;

export interface Seen { foe: string; sky: string; hour: number; at: number;
  /** Pixels of it that stand out from what is behind them. */
  px: number;
  /** The same, as a share of all of it that is in the picture. */
  share: number }

/** Every sky there is, clear among them. */
export const skies = (): string[] => ['clear', ...Object.keys(content.weather?.kinds ?? {}).filter((k) => k !== 'clear')];

/** Everything that would hurt you, out in the open: what never comes up from under the ground is never stood in snow. */
export const foes = (): string[] => Object.values(content.enemies).filter((e) => e.dmg > 0 && !(e.id in depthEnemies)).map((e) => e.id);

/** Hours to look at, as parts of the day's round: broad day, the light half gone, dusk, and the middle of the night. */
export const HOURS = [0.3, 0.49, 0.52, 0.538, 0.55, 0.7];

/** One place, one hour and one sky, with every foe stood in it in turn, `at` steps off. */
export function seenIn(room: string, hour: number, sky: string, ats: number[], only = foes()): Seen[] {
  const out: Seen[] = [];
  const shell: Shell = setup(room, 60, 140, { touch: false, score: 0, silver: 0, live: false, hurt: 0, tick: 0, night: false, ticks: 2, cmds: [], flags: [['sky.is', sky]], gives: [], spawns: [], scale: 1, keep: false });
  const sim = shell.sim;
  sim.state.tick = Math.round(DAY_LENGTH * hour);
  sim.rs.actors.length = 0;
  const renderer = new Renderer();
  const bare = frame(shell, renderer);
  for (const id of only)
    for (const at of ats) {
      sim.spawn(id, sim.p.x + at, sim.p.y);
      const a = sim.rs.actors[0];
      a.ai.frozen = 1e6;
      a.dir = 'left';
      // What is under the ice is seen through it, where there is any: and wherever it is, as it comes up.
      if (sunk.has(content.enemies[id].spec.body ?? '')) a.act = 'swing';
      a.ai.max = a.hp;
      const rgb = frame(shell, renderer);
      sim.rs.actors.length = 0;
      let px = 0;
      let all = 0;
      for (let i = 0; i < rgb.length; i += 3) {
        if (rgb[i] === bare[i] && rgb[i + 1] === bare[i + 1] && rgb[i + 2] === bare[i + 2]) continue;
        all++;
        if (Math.abs(light(rgb[i], rgb[i + 1], rgb[i + 2]) - light(bare[i], bare[i + 1], bare[i + 2])) >= TELLS) px++;
      }
      out.push({ foe: id, sky, hour, at, px, share: all ? px / all : 0 });
    }
  return out;
}
