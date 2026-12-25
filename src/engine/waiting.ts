// Waiting: what a place wants that only time brings. A rune that shows after dark, a flower that
// opens at night under a clear sky, a hilltop with its view lost in a fog: each is there for whoever
// waits for it, and nobody should have to know that waiting can be typed. `awaits` says what a place
// is waiting on, when that is the one thing missing, so that a button can offer it (Content.offers);
// `waitFor` does the waiting, by the clock and the cold that hold for everybody.

import { knownOf } from './brew';
import { camp, coldOn, drift, feed, fireNear, woodHere } from './cold';
import { threat } from './combat';
import { cellOf } from './frontier';
import { isTop } from './land';
import { all } from './rules';
import { DAY_LENGTH, type Sim } from './sim';
import type { ThingDef } from './types';
import { plantShows, skylineLost } from './weather';

/** What there is to wait for: dark, daylight, a clear night sky, or the view from a hilltop. */
export type Awaited = 'night' | 'day' | 'sky' | 'view';

const dark = (sim: Sim): boolean => sim.daylight() < 0.35;

/** Is this something the player knows to look for: had before, tasted, or told of when they asked where it is to be had? */
function sought(sim: Sim, item: string): boolean {
  const f = sim.state.flags;
  return !!f[`sought.${item}`] || !!f[`make.seen.${item}`] || !!f[`brew.seen.${item}`] || (sim.p.inv[item] ?? 0) > 0 || knownOf(sim, item).length > 0;
}

/** What is to be had here at some other hour, and has not been taken. */
function hidden(sim: Sim): ThingDef[] {
  const rs = sim.rs;
  const back = (t: ThingDef): boolean => !rs.gone.includes(t.id) || (!!t.regrow && sim.state.tick - (rs.goneAt?.[t.id] ?? sim.state.tick) >= t.regrow);
  return (sim.room.things ?? []).filter((t) => t.when === 'night' && t.take && back(t) && sought(sim, t.take) && all(sim, t.if));
}

/** Is this what the place is waiting on, and nothing else in the way? */
export function awaits(sim: Sim, what: Awaited): boolean {
  if (sim.rs.actors.some((a) => threat(sim, a))) return false;
  if ((sim.room.waits ?? []).some((w) => w.for === what && (what === 'night') !== dark(sim) && all(sim, w.if))) return true;
  if (sim.room.scene.kind !== 'outdoor') return false;
  if (what === 'night') return !dark(sim) && hidden(sim).length > 0;
  if (what === 'sky') return dark(sim) && hidden(sim).some((t) => !plantShows(sim, t.take!));
  // From the top of a hill, by day and in clear air, the country round about goes on the map.
  const at = cellOf(sim.content, sim.state.room);
  if (!at || !sim.content.land || !isTop(sim.content, ...at) || sim.state.flags[`spy.${sim.state.room}`]) return false;
  return what === 'day' ? dark(sim) : !dark(sim) && skylineLost(sim);
}

/** Is waiting here only waiting: by a fire, under a roof, or where the cold does not bite? */
export const sheltered = (sim: Sim): boolean => !coldOn(sim) || drift(sim) >= 0;

/** Could the wait be got through by a fire: none yet, and wood and a way to light it? */
export const wantsFire = (sim: Sim): boolean => !sheltered(sim) && !fireNear(sim) && woodHere(sim) && (['night', 'day', 'sky', 'view'] as Awaited[]).some((w) => awaits(sim, w));

/** Wait until it has come: hour by hour, with the fire kept in where there is one. False if it had not come in two days. */
export function waitFor(sim: Sim, what: Awaited): boolean {
  const by = camp(sim)?.room === sim.state.room && fireNear(sim);
  const there = (): boolean => (what === 'night' ? dark(sim) : what === 'day' ? sim.daylight() > 0.9 : what === 'sky' ? dark(sim) && hidden(sim).every((t) => plantShows(sim, t.take!)) : sim.daylight() > 0.9 && !skylineLost(sim));
  for (let t = 0; t < 2 * DAY_LENGTH && !there(); t += 100) {
    if (by) feed(sim, sim.state.tick + 500);
    sim.passTime(100);
  }
  return there();
}
