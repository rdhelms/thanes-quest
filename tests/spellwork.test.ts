import { describe, expect, it } from 'vitest';
import { postOf } from '../src/engine/combat';
import { bite, camp, drift } from '../src/engine/cold';
import { homes, parseWild, roomOf, wildId } from '../src/engine/frontier';
import { Renderer } from '../src/engine/render';
import { Shell } from '../src/engine/shell';
import type { Sim } from '../src/engine/sim';
import { aimsOf, offerOf, usesOf } from '../src/engine/spellwork';
import type { SimEvent } from '../src/engine/types';
import { planOf, vaultRoomId } from '../src/engine/vaults';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, offered, thought, type } from './helpers';

// Spells act on what they are said at, by what it is made of; brews change what can be seen and done.

const SPELLS = ['flame', 'frost', 'light', 'mend', 'ward'];

/** A game out in the wild with every spell, breath for all of them, and nothing about that bites. */
function mage(room: string, sky = 'fair', ...items: string[]): Sim {
  const sim = game();
  sim.state.flags['sky.is'] = sky;
  sim.enterRoom(room, 160, 150);
  for (const s of SPELLS) sim.teach(s);
  sim.p.maxMp = sim.p.mp = 200;
  for (const i of items) sim.give(i);
  sim.rs.actors = [];
  sim.drain();
  return sim;
}

/** Everywhere within reach of home where a spell has a use there. */
const places = Array.from({ length: 13 * 13 }, (_, i) => wildId((i % 13) - 6, Math.floor(i / 13) - 6)).filter((id) => roomOf(content, id));
const where = (spell: string, use: string, sky = 'fair', ...items: string[]): Sim => {
  for (const id of places) {
    const sim = mage(id, sky, ...items);
    if (aimsOf(sim, spell).some((a) => a.use === use)) return sim;
  }
  throw new Error(`nowhere to ${spell} ${use}`);
};

/** A box in the ice, to be thawed. */
const box = (): Sim => by(mage(places.find((id) => roomOf(content, id)!.things!.some((t) => t.id === 'icebox'))!), 'icebox');

/** Stand by whatever a spell would be said at. */
function by(sim: Sim, id: string): Sim {
  const t = sim.things().find((x) => x.id === id)!;
  sim.p.x = t.x + (t.x > 160 ? -18 : 18);
  sim.p.y = Math.min(165, Math.max(122, t.y + 4));
  return sim;
}

const events = (sim: Sim, line: string): SimEvent[] => {
  sim.drain();
  sim.step([{ t: 'say', line }]);
  return sim.drain();
};

describe('a spell said at something', () => {
  it('does what it does there, costs what it costs, and is kept on the skills sheet', () => {
    const sim = box();
    const mp = sim.p.mp;
    expect(type(sim, 'thaw the box').join(' ')).toMatch(/there is the box, steaming/);
    expect(mp - sim.p.mp).toBeCloseTo(6, 0);
    expect(usesOf(sim, 'flame').known).toEqual(['thaws what is frozen']);
    expect(type(sim, 'what do my spells do?').join(' ')).toMatch(/Flame \(6 mana\): thaws what is frozen; 10 more to find/);
  });

  it('costs nothing, and says so, where it is too far off or is no use', () => {
    const sim = box();
    sim.p.x = 310;
    if (sim.things().find((t) => t.id === 'icebox')!.x > 160) sim.p.x = 10;
    const mp = sim.p.mp;
    expect(type(sim, 'cast flame at the box').join(' ')).toMatch(/too far off/);
    expect(type(sim, 'cast flame at the dragon').join(' ')).toBeTruthy();
    expect(type(sim, 'cast flame at fenn').join(' ')).toMatch(/not here/);
    expect(sim.p.mp).toBeGreaterThanOrEqual(mp - 0.01);
  });

  it('is meant for the thing named, though a wolf is at hand', () => {
    const sim = mage(wildId(4, 4));
    sim.spawn('wolf', 230, 150);
    sim.drain();
    type(sim, 'cast flame at the trees');
    expect(sim.rs.shots.length).toBe(0);
    type(sim, 'cast flame at the wolf');
    expect(sim.rs.shots.length).toBe(1);
  });

  it('is understood however it is put', () => {
    for (const line of ['cast flame at the box', 'cast fire on the box', 'melt the ice box', 'thaw the box with flame', 'thaw the frozen box']) {
      const sim = box();
      expect(type(sim, line).join(' '), line).toMatch(/there is the box, steaming/);
    }
    for (const line of ['freeze my sword', 'cast frost on my sword', 'cast ice at the sword']) {
      const sim = mage(wildId(4, 4));
      sim.give('sword');
      sim.p.weapon = 'sword';
      type(sim, line);
      expect(Number(sim.state.flags.rimed), line).toBeGreaterThan(sim.state.tick);
    }
    const hurt = mage(wildId(4, 4));
    hurt.p.hp = 1;
    type(hurt, 'cast mend on my wounds');
    expect(hurt.p.hp).toBeGreaterThan(1);
  });

  it('has something to say to anything, of whatever it is made', () => {
    for (const id of [wildId(4, 4), 'barrow', 'hut', 'inn', 'village', 'tarn'])
      for (const spell of SPELLS) {
        const sim = mage(id);
        for (const t of sim.things()) {
          sim.p.mp = 200;
          const said = events(sim, `cast ${spell} at ${t.nouns[0]}`).filter((e) => e.t === 'say' || e.t === 'note');
          expect(said.length, `${id}: ${spell} at ${t.nouns[0]}`).toBeGreaterThan(0);
        }
      }
  });
});

describe('with buttons alone', () => {
  it('a spell has one button, which says what it would do, or opens a list of what it could', () => {
    const sim = box();
    // That a flame would thaw it is for the player to think of; the spell by itself does it all the same.
    expect(offerOf(sim, 'flame', false).label).toBe('Cast Flame');
    thought(sim);
    const own = offerOf(sim, 'flame', false);
    expect(own.label).toMatch(/^(Flame: thaw the box|Cast Flame\.\.\.)$/);
    expect(offered(sim).filter((l) => l.startsWith('cast flame')).length).toBe(1);
    // In a fight it is only the spell.
    expect(offerOf(sim, 'flame', true)).toEqual({ label: 'Cast Flame', line: 'cast flame' });
    const list = events(sim, 'cast flame at').find((e) => e.t === 'choose');
    expect(list && list.t === 'choose' && list.rows.map((r) => r.line)).toContain('cast flame at box');
    expect(list && list.t === 'choose' && list.rows.slice(-1)[0].line).toBe('spells');
  });

  it('spells with nothing to do here share a button, until there is a fight or a hurt to mend', () => {
    const sim = mage('village');
    expect(offered(sim).filter((l) => l.startsWith('cast'))).toEqual(['cast']);
    const rows = events(sim, 'cast').find((e) => e.t === 'choose');
    expect(rows && rows.t === 'choose' && rows.rows.map((r) => r.line)).toEqual([...SPELLS.map((s) => `cast ${s}`), 'spells']);
    sim.p.hp = 20;
    expect(offered(sim)).toContain('cast mend');
    const wild = mage(wildId(4, 4));
    wild.spawn('wolf', 200, 150);
    for (let i = 0; i < 40; i++) wild.step();
    expect(offered(wild)).toEqual(expect.arrayContaining(['cast flame', 'cast frost', 'cast ward']));
  });

  it('every use offered anywhere does something when it is pressed', () => {
    const seen = new Set<string>();
    for (const sky of ['fair', 'blizzard', 'fog'])
      for (const id of places) {
        const at = mage(id, sky, 'line', 'venison');
        for (const spell of SPELLS)
          for (const a of aimsOf(at, spell).filter((x) => x.offer && !seen.has(`${spell}.${x.use}.${x.word}`))) {
            seen.add(`${spell}.${a.use}.${a.word}`);
            const sim = mage(id, sky, 'line', 'venison');
            if (a.at) [sim.p.x, sim.p.y] = [Math.max(20, a.at.x - 14), Math.min(165, Math.max(122, a.at.y + 4))];
            const near = sim.things().find((t) => t.nouns.some((n) => a.nouns.includes(n)) && !a.at);
            if (near) by(sim, near.id);
            const said = events(sim, `cast ${spell} at ${a.word}`).filter((e) => e.t === 'say' || e.t === 'note');
            expect(said.length, `${id}: ${spell} at ${a.word}`).toBeGreaterThan(0);
            if (a.use) expect(sim.state.flags[`cast.${spell}.${a.use}`], `${id}: ${spell} at ${a.word} (${JSON.stringify(said)})`).toBe(true);
          }
      }
    expect(seen.size).toBeGreaterThan(8);
  });
});

describe('what spells do to the wild', () => {
  it('Flame lights a fire, and Frost lays it low, so that at night it warms nobody and shows less', () => {
    const sim = where('flame', 'fire');
    while (sim.daylight() > 0.05) sim.state.tick += 200;
    type(sim, 'light a fire');
    expect(camp(sim)?.room).toBe(sim.state.room);
    sim.spawn('wolf', 300, 150);
    const wolf = sim.rs.actors[0];
    wolf.ai.post = 100;
    const before = postOf(sim, wolf);
    type(sim, 'cast frost at the fire');
    expect(postOf(sim, wolf)).toBeLessThan(before);
    new Renderer().draw(Object.assign(new Shell(content, { get: () => null, set: () => {} }, false, behaviours), { sim }));
  });

  it('Ward keeps the wind off, Light sees through a storm, and Frost sets the snow to walk on', () => {
    const sim = mage(wildId(4, 4), 'blizzard');
    const cold = bite(sim);
    type(sim, 'cast ward');
    expect(bite(sim)).toBeLessThan(cold);
    expect(usesOf(sim, 'ward').known.join()).toMatch(/wind/);
    expect(type(sim, 'cast light').join(' ')).toMatch(/edges again/);
    expect(type(sim, 'freeze the snow').join(' ')).toMatch(/walk on top of it/);
  });

  it('Mend puts together what was broken, out of its own wood', () => {
    const sim = mage('village');
    expect(aimsOf(sim, 'mend').some((a) => a.use === 'broken')).toBe(false);
    // Somebody else's barrel is not broken up; this is one that nobody has come back for.
    const out = by(mage(wildId(1, 3), 'fair', 'hatchet'), mage(wildId(1, 3)).things().find((t) => t.nouns.includes('barrel'))!.id);
    expect(type(out, 'smash the barrel').join(' ')).toMatch(/comes down all at once/);
    expect(aimsOf(out, 'mend').some((a) => a.use === 'broken')).toBe(true);
    expect(type(out, 'mend the barrel').join(' ')).toMatch(/find each other|can only be put together/);
  });

  it('a vault floor and a flooded passage show what they hide to a light, and water holds when frozen', () => {
    let done = 0;
    for (let y = -14; y <= 14; y++)
      for (let x = -14; x <= 14; x++) {
        const plan = planOf(content, x, y);
        if (!plan) continue;
        plan.rooms.forEach((_, k) => {
          const id = vaultRoomId(x, y, k + 1);
          const room = roomOf(content, id);
          if (!room?.things?.some((t) => t.id === 'water' && t.nouns.includes('tarn')) || done > 3) return;
          const sim = mage(id);
          type(sim, 'light torch');
          sim.state.flags.light = sim.state.tick + 5000;
          expect(type(sim, 'light the water').join(' ')).toMatch(/light/i);
          expect(type(sim, 'freeze the water').length).toBeGreaterThan(0);
          expect(sim.state.flags['cast.frost.water']).toBe(true);
          done++;
        });
      }
    expect(done).toBeGreaterThan(0);
  });
});

describe('finding the first spell', () => {
  it('Fenn, met in the corner of the inn, has his free book marked on the map, and sells the rest', () => {
    const sim = game('inn', 160, 150);
    const fenn = sim.rs.actors.find((a) => a.ref === 'fenn')!;
    [sim.p.x, sim.p.y] = [fenn.x - 20, fenn.y + 8];
    type(sim, 'talk to fenn');
    expect(sim.state.flags['goal.tarn']).toBe('tarn');
    expect(type(sim, 'ask fenn about his books').join(' ')).toMatch(/table in my hut is free/);
    sim.enterRoom('tarn', 160, 160);
    expect(sim.state.flags['goal.tarn']).toBe(false);
  });

  it('Runa sells the book of Mend for less, once, and a book can be called by its colour', () => {
    const [x, y] = homes(content).runa;
    const sim = game(wildId(x, y), 160, 150);
    const runa = sim.rs.actors.find((a) => a.ref === 'runa')!;
    [sim.p.x, sim.p.y] = [runa.x + 16, runa.y];
    sim.p.gold = 30;
    type(sim, 'buy the book of mend from runa');
    expect(sim.p.gold).toBe(18);
    type(sim, 'buy mend');
    expect(sim.p.gold).toBe(18);
    expect(offered(sim)).toContain('read mend');
    type(sim, 'read the small green book');
    expect(sim.p.spells).toEqual(['mend']);
  });
});

describe('draughts that are more than what is in them', () => {
  const pot = (): Sim => {
    const sim = mage(wildId(4, 4), 'fair', 'brewpot', ...['herb', 'resin', 'lichen', 'starwort', 'glowcap', 'reed', 'moss'].flatMap((p) => [p, p]));
    return sim;
  };

  it('are boiled over the Flame spell where there is no fire', () => {
    const sim = pot();
    const mp = sim.p.mp;
    expect(type(sim, 'brew resin, frostcap and lichen').join(' ')).toMatch(/over the Flame spell.*a hare's draught.*more than what went into it/);
    expect(sim.p.mp).toBeLessThan(mp - 5);
    expect(sim.state.flags['cast.flame.pot']).toBe(true);
    const cold = pot();
    cold.p.spells = [];
    expect(type(cold, 'brew resin and frostcap').join(' ')).not.toMatch(/You brew/);
  });

  it('do their one thing more: a night half as dark, wolves that mind less, and strength for spells', () => {
    const sim = pot();
    type(sim, 'brew lichen, glowcap and starwort');
    type(sim, "drink the owl's draught");
    expect(Number(sim.state.flags.owl)).toBeGreaterThan(sim.state.tick);
    type(sim, 'brew frostcap, moss and reed');
    sim.p.mp = 1;
    type(sim, 'drink the long draught');
    expect(sim.p.mp).toBe(sim.p.maxMp);
    sim.spawn('wolf', 300, 150);
    const wolf = sim.rs.actors[0];
    wolf.ai.post = 100;
    const before = postOf(sim, wolf);
    sim.state.flags.pack = sim.state.tick + 100;
    expect(postOf(sim, wolf)).toBeLessThan(before);
    // All of it at once, drawn: rings, marks, bars and sharp prints.
    for (const k of ['hush', 'keen', 'still', 'wind', 'clear', 'warm.until', 'glow', 'ward', 'rimed']) sim.state.flags[k] = sim.state.tick + 900;
    new Renderer().draw(Object.assign(new Shell(content, { get: () => null, set: () => {} }, false, behaviours), { sim }));
  });

  it('that warm go on warming, so that the frost at the edges of the picture goes back', () => {
    const sim = mage(wildId(4, 4));
    expect(drift(sim)).toBeLessThan(0);
    sim.state.flags['warm.until'] = sim.state.tick + 100;
    expect(drift(sim)).toBeGreaterThan(0);
  });

  it('and one of things with nothing in common is at least hot', () => {
    const sim = mage(wildId(4, 4), 'fair', 'brewpot', 'glowcap', 'crowberry', 'herb', 'resin', 'moss', 'reed', 'starwort', 'lichen');
    expect(parseWild(sim.state.room)).toBeTruthy();
    sim.state.flags.warmth = 40;
    const said = type(sim, 'brew glowcap and resin').join(' ');
    expect(said).toMatch(/nothing in common|You brew/);
  });
});
