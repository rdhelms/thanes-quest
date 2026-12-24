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

import * as Sentry from '@sentry/browser';
import { everyFrame } from './frames';
import { TICK_MS, type Shell } from './engine/shell';
import type { Batch, Beat } from '../worker/play';

/** Where crash reports and feedback go (Sentry project thanes-quest). A DSN is public by design. */
const DSN = 'https://6c24dc4438d0551e51cc57db9633cab2@o4506797212303360.ingest.us.sentry.io/4512581356552192';
/** The commit this build was made from (vite.config.ts). */
export const VERSION: string = import.meta.env.VITE_COMMIT ?? 'dev';
/** How often a batch is sent while there is something to send, and how often a pulse is taken. */
const FLUSH_MS = 15000;
const PULSE_MIN = 2;

/** Has the player, or their browser, said no to statistics and crash reports? */
function declined(shell?: Shell): boolean {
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

/**
 * Something that went wrong and was got over (a game that could not be saved, say): the player
 * plays on, and it is reported all the same.
 */
export function report(what: string, error: unknown): void {
  Sentry.captureException(error, { tags: { trouble: what } });
}

/** An error made on purpose, to see that errors arrive, begins with these words (after its kind, if that is given); it is kept apart from the players' own. */
const TEST = /(^|: )Test error\b/;

/**
 * What would have gone to Sentry from a copy run locally, which sends nothing: each envelope, as
 * the plain records it is made of. The development build shows it as `game.outbox`.
 */
export const outbox: unknown[][] = [];

/**
 * Sentry, for crash reports and for feedback. It is started before the game is, so that a game that
 * does not come up at all is heard of too: `of` gives the game once there is one. With `keep`, nothing leaves the page: what would
 * have been sent is kept in `outbox` instead, and shown in the console.
 */
export function startSentry(of: () => Shell | undefined, touch: boolean, keep = false): void {
  Sentry.init({
    dsn: DSN,
    release: `thanes-quest@${VERSION}`,
    environment: keep ? 'local' : 'production',
    sendDefaultPii: false,
    // Counts of what was not sent are themselves sent, unless told not to.
    sendClientReports: false,
    // A session is counted as the page opens, whatever beforeSend says: not for anyone who has said no.
    integrations: (all) => all.filter((i) => i.name !== 'BrowserSession' || !declined(of())),
    ...(keep
      ? {
          transport: (options: Parameters<typeof Sentry.createTransport>[0]) =>
            Sentry.createTransport(options, async (req) => {
              const body = typeof req.body === 'string' ? req.body : new TextDecoder().decode(req.body);
              const items = body.split('\n').filter(Boolean).map((l) => JSON.parse(l) as unknown);
              outbox.push(items);
              console.info('[sentry, not sent]', items);
              return { statusCode: 200 };
            }),
        }
      : {}),
    beforeSend: (event) => {
      const shell = of();
      if (declined(shell)) return null;
      event.tags = { ...event.tags, room: shell?.sim.state.room ?? 'none', controls: touch ? 'touch' : 'keys' };
      // A browser driven by a program is a tester, or a crawler: marked, so as not to be taken for a player.
      if (navigator.webdriver) event.tags.driven = 'yes';
      if (event.exception?.values?.some((e) => TEST.test(e.value ?? ''))) event.environment = 'test';
      return event;
    },
  });
  // beforeSend never sees feedback. What the SDK would add to it by itself (the clicks and console
  // lines before it, the locale and time zone) is no part of what the player was told is sent.
  Sentry.addEventProcessor((event) => {
    if (event.type !== 'feedback') return event;
    delete event.breadcrumbs;
    delete event.user;
    delete event.extra;
    if (event.contexts) delete event.contexts.culture;
    return event;
  });
}

/**
 * Send a player's words, with where they are in the game, as Sentry user feedback. Resolves once
 * Sentry has taken it (true), or it could not be sent (false).
 */
export function sendFeedback(shell: Shell, touch: boolean, message: string, email: string): Promise<boolean> {
  const client = Sentry.getClient();
  if (!client) return Promise.resolve(false);
  const w = shell.whereabouts();
  const controls = touch ? 'touch' : 'keys';
  return new Promise((resolve) => {
    let id = '';
    const done = (ok: boolean): void => {
      clearTimeout(timer);
      off();
      resolve(ok);
    };
    const timer = setTimeout(() => done(false), 20000);
    const off = client.on('afterSendEvent', (event, response) => {
      if (event.event_id === id) done(typeof response?.statusCode === 'number' && response.statusCode >= 200 && response.statusCode < 300);
    });
    Sentry.withScope((scope) => {
      // Tags, to sort feedback by; the rest as a context, to read.
      scope.setTags({ room: w.room, story: w.story, controls, version: VERSION });
      scope.setContext('game', { place: w.place, room: w.room, story: w.story, score: w.score, minutes: w.minutes, day: w.day, controls, version: VERSION, quests: w.quests });
      scope.setContext('recent', { lines: w.recent.join('\n') });
      id = Sentry.captureFeedback({ message, ...(email ? { email } : {}), source: 'game', url: location.origin + location.pathname }, {}, scope);
    });
  });
}

/** The anonymous play statistics (see the README): a beat for each moment worth counting. */
export function startStats(shell: Shell, touch: boolean): void {
  const allowed = (): boolean => !declined(shell);

  const visit = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
  const minutes = (): number => Math.round((shell.played * TICK_MS) / 6000) / 10;
  const beat = (e: Beat['e'], d?: string): Beat => ({ e, d, room: shell.sim.state.room, score: shell.sim.state.score, min: minutes(), ...shell.tally });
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
