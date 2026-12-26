// Front: people answer for what is in front of them. Everybody there is, at each kind of time there is,
// is asked about every thing they could see or own: what is drawn or lies where they stand, who and what
// is about, the place itself, the sky and the season, the sea, whatever has been built out there; their
// own house and what is in it, what they work with, what they have on. Listed is each question put off:
// a shrug, a blank look, "it was only something to say", a word the game does not know, or the way to
// the place they are standing in; and any one line that does for a great many different things.
//
//   npm run qa -- front [dir]     (<dir>: states kept by STATES=<dir> npm test; PART=1/4; ONLY=<people>; AT=<state>;
//                                  VERBOSE=1 lists every miss, LINES=1 every question)

import { cellOf, homes, roomOf, wildId } from '../src/engine/frontier';
import { all } from '../src/engine/rules';
import type { Scene } from '../src/engine/scene';
import { placeOn, places, settled } from '../src/engine/settle';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { yearNow } from '../src/engine/thaw';
import type { GameState, SimEvent, Topic, Value } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { raise } from '../src/game/data/raise';
import '../src/game/all';
import { finished } from './finished';

const HOMES = content.around!.homes;
const scenes = new Map<string, Scene>();
const said = (ev: SimEvent[]): string => ev.flatMap((e) => (e.t === 'say' ? [e.text] : e.t === 'page' ? [e.lines.join(' ')] : [])).join(' ').replace(/\s+/g, ' ').trim();
const texts = (t: Topic | undefined): string[] => (!t ? [] : typeof t === 'string' ? [t] : t.map((b) => b.say));

/** The country after the end, with what is built in it so far, and who is at it. */
const AFTER: { id: string; day: number; built: string[]; at?: Record<string, number>; crew?: Record<string, string> }[] = [
  { id: 'spring, a bridge begun', day: 1.6, built: [], at: { bridge: 1 }, crew: { bridge: 'yrsa,torunn,hild' } },
  { id: 'summer, a bridge up and a mill begun', day: 7.2, built: ['bridge'], at: { mill: 2 }, crew: { mill: 'steinar,egil,leif' } },
  { id: 'autumn, everything built', day: 13.2, built: ['bridge', 'mill', 'beacon', 'drove'] },
  { id: 'winter come round again', day: 19.2, built: ['bridge', 'mill', 'beacon', 'drove'] },
];

/** Those of the states kept from the walkthrough that are looked at. */
export const KEPT = ['a-cold-inn', 'b-errand', 'f-morning', 'j-home-sol', 'm-thaw-home', 'n-feast'];

/** The years after, at four times of them. */
export function after(): { id: string; state: GameState }[] {
  const out: { id: string; state: GameState }[] = [];
  const base = finished(15).sim;
  const from = Number(base.state.flags['year.tick'] ?? base.state.tick);
  for (const a of AFTER) {
    const state = structuredClone(base.state);
    const f = state.flags as Record<string, Value>;
    // In the forenoon, when whoever is at work is at it.
    const day = Math.floor(from / DAY_LENGTH) + Math.floor(a.day);
    state.tick = (day + 0.1) * DAY_LENGTH;
    f['year.tick'] = state.tick - a.day * DAY_LENGTH;
    f['year.day'] = day;
    for (const w of raise.works) {
      const done = a.built.includes(w.id);
      if (!done && a.at?.[w.id] === undefined) continue;
      f[`raise.${w.id}`] = 8;
      f[`raise.${w.id}.at`] = done ? w.stages.length : a.at![w.id];
      f[`seen.${w.room}`] = true;
      if (done) Object.assign(f, { [`raised.${w.room}`]: w.id, [`raise.${w.id}.how`]: 0, [`raise.${w.id}.seen`]: true, [`raise.${w.id}.chose`]: true, [`raise.${w.id}.wood`]: 3 });
    }
    const sim = new Sim(content, { saved: state, behaviours, scenes });
    for (const [id, who] of Object.entries(a.crew ?? {})) sim.state.flags[`raise.${id}.crew`] = `${day}|${who}`;
    for (const c of Object.keys(content.chars)) sim.state.flags[`met.${c}`] = true;
    out.push({ id: `${a.id} (${yearNow(sim)?.season})`, state: sim.state });
  }
  return out;
}

/** Said of a thing's name: how a player would put it. */
function wordFor(sim: Sim, noun: string): string | null {
  if (/^[a-z][a-z' -]*$/.test(noun) && (content.vocab.nouns[noun]?.some((w) => w.replace(/ /g, '') === noun) ?? false)) return content.vocab.nouns[noun].find((w) => w.replace(/ /g, '') === noun)!;
  return /^[a-z' -]+$/.test(noun) && sim.parser.nounOf(noun) ? noun : null;
}

/** Nouns that are nobody's to be asked about, or ways of speaking to the game. */
const SKIP = new Set(['ground', 'character', 'exits', 'person', 'self', 'breath', 'print']);

/** What somebody standing here could be asked about: each thing, and why it is theirs to answer for. */
export function subjects(sim: Sim, who: string): Map<string, string> {
  const out = new Map<string, string>();
  const put = (word: string | null | undefined, why: string): void => {
    if (word && !SKIP.has(word) && !out.has(word) && !content.chars[who].nouns.includes(word)) out.set(word, why);
  };
  for (const t of sim.things()) if (!t.pile) put(wordFor(sim, t.nouns[0]), t.sight || t.id.startsWith('far.') ? 'in sight' : 'here');
  for (const a of sim.rs.actors) {
    if (a.act === 'dead' || a.ref === who) continue;
    const d = a.kind === 'npc' ? content.chars[a.ref] : content.enemies[a.ref];
    if (d) put(wordFor(sim, d.nouns[0]), a.kind === 'npc' ? 'beside them' : 'about');
  }
  // (With a child in her lap, somebody does not talk about the weather.)
  if (!(content.common!.hush?.[who] && all(sim, content.common!.hush[who]))) for (const w of ['weather', 'sky', 'wind', 'snow', yearNow(sim)?.season ?? 'winter']) put(w, 'the time of year');
  if (sim.state.flags['winter.broken']) put('sea', 'the sea');
  put(roomOf(content, sim.state.room)!.name.toLowerCase().replace(/^the /, ''), 'the place itself');
  for (const w of raise.works) if (sim.state.flags[`raise.${w.id}`] !== undefined) put({ bridge: 'bridge', mill: 'mill', beacon: 'beacon', drove: 'drove road' }[w.id], 'built out there');
  // Their own.
  const at = places(sim).find((p) => p.who === who && settled(sim, p.id))?.id ?? homes(content)[who] ?? HOMES[who]?.at;
  const home = Array.isArray(at) ? wildId(at[0], at[1]) : at || (placeOn(sim, sim.state.room)?.id ?? '');
  if (home) {
    put(roomOf(content, home)!.name.toLowerCase().replace(/^the /, ''), 'their home');
    const s = home === sim.state.room ? sim : new Sim(content, { saved: structuredClone(sim.state), behaviours, scenes });
    if (s !== sim) s.enterRoom(home, 160, 150);
    for (const t of s.things()) if (!t.pile && !t.sight && !t.id.startsWith('far.')) put(wordFor(s, t.nouns[0]), 'at their home');
    for (const w of ['house', 'roof', 'door', 'fire', 'bed']) put(w, 'their home');
  }
  const p = cellOf(content, home || sim.state.room) && placeOn(sim, home);
  if (p?.who === who) for (const n of [...content.settle!.trades[p.trade].yard.nouns, ...(content.settle!.trades[p.trade].sells ?? []).map((x) => x.item)]) put(wordFor(sim, n), 'their trade');
  for (const n of HOMES[who]?.tools.split(' ') ?? []) put(n, 'their trade');
  const spec = content.chars[who].spec;
  for (const [k, w] of [['apron', 'apron'], ['cloak', 'cloak'], ['beard', 'beard']] as const) if (spec[k]) put(w, 'on them');
  return out;
}

export interface Asked { state: string; room: string; who: string; word: string; why: string; got: string; put: string | null }

const vague = new Set(Object.values(content.voices!).flatMap((v) => v.says.shrug ?? []));
const shape = (t: string): RegExp => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[a-zA-Z]/g, "[\\w' ,-]+?")}$`, 'i');
const passing = [...Object.values(content.common!.passing).flat(), ...Object.values(content.voices!).flatMap((v) => v.says.passing ?? [])].map(shape);
const unbeen = Object.values(content.voices!).flatMap((v) => v.says.unbeen ?? []).map(shape);
const stock = [content.text.shrug, content.text.wonderNot, content.text.talkNoOne, content.text.personAway];

/** Why an answer is none, if it is none. */
export function putOff(who: string, word: string, why: string, got: string): string | null {
  if (!got) return 'nothing';
  if (stock.includes(got)) return 'a blank look';
  if (vague.has(got) || texts(content.chars[who].shrug).includes(got)) return 'a shrug';
  if (got.startsWith(content.text.unknownWord.split('%s')[0])) return 'no such word';
  if (passing.some((re) => re.test(got))) return 'only something to say';
  if (/home|itself/.test(why) && unbeen.some((re) => re.test(got))) return 'the way to where they are';
  return null;
}

/** Everybody, everywhere they are, asked about everything there. */
export function front(times: { id: string; state: GameState }[], o: { only?: string[]; at?: string; part?: number; parts?: number } = {}): Asked[] {
  const out: Asked[] = [];
  const { only, at, part = 1, parts = 1 } = o;
  const rooms = new Set([...Object.values(content.rooms).filter((r) => r.npcs?.length).map((r) => r.id), ...Object.values(homes(content)).map(([x, y]) => wildId(x, y)), ...Object.keys(content.settle!.sites).map((k) => wildId(...(k.split(',').map(Number) as [number, number]))), 'wild_-3_7', ...raise.works.map((w) => w.room)]);
  let n = 0;
  for (const { id, state } of times) {
    if (at && !id.startsWith(at)) continue;
    const frozen = JSON.stringify(state);
    for (const room of rooms) {
      if (n++ % parts !== part - 1) continue;
      const base = new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes });
      base.enterRoom(room, 160, 145);
      for (const a of base.rs.actors) a.ai.calm = 1e6;
      base.drain();
      const cell = JSON.stringify(base.state);
      const people = [...new Set(base.rs.actors.filter((a) => a.kind === 'npc' && (!content.chars[a.ref].spec.body || content.chars[a.ref].spec.body === 'human') && a.ref !== 'kneeler').map((a) => a.ref))];
      for (const who of people) {
        if (only && !only.includes(who)) continue;
        const name = content.chars[who].nouns[0];
        for (const [word, why] of subjects(base, who)) {
          const sim = new Sim(content, { saved: JSON.parse(cell), behaviours, scenes });
          sim.rs.actors = sim.rs.actors.filter((a) => a.kind === 'npc' || content.enemies[a.ref].ai === 'prey');
          const a = sim.rs.actors.find((b) => b.ref === who)!;
          [sim.p.x, sim.p.y] = [a.x + 8, a.y + 2];
          sim.state.flags[`met.${who}`] = true;
          sim.talking = who;
          sim.drain();
          if (sim.busy(content.chars[who])) continue;
          sim.step([{ t: 'say', line: `ask ${name} about the ${word}` }]);
          const got = said(sim.drain());
          out.push({ state: id, room, who, word, why, got, put: putOff(who, word, why, got) });
        }
      }
    }
  }
  return out;
}

/** One line of somebody's that does for a great many different things is no answer to any of them. */
export function catchAlls(asked: Asked[], most = 5): { who: string; got: string; words: string[] }[] {
  const by = new Map<string, Set<string>>();
  for (const a of asked) if (!a.put) (by.get(`${a.who}|${a.got}`) ?? by.set(`${a.who}|${a.got}`, new Set()).get(`${a.who}|${a.got}`)!).add(a.word);
  return [...by].filter(([, w]) => w.size > most).map(([k, w]) => ({ who: k.split('|')[0], got: k.slice(k.indexOf('|') + 1), words: [...w] }));
}

export function frontCheck(all: Asked[], o: { lines?: boolean; verbose?: boolean } = {}): number {
  if (o.lines) for (const a of all) console.log(`${a.put ? 'x' : ' '} ${a.who} / ${a.word} [${a.why}] (${a.state}, ${a.room}) -> ${a.got.slice(0, 260)}`);
  const off = all.filter((a) => a.put);
  const sum = (key: (a: Asked) => string): string => {
    const m = new Map<string, [number, number]>();
    for (const a of all) { const r = m.get(key(a)) ?? m.set(key(a), [0, 0]).get(key(a))!; r[0]++; if (a.put) r[1]++; }
    return [...m].sort((a, b) => b[1][1] - a[1][1]).map(([k, [n, x]]) => `  ${k.padEnd(34)} ${String(x).padStart(5)} of ${n}`).join('\n');
  };
  console.log(`front: ${all.length} questions about what is in front of people or theirs; ${off.length} put off (${((100 * off.length) / Math.max(1, all.length)).toFixed(1)}%).`);
  console.log(sum((a) => a.why));
  if (off.length) console.log(sum((a) => a.who));
  const pairs = new Map<string, Set<string>>();
  for (const a of off) (pairs.get(`${a.word}: ${a.put}`) ?? pairs.set(`${a.word}: ${a.put}`, new Set()).get(`${a.word}: ${a.put}`)!).add(a.who);
  for (const [w, who] of [...pairs].sort((a, b) => b[1].size - a[1].size).slice(0, o.verbose ? 1000 : 25)) console.log(`  ${w}  (${[...who].join(', ')})`);
  const same = catchAlls(all);
  console.log(`${same.length} lines do for more than five different things.`);
  for (const s of same) console.log(`  ${s.who}: ${s.words.join(', ')} -> ${s.got.slice(0, 160)}`);
  return off.length + same.length;
}
