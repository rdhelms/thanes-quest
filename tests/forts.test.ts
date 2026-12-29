// The forts of the far country, inside: a room at a time, by night, over the wall, or paid for; and what
// it is to have one.

import { describe, expect, it } from 'vitest';
import './whole';
import { hostile } from '../src/engine/combat';
import { cleared } from '../src/engine/foes';
import { bandOf, cellOf, roomOf, wildId } from '../src/engine/frontier';
import { keepId } from '../src/engine/forts';
import { greatAt, greatHands, greatSpot, type Great } from '../src/engine/greats';
import { all } from '../src/engine/rules';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { canReach, reachable } from '../src/engine/walk';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, offered, played, type } from './helpers';

const D = content.frontier!.forts!;
const W = D.words;
const PARTS = ['guard', 'hall', 'store', 'top'] as const;
const forts = ((): Great[] => {
  const out: Great[] = [];
  for (let y = -40; y <= 40; y++) for (let x = -40; x <= 40; x++) { const g = greatAt(content, x, y); if (g?.def.held) out.push(g); }
  return out;
})();
const near = forts.find((g) => bandOf(content, g.X, g.Y) === 1)!;
const far = forts.find((g) => bandOf(content, g.X, g.Y) === 3 && !g.def.keepers)!;
const dead = forts.find((g) => g.def.keepers === 'dead')!;
const den = forts.find((g) => g.def.keepers === 'beasts')!;
const K = D.keepers;
const yard = (g: Great): string => wildId(g.X, g.Y);
const room = (g: Great, part: (typeof PARTS)[number]): string => keepId(g.X, g.Y, part);
const foes = (sim: Sim) => sim.rs.actors.filter((a) => hostile(sim, a));
const DAY = Math.round(DAY_LENGTH * 0.3);
const NIGHT = Math.round(DAY_LENGTH * 0.72);

function at(id: string, tick = DAY): Sim {
  const sim = game();
  sim.state.flags['sky.is'] = 'clear';
  sim.state.tick = tick;
  sim.p.gold = 2000;
  sim.enterRoom(id, 160, 150);
  sim.drain();
  return sim;
}
function clear(sim: Sim): string {
  for (const a of foes(sim)) (a.act = 'dead'), sim.rs.dead.push(a.id);
  cleared(sim);
  return sim.drain().map((e) => ('text' in e ? e.text : '')).join(' ');
}
const say = (sim: Sim, line: string): string => type(sim, line).join(' ');

describe('forts', () => {
  it('have four rooms behind every gate, that can be got round', () => {
    expect(forts.length).toBeGreaterThan(8);
    for (const g of forts) {
      expect(roomOf(content, yard(g))!.doors!.some((d) => d.to === room(g, 'guard')), g.name).toBe(true);
      for (const part of PARTS) {
        const def = roomOf(content, room(g, part))!;
        expect(cellOf(content, def.id)).toEqual([g.X, g.Y]);
        const sim = at(def.id);
        const stands = def.doors!.map((d) => [(d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2]);
        // From wherever anybody comes in, to every way out and everything there is to use.
        for (const p of PARTS) for (const d of (roomOf(content, room(g, p))!.doors ?? []).filter((q) => q.to === def.id)) {
          sim.p.x = d.x; sim.p.y = d.y;
          expect(sim.scene().blocked(d.x, d.y), `${def.id} from ${p}`).toBe(false);
          const seen = reachable(sim.scene(), d.x, d.y);
          for (const [k, [x, y]] of stands.entries()) if (all(sim, def.doors![k].if)) expect(canReach(seen, x, y, 8), `${def.id} from ${p} to ${def.doors![k].to}`).toBe(true);
          for (const t of def.things!.filter((q) => q.reach! < 400 && all(sim, q.if))) expect(canReach(seen, t.x, t.y, t.reach! - 4), `${def.id} ${t.id}`).toBe(true);
        }
        for (const s of def.spawns ?? []) expect(sim.scene().blocked(s.x, s.y), `${s.id} ${s.x},${s.y}`).toBe(false);
      }
    }
  });

  it('are taken a room at a time', () => {
    const sim = at(yard(far));
    expect(foes(sim).length).toBeGreaterThan(1);
    expect(clear(sim)).toContain(W.yardLeft);
    expect(sim.state.flags[`fort.${yard(far)}`]).toBeFalsy();
    played(sim, 'go in at the gate', () => sim.state.room === room(far, 'guard'));
    expect(sim.state.room).toBe(room(far, 'guard'));
    expect(foes(sim)).toHaveLength(2);
    clear(sim);
    played(sim, 'go into the hall', () => sim.state.room === room(far, 'hall'));
    expect(foes(sim)).toHaveLength(2);
    const said = clear(sim);
    expect(said).toContain(W.taken);
    expect(sim.state.flags['forts.taken']).toBe(true);
    // (Whoever was up the tower has gone with the rest.)
    const silver = sim.p.gold;
    played(sim, 'go into the strongroom', () => sim.state.room === room(far, 'store'));
    expect(offered(sim)).toContain('open the box');
    expect(played(sim, 'open the box', () => !!sim.state.flags[`great.${yard(far)}`])).toContain(W.boxTake);
    expect(sim.p.gold).toBeGreaterThan(silver);
    expect(say(sim, 'open the box')).toContain(W.boxEmpty);
    played(sim, 'go into the hall', () => sim.state.room === room(far, 'hall'));
    played(sim, 'go back to the guardroom', () => sim.state.room === room(far, 'guard'));
    played(sim, 'climb the stair', () => sim.state.room === room(far, 'top'));
    expect(foes(sim)).toHaveLength(0);
    expect(say(sim, 'look out over the country')).toContain(W.view);
    expect(sim.state.flags[`spy.${yard(far)}`]).toBeTruthy();
    played(sim, 'go down', () => sim.state.room === room(far, 'guard'));
    played(sim, 'go out', () => sim.state.room === yard(far));
    expect(sim.state.room).toBe(yard(far));
  });

  it('can be walked into by night past whoever has the gate, from either side, and nobody asks if it is meant', () => {
    for (const [X, Y] of [[8, -5], [-12, -10], [-20, 1], [-16, 16]])
      for (const x of [30, 290]) {
        const sim = at(wildId(X, Y), NIGHT);
        [sim.p.x, sim.p.y] = [x, 165];
        expect(say(sim, 'look'), `${X},${Y}`).toContain(W.nightYard);
        const said = played(sim, 'go in at the gate', () => sim.state.room === keepId(X, Y, 'guard'));
        expect(sim.state.room, `${X},${Y} from ${x}: ${said}`).toBe(keepId(X, Y, 'guard'));
      }
  });

  it('can be robbed by night, with the key off the belt of the chief', () => {
    const sim = at(room(far, 'guard'), NIGHT);
    expect(foes(sim).every((a) => a.act === 'sit')).toBe(true);
    expect(say(sim, 'look')).toContain(W.nightGuard);
    sim.enterRoom(room(far, 'hall'), 160, 150);
    const hall = roomOf(content, room(far, 'guard'))!.doors!.find((d) => d.to === room(far, 'hall'))!;
    [sim.p.x, sim.p.y] = [hall.x, hall.y];
    sim.drain();
    expect(offered(sim)).toContain('take the key');
    played(sim, 'take the key', () => !!sim.state.flags[`fort.${yard(far)}.key`]);
    expect(sim.state.flags[`fort.${yard(far)}.key`]).toBe(true);
    expect(foes(sim).every((a) => a.ai.post > 0)).toBe(true);
    played(sim, 'go into the strongroom', () => sim.state.room === room(far, 'store'));
    expect(sim.state.room).toBe(room(far, 'store'));
    played(sim, 'open the box', () => !!sim.state.flags[`great.${yard(far)}`]);
    expect(sim.state.flags['forts.burgled']).toBe(true);
    expect(sim.state.flags[`fort.${yard(far)}`]).toBeFalsy();
    expect(foes(sim)).toHaveLength(0);
    // By day the chief is awake, and would notice.
    const day = at(room(far, 'hall'));
    expect(say(day, 'take the key')).toContain(W.keyNo);
  });

  it('have a back way in, and a box that cannot be broken quietly', () => {
    const sim = at(yard(far), NIGHT);
    const [gx, gy] = greatSpot(far);
    [sim.p.x, sim.p.y] = [gx + 62, gy + 16];
    played(sim, 'climb the broken wall', () => sim.state.room === room(far, 'store'));
    expect(sim.state.room).toBe(room(far, 'store'));
    let shut = '';
    shut = played(sim, 'go into the hall', () => shut.length > 0);
    expect(shut).toContain(W.storeShut);
    const box = sim.things().find((t) => t.id === 'box')!;
    [sim.p.x, sim.p.y] = [box.x, box.y + 10];
    expect(say(sim, 'open the box')).toBe(W.boxLocked);
    expect(say(sim, 'break the box open')).toContain(W.boxBreak);
    expect(foes(sim)).toHaveLength(2);
    // Out over the wall, and back: they are in there now, and not in the hall.
    sim.enterRoom(room(far, 'hall'), 160, 150);
    expect(foes(sim)).toHaveLength(0);
    sim.enterRoom(room(far, 'store'), 160, 150);
    expect(foes(sim)).toHaveLength(2);
    expect(clear(sim)).toContain(W.takenStore);
    expect(sim.state.flags[`fort.${yard(far)}`]).toBe(true);
  });

  it('can be bought off whoever has them', () => {
    const sim = at(room(near, 'hall'));
    expect(offered(sim)).toContain(W.payTry);
    sim.p.gold = 5;
    expect(say(sim, W.payTry)).toContain('200 silver');
    sim.p.gold = 500;
    // The price is named, and there is a yes to be said to it: nothing is taken for asking.
    for (const line of [W.payTry, 'how much to leave?', 'pay the chief 20 silver']) {
      sim.step([{ t: 'say', line }]);
      const asked = sim.drain().find((e) => e.t === 'choose');
      expect(asked?.t === 'choose' && asked.title, line).toContain('200 silver');
      expect(sim.p.gold).toBe(500);
      if (asked?.t === 'choose' && line === W.payTry) expect(asked.rows![0].line).toBe('pay the chief 200 silver');
    }
    expect(say(sim, 'pay the chief 200 silver')).toContain('counts it twice');
    expect(sim.p.gold).toBe(300);
    expect(foes(sim)).toHaveLength(0);
    sim.enterRoom(room(near, 'store'), 160, 140);
    const box = sim.things().find((t) => t.id === 'box')!;
    [sim.p.x, sim.p.y] = [box.x, box.y + 10];
    expect(say(sim, 'open the box')).toContain(W.boxLeft);
    expect(sim.p.gold).toBe(300);
    expect(at(yard(near)).rs.actors.length).toBeGreaterThan(0);
  });

  it('are worth having: a bed, a box, and hands that keep the country quiet', () => {
    const sim = at(room(near, 'hall'));
    clear(sim);
    sim.p.hp = 5;
    expect(say(sim, 'sleep')).toBe(W.sleepDay);
    expect(sim.p.hp).toBe(sim.p.maxHp);
    expect(say(sim, 'hire a hand')).toBe(W.hireFirst);
    say(sim, 'claim the fort');
    expect(sim.state.flags[`post.${yard(near)}`]).toBeTruthy();
    const silver = sim.p.gold;
    for (const [k, cost] of D.hire.entries()) {
      const was = sim.p.gold;
      expect(say(sim, 'take on a hand')).toContain(D.hired[k]);
      expect(sim.p.gold).toBe(was - cost);
    }
    expect(silver - sim.p.gold).toBe(1200);
    expect(say(sim, 'take on a hand')).toBe(W.hireFull);
    // They put something by; and it is there to be taken out of the box, with whatever else is kept in it.
    sim.state.flags[`great.${yard(near)}`] = true;
    sim.state.tick += DAY_LENGTH * 5;
    sim.enterRoom(room(near, 'store'), 160, 140);
    expect(Object.values(sim.rs.stored!).reduce((a, b) => a + b, 0)).toBe(12);
    const kept = Object.keys(sim.rs.stored!)[0];
    const box = sim.things().find((t) => t.store)!;
    [sim.p.x, sim.p.y] = [box.x, box.y + 10];
    expect(say(sim, 'open chest')).toContain(sim.named(kept, sim.rs.stored![kept]).split(' ').pop()!);
    // Nothing hunts for five places round.
    const near5 = (dx: number): boolean => { sim.enterRoom(wildId(near.X + dx, near.Y), 160, 140); return !!greatHands.calm!(sim); };
    expect(near5(5)).toBe(true);
    expect(near5(7)).toBe(false);
  });

  it('are not all built alike, nor held alike', () => {
    const close = forts.filter((g) => bandOf(content, g.X, g.Y) <= 3);
    expect(new Set(close.map((g) => g.def.shape ?? g.id)).size).toBe(4);
    expect(new Set(close.map((g) => g.def.keepers)).size).toBe(3);
    for (const g of forts) {
      const kinds = (['guard', 'hall'] as const).flatMap((p) => roomOf(content, room(g, p))!.spawns!).concat(roomOf(content, yard(g))!.spawns!).map((s) => content.enemies[s.kind]).filter((e) => e.ai !== 'prey');
      expect(kinds.length, g.name).toBeGreaterThan(2);
      for (const e of kinds) expect(!!e.undead ? 'dead' : e.spec.body && e.spec.body !== 'human' ? 'beasts' : undefined, `${g.name} ${e.id}`).toBe(g.def.keepers);
      for (const s of roomOf(content, yard(g))!.spawns!.filter((q) => content.enemies[q.kind].ai !== 'prey')) expect(s.post, g.name).toBeTruthy();
    }
  });

  it('of the dead watch are not to be bought, nor caught asleep, and can be relieved', () => {
    const sim = at(room(dead, 'guard'), NIGHT);
    expect(foes(sim).some((a) => a.act === 'sit')).toBe(false);
    expect(say(sim, 'relieve the watch')).toBe(K.dead.words.boardFar);
    sim.enterRoom(room(dead, 'hall'), 160, 150);
    expect(say(sim, 'pay the chief to go')).toBe(K.dead.words.payNone);
    expect(say(sim, 'take the key')).toBe(K.dead.words.keyNo);
    expect(say(sim, 'relieve them')).toBe(K.dead.words.boardHint);
    const door = roomOf(content, room(dead, 'guard'))!.doors!.find((d) => d.to === room(dead, 'hall'))!;
    [sim.p.x, sim.p.y] = [door.x, door.y];
    expect(offered(sim)).toContain(W.boardRead);
    expect(say(sim, W.boardRead)).toBe(K.dead.words.board);
    expect(offered(sim)).toContain(W.boardSign);
    expect(played(sim, W.boardSign, () => !!sim.state.flags[`fort.${yard(dead)}`])).toContain('Fire\'s laid');
    expect(foes(sim)).toHaveLength(0);
    for (const part of PARTS) sim.enterRoom(room(dead, part), 160, 140), expect(foes(sim), part).toHaveLength(0);
    sim.enterRoom(room(dead, 'store'), 160, 140);
    played(sim, 'open the box', () => !!sim.state.flags[`great.${yard(dead)}`]);
    expect(sim.state.flags[`great.${yard(dead)}`]).toBe(true);
    // Once the dead walk no longer, there is nobody to relieve.
    const after = game();
    after.state.flags['winter.broken'] = true;
    after.enterRoom(room(dead, 'hall'), 160, 150);
    expect(after.state.flags[`fort.${yard(dead)}`]).toBe(true);
    // Dazzled, the serjeant does not see whose hand it is.
    const two = at(room(dead, 'hall'));
    const him = foes(two).find((a) => a.id.endsWith(':0'))!;
    him.ai.averted = 300;
    [two.p.x, two.p.y] = [him.x - 30, him.y + 2];
    expect(say(two, 'take the key')).toBe(K.dead.words.keyTake);
  });

  it('with a den in them can be emptied with meat, or gone through while whatever lives there is out', () => {
    const sim = at(room(den, 'hall'));
    expect(foes(sim)).toHaveLength(1);
    expect(say(sim, 'take the key')).toBe(K.beasts.words.keyNo);
    expect(say(sim, 'pay the chief to go')).toBe(K.beasts.words.payNone);
    sim.give('venison');
    say(sim, 'throw the meat to the bear');
    expect(foes(sim)).toHaveLength(0);
    expect(sim.p.inv.venison ?? 0).toBe(0);
    expect(sim.state.flags[`fort.${yard(den)}`]).toBeFalsy();
    expect(offered(sim)).toContain('take the key');
    played(sim, 'take the key', () => !!sim.state.flags[`fort.${yard(den)}.key`]);
    expect(offered(sim)).not.toContain('take the key');
    // It is back the day after.
    sim.state.tick += DAY_LENGTH;
    sim.enterRoom(room(den, 'guard'), 160, 150), sim.enterRoom(room(den, 'hall'), 160, 150);
    expect(foes(sim)).toHaveLength(1);
    // By night nothing is at home, and a noise brings nobody.
    const night = at(yard(den), NIGHT);
    expect(foes(night)).toHaveLength(0);
    expect(say(night, 'look')).toContain(K.beasts.words.nightYard);
    night.enterRoom(room(den, 'store'), 160, 140);
    const box = night.things().find((t) => t.id === 'box')!;
    [night.p.x, night.p.y] = [box.x, box.y + 10];
    say(night, 'break the box open');
    expect(foes(night)).toHaveLength(0);
    expect(night.state.flags['forts.burgled']).toBeFalsy();
    // By day it does, and over the wall, since they have no use for a key.
    const day = at(room(den, 'store'));
    [day.p.x, day.p.y] = [box.x, box.y + 10];
    say(day, 'break the box open');
    expect(foes(day)).toHaveLength(1);
    let shut = '';
    shut = played(day, 'go into the hall', () => shut.length > 0);
    expect(day.state.room).toBe(room(den, 'store'));
  });

  it('that were won before there was any inside to them stay won', () => {
    const sim = game();
    sim.state.flags[`fort.${yard(far)}`] = true;
    sim.state.flags[`great.${yard(far)}`] = true;
    for (const part of PARTS) { sim.enterRoom(room(far, part), 160, 140); expect(foes(sim)).toHaveLength(0); }
    // And a game saved inside one is still there.
    const back = new Sim(content, { behaviours });
    back.adopt(JSON.parse(JSON.stringify(sim.state)));
    expect(back.state.room).toBe(room(far, 'top'));
  });
});
