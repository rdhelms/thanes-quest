// The corpus: every line any blind tester ever typed, typed again. tests/corpus/ holds a recording of
// each playtest (tools/playtest/harvest.cjs makes them): the saved games, what was done from each, and
// where the tester stood. Each is played back a run at a time, put right by what the recording says
// after every run, so that a line is typed where, and at the point of the story, it was typed first.
//
//   npm run qa -- corpus               every line that gets a miss (TESTER=teen-3 for one, PART=1/4 of them)
//   OUT=answers.jsonl npm run qa -- corpus    ...and every line, with what it got, for somebody to read

import { appendFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { Shell } from '../src/engine/shell';
import { Sim } from '../src/engine/sim';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { FAIR, REFUSED, WRONG } from './corpus-judged';

interface Place { room: string; x: number; y: number; tick: number; hp: number; gold: number; weapon: string | null; quests?: Record<string, number> }
interface Recording { tester: string; saves: GameState[]; runs: [at: number, save: number, cmds: string[], from: Place, was: string[]][] }

/** One line typed again: where, what it got, and what the tester got at the time. */
export interface Answer { tester: string; run: number; line: string; room: string; tick: number; talking: string; quests: string; got: string; how: string; was: string }

const read = (dir: string, name: string): Recording => JSON.parse(brotliDecompressSync(readFileSync(`${dir}/${name}`)).toString());
export const recordings = (dir: string): string[] => readdirSync(dir).filter((f) => f.endsWith('.json.br')).sort();

class Player {
  shell: Shell;
  private mem = new Map<string, string>();
  constructor() {
    this.shell = new Shell(content, { get: (k) => this.mem.get(k) ?? null, set: (k, v) => void this.mem.set(k, v) }, false, behaviours);
  }
  get sim(): Sim {
    return this.shell.sim;
  }

  load(state: GameState): void {
    this.mem.set('thanes-quest:save:auto', JSON.stringify({ v: 1, content: content.saveVersion, label: '', state }));
    if (!this.shell.restore('auto')) throw new Error('a save of the corpus would not load');
  }

  /** Stand where the recording says, as it says. */
  place(at: Place): void {
    const { sim, shell } = this;
    const s = sim.state;
    if (sim.p.dead) sim.p.dead = false, (sim.p.act = 'idle'), (shell.modals = []);
    for (const [k, v] of Object.entries(at.quests ?? {})) if (Number(s.flags[`quest:${k}`] ?? 0) < Number(v)) s.flags[`quest:${k}`] = v;
    s.tick = Math.max(s.tick, at.tick);
    if (s.room !== at.room) {
      shell.modals = [];
      sim.enterRoom(at.room, at.x, at.y);
      shell.tick();
      shell.modals = [];
    }
    if (Math.hypot(sim.p.x - at.x, sim.p.y - at.y) > 3) (sim.p.x = at.x), (sim.p.y = at.y);
    sim.p.hp = Math.min(sim.p.maxHp, at.hp);
    sim.p.gold = at.gold;
    if (at.weapon && content.items[at.weapon]) sim.p.inv[at.weapon] ??= 1, (sim.p.weapon = at.weapon);
  }

  /** Let the game run until it waits on the player: the words shown on the way, and what else came up. */
  settle(ticks = 260): { said: string[]; how: string } {
    const { shell } = this;
    const said: string[] = [];
    let how = '';
    let note = shell.noteText;
    const room = this.sim.state.room;
    for (let quiet = 0, n = 0; quiet < 6 && n < ticks; n++) {
      const m = shell.modal;
      if (m?.k === 'msg') said.push(m.text), shell.keyDown('Enter'), (quiet = 0);
      else if (m?.k === 'page') (how ||= `page:${m.title}`), said.push(m.lines.join(' ').slice(0, 300)), shell.keyDown('Escape'), (quiet = 0);
      else if (m) { how ||= `${m.k}:${m.k === 'list' ? m.title : ''}`; break; }
      else {
        const before = [this.sim.p.x, this.sim.p.y];
        shell.tick();
        if (shell.busy || shell.heading || before[0] !== this.sim.p.x || before[1] !== this.sim.p.y) quiet = 0;
        else quiet++;
      }
      if (shell.noteText !== note) (note = shell.noteText) && note !== this.sim.room.name && said.push(`(${note})`);
    }
    if (this.sim.p.dead) how = 'died';
    else if (this.sim.state.room !== room) how = `to:${this.sim.state.room}`;
    return { said, how };
  }

  do(cmd: string): { said: string[]; how: string } {
    const { shell } = this;
    const m = shell.modal;
    if (cmd.startsWith(':')) {
      const [op, ...rest] = cmd.slice(1).split(' ');
      const words = rest.join(' ').toLowerCase();
      if (op === 'enter' || (op === 'key' && ['Enter', 'Escape'].includes(rest[0]))) m && shell.keyDown(rest[0] === 'Escape' ? 'Escape' : 'Enter');
      else if (op === 'button') {
        if (m?.k === 'list') {
          const i = m.items.findIndex((r) => r.toLowerCase().includes(words));
          if (i >= 0) shell.modals.shift(), m.pick(i);
          else if (m.cancel) shell.keyDown('Escape');
        }
        const offer = m ? undefined : shell.suggest().find((o) => o.label.toLowerCase().includes(words));
        if (offer) shell.submit(offer.line, 'offered');
      } else if (op === 'key' && /^\d$/.test(rest[0]) && !m) shell.keyDown(rest[0]);
      else return { said: [], how: '' };
      return this.settle();
    }
    // (The last card of the story, and a level gained, are asked of a player who is typing; here they are passed by.)
    if (m?.k === 'list' && (!m.cancel || m.title === content.text.endTitle)) shell.modals = [];
    shell.input = cmd;
    shell.noteText = '';
    shell.keyDown('Enter');
    // (Past a page or a box that was up, the line is sent once they are read.)
    if (shell.input) shell.submit(shell.input);
    return this.settle();
  }
}

/** Play one tester's recording back: what every line typed gets now. */
export function replay(dir: string, file: string, before?: (sim: Sim, line: string, run: number) => void): Answer[] {
  const rec = read(dir, file);
  const player = new Player();
  const out: Answer[] = [];
  let begun = false;
  for (const [run, save, cmds, from, was] of rec.runs) {
    if (save >= 0) player.load(rec.saves[save]), (begun = true);
    // (What was typed before there was any save to begin from was typed in a new game.)
    else if (!begun) player.load(new Sim(content, { behaviours }).state), (begun = true);
    player.place(from);
    const { sim } = player;
    for (const c of cmds) {
      const line = c.startsWith(':type ') ? c.slice(6) : c;
      const at = { room: player.sim.state.room, tick: player.sim.state.tick, talking: sim.talking ?? '' };
      const quests = Object.entries(player.sim.state.flags).filter(([k]) => k.startsWith('quest:')).map(([k, v]) => `${k.slice(6)}${v}`).join(' ');
      before?.(player.sim, line, run);
      const { said, how } = player.do(line);
      if (!line.startsWith(':')) out.push({ tester: rec.tester, run, line, ...at, quests, got: said.join(' / ').replace(/\s*\n\s*/g, ' '), how, was: was.join(' / ').replace(/\s*\n\s*/g, ' ').slice(0, 600) });
      if (player.sim.p.dead) break;
    }
  }
  return out;
}

/** What sort of answer a line got: '' for an answer, 'fair' for a refusal that is right, and otherwise the kind of miss. */
export function judge(a: Pick<Answer, 'line' | 'room' | 'got' | 'how'>): string {
  const line = a.line.toLowerCase().trim().replace(/[.!?]+$/, '');
  if (!line || /^\d+$/.test(line)) return '';
  const got = a.got.trim();
  for (const [why, l, g, room] of WRONG) if (l.test(line) && g.test(got) && (!room || room.test(a.room))) return why;
  // A walk, a blow, a guard and a shot are answered by being seen.
  if (!got) return a.how || /^(?:go|walk|run|shoot|cast|attack|strike|hit|guard|raise (?:my |your |the )?(?:guard|shield)|block|fire|n|s|e|w)\b/.test(line) ? '' : 'nothing at all';
  // (What came up in passing, in brackets, is not the answer.)
  const said = got.split(' / ').filter((t) => !/^\(.*\)$/.test(t));
  const no = said.find((t) => refusals().some((re) => re.test(t.trim())));
  if (!no) return '';
  if (FAIR.some(([, l, room]) => l.test(line) && (!room || room.test(a.room)))) return 'fair';
  return /does not know the word/.test(no) ? 'unknown word' : /nothing like that here/.test(no) ? 'not seen' : 'refused';
}

let texts: RegExp[] | undefined;
function refusals(): RegExp[] {
  if (texts) return texts;
  const keys = ['unknownWord', 'noVerb', 'notHere', 'notClose', 'takePerson', 'cantTake', 'talkThing', 'talkNoOne', 'personAway', 'shrug', 'cantUse', 'nothingSpecial', 'scenery', 'useWhat', 'notCarried', 'takeWhat', 'wonderNot', 'cantEquip', 'pickFirst', 'haveIt', 'notOn'];
  const places = [...Object.values(content.rooms), ...Object.values(content.frontier?.marches?.crossings ?? {})];
  const asides = places.flatMap((r) => (r.asides ?? []).flatMap((x) => x.say));
  const esc = (t: string): string => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%[a-z]/g, '.*?').replace(/\s+/g, '\\s+');
  return (texts = [REFUSED, ...[...keys.map((k) => content.text[k]), ...content.fallbacks, ...asides].filter(Boolean).map((t) => new RegExp(`^${esc(t.trim())}$`, 's'))]);
}

/**
 * Every line of every recording, judged. ALL=1 prints the fair refusals too; IN=answers.jsonl judges
 * what an earlier run wrote down, rather than play it again.
 */
export function corpusCheck(dir = 'tests/corpus'): number {
  const [part, parts] = (process.env.PART ?? '1/1').split('/').map(Number);
  const files = recordings(dir).filter((f, i) => (process.env.TESTER ? process.env.TESTER.split(',').includes(f.replace('.json.br', '')) : i % parts === part - 1));
  if (process.env.OUT) writeFileSync(process.env.OUT, '');
  const answers: Answer[] = process.env.IN ? readFileSync(process.env.IN, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
  if (!process.env.IN)
    for (const f of files) {
      const some = replay(dir, f);
      for (const a of some) answers.push(a);
      if (process.env.OUT) appendFileSync(process.env.OUT, some.map((a) => JSON.stringify(a)).join('\n') + '\n');
    }
  const kinds: Record<string, number> = {};
  const seen = new Map<string, string>();
  let misses = 0;
  let fair = 0;
  for (const a of answers) {
    const what = judge(a);
    if (what === 'fair') fair++;
    else if (what) misses++, (kinds[what] = (kinds[what] ?? 0) + 1);
    const key = `${a.line.toLowerCase().trim()}|${a.room}|${what}`;
    if (seen.has(key)) continue;
    seen.set(key, what);
    if (what && (what !== 'fair' || process.env.ALL)) console.log(`${what}: ${a.tester}:${a.run} ${a.room}${a.talking ? ` (${a.talking})` : ''}: "${a.line}": ${(a.got || '(nothing)').slice(0, 150)}`);
  }
  const distinct = [...seen.values()];
  const bad = distinct.filter((w) => w && w !== 'fair').length;
  const of = (n: number, all: number): string => `${n} of ${all} (${((100 * n) / all).toFixed(1)}%)`;
  console.log(`corpus: ${answers.length} lines typed by ${new Set(answers.map((a) => a.tester)).size} testers, ${distinct.length} different ones by place. Missed: ${of(misses, answers.length)} typed, ${of(bad, distinct.length)} different. ${fair} more were refused, and rightly.${misses ? ` ${Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}.` : ''}`);
  return misses;
}
