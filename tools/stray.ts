// Is anything ever shown to the player that was only meant for the game: a glimpse not settled on
// (engine/glimpse.ts), a blank not filled in, a value printed raw? Goes to every place there is within
// so many rings of the valley, and under it, looks at everything, and at every word it is told in,
// and presses every button, reading all that comes back.
//
//   npm run qa -- stray [rings]       PART=1/4 does a quarter of the places, for running the parts side by side

import { cryptId, roomOf, wildId } from '../src/engine/frontier';
import { tellings } from '../src/engine/glimpse';
import { Shell } from '../src/engine/shell';
import { planUnder } from '../src/engine/vaults';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

export const STRAY = /[\u27e6\u00a6\u27e7{}]|%[a-zA-Z]\b|\bundefined\b|\bNaN\b|\[object/;

/** Every string anywhere in what the game has just sent out. */
const strings = (x: unknown): string[] => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(strings) : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);

export function strayReport(rings: number, part = '1/1'): number {
  const [nth, of] = part.split('/').map(Number);
  const ids = Object.keys(content.rooms);
  for (let y = -rings; y <= rings; y++)
    for (let x = -rings; x <= rings; x++) {
      if (roomOf(content, wildId(x, y))) ids.push(wildId(x, y));
      if (roomOf(content, cryptId(x, y))) ids.push(cryptId(x, y));
      const plan = planUnder(content, x, y);
      for (let k = 0; plan && k < plan.rooms.length; k++) ids.push(`vault_${x}_${y}_${k}`);
    }
  const found = new Map<string, string>();
  let places = 0;
  let read = 0;
  ids.forEach((id, k) => {
    if (k % of !== nth - 1 || !roomOf(content, id)) return;
    places++;
    const kept = new Map<string, string>();
    const shell = new Shell(content, { get: (key) => kept.get(key) ?? null, set: (key, v) => void kept.set(key, v) }, false, behaviours);
    const sim = shell.sim;
    sim.state.flags.light = 1e9;
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom(id, 160, 150);
    sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc');
    const check = (line: string, texts: string[]): void => {
      for (const t of texts) if (read++, STRAY.test(t) && !found.has(t)) found.set(t, `${id}: ${line}`);
    };
    const say = (line: string): void => {
      sim.p.hp = sim.p.maxHp;
      sim.step([{ t: 'say', line }]);
      check(line, strings(sim.drain()));
    };
    check('(arriving)', strings(sim.drain()));
    const things = sim.things();
    // Every word of everything written about the place, whichever way it is being told.
    const texts = [sim.lookOf(sim.room), ...things.map((t) => sim.lookOf(t))].flatMap(tellings);
    const words = new Set(texts.flatMap((t) => t.toLowerCase().split(/[^a-z'-]+/)).filter((w) => w.length > 3));
    say('look');
    for (const t of things) {
      [sim.p.x, sim.p.y] = [t.x, Math.min(190, t.y + 4)];
      say(`look ${t.nouns[0]}`);
      say(`read ${t.nouns[0]}`);
    }
    for (const w of words) say(`look at the ${w}`);
    for (const t of things) {
      [sim.p.x, sim.p.y] = [t.x, Math.min(190, t.y + 4)];
      shell.modals = [];
      for (const o of shell.suggest()) {
        check('(a button)', [o.label, o.line]);
        if (sim.state.room === id) say(o.line);
      }
    }
  });
  for (const [t, where] of found) console.log(`${t.slice(0, 200)}\n        ${where}`);
  console.log(`stray: ${places} places${of > 1 ? ` (part ${part})` : ''}, ${read} texts read; ${found.size} with something in them that is not for the player.`);
  return found.size;
}
