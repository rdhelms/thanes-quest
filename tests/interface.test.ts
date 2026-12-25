// The player's side of the screen: the menu and the way back to it, the bag, the character
// sheet, the map, and the line across the top.

import { describe, expect, it } from 'vitest';
import { atlas, framed, middle, onScreen, placeName, pointer, under, within, type Atlas } from '../src/engine/atlas';
import { inventoryPage, itemActions, weighed } from '../src/engine/commands';
import { Renderer } from '../src/engine/render';
import { asksFeedback, type Offer, Shell, type Modal } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

function memoryStore(): { get(k: string): string | null; set(k: string, v: string): void } {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}

function playing(room = 'village', x = 160, y = 150, store = memoryStore()): Shell {
  const shell = new Shell(content, store, false, behaviours);
  shell.modals = [];
  shell.sim.enterRoom(room, x, y);
  shell.tick();
  shell.modals = [];
  return shell;
}

type List = Extract<Modal, { k: 'list' }>;

function list(shell: Shell): List {
  const m = shell.modal;
  if (m?.k !== 'list') throw new Error(`expected a menu, not ${m?.k ?? 'nothing'}`);
  return m;
}

/** Choose the row of the open menu that reads `label` (or starts with it). */
function choose(shell: Shell, label: string): void {
  const m = list(shell);
  const i = m.items.findIndex((it) => it === label || it.startsWith(label));
  if (i < 0) throw new Error(`no row "${label}" in ${m.items.join(' | ')}`);
  m.sel = i;
  shell.keyDown('Enter');
}

/** Let the game run until something is open that is not a message or a page, reading those as they come. */
function settle(shell: Shell): string[] {
  const said: string[] = [];
  for (let i = 0, quiet = 0; i < 400 && quiet < 3; i++) {
    const m = shell.modal;
    if (m?.k === 'list' || m?.k === 'map' || m?.k === 'feedback') break;
    if (m) {
      said.push(m.k === 'msg' ? m.text : m.lines.join(' '));
      shell.keyDown('Enter');
      quiet = 0;
    } else {
      shell.tick();
      quiet = shell.busy ? 0 : quiet + 1;
    }
  }
  return said;
}

/** Close whatever is open, the way a player would: Esc on a menu or the map, Enter on anything else. */
function close(shell: Shell): void {
  const m = shell.modal;
  shell.keyDown(m?.k === 'list' || m?.k === 'map' ? 'Escape' : 'Enter');
}

describe('going back', () => {
  it('comes back to the menu from everything it opens, with the cursor where it was', () => {
    for (const row of ['Bag', 'Map', 'Quests', 'Character', 'Journal', 'Save game', 'Restore game', 'Settings', 'How to play', 'Start again']) {
      const shell = playing();
      shell.keyDown('Escape');
      choose(shell, row);
      expect(shell.backToMenu).toBe(true);
      shell.tick();
      // Read and close whatever came of it, one box at a time, until the menu is back.
      for (let i = 0; i < 20 && !(shell.modal?.k === 'list' && list(shell).title === content.title); i++) {
        if (shell.modal) close(shell);
        else shell.tick();
      }
      const m = list(shell);
      expect(m.title, row).toBe(content.title);
      expect(m.items[m.sel], row).toBe(row);
      // Resume, and the game goes on with nothing waiting to come back.
      choose(shell, 'Resume');
      shell.tick();
      expect(shell.modal, row).toBeUndefined();
      expect(shell.backToMenu).toBe(false);
    }
  });

  it('goes back to the game from Esc on the menu itself', () => {
    const shell = playing();
    shell.keyDown('Escape');
    expect(list(shell).items[0]).toBe('Resume');
    shell.keyDown('Escape');
    shell.tick();
    expect(shell.modal).toBeUndefined();
  });

  it('gives every menu opened from the menu a last row that goes back', () => {
    for (const row of ['Save game', 'Restore game', 'Settings']) {
      const shell = playing();
      shell.keyDown('Escape');
      choose(shell, row);
      const sub = list(shell);
      expect(sub.items[sub.items.length - 1], row).toBe('Back');
      choose(shell, 'Back');
      expect(list(shell).title, row).toBe(content.title);
      expect(list(shell).items[list(shell).sel]).toBe(row);
    }
  });

  it('goes straight back to the game from what is opened directly', () => {
    const ways: [string, (s: Shell) => void][] = [
      ['F4', (s) => s.keyDown('F4')],
      ['Tab', (s) => s.keyDown('Tab')],
      ['F1', (s) => s.keyDown('F1')],
      ['map', (s) => s.submit('map')],
      ['journal', (s) => s.submit('journal')],
      ['skills', (s) => s.submit('skills')],
      ['deeds', (s) => s.submit('deeds')],
      ['inventory', (s) => s.submit('inventory')],
      ['save', (s) => s.submit('save')],
    ];
    for (const [name, open] of ways) {
      const shell = playing();
      open(shell);
      shell.tick();
      expect(shell.modal, name).toBeDefined();
      expect(shell.backToMenu, name).toBe(false);
      for (let i = 0; i < 12 && shell.modal; i++) close(shell);
      shell.tick();
      expect(shell.modal, name).toBeUndefined();
    }
  });

  it('leaves nothing to go back to after starting again, restoring, or dying', () => {
    const store = memoryStore();
    const shell = playing('village', 160, 150, store);
    shell.save('Slot 1', true);
    // Starting again, from the menu.
    shell.keyDown('Escape');
    choose(shell, 'Start again');
    choose(shell, 'Yes');
    expect(shell.backToMenu).toBe(false);
    shell.modals = [];
    shell.tick();
    expect(shell.modal).toBeUndefined();
    // Restoring, from the menu.
    shell.keyDown('Escape');
    choose(shell, 'Restore game');
    choose(shell, 'Slot 1');
    expect(shell.backToMenu).toBe(false);
    expect(shell.sim.state.room).toBe('village');
    shell.tick();
    expect(shell.modal).toBeUndefined();
    // Dying, with the bag waiting to come back after something chosen from it.
    shell.sim.give('bow');
    shell.keyDown('Escape');
    choose(shell, 'Bag');
    choose(shell, 'hunting bow');
    choose(shell, 'Ready');
    expect(shell.backToMenu).toBe(true);
    shell.sim.die('The cold takes you.');
    shell.tick();
    expect(shell.backToMenu).toBe(false);
    // The death box, and then the choice of what to do: and nothing else comes back after it.
    settle(shell);
    expect(list(shell).title).toBe(shell.sim.text('deathPrompt'));
  });
});

describe('the bag', () => {
  const kit = ['sword', 'bow', 'shield', 'mail', 'torc', 'potion', 'potion', 'cheese', 'torch', 'ember', 'pelt', 'crown'];

  function packed(): Shell {
    const shell = playing();
    for (const id of kit) shell.sim.give(id);
    shell.sim.p.gold = 37;
    return shell;
  }

  it('opens from Tab, from typing, and from the menu, as a row for each kind of thing', () => {
    for (const open of [(s: Shell) => s.keyDown('Tab'), (s: Shell) => s.submit('inventory'), (s: Shell) => (s.keyDown('Escape'), choose(s, 'Bag'))]) {
      const shell = packed();
      open(shell);
      const m = list(shell);
      expect(m.title).toContain('Your bag');
      expect(m.title).toContain('Silver: 37');
      // And how full the pack is: what is in hand or worn is not in it.
      expect(m.title).toContain(`Load: ${shell.sim.load()}/${shell.sim.limit()}`);
      expect(m.title).not.toMatch(/gold/i);
      // One row per kind, with the count and what they weigh, then a row to leave by.
      expect(m.items).toContain(weighed('red draught x2', 2));
      expect(m.items).toContain(weighed('wolf pelt', 3));
      expect(m.items.filter((it) => it.startsWith('red draught')).length).toBe(1);
      expect(m.items).toContain('iron sword (in hand)');
      expect(m.items).toContain('round shield (in hand)');
      expect(m.items.length).toBe(new Set(kit).size + 1);
      expect(['Close', 'Back']).toContain(m.items[m.items.length - 1]);
    }
  });

  it('says so when it is empty', () => {
    const shell = playing();
    shell.keyDown('Tab');
    const m = list(shell);
    expect(m.title).toContain(shell.sim.text('emptyHanded'));
    expect(m.items).toEqual(['Close']);
    choose(shell, 'Close');
    shell.tick();
    expect(shell.modal).toBeUndefined();
  });

  it('offers what can be done with each kind of thing', () => {
    const shell = packed();
    shell.sim.give('tomeFlame');
    shell.sim.give('token');
    shell.sim.give('glove');
    const sim = shell.sim;
    const acts = (id: string): string[] => itemActions(sim, id).map((a) => `${a.label}: ${a.line}`);
    expect(acts('potion')).toEqual(['Drink: drink potion', 'Drop: drop potion', 'Drop them all: drop all potion']);
    expect(acts('cheese')).toEqual(['Eat: eat cheese', 'Drop: drop cheese']);
    expect(acts('tomeFlame')).toEqual(['Read: read tome', 'Drop: drop tome']);
    expect(acts('torch')).toEqual(['Use: use torch', 'Drop: drop torch']);
    expect(acts('sword')).toEqual(['Put away: unequip sword', 'Drop: drop sword']);
    expect(acts('bow')).toEqual(['Ready: equip bow', 'Drop: drop bow']);
    expect(acts('shield')).toEqual(['Put away: unequip shield', 'Drop: drop shield']);
    expect(acts('mail')).toEqual(['Take off: unequip mail', 'Drop: drop mail']);
    expect(acts('torc')).toEqual(['Take off: unequip torc', 'Drop: drop torc']);
    expect(acts('token')).toEqual(['Wear: equip token', 'Drop: drop token']);
    // A pelt can be worn against the cold, over whatever else is worn.
    expect(acts('pelt')).toEqual(['Wear: equip pelt', 'What could it make?: make something from pelt', 'Drop: drop pelt']);
    // What a story needs is never to be put down, and offers nothing but what it is for.
    expect(acts('ember')).toEqual(['Use: use ember']);
    expect(acts('glove')).toEqual([]);
  });

  it('names the right one of two things that answer to the same word', () => {
    const shell = playing();
    shell.sim.give('sword');
    shell.sim.give('longsword');
    // Both are swords: the iron one, first in the pack, is "sword", and the steel one has to be called a longsword.
    expect(itemActions(shell.sim, 'sword').map((a) => a.line)).toEqual(['equip sword', 'drop sword']);
    expect(itemActions(shell.sim, 'longsword').map((a) => a.line)).toEqual(['unequip longsword', 'drop longsword']);
    // And with two books, each is called by the word that means it and not the other.
    shell.sim.give('tomeFlame');
    shell.sim.give('tomeFrost');
    expect(itemActions(shell.sim, 'tomeFlame').map((a) => a.line)).toEqual(['read tome', 'drop tome']);
    expect(itemActions(shell.sim, 'tomeFrost').map((a) => a.line)).toEqual(['read frost', 'drop frost']);
  });

  it('shows a thing, and its actions do just what typing them does', () => {
    const cases: [string, string, (s: Shell) => unknown][] = [
      ['red draught', 'Drink', (s) => [s.sim.p.hp, s.sim.p.inv.potion]],
      ["Gorm's cheese", 'Eat', (s) => [s.sim.p.hp, s.sim.p.inv.cheese]],
      ['hunting bow', 'Ready', (s) => [s.sim.p.weapon, s.sim.p.other]],
      ['mail shirt', 'Take off', (s) => s.sim.p.armor],
      ['iron torc', 'Take off', (s) => s.sim.p.trinket],
      ['round shield', 'Put away', (s) => [s.sim.p.weapon, s.sim.p.shield]],
    ];
    for (const [thing, action, state] of cases) {
      const a = packed();
      const b = packed();
      for (const s of [a, b]) s.sim.p.hp = 10;
      // One chooses it from the bag...
      a.keyDown('Tab');
      choose(a, thing);
      const page = list(a);
      expect(page.title.toLowerCase()).toContain(thing.toLowerCase());
      expect(page.lead).toBe(true);
      expect(page.items[page.items.length - 1]).toBe('Back');
      const line = itemActions(a.sim, Object.keys(a.sim.p.inv).find((id) => content.items[id].name === thing)!).find((x) => x.label === action)!.line;
      choose(a, action);
      const saidA = settle(a);
      // ...the other types it.
      b.submit(line);
      const saidB = settle(b);
      expect(saidA, thing).toEqual(saidB);
      expect(state(a), thing).toEqual(state(b));
      expect(saidA.length, thing).toBeGreaterThan(0);
    }
  });

  it('comes back to the bag after a thing that is not used up, and not after one that is', () => {
    const shell = packed();
    shell.keyDown('Tab');
    choose(shell, 'hunting bow');
    choose(shell, 'Ready');
    settle(shell);
    const back = list(shell);
    expect(back.title).toContain('Your bag');
    expect(back.items[back.sel]).toBe('hunting bow (in hand)');
    expect(shell.sim.p.weapon).toBe('bow');
    // Back out of the bag, and the game goes on.
    shell.keyDown('Escape');
    shell.tick();
    expect(shell.modal).toBeUndefined();

    shell.sim.p.hp = 10;
    shell.keyDown('Tab');
    choose(shell, 'red draught');
    choose(shell, 'Drink');
    settle(shell);
    expect(shell.modal).toBeUndefined();
    expect(shell.sim.p.hp).toBeGreaterThan(10);
  });

  it('goes back from a thing to the bag, by its last row or by Esc', () => {
    const shell = packed();
    shell.keyDown('Tab');
    choose(shell, 'wolf pelt');
    expect(list(shell).items).toEqual(['Wear', 'What could it make?', 'Drop', 'Back']);
    choose(shell, 'Back');
    expect(list(shell).title).toContain('Your bag');
    expect(list(shell).items[list(shell).sel]).toBe(weighed('wolf pelt', 3));
    choose(shell, 'mail shirt');
    shell.keyDown('Escape');
    expect(list(shell).items[list(shell).sel]).toBe('mail shirt (worn)');
  });

  it('calls the money silver', () => {
    const shell = packed();
    expect(inventoryPage(shell.sim).lines.join(' ')).toContain('Silver: 37');
    expect(inventoryPage(shell.sim).lines.join(' ')).not.toMatch(/gold/i);
  });
});

describe('the character sheet', () => {
  it('opens from SKILLS and from the menu, as a sheet with sections', () => {
    for (const open of [(s: Shell) => s.submit('skills'), (s: Shell) => (s.keyDown('Escape'), choose(s, 'Character'))]) {
      const shell = playing();
      shell.sim.state.flags.kills = 3;
      open(shell);
      shell.tick();
      const pages: Extract<Modal, { k: 'page' }>[] = [];
      while (shell.modal?.k === 'page') {
        pages.push(shell.modal);
        shell.keyDown('Enter');
      }
      expect(pages.length).toBe(3);
      expect(pages.every((p) => p.title === 'Character')).toBe(true);
      // Health, mana and stamina, what builds them, and no levels to count.
      const first = pages[0].lines;
      expect(first[0]).toMatch(/^Health +\d+\/\d+ +Mana +\d+\/\d+$/);
      expect(first[1]).toMatch(/^Stamina +\d+\/\d+ +Day +1$/);
      expect(pages.flatMap((p) => p.lines).join('\n')).not.toMatch(/level/i);
      // Skills are a section of their own, under a heading, and so are perks and travels.
      const heads = pages.flatMap((p) => (p.heads ?? []).map((i) => p.lines[i]));
      expect(heads[0]).toMatch(/^Skill +Next perk$/);
      expect(heads).toContain('Perks');
      expect(heads).toContain('Travels');
      expect(pages[2].lines.join('\n')).toMatch(/Foes felled +3/);
      expect(pages[1].lines.some((l) => /^Blade +\d+ +Riposte at \d+$/.test(l))).toBe(true);
    }
  });
});

describe('the map', () => {
  const opened = (room: string, flags: Record<string, unknown> = {}): { shell: Shell; m: { dx: number; dy: number }; a: Atlas } => {
    const shell = playing(room);
    Object.assign(shell.sim.state.flags, flags);
    shell.keyDown('F4');
    shell.tick();
    const m = shell.modal;
    if (m?.k !== 'map') throw new Error('expected the map');
    return { shell, m, a: atlas(shell.sim) };
  };
  const edge = { top: 60, right: 40, bottom: 120, left: 40 };

  it('is looked over as far as a step beyond what is known, and a tap finds the place it is on', { timeout: 30000 }, () => {
    const seen: Record<string, unknown> = {};
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 9; x++) seen[`seen.wild_${x}_${y}`] = true;
    const { shell, m, a } = opened('wild_2_1', seen);
    for (let i = 0; i < 6; i++) shell.keyDown('ArrowRight');
    expect(m.dx).toBe(6);
    // Walked to 9 east of the valley, known of to 10, seen from 2 east.
    for (let i = 0; i < 30; i++) shell.keyDown('ArrowRight');
    expect(m.dx).toBe(10 - 2 + 1);
    // Whatever the view, the place drawn at a point of the screen is the place a tap there points at.
    for (const z of [0.4, 1, 1.7])
      for (const [x, y] of [[-2, -2], [2, 1], [9, 0]]) {
        const v = within({ x: x * 100, y: y * 76, z, w: 390, h: 700 }, a, edge);
        expect(under(v, ...onScreen(v, ...middle(x, y)))).toEqual([x, y]);
      }
  });

  it('can bring any place it knows of clear of the words round it', () => {
    const { a } = opened('village', { 'goal.dolmen': 'dolmen' });
    for (const [w, h] of [[390, 760], [1280, 800], [844, 390]])
      for (const s of a.spots) {
        const [x, y] = middle(s.x, s.y);
        expect(pointer(within({ x, y, z: 1.7, w, h }, a, edge), s.x, s.y, edge), `${s.x},${s.y}`).toBeNull();
      }
  });

  it('can be dragged any way however little is known, and never clean out of sight', () => {
    const { a } = opened('village');
    // All of it fits in a window with room to spare.
    expect(Math.max((a.x1 - a.x0 + 1) * 100, (a.y1 - a.y0 + 1) * 76)).toBeLessThan(600);
    for (const [w, h] of [[390, 760], [1280, 800], [844, 390]])
      for (const z of [0.3, 0.9, 1.9]) {
        const [x, y] = middle(a.x, a.y);
        const v = framed({ x, y, z, w, h }, a, edge);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          // A short drag moves it by just so much, as it is opened.
          const near = within({ ...v, x: v.x + (dx * 40) / z, y: v.y + (dy * 40) / z }, a, edge);
          expect([(near.x - v.x) * z, (near.y - v.y) * z].map(Math.round), `${w}x${h} at ${z}`).toEqual([dx * 40 || 0, dy * 40 || 0]);
          // However long a one leaves some of what is known clear of the edges.
          const far = within({ ...v, x: v.x + dx * 1e5, y: v.y + dy * 1e5 }, a, edge);
          const [l, t] = onScreen(far, a.x0 * 100, a.y0 * 76);
          const [r, b] = onScreen(far, (a.x1 + 1) * 100, (a.y1 + 1) * 76);
          expect(Math.min(r, w - edge.right) - Math.max(l, edge.left)).toBeGreaterThan(20);
          expect(Math.min(b, h - edge.bottom) - Math.max(t, edge.top)).toBeGreaterThan(20);
        }
      }
  });

  it('points to anywhere you have been sent that is out of view', () => {
    // Fenn sends you to the Giant's Table, far to the south, beyond the first wall.
    const { shell, m, a } = opened('tarn', { 'goal.dolmen': 'dolmen' });
    const table = a.spots.find((s) => s.goal && !s.here)!;
    const [x, y] = middle(a.x, a.y);
    const v = { x, y, z: 1, w: 390, h: 700 };
    const p = pointer(v, table.x, table.y, edge)!;
    // It stands at the foot of what can be seen, and points down.
    expect(p.y).toBeCloseTo(700 - edge.bottom);
    expect(Math.sin(p.turn)).toBeGreaterThan(0.9);
    // The page takes the map there; and where you stand is then what is out of view.
    shell.pointMap(table.x - a.x, table.y - a.y);
    expect(placeName(shell.sim, a, m.dx, m.dy).name).toBe("The Giant's Table");
    const [tx, ty] = middle(table.x, table.y);
    expect(Math.sin(pointer({ ...v, x: tx, y: ty }, a.x, a.y, edge)!.turn)).toBeLessThan(-0.9);
  });

  it('draws a wall once from both sides of it, and the paths of the valley only where they have been walked', () => {
    const { a } = opened('village', { 'seen.wild_6_0': true, 'seen.wild_7_0': true, 'seen.wild_1_0': true, 'seen.farm': true });
    expect(a.walls.filter((w) => w.x === 7 && w.y === 0 && w.way === 'down')).toHaveLength(1);
    const ways = a.paths.map((p) => `${p.x},${p.y}:${[...p.sides].sort().join('')}`).sort();
    expect(ways).toEqual(['0,0:e', '1,0:ew', '2,0:w']);
  });

  it('marks places with names of their own', async () => {
    const { chart } = await import('../src/engine/frontier');
    const shell = playing('village');
    const cells = chart(content, shell.sim.state.flags, shell.sim.state.room);
    expect(cells.find((c) => c.here)?.named).toBe(true);
  });
});

describe('the line across the top', () => {
  it('has room for four figures of score and of silver', () => {
    const shell = playing();
    shell.sim.state.score = 9999;
    shell.sim.p.gold = 9999;
    const r = new Renderer();
    const fb = r.draw(shell);
    // The health bar's label stands where it always does, clear of the silver.
    const ink = (x0: number, x1: number): number => {
      let n = 0;
      for (let y = 0; y < 8; y++) for (let x = x0; x < x1; x++) if (fb[y * 320 + x] === 0) n++;
      return n;
    };
    // Something is drawn for the silver, and nothing is drawn between it and the health bar.
    expect(ink(113, 204)).toBeGreaterThan(0);
    expect(ink(203, 206)).toBe(0);
  });
});

describe('playing without typing', () => {
  /** The line the shell last sent as if typed: F3 brings it back to the typing line. */
  function lastLine(shell: Shell): string {
    shell.keyDown('F3');
    const line = shell.input;
    shell.input = '';
    return line;
  }

  /** A game in the village with every spell and runeword known, and nobody else about unless wanted. */
  function learned(alone = true): Shell {
    const shell = playing('village', 160, 150);
    for (const id of Object.keys(content.spells)) shell.sim.teach(id);
    for (const w of Object.values(content.words)) shell.sim.teach(w.id);
    if (alone) shell.sim.rs.actors = [];
    return shell;
  }

  it('offers a draught first in a fight, once there is a wound for it, at a number that does not change', () => {
    const shell = playing('pinewood', 200, 132);
    const sim = shell.sim;
    sim.give('potion');
    sim.give('potion');
    const foe = sim.rs.actors.find((a) => a.kind === 'enemy')!;
    sim.rs.actors = [foe];
    foe.x = sim.p.x + 40;
    foe.y = sim.p.y;
    const drink = (): Offer => shell.suggest().find((o) => o.line === 'drink potion')!;
    // Carried, it is always offered, with the count on it.
    expect(drink()).toMatchObject({ label: 'Drink a draught (2)' });
    const key = drink().key;
    expect(shell.suggest()[0].line).not.toBe('drink potion');
    sim.p.hp = sim.p.maxHp - 5;
    expect(shell.suggest()[0]).toEqual({ label: 'Drink a draught (2)', line: 'drink potion', key });
    // Out of the fight it goes back among the rest, still at the same number.
    sim.rs.actors = [];
    expect(shell.suggest()[0].line).not.toBe('drink potion');
    expect(drink().key).toBe(key);
  });

  it('keeps a draught pressed by mistake at full health', () => {
    const shell = playing('village', 160, 150);
    shell.sim.give('potion');
    shell.submit('drink potion');
    settle(shell);
    expect(shell.sim.p.inv.potion).toBe(1);
    shell.sim.p.hp -= 10;
    shell.submit('drink potion');
    settle(shell);
    expect(shell.sim.p.inv.potion ?? 0).toBe(0);
  });

  it('runs the offer showing a digit from that key, on an empty line with nothing open', () => {
    const offers = learned().suggest();
    const keys = offers.map((o) => o.key).filter(Boolean) as string[];
    // Spells that share a button leave the numbers they have in a fight unused, for the rest to keep theirs.
    expect(keys.length).toBeGreaterThanOrEqual(6);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      const s = learned();
      s.keyDown(key);
      expect(s.input, key).toBe('');
      expect(lastLine(s), key).toBe(offers.find((o) => o.key === key)!.line);
    }
    // And it does what typing the line does.
    const [a, b] = [learned(), learned()];
    const word = offers.find((o) => o.line === 'veth')!;
    a.keyDown(word.key!);
    b.submit('veth');
    const said = settle(a);
    expect(said).toEqual(settle(b));
    expect(said.length).toBeGreaterThan(0);
  });

  it('keeps the numbers of what is known and carried while what is about comes and goes', () => {
    const shell = learned(false);
    const sim = shell.sim;
    sim.give('potion');
    const keys = (): Record<string, string | undefined> => Object.fromEntries(shell.suggest().map((o) => [o.line, o.key]));
    const alone = keys();
    // Beside somebody, with something lying in reach, and dark coming on: more is offered...
    const who = sim.rs.actors.find((a) => a.kind === 'npc' && content.chars[a.ref])!;
    sim.p.x = who.x - 16;
    sim.p.y = who.y;
    sim.putDown('cheese', 1, sim.p.x - 10, sim.p.y);
    const busy = keys();
    expect('take cheese' in busy).toBe(true);
    // ...but the words, the spells and the draught keep their keys.
    for (const line of [...Object.values(content.words).map((w) => w.verb), 'cast flame', 'drink potion']) expect(busy[line], line).toBe(alone[line]);
    // A word just spoken stays where it was, with the wait on it.
    const veth = shell.suggest().findIndex((o) => o.line === 'veth');
    expect(shell.suggest()[veth].wait).toBeUndefined();
    sim.p.cd['word:veth'] = 40;
    expect(shell.suggest()[veth]).toMatchObject({ line: 'veth', key: alone.veth, wait: 2 });
  });

  it('leaves digits to be typed further along a line, and never starts a line with one', () => {
    const shell = learned();
    for (const ch of 'drop 3') shell.keyDown(ch);
    expect(shell.input).toBe('drop 3');
    expect(lastLine(shell)).toBe('');
    // A number with no offer behind it does nothing at all.
    const few = playing('village', 160, 150);
    few.sim.rs.actors = [];
    expect(few.suggest().length).toBeLessThan(9);
    few.keyDown('9');
    expect(few.input).toBe('');
    expect(lastLine(few)).toBe('');
    // Where the offers are shown without numbers (a touch screen), digits are only digits.
    const plain = learned();
    plain.digits = false;
    plain.keyDown('1');
    expect(plain.input).toBe('1');
  });

  it('gives a digit to whatever box is open, not to the offers behind it', () => {
    const shell = learned();
    shell.keyDown('Tab');
    const bag = list(shell);
    shell.keyDown('1');
    expect(shell.modal).toBe(bag);
    shell.keyDown('Escape');
    shell.tick();
    expect(shell.modal).toBeUndefined();
    expect(lastLine(shell)).toBe('');
    // A message is waiting to be read: nothing is offered, and a digit runs nothing.
    shell.message('Wait.');
    expect(shell.suggest()).toEqual([]);
    shell.keyDown('1');
    expect(lastLine(shell)).toBe('');
  });

  it('offers what belongs to the spot first, then the runewords, then the rest', () => {
    const shell = learned(false);
    const sim = shell.sim;
    // Beside somebody, with something lying in reach, hurt, and a draught in the pack.
    const who = sim.rs.actors.find((a) => a.kind === 'npc' && content.chars[a.ref])!;
    sim.p.x = who.x - 16;
    sim.p.y = who.y;
    sim.putDown('cheese', 1, sim.p.x - 10, sim.p.y);
    sim.give('potion');
    sim.p.hp = 5;
    const offers = shell.suggest();
    const lines = offers.map((s) => s.line);
    const at = (line: string): number => lines.indexOf(line);
    const words = Object.values(content.words).map((w) => w.verb);
    // Hurt, the spell that mends has a button of its own; the rest share one.
    const spells = ['cast mend', 'cast'];
    // Looking about and the map never move from the front; what is here comes straight after them.
    expect(lines.slice(0, 3)).toEqual(['look', 'map', `talk to ${content.chars[who.ref].nouns[0]}`]);
    expect(at('take cheese')).toBeGreaterThan(2);
    for (const w of [...words, ...spells, 'drink potion']) expect(at(w), w).toBeGreaterThan(at('take cheese'));
    for (const s of spells) expect(at(s), s).toBeGreaterThan(Math.max(...words.map(at)));
    // The words and spells hold the first numbers; what is here is numbered after them.
    expect(offers[at(words[0])].key).toBe('1');
    expect(offers[0].key).toBeUndefined();
  });

  it('never offers more than will fit, and it is spells that go unshown, not runewords', () => {
    // A game with more spells than anybody could want.
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`extra${i}`, { ...Object.values(content.spells)[0], id: `extra${i}`, name: `Extra ${i}` }]));
    const shell = new Shell({ ...content, spells: { ...content.spells, ...many } }, memoryStore(), false, behaviours);
    shell.modals = [];
    shell.sim.enterRoom('village', 160, 150);
    shell.tick();
    shell.modals = [];
    for (const id of Object.keys(many)) shell.sim.teach(id);
    for (const w of Object.values(content.words)) shell.sim.teach(w.id);
    // In a fight, when each of them has a button.
    shell.sim.spawn('wolf', 200, 150);
    const offers = shell.suggest();
    expect(offers.length).toBe(16);
    const lines = offers.map((s) => s.line);
    for (const w of Object.values(content.words)) expect(lines).toContain(w.verb);
    expect(lines).toContain('look');
    expect(new Set(lines).size).toBe(lines.length);
    for (const o of offers) expect(['label', 'line', 'key', 'wait']).toEqual(expect.arrayContaining(Object.keys(o)));
  });

  it('walks over and talks to somebody who is clicked on, as typing it would', () => {
    const fresh = (): Shell => playing('village', 160, 150);
    const [a, b] = [fresh(), fresh()];
    // Whoever is furthest off: there must be a walk in it.
    const far = (s: Shell) => s.sim.rs.actors.filter((k) => k.kind === 'npc' && content.chars[k.ref]).sort((p, q) => Math.abs(q.x - s.sim.p.x) - Math.abs(p.x - s.sim.p.x))[0];
    const who = far(a);
    const def = content.chars[who.ref];
    expect(a.sim.within(who.x, who.y, 48)).toBe(false);
    // Anywhere on the figure will do: the middle of it, here.
    const [x, y] = [Math.round(who.x), Math.round(who.y) - 18];
    expect(a.aim(x, y)).toBe(`Talk to ${def.name}`);
    a.point(x, y);
    a.tick();
    expect(a.busy).toBe(true);
    b.submit(`talk to ${def.nouns[0]}`);
    const said = settle(a);
    expect(said).toEqual(settle(b));
    expect(said.length).toBeGreaterThan(0);
    expect(a.sim.within(who.x, who.y, 60)).toBe(true);
    expect([a.sim.p.x, a.sim.p.y]).toEqual([b.sim.p.x, b.sim.p.y]);
    expect(a.modal?.k).toBe(b.modal?.k);
    // Nothing was typed, and nothing is left for Enter to repeat.
    expect(a.input).toBe('');
    expect(lastLine(a)).toBe('');
  });

  it('walks over and takes a thing that is clicked on', () => {
    const shell = playing('village', 60, 160);
    const sim = shell.sim;
    sim.rs.actors = [];
    sim.putDown('cheese', 1, 230, 160);
    const pile = sim.things().find((t) => t.take === 'cheese')!;
    expect(sim.within(pile.x, pile.y, pile.reach ?? 30)).toBe(false);
    expect(shell.aim(pile.x, pile.y - 3)).toMatch(/^Take the /);
    shell.point(pile.x, pile.y - 3);
    shell.tick();
    expect(shell.busy).toBe(true);
    const said = settle(shell);
    expect(sim.p.inv.cheese).toBe(1);
    expect(sim.things().some((t) => t.take === 'cheese')).toBe(false);
    expect(said.length).toBeGreaterThan(0);
    expect(sim.within(pile.x, pile.y, pile.reach ?? 30)).toBe(true);
  });

  it('walks over and looks at any other thing that is clicked on, and then offers what can be tried', () => {
    const shell = playing('ford', 60, 160);
    const sim = shell.sim;
    sim.rs.actors = [];
    // Something that is not to be taken, with something to try, clear of any door.
    const thing = sim.things().find((t) => !t.take && t.try?.length && shell.aim(t.x, t.y - 4)?.startsWith('Look at the '))!;
    expect(thing).toBeDefined();
    const noun = shell.aim(thing.x, thing.y - 4)!.slice('Look at the '.length);
    expect(sim.within(thing.x, thing.y, thing.reach ?? 30)).toBe(false);
    shell.point(thing.x, thing.y - 4);
    shell.tick();
    expect(shell.busy).toBe(true);
    const said = settle(shell);
    expect(sim.within(thing.x, thing.y, thing.reach ?? 30)).toBe(true);
    const typed = playing('ford', 60, 160);
    typed.submit(`look at ${noun}`);
    expect(said).toEqual(settle(typed));
    expect(said.length).toBeGreaterThan(0);
    expect(shell.suggest().map((s) => s.line)).toContain(thing.try![0]);
  });

  it("walks over to Halla's fire to make something by it, low as she keeps it", () => {
    const shell = playing('inn', 200, 140);
    shell.sim.give('feather');
    shell.sim.give('resin');
    shell.submit('make fire arrows');
    settle(shell);
    expect(shell.sim.p.inv.firearrows).toBe(6);
  });

  it('shoots at game that is pointed at with a bow in hand, and with none walks', () => {
    const shell = playing('wild_3_3', 60, 140);
    const sim = shell.sim;
    sim.rs.actors = [];
    sim.spawn('deer', 160, 140);
    const deer = sim.rs.actors[0];
    expect(shell.aim(160, 132)).toBeNull();
    sim.give('bow');
    sim.p.weapon = 'bow';
    expect(shell.aim(160, 132)).toBe('Shoot the red deer');
    shell.point(160, 132);
    shell.tick();
    expect(sim.rs.shots[0]?.aim).toBe(deer.id);
  });

  it('only walks when the click is on bare ground, far scenery, a door, or the edge of the picture', () => {
    const shell = playing('village', 160, 150);
    const sim = shell.sim;
    sim.rs.actors = [];
    // Scenery that can be seen from anywhere has a place in the picture only to hang its words on.
    for (const t of sim.things().filter((k) => (k.reach ?? 30) > 100)) expect(shell.aim(t.x, t.y - 2)?.endsWith(` ${t.nouns[0]}`) ?? false, t.id).toBe(false);
    // A door is gone through, as it always was, whatever stands by it.
    const door = sim.room.doors![0];
    const [dx, dy] = [Math.round((door.x0 + door.x1) / 2), Math.round((door.y0 + door.y1) / 2)];
    expect(shell.aim(dx, dy - 10)).toBeNull();
    shell.point(dx, dy - 10);
    shell.tick();
    expect(shell.busy).toBe(false);
    for (let i = 0; i < 400 && sim.state.room === 'village'; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
    expect(sim.state.room).toBe(door.to);
    // And the top edge of the picture is the way north.
    const out = playing('ford', 160, 150);
    const north = out.sim.room.exits!.n;
    expect(out.aim(160, 20)).toBeNull();
    out.point(160, 20);
    for (let i = 0; i < 400 && out.sim.state.room === 'ford'; i++) out.modal ? out.keyDown('Enter') : out.tick();
    expect(north).toBeDefined();
    expect(out.sim.state.room).toBe(north);
  });

  it('does not walk off the top of the picture for a click on a building that stands in it', () => {
    const shell = playing('village', 160, 150);
    const sim = shell.sim;
    sim.rs.actors = [];
    const sc = sim.scene();
    // Up on a wall of the hall, above the ground, away from its door: no way north.
    const doors = sim.room.doors ?? [];
    let wall: [number, number] | null = null;
    for (let y = 20; y < sc.walkTop && !wall; y++)
      for (let x = 20; x < 140 && !wall; x++)
        if (sc.pri[y * 320 + x] > sc.walkTop + 6 && !doors.some((d) => x >= d.x0 - 8 && x <= d.x1 + 8)) wall = [x, y];
    expect(wall).not.toBeNull();
    expect(shell.edgeAt(...wall!)).toBeNull();
    shell.point(...wall!);
    for (let i = 0; i < 400; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
    expect(sim.state.room).toBe('village');
    // The open sky over the way between the halls still is the way north.
    expect(shell.edgeAt(160, 10)).toBe('n');
  });

  it('lets a finger that only nearly covers somebody talk to them, where a mouse would walk', () => {
    const near = (loose: boolean): Shell => {
      const s = playing('village', 160, 150);
      const who = s.sim.rs.actors.find((k) => k.kind === 'npc' && content.chars[k.ref] && Math.abs(k.x - 160) > 40)!;
      s.sim.rs.actors = [who];
      s.point(Math.round(who.x) + 13, Math.round(who.y) + 7, loose);
      s.tick();
      return s;
    };
    expect(near(true).busy).toBe(true);
    expect(near(false).busy).toBe(false);
  });

  it('strikes up no conversation with something that means harm: a click closes with it, then strikes', () => {
    const shell = playing('village', 100, 150);
    const sim = shell.sim;
    sim.rs.actors = [];
    sim.spawn('wolf', 220, 150);
    const wolf = sim.rs.actors[0];
    expect(shell.aim(Math.round(wolf.x), Math.round(wolf.y) - 8)).toMatch(/^Fight the /);
    shell.point(Math.round(wolf.x), Math.round(wolf.y) - 8);
    shell.tick();
    // A walk, and no line sent on the player's behalf.
    expect(shell.heading).not.toBeNull();
    expect(shell.busy).toBe(false);
    // Face to face, the same click is a swing.
    wolf.x = sim.p.x + 14;
    wolf.y = sim.p.y;
    sim.p.dir = 'right';
    shell.point(Math.round(wolf.x), Math.round(wolf.y) - 8);
    shell.tick();
    expect(sim.p.act).toBe('swing');
  });

  it('points at nothing while a box is open', () => {
    const shell = playing('village', 160, 150);
    const who = shell.sim.rs.actors.find((a) => a.kind === 'npc')!;
    shell.keyDown('Tab');
    expect(shell.aim(Math.round(who.x), Math.round(who.y) - 18)).toBeNull();
    shell.point(Math.round(who.x), Math.round(who.y) - 18);
    shell.keyDown('Escape');
    shell.tick();
    expect(shell.busy).toBe(false);
    expect(shell.heading).toBeNull();
  });
});

describe('the front of the game', () => {
  // The page shows a way out to the rest of Daventry only where the game is standing at its own
  // front door: the title screen and the main menu. Nothing opened from them is the front.
  it('is the title screen and the main menu, and nothing else', () => {
    const fresh = new Shell(content, memoryStore(), false, behaviours);
    fresh.showTitle();
    expect(list(fresh).front).toBe(true);

    const shell = playing();
    expect(shell.modal).toBeUndefined();
    shell.keyDown('Escape');
    expect(list(shell).items[0]).toBe('Resume');
    expect(list(shell).front).toBe(true);
    // The bag, opened from the menu, is not; coming back to the menu is.
    list(shell).sel = 1;
    shell.keyDown('Enter');
    expect(list(shell).title).toContain('Your bag');
    expect(list(shell).front).toBeFalsy();
    shell.keyDown('Escape');
    expect(list(shell).front).toBe(true);
    // Nor is a conversation.
    const talk = playing();
    talk.submit('talk to sigga');
    for (let i = 0; i < 200 && talk.modal?.k !== 'list'; i++) talk.modal ? talk.keyDown('Enter') : talk.tick();
    expect(list(talk).front).toBeFalsy();
  });
});

describe('typing over what is open', () => {
  const type = (shell: Shell, text: string): void => void [...text].forEach((k) => shell.keyDown(k));

  it('keeps every letter typed while a message is up, and sends the line with the Enter that puts it away', () => {
    const shell = playing();
    shell.message('A wolf howls.');
    type(shell, 'look at sign');
    expect(shell.modal?.k).toBe('msg');
    expect(shell.input).toBe('look at sign');
    shell.keyDown('Enter');
    expect(shell.modal).toBeUndefined();
    expect(shell.input).toBe('');
    expect(shell.tally.typed).toBe(1);
    expect(settle(shell).join(' ')).toContain('sign');
  });

  it('still puts a message away with a space, on an empty line', () => {
    const shell = playing();
    shell.message('A wolf howls.');
    shell.keyDown(' ');
    expect(shell.modal).toBeUndefined();
    expect(shell.input).toBe('');
  });

  it('does not repeat the last line for an Enter pressed just after the last box went', () => {
    const shell = playing();
    shell.submit('look');
    settle(shell);
    shell.message('One more.');
    shell.keyDown('Enter');
    shell.keyDown('Enter');
    expect(shell.tally.typed).toBe(1);
    for (let i = 0; i < 30; i++) shell.tick();
    shell.keyDown('Enter');
    expect(shell.tally.typed).toBe(2);
  });

  it('sends a line typed over a conversation, and puts the conversation away instead of choosing from it', () => {
    const shell = playing();
    shell.submit('talk to sigga');
    for (let i = 0; i < 200 && shell.modal?.k !== 'list'; i++) shell.modal ? shell.keyDown('Enter') : shell.tick();
    const talk = list(shell);
    const gold = shell.sim.p.gold;
    type(shell, 'look');
    shell.keyDown('Enter');
    expect(shell.modal).not.toBe(talk);
    expect(shell.tally.typed).toBe(2);
    expect(shell.sim.p.gold).toBe(gold);
  });

  it('types nothing into a choice that has to be made', () => {
    const shell = playing();
    shell.modals.unshift({ k: 'list', title: 'Choose', items: ['Health', 'Mana'], sel: 0, cancel: false, pick: () => {} });
    type(shell, 'look');
    expect(shell.input).toBe('');
  });
});

describe('keeping the game', () => {
  it('keeps what was earned in a room, not only what there was on entering it', () => {
    const store = memoryStore();
    const shell = playing('village', 220, 154, store);
    shell.submit('talk to sigga');
    settle(shell);
    shell.keyDown('Escape');
    for (let i = 0; i < 3; i++) shell.tick();
    const earned = shell.sim.state.score;
    expect(earned).toBeGreaterThan(0);
    const fresh = new Shell(content, store, false, behaviours);
    fresh.showTitle();
    expect(list(fresh).items[1]).toBe(`Continue: Hollowmere, ${earned} renown`);
    expect(fresh.restore('auto')).toBe(true);
    expect(fresh.sim.state.score).toBe(earned);
  });

  it('is not kept while something is hunting, and a death is tried again from before the fight', () => {
    const store = memoryStore();
    const shell = playing('village', 160, 150, store);
    shell.sim.state.score = 5;
    shell.keep();
    shell.sim.enterRoom('pinewood', 300, 140);
    shell.tick();
    const entered = store.get('thanes-quest:save:auto');
    shell.sim.state.score = 9;
    shell.keep();
    expect(store.get('thanes-quest:save:auto')).toBe(entered);
    shell.sim.die('The cold takes you.');
    shell.tick();
    settle(shell);
    expect(list(shell).items).toEqual(['Try again from Hollowmere', 'Restore a saved game', 'Start again']);
    // Leaving the page now and continuing from the title must not bring the fight back either.
    const later = new Shell(content, store, false, behaviours);
    later.showTitle();
    expect(list(later).items[1]).toBe('Continue: Hollowmere, 5 renown');
    choose(shell, 'Try again');
    expect(shell.sim.state.room).toBe('village');
    expect(shell.sim.p.dead).toBe(false);
  });
});

describe('feedback', () => {
  it('is asked for by typing it, in the ways people put it, and not by lines that mean something else', () => {
    for (const line of ['feedback', 'Feedback!', 'send feedback', 'give feedback', 'leave some feedback', 'bug', 'BUG', 'report a bug', 'report bug', 'bug report', 'I found a bug', 'there is a bug', "there's a bug", 'file a bug', 'report a problem'])
      expect(asksFeedback(line), line).toBe(true);
    for (const line of ['look', 'talk to sigga', 'look at bug', 'kill bug', 'feedback the wolf', 'report to marta', 'ask fenn about bug'])
      expect(asksFeedback(line), line).toBe(false);
  });

  it('opens the same box from the menu and from typing, and while it is open the world waits and no key acts in it', () => {
    const shell = playing();
    shell.keyDown('Escape');
    choose(shell, 'Send feedback');
    expect(shell.modal?.k).toBe('feedback');
    shell.closeFeedback(false);
    // Put away unsent, it goes back to the menu it was opened from.
    expect(list(shell).title).toBe(content.title);
    shell.keyDown('Escape');
    expect(shell.modal).toBeUndefined();

    shell.submit('report a bug');
    expect(shell.modal?.k).toBe('feedback');
    const tick = shell.sim.state.tick;
    const { x, y } = shell.sim.p;
    for (const key of ['ArrowLeft', 'a', 'w', 'Control', ' ', 'Tab', 'Enter', '1', 'F4', 'Shift']) shell.keyDown(key);
    shell.point(20, 100);
    shell.press();
    for (let i = 0; i < 60; i++) shell.tick();
    expect(shell.sim.state.tick).toBe(tick);
    expect([shell.sim.p.x, shell.sim.p.y]).toEqual([x, y]);
    expect(shell.input).toBe('');
    expect(shell.modals.map((m) => m.k)).toEqual(['feedback']);
    expect(shell.suggest()).toEqual([]);
    // Esc that strays past the box puts it away; nothing else does.
    shell.keyDown('Escape');
    expect(shell.modal).toBeUndefined();
    shell.keyUp('ArrowLeft');
    shell.keyUp('Shift');
    shell.tick();
    expect(shell.sim.state.tick).toBe(tick + 1);
  });

  it('thanks the player once their words are sent', () => {
    const shell = playing();
    shell.submit('feedback');
    shell.closeFeedback(true);
    expect(shell.modal?.k === 'msg' && shell.modal.text).toContain('Thank you');
  });

  it('says where the player is: the place by name, the story, the score, and the last lines of play', () => {
    const shell = playing();
    shell.submit('look');
    for (let i = 0; i < 20 && !shell.modal; i++) shell.tick();
    shell.keyDown('Enter');
    shell.submit('xyzzy');
    for (let i = 0; i < 20 && !shell.modal; i++) shell.tick();
    shell.keyDown('Enter');
    const w = shell.whereabouts();
    expect(w.room).toBe('village');
    expect(w.place).toBe(shell.sim.room.name);
    expect(w.story).toBe('hearth 0');
    expect(w.score).toBe(shell.sim.state.score);
    expect(w.recent).toContain('> look');
    expect(w.recent).toContain('> xyzzy');
    expect(w.recent.length).toBeGreaterThanOrEqual(4);
    Object.assign(shell.sim.state.flags, { 'quest:hearth': 5, 'quest:north': 2, 'quest:wolves': 2 });
    const later = shell.whereabouts();
    expect(later.story).toBe('north 2');
    expect(later.quests).toMatchObject({ hearth: '5/5 (done)', north: '2/8', wolves: '2/2 (done)' });
  });
});

describe('a newcomer who only taps', () => {
  /** Let the world run, reading whatever boxes come up; what was noted under the picture is kept. */
  const run = (shell: Shell, ticks: number): void => {
    for (let i = 0; i < ticks; i++) {
      if (shell.modal) shell.keyDown('Enter');
      else shell.tick();
    }
  };

  it('can always get out of a room with a roof on: a button, or a tap at the edge of the picture', () => {
    for (const room of ['inn', 'hall', 'hut']) {
      const shell = playing(room, 200, 150);
      expect(shell.suggest().map((o) => o.label)).toContain('Go out');
      shell.point(160, 197);
      run(shell, 400);
      expect(shell.sim.room.scene.kind).toBe('outdoor');
      const side = playing(room, 200, 150);
      side.point(316, 150);
      run(side, 400);
      expect(side.sim.room.scene.kind).toBe('outdoor');
    }
  });

  it('is shown where the tarn is when sent to it, and the mark goes once Fenn is found', () => {
    const shell = playing('hall', 200, 140);
    const sim = shell.sim;
    for (const f of ['hearth.lit', 'marta.met']) sim.state.flags[f] = true;
    sim.state.flags['quest:hearth'] = 5;
    sim.enterRoom('hall', 200, 140);
    shell.submit('talk to marta');
    run(shell, 200);
    expect(sim.state.flags['goal.fenn']).toBe('tarn');
    expect(sim.state.flags['quest:north']).toBe(1);
  });

  it('is warned off by the camper at the watchtower, and not shot from the road', () => {
    // Come in off the road from the north, and walk down it.
    const shell = playing('tower', 164, 94);
    shell.point(160, 150);
    let said = '';
    for (let i = 0; i < 400; i++) {
      if (shell.modal) shell.keyDown('Enter');
      else shell.tick();
      said += ' ' + shell.noteText;
    }
    expect(said).toContain('Far enough');
    expect(shell.sim.p.hp).toBe(shell.sim.p.maxHp);
    expect(shell.suggest().map((o) => o.label)).toContain('Talk to the camper');
  });

  it('is told in words what has seen them, and what is hurting them', () => {
    const shell = playing('pinewood', 240, 128);
    shell.point(100, 122);
    let said = '';
    for (let i = 0; i < 300; i++) {
      if (shell.modal) shell.keyDown('Enter');
      else {
        if (shell.yourMove) shell.submit('stand your ground', 'offered');
        shell.tick();
      }
      said += ' ' + shell.noteText;
    }
    expect(said).toMatch(/A wolf gets up under the pines/);
    expect(said).toMatch(/teeth in you|has your arm/);
  });
});
