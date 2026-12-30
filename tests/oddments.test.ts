import { describe, expect, it } from 'vitest';
import { hostile, keepsUp, postOf } from '../src/engine/combat';
import { keepId } from '../src/engine/forts';
import { countryAt, kindAt, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { greatAt } from '../src/engine/greats';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import '../src/game/all';
import { game, played, type } from './helpers';

// What there is one of in the far country, and no more (src/engine/oddments.ts); how seldom the rest of
// it comes round again; and how a walk goes by whoever is keeping a camp.

const odd = content.frontier!.oddments!;
const DAY = Math.round(DAY_LENGTH * 0.3);
const say = (sim: Sim, line: string): string => type(sim, line).join(' ');

/** Every place near enough to be walked to that has room for one, and what it might be. */
const places = ((): Map<string, string[]> => {
  const out = new Map<string, string[]>();
  for (let y = -20; y <= 20; y++)
    for (let x = -20; x <= 20; x++) {
      if (!countryAt(content, x, y)?.look) continue;
      const ids = (roomOf(content, wildId(x, y))?.things ?? []).filter((t) => t.id.startsWith('odd.')).map((t) => t.id.slice(4));
      if (ids.length) out.set(wildId(x, y), ids);
    }
  return out;
})();

/** Standing by one of them. */
function by(id: string): Sim {
  const at = [...places].find(([, ids]) => ids.includes(id))![0];
  const sim = game();
  Object.assign(sim.state.flags, { 'sky.is': 'clear', [`odd.at.${id}`]: at });
  sim.state.tick = DAY;
  sim.p.gold = 100;
  const t = roomOf(content, at)!.things!.find((q) => q.id === `odd.${id}`)!;
  sim.enterRoom(at, t.x, t.y + 6);
  sim.rs.actors = [];
  sim.drain();
  return sim;
}

describe('what there is one of', () => {
  it('has a place it could be, every one of them, and none has two in sight', () => {
    const could = new Set([...places.values()].flat());
    for (const o of odd.list) expect(could.has(o.id), o.id).toBe(true);
    expect(places.size).toBeGreaterThan(80);
  });

  it('is met with once, however far anybody walks', () => {
    const sim = game();
    const met = new Map<string, string>();
    for (const id of [...places.keys()].slice(0, 70)) {
      sim.enterRoom(id, 160, 150);
      for (const t of sim.things().filter((q) => q.id.startsWith('odd.'))) {
        expect(met.get(t.id) ?? id, t.id).toBe(id);
        met.set(t.id, id);
      }
      sim.drain();
    }
    expect(met.size).toBeGreaterThan(20);
    // And it is where it was, for whoever comes back.
    const [thing, at] = [...met][0];
    sim.enterRoom(at, 160, 150);
    expect(sim.things().map((t) => t.id)).toContain(thing);
  });

  it('can be looked at, and does what it looks as if it would', () => {
    for (const o of odd.list) {
      const looked = by(o.id);
      expect(say(looked, `look at the ${o.nouns[0]}`).length, o.id).toBeGreaterThan(10);
      for (const line of [o.try].flat()) {
        const sim = by(o.id);
        if (line === 'light a fire') sim.p.inv.flint = 1;
        const was = JSON.stringify([sim.state.flags, sim.p.inv, sim.p.gold]);
        const said = played(sim, line, () => JSON.stringify([sim.state.flags, sim.p.inv, sim.p.gold]) !== was);
        expect(said.length, `${o.id}: ${line}`).toBeGreaterThan(10);
      }
    }
  });
});

describe('what comes round again', () => {
  it('is never a robber camp next to a robber camp', () => {
    const camps = new Set<string>();
    for (let y = -20; y <= 20; y++)
      for (let x = -20; x <= 20; x++) {
        if (!countryAt(content, x, y)?.look || kindAt(content, x, y) !== 'camp') continue;
        if (greatAt(content, x, y)) continue;
        if ((roomOf(content, wildId(x, y))?.spawns ?? []).some((s) => s.post && /bandit|archer|chief/.test(s.kind))) camps.add(`${x},${y}`);
      }
    expect(camps.size).toBeGreaterThan(20);
    for (const c of camps) {
      const [x, y] = c.split(',').map(Number);
      for (const [dx, dy] of [[1, 0], [0, 1]]) expect(camps.has(`${x + dx},${y + dy}`), `${c} and ${x + dx},${y + dy}`).toBe(false);
    }
  });
});

describe('a walk past a camp', () => {
  const camp = ((): string => {
    for (let r = 7; r < 20; r++)
      for (let x = -r; x <= r; x++) {
        const id = wildId(x, r);
        const room = countryAt(content, x, r)?.look ? roomOf(content, id) : undefined;
        if (kindAt(content, x, r) === 'camp' && room?.exits?.e && !room.holds?.e && room.spawns?.some((s) => /bandit/.test(s.kind))) return id;
      }
    throw new Error('no camp');
  })();
  const shell = (sim: Sim): Shell => {
    const mem = new Map<string, string>();
    const sh = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
    [sh.sim, sh.modals] = [sim, []];
    return sh;
  };

  it('goes round whoever is keeping it, or asks first', () => {
    const sim = game();
    sim.state.tick = DAY;
    sim.state.flags['sky.is'] = 'clear';
    sim.enterRoom(camp, 16, 165);
    const sh = shell(sim);
    sh.submit('go east');
    let near = false;
    for (let i = 0; i < 400 && sim.state.room === camp; i++) {
      if (sh.modal) sh.keyDown('Enter');
      else sh.tick();
      near ||= sim.state.room === camp && sim.rs.actors.some((a) => a.kind === 'enemy' && a.ai.post > 0 && Math.hypot(sim.p.x - a.ai.px, (sim.p.y - a.ai.py) * 2) < postOf(sim, a));
    }
    expect(near).toBe(false);
    if (sim.state.room !== camp) expect(parseWild(sim.state.room)![0]).toBe(parseWild(camp)![0] + 1);
  });

  it('can have somebody gone at from the far side of a tent, and the one that was named', () => {
    for (const [line, kind, x] of [['attack the axeman', 'bandit', 100], ['attack the archer', 'archer', 160]] as const) {
      const sim = game();
      sim.state.tick = DAY;
      sim.state.flags['sky.is'] = 'clear';
      sim.enterRoom('wild_-17_-13', x, 162);
      sim.p.hp = sim.p.maxHp = 600;
      sim.drain();
      const sh = shell(sim);
      sh.submit(line);
      const swung = (): boolean => sim.p.act === 'swing';
      for (let i = 0; i < 120 && !swung(); i++) {
        if (sh.modal) sh.keyDown('Enter');
        else sh.tick();
      }
      expect(swung(), line).toBe(true);
      const them = sim.rs.actors.find((a) => a.ref.endsWith(kind))!;
      expect(Math.hypot(them.x - sim.p.x, them.y - sim.p.y), line).toBeLessThan(40);
    }
  });

  it('is not the time to break their chest open', () => {
    const sim = game();
    sim.state.tick = DAY;
    const at = [...Array(41 * 41).keys()].map((i) => wildId((i % 41) - 20, Math.floor(i / 41) - 20)).find((id) => roomOf(content, id)?.spawns?.some((s) => /(?:tall|broken|bare|black)bandit/.test(s.kind) && s.post) && roomOf(content, id)!.things!.some((t) => t.id === 'cache' && t.look?.includes('Their chest')))!;
    const box = roomOf(content, at)!.things!.find((t) => t.id === 'cache')!;
    sim.enterRoom(at, box.x, box.y + 4);
    sim.drain();
    expect(say(sim, 'open the chest')).toContain('Not with them looking');
    sim.rs.actors = [];
    expect(say(sim, 'open the chest')).not.toContain('Not with them looking');
    expect(sim.state.flags[`loot.${at}`]).toBeTruthy();
  });
});

describe('the top of a tower', () => {
  const g = ((): { X: number; Y: number } => {
    for (let y = -30; y <= 30; y++) for (let x = -30; x <= 30; x++) if (greatAt(content, x, y)?.def.held && !greatAt(content, x, y)!.def.keepers && roomOf(content, keepId(x, y, 'top'))!.spawns!.length) return { X: x, Y: y };
    throw new Error('no fort');
  })();
  const up = (): Sim => {
    const sim = game();
    sim.state.tick = DAY;
    sim.state.flags['sky.is'] = 'clear';
    sim.enterRoom(keepId(g.X, g.Y, 'top'), 160, 144);
    return sim;
  };

  it('has a drift at the bottom of it, for whoever is looking the other way', () => {
    const sim = up();
    expect(sim.drain().map((e) => ('text' in e ? e.text : '')).join(' ')).toContain('watching the other way');
    expect(played(sim, 'push the archer off the tower', () => !sim.rs.actors.some((a) => hostile(sim, a)))).toContain('deep drift');
    // And does not come back up.
    sim.enterRoom(keepId(g.X, g.Y, 'guard'), 160, 144);
    sim.enterRoom(keepId(g.X, g.Y, 'top'), 160, 144);
    expect(sim.rs.actors.some((a) => hostile(sim, a))).toBe(false);
    sim.drain();
    expect(say(sim, 'take down the flag')).toContain('blanket');
    expect(sim.p.inv.cloth).toBe(1);
    expect(say(sim, 'take down the flag')).toContain('nothing on it');
  });

  it('is no place to push somebody who has turned round', () => {
    const sim = up();
    for (const a of sim.rs.actors) a.ai.post = 0;
    sim.drain();
    expect(say(sim, 'push the archer')).toContain('two hands on that rail');
    expect(sim.rs.actors.some((a) => hostile(sim, a))).toBe(true);
  });
});

describe('coming back stronger', () => {
  it('is felt, in a country that has been outgrown', () => {
    const near = [...places.keys()].find((id) => Math.hypot(...parseWild(id)!) < 11)!;
    const sim = game();
    Object.assign(sim.p, { maxHp: 250, level: 9 });
    sim.p.inv.longsword = 1;
    sim.enterRoom(near, 160, 150);
    const foe = content.enemies.tallbandit;
    const before = keepsUp(sim, foe, 0);
    expect(before).toBeGreaterThan(1);
    sim.p.level = 40;
    expect(keepsUp(sim, foe, 0)).toBe(0);
    // And more than that: whoever was hard there to begin with is so no longer, by degrees.
    expect(keepsUp(sim, foe, 5)).toBe(0);
    sim.p.level = 9;
    expect(keepsUp(sim, foe, 9)).toBe(9);
    sim.p.level = 16;
    expect(keepsUp(sim, foe, 9)).toBeLessThan(9);
    expect(keepsUp(sim, foe, 9)).toBeGreaterThan(0);
  });
});
