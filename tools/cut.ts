// Every line that has to fit in a row of a menu, and whether it does: a row too long for its box
// loses its end, and what was cut off was often the very thing that told two rows apart.
//
//   npm run qa -- cut [<dir of saves>]
//
// Conversation rows are read for everybody, whatever has to be so for them to show. The bag, what can
// be done with each thing in it, and what can be brewed, made, cooked and cast are opened with
// everything in the pack, in each of the saved games as well as a new one.

import { bagRows, command, itemActions, weighed } from '../src/engine/commands';
import { holds } from '../src/engine/country';
import { ROW } from '../src/engine/font';
import { Sim } from '../src/engine/sim';
import type { ChoiceRow, GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { choices } from '../src/game/data/choices';
import { raise } from '../src/game/data/raise';
import { finished } from './finished';

const ASKED = ['brew', 'make', 'cook', 'sew', 'forge', 'carve', 'cast', 'trade', 'sell', 'buy', 'give', 'read', 'tell news', 'work'];

export interface Cut {
  read: number;
  /** The rows too long for their box, each with where it was met. */
  long: string[];
}

export function cutRows(saves: { name: string; state: GameState }[] = []): Cut {
  const states: { name: string; state?: GameState }[] = [{ name: 'a new game' }, ...saves];
  const seen = new Map<string, string>();
  const put = (text: string, where: string): void => void (seen.has(text) || seen.set(text, where));
  const rows = (rs: ChoiceRow[], where: string): void => {
    for (const r of rs) {
      put(r.label, where);
      if (r.rows) rows(r.rows, `${where} / ${r.label}`);
    }
  };
  // What a work puts to the player at each stage, and whom it might have to help; and what comes out of a full pack.
  for (const [id, stages] of Object.entries(choices)) stages.forEach((s, n) => s.ways.forEach((w) => put(`${w.label}: ${w.but}`, `${id}, stage ${n + 1}`)));
  const R = raise.words;
  for (const [a, b] of [['stormRope', 'stormRopeBut'], ['stormStay', 'stormStayBut'], ['stormHome', 'stormHomeBut'], ['stormLeave', 'stormHomeBut'], ['tornGo', 'tornGoBut'], ['tornStay', 'tornStayBut']] as const) put(`${R[a]}: ${R[b]}`, 'a storm, or trouble at home');
  const { sim: end } = finished(7);
  for (const h of holds(end)) end.state.flags[`helped.${h.id}`] = 1;
  for (const w of raise.works) {
    end.enterRoom(w.room, 160, 160);
    end.state.flags[`pass.${w.room}`] = true;
    end.rs.actors = [];
    for (const line of [w.say, choices[w.id][0].ways[0].say, 'ask for hands']) {
      command(end, line);
      for (const e of end.drain()) if (e.t === 'choose') rows([{ label: e.title }, ...e.rows], `${w.id}: ${line}`);
    }
  }
  for (const it of Object.values(content.items)) if (it.weight && !it.keep && it.kind !== 'potion') put(end.text('makeRoom', end.named(it.id, 3, true)), 'a full pack');
  for (const { name, state } of states) {
    const sim = new Sim(content, { behaviours, ...(state ? { saved: structuredClone(state) } : {}) });
    for (const c of Object.values(content.chars)) for (const m of c.menu ?? []) put(sim.fill(m.label), `${name}: ${c.name}`);
    for (const id of Object.keys(content.items)) sim.give(id, 12);
    for (const w of Object.values(content.words)) sim.teach(w.id);
    sim.p.gold = 999;
    for (const r of bagRows(sim)) put(weighed(r.label, r.weight), `${name}: the bag`);
    for (const id of Object.keys(content.items)) for (const a of itemActions(sim, id)) put(a.label, `${name}: ${id}`);
    sim.drain();
    const stand = (where: string): void => {
      for (const line of ASKED) {
        sim.step([{ t: 'say', line }]);
        for (const e of sim.drain()) if (e.t === 'choose') rows([{ label: e.title.split('\n')[0].slice(0, ROW) }, ...e.rows], `${where}: ${line}`);
      }
    };
    stand(name);
    for (const r of Object.values(content.rooms)) {
      if (!r.npcs?.length) continue;
      sim.enterRoom(r.id, 160, 140);
      const a = sim.rs.actors.find((k) => k.kind === 'npc');
      if (a) [sim.p.x, sim.p.y] = [a.x + 8, a.y + 2];
      stand(`${name}: ${r.id}`);
    }
  }
  return { read: seen.size, long: [...seen].filter(([t]) => t.length > ROW).map(([t, w]) => `${t.length}  ${t}   (${w})`) };
}
