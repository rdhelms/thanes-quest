import { describe, expect, it } from 'vitest';
import { hasPerk, gainSkill, toughen } from '../src/engine/growth';
import { homes, wildId } from '../src/engine/frontier';
import { howMany, priceOf } from '../src/engine/price';
import { DAY_LENGTH, type Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { finished } from '../tools/finished';
import { game, offered, played, thought, type } from './helpers';

// How the hero grows by what is done, what silver is for, and getting by without a fight.

const CAMP = wildId(2, -3); // Ash Rest: a reaver and a bowman, sitting on a camp.
const CROFT = wildId(1, 3); // The Lee Croft: a wolf at a kill.

/** Standing by one of the people met in the game. */
function by(who: string, room: string): Sim {
  const sim = game('village');
  sim.state.flags['hearth.lit'] = true;
  sim.enterRoom(room, 160, 150);
  sim.drain();
  const a = sim.rs.actors.find((x) => x.ref === who)!;
  [sim.p.x, sim.p.y] = [a.x + 16, a.y];
  sim.state.flags[`${who}.met`] = true;
  return sim;
}
/** Tap one of the offers, and let a moment go by. */
const tap = (sim: Sim, line: string): string => {
  let ticks = 0;
  return played(sim, line, () => ticks++ > 10);
};
const atRuna = (): Sim => by('runa', wildId(...homes(content).runa));

describe('growing by what is done', () => {
  it('makes somebody stronger who has never struck a blow', () => {
    const sim = game('village');
    const before = { hp: sim.p.maxHp, mp: sim.p.maxMp };
    for (let n = 0; n < 30; n++) gainSkill(sim, 'brewing', 12);
    expect(sim.p.skills.brewing.lv).toBeGreaterThan(10);
    expect(sim.p.skills.blade.lv).toBe(5);
    expect(sim.p.level).toBeGreaterThan(1);
    expect(sim.p.maxMp).toBeGreaterThan(before.mp);
    expect(sim.p.maxHp).toBeGreaterThan(before.hp);
  });

  it('says which level has been reached, and shows it over the picture once nothing else has the screen', () => {
    const shell = finished(1);
    const { sim } = shell;
    const was = sim.p.level;
    expect(shell.levelShown).toBe(was);
    while (sim.p.level === was) gainSkill(sim, 'craft', 12);
    expect(sim.drain().some((e) => e.t === 'note' && e.text.startsWith(`You are now level ${was + 1}. `))).toBe(true);
    shell.modals = [{ k: 'page', title: '', lines: [] }];
    shell.tick();
    expect(shell.levelShown).toBe(was);
    shell.modals = [];
    for (let n = 0; n < 400 && shell.levelShown === was; n++) shell.tick();
    expect(shell.levelShown).toBe(was + 1);
  });

  it('tells it in a line in passing, and never in a box or a choice', () => {
    const sim = game('village');
    for (let n = 0; n < 30; n++) gainSkill(sim, 'craft', 12);
    const said = sim.drain();
    expect(said.some((e) => e.t === 'note' && e.text === content.text['grown.craft'])).toBe(true);
    expect(said.every((e) => e.t === 'note' || e.t === 'sound')).toBe(true);
  });

  it('comes of being out in the weather, and not of standing indoors', () => {
    const inside = game('inn');
    const out = game(wildId(-2, 3));
    for (const sim of [inside, out]) for (let t = 0; t < 1200; t++) sim.step();
    expect(inside.p.skills.hardiness.xp).toBe(0);
    expect(out.p.skills.hardiness.xp + out.p.skills.hardiness.lv).toBeGreaterThan(5);
  });

  it('puts a step up into what has been practised, and into the pool that is named', () => {
    const sim = game('village');
    const sp = sim.p.maxSp;
    sim.p.bent = { hp: 0, mp: 1, sp: 4 };
    toughen(sim);
    expect(sim.p.maxSp).toBe(sp + 10);
    const hp = sim.p.maxHp;
    toughen(sim, 'hp');
    expect(sim.p.maxHp).toBe(hp + 10);
  });

  it('earns each perk at the level it says', () => {
    const sim = game('village');
    for (const k of content.perks) {
      sim.p.skills[k.skill].lv = k.lv - 1;
      expect(hasPerk(sim, k.id), k.id).toBe(false);
      sim.p.skills[k.skill].lv = k.lv;
      expect(hasPerk(sim, k.id), k.id).toBe(true);
    }
  });

  it('gives an old save the skills it did not have, and any level it was owed', () => {
    const sim = game('village');
    const saved = structuredClone(sim.state) as typeof sim.state & { player: { pendingLevels?: number } };
    const p = (saved as unknown as Record<string, { skills: Record<string, unknown>; pendingLevels?: number }>)[Object.keys(saved).find((k) => (saved as unknown as Record<string, { skills?: unknown }>)[k]?.skills)!];
    for (const s of ['tracking', 'hardiness', 'brewing', 'craft', 'speech']) delete p.skills[s];
    p.pendingLevels = 2;
    const later = new (sim.constructor as typeof Sim)(content, { saved, behaviours });
    expect(later.p.skills.craft.lv).toBe(5);
    expect(later.p.maxHp).toBe(sim.p.maxHp + 20);
  });
});

describe('buying and selling', () => {
  it('buys as many as are asked for, however it is said', () => {
    for (const [line, n] of [['buy two draughts', 2], ['buy 3 red draughts', 3], ['buy a couple of draughts', 2], ['buy a draught', 1]] as const) {
      const sim = by('halla', 'inn');
      sim.p.gold = 60;
      const had = sim.p.inv.potion ?? 0;
      const said = type(sim, line).join(' ');
      expect((sim.p.inv.potion ?? 0) - had, line).toBe(n);
      expect(sim.p.gold, line).toBe(60 - 6 * n);
      if (n > 1) expect(said, line).toMatch(new RegExp(`${n === 2 ? 'twelve' : 'eighteen'} silver`));
    }
  });

  it('stops at what can be paid for, and says so', () => {
    const sim = by('halla', 'inn');
    sim.p.gold = 13;
    const said = type(sim, 'buy five draughts').join(' ');
    expect(sim.p.gold).toBe(1);
    expect(said).toMatch(/2 red draughts, for twelve silver/i);
  });

  it('sells all of a thing, for less as the buyer fills up, and for the full price again in a while', () => {
    const sim = by('halla', 'inn');
    sim.p.inv.venison = 5;
    sim.p.gold = 0;
    const full = priceOf(sim, 'halla.venison');
    type(sim, 'sell all the venison');
    expect(sim.p.inv.venison ?? 0).toBe(0);
    expect(sim.p.gold).toBe(3 * full + 2 * (full - 1));
    sim.state.tick += DAY_LENGTH * 2;
    expect(priceOf(sim, 'halla.venison')).toBe(full);
  });

  it('gives less for a skin once the winter is over', () => {
    const sim = game('village');
    const winter = priceOf(sim, 'odd.pelt');
    sim.state.flags['winter.broken'] = true;
    expect(priceOf(sim, 'odd.pelt')).toBe(winter - 1);
  });

  it('asks a tapper how many, with what each comes to, and takes what is said', () => {
    const sim = by('halla', 'inn');
    sim.p.gold = 20;
    sim.talking = 'halla';
    const rows = howMany(sim, 'buy a draught')!;
    expect(rows.map((r) => r.label)).toEqual(['One (6 silver)', 'Two (12 silver)', 'Three (18 silver)']);
    // Finding that out has cost nothing.
    expect(sim.p.gold).toBe(20);
    type(sim, rows[1].line!);
    expect(sim.p.gold).toBe(8);
    expect(howMany(sim, 'buy a draught')).toBeNull();
  });
});

describe('those who can be got to leave without a fight', () => {
  it('has reavers name a price, take it, and stay gone', () => {
    const sim = game(CAMP, 40, 160);
    sim.p.gold = 30;
    const foes = (): number => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead').length;
    expect(foes()).toBe(2);
    expect(type(sim, 'pay them to leave').join(' ')).toMatch(/ten/i);
    expect(sim.p.gold).toBe(30);
    type(sim, 'pay them to leave');
    expect(sim.p.gold).toBe(20);
    expect(foes()).toBe(0);
    sim.state.tick += DAY_LENGTH * 3;
    sim.enterRoom('inn', 160, 130);
    sim.enterRoom(CAMP, 40, 160);
    expect(foes()).toBe(0);
  });

  it('offers it to somebody who only taps', () => {
    const sim = game(CAMP, 40, 160);
    sim.p.gold = 30;
    const line = thought(sim).find((l) => /pay|leave/.test(l))!;
    expect(line).toBeTruthy();
    tap(sim, line);
    const again = offered(sim).find((l) => /pay|leave/.test(l))!;
    tap(sim, again);
    expect(sim.p.gold).toBe(20);
  });

  it('has a wolf led off by meat, for a day', () => {
    const sim = game(CROFT, 30, 160);
    sim.p.inv.venison = 1;
    const foes = (): number => sim.rs.actors.filter((a) => a.ref === 'wolf' && a.act !== 'dead').length;
    expect(foes()).toBe(1);
    type(sim, 'throw the meat to the wolf');
    expect(foes()).toBe(0);
    expect(sim.p.inv.venison ?? 0).toBe(0);
    expect(Number(sim.state.flags[`left.${CROFT}`])).toBeGreaterThan(sim.state.tick);
    expect(Number(sim.state.flags[`left.${CROFT}`])).toBeLessThanOrEqual(sim.state.tick + DAY_LENGTH);
  });
});

describe('a draught worth paying for', () => {
  it('has Runa sell the one for the cold first, with all it takes to make it', () => {
    const sim = atRuna();
    sim.p.gold = 20;
    const price = priceOf(sim, 'runa.first');
    type(sim, 'talk to runa');
    type(sim, 'buy the recipe for the cold');
    expect(sim.p.gold).toBe(20 - price);
    expect(sim.p.inv.brewpot).toBe(1);
    sim.give('flint');
    sim.give('firewood', 2);
    sim.enterRoom(wildId(-2, 3), 160, 160);
    type(sim, 'make camp');
    type(sim, 'brew something against the cold');
    expect(sim.p.inv['brew.warm'] ?? Object.entries(sim.p.inv).filter(([k, n]) => /warm/.test(k) && n > 0).length).toBeTruthy();
  });
});

describe('a draught carried', () => {
  it('is offered when it is just what is wanted, and not once it is drunk', () => {
    const sim = game(wildId(-2, 3), 160, 160);
    sim.p.inv['brew:warm'] = 2;
    const drink = (): string | undefined => offered(sim).find((l) => /^drink/.test(l));
    expect(drink()).toBeUndefined();
    sim.p.warm = 40;
    sim.step();
    expect(drink()).toBeTruthy();
    type(sim, drink()!);
    expect(sim.p.inv['brew:warm']).toBe(1);
    expect(drink()).toBeUndefined();
  });
});

describe('small things put right', () => {
  it('has Halla talked to over her counter', () => {
    const sim = game('village');
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom('inn', 160, 160);
    // Asked for from across the room, she is walked to.
    let still = 0;
    const said = played(sim, 'talk to halla', () => (still = sim.p.act === 'walk' ? 0 : still + 1) > 40);
    expect(said).toMatch(/Halla/);
    const halla = sim.rs.actors.find((a) => a.ref === 'halla')!;
    expect(sim.p.y).toBeGreaterThan(halla.y);
    expect(Math.abs(sim.p.x - 250)).toBeLessThan(20);
  });

  it('keeps a bowman off the very edge of the picture', () => {
    const sim = game('wild_1_6', 200, 140);
    sim.rs.actors = [];
    sim.spawn('archer', 260, 140);
    sim.rs.actors[0].ai.seen = 1;
    let far = 0;
    for (let t = 0; t < 900; t++) {
      const a = sim.rs.actors[0];
      sim.p.hp = sim.p.maxHp;
      sim.step([{ t: 'move', dx: Math.abs(a.x - sim.p.x) > 50 ? 1 : 0, dy: 0 }]);
      if (t > 100 && a) far = Math.max(far, a.x);
    }
    expect(far).toBeLessThanOrEqual(290);
  });
});
