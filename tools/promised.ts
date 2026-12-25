// What happens at first light (`npm run qa -- promised`). Everything the game does while the player
// sleeps is told as it happens, or leaves something to be seen in the place its `trace` names; and what
// somebody has told the player to come to is never done without them (DawnEvent in src/engine/types.ts).

import { run } from '../src/engine/rules';
import { Sim, type Behaviour } from '../src/engine/sim';
import type { Cond, Content, Effect } from '../src/engine/types';

/** The flags that make these conditions hold (or fail, under a `not`), as far as flags can. */
function supposed(conds: Cond[], out: Record<string, number | string | boolean | undefined> = {}, yes = true): typeof out {
  for (const c of conds) {
    if ('not' in c) supposed([c.not], out, !yes);
    else if ('any' in c) supposed(yes ? c.any.slice(0, 1) : c.any, out, yes);
    else if ('flag' in c) out[c.flag] = yes ? c.is ?? c.min ?? true : undefined;
  }
  return out;
}

/** What can be seen in a place, all of it: how it looks, what is in it and who, and what is drawn. */
function seen(sim: Sim, room: string): string {
  sim.enterRoom(room, 160, 150);
  sim.step();
  sim.drain();
  return JSON.stringify([sim.lookOf(sim.room), sim.things().map((t) => [t.id, sim.lookOf(t)]), sim.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref).sort()]);
}

export function promises(content: Content, behaviours: Record<string, Behaviour>, elsewhere = ['oldroad', 'pinewood', 'inn', 'village', 'hall', 'wild_0_-4']): string[] {
  const bad: string[] = [];
  const events = content.dawn?.events ?? [];
  const told = (does: Effect[]): boolean => does.some((e) => 'say' in e || 'note' in e);
  const sets = (does: Effect[]): string[] => does.flatMap((e) => ('set' in e ? [e.set] : []));
  events.forEach((e, i) => {
    const name = `dawn event ${i + 1} (${sets(e.do).join(', ') || 'a note'})`;
    // (What is promised and not done says so by leaving its flag alone.)
    if (sets(e.do).length && !told(e.do) && !e.trace && !e.promised) bad.push(`${name}: happens, and is neither told nor to be seen anywhere`);
    if (e.trace) {
      const before = new Sim(content, { seed: 7, behaviours });
      const flags = supposed(e.if);
      const put = (s: Sim): void => { for (const [k, v] of Object.entries(flags)) if (v === undefined) delete s.state.flags[k]; else s.state.flags[k] = v; };
      put(before);
      const was = seen(before, e.trace);
      const after = new Sim(content, { seed: 7, behaviours });
      put(after);
      run(after, e.do);
      if (seen(after, e.trace) === was) bad.push(`${name}: leaves nothing to be seen at ${e.trace}`);
    }
    if (e.promised) {
      // Five mornings somewhere else, and it has still not been done.
      for (const room of elsewhere) {
        if (e.if.some((c) => 'at' in c && c.at.includes(room))) continue;
        const sim = new Sim(content, { seed: 7, behaviours });
        sim.enterRoom(room, 160, 150);
        for (const [k, v] of Object.entries(supposed(e.if))) if (v !== undefined) sim.state.flags[k] = v;
        for (let day = 0; day < 5; day++) behaviours.pass(sim, 'dawn');
        if (sim.state.flags[e.promised]) bad.push(`${name}: ${e.promised} was done with the player at ${room}, who had been told to come`);
      }
    }
  });
  // Somewhere it is done with the player there to see it.
  for (const flag of new Set(events.flatMap((e) => e.promised ?? []))) {
    const does = [...events.map((e) => e.do), ...Object.values(content.rooms).flatMap((r) => (r.rules ?? []).map((x) => x.do))].filter((d) => sets(d).includes(flag));
    if (!does.some(told)) bad.push(`${flag}: promised, and never seen to be done`);
  }
  return bad;
}
