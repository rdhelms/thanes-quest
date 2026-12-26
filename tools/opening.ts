// How soon the game begins. A new game is played by a thumb that has never seen it: every person met
// is asked things, every box is read, and what comes of it is timed on the clock a person plays by
// (the world's own time, three seconds to see and do each thing, and the words read at 240 a minute).
// Three newcomers: one who does what the quest list says and no more, one who asks everybody up to
// five of the things in sight, as people do, and one who opens every row of every list.
//
//   npm run qa -- opening     (VERBOSE=1 tells each step, and the longest talks)

import { fightOn } from '../src/engine/foes';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

export type Newcomer = 'direct' | 'curious' | 'everything';
/** How many rows of somebody's list each of them opens. */
const ASKS: Record<Newcomer, number> = { direct: 0, curious: 5, everything: 99 };
/** What is timed, in the order it is told. */
export const MARKS = {
  errand: 'the errand taken up',
  kit: 'flint and coals in the bag',
  inn: 'out of the inn for the last time',
  village: 'out of the village',
  cold: 'the cold',
  danger: 'first danger',
  choice: 'first real choice',
  news: 'news to tell',
  skill: 'a skill told of',
  word: 'first runeword',
  south: 'over the edge of the valley',
} as const;
export type Mark = keyof typeof MARKS;
export interface Opening { taps: number; minutes: number; at: Partial<Record<Mark, { minutes: number; taps: number }>>; talk: Record<string, { rows: number; words: number }>; waits: { what: string; ticks: number; minutes: number }[] }

const words = (t: string): number => t.split(/\s+/).filter(Boolean).length;

/** Plays the opening through, and says when each thing came. */
export function openingOf(who: Newcomer, aloud = false): Opening {
  const mem = new Map<string, string>();
  const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
  shell.boards = true;
  shell.settings.stats = false;
  const { sim } = shell;
  const out: Opening = { taps: 0, minutes: 0, at: {}, talk: {}, waits: [] };
  let [seconds, tick, note] = [0, sim.state.tick, ''];
  let met = '';
  const minutes = (): number => (seconds + (sim.state.tick - tick) / 20) / 60;
  const mark = (m: Mark, again = false): void => void ((again || !out.at[m]) && (out.at[m] = { minutes: minutes(), taps: out.taps }));
  /** Seeing what there is to do, and doing it. The world goes on meanwhile, unless there is a box over it. */
  const tap = (): void => {
    out.taps++;
    if (shell.modal) {
      for (let i = 0; i < 60 && shell.modal; i++) shell.tick();
      return void (seconds += 3);
    }
    for (let i = 0; i < 60 && !shell.modal; i++) shell.tick(), look();
  };
  const read = (t: string): void => {
    seconds += words(t) / 4;
    // (The boxes stand while they are read, and whatever was under the picture fades.)
    for (let i = words(t) * 5; i > 0 && shell.modal; i--) shell.tick();
    if (met) (out.talk[met] ??= { rows: 0, words: 0 }).words += words(t);
  };
  const opened = new Set<string>();
  let asked = 0;
  /** What a thumb does about whatever is up: a box is read and put away, a list is gone down. */
  const answer = (): unknown => {
    const m = shell.modal;
    if (!m) return;
    tap();
    if (m.k === 'msg') return read(m.text), shell.keyDown('Enter');
    if (m.k === 'page') return read(m.lines.join(' ')), shell.keyDown('Enter');
    if (m.k !== 'list') return shell.keyDown('Escape');
    // (Each row is read the first time it is seen.)
    for (const r of m.items) if (!opened.has(`seen ${m.title} ${r}`)) opened.add(`seen ${m.title} ${r}`), read(r);
    const i = met && asked < ASKS[who] ? m.items.findIndex((r) => !opened.has(`${met} ${r}`) && !/silver|Farewell|^Back$/.test(r) && (who === 'everything' || !r.endsWith('...'))) : -1;
    if (i < 0) return shell.keyDown('Escape');
    opened.add(`${met} ${m.items[i]}`);
    asked++;
    out.talk[met].rows++;
    m.sel = i;
    shell.keyDown('Enter');
  };
  /** What has been earned and not shown yet, and since when: in ticks of the world, and on the clock. */
  const owed = new Map<object, [number, number]>();
  const look = (): void => {
    const waiting = (shell as unknown as { waitingTurn: { t: string; k?: string; text?: string; name?: string }[] }).waitingTurn.filter((e) => e.k !== 'points');
    for (const e of waiting) if (!owed.has(e)) owed.set(e, [sim.state.tick, minutes()]);
    for (const [e, [t, m]] of owed) if (!waiting.includes(e as never)) {
      owed.delete(e);
      const { text, name } = e as { text?: string; name?: string };
      out.waits.push({ what: text ?? name ?? '?', ticks: sim.state.tick - t, minutes: minutes() - m });
    }
    // (What is earned is shown on a card of its own there, and drained as it is.)
    if (shell.gains.length) for (const g of shell.gains.splice(0)) read(`${g.name ?? ''} ${g.did ?? ''}`);
    if (shell.noteText && shell.noteText !== note && shell.noteText !== sim.room.name) read(shell.noteText);
    note = shell.noteText;
    if (sim.p.words.length) mark('word');
    if (Number(sim.state.flags['cold.stage'] ?? 0) > 0) mark('cold');
    if (fightOn(sim).length || sim.p.hp < sim.p.maxHp - 6) mark('danger');
    if (Object.keys(sim.p.inv).includes('flint')) mark('kit');
    if (Number(sim.state.flags['quest:hearth'] ?? 0) >= 2) mark('errand');
    // Told of a skill: what practice has come to, in a line.
    const grown = note.includes('has gone up to') || Object.keys(sim.p.skills).some((k) => note && note === sim.text(`grown.${k}`)) || content.perks.some((k) => note.includes(k.name));
    if (grown) mark('skill');
    // Two ways of dealing with something that can bite.
    if (sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && content.enemies[a.ref]?.ai !== 'prey')) {
      const ways = shell.suggest().filter((o) => !o.wait && /^(?:call|feed|give|throw|talk|cast|say|ready|attack|shoot|sneak|play|scare|back)\b/.test(o.line));
      if (ways.length + (sim.p.weapon ? 1 : 0) >= 2) mark('choice');
    }
    const kin = sim.talking && content.chars[sim.talking]?.menu?.some((m) => m.label === content.tidings!.text.row);
    if (kin && shell.modal?.k === 'list' && shell.modal.items.includes(content.tidings!.text.row)) mark('news');
  };
  /** Until nothing is going on. */
  const settle = (most = 900, till: () => boolean = () => false): void => {
    for (let quiet = 0, n = 0; quiet < 8 && n < most && !sim.p.dead && !till(); n++) {
      look();
      if (shell.modal) { answer(); quiet = 0; continue; }
      const [x, y] = [sim.p.x, sim.p.y];
      shell.tick();
      quiet = shell.busy || shell.heading || x !== sim.p.x || y !== sim.p.y ? 0 : quiet + 1;
    }
  };
  const tell = (what: string): void => void (aloud && console.log(`    ${minutes().toFixed(1).padStart(5)} min ${String(out.taps).padStart(4)} taps  ${what}`));
  const press = (line: string): void => {
    tap();
    shell.submit(line, 'offered');
    settle();
  };
  /** Walk on one way until a place is come to. */
  const go = (side: 'n' | 's' | 'e' | 'w', to: string): void => {
    for (let k = 0; k < 8 && sim.state.room !== to && !sim.p.dead; k++) {
      const from = sim.state.room;
      tap();
      const [x, y] = ({ n: [160, 0], s: [160, 199], e: [319, 140], w: [0, 140] } as const)[side];
      shell.walkTo(x, y, false, undefined, side);
      settle(900, () => sim.state.room !== from);
    }
    settle(30);
    tell(`${side} to ${sim.state.room}`);
    if (sim.state.room !== to && !sim.p.dead) throw new Error(`could not walk ${side} to ${to}: in ${sim.state.room} at ${sim.p.x},${sim.p.y}`);
  };
  const talk = (id: string): void => {
    if (!sim.rs.actors.some((a) => a.kind === 'npc' && a.ref === id)) return;
    met = id;
    asked = 0;
    out.talk[id] ??= { rows: 0, words: 0 };
    press(`talk to ${content.chars[id].nouns[0]}`);
    met = '';
    tell(`talked to ${id}`);
  };
  const board = (): void => press('quests');

  settle();
  board();
  if (who !== 'direct') press('read sign');
  go('n', 'village');
  if (who !== 'direct') press('take hatchet'), talk('odd'), talk('sigga');
  const errand = (): boolean => Number(sim.state.flags['quest:hearth'] ?? 0) >= 2;
  const inn = (): void => {
    press('go to inn');
    if (sim.state.room !== 'inn') press('go in inn');
    talk('halla');
    if (who !== 'direct') for (const id of ['toke', 'gorm', 'fenn']) talk(id);
  };
  const hall = (): void => {
    press('go to hall');
    if (sim.state.room !== 'hall') press('go in hall');
    talk('marta');
    if (!errand()) talk('marta');
  };
  const leave = (): void => {
    const from = sim.state.room;
    if (content.rooms[from].scene.kind !== 'indoor') return;
    press('leave');
    if (from === 'inn') !out.at.village && mark('inn', true);
    tell(`out of the ${from}`);
  };
  // The one who asks everybody things sees the hall first, as the last tester did; the other goes where the quest list says.
  if (who === 'direct') inn(), leave(), hall(), leave();
  else hall(), leave(), inn(), leave();
  if (!sim.p.inv.flint) {
    // Told she has a flint for them, they go back for it.
    tell('back for the flint');
    press('go to inn');
    talk('halla');
    leave();
  }
  board();
  if (sim.p.inv.hatchet) press('wield hatchet');
  mark('village');
  // Into the wood, where Toke says the trouble is; what is there is let come, and dealt with.
  go('w', 'pinewood');
  settle(400);
  for (let k = 0; k < 12 && !out.at.danger && sim.state.room === 'pinewood'; k++) {
    tap();
    shell.walkTo(150 - k * 8, 140);
    settle(200);
  }
  tell('in the pinewood');
  const calling = (): boolean => shell.suggest().some((o) => /^call/i.test(o.line));
  for (let k = 0; k < 2 && calling(); k++) press(shell.suggest().find((o) => /^call/i.test(o.line))!.line), tell('called the dog');
  for (let k = 0; k < 60 && fightOn(sim).length && !sim.p.dead; k++) press('attack wolf');
  tell(`the wood dealt with (${Math.ceil(sim.p.hp)} health)`);
  // Up to the stone on the ridge.
  sim.p.hp = Math.max(sim.p.hp, 20);
  go('n', 'ridge');
  press('touch stone');
  tell('the stone');
  // And home by the wood, and south, on the errand.
  go('s', 'pinewood'), go('e', 'village');
  if (who !== 'direct') press('go to inn'), talk('toke'), leave();
  go('s', 'ford'), go('s', 'tower');
  mark('south');
  settle(200);
  look();
  out.minutes = minutes();
  return out;
}

export function openingReport(aloud = false): void {
  const all = (['direct', 'curious', 'everything'] as const).map((who) => {
    if (aloud) console.log(`\n${who}:`);
    return [who, openingOf(who, aloud)] as const;
  });
  console.log(`\n${''.padEnd(34)}${all.map(([w]) => w.padStart(20)).join('')}`);
  for (const [k, what] of Object.entries(MARKS)) console.log(`${what.padEnd(34)}${all.map(([, o]) => (o.at[k as Mark] ? `${o.at[k as Mark]!.minutes.toFixed(1)} min, ${o.at[k as Mark]!.taps} taps` : '-').padStart(20)).join('')}`);
  for (const [who, o] of all) {
    const worst = [...o.waits].sort((a, b) => b.minutes - a.minutes)[0];
    console.log(`${who}: ${o.waits.length} things earned or explained, shown ${(o.waits.reduce((n, w) => n + w.minutes, 0) / Math.max(1, o.waits.length)).toFixed(1)} minutes late on the average${worst ? `, and at worst ${worst.minutes.toFixed(1)} (${Math.round(worst.ticks / 20)} seconds of walking about): ${worst.what}` : ''}`);
    if (aloud) for (const w of o.waits) console.log(`    ${w.minutes.toFixed(1)} min, ${Math.round(w.ticks / 20)} s: ${w.what}`);
  }
  for (const [who, o] of all) console.log(`${who}: ${Object.entries(o.talk).map(([id, t]) => `${id} ${t.rows} rows ${t.words} words`).join(', ')}`);
}
