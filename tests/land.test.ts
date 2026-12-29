// The country between places: hills, rivers and woods that are the same from wherever they are
// seen, told by the words as the picture draws them, and what is to be had for looking at them.

import { describe, expect, it } from 'vitest';
import { chart } from '../src/engine/atlas';
import { edgeOf, kindAt, roomOf, wildId } from '../src/engine/frontier';
import { warmth } from '../src/engine/cold';
import { groundOf, heightAt, isTop, partOf, prospect, riverAt } from '../src/engine/land';
import { landHears, lieOf, overlook } from '../src/engine/outlook';
import { auroraNight, auroraUp, herdPassing } from '../src/engine/rare';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { content } from '../src/game/content';
import { behaviours } from '../src/game/behaviours';
import { seenIn } from '../tools/seen';
import { game, offered, says, type } from './helpers';

const RING = 9;
const cells: [number, number][] = [];
for (let y = -RING; y <= RING; y++) for (let x = -RING; x <= RING; x++) if (kindAt(content, x, y) && roomOf(content, wildId(x, y)) && wildId(x, y) === roomOf(content, wildId(x, y))!.id) cells.push([x, y]);
/** What there is only a little of near home is looked for a few screens further out. */
const further = (): [number, number][] => {
  const out: [number, number][] = [];
  for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) if (Math.max(Math.abs(x), Math.abs(y)) > RING && kindAt(content, x, y) && roomOf(content, wildId(x, y))?.id === wildId(x, y)) out.push([x, y]);
  return out;
};
const where = (ok: (x: number, y: number) => boolean): [number, number] => {
  const at = cells.find(([x, y]) => ok(x, y)) ?? further().find(([x, y]) => ok(x, y));
  if (!at) throw new Error('nowhere like that');
  return at;
};
/** Out in a place under a clear sky, by day, with nothing about. */
function out([x, y]: [number, number], hour = 0.3, sky = 'clear'): Sim {
  const sim = game(wildId(x, y), 160, 140);
  sim.state.flags['sky.is'] = sky;
  sim.state.tick = Math.round(DAY_LENGTH * hour);
  sim.rs.actors = [];
  return sim;
}
const said = (sim: Sim, line: string): string => {
  sim.rs.actors = [];
  return type(sim, line).join(' ');
};
const spiedBy = (sim: Sim) => chart(content, sim.state.flags, sim.state.room);
const STEP = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const;
const WAY = { n: 'north', s: 'south', e: 'east', w: 'west' } as const;
const BACK = { n: 's', s: 'n', e: 'w', w: 'e' } as const;
const part = (p: string) => (x: number, y: number): boolean => { const r = riverAt(content, x, y); return !!r && partOf(content, r) === p; };

describe('the lie of the land', () => {
  it('is one country: the picture stands the same hill at the same height, from wherever it is seen', () => {
    for (const [x, y] of cells.filter((_, i) => i % 7 === 0)) {
      const near = prospect(content, x, y);
      const far = prospect(content, x, y + 3);
      // The middle of a cell three to the north, and the same cell from the one before it.
      expect(far.height(0, 5)).toBeCloseTo(near.height(0, 2), 5);
      expect(far.kind(1, 4)).toBe(kindAt(content, x + 1, y - 1) ?? 'valley');
    }
  });

  it('has rivers that go on from one place into the next, by open ground, down to a mere', () => {
    let through = 0;
    for (const [x, y] of cells) {
      const r = riverAt(content, x, y);
      if (!r) continue;
      for (const side of [r.from, r.to] as const) {
        if (!side) continue;
        const [dx, dy] = STEP[side];
        const next = riverAt(content, x + dx, y + dy);
        expect(edgeOf(content, x, y, side), `${x},${y} ${side}`).toBe('open');
        expect(next && [next.from, next.to], `${x},${y} ${side}`).toContain(BACK[side]);
        through++;
      }
      if (!r.to) expect(kindAt(content, x, y)).toBe('mere');
    }
    expect(through).toBeGreaterThan(20);
  });

  it('is told as it is: up where it goes up, and down where it goes down', () => {
    for (const [x, y] of cells.filter((_, i) => i % 3 === 0)) {
      const sim = out([x, y]);
      for (const side of ['n', 'e', 's', 'w'] as const) {
        const told = lieOf(sim, x, y, side);
        if (edgeOf(content, x, y, side) !== 'open') {
          expect(told).toBe('');
          continue;
        }
        const rise = heightAt(content, x + STEP[side][0], y + STEP[side][1]) - heightAt(content, x, y);
        expect(told, `${x},${y} ${side}`).toContain(WAY[side]);
        expect(told).not.toMatch(/[{}]/);
        expect(told).not.toMatch(/there is (birches|firs|pines|grey crags|bare dead trunks|a few)/i);
        if (rise > 1.3) expect(told).not.toMatch(/falls away|slopes away|goes down/);
        if (rise < -1.3) expect(told).not.toMatch(/climbs|lifts|shuts in|scramble/);
      }
    }
  });

  it('names what is far off only to somebody who has been there', () => {
    const [x, y] = where((a, b) => edgeOf(content, a, b, 'e') === 'open' && !['valley', null].includes(kindAt(content, a + 1, b)) && !!kindAt(content, a + 1, b));
    const sim = out([x, y]);
    const name = roomOf(content, wildId(x + 1, y))!.name.replace(/^The /, '');
    expect(lieOf(sim, x, y, 'e')).not.toContain(name);
    sim.state.flags[`seen.${wildId(x + 1, y)}`] = true;
    expect(lieOf(sim, x, y, 'e')).toContain(name);
  });

  it('is lost to the words, as to the picture, in a fog', () => {
    const sim = out([1, 4], 0.3, 'fog');
    expect(said(sim, 'look at the ridge')).toBe(content.land!.words.lost);
    expect(said(sim, 'look')).not.toMatch(/ridges off/);
  });

  it('has ground of every kind that a white bear can be seen on', () => {
    for (const g of ['smooth', 'ribbed', 'drifts', 'heath', 'litter', 'stones', 'crust']) {
      const [x, y] = where((a, b) => groundOf(content, a, b) === g);
      for (const s of seenIn(wildId(x, y), 0.3, 'clear', [100], ['bear'])) expect(s.share, `${g} at ${x},${y}`).toBeGreaterThan(0.5);
    }
  });
});

describe('what is to be had for looking', () => {
  const river = part('through');

  it('answers a look at the country however it is put', () => {
    const sim = out(where((x, y) => river(x, y) && !isTop(content, x, y)));
    const hills = said(sim, 'look at the hills');
    for (const line of ['look at the ridge', 'look over the hills', 'study the skyline', 'look at the horizon', 'gaze at the high ground', 'look at the lie of the land']) expect(said(sim, line), line).toBe(hills);
    expect(said(sim, 'look at the river')).toMatch(/river|ice/i);
    expect(said(sim, 'what lies to the north')).toBe(said(sim, 'look north'));
  });

  it('puts what can be seen from a hilltop on the map, and leaves the going there to be done', () => {
    const at = where((x, y) => isTop(content, x, y) && overlook(content, x, y).length > 12);
    const sim = out(at);
    const marks = (): number => spiedBy(sim).filter((c) => c.spied && !c.mark?.startsWith('great.')).length;
    expect(marks()).toBe(0);
    const been = Object.keys(sim.state.rooms).length;
    for (const line of ['climb the hill', 'climb to the top', 'go up the ridge', 'climb up to the brow', 'scramble up the slope']) expect(said(sim, line), line).toContain(content.land!.words.say.view);
    expect(marks()).toBeGreaterThan(6);
    expect(Object.keys(sim.state.rooms)).toHaveLength(been);
    // And it says where the nearest of a thing is, once it has been seen.
    expect(said(sim, 'where is the nearest wood?')).not.toBe(content.land!.words.say.unknown);
  });

  it('has no hill to climb on the flat', () => {
    const sim = out(where((x, y) => !isTop(content, x, y)));
    expect(said(sim, 'climb the hill')).toMatch(/no hill here/i);
  });

  it('follows a river down from place to place, and back up it', () => {
    const top = where((x, y) => { const r = riverAt(content, x, y); return !!r && r.up === 0 && r.down > 2; });
    const next = STEP[riverAt(content, ...top)!.to!];
    const down: [number, number] = [top[0] + next[0], top[1] + next[1]];
    // The way it goes: off by the side the river goes out at, or comes in by.
    const goes = (at: [number, number], line: string): string => {
      const sim = out(at);
      sim.step([{ t: 'say', line }]);
      return JSON.stringify(sim.drain().find((e) => e.t === 'walk'));
    };
    const to = riverAt(content, ...top)!.to!;
    for (const line of ['follow the river', 'follow the river down', 'go downstream', 'walk along the river', `follow the river ${WAY[to]}`]) expect(goes(top, line), line).toBe(goes(top, `go ${WAY[to]}`));
    for (const line of ['follow the river up', 'go upstream', 'follow the river to its source']) expect(goes(down, line), line).toBe(goes(down, `go ${WAY[BACK[to]]}`));
    expect(goes(top, `go ${WAY[to]}`)).toBeTruthy();
    expect(said(out(where((x, y) => !riverAt(content, x, y))), 'follow the river')).toBe(content.land!.words.say.noRiver);
  });

  it('warms whoever bathes in a hot spring right through, and grows moss at the edge of it', () => {
    const at = where(part('hot'));
    const sim = out(at);
    sim.p.warm = 20;
    expect(sim.things().some((t) => t.take === 'moss')).toBe(true);
    expect(said(sim, 'bathe in the spring')).toBe(content.land!.words.say.bathe);
    expect(warmth(sim)).toBeGreaterThan(90);
  });

  it('has rime-ice at the foot of a frozen fall in any weather, and none in the thaw', () => {
    const at = where(part('fall'));
    const sim = out(at, 0.3, 'overcast');
    const rime = () => sim.things().some((t) => t.id === 'fall.rimeice');
    expect(rime()).toBe(true);
    Object.assign(sim.state.flags, { 'hearth.lit': true, 'winter.broken': true, 'winter.tick': 0 });
    sim.state.tick = DAY_LENGTH * 6;
    expect(rime()).toBe(false);
  });

  it('lets a frozen fall be gone in behind, and has something there the first time', () => {
    const at = where(part('fall'));
    const sim = out(at);
    const fall = sim.things().find((t) => t.id === 'waterfall')!;
    [sim.p.x, sim.p.y] = [fall.x, fall.y + 8];
    const w = content.land!.words.say;
    expect(said(sim, 'go behind the waterfall')).toBe(`${w.behindIce} ${w.behindOre}`);
    expect(sim.p.inv.ore).toBe(1);
    expect(said(sim, 'look behind the ice')).toBe(`${w.behindIce} ${w.behindNothing}`);
    expect(sim.p.inv.ore).toBe(1);
  });

  it('can be fished in a river, through a hole cut in the ice of it', () => {
    const sim = out(where(river));
    const hole = sim.room.things!.find((t) => t.id === 'hole')!;
    [sim.p.x, sim.p.y] = [hole.x, hole.y + 6];
    expect(said(sim, 'fish')).toBe(content.wildlife!.words.fishNoHole);
    expect(said(sim, 'cut a hole in the ice')).toBe(content.wildlife!.words.cutNoTool);
    sim.teach('word:veth');
    expect(said(sim, 'veth')).toContain(content.wildlife!.words.cutVeth);
    expect(said(sim, 'fish')).toBe(content.wildlife!.words.fishNoLine);
    sim.give('tackle');
    expect(offered(sim)).toContain('fish');
  });

  it('knows the lines its own buttons say', () => {
    for (const line of ['climb to the top', 'bathe in the spring']) expect(landHears(line)).toBe(true);
    expect(landHears('dance on the table')).toBe(false);
  });
});

describe('what is not to be seen every day', () => {
  it('lights the sky on about one night in five, and only on a clear one', () => {
    const nights = Array.from({ length: 1000 }, (_, d) => d).filter(auroraNight);
    expect(nights.length).toBeGreaterThan(150);
    expect(nights.length).toBeLessThan(270);
    const sim = out([1, 4]);
    sim.state.tick = Math.round(DAY_LENGTH * (nights[0] + 0.7));
    expect(auroraUp(sim)).toBe(true);
    expect(said(sim, 'look')).toContain(content.land!.words.say.aurora);
    const sky = said(sim, 'look at the sky');
    expect(sky).toContain(content.land!.words.say.aurora);
    expect(sky).not.toContain('On some nights');
    sim.state.flags['sky.is'] = 'overcast';
    expect(auroraUp(sim)).toBe(false);
    sim.state.flags['sky.is'] = 'clear';
    sim.state.tick = Math.round(DAY_LENGTH * (nights[0] + 0.3));
    expect(auroraUp(sim)).toBe(false);
  });

  it('takes a herd by to the north now and then, over open ground, by day', () => {
    let [seen, tried] = [0, 0];
    for (const at of cells.filter((_, i) => i % 5 === 0)) {
      const sim = out(at);
      for (let d = 0; d < 30; d++) {
        sim.state.tick = Math.round(DAY_LENGTH * (d + 0.3));
        tried++;
        if (!herdPassing(sim)) continue;
        seen++;
        expect(['open', 'mere', 'deadwood']).toContain(kindAt(content, at[0], at[1] - 1));
        if (said(sim, 'look').includes(content.land!.words.say.herd)) for (const line of ['look at the herd', 'watch the deer']) expect(said(sim, line)).toBe(content.land!.words.say.herdLook);
        sim.state.tick += Math.round(DAY_LENGTH * 0.4);
        expect(herdPassing(sim)).toBeNull();
      }
    }
    expect(seen).toBeGreaterThan(0);
    expect(seen / tried).toBeLessThan(0.05);
  });

  it('keeps what was seen from a hilltop in a saved game, and loads a game saved before there was any', () => {
    const at = where((x, y) => isTop(content, x, y));
    const sim = out(at);
    said(sim, 'climb the hill');
    const again = new Sim(content, { saved: JSON.parse(JSON.stringify(sim.state)), behaviours });
    expect(spiedBy(again).filter((c) => c.spied).length).toBe(spiedBy(sim).filter((c) => c.spied).length);
    expect(says(again.drain()).join(' ')).not.toMatch(/undefined/);
  });
});
