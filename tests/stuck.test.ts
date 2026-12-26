import { describe, expect, it } from 'vitest';
import { lair, roomOf, wildId } from '../src/engine/frontier';
import { Shell } from '../src/engine/shell';
import { fireNear } from '../src/engine/cold';
import type { Sim } from '../src/engine/sim';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { gives } from '../tools/gives';
import { stuckIn } from '../tools/stuck';
import { game, offered, type, walk } from './helpers';

// Whoever only taps, and would sooner not fight, can always go on. The checks themselves are in
// tools/stuck.ts (`npm run qa -- stuck` runs all of them); the quick ones are kept here.

const labels = (sim: Sim): string[] => {
  const mem = new Map<string, string>();
  const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
  shell.sim = sim;
  shell.modals = [];
  // (What is kept back is thought over first: src/engine/knots.ts.)
  if (shell.suggest().some((o) => o.line === 'think')) type(sim, 'think');
  return shell.suggest().map((o) => o.label);
};
function out(room: string, bag: Record<string, number> = {}): Sim {
  const sim = game();
  Object.assign(sim.state.flags, { 'hearth.lit': true, 'sky.is': 'overcast' });
  sim.state.tick = 2.2 * 9600;
  Object.assign(sim.p.inv, bag);
  sim.enterRoom(room, 160, 164);
  sim.drain();
  return sim;
}

/** The nearest place out in the country where some of these keep the ground, and a button begins with this. */
function where(kind: string, starts: string, bag: Record<string, number> = {}): string {
  for (let d = 2; d < 14; d++)
    for (let x = -d; x <= d; x++)
      for (let y = -d; y <= d; y++) {
        const id = wildId(x, y);
        if (Math.max(Math.abs(x), Math.abs(y)) === d && roomOf(content, id)?.spawns?.some((s) => s.kind === kind && s.post) && labels(out(id, bag)).some((l) => l.startsWith(starts))) return id;
      }
  throw new Error(`nowhere to ${starts}`);
}

describe('nobody who only taps is stuck', () => {
  it.each(['waits', 'spent', 'shut', 'fights', 'daylight', 'menus'])('%s', (check) => {
    expect(stuckIn(check)).toEqual([]);
  });
});

describe('what the buttons say', () => {
  it('gives away the answer to nothing: every offer is plain to see, or kept back until it is thought over', () => {
    // (`npm run qa -- gives` lists them. An offer nobody has judged fails: see tools/gives.ts.)
    const { kept, wrong } = gives();
    expect(wrong).toEqual([]);
    expect(kept.length).toBeGreaterThan(40);
  });

  it('names the meat, or says when it is the last of the food', () => {
    const room = where('wolf', 'Throw the wol', { venison: 1 });
    const throwing = (bag: Record<string, number>): string => labels(out(room, bag)).find((l) => l.startsWith('Throw')) ?? '';
    expect(throwing({ venison: 1 })).toMatch(/^Throw the wol(?:f|ves) your only food$/);
    expect(throwing({ venison: 1, cheese: 1 })).toMatch(/your haunch of venison$/);
    expect(throwing({})).toBe('');
  });

  it('names a price once it has been asked, for a camp and for a toll', () => {
    const sim = out(where('bandit', 'Pay them to leave'));
    sim.p.gold = 200;
    expect(labels(sim)).toContain('Pay them to leave here');
    type(sim, 'pay the reavers');
    const price = labels(sim).map((l) => /^Pay them (\d+) silver to leave here$/.exec(l)?.[1]).find(Boolean);
    type(sim, 'pay the reavers');
    expect(sim.p.gold).toBe(200 - Number(price));

    const pass = out('wild_6_0');
    pass.p.gold = 90;
    expect(labels(pass)).toContain('Pay the toll');
    type(pass, 'pay the toll');
    expect(labels(pass).find((l) => l.startsWith('Pay '))).toMatch(/^Pay \d+ silver/);
  });

  it('lets whoever has heard her name call Toke\'s dog', () => {
    const sim = out('pinewood');
    expect(offered(sim)).not.toContain('call Ash');
    // The button does not say whose dog she is before anybody has tried to call her.
    sim.state.flags['ash.named'] = true;
    expect(offered(sim)).toContain('call the dog');
    expect(offered(sim)).not.toContain('call Ash');
    type(sim, 'call the dog');
    expect(offered(sim)).toContain('call Ash');
    type(sim, 'call Ash');
    expect(sim.p.inv.dog).toBe(1);
    expect(sim.rs.actors.filter((a) => a.kind === 'enemy')).toEqual([]);
  });
});

describe('beasts led off with meat', () => {
  it('stay off for good if a fire is made where they lay', () => {
    const room = where('bear', 'Throw the bear', { venison: 1 });
    const sim = out(room, { venison: 1, flint: 1, wood: 6, firewood: 2 });
    type(sim, 'throw meat to the wolves');
    expect(sim.rs.actors.filter((a) => a.ref === 'bear')).toEqual([]);
    const until = Number(sim.state.flags[`left.${room}`]);
    expect(until).toBeLessThan(sim.state.tick + 3 * 9600);
    if (!fireNear(sim)) type(sim, 'light hearth');
    for (let i = 0; i < 300; i++) sim.step();
    expect(fireNear(sim)).toBe(true);
    expect(Number(sim.state.flags[`left.${room}`])).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('the Greyback among them, who is Brekka\'s to be told of', () => {
    const den = lair(content, 'greyback')!;
    const room = wildId(...(den as [number, number]));
    const sim = out(room);
    sim.state.flags['quest:greyback'] = 1;
    sim.enterRoom(room, 160, 164);
    expect(sim.rs.actors.some((a) => a.ref === 'greyback')).toBe(true);
    expect(labels(sim).some((l) => l.startsWith('Throw'))).toBe(false);
    sim.p.inv.venison = 1;
    expect(labels(sim)).toContain('Throw the Greyback your only food');
    type(sim, 'throw meat to the wolves');
    expect(sim.rs.actors.some((a) => a.ref === 'greyback')).toBe(false);
    expect(sim.state.flags['quest:greyback']).toBe(2);
    // Brekka is told of it, and gives what she would have given for his hide.
    sim.enterRoom('wild_0_-3', 160, 140);
    const brekka = sim.rs.actors.find((a) => a.ref === 'brekka')!;
    Object.assign(sim.p, { x: brekka.x + 10, y: brekka.y });
    type(sim, 'talk to brekka');
    expect(type(sim, 'talk to brekka').join(' ')).not.toMatch(/dead|killed/);
    expect(sim.state.flags['quest:greyback']).toBe(3);
    expect(sim.p.inv.bearskin).toBe(1);
  });
});

describe('what is said of the place', () => {
  it('tells the weather once, and again when it changes', () => {
    const sim = out('wild_4_4');
    const look = (): string => { sim.rs.actors = []; return type(sim, 'look').join(' '); };
    const sky = [...content.weather!.kinds.overcast.look, ...content.weather!.kinds.snow.look];
    const tells = (t: string): boolean => sky.some((s) => t.includes(s));
    expect(tells(look())).toBe(true);
    expect(tells(look())).toBe(true); // asked again where it was told, it is still the answer
    sim.enterRoom('wild_5_4', 160, 150);
    expect(tells(look())).toBe(false);
    sim.state.flags['sky.is'] = 'snow';
    expect(tells(look())).toBe(true);
  });

  it('says which way goes round, once, to whoever walks at a side that is shut', () => {
    const sim = game('barrow', 60, 124);
    const notes: string[] = [];
    for (let n = 0; n < 2; n++) {
      walk(sim, 0, -1, 60);
      notes.push(...sim.drain().flatMap((e) => (e.t === 'note' ? [e.text] : [])));
    }
    expect(notes.filter((t) => t.includes('mound stands in the way'))).toEqual(["The barrow's mound stands in the way, and nobody walks over the heads of the dead. You can get round by the west or the east."]);
  });

  it('puts nobody where the hero hides them', () => {
    for (const x of [150, 160, 168]) {
      const sim = game('inn', x, 112);
      sim.place('marta', { x: 160, y: 112, dir: 'down' });
      const marta = sim.rs.actors.find((a) => a.ref === 'marta')!;
      expect(Math.abs(marta.x - sim.p.x) >= 14 || Math.abs(marta.y - sim.p.y) >= 7, `${marta.x},${marta.y}`).toBe(true);
      expect(sim.scene().blocked(marta.x, marta.y)).toBe(false);
    }
  });
});
