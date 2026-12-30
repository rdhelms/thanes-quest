// The hero's own ways of fighting (engine/farmoves.ts, game/data/moves.ts): learned from whoever uses them, and used.

import { describe, expect, it } from 'vitest';
import { skillsPage } from '../src/engine/commands';
import { bodies, charSprite } from '../src/engine/doll';
import { fightOffers, temperOf } from '../src/engine/foes';
import { greatHands } from '../src/engine/greats';
import type { Sim } from '../src/engine/sim';
import type { ActorState, SimEvent } from '../src/engine/types';
import { content } from '../src/game/content';
import { game } from './helpers';

const moves = content.fight!.moves!;
const all = moves.list.map((m) => m.id);

/** The hero in the open with foes in front, `gap` off; knowing these moves; with a good blade and a shield. */
function face(kinds: string[], gap: number, known: string[] = []): { sim: Sim; foes: ActorState[] } {
  const sim = game('wild_3_0', 120, 150);
  for (const id of ['longsword', 'shield']) sim.give(id);
  Object.assign(sim.p, { weapon: 'longsword', shield: 'shield', maxSp: 90, sp: 90, maxHp: 200, hp: 200, dir: 'right' });
  const foes = kinds.map((k, i) => {
    const a = (sim as unknown as { makeActor(...x: unknown[]): ActorState }).makeActor(`dyn:t${i}`, 'enemy', k, 120 + gap + i * 14, 150, 'left', 200);
    Object.assign(a.ai, { seen: 1, spoke: 1, calm: 0, max: 200 });
    return a;
  });
  sim.rs.actors = foes;
  knows(sim, known);
  sim.drain();
  return { sim, foes };
}
function knows(sim: Sim, ids: string[]): void {
  for (const id of ids) sim.state.flags[`move.have.${id}`] = true;
  sim.state.flags['move.order'] = ids.join(' ');
}
const heard = (events: SimEvent[]): string => events.map((e) => ('text' in e ? String(e.text) : '')).filter(Boolean).join(' ');
const run = (sim: Sim, n: number): string => {
  let said = '';
  for (let i = 0; i < n; i++) sim.step(), (said += heard(sim.drain()) + ' ');
  return said;
};
const say = (sim: Sim, line: string, n = 0): string => (sim.step([{ t: 'say', line }]), heard(sim.drain()) + ' ' + run(sim, n));
/** It begins one of its own, and is stepped round. */
function stepsRound(sim: Sim, foe: ActorState, id: string): string {
  const def = content.enemies[foe.ref];
  foe.ai.plan = temperOf(sim, def)!.moves.findIndex((m) => m.id === id);
  Object.assign(sim.p, { hp: 200, sp: 90, x: 120, y: 150 });
  Object.assign(foe, { x: 138, y: 150 });
  Object.assign(foe.ai, { open: 0, stun: 0, cool: 0, atk: 0 });
  let said = '';
  for (let i = 0; i < 90 && !(foe.ai.atk > 0); i++) sim.step(), (said += heard(sim.drain()));
  expect(foe.ai.atk).toBeGreaterThan(0);
  return said + say(sim, 'step aside', 50);
}

describe('learning a move', () => {
  it('takes three of them met rightly, whoever they were from, and is told once it is quiet', () => {
    const { sim, foes } = face(['bandit'], 18);
    expect(skillsPage(sim).lines.join('\n')).toContain(moves.words.none.trim());
    stepsRound(sim, foes[0], 'heave');
    expect(skillsPage(sim).lines.join('\n')).toContain('Heavy blow: seen once');
    expect(say(sim, 'heavy blow')).toContain(moves.words.untaught);
    stepsRound(sim, foes[0], 'heave');
    expect(sim.state.flags['move.have.heavy']).toBeUndefined();
    expect(stepsRound(sim, foes[0], 'heave')).toContain('You could do that yourself, now. (Heavy blow.)');
    expect(sim.state.flags['move.have.heavy']).toBe(true);
    expect(fightOffers(sim).map((o) => o.line)).toContain('heavy blow');
    foes[0].act = 'dead';
    sim.rs.actors = [];
    const told = run(sim, 40);
    expect(told).toContain('The third time');
    expect(told).toContain('It takes 12 breath');
    expect(run(sim, 40)).not.toContain('The third time');
    expect(skillsPage(sim).lines.join('\n')).toContain('Heavy blow: Both hands');
  });

  it('is not had by being hit', () => {
    const { sim, foes } = face(['bandit'], 18);
    for (let k = 0; k < 4; k++) {
      foes[0].ai.plan = temperOf(sim, content.enemies.bandit)!.moves.findIndex((m) => m.id === 'heave');
      Object.assign(foes[0].ai, { open: 0, stun: 0, cool: 0, atk: 0 });
      sim.p.hp = 200;
      run(sim, 90);
    }
    expect(sim.state.flags['move.saw.heavy']).toBeUndefined();
  });

  it('counts one for whoever had met it before there was any counting', () => {
    const { sim, foes } = face(['bandit'], 18);
    sim.state.flags['did.read.heave'] = true;
    stepsRound(sim, foes[0], 'heave');
    expect(sim.state.flags['move.saw.heavy']).toBe(2);
  });

  it('is from things foes really do, each of which can be met', () => {
    const theirs = new Map(Object.values(content.fight!.tempers).flatMap((t) => t.moves.map((m) => [m.id, m] as const)));
    for (const m of moves.list) for (const id of m.of) expect(theirs.get(id), `${m.id}: ${id}`).toBeDefined();
    expect(new Set(moves.list.flatMap((m) => m.of)).size).toBe(moves.list.flatMap((m) => m.of).length);
  });
});

describe('using one', () => {
  const lost = (a: ActorState): number => 200 - a.hp;
  const plain = (): number => {
    const { sim, foes } = face(['bandit'], 18);
    sim.step([{ t: 'attack' }]);
    run(sim, 12);
    return lost(foes[0]);
  };

  it('strikes a heavy blow, far harder than a plain one, that staggers', () => {
    const { sim, foes } = face(['bandit'], 22, ['heavy']);
    say(sim, 'heavy blow', 8);
    expect(lost(foes[0])).toBeGreaterThan(plain() * 1.6);
    expect(foes[0].ai.open).toBeGreaterThan(0);
    expect(sim.p.sp).toBeLessThan(85);
    run(sim, 10);
    expect(sim.p.act).not.toBe('swing');
  });

  it('leaps to somebody far off, and nothing hits it in the air', () => {
    const { sim, foes } = face(['bandit'], 90, ['leap']);
    sim.step([{ t: 'say', line: 'leap at them' }]);
    let high = 0;
    for (let i = 0; i < 14; i++) sim.step(), (high = Math.max(high, sim.p.ai?.alt ?? 0));
    expect(high).toBeGreaterThan(20);
    expect(Math.abs(foes[0].x - sim.p.x)).toBeLessThan(34);
    expect(lost(foes[0])).toBeGreaterThan(0);
    run(sim, 10);
    expect(sim.p.ai).toBeUndefined();
    // Somebody right in front is gone over the head of.
    Object.assign(sim.p, { x: 120, y: 150, sp: 90 });
    foes[0].x = 138;
    say(sim, 'leap at them', 14);
    expect(sim.p.x).toBeGreaterThan(foes[0].x);
  });

  it('lands from as far off as it is begun from', () => {
    for (const m of moves.list.filter((q) => q.id !== 'roar' && q.id !== 'kick')) {
      const { sim, foes } = face(['bandit'], m.near + 30, [m.id]);
      foes[0].ai.stun = 200;
      say(sim, m.line, 46);
      expect(lost(foes[0]), m.id).toBeGreaterThan(0);
    }
  });

  it('cuts everybody near with a felling cut, and everybody in line with a thrust', () => {
    for (const id of ['round', 'thrust']) {
      const { sim, foes } = face(['bandit', 'bandit', 'bandit'], 16, [id]);
      // (A felling cut is all the way round: one of them is behind.)
      if (id === 'round') foes[2].x = 98;
      say(sim, moves.list.find((m) => m.id === id)!.line, 12);
      expect(foes.map(lost).every((n) => n > 0), id).toBe(true);
    }
  });

  it('goes through them behind a shield, and leaves them off their feet; and wants a shield', () => {
    const { sim, foes } = face(['bandit', 'archer'], 60, ['run']);
    const from = sim.p.x;
    say(sim, 'shield run', 24);
    expect(sim.p.x).toBeGreaterThan(from + 40);
    expect(foes.map(lost).every((n) => n > 0)).toBe(true);
    delete (sim.p as { shield?: string }).shield;
    expect(say(sim, 'shield run')).toContain(moves.words.shield);
    expect(fightOffers(sim).map((o) => o.line)).not.toContain('shield run');
  });

  it('stops whoever is in front with a faceful of snow, and all of them with a roar, once', () => {
    const { sim, foes } = face(['bandit'], 30, ['kick', 'roar']);
    foes[0].ai.atk = 0;
    expect(say(sim, 'kick snow at them', 8)).toContain('cannot see');
    expect(foes[0].ai.stun).toBeGreaterThan(20);
    run(sim, 10);
    const nerve = foes[0].ai.nv;
    expect(say(sim, 'roar like a bear', 14)).toContain('You roar.');
    expect(foes[0].ai.nv).toBeLessThan(nerve);
    const breath = sim.p.sp;
    expect(say(sim, 'roar like a bear')).toContain(moves.words.roarOld);
    expect(sim.p.sp).toBeGreaterThanOrEqual(breath);
    expect(fightOffers(sim).find((o) => o.line === 'roar like a bear')?.label).toContain(moves.words.stale);
  });

  it('does not put the great ones off their guard, who are to be had only in their own way', () => {
    for (const ref of ['wyrm', 'greatclinker']) {
      const { sim, foes } = face([ref], 40, ['roar', 'kick', 'heavy']);
      Object.assign(foes[0].ai, { open: 0, stun: 0 });
      const said = say(sim, 'roar like a bear', 5);
      expect(foes[0].ai.roared, ref).toBeUndefined();
      expect(said, ref).toContain(moves.words.great);
    }
  });

  it('is refused, for nothing, to somebody out of breath, too far off, or with no blade', () => {
    const { sim, foes } = face(['bandit'], 22, ['heavy']);
    sim.p.sp = 5;
    expect(say(sim, 'heavy blow')).toContain(moves.words.breath);
    Object.assign(sim.p, { sp: 90 });
    // (Too far is further than anybody could run in two seconds. Nearer than that, they are run up to.)
    sim.p.x = 20;
    foes[0].x = 300;
    foes[0].ai.stun = 200;
    expect(say(sim, 'heavy blow', 50)).toContain(moves.words.far);
    expect(sim.p.sp).toBeGreaterThan(85);
    sim.p.x = 20;
    foes[0].x = 170;
    say(sim, 'heavy blow', 40);
    expect(lost(foes[0])).toBeGreaterThan(0);
    sim.p.x = foes[0].x - 22;
    sim.p.weapon = null as never;
    expect(say(sim, 'heavy blow')).toContain(moves.words.blade);
    expect(sim.p.act).not.toBe('swing');
  });

  it('is known by plain ways of saying it, and by no others', () => {
    const is = (line: string): string | undefined => moves.list.find((m) => m.line === line || new RegExp(m.said).test(line))?.id;
    for (const m of moves.list) expect(is(m.line)).toBe(m.id);
    for (const [line, id] of [['hit it as hard as i can', 'heavy'], ['heavy strike', 'heavy'], ['jump at the wolf', 'leap'], ['swing at everybody', 'round'], ['spin round', 'round'], ['strike all of them', 'round'], ['lunge at the bandit', 'thrust'], ['run the bandit through', 'thrust'], ['charge the archer', 'run'], ['throw snow in his eyes', 'kick'], ['roar', 'roar'],
      ['run to the hut', undefined], ['strike the bandit', undefined], ['throw the meat', undefined], ['shout', undefined], ['look at the snow', undefined], ['run', undefined], ['kick the bandit', undefined], ['take the snow', undefined]] as const) expect(is(line), line).toBe(id);
  });

  it('is somewhere to be found, for whoever knows them all: three at once, and the rest a step further', () => {
    const { sim } = face(['bandit'], 22, all);
    const lines = (): string[] => fightOffers(sim).map((o) => o.line);
    const mine = (): string[] => lines().filter((l) => moves.list.some((m) => m.line === l));
    expect(mine()).toEqual(moves.list.slice(0, 3).map((m) => m.line));
    expect(lines()).toContain('another move');
    sim.step([{ t: 'say', line: 'another move' }]);
    const menu = sim.drain().find((e) => e.t === 'choose') as { rows: { label: string; line?: string }[] };
    expect(menu.rows.map((r) => r.line)).toEqual([...moves.list.slice(3).map((m) => m.line), undefined]);
    // One used has a button again, once nobody is in the middle of reaching for another.
    say(sim, 'roar like a bear', 16);
    expect(mine()).not.toContain('roar like a bear');
    const [foe] = sim.rs.actors.splice(0);
    run(sim, 12);
    sim.rs.actors.push(foe);
    expect(mine()).toContain('roar like a bear');
    expect(mine().length).toBe(3);
  });

  it('leaves the same words alone where there is no fight', () => {
    const sim = game('wild_3_0', 120, 150);
    knows(sim, all);
    sim.rs.actors = [];
    sim.drain();
    for (const line of ['jump', 'roar', 'charge the hut']) expect(greatHands.move!(sim, line), line).toBe(false);
    expect(say(sim, 'heavy blow')).toContain(moves.words.nobody);
  });

  it('comes back from a save with both feet on the ground', () => {
    const { sim } = face(['bandit'], 90, ['leap']);
    sim.p.ai = { alt: 20 };
    run(sim, 2);
    expect(sim.p.ai).toBeUndefined();
  });

  it('finishes somebody with their own trick, and says so', () => {
    const { sim, foes } = face(['bandit'], 22, ['heavy']);
    foes[0].hp = 3;
    say(sim, 'heavy blow', 14);
    expect(foes[0].act).toBe('dead');
    expect(sim.state.flags['move.back']).toBe(true);
  });

  it('is drawn, all of it, for as long as it lasts', () => {
    for (const body of ['fxarc', 'fxring', 'fxline', 'fxspray', 'fxroar', 'fxshield', 'fxghost'] as const) {
      expect(bodies[body], body).toBeDefined();
      const n = charSprite({ ...content.hero, body }, 'side', 'swing', body === 'fxghost' ? 6 : 1).cells.filter(Boolean).length;
      expect(n, body).toBeGreaterThan(body === 'fxghost' ? 80 : 20);
    }
  });
});
