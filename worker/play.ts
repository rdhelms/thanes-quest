// What a browser may tell the server about a game being played, and how it is written down.
// Nothing here names or follows a person: a visit is a random number that lives only as long as
// the page, no address is kept, and the country is the one Cloudflare already knows.

/** The moments worth counting. */
export const EVENTS = ['open', 'start', 'continue', 'restore', 'room', 'score', 'died', 'won', 'pulse'] as const;
export type PlayEvent = (typeof EVENTS)[number];

/** One moment, as the browser sends it. */
export interface Beat {
  e: PlayEvent;
  /** What it was about: a room's id, a score's id. */
  d?: string;
  /** Where the player stood. */
  room?: string;
  score?: number;
  /** Minutes of play in this visit so far. */
  min?: number;
  /** How the player has been doing things this visit: lines typed, lines not understood, offers chosen, points at the picture. */
  typed?: number;
  unparsed?: number;
  offered?: number;
  pointed?: number;
}

/** A batch, as the browser sends it: the visit, how it is played, and the moments since the last batch. */
export interface Batch {
  v: string;
  touch?: boolean;
  beats: Beat[];
}

/** A row in the dataset. */
export interface Point {
  indexes: string[];
  blobs: string[];
  doubles: number[];
}

/** The most moments one batch may carry, and the most bytes. */
export const MAX_BEATS = 60;
export const MAX_BYTES = 16384;

/** More renown than there is in the game many times over: a beat that claims it was not played. */
const MOST_RENOWN = 1e5;
/** The only moments that say what they were about. (A game begun again says so, as `start`.) */
const ABOUT: readonly string[] = ['start', 'room', 'score', 'died'];

/**
 * Is this a moment as the game itself sends one (`beat` in src/stats.ts)? Every one says where the
 * player stood and carries every count, and has done in every build there has been.
 */
const played = (x: Beat): boolean =>
  (EVENTS as readonly string[]).includes(x?.e) &&
  !!word(x.room) &&
  [x.score, x.min, x.typed, x.unparsed, x.offered, x.pointed].every((n) => typeof n === 'number' && n >= 0) &&
  x.score! < MOST_RENOWN &&
  (x.d === undefined || ABOUT.includes(x.e));

const word = (s: unknown): string => (typeof s === 'string' && /^[a-z0-9._:-]{1,48}$/i.test(s) ? s : '');
const num = (n: unknown, max = 1e6): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0);

/**
 * The rows a batch becomes, or none if it is not one. Anything the game would not have sent is
 * dropped, and every string must be a short identifier: there is no room in a row for anything a
 * player typed.
 *
 * Blobs: event, detail, room, controls, country. Doubles: score, minutes, typed, unparsed,
 * offered, pointed. Index: the visit.
 */
export function points(body: string, country = ''): Point[] {
  if (body.length > MAX_BYTES) return [];
  let b: Batch;
  try {
    b = JSON.parse(body) as Batch;
  } catch {
    return [];
  }
  const visit = b?.v;
  if (typeof visit !== 'string' || !/^[0-9a-f]{16}$/.test(visit) || !Array.isArray(b.beats)) return [];
  const controls = b.touch ? 'touch' : 'keys';
  const where = /^[A-Z]{2}$/.test(country) ? country : '';
  return b.beats.slice(0, MAX_BEATS).flatMap((x): Point[] => {
    if (!played(x)) return [];
    return [{
      indexes: [visit],
      blobs: [x.e, word(x.d), word(x.room), controls, where],
      doubles: [num(x.score), num(x.min, 1e5), num(x.typed), num(x.unparsed), num(x.offered), num(x.pointed)],
    }];
  });
}
