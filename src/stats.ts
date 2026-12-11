// Anonymous play statistics and crash reports, for whoever makes the game: how many begin it, how
// far they get, where they die, how long they stay, and whether they type or choose. Nothing names
// or follows a player. A visit is a random number kept only in memory, so a reload is a new one;
// nothing is stored on the device for it, and nothing typed is ever sent.
//
// Both stop when the player turns "Anonymous play statistics" off in the settings, and never start
// in a browser that asks not to be tracked (Do Not Track, Global Privacy Control).

import * as Sentry from '@sentry/browser';
import { TICK_MS, type Shell } from './engine/shell';
import type { Batch, Beat } from '../worker/play';

/** Where crash reports go (Sentry project thanes-quest). A DSN is public by design. */
const DSN = 'https://6c24dc4438d0551e51cc57db9633cab2@o4506797212303360.ingest.us.sentry.io/4512581356552192';
/** How often a batch is sent while there is something to send, and how often a pulse is taken. */
const FLUSH_MS = 15000;
const PULSE_MIN = 2;

export function startStats(shell: Shell, touch: boolean): void {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  const declined = nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
  const allowed = (): boolean => !declined && shell.settings.stats;

  Sentry.init({
    dsn: DSN,
    sendDefaultPii: false,
    beforeSend: (event) => {
      if (!allowed()) return null;
      event.tags = { ...event.tags, room: shell.sim.state.room, controls: touch ? 'touch' : 'keys' };
      return event;
    },
  });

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
    requestAnimationFrame(take);
  };
  requestAnimationFrame(take);
  setInterval(() => queue.length && send(), FLUSH_MS);
  const away = (): void => {
    if (minutes() > 0) queue.push(beat('pulse'));
    send();
  };
  document.addEventListener('visibilitychange', () => document.hidden && away());
  window.addEventListener('pagehide', away);
}
