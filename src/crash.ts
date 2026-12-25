// Sentry, for crash reports and for feedback: fetched by stats.ts once the game is up, or when
// something goes wrong. What is sent, and when nothing is, is told there and in the README.

import * as Sentry from '@sentry/browser';
import type { Shell } from './engine/shell';
import { VERSION, declined } from './stats';

/** Where crash reports and feedback go (Sentry project thanes-quest). A DSN is public by design. */
const DSN = 'https://6c24dc4438d0551e51cc57db9633cab2@o4506797212303360.ingest.us.sentry.io/4512581356552192';

/** An error made on purpose, to see that errors arrive, begins with these words (after its kind, if that is given); it is kept apart from the players' own. */
const TEST = /(^|: )Test error\b/;

/** Something that went wrong: `what`, where it was got over and the player plays on. */
export function caught(error: unknown, what?: string): void {
  Sentry.captureException(error, what ? { tags: { trouble: what } } : { mechanism: { handled: false, type: 'onerror' } });
}

/** Start it. With `keep`, nothing leaves the page: what would have been sent goes into `outbox`. */
export function startSentry(of: () => Shell | undefined, touch: boolean, keep: boolean, outbox: unknown[][]): void {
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
