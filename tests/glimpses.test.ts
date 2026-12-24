// A glimpse of somebody's life is told of in one place in a playthrough, and never in two.

import { expect, it } from 'vitest';
import { once, tellings, toldAt } from '../src/engine/glimpse';
import { roomOf, wildId } from '../src/engine/frontier';
import { content } from '../src/game/content';
import { game, type } from './helpers';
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

it('are settled on before anything is picked out of a text, by any word of it', () => {
  let read = 0;
  for (let x = -4; x <= 4; x++)
    for (const y of [-4, 4]) {
      const room = roomOf(content, wildId(x, y));
      if (!room) continue;
      const sim = game(room.id, 160, 150);
      sim.rs.actors = [];
      for (const text of [sim.lookOf(sim.room), ...sim.things().map((t) => sim.lookOf(t))]) {
        if (!text.includes('\u27e6')) continue;
        for (const word of new Set(text.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 4))) {
          read++;
          expect(type(sim, `look at the ${word}`).join(' '), `${room.id}: ${word}`).not.toMatch(/[\u27e6\u00a6\u27e7]/);
        }
      }
    }
  expect(read).toBeGreaterThan(40);
});
