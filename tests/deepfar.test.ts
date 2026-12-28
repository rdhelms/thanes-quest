import { describe, expect, it } from 'vitest';
import { hitEnemy } from '../src/engine/combat';
import { cryptId, roomOf, wildId } from '../src/engine/frontier';
import type { Sim } from '../src/engine/sim';
import { skyNow } from '../src/engine/weather';
import { validate } from '../src/engine/validate';
import { towerPlan, vaultRoomId, type VaultPlan } from '../src/engine/vaults';
import { content } from '../src/game/content';
import { spoils } from '../src/game/data/spoils';
import { READER, brawl } from '../tools/brawl';
import { game, nobodyBelow, offered, played, thought, type } from './helpers';

// Under the towers past the first wall: a different place in each of the four far countries, with
// something in the way that gives to what the player knows, and the biggest of somebody at the bottom.

/** Towers of each, near and far. */
const AT: Record<string, [number, number][]> = {
  rootway: [[-8, -1], [-10, 2], [-24, -16]],
  drowned: [[14, -9], [12, -1], [-10, -9]],
  windstair: [[-18, -3], [-22, -8], [-23, -2]],
  oldforge: [[11, 19], [-12, 22], [8, 22]],
};
const BOSS: Record<string, string> = { rootway: 'greatborer', drowned: 'greatclaw', windstair: 'hush', oldforge: 'greatclinker' };
const kinds = Object.keys(AT);
const plans = (kind: string): { x: number; y: number; plan: VaultPlan }[] => AT[kind].map(([x, y]) => ({ x, y, plan: towerPlan(content, x, y)! }));
const roomWith = (kind: string, piece: string): string => {
  const at = plans(kind).find((p) => p.plan.rooms.some((r) => r.startsWith(piece)))!;
  return vaultRoomId(at.x, at.y, at.plan.rooms.findIndex((r) => r.startsWith(piece)));
};
/** In a room, by the way in, with a light, and time enough stood there for whatever is said on coming in. */
function within(kind: string, piece: string, x = 92, y = 134): Sim {
  const sim = game(roomWith(kind, piece), x, y);
  sim.state.flags.light = 1e9;
  sim.p.hp = sim.p.maxHp = 200;
  return sim;
}
const say = (sim: Sim, line: string): string => type(sim, line).join(' ');
/** Walk along the floor until something stops it. */
const walk = (sim: Sim, to: number): void => {
  const dir = to > sim.p.x ? 1 : -1;
  for (let n = 0; n < 200 && (to - sim.p.x) * dir > 2; n++) sim.step([{ t: 'move', dx: dir, dy: 0 }]);
  sim.step([]);
};

describe('under the towers of the far countries', () => {
  it('is a different place in each, whole, and laid out more than one way', () => {
    for (const kind of kinds) {
      for (const { x, y, plan } of plans(kind)) {
        expect(plan.def.id, `${x},${y}`).toBe(kind);
        expect(plan.rooms.length).toBeGreaterThan(2);
        plan.rooms.forEach((piece, k) => {
          const room = roomOf(content, vaultRoomId(x, y, k))!;
          expect(validate(content, room), `${kind} ${piece}`).toEqual([]);
          expect(JSON.stringify(room)).not.toMatch(/\{\w+\}/);
        });
        expect(roomOf(content, cryptId(x, y))!.doors!.some((d) => d.to === vaultRoomId(x, y, 0))).toBe(true);
      }
      expect(new Set(plans(kind).map((p) => p.plan.rooms.join())).size).toBeGreaterThan(1);
    }
    // And nearer home they stand on what they always did.
    expect(towerPlan(content, -7, -11)!.def.id).toBe('undercroft');
  });

  it('has roots over the way on, that can be cut, burned or burst, and not pulled apart by hand', () => {
    const open = (sim: Sim): boolean => !!sim.state.flags[`${sim.state.room}.cut`];
    const ways: [string, (s: Sim) => void][] = [['cut the roots', (s) => s.give('hatchet')], ['cut the roots', (s) => s.give('sword')], ['burn the roots', (s) => s.give('torch')], ['veth', (s) => void s.p.words.push('word:veth')]];
    for (const [line, first] of ways) {
      const sim = within('rootway', 'curtain', 246, 130);
      first(sim);
      say(sim, 'go deeper');
      expect(open(sim), line).toBe(false);
      if (line !== 'veth') expect(thought(sim)).toContain(line);
      say(sim, line);
      expect(open(sim), line).toBe(true);
    }
    const bare = within('rootway', 'curtain', 246, 130);
    expect(say(bare, 'cut the roots')).toContain('bare hands');
    expect(open(bare)).toBe(false);
  });

  it('has thin ice, that breaks under somebody walking, and not under somebody lying down', () => {
    const sim = within('drowned', 'thin');
    walk(sim, 236);
    expect(sim.p.x).toBeLessThan(130);
    expect(sim.state.flags[`${sim.state.room}.broken`]).toBe(true);
    say(sim, 'jump across the ice');
    expect(sim.p.x).toBeGreaterThan(200);
    say(sim, 'swim across');
    expect(sim.p.x).toBeLessThan(130);
    const flat = within('drowned', 'thin');
    say(flat, 'crawl across the ice');
    expect(flat.p.x).toBeGreaterThan(200);
    expect(flat.p.hp).toBe(200);
    const cold = within('drowned', 'thin');
    cold.p.words.push('word:iska');
    say(cold, 'iska');
    walk(cold, 236);
    expect(cold.p.x).toBeGreaterThan(230);
  });

  it('has a mill that can be stopped, for what is behind the water', () => {
    const sim = within('drowned', 'mill', 92, 116);
    expect(thought(sim)).toContain('pull the bar');
    sim.p.x = 214;
    expect(say(sim, 'take the treasure')).toContain('stop the water');
    sim.p.x = 92;
    say(sim, 'pull the bar');
    sim.p.x = 214;
    const gold = sim.p.gold;
    expect(offered(sim)).toContain('take the treasure');
    say(sim, 'take the treasure');
    expect(sim.p.gold).toBeGreaterThan(gold);
    expect(offered(sim)).not.toContain('take the treasure');
  });

  it('has a rib of rock with a wind on it: waited for, crawled over, or told to stop', () => {
    const blown = within('windstair', 'rib');
    walk(blown, 236);
    expect(blown.p.x).toBeLessThan(140);
    expect(blown.p.hp).toBeLessThan(200);
    for (const line of ['wait', 'iska']) {
      const sim = within('windstair', 'rib');
      sim.p.words.push('word:iska');
      say(sim, line);
      walk(sim, 236);
      expect(sim.p.x, line).toBeGreaterThan(230);
      expect(sim.p.hp).toBe(200);
    }
    const flat = within('windstair', 'rib');
    say(flat, 'crawl across the bridge');
    expect(flat.p.x).toBeGreaterThan(200);
    expect(flat.p.hp).toBe(200);
  });

  it('has a channel of melted rock, to be bridged, cooled, or jumped at a cost', () => {
    const shut = within('oldforge', 'channel');
    walk(shut, 236);
    expect(shut.p.x).toBeLessThan(150);
    for (const [line, y] of [['push the pillar', 122], ['veth', 134], ['iska', 134]] as const) {
      const sim = within('oldforge', 'channel', 100, y);
      sim.p.words.push('word:iska', 'word:veth');
      say(sim, line);
      sim.p.y = 134;
      walk(sim, 236);
      expect(sim.p.x, line).toBeGreaterThan(230);
      expect(sim.p.hp).toBe(200);
    }
    const jump = within('oldforge', 'channel');
    say(jump, 'jump across');
    expect(jump.p.x).toBeGreaterThan(200);
    expect(jump.p.hp).toBeLessThan(200);
  });

  it('has a forge still lit, where a weapon can be made truer, once', () => {
    const sim = within('oldforge', 'forge', 150, 142);
    expect(say(sim, 'use the anvil')).toContain('wants a weapon');
    sim.give('sword');
    say(sim, 'use the anvil');
    expect(sim.p.temper?.weapon).toBe(1);
    expect(say(sim, 'use the anvil')).toContain('one good heat');
    expect(sim.p.temper?.weapon).toBe(1);
  });

  it('has something put by in the quiet rooms, and somewhere to sleep', () => {
    for (const [kind, piece, line, x] of [['rootway', 'caps', 'open the pack', 206], ['windstair', 'ledge', 'search the pellets', 170], ['oldforge', 'forge', 'take the treasure', 246]] as const) {
      const sim = within(kind, piece, x, 132);
      const gold = sim.p.gold;
      expect(offered(sim), kind).toContain(line);
      say(sim, line);
      expect(sim.p.gold, kind).toBeGreaterThan(gold + 20);
      expect(offered(sim), kind).not.toContain(line);
    }
    const sim = within('rootway', 'caps');
    sim.p.hp = 20;
    say(sim, 'sleep');
    expect(sim.p.hp).toBe(sim.p.maxHp);
  });

  for (const kind of kinds)
    it(`has the biggest of them at the bottom of a ${kind}, who can be beaten, and keeps three things`, () => {
      const at = plans(kind)[0];
      const last = vaultRoomId(at.x, at.y, at.plan.order.at(-1)!);
      const f: Sim['state']['flags'] = {};
      const mine = spoils[BOSS[kind]];
      for (let n = 0; n < 4; n++) {
        const sim = game(last, 70, 140);
        Object.assign(sim.state.flags, f, { light: 1e9 });
        const boss = sim.rs.actors.find((a) => a.ref === BOSS[kind])!;
        hitEnemy(sim, boss, 99999, 'lore');
        sim.drain();
        for (const [k, id] of mine.entries()) expect(!!sim.p.inv[id], `${id} at ${n}`).toBe(k === n);
        for (const id of mine) if (sim.state.flags[`farspoil.${id}`]) f[`farspoil.${id}`] = true;
        sim.enterRoom(at.plan.id + '_0', 70, 140);
        sim.enterRoom(last, 70, 140);
        expect(sim.rs.actors.some((a) => a.ref === BOSS[kind] && a.act !== 'dead')).toBe(false);
      }
      // Somebody who has got that far, armed as such a person is, and who watches for the signs.
      const sim = game(last, 70, 140);
      sim.p.level = at.plan.level + 4;
      sim.p.hp = sim.p.maxHp = 90 + 8 * at.plan.level;
      for (const i of ['watchsword', 'mail', 'shield']) sim.give(i);
      sim.give('potion', 4);
      sim.p.temper = { weapon: 6, armor: 5 };
      sim.p.skills.blade.lv = 40;
      sim.state.flags.light = 1e9;
      expect(brawl(sim, READER, 6000).hp).toBeGreaterThan(0);
    });

  it('can be played to the bottom with nothing but the buttons, and back out', () => {
    for (const kind of kinds)
      for (const { x, y, plan } of plans(kind).slice(0, 2)) {
        const sim = game(cryptId(x, y), 160, 130);
        sim.give('flint');
        sim.give('sword');
        const said: string[] = [];
        const tried = new Set<string>();
        const last = vaultRoomId(x, y, plan.order.at(-1)!);
        const tap = (line: string): void => {
          let n = 0;
          if (sim.state.room.startsWith('crypt')) sim.rs.actors = [];
          nobodyBelow(sim);
          const out = played(sim, line, () => ++n > 500);
          sim.p.hp = sim.p.maxHp;
          said.push(`[${sim.state.room}] ${line}: ${out}`);
        };
        for (let k = 0; k < 90 && sim.state.room !== last; k++) {
          if (sim.isDark()) {
            sim.give('torch');
            tap('light torch');
            continue;
          }
          // Everything on the floor is walked up to in turn, until one of them has something new to offer.
          const near = sim.things().filter((t) => (t.reach ?? 30) < 100);
          let line: string | undefined;
          for (const x of [sim.p.x, ...near.map((t) => t.x)]) {
            sim.p.x = x;
            line = offered(sim).find((l) => l !== 'go deeper' && !['look', 'map', 'leave', 'drink potion', 'rest', 'light torch'].includes(l) && !l.startsWith('sleep') && !tried.has(`${sim.state.room}|${l}`));
            if (line) break;
          }
          line ??= 'go deeper';
          tried.add(`${sim.state.room}|${line}`);
          tap(line);
        }
        expect(sim.state.room, said.slice(-8).join('\n')).toBe(last);
        if (['caps', 'mill', 'ledge', 'forge'].some((r) => plan.rooms.includes(r))) expect(sim.state.flags[`${plan.id}.goods`], said.join('\n')).toBe(true);
        for (let k = 0; k < 20 && sim.state.room !== wildId(x, y); k++) {
          const was = sim.state.room;
          if (sim.isDark()) {
            sim.give('torch');
            tap('light torch');
          }
          tap('leave');
          if (sim.state.room === was) tap(thought(sim).find((l) => / across/.test(l)) ?? 'leave');
        }
        expect(sim.state.room, said.slice(-6).join('\n')).toBe(wildId(x, y));
      }
  });

  it('has a horn at the bottom of it that the weather listens to', () => {
    const sim = game('wild_-12_0', 160, 140);
    sim.state.tick = 0;
    while (skyNow(sim) !== 'blizzard' && sim.state.tick < 4e6) sim.state.tick += 600;
    expect(skyNow(sim)).toBe('blizzard');
    sim.give('windhorn');
    expect(offered(sim)).toContain('use windhorn');
    say(sim, 'blow the horn');
    expect(skyNow(sim)).toBe('clear');
    expect(say(sim, 'blow the horn')).toContain('once already');
  });

  it('lets a torch be lit in the dark with somebody coming, whether or not the first hearth has been', () => {
    const sim = game(roomWith('rootway', 'runs'), 92, 134);
    sim.give('torch');
    sim.state.flags['hearth.lit'] = false;
    for (let n = 0; n < 60 && !offered(sim).includes('guard'); n++) sim.step([]);
    expect(offered(sim)).toContain('guard');
    expect(sim.isDark()).toBe(true);
    expect(say(sim, 'light torch')).toContain('the torch flares');
    expect(sim.isDark()).toBe(false);
  });

  it('can be walked straight across once the ice will bear it', () => {
    for (const [x, line] of [[60, 'go deeper'], [160, 'go deeper'], [280, 'leave']] as const) {
      const sim = within('drowned', 'thin', x, 134);
      const id = sim.state.room;
      sim.state.flags[`${id}.hard`] = true;
      sim.step([]);
      played(sim, line, () => sim.state.room !== id);
      expect(sim.state.room, `${line} from ${x}`).not.toBe(id);
    }
  });

  it('can be left again by the way it was come in by', () => {
    for (const [kind, piece] of [['drowned', 'thin'], ['oldforge', 'channel']] as const) {
      const sim = within(kind, piece, 240, 134);
      expect(say(sim, 'leave')).toMatch(/between you and the way back/);
      say(sim, 'jump across');
      if (sim.p.x > 200) say(sim, 'crawl across the ice');
      expect(sim.p.x).toBeLessThan(140);
    }
  });
});
