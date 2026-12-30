// What each part of the game may weigh as it is sent, squeezed, in KB (thousands of bytes). The
// build says what each does weigh (vite.config.ts), and `npm run perf` fails when one is over.
//
// The first load is what everybody waits for with nothing to see, so it is the one to guard: an
// engine that has grown may well have something in it that could come later. The whole comes while
// the title and the first words are read. Raise a budget only for something worth the wait.

export const FIRST = 'the first load';

/** By the names the build gives the parts (src/parts.ts), before the letters that say which build it is. */
export const WEIGHT: Record<string, number> = {
  engine: 230,
  index: 45,
  whole: 399,
  // (With the carriers who trade, what they sell, and the hound, drawn: what silver is for out there. And
  // thirty things there is one of, with what each is for: something new to find is worth the wait for it.
  // And the hero's own fighting moves, learned out there and drawn: what makes going so far feel like getting stronger.)
  under: 232,
  after: 66,
  spring: 18,
  faces: 14,
  chart: 30,
  account: 8,
  crash: 35,
  'voices.worker': 12,
  [FIRST]: 260,
};

/** What each part weighs, from the names and sizes of what the build squeezed; a part nobody has given a budget has one of nothing. */
export function weigh(files: { name: string; bytes: number }[], page: number): { part: string; kb: number; most: number }[] {
  const parts = files.map(({ name, bytes }) => ({ part: name.replace(/^.*\//, '').replace(/-[\w-]{8}\.js.*$/, ''), kb: bytes / 1000 }));
  const first = page / 1000 + parts.filter((p) => p.part === 'engine' || p.part === 'index').reduce((n, p) => n + p.kb, 0);
  return [{ part: FIRST, kb: first }, ...parts].map((p) => ({ ...p, most: WEIGHT[p.part] ?? 0 }));
}
