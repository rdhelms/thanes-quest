// Somebody at the keyboard, for the checks that play: a line is typed as a player types it, walks and
// boxes and all, and what came back is what they would have read.

import { Shell } from '../src/engine/shell';
import type { Sim } from '../src/engine/sim';
import { talkRows } from '../src/engine/talkrows';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';

export interface Place { room: string; x: number; y: number; tick: number; hp: number; gold: number; weapon: string | null; quests?: Record<string, number> }

export class Player {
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
        if (shell.busy || shell.heading || shell.dimming >= 0 || before[0] !== this.sim.p.x || before[1] !== this.sim.p.y) quiet = 0;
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
          const row = (of: string[]): number => of.findIndex((r) => r.toLowerCase().includes(words));
          const i = row(m.items);
          // (What a tester pressed may by now be under a row that opens others.)
          const fold = i < 0 && shell.sim.talking ? talkRows(shell.sim, shell.sim.talking).findIndex((r) => 'rows' in r && row(r.rows.map((o) => shell.sim.fill(o.label))) >= 0) : -1;
          const inner = fold < 0 ? undefined : (shell.modals.shift(), m.pick(fold), shell.modal);
          if (inner?.k === 'list') shell.modals.shift(), inner.pick(row(inner.items));
          else if (i >= 0) shell.modals.shift(), m.pick(i);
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
