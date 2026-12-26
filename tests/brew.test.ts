import { describe, expect, it } from 'vitest';
import { draughtItems, effectsOf, knownOf } from '../src/engine/brew';
import { itemActions } from '../src/engine/commands';
import { homes, roomOf, wildId } from '../src/engine/frontier';
import { postOf } from '../src/engine/combat';
import { planOf, vaultRoomId } from '../src/engine/vaults';
import { Shell } from '../src/engine/shell';
import type { Sim } from '../src/engine/sim';
import { validate } from '../src/engine/validate';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { game, offered, type } from './helpers';

/** What a typed line put up as a page (the journal), as one string. */
const page = (sim: Sim, line: string): string => {
  sim.drain();
  sim.step([{ t: 'say', line }]);
  return sim.drain().flatMap((e) => (e.t === 'page' ? e.lines : e.t === 'say' ? [e.text] : [])).join(' ');
};

// What grows wild, and draughts found out by brewing it: gathered, tasted, smelt, brewed at a fire
// in a pot from Runa or Halla, kept in the journal, and never deadly.

const b = content.brew!;
const PLANTS = Object.keys(b.plants);
/** Pines a few screens out, with frostcaps, resin and wolf's-beard growing in them. */
const PINES = wildId(-2, 3);

/** A game standing at a fire of its own in the pines, with a pot. */
const atFire = (): Sim => {
  const sim = game(PINES, 160, 160);
  sim.give('brewpot');
  sim.give('flint');
  type(sim, 'make camp');
  return sim;
};

/** A game standing beside Runa, at her steading. */
const atRuna = (): Sim => {
  const [x, y] = homes(content).runa;
  const sim = game(wildId(x, y), 160, 160);
  const runa = sim.rs.actors.find((a) => a.ref === 'runa')!;
  sim.p.x = runa.x + 16;
  sim.p.y = runa.y;
  sim.state.flags['runa.met'] = true;
  return sim;
};

/** A shell over a game, to tap with. */
const shellOf = (sim: Sim): Shell => {
  const mem = new Map<string, string>();
  const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
  shell.sim = sim;
  shell.modals = [];
  return shell;
};

/** Tap an offered button, then the rows of each list that comes up, by their labels; and read whatever is said. */
function tap(sim: Sim, line: string, rows: (string | RegExp)[]): string {
  const shell = shellOf(sim);
  shell.submit(line, 'offered');
  const said: string[] = [];
  const left = [...rows];
  let after = 0;
  for (let i = 0; i < 2000; i++) {
    const m = shell.modal;
    if (m?.k === 'list' && left.length) {
      const want = left.shift()!;
      const at = m.items.findIndex((l) => (typeof want === 'string' ? l.startsWith(want) : want.test(l)));
      if (at < 0) throw new Error(`no row ${want} in ${m.items.join(' | ')}`);
      m.sel = at;
      shell.keyDown('Enter');
    } else if (m?.k === 'msg') {
      said.push(m.text);
      shell.keyDown('Enter');
    } else if (m) shell.keyDown(m.k === 'list' ? 'Escape' : 'Enter');
    else if (!left.length && ++after > 40) break;
    else shell.tick();
  }
  return said.join(' ');
}

describe('what grows wild', () => {
  it('does three things each, and every one of them can be found by brewing it with something else', () => {
    for (const [id, p] of Object.entries(b.plants)) {
      expect(content.items[id], id).toBeTruthy();
      expect(new Set(p.effects).size).toBe(3);
      for (const e of p.effects) {
        expect(b.effects[e], `${id}: ${e}`).toBeTruthy();
        expect(PLANTS.some((o) => o !== id && b.plants[o].effects.includes(e)), `${id}: ${e} shared`).toBe(true);
      }
    }
    // Every draught that can be brewed is an item, with a name and a noun of its own.
    const items = draughtItems(b);
    for (const it of Object.values(items)) expect(content.items[it.id]).toBeTruthy();
    expect(Object.keys(items).length).toBeGreaterThan(20);
  });

  it('grows in its own kind of country, every kind of it within a few screens of home, and the rest under the ground', () => {
    const near = new Map<string, number>();
    for (let x = -6; x <= 6; x++)
      for (let y = -6; y <= 6; y++) {
        const r = roomOf(content, wildId(x, y));
        for (const t of r?.things ?? []) if (t.take && b.plants[t.take]) near.set(t.take, (near.get(t.take) ?? 0) + 1);
      }
    for (const id of PLANTS.filter((p) => p !== b.under?.item)) expect(near.get(id) ?? 0, id).toBeGreaterThanOrEqual(2);
    // Glowcaps grow in some rooms under the ground.
    let under = 0;
    for (let x = -12; x <= 12; x++)
      for (let y = -12; y <= 12; y++) {
        const plan = planOf(content, x, y);
        for (let k = 0; plan && k < plan.rooms.length; k++) if (roomOf(content, vaultRoomId(x, y, k))?.things?.some((t) => t.take === b.under!.item)) under++;
      }
    expect(under).toBeGreaterThan(3);
  });

  it('leaves every place it grows in passing the same checks as before', () => {
    for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) {
      const r = roomOf(content, wildId(x, y));
      if (r) expect(validate(content, r), r.id).toEqual([]);
    }
  });

  it('is taken with a tap, and grows back a couple of days later', () => {
    const sim = game(PINES, 160, 160);
    const resin = sim.things().find((t) => t.take === 'resin')!;
    expect(resin).toBeTruthy();
    sim.p.x = resin.x;
    sim.p.y = resin.y;
    expect(offered(sim)).toContain('take resin');
    type(sim, 'take resin');
    expect(sim.p.inv.resin).toBe(1);
    expect(sim.things().some((t) => t.take === 'resin')).toBe(false);
    sim.state.tick += b.regrow + 1;
    expect(sim.things().some((t) => t.take === 'resin')).toBe(true);
  });

  it('has a flower that is there only at night', () => {
    const at = [...Array(13).keys()].flatMap((x) => [...Array(13).keys()].map((y) => wildId(x - 6, y - 6))).find((id) => roomOf(content, id)?.things?.some((t) => t.take === 'starwort'))!;
    const sim = game(at, 160, 160);
    expect(sim.daylight()).toBe(1);
    expect(sim.things().some((t) => t.take === 'starwort')).toBe(false);
    // Deep in the night, it has opened.
    sim.state.tick += 6000;
    expect(sim.daylight()).toBe(0);
    expect(sim.things().some((t) => t.take === 'starwort')).toBe(true);
  });
});

describe('finding out what it does', () => {
  it('by tasting: the first thing, felt a little, and kept in the journal', () => {
    const sim = game(PINES, 160, 160);
    sim.give('resin', 2);
    const said = type(sim, 'taste the resin').join(' ');
    expect(said).toMatch(/warm/i);
    expect(knownOf(sim, 'resin')).toEqual(['warm']);
    expect(sim.p.inv.resin).toBe(1);
    expect(page(sim, 'journal')).toMatch(/Pine resin: warmth, \?, \?/);
  });

  it('by smelling, typed: the second thing', () => {
    const sim = game(PINES, 160, 160);
    sim.give('lichen');
    expect(type(sim, 'smell the lichen').join(' ')).toMatch(/mere/);
    expect(knownOf(sim, 'lichen')).toEqual(['chill']);
    expect(sim.p.inv.lichen).toBe(1);
  });

  it('by asking Runa about what has been picked, with a tap', () => {
    const sim = atRuna();
    sim.give('reed');
    sim.give('glowcap');
    const said = tap(sim, 'talk to runa', [/What she makes/]);
    expect(said).toMatch(/slows the heart/);
    expect(knownOf(sim, 'reed')).toEqual(['still', 'chill']);
    // Asked again, the next thing picked.
    expect(tap(sim, 'talk to runa', [/What she makes/])).toMatch(/Glowcaps/);
    expect(knownOf(sim, 'glowcap')).toEqual(['light', 'still']);
    expect(tap(sim, 'talk to runa', [/What she makes/])).toMatch(/haven't told you about/);
  });

  it('by brewing two at a fire, tapped: a draught of what they share, each one shown to have it', () => {
    const sim = atFire();
    sim.give('herb');
    sim.give('resin');
    expect(offered(sim)).toContain('brew');
    tap(sim, 'brew', ['Frostcap', 'Pine resin']);
    expect(sim.p.inv['brew:warm']).toBe(1);
    expect(knownOf(sim, 'herb')).toContain('warm');
    expect(knownOf(sim, 'resin')).toContain('warm');
    expect(sim.p.inv.herb ?? 0).toBe(0);
  });

  it('by brewing three, tapped: whatever any two share', () => {
    const sim = atFire();
    sim.give('herb');
    sim.give('moss');
    sim.give('reed');
    tap(sim, 'brew', ['Frostcap', 'Red moss', 'Reed root']);
    const fx = effectsOf(b, ['herb', 'moss', 'reed']);
    expect(fx).toEqual(['mend', 'wind', 'still']);
    expect(sim.p.inv['brew:mend+still+wind']).toBe(1);
  });

  it('makes a red draught of frostcap and red moss, as Runa always said', () => {
    const sim = atFire();
    sim.give('herb');
    sim.give('moss');
    const had = sim.p.inv.potion ?? 0;
    expect(type(sim, 'brew frostcap and red moss').join(' ')).toMatch(/red draught/);
    expect(sim.p.inv.potion).toBe(had + 1);
  });

  it('makes nothing of two that share nothing, and the journal remembers', () => {
    const sim = atFire();
    sim.give('herb');
    sim.give('starwort');
    expect(type(sim, 'mix frostcap with starwort').join(' ')).toMatch(/nothing in common/);
    expect(page(sim, 'journal')).toMatch(/Frostcap and starwort: nothing in common/);
  });

  it('wants a pot, a fire and two different things', () => {
    const sim = game(PINES, 160, 160);
    sim.give('herb', 2);
    expect(type(sim, 'brew frostcap').join(' ')).toMatch(/no pot/);
    sim.give('brewpot');
    expect(type(sim, 'brew frostcap and resin').join(' ')).toMatch(/fire/);
    sim.give('flint');
    type(sim, 'make camp');
    expect(type(sim, 'brew frostcaps').join(' ')).toMatch(/only more frostcap/);
    sim.lose('herb');
    expect(type(sim, 'brew frostcap').join(' ')).toMatch(/only the one kind/);
    expect(offered(sim)).not.toContain('brew');
  });

  it('answers a typist asking what something does, and what goes with what', () => {
    const sim = game(PINES, 160, 160);
    sim.give('herb');
    sim.give('resin');
    type(sim, 'taste resin');
    sim.give('resin');
    expect(type(sim, 'what does the resin do?').join(' ')).toMatch(/Known: warmth/);
    expect(type(sim, 'what can i brew?').join(' ')).toMatch(/Nothing you carry/);
    type(sim, 'ask runa about herb');
    sim.state.flags['brew.k.herb'] = 'mend,warm';
    expect(type(sim, 'what goes with the frostcap?').join(' ')).toMatch(/Frostcap and pine resin: warmth/);
  });
});

describe('what a player finds while playing it', () => {
  it('offers a fire by day to someone with a pot and two things to brew, and Smell for anything picked', () => {
    const sim = game(PINES, 160, 160);
    sim.state.tick = 0;
    sim.give('flint');
    sim.give('brewpot');
    sim.give('herb');
    expect(offered(sim)).not.toContain('light hearth');
    sim.give('resin');
    expect(offered(sim)).toContain('light hearth');
    expect(itemActions(sim, 'resin').map((a) => a.label)).toEqual(expect.arrayContaining(['Taste', 'Smell']));
  });

  it('says in LOOK what grows here, and picks it however picking is said', () => {
    const sim = game(PINES, 160, 150);
    const grows = sim.things().filter((t) => t.take && b.plants[t.take]);
    expect(grows.length).toBeGreaterThan(0);
    expect(type(sim, 'look').join(' ')).toMatch(/(You notice|Growing here|Close by).*resin/);
    // Everything grows clear of the picture's foot, where a step more is a step out.
    for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) for (const t of roomOf(content, wildId(x, y))?.things ?? []) if (t.id.startsWith('grow.')) expect(t.y).toBeLessThanOrEqual(156);
    const resin = grows.find((t) => t.take === 'resin')!;
    sim.p.x = resin.x;
    sim.p.y = resin.y;
    type(sim, 'scrape off the resin');
    expect(sim.p.inv.resin).toBe(1);
  });

  it('answers what something does from what is known of it, carried or not', () => {
    const sim = game('inn', 160, 150);
    sim.state.flags['brew.k.reed'] = 'chill';
    expect(type(sim, 'what does the reed root do?').join(' ')).toMatch(/Known: chill/);
  });

  it('lets Halla be asked about brewing, and buy a draught called by its name', () => {
    const inn = game('inn', 160, 150);
    inn.state.flags['halla.met'] = true;
    inn.state.flags['marta.met'] = true;
    const halla = inn.rs.actors.find((a) => a.ref === 'halla')!;
    inn.p.x = halla.x - 20;
    inn.p.y = halla.y + 8;
    expect(type(inn, 'ask halla about brewing').join(' ')).toMatch(/In my kitchen/);
    inn.give('brew:hush+warm');
    const before = inn.p.gold;
    type(inn, 'sell the draught of warmth and hush to halla');
    expect(inn.p.gold).toBe(before + 3);
  });
});

describe('what is drunk', () => {
  it('does what it says, and the bad ones are never deadly', () => {
    const sim = atFire();
    sim.give('crowberry');
    sim.give('moss');
    type(sim, 'brew crowberries and red moss');
    const id = Object.keys(sim.p.inv).find((k) => k.startsWith('brew:') && sim.p.inv[k] > 0)!;
    expect(id).toBe('brew:sick+wind');
    sim.p.hp = 1;
    type(sim, `drink ${content.items[id].nouns[0]}`);
    expect(sim.p.hp).toBeGreaterThanOrEqual(1);
    expect(sim.p.hp).toBeLessThan(2);
    expect(sim.p.dead).toBeFalsy();
  });

  it('goes quietly: what keeps its ground answers for less of it, but whoever holds a pass holds the whole gap', () => {
    const sim = game(wildId(1, 3), 60, 160);
    const wolf = sim.rs.actors.find((a) => a.kind === 'enemy' && a.ai.post > 0)!;
    expect(wolf).toBeTruthy();
    expect(postOf(sim, wolf)).toBe(wolf.ai.post);
    sim.state.flags.hush = sim.state.tick + 2400;
    expect(postOf(sim, wolf)).toBeLessThan(wolf.ai.post);
    const pass = { ...wolf, id: 'wild_0_6:hold0' };
    expect(postOf(sim, pass)).toBe(wolf.ai.post);
  });

  it('steadies a voice: ISKA holds half as long again', () => {
    const hold = (still: boolean): number => {
      const sim = game(wildId(1, 3), 160, 160);
      sim.p.words.push('word:iska');
      if (still) sim.state.flags.still = sim.state.tick + 2400;
      type(sim, 'iska');
      return Math.max(...sim.rs.actors.filter((a) => a.kind === 'enemy').map((a) => a.ai.frozen ?? 0));
    };
    expect(hold(true)).toBeGreaterThan(hold(false) * 1.3);
  });

  it('makes a nose keen: coming into a place, what is on the wind in the places round it is said', () => {
    const sim = game(wildId(1, 2), 160, 160);
    sim.give('lichen');
    sim.give('crowberry');
    sim.state.flags.keen = sim.state.tick + 2400;
    sim.enterRoom(wildId(1, 2), 160, 160);
    const notes = sim.drain().flatMap((e) => (e.t === 'note' ? [e.text] : []));
    expect(notes.join(' ')).toMatch(/On the wind:.*wolves( and carrion)? to the south/);
  });
});

describe('Runa and Halla', () => {
  it('sell a pot, which brewing wants', () => {
    const sim = atRuna();
    sim.p.gold = 10;
    const said = tap(sim, 'talk to runa', ['Buying and selling', 'Buy a little pot']);
    expect(said).toMatch(/pot/);
    expect(sim.p.inv.brewpot).toBe(1);
    expect(sim.p.gold).toBe(6);
    expect(content.chars.halla.menu!.map((m) => m.label)).toContain('Buy a little pot (4 silver)');
  });

  it('Runa buys what has been picked; Halla buys what has been brewed', () => {
    const sim = atRuna();
    sim.give('moss', 2);
    sim.give('reed');
    const gold = sim.p.gold;
    // One, two or all of them, with what each comes to.
    tap(sim, 'talk to runa', ['Buying and selling', 'Sell your pickings', 'All three (6 silver)']);
    expect(sim.p.gold).toBe(gold + 6);
    expect(sim.p.inv.moss ?? 0).toBe(0);
    const inn = game('inn', 160, 150);
    inn.state.flags['halla.met'] = true;
    inn.state.flags['marta.met'] = true;
    inn.give('brew:warm');
    const before = inn.p.gold;
    tap(inn, 'talk to halla', ['Buying and selling', 'Sell a brewed draught']);
    expect(inn.p.gold).toBe(before + 3);
    expect(inn.p.inv['brew:warm'] ?? 0).toBe(0);
  });

  it("Runa's tonic shows what is in a frostcap", () => {
    const sim = game();
    sim.give('tonic');
    type(sim, 'drink tonic');
    expect(knownOf(sim, 'herb')).toEqual(['mend', 'warm']);
  });
});
