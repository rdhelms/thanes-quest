// Found: whatever the player is sent to is there when they get to it. Every task there is, at every
// stage of it, is taken up at every point of the story `STATES=<dir> npm test` keeps, before the thaw
// and after it, and gone to by day, at dusk and by night, with the country as it was and again with a
// trodden road through every place in it. Listed is each where the list names no place to go, where
// whoever or whatever it is about is not there, or where there is no way to walk up to them.
//
// What people only mention is held to as well, which it was not while this looked at the quests alone:
// whatever anybody wants told to somebody ("Tell him I've stopped") is on the list from when it is said,
// can be said to them, and is done with then; and whatever somebody says is under, by or on a place
// with a name is there to be seen when the player goes and looks.
//
// Then the country is lived in for a while, and every ewe that strays and every load left on the road
// is gone out for and brought home.
//
//   npm run qa -- found <dir>

import { homes, lair, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { roomOfWho, tasks } from '../src/engine/goals';
import { all, questKey } from '../src/engine/rules';
import { DAY_LENGTH, Sim, type Behaviour } from '../src/engine/sim';
import { routeTo } from '../src/engine/walk';
import { sendWord } from '../src/engine/tidings';
import type { Scene } from '../src/engine/scene';
import type { Content } from '../src/engine/types';
import { points } from './asks';
import { unlisted } from './listed';
import { supposed } from './promised';

/** Those that can be open at any time in the story, and so are tried at all of them. */
const SIDE = ['stores', 'bench', 'wolves', 'message', 'greyback', 'bounty', 'errand'];
/** Stages that are a road to be walked, or a thing about to happen, and have nobody and nothing to find. */
const NOWHERE = ['north.5', 'north.6'];
const HOURS: [string, number][] = [['day', 0.2], ['dusk', 0.42], ['night', 0.7]];

/** What is to be found at a place that is not a person: true once it is there, or there is proof that it has been. */
const THERE: Record<string, (sim: Sim) => boolean> = {
  'stores.1': (sim) => sim.things().some((t) => t.nouns.includes('grain') || t.nouns.includes('chest')) || sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead'),
  'wolves.1': (sim) => !!sim.state.flags['pinewood.clear'] || sim.rs.actors.some((a) => a.ref === 'wolf' && a.act !== 'dead'),
  'greyback.1': (sim) => sim.rs.actors.some((a) => a.ref === 'greyback' && a.act !== 'dead'),
  'bounty.1': (sim) => !!sim.state.flags['bounty.done'] || sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && sim.content.enemies[a.ref]?.ai !== 'prey'),
  'errand.1': (sim) => sim.things().some((t) => t.id === 'amulet'),
};

/** Said to be told, and kept by something else than Content.tidings.asked: a quest's own next stage, or its sender's change of mind. */
const KEPT: [RegExp, string][] = [
  [/^Tell him the ford, at first light/, 'bounty.1, to the old man at the sledge'],
  [/^Tell him before you tell me/, 'errand, to Fenn'],
  [/^Tell her Ivar's not dead/, 'message.1 and .2, to Marta'],
  [/^Tell her it didn't/, 'message.1, to Marta'],
  [/^Tell them (that|halves|the seed)/, 'stores, to the three at the camp'],
  [/^(Tell him that|And tell him we're sorry)/, 'stores, to Gorm'],
  [/^Tell her (the name was Ragna|Ulf is sorry|that, and go round)/, 'bounty and bench'],
  [/^Tell him (to get a pup|not yet)/, 'taken back in the same breath'],
];
/** What is said to be under, by or on a place with a name: where, and what is to be seen there (`night` where it shows only then). */
const SAID_AT: { says: RegExp; room: string; noun: string; night?: true }[] = [
  { says: /\bmoss\b/, room: 'dolmen', noun: 'moss' },
  { says: /under the Giant's Table/, room: 'dolmen', noun: 'rune', night: true },
  { says: /Toft stone/, room: 'barrow', noun: 'cairn' },
  { says: /on the west ridge/, room: 'ridge', noun: 'menhir' },
  { says: /(by|at) the old watchtower/, room: 'tower', noun: 'menhir' },
];

/** Every line in the game's writing that somebody says, a sentence at a time. */
function spoken(content: Content): Set<string> {
  const out = new Set<string>();
  const seen = new Set<unknown>();
  const walk = (o: unknown): void => {
    if (typeof o === 'string') for (const [, q] of o.matchAll(/"([^"]+)"?/g)) for (const s of q.split(/(?<=[.!?])\s+/)) out.add(s.trim());
    if (!o || typeof o !== 'object' || o instanceof RegExp || seen.has(o)) return;
    seen.add(o);
    // (What a voice says is for any occasion, and asks for nothing.)
    for (const [k, v] of Object.entries(o)) if (k !== 'voices') walk(v);
  };
  walk(content);
  return out;
}

function mentioned(content: Content, behaviours: Record<string, Behaviour>, dir: string, scenes: Map<string, Scene>, wrong: (what: string, when: string) => void): number {
  const d = content.tidings!;
  const lines = [...spoken(content)];
  const names = Object.values(content.rooms).map((r) => r.name.replace(/^The /, '')).filter((n) => n.length > 3).join('|');
  const beside = new RegExp(`\\b(under|by|on|beside|behind) (the |my )?(${names})\\b`, 'i');
  const asks = lines.filter((l) => /^(And )?[Tt]ell (him|her|them)\b/.test(l) || /^Somebody ought to tell/.test(l));
  for (const l of asks) if (!d.asked.some((a) => l.startsWith(a.line)) && !KEPT.some(([re]) => re.test(l))) wrong(`"${l}" is asked for, and nothing says who it is for or that it is to be done`, 'the writing');
  for (const a of d.asked) if (!asks.some((l) => l.startsWith(a.line))) wrong(`"${a.line}" is waited for, and nobody says it`, 'the writing');
  const places = lines.filter((l) => beside.test(l));
  for (const l of places) if (!SAID_AT.some((p) => p.says.test(l)) && !/^Now you can stand on the gate|^By the barrow door|men on the gate/.test(l)) wrong(`"${l}" puts something at a place, and nothing looks whether it is there`, 'the writing');
  let looked = 0;
  const kept = new Set<(typeof d.asked)[number]>();
  for (const { at, state } of points(content, dir)) {
    const wake = (): Sim => new Sim(content, { saved: JSON.parse(JSON.stringify(state)), behaviours, scenes });
    for (const p of SAID_AT) {
      const sim = wake();
      if (p.noun === 'cairn' && !sim.state.flags['bier.buried']) continue;
      sim.state.tick = Math.ceil(sim.state.tick / DAY_LENGTH) * DAY_LENGTH + Math.round((p.night ? 0.7 : 0.2) * DAY_LENGTH);
      sim.enterRoom(p.room, 160, 150);
      sim.step();
      looked++;
      if (!sim.things().some((t) => t.nouns.includes(p.noun))) wrong(`there is no ${p.noun} at ${roomOf(content, p.room)!.name}`, at);
    }
    for (const a of d.asked) {
      const sim = wake();
      const f = sim.state.flags;
      const fact = d.facts.find((x) => x.id === a.fact);
      if (a.fact && !fact) { wrong(`"${a.line}" is no news there is`, 'the writing'); continue; }
      for (const [k, v] of Object.entries(supposed(a.if ?? []))) if (v === undefined) delete f[k]; else f[k] = v;
      if (fact) for (const k of Object.keys(f)) if (k.startsWith('word.t.') && k.endsWith(`|${fact.id}`) && k !== `word.t.${a.by}|register`) delete f[k];
      if (fact) f[`word.f.${fact.id}`] = 1;
      if (fact?.over && all(sim, fact.over)) continue;
      // Somebody who is only there once a story of their own has got so far is supposed to be there.
      const post = Object.values(content.rooms).flatMap((r) => r.npcs ?? []).find((n) => n.char === a.to && n.if);
      if (!roomOfWho(sim, a.to) && post) for (const [k, v] of Object.entries(supposed(post.if!))) if (v === undefined) delete f[k]; else f[k] = v;
      const of = (): string[] => tasks(sim).open.filter((t) => t.id === `word.m.${a.by}|${a.to}`).map((t) => t.at ?? '');
      const [to] = of();
      if (to === undefined) {
        // (Nobody is asked to go to somebody who is not to be found at this point of the story.)
        if (roomOfWho(sim, a.to)) wrong(`"${a.line}" is not on the list`, at);
        continue;
      }
      looked++;
      sim.state.tick = Math.ceil(sim.state.tick / DAY_LENGTH) * DAY_LENGTH + Math.round(0.2 * DAY_LENGTH);
      sim.enterRoom(to, 160, 150);
      sim.rs.actors = sim.rs.actors.filter((b) => b.kind !== 'enemy');
      for (let t = 0; t < 3; t++) sim.step();
      sim.drain();
      const person = sim.rs.actors.find((b) => b.kind === 'npc' && b.ref === a.to);
      if (!person) { wrong(`"${a.line}": ${a.to} is not at ${roomOf(content, to)!.name}`, at); continue; }
      const noun = content.chars[a.to].nouns[0];
      for (let n = 0; n < 4 && of().length; n++) {
        [sim.p.x, sim.p.y] = [person.x + 14, person.y + 2];
        sim.step([{ t: 'say', line: `tell ${noun} ${fact ? fact.row.toLowerCase() : a.line.replace(/^Tell (him|her|them) /, '')}` }]);
        for (let t = 0; t < 3; t++) sim.step();
      }
      if (!of().length) kept.add(a);
      else wrong(`"${a.line}" cannot be told to ${a.to}: ${sim.spoken[0]?.slice(0, 120)}`, at);
    }
  }
  for (const a of d.asked) if (!kept.has(a)) wrong(`"${a.line}" is never told to ${a.to}`, 'any time');
  return looked;
}

export function foundCheck(content: Content, behaviours: Record<string, Behaviour>, dir: string): number {
  const scenes = new Map<string, Scene>();
  const bad = new Map<string, string[]>();
  let looked = 0;
  const wrong = (what: string, when: string): void => void bad.set(what, [...(bad.get(what) ?? []), when]);
  const rooms: string[] = [];
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) if (roomOf(content, wildId(x, y))) rooms.push(wildId(x, y));

  for (const { at, state } of points(content, dir)) {
    const frozen = JSON.stringify(state);
    const wake = (): Sim => new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes });
    const over = (id: string, sim: Sim): boolean => Number(sim.state.flags[questKey(id)] ?? 0) >= content.quests[id].done;
    const first = wake();
    for (const u of unlisted(first)) wrong(`the quest list leaves out ${u}`, at);
    // Whatever is open there anyhow, and each of the others that is not over, a stage at a time.
    const tries = Object.values(content.quests).flatMap((q) => {
      const now = Number(first.state.flags[questKey(q.id)] ?? 0);
      if (over(q.id, first)) return [];
      if (!SIDE.includes(q.id)) return now ? [[q.id, now] as const] : [];
      return Object.keys(q.at ?? {}).map(Number).filter((s) => s >= now && (s !== 3 || q.id !== 'bounty')).map((s) => [q.id, s] as const);
    });
    for (const [id, stage] of tries)
      for (const roads of [false, true])
        for (const [hour, h] of HOURS) {
          const sim = wake();
          const f = sim.state.flags;
          if (roads) for (const r of rooms) f[`road.${r}`] ??= 'nsew';
          sim.enterRoom('village', 160, 150);
          if (id === 'greyback') behaviours.haunt(sim, 'greyback');
          if (id === 'message') behaviours.mark(sim, 'ivar');
          if (id === 'bounty' && !f['bounty.room']) behaviours.bountyOffer(sim, 'Elder Marta');
          // (There may be nothing left that she wants done.)
          if (id === 'bounty' && !f['bounty.room']) continue;
          if (id === 'message' && stage === 2) sim.p.inv.glove = 1;
          f[questKey(id)] = stage;
          sim.state.tick = Math.ceil(sim.state.tick / DAY_LENGTH) * DAY_LENGTH + Math.round(h * DAY_LENGTH);
          const when = `${at}, ${hour}${roads ? ', with roads' : ''}`;
          const key = `${id}.${stage}`;
          looked++;
          const task = tasks(sim).open.find((t) => t.id === id);
          if (!task?.at) {
            if (!NOWHERE.includes(key)) wrong(`${key}: ${task ? 'names nowhere to go' : 'is not listed'}`, when);
            continue;
          }
          const to = content.quests[id].at?.[stage] ?? [];
          const who = to.map((t) => t.to).find((t) => t.startsWith('who:'))?.slice(4);
          sim.enterRoom(task.at, 160, 150);
          for (let t = 0; t < 3; t++) sim.step();
          const see = THERE[key];
          const person = who && (roomOf(content, task.at)!.npcs ?? []).some((n) => n.char === who) ? sim.rs.actors.find((a) => a.kind === 'npc' && a.ref === who) : undefined;
          if (person) {
            // Near enough to be talked to, from the middle of the place.
            const way = routeTo(sim.scene(), sim.p.x, sim.p.y, person.x, person.y);
            const [ex, ey] = way.length ? [way[way.length - 1].x, way[way.length - 1].y] : [sim.p.x, sim.p.y];
            if (Math.hypot(ex - person.x, (ey - person.y) * 2) > 60) wrong(`${key}: no way to walk up to ${who}`, when);
          } else if (see ? !see(sim) : !!who && task.at !== String(f[`goal.${id}`])) wrong(`${key}: ${who ?? 'what it is about'} is not at ${roomOf(content, task.at)!.name}`, when);
        }
  }

  const told = mentioned(content, behaviours, dir, scenes, wrong);

  // What strays, and what is left on the road.
  let fetched = 0;
  let listed = 0;
  const lived = points(content, dir).filter((p) => p.at === 'x-grown' || p.at === 'w-settled');
  for (const { at, state } of lived)
    for (const roads of [false, true]) {
      const sim = new Sim(content, { saved: JSON.parse(JSON.stringify(state)), behaviours, scenes });
      const f = sim.state.flags;
      if (roads) for (const r of rooms) f[`road.${r}`] ??= 'nsew';
      sim.enterRoom('inn', 160, 150);
      for (let day = 0; day < 60; day++) {
        sim.state.tick += DAY_LENGTH;
        if (sim.state.room !== 'inn') sim.enterRoom('inn', 160, 150);
        for (let t = 0; t < 40; t++) sim.step();
        // Everybody's trouble has been heard of, and somebody always has word to send.
        for (const k of Object.keys(f)) if (/^need\.[^.]+$/.test(k) && day % 2) f[`${k}.told`] = true;
        if (day % 5 === 0) sendWord(sim, 'halla', day % 2 ? 'brekka' : 'gorm');
        listed++;
        for (const u of unlisted(sim)) wrong(`the quest list leaves out ${u.replace(/wild_[-\d_]+/, 'a house')}`, `${at}, day ${day}`);
        for (const k of Object.keys(f)) {
          const den = k.endsWith('.den') ? f[k] : undefined;
          const need = f[k.slice(0, -4)];
          if ((need !== 'stray' && need !== 'late') || typeof den !== 'string' || !parseWild(den)) continue;
          fetched++;
          const home = k.slice(5, -4);
          const what = need === 'stray' ? 'ewe' : 'load';
          const when = `${at}${roads ? ', with roads' : ''}, for ${home}`;
          sim.enterRoom(den, 160, 150);
          sim.p.hp = sim.p.maxHp;
          sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
          sim.step([{ t: 'say', line: `take the ${what}` }]);
          sim.drain();
          if (f[k] !== 'led') {
            wrong(`the ${what} is not to be had at ${den}`, when);
            continue;
          }
          for (const u of unlisted(sim)) wrong(`the quest list leaves out ${u}`, when);
          sim.enterRoom(home, 160, 150);
          sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
          for (let t = 0; t < 40; t++) sim.step();
          if (f[k.slice(0, -4)] || Object.entries(sim.p.inv).some(([i, n]) => n > 0 && [content.country!.ewe.item, content.country!.load.item].includes(i))) wrong(`the ${what} is not taken in`, when);
        }
      }
    }
  for (const [what, when] of bad) console.log(`${what}\n    ${when.length} times: ${when.slice(0, 6).join('; ')}`);
  const lairs = (content.frontier?.haunts ?? []).filter((h) => lair(content, h.kind)).length;
  console.log(`found: ${looked} errands gone on, ${told} things people only mention, ${fetched} strays and loads brought home, ${lairs} lairs and ${Object.keys(homes(content)).length} steadings, the quest list on ${listed} days: ${bad.size} wrong.`);
  return bad.size;
}
