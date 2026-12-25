// Country is made as it is walked into, and making a place takes a moment that a slow phone feels
// as a hitch. So while nothing much is happening (a box is being read, or the hero is standing
// still with nothing after him), the places next door are made ready, a little at a time; and
// while he walks, the one he is coming to, before he gets there.

import { threat } from './engine/combat';
import { roomOf } from './engine/frontier';
import { PH, PW } from './engine/scene';
import type { Shell } from './engine/shell';
import { lacksUnder } from './engine/vaults';
import { mainGround } from './engine/walk';
import { everySoOften } from './frames';

/** How near the edge of the picture somebody walking to it is taken to mean it. */
const NEAR = 60;
/** How many looks in a row he has to be found standing for it to be more than a pause between two steps. */
const STOOD = 5;

export function lookAhead(shell: Shell): void {
  let from = '';
  let jobs: { id: string; draw: boolean }[] = [];
  let stood = 0;
  everySoOften(150, () => {
    // Not before the title is up.
    if (shell.uiTick < 10) return;
    const { sim } = shell;
    const { room, player: p } = sim.state;
    // Nor while a part of the game that a place may want is still on its way.
    if (lacksUnder(sim.content, room)) return;
    const exits = sim.room.exits ?? {};
    if (room !== from) {
      from = room;
      const next = [...new Set([...Object.values(exits), ...(sim.room.doors ?? []).map((d) => d.to)])].filter((id): id is string => !!id);
      // Each in two bites: what the place is, and then the picture of it, with where in it anybody can stand.
      jobs = next.flatMap((id) => [{ id, draw: false }, { id, draw: true }]);
    }
    const walking = !!(p.mdx || p.mdy) && !shell.modal;
    stood = walking ? 0 : stood + 1;
    if (!walking && !shell.modal && stood < STOOD) return;
    if (!jobs.length || (!shell.modal && !walking && sim.rs.actors.some((a) => threat(sim, a)))) return;
    let job: (typeof jobs)[number] | undefined = jobs[0];
    if (walking) {
      const { walkTop } = sim.scene();
      const to = p.mdx > 0 && p.x > PW - NEAR ? exits.e : p.mdx < 0 && p.x < NEAR ? exits.w : p.mdy < 0 && p.y < walkTop + NEAR / 2 ? exits.n : p.mdy > 0 && p.y > PH - NEAR / 2 ? exits.s : undefined;
      job = jobs.find((j) => j.id === to);
    }
    if (!job) return;
    jobs.splice(jobs.indexOf(job), 1);
    if (!roomOf(sim.content, job.id) || !job.draw) return;
    mainGround(sim.scene(job.id));
  });
}
