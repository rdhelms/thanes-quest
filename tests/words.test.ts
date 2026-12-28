// The runewords do what they are said to do: to every kind of creature, wherever it stands, and at
// every pass in the walls. Fenn says ISKA stops "a wolf, a man... long enough to walk past", and
// the game says "Everything near you stops where it is": both must hold, every time.

import { describe, expect, it } from 'vitest';
import { roomOf } from '../src/engine/frontier';
import { HOLD, HOLD_MOST } from '../src/engine/magic';
import { Shell } from '../src/engine/shell';
import { DAY_LENGTH } from '../src/engine/sim';
import type { ActorState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, type } from './helpers';

const KINDS = Object.keys(content.enemies);

/** A frozen mere near home with nothing living on it by day, and open ground across the middle. */
const QUIET = 'wild_4_0';

/** A creature of a kind, set down at a spot, who has seen the player and is coming. */
function foe(kind: string, x: number, y: number, at = { x: 20, y: 150 }) {
  const sim = game(QUIET, at.x, at.y);
  for (const w of ['iska', 'veth', 'sol']) sim.teach(`word:${w}`);
  sim.rs.actors = [];
  sim.spawn(kind, x, y);
  const a = sim.rs.actors.at(-1)!;
  Object.assign(a.ai, { seen: 1, calm: 0, post: 0, lag: 0, chase: 1 });
  sim.drain();
  return { sim, a };
}

/** Walk the player straight at a point, a step a tick, as the arrow keys do. */
function walkTo(sim: ReturnType<typeof game>, x: number, y: number, until: () => boolean): number {
  let t = 0;
  for (; t < 400 && !until(); t++) {
    const dx = Math.abs(x - sim.p.x) > 1.5 ? Math.sign(x - sim.p.x) : 0;
    const dy = Math.abs(y - sim.p.y) > 0.6 ? Math.sign(y - sim.p.y) : 0;
    sim.step([{ t: 'move', dx, dy }]);
  }
  sim.step([{ t: 'move', dx: 0, dy: 0 }]);
  return t;
}

describe('ISKA', () => {
  it(`holds every kind of creature (${KINDS.length}), near or across the picture, for as long as it takes to walk past it`, () => {
    const bad: string[] = [];
    for (const kind of KINDS)
      for (const [ex, ey] of [[60, 146], [180, 138], [280, 146], [280, 104]]) {
        // The player comes at it straight along the snow, from the far side of the picture.
        const { sim, a } = foe(kind, ex, ey, { x: 20, y: ey });
        if (a.ref !== kind) continue;
        // A troll is only about in the dark.
        if (kind === 'troll') sim.state.tick = Math.round(DAY_LENGTH * 0.7);
        const hp = sim.p.hp;
        const [x0, y0] = [a.x, a.y];
        sim.step([{ t: 'say', line: 'iska' }]);
        const said = sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ');
        if (!said.includes('stops where it is') && !said.includes('stop')) bad.push(`${kind}: "${said.slice(0, 50)}"`);
        // Walk up to it and on past it, a good stride beyond.
        const beyond = a.x + (a.x >= sim.p.x ? 26 : -26);
        walkTo(sim, beyond, a.y, () => Math.abs(sim.p.x - beyond) <= 2 && Math.abs(sim.p.y - a.y) <= 1);
        const where = `${kind} at ${ex},${ey}`;
        if (!((a.ai.frozen ?? 0) > 0)) bad.push(`${where}: let go before the player was past it`);
        if (Math.hypot(a.x - x0, a.y - y0) > 0.5) bad.push(`${where}: moved while held`);
        if (sim.p.hp < hp) bad.push(`${where}: hurt the player while held`);
      }
    expect(bad).toEqual([]);
  });

  it('holds for as long as the walk, and no longer than ten seconds', () => {
    const near = foe('wolf', 40, 146, { x: 20, y: 146 }).sim;
    type(near, 'iska');
    expect(near.rs.actors[0].ai.frozen).toBeGreaterThanOrEqual(HOLD - 1);
    const far = foe('wolf', 300, 104, { x: 20, y: 146 }).sim;
    type(far, 'iska');
    expect(far.rs.actors[0].ai.frozen).toBeGreaterThan(HOLD);
    expect(far.rs.actors[0].ai.frozen).toBeLessThanOrEqual(HOLD_MOST);
  });
});

describe('VETH', () => {
  it('throws back every kind of creature near the one who says it', () => {
    const bad: string[] = [];
    for (const kind of KINDS) {
      const { sim, a } = foe(kind, 150, 150, { x: 120, y: 150 });
      // (What is a rock by day is as heavy as one.)
      if (a.ref !== kind || content.enemies[kind].speed === 0) continue;
      const d0 = Math.abs(a.x - sim.p.x);
      type(sim, 'veth');
      for (let i = 0; i < 12; i++) sim.step();
      if (!(Math.abs(a.x - sim.p.x) > d0 + 8) && a.act !== 'dead') bad.push(`${kind}: not thrown (${Math.round(d0)} -> ${Math.round(Math.abs(a.x - sim.p.x))})`);
    }
    expect(bad).toEqual([]);
  });
});

describe('SOL', () => {
  it('strikes every one of the dead near the one who says it, and nothing living', () => {
    const bad: string[] = [];
    for (const kind of KINDS) {
      const { sim, a } = foe(kind, 160, 150, { x: 120, y: 150 });
      // (Daylight is what a troll cannot stand, and SOL is that.)
      if (a.ref !== kind || kind === 'troll') continue;
      const hp = a.hp;
      type(sim, 'sol');
      const struck = a.hp < hp || a.act === 'dead';
      if (!!content.enemies[kind].undead !== struck) bad.push(`${kind}: ${struck ? 'struck, and is not dead' : 'not struck, and is dead'}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('ISKA at a pass', () => {
  // Every pass in the first two walls that somebody holds, on every side.
  const passes: { id: string; side: 'n' | 's' | 'e' | 'w' }[] = [];
  for (const r of [6, 10])
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue;
        const def = roomOf(content, `wild_${x}_${y}`);
        const side = def?.holds && (Object.keys(def.holds)[0] as 'n' | 's' | 'e' | 'w');
        if (side) passes.push({ id: def.id, side });
      }

  it(`lets anybody walk through between whoever holds it, from wherever on the screen it is said (${passes.length} passes)`, () => {
    expect(passes.length).toBeGreaterThanOrEqual(8);
    const word = { n: 'north', s: 'south', e: 'east', w: 'west' };
    const bad: string[] = [];
    for (const { id, side } of passes) {
      const def = roomOf(content, id)!;
      const top = def.scene.walkTop + 3;
      // Coming in from the far side of the picture: at either end of that edge and in the middle.
      const starts: [number, number][] =
        side === 's' ? [[20, top], [160, top], [300, top]]
        : side === 'n' ? [[20, 164], [160, 164], [300, 164]]
        : side === 'e' ? [[8, top + 4], [8, 135], [8, 164]]
        : [[312, top + 4], [312, 135], [312, 164]];
      for (const [x, y] of starts) {
        const mem = new Map<string, string>();
        const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
        shell.modals = [];
        const sim = shell.sim;
        sim.enterRoom(id, x, y);
        sim.teach('word:iska');
        // Seen, and stood across the gap, once the moment's grace on coming in is over.
        for (let i = 0; i < 70; i++) shell.tick();
        const hp = sim.p.hp;
        shell.submit('iska');
        shell.submit(`go ${word[side]}`);
        for (let i = 0; i < 600 && sim.state.room === id; i++) {
          if (shell.modal) shell.keyDown(shell.modal.k === 'list' ? 'Escape' : 'Enter');
          else shell.tick();
        }
        const holders = sim.rs.actors.filter((a: ActorState) => a.id.startsWith(`${id}:hold`));
        if (sim.state.room !== def.holds![side] && sim.state.room === id) bad.push(`${id} from ${x},${y}: still here (${holders.length} holders)`);
        else if (sim.p.hp < hp) bad.push(`${id} from ${x},${y}: hurt on the way through`);
      }
    }
    expect(bad).toEqual([]);
  });
});
