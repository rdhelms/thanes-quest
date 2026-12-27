// The cold out in the country: something a player notices, plans round and beats, never a sudden
// death and never a meter to babysit. What the game says about it must be true: it falls faster at
// night and in the open, comes back under a roof, at home and by a fire; a fire can be made with
// the buttons alone; ISKA and SOL do to warmth what they are said to do; and a newcomer walking
// south to the Giant's Table is never stopped by it.

import { describe, expect, it } from 'vitest';
import { deadwood, bite, camp, coldOn, fireNear, stage, warmth } from '../src/engine/cold';
import { edge } from '../src/engine/combat';
import { cellOf, depthOf, edgeOf, isPass, kindAt, placeAt, roomOf, wildId } from '../src/engine/frontier';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { DAY_LENGTH, type Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { game, offered, played, type, walk } from './helpers';

const DAY = DAY_LENGTH * 3 + 0.12 * DAY_LENGTH;
const NIGHT = DAY_LENGTH * 3 + 0.66 * DAY_LENGTH;

/** The nearest screen of a kind of country, with or without wood standing in it, and nothing living there by day. */
function screen(kind: string, wood: boolean, min = 2): string {
  for (let r = min; r < 17; r++)
    for (let x = -r; x <= r; x++)
      for (let y = -r; y <= r; y++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== r || kindAt(content, x, y) !== kind || depthOf(content, x, y) < 1) continue;
        const def = roomOf(content, wildId(x, y))!;
        const trees = def.scene.props.some((p) => !!content.cold!.wood[p.t]);
        if (trees === wood && !(def.spawns ?? []).some((s) => s.when !== 'night' && !content.enemies[s.kind]?.undead)) return def.id;
      }
  throw new Error(`no ${kind} screen`);
}

/** A Thane with Halla's flint, out in a screen, at an hour. */
function out(room: string, when = DAY, warm = 100): Sim {
  const sim = game();
  sim.state.tick = when;
  sim.give('flint');
  sim.enterRoom(room, 160, 150);
  sim.rs.actors = [];
  sim.p.warm = warm;
  sim.step();
  sim.drain();
  return sim;
}

/** Let the world run, standing still. */
function stand(sim: Sim, ticks: number): void {
  for (let i = 0; i < ticks; i++) sim.step();
}

const PINES = screen('pines', true);
const OPEN = screen('open', false);

describe('the cold', () => {
  it('gets in out in the country, faster at night and where nothing breaks the wind', () => {
    const day = out(PINES);
    stand(day, 400);
    expect(warmth(day)).toBeLessThan(100);
    const night = out(PINES, NIGHT);
    stand(night, 400);
    expect(warmth(night)).toBeLessThan(warmth(day));
    // An open fell lets more of it through than a pinewood.
    expect(bite(out(OPEN))).toBeGreaterThan(bite(out(PINES)));
    // Further out, the wind (drawn driving the snow) blows harder, and bites harder.
    const far = screen('open', false, 16);
    expect(bite(out(far))).toBeGreaterThan(bite(out(OPEN)));
  });

  it('comes back at home, under a roof, by a fire, and at the warm stone under the Giant\'s Table', () => {
    for (const [room, x, y] of [['village', 160, 150], ['inn', 160, 150], ['dolmen', 160, 150]] as const) {
      const sim = out(room, DAY, 40);
      stand(sim, 200);
      expect(warmth(sim), room).toBeGreaterThan(40);
      void x, void y;
    }
  });

  it('does not bite at all when fights are gentle, nor once the winter has broken', () => {
    const gentle = out(OPEN, NIGHT);
    gentle.state.flags.gentle = true;
    stand(gentle, 2000);
    expect(coldOn(gentle)).toBe(false);
    expect(warmth(gentle)).toBe(100);
    expect(stage(gentle)).toBe(0);
    const thaw = out(OPEN, NIGHT);
    thaw.state.flags['winter.broken'] = true;
    stand(thaw, 2000);
    expect(warmth(thaw)).toBe(100);
  });

  it('costs what can be seen, says so as it comes, and never a life', () => {
    const sim = out(OPEN, NIGHT, 61);
    const blow = edge(sim);
    let said = '';
    for (let i = 0; i < 6000 && stage(sim) < 3; i++) {
      sim.step();
      said += sim.drain().map((e) => (e.t === 'note' ? e.text : '')).join(' ');
    }
    expect(stage(sim)).toBe(3);
    // Each stage was said, the first time with what mends it.
    expect(said).toContain('A fire would see it off');
    expect(said).toContain('you cannot step out');
    expect(said).toContain('It will only leave you nothing to fight with');
    expect(edge(sim)).toBeLessThan(blow);
    // Left out in it all night, nobody dies of it.
    stand(sim, 4000);
    expect(sim.p.dead).toBe(false);
    expect(sim.p.hp).toBe(sim.p.maxHp);
    // And the line under the typing line says it, as it says a ward.
    expect(type(sim, 'how cold am i')[0]).toContain('Numb');
  });

  it('is beaten with the buttons alone: a fire made, sat by, and slept by till morning', () => {
    const sim = out(PINES, NIGHT, 50);
    expect(offered(sim)).toContain('light hearth');
    played(sim, 'light hearth', () => fireNear(sim));
    expect(camp(sim)?.room).toBe(PINES);
    expect(sim.scene().flames.length).toBeGreaterThan(0);
    // An armful is taken on for somewhere with no trees.
    expect(sim.p.inv.firewood).toBe(1);
    expect(offered(sim)).toContain('sleep');
    sim.p.hp = 10;
    const said = played(sim, 'sleep', () => sim.daylight() > 0.5);
    expect(said).toContain('warm through');
    expect(sim.p.hp).toBe(sim.p.maxHp);
    expect(warmth(sim)).toBe(100);
    // It burns down to ash in the morning, and the ashes stay where it was made.
    stand(sim, 400);
    expect(camp(sim)).toBeNull();
    sim.enterRoom(OPEN, 160, 150);
    sim.enterRoom(PINES, 160, 150);
    expect(type(sim, 'look at the ashes')[0]).toContain('You were here');
  });

  it('wants wood: carried where there are no trees', () => {
    const bare = out(OPEN, DAY, 40);
    expect(offered(bare)).not.toContain('light hearth');
    expect(type(bare, 'make a fire')[0]).toContain('nothing here that would burn');
    bare.give('firewood');
    expect(offered(bare)).toContain('light hearth');
    expect(type(bare, 'make camp')[0]).toContain('the wood you carried here');
    expect(bare.p.inv.firewood ?? 0).toBe(0);
    expect(fireNear(bare)).toBe(true);
    // And in a wood, it can be gathered by asking.
    const wood = out(PINES);
    expect(type(wood, 'gather wood')[0]).toContain('an armful');
    expect(wood.p.inv.firewood).toBe(1);
  });

  it('has only so much dead wood under the trees of a place, which takes time to get together and time to come back', () => {
    const sim = out(PINES);
    const [there, tick, key] = [deadwood(sim), sim.state.tick, sim.sceneKey()];
    expect(there).toBeGreaterThan(1);
    let got = 0;
    for (let i = 0; i < there + 3; i++) {
      type(sim, 'gather wood');
      got += sim.p.inv.firewood ?? 0;
      // Putting it down and picking it up again makes no more of it.
      type(sim, 'drop the wood');
      type(sim, 'take wood');
      sim.p.inv.firewood = 0;
    }
    expect(got).toBe(there);
    expect(sim.state.tick - tick).toBeGreaterThanOrEqual(there * 100);
    expect(sim.sceneKey()).not.toBe(key);
    expect(type(sim, 'gather wood')[0]).toContain('no more dead wood');
    // With none left, and none carried, there is no fire to be made here either.
    expect(type(sim, 'make a fire')[0]).toContain('no more dead wood');
    // A hatchet finds what died standing, two armfuls at a time.
    sim.p.inv.hatchet = 1;
    expect(type(sim, 'gather wood')[0]).toContain('two armfuls');
    expect(sim.p.inv.firewood).toBe(2);
    expect(type(sim, 'gather wood')[0]).toContain('no more dead wood');
    sim.p.inv.hatchet = 0;
    sim.state.tick += 20 * 9600;
    expect(deadwood(sim)).toBe(there);
  });

  it('answers the words and spells as they are said to work', () => {
    // ISKA: the warmth goes out of whoever said it, and a fire beside them lies down flat, and gives
    // nothing while the word holds; then it gets up again.
    const sim = out(PINES, DAY, 80);
    sim.teach('word:iska');
    type(sim, 'make a fire');
    expect(fireNear(sim)).toBe(true);
    type(sim, 'iska');
    expect(warmth(sim)).toBeLessThan(80);
    expect(fireNear(sim)).toBe(false);
    expect(camp(sim)).not.toBeNull();
    stand(sim, 220);
    expect(fireNear(sim)).toBe(true);
    // SOL: for a moment it is noon, and noon is warm.
    const sol = out(OPEN, NIGHT, 30);
    sol.teach('word:sol');
    type(sol, 'sol');
    expect(warmth(sol)).toBeGreaterThan(50);
    // The Flame spell lights a fire where there is wood, with no flint at all.
    const flame = out(PINES, DAY, 50);
    flame.lose('flint');
    flame.teach('flame');
    type(flame, 'cast flame');
    expect(fireNear(flame)).toBe(true);
    // Runa's tonic puts back what the cold takes out, and it stays put back a while.
    const tonic = out(OPEN, NIGHT, 20);
    tonic.give('tonic');
    type(tonic, 'drink tonic');
    stand(tonic, 600);
    expect(warmth(tonic)).toBe(100);
  });

  it('is kept off by what is worn, over whatever else is', () => {
    const bare = out(OPEN, NIGHT);
    const dressed = out(OPEN, NIGHT);
    dressed.give('bearcloak');
    dressed.give('pelt');
    expect(type(dressed, 'wear pelt')[0]).toContain('keeps some of the wind out');
    expect(dressed.p.armor).toBe('bearcloak');
    expect(dressed.p.wrap).toBe('pelt');
    expect(bite(dressed)).toBeLessThan(bite(bare) * 0.4);
    // However it is put.
    for (const line of ['put on the muffler', 'don muffler', 'wrap yourself in the muffler']) {
      const sim = out(OPEN, NIGHT);
      sim.give('muffler');
      expect(type(sim, line)[0], line).toContain('round your neck');
      expect(sim.p.gear?.neck, line).toBe('muffler');
      // A cloak goes on over it, and neither takes the other off.
      sim.give('oldcloak');
      expect(type(sim, 'wear cloak').join(' '), line).not.toContain('comes off');
      expect(sim.wearing(), line).toEqual(expect.arrayContaining(['muffler', 'oldcloak']));
      sim.give('pelt');
      expect(type(sim, 'wear pelt').join(' '), line).toContain('grey wool cloak comes off');
    }
    expect(type(out(OPEN, NIGHT), 'wrap up')[0]).toContain('back to the wind');
  });

  it('can be met by typing in a good many ways', () => {
    const sim = out(OPEN, NIGHT, 40);
    expect(type(sim, 'rub my hands')[0]).toContain('It helps, for a while');
    expect(warmth(sim)).toBeGreaterThan(40);
    expect(type(sim, 'stamp my feet')[0]).toContain('helps less');
    expect(type(sim, 'huddle')[0]).toContain('back to the wind');
    expect(type(sim, 'am i cold')[0]).toContain('Chilled');
    // People say how they keep warm, each in their own way.
    for (const who of ['brekka', 'ivar', 'runa', 'halla', 'toke', 'odd', 'fenn', 'gorm', 'tova']) expect(content.chars[who].topics?.warmth, who).toBeTruthy();
  });

  it('is spared in the places past the gate, where a story is being told', () => {
    for (const room of ['oldroad', 'windend', 'hanging', 'hollow']) {
      const sim = out(room, NIGHT, 50);
      stand(sim, 400);
      expect(warmth(sim), room).toBe(50);
    }
  });

  // A newcomer walks from the valley's mouth to the Giant's Table through each pass in the first
  // wall, by taps at the far edge of each screen as a phone player walks, by day and by night. The
  // cold must be felt by night and never stop them: they arrive, alive, no worse than chilled.
  it('never stops a newcomer walking to the Giant\'s Table, by day or by night, in any weather', () => {
    const from: [number, number] = [0, 2];
    const to = content.frontier!.grid.dolmen;
    const ring = content.frontier!.marches!.rings[0];
    const passes: [number, number][] = [];
    for (let x = -ring; x <= ring; x++) if (isPass(content, x, ring)) passes.push([x, ring]);
    expect(passes.length).toBeGreaterThan(0);
    const STEP: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
    const key = (c: [number, number]): string => c.join(',');
    const path = (pass: [number, number]): [number, number][] => {
      const prev = new Map<string, string>([[key(from), '']]);
      const queue: [number, number][] = [from];
      while (queue.length) {
        const c = queue.shift()!;
        if (key(c) === key(to)) break;
        for (const [side, [dx, dy]] of Object.entries(STEP)) {
          const n: [number, number] = [c[0] + dx, c[1] + dy];
          if (prev.has(key(n)) || Math.abs(n[0]) > ring + 2 || n[1] < 2 || n[1] > to[1] + 1) continue;
          const e = edgeOf(content, c[0], c[1], side as 'n');
          if (e === 'wall' || (e === 'pass' && key(c) !== key(pass) && key(n) !== key(pass))) continue;
          prev.set(key(n), key(c));
          queue.push(n);
        }
      }
      const cells: [number, number][] = [];
      for (let k = key(to); k; k = prev.get(k) ?? '') cells.unshift(k.split(',').map(Number) as [number, number]);
      return cells;
    };
    // In the game's own weather, and in the worst there is: a blizzard, heavy snow, a fog.
    for (const sky of ['own', 'blizzard', 'heavy', 'fog'])
    for (const pass of passes)
      for (const when of [DAY, NIGHT - 0.04 * DAY_LENGTH])
        for (const gentle of [false, true]) {
          if (gentle && sky !== 'own') continue;
          const label = `${sky} ${key(pass)} ${when === DAY ? 'day' : 'night'} ${gentle ? 'gentle' : 'fair'}`;
          const mem = new Map<string, string>();
          const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
          shell.startHint = '';
          const sim = shell.sim;
          sim.state.tick = when;
          if (gentle) sim.state.flags.gentle = true;
          if (sky !== 'own') sim.state.flags['sky.is'] = sky;
          sim.state.flags[`pass.${placeAt(content, ...pass)}`] = true;
          sim.enterRoom(placeAt(content, ...from), 160, 150);
          shell.modals = [];
          let worst = 0;
          let low = 100;
          const cells = path(pass);
          for (let i = 1; i < cells.length && !sim.p.dead; i++) {
            const [fx, fy] = cellOf(content, sim.state.room)!;
            const [tx, ty] = cells[i];
            const side = tx > fx ? 'e' : tx < fx ? 'w' : ty > fy ? 's' : 'n';
            const here = sim.state.room;
            for (let t = 0; t < 3000 && sim.state.room === here && !sim.p.dead; t++) {
              if (!shell.modal && t % 10 === 0) {
                const sc = sim.scene();
                shell.walkTo(side === 'e' ? 317 : side === 'w' ? 2 : 160, side === 's' ? 197 : side === 'n' ? sc.walkTop - 4 : Math.round((sc.walkTop + 198) / 2));
              }
              shell.tick();
              for (let g = 0; g < 20 && shell.modal; g++) shell.keyDown(shell.modal.k === 'list' ? 'Escape' : 'Enter');
              worst = Math.max(worst, stage(sim));
              low = Math.min(low, warmth(sim));
            }
          }
          expect(sim.p.dead, label).toBe(false);
          expect(sim.state.room, label).toBe('dolmen');
          // A storm walked through costs warmth: it never stops the walk. Only a whole night's walk in
          // a blizzard that never lets up (as the weather itself never does) can leave a newcomer numb.
          expect(worst, label).toBeLessThanOrEqual(sky === 'blizzard' ? (when === DAY ? 2 : 3) : 1);
          if (gentle) expect(low, label).toBe(100);
        }
  }, 240_000);
});
