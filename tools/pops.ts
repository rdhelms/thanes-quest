// QA tool: does anything earned, learned or explained ever come up over a scene? Every scene of the
// story (tools/scenes.ts), and every place with anybody in it at every point of the story there is a
// state of, is played with a card, a new name, an achievement and a tip all waiting their turn: its
// lines are typed, its people talked to, its buttons pressed, its boxes read and the last of them left
// to stand. Nothing that waits may be shown over a scene of the story at all; nor, anywhere else,
// before what was last said there is over, by a few steps away from it or some seconds of nothing;
// and no mark is put on a button until the player has walked on. Then the other half of it: it must
// come. Points are held to the same, down to the number in the bar: it does not go up under a scene.
// Going about in the same place, and then out on the open road, it may be no more than a minute
// late, unless something is going on there all that while that it must be kept off.
//
//   npm run qa -- pops <dir>    <dir>: states kept by STATES=<dir> npm test (PART=1/4 does a quarter; VERBOSE=1 lists what was played)

import { threat } from '../src/engine/combat';
import { wildId } from '../src/engine/frontier';
import { Shell } from '../src/engine/shell';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

/** A place to be played, and what to do there besides talking to everybody and pressing what is offered. */
export interface Stage { id: string; state: GameState; room?: string; lines?: string[] }

const STILL = 110;
/** The longest anything earned may wait while a player goes about with nothing going on: a minute of play. */
const LATE = 1200;
type Inside = { waitingTurn: { t: string; k?: string; room?: string }[]; talkingTo: string | null; pressed(): boolean };

function open(state: GameState, boards: boolean): Shell {
  const file = JSON.stringify({ v: 1, content: content.saveVersion, label: '', state: { ...structuredClone(state), feats: state.feats ?? [] } });
  const shell = new Shell(content, { get: (k) => (k.endsWith(':auto') ? file : null), set: () => {} }, false, behaviours);
  shell.boards = boards;
  shell.restore('auto');
  return shell;
}

/** Plays one place through: what came up over it, and whether it came at all once the player was away. */
export function popsOver(s: Stage, boards: boolean): string[] {
  const wrong: string[] = [];
  const shell = open(s.state, boards);
  const { sim } = shell;
  const inside = shell as unknown as Inside;
  if (s.room) sim.enterRoom(s.room, 160, 150, 'up');
  // Whatever a game loaded has to say for itself is let go by, and then there is one of each kind waiting.
  inside.waitingTurn = [];
  sim.award('pops.test', 60);
  sim.gain({ k: 'feat', points: 5, name: 'Test', did: 'A test.' });
  sim.tip('Tip: a test.', 'level');
  // (They were earned somewhere else, a while ago: nothing but the scene itself holds them.)
  shell.tick();
  for (const e of inside.waitingTurn) e.room = 'elsewhere';
  let doing = 'coming in';
  let since = 0;
  let spot = [0, 0];
  let parted = false;
  let said = false;
  let number = shell.renownShown;
  const tick = (): void => {
    const [had, room] = [inside.waitingTurn.length, sim.state.room];
    const read = !!shell.modal;
    if (read) {
      const m = shell.modal!;
      const no = m.k === 'list' && m.items.length === 2 ? 'Escape' : 'Enter';
      const talking = !!shell.talking;
      shell.keyDown(m.k === 'msg' || m.k === 'page' ? 'Enter' : m.k === 'list' ? no : 'Escape');
      // (Farewell has been said.)
      parted = talking && !shell.talking;
      said = true;
      since = 0;
      spot = [sim.p.x, sim.p.y];
    }
    // (Whether it is kept off by something going on is asked as things stand before it.)
    const kept = shell.hushed || !!shell.wanted;
    shell.gains = [];
    shell.tick();
    since++;
    // A scene that has taken the player off somewhere is judged by where they are.
    const alone = since >= 50 && sim.room.scene.kind === 'outdoor' && !sim.rs.actors.some((a) => a.kind === 'enemy' && a.act !== 'dead' && content.enemies[a.ref]?.ai !== 'prey') && !sim.rs.actors.some((a) => a.kind === 'npc');
    const over = since >= (parted ? 10 : said ? 150 : 50) || (since >= 40 && Math.hypot(sim.p.x - spot[0], (sim.p.y - spot[1]) * 2) > 40) || room !== sim.state.room;
    // Points among them: nor may the number in the bar go up under a scene, nor what was given its turn
    // before one began be put on the screen in the middle of it.
    const quiet = shell.quiet;
    if (shell.renownShown !== number && !quiet) wrong.push(`${s.id}: after "${doing}", the renown in the bar goes up in the middle of it`);
    number = shell.renownShown;
    shell.gains = [{ t: 'gain', k: 'points', points: 1 }];
    if (shell.nextGain() && (kept && shell.hushed || shell.modal || shell.talking)) wrong.push(`${s.id}: after "${doing}", points float up over it`);
    shell.gains = [];
    if (inside.waitingTurn.length < had && !alone && (kept || !over)) wrong.push(`${s.id}: after "${doing}", something earned comes up over it`);
    if (read && shell.settled && !shell.modal) wrong.push(`${s.id}: after "${doing}", marks go up on the buttons while the last box is still being taken in`);
  };
  const stand = (n: number): void => {
    for (let i = 0, boxes = 0; i < n && !sim.p.dead; i++) {
      // A conversation is let run a few rows down, and then left.
      if (shell.modal?.k === 'list' && ++boxes > 3) shell.modals = [], inside.talkingTo = null;
      tick();
    }
  };
  const act = (line: string): void => {
    if (sim.p.dead) return;
    doing = line;
    sim.p.hp = sim.p.maxHp;
    shell.submit(line, 'offered');
    stand(STILL);
  };
  stand(STILL);
  const at = sim.state.room;
  for (const a of sim.rs.actors.filter((x) => x.kind === 'npc').slice(0, 4)) act(`talk to ${content.chars[a.ref]?.nouns[0]}`);
  for (const line of s.lines ?? []) act(line);
  const pressed = new Set<string>();
  for (let go = 0; go < 8 && sim.state.room === at; go++) {
    const o = shell.suggest().find((x) => !x.wait && !pressed.has(x.line) && !/^(?:map|cast|leave|go in|enter|ready)\b/.test(x.line));
    if (!o) break;
    pressed.add(o.line);
    act(o.line);
  }
  if (sim.p.dead) return [...new Set(wrong)];
  /** Up and down, a few steps this way and that, as anybody does who is looking round. */
  const about = (n: number, k: number): void => {
    // A box that comes up is read, and a talk left.
    if (shell.modal) shell.modals = [], inside.talkingTo = null;
    sim.p.hp = sim.p.maxHp;
    const [go, back] = ((k * 7 + n) >> 4) & 1 ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    shell.keyUp(back), shell.keyDown(go);
    shell.gains = [];
    shell.tick();
  };
  // Going about in the same place: what was earned comes, in its turn, and all of it within the minute.
  if (sim.state.room === at) {
    const waiting = new Map(inside.waitingTurn.filter((e) => e.k !== 'points').map((e) => [e, 0]));
    // (More than a handful at once are still told one after another, ten seconds to each.)
    const most = LATE + 200 * Math.max(0, waiting.size - 5);
    for (let n = 0; n < most * 1.5 && sim.state.room === at && !sim.p.dead && waiting.size; n++) {
      const kept = shell.hushed || !!shell.wanted || inside.pressed() || sim.rs.actors.some((a) => threat(sim, a));
      about(n, 0);
      for (const e of waiting.keys()) {
        if (!inside.waitingTurn.includes(e)) waiting.delete(e);
        else if (!kept) waiting.set(e, waiting.get(e)! + 1);
        if ((waiting.get(e) ?? 0) > most) waiting.delete(e), wrong.push(`${s.id}: something earned is not shown within a minute of going about there`);
      }
    }
  }
  const left = (): number => inside.waitingTurn.filter((e) => e.k !== 'points').length;
  if (sim.p.dead || !left()) return [...new Set(wrong)];
  // Out on the road, where nothing is going on.
  shell.modals = [], shell.gains = [], inside.talkingTo = null;
  let came = false;
  for (let k = 0; k < 12 && !came; k++) {
    sim.enterRoom(wildId(-7 - k, 9), 160, 150, 'up');
    sim.rs.actors = sim.rs.actors.filter((a) => a.kind !== 'enemy');
    for (let i = 0; i < 90 && !came; i++) {
      const had = left();
      // (To and fro, so as not to walk off the side of it.)
      about(i, 0);
      came = left() < had;
    }
  }
    if (!came) wrong.push(`${s.id}: what was earned is never shown, even out on the open road`);
  return [...new Set(wrong)];
}

/** Every hand-made place with somebody in it, at each point of the story. */
export function company(states: { name: string; state: GameState }[]): Stage[] {
  return states.flatMap(({ name, state }) => Object.values(content.rooms).filter((r) => r.npcs?.length || content.big?.some((b) => b.some((c) => 'at' in c && (c.at as string[]).includes(r.id)))).map((r) => ({ id: `${name}, ${r.id}`, state, room: r.id })));
}

export function popsReport(stages: Stage[], aloud = false): number {
  let wrong = 0;
  stages.forEach((s, i) => {
    const out = popsOver(s, i % 2 === 0);
    wrong += out.length;
    for (const w of out) console.log(`  ${w}`);
    if (aloud) console.log(`  played: ${s.id}`);
  });
  console.log(`pops: ${stages.length} scenes and places played, ${wrong} with something put over them, or never shown.`);
  return wrong;
}
