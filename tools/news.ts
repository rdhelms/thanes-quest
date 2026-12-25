// News: nobody says what stopped being so. At every point of the story `STATES=<dir> npm test`
// keeps, everybody who can be talked to is heard out, and
//
//   - nobody is told where to find "The boy", as if that were a name;
//   - whatever a conversation menu offers can be typed in the menu's own words;
//   - being asked about something nobody has a word for is not taken for a talk, with all that comes of one;
//   - everybody at the feast for the thaw has something to say, before the player sits, of the woman
//     and the boy who came by the coal.
//
// Then each deed below is done, and nothing said or seen anywhere may still be as it was before it.
//
//   npm run qa -- news <dir>     (PART=1/4 a quarter of the places)

import { roomOf } from '../src/engine/frontier';
import { all } from '../src/engine/rules';
import { Sim, type Behaviour } from '../src/engine/sim';
import type { Scene } from '../src/engine/scene';
import type { Content, SimEvent, Value } from '../src/engine/types';
import { peopled, points } from './asks';

const said = (ev: SimEvent[]): string => ev.flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ').replace(/\s+/g, ' ').trim();

/** What has been done; and what nobody may say, nor any place look like, once it has. */
const DEEDS: { done: Record<string, Value>; undone?: string[]; never: RegExp; rooms?: string[] }[] = [
  { done: { 'winter.broken': true, 'seen.hangtree': true, 'tree.cut': true }, undone: ['tree.cold', 'tree.walked'], never: /what hangs in that tree|loops are not empty|not all of them empty|bears fruit/, rooms: ['hangtree'] },
  { done: { 'winter.broken': true, 'tree.cut': true, 'tree.cache': true, 'tree.looted': true }, undone: ['tree.cold', 'tree.walked', 'tree.returned'], never: /The crows think/, rooms: ['hangtree'] },
  { done: { 'winter.broken': true, 'fenn.told': true, 'fenn.stone': true }, never: /nobody wrote down where/ },
  { done: { 'winter.broken': true, 'let.wild_-3_-6': true, 'pass.wild_-3_-6': true }, never: /stag in the ice|Under the stag/, rooms: ['wild_-3_-6'] },
  { done: { 'winter.broken': true, 'thaw.home': true }, never: /as (?:close|near) to (?:it|the north) as (?:it|they) can get|with (?:its|their) faces? to the (?:rock|stone),? (?:the dead )?stand|I've been asleep/, rooms: ['vault_-1_-5_3', 'vault_4_2_2'] },
  { done: { 'thieves.farm': true, 'hearth.lit': true }, never: /nothing with them but themselves|keeping close round the fire/, rooms: ['camp'] },
];

export function newsCheck(content: Content, behaviours: Record<string, Behaviour>, dir: string): number {
  const found = new Set<string>();
  const note = (what: string, where: string, got: string): void => void found.add(`${what}  (${where})\n      ${got.slice(0, 220)}`);
  const scenes = new Map<string, Scene>();
  const states = points(content, dir);
  const [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
  let lines = 0;
  const there = (frozen: string, room: string, who?: string): Sim => {
    const s = new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes });
    s.enterRoom(room, 160, 140);
    const a = s.rs.actors.find((b) => b.ref === who);
    if (a) [s.p.x, s.p.y] = [a.x + 8, a.y + 2];
    s.drain();
    return s;
  };
  const put = (s: Sim, line: string): string => (lines++, s.step([{ t: 'say', line }]), said(s.drain()));
  const people = (s: Sim): string[] => [...new Set(s.rs.actors.filter((a) => a.kind === 'npc').map((a) => a.ref))];
  const nameless = /\b(?:The|An?) [a-z]+'s (?:up|out|at|in|down|right there)\b|find (?:The|An?) [a-z]+\b/;

  const rooms = peopled(content).filter((_, i) => i % of === part - 1);
  for (const room of rooms) {
    const heard = new Set<string>();
    for (const { at, state } of states) {
      const frozen = JSON.stringify(state);
      const base = there(frozen, room);
      const here = people(base);
      for (const id of here) {
        const def = content.chars[id];
        const name = def.nouns[0];
        const where = `${id}, ${at}, ${room}`;
        for (const other of ['the boy', 'the girl', 'tova', 'the reaver']) {
          const got = put(there(frozen, room, id), `ask ${name} about ${other}`);
          if (nameless.test(got)) note(`asked about ${other}, gives a word for a name`, where, got);
        }
        for (const r of (def.menu ?? []).filter((m) => /^ask /.test(m.say) && all(base, m.if))) {
          const key = `${id}|${r.label}`;
          if (heard.has(key)) continue;
          heard.add(key);
          const right = put(there(frozen, room, id), r.say);
          const label = base.fill(r.label).replace(/[?.]$/, '');
          const typed = `ask ${name} ${/^(which|what|why|how|where|who|when)\b/i.test(label) ? '' : 'about '}${label}`;
          const got = put(there(frozen, room, id), typed);
          if (got !== right) note(`"${typed}" is not the row it was read off`, where, `${got}\n      row: ${right.slice(0, 160)}`);
        }
        const s = there(frozen, room, id);
        const was = JSON.stringify([s.p.inv, s.p.gold, s.state.flags['quest:work'], s.state.flags['bounty.at']]);
        const got = put(s, `ask ${name} about the zebra`);
        if (state.flags['thaw.home'] && /been asleep/.test(got)) note('still says they have been asleep', where, got);
        if (JSON.stringify([s.p.inv, s.p.gold, s.state.flags['quest:work'], s.state.flags['bounty.at']]) !== was) note('takes a question for a talk', where, 'asked about the zebra');
        if (room === 'hall' && state.flags['hall.thaw'] && !state.flags['home.sat'] && state.flags['coal.given'])
          for (const about of ['the woman', 'the boy', 'his mother']) {
            const got = put(there(frozen, room, id), `ask ${name} about ${about}`);
            if (!/barrow|hearth|ring|blanket|Sit down/i.test(got)) note(`asked about ${about}, has not heard`, where, got);
          }
      }
    }
  }
  const last = states.find((p) => p.at.startsWith('o-end')) ?? states[states.length - 1];
  for (const deed of DEEDS) {
    const state = JSON.parse(JSON.stringify(last.state)) as Sim['state'];
    Object.assign(state.flags, deed.done);
    for (const f of deed.undone ?? []) delete state.flags[f];
    for (const r of deed.rooms ?? []) delete state.rooms[r];
    const frozen = JSON.stringify(state);
    const look = (room: string, id: string | null, line: string): void => {
      const s = there(frozen, room, id ?? undefined);
      s.p.inv.torch = 1;
      s.state.flags['torch.lit'] = true;
      const got = put(s, line);
      if (deed.never.test(got)) note(`after ${Object.keys(deed.done).join(', ')}: "${line}"`, `${id ?? 'nobody'}, ${room}`, got);
    };
    for (const room of new Set([...rooms, ...(part === 1 ? deed.rooms ?? [] : [])])) {
      for (const id of people(there(frozen, room))) for (const line of ['talk to', ...Object.keys(content.chars[id].topics ?? {}).map((t) => t)]) look(room, id, line === 'talk to' ? `talk to ${content.chars[id].nouns[0]}` : `ask ${content.chars[id].nouns[0]} about ${line}`);
      if (!deed.rooms?.includes(room)) continue;
      const nouns = new Set((roomOf(content, room)?.things ?? []).flatMap((t) => t.nouns));
      for (const line of ['look', 'say orun', 'orun', 'open chest', 'cut rope', ...[...nouns].flatMap((n) => [`look ${n}`, `push ${n}`])]) look(room, null, line);
    }
  }
  for (const f of found) console.log(f);
  console.log(`news: ${lines} lines said; ${found.size} behind the news.`);
  return found.size;
}
