import { describe, expect, it } from 'vitest';
import { hitEnemy } from '../src/engine/combat';
import { passList } from '../src/engine/marches';
import { bandOf, crossingAt, edgeOf, findNear, holdAt, homes, isPass, kindAt, nameAt, parseWild, passBetween, placeAt, roomOf, wildId } from '../src/engine/frontier';
import { BEYOND, zoneAt } from '../src/engine/marches';
import { tellings } from '../src/engine/glimpse';
import { planUnder } from '../src/engine/vaults';
import { behaviours, setJob, wantsDoing } from '../src/game/behaviours';
import { routeTo } from '../src/engine/walk';
import { toward } from '../src/engine/frontier';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { game, type, walk } from './helpers';

const f = content.frontier!;
const ring = (x: number, y: number): number => Math.max(Math.abs(x), Math.abs(y));
const cells = (r: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (ring(x, y) === r) out.push([x, y]);
  return out;
};
const foes = (sim: Sim) => sim.rs.actors.filter((a) => a.kind === 'enemy' && a.act !== 'dead' && content.enemies[a.ref]?.ai !== 'prey');
/** Something living in a place by day. */
const lived = (id: string): boolean => !!roomOf(content, id)?.spawns?.some((s) => s.when !== 'night' && content.enemies[s.kind]?.ai !== 'prey');

/** A place near home with a wolf in it by day, and open wild country (not a haven) the given way. */
function wolfCountry(side: 'e' | 'w'): string {
  for (const r of [3, 4, 5])
    for (const [x, y] of cells(r)) {
      const def = roomOf(content, wildId(x, y));
      const to = def?.exits?.[side];
      if (def && to && parseWild(to) && !roomOf(content, to)?.haven && def.spawns?.some((s) => s.kind === 'wolf' && !s.when)) return def.id;
    }
  throw new Error('no wolf country near home');
}

/** Stand at an edge with one wolf a little way behind, and nothing else about. */
function chased(room: string, x: number): Sim {
  const sim = game(room, x, 140);
  const wolf = sim.rs.actors.find((a) => a.ref === 'wolf')!;
  sim.rs.actors = [wolf];
  wolf.x = x < 160 ? x + 40 : x - 40;
  wolf.y = 140;
  // Roused: come at, it no longer keeps its own ground, and has had its moment to look.
  [wolf.ai.post, wolf.ai.seen, wolf.ai.calm] = [0, 1, 0];
  return sim;
}

describe('the wild remembers', () => {
  it('sends whatever is hunting the player after them, over the edge and a little behind', () => {
    const from = wolfCountry('e');
    const sim = chased(from, 300);
    const wolf = sim.rs.actors[0].id;
    walk(sim, 1, 0, 14);
    const to = roomOf(content, from)!.exits!.e!;
    expect(sim.state.room).toBe(to);
    // It is on its way, not yet in sight: nothing can strike it or be struck by it.
    const after = foes(sim).filter((a) => a.ref === 'wolf' && (a.ai.lag ?? 0) > 0);
    expect(after.length).toBe(1);
    // It comes in by the edge the player did.
    expect(after[0].x).toBeLessThan(30);
    // Where it came from, it is gone until it would have come back had it been killed.
    expect(sim.state.rooms[from].dead).toContain(wolf);
    for (let t = 0; t < 60; t++) sim.step();
    expect(after[0].ai.lag ?? 0).toBe(0);
    expect(Math.abs(after[0].x - sim.p.x)).toBeLessThan(60);
  });

  it('lets a player whose fights are gentle walk out of one', () => {
    const from = wolfCountry('e');
    const sim = chased(from, 300);
    sim.state.flags.gentle = 1;
    walk(sim, 1, 0, 14);
    expect(sim.state.room).toBe(roomOf(content, from)!.exits!.e!);
    expect(foes(sim).some((a) => a.ref === 'wolf' && (a.ai.lag ?? 0) > 0)).toBe(false);
  });

  it('cannot be shaken off by stepping back and forth over an edge', () => {
    const from = wolfCountry('e');
    const sim = chased(from, 300);
    const wolves = (): number => foes(sim).filter((a) => a.ref === 'wolf').length;
    // Over and back, over and back: the wolf comes every time, and never doubles.
    for (let k = 0; k < 4; k++) {
      // Back over it, from wherever in from the edge they came into sight.
      const next = k % 2 ? from : roomOf(content, from)!.exits!.e;
      for (let i = 0; i < 40 && sim.state.room !== next; i++) walk(sim, k % 2 ? -1 : 1, 0, 1);
      expect(sim.state.room).toBe(next);
      // On its way, or already at the player's heels.
      expect(foes(sim).some((a) => a.ref === 'wolf' && ((a.ai.lag ?? 0) > 0 || Math.abs(a.x - sim.p.x) < 40))).toBe(true);
    }
    expect(wolves()).toBeGreaterThanOrEqual(1);
    // The one that was chasing is not also back at its post.
    const own = roomOf(content, from)!.spawns!.filter((s) => s.kind === 'wolf' && !s.when).length;
    expect(wolves()).toBeLessThanOrEqual(own);
  });

  it('gives up at the edge of the valley, and at any haven', () => {
    // A cell just outside the valley, with a valley road beside it.
    let from = '';
    let side: 'n' | 's' | 'e' | 'w' = 'w';
    for (const [x, y] of cells(3)) {
      const def = roomOf(content, wildId(x, y));
      for (const s of ['e', 'w', 'n', 's'] as const) {
        const to = def?.exits?.[s];
        if (to && roomOf(content, to)?.haven && def!.spawns?.some((k) => k.kind === 'wolf' && !k.when)) [from, side] = [def!.id, s];
      }
      if (from) break;
    }
    expect(from).not.toBe('');
    // At that edge, with one wolf a little way behind and nothing else about.
    const top = roomOf(content, from)!.scene.walkTop;
    const [px, py] = side === 'w' ? [12, 140] : side === 'e' ? [306, 140] : side === 'n' ? [160, top + 6] : [160, 162];
    const sim = game(from, px, py);
    const wolf = sim.rs.actors.find((a) => a.ref === 'wolf')!;
    sim.rs.actors = [wolf];
    [wolf.x, wolf.y] = side === 'w' ? [px + 40, py] : side === 'e' ? [px - 40, py] : side === 'n' ? [sim.p.x, sim.p.y + 20] : [sim.p.x, sim.p.y - 20];
    const [dx, dy] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[side];
    walk(sim, dx, dy, 30);
    expect(sim.state.room).not.toBe(from);
    expect(foes(sim).filter((a) => (a.ai.lag ?? 0) > 0)).toEqual([]);
    expect(sim.state.rooms[from].dead).toEqual([]);
  });
});

describe('a place the player was sent to', () => {
  it('holds its ground, so it cannot be emptied by walking through it', () => {
    const from = wolfCountry('e');
    const sim = chased(from, 300);
    const wolf = sim.rs.actors[0].id;
    sim.state.flags.goal = from;
    walk(sim, 1, 0, 14);
    expect(sim.state.room).toBe(roomOf(content, from)!.exits!.e);
    expect(foes(sim).filter((a) => (a.ai.lag ?? 0) > 0)).toEqual([]);
    expect(sim.state.rooms[from].dead).not.toContain(wolf);
  });
});

describe('names', () => {
  it('never gives two places within days of each other the same name, nor any the name of a place made by hand', () => {
    const named = new Map<string, [number, number][]>();
    const hand = new Set(Object.keys(f.grid).map((id) => roomOf(content, id)!.name));
    for (let r = 0; r <= 24; r++)
      for (const [x, y] of cells(r)) {
        const id = Object.entries(f.grid).find(([, at]) => at[0] === x && at[1] === y)?.[0] ?? wildId(x, y);
        const name = nameAt(content, x, y);
        // (Building every place out to the fourth wall would take too long: near home, the places are asked.)
        if (r <= 3) expect(roomOf(content, id)!.name).toBe(name);
        if (parseWild(id)) expect(hand.has(name), `${id} is called ${name}`).toBe(false);
        for (const [u, v] of named.get(name) ?? []) expect(ring(u - x, v - y), `${name} at ${u},${v} and ${x},${y}`).toBeGreaterThan(14);
        (named.get(name) ?? named.set(name, []).get(name)!).push([x, y]);
      }
  });
});

describe('the marches', () => {
  const rings = f.marches!.rings;

  const STEP = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const;
  const SIDES = ['n', 's', 'e', 'w'] as const;
  /** Every cell of the country a wall goes round, by which country it is. */
  const lands = new Map<number, [number, number][]>();
  for (let y = -16; y <= 40; y++) for (let x = -40; x <= 40; x++) (lands.get(zoneAt(content, x, y)) ?? lands.set(zoneAt(content, x, y), []).get(zoneAt(content, x, y))!).push([x, y]);

  it('closes each march with a wall that has no way through but its passes', () => {
    for (const k of [0, 1])
      for (const [x, y] of lands.get(k)!)
        for (const side of SIDES) {
          const e = edgeOf(content, x, y, side);
          // Every way into another country is walled or a pass; every way about this one is open.
          expect(e === 'open', `${x},${y} ${side}`).toBe(zoneAt(content, x + STEP[side][0], y + STEP[side][1]) === k);
          // The gate in the north wall is made by hand, and is its own way through.
          const here = roomOf(content, wildId(x, y));
          if (!here) {
            expect(Object.entries(f.grid).some(([, at]) => at[0] === x && at[1] === y)).toBe(true);
            continue;
          }
          // A wall has no exit through it; a pass has one.
          if (e === 'wall') expect(here.exits?.[side]).toBeUndefined();
          if (e === 'pass') expect(here.exits?.[side]).toBeDefined();
        }
  }, 120_000);

  it('runs its walls as country runs, and not along a ruler: round the corners, and with nothing shut in by them', () => {
    // No wall but the first, which has the gaps of home in it, goes further than this without a turn.
    for (const k of [1, 2, 3]) {
      const down = lands.get(k)!.filter(([x, y]) => x > 0 && edgeOf(content, x, y, 'e') !== 'open').sort((p, q) => p[1] - q[1]);
      const cols = new Set(down.map(([x]) => x));
      expect(cols.size, `wall ${k}`).toBeGreaterThan(3);
    }
    // Every place out to the fifth wall can be walked to from the village, by the passes.
    const key = (x: number, y: number): string => `${x},${y}`;
    const seen = new Set([key(0, 0)]);
    const queue: [number, number][] = [[0, 0]];
    for (const [x, y] of queue)
      for (const side of SIDES) {
        const [u, v] = [x + STEP[side][0], y + STEP[side][1]];
        if (seen.has(key(u, v)) || ring(u, v) > 58 || edgeOf(content, x, y, side) === 'wall') continue;
        seen.add(key(u, v));
        queue.push([u, v]);
      }
    for (const [k, all] of lands) if (k !== BEYOND) for (const [x, y] of all) expect(seen.has(key(x, y)), `${x},${y}`).toBe(true);
  });

  it('has passes on every side of every march, each held by something that does not come back', () => {
    for (const k of [0, 1, 2]) {
      const passes = lands.get(k)!.filter(([x, y]) => isPass(content, x, y));
      // The north wall has no passes at all: only its gate. And the walls past it run up to it.
      expect(passes.length).toBe((k ? 3 : 4) * f.marches!.passes);
      for (const [x, y] of passes) {
        expect(SIDES.filter((s) => edgeOf(content, x, y, s) === 'pass').length, `${x},${y}`).toBe(1);
        expect(kindAt(content, x, y)).toBe('pass');
        const def = roomOf(content, wildId(x, y))!;
        // Where whoever is there only keeps its own ground beside the way, the way is open round them, and they come back.
        if (crossingAt(content, x, y)?.kept) {
          expect(def.holds).toBeUndefined();
          continue;
        }
        expect(Object.keys(def.holds ?? {}).length).toBe(1);
        expect(def.spawns!.length).toBeGreaterThanOrEqual(2);
        for (const s of def.spawns!) expect(s.respawn).toBeUndefined();
      }
    }
    // The first wall's are where they were made by hand to be.
    for (const at of Object.keys(f.marches!.crossings!)) expect(isPass(content, ...(at.split(',').map(Number) as [number, number])), at).toBe(true);
  });

  it('has those who hold a gap to the south keep to it, until they are come at or struck', () => {
    const sim = game('wild_3_6', 160, 100);
    const at = (): string => foes(sim).map((a) => `${Math.round(a.x)},${Math.round(a.y)}`).join(' ');
    const before = at();
    expect(foes(sim).length).toBe(3);
    // Walking in from the north, the player is not rushed from both hands at once.
    for (let i = 0; i < 100; i++) sim.step([]);
    expect(at()).toBe(before);
    expect(sim.p.hp).toBe(sim.p.maxHp);
    // Whoever is struck comes on; the others hold.
    const [left] = foes(sim).sort((a, b) => a.x - b.x);
    hitEnemy(sim, left, 1, 'archery');
    for (let i = 0; i < 60; i++) sim.step([]);
    expect(left.y).toBeLessThan(130);
    expect(foes(sim).filter((a) => a !== left).map((a) => `${Math.round(a.x)},${Math.round(a.y)}`).join(' ')).toBe(before.split(' ').slice(1).join(' '));
  });

  it('can only be got through by beating whoever holds the pass', () => {
    const [x, y] = cells(rings[0]).find(([cx, cy]) => isPass(content, cx, cy) && cx === rings[0] && !crossingAt(content, cx, cy)?.kept)!;
    const id = wildId(x, y);
    const sim = game(id, 300, 134);
    walk(sim, 1, 0, 30);
    expect(sim.state.room).toBe(id);
    expect(sim.drain().some((e) => e.t === 'note')).toBe(true);
    // Not by luring them off, either: they keep their ground. (They run down whoever turns away
    // from them, so this Thane is a hardy one.)
    sim.p.maxHp = sim.p.hp = 9999;
    walk(sim, -1, 0, 160);
    expect(sim.state.room).not.toBe(id);
    expect(foes(sim).filter((a) => (a.ai.lag ?? 0) > 0)).toEqual([]);
    sim.enterRoom(id, 300, 134);
    for (const a of foes(sim)) hitEnemy(sim, a, 9999, 'blade');
    expect(sim.state.flags[`pass.${id}`]).toBe(true);
    walk(sim, 1, 0, 30);
    expect(sim.state.room).toBe(wildId(x + 1, y));
    // And it stays open.
    sim.state.tick += 50000;
    sim.enterRoom(id, 160, 134);
    expect(foes(sim).filter((a) => !a.id.includes(':night'))).toEqual([]);
  });

  it('says, all along a wall, which way the nearest way through it lies', () => {
    /** How far it is to walk from a place to every other in its country. */
    const walked = (x: number, y: number): Map<string, number> => {
      const far = new Map([[`${x},${y}`, 0]]);
      const queue: [number, number][] = [[x, y]];
      for (const [u, v] of queue)
        for (const s of SIDES) {
          const to: [number, number] = [u + STEP[s][0], v + STEP[s][1]];
          if (edgeOf(content, u, v, s) !== 'open' || far.has(String(to)) || ring(...to) > 24 || (placeAt(content, u, v) !== wildId(u, v))) continue;
          far.set(String(to), far.get(`${u},${v}`)! + 1);
          queue.push(to);
        }
      return far;
    };
    const lies = (dx: number, dy: number): string => [Math.abs(dy) * 2 >= Math.abs(dx) ? (dy < 0 ? 'north' : 'south') : '', Math.abs(dx) * 2 >= Math.abs(dy) ? (dx < 0 ? 'west' : 'east') : ''].filter(Boolean).join('-');
    for (const k of [0, 1])
      for (const [x, y] of lands.get(k)!) {
        const here = roomOf(content, wildId(x, y));
        const walls = SIDES.filter((s) => edgeOf(content, x, y, s) !== 'open');
        if (!here || !walls.length || isPass(content, x, y) || walls.some((w) => edgeOf(content, x, y, w) === 'pass')) continue;
        // Every place under the wall says which way a way through it lies, unless that is right here.
        const said = here.look.match(/(?:, )(?:close by |a long way )?to the ((?:north|south)(?:-(?:east|west))?|east|west)/)?.[1];
        expect(said, `${x},${y}: ${here.look}`).toBeDefined();
        // And it is the nearest there is through one of the walls by it, by how far it is to walk.
        const far = walked(x, y);
        const over = walls.map((w) => zoneAt(content, x + STEP[w][0], y + STEP[w][1]));
        const ways = [...far].flatMap(([at, n]): { n: number; way: string }[] => {
          const [u, v] = at.split(',').map(Number);
          return SIDES.flatMap((s) => {
            const [p, q] = [u + STEP[s][0], v + STEP[s][1]];
            const gate = s === 'n' && over.includes(BEYOND) && placeAt(content, u, v) === 'northgate';
            if (!gate && (edgeOf(content, u, v, s) !== 'pass' || !over.includes(zoneAt(content, p, q)))) return [];
            const [gx, gy] = isPass(content, u, v) || gate ? [u, v] : [p, q];
            return [{ n, way: lies(gx - x, gy - y) }];
          });
        });
        const least = Math.min(...ways.map((w) => w.n));
        expect(ways.filter((w) => w.n === least).map((w) => w.way), `${x},${y}: ${here.look}`).toContain(said);
      }
    // Once the pass is beaten, the place says so plainly.
    const fell = roomOf(content, wildId(0, rings[0]))!;
    const open = fell.lookWhen!.find((w) => w.if.some((c) => 'flag' in c && String(c.flag).startsWith('pass.')) && w.if.length === 1)!;
    const sim = game(wildId(0, rings[0]));
    sim.state.flags[(open.if[0] as { flag: string }).flag] = true;
    expect(sim.lookOf(sim.room)).toMatch(/There is a gap through it/);
  });

  it('is told of, by whoever tells of a place beyond it, with the way through', () => {
    const at = homes(content).runa;
    const sim = game(wildId(at[0], at[1]));
    const runa = sim.rs.actors.find((a) => a.ref === 'runa')!;
    [sim.p.x, sim.p.y] = [runa.x + 14, runa.y];
    sim.state.flags['runa.met'] = true;
    const said = type(sim, 'ask runa about work').join(' ');
    expect(said).toContain('three great stones');
    // The pass she names is one, and is the way to go.
    const pass = passBetween(content, at, f.grid.dolmen)!;
    expect(isPass(content, pass[0], pass[1])).toBe(true);
    expect(said).toContain(`the gap through it is ${toward(pass[0] - at[0], pass[1] - at[1])} of here`);
  });

  it('keeps everything the first story needs inside the first march, and the rest where the second says it is', () => {
    const north = ['northgate', 'oldroad', 'windend', 'hanging', 'hollow', 'farroad', 'fartown'];
    for (const [name, [x, y]] of Object.entries(f.grid)) if (name !== 'dolmen' && !north.includes(name)) expect(ring(x, y), name).toBeLessThan(rings[0]);
    // The Giant's Table is in the south, beyond the first wall and short of the second.
    const [dx, dy] = f.grid.dolmen;
    expect(dy).toBeGreaterThan(rings[0]);
    expect(ring(dx, dy)).toBeLessThan(rings[1]);
    // The gate stands in the north wall, which is the last; and the road beyond it runs straight north, one screen after another.
    expect(f.northWall).toBe(rings[1]);
    expect(f.grid.northgate).toEqual([0, -f.northWall!]);
    north.forEach((id, i) => expect(f.grid[id], id).toEqual([0, -f.northWall! - i]));
    north.slice(0, -1).forEach((id, i) => expect(roomOf(content, id)!.exits?.n, id).toBe(north[i + 1]));
    // Nothing else lies north of that wall, and nothing but the gate leads through it.
    for (let x = -30; x <= 30; x++) {
      let y = -f.northWall!;
      while (zoneAt(content, x, y - 1) !== BEYOND) y--;
      // It wanders, but only outward.
      expect(y, `${x}`).toBeGreaterThanOrEqual(-f.northWall! - 4);
      if (x) expect(edgeOf(content, x, y, 'n'), `${x}`).toBe('wall');
      expect(roomOf(content, wildId(x, y))?.exits?.n, `${x}`).toBeUndefined();
    }
    for (const id of north.slice(1)) expect(Object.values(roomOf(content, id)!.exits ?? {}).every((to) => north.includes(to)), id).toBe(true);
  });
});

describe('quiet country', () => {
  it('leaves much of the country near home empty by day, and less of it further out', () => {
    const share = (r: number): number => {
      const all = cells(r).filter(([x, y]) => kindAt(content, x, y) !== 'pass');
      return all.filter(([x, y]) => !lived(wildId(x, y))).length / all.length;
    };
    expect(share(3)).toBeGreaterThan(0.4);
    expect(share(12)).toBeLessThan(share(3) - 0.15);
    expect(share(12)).toBeGreaterThan(0.1);
  });

  it("leaves the four screens round the Giant's Table empty by day", () => {
    const [x, y] = f.grid.dolmen;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) expect(lived(wildId(x + dx, y + dy))).toBe(false);
  });

  it('grows tougher by steps: between the first wall and the second, three at most, and nothing of the toughest kind', () => {
    const [first, second] = f.marches!.rings;
    // The walking frost is the toughest thing in the country's toughest places.
    expect(Object.values(f.life).some((tiers) => tiers.length > 1 && tiers[tiers.length - 1].includes('rimewalker') && !tiers.slice(0, -1).flat().includes('rimewalker'))).toBe(true);
    let seen = 0;
    for (let r = first; r <= second + 3; r++)
      for (const [x, y] of cells(r)) {
        if (zoneAt(content, x, y) !== 1 || kindAt(content, x, y) === 'pass') continue;
        const def = roomOf(content, wildId(x, y));
        if (!def || !parseWild(def.id)) continue;
        const by = (when: 'day' | 'night') => (def.spawns ?? []).filter((s) => (when === 'night') === (s.when === 'night') && content.enemies[s.kind]?.ai !== 'prey' && s.kind !== 'greyback');
        expect(by('day').length, def.id).toBeLessThanOrEqual(3);
        for (const s of [...by('day'), ...by('night')]) expect(s.kind, def.id).not.toBe('rimewalker');
        seen++;
      }
    expect(seen).toBeGreaterThan(100);
    // Beyond the second wall there is no such limit.
    const far = cells(second + 3).map(([x, y]) => roomOf(content, wildId(x, y))).filter((d) => d && parseWild(d.id));
    expect(far.some((d) => (d!.spawns ?? []).filter((s) => s.when !== 'night' && content.enemies[s.kind]?.ai !== 'prey').length === 4)).toBe(true);
  });

  it('plays the quiet music where nothing lives', () => {
    let quiet = 0;
    for (const [x, y] of cells(4)) {
      // (The old watchtower stands in this ring, and is not generated.)
      const def = roomOf(content, wildId(x, y));
      const k = kindAt(content, x, y);
      if (!def || k === 'shrine' || k === 'steading' || k === 'pass') continue;
      if (lived(def.id)) expect(def.music).toBe(f.music);
      else (expect(def.music).toBe(f.quiet!.music), quiet++);
    }
    expect(quiet).toBeGreaterThan(4);
  });

  it('gives the Elder only places that have something in them to deal with', async () => {
    const sim = game('hall', 160, 140);
    sim.state.flags['bounty.n'] = 3;
    sim.behaviours.bountyOffer?.(sim, 'Marta');
    const room = String(sim.state.flags['bounty.room']);
    // Under the ground, this time: and whoever is worst down there is who she means.
    const under = String(sim.state.flags['bounty.under']);
    const [x, y] = parseWild(room)!;
    const plan = planUnder(content, x, y)!;
    expect(plan.id).toBe(under);
    expect(plan.rooms.some((_, k) => roomOf(content, `${under}_${k}`)!.spawns!.some((s) => content.enemies[s.kind].phases))).toBe(true);
    // And the time after, it is somewhere under the sky.
    const next = game('hall', 160, 140);
    next.state.flags['bounty.n'] = 4;
    next.behaviours.bountyOffer?.(next, 'Marta');
    expect(next.state.flags['bounty.under']).toBeUndefined();
    expect(lived(String(next.state.flags['bounty.room']))).toBe(true);
  });

  it('keeps the dead where the Elder sent somebody to put them down, however long they are watched first', () => {
    const at = findNear(content, 0, 0, ['deadwood'], 20, 3, (x, y) => wantsDoing(game(), x, y))!;
    const room = wildId(at.x, at.y);
    const dead = (sim: Sim): number => sim.rs.actors.filter((a) => a.kind === 'enemy' && content.enemies[a.ref].undead).length;
    const watch = (sent: boolean): Sim => {
      const sim = game();
      if (sent) setJob(sim, at, 'Marta');
      sim.enterRoom(room, 10, 190);
      for (let i = 0; i < 3000; i++) sim.step();
      return sim;
    };
    expect(dead(watch(false))).toBe(0);
    const sim = watch(true);
    expect(dead(sim)).toBeGreaterThan(0);
    for (const a of [...sim.rs.actors]) if (a.kind === 'enemy') hitEnemy(sim, a, 999, 'blade');
    expect(sim.state.flags['bounty.done']).toBe(true);
  });

  it('counts a job done, by day or by night, where whatever she wanted gone has gone already', () => {
    const at = findNear(content, 0, 0, ['deadwood'], 20, 3, (x, y) => wantsDoing(game(), x, y))!;
    for (const hour of [0.2, 0.7]) {
      const sim = game();
      setJob(sim, at, 'Marta');
      sim.state.flags['winter.broken'] = sim.state.flags['thaw.home'] = true;
      sim.state.tick = Math.round((3 + hour) * DAY_LENGTH);
      sim.enterRoom(wildId(at.x, at.y), 160, 150);
      expect(sim.state.flags['bounty.done']).toBe(true);
    }
  });
});

describe("the Elder's work after the thaw", () => {
  it('is never to put down the dead, who have sat down; and sent before it, she asks only to be told that they have', () => {
    const thawed = (): Sim => {
      const sim = game('hall', 160, 140);
      sim.state.flags['winter.broken'] = sim.state.flags['thaw.home'] = true;
      return sim;
    };
    for (let n = 1; n < 14; n++) {
      const sim = thawed();
      sim.state.flags['bounty.n'] = n;
      sim.behaviours.bountyOffer?.(sim, 'Marta');
      // Under the ground, it is a mine or a cellar: nobody in those is dead, except by the end.
      const under = sim.state.flags['bounty.under'];
      if (under) expect(['mine', 'cellar']).toContain(planUnder(content, ...parseWild(String(sim.state.flags['bounty.room']))!)!.def.id);
      if (under) continue;
      const room = roomOf(content, String(sim.state.flags['bounty.room']))!;
      expect((room.spawns ?? []).some((s) => !content.enemies[s.kind].undead && content.enemies[s.kind].ai !== 'prey'), room.name).toBe(true);
    }
    const at = findNear(content, 0, 0, ['deadwood'], 20, 3, (x, y) => wantsDoing(game(), x, y))!;
    const sim = thawed();
    setJob(sim, at, 'Marta');
    sim.drain();
    sim.behaviours.bountyOffer?.(sim, 'Marta');
    expect(sim.drain().map((e) => (e.t === 'say' ? e.text : '')).join(' ')).toContain('Go and see that they have there');
  });
});

describe('the country further out', () => {
  /** The places of these rings with no wall by them (which is told of all along it): what opens and fills their descriptions, and what lives in them by day and night. */
  const country = (from: number, to: number) => {
    const at = new Map<string, { said: Set<string>; lives: string }>();
    for (let y = -to; y <= to; y++)
      for (let x = -to; x <= to; x++) {
        const room = Math.max(Math.abs(x), Math.abs(y)) < from || (['n', 's', 'e', 'w'] as const).some((s) => edgeOf(content, x, y, s) !== 'open') ? undefined : roomOf(content, wildId(x, y));
        if (room) at.set(`${x},${y}`, { said: new Set(tellings(room.look).pop()!.split(/(?<=[.!?]"?)\s+/)), lives: (room.spawns ?? []).map((s) => s.kind).sort().join() });
      }
    let read = 0, again = 0, met = 0, same = 0;
    for (const [k, one] of at) {
      const [x, y] = k.split(',').map(Number);
      const near = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => (i || j ? [at.get(`${x + i},${y + j}`)!] : []))).filter(Boolean);
      for (const s of one.said) read++, (again += Number(near.some((n) => n.said.has(s))));
      if (one.lives) met++, (same += Number(near.some((n) => n.lives === one.lives)));
    }
    return { again: again / read, same: same / met };
  };

  it('is told in as many ways as the near country, and has as many different things living in it', () => {
    const near = country(1, 5);
    const far = country(11, 14);
    expect(far.again).toBeLessThan(near.again);
    expect(far.same).toBeLessThan(near.same + 0.05);
  });
});

describe('the edges of the map', () => {
  const passes = (r: number): [number, number][] => cells(r).filter(([x, y]) => kindAt(content, x, y) === 'pass');
  const hunted = (from: number, to: number): { id: string; share: number } => {
    let id = '';
    let n = 0;
    let all = 0;
    for (let r = from; r <= to; r++)
      for (const [x, y] of cells(r)) {
        all++;
        if (!roomOf(content, wildId(x, y))?.spawns?.some((s) => s.hunts)) continue;
        n++;
        id ||= wildId(x, y);
      }
    return { id, share: n / all };
  };

  it('has nothing come hunting inside the first wall, a little past it, and more further out', () => {
    const [first, second, third] = f.marches!.rings;
    expect(hunted(1, first).share).toBe(0);
    const past = hunted(first + 1, second).share;
    const far = hunted(third + 1, third + 4).share;
    expect(past).toBeGreaterThan(0.01);
    expect(far).toBeGreaterThan(past);
    expect(far).toBeLessThan(0.3);
  });

  it('has beasts that hunt keep to their ground for somebody too strong for them, or when fighting is gentle', () => {
    const { id } = hunted(f.marches!.rings[0] + 1, f.marches!.rings[1]);
    const posts = (level: number, gentle = false): boolean[] => {
      const sim = new Sim(content, { seed: 3, behaviours });
      sim.p.level = level;
      if (gentle) sim.state.flags.gentle = true;
      sim.enterRoom(id, 12, 150, 'right');
      return sim.rs.actors.filter((a) => roomOf(content, id)!.spawns!.some((s) => s.id === a.id && s.hunts)).map((a) => a.ai.post > 0);
    };
    expect(posts(1).length).toBeGreaterThan(0);
    expect(posts(1).every((p) => !p)).toBe(true);
    expect(posts(30).every((p) => p)).toBe(true);
    expect(posts(1, true).every((p) => p)).toBe(true);
  });

  it('stands whoever holds a pass where they can be come at, however many there are and however far out', () => {
    for (const [x, y] of passList(content)) {
      const sim = new Sim(content, { seed: 3, behaviours });
      sim.enterRoom(wildId(x, y), 12, 150, 'right');
      const sc = sim.scene();
      const free = (a: { x: number; y: number }): boolean => [-4, 0, 4].every((d) => !sc.blocked(a.x + d, a.y));
      for (const a of sim.rs.actors.filter((b) => b.id.includes(':hold') && !(b.ai.lag > 0))) {
        const way = routeTo(sc, sim.p.x, sim.p.y, a.x, a.y);
        const end = way.at(-1) ?? sim.p;
        expect(free(a) && Math.hypot(end.x - a.x, (end.y - a.y) * 2) < 24, `${a.id} at ${a.x},${a.y}`).toBe(true);
      }
    }
  });

  it('brings a whole band down on whoever strikes one of them, unless fights are gentle', () => {
    const held = (band: number): string => wildId(...passList(content).find(([x, y]) => bandOf(content, x, y) === band && holdAt(content, x, y) && !holdAt(content, x, y)!.cross && (roomOf(content, wildId(x, y))!.spawns ?? []).some((s) => s.id.includes(':hold') && s.post))!);
    const fight = (id: string, gentle = false): [() => number, Sim] => {
      const sim = new Sim(content, { seed: 3, behaviours });
      if (gentle) sim.state.flags.gentle = true;
      sim.enterRoom(id, 160, 112);
      return [() => sim.rs.actors.filter((a) => a.id.includes(':hold') && a.act !== 'dead' && a.ai.post > 0).length, sim];
    };
    const strike = (sim: Sim, n: number): void => hitEnemy(sim, sim.rs.actors.find((a) => a.id.includes(':hold') && a.act !== 'dead')!, n, 'blade');
    const [far, a] = fight(held(2));
    expect(far()).toBeGreaterThan(1);
    strike(a, 1);
    expect(far()).toBe(0);
    const [easy, c] = fight(held(2), true);
    const m = easy();
    strike(c, 1);
    expect(easy()).toBe(m - 1);
  });

  it('tells somebody not up to the country past a wall so, at the pass, once at each level; and nobody who is', () => {
    const [x, y] = passes(f.marches!.rings[1])[0];
    const told = (sim: Sim): boolean => sim.drain().some((e) => JSON.stringify(e).includes('past this wall'));
    const sim = new Sim(content, { seed: 3, behaviours });
    sim.p.level = 4;
    sim.enterRoom(wildId(x, y), 160, 160);
    expect(told(sim)).toBe(true);
    sim.enterRoom(wildId(x, y), 160, 160);
    expect(told(sim)).toBe(false);
    sim.p.level = 5;
    sim.enterRoom(wildId(x, y), 160, 160);
    expect(told(sim)).toBe(true);
    sim.p.level = 20;
    sim.enterRoom(wildId(x, y), 160, 160);
    expect(told(sim)).toBe(false);
  });

  it('tells somebody who falls out past what they are up to that this was why', () => {
    const fall = (level: number, room: string): string => {
      const sim = new Sim(content, { seed: 3, behaviours });
      sim.p.level = level;
      sim.enterRoom(room, 160, 160);
      sim.drain();
      sim.die('Down.');
      return sim.drain().map((e) => (e.t === 'died' ? e.text : '')).join('');
    };
    expect(fall(3, 'wild_12_3')).toContain('Come back stronger');
    expect(fall(15, 'wild_12_3')).toBe('Down.');
    expect(fall(1, 'wild_4_3')).toBe('Down.');
  });
});
