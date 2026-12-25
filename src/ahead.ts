// Country is made as it is walked into, and making a place takes a moment that a slow phone feels
// as a hitch. So while nothing much is happening (a box is being read, or the hero is standing
// still with nothing after him), the places next door are made ready, a little at a time.

import { threat } from './engine/combat';
import { roomOf } from './engine/frontier';
import type { Shell } from './engine/shell';
import { lacksUnder } from './engine/vaults';
import { everySoOften } from './frames';

export function lookAhead(shell: Shell): void {
  let from = '';
  let jobs: (() => unknown)[] = [];
  everySoOften(150, () => {
    // Not before the title is up.
    if (shell.uiTick < 10) return;
    const { sim } = shell;
    const { room, player: p } = sim.state;
    // Nor while a part of the game that a place may want is still on its way.
    if (lacksUnder(sim.content, room)) return;
    if (room !== from) {
      from = room;
      const next = [...new Set([...Object.values(sim.room.exits ?? {}), ...(sim.room.doors ?? []).map((d) => d.to)])].filter((id): id is string => !!id);
      // Each in two bites: what the place is, and then the picture of it.
      jobs = next.flatMap((id) => [() => roomOf(sim.content, id), () => shell.sim === sim && roomOf(sim.content, id) && sim.scene(id)]);
    }
    if (!jobs.length || (!shell.modal && (p.mdx || p.mdy || sim.rs.actors.some((a) => threat(sim, a))))) return;
    jobs.shift()!();
  });
}
