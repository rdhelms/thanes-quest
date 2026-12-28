// Anonymous play statistics and crash reports, for whoever makes the game: how many begin it, how
// far they get, where they die, how long they stay, and whether they type or choose. Nothing names
// or follows a player. A visit is a random number kept only in memory, so a reload is a new one;
// nothing is stored on the device for it, and nothing typed is ever sent.
//
// Both stop when the player turns "Anonymous play statistics" off in the settings, and never start
// in a browser that asks not to be tracked (Do Not Track, Global Privacy Control).
//
// Feedback is another matter: words the player writes and chooses to send (src/feedback.ts). It
// goes through Sentry too, whatever the settings say, since pressing Send is asking for it to be
// sent; but nothing else goes with it.
//
// Sentry itself (src/crash.ts) is no part of the first download: it is fetched once the game is up,
// or at once if anything goes wrong before then, which is kept until it comes and handed over.

import { everyFrame } from './frames';
import { TICK_MS, type Shell } from './engine/shell';
import type { Batch, Beat } from '../worker/play';

/** The commit this build was made from (vite.config.ts). */
export const VERSION: string = import.meta.env.VITE_COMMIT ?? 'dev';
/** How often a batch is sent while there is something to send, and how often a pulse is taken. */
const FLUSH_MS = 15000;
const PULSE_MIN = 2;

/** Has the player, or their browser, said no to statistics and crash reports? */
export function declined(shell?: Shell): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return nav.doNotTrack === '1' || nav.globalPrivacyControl === true || !(shell ? shell.settings.stats : askedFor());
}

/** The setting as it was last kept, for when the game itself did not come up. */
function askedFor(): boolean {
  try {
    return (JSON.parse(localStorage.getItem('thanes-quest:settings') ?? '{}') as { stats?: boolean }).stats !== false;
  } catch {
    return true;
  }
}

type Crash = typeof import('./crash');
let crash: Crash | undefined;
let coming: Promise<Crash | undefined> | undefined;
let how: Parameters<Crash['startSentry']> | undefined;
/** What went wrong before Sentry was there to hear of it. */
const kept: { error: unknown; what?: string }[] = [];

/** Sentry, fetched the first time it is wanted. Where it cannot be had, it is asked for again the next time. */
function fetched(): Promise<Crash | undefined> {
  return (coming ??= import('./crash').then(
    (c) => {
      unwatch();
      c.startSentry(...how!);
      crash = c;
      for (const k of kept.splice(0)) c.caught(k.error, k.what);
      return c;
    },
    () => (coming = undefined),
  ));
}

const wrong = (e: ErrorEvent): void => early(e.error ?? new Error(e.message));
const refused = (e: PromiseRejectionEvent): void => early(e.reason);
function early(error: unknown, what?: string): void {
  if (kept.length < 10) kept.push({ error, what });
  void fetched();
}
function unwatch(): void {
  window.removeEventListener('error', wrong);
  window.removeEventListener('unhandledrejection', refused);
}

/**
 * Listen for crashes from before the game is up, so that a game that does not come up at all is
 * heard of too: `of` gives the game once there is one. With `keep`, nothing leaves the page: what
 * would have been sent is kept in `outbox` instead, and shown in the console.
 */
export function watchCrashes(of: () => Shell | undefined, touch: boolean, keep = false): void {
  how = [of, touch, keep, outbox];
  window.addEventListener('error', wrong);
  window.addEventListener('unhandledrejection', refused);
}

/** The game is up, and the line is free: fetch what listens for the rest of the visit. */
export const listenOn = (): void => void fetched();

/**
 * What would have gone to Sentry from a copy run locally, which sends nothing: each envelope, as
 * the plain records it is made of. The development build shows it as `game.outbox`.
 */
export const outbox: unknown[][] = [];

/**
 * Something that went wrong and was got over (a game that could not be saved, say): the player
 * plays on, and it is reported all the same.
 */
export const report = (what: string, error: unknown): void => (crash ? crash.caught(error, what) : early(error, what));

/** Send a player's words (see crash.ts): true once they are taken, false if they could not be sent. */
export const sendFeedback = async (shell: Shell, touch: boolean, message: string, email: string): Promise<boolean> => (await fetched())?.sendFeedback(shell, touch, message, email) ?? false;

const minutesOf = (shell: Shell): number => Math.round((shell.played * TICK_MS) / 6000) / 10;

/** A moment as it is sent. The server drops one that lacks any of this (`played` in worker/play.ts). */
export const beatOf = (shell: Shell, { e, d }: Pick<Beat, 'e' | 'd'>): Beat => ({ e, d, room: shell.sim.state.room, score: shell.renown, min: minutesOf(shell), ...shell.tally });

/** The anonymous play statistics (see the README): a beat for each moment worth counting. */
export function startStats(shell: Shell, touch: boolean): void {
  const allowed = (): boolean => !declined(shell);

  const visit = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  const minutes = (): number => minutesOf(shell);
  const beat = (e: Beat['e'], d?: string): Beat => beatOf(shell, { e, d });
  let queue: Beat[] = [beat('open')];
  // Each room and each score once a visit: how far people get, not how often they pace about.
  const once = new Set<string>();
  let pulses = 0;

  const send = (): void => {
    if (!allowed()) return void (queue = []);
    while (queue.length) {
      const body: Batch = { v: visit, touch, beats: queue.splice(0, 50) };
      navigator.sendBeacon('/e', JSON.stringify(body));
    }
  };

  // Taken up every frame, so the game's own queue never grows; sent every so often, and when the
  // page is put away (the last chance there may be).
  const take = (): void => {
    for (const b of shell.beats.splice(0)) {
      const key = `${b.e}:${b.d}`;
      if ((b.e === 'room' || b.e === 'score') && once.has(key)) continue;
      once.add(key);
      queue.push(beat(b.e, b.d));
    }
    const m = minutes();
    if (m >= (pulses + 1) * PULSE_MIN) {
      pulses = Math.floor(m / PULSE_MIN);
      queue.push(beat('pulse'));
    }
  };
  everyFrame(take);
  setInterval(() => queue.length && send(), FLUSH_MS);
  const away = (): void => {
    if (minutes() > 0) queue.push(beat('pulse'));
    send();
  };
  document.addEventListener('visibilitychange', () => document.hidden && away());
  window.addEventListener('pagehide', away);
}
