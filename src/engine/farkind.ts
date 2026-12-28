import { countryAt } from './frontier';
import type { Content } from './types';

/** What a common kind of robber or wolf is at a place past the first wall: one of the country's own, if it has any (game/data/marauders.ts). */
export function ofLand(c: Content, X: number, Y: number, kind: string): string {
  const own = `${countryAt(c, X, Y)?.look}${kind}`;
  return c.enemies[own]?.kin === kind ? own : kind;
}
