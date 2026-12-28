// Anonymous play statistics: what the game notes as it is played, and what the server will write
// down of what a browser sends it.

import { describe, expect, it } from 'vitest';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';
import { beatOf } from '../src/stats';
import { MAX_BEATS, points, type Beat } from '../worker/play';

function memoryStore(): { get(k: string): string | null; set(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}

/** Press Enter until the boxes in front of the title screen are read, then choose a row on it. */
function begin(shell: Shell, row: number): void {
  const title = shell.modals.find((m) => m.k === 'list');
  if (title?.k !== 'list') throw new Error('no title screen');
  title.sel = row;
  while (shell.modal !== title) shell.keyDown('Enter');
  shell.keyDown('Enter');
}

describe('what the game notes as it is played', () => {
  it('a new game, the rooms reached, a score, a death and a win', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.showTitle();
    begin(shell, 0);
    expect(shell.beats).toEqual([{ e: 'start' }]);
    shell.beats = [];
    shell.modals = [];
    shell.sim.enterRoom('village', 160, 150);
    shell.tick();
    expect(shell.beats).toContainEqual({ e: 'room', d: 'village' });
    shell.sim.award('test.score', 1);
    shell.sim.win('Done.');
    shell.sim.die('Gone.');
    shell.tick();
    expect(shell.beats).toContainEqual({ e: 'score', d: 'test.score' });
    expect(shell.beats).toContainEqual({ e: 'won' });
    expect(shell.beats).toContainEqual({ e: 'died', d: 'village' });
    expect(shell.played).toBeGreaterThan(0);
  });

  it('a game taken up again is a continuation, and its old scores are not new', () => {
    const store = memoryStore();
    const first = new Shell(content, store, false, behaviours);
    first.modals = [];
    first.sim.enterRoom('village', 160, 150);
    first.sim.award('old.score', 1);
    first.tick();
    first.save('auto', true);
    const shell = new Shell(content, store, false, behaviours);
    shell.showTitle();
    begin(shell, 1);
    shell.tick();
    expect(shell.beats).toEqual([{ e: 'continue' }]);
  });

  it('counts lines typed, lines not understood, and offers chosen, without keeping what was typed', () => {
    const shell = new Shell(content, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.enterRoom('village', 160, 150);
    shell.tick();
    shell.submit('look');
    shell.submit('xyzzy plugh');
    shell.submit('look', 'offered');
    expect(shell.tally).toEqual({ typed: 2, unparsed: 1, offered: 1, pointed: 0 });
    expect(JSON.stringify(shell.beats)).not.toContain('xyzzy');
  });

  it('can be turned off in the settings, and stays off', () => {
    const store = memoryStore();
    const shell = new Shell(content, store, false, behaviours);
    shell.modals = [];
    shell.keyDown('Escape');
    const menu = shell.modal;
    if (menu?.k !== 'list') throw new Error('no menu');
    menu.sel = menu.items.indexOf('Settings');
    shell.keyDown('Enter');
    const settings = shell.modal;
    if (settings?.k !== 'list') throw new Error('no settings');
    settings.sel = settings.items.indexOf('Anonymous play statistics: on');
    expect(settings.sel).toBeGreaterThan(-1);
    shell.keyDown('Enter');
    expect(shell.settings.stats).toBe(false);
    expect(new Shell(content, store, false, behaviours).settings.stats).toBe(false);
  });
});

describe('what the server writes down', () => {
  /** A moment with everything the game sends in one. */
  const beat = (of: object): object => ({ room: 'village', score: 0, min: 0, typed: 0, unparsed: 0, offered: 0, pointed: 0, ...of });
  const batch = (beats: unknown[], v: unknown = 'a1b2c3d4e5f60718'): string => JSON.stringify({ v, touch: true, beats });

  it('a row for each moment, with the visit as its index', () => {
    const rows = points(batch([{ e: 'room', d: 'village', room: 'village', score: 3, min: 1.5, typed: 4, unparsed: 1, offered: 2, pointed: 7 }]), 'NO');
    expect(rows).toEqual([{ indexes: ['a1b2c3d4e5f60718'], blobs: ['room', 'village', 'village', 'touch', 'NO'], doubles: [3, 1.5, 4, 1, 2, 7] }]);
  });

  it('drops what is not a known moment, and any string that is not a short identifier', () => {
    const rows = points(batch([beat({ e: 'hack' }), null, beat({ e: 'died', d: 'my name is Sam and I live at 4 Elm St' })]));
    expect(rows).toHaveLength(1);
    expect(rows[0].blobs).toEqual(['died', '', 'village', 'touch', '']);
  });

  it('refuses a batch that is not one, and caps one that is too long', () => {
    expect(points('not json')).toEqual([]);
    expect(points(batch([beat({ e: 'open' })], ''))).toEqual([]);
    expect(points(batch([beat({ e: 'open' })], { x: 1 }))).toEqual([]);
    expect(points(batch(Array(MAX_BEATS + 20).fill(beat({ e: 'pulse' }))))).toHaveLength(MAX_BEATS);
  });

  it('refuses what the game would never have sent', () => {
    const open = beat({ e: 'open' });
    expect(points(batch([open]))).toHaveLength(1);
    for (const v of ['probe0022', 'judge_verify_001', 'A1B2C3D4E5F60718']) expect(points(batch([open], v))).toEqual([]);
    for (const not of [{ e: 'open' }, beat({ e: 'won', score: 999999, min: 1 }), beat({ e: 'won', d: 'x' }), beat({ e: 'open', room: '' }), beat({ e: 'open', score: -5 }), beat({ e: 'pulse', min: '3' })]) expect(points(batch([not, open]))).toHaveLength(1);
  });

  // Whatever game is taken up, from whatever day, everything it sends is to be written down.
  it.each(Object.entries(import.meta.glob<{ state: { room: string } }>('./saves/*.json', { eager: true, import: 'default' })))('writes down everything sent from %s', (_, file) => {
    const store = memoryStore();
    store.set('thanes-quest:save:auto', JSON.stringify(file));
    const shell = new Shell(content, store, false, behaviours);
    shell.showTitle();
    begin(shell, 1);
    for (let i = 0; i < 40; i++) shell.tick();
    shell.modals = [];
    shell.submit('look');
    shell.sim.enterRoom('village', 160, 150);
    shell.tick();
    shell.modals = [];
    shell.sim.win('Done.');
    shell.sim.die('Gone.');
    shell.tick();
    const beats = [{ e: 'open' }, ...shell.beats, { e: 'pulse' }].map((b) => beatOf(shell, b as Beat));
    expect(beats.map((b) => b.e)).toEqual(expect.arrayContaining(['room', 'won', 'died']));
    expect(points(batch(beats))).toHaveLength(beats.length);
  });
});
