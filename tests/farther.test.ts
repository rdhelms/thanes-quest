import { describe, expect, it } from 'vitest';
import { countryAt, kindAt, roomOf, wildId } from '../src/engine/frontier';
import { homeId } from '../src/engine/home';
import type { Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import '../src/game/all';
import { game, offered, type } from './helpers';

// What past the first wall is one country's and no other's (src/game/data/farther.ts): what is put
// by there, what is left in its houses, and what is called out by whoever keeps a place.

const farther = content.frontier!.farther!;
const LOOKS = ['tall', 'broken', 'bare', 'black'] as const;
const say = (sim: Sim, line: string): string => type(sim, line).join(' ');

/** The cells of the far countries, from the middle outward. */
function* cells(to: number): Generator<[number, number, (typeof LOOKS)[number]]> {
  for (let r = 7; r <= to; r++)
    for (let y = -r; y <= r; y++)
      for (const x of Math.abs(y) === r ? Array.from({ length: 2 * r + 1 }, (_, i) => i - r) : [-r, r]) {
        const look = countryAt(content, x, y)?.look;
        if (look) yield [x, y, look];
      }
}

describe('what each far country has of its own', () => {
  it('is made of things there are', () => {
    const gives = [...Object.values(farther.goods).flat(), ...Object.values(farther.huts).flat()].flatMap((g) => g.give).concat(Object.values(farther.greats).flat(2));
    for (const [item, n] of gives) expect(content.items[item] && n > 0, item).toBeTruthy();
    // Nothing that is put by in one country is put by as often in another; and berries are not treasure.
    for (const look of LOOKS) expect(farther.goods[look].flatMap((g) => g.give.map(([item]) => item))).not.toContain('crowberry');
    for (const [id, looks] of Object.entries(farther.boxes)) for (const look of LOOKS) expect(looks[look].length, `${id} ${look}`).toBeGreaterThan(0);
  });

  it('is in its empty houses, where it can be seen, and had once, by typing or by a button', () => {
    const left = new Set(Object.values(farther.huts).flat().map((h) => h.look));
    const near = new Map<string, number>();
    for (const [x, y, look] of cells(60)) {
      if (!left.size) break;
      if (kindAt(content, x, y) !== 'steading') continue;
      const h = roomOf(content, homeId(x, y));
      const th = h?.things?.find((t) => t.id === 'behind');
      if (!h || !th) continue;
      const def = farther.huts[look].find((d) => d.thing === th.look)!;
      near.set(look, (near.get(look) ?? 0) + 1);
      if (!left.delete(def.look)) continue;
      const sim = game(h.id, 160, 130);
      sim.give('torch');
      say(sim, 'light torch');
      expect(say(sim, 'look')).toContain(def.look);
      [sim.p.x, sim.p.y] = [th.x, 134];
      for (const n of def.nouns) expect(say(sim, `look at the ${n}`), `${n} in ${h.id}`).toContain(def.thing.slice(0, 30));
      const line = th.try![0];
      expect(offered(sim), h.id).toContain(line);
      const had = { ...sim.p.inv };
      expect(say(sim, line), `${line} in ${h.id}`).toContain(def.took.slice(0, 30));
      for (const [item, n] of def.give) expect((sim.p.inv[item] ?? 0) - (had[item] ?? 0), item).toBe(n);
      expect(say(sim, line)).not.toContain(def.took.slice(0, 30));
      expect(say(sim, 'look')).not.toContain(def.look);
      expect(offered(sim)).not.toContain(line);
    }
    expect([...left]).toEqual([]);
  }, 60000);

  it('is in its boxes, and halves of it come out of one that is broken open', () => {
    const met = new Set<string>();
    for (const [x, y, look] of cells(26)) {
      if (met.size === 4) break;
      if ((x + y) % 2) continue;
      const room = roomOf(content, wildId(x, y))!;
      const box = room.things!.find((t) => ['icebox', 'store', 'bundle', 'sunk'].includes(t.id));
      if (!box || met.has(box.id)) continue;
      met.add(box.id);
      // (Told in a different way each time one is met with, for as long as there are ways left: engine/glimpse.ts, `once`.)
      expect(farther.boxes[box.id][look].some((l) => box.look.includes(l)) || !!farther.boxes[box.id].fled?.some((l) => box.look.includes(l)), `${room.id} ${box.look.slice(0, 80)}`).toBe(true);
      const told = JSON.stringify(room.rules);
      const goods = [...farther.goods[look], ...(farther.goods.fled ?? [])].find((g) => told.includes(JSON.stringify(g.say).slice(1, -1)))!;
      expect(goods, room.id).toBeTruthy();
      expect(told).toContain(goods.give.map(([item, n]) => `${item}*${n}`).join(' '));
      expect(told).not.toMatch(/\{(?:take|inside|holds|rest_|half_|half|purse)\}/);
    }
    expect([...met].sort()).toEqual(['bundle', 'icebox', 'store', 'sunk']);
  }, 60000);
});
