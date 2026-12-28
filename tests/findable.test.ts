// The first half hour, and whether everything somebody is sent to can be found, reached, handed over and walked round.

import { describe, expect, it } from 'vitest';
import { hurtPlayer, keepsUp } from '../src/engine/combat';
import { command } from '../src/engine/commands';
import { comesAgain, known, temperOf } from '../src/engine/foes';
import { roomOf, wildId } from '../src/engine/frontier';
import { tasks } from '../src/engine/goals';
import { tamed } from '../src/engine/settle';
import { Shell } from '../src/engine/shell';
import type { Sim } from '../src/engine/sim';
import { talkRows } from '../src/engine/talkrows';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { openingOf } from '../tools/opening';
import { unlisted } from '../tools/listed';
import { walksCheck } from '../tools/walks';
import { game } from './helpers';

const said = (sim: Sim): string => sim.drain().map((e) => ('text' in e ? String(e.text) : '')).join(' ').replace(/\s+/g, ' ');

describe('the first half hour', () => {
  it('has somebody curious out of the inn, with what they need, inside a quarter of an hour', () => {
    const { at, talk } = openingOf('curious');
    expect(at.kit!.minutes).toBeLessThan(9);
    expect(at.inn!.minutes).toBeLessThan(15);
    expect(at.danger!.minutes).toBeLessThan(17);
    expect(at.skill!.minutes).toBeLessThan(6);
    for (const [who, t] of Object.entries(talk)) expect(t.words, who).toBeLessThan(480);
  });

  it('shows a few rows at a time, and leaves out none of them', () => {
    const sim = game('inn', 160, 150);
    Object.assign(sim.state.flags, { 'halla.met': true, 'marta.met': true });
    const rows = talkRows(sim, 'halla');
    expect(rows.length).toBeLessThanOrEqual(8);
    const shown = rows.flatMap((r) => ('rows' in r ? r.rows : [r])).map((r) => r.say);
    expect(new Set(shown).size).toBe(shown.length);
    expect(rows.some((r) => 'rows' in r)).toBe(true);
  });
});

describe('what somebody is sent to', () => {
  it('is there still, whatever has been trodden through it: a road does not send the Greyback off while he is wanted', () => {
    const sim = game('village', 160, 150);
    behaviours.haunt(sim, 'greyback');
    const at = String(sim.state.flags['goal.greyback'] ?? sim.state.flags['haunt.greyback'] ?? '');
    expect(at).toMatch(/^wild_/);
    sim.state.flags[`road.${at}`] = 'nsew';
    sim.setQuest('greyback', 1);
    expect(tamed(sim, at)).toBe(false);
    sim.enterRoom(at, 160, 150);
    expect(sim.rs.actors.some((a) => a.ref === 'greyback')).toBe(true);
  });

  it('is on the list, a word to be carried as much as a story', () => {
    const sim = game('village', 160, 150);
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'word.m.gorm|toke': 1, 'quest:stores': 1 });
    expect(unlisted(sim)).toEqual([]);
    expect(tasks(sim).open.map((t) => t.id)).toEqual(expect.arrayContaining(['stores', 'word.m.gorm|toke']));
  });
});

describe('walking', () => {
  it('catches on nothing that can be seen past, and comes in where it can be seen', () => {
    expect(walksCheck(content, behaviours)).toBe(0);
  });
});

describe('a fight that is not set to gentle', () => {
  const wild = Array.from({ length: 9 }, (_, i) => wildId(3, i - 4)).find((id) => roomOf(content, id) && !content.rooms[id])!;
  const { bandit, wolf, hare, greyback } = content.enemies;

  it('has foes out in the open that keep up with a hero who has grown, and says so of them', () => {
    const sim = game(wild, 160, 150);
    expect(keepsUp(sim, bandit, 0)).toBe(0);
    Object.assign(sim.p, { maxHp: 95, armor: 'mail' });
    sim.give('longsword');
    // Near home only so far, so that having grown strong is felt there; past the walls, as far as it goes.
    expect(keepsUp(sim, bandit, 0)).toBe(2);
    expect(keepsUp(sim, greyback, 0)).toBe(2);
    expect(keepsUp(sim, bandit, 9)).toBe(9);
    const near = sim.state.room;
    sim.state.room = 'wild_12_3';
    expect(keepsUp(sim, bandit, 0)).toBeGreaterThan(2);
    sim.state.room = near;
    expect(keepsUp(sim, hare, 0)).toBe(0);
    sim.state.flags.gentle = true;
    expect(keepsUp(sim, bandit, 0)).toBe(0);
    delete sim.state.flags.gentle;
    sim.enterRoom('pinewood', 280, 140);
    expect(keepsUp(sim, wolf, 0)).toBe(0);
  });

  it('has some of them follow one blow with another, never a third; and none when it is gentle', () => {
    const often = (gentle: boolean): number => {
      const sim = game(wild, 120, 150);
      if (gentle) sim.state.flags.gentle = true;
      sim.spawn('bandit', 150, 150, 2);
      const foe = sim.rs.actors.find((a) => a.ref === 'bandit')!;
      const cut = temperOf(sim, bandit)!.moves.find((m) => m.id === 'cut')!;
      let n = 0;
      for (let i = 0; i < 200; i++) foe.ai.second = 0, (n += Number(comesAgain(sim, foe, cut)));
      foe.ai.second = 1;
      expect(comesAgain(sim, foe, cut)).toBe(false);
      return n;
    };
    expect(often(true)).toBe(0);
    expect(often(false)).toBeGreaterThan(80);
    expect(often(false)).toBeLessThan(170);
  });

  it('points out the answer to a blow that was met wrongly, until it has been met rightly', () => {
    const sim = game('pinewood', 200, 132);
    const heave = temperOf(sim, bandit)!.moves.find((m) => m.id === 'heave')!;
    expect(known(sim, bandit, heave)).toBe(false);
    sim.state.flags['taught.heave'] = true;
    expect(known(sim, bandit, heave)).toBe(true);
    sim.state.flags['did.read.heave'] = true;
    expect(known(sim, bandit, heave)).toBe(false);
    sim.state.flags.gentle = true;
    expect(known(sim, bandit, heave)).toBe(true);
  });

  it('hurts by less than a third of it when it is', () => {
    const lost = (gentle: boolean): number => {
      const sim = game('pinewood', 200, 132);
      if (gentle) sim.state.flags.gentle = true;
      hurtPlayer(sim, 10, 210, 132, 'x');
      return sim.p.maxHp - sim.p.hp;
    };
    expect(lost(true)).toBeCloseTo(3.5, 5);
    expect(lost(false)).toBeCloseTo(13, 5);
  });
});

describe('whoever has given up', () => {
  it('has given up: no threat, no bow drawn, and an answer to whatever is said', () => {
    const sim = game('wild_3_0', 120, 150);
    sim.rs.actors = [];
    sim.spawn('archer', 170, 150);
    const foe = sim.rs.actors.find((a) => a.ref === 'archer')!;
    foe.ai.seen = foe.ai.yield = 1;
    foe.ai.calm = 0;
    const hp = sim.p.hp;
    for (const line of ['put down the bow', 'tell the archer about gorm', 'talk to archer', 'go home', 'talk to archer', 'tell him to go']) {
      command(sim, line);
      for (let i = 0; i < 30; i++) sim.step();
      expect(said(sim)).not.toMatch(/nocks another|draws, and holds/);
    }
    expect(sim.p.hp).toBeGreaterThanOrEqual(hp);
    expect(sim.rs.shots.length).toBe(0);
  });
});

describe('a step aside, in a fight that pauses', () => {
  it('is given until the blow has gone by, and has not to be taken twice', () => {
    const shell = new Shell(content, { get: () => null, set: () => undefined }, false, behaviours);
    shell.modals = [];
    shell.tick();
    const { sim } = shell;
    shell.settings.pause = true;
    sim.state.flags['hint.fight'] = true;
    sim.enterRoom('wild_3_0', 120, 150);
    sim.rs.actors = [];
    sim.spawn('bandit', 140, 150);
    const foe = sim.rs.actors.find((a) => a.ref === 'bandit')!;
    Object.assign(foe.ai, { seen: 1, spoke: 1, calm: 0, plan: temperOf(sim, content.enemies.bandit)!.moves.findIndex((m) => m.id === 'heave') });
    for (let i = 0; i < 400 && !(foe.ai.atk > 0 && shell.yourMove); i++) shell.tick(), shell.yourMove && !(foe.ai.atk > 0) && shell.submit('stand your ground', 'offered');
    expect(foe.ai.atk).toBeGreaterThan(0);
    const hp = sim.p.hp;
    shell.submit('step aside', 'offered');
    for (let i = 0; i < 60; i++) if ((shell.tick(), shell.yourMove)) break;
    expect(foe.ai.atk).toBe(0);
    expect(foe.ai.open).toBeGreaterThan(0);
    expect(sim.p.hp).toBeGreaterThanOrEqual(hp);
  });
});
