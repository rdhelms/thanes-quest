import { describe, expect, it } from 'vitest';
import { notePages, wrap } from '../src/engine/font';
import '../src/game/all';
import { content } from '../src/game/content';
import { cutRows } from '../tools/cut';

/** Everything written that could be shown as a passing note, and is longer than the box for one. */
function longTexts(): string[] {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (typeof v === 'string') return void (v.length > 160 && v.length < 420 && !v.includes('\n') && out.add(v));
    if (v && typeof v === 'object') for (const x of Object.values(v)) walk(x);
  };
  walk(content.chars);
  walk(content.text);
  return [...out];
}

describe('nothing said is cut short', () => {
  it('has room for every row of every menu', () => {
    const { read, long } = cutRows();
    expect(read).toBeGreaterThan(200);
    expect(long).toEqual([]);
  });

  it('shows a passing note whole, or says that there is more', () => {
    expect(notePages('Short enough.', 40)).toEqual([['Short enough.']]);
    const texts = longTexts();
    expect(texts.length).toBeGreaterThan(50);
    for (const t of texts) {
      const pages = notePages(t, 40);
      const said = pages.map((p) => p.join(' '));
      for (const p of pages) expect(p.length, t).toBeLessThanOrEqual(4);
      said.slice(0, -1).forEach((p) => expect(p, t).toMatch(/ \(more\)$/));
      expect(said.map((p) => p.replace(/ \(more\)$/, '')).join(' ').replace(/\s+/g, ' ')).toBe(wrap(t, 40).join(' ').replace(/\s+/g, ' '));
      // Each part ends where a sentence does, unless the sentence alone is longer than the box.
      const sentences = t.split(/(?<=[.!?]['"]?) +/);
      if (sentences.every((s) => s.length < 120)) said.slice(0, -1).forEach((p) => expect(p, t).toMatch(/[.!?]['"]? \(more\)$/));
    }
  });
});
