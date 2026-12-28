// Jobs that come from the far country itself: a great beast tracked to where it lies, a sledge hauled from one of the carriers' shelters to another, a pass taken back a second time.

import { describe, expect, it } from 'vitest';
import './whole';
import { hostile, hitEnemy, pierces } from '../src/engine/combat';
import { bandOf, fitFor, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { feats, newFeats, tasks } from '../src/engine/goals';
import { greatHands } from '../src/engine/greats';
import { boundFor, huntAt, shelterAt, type Hunt, type Shelter } from '../src/engine/jobs';
import { journeyBar } from '../src/engine/journey';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { WAY } from '../src/engine/trails';
import type { ActorState, SimEvent } from '../src/engine/types';
import { blockedEdges, canReach, reachable } from '../src/engine/walk';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { SURE, brawl } from '../tools/brawl';
import { game, offered, type } from './helpers';

const D = content.frontier!.jobs!;
const REACH = 34;
const hunts: Hunt[] = [];
const shelters: Shelter[] = [];
const passes: string[] = [];
for (let y = -REACH; y <= REACH; y++) for (let x = -REACH; x <= REACH; x++) {
  const h = huntAt(content, x, y);
  if (h?.k === h?.hunt.den && h) hunts.push(h.hunt);
  const s = shelterAt(content, x, y);
  if (s) shelters.push(s);
  if (Math.max(Math.abs(x), Math.abs(y)) < 18 && bandOf(content, x, y) > 0 && content.frontier!.marches!.rings.includes(Math.max(Math.abs(x), Math.abs(y))) && roomOf(content, wildId(x, y))?.spawns?.some((q) => q.id.includes(':fell'))) passes.push(wildId(x, y));
}
shelters.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
hunts.sort((a, b) => Math.hypot(...a.cells[0]) - Math.hypot(...b.cells[0]));
const of = (kind: string): Hunt => hunts.find((h) => h.kind === kind)!;
const cell = (h: Hunt, k: number): string => wildId(...h.cells[k]);
const loadFrom = (good: string): Shelter => shelters.find((s) => s.good === good)!;

/** Up to whatever is there, by daylight, and with nothing else about. */
function at(id: string, sim = game(), x = 160, y = 150): Sim {
  sim.state.flags['sky.is'] = 'clear';
  if (!sim.state.flags.began) (sim.state.flags.began = true), (sim.state.tick += Math.round(DAY_LENGTH * 0.3));
  sim.p.level = 12;
  sim.p.hp = sim.p.maxHp = 400;
  sim.enterRoom(id, x, y);
  return sim;
}
const say = (sim: Sim, line: string): string => {
  sim.drain();
  const it = sim.things().find((t) => t.id === 'shelter');
  if (it) (sim.p.x = it.x + 8), (sim.p.y = 142);
  sim.step([{ t: 'say', line }]);
  const out: SimEvent[] = sim.drain();
  return out.flatMap((e) => (e.t === 'say' ? [e.text] : e.t === 'choose' ? [`${e.title} ${e.rows.map((r) => `[${r.label}]`).join(' ')}`] : [])).join(' ');
};
const job = (sim: Sim, id: string) => tasks(sim).open.find((t) => t.id.startsWith(id));

describe('great beasts', () => {
  it('a dragon is not for a beginner: no blade, bow or magic of theirs brings one down, and a fire does not keep it off', () => {
    for (const kind of ['wyrm', 'redwyrm', 'palewyrm']) for (const arms of ['longsword', 'bow']) for (const seed of [1, 2]) {
      const sim = new Sim(content, { behaviours, seed });
      for (const it of ['bow', 'longsword', 'shield', 'mail']) sim.give(it);
      sim.give('potion', 4);
      sim.state.flags.light = 1e9;
      const h = of(kind);
      sim.enterRoom(cell(h, h.den), 20, 150, 'right');
      sim.p.weapon = arms;
      expect([sim.p.level, sim.p.maxHp]).toEqual([1, 40]);
      const it = sim.rs.actors.find((a) => a.ref === kind)!;
      brawl(sim, SURE, 1200);
      expect(it.hp / it.ai.max, `${kind}, ${arms}`).toBeGreaterThan(arms === 'bow' ? 0.999 : 0.8);
    }
    const [sim, def] = [game(), content.enemies.wyrm];
    expect(def.fearless).toBe(true);
    for (const skill of ['archery', 'sorcery'] as const) {
      const got = [5, 22, 50].map((lv) => ((sim.p.skills[skill].lv = lv), pierces(sim, def, skill === 'sorcery')));
      expect(got[0]).toBe(0);
      expect(got[1]).toBeGreaterThan(0);
      expect(got[2]).toBeGreaterThan(got[1] * 2);
    }
  });

  it('there is a good number of every kind, each in its own country and with room to lie', () => {
    for (const kind of Object.keys(D.beasts)) expect(hunts.filter((h) => h.kind === kind).length, kind).toBeGreaterThan(2);
    for (const h of hunts) {
      expect(h.cells.length).toBeGreaterThanOrEqual(4);
      expect(new Set(h.cells.map(String)).size).toBe(h.cells.length);
      expect(h.lost).toBeGreaterThan(0);
      expect(h.lost).toBeLessThan(h.den);
    }
  });

  it('there is a different dragon each way out: black to the south, red to the east, white to the west', () => {
    for (const h of hunts.filter((x) => x.kind.endsWith('wyrm'))) {
      const [x, y] = h.cells[h.den];
      expect(h.kind, h.id).toBe(Math.abs(x) < Math.abs(y) ? 'wyrm' : x > 0 ? 'redwyrm' : 'palewyrm');
    }
  });

  it('a dragon gives ground to breathe on somebody, who can get in under its chin', () => {
    for (const kind of ['wyrm', 'redwyrm', 'palewyrm']) {
      const breath = content.fight!.tempers[kind].moves.findIndex((m) => m.gap);
      const breathe = (stay: boolean): { hurt: boolean; back: number; faced: boolean } => {
        const h = of(kind);
        const sim = at(h.id);
        const a = sim.rs.actors.find((b) => b.ref === kind)!;
        [a.x, a.y, a.act, a.dir] = [200, 145, 'idle', 'left'];
        Object.assign(a.ai, { seen: 1, post: 0, atk: 1, mv: breath, cool: 0, t0: sim.state.tick });
        [sim.p.x, sim.p.y] = [120, 145];
        const [from, hp] = [a.x, sim.p.hp];
        let faced = true;
        for (let t = 0; t < 60 && a.ai.atk > 0; t++) {
          if (!stay) sim.p.x = a.x - 50;
          sim.step([]);
          faced &&= a.dir === 'left';
        }
        return { hurt: sim.p.hp < hp, back: a.x - from, faced };
      };
      expect(breathe(true), kind).toMatchObject({ hurt: true, faced: true });
      expect(breathe(false), kind).toMatchObject({ hurt: false, faced: true });
      expect(breathe(false).back, kind).toBeGreaterThan(6);
    }
  });

  it('leaves every place on the way open on every side it was', () => {
    for (const h of hunts.slice(0, 24)) for (const state of [2, 3]) for (const [k] of h.cells.entries()) {
      const sim = game();
      if (state) sim.state.flags[`hunt.${h.id}`] = state;
      sim.enterRoom(cell(h, k), 160, 150);
      const def = roomOf(content, cell(h, k))!;
      const seen = reachable(sim.scene(), Math.round(sim.p.x), Math.round(sim.p.y));
      expect(blockedEdges(seen, def.scene.walkTop, Object.keys(def.exits ?? {}).join('')), `${cell(h, k)} ${state}`).toEqual([]);
      for (const t of sim.things()) expect(canReach(seen, t.x, t.y, t.reach ?? 30), `${cell(h, k)} ${t.id}`).toBe(true);
    }
  });

  it('is followed by its prints, one button at a time, to where it sleeps', () => {
    for (const kind of Object.keys(D.beasts)) {
      const h = of(kind);
      const sim = at(cell(h, 0));
      expect(job(sim, 'hunt.')?.name).toBe(D.beasts[kind].name);
      for (let k = 0; k < h.den; k++) {
        expect(sim.state.room, kind).toBe(cell(h, k));
        for (const a of sim.rs.actors) if (hostile(sim, a)) a.act = 'dead';
        sim.rs.actors = [];
        expect(offered(sim).some((l) => l.startsWith('follow the tracks')), `${offered(sim)}`).toBe(true);
        expect(type(sim, 'look at the tracks').join(' ')).toContain(k === h.lost ? D.hunt.lost : `They go ${WAY[h.ways[k]]}`);
        if (k === h.lost) {
          expect(job(sim, 'hunt.')!.text).toBe(D.hunt.taskLost);
          expect(type(sim, 'follow the tracks').join(' ')).toContain(`It went ${WAY[h.ways[k]]}.`);
          expect(sim.state.room).toBe(cell(h, k));
        }
        // (Walked, as the button has it done; here, only that it is the right way.)
        type(sim, 'follow the tracks');
        expect(sim.state.flags.tracking).toBe(h.id);
        const [dx, dy] = [h.cells[k + 1][0] - h.cells[k][0], h.cells[k + 1][1] - h.cells[k][1]];
        for (let i = 0; i < 900 && sim.state.room === cell(h, k); i++) sim.step([{ t: 'move', dx, dy }]), sim.drain();
        sim.step([{ t: 'move', dx: 0, dy: 0 }]);
      }
      expect(sim.state.room, kind).toBe(h.id);
      expect(job(sim, 'hunt.')).toMatchObject({ text: D.hunt.taskDen, at: h.id });
      const beast = sim.rs.actors.find((a) => a.ref === kind)!;
      expect(sim.rs.actors.filter((a) => hostile(sim, a))).toEqual([beast]);
      expect(type(sim, 'look').join(' ')).toContain('asleep');
    }
  });

  it('runs when it is hurt, stands at bay, and leaves its head to whoever finishes it', () => {
    for (const kind of Object.keys(D.beasts)) {
      const h = of(kind);
      const sim = at(h.id);
      const beast = sim.rs.actors.find((a) => a.ref === kind)!;
      beast.hp = beast.ai.max! * 0.46;
      hitEnemy(sim, beast, beast.hp * 0.1, 'blade');
      expect(sim.state.flags[`hunt.${h.id}`], kind).toBe(2);
      expect(sim.rs.actors.some((a) => a.ref === kind)).toBe(false);
      expect(job(sim, 'hunt.')).toMatchObject({ at: cell(h, h.den + 1) });
      expect(offered(sim).some((l) => l.startsWith('follow the tracks')), `${offered(sim)}`).toBe(true);
      sim.enterRoom(cell(h, h.den + 1), 160, 150);
      const bay = sim.rs.actors.find((a) => a.ref === kind)!;
      expect(bay.hp).toBeLessThan(bay.ai.max! * 0.5);
      hitEnemy(sim, bay, bay.hp * 0.3, 'blade');
      expect(sim.rs.actors).toContain(bay);
      hitEnemy(sim, bay, 9999, 'blade');
      expect(sim.state.flags[`hunt.${h.id}`]).toBe(3);
      expect(sim.p.inv[D.beasts[kind].head]).toBe(1);
      expect(job(sim, 'hunt.')).toBeUndefined();
      newFeats(sim);
      expect(feats(sim).map((f) => f.id)).toContain('greatbeast');
      sim.enterRoom(h.id, 160, 150);
      expect(sim.rs.actors.some((a) => a.ref === kind)).toBe(false);
      expect(offered(sim)).not.toContain('follow the tracks');
    }
  });

  it('gets over it, left alone for long enough', () => {
    const h = of('boar');
    const sim = at(h.id);
    const beast = sim.rs.actors.find((a) => a.ref === 'boar')!;
    beast.hp = beast.ai.max! * 0.46;
      hitEnemy(sim, beast, beast.hp * 0.1, 'blade');
    sim.state.tick += DAY_LENGTH;
    sim.enterRoom(cell(h, 0), 160, 150);
    expect(sim.state.flags[`hunt.${h.id}`]).toBe(1);
    sim.enterRoom(h.id, 160, 150);
    const again = sim.rs.actors.find((a) => a.ref === 'boar')!;
    expect(again.hp).toBe(again.ai.max);
  });

  it('makes one good thing of each head, and each goes on a wall', () => {
    const heads = Object.values(D.beasts).map((b) => b.head);
    for (const head of heads) {
      expect(content.make!.recipes.some((r) => r.of[head]), head).toBe(true);
      expect(content.frontier!.home!.inside!.fixtures.some((f) => f.item === head), head).toBe(true);
      expect(content.frontier!.posts!.sells[head]).toBeGreaterThan(20);
    }
  });
});

describe('the carriers\' sledges', () => {
  it('there are shelters all over, each with somewhere to send a load, and room to walk past them', () => {
    expect(shelters.length).toBeGreaterThan(60);
    for (const s of shelters.slice(0, 40)) {
      const to = boundFor(content, s, 0);
      if (bandOf(content, ...s.at) < 5) expect(to, s.id).toBeTruthy();
      const sim = game(s.id, 160, 150);
      const def = roomOf(content, s.id)!;
      const seen = reachable(sim.scene(), Math.round(sim.p.x), Math.round(sim.p.y));
      expect(blockedEdges(seen, def.scene.walkTop, 'nsew'), s.id).toEqual([]);
      for (const t of sim.things()) expect(canReach(seen, t.x, t.y, t.reach ?? 30), `${s.id} ${t.id}`).toBe(true);
      expect(sim.rs.actors.some((a) => hostile(sim, a)), s.id).toBe(false);
    }
  });

  it('is taken up by a button, hauled, let go of, taken up again, and paid for at the other end', () => {
    const s = loadFrom('furs');
    const sim = at(s.id);
    expect(offered(sim)).toContain('see to the sledge');
    const menu = say(sim, 'see to the sledge');
    const to = boundFor(content, s, 0)!;
    expect(menu).toContain(to.name);
    expect(menu).toContain(`[${D.haul.take}]`);
    expect(say(sim, 'haul the sledge')).toContain(D.haul.taken);
    expect(sim.p.inv.sledge).toBe(1);
    expect(greatHands.drag!(sim)).toBeLessThan(2);
    expect(job(sim, 'haul.')).toMatchObject({ at: to.id });
    expect(offered(sim)).not.toContain('see to the sledge');
    sim.state.rooms.village ??= sim.rs;
    expect(journeyBar(sim, 'village')).toBe(D.haul.ride);
    say(sim, 'drop the rope');
    expect(sim.p.inv.sledge).toBeUndefined();
    expect(sim.pile('sledge')).toBeTruthy();
    expect(job(sim, 'haul.')).toMatchObject({ at: s.id });
    say(sim, 'take the sledge');
    expect(sim.p.inv.sledge).toBe(1);
    sim.enterRoom(to.id, 160, 150);
    expect(offered(sim)).toContain('ring the bell');
    const had = sim.p.gold;
    const pay = Number(sim.state.flags['haul.pay']);
    expect(say(sim, 'ring the bell')).toContain(`${pay} silver`);
    expect(sim.p.gold - had).toBe(pay);
    expect(sim.p.inv.sledge).toBeUndefined();
    expect(job(sim, 'haul.')).toBeUndefined();
    expect(sim.state.flags.hauled).toBe(1);
    // There is another from here, and in time one from there again.
    expect(offered(sim)).toContain('see to the sledge');
    sim.enterRoom(s.id, 160, 150);
    expect(offered(sim)).not.toContain('see to the sledge');
    sim.state.tick += DAY_LENGTH * 3;
    expect(offered(sim)).toContain('see to the sledge');
  });

  it('glass breaks as its hauler is hit, fish goes off, and iron is heavy', () => {
    const glass = at(loadFrom('glass').id);
    say(glass, 'haul the sledge');
    greatHands.struck!(glass);
    greatHands.struck!(glass);
    const pay = Number(glass.state.flags['haul.pay']);
    glass.enterRoom(String(glass.state.flags['haul.to']), 160, 150);
    expect(say(glass, 'ring the bell')).toContain(`${Math.round(pay * 0.6)} silver`);
    const fish = at(loadFrom('fish').id);
    say(fish, 'haul the sledge');
    const fresh = Number(fish.state.flags['haul.pay']);
    fish.state.tick += DAY_LENGTH * 2;
    fish.enterRoom(String(fish.state.flags['haul.to']), 160, 150);
    expect(say(fish, 'ring the bell')).toContain(`${Math.round(fresh * 0.5)} silver`);
    const iron = at(loadFrom('iron').id);
    say(iron, 'haul the sledge');
    expect(greatHands.drag!(iron)).toBe(2);
  });

  it('is waited for on the way, now and then, and never when fighting is gentle', () => {
    const met = (gentle: boolean): number => {
      let n = 0;
      for (let go = 0; go < 12; go++) {
        const s = loadFrom('furs');
        const sim = at(s.id);
        sim.state.flags.gentle = gentle;
        for (let i = 0; i < go * 7; i++) sim.rand();
        say(sim, 'haul the sledge');
        const [x, y] = s.at;
        for (let k = 2; k < 6; k++) if (roomOf(content, wildId(x, y + k))) sim.enterRoom(wildId(x, y + k), 160, 150);
        if (sim.state.flags['haul.trouble']) n++;
      }
      return n;
    };
    expect(met(false)).toBeGreaterThan(0);
    expect(met(true)).toBe(0);
  });

  it('opened, gives what is in it, and there is no other for days', () => {
    const s = loadFrom('furs');
    const sim = at(s.id);
    expect(say(sim, 'open the load')).toContain(D.haul.opened);
    expect(sim.p.inv.pelt).toBe(5);
    sim.enterRoom(loadFrom('iron').id, 160, 150);
    expect(offered(sim)).not.toContain('see to the sledge');
    expect(say(sim, 'see to the sledge')).toContain(D.haul.sulking);
    sim.state.tick += DAY_LENGTH * 6;
    expect(offered(sim)).toContain('see to the sledge');
  });

  it('one is out at a time, and it can be given up on', () => {
    const sim = at(loadFrom('furs').id);
    say(sim, 'haul the sledge');
    sim.enterRoom(loadFrom('iron').id, 160, 150);
    expect(say(sim, 'see to the sledge')).toContain(`[${D.haul.give}]`);
    say(sim, 'give up the other load');
    expect(sim.p.inv.sledge).toBeUndefined();
    expect(say(sim, 'haul the sledge')).toContain(D.haul.taken);
  });
});

describe('a pass taken back', () => {
  const near = (id: string): string => { const [x, y] = parseWild(id)!; return Math.abs(x) > Math.abs(y) ? wildId(x - 3 * Math.sign(x), y) : wildId(x, y - 3 * Math.sign(y)); };
  it('is seen by its smoke, some days after it was opened, and won back for good', () => {
    expect(passes.length).toBeGreaterThan(3);
    const id = passes[0];
    const sim = at(near(id));
    sim.state.flags[`pass.${id}`] = true;
    sim.enterRoom(near(id), 160, 150);
    expect(sim.state.flags[`fell.${id}`]).toBeUndefined();
    sim.state.tick += DAY_LENGTH * 4;
    sim.enterRoom(near(id), 160, 150);
    expect(sim.state.flags[`fell.${id}`]).toBe(1);
    expect(job(sim, 'fell.')).toMatchObject({ at: id });
    sim.enterRoom(id, 160, 140);
    const them = sim.rs.actors.filter((a) => hostile(sim, a));
    expect(them.length).toBeGreaterThan(1);
    expect(them.every((a) => a.id.includes(':fell'))).toBe(true);
    const had = sim.p.gold;
    for (const a of them) hitEnemy(sim, a, 9999, 'blade');
    expect(sim.state.flags[`fell.${id}`]).toBe(2);
    expect(sim.p.gold).toBeGreaterThan(had + 20);
    expect(job(sim, 'fell.')).toBeUndefined();
    expect(offered(sim)).not.toContain('empty the toll box');
    sim.state.tick += DAY_LENGTH * 2;
    expect(offered(sim)).toContain('empty the toll box');
    const then = sim.p.gold;
    say(sim, 'empty the toll box');
    expect(sim.p.gold - then).toBe(24);
    sim.state.tick += DAY_LENGTH * 9;
    for (let k = 0; k < 4; k++) sim.enterRoom(near(id), 160, 150);
    expect(sim.state.flags[`fell.${id}`]).toBe(2);
  });

  it('never happens when fighting is gentle, nor at a crossing somebody made', () => {
    const sim = at(near(passes[0]));
    sim.state.flags.gentle = true;
    sim.state.flags[`pass.${passes[0]}`] = true;
    for (let k = 0; k < 4; k++) (sim.state.tick += DAY_LENGTH * 3), sim.enterRoom(near(passes[0]), 160, 150);
    expect(sim.state.flags[`fell.${passes[0]}`]).toBeUndefined();
    for (const k of Object.keys(content.frontier!.marches!.crossings!)) expect(roomOf(content, `wild_${k.replace(',', '_')}`)!.spawns?.some((s) => s.id.includes(':fell'))).toBeFalsy();
  });
});

// (How strong a hero should be out there is what the fights are weighed against: tools/qa.)
it('nothing here is where a hero is not yet meant to be', () => {
  for (const h of hunts) expect(fitFor(content, ...h.cells[h.den])).toBeGreaterThan(0);
});

describe('the head of something great', () => {
  it('is seen for what it is wherever it is carried', () => {
    const sim = game('inn', 160, 140);
    sim.give('wyrmhead');
    sim.enterRoom('village', 160, 150);
    expect(type(sim, 'show them the head').join(' ')).toMatch(/teeth|touch|rest of it/);
    const camp = Object.keys(content.frontier!.grid).length && game('wild_3_0', 40, 150);
    if (!camp) return;
    const a = (camp as unknown as { makeActor(...x: unknown[]): ActorState }).makeActor('dyn:t0', 'enemy', 'bandit', 230, 140, 'left', 40);
    a.ai.post = 60;
    [a.ai.px, a.ai.py] = [230, 140];
    camp.rs.actors = [a];
    camp.give('wyrmhead');
    expect(type(camp, 'show them the dragon\'s head').join(' ')).toMatch(/You hold it up/);
    expect(a.ai.yield > 0 || a.ai.bolt > 0 || a.ai.nv < 4).toBe(true);
  });
  it('is not taken off two kinds of beast in the same words', () => {
    const { beasts, hunt } = content.frontier!.jobs!;
    const said = (k: string): string[] => Object.values(beasts).map((b) => b.says?.[k] ?? hunt[k]);
    expect(new Set(said('stirs')).size).toBeGreaterThanOrEqual(5);
    expect(new Set(said('runs')).size).toBeGreaterThanOrEqual(5);
  });
});

describe('a great beast at the end of its way', () => {
  it('can be let alone, and lets whoever did that alone', () => {
    const h = hunts.find((x) => x.kind === 'lion')!;
    const sim = game(cell(h, h.den + 1), 30, 150);
    sim.state.flags[`hunt.${h.id}`] = 2;
    sim.state.flags[`hunt.${h.id}.at`] = 0;
    sim.enterRoom(cell(h, h.den + 1), 30, 150);
    expect(sim.rs.actors.some((a) => a.ref === 'lion')).toBe(true);
    expect(type(sim, 'let it go').join(' ')).toMatch(/head down on the snow/);
    for (let i = 0; i < 200; i++) sim.step([]);
    expect(sim.p.hp).toBe(sim.p.maxHp);
  });
});
