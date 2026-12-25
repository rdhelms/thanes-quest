// A finished saga to begin from, for the tools and the tests that look at what goes on after the end.

import { moveIn, places } from '../src/engine/settle';
import { Shell } from '../src/engine/shell';
import { DAY_LENGTH } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

/** A saga as it stands the morning after the feast, with some of the country lived in. */
export function finished(n: number): Shell {
  const mem = new Map<string, string>();
  const shell = new Shell(content, { get: (q) => mem.get(q) ?? null, set: (q, v) => void mem.set(q, v) }, false, behaviours);
  const sim = shell.sim;
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'quest:hearth': 5, 'quest:north': 9, 'marta.met': true, 'winter.broken': true, 'winter.tick': DAY_LENGTH * 6, 'thaw.home': true, 'home.cup': true, 'home.sat': true, 'home.done': true, 'hall.thaw': false, 'marta.told': true, 'marta.thaw': true, gentle: true, 'farm.stray': true });
  sim.state.tick = Math.round(DAY_LENGTH * 8.1);
  sim.enterRoom('village', 160, 150);
  for (const p of places(sim).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).slice(0, n)) moveIn(sim, p.id);
  sim.step();
  sim.drain();
  shell.modals = [];
  return shell;
}
