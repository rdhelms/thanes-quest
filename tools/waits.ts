// Moments: what a scene is waiting on, and whether it takes it. Some places stop and look at the
// player: a hearth laid and wanting a spark, a place made at a fire, somebody who has just spoken, a
// stag that does not run, a body in the snow. Each scene in scenes.ts says which of these it is
// (`waits`), each of them stands for the ways somebody would answer it (WAITS), and every one of
// those has to be taken, or be given an answer that is true of it. Listed is each that is not:
//
//   - a stock refusal, a place's all-purpose aside, or nothing at all;
//   - a word the game does not know;
//   - and whatever, meant kindly, gets the hero hurt, or somebody's sword drawn.
//
//   npm run qa -- waits <dir>     (ONLY=<scenes>; VERBOSE=1 shows every answer)

import { Sim } from '../src/engine/sim';
import { hostile, keeping } from '../src/engine/combat';
import type { Behaviour } from '../src/engine/sim';
import type { Content } from '../src/engine/types';
import { prepare, stockTexts, typeLine, WAITS, type Scene } from './scenes';

/** Refusals that are said of anything, though the scene check lets them by. */
const SHRUG = /You think better of it|to nobody in particular|to whoever is listening|Nobody (?:here )?(?:has asked you|wants it)|Nothing comes of it|a trail crosses another|You nod\. Nods are free|swallows the words|does not know the word/;

export function waitsCheck(content: Content, behaviours: Record<string, Behaviour>, scenes: Scene[], dir: string): number {
  const stock = stockTexts();
  const asides = new Set([...Object.values(content.rooms), ...Object.values(content.frontier?.marches?.crossings ?? {})].flatMap((r) => (r.asides ?? []).flatMap((a) => a.say)));
  const only = process.env.ONLY?.split(',');
  let tried = 0;
  let wrong = 0;
  for (const s of scenes) {
    if (!s.waits || (only && !only.includes(s.id))) continue;
    const state = prepare(s, dir);
    const whom = s.whom ?? s.people ?? [];
    const lines = new Set(s.waits.flatMap((w) => WAITS[w].flatMap((l) => (l.includes('%') ? whom.map((p) => l.replace('%', p)) : [l]))));
    const angry = (sim: Sim): number => sim.rs.actors.filter((a) => hostile(sim, a) && !keeping(sim, a) && !(a.ai.held ?? 0)).length;
    // How it goes with the hero saying nothing.
    const still = new Sim(content, { saved: structuredClone(state), behaviours });
    for (let i = 0; i < 100; i++) still.step();
    for (const line of lines) {
      const sim = new Sim(content, { saved: structuredClone(state), behaviours });
      const { said, notes } = typeLine(sim, line);
      for (let i = 0; i < 90; i++) sim.step();
      const all = [...said, ...notes].join(' / ').replace(/\n+/g, ' ');
      const what = !all ? 'nothing said'
        : said.some((t) => stock.some((re) => re.test(t.trim())) || SHRUG.test(t)) ? 'refused'
        : said.length && said.every((t) => asides.has(t)) ? 'only the place talking'
        : sim.p.hp < still.p.hp - 1 || angry(sim) > angry(still) ? 'somebody is up and fighting'
        : '';
      tried++;
      if (what) wrong++, console.log(`${s.id}: "${line}": ${what}: ${all.slice(0, 160)}`);
      else if (process.env.VERBOSE) console.log(`  ${s.id}: "${line}": ${all.slice(0, 200)}`);
    }
  }
  console.log(`waits: ${tried} answers to ${scenes.filter((s) => s.waits).length} scenes that wait on one; ${wrong} refused.`);
  return wrong;
}
