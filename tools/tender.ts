// Tender: what is said to, of and near somebody is taken as it was meant. Two things are tried.
//
// Names. In every place, every name its words have in them (cut in a wall, on a stone, spoken of) is
// looked at, called, touched, told something and left something. None of it may be answered as if the
// name were a thing: "only part of the scenery", "the herdis", a word the game does not know.
//
// Offers. Wherever somebody keeps their own ground, from outside it, something is shared with them,
// offered them and asked of them, and whatever is there is read and looked at. None of it may bring
// anybody to blows: a fight is for those who ask for one.
//
//   npm run qa -- tender <dir>     (<dir>: states kept by STATES=<dir> npm test; PART=1/4; VERBOSE=1 lists every line)

import { hostile, keeping } from '../src/engine/combat';
import { roomOf } from '../src/engine/frontier';
import { Sim } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { finished } from './finished';
import { Player } from './player';

/** What may not be said of a name: `%n` is the name. */
const THING = ['part of the scenery', 'does not know the word "%n"', 'only the word of', '\\b[Tt]he %n\\b(?! (?:stone|farm|croft|road|name|crossing|ferry|hall))'];
const TO_NAME = ['look at %', 'touch %', 'take %', 'take % by the hand', 'push %', 'kiss %', 'cover %', 'thank %', 'tell % that it is over', 'ask % about spring', 'say goodnight to %', 'leave the meat for %', 'give % the meat', '%'];

/** The names in what a place says, wherever a line of it says "name", and people spoken of by theirs. */
export function namesIn(sim: Sim): string[] {
  const texts = [sim.lookOf(sim.room), ...sim.things().map((t) => sim.lookOf(t))].map((t) => sim.wouldTell(t));
  const cut = texts.filter((t) => /\bnames?\b/i.test(t)).flatMap((t) => t.match(/\b[A-Z]{3,}\b(?=[.,:]| AND)/g) ?? []);
  const people = Object.values(content.chars).filter((c) => !/^(?:the|an?) /i.test(c.name)).map((c) => c.name.split(' ').find((w) => c.nouns[0] === w.toLowerCase()) ?? '').filter((n) => n && texts.some((t) => t.includes(n)));
  return [...new Set([...cut.filter((w) => !content.words[`word:${w.toLowerCase()}`]), ...people])];
}

const at = (state: GameState, room: string, x?: number, y?: number): Sim => {
  const sim = new Sim(content, { saved: structuredClone(state), behaviours });
  const r = roomOf(content, room)!;
  if (sim.state.room !== room || x !== undefined) sim.enterRoom(room, x ?? r.x ?? 160, y ?? r.y ?? 150);
  sim.drain();
  return sim;
};

export interface Tried { asked: number; wrong: string[]; lines: string[] }

export function tenderNames(states: { id: string; state: GameState }[], part = 1, parts = 1): Tried {
  const out: Tried = { asked: 0, wrong: [], lines: [] };
  let n = 0;
  const seen = new Set<string>();
  for (const { id, state } of states) {
    const rooms = [...new Set([state.room, ...Object.keys(content.rooms), ...Object.keys(state.rooms).filter((r) => r.startsWith('vault_'))])].filter((r) => roomOf(content, r));
    for (const room of rooms) {
      if (n++ % parts !== part - 1) continue;
      const stood = at(state, room);
      if (stood.isDark()) stood.state.flags.light = 1e12;
      stood.p.inv.smokedmeat = 1;
      const base = structuredClone(stood.state);
      for (const name of namesIn(stood)) {
        const key = `${room} ${name} ${stood.wouldTell(stood.lookOf(stood.room))}`;
        if (seen.has(key)) continue;
        seen.add(key);
        for (const line of TO_NAME) {
          const sim = new Sim(content, { saved: structuredClone(base), behaviours });
          const typed = line.replace('%', name.toLowerCase());
          sim.step([{ t: 'say', line: typed }]);
          const said = sim.drain().flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' / ');
          out.asked++;
          out.lines.push(`${id}: ${room}: "${typed}": ${said}`);
          if (THING.some((t) => new RegExp(t.replace('%n', name.toLowerCase())).test(said))) out.wrong.push(`${id}: ${room}: "${typed}": ${said}`);
        }
      }
    }
  }
  return out;
}

const OFFERS = ['share my meat with them', 'offer half the grain', 'offer them the meat', 'give them the meat', 'share the meat', 'offer them silver', 'talk to them', 'ask them about spring', 'sit down with them', 'warm my hands'];

/** The places somebody keeps for themselves: those made by hand, and each gap in the wall. */
const kept = (): string[] => [
  ...Object.values(content.rooms).filter((r) => r.spawns?.some((s) => s.post)).map((r) => r.id),
  ...Object.keys(content.frontier?.crossings ?? {}).map((k) => `wild_${k.replace(',', '_')}`),
];

export function tenderOffers(states: { id: string; state: GameState }[], part = 1, parts = 1): Tried {
  const out: Tried = { asked: 0, wrong: [], lines: [] };
  let n = 0;
  for (const { id, state } of states) for (const room of kept()) {
    if (n++ % parts !== part - 1) continue;
    const s0 = structuredClone(state);
    s0.player.inv.smokedmeat = 2;
    s0.player.hp = s0.player.maxHp;
    // Stood in the first spot that is on nobody's ground, near enough to be seen.
    const place = [[60, 160], [260, 160], [160, 164], [30, 150], [290, 150]].map(([x, y]) => {
      const sim = at(s0, room, x, y);
      for (let i = 0; i < 30; i++) sim.step();
      const about = sim.rs.actors.filter((a) => hostile(sim, a));
      return about.some((a) => a.ai.post > 0) && about.every((a) => keeping(sim, a)) ? { sim, x, y } : null;
    }).find(Boolean);
    if (!place) continue;
    const { sim } = place;
    const things = sim.things().filter((t) => t.x > 0 && !t.take).map((t) => t.nouns[0]);
    for (const line of [...OFFERS, ...[...new Set(things)].flatMap((t) => [`read the ${t}`, `look at the ${t}`])]) {
      const player = new Player();
      player.load(structuredClone(sim.state));
      const whole = player.sim.p.hp;
      const { said } = player.do(line);
      const roused = player.sim.state.room === room && (player.sim.p.hp < whole || player.sim.rs.actors.some((a) => hostile(player.sim, a) && !keeping(player.sim, a) && a.ai.post > 0));
      out.asked++;
      out.lines.push(`${id}: ${room}: "${line}": ${said.join(' / ').slice(0, 160)}`);
      if (roused) out.wrong.push(`${id}: ${room}: "${line}" ends in a fight: ${said.join(' / ').slice(0, 160)}`);
    }
  }
  return out;
}

export const TENDER = ['a-cold-inn', 'b-errand', 'f-morning', 'j-home-sol', 'l-hollow', 'm-thaw-home', 'n-feast'];

export function tenderCheck(states: { id: string; state: GameState }[], part: number, parts: number, verbose = false): number {
  const over = { id: 'after', state: finished(15).sim.state };
  const names = tenderNames([...states, over], part, parts);
  const offers = tenderOffers([...states, over], part, parts);
  if (verbose) console.log([...names.lines, ...offers.lines].join('\n'));
  console.log(`tender: ${names.asked} things done to a name, ${names.wrong.length} answered as if it were a thing; ${offers.asked} offers made and things read near somebody's ground, ${offers.wrong.length} that end in a fight.`);
  const wrong = [...names.wrong, ...offers.wrong];
  if (wrong.length) console.log(wrong.join('\n'));
  return wrong.length;
}
