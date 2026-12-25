// Buttons that stay put. What can be done where the player stands comes and goes as they walk, so
// the row of buttons that says so changes while a finger may be on its way down to it. Two rules keep
// a tap from doing what it was not meant to do. A button that stands keeps its place, whatever comes
// or goes beside it; and for a moment after the row has changed, a tap means what was under it before.

/**
 * Which offer goes in which place, top to bottom, for so many places. Those that still stand stay
 * where they are; what is new takes a free place, the lowest first, or the place of whatever is
 * wanted least. `want` is in order, the most wanted first; with nothing standing it is laid out in
 * that order, against the foot.
 */
export function places(was: readonly (string | null)[], want: readonly string[], room: number): (string | null)[] {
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
/** How long the row is left as it is after a tap on the ground near it, in ms: somebody tapping their way along is about to tap there again. */
export const TAPPING = 700;

type Area = Omit<Spot, 'line'>;
const inside = (a: Area, x: number, y: number): boolean => x >= a.left && x < a.right && y >= a.top && y < a.bottom;

export class Steady {
  /** The row as it has been shown of late, the newest last. */
  private rows: { at: number; spots: Spot[] }[] = [];
  /** Where a tap is one tap too many, and until when. */
  private spent: { area: Area; till: number } | null = null;
  private ground: { x: number; y: number; at: number } | null = null;

  /** The row has just changed, and this is how it stands. */
  shown(now: number, spots: Spot[]): void {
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

  /** A tap on the ground. */
  walked(now: number, x: number, y: number): void {
    this.ground = { x, y, at: now };
  }

  /** Is somebody tapping their way along just here, where the row would come up? */
  tapping(now: number, area: Area): boolean {
    return !!this.ground && now - this.ground.at < TAPPING && inside(area, this.ground.x, this.ground.y);
  }
}

/** Where the buttons of a row are, by the line each has in `data-line`. */
export const spots = (row: HTMLElement): Spot[] =>
  [...row.querySelectorAll<HTMLElement>('[data-line]')].map((b) => {
    const { left, top, right, bottom } = b.getBoundingClientRect();
    return { line: b.dataset.line!, left, top, right, bottom };
  });
