// Said: people know the noun they have just said. Every line a person can say, at every point of the
// story `STATES=<dir> npm test` keeps, is said to the player, who then asks about each thing it named,
// in the word it was named by. What gets the speaker's shrug, a blank look or "does not know the word"
// is a miss.
//   npm run qa -- said <dir>     (ONLY=<people>; PART=1/4; VERBOSE=1 lists every miss; LINES=1 every question)

import { readdirSync, readFileSync } from 'node:fs';
import { homes, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { Sim, type Behaviour } from '../src/engine/sim';
import type { Content, SimEvent, Topic } from '../src/engine/types';
import type { Scene } from '../src/engine/scene';

const DET = new Set('the a an two three four five six seven eight nine ten eleven twelve twenty some its his her their your my our every each one this that these those another no several any more of for and with in on by from to at under about without'.split(' '));
/** Words that end a thing's name, or are never one. */
const STOP = new Set(('is are was were be been being am has have had do does did will would can could should may might must shall not n t and or but if so than then when where who whom whose which what that this these those it its he she they them him her his their we us you i me my your our ' +
  'to of in on at by from with without for about into onto over under up down out off as like through round against between before after until till because though there here now again still yet ever never always only just even too also very quite rather much many more most less least all any some no none one both each every other another same such own ' +
  "don't doesn't didn't won't can't couldn't wouldn't shouldn't isn't aren't wasn't weren't i'm i've i'd i'll you're you've you'd you'll he's he'd he'll she's she'd she'll it's it'd it'll we're we've we'd we'll they're they've they'd they'll that's there's what's who's let's ain't " +
  'go goes going gone went come comes came coming get gets got getting say says said saying tell tells told see sees saw seen look looks looked take takes took taken make makes made put puts know knows knew known think thinks thought want wants wanted keep keeps kept let lets give gives gave given find finds found leave leaves left').split(' '));
/** Ways of speaking, measures, and words that only point: nobody asks about "the way" or "the moment". */
const ABSTRACT = new Set(('way ways time times moment moments while end ends side sides rest top bottom half kind sort thing things something nothing anything everything somewhere nowhere anywhere place places part parts edge middle front length width size distance bit bits piece pieces lot lots deal matter fact case reason sense idea point ' +
  'others last next first second third turn turns use good better best bad worse worst right wrong true young new long short big small little great same different sure busy ready glad sorry hard easy far near high low full empty warm cold deep quick slow early late ' +
  'morning evening day days week weeks month months year years hour hours minute minutes yesterday tomorrow today ago once twice well self yourself myself himself herself themselves nobody somebody anybody everybody whoever whatever answer question chance mind doubt luck trouble pair couple number dozen hundred thousand inch foot mile miles pace paces step steps ' +
  'mine yours ours theirs one ones two three four five six seven eight nine ten eleven twelve fourteen fifteen sixty forty twenty thirty north south east west left ' +
  'hand hands head heads eye eyes face back knees feet mouth arm arms finger fingers leg legs shoulder heart nose teeth ear ears voice breath word words name names people somebody man woman men women').split(' '));

const LEAD = /^(?:'|")+|(?:'|")+$/g;

/** The things a speech names, by the words it names them by: what is in quotes, only. */
export function spokenOf(c: Sim, text: string): string[] {
  const out = new Set<string>();
  for (const [, quote] of text.matchAll(/"([^"]*)"/g))
    for (const clause of quote.split(/[.;:!?,()]+/)) {
      const words = clause.split(/\s+/).map((w) => w.replace(LEAD, '')).filter(Boolean);
      for (let i = 0; i < words.length; i++) {
        const raw = words[i].replace(/'s$/, '');
        const w = raw.toLowerCase();
        // A name: "Eldmark", "Brekka".
        if (i > 0 && /^[A-Z][a-z]+$/.test(raw) && !ABSTRACT.has(w)) out.add(w);
        if (!DET.has(w)) continue;
        // After "the", "a", "my": the last word before the clause turns to something else.
        const chunk: string[] = [];
        for (let j = i + 1; j < words.length && chunk.length < 3; j++) {
          const n = words[j].replace(/'s$/, '').toLowerCase();
          if (STOP.has(n) || !/^[a-z-]+$/.test(n)) break;
          chunk.push(n);
        }
        while (chunk.length > 1 && !c.parser.nounOf(chunk[chunk.length - 1])) chunk.pop();
        const head = chunk[chunk.length - 1];
        if (!head || head.length < 3 || ABSTRACT.has(head) || c.parser.ignored(head)) continue;
        // A little word (of, to, with) names a thing only where the game knows it for one.
        if (!c.parser.nounOf(head) && (!/^(the|a|an|my|your|his|her|their|our|some|two|three|four|six)$/.test(w) || /(ly|ing|ed|est)$/.test(head))) continue;
        const two = chunk.slice(-2).join(' ');
        out.add(chunk.length > 1 && c.parser.nounOf(two) ? two : head);
      }
    }
  return [...out];
}

/** The people about in a place who could be asked, and where each stands. */
const folk = (s: Sim): { ref: string; x: number; y: number }[] => s.rs.actors.filter((a) => a.kind === 'npc' && s.content.chars[a.ref]).map((a) => ({ ref: a.ref, x: a.x, y: a.y }));

const said = (ev: SimEvent[]): string => ev.flatMap((e) => (e.t === 'say' ? [e.text] : e.t === 'page' ? [e.lines.join(' ')] : [])).join(' ');
const texts = (t: Topic | undefined): string[] => (!t ? [] : typeof t === 'string' ? [t] : t.map((b) => b.say));

export function saidCheck(content: Content, behaviours: Record<string, Behaviour>, dir: string): void {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const points = files.map((f) => ({ at: f.replace('.json', ''), state: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) }));
  // And the country lived in again, as it is with everybody come: some wanting, and all well.
  const last = points[points.length - 1];
  for (const grown of [false, true]) {
    const state = JSON.parse(JSON.stringify(last.state));
    state.flags['home.at'] ??= 'wild_-3_7';
    const sites = Object.keys(content.settle?.sites ?? {}).map((k) => wildId(...(k.split(',').map(Number) as [number, number])));
    for (const [n, id] of [...new Set([...sites, state.flags['home.at'] as string])].entries()) {
      for (const k of ['roof', 'lit', 'come']) state.flags[`back.${id}.${k}`] = state.tick - 9600 + n;
      Object.assign(state.flags, { [`back.${id}.wood`]: 2, [`back.${id}.food`]: 1, [`road.${id}`]: 'ns', ...(grown ? { [`back.${id}.laid.wood`]: 3, [`back.${id}.laid.food`]: 2, [`back.${id}.grown`]: state.tick - 100 } : {}) });
      const [x, y] = parseWild(id)!;
      const trade = content.settle!.sites[`${x},${y}`]?.trade;
      if (trade) state.flags[`back.trade.${trade}`] = 1;
      state.flags['back.n'] = n + 1;
    }
    points.push({ at: grown ? 'x-grown' : 'w-settled', state });
  }
  const states = points.map((p) => ({ at: p.at, frozen: JSON.stringify(p.state) }));
  const rooms = [...Object.values(content.rooms).filter((r) => r.npcs?.length).map((r) => r.id), ...Object.values(homes(content)).map(([x, y]) => wildId(x, y))];
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (roomOf(content, wildId(x, y))?.npcs?.some((n) => n.char !== content.settle?.carrier.who)) rooms.push(wildId(x, y));
  const only = process.env.ONLY?.split(',');
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  const scenes = new Map<string, Scene>();
  // A line that only owns to having mentioned it (Content.common.passing, and the settlers' own).
  const passing = [...Object.values(content.common?.passing ?? {}).flat(), ...Object.values(content.settle?.talk.says ?? {}).flatMap((m) => m.passing)].map((t) => new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[tT]/g, "[\\w' -]+")}$`, 'i'));
  const vague = [...Object.values(content.settle?.talk.says ?? {}).flatMap((m) => m.shrug)];
  const stock = [content.text.shrug, content.text.wonderNot, content.text.talkNoOne].map((t) => t.trim());
  const unknown = content.text.unknownWord.split('%s')[0];
  const heard = new Set<string>();
  const asked = new Set<string>();
  const missed = new Map<string, Map<string, string>>();
  const tally = new Map<string, [number, number, number, number]>();
  let k = 0;
  for (const room of [...new Set(rooms)]) {
    if (only && !roomOf(content, room)!.npcs?.some((n) => only.includes(n.char))) continue;
    if (k++ % parts !== part - 1) continue;
    for (const { at, frozen } of states) {
      const there = (): Sim => {
        const s = new Sim(content, { saved: JSON.parse(frozen), behaviours, scenes });
        s.enterRoom(room, 160, 140);
        s.rs.actors = s.rs.actors.filter((a) => a.kind === 'npc');
        s.drain();
        return s;
      };
      const base = there();
      const people = folk(base).filter((p) => !only || only.includes(p.ref));
      if (!people.length) continue;
      const cell = JSON.stringify(base.state);
      const by = (p: { ref: string }): Sim => {
        const s = new Sim(content, { saved: JSON.parse(cell), behaviours, scenes });
        const a = s.rs.actors.find((b) => b.ref === p.ref);
        // Standing at their elbow, with nobody else to be taken for them.
        if (a) [s.p.x, s.p.y] = [a.x + 8, a.y + 2];
        s.drain();
        return s;
      };
      const put = (s: Sim, line: string): string => (s.step([{ t: 'say', line }]), said(s.drain()));
      for (const p of people) {
        const def = content.chars[p.ref];
        const name = def.nouns[0];
        const shrugs = new Set(texts(def.shrug));
        const lines = [`talk to ${name}`, ...Object.keys(def.topics ?? {}).map((t) => `ask ${name} about ${t}`), ...(content.settle?.talk.manner[p.ref] ? Object.values(content.settle.talk.about).map((w) => `ask ${name} about ${w.split(' ')[0]}`) : []), ...(def.menu ?? []).filter((m) => m.say.startsWith('ask ')).map((m) => m.say)];
        for (const line of new Set(lines)) {
          const s = by(p);
          const told = put(s, line);
          if (!told || shrugs.has(told) || heard.has(`${p.ref}|${told}`)) continue;
          heard.add(`${p.ref}|${told}`);
          const after = JSON.stringify(s.state);
          for (const noun of spokenOf(s, told)) {
            if (def.nouns.includes(noun)) continue;
            const q = new Sim(content, { saved: JSON.parse(after), behaviours, scenes });
            q.talking = p.ref;
            q.heard = [...s.heard];
            q.spoken = [...s.spoken];
            const a = q.rs.actors.find((b) => b.ref === p.ref);
            if (!a) continue;
            [q.p.x, q.p.y] = [a.x + 8, a.y + 2];
            const got = put(q, `ask ${name} about ${noun}`);
            const none = !got || shrugs.has(got) || stock.includes(got) || vague.includes(got) || got.startsWith(unknown);
            const t = tally.get(p.ref) ?? tally.set(p.ref, [0, 0, 0, 0]).get(p.ref)!;
            t[0]++;
            if (none) t[1]++;
            else if (got === told) t[2]++;
            else if (passing.some((re) => re.test(got))) t[3]++;
            asked.add(`${p.ref}|${noun}`);
            if (none) (missed.get(p.ref) ?? missed.set(p.ref, new Map()).get(p.ref)!).set(noun, `${at}: ${told.replace(/\s+/g, ' ')}`);
            if (process.env.LINES) console.log(`${none ? 'x' : got === told ? '=' : ' '} ${p.ref} / ${noun} (${at}) -> ${got.replace(/\s+/g, ' ').slice(0, 200)}`);
          }
        }
      }
    }
    scenes.clear();
  }
  const sum = [...tally.values()].reduce((a, b) => a.map((n, i) => n + b[i]), [0, 0, 0, 0]);
  const pairs = [...missed.values()].reduce((n, m) => n + m.size, 0);
  console.log(`said: ${heard.size} lines by ${tally.size} people; ${sum[0]} questions about things they had just named; ${sum[1]} got nothing (${((100 * sum[1]) / Math.max(1, sum[0])).toFixed(1)}%), ${sum[2]} the same line again, ${sum[3]} only that it had been mentioned. ${asked.size} different things asked about, ${pairs} with no answer.`);
  for (const [who, [n, x, same, only]] of [...tally].sort((a, b) => b[1][1] - a[1][1])) {
    console.log(`  ${who.padEnd(12)} ${String(x).padStart(4)}/${String(n).padEnd(5)} (${same} the same, ${only} in passing)  ${[...(missed.get(who)?.keys() ?? [])].slice(0, process.env.VERBOSE ? 1000 : 14).join(', ')}`);
    if (process.env.VERBOSE) for (const [noun, line] of missed.get(who) ?? []) console.log(`      ${noun}: ${line.slice(0, 220)}`);
  }
}
