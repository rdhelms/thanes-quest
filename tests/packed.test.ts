import { describe, expect, it } from 'vitest';
import { packed } from '../src/engine/packed';
import { Shell } from '../src/engine/shell';
import { behaviours } from '../src/game/behaviours';
import { content } from '../src/game/content';

// On a phone held upright every row of offers is a row less of the game's words, and in a fight those
// say what the foe is about to do.

const wide = (s: string | null): number => (s ?? 'More...').length * 8 + 27;

describe('the offers on a phone', () => {
  it('are all shown where they fit', () => {
    const all = ['Look around', 'Map', 'Drink'];
    expect(packed(all, () => 0, wide, 4, 370)).toEqual({ shown: all, rest: [] });
  });

  it('keep to so many rows, the most wanted first, and in the order they came', () => {
    const all = ['Look around', 'Step aside (6 breath)', 'Stand your ground', 'Back away, facing them', 'VETH', 'ISKA', 'Cast Flame', 'Cast Light', 'Ready the bow'];
    const { shown, rest } = packed(all, (o) => (/Step|Stand|Back/.test(o) ? 0 : o === 'Look around' ? 3 : 1), wide, 2, 370);
    expect(shown).toEqual(expect.arrayContaining(['Step aside (6 breath)', 'Stand your ground']));
    expect(shown).not.toContain('Look around');
    expect([...shown, ...rest].sort()).toEqual([...all].sort());
    expect(shown).toEqual(all.filter((o) => shown.includes(o)));
  });

  it('put whatever was left out behind one button, and do it from there', () => {
    const kept: Record<string, string> = {};
    const shell = new Shell(content, { get: (k) => kept[k] ?? null, set: (k, v) => void (kept[k] = v) }, false, behaviours);
    shell.modals = [];
    shell.pads = true;
    shell.sim.p.words = ['veth', 'iska'].filter((w) => Object.values(content.words).some((x) => x.id === w));
    shell.sim.p.inv = { potion: 2, bow: 1, sword: 1 };
    const all = shell.suggest();
    const few = shell.buttons(1, 260, (l) => l.length * 8 + 27);
    expect(few.length).toBeLessThan(all.length);
    shell.submit(few[few.length - 1].line, 'offered');
    const m = shell.modal;
    expect(m?.k).toBe('list');
    expect(m?.k === 'list' && m.items.length + few.length - 1).toBe(all.length);
  });
});
