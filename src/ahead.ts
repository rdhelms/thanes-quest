// Country is made as it is walked into, and making a place takes a moment that a slow phone feels
// as a hitch. So while nothing much is happening (a box is being read, or the hero is standing
// still with nothing after him), the places next door are made ready, a little between every two frames; and
// while he walks, the one he is making for, before he gets there. If he gets there first, what is
// left of it is done as he comes in.

import { threat } from './engine/combat';
import type { Renderer } from './engine/render';
import { PH, PW } from './engine/scene';
import type { Shell } from './engine/shell';
import type { Sim } from './engine/sim';
import { lacksUnder } from './engine/vaults';
import { betweenFrames } from './frames';

/** How near the edge of the picture somebody walking to it is taken to mean it, and to be about to leave. */
const [NEAR, LEAVING] = [130, 60];
/** How long he has to be found standing for it to be more than a pause between two steps, in milliseconds. */
const STOOD = 750;

export function lookAhead(shell: Shell, renderer: Renderer): void {
  let of: Sim | null = null;
  let from = '';
  /** What is still to be made ready, and how far it has come. */
  let jobs = new Map<string, Generator<void>>();
  let walked = 0;
  betweenFrames((until) => {
    const now = performance.now();
    // Not before the title is up.
    if (shell.uiTick < 10) return;
    // (On the title page, the game that waits there to be taken up.)
    const waits = shell.awaited;
    const sim = waits ?? shell.sim;
    const { room, player: p } = sim.state;
    // Nor while a part of the game that a place may want is still on its way.
    if (lacksUnder(sim.content, room)) return;
    const exits = sim.room.exits ?? {};
    if (room !== from || sim !== of) {
      [from, of] = [room, sim];
      // First the ground of this place that is past the foot of a phone's screen, for when the picture is lifted.
      jobs = new Map([room, ...Object.values(exits), ...(sim.room.doors ?? []).map((d) => d.to)].filter((id): id is string => !!id).map((id) => [id, renderer.ready(sim, id)]));
    }
    const walking = !!(p.mdx || p.mdy) && !shell.modal;
    if (walking) walked = now;
    if (!jobs.size || (!walking && !shell.modal && (now - walked < STOOD || sim.rs.actors.some((a) => threat(sim, a))))) return;
    let id: string | undefined = jobs.keys().next().value;
    if (walking) {
      // How far he has to go to each side he is walking toward: the nearest is the one he means.
      const { walkTop } = sim.scene();
      const ways: [string | undefined, number][] = [];
      if (p.mdx) ways.push(p.mdx > 0 ? [exits.e, PW - p.x] : [exits.w, p.x]);
      if (p.mdy) ways.push(p.mdy < 0 ? [exits.n, (p.y - walkTop) * 2] : [exits.s, (PH - p.y) * 2]);
      const [to, far] = ways.sort((a, b) => a[1] - b[1])[0];
      if (far > NEAR) return;
      id = to;
      // Not much time is left for it: the frames make room.
      if (far < LEAVING) until = Math.max(until, now + 25);
    }
    const job = id && jobs.get(id);
    if (!job) return;
    while (performance.now() < until) if (job.next().done) return void jobs.delete(id!);
  });
}
