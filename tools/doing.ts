// QA: what people are said to be doing, against what they are doing. A stage direction ("She sews")
// is written once and said for years, and somebody who has her hand flat on a dying child does not sew.
// Everybody who is anywhere, at each kind of time there is, is asked, told, greeted and thanked for
// everything there is; and what the game says of them outside the quotation marks is held against
// what can be seen of them just then (Content.doing).
//
//   npm run qa -- doing <dir>    <dir>: states kept by STATES=<dir> npm test (PART=1/4 does a quarter; VERBOSE=1 prints every direction)

import { command } from '../src/engine/commands';
import { misquoted } from '../src/engine/directions';
import { all } from '../src/engine/rules';
import type { Scene } from '../src/engine/scene';
import { Sim } from '../src/engine/sim';
import type { ActorState, GameState, Value } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

const scenes = new Map<string, Scene>();
const PLACES = ['hall', 'inn', 'village', 'farm', 'pinewood', 'tarn', 'hut'];

/** Those who live out in the country, whose places are looked in at too. */
const OUT = content.country!.steads.map((s) => s.id).filter((id) => !PLACES.includes(id));

/** Who is where, in a state: the rooms of the valley and the steads, and who is met in each. */
function about(state: GameState): { room: string; who: string; at: ActorState }[] {
  return [...PLACES, ...OUT].flatMap((room) => {
    const sim = new Sim(content, { saved: structuredClone(state), behaviours, scenes });
    sim.enterRoom(room, 160, 145);
    return sim.rs.actors.filter((a) => a.kind === 'npc' && !content.chars[a.ref].nouns.includes('dog')).map((a) => ({ room, who: a.ref, at: a }));
  });
}

/** Everything that can be put to somebody. */
function lines(who: string): string[] {
  const def = content.chars[who];
  const n = def.nouns[0];
  const facts = content.tidings!.facts.filter((_, i) => i % 3 === 0);
  return [
    `look at ${n}`, `talk to ${n}`, `talk to ${n}`, `talk to ${n}`, 'goodbye', `say sorry to ${n}`, `thank ${n}`, `say hello to ${n}`, `tell ${n} my feet are cold`, `tell ${n} the soup was thin`, `ask ${n} how they are`,
    `ask ${n} about the taxes`, `hug ${n}`, `touch ${n}`, `kiss ${n}`, `wake ${n}`, `push ${n}`, `give flint to ${n}`,
    ...Object.keys(def.topics ?? {}).map((t) => `ask ${n} about ${t}`),
    ...(def.menu ?? []).map((m) => m.say),
    ...content.common!.facts.map((f) => `ask ${n} about ${f.words.split(' ')[0]}`),
    ...facts.map((t) => `tell ${n} that ${t.is}`),
  ];
}

/** What a reply says outside the quotation marks. */
export const outside = (text: string): string => text.replace(/"[^"]*"?/g, ' ~ ').replace(/\s+/g, ' ').trim();

export interface Direction { state: string; room: string; who: string; line: string; text: string }
export function directions(id: string, state: GameState): Direction[] {
  const out: Direction[] = [];
  const seen = new Set<string>();
  for (const { room, who, at } of about(state)) {
    const base = new Sim(content, { saved: structuredClone(state), behaviours, scenes });
    base.enterRoom(room, at.x + 10, at.y + 4);
    base.drain();
    const kept = structuredClone(base.state);
    for (const line of lines(who)) {
      const sim = new Sim(content, { saved: structuredClone(kept), behaviours, scenes });
      sim.state.flags[`met.${who}`] = true;
      sim.talking = who;
      sim.typed = line;
      command(sim, line);
      for (const e of sim.drain()) {
        if (e.t !== 'say' || (!e.text.includes('"') && !line.startsWith('look'))) continue;
        const key = `${who} ${e.text}`;
        if (!seen.has(key)) seen.add(key), out.push({ state: id, room, who, line, text: e.text });
      }
    }
  }
  return out;
}

/** What cannot be so: somebody said to be doing what they cannot be just then, or talking in their sleep. */
export function doingCheck(states: Record<string, GameState>): { read: number; wrong: string[] } {
  const wrong: string[] = [];
  let read = 0;
  for (const [id, state] of Object.entries(states))
    for (const d of directions(id, state)) {
      read++;
      const sim = new Sim(content, { saved: structuredClone(state), behaviours, scenes });
      sim.enterRoom(d.room, 160, 145);
      for (const x of content.doing![d.who] ?? []) if (all(sim, x.if) && x.not.test(outside(d.text))) wrong.push(`${id}: ${d.who} at ${d.room}: ${d.line}: ${d.text.slice(0, 220)}`);
      if (misquoted(d.text)) wrong.push(`${id}: ${d.who} at ${d.room}: ${d.line}: quoted wrong: ${d.text.slice(0, 220)}`);
      if (d.text.includes('"') && sim.busy(content.chars[d.who]) && !d.line.startsWith('talk')) wrong.push(`${id}: ${d.who} at ${d.room} is busy (${sim.busy(content.chars[d.who])!.slice(0, 40)}...): ${d.line}: ${d.text.slice(0, 160)}`);
    }
  return { read, wrong };
}

/** The kept states the check looks in on: a day of each part of the story, and the two feasts. */
export const DAYS: { id: string; from: string; room: string; set?: Record<string, Value> }[] = [
  ...['b-errand', 'd-before-hall', 'f-morning', 'j-home-sol', 'm-thaw-home', 'n-feast'].map((id) => ({ id, from: id, room: '' })),
  { id: 'the night of the fire', from: 'd-before-hall', room: '', set: { 'hearth.lit': true, 'hall.feast': true } },
  { id: 'Fenn on the shore, Toke mended', from: 'f-morning', room: '', set: { 'quest:errand': 1, 'toke.mended': true } },
];
