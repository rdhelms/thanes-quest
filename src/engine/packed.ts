// The offers on a phone held upright, where they stand under the game's words and every row of them
// is a row the words lose: no more than so many rows, and whatever does not fit is behind one more
// button. In a fight above all, what the foe is about to do is said in those words.

/** What goes first when there is not room for everything: lower is sooner. Shown in the order they came in, whichever they are. */
export function packed<T>(all: T[], rank: (o: T, i: number) => number, wide: (o: T | null) => number, rows: number, width: number, gap = 6): { shown: T[]; rest: T[] } {
  /** Do these, and the button for the rest (`null`), go in the rows there are? */
  const fits = (list: (T | null)[]): boolean => {
    let row = 1;
    let x = 0;
    for (const o of list) {
      const w = Math.min(width, wide(o));
      if (x > 0 && x + gap + w > width) row++, (x = w);
      else x += (x > 0 ? gap : 0) + w;
    }
    return row <= rows;
  };
  if (fits(all)) return { shown: all, rest: [] };
  const taken = new Set<T>();
  const byRank = all.map((o, i) => ({ o, r: rank(o, i), i })).sort((a, b) => a.r - b.r || a.i - b.i);
  for (const { o } of byRank) {
    taken.add(o);
    // (Something shorter, further down, may still go in where this one does not.)
    if (!fits([...all.filter((x) => taken.has(x)), null])) taken.delete(o);
  }
  return { shown: all.filter((o) => taken.has(o)), rest: all.filter((o) => !taken.has(o)) };
}
