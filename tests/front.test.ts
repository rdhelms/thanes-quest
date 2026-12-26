import { expect, it } from 'vitest';
import { after, catchAlls, front } from '../tools/front';

// People answer for what is in front of them (engine/around.ts). `npm run qa -- front` asks it of every time there is.

it('nobody puts off a question about what they could see, or what is theirs', () => {
  const asked = front(after(), { at: 'summer' });
  expect(asked.length).toBeGreaterThan(500);
  expect(asked.filter((a) => a.put).map((a) => `${a.who}, asked about the ${a.word} (${a.why}), at ${a.room}: ${a.got}`)).toEqual([]);
  expect(catchAlls(asked)).toEqual([]);
}, 60_000);
