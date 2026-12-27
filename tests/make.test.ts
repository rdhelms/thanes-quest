import { describe, expect, it } from 'vitest';
import { itemActions, bagRows, journalPage } from '../src/engine/commands';
import { bite, canStride, coldBlow, kindle, numbStep, wornWarmth } from '../src/engine/cold';
import { hitEnemy, passing, playerAttack, postOf, updateCombat } from '../src/engine/combat';
import { kindAt, roomOf, wildId } from '../src/engine/frontier';
import { gainSkill } from '../src/engine/growth';
import { homeId } from '../src/engine/home';
import type { Sim } from '../src/engine/sim';
import type { ChoiceRow, SimEvent } from '../src/engine/types';
import { validate } from '../src/engine/validate';
import { stormStep } from '../src/engine/weather';
import { content } from '../src/game/content';
import { game, offered, says, type } from './helpers';

// What can be made of what the country gives: made at a fire or by those whose trade it is, doing
// something of its own once it is made, and never asked for by any story.

const make = content.make!;
const recipe = (id: string) => make.recipes.find((r) => r.id === id)!;

/** Some open country with nothing about in it, beside a fire of the player's own. */
function byFire(): Sim {
  const sim = game('wild_3_1', 160, 150);
  sim.rs.actors = [];
  kindle(sim, 180, 150);
  sim.state.flags['sky.is'] = 'clear';
  return sim;
}

/** Everything a recipe takes, in the pack. */
function stuffFor(sim: Sim, id: string): void {
  for (const [item, n] of Object.entries(recipe(id).of)) sim.give(item, n);
}

/** The list put up by a line, if it puts one up. */
function chosen(sim: Sim, line: string): Extract<SimEvent, { t: 'choose' }> | undefined {
  sim.drain();
  sim.step([{ t: 'say', line }]);
  return sim.drain().find((e): e is Extract<SimEvent, { t: 'choose' }> => e.t === 'choose');
}

const HUT: [number, number] = [-7, -6];

/** At home, with the fire in, and a hut as good as it was left. */
function atHome(): Sim {
  const sim = game(wildId(...HUT), 160, 160);
  sim.state.flags['home.at'] = wildId(...HUT);
  sim.enterRoom(homeId(...HUT), 160, 130);
  sim.state.flags['home.burns'] = sim.state.tick + 19200;
  sim.drain();
  return sim;
}

describe('the recipes', () => {
  it('are few, and each is made of things that can be had, into something there is', () => {
    expect(make.recipes.length).toBeLessThanOrEqual(27);
    for (const r of make.recipes) {
      for (const id of Object.keys(r.of)) {
        expect(content.items[id], `${r.id}: ${id}`).toBeTruthy();
        expect(make.words.from[id], `where ${id} comes from`).toBeTruthy();
      }
      if (r.work) expect(content.frontier!.home!.inside!.works.some((w) => w.id === r.id), r.id).toBe(true);
      else if (!r.edge) expect(content.items[r.id], r.id).toBeTruthy();
      expect(r.label.length + (r.by ? r.by.who.length + 3 : 0) + 2, r.label).toBeLessThanOrEqual(35);
    }
  });

  it('can each be asked for by every name they have, and by nothing else that is meant', () => {
    const sim = byFire();
    for (const r of make.recipes)
      for (const n of r.names) {
        const text = type(sim, `make ${n}`).join(' ');
        const list = text ? undefined : chosen(sim, `make ${n}`);
        expect(text || list?.rows.length, `make ${n}`).toBeTruthy();
        expect(text, `make ${n}`).not.toMatch(/nothing like that|don't know the word/i);
      }
    // MAKE goes on meaning what it did for anything that is not on the list.
    const wild = game('wild_3_1', 160, 150);
    wild.rs.actors = [];
    wild.give('flint');
    wild.give('firewood');
    type(wild, 'make a fire');
    expect(wild.state.flags['camp.room']).toBe('wild_3_1');
  });
});

describe('making things', () => {
  it('takes the stuff of it, an hour and a fire, and puts on what is worn', () => {
    const sim = byFire();
    stuffFor(sim, 'mittens');
    const t = sim.state.tick;
    expect(type(sim, 'sew a pair of mittens from the hareskins').join(' ')).toMatch(/put them on/i);
    expect(sim.p.inv.hareskin).toBeUndefined();
    expect(sim.p.inv.mittens).toBe(1);
    expect(sim.p.gear?.hands).toBe('mittens');
    expect(sim.state.tick - t).toBeGreaterThanOrEqual(make.time);
    expect(bagRows(sim).find((r) => r.id === 'mittens')?.label).toMatch(/worn/);
  });

  it('says what is wanting, and where it comes from', () => {
    const sim = byFire();
    sim.give('hareskin');
    const said = type(sim, 'make mittens').join(' ');
    expect(said).toMatch(/still want a hareskin/);
    expect(said).toMatch(/hare/);
    expect(sim.p.inv.hareskin).toBe(1);
  });

  it('is not to be done without a fire, or with something about', () => {
    const sim = game('wild_3_1', 160, 150);
    sim.rs.actors = [];
    stuffFor(sim, 'mittens');
    expect(type(sim, 'make mittens').join(' ')).toMatch(/fire/);
    expect(sim.p.inv.mittens).toBeUndefined();
    const other = byFire();
    stuffFor(other, 'mittens');
    other.spawn('wolf', 200, 150);
    expect(type(other, 'make mittens').join(' ')).toMatch(/not with that about/i);
    expect(other.p.inv.mittens).toBeUndefined();
  });

  it('is offered as a button at a fire, and done entirely by choosing', () => {
    const sim = byFire();
    expect(offered(sim)).not.toContain('make something');
    stuffFor(sim, 'furhood');
    expect(offered(sim)).toContain('make something');
    const list = chosen(sim, 'make something')!;
    const hood = list.rows.find((r) => /hood/.test(r.label))!;
    expect(hood.label).toMatch(/\*$/);
    expect(hood.title).toMatch(/wind/);
    const go = hood.rows![0] as ChoiceRow;
    type(sim, go.line!);
    expect(sim.p.gear?.head).toBe('furhood');
  });

  it('keeps every row and page of the list small enough to be read', () => {
    const sim = atHome();
    for (const r of make.recipes) for (const [id, n] of Object.entries(r.of)) sim.p.inv[id] = Math.max(sim.p.inv[id] ?? 0, n);
    const list = chosen(sim, 'what can I make')!;
    expect(list.rows.length).toBeGreaterThanOrEqual(make.recipes.length);
    for (const r of list.rows) {
      expect(r.label.length, r.label).toBeLessThanOrEqual(35);
      if (r.title) expect(r.title.length, r.title).toBeLessThanOrEqual(330);
      for (const g of r.rows ?? []) expect(g.label.length, g.label).toBeLessThanOrEqual(35);
    }
  });

  it('answers what one thing could become, carried or not', () => {
    const sim = byFire();
    sim.give('deerhide');
    const list = chosen(sim, 'what can i make from a deer hide')!;
    expect(list.rows.map((r) => r.label).join()).toMatch(/Snowshoes/);
    expect(list.rows.map((r) => r.label).join()).not.toMatch(/mittens/i);
    expect(chosen(sim, 'what could the hide become')?.rows.length).toBe(list.rows.length);
    expect(type(sim, 'what can i make from amber').join(' ')).toMatch(/not carrying.*bead/i);
    expect(type(sim, 'look at the deer hide').join(' ')).toMatch(/could go into .*hide boots/);
    const act = itemActions(sim, 'deerhide').find((a) => /could it make/.test(a.label))!;
    expect(chosen(sim, act.line)?.rows.length).toBe(list.rows.length);
  });

  it('leaves brewing to answer where only plants are carried', () => {
    const sim = byFire();
    sim.give('lichen');
    expect(chosen(sim, 'what can i make')).toBeUndefined();
  });

  it('is written up in the journal as the stuff of it is come by', () => {
    const sim = byFire();
    expect(journalPage(sim).lines.join('\n')).not.toMatch(/can be made/);
    sim.give('hareskin');
    const page = journalPage(sim).lines.join('\n');
    expect(page).toMatch(/Fur mittens: 2 hareskins/);
    expect(page).not.toMatch(/Smoke|Iron|iron arrows/);
  });
});

describe('what is made', () => {
  it('keeps the cold from what it covers', () => {
    const sim = byFire();
    sim.enterRoom('wild_3_1', 160, 150);
    sim.state.flags['camp.out'] = 0;
    sim.state.flags['cold.stage'] = 3;
    sim.p.warm = 5;
    expect([coldBlow(sim), canStride(sim)]).toEqual([0.7, false]);
    sim.state.flags['sky.is'] = 'wind';
    const bare = bite(sim);
    sim.p.inv.mittens = sim.p.inv.furhood = sim.p.inv.hideboots = 1;
    sim.p.gear = { hands: 'mittens' };
    expect(coldBlow(sim)).toBe(1);
    sim.p.gear = { feet: 'hideboots' };
    expect(canStride(sim)).toBe(true);
    for (let i = 0; i < 4; i++, sim.state.tick++) expect(numbStep(sim)).toBe(false);
    sim.p.gear = { head: 'furhood' };
    // More than its own warmth: the wind is halved as well.
    expect(bite(sim)).toBeLessThan(bare * (1 - content.items.furhood.warm! / 100));
  });

  it('never keeps off more than three quarters of the cold, whatever is worn', () => {
    const sim = game();
    for (const id of ['bearcloak', 'wolfcloak', 'mittens', 'furhood', 'hideboots', 'amberbead']) sim.p.inv[id] = 1;
    [sim.p.armor, sim.p.wrap, sim.p.trinket] = ['bearcloak', 'wolfcloak', 'amberbead'];
    sim.p.gear = { hands: 'mittens', head: 'furhood', feet: 'hideboots' };
    expect(wornWarmth(sim)).toBe(75);
  });

  it('carries a traveller over the drifts in a storm, and faster in fair weather', () => {
    // Open country, with nothing in the way.
    const open = 'wild_4_4';
    const go = (sky: string, shoes: boolean): number => {
      const sim = game(open, 100, 150);
      sim.rs.actors = [];
      sim.state.flags['sky.is'] = sky;
      if (shoes) [sim.p.inv.snowshoes, sim.p.gear] = [1, { under: 'snowshoes' }];
      const x = sim.p.x;
      let n = 0;
      sim.step([{ t: 'move', dx: 1, dy: 0 }]);
      while (n++ < 22) sim.step();
      return sim.p.x - x;
    };
    expect(go('clear', true)).toBeGreaterThan(go('clear', false));
    expect(go('blizzard', true)).toBeGreaterThan(go('blizzard', false));
    const sim = game(open, 100, 150);
    sim.state.flags['sky.is'] = 'blizzard';
    [sim.p.inv.snowshoes, sim.p.gear] = [1, { under: 'snowshoes' }];
    for (let i = 0; i < 6; i++, sim.state.tick++) expect(stormStep(sim)).toBe(false);
  });

  it('spends readied arrows one to a shot at a foe, and then goes back to the plain ones', () => {
    const shoot = (tip?: string) => {
      const sim = game('wild_3_1', 100, 150);
      sim.rs.actors = [];
      sim.p.inv.bow = 1;
      sim.p.weapon = 'bow';
      if (tip) {
        sim.give(tip, 2);
        expect(type(sim, `ready the ${content.items[tip].name}s`).join(' ')).toMatch(/quiver/);
        expect(sim.p.nock).toBe(tip);
      }
      sim.spawn('wolf', 170, 150);
      const wolf = sim.rs.actors.at(-1)!;
      playerAttack(sim);
      return { sim, wolf, shot: sim.rs.shots.at(-1)! };
    };
    const plain = shoot();
    const iron = shoot('ironarrows');
    expect(iron.shot.dmg / plain.shot.dmg).toBeCloseTo(1.5);
    expect(iron.sim.p.inv.ironarrows).toBe(1);
    iron.sim.p.cd.bow = 0;
    playerAttack(iron.sim);
    expect(iron.sim.p.nock).toBeNull();
    expect(says(iron.sim.drain()).length).toBe(0);
    const fire = shoot('firearrows');
    fire.wolf.hp = 40;
    for (let i = 0; i < 20 && !(fire.wolf.ai.scared > 0); i++) updateCombat(fire.sim);
    expect(fire.wolf.ai.scared).toBeGreaterThan(0);
  });

  it('is not spent on game, which a plain arrow will do for', () => {
    const sim = game('wild_3_1', 100, 150);
    sim.rs.actors = [];
    sim.p.inv.bow = 1;
    sim.p.weapon = 'bow';
    sim.give('ironarrows', 2);
    sim.p.nock = 'ironarrows';
    sim.spawn('hare', 150, 150);
    playerAttack(sim);
    expect(sim.p.inv.ironarrows).toBe(2);
  });

  it('lets a wolfskin cloak pass among wolves, and nothing else', () => {
    const sim = game('wild_3_1', 100, 150);
    sim.rs.actors = [];
    sim.spawn('wolf', 250, 150);
    sim.spawn('bear', 280, 150);
    const [wolf, bear] = sim.rs.actors;
    wolf.ai.post = bear.ai.post = 100;
    const before = postOf(sim, wolf);
    sim.p.inv.wolfcloak = 1;
    sim.p.wrap = 'wolfcloak';
    expect([passing(sim, wolf), passing(sim, bear)]).toEqual([true, false]);
    expect(postOf(sim, wolf)).toBeLessThan(before);
    expect(postOf(sim, bear)).toBe(100);
  });

  it('comes off, is dropped and is lost like anything else worn', () => {
    const sim = byFire();
    stuffFor(sim, 'mittens');
    type(sim, 'make mittens');
    type(sim, 'take off the mittens');
    expect(sim.p.gear?.hands).toBeUndefined();
    type(sim, 'wear the mittens');
    expect(sim.p.gear?.hands).toBe('mittens');
    type(sim, 'drop the mittens');
    expect(sim.p.gear?.hands).toBeUndefined();
    expect(sim.p.inv.mittens).toBeUndefined();
    expect(sim.pile('mittens')?.n).toBe(1);
  });
});

describe('those who make things for others', () => {
  const odd = (): Sim => {
    const sim = game('village', 160, 150);
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom('village', 160, 150);
    const at = sim.rs.actors.find((a) => a.ref === 'odd')!;
    [sim.p.x, sim.p.y] = [at.x + 16, at.y + 4];
    sim.p.gold = 60;
    sim.drain();
    return sim;
  };

  it('takes iron-stone and feathers to Odd for arrows, for silver, once his forge is lit', () => {
    const sim = odd();
    stuffFor(sim, 'ironarrows');
    type(sim, 'ask odd to make iron arrows');
    expect(sim.p.inv.ironarrows).toBe(12);
    expect(sim.p.gold).toBe(56);
    expect(sim.p.inv.ore).toBeUndefined();
  });

  it('has a rime edge put on a blade for good, which slows what it cuts', () => {
    const sim = odd();
    stuffFor(sim, 'rimeedge');
    expect(type(sim, 'make a rime edge').join(' ')).toMatch(/blade in your hand/);
    sim.give('sword');
    sim.p.weapon = 'sword';
    type(sim, 'make a rime edge');
    expect(sim.p.temper?.rime).toBe(true);
    expect(sim.p.gold).toBe(40);
    const out = game('wild_3_1', 100, 150);
    out.rs.actors = [];
    out.p.inv.sword = 1;
    out.p.weapon = 'sword';
    out.p.temper = { weapon: 0, armor: 0, rime: true };
    out.spawn('bear', 118, 150);
    const bear = out.rs.actors.at(-1)!;
    out.p.dir = 'right';
    playerAttack(out);
    for (let i = 0; i < 10; i++) out.step();
    expect(bear.ai.slow).toBeGreaterThan(0);
  });

  it('has Brekka sew a cloak of three pelts, and says what she wants for it from anywhere', () => {
    expect(content.chars.brekka.menu!.find((m) => /wolfskin/.test(m.label))?.say).toBe('make wolfskin cloak');
    const sim = byFire();
    stuffFor(sim, 'wolfcloak');
    expect(type(sim, 'make a wolfskin cloak').join(' ')).toMatch(/Brekka.*6 silver/);
    expect(sim.p.inv.pelt).toBe(3);
  });
});

describe('where the stuff of it comes from', () => {
  it('comes with whatever is killed, snared or taken by hand', () => {
    const sim = game('wild_3_1', 100, 150);
    sim.rs.actors = [];
    for (const [kind, item] of [['hare', 'hareskin'], ['ptarmigan', 'feather'], ['deer', 'deerhide'], ['fox', 'foxpelt']] as const) {
      sim.spawn(kind, 120, 150);
      hitEnemy(sim, sim.rs.actors.at(-1)!, 99, 'archery');
      expect(sim.p.inv[item], kind).toBe(1);
    }
  });

  /** Every place within a dozen screens where something of this kind lies. */
  const lies = (item: string): string[] => {
    const out: string[] = [];
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) if (['crags', 'shrine', 'ruin', 'mere'].includes(kindAt(content, x, y) ?? '') && roomOf(content, wildId(x, y))?.things?.some((t) => t.id === `lie.${item}`)) out.push(wildId(x, y));
    return out;
  };

  it('grows rime-ice only on a clear night, and says so by day', () => {
    const at = lies('rimeice');
    expect(at.length).toBeGreaterThan(5);
    expect(validate(content, roomOf(content, at[0])!)).toEqual([]);
    const sim = game(at[0], 160, 150);
    const seen = (sky: string, hour: number): boolean => {
      sim.state.flags['sky.is'] = sky;
      sim.state.tick = 9600 * 4 + hour * 400;
      return sim.things().some((t) => t.id === 'lie.rimeice');
    };
    const hours = [...Array(24).keys()];
    const night = hours.find((h) => seen('clear', h));
    const day = hours.find((h) => !seen('clear', h));
    expect([night, day]).not.toContain(undefined);
    expect(seen('overcast', night!)).toBe(false);
    expect(seen('clear', day!)).toBe(false);
    expect(type(sim, 'take the rime ice').join(' ')).toMatch(/clear night/);
  }, 120_000);

  it('throws amber up on the shore of a mere after a wind, and not before', () => {
    const at = lies('amber');
    expect(at.length).toBeGreaterThan(5);
    const sim = game(at[0], 160, 150);
    sim.state.tick = 1200 * 40;
    sim.state.flags['sky.is'] = 'clear';
    expect(sim.things().some((t) => t.id === 'lie.amber')).toBe(false);
    sim.state.flags['sky.is'] = 'wind';
    const t = sim.things().find((x) => x.id === 'lie.amber')!;
    expect(type(sim, 'look').join(' ')).toMatch(/shore|gravel/);
    [sim.p.x, sim.p.y] = [t.x, t.y + 2];
    type(sim, 'take the amber');
    expect(sim.p.inv.amber).toBe(1);
  }, 120_000);

  it('leaves iron-stone in the top of every old mine, and it does not come back', () => {
    for (const id of ['vault_4_2_0', 'vault_-3_4_0']) {
      const t = roomOf(content, id)!.things!.find((x) => x.id === 'lie.ore')!;
      expect(t, id).toBeTruthy();
      expect(t.regrow).toBeUndefined();
      expect(validate(content, roomOf(content, id)!)).toEqual([]);
    }
  });
});

describe('at home', () => {
  it('smokes meat on a rack while the fire is in, and only then', () => {
    const sim = atHome();
    expect(type(sim, 'smoke the venison').join(' ')).toMatch(/nowhere|not carrying|rack/i);
    sim.state.flags['home.wood'] = 2;
    sim.give('deerhide');
    type(sim, 'build a smoke rack');
    expect(sim.state.flags['home.done.smokerack']).toBe(true);
    expect(sim.state.flags['home.wood']).toBe(0);
    sim.give('venison');
    sim.give('hare');
    expect(offered(sim)).toContain('hang the meat on the rack');
    type(sim, 'hang the meat on the rack');
    expect([sim.p.inv.venison, sim.p.inv.hare]).toEqual([undefined, undefined]);
    expect(type(sim, 'take the smoked meat').join(' ')).toMatch(/not done yet/);
    // The fire goes out a quarter of the way in, and what is left waits for it.
    sim.state.flags['home.burns'] = sim.state.tick + 1200;
    sim.passTime(9600);
    expect(type(sim, 'take the smoked meat').join(' ')).toMatch(/fire out/);
    sim.state.flags['home.burns'] = sim.state.tick + 9600;
    sim.passTime(3000);
    expect(type(sim, 'take the smoked meat').join(' ')).toMatch(/not done yet/);
    sim.passTime(700);
    type(sim, 'take the smoked meat');
    expect(sim.p.inv.smokedmeat).toBe(4);
  });

  it('burns wood longer with a hide over the door, and rests a sleeper better under furs', () => {
    const sim = atHome();
    sim.give('firewood');
    sim.give('flint');
    sim.state.flags['home.burns'] = 0;
    type(sim, 'light the fire');
    const plain = Number(sim.state.flags['home.burns']) - sim.state.tick;
    stuffFor(sim, 'doorhide');
    type(sim, 'hang the deer hide over the door');
    expect(sim.state.flags['home.done.doorhide']).toBe(true);
    sim.give('firewood');
    sim.state.flags['home.burns'] = 0;
    type(sim, 'light the fire');
    expect((Number(sim.state.flags['home.burns']) - sim.state.tick) / plain).toBeCloseTo(1.5, 1);
    stuffFor(sim, 'furblanket');
    type(sim, 'make a fur blanket');
    type(sim, 'sleep');
    expect(Number(sim.state.flags.rested)).toBeGreaterThan(sim.state.tick);
    // Rested, there is a quarter more in everything done.
    const [a, b] = [game(), sim];
    for (const s of [a, b]) [s.p.skills.lore.lv, s.p.skills.lore.xp] = [50, 0];
    for (const s of [a, b]) gainSkill(s, 'lore', 4);
    expect(b.p.skills.lore.xp / a.p.skills.lore.xp).toBeCloseTo(1.25);
  });

  it('is told that a rack or a blanket is for a house, by somebody with none', () => {
    const sim = byFire();
    stuffFor(sim, 'furblanket');
    expect(type(sim, 'make a fur blanket').join(' ')).toMatch(/house/);
    expect(chosen(sim, 'what can i make')?.rows.some((r) => /blanket/.test(r.label))).toBe(false);
  });
});

describe('getting the stuff of it', () => {
  it('is offered a fire by day, once there is something to make and nothing lit', () => {
    const sim = game('wild_2_3', 160, 150);
    sim.rs.actors = [];
    sim.state.flags['sky.is'] = 'clear';
    sim.give('flint');
    sim.give('firewood');
    expect(offered(sim)).not.toContain('light hearth');
    stuffFor(sim, 'mittens');
    expect(offered(sim)).toContain('light hearth');
  });

  it('shoots at the animal that is named, whatever else is nearer, and at nothing if it is not here', () => {
    const sim = game('wild_3_3', 60, 140);
    sim.rs.actors = [];
    sim.give('bow');
    sim.p.weapon = 'bow';
    sim.spawn('ptarmigan', 90, 140);
    sim.spawn('deer', 200, 140);
    const deer = sim.rs.actors.find((a) => a.ref === 'deer')!;
    type(sim, 'shoot the deer');
    expect(sim.rs.shots[0]?.aim).toBe(deer.id);
    sim.rs.shots = [];
    sim.p.cd = {};
    type(sim, 'shoot the hare');
    expect(sim.rs.shots).toEqual([]);
  });

  it('leaves the hands alone when something is taken off that is not on', () => {
    const sim = byFire();
    sim.give('sword');
    sim.p.weapon = 'sword';
    expect(type(sim, 'take off the mittens').join(' ')).toMatch(/not got that on/);
    expect(sim.p.weapon).toBe('sword');
    sim.give('amberbead');
    type(sim, 'wear the bead');
    expect(type(sim, 'take off the bead').join(' ')).toMatch(/take off the amber bead/);
    expect(sim.p.weapon).toBe('sword');
  });

  it('is asked of whoever does it as anybody would ask', () => {
    const sim = game('village', 130, 140);
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom('village', 130, 140);
    sim.p.gold = 30;
    stuffFor(sim, 'ironarrows');
    type(sim, 'ask odd for some iron arrows');
    for (let i = 0; i < 200 && !sim.p.inv.ironarrows; i++) sim.step();
    expect(sim.p.inv.ironarrows).toBe(12);
  });
});
