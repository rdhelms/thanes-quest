// What the country runs short of, and who brings it: engine/stores.ts, and the wants in engine/country.ts
// that a draught, a haunch or a load on somebody's back will answer. A whole year of it is `npm run qa -- trade`.

import { describe, expect, it } from 'vitest';
import { command } from '../src/engine/commands';
import type { Need } from '../src/engine/country';
import { knownOf } from '../src/engine/brew';
import { wildId } from '../src/engine/frontier';
import { priceOf } from '../src/engine/price';
import { lived, moveIn } from '../src/engine/settle';
import { Shell } from '../src/engine/shell';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { countryOf } from '../src/engine/works';
import type { ActorState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { finished } from '../tools/finished';
import { game } from './helpers';
import './whole';

const said = (sim: Sim): string => sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ');
const type = (sim: Sim, line: string): string => (sim.drain(), command(sim, line), said(sim));
function days(sim: Sim, n: number): void {
  for (let left = Math.round(n * DAY_LENGTH); left > 0; left -= 400) {
    sim.passTime(Math.min(400, left));
    sim.state.tick += 19 - (sim.state.tick % 20);
    sim.step();
  }
}
/** Something wanted at a place, as if it had come the day before, with nothing else wanted anywhere. */
function want(sim: Sim, id: string, need: Need, more: Record<string, string> = {}): void {
  const f = sim.state.flags;
  for (const k of Object.keys(f)) if (k.startsWith('need.')) delete f[k];
  Object.assign(f, { [`need.${id}`]: need, [`need.${id}.from`]: Number(f['year.day']) - 1 });
  for (const [k, v] of Object.entries(more)) f[`need.${id}.${k}`] = v;
}
/** A finished saga with three places lived in, a morning on, standing at one of them with nothing carried. */
function at(need: Need, more: Record<string, string> = {}): { sim: Sim; id: string; shell: Shell } {
  const shell = finished(3);
  const { sim } = shell;
  days(sim, 0.1);
  const id = lived(sim)[0].id;
  want(sim, id, need, more);
  for (const k of Object.keys(sim.p.inv)) delete sim.p.inv[k];
  sim.enterRoom(id, 160, 150);
  sim.drain();
  return { sim, id, shell };
}

describe('what people want that can be brought to them', () => {
  const defs = content.country!.needs;
  for (const need of ['chill', 'cut', 'breath', 'nerves', 'shy', 'dark'] as Need[])
    it(`is answered by the right draught, and not by another: ${need}`, () => {
      const { sim, id } = at(need);
      expect(type(sim, 'look')).toContain(defs[need].look.split('%w').pop()!.split('.')[0].trim().slice(0, 30));
      sim.p.inv['brew:sick'] = 1;
      type(sim, defs[need].say);
      expect(sim.state.flags[`need.${id}`], 'nobody is given what would make them worse').toBe(need);
      const effect = [defs[need].brew!].flat()[0];
      sim.p.inv[`brew:${effect}`] = 1;
      expect(type(sim, defs[need].say)).not.toBe('');
      expect(sim.state.flags[`need.${id}`]).toBeUndefined();
      expect(sim.p.inv[`brew:${effect}`] ?? 0).toBe(0);
      expect(sim.p.inv['brew:sick']).toBe(1);
      expect(sim.state.flags[`taught.${need}`], 'a plain one is nothing to learn from').toBeUndefined();
    });

  it('is answered better by a draught with more good in it: the house keeps well, and learns it', () => {
    const { sim, id } = at('chill');
    sim.p.inv['brew:hush+warm'] = 1;
    expect(type(sim, defs.chill.say)).toContain(content.country!.words.strong);
    expect(sim.state.flags['taught.chill']).toBeDefined();
    expect(sim.state.flags[`hale.${id}`]).toBeDefined();
  });

  it('asks which of two sorts to give, and takes the answer', () => {
    const { sim, id } = at('chill');
    Object.assign(sim.p.inv, { 'brew:warm': 1, 'brew:hush+warm': 1 });
    command(sim, defs.chill.say);
    const ask = sim.drain().find((e) => e.t === 'choose');
    expect(ask?.t === 'choose' && ask.rows.length).toBe(3);
    expect(sim.state.flags[`need.${id}`]).toBe('chill');
    type(sim, ask!.t === 'choose' ? ask!.rows[1].line! : '');
    expect(sim.p.inv['brew:hush+warm'] ?? 0).toBe(0);
    expect(sim.p.inv['brew:warm']).toBe(1);
  });

  describe('with one flask, and two houses wanting it', () => {
    const two = (): { sim: Sim; id: string; other: string; rows: string[] } => {
      const { sim, id } = at('chill');
      const other = lived(sim)[1].id;
      Object.assign(sim.state.flags, { [`need.${other}`]: 'chill', [`need.${other}.from`]: Number(sim.state.flags['year.day']) - 1 });
      sim.p.inv['brew:warm'] = 1;
      command(sim, defs.chill.say);
      const ask = sim.drain().find((e) => e.t === 'choose');
      expect(sim.p.inv['brew:warm'], 'nothing is given until it is settled').toBe(1);
      return { sim, id, other, rows: ask?.t === 'choose' ? ask.rows.map((r) => r.line ?? '') : [] };
    };
    it('gives the whole of it to one', () => {
      const { sim, id, other, rows } = two();
      type(sim, rows[0]);
      expect([sim.state.flags[`need.${id}`], sim.state.flags[`need.${other}`]]).toEqual([undefined, 'chill']);
      expect(sim.p.inv['brew:warm'] ?? 0).toBe(0);
    });
    it('goes halves, and both are right in a day or two', () => {
      const { sim, id, other, rows } = two();
      type(sim, rows[1]);
      expect(sim.p.inv['brew:warm'] ?? 0).toBe(0);
      expect([sim.state.flags[`need.${id}`], sim.state.flags[`need.${other}`]]).toEqual(['chill', 'chill']);
      expect(type(sim, 'look')).toContain(content.country!.words.easedLook);
      sim.enterRoom('ford', 160, 150);
      days(sim, 2.2);
      expect(sim.state.flags[`did.chill.${id}`]).toBeDefined();
      expect(sim.state.flags[`helped.${other}`]).toBeDefined();
    });
    it('is kept back for the other, who is then on the map', () => {
      const { sim, id, other, rows } = two();
      type(sim, rows[2]);
      expect(sim.state.flags[`need.${id}`]).toBe('chill');
      expect(sim.p.inv['brew:warm']).toBe(1);
      expect(sim.state.flags[`need.${other}.told`]).toBe(true);
    });
  });

  it('is answered by meat, and by skins, by name or by the button', () => {
    for (const [need, item, line] of [['hides', 'deerhide', 'give them the deerhide'], ['hides', 'pelt', defs.hides.say], ['shy', 'venison', 'give venison'], ['iron', 'ore', 'give them the iron-stone']] as [Need, string, string][]) {
      const { sim, id } = at(need);
      sim.p.inv[item] = 1;
      type(sim, line);
      expect(sim.state.flags[`need.${id}`], line).toBeUndefined();
      expect(sim.p.inv[item] ?? 0, line).toBe(0);
    }
  });

  it('takes what there is, and is not done until there is enough', () => {
    const { sim, id } = at('shy');
    sim.p.inv.hare = 1;
    expect(type(sim, 'give them the hare')).toContain('not quite enough');
    expect(sim.state.flags[`need.${id}`]).toBe('shy');
    sim.p.inv.hare = 1;
    type(sim, 'give them the hare');
    expect(sim.state.flags[`need.${id}`]).toBeUndefined();
  });

  it('comes with word of what to brew for it, for somebody who knows of nothing', () => {
    const { sim } = at('nerves');
    for (const k of Object.keys(sim.state.flags)) if (k.startsWith('brew.k.')) delete sim.state.flags[k];
    const def = content.chars[lived(sim)[0].who];
    sim.p.hp = sim.p.maxHp;
    const word = countryOf(sim)!.greet(sim, def);
    expect(word).toBeTruthy();
    expect(defs.nerves.cure!.every((p) => knownOf(sim, p).includes('still'))).toBe(true);
    expect(said(sim)).toContain('brewed together');
  });

  it('is seen to by people themselves, once they have been shown how', () => {
    const { sim, id } = at('cut');
    sim.state.flags['taught.cut'] = Number(sim.state.flags['year.day']) - 5;
    sim.enterRoom('ford', 160, 150);
    days(sim, 2);
    expect(sim.state.flags[`need.${id}`]).not.toBe('cut');
    expect(String(sim.state.flags['country.news'])).toContain(`cut.taught|${id}`);
  });
});

describe('a load that is waiting on the weather', () => {
  it('can be carried on to whoever it is for, by somebody with room for it', () => {
    const { sim, id, shell } = at('late');
    const from = lived(sim)[1].id;
    sim.state.flags[`need.${id}.den`] = from;
    sim.enterRoom(from, 160, 150);
    shell.modals = [];
    expect(shell.suggest().some((o) => o.line === 'take the load')).toBe(true);
    sim.p.inv.firewood = 11;
    expect(type(sim, 'take the load')).toBe(content.country!.load.full);
    sim.p.inv.firewood = 0;
    const room = sim.limit();
    type(sim, 'take the load');
    expect(sim.p.inv.load).toBe(1);
    expect(sim.limit()).toBe(room - 12);
    sim.enterRoom(id, 160, 150);
    days(sim, 0.01);
    expect(sim.p.inv.load ?? 0).toBe(0);
    expect(sim.state.flags[`need.${id}`]).toBeUndefined();
    expect(sim.limit()).toBe(room);
  });

  it('is put down when nobody is waiting for it any more', () => {
    const { sim, id } = at('late', { den: 'led' });
    sim.enterRoom('ford', 160, 150);
    sim.p.inv.load = 1;
    days(sim, 0.01);
    expect(sim.p.inv.load).toBe(1);
    delete sim.state.flags[`need.${id}`];
    days(sim, 0.01);
    expect(sim.p.inv.load ?? 0).toBe(0);
  });
});

describe('what the village has by it', () => {
  it('makes a thing dearer when it is short and cheaper when there is plenty, and what is sold counts', () => {
    const { sim } = at('cut');
    const f = sim.state.flags;
    delete f['mart.food.is'];
    const usual = priceOf(sim, 'halla.venison');
    Object.assign(f, { 'mart.food': 0, 'mart.food.is': 'low' });
    expect(priceOf(sim, 'halla.venison')).toBeGreaterThan(usual);
    sim.enterRoom('inn', 160, 150);
    expect(type(sim, 'look')).toContain('nothing on them but themselves');
    const halla = sim.rs.actors.find((a) => a.ref === 'halla')!;
    [sim.p.x, sim.p.y] = [halla.x + 12, halla.y + 2];
    sim.p.inv.venison = 4;
    type(sim, 'sell all the venison');
    expect(Number(f['mart.food'])).toBeGreaterThan(5);
    expect(f['mart.food.is'], 'and it is short no longer').not.toBe('low');
  });
});

describe('ground that is hunted', () => {
  const kill = (sim: Sim): void => countryOf(sim)!.felled(sim, { id: 'dyn:1', ref: 'deer' } as ActorState);
  it('has nothing left on it after enough of them, for some days', () => {
    const { sim } = at('cut');
    const id = wildId(1, 2);
    sim.enterRoom(id, 160, 150);
    kill(sim), kill(sim);
    expect(countryOf(sim)!.thin(sim, id)).toBe(false);
    sim.drain();
    kill(sim);
    expect(said(sim)).toBe(content.country!.thin.note);
    expect(countryOf(sim)!.thin(sim, id)).toBe(true);
    expect(type(sim, 'look')).toContain('last hunting');
    sim.enterRoom('ford', 160, 150);
    days(sim, 6);
    expect(countryOf(sim)!.thin(sim, id)).toBe(false);
  });
});

describe('before the end', () => {
  it('brings people wants from the time there are houses lived in, and takes them away with the winter', () => {
    const sim = game('village');
    sim.state.flags['hearth.lit'] = true;
    moveIn(sim, wildId(1, 3)), moveIn(sim, wildId(2, -3));
    const seen = new Set<string>();
    for (let d = 0; d < 14; d++) {
      days(sim, 1);
      for (const [k, v] of Object.entries(sim.state.flags)) if (/^need\.[^.]+$/.test(k)) seen.add(String(v));
    }
    expect(seen.size).toBeGreaterThan(3);
    for (const n of ['hay', 'stack', 'roof', 'wolves', 'stray', 'snow']) expect(seen.has(n), n).toBe(false);
    expect(sim.state.flags['year.tick']).toBeUndefined();
    Object.assign(sim.state.flags, { 'winter.broken': true, 'thaw.home': true });
    days(sim, 0.01);
    expect(Object.keys(sim.state.flags).filter((k) => /^need\.[^.]+$/.test(k))).toEqual([]);
  });
});

describe('what people see when they look at the player', () => {
  it('is a wound, before anything else, and how handy they have grown, once', () => {
    const sim = game('village');
    sim.enterRoom('inn', 160, 150);
    const toke = content.chars.toke;
    const greet = (): string | null => countryOf(sim)!.greet(sim, toke);
    expect(greet()).toBeNull();
    sim.p.skills.archery.lv = 12;
    sim.p.hp = 1;
    expect(greet()).toBe(content.voices!.toke.says.hurt[0]);
    expect(greet()).toBe(content.voices!.toke.says['handy.archery'][0]);
    expect(greet()).toBeNull();
    sim.p.skills.archery.lv = 24;
    expect(greet()).toBe(content.voices!.toke.says['handy.archery'][1]);
  });

  it('is a goodbye in their own words, tapped as well as typed', () => {
    const mem = new Map<string, string>();
    const shell = new Shell(content, { get: (k) => mem.get(k) ?? null, set: (k, v) => void mem.set(k, v) }, false, behaviours);
    shell.modals = [];
    const { sim } = shell;
    sim.state.flags['hearth.lit'] = true;
    sim.enterRoom('inn', 160, 150);
    const halla = sim.rs.actors.find((a) => a.ref === 'halla')!;
    [sim.p.x, sim.p.y] = [halla.x, halla.y + 24];
    sim.drain();
    const talk = shell as unknown as { talkingTo: string | null; openTalk(): void };
    talk.talkingTo = 'halla';
    talk.openTalk();
    const menu = shell.modals[shell.modals.length - 1] as unknown as { items: string[]; pick(i: number): void };
    menu.pick(menu.items.length - 1);
    expect(content.voices!.halla.says.bye).toContain(said(sim));
    expect(talk.talkingTo).toBeNull();
  });
});
