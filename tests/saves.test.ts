import { describe, expect, it } from 'vitest';
import { roomOf } from '../src/engine/frontier';
import { questKey } from '../src/engine/rules';
import { Shell } from '../src/engine/shell';
import type { GameState } from '../src/engine/types';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

/**
 * Games saved by the game as it was on past days, each named for the day and the commit it was
 * made with. They were played there, not written by hand. Whenever what a saved game holds
 * changes, one from before the change belongs here (see the README).
 */
interface SaveFile {
  v: number;
  content: number;
  label: string;
  state: GameState;
}
const files = import.meta.glob<SaveFile>('./saves/*.json', { eager: true, import: 'default' });
const past = Object.entries(files).map(([path, file]) => ({ name: path.replace(/^.*\/|\.json$/g, ''), file }));
const fits = past.filter((p) => p.file.content === content.saveVersion);
const older = past.filter((p) => p.file.content !== content.saveVersion);

const AUTO = 'thanes-quest:save:auto';
type Kept = Map<string, string>;

function open(kept: Kept, set = (k: string, v: string): void => void kept.set(k, v)): Shell {
  const shell = new Shell(content, { get: (k) => kept.get(k) ?? null, set }, false, behaviours);
  shell.showTitle();
  return shell;
}
const rows = (shell: Shell): string[] => (shell.modal?.k === 'list' ? shell.modal.items : []);
const choose = (shell: Shell, row: string): void => {
  const m = shell.modal;
  if (m?.k !== 'list') throw new Error('no list is up');
  const i = m.items.findIndex((r) => r.startsWith(row));
  if (i < 0) throw new Error(`no "${row}" among ${m.items.join(', ')}`);
  shell.modals.shift();
  m.pick(i);
};
/** Read and put away every box that is up, down to a list or the open game. */
const readAll = (shell: Shell): string => {
  let said = '';
  for (let m = shell.modal; m && m.k !== 'list'; m = shell.modal) {
    said += m.k === 'msg' ? `${m.text} ` : '';
    shell.modals.shift();
  }
  return said;
};
/** Walk about and ask after things for a while, as somebody does who takes up a game again. */
const playOn = (shell: Shell, ticks: number): void => {
  const keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'];
  const lines = ['look', 'inventory', 'journal', 'skills', 'wait', 'about'];
  for (let i = 0; i < ticks; i++) {
    if (shell.modal) shell.keyDown(shell.modal.k === 'list' ? 'Escape' : 'Enter');
    else if (i % 20 === 0) keys.forEach((k, n) => (n === (i / 20) % 4 ? shell.keyDown(k) : shell.keyUp(k)));
    else if (i % 20 === 10) shell.submit(lines[Math.floor(i / 20) % lines.length]);
    shell.tick();
  }
};
const goodNumbers = (v: unknown): boolean => (typeof v === 'number' ? Number.isFinite(v) : v && typeof v === 'object' ? Object.values(v).every(goodNumbers) : true);

describe('games saved in the past', () => {
  it('are here from every version there has been of them', () => {
    const versions = new Set(past.map((p) => p.file.content));
    for (let v = 1; v <= content.saveVersion; v++) expect(versions.has(v), `a game saved at version ${v}`).toBe(true);
  });

  for (const { name, file } of fits)
    it(`${name} is taken up where it was left, with everything in it`, () => {
      const was = structuredClone(file.state);
      const shell = open(new Map([[AUTO, JSON.stringify(file)]]));
      let wrong: unknown;
      shell.trouble = (_, e) => (wrong = e);
      choose(shell, 'Continue');
      expect(wrong).toBeUndefined();
      const { state } = shell.sim;
      expect(state.room).toBe(was.room);
      expect(Math.hypot(state.player.x - was.player.x, state.player.y - was.player.y)).toBeLessThan(40);
      for (const k of ['inv', 'gold', 'weapon', 'shield', 'armor', 'trinket', 'words', 'spells'] as const) expect(state.player[k], k).toEqual(was.player[k]);
      for (const [k, s] of Object.entries(was.player.skills)) expect(state.player.skills[k], k).toEqual(s);
      // (Growth once waited to be chosen; it is given when the game is taken up, and mends as it is.)
      expect(state.player.hp).toBeGreaterThanOrEqual(was.player.hp);
      expect(state.score).toBeGreaterThanOrEqual(was.score);
      expect(state.tick).toBe(was.tick);
      for (const id of Object.keys(was.player.inv)) expect(content.items[id], id).toBeDefined();
      // Every story is at a stage there still is.
      for (const [k, v] of Object.entries(was.flags)) if (k.startsWith('quest:')) {
        const q = content.quests[k.slice(6)];
        expect(q, k).toBeDefined();
        // (The Elder's word about the sledge was once done before the burial it promised: it waits for that now.)
        const early = k === 'quest:bounty' && was.flags['bier.gone'] && !was.flags['bier.buried'];
        expect(state.flags[k], k).toBe(early ? 3 : v);
        if (v && Number(v) !== q.done) expect(q.stages[Number(v)], `${k} at ${v}`).toBeDefined();
      }
      // Nothing put down anywhere is gone.
      const lying = (s: GameState): number => Object.values(s.rooms).reduce((n, r) => n + (r.ground?.length ?? 0), 0);
      expect(lying(state)).toBe(lying(was));
      for (const [id, r] of Object.entries(state.rooms)) if (r.ground?.length) expect(roomOf(content, id), id).toBeDefined();

      playOn(shell, 240);
      expect(wrong).toBeUndefined();
      expect(goodNumbers(shell.sim.state)).toBe(true);
      shell.sim.p.dead = false;
      shell.save('Slot 1', true);
      expect(shell.restore('Slot 1')).toBe(true);
    });

  for (const { name, file } of older)
    it(`${name} cannot be gone on with: the player is told, and begins again with their silver`, () => {
      const raw = JSON.stringify(file);
      const kept: Kept = new Map([[AUTO, raw]]);
      const shell = open(kept);
      expect(rows(shell)).toEqual(['Begin a new saga', content.text.oldSaveRow]);
      choose(shell, content.text.oldSaveRow);
      expect(readAll(shell).replace(/\s+/g, ' ').trim()).toBe(content.text.oldSave);
      // Not now: back at the title, with nothing changed.
      choose(shell, 'Back');
      expect(rows(shell)).toContain(content.text.oldSaveRow);
      choose(shell, content.text.oldSaveRow);
      readAll(shell);
      choose(shell, 'Begin a new saga');
      expect(readAll(shell)).toContain('has a fire going');
      expect(shell.sim.state.room).toBe(content.start.room);
      expect(shell.sim.p.gold).toBe(Math.min(40, file.state.player.gold));
      expect(kept.get(AUTO)).toBe(raw);
      // The new saga is kept in its turn, and the old one put by.
      shell.modals = [];
      shell.tick();
      shell.save('auto', true);
      expect(kept.get('thanes-quest:old:auto')).toBe(raw);
      expect(rows(open(kept))[1]).toContain('Continue');
    });
});

describe('a saved game that is not as it should be', () => {
  const now = fits[fits.length - 1].file;

  it('with nothing told of the place it was left in goes on there, as if just walked into', () => {
    for (const { name, file: { ...file } } of fits)
      for (const room of [file.state.room, 'wild_-7_-6', 'village']) {
        file.state = structuredClone(file.state);
        file.state.room = room;
        delete file.state.rooms[room];
        const shell = open(new Map([[AUTO, JSON.stringify(file)]]));
        let wrong: unknown;
        shell.trouble = (_, e) => (wrong = e);
        choose(shell, 'Continue');
        expect(wrong, `${name} in ${room}`).toBeUndefined();
        expect(shell.sim.state.room).toBe(room);
        expect(shell.sim.rs, `${name} in ${room}`).toBeDefined();
        // (Somebody there may give them something, as they would anyone who came in; nothing is taken.)
        for (const [item, n] of Object.entries(file.state.player.inv)) expect(shell.sim.p.inv[item], `${name} in ${room}: ${item}`).toBeGreaterThanOrEqual(n);
        playOn(shell, 60);
        expect(goodNumbers(shell.sim.state)).toBe(true);
      }
  });

  it('from a place that is no more goes on from over it, and what was left there with it', () => {
    const file = structuredClone(now);
    const cellar = 'crypt_0_3';
    expect(roomOf(content, cellar)).toBeUndefined();
    file.state.rooms[cellar] = { ...structuredClone(file.state.rooms[file.state.room]), actors: [], ground: [{ item: 'pelt', x: 100, y: 140, id: 'g1' }] } as never;
    file.state.room = cellar;
    const shell = open(new Map([[AUTO, JSON.stringify(file)]]));
    choose(shell, 'Continue');
    expect(shell.sim.state.room).toBe('wild_0_3');
    shell.tick();
    expect(readAll(shell).replace(/\s+/g, ' ')).toContain('is not there any more');
    expect(shell.sim.state.rooms.wild_0_3.ground?.some((g) => g.item === 'pelt')).toBe(true);
    expect(shell.sim.p.inv).toEqual(now.state.player.inv);
    playOn(shell, 60);
  });

  it('made by a later version of the game says so', () => {
    const shell = open(new Map([[AUTO, JSON.stringify({ ...now, content: content.saveVersion + 1 })]]));
    choose(shell, content.text.newerSaveRow);
    expect(readAll(shell).replace(/\s+/g, ' ')).toContain('newer version');
  });

  it('damaged, gives way to the next best', () => {
    const cut = JSON.stringify(now).slice(0, 900);
    const kept: Kept = new Map([[AUTO, cut]]);
    choose(open(kept), content.text.brokenSaveRow);
    kept.set('thanes-quest:save:safe', JSON.stringify(now));
    const shell = open(kept);
    choose(shell, 'Continue');
    expect(shell.sim.state.room).toBe(now.state.room);
  });

  it('that will not load is reported, and the way back to the title is open', () => {
    const shell = open(new Map([[AUTO, JSON.stringify({ ...now, state: { ...now.state, rooms: null } })]]));
    const heard: string[] = [];
    shell.trouble = (what) => heard.push(what);
    choose(shell, 'Continue');
    expect(heard).toEqual(['restore']);
    expect(readAll(shell).replace(/\s+/g, ' ')).toContain('damaged');
    choose(shell, 'Back');
    expect(rows(shell)).toEqual(['Begin a new saga', content.text.brokenSaveRow]);
  });

  it('that the browser will not keep is told of once, and whenever the player asks for a save', () => {
    const shell = open(new Map(), () => {
      throw new Error('QuotaExceededError');
    });
    const heard: string[] = [];
    shell.trouble = (what) => heard.push(what);
    shell.modals = [];
    shell.save('auto', true);
    shell.save('auto', true);
    expect(heard).toEqual(['save']);
    const words = (): string => readAll(shell).replace(/\s+/g, ' ').trim();
    expect(words()).toBe(content.text.unkept);
    shell.save('Slot 1');
    expect(words()).toBe(content.text.unkept);
  });
});

describe('what has changed since a game was saved', () => {
  it('leaves nothing that cannot be finished: the wolves, killed before one of them was a dog', () => {
    const { file } = past.find((p) => p.name.endsWith('wolves-killed'))!;
    const was = file.state;
    expect([was.flags[questKey('wolves')], was.rooms.pinewood.dead.includes('wolf2')]).toEqual([1, true]);
    const shell = open(new Map([[AUTO, JSON.stringify(file)]]));
    choose(shell, 'Continue');
    const { sim } = shell;
    sim.enterRoom('pinewood', 160, 140);
    expect(sim.rs.actors.some((a) => a.ref === 'ash')).toBe(true);
  });

  it('and nothing that gives the story the lie', () => {
    const { file } = past.find((p) => p.name.endsWith('hall-lit'))!;
    const shell = open(new Map([[AUTO, JSON.stringify(file)]]));
    choose(shell, 'Continue');
    const { sim } = shell;
    // The wood was cleared, the grain is Gorm's again, and VETH has been learned.
    sim.enterRoom('pinewood', 160, 140);
    expect(sim.rs.actors.some((a) => a.ref === 'ash')).toBe(false);
    sim.enterRoom('camp', 160, 140);
    expect(sim.things().some((t) => t.id === 'sack')).toBe(false);
    expect(sim.fill('{veth.where}')).toBe('');
  });
});
