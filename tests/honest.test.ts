import { expect, it } from 'vitest';
import { honest, lately } from '../tools/honest';

/** What is had there over and over in less than ten minutes a time: `npm run qa -- honest` looks everywhere. */
it('gives nothing for nothing, however often anything is said, at an empty house, a felling, a home or a work', () => {
  const [home, , works] = lately();
  const free = [...honest([home], { only: ['wild_0_-3', 'wild_2_3', 'home_1_1'] }), ...honest([works], { only: ['wild_3_-3'] })].filter((f) => f.ticks / f.each < 60);
  expect(free.map((f) => `${f.room}: ${f.lines.join(', then ')}: ${f.what}`)).toEqual([]);
}, 90000);
