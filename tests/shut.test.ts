// Whatever is shut opens, or says why it does not and what would open it: a door that only ever
// says no, to somebody who has just learned a word that means "open", is a promise broken.
import { describe, expect, it } from 'vitest';
import { sights, wildId } from '../src/engine/frontier';
import { Sim } from '../src/engine/sim';
import type { SimEvent } from '../src/engine/types';
import { nearestVault, planOf, vaultId } from '../src/engine/vaults';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

const SHUT = ['door', 'barrow', 'chest', 'gap', 'lock', 'hatch', 'hut', 'hall'];

/** In a place, by one thing in it, with every word known and nobody else about. */
function by(room: string, id: string): Sim {
  const sim = new Sim(content, { seed: 3, behaviours });
  for (const w of Object.values(content.words)) sim.teach(w.id);
  Object.assign(sim.state.flags, { 'hall.sat': true, 'gate.met': true, 'camp.cleared': true });
  sim.enterRoom(room, 160, 150, 'up');
  sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
  const t = sim.things().find((x) => x.id === id)!;
  [sim.p.x, sim.p.y] = [t.x, Math.max(t.y + 6, 114)];
  sim.drain();
  return sim;
}
const words = (ev: SimEvent[]): string => ev.flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ');
/** One line, and as long as it takes to walk to where it is done. */
function does(sim: Sim, line: string): { said: string; opened: boolean } {
  const { room } = sim.state;
  const was = JSON.stringify([sim.state.flags, sim.p.inv, sim.p.gold]);
  sim.step([{ t: 'say', line }]);
  const ev = sim.drain();
  // (A walk to a door is the browser's to make: it says which.)
  return { said: words(ev), opened: ev.some((e) => e.t === 'walk' && e.door !== undefined) || sim.state.room !== room || JSON.stringify([sim.state.flags, sim.p.inv, sim.p.gold]) !== was };
}

/** What is told of what would open it, or of why it is not the player's to open. */
const WHY = /would|wants|word|village|shut|gone|empty|nothing in it|no way|no door|belongs|yours|frozen|key|dig|fell in/i;

const vaults = new Map<string, string>();
for (let x = -14; x <= 14; x++) for (let y = -14; y <= 14; y++) {
  const p = planOf(content, x, y);
  if (p && !vaults.has(p.def.id)) vaults.set(p.def.id, wildId(x, y));
}

describe('what is shut', () => {
  it('opens to somebody who tries it, or says why it does not', () => {
    const bad: string[] = [];
    let n = 0;
    for (const room of new Set([...Object.keys(content.rooms), ...sights(content).keys(), ...vaults.values()])) {
      const seen = new Sim(content, { seed: 3, behaviours });
      seen.enterRoom(room, 160, 150, 'up');
      for (const t of seen.things()) {
        const noun = t.nouns.find((q) => SHUT.includes(q));
        // (A town far off across the snow, or the wall of a country, is not a thing to be opened.)
        if (!noun || /^(?:town|wall)$/.test(t.id)) continue;
        for (const word of new Set([noun, ...t.nouns.filter((q) => SHUT.includes(q))])) {
          n++;
          const { said, opened } = does(by(room, t.id), `open ${word}`);
          if (!opened && !WHY.test(said)) bad.push(`${room}: open ${word}: ${said.slice(0, 140) || '(nothing)'}`);
        }
      }
    }
    expect(bad).toEqual([]);
    expect(n).toBeGreaterThan(20);
  });

  it('sends whoever tries the barrow in the valley to one that opens, once, and marks it', () => {
    const at = nearestVault(content, 'barrow')!;
    const id = wildId(...at);
    for (const line of ['veth', 'open the door', 'open the barrow', 'push the barrow', 'enter the barrow']) {
      const sim = by('barrow', 'door');
      const { said } = does(sim, line);
      expect(said, line).toMatch(/village/);
      expect(said, line).toMatch(/older mounds.*Hollowmere/);
      expect(sim.state.flags[`goal.${id}`], line).toBe(id);
      sim.p.cd = {};
      expect(does(sim, line).said, line).not.toMatch(/older mounds/);
    }
    // And the one they are sent to does open, to the same word.
    const there = by(id, 'barrow');
    expect(does(there, 'dig').opened).toBe(true);
    there.p.cd = {};
    expect(does(there, 'veth').said).toMatch(/slab goes back/);
    expect(there.state.flags[`${vaultId(...at)}.open`]).toBe(true);
  });
});
