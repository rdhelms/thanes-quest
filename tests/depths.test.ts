import { describe, expect, it } from 'vitest';
import { hitEnemy } from '../src/engine/combat';
import type { Sim } from '../src/engine/sim';
import { nearestUnder, vaultRoomId, type VaultPlan } from '../src/engine/vaults';
import { roomOf } from '../src/engine/frontier';
import { content } from '../src/game/content';
import { spoilItems, spoils } from '../src/game/data/spoils';
import { DECENT, READER, brawl } from '../tools/brawl';
import { game, offered, type } from './helpers';

// The fighting under the ground: every way down has a room of foes and somebody at the bottom, who
// can be beaten, and who was keeping something that is not to be had anywhere else.

const KEEPER: Record<string, string> = { barrow: 'howeking', mine: 'whitedam', cellar: 'cellarer', undercroft: 'watchcaptain', rootway: 'greatborer', drowned: 'greatclaw', windstair: 'hush', oldforge: 'greatclinker' };
const near = (kind: string): { x: number; y: number; plan: VaultPlan } => nearestUnder(content, (p) => p.def.id === kind)!;
const deep = (kind: string): string => {
  const { x, y, plan } = near(kind);
  return vaultRoomId(x, y, plan.rooms.findIndex((_, k) => roomOf(content, vaultRoomId(x, y, k))!.spawns?.some((s) => s.kind === KEEPER[kind])));
};
/** A game in the last room but the end of the nearest of this kind, with a light, and somebody fit to be there. */
function down(kind: string, items = ['longsword', 'shield', 'mail'], hp = 90): Sim {
  const sim = game('village', 160, 150);
  for (const i of items) sim.give(i);
  sim.give('potion', 2);
  sim.p.hp = sim.p.maxHp = hp;
  sim.p.skills.blade.lv = 18;
  sim.state.flags.light = 1e9;
  sim.enterRoom(deep(kind), 30, 150, 'right');
  sim.drain();
  return sim;
}
const boss = (sim: Sim, kind: string) => sim.rs.actors.find((a) => a.ref === KEEPER[kind])!;
const fell = (sim: Sim, kind: string): string => {
  sim.drain();
  hitEnemy(sim, boss(sim, kind), 9999, 'lore');
  return sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join('\n');
};

describe('what lives under the ground', () => {
  it('is in every way down near home: a room that is held, and one kept by the worst of them', () => {
    let seen = 0;
    nearestUnder(content, (plan, x, y) => {
      const kinds = plan.order.map((k) => roomOf(content, vaultRoomId(x, y, k))!.spawns?.map((s) => s.kind) ?? []);
      const at = kinds.findIndex((r) => r.includes(KEEPER[plan.def.id]));
      expect(at, plan.id).toBeGreaterThan(1);
      expect(kinds.slice(0, at).some((r) => r.length > 1 && r.every((k) => content.enemies[k].dmg > 0)), plan.id).toBe(true);
      seen++;
      return false;
    }, 9);
    expect(seen).toBeGreaterThan(12);
  });

  for (const kind of ['barrow', 'mine', 'cellar', 'undercroft']) {
    it(`can be beaten in a ${kind} by somebody well armed who watches for the signs`, () => {
      const sim = down(kind);
      expect(brawl(sim, READER).hp).toBeGreaterThan(0);
      const { plan } = near(kind);
      expect(sim.state.flags[`${plan.id}.slain`]).toBe(true);
      expect(sim.p.inv[spoils[KEEPER[kind]][0]]).toBe(1);
    });

    it(`gives up its three things in a ${kind}, one a time, and after that silver`, () => {
      const f: Sim['state']['flags'] = {};
      const mine = spoils[KEEPER[kind]];
      for (let n = 0; n < 4; n++) {
        const sim = down(kind);
        Object.assign(sim.state.flags, f);
        const gold = sim.p.gold;
        const said = fell(sim, kind);
        expect(sim.p.gold).toBeGreaterThan(gold);
        for (const [k, id] of mine.entries()) expect(!!sim.p.inv[id], `${id} at ${n}`).toBe(k === n);
        // What it is for is said as it is taken.
        if (n < 3) expect(said).toContain(content.items[mine[n]].look);
        else expect(sim.p.inv.potion).toBe(3);
        for (const id of mine) if (sim.state.flags[`spoil.${id}`]) f[`spoil.${id}`] = true;
      }
    });
  }

  it('is never at the start of it a wall: with the first sword and shield there are fights to be won down there', () => {
    for (const kind of ['mine', 'cellar']) {
      const sim = down(kind, ['sword', 'shield'], 60);
      expect(brawl(sim, DECENT).ticks).toBeGreaterThan(100);
    }
  });

  it('takes whoever it had with it when it goes', () => {
    const sim = down('barrow');
    const king = boss(sim, 'barrow');
    hitEnemy(sim, king, king.hp * 0.5, 'lore');
    expect(sim.rs.actors.filter((a) => a.ref === 'barrowwalker' && a.act !== 'dead').length).toBe(1);
    fell(sim, 'barrow');
    expect(sim.rs.actors.filter((a) => a.ref === 'barrowwalker' && a.act !== 'dead').length).toBe(0);
  });

  it('is what the Elder means, when she sends somebody down', () => {
    const sim = down('cellar');
    const { x, y, plan } = near('cellar');
    sim.state.flags['bounty.room'] = `wild_${x}_${y}`;
    sim.state.flags['bounty.under'] = plan.id;
    sim.setQuest('bounty', 1);
    expect(fell(sim, 'cellar')).toContain("the Elder's work done");
    expect(sim.state.flags['bounty.done']).toBe(true);
  });

  for (const [kind, line] of [['barrow', 'take the treasure'], ['undercroft', 'take the treasure']])
    it(`has gone from a ${kind} once the winter breaks, and what it kept is there to be picked up`, () => {
      const sim = down(kind);
      sim.state.flags['winter.broken'] = true;
      sim.enterRoom(near(kind).plan.id + '_0', 60, 150);
      sim.enterRoom(deep(kind), 180, 140);
      expect(boss(sim, kind)).toBeUndefined();
      expect(offered(sim)).toContain(line);
      type(sim, line);
      expect(sim.p.inv[spoils[KEEPER[kind]][0]]).toBe(1);
      expect(offered(sim)).not.toContain(line);
    });

  it('keeps things that do what is said of them, and can all be worn or carried by a button', () => {
    for (const it of Object.values(spoilItems)) {
      const sim = game('village', 160, 150);
      sim.give(it.id);
      sim.drain();
      const wear = it.kind === 'weapon' || it.kind === 'bow' || it.kind === 'shield' ? `wield ${it.name}` : `wear ${it.name}`;
      type(sim, wear);
      const worn = sim.p.weapon === it.id || sim.p.shield === it.id || sim.p.armor === it.id || sim.p.trinket === it.id || sim.wearing().includes(it.id);
      expect(worn, it.id).toBe(true);
      expect(JSON.stringify([content.chars, content.make]), it.id).not.toContain(`"${it.id}"`);
    }
    // The cap is a light, and stays one.
    const sim = down('mine', ['lampcap']);
    delete sim.state.flags.light;
    expect(sim.isDark()).toBe(true);
    type(sim, 'wear lamp-cap');
    expect(sim.isDark()).toBe(false);
  });

  it('turns a blow on a shield, until the shield is gone', () => {
    const sim = down('undercroft');
    const cap = boss(sim, 'undercroft');
    const moves = content.fight!.tempers.captain.moves;
    const shield = moves.find((m) => m.turns)!;
    expect(shield.over).toBe(0.5);
    hitEnemy(sim, cap, cap.hp * 0.7, 'lore');
    expect(sim.drain().some((e) => e.t === 'note' && /shield splits/.test(e.text))).toBe(true);
  });
});
