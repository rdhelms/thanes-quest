// Buttons that stay put. What can be done where the player stands comes and goes as they walk, so
// the row of buttons that says so changes while a finger may be on its way down to it. Two rules keep
// a tap from doing what it was not meant to do. A button that stands keeps its place, whatever comes
// or goes beside it; and for a moment after the row has changed, a tap means what was under it before.

/**
 * Which offer goes in which place, top to bottom, for so many places. Those that still stand stay
 * where they are; what is new takes a free place, the lowest first, or the place of whatever is
 * wanted least. `want` is in order, the most wanted first; with nothing standing it is laid out in
 * that order, against the foot. `foot`, if it stands, is always in the lowest place: it is wanted in a
 * hurry, and is to be found without looking.
 */
export function places(was: readonly (string | null)[], want: readonly string[], room: number, foot?: string): (string | null)[] {
  if (foot !== undefined && want.includes(foot) && room > 0) {
    const at = was.lastIndexOf(foot);
    // (Whatever was in its way takes the place it leaves.)
    const rest = was.slice(0, -1).map((l, i) => (i === at ? was[was.length - 1] : l));
    return [...places(rest, want.filter((l) => l !== foot), room - 1), foot];
  }
  const rank = (l: string | null): number => (l === null ? 1e9 : want.indexOf(l));
  const out: (string | null)[] = Array.from({ length: room }, (_, i) => was[was.length - room + i] ?? null).map((l) => (l !== null && want.includes(l) ? l : null));
  const best = want.slice(0, room);
  if (out.every((l) => l === null)) return [...Array(room - best.length).fill(null), ...best];
  for (const l of best) {
    if (out.includes(l)) continue;
    let at = out.lastIndexOf(null);
    if (at < 0) at = out.reduce((worst, o, i) => (rank(o) > rank(out[worst]) ? i : worst), 0);
    out[at] = l;
  }
  return out;
}

/** Where a button is on the screen, and the offer it is for. */
export interface Spot { line: string; left: number; top: number; right: number; bottom: number }

/** A tap means what was under it this long before, in ms: whatever has come since, nobody has had time to read. */
export const GRACE = 350;

type Area = Omit<Spot, 'line'>;
const same = (a: Spot[], b: Spot[]): boolean => a.length > 0 && a.length === b.length && a.every((s, i) => s.line === b[i].line && s.left === b[i].left && s.top === b[i].top);
const inside = (a: Area, x: number, y: number): boolean => x >= a.left && x < a.right && y >= a.top && y < a.bottom;

export class Steady {
  /** The row as it has been shown of late, the newest last. */
  private rows: { at: number; spots: Spot[] }[] = [];
  /** Where a tap is one tap too many, and until when. */
  private spent: { area: Area; till: number } | null = null;

  /** The row has just changed, and this is how it stands. */
  shown(now: number, spots: Spot[]): void {
    // Taken down while a box was up, and put back just as it was: it has stood all along.
    const [was, gone] = this.rows.slice(-2);
    if (gone && !gone.spots.length && same(was.spots, spots)) return void this.rows.pop();
    this.rows.push({ at: now, spots });
    // (Only the one that was up GRACE ago, and those since, are any use.)
    while (this.rows.length > 1 && this.rows[1].at <= now - GRACE) this.rows.shift();
  }

  /** The whole of it has been moved by hand: what is under a finger now is what it means. */
  moved(): void {
    this.rows = [];
  }

  /** What was here has been answered (a list of offers, a box): another tap in the same place, straight after, was for that too. */
  answered(now: number, area: Area): void {
    this.spent = { area, till: now + GRACE };
  }

  /**
   * What a finger coming down here was meant for: the line it is, `null` for the bare ground, or
   * `undefined` for nothing at all. `here` is what is under it now.
   */
  meant(now: number, x: number, y: number, here: string | null): string | null | undefined {
    if (this.spent && now < this.spent.till && inside(this.spent.area, x, y)) return undefined;
    const then = [...this.rows].reverse().find((r) => r.at <= now - GRACE);
    if (!then) return here;
    return then.spots.find((s) => inside(s, x, y))?.line ?? null;
  }
}

/** Where the buttons of a row are, by the line each has in `data-line`. */
export const spots = (row: HTMLElement): Spot[] =>
  [...row.querySelectorAll<HTMLElement>('[data-line]:not(.gone)')].map((b) => {
    const { left, top, right, bottom } = b.getBoundingClientRect();
    return { line: b.dataset.line!, left, top, right, bottom };
  });
