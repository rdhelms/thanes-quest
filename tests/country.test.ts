// What goes on in the country once the story is over: src/engine/country.ts, run by the day. The long
// look at it, a year of it with everything said and drawn read through, is `npm run qa -- year`.

import { describe, expect, it } from 'vitest';
import { command } from '../src/engine/commands';
import { roomOf, wildId } from '../src/engine/frontier';
import { tasks } from '../src/engine/goals';
import { lived, moveIn, settled } from '../src/engine/settle';
import { Shell } from '../src/engine/shell';
import { DAY_LENGTH, Sim } from '../src/engine/sim';
import { yearNow } from '../src/engine/thaw';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { finished } from '../tools/finished';
import './whole';

const said = (sim: Sim): string => sim.drain().flatMap((e) => (e.t === 'say' || e.t === 'note' ? [e.text] : [])).join(' ');
const type = (sim: Sim, line: string): string => (sim.drain(), command(sim, line), said(sim));
/** The clock run on by so many days, with the hero indoors. */
function days(sim: Sim, n: number): void {
  for (let left = Math.round(n * DAY_LENGTH); left > 0; left -= 400) {
    sim.passTime(Math.min(400, left));
    sim.state.tick += 19 - (sim.state.tick % 20);
    sim.step();
  }
}
const needs = (sim: Sim): string[] => Object.keys(sim.state.flags).filter((k) => /^need\.[^.]+$/.test(k) && sim.state.flags[k]);
/** Something wanted at a place, as if it had come the day before. */
function want(sim: Sim, id: string, need: string, more: Record<string, string> = {}): void {
  Object.assign(sim.state.flags, { [`need.${id}`]: need, [`need.${id}.from`]: Number(sim.state.flags['year.day']) - 1 });
  for (const [k, v] of Object.entries(more)) sim.state.flags[`need.${id}.${k}`] = v;
}

describe('the country after the end', () => {
  it('begins with the spring, and goes round in twenty days', () => {
    const { sim } = finished(0);
    days(sim, 0.1);
    const seen: string[] = [];
    for (let d = 0; d < 21; d++) {
      const s = yearNow(sim)!.season;
      if (seen[seen.length - 1] !== s) seen.push(s);
      days(sim, 1);
    }
    expect(seen).toEqual(['spring', 'summer', 'autumn', 'winter', 'spring']);
  });

  it('does not begin before the feast is over, and wants nothing before it does', () => {
    const { sim } = finished(3);
    sim.state.flags['hall.thaw'] = true;
    days(sim, 6);
    expect(sim.state.flags['year.tick']).toBeUndefined();
    expect(needs(sim)).toEqual([]);
  });

  it('goes the same way every time, however the days are come at', () => {
    const [a, b] = [finished(3).sim, finished(3).sim];
    days(a, 0.1), days(b, 0.1);
    // Day by day, or all at once.
    const until = a.state.tick + 9 * DAY_LENGTH;
    while (a.state.tick < until) days(a, 0.5);
    b.state.tick = a.state.tick - 1;
    b.step();
    const kept = (sim: Sim): object => Object.fromEntries(Object.entries(sim.state.flags).filter(([k]) => /^(need|did|shut|poor|last|year)\./.test(k)));
    expect(kept(b)).toEqual(kept(a));
  });

  it('has something wanted most days, that can be seen, and seen to, once', () => {
    const { sim } = finished(3);
    let had = 0;
    for (let d = 0; d < 10; d++) days(sim, 1), needs(sim).length && had++;
    expect(had).toBeGreaterThan(5);
    const id = lived(sim)[0].id;
    for (const k of needs(sim)) delete sim.state.flags[k];
    want(sim, id, 'roof');
    sim.enterRoom(id, 160, 150);
    expect(type(sim, 'look')).toContain(content.country!.needs.roof.look.split('%')[0]);
    sim.p.inv.firewood = 3;
    expect(type(sim, content.country!.needs.roof.say)).not.toBe('');
    expect(sim.state.flags[`need.${id}`]).toBeUndefined();
    expect(sim.p.inv.firewood).toBeLessThan(3);
    expect(type(sim, 'look')).not.toContain(content.country!.needs.roof.look.split('%')[0]);
  });

  it('keeps a load that was fetched on the quest list until it is brought, and takes it in when the hero comes', () => {
    const { sim } = finished(3);
    days(sim, 1);
    const id = lived(sim)[0].id;
    for (const k of Object.keys(sim.state.flags)) if (k.startsWith('need.')) delete sim.state.flags[k];
    want(sim, id, 'late', { den: 'led', told: 'yes' });
    const { load } = content.country!;
    sim.p.inv[load.item] = 1;
    sim.enterRoom('inn', 160, 150);
    const listed = (): boolean => tasks(sim).open.some((t) => t.id.startsWith(`want:${id}:late`) && t.at === id);
    expect(listed()).toBe(true);
    sim.enterRoom(id, 160, 150);
    for (let i = 0; i < 60; i++) sim.step();
    type(sim, 'give them the load');
    expect(sim.p.inv[load.item] ?? 0).toBe(0);
    expect(sim.state.flags[`need.${id}`]).toBeFalsy();
    expect(listed()).toBe(false);
  });

  it('shuts a house up for the winter if nobody has put by for it, and opens it again in the spring', () => {
    // A hunter's house, by itself, with meat enough and nobody down the road to send it wood.
    const { sim } = finished(0);
    moveIn(sim, wildId(-2, 4));
    const was = lived(sim).map((p) => p.id).sort();
    days(sim, 0.1);
    // (And nobody who cuts wood comes to live near by, either.)
    sim.state.flags['year.came'] = 99;
    const start = Number(sim.state.flags['year.tick']);
    days(sim, (start + 19.9 * DAY_LENGTH - sim.state.tick) / DAY_LENGTH);
    const shut = was.filter((id) => !settled(sim, id));
    expect(shut.length).toBeGreaterThan(0);
    // What was done for it is not undone.
    for (const id of shut) expect(sim.state.flags[`back.${id}.roof`]).toBeTruthy();
    days(sim, 3);
    expect(was.filter((id) => !settled(sim, id))).toEqual([]);
  });

  it('is told of by whoever is spoken to first, and not a second time that day', () => {
    const { sim } = finished(3);
    days(sim, 0.1);
    const id = lived(sim)[0].id;
    for (const k of needs(sim)) delete sim.state.flags[k];
    want(sim, id, 'roof');
    const name = roomOf(content, id)!.name.replace(/^The /, '');
    sim.enterRoom('inn', 160, 150);
    const halla = sim.rs.actors.find((a) => a.ref === 'halla')!;
    [sim.p.x, sim.p.y] = [halla.x + 12, halla.y + 2];
    // (She says who she is first.)
    const heard = [1, 2, 3, 4].map(() => type(sim, 'talk to halla'));
    expect(heard.filter((t) => t.includes(name)).length).toBe(1);
    expect(sim.state.flags[`goal.${id}`], 'and it is on the map').toBeTruthy();
    // Asked what people are saying, she has what came in from the north, once, and then this.
    expect(type(sim, 'ask halla about work')).not.toContain(name);
    expect(type(sim, 'ask halla about work')).toContain(name);
  });

  it('is taken up by a saga that was finished before there was any of it', () => {
    const { sim } = finished(3);
    // A month of days played on in the old spring that never ended.
    sim.state.tick += 40 * DAY_LENGTH;
    sim.step();
    for (let i = 0; i < 20; i++) sim.step();
    expect(yearNow(sim)!.season).toBe('spring');
    expect(lived(sim).length).toBe(3);
  });

  it('has gone on for a day when somebody comes back to it on another day, and not when they come straight back', () => {
    let now = 1e12;
    const mem = new Map<string, string>();
    const store = { get: (k: string): string | null => mem.get(k) ?? null, set: (k: string, v: string): void => void mem.set(k, v) };
    const first = new Shell(content, store, false, behaviours);
    first.clock = () => now;
    const { sim } = finished(3);
    days(sim, 0.4);
    sim.enterRoom('village', 160, 150);
    mem.set('thanes-quest:save:auto', JSON.stringify({ v: 1, content: content.saveVersion, label: 'x', state: sim.state, at: now }));
    const again = (): Shell => {
      const shell = new Shell(content, store, false, behaviours);
      shell.clock = () => now;
      shell.showTitle();
      shell.keyDown('Enter');
      shell.tick();
      return shell;
    };
    now += 60_000;
    const soon = again();
    expect(soon.sim.state.tick).toBeLessThan(sim.state.tick + 5);
    expect(soon.noteText).toMatch(/The first day of spring\.$/);
    now += 9 * 3600_000;
    const later = again();
    expect(later.sim.state.tick - sim.state.tick).toBeGreaterThan(DAY_LENGTH * 0.3);
    expect(later.sim.state.flags['year.day']).toBe(Number(sim.state.flags['year.day']) + 1);
    expect(later.noteText).toContain('since yesterday');
    expect(later.sim.state.room).toBe('village');
  });
});
