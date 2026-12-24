// A glimpse of somebody's life is told of in one place in a playthrough, and never in two.

import { expect, it } from 'vitest';
import { once, tellings, toldAt } from '../src/engine/glimpse';
import { content } from '../src/game/content';
import { glimpses } from '../tools/glimpses';
import type { Value } from '../src/engine/types';

it('tells of a glimpse where it is met first, there again, and nowhere else', () => {
  const flags: Record<string, Value> = {};
  const text = `A box.${once('box', ' Straw.', ' A child\'s boots.', ' A shirt.')}`;
  const first = toldAt(text, 'wild_1_1', flags);
  const second = toldAt(text, 'wild_2_1', flags);
  expect(new Set([first, second])).toEqual(new Set(["A box. A child's boots.", 'A box. A shirt.']));
  expect(toldAt(text, 'wild_3_1', flags)).toBe('A box. Straw.');
  // Asked again, each place says what it said.
  expect(toldAt(text, 'wild_1_1', flags)).toBe(first);
  expect(toldAt(text, 'wild_2_1', flags)).toBe(second);
  expect(tellings(text)).toEqual(["A box. A child's boots.", 'A box. A shirt.', 'A box. Straw.']);
});

it('keeps one vault\'s glimpses together, through all its rooms', () => {
  const flags: Record<string, Value> = {};
  const [a, b] = [once('barrow', 'Dust.', 'A broom.'), once('barrow', 'Stone.', 'A name.')];
  expect(toldAt(a, 'vault_4_-2_0', flags)).toBe('A broom.');
  expect(toldAt(b, 'vault_4_-2_3', flags)).toBe('A name.');
  expect(toldAt(b, 'vault_5_-2_0', flags)).toBe('Stone.');
});

it('has no glimpse told twice in the country within eight rings, read all through', () => {
  const { places, told, twice } = glimpses(content, 8);
  expect(places).toBeGreaterThan(200);
  expect(told).toBeGreaterThan(80);
  expect(twice).toEqual([]);
}, 120_000);
