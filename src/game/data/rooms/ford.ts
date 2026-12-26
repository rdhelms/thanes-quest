// The picture at the ford, which is also the one behind the title: it comes with the first part of
// the game, before the words do (see src/game/front.ts).

import type { LayerDef, SceneDef } from '../../../engine/types';

/** The usual winter backdrop. Seeds vary the skyline from screen to screen. */
export function backdrop(hz: number, seed: number, near = true): LayerDef[] {
  return [
    { t: 'sky', horizon: hz },
    { t: 'mountains', base: hz + 3, height: 54, seed, far: true },
    ...(near ? [{ t: 'mountains', base: hz + 5, height: 30, seed: seed + 1 }] : []),
    { t: 'treeline', y: hz + 4, seed: seed + 2, shade: 0.34, hmin: 5, hvar: 6, spacing: 5 },
    { t: 'snow', from: hz + 4 },
    { t: 'treeline', y: hz + 9, seed: seed + 3, shade: 0.2, hmin: 7, hvar: 9, spacing: 7 },
  ];
}

export const fordScene: SceneDef = {
  kind: 'outdoor', horizon: 60, walkTop: 86,
  layers: [
    ...backdrop(60, 71),
    { t: 'river', y: 126, w: 11, seed: 7 },
    { t: 'path', w: 12, pts: [[160, 172], [160, 150]] },
    { t: 'path', w: 12, pts: [[160, 102], [163, 84]] },
    { t: 'tufts', count: 26, seed: 72 },
  ],
  props: [
    { t: 'bridge', x: 160, y: 126, h: 50 },
    { t: 'pine', x: 40, y: 92, h: 60, seed: 71 },
    { t: 'pine', x: 250, y: 90, h: 54, seed: 72 },
    { t: 'pine', x: 300, y: 94, h: 66, seed: 73 },
    { t: 'signpost', x: 196, y: 158 },
    { t: 'boulder', x: 100, y: 160, r: 8, seed: 74 },
    { t: 'pine', x: 26, y: 184, h: 92, seed: 75 },
    { t: 'pine', x: 296, y: 186, h: 98, seed: 76 },
  ],
  // Hollowmere's smoke, over the trees: one thread, then one from every roof, then all of them bent by the wind.
  when: [
    { if: [{ not: { flag: 'hearth.lit' } }], props: [{ t: 'threads', x: 176, y: 72, v: 'one' }] },
    { if: [{ flag: 'hearth.lit' }, { not: { flag: 'winter.broken' } }], props: [{ t: 'threads', x: 176, y: 72, v: 'all' }] },
    { if: [{ flag: 'winter.broken' }], props: [{ t: 'threads', x: 176, y: 72, v: 'bent' }] },
  ],
};
