// The one place the browser's sound is switched on, put to sleep and woken. What is heard is the
// soundscape's business (soundscape.ts) and the music's (music.ts).

import { Ear, heard } from './engine/heard';
import type { Shell } from './engine/shell';
import { Soundscape } from './soundscape';

let scape: Soundscape | null = null;
let ctx: AudioContext | null = null;

/** The longest that the sounds are waited for, in seconds. */
const MAKING = 8;

/** Browsers only allow sound after a key or a tap: call this from one. Gives the soundscape, the same one each time. */
export function unlockSound(): Soundscape {
  if (!scape) {
    scape = new Soundscape((ctx = new AudioContext()));
    // The sounds are made out of the game's way. Where that cannot be done, each is made as it is wanted.
    const made = scape;
    made.coming = ctx.currentTime + MAKING;
    try {
      const w = new Worker(new URL('./voices.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ id: string; d: Float32Array }>) => made.take(e.data.id, e.data.d);
      w.onerror = (e) => (e.preventDefault(), (made.coming = 0));
    } catch {
      made.coming = 0;
    }
  }
  // A phone call, or another app, may have stopped it since.
  if (ctx!.state !== 'running' && !document.hidden) start();
  scape.rest(false);
  return scape;
}

/** Nothing is heard from a page that is not being looked at: it dies away, and then costs nothing at all. */
export function restSound(away: boolean): void {
  if (!ctx || !scape) return;
  scape.rest(away);
  if (document.hidden) ctx.suspend().catch(() => {});
  else if (!away) start();
}

/** A phone may not have its sound to give in the moment of coming back from another app. That is no trouble: the next key or tap asks again. */
function start(): void {
  ctx!.resume().catch(() => {});
}

const ear = new Ear();
/** How often the wind is seen to, in milliseconds. */
const OFTEN = 220;
let seen = 0;

/** Each frame: play whatever has just made a sound, and now and then see to what goes on all the while. */
export function hear(shell: Shell, now: number): void {
  const cues = shell.sounds.splice(0);
  if (!scape) return;
  scape.setEnabled(shell.settings.sound);
  if (!shell.settings.sound) return;
  // As the picture has it: while a box is being read, as things stood when its words were said.
  const sim = shell.view;
  cues.push(...ear.listen(sim));
  for (const c of cues) scape.play(c);
  if (now - seen < OFTEN) return;
  seen = now;
  scape.update(heard(sim));
}
