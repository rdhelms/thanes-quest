// Is everything that is open on the quest list?

import { tasks } from '../src/engine/goals';
import { waitsFor } from '../src/engine/settle';
import type { Sim } from '../src/engine/sim';

/** Everything a state says is open, read off the flags and the bag alone, that the quest list leaves out. */
export function unlisted(sim: Sim): string[] {
  const f = sim.state.flags;
  const { open } = tasks(sim);
  const has = (id: string): boolean => open.some((t) => t.id === id || t.id.startsWith(`${id}:`));
  const out: string[] = [];
  for (const [k, v] of Object.entries(f)) {
    const [a, b, c] = k.split(/[.:]/);
    if (k.startsWith('quest:') && sim.content.quests[k.slice(6)] && Number(v) > 0 && Number(v) < sim.content.quests[k.slice(6)].done && !has(k.slice(6))) out.push(k);
    if (a === 'need' && b && !c && v && (f[`${k}.told`] || f[`${k}.near`] || f[`${k}.den`] === 'led') && !has(`want:${b}`)) out.push(`${k} (${v})`);
    if (k.startsWith('word.m.') && v === 1 && !has(k)) out.push(k);
    if (a === 'back' && c === 'roof' && v && !f[`back.${b}.come`] && !f[`shut.${b}`] && !has(`house:${b}`)) out.push(k);
    if (a === 'asked' && v && !has('house') && waitsFor(sim, k.slice(6))) out.push(k);
  }
  for (const i of [sim.content.country?.load.item, sim.content.country?.ewe.item]) if (i && sim.p.inv[i] > 0 && !open.some((t) => t.id.startsWith('want:') && f[`need.${t.id.split(':')[1]}.den`] === 'led')) out.push(`the ${sim.content.items[i].name}, carried`);
  for (const t of open) if (t.small && !t.where) out.push(`${t.id} says nowhere to go`);
  return out;
}
