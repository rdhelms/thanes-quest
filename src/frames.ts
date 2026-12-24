// One loop for everything in the page that keeps up with the game. The game moves twenty times a
// second and a screen is refreshed sixty times or more, so rather than ask for every refresh, the
// loop sleeps until the game's next tick is due, and wakes at once when the player does something:
// a phone's processor (and its battery) rests in between.

const each: ((now: number) => void)[] = [];
let until: () => number = () => 16;
let asked = false;
let timer = 0;

/** Run this at every frame there is, in the order they were added. */
export function everyFrame(f: (now: number) => void): void {
  each.push(f);
}

/** The same, but no more often than every so many milliseconds. */
export function everySoOften(ms: number, f: () => void): void {
  let last = -Infinity;
  // (A little early is on time: frames come when they come.)
  everyFrame((now) => now - last >= ms - 5 && ((last = now), f()));
}

/** A frame at the screen's next refresh, whatever else is due. */
export function soon(): void {
  if (asked) return;
  asked = true;
  clearTimeout(timer);
  requestAnimationFrame(go);
}

function go(now: number): void {
  asked = false;
  try {
    for (const f of each) f(now);
  } finally {
    // Up a little before it is due, to be in time for the refresh it falls on.
    if (!asked) timer = window.setTimeout(soon, Math.max(0, until() - 8));
  }
}

/** Start the loop. `due` says how long it is until the game's next tick, in milliseconds. */
export function startFrames(due: () => number): void {
  until = due;
  // Heard before anything else hears of it; the frame itself comes after they all have.
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointermove', 'pointerup', 'click', 'input', 'submit', 'focus', 'blur', 'resize']) window.addEventListener(type, soon, { capture: true, passive: true });
  document.addEventListener('visibilitychange', soon);
  window.visualViewport?.addEventListener('resize', soon);
  soon();
}
