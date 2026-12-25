// The Elder's work, played: every place within so many rings that she could send somebody to, taken
// on, gone to and finished, as things stand in the winter, after the thaw, and when it thaws while
// the job is out; by day and by night; by somebody who goes straight in, and by somebody who stands
// at the edge and watches first. A job is done when she would pay for it. If it is not done at the
// first visit, whoever has it goes back by daylight, once: if it is not done then, it cannot be.

import { kindAt, roomOf, wildId } from '../src/engine/frontier';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { routeTo } from '../src/engine/walk';
import { BOUNTY_KINDS, behaviours, setJob, wantsDoing } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { DECENT, brawl } from './brawl';

type Season = 'winter' | 'thaw' | 'thaws meanwhile';
type Manner = 'goes in' | 'watches first';
const WAYS: [number, Manner][] = [[0.2, 'goes in'], [0.2, 'watches first'], [0.7, 'goes in']];

/** What the end of the first story leaves behind it, and somebody well able to look after themselves. */
function thane(season: Season): Sim {
  const sim = new Sim(content, { behaviours });
  sim.state.flags['hearth.lit'] = true;
  if (season === 'thaw') thaw(sim);
  sim.state.tick = DAY_LENGTH * 6;
  Object.assign(sim.p, { hp: 400, maxHp: 400 });
  sim.p.skills.blade = { lv: 40, xp: 0 } as never;
  for (const it of ['longsword', 'shield', 'mail']) sim.p.inv[it] = 1;
  Object.assign(sim.p, { weapon: 'longsword', armor: 'mail' });
  return sim;
}
function thaw(sim: Sim): void {
  for (const f of ['winter.broken', 'thaw.home']) sim.state.flags[f] = true;
  sim.state.flags['winter.tick'] = -2 * DAY_LENGTH;
}

const foes = (sim: Sim) => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && content.enemies[a.ref]?.ai !== 'prey');

/** Stand and look on. (Whether anybody could live through that is for `qa -- fights` to say.) */
function watch(sim: Sim, ticks: number, over: () => boolean): void {
  for (let t = 0; t < ticks && !over(); t++) {
    sim.p.hp = sim.p.maxHp;
    sim.step();
  }
}

/** Deal with whatever is here: walk to the nearest of it, round whatever is in the way, and fight. */
function clear(sim: Sim, room: string): void {
  for (let go = 0; go < 150 && !sim.state.flags['bounty.done'] && !sim.p.dead; go++) {
    // Walked into a doorway on the way round something: out again, and on.
    if (sim.state.room !== room) sim.enterRoom(room, 160, 150);
    sim.p.hp = sim.p.maxHp;
    const f = foes(sim).sort((a, b) => Math.hypot(a.x - sim.p.x, a.y - sim.p.y) - Math.hypot(b.x - sim.p.x, b.y - sim.p.y))[0];
    if (!f) {
      for (let t = 0; t < 40; t++) sim.step();
      if (!foes(sim).length) return;
      continue;
    }
    // To one hand of it or the other, whichever there is a way to, on a level with it.
    const level = (): boolean => Math.abs(f.x - sim.p.x) < 26 && Math.abs(f.y - sim.p.y) <= 7;
    for (let t = 0; t < 40 && !level(); t++) {
      const sides = [f.x - 20, f.x + 20].map((x) => routeTo(sim.scene(), sim.p.x, sim.p.y, x, f.y)).filter((r) => r.length);
      const ends = (r: typeof sides[number]): number => Math.hypot(r[r.length - 1].x - f.x, (r[r.length - 1].y - f.y) * 3);
      const way = sides.sort((r, q) => ends(r) - ends(q) || r.length - q.length)[0];
      if (!way) break;
      for (const step of way.slice(0, 12)) {
        sim.step([{ t: 'move', dx: step.dx, dy: step.dy }]);
        if (sim.state.room !== room) break;
      }
      if (sim.state.room !== room) break;
    }
    if (sim.state.room !== room) continue;
    sim.step([{ t: 'move', dx: 0, dy: 0 }]);
    sim.p.hp = sim.p.maxHp;
    brawl(sim, DECENT, 60);
  }
}

/** Go to a place by whichever way in lies nearest home. */
function go(sim: Sim, id: string, hour: number): void {
  sim.enterRoom('village', 160, 150);
  sim.state.tick = Math.ceil(sim.state.tick / DAY_LENGTH) * DAY_LENGTH + Math.round(hour * DAY_LENGTH);
  const [x, y] = id.split('_').slice(1).map(Number);
  const sc = sim.scene(id);
  const [px, py] = Math.abs(x) > Math.abs(y) ? [x > 0 ? 10 : 309, 150] : [160, y > 0 ? sc.walkTop + 4 : 194];
  sim.enterRoom(id, px, py);
}

function play(x: number, y: number, kind: string, season: Season, hour: number, how: Manner): 'none' | 'first' | 'second' | 'never' | 'unpaid' {
  const sim = thane(season);
  if (!wantsDoing(sim, x, y)) return 'none';
  const id = wildId(x, y);
  setJob(sim, { x, y, kind }, 'Elder Marta');
  if (season === 'thaws meanwhile') thaw(sim);
  const done = (): boolean => !!sim.state.flags['bounty.done'];
  let visits = 0;
  for (const at of [hour, 0.2]) {
    visits++;
    go(sim, id, at);
    if (how === 'watches first') watch(sim, 1600, () => done() || sim.state.room !== id);
    if (!done()) clear(sim, id);
    // A look round, before going.
    for (let t = 0; t < 200 && !done() && sim.state.room === id; t++) sim.step();
    if (done()) break;
  }
  if (!done()) return 'never';
  const gold = sim.p.gold;
  behaviours.bountyPay(sim, 'Elder Marta');
  return sim.p.gold > gold && !sim.state.flags['bounty.room'] ? (visits > 1 ? 'second' : 'first') : 'unpaid';
}

/** Something with a lair of its own (the Greyback), asked for by whoever lives near it. */
function hunt(kind: string, season: Season, hour: number, how: Manner): boolean {
  const sim = thane(season);
  sim.setQuest(kind, 1);
  behaviours.haunt(sim, kind);
  const id = String(sim.state.flags[`goal.${kind}`]);
  if (season === 'thaws meanwhile') thaw(sim);
  go(sim, id, hour);
  if (how === 'watches first') watch(sim, 1600, () => false);
  clear(sim, id);
  return Number(sim.state.flags[`quest:${kind}`]) >= 2;
}

/** SEED=n lays the country out as another world would have it, to try places this one does not hold. */
export function jobsReport(rings: number, part = '1/1'): void {
  if (process.env.SEED) {
    content.frontier!.seed = Number(process.env.SEED);
    // Which houses people come back to is chosen by hand, for the one world there is.
    delete content.settle;
  }
  const [nth, of] = part.split('/').map(Number);
  const tally: Record<string, number> = {};
  const failed: string[] = [];
  let jobs = 0;
  let k = 0;
  for (let y = -rings; y <= rings; y++)
    for (let x = -rings; x <= rings; x++) {
      const kind = kindAt(content, x, y);
      if (!kind || !BOUNTY_KINDS.includes(kind) || k++ % of !== nth - 1) continue;
      for (const season of ['winter', 'thaw', 'thaws meanwhile'] as Season[])
        for (const [hour, how] of WAYS) {
          const end = play(x, y, kind, season, hour, how);
          if (end === 'none') continue;
          jobs++;
          const row = `${kind.padEnd(9)} ${season}`;
          tally[`${row}|${end}`] = (tally[`${row}|${end}`] ?? 0) + 1;
          if (end === 'never' || end === 'unpaid') failed.push(`${end}: ${roomOf(content, wildId(x, y))!.name} (${x},${y}) ${kind}, ${season}, ${hour < 0.5 ? 'by day' : 'by night'}, ${how}`);
        }
    }
  if (nth === 1)
    for (const h of content.frontier?.haunts ?? [])
      for (const season of ['winter', 'thaw', 'thaws meanwhile'] as Season[])
        for (const [hour, how] of WAYS) {
          jobs++;
          if (!hunt(h.kind, season, hour, how)) failed.push(`never: ${h.kind}, ${season}, ${hour < 0.5 ? 'by day' : 'by night'}, ${how}`);
        }
  for (const [row, n] of Object.entries(tally).sort()) console.log(`${row.replace('|', '  ').padEnd(40)} ${n}`);
  if (process.env.VERBOSE) for (const f of failed) console.log(`  ${f}`);
  else for (const f of failed.slice(0, 20)) console.log(`  ${f}`);
  console.log(`${jobs} jobs played in ${rings} rings${of > 1 ? ` (part ${part})` : ''}: ${failed.length} cannot be finished.`);
}
