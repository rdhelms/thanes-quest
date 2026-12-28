import { describe, expect, it } from 'vitest';
import { countryAt, kindAt, nameAt, roomOf, wildId } from '../src/engine/frontier';
import { charSprite } from '../src/engine/doll';
import { greatHands } from '../src/engine/greats';
import { homeId } from '../src/engine/home';
import { moveOf, temperOf } from '../src/engine/foes';
import type { Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import '../src/game/all';
import { game, type } from './helpers';

// Each far country's own robbers and wolves (src/engine/farfights.ts), its own houses (farhuts.ts),
// and what its places are called; and two words for fighting that people try first.

const LOOKS = ['tall', 'broken', 'bare', 'black'] as const;
const KINDS = ['bandit', 'archer', 'chief', 'wolf'];

const cells: [number, number][] = [];
for (let y = -24; y <= 24; y++) for (let x = -24; x <= 24; x++) if (Math.max(Math.abs(x), Math.abs(y)) > 5) cells.push([x, y]);

/** On open snow, armed, with nobody there but these, all of them roused. */
function facing(kinds: string[], at = 40): Sim {
  const sim = game('wild_9_4');
  sim.state.flags.light = 1e9;
  sim.give('longsword');
  sim.p.maxHp = sim.p.hp = 5000;
  [sim.p.x, sim.p.y] = [150, 140];
  sim.rs.actors = [];
  kinds.forEach((k, i) => sim.spawn(k, 150 + at + 24 * i, 140 + 6 * i, 3));
  for (const a of sim.rs.actors) [a.ai.seen, a.ai.spoke] = [1, 1];
  sim.drain();
  return sim;
}

describe('the robbers and wolves of the far countries', () => {
  it('stand where a common one would, past the first wall and nowhere else', () => {
    const met = new Set<string>();
    for (const [x, y] of cells) {
      const look = countryAt(content, x, y)?.look;
      for (const s of roomOf(content, wildId(x, y))?.spawns ?? []) {
        const kin = content.enemies[s.kind].kin;
        if (look) expect(KINDS, `${wildId(x, y)} has a common ${s.kind}`).not.toContain(s.kind);
        if (!kin) continue;
        expect(s.kind).toBe(look + kin);
        met.add(s.kind);
      }
    }
    for (const look of LOOKS) for (const kind of ['bandit', 'archer', 'wolf']) expect(met.has(look + kind), look + kind).toBe(true);
  });

  it('come in one piece: each has a way of fighting, can be heard and smelt, and is drawn', () => {
    for (const look of LOOKS)
      for (const kind of KINDS) {
        const def = content.enemies[look + kind];
        expect(def.kin).toBe(kind);
        expect(temperOf(game(), def)?.moves.length, def.id).toBeGreaterThan(0);
        expect(content.sounds!.words[`next.${def.id}`], def.id).toBeTruthy();
        expect(content.brew!.words.keen.kinds[def.id] !== undefined).toBe(content.brew!.words.keen.kinds[kind] !== undefined);
        // What is said of a blow has to fit on the one line there is for it.
        const name = def.name.length + 4;
        for (const m of temperOf(game(), def)!.moves) for (const s of m.sign) expect(s.length - 2 + (s.includes('%') ? name : 0), `${def.name}: ${s}`).toBeLessThanOrEqual(72);
        expect(charSprite(def.spec, 'side', 'swing', 3).cells.some((v) => v > 0)).toBe(true);
      }
    // No country's are another's.
    for (const kind of ['bandit', 'wolf']) expect(new Set(LOOKS.map((l) => content.enemies[l + kind].temper)).size).toBe(4);
  });

  it('never leave two timber wolves without a third', () => {
    let packs = 0;
    for (const [x, y] of cells) {
      const n = (roomOf(content, wildId(x, y))?.spawns ?? []).filter((s) => s.kind === 'tallwolf');
      if (!n.length) continue;
      packs++;
      expect(n.length, wildId(x, y)).not.toBe(2);
      expect(new Set(n.map((s) => s.id)).size).toBe(n.length);
    }
    expect(packs).toBeGreaterThan(3);
  });

  it('take turns, if they are timber wolves: as one lands, the next is already going down on its haunches', () => {
    const sim = facing(['tallwolf', 'tallwolf'], 56);
    const [a, b] = sim.rs.actors;
    const leap = content.fight!.tempers.timberwolf.moves.findIndex((m) => m.id === 'leap');
    [a.ai.mv, a.ai.atk, a.ai.gx, a.ai.gy, a.ai.gone_] = [leap, 14, 150, 170, 0];
    b.ai.cool = 200;
    for (let k = 0; k < 40 && a.ai.atk > 0; k++) sim.step([]);
    expect(b.ai.turn).toBe(1);
    expect(b.ai.plan === leap || moveOf(sim, b, content.enemies.tallwolf)?.id === 'leap').toBe(true);
    // And not for ever: the second does not hand it on.
    b.ai.plan = undefined as never;
    [b.ai.mv, b.ai.atk, b.ai.gx, b.ai.gy, b.ai.gone_] = [leap, 14, 150, 170, 0];
    a.ai.plan = undefined as never;
    [a.ai.stun, a.ai.turn] = [0, 0];
    for (let k = 0; k < 40 && b.ai.atk > 0; k++) sim.step([]);
    expect(a.ai.turn).toBe(0);
  });

  it('have somewhere to stand that a pike cannot reach: in close', () => {
    const hurt = (from: number): number => {
      const sim = facing(['brokenbandit'], from);
      const [a] = sim.rs.actors;
      const thrust = content.fight!.tempers.pike.moves.findIndex((m) => m.id === 'thrust');
      [a.ai.mv, a.ai.atk, a.dir] = [thrust, 12, 'left'];
      for (let k = 0; k < 6; k++) sim.step([]);
      return 5000 - sim.p.hp;
    };
    expect(hurt(50)).toBeGreaterThan(0);
    expect(hurt(16)).toBe(0);
  });

  it('are robbers and wolves all the same, by any name', () => {
    const sim = facing(['tallbandit'], 60);
    expect(type(sim, 'look at the robber').join(' ')).toContain('felling axe');
    expect(type(sim, 'look at the axeman').join(' ')).toContain('felling axe');
    const n = Number(sim.state.flags['bandits.killed'] ?? 0);
    sim.p.hp = sim.p.maxHp;
    for (let k = 0; k < 4000 && sim.rs.actors[0]?.act !== 'dead' && !(sim.rs.actors[0]?.ai.yield > 0); k++) sim.step(k % 6 ? [] : [{ t: 'attack' }]);
    expect(Number(sim.state.flags['bandits.killed'] ?? 0) > n || sim.rs.actors[0]?.ai.yield > 0).toBe(true);
  });
});

describe('the houses of the far countries', () => {
  const houses = cells.filter(([x, y]) => greatHands.house!(content, x, y) && roomOf(content, wildId(x, y))?.things?.some((t) => t.id === 'hut' && t.try));

  it('are of several kinds in each, and say so', () => {
    for (const look of LOOKS) {
      const here = houses.filter(([x, y]) => countryAt(content, x, y)!.look === look);
      expect(new Set(here.map(([x, y]) => greatHands.house!(content, x, y)!.form)).size, look).toBe(content.frontier!.farther!.houses![look].length);
    }
    for (const [x, y] of houses) {
      const def = roomOf(content, wildId(x, y))!;
      const it = greatHands.house!(content, x, y)!;
      expect(def.things!.find((t) => t.id === 'hut')!.look).toBe(it.empty);
      const drawn = (def.scene.when ?? []).flatMap((w) => w.props ?? []).filter((p) => ['hall', 'roofgap', 'roofpatch'].includes(p.t));
      expect(drawn.length).toBeGreaterThanOrEqual(4);
      expect(new Set(drawn.map((p) => p.n)).size).toBe(1);
      expect(drawn[0].n).toBeGreaterThan(0);
    }
  });

  it('have their door where any house has it, and their own walls inside', () => {
    const seen = new Set<string>();
    for (const [x, y] of houses) {
      const it = greatHands.house!(content, x, y)!;
      if (seen.has(it.form)) continue;
      seen.add(it.form);
      const id = wildId(x, y);
      const sim = game(id);
      sim.rs.actors = [];
      const door = roomOf(content, id)!.doors!.find((d) => d.to === homeId(x, y))!;
      const sc = sim.scene();
      for (let px = door.x0 + 3; px < door.x1 - 3; px++) expect(sc.blocked(px, door.y1 + 4), `${it.form} at ${id}`).toBe(false);
      sim.enterRoom(homeId(x, y), 160, 130);
      const walls = roomOf(content, homeId(x, y))!.scene.when!.flatMap((w) => w.layers ?? []).filter((l) => l.t === 'farwall');
      expect(walls.map((l) => l.v)).toEqual(it.walls ? [it.form] : []);
      if (it.walls) expect(sim.lookOf(sim.room)).toContain(it.walls.look);
    }
    expect(seen.size).toBe(9);
  });

  it('leave the houses nearer home as they were', () => {
    for (let y = -6; y <= 6; y++)
      for (let x = -6; x <= 6; x++) {
        if (countryAt(content, x, y) || kindAt(content, x, y) !== 'steading') continue;
        const { scene } = roomOf(content, wildId(x, y))!;
        for (const p of [...scene.props, ...(scene.when ?? []).flatMap((w) => w.props ?? [])]) if (p.t === 'hall') expect(p.n).toBeUndefined();
      }
  });
});

describe('what places are called', () => {
  it('is seldom the same twice, and never within a long walk, once one of them is past the first wall', () => {
    const by = new Map<string, [number, number][]>();
    let shared = 0;
    for (let y = -20; y <= 20; y++)
      for (let x = -20; x <= 20; x++) {
        const name = nameAt(content, x, y);
        const had = by.get(name) ?? [];
        for (const [u, v] of had) if (countryAt(content, x, y) || countryAt(content, u, v)) (shared++, expect(Math.max(Math.abs(x - u), Math.abs(y - v)), `${name} at ${x},${y} and ${u},${v}`).toBeGreaterThan(30));
        by.set(name, [...had, [x, y]]);
      }
    expect(shared).toBeLessThan(4);
  });
});

describe('words for a fight', () => {
  it('has SWING strike whoever is there, and the air if nobody is', () => {
    for (const line of ['swing', 'swing my sword', 'swing the axe at the wolf', 'swing at it', 'take a swing at the wolf']) {
      const sim = facing(['tallwolf'], 24);
      type(sim, line);
      expect(sim.p.act, line).toBe('swing');
    }
    const quiet = facing([]);
    expect(type(quiet, 'swing the sword').join(' ')).toContain('swing at nothing');
    expect(type(quiet, 'swing my arms').join(' ')).toContain('stamp your feet');
  });

  it('has SHOOT take the bow off whoever has one on their back', () => {
    const sim = facing(['tallwolf'], 90);
    sim.give('bow');
    sim.p.weapon = 'longsword';
    type(sim, 'shoot the wolf');
    expect(sim.p.weapon).toBe('bow');
    expect(sim.rs.shots.some((s) => s.from !== 'enemy')).toBe(true);
    // Not for something that is not there; and not without a bow.
    const other = facing(['tallwolf'], 90);
    other.give('bow');
    other.p.weapon = 'longsword';
    expect(type(other, 'shoot the bear').join(' ')).toBe(content.text.notHere);
    expect(other.p.weapon).toBe('longsword');
    expect(type(facing(['tallwolf'], 90), 'shoot the wolf').join(' ')).toBe(content.text.noBow);
  });
});
