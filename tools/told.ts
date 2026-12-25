// Told: whoever would want to know a thing has a true answer to being told it, and gives it once. At
// every point of the story `STATES=<dir> npm test` keeps, everybody who can be talked to is told
// everything the player could know by then that matters to them (and everything they knew already), and
//
//   - they have something to say to it that is not what anything at all would get;
//   - told again, or talked to after, they do not say the same thing over;
//   - every row of the list of what there is to tell can be typed as it stands, and is that piece of news;
//   - a piece of news that is over is offered to nobody;
//   - told at one place, it is known at another a while later, is put to the player there once, and
//     after that not again;
//   - and there is somebody for every piece of news to matter to.
//
//   npm run qa -- told <dir>     (ONLY=<people>; FACT=<ids>; PART=1/4 a quarter of the places; VERBOSE=1 prints what is said)

import { Sim, type Behaviour } from '../src/engine/sim';
import { all } from '../src/engine/rules';
import type { Scene } from '../src/engine/scene';
import type { Cond, Content, SimEvent, Tiding } from '../src/engine/types';
import { peopled, points } from './asks';

const said = (ev: SimEvent[]): string => ev.flatMap((e) => (e.t === 'say' ? [e.text] : [])).join(' / ').replace(/\s+/g, ' ').trim();
const inList = (content: Content, list: string | undefined, id: string): boolean => !!list && list.split(' ').some((w) => w === id || (w[0] === '#' && inList(content, content.tidings!.groups[w.slice(1)], id)));

/** Make a piece of news so, where nothing kept from the walkthrough has it: the plainest way its conditions could hold. */
function suppose(s: Sim, conds: Cond[]): void {
  for (const c of conds) {
    if (all(s, [c])) continue;
    if ('any' in c) suppose(s, [c.any[0]]);
    else if ('flag' in c) s.state.flags[c.flag] = c.is ?? c.min ?? true;
    else if ('quest' in c) s.state.flags[`quest:${c.quest}`] = c.is ?? c.min ?? 1;
    else if ('knows' in c) (c.knows.startsWith('word:') ? s.p.words : s.p.spells).push(c.knows);
    else if ('not' in c && 'flag' in c.not) delete s.state.flags[c.not.flag];
  }
}

export function toldCheck(content: Content, behaviours: Record<string, Behaviour>, dir: string): number {
  const t = content.tidings!;
  const only = process.env.ONLY?.split(',');
  const which = process.env.FACT?.split(',');
  const verbose = !!process.env.VERBOSE;
  const found = new Map<string, string>();
  const note = (what: string, where: string, got: string): void => void (found.has(`${what}|${where.split(',')[0]}`) || found.set(`${what}|${where.split(',')[0]}`, `${what}  (${where})\n      ${got.slice(0, 260)}`));
  const scenes = new Map<string, Scene>();
  const states = points(content, dir);
  const [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
  const stock = ['shrug', 'talkNoOne', 'personAway', 'notHere', 'noVerb', 'cantDo', 'notClose'].map((k) => content.text[k]).filter(Boolean);
  const load = (frozen: string, room: string, who?: string): Sim => {
    const s = new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes });
    s.enterRoom(room, 160, 140);
    s.rs.actors = s.rs.actors.filter((a) => a.kind === 'npc' || content.enemies[a.ref]?.hail || content.enemies[a.ref]?.leaves === 'silver');
    const a = s.rs.actors.find((b) => b.ref === who);
    // By somebody who will talk, and well off from anybody who might not.
    if (a) [s.p.x, s.p.y] = a.kind === 'npc' ? [a.x + 8, a.y + 2] : [a.x < 160 ? a.x + 130 : a.x - 130, a.y];
    if (a?.kind === 'npc') s.talking = a.ref;
    s.drain();
    return s;
  };
  const put = (s: Sim, line: string): SimEvent[] => (s.step([{ t: 'say', line }]), s.drain());
  /** Which facts can be told at all somewhere along the way, and which have to be supposed. */
  const base = states.map((p) => load(JSON.stringify(p.state), 'village'));
  const real = new Set(t.facts.filter((f) => base.some((s) => (s.state.flags[`word.f.${f.id}`] || all(s, f.if)) && !(f.over && all(s, f.over)))).map((f) => f.id));
  const answered = new Set<string>();
  const done = new Set<string>();
  let lines = 0;
  for (const room of peopled(content).filter((_, i) => i % of === part - 1))
    for (const { at, state } of states) {
      const frozen = JSON.stringify(state);
      const here = load(frozen, room);
      for (const [id, actor] of new Map(here.rs.actors.filter((a) => a.act !== 'dead').map((a) => [a.ref, a]))) {
        const def = actor.kind === 'npc' ? content.chars[id] : content.enemies[id];
        if (!def?.nouns?.length || (only && !only.includes(id)) || def.nouns.includes('dog')) continue;
        const where = `${id}, ${at}, ${room}`;
        const has = (f: Tiding): boolean => !!t.own[id]?.[f.id] || inList(content, `${f.cares} ${f.knew ?? ''}`, id) || Object.keys(t.own).some((g) => g[0] === '#' && t.own[g][f.id] && inList(content, g, id));
        const make = (f: Tiding): Sim | null => {
          const s = load(frozen, room, id);
          if (!s.state.flags[`word.f.${f.id}`] && !all(s, f.if)) {
            if (real.has(f.id)) return null;
            suppose(s, f.if);
          }
          s.state.flags[`word.f.${f.id}`] ||= 1;
          if (!real.has(f.id)) for (const c of (f.over ?? []).flatMap((x) => ('any' in x ? x.any : [x]))) if ('flag' in c && all(s, [c])) delete s.state.flags[c.flag];
          return f.over && all(s, f.over) ? null : s;
        };
        for (const f of t.facts.filter((x) => has(x) && (!which || which.includes(x.id)))) {
          const s = make(f);
          if (!s) continue;
          answered.add(f.id);
          const line = `tell ${def.nouns[0]} ${f.row.toLowerCase()}`;
          const first = said(put(s, line));
          lines++;
          const key = `${id}|${f.id}|${first}`;
          if (done.has(key)) continue;
          done.add(key);
          if (verbose) console.log(`${id} ${f.id} (${at}): ${first}`);
          if (!first) { note(`"${line}" gets nothing`, where, ''); continue; }
          if (stock.some((x) => first.includes(x))) note(`"${line}" gets a stock answer`, where, first);
          if (/%[a-zA-Z]|undefined|NaN/.test(first)) note(`"${line}" shows its working`, where, first);
          for (let n = 2; n < 4; n++) {
            const again = said(put(s, line));
            if (again === first && !def.nouns.includes('x')) note(`"${line}" gets the same again`, where, again);
          }
          if (actor.kind === 'npc') for (let n = 0; n < 3; n++) {
            const talk = said(put(s, `talk to ${def.nouns[0]}`));
            if (talk && first.endsWith(talk)) note(`talked to after "${line}", says it over`, where, talk);
          }
        }
        // The list, as it stands, is all news and can all be typed.
        const s = load(frozen, room, id);
        for (let round = 0; round < 8; round++) {
          const pick = put(s, `tell ${def.nouns[0]} the news`).find((e): e is Extract<SimEvent, { t: 'choose' }> => e.t === 'choose');
          if (!pick?.rows.length) break;
          for (const r of pick.rows) {
            const f = t.facts.find((x) => x.row === r.label);
            const was = new Set(Object.keys(s.state.flags));
            const got = said(put(s, r.line!));
            lines++;
            if (f && !s.state.flags[`word.t.${content.chars[id] ? id : `@${room}`}|${f.id}`] && s.rs.actors.some((a) => a.ref === id)) note(`"${r.line}" is not taken for the row it is`, where, got);
            if (!got || ![...Object.keys(s.state.flags)].some((k) => !was.has(k))) note(`"${r.line}" tells nobody anything`, where, got);
          }
        }
      }
    }
  // Word gets about: told in the village, it is known a long way off some days after, and is said once.
  if (part === 1 && !only)
    for (const f of t.facts.filter((x) => !which || which.includes(x.id))) {
      for (const [id, room] of [['runa', 'wild_0_5'], ['brekka', 'wild_0_-3'], ['ivar', 'wild_-3_-2']]) {
        if (!inList(content, f.cares, id) || t.own[id]?.[f.id]?.toString().startsWith('@')) continue;
        const p = states.find((x) => { const s = load(JSON.stringify(x.state), room); return s.rs.actors.some((a) => a.ref === id) && (s.state.flags[`word.f.${f.id}`] || all(s, f.if)) && !(f.over && all(s, f.over)); });
        if (!p) continue;
        const s = load(JSON.stringify(p.state), room, id);
        for (const x of t.facts) if (x !== f) s.state.flags[`word.t.${id}|${x.id}`] = 1;
        put(s, `talk to ${id}`);
        s.state.flags[`word.f.${f.id}`] = s.state.flags[`word.c.0,0|${f.id}`] = s.state.tick;
        delete s.state.flags[`word.h.${id}|${f.id}`];
        const is = (x: string): boolean => x.toLowerCase().includes(f.is.toLowerCase()) || (!!f.bent && x.toLowerCase().includes(f.bent.toLowerCase()));
        const soon = said(put(s, `talk to ${id}`));
        if (is(soon)) note(`${f.id} is known at once`, id, soon);
        const heard: string[] = [];
        for (let day = 0; day < 16; day++) { s.state.tick += 9600; heard.push(said(put(s, `talk to ${id}`))); }
        const n = heard.filter(is).length;
        if (n > 1) note(`${f.id} is put to the player ${n} times`, id, heard.find(is)!);
        if (!n && !said(put(s, `ask ${id} about ${f.words.split(' ')[0]}`))) note(`${f.id} never gets there`, id, heard.join(' | '));
        else if (!n && verbose) console.log(`  ${f.id} is never put to the player by ${id}, who has words of their own for it`);
      }
    }
  if (part === 1 && of === 1 && !only) for (const f of t.facts) if (!answered.has(f.id) && (!which || which.includes(f.id))) note(`${f.id} matters to nobody who could be told it`, 'nobody', f.row);
  // And everybody named is somebody.
  for (const f of t.facts) for (const id of `${f.cares} ${f.knew ?? ''}`.split(/\s+/).filter(Boolean)) if (id[0] === '#' ? !t.groups[id.slice(1)] : !content.chars[id] && !content.enemies[id]) note(`${f.id} names nobody: ${id}`, 'facts', '');
  for (const id of Object.keys(t.own)) for (const f of Object.keys(t.own[id])) if (!t.facts.some((x) => x.id === f)) note(`${id} has words for no such news: ${f}`, 'own', '');
  for (const f of found.values()) console.log(f);
  console.log(`told: ${t.facts.length} pieces of news, ${lines} tellings, ${done.size} different answers; ${found.size} wrong.`);
  return found.size;
}
