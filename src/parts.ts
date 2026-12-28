// The game comes in parts, so that there is something to see and to read before all of it is here:
//
//   the first    the engine, the title and the first words of a saga (main.ts, src/game/front.ts)
//   the whole    every place, person and word, and the sound (src/whole.ts): asked for at once
//   under        what is under the ground (src/game/under.ts): asked for as soon as the whole is here
//   after        what goes on once the story is over (src/game/after.ts): the same
//   spring       what is said of the country once the winter is over (src/game/spring.ts): the same
//   faces        the faces of people as they speak (src/game/faces.ts): the same, and done without until then
//   accounts     signing in, and saved games kept in step (src/account.ts): the same, and done without if they do not come
//   the map, and crash reports (chart.ts, crash.ts): once the title has been up a while
//
// All of them are fetched whether or not they are wanted yet, so that a visit goes on if the line is
// lost a few seconds after it began. The shell makes no move that wants a part which has not come
// (`wanting` in src/engine/shell.ts), and says so; here it is asked for again until it does. What
// each may weigh is in tools/budget.ts, and `npm run build` says what each does.

/** How long a part may take before it is asked for again (twice that the next time, and so on: a slow line is made no faster by asking it for more), and how long to leave it between askings, at first and at most, in milliseconds. */
const PATIENCE = 25000;
const [SOON, LATE] = [1000, 15000];

/** Where a part is, out of the function that fetches it: a browser may remember that an address failed, and never ask it again. */
function address(load: () => Promise<unknown>): string | null {
  const m = /import\(\s*["'`]([^"'`]+)["'`]/.exec(String(load));
  return m && new URL(m[1], import.meta.url).href;
}

/**
 * Fetch a part of the game, and go on asking until it comes. `missed` hears of each time it did not.
 * `load` must be a plain `() => import('./it')`.
 */
export function bring<T>(load: () => Promise<T>, here: (part: T) => void, missed: (why: unknown) => void): void {
  const where = address(load);
  let times = 0;
  let done = false;
  let timer = 0;
  const ask = (): void => {
    clearTimeout(timer);
    let mine = true;
    const failed = (why: unknown): void => {
      if (done || !mine) return;
      mine = false;
      times++;
      missed(why);
      clearTimeout(timer);
      timer = window.setTimeout(ask, Math.min(LATE, SOON * 2 ** (times - 1)));
    };
    timer = window.setTimeout(() => failed(new Error('a part of the game is taking too long')), PATIENCE * 2 ** times);
    const got: Promise<T> = times && where ? import(/* @vite-ignore */ `${where}?again=${times}`) : load();
    got.then((part) => {
      // (One that was given up on may still come.)
      if (done) return;
      done = true;
      clearTimeout(timer);
      here(part);
    }, failed);
  };
  // Back on the line: there is no call to sit out the wait.
  window.addEventListener('online', () => !done && times && ask());
  ask();
}
