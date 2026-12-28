// How foes carry themselves in a fight, and all the ways there are for one to end (engine/foes.ts).

import { describe, expect, it } from 'vitest';
import { hitEnemy, hostile } from '../src/engine/combat';
import { LIVE, asideCost, beaten, fightOffers, fightOn, shake, temperOf } from '../src/engine/foes';
import { Shell } from '../src/engine/shell';
import type { Sim } from '../src/engine/sim';
import type { ActorState, SimEvent } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game } from './helpers';

/** One foe (or more), awake and in the open, a little to the right of the player. */
function face(kinds: string | string[], gap = 18): { sim: Sim; foe: ActorState; foes: ActorState[] } {
  const sim = game('wild_3_0', 120, 150);
  const foes = [kinds].flat().map((k, i) => {
    const a = (sim as unknown as { makeActor(...x: unknown[]): ActorState }).makeActor(`dyn:t${i}`, 'enemy', k, 120 + gap + i * 12, 150, 'left', content.enemies[k].hp);
    a.ai.seen = a.ai.spoke = 1;
    a.ai.calm = 0;
    return a;
  });
  sim.rs.actors = foes;
  sim.p.dir = 'right';
  sim.drain();
  return { sim, foe: foes[0], foes };
}
const say = (sim: Sim, line: string): string => {
  sim.step([{ t: 'say', line }]);
  return heard(sim.drain());
};
const heard = (events: SimEvent[]): string => events.map((e) => ('text' in e ? String(e.text) : '')).filter(Boolean).join(' ');
/** Have it begin one of the things it does, by name. */
function begin(sim: Sim, foe: ActorState, id: string): string {
  foe.ai.plan = temperOf(sim, content.enemies[foe.ref])!.moves.findIndex((m) => m.id === id);
  let said = '';
  for (let i = 0; i < 80 && !(foe.ai.atk > 0); i++) sim.step(), (said += heard(sim.drain()));
  expect(foe.ai.atk, `${foe.ref} never began to ${id}`).toBeGreaterThan(0);
  return said;
}
const run = (sim: Sim, n: number): string => {
  let said = '';
  for (let i = 0; i < n; i++) sim.step(), (said += heard(sim.drain()) + ' ');
  return said;
};

describe('what a foe does shows first, and each thing has its answer', () => {
  it('says every sign in words short enough to be seen whole', () => {
    const names = Object.values(content.enemies).filter((e) => e.ai !== 'boss' && e.ai !== 'prey');
    const { sim } = face('wolf');
    for (const def of names) for (const m of temperOf(sim, def)!.moves) for (const s of m.sign) expect(s.replace('%a', def.name).length, `${def.id}: ${s}`).toBeLessThanOrEqual(74);
  });

  it('turns a quick blow with a guard, and leaves whoever struck it open', () => {
    const { sim, foe } = face('bandit');
    begin(sim, foe, 'cut');
    sim.step([{ t: 'block', on: true }]);
    run(sim, 14);
    expect(sim.p.hp).toBe(sim.p.maxHp);
    expect(foe.ai.open).toBeGreaterThan(0);
  });

  for (const [kind, id, gap] of [['wolf', 'leap', 55], ['bandit', 'heave', 18], ['bear', 'charge', 70], ['wight', 'grasp', 18]] as const) {
    it(`${kind}: ${id} goes through a guard, and past somebody who steps aside`, () => {
      const guarded = face(kind, gap);
      begin(guarded.sim, guarded.foe, id);
      guarded.sim.step([{ t: 'block', on: true }]);
      run(guarded.sim, 60);
      expect(guarded.sim.p.hp).toBeLessThan(guarded.sim.p.maxHp);

      const { sim, foe } = face(kind, gap);
      begin(sim, foe, id);
      say(sim, 'step aside');
      expect(sim.p.sp).toBeLessThan(sim.p.maxSp);
      let open = 0;
      for (let i = 0; i < 60 && !open; i++) sim.step(), (open = foe.ai.open ?? 0);
      expect(sim.p.hp).toBe(sim.p.maxHp);
      expect(open).toBeGreaterThan(0);
    });
  }

  it('makes a blow count for more on what is left open', () => {
    const hurt = (open: number): number => {
      const { sim, foe } = face('bear', 16);
      foe.ai.open = foe.ai.stun = open;
      sim.step([{ t: 'attack' }]);
      run(sim, 6);
      return content.enemies.bear.hp - foe.hp;
    };
    expect(hurt(30)).toBeGreaterThan(hurt(0) * 1.2);
  });

  it('lets a bear make a show, and think better of whoever stands there', () => {
    const { sim, foe } = face('bear', 60);
    begin(sim, foe, 'rear');
    const said = run(sim, 20);
    expect(said).toContain('looks elsewhere');
    expect(sim.p.hp).toBe(sim.p.maxHp);
  });

  it('runs down whoever runs from the show', () => {
    const { sim, foe } = face('bear', -60);
    begin(sim, foe, 'rear');
    for (let i = 0; i < 400 && sim.p.hp === sim.p.maxHp; i++) sim.step([{ t: 'move', dx: 1, dy: 0 }]);
    expect(sim.p.hp).toBeLessThan(sim.p.maxHp);
  });
});

describe('the ground is in the fight', () => {
  it('takes the feet from under a leap on frozen ground', () => {
    const { sim, foe } = face('wolf', 55);
    sim.state.flags.slick = `${sim.state.room}|${sim.state.tick + 900}`;
    [sim.state.flags['slick.x'], sim.state.flags['slick.y']] = [130, 150];
    begin(sim, foe, 'leap');
    say(sim, 'step aside');
    expect(run(sim, 40)).toContain('go out from under it');
  });

  it('makes a heavy pack dear to step aside with, until it is dropped', () => {
    const { sim } = face('wolf');
    const light = asideCost(sim);
    while (sim.load() + content.items.pelt.weight! <= sim.limit()) sim.give('pelt');
    expect(asideCost(sim)).toBeGreaterThan(light);
    expect(fightOffers(sim).map((o) => o.line)).toContain('drop my pack');
    say(sim, 'drop my pack');
    expect(asideCost(sim)).toBe(light);
    expect(sim.rs.ground?.some((g) => g.item === 'pelt')).toBe(true);
  });
});

describe('a fight can end without anybody dead', () => {
  it('has a beast run when its nerve goes, and counts the place as clear of it', () => {
    const { sim, foe } = face('wolf', 40);
    const kills = Number(sim.state.flags.kills ?? 0);
    say(sim, 'shout at it');
    shake(sim, foe, 9);
    expect(beaten(foe)).toBe(true);
    run(sim, 130);
    expect(sim.rs.actors).not.toContain(foe);
    expect(Number(sim.state.flags.kills ?? 0)).toBe(kills);
    expect(sim.p.inv.pelt).toBeUndefined();
  });

  it('has a wolf take meat and go', () => {
    const { sim, foe } = face('wolf', 40);
    sim.give('venison');
    expect(fightOffers(sim).map((o) => o.line)).toContain('throw them some meat');
    say(sim, 'throw them some meat');
    expect(sim.p.inv.venison).toBeUndefined();
    expect(foe.ai.bolt).toBeGreaterThan(0);
  });

  it('lets a person go who backs away from a beast that is not hurt', () => {
    const { sim, foe } = face('wolf', 60);
    foe.ai.cool = 200;
    say(sim, 'back away');
    run(sim, 60);
    expect(foe.ai.averted).toBeGreaterThan(0);
    expect(fightOn(sim)).toHaveLength(0);
  });

  it('has robbers stop for half of what is in the purse', () => {
    const { sim, foe } = face('bandit', 40);
    sim.p.gold = 31;
    expect(fightOffers(sim).find((o) => o.line === 'yield')?.label).toContain('16 silver');
    say(sim, 'yield');
    expect(sim.p.gold).toBe(15);
    run(sim, 100);
    expect(sim.p.hp).toBe(sim.p.maxHp);
    expect(fightOn(sim)).not.toContain(foe);
  });

  it('has people yield, and be let go, robbed or struck down; and it gets about', () => {
    const broken = (): { sim: Sim; foe: ActorState } => {
      const it = face('bandit', 30);
      shake(it.sim, it.foe, 20);
      expect(it.foe.ai.yield).toBe(1);
      expect(hostile(it.sim, it.foe)).toBe(false);
      return it;
    };
    const spared = broken();
    expect(fightOffers(spared.sim).map((o) => o.label)).toEqual(['Let the bandit go', "Take the bandit's purse", 'Strike the bandit down']);
    say(spared.sim, 'let him go');
    expect(spared.sim.state.flags['hands.spared']).toBe(1);

    const robbed = broken();
    say(robbed.sim, 'take their purse');
    expect(robbed.sim.p.gold).toBeGreaterThan(0);
    expect(robbed.sim.state.flags['hands.spared']).toBeUndefined();

    const struck = broken();
    say(struck.sim, 'strike them down');
    expect(struck.foe.act).toBe('dead');
    expect(struck.sim.state.flags['hands.struck']).toBe(1);
    // Nobody who has heard of that puts up their hands again.
    const next = face('bandit', 30);
    next.sim.state.flags['hands.struck'] = 1;
    shake(next.sim, next.foe, 20);
    expect(beaten(next.foe)).toBe(false);
    expect(heard(next.sim.drain())).toContain('does not kneel');
  });

  it('does not strike somebody on their knees by accident', () => {
    const { sim, foe } = face('bandit', 16);
    shake(sim, foe, 20);
    const hp = foe.hp;
    for (let i = 0; i < 30; i++) sim.step([{ t: 'attack' }]);
    for (const line of ['strike', 'hit bandit', 'attack', 'kill']) say(sim, line);
    expect(foe.hp).toBe(hp);
  });

  it('never breaks the nerve of the dead, or of whoever has reasons of their own', () => {
    for (const kind of ['wight', 'greyback', 'eyvind', 'gateguard']) {
      const { sim, foe } = face(kind, 30);
      shake(sim, foe, 99);
      expect(beaten(foe), kind).toBe(false);
    }
  });

  it("does not kill Toke's dog for being left alone: she stands off, and can still be called", () => {
    const { sim, foes } = face(['ash', 'wolf'], 30);
    hitEnemy(sim, foes[1], 999, 'blade');
    run(sim, 5);
    expect(foes[0].ai.cow).toBe(1);
    expect(foes[0].act).not.toBe('dead');
  });
});

describe('what is offered in a fight', () => {
  it('offers only what can be done, in words that do it', () => {
    for (const kinds of [['wolf', 'wolf'], ['bear'], ['bandit', 'archer'], ['wight']]) {
      const lines = (() => fightOffers(face(kinds, 40).sim))();
      expect(lines.length).toBeGreaterThan(2);
      for (const o of lines) {
        expect(o.label.length, o.label).toBeLessThanOrEqual(37);
        const { sim } = face(kinds, 40);
        expect(say(sim, o.line), o.line).not.toMatch(/does not know|You try|Nothing happens/);
      }
    }
  });

  it('puts first what the place has to offer about whoever is there, and leaves out the rest', () => {
    const kept = new Map<string, string>();
    const shell = new Shell(content, { get: (k) => kept.get(k) ?? null, set: (k, v) => void kept.set(k, v) }, false, behaviours);
    shell.modals = [];
    const sim = shell.sim;
    sim.state.flags['ash.named'] = sim.state.flags['ash.tried'] = true;
    sim.enterRoom('pinewood', 130, 128);
    shell.modals = [];
    for (const a of sim.rs.actors) if (a.kind === 'enemy') [a.ai.seen, a.ai.calm] = [1, 0];
    const labels = shell.suggest().map((o) => o.label);
    expect(labels[0]).toBe('Call Ash');
    expect(labels).not.toContain('Map');
  });

  it('understands other ways of saying it', () => {
    for (const line of ['dodge', 'jump aside', 'get out of the way', 'I step aside']) {
      const { sim } = face('wolf');
      say(sim, line);
      expect(sim.p.sp, line).toBeLessThan(sim.p.maxSp);
    }
  });
});

describe('a fight', () => {
  const playing = (pause = false, kept = new Map<string, string>()): Shell => {
    const shell = new Shell(content, { get: (k) => kept.get(k) ?? null, set: (k, v) => void kept.set(k, v) }, false, behaviours);
    shell.modals = [];
    shell.sim.state = face('wolf', 40).sim.state;
    shell.sim.state.flags['hint.fight'] = true;
    if (pause) shell.settings.pause = true;
    return shell;
  };

  it('that pauses holds the world still until the player does something, and again when a foe begins something', () => {
    const shell = playing(true);
    shell.tick();
    const at = shell.sim.state.tick;
    for (let i = 0; i < 100; i++) shell.tick();
    expect(shell.sim.state.tick).toBe(at);
    expect(shell.yourMove).toBe(true);
    shell.submit('stand your ground', 'offered');
    for (let i = 0; i < 100 && !shell.sim.rs.actors[0].ai.wind; i++) shell.tick(), shell.yourMove && shell.submit('stand your ground', 'offered');
    for (let i = 0; i < 3; i++) shell.tick();
    expect(shell.sim.rs.actors[0].ai.atk).toBeGreaterThan(0);
  });

  it.each([true, false])('meets a quick blow with one press of Guard, held or not (pausing: %s)', (pause) => {
    const shell = playing(pause);
    const wolf = (): ActorState => shell.sim.rs.actors[0];
    wolf().ai.plan = 0;
    for (let i = 0; i < 300 && !(wolf().ai.atk > 0); i++) shell.yourMove && shell.submit('stand your ground', 'offered'), shell.tick();
    const hp = shell.sim.p.hp;
    shell.keyDown('Shift');
    shell.keyUp('Shift');
    for (let i = 0; i < 40; i++) shell.tick();
    expect(shell.sim.p.hp).toBe(hp);
    expect(shell.sim.p.blocking).toBe(false);
  });

  it.each([true, false])('goes at a foe out of reach with one press of Hit, and strikes it (pausing: %s)', (pause) => {
    const shell = playing(pause);
    const wolf = shell.sim.rs.actors[0];
    wolf.ai.open = wolf.ai.stun = 60;
    shell.keyDown('Control');
    for (let i = 0; i < 30; i++) shell.tick();
    expect(shell.sim.rs.actors[0].hp).toBeLessThan(content.enemies.wolf.hp);
  });

  it('runs on by itself, unless it has been set to pause, whatever a game kept from before says', () => {
    const shell = playing(false, new Map([['thanes-quest:settings', JSON.stringify({ music: false, waits: true })]]));
    expect(shell.settings.music).toBe(false);
    shell.tick();
    const at = shell.sim.state.tick;
    for (let i = 0; i < 50; i++) shell.tick();
    expect(shell.sim.state.tick).toBe(at + 50);
    expect(shell.yourMove).toBe(false);
  });

  it('is set to pause, and not to, by a plain switch in Settings', () => {
    const shell = playing();
    const row = (): string => {
      const m = shell.modal!;
      if (m.k !== 'list') throw new Error('no settings');
      m.sel = m.items.findIndex((i) => i.startsWith('Pause fights'));
      return m.items[m.sel];
    };
    (shell as unknown as { settingsMenu(): void }).settingsMenu();
    expect(row()).toBe('Pause fights until I act: off');
    shell.press();
    expect(row()).toBe('Pause fights until I act: on');
    expect(shell.settings.pause).toBe(true);
    shell.press();
    expect(shell.settings.pause).toBe(false);
  });

  it('is not stopped by a draught drunk in the middle of it, which is still told', () => {
    const shell = playing();
    shell.tick();
    shell.sim.give('potion', 1);
    shell.sim.drain();
    shell.sim.p.hp = 10;
    shell.submit('drink potion', 'offered');
    const at = shell.sim.state.tick;
    const seen: string[] = [];
    for (let i = 0; i < 200; i++) shell.sim.p.hp = Math.max(shell.sim.p.hp, 11), shell.tick(), seen.push(shell.noteText);
    expect(shell.modals).toEqual([]);
    expect(shell.sim.state.tick).toBe(at + 200);
    expect(shell.sim.p.inv.potion ?? 0).toBe(0);
    expect(seen.join(' ')).toMatch(/wounds ease/);
  });

  it('is begun, the first time, with a word on how to fight', () => {
    const shell = playing();
    delete shell.sim.state.flags['hint.fight'];
    shell.tick();
    const m = shell.modal;
    expect(m?.k === 'msg' && m.text).toMatch(/before they strike/);
    for (let i = 0; i < 20 && shell.modal; i++) shell.press();
    for (let i = 0; i < 20; i++) shell.tick();
    expect(shell.modal).toBeUndefined();
  });

  it('shows each blow for longer when it does not pause', () => {
    const wind = (live: boolean): number => {
      const { sim, foe } = face('wolf', 40);
      sim.live = live;
      foe.ai.plan = 0;
      let n = 0;
      for (let i = 0; i < 300 && !(n && !(foe.ai.wind > 0)); i++) sim.step([]), foe.ai.wind > 0 && n++;
      return n;
    };
    expect(wind(true)).toBeGreaterThanOrEqual(LIVE.least - 1);
    expect(wind(true)).toBeGreaterThan(wind(false));
  });
});

describe('others in it', () => {
  /** Three keeping a place together, and the player well off from them. */
  const camp = (kinds: string[]): { sim: Sim; foes: ActorState[] } => {
    const { sim, foes } = face(kinds, 130);
    for (const a of foes) [a.ai.post, a.ai.seen, a.ai.px, a.ai.py] = [40, 0, a.x, a.y];
    return { sim, foes };
  };
  it('come at whoever shoots one of them, and do not stand and watch', () => {
    const { sim, foes } = camp(['bandit', 'bandit', 'archer']);
    hitEnemy(sim, foes[0], 3, 'archery');
    expect(foes.map((a) => a.ai.post)).toEqual([0, 0, 0]);
    expect(heard(sim.drain())).toMatch(/shout/);
    run(sim, 60);
    expect(sim.p.hp < sim.p.maxHp || Math.min(...foes.map((a) => Math.abs(a.x - sim.p.x))) < 90).toBe(true);
  });
  it('are left where they are by somebody else’s quarrel', () => {
    const { sim, foes } = camp(['bandit', 'wolf']);
    hitEnemy(sim, foes[0], 3, 'archery');
    expect(foes[1].ai.post).toBe(40);
  });
});

describe('an order given in the middle of the last', () => {
  it('is carried out after it: a second blow, or a step aside at once', () => {
    const { sim, foe } = face('bear', 12);
    foe.ai.stun = 40;
    sim.step([{ t: 'attack' }]);
    sim.step([{ t: 'attack' }]);
    const after = (n: number): number => (run(sim, n), foe.hp);
    const once = after(6);
    expect(once).toBeLessThan(content.enemies.bear.hp);
    expect(after(10)).toBeLessThan(once);
    sim.step([{ t: 'attack' }]);
    const y = sim.p.y;
    say(sim, 'step aside');
    run(sim, 6);
    expect(Math.abs(sim.p.y - y)).toBeGreaterThan(9);
  });
  it('is never refused for room at the side of the picture', () => {
    const { sim, foe } = face('bear', 60);
    [sim.p.x, foe.x] = [7, 60];
    const [x, y] = [sim.p.x, sim.p.y];
    expect(say(sim, 'step aside')).not.toMatch(/no room/);
    run(sim, 8);
    expect(Math.hypot(sim.p.x - x, (sim.p.y - y) * 2)).toBeGreaterThan(9);
  });
});
